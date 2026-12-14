import { headers } from 'next/headers'

export async function rawIp(): Promise<string | undefined> {
  const h = await headers()
  return (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || undefined
}

// No secret key set = check disabled (local development). A set key with no valid token = refused.
export async function verifyTurnstile(token: string | undefined, ip?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return true
  if (!token) return false
  try {
    const body = new URLSearchParams({ secret, response: token })
    if (ip) body.set('remoteip', ip)
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
      cache: 'no-store',
    })
    const data = await res.json()
    return !!data.success
  } catch (e) {
    console.error('Turnstile check failed:', e)
    return false
  }
}