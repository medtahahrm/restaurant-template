import { db, demoMode } from '@/lib/supabase'
import { cleanClosures, cleanWeekHours, DEFAULT_SETTINGS, type Settings } from '@/lib/settings-shared'

type Row = {
  orders_paused: boolean
  pause_message: string
  busy_extra_minutes: number
  banner_visible: boolean
  banner_text: string
  week_hours: unknown
  closures: unknown
}

// Server only. If the table is missing or unreachable, the site falls back to the defaults.
export async function getSettings(): Promise<Settings> {
  if (demoMode()) return DEFAULT_SETTINGS
  try {
    const { data, error } = await db().from('settings').select('*').eq('id', 1).maybeSingle()
    if (error) {
      console.error('Settings load error (did you run the SQL?):', error.message)
      return DEFAULT_SETTINGS
    }
    if (!data) return DEFAULT_SETTINGS
    const r = data as unknown as Row
    return {
      ordersPaused: !!r.orders_paused,
      pauseMessage: r.pause_message ?? '',
      busyExtraMinutes: Number(r.busy_extra_minutes) || 0,
      bannerVisible: !!r.banner_visible,
      bannerText: r.banner_text ?? '',
      weekHours: cleanWeekHours(r.week_hours) ?? DEFAULT_SETTINGS.weekHours,
      closures: cleanClosures(r.closures),
    }
  } catch (e) {
    console.error('Settings error:', e)
    return DEFAULT_SETTINGS
  }
}