import { NextResponse } from 'next/server'
import { logActivity } from '@/lib/activity'
import { z } from 'zod'
import { db } from '@/lib/supabase'
import { hasAdminRole, passwordProblem, readInvite } from '@/lib/auth'
import { clientId, rateLimit } from '@/lib/rate-limit'

// A new admin accepts an invitation: the signed link proves the email, they choose a password.
const schema = z.object({ token: z.string().max(2000), password: z.string().max(200), confirm: z.string().max(200) })
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail('Requête invalide.')
  const { token, password, confirm } = parsed.data

  const rl = await rateLimit(`invite-accept:${await clientId()}`, 10, 900, true)
  if (!rl.ok) return fail('Trop d’essais. Réessayez dans 15 minutes.', 429)

  const invite = readInvite(token)
  if (!invite) return fail('Ce lien d’invitation a expiré ou n’est pas valide. Demandez une nouvelle invitation.', 410)
  if (password !== confirm) return fail('Les deux mots de passe ne sont pas identiques.')
  const problem = passwordProblem(password, invite.email)
  if (problem) return fail(problem)

  const sb = db()
  const { data, error } = await sb.auth.admin.listUsers({ perPage: 1000 })
  if (error) return fail('Erreur base de données.', 500)
  const existing = data.users.find((u) => (u.email ?? '').toLowerCase() === invite.email)

  if (existing) {
    // An account that already exists (e.g. a former admin invited again)
    if (hasAdminRole(existing)) return fail('Ce compte existe déjà. Connectez-vous avec votre mot de passe.', 409)
    const upd = await sb.auth.admin.updateUserById(existing.id, {
      password,
      app_metadata: { ...(existing.app_metadata ?? {}), role: 'admin' },
    })
    if (upd.error) return fail('Impossible de créer l’accès. Réessayez.', 500)
  } else {
    const created = await sb.auth.admin.createUser({
      email: invite.email,
      password,
      email_confirm: true, // the invitation link already proved the address
      app_metadata: { role: 'admin' },
    })
    if (created.error) {
      console.error('Invite create error:', created.error.message)
      return fail(/weak|pwned|leaked/i.test(created.error.message) ? 'Ce mot de passe est connu des pirates. Choisissez-en un autre.' : 'Impossible de créer l’accès. Réessayez.', 500)
    }
  }
  await logActivity(invite.email, 'account', `Accès créé (invité par ${invite.by})`)
  return NextResponse.json({ ok: true, email: invite.email })
}
