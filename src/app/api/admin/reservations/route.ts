import { NextResponse } from 'next/server'
import { db } from '@/lib/supabase'
import { isAdmin } from '@/lib/auth'

export async function GET(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const sb = db()

  // Only the number of pending requests (used for the badge)
  if (new URL(req.url).searchParams.get('count')) {
    const { count } = await sb
      .from('reservations')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending')
    return NextResponse.json({ pending: count ?? 0 })
  }

  const since = new Date(Date.now() - 86_400_000).toISOString()
  const { data, error } = await sb
    .from('reservations')
    .select('*')
    .or(`reserved_at.gte.${since},status.eq.pending`)
    .order('reserved_at', { ascending: true })
    .limit(300)

  if (error) {
    console.error('Admin reservations list error:', error)
    return NextResponse.json({ error: 'Erreur base de données.' }, { status: 500 })
  }
  return NextResponse.json({ reservations: data })
}