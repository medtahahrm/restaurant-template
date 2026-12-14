import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { db } from '@/lib/supabase'
import { computeStats, loadOrders, resolveRange } from '@/lib/stats'

export async function GET(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const u = new URL(req.url)
  const r = resolveRange(u.searchParams.get('range') ?? '7d', u.searchParams.get('from'), u.searchParams.get('to'))
  try {
    const [orders, menu] = await Promise.all([
      loadOrders(r.from, r.to),
      db().from('dishes').select('name').eq('visible', true),
    ])
    const names = ((menu.data ?? []) as { name: string }[]).map((d) => d.name)
    return NextResponse.json(computeStats(orders, r.from, r.to, names))
  } catch (e) {
    console.error('Stats error:', e)
    return NextResponse.json({ error: 'Erreur base de données.' }, { status: 500 })
  }
}