import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { db } from '@/lib/supabase'
import { addDays, resolveRange } from '@/lib/stats'

// Visitor statistics for admin > Statistiques (same periods as the sales figures)
type Row = { day: string; path: string; source: string; lang: string; device: string; views: number }

const sum = (rows: Row[], key: keyof Row, filter: (r: Row) => boolean = () => true) => {
  const m = new Map<string, number>()
  for (const r of rows.filter(filter)) m.set(String(r[key]), (m.get(String(r[key])) ?? 0) + r.views)
  return [...m].map(([name, views]) => ({ name, views })).sort((a, b) => b.views - a.views)
}

export async function GET(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const u = new URL(req.url)
  const r = resolveRange(u.searchParams.get('range') ?? '7d', u.searchParams.get('from'), u.searchParams.get('to'))

  const { data, error } = await db().from('page_views').select('*').gte('day', r.from).lte('day', r.to).limit(20000)
  if (error) {
    // Table not created yet: say so instead of showing an error
    if (/page_views/.test(error.message)) return NextResponse.json({ ready: false })
    console.error('Visits error:', error.message)
    return NextResponse.json({ error: 'Erreur base de données.' }, { status: 500 })
  }
  const rows = (data ?? []) as Row[]

  const days: { day: string; views: number; visits: number }[] = []
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) {
    const today = rows.filter((x) => x.day === d)
    days.push({
      day: d,
      views: today.reduce((s, x) => s + x.views, 0),
      visits: today.filter((x) => x.source !== 'internal').reduce((s, x) => s + x.views, 0),
    })
  }
  const landing = (x: Row) => x.source !== 'internal' // first page of a visit

  return NextResponse.json({
    ready: true,
    totals: {
      views: rows.reduce((s, x) => s + x.views, 0),
      visits: rows.filter(landing).reduce((s, x) => s + x.views, 0),
    },
    days,
    pages: sum(rows, 'path').slice(0, 8),
    sources: sum(rows, 'source', landing).slice(0, 8),
    langs: sum(rows, 'lang', landing),
    devices: sum(rows, 'device', landing),
  })
}
