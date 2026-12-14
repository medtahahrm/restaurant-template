import { dict, formatDay, type Locale } from '@/lib/i18n'
import { closureOn, DEFAULT_SETTINGS, type Closure, type Slot } from '@/lib/settings-shared'
import { TIME_ZONE } from '@/data/site'

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
const pad = (n: number) => String(n).padStart(2, '0')

export type PickupDay = { value: string; label: string; times: string[] }

// Pickup days and times based on opening hours. Last pickup is 15 min before closing.
export function pickupDays(
  leadMinutes = 30,
  daysAhead = 7,
  weekHours: Slot[][] = DEFAULT_SETTINGS.weekHours,
  closures: Closure[] = [],
  locale: Locale = 'fr'
): PickupDay[] {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: TIME_ZONE }))
  const out: PickupDay[] = []

  for (let d = 0; d < daysAhead; d++) {
    const day = new Date(now)
    day.setDate(now.getDate() + d)
    const value = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
    if (closureOn(value, closures)) continue

    const earliest = d === 0 ? now.getHours() * 60 + now.getMinutes() + leadMinutes : 0
    const times: string[] = []

    for (const [open, close] of weekHours[day.getDay()]) {
      for (let m = toMin(open); m <= toMin(close) - 15; m += 15) {
        if (m >= earliest) times.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`)
      }
    }
    if (times.length === 0) continue

    const c = dict[locale].common
    const label =
      d === 0
        ? c.today
        : d === 1
          ? c.tomorrow
          : formatDay(day, locale, { weekday: true })

    out.push({ value, label, times })
  }
  return out
}