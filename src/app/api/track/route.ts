import { TIME_ZONE } from '@/data/site'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { headers } from 'next/headers'
import { db, demoMode } from '@/lib/supabase'

// Counts one page view (see src/components/Analytics.tsx). Anonymous: page, source, language,
// device type. Nothing about the visitor is stored. Needs supabase/setup.sql.
const schema = z.object({
  path: z.string().max(80).regex(/^\/[a-z0-9/_-]*$/i),
  source: z.string().max(40).regex(/^[a-z0-9.-]+$/),
  lang: z.string().max(5).regex(/^[a-z-]+$/),
  device: z.enum(['mobile', 'tablet', 'desktop']),
})

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp/i

export async function POST(req: Request) {
  const ok = new NextResponse(null, { status: 204 })
  if (demoMode()) return ok
  if (BOT.test((await headers()).get('user-agent') ?? '')) return ok
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return ok
  const d = parsed.data
  const day = new Date().toLocaleDateString('en-CA', { timeZone: TIME_ZONE }) // YYYY-MM-DD, restaurant time
  const { error } = await db().rpc('track_view', { p_day: day, p_path: d.path, p_source: d.source, p_lang: d.lang, p_device: d.device })
  if (error && !/track_view|page_views/.test(error.message)) console.error('Track error:', error.message)
  return ok // never bother the visitor with errors, statistics are not worth it
}
