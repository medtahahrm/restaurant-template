import { NextResponse } from 'next/server'
import { logActivity } from '@/lib/activity'
import { authClient, clearPending, readPending, startSession } from '@/lib/auth'
import { rateLimit } from '@/lib/rate-limit'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}))
  const code = typeof body.code === 'string' ? body.code.replace(/\s/g, '') : ''
  if (!/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: 'Entrez le code à 6 chiffres.' }, { status: 400 })
  }

  const pending = await readPending()
  if (!pending) {
    return NextResponse.json({ error: 'Session expirée. Recommencez la connexion.', expired: true }, { status: 401 })
  }

  const rl = await rateLimit(`totp:${pending.id}`, 5, 300, true)
  if (!rl.ok) {
    return NextResponse.json({ error: 'Trop d’essais. Réessayez dans quelques minutes.' }, { status: 429 })
  }

  const sb = authClient()
  const set = await sb.auth.setSession({ access_token: pending.at, refresh_token: pending.rt })
  if (set.error) {
    await clearPending()
    return NextResponse.json({ error: 'Session expirée. Recommencez la connexion.', expired: true }, { status: 401 })
  }

  // Any registered phone (main or backup) can be used
  const phones = (await sb.auth.mfa.listFactors()).data?.totp ?? []
  const ids = phones.length ? phones.map((f) => f.id) : [pending.factorId]
  let ok = false
  for (const factorId of ids) {
    if (!(await sb.auth.mfa.challengeAndVerify({ factorId, code })).error) {
      ok = true
      break
    }
  }
  if (!ok) {
    await sleep(500)
    return NextResponse.json(
      { error: 'Code incorrect. Il change toutes les 30 secondes : tapez celui affiché maintenant.' },
      { status: 401 }
    )
  }

  await clearPending()
  await startSession({ id: pending.id, email: pending.email }, 'aal2')
  await logActivity(pending.email, 'login', 'Connexion (avec code du téléphone)')
  await sb.auth.signOut({ scope: 'local' }).catch(() => {})
  return NextResponse.json({ step: 'done' })
}