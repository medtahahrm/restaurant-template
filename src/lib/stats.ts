import { db } from '@/lib/supabase'
import { isGiftCode } from '@/lib/promo-shared'
import { TIME_ZONE } from '@/data/site'

const TZ = TIME_ZONE
// Orders that count as sales: accepted, ready, collected
export const COUNTED = ['accepted', 'ready', 'completed']

type Item = { name: string; extras: string[]; qty: number; line_cents: number }
export type StatOrder = {
  number: number
  status: string
  pickup_at: string
  payment: 'cash' | 'card' | 'online'
  items: Item[]
  total_cents: number
  vat_cents: number
  discount_cents?: number | null
  promo_code?: string | null
  source?: string | null
}

export type Stats = {
  range: { from: string; to: string }
  totals: {
    orders: number
    revenue_cents: number
    vat_cents: number
    avg_cents: number
    items: number
    pending: number
    refused: number
    cancelled: number
  }
  days: { day: string; orders: number; revenue_cents: number }[]
  top: { name: string; qty: number; revenue_cents: number }[]
  payments: Record<'cash' | 'card' | 'online', { orders: number; revenue_cents: number }>
  hours: number[]
  // dishes on the menu today that sold nothing in the period
  unsold: string[]
  // each promo code / gift voucher used: orders, discount given, sales it brought
  promos: { code: string; gift: boolean; orders: number; discount_cents: number; revenue_cents: number }[]
  sources: { web: { orders: number; revenue_cents: number }; phone: { orders: number; revenue_cents: number } }
}

export const luxDay = (v: string | number | Date) => new Date(v).toLocaleDateString('en-CA', { timeZone: TZ })
const hourFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' })
export const luxHour = (iso: string) => Number(hourFmt.format(new Date(iso)))

export function addDays(ymd: string, n: number) {
  const d = new Date(`${ymd}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

const YMD = /^\d{4}-\d{2}-\d{2}$/

export function resolveRange(range: string, from?: string | null, to?: string | null) {
  const today = luxDay(Date.now())
  switch (range) {
    case 'today':
      return { from: today, to: today }
    case '30d':
      return { from: addDays(today, -29), to: today }
    case 'month':
      return { from: today.slice(0, 8) + '01', to: today }
    case 'last_month': {
      const end = addDays(today.slice(0, 8) + '01', -1)
      return { from: end.slice(0, 8) + '01', to: end }
    }
    case 'custom': {
      if (from && to && YMD.test(from) && YMD.test(to) && from <= to) {
        const max = addDays(from, 365)
        return { from, to: to > max ? max : to }
      }
      return { from: addDays(today, -6), to: today }
    }
    default:
      return { from: addDays(today, -6), to: today }
  }
}

// Reads by pickup day, page by page (the database returns at most 1000 rows at a time)
export async function loadOrders(from: string, to: string): Promise<StatOrder[]> {
  const lo = new Date(`${addDays(from, -1)}T00:00:00Z`).toISOString()
  const hi = new Date(`${addDays(to, 2)}T00:00:00Z`).toISOString()
  const all: StatOrder[] = []

  for (let page = 0; page < 10; page++) {
    const { data, error } = await db()
      .from('orders')
      .select('*')
      .gte('pickup_at', lo)
      .lt('pickup_at', hi)
      .order('pickup_at', { ascending: true })
      .range(page * 1000, page * 1000 + 999)
    if (error) throw new Error(error.message)
    const rows = (data ?? []) as unknown as StatOrder[]
    all.push(...rows)
    if (rows.length < 1000) break
  }

  return all.filter((o) => {
    const d = luxDay(o.pickup_at)
    return d >= from && d <= to
  })
}

// menuDishes: names of the dishes currently on the menu (to list the ones that sold nothing)
export function computeStats(orders: StatOrder[], from: string, to: string, menuDishes: string[] = []): Stats {
  const counted = orders.filter((o) => COUNTED.includes(o.status))

  const days = new Map<string, { orders: number; revenue_cents: number }>()
  for (let d = from; d <= to; d = addDays(d, 1)) days.set(d, { orders: 0, revenue_cents: 0 })

  const dishes = new Map<string, { qty: number; revenue_cents: number }>()
  const payments = { cash: { orders: 0, revenue_cents: 0 }, card: { orders: 0, revenue_cents: 0 }, online: { orders: 0, revenue_cents: 0 } }
  const hours = Array.from({ length: 24 }, () => 0)
  const promos = new Map<string, { orders: number; discount_cents: number; revenue_cents: number }>()
  const sources = { web: { orders: 0, revenue_cents: 0 }, phone: { orders: 0, revenue_cents: 0 } }
  let revenue = 0
  let vat = 0
  let items = 0

  for (const o of counted) {
    revenue += o.total_cents
    vat += o.vat_cents
    const day = days.get(luxDay(o.pickup_at))
    if (day) {
      day.orders += 1
      day.revenue_cents += o.total_cents
    }
    const p = o.payment === 'online' ? payments.online : o.payment === 'card' ? payments.card : payments.cash
    p.orders += 1
    p.revenue_cents += o.total_cents
    hours[luxHour(o.pickup_at)] += 1
    const src = o.source === 'phone' ? sources.phone : sources.web
    src.orders += 1
    src.revenue_cents += o.total_cents
    if (o.promo_code) {
      const pr = promos.get(o.promo_code) ?? { orders: 0, discount_cents: 0, revenue_cents: 0 }
      pr.orders += 1
      pr.discount_cents += o.discount_cents ?? 0
      pr.revenue_cents += o.total_cents
      promos.set(o.promo_code, pr)
    }

    for (const i of o.items) {
      items += i.qty
      const cur = dishes.get(i.name) ?? { qty: 0, revenue_cents: 0 }
      cur.qty += i.qty
      cur.revenue_cents += i.line_cents
      dishes.set(i.name, cur)
    }
  }

  return {
    range: { from, to },
    totals: {
      orders: counted.length,
      revenue_cents: revenue,
      vat_cents: vat,
      avg_cents: counted.length ? Math.round(revenue / counted.length) : 0,
      items,
      pending: orders.filter((o) => o.status === 'pending').length,
      refused: orders.filter((o) => o.status === 'refused').length,
      cancelled: orders.filter((o) => o.status === 'cancelled').length,
    },
    days: [...days].map(([day, v]) => ({ day, ...v })),
    top: [...dishes]
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 10),
    payments,
    hours,
    unsold: [...new Set(menuDishes)].filter((n) => !dishes.has(n)).sort((a, b) => a.localeCompare(b, 'fr')),
    promos: [...promos]
      .map(([code, v]) => ({ code, gift: isGiftCode(code), ...v }))
      .sort((a, b) => b.orders - a.orders),
    sources,
  }
}