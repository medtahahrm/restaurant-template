import { db } from '@/lib/supabase'
import { getSettings } from '@/lib/settings'
import { closureOn } from '@/lib/settings-shared'
import { CustomerError } from '@/lib/customer-errors'
import type { OrderInput } from './validation'
import { TIME_ZONE, site } from '@/data/site'

export class OrderError extends CustomerError {}

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))

// Convert a local date (site time zone) + time to a real UTC instant
function luxToUtc(day: string, time: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  const guess = Date.UTC(y, m - 1, d, hh, mm)
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date(guess))
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value)
  const asLux = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'))
  return new Date(guess - (asLux - guess))
}

// staff: orders typed in by the restaurant itself (no minimum delay, no busy-mode delay)
export async function validatePickup(day: string, time: string, opts: { staff?: boolean } = {}): Promise<Date> {
  const s = await getSettings()
  const [y, m, d] = day.split('-').map(Number)
  const probe = new Date(Date.UTC(y, m - 1, d))
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) {
    throw new OrderError('fieldPickupDay')
  }
  if (closureOn(day, s.closures)) throw new OrderError('closedThatDay')

  const t = toMin(time)
  const open = s.weekHours[probe.getUTCDay()].some(
    ([a, b]) => t >= toMin(a) && t <= toMin(b) - 15 && t % 15 === 0
  )
  if (!open) throw new OrderError('notOpenAtTime')

  const at = luxToUtc(day, time)
  const now = Date.now()
  const lead = opts.staff ? -10 : 25 + s.busyExtraMinutes
  if (at.getTime() < now + lead * 60_000) {
    throw new OrderError(opts.staff ? 'timePassed' : 'timeTooSoon')
  }
  if (at.getTime() > now + 8 * 86_400_000) throw new OrderError('dateTooFar')
  return at
}

type DishRow = {
  id: string
  name: string
  price_cents: number
  sold_out: boolean
  visible: boolean
  categories: { title: string; allow_supplements: boolean; visible: boolean } | null
}
type SuppRow = { id: string; name: string; price_cents: number; available: boolean }

// Prices come from the database, never from the browser
export async function priceItems(items: OrderInput['items']) {
  const sb = db()
  const dishIds = [...new Set(items.map((i) => i.dishId))]
  const extraIds = [...new Set(items.flatMap((i) => i.extras))]

  const [d, s] = await Promise.all([
    sb.from('dishes').select('id, name, price_cents, sold_out, visible, categories(title, allow_supplements, visible)').in('id', dishIds),
    extraIds.length ? sb.from('supplements').select('id, name, price_cents, available').in('id', extraIds) : Promise.resolve({ data: [], error: null }),
  ])
  if (d.error || s.error) throw new Error('Menu indisponible.')

  const dishes = new Map(((d.data ?? []) as unknown as DishRow[]).map((x) => [x.id, x]))
  const supps = new Map(((s.data ?? []) as unknown as SuppRow[]).map((x) => [x.id, x]))

  let totalCents = 0
  const lines = items.map((it) => {
    const dish = dishes.get(it.dishId)
    if (!dish || !dish.visible || !dish.categories?.visible) {
      throw new OrderError('dishGone')
    }
    if (dish.sold_out) throw new OrderError('dishSoldOut', { name: dish.name })

    const ids = [...new Set(it.extras)]
    if (ids.length > 0 && !dish.categories.allow_supplements) throw new OrderError('noExtras', { name: dish.name })
    const extras = ids.map((id) => {
      const e = supps.get(id)
      if (!e || !e.available) throw new OrderError('extraGone')
      return e
    })

    const unit = dish.price_cents + extras.reduce((sum, e) => sum + e.price_cents, 0)
    const line = unit * it.qty
    totalCents += line
    return {
      category: dish.categories.title,
      name: dish.name,
      extras: extras.map((e) => e.name),
      note: it.note,
      qty: it.qty,
      unit_cents: unit,
      line_cents: line,
    }
  })

  const vatCents = totalCents - Math.round(totalCents / (1 + site.vatPercent / 100)) // VAT included in prices
  return { lines, totalCents, vatCents }
}