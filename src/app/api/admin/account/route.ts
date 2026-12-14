import { NextResponse } from 'next/server'
import { logActivity } from '@/lib/activity'
import { z } from 'zod'
import { db } from '@/lib/supabase'
import {
  checkEmailCode,
  clearEmailCode,
  hasAdminRole,
  isOwnerEmail,
  issueEmailCode,
  makeInvite,
  passwordProblem,
  requireAdmin,
  revokeOtherSessions,
  startSession,
} from '@/lib/auth'
import { codeEmail, inviteEmail, passwordChangedEmail, sendEmail } from '@/lib/email'
import { siteUrl } from '@/lib/email-layout'
import { rateLimit } from '@/lib/rate-limit'

// "Mon compte" page: change my password (with a code sent by email) and manage the admin team.

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })
const EMAIL_FAIL =
  "L'email n'a pas pu être envoyé. Tant que le domaine d'envoi n'est pas configuré, les emails ne partent que vers l'adresse du propriétaire du compte Resend."

type Member = { id: string; email: string; owner: boolean; me: boolean; twoFactor: boolean; since: string }

async function team(meId: string): Promise<Member[]> {
  const sb = db()
  const { data, error } = await sb.auth.admin.listUsers({ perPage: 1000 })
  if (error) throw new Error(error.message)
  const admins = data.users.filter((u) => hasAdminRole(u))
  return Promise.all(
    admins.map(async (u) => {
      const f = await sb.auth.admin.mfa.listFactors({ userId: u.id })
      const twoFactor = !!f.data?.factors?.some((x) => x.factor_type === 'totp' && x.status === 'verified')
      const email = (u.email ?? '').toLowerCase()
      return { id: u.id, email, owner: isOwnerEmail(email), me: u.id === meId, twoFactor, since: u.created_at }
    })
  ).then((list) => list.sort((a, b) => Number(b.owner) - Number(a.owner) || a.since.localeCompare(b.since)))
}

export async function GET() {
  const admin = await requireAdmin()
  if (!admin) return fail('unauthorized', 401)
  try {
    return NextResponse.json({ email: admin.email, team: await team(admin.id) })
  } catch (e) {
    console.error('Team load error:', e)
    return fail('Erreur base de données.', 500)
  }
}

const opSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('password.code') }),
  z.object({ op: z.literal('password.change'), code: z.string(), password: z.string().max(200), confirm: z.string().max(200) }),
  z.object({ op: z.literal('invite'), email: z.string().trim().toLowerCase().email().max(200) }),
  z.object({ op: z.literal('remove'), id: z.string().uuid() }),
])

export async function POST(req: Request) {
  const admin = await requireAdmin()
  if (!admin) return fail('unauthorized', 401)
  const parsed = opSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail('Vérifiez les informations saisies (par exemple l’adresse email).')
  const p = parsed.data
  const sb = db()

  /* 1. Send a 6-digit code to my email */
  if (p.op === 'password.code') {
    const rl = await rateLimit(`pw-code:${admin.id}`, 3, 900, true)
    if (!rl.ok) return fail('Trop de codes demandés. Réessayez dans 15 minutes.', 429)
    const code = await issueEmailCode(admin.id, 'password')
    const { subject, html } = codeEmail(code)
    if (!(await sendEmail(admin.email, subject, html))) return fail(EMAIL_FAIL, 500)
    return NextResponse.json({ ok: true, sentTo: admin.email })
  }

  /* 2. Check the code and set the new password */
  if (p.op === 'password.change') {
    const rl = await rateLimit(`pw-change:${admin.id}`, 6, 900, true)
    if (!rl.ok) return fail('Trop d’essais. Réessayez dans 15 minutes.', 429)
    const code = p.code.replace(/\s/g, '')
    const check = await checkEmailCode(admin.id, 'password', code)
    if (check === 'expired') return fail('Le code a expiré. Demandez-en un nouveau.')
    if (check === 'wrong') return fail('Code incorrect. Vérifiez l’email reçu.')
    if (p.password !== p.confirm) return fail('Les deux mots de passe ne sont pas identiques.')
    const problem = passwordProblem(p.password, admin.email)
    if (problem) return fail(problem)

    const { error } = await sb.auth.admin.updateUserById(admin.id, { password: p.password })
    if (error) {
      console.error('Password update error:', error.message)
      return fail(/weak|pwned|leaked/i.test(error.message) ? 'Ce mot de passe est connu des pirates. Choisissez-en un autre.' : 'Impossible de changer le mot de passe.', 500)
    }
    await clearEmailCode()
    // other phones / computers are logged out; this device gets a fresh session
    await revokeOtherSessions(admin.id)
    await startSession({ id: admin.id, email: admin.email }, admin.aal)
    const notice = passwordChangedEmail()
    await sendEmail(admin.email, notice.subject, notice.html)
    await logActivity(admin.email, 'account', 'Mot de passe changé')
    return NextResponse.json({ ok: true })
  }

  /* 3. Invite a new admin: they receive a link valid 48 h */
  if (p.op === 'invite') {
    const rl = await rateLimit(`invite:${admin.id}`, 10, 3600, true)
    if (!rl.ok) return fail('Trop d’invitations. Réessayez plus tard.', 429)
    try {
      if ((await team(admin.id)).some((m) => m.email === p.email)) return fail('Cette personne est déjà administrateur.')
    } catch {
      return fail('Erreur base de données.', 500)
    }
    const link = `${siteUrl()}/rejoindre?t=${encodeURIComponent(makeInvite(p.email, admin.email))}`
    const { subject, html } = inviteEmail(link, admin.email)
    if (!(await sendEmail(p.email, subject, html))) return fail(EMAIL_FAIL, 500)
    await logActivity(admin.email, 'account', `Invitation envoyée à ${p.email}`)
    return NextResponse.json({ ok: true })
  }

  /* 4. Remove an admin (never yourself, never an owner) */
  if (p.id === admin.id) return fail('Vous ne pouvez pas vous retirer vous-même.')
  const { data, error } = await sb.auth.admin.getUserById(p.id)
  if (error || !data.user) return fail('Administrateur introuvable.', 404)
  if (isOwnerEmail(data.user.email ?? '')) return fail('Le propriétaire du site ne peut pas être retiré.')
  const meta = { ...(data.user.app_metadata ?? {}), role: null }
  const upd = await sb.auth.admin.updateUserById(p.id, { app_metadata: meta })
  if (upd.error) return fail('Impossible de retirer cet administrateur.', 500)
  await logActivity(admin.email, 'account', `Accès retiré à ${data.user.email}`)
  return NextResponse.json({ ok: true })
}
