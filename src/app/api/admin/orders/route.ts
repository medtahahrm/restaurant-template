import { NextResponse } from 'next/server'
import { db } from '@/lib/supabase'
import { isAdmin } from '@/lib/auth'

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const since = new Date(Date.now() - 8 * 86_400_000).toISOString()
  const { data, error } = await db()
    .from('orders')
    .select('*')
    .gte('created_at', since)
    .neq('status', 'awaiting_payment') // payment page still open: not a real order yet
    .order('created_at', { ascending: false })
    .limit(200)

  if (error) {
    console.error('Admin list error:', error)
    return NextResponse.json({ error: 'Erreur base de données.' }, { status: 500 })
  }
  return NextResponse.json({ orders: await withNoShows(data ?? []) })
}

// Adds previous_no_shows: how many earlier orders from the same phone were never picked up
async function withNoShows(orders: { id: string; phone: string | null }[]) {
  const phones = [...new Set(orders.map((o) => o.phone).filter((p): p is string => !!p))]
  if (phones.length === 0) return orders.map((o) => ({ ...o, previous_no_shows: 0 }))
  const { data, error } = await db().from('orders').select('id, phone').eq('no_show', true).in('phone', phones)
  if (error) return orders.map((o) => ({ ...o, previous_no_shows: 0 })) // column not added yet
  const rows = (data ?? []) as { id: string; phone: string }[]
  return orders.map((o) => ({
    ...o,
    previous_no_shows: rows.filter((r) => r.phone === o.phone && r.id !== o.id).length,
  }))
}