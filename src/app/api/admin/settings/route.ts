import { NextResponse } from 'next/server'
import { logActivity } from '@/lib/activity'
import { z } from 'zod'
import { db } from '@/lib/supabase'
import { requireAdmin } from '@/lib/auth'
import { getSettings } from '@/lib/settings'

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const slot = z.tuple([time, time]).refine(([a, b]) => a < b)
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

const patchSchema = z
  .object({
    ordersPaused: z.boolean(),
    pauseMessage: z.string().trim().max(200),
    busyExtraMinutes: z.number().int().min(0).max(180),
    bannerVisible: z.boolean(),
    bannerText: z.string().trim().max(120),
    weekHours: z.array(z.array(slot).max(3)).length(7),
    closures: z
      .array(z.object({ from: date, to: date, reason: z.string().trim().max(80) }).refine((c) => c.from <= c.to))
      .max(40),
  })
  .partial()

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  return NextResponse.json({ settings: await getSettings() })
}

export async function POST(req: Request) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const parsed = patchSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Données invalides. Vérifiez les heures et les dates.' }, { status: 400 })
  const p = parsed.data

  const row: Record<string, unknown> = { id: 1, updated_at: new Date().toISOString(), updated_by: admin.email }
  if (p.ordersPaused !== undefined) row.orders_paused = p.ordersPaused
  if (p.pauseMessage !== undefined) row.pause_message = p.pauseMessage
  if (p.busyExtraMinutes !== undefined) row.busy_extra_minutes = p.busyExtraMinutes
  if (p.bannerVisible !== undefined) row.banner_visible = p.bannerVisible
  if (p.bannerText !== undefined) row.banner_text = p.bannerText
  if (p.weekHours) row.week_hours = p.weekHours.map((d) => [...d].sort((a, b) => a[0].localeCompare(b[0])))
  if (p.closures) row.closures = [...p.closures].sort((a, b) => a.from.localeCompare(b.from))

  const { error } = await db().from('settings').upsert(row)
  if (error) {
    console.error('Settings save error:', error.message)
    return NextResponse.json({ error: 'Erreur base de données.' }, { status: 500 })
  }
  const changes = [
    p.ordersPaused !== undefined && (p.ordersPaused ? 'commandes en ligne SUSPENDUES' : 'commandes en ligne réactivées'),
    p.busyExtraMinutes !== undefined && (p.busyExtraMinutes ? `mode occupé +${p.busyExtraMinutes} min` : 'mode occupé désactivé'),
    p.pauseMessage !== undefined && 'message de pause modifié',
    (p.bannerVisible !== undefined || p.bannerText !== undefined) && 'bandeau d’information modifié',
    p.weekHours && 'horaires d’ouverture modifiés',
    p.closures && 'fermetures exceptionnelles modifiées',
  ].filter(Boolean)
  if (changes.length) await logActivity(admin.email, 'settings', `Réglages : ${changes.join(' · ')}`)
  return NextResponse.json({ settings: await getSettings() })
}