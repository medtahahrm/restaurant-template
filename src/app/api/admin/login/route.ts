import { NextResponse } from 'next/server'
import { logActivity } from '@/lib/activity'
import { authClient, hasAdminRole, startPending, startSession } from '@/lib/auth'
import { clientId, hash, rateLimit } from '@/lib/rate-limit'

const BAD = 'Email ou mot de passe incorrect.'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}))
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  if (!email || !password || email.length > 200 || password.length > 200) {
    return NextResponse.json({ error: BAD }, { status: 400 })
  }

  const [byIp, byMail] = await Promise.all([
    rateLimit(`login-ip:${await clientId()}`, 10, 900, true),
    rateLimit(`login-mail:${hash(email)}`, 5, 900, true),
  ])
  if (byIp.unavailable || byMail.unavailable) {
    return NextResponse.json({ error: 'Service temporairement indisponible.' }, { status: 503 })
  }
  if (!byIp.ok || !byMail.ok) {
    const wait = Math.max(1, Math.ceil(Math.max(byIp.retryAfter, byMail.retryAfter) / 60))
    return NextResponse.json(
      { error: `Trop de tentatives. Réessayez dans ${wait} minute${wait > 1 ? 's' : ''}.` },
      { status: 429 }
    )
  }

  const sb = authClient()
  const { data, error } = await sb.auth.signInWithPassword({ email, password })
  if (error || !data.session || !data.user || !hasAdminRole(data.user)) {
    await sleep(800)
    return NextResponse.json({ error: BAD }, { status: 401 })
  }

  const userEmail = (data.user.email ?? email).toLowerCase()

  // Does this person have 2FA turned on?
  const factors = await sb.auth.mfa.listFactors()
  const totp = factors.data?.totp?.[0]
  if (totp) {
    await startPending({
      id: data.user.id,
      email: userEmail,
      at: data.session.access_token,
      rt: data.session.refresh_token,
      factorId: totp.id,
    })
    return NextResponse.json({ step: '2fa' })
  }

  await startSession({ id: data.user.id, email: userEmail }, 'aal1')
  await logActivity(userEmail, 'login', 'Connexion')
  await sb.auth.signOut({ scope: 'local' }).catch(() => {})
  return NextResponse.json({ step: 'done' })
}