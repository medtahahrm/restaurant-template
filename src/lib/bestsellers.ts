import { db, demoMode } from '@/lib/supabase'
import { COUNTED } from '@/lib/stats'

// "Les plus commandés": the dishes customers ordered most over the last 30 days.
// Orders store dish names (not ids), so names are matched against today's menu.
// Server only. Cached for 10 minutes so the menu page stays fast.

const DAYS = 30
const MIN_SOLD = 2 // a dish needs at least this many sales to be called popular
const MAX = 6
const TTL = 10 * 60_000

let cache: { at: number; ranking: { name: string; qty: number }[] } | null = null

async function ranking() {
  if (demoMode()) return []
  if (cache && Date.now() - cache.at < TTL) return cache.ranking
  const since = new Date(Date.now() - DAYS * 86_400_000).toISOString()
  const { data, error } = await db().from('orders').select('items').in('status', COUNTED).gte('pickup_at', since).limit(5000)
  if (error) {
    console.error('Best-sellers error:', error.message)
    return cache?.ranking ?? []
  }
  const qty = new Map<string, number>()
  for (const o of (data ?? []) as { items: { name: string; qty: number }[] }[]) {
    for (const i of o.items ?? []) qty.set(i.name, (qty.get(i.name) ?? 0) + i.qty)
  }
  const result = [...qty]
    .map(([name, n]) => ({ name, qty: n }))
    .filter((x) => x.qty >= MIN_SOLD)
    .sort((a, b) => b.qty - a.qty)
  cache = { at: Date.now(), ranking: result }
  return result
}

// Ids of the most ordered dishes still on the menu (and not sold out), best first
export async function bestSellerIds(dishes: { id: string; name: string; soldOut: boolean }[]): Promise<string[]> {
  const byName = new Map(dishes.filter((d) => !d.soldOut).map((d) => [d.name, d.id]))
  return (await ranking())
    .map((r) => byName.get(r.name))
    .filter((id): id is string => !!id)
    .slice(0, MAX)
}
