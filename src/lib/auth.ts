import { createHmac, randomInt, timingSafeEqual } from 'crypto'
import { cookies } from 'next/headers'
import { createClient } from '@supabase/supabase-js'
import { db } from '@/lib/supabase'

const SESSION_COOKIE = 'resto_admin'
const PENDING_COOKIE = 'resto_pending'
const SESSION_MAX_AGE = 60 * 60 * 12 // 12 hours
const PENDING_MAX_AGE = 60 * 10 // 10 minutes to type the 2FA code

export type Aal = 'aal1' | 'aal2'
export type Admin = { id: string; email: string; aal: Aal }
// iat: when the session started; sessions older than app_metadata.session_epoch are refused
type SessionToken = { k: 's'; id: string; email: string; aal: Aal; exp: number; iat?: number }
export type Pending = { k: 'p'; id: string; email: string; at: string; rt: string; factorId: string; exp: number }

/* ---------- helpers ---------- */
function secret() {
  const s = process.env.SESSION_SECRET
  if (!s || s.length < 32) throw new Error('SESSION_SECRET missing or too short in .env.local')
  return s
}
const sign = (v: string) => createHmac('sha256', secret()).update(v).digest('base64url')

function safeEqual(a: string, b: string) {
  const A = Buffer.from(a)
  const B = Buffer.from(b)
  return A.length === B.length && timingSafeEqual(A, B)
}

function pack(payload: object) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  return `${body}.${sign(body)}`
}

function unpack<T>(token?: string): T | null {
  if (!token) return null
  const [body, sig] = token.split('.')
  if (!body || !sig || !safeEqual(sig, sign(body))) return null
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString()) as T
  } catch {
    return null
  }
}

async function setCookie(name: string, value: string, maxAge: number) {
  const jar = await cookies()
  jar.set(name, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  })
}

/* ---------- Supabase Auth client (only used to check passwords and 2FA codes) ---------- */
export function authClient() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY in .env.local')
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

/* ---------- rules ---------- */
// Owners: the emails in ADMIN_EMAILS (.env.local). They can never be removed from the admin page.
export function isOwnerEmail(email: string) {
  const list = (process.env.ADMIN_EMAILS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  return list.includes(email.trim().toLowerCase())
}

// Admins: owners + people invited from the admin page (app_metadata.role = 'admin', which only the server can set)
export function hasAdminRole(user: { email?: string | null; app_metadata?: Record<string, unknown> | null }) {
  return isOwnerEmail(user.email ?? '') || user.app_metadata?.role === 'admin'
}

// Password rules shown to the user; returns the problem, or null when it's fine
const COMMON = ['admin123', 'password', 'motdepasse', 'azerty123', '123456789', 'qwerty123', 'restaurant', 'pizza123']
export function passwordProblem(pw: string, email: string): string | null {
  if (pw.length < 10) return 'Le mot de passe doit faire au moins 10 caractères.'
  if (pw.length > 72) return 'Le mot de passe est trop long (72 caractères maximum).'
  if (!/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) return 'Mettez au moins une lettre et un chiffre.'
  const low = pw.toLowerCase()
  const name = email.split('@')[0]?.toLowerCase() ?? ''
  if (name.length >= 3 && low.includes(name)) return 'Le mot de passe ne doit pas contenir votre adresse email.'
  if (COMMON.some((c) => low.includes(c))) return 'Ce mot de passe est trop facile à deviner. Choisissez-en un autre.'
  return null
}
export const needs2fa = () => process.env.REQUIRE_2FA === 'true'

/* ---------- session cookie ---------- */
export async function startSession(user: { id: string; email: string }, aal: Aal) {
  const token: SessionToken = {
    k: 's',
    id: user.id,
    email: user.email.toLowerCase(),
    aal,
    exp: Date.now() + SESSION_MAX_AGE * 1000,
    iat: Date.now(),
  }
  await setCookie(SESSION_COOKIE, pack(token), SESSION_MAX_AGE)
}

export async function clearSession() {
  const jar = await cookies()
  jar.delete(SESSION_COOKIE)
  jar.delete(PENDING_COOKIE)
}

/* ---------- pending cookie (between password and 2FA code) ---------- */
export async function startPending(p: Omit<Pending, 'k' | 'exp'>) {
  const token: Pending = { ...p, k: 'p', exp: Date.now() + PENDING_MAX_AGE * 1000 }
  await setCookie(PENDING_COOKIE, pack(token), PENDING_MAX_AGE)
}

export async function readPending(): Promise<Pending | null> {
  const jar = await cookies()
  const p = unpack<Pending>(jar.get(PENDING_COOKIE)?.value)
  if (!p || p.k !== 'p' || p.exp < Date.now()) return null
  return p
}

export async function clearPending() {
  const jar = await cookies()
  jar.delete(PENDING_COOKIE)
}

/* ---------- who is logged in ---------- */
const userCache = new Map<string, { ok: boolean; at: number }>()

// Valid cookie + the account still exists and is not banned (checked at most once a minute)
export async function getAdmin(): Promise<Admin | null> {
  const jar = await cookies()
  const s = unpack<SessionToken>(jar.get(SESSION_COOKIE)?.value)
  if (!s || s.k !== 's' || s.exp < Date.now()) return null

  const admin: Admin = { id: s.id, email: s.email, aal: s.aal }
  const cacheKey = `${s.id}:${s.iat ?? 0}`
  const cached = userCache.get(cacheKey)
  if (cached && Date.now() - cached.at < 60_000) return cached.ok ? admin : null

  const { data, error } = await db().auth.admin.getUserById(s.id)
  if (error) {
    console.error('Account check failed:', error.message)
    return null
  }
  const u = data?.user
  const banned = !!u?.banned_until && new Date(u.banned_until) > new Date()
  const epoch = Number(u?.app_metadata?.session_epoch ?? 0)
  const fresh = (s.iat ?? 0) >= epoch // false after a password change made on another device
  const ok = !!u && u.email?.toLowerCase() === s.email && !banned && hasAdminRole(u) && fresh
  userCache.set(cacheKey, { ok, at: Date.now() })
  return ok ? admin : null
}

// For the API: logged in AND, if 2FA is mandatory, 2FA done
export async function requireAdmin(): Promise<Admin | null> {
  const a = await getAdmin()
  if (!a) return null
  if (needs2fa() && a.aal !== 'aal2') return null
  return a
}

export async function isAdmin(): Promise<boolean> {
  return !!(await requireAdmin())
}

export async function isMfaEnabled(userId: string): Promise<boolean> {
  try {
    const { data } = await db().auth.admin.mfa.listFactors({ userId })
    return !!data?.factors?.some((f) => f.factor_type === 'totp' && f.status === 'verified')
  } catch {
    return false
  }
}

/* ---------- 6-digit codes sent by email (e.g. to change the password) ---------- */
// The code itself is never stored: only its signature, in a short-lived cookie tied to this admin.
const CODE_COOKIE = 'resto_code'
const CODE_MAX_AGE = 60 * 10
type CodeToken = { k: 'c'; id: string; purpose: string; h: string; exp: number }

export async function issueEmailCode(adminId: string, purpose: string): Promise<string> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const token: CodeToken = { k: 'c', id: adminId, purpose, h: sign(`${code}:${adminId}:${purpose}`), exp: Date.now() + CODE_MAX_AGE * 1000 }
  await setCookie(CODE_COOKIE, pack(token), CODE_MAX_AGE)
  return code
}

export async function checkEmailCode(adminId: string, purpose: string, code: string): Promise<'ok' | 'wrong' | 'expired'> {
  const jar = await cookies()
  const t = unpack<CodeToken>(jar.get(CODE_COOKIE)?.value)
  if (!t || t.k !== 'c' || t.id !== adminId || t.purpose !== purpose || t.exp < Date.now()) return 'expired'
  return safeEqual(t.h, sign(`${code}:${adminId}:${purpose}`)) ? 'ok' : 'wrong'
}

export async function clearEmailCode() {
  const jar = await cookies()
  jar.delete(CODE_COOKIE)
}

/* ---------- invitations for new admins (link sent by email, valid 48 h) ---------- */
type InviteToken = { k: 'i'; email: string; by: string; exp: number }
const INVITE_HOURS = 48

export function makeInvite(email: string, by: string): string {
  const token: InviteToken = { k: 'i', email: email.trim().toLowerCase(), by, exp: Date.now() + INVITE_HOURS * 3_600_000 }
  return pack(token)
}

export function readInvite(token: string | null | undefined): InviteToken | null {
  const t = unpack<InviteToken>(token ?? undefined)
  if (!t || t.k !== 'i' || t.exp < Date.now() || !t.email) return null
  return t
}

/* ---------- log out every other device ---------- */
// Used after a password change: every session started before now stops working within a minute.
// The caller then starts a new session for the current device.
export async function revokeOtherSessions(userId: string) {
  const { data } = await db().auth.admin.getUserById(userId)
  const meta = { ...(data?.user?.app_metadata ?? {}), session_epoch: Date.now() }
  await db().auth.admin.updateUserById(userId, { app_metadata: meta })
  for (const k of userCache.keys()) if (k.startsWith(`${userId}:`)) userCache.delete(k)
}
