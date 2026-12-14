import { dict, formatDay, type Locale } from '@/lib/i18n'
import { closureOn, DEFAULT_SETTINGS, type Closure, type Slot } from '@/lib/settings-shared'
import { TIME_ZONE } from '@/data/site'

export const RESERVATION = {
  leadMinutes: 60,
  maxDaysAhead: 45,
  stepMinutes: 30,
  lastSeatingBeforeClose: 60,
  maxParty: 12,
}

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
const pad = (n: number) => String(n).padStart(2, '0')
const fmtMin = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`

// Bookable times for a weekday (0 = Sunday)
export function timesForWeekday(dow: number, weekHours: Slot[][] = DEFAULT_SETTINGS.weekHours): string[] {
  const out: string[] = []
  for (const [open, close] of weekHours[dow]) {
    for (let m = toMin(open); m <= toMin(close) - RESERVATION.lastSeatingBeforeClose; m += RESERVATION.stepMinutes) {
      out.push(fmtMin(m))
    }
  }
  return out
}

export type ReservationDay = { value: string; label: string; times: string[] }

export function reservationDays(
  weekHours: Slot[][] = DEFAULT_SETTINGS.weekHours,
  closures: Closure[] = [],
  locale: Locale = 'fr'
): ReservationDay[] {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: TIME_ZONE }))
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const out: ReservationDay[] = []

  for (let d = 0; d <= RESERVATION.maxDaysAhead; d++) {
    const day = new Date(now)
    day.setDate(now.getDate() + d)
    const value = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
    if (closureOn(value, closures)) continue

    let times = timesForWeekday(day.getDay(), weekHours)
    if (d === 0) times = times.filter((t) => toMin(t) >= nowMin + RESERVATION.leadMinutes)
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