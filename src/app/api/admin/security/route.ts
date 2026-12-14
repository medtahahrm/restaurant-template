import { site } from '@/data/site'
import { NextResponse } from 'next/server'
import { logActivity } from '@/lib/activity'
import { authClient, clearPending, getAdmin, needs2fa, readPending, startPending, startSession } from '@/lib/auth'
import { db } from '@/lib/supabase'
import { rateLimit } from '@/lib/rate-limit'

// Two-step login ("double authentification") managed entirely from the admin:
// add a phone (QR code), add a backup phone, remove a phone, switch the protection off.
// Supabase Auth does the cryptography behind the scenes; nothing has to be done in Supabase.

type Device = { id: string; name: string; added: string }
const fail = (error: string, status = 400, extra: object = {}) => NextResponse.json({ error, ...extra }, { status })
const WRONG_CODE = 'Code incorrect. Il change toutes les 30 secondes : tapez celui affiché maintenant dans l’application.'

async function devicesOf(userId: string): Promise<Device[]> {
  const { data, error } = await db().auth.admin.mfa.listFactors({ userId })
  if (error) {
    console.error('List factors error:', error.message)
    return []
  }
  return (data?.factors ?? [])
    .filter((f) => f.factor_type === 'totp' && f.status === 'verified')
    .map((f) => ({ id: f.id, name: f.friendly_name || 'Téléphone principal', added: f.created_at }))
}

// Checks the password, and the current 6-digit code when the account already has a phone.
// Returns a signed-in client at the right security level (needed by Supabase to add or remove phones).
type Unlocked =
  | { ok: true; sb: ReturnType<typeof authClient>; verified: { id: string; friendly_name?: string }[] }
  | { ok: false; error: string; status: number }

async function unlock(email: string, password: string, code: unknown): Promise<Unlocked> {
  const sb = authClient()
  const { data, error } = await sb.auth.signInWithPassword({ email, password })
  if (error || !data.session) return { ok: false, error: 'Mot de passe incorrect.', status: 401 }

  const verified = (await sb.auth.mfa.listFactors()).data?.totp ?? []
  if (verified.length) {
    const c = typeof code === 'string' ? code.replace(/\s/g, '') : ''
    if (!/^\d{6}$/.test(c)) return { ok: false, error: 'Entrez le code à 6 chiffres affiché dans votre application.', status: 400 }
    let ok = false
    for (const f of verified) {
      if (!(await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code: c })).error) {
        ok = true
        break
      }
    }
    if (!ok) return { ok: false, error: WRONG_CODE, status: 401 }
  }
  return { ok: true, sb, verified }
}

export async function GET() {
  const admin = await getAdmin()
  if (!admin) return fail('unauthorized', 401)
  const devices = await devicesOf(admin.id)
  return NextResponse.json({ enabled: devices.length > 0, devices, required: needs2fa(), aal: admin.aal })
}

export async function POST(req: Request) {
  const admin = await getAdmin()
  if (!admin) return fail('unauthorized', 401)
  const body = await req.json().catch(() => ({}))
  const password = typeof body.password === 'string' ? body.password : ''

  /* Add a phone: returns the QR code to scan */
  if (body.step === 'start') {
    if (!password) return fail('Entrez votre mot de passe.')
    const rl = await rateLimit(`mfa-setup:${admin.id}`, 8, 900, true)
    if (!rl.ok) return fail('Trop d’essais. Réessayez dans 15 minutes.', 429)

    const u = await unlock(admin.email, password, body.code)
    if (!u.ok) return fail(u.error, u.status)
    const { sb, verified } = u
    if (verified.length >= 5) return fail('5 téléphones maximum. Retirez-en un d’abord.')

    // forget abandoned attempts, then pick a name not used yet
    const all = (await sb.auth.mfa.listFactors()).data?.all ?? []
    for (const f of all) if (f.status === 'unverified') await sb.auth.mfa.unenroll({ factorId: f.id })
    const wanted = (typeof body.name === 'string' ? body.name.trim().slice(0, 40) : '') || `Téléphone ${verified.length + 1}`
    const taken = new Set(verified.map((f) => f.friendly_name))
    const name = taken.has(wanted) ? `${wanted} (${verified.length + 1})` : wanted

    const enroll = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: name, issuer: site.name })
    if (enroll.error || !enroll.data) {
      console.error('MFA enroll error:', enroll.error)
      return fail('Impossible de préparer le QR code. Réessayez.', 500)
    }
    const { data: s } = await sb.auth.getSession()
    if (!s.session) return fail('Session expirée. Recommencez.', 401)
    await startPending({ id: admin.id, email: admin.email, at: s.session.access_token, rt: s.session.refresh_token, factorId: enroll.data.id })
    return NextResponse.json({ qr: enroll.data.totp.qr_code, secret: enroll.data.totp.secret, name })
  }

  /* Confirm the new phone with the code it shows */
  if (body.step === 'verify') {
    const code = typeof body.code === 'string' ? body.code.replace(/\s/g, '') : ''
    if (!/^\d{6}$/.test(code)) return fail('Entrez le code à 6 chiffres.')
    const pending = await readPending()
    if (!pending || pending.id !== admin.id) return fail('Le QR code a expiré (10 minutes). Recommencez.', 401)

    const rl = await rateLimit(`totp:${admin.id}`, 6, 300, true)
    if (!rl.ok) return fail('Trop d’essais. Réessayez dans 5 minutes.', 429)

    const sb = authClient()
    const set = await sb.auth.setSession({ access_token: pending.at, refresh_token: pending.rt })
    if (set.error) return fail('Le QR code a expiré. Recommencez.', 401)
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: pending.factorId, code })
    if (error) return fail(WRONG_CODE, 401)

    await clearPending()
    await startSession({ id: admin.id, email: admin.email }, 'aal2')
    await sb.auth.signOut({ scope: 'local' }).catch(() => {})
    await logActivity(admin.email, 'security', 'Téléphone ajouté pour la double authentification')
    return NextResponse.json({ ok: true })
  }

  /* Remove one phone, or all of them (switch off) */
  if (body.step === 'remove' || body.step === 'disable') {
    if (!password) return fail('Entrez votre mot de passe.')
    const rl = await rateLimit(`mfa-setup:${admin.id}`, 8, 900, true)
    if (!rl.ok) return fail('Trop d’essais. Réessayez dans 15 minutes.', 429)

    const u = await unlock(admin.email, password, body.code)
    if (!u.ok) return fail(u.error, u.status)
    const { sb, verified } = u

    const targets = body.step === 'disable' ? verified : verified.filter((f) => f.id === body.factorId)
    if (targets.length === 0) return fail('Téléphone introuvable.')
    if (needs2fa() && targets.length === verified.length) {
      return fail('La protection est obligatoire sur ce site : gardez au moins un téléphone.')
    }
    for (const f of targets) {
      const r = await sb.auth.mfa.unenroll({ factorId: f.id })
      if (r.error) {
        console.error('MFA unenroll error:', r.error)
        return fail('Impossible de retirer ce téléphone. Réessayez.', 500)
      }
    }
    const left = verified.length - targets.length
    await startSession({ id: admin.id, email: admin.email }, left > 0 ? 'aal2' : 'aal1')
    await sb.auth.signOut({ scope: 'local' }).catch(() => {})
    await logActivity(admin.email, 'security', left > 0 ? `${targets.length} téléphone retiré de la double authentification` : 'Double authentification désactivée')
    return NextResponse.json({ ok: true, left })
  }

  return fail('Requête invalide.')
}
