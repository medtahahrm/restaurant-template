import { NextResponse } from 'next/server'
import { db } from '@/lib/supabase'
import { requireAdmin } from '@/lib/auth'

// History page: newest first, 50 at a time, optional filters by kind(s) and person
const KINDS = ['order', 'reservation', 'menu', 'settings', 'promo', 'account', 'security', 'login', 'photo']
const PAGE = 50

export async function GET(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const u = new URL(req.url)
  const before = Number(u.searchParams.get('before'))
  const kinds = (u.searchParams.get('kinds') ?? '').split(',').filter((k) => KINDS.includes(k))
  const actor = u.searchParams.get('actor') ?? ''

  const sb = db()
  let q = sb.from('activity_log').select('*').order('id', { ascending: false }).limit(PAGE)
  if (Number.isFinite(before) && before > 0) q = q.lt('id', before)
  if (kinds.length) q = q.in('kind', kinds)
  if (actor) q = q.eq('actor', actor)
  const { data, error } = await q
  if (error) {
    // table not created yet
    return NextResponse.json({ items: [], actors: [], missing: /activity_log/.test(error.message) })
  }

  // people who appear in the recent history (for the filter)
  const recent = await sb.from('activity_log').select('actor').order('id', { ascending: false }).limit(1000)
  const actors = [...new Set(((recent.data ?? []) as { actor: string }[]).map((r) => r.actor))].sort()

  return NextResponse.json({ items: data ?? [], actors, more: (data ?? []).length === PAGE, missing: false })
}
