import { hours as defaultHours } from '@/data/site'

export type Slot = [string, string]
export type Closure = { from: string; to: string; reason: string }
export type Settings = {
  ordersPaused: boolean
  pauseMessage: string
  busyExtraMinutes: number
  bannerVisible: boolean
  bannerText: string
  weekHours: Slot[][] // index = day of the week, 0 = Sunday
  closures: Closure[]
}

export const DAY_NAMES = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] // Monday first

export const DEFAULT_SETTINGS: Settings = {
  ordersPaused: false,
  pauseMessage: '',
  busyExtraMinutes: 0,
  bannerVisible: false,
  bannerText: '',
  weekHours: defaultHours.map((h) => h.slots as Slot[]),
  closures: [],
}

// Same shape the old `hours` list had: { day, slots }[] indexed by weekday
export const toHours = (weekHours: Slot[][]) => weekHours.map((slots, i) => ({ day: DAY_NAMES[i], slots }))

export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function closureOn(date: string, closures: Closure[]): Closure | null {
  return closures.find((c) => date >= c.from && date <= c.to) ?? null
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

export function cleanWeekHours(raw: unknown): Slot[][] | null {
  if (!Array.isArray(raw) || raw.length !== 7) return null
  const out: Slot[][] = []
  for (const day of raw) {
    if (!Array.isArray(day)) return null
    const slots: Slot[] = []
    for (const s of day) {
      if (!Array.isArray(s) || s.length !== 2) return null
      const a = String(s[0])
      const b = String(s[1])
      if (!TIME.test(a) || !TIME.test(b) || a >= b) return null
      slots.push([a, b])
    }
    out.push(slots)
  }
  return out
}

export function cleanClosures(raw: unknown): Closure[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((c) => {
    if (!c || typeof c !== 'object') return []
    const { from, to, reason } = c as Record<string, unknown>
    if (typeof from !== 'string' || typeof to !== 'string' || !DATE.test(from) || !DATE.test(to) || from > to) return []
    return [{ from, to, reason: typeof reason === 'string' ? reason.slice(0, 80) : '' }]
  })
}