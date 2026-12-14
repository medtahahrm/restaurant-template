import { NextResponse } from 'next/server'
import { db } from '@/lib/supabase'

// For an uptime monitor (e.g. UptimeRobot, every 5 min): 200 when the site and database work, 503 otherwise.
// Gives no private information.
export const dynamic = 'force-dynamic'

export async function GET() {
  const started = Date.now()
  try {
    const { error } = await db().from('settings').select('id').limit(1)
    if (error) throw new Error(error.message)
    return NextResponse.json({ ok: true, database: 'ok', ms: Date.now() - started }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ ok: false, database: 'unreachable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
