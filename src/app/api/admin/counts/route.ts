import { NextResponse } from 'next/server'
import { db } from '@/lib/supabase'
import { isAdmin } from '@/lib/auth'
import { getSettings } from '@/lib/settings'

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const sb = db()
  const [o, r, s] = await Promise.all([
    sb.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    sb.from('reservations').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    getSettings(),
  ])
  return NextResponse.json({
    orders: o.count ?? 0,
    reservations: r.count ?? 0,
    paused: s.ordersPaused,
    busy: s.busyExtraMinutes,
  })
}