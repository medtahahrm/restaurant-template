import { createHmac } from 'crypto'
import { alertOwner } from '@/lib/alert'
import { headers } from 'next/headers'
import { db } from '@/lib/supabase'

export function hash(value: string) {
  return createHmac('sha256', process.env.SESSION_SECRET ?? 'dev-only').update(value).digest('hex').slice(0, 32)
}

// Anonymous device id: a hash of the visitor's IP, so no raw IP is stored
export async function clientId(): Promise<string> {
  const h = await headers()
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || 'unknown'
  return hash(ip)
}

export type Limit = { ok: boolean; retryAfter: number; unavailable?: boolean }

export async function rateLimit(key: string, limit: number, windowSeconds: number, failClosed = false): Promise<Limit> {
  const { data, error } = await db().rpc('rate_limit_hit', {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  })
  const row = Array.isArray(data) ? data[0] : data
  if (error || !row) {
    console.error('rate_limit_hit failed (did you run the SQL?):', error)
    await alertOwner('ratelimit', 'La protection anti-abus ne répond plus (base de données ?)', error?.message ?? 'aucune réponse')
    return failClosed ? { ok: false, retryAfter: 0, unavailable: true } : { ok: true, retryAfter: 0 }
  }
  return { ok: !!row.allowed, retryAfter: Number(row.retry_after ?? 0) }
}