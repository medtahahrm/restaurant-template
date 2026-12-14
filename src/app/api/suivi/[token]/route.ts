import { NextResponse } from 'next/server'
import { db } from '@/lib/supabase'

// Tiny status check used by the tracking page every few seconds: just the status, nothing personal.
// The token is the long random id from the customer's link, so nobody can guess other orders.
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[0-9a-f-]{36}$/i.test(token)) return NextResponse.json({ error: 'not found' }, { status: 404 })

  const sb = db()
  const o = await sb.from('orders').select('status').eq('public_token', token).maybeSingle()
  const status =
    (o.data as { status: string } | null)?.status ??
    ((await sb.from('reservations').select('status').eq('public_token', token).maybeSingle()).data as { status: string } | null)?.status

  if (!status) return NextResponse.json({ error: 'not found' }, { status: 404 })
  return NextResponse.json({ status }, { headers: { 'Cache-Control': 'no-store' } })
}
