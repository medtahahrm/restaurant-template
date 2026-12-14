import { notFound } from 'next/navigation'
import { CheckCircle2, Circle, Phone } from 'lucide-react'
import AutoRefresh from '@/components/AutoRefresh'
import ClearCart from '@/components/ClearCart'
import OrderAgain from '@/components/OrderAgain'
import { getMenu } from '@/lib/menu-db'
import PageHero from '@/components/PageHero'
import { db } from '@/lib/supabase'
import { money } from '@/lib/format'
import { dict, formatDay, intlLocale, type Locale } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'
import { PROMO } from '@/lib/promo-i18n'
import { site, TIME_ZONE } from '@/data/site'

export const dynamic = 'force-dynamic'
export const metadata = { title: `Suivi | ${site.name}`, robots: { index: false, follow: false } }

type Item = { name: string; extras: string[]; note: string; qty: number; line_cents: number }
type OrderData = {
  number: number
  status: string
  pickup_at: string
  items: Item[]
  total_cents: number
  discount_cents: number | null
  promo_code: string | null
  refuse_reason: string | null
  customer_name: string
}
type ReservationData = {
  number: number
  status: string
  reserved_at: string
  party_size: number
  refuse_reason: string | null
  customer_name: string
}

const when = (iso: string, locale: Locale) =>
  locale === 'lb'
    ? `${formatDay(new Date(iso), 'lb', { weekday: true, timeZone: TIME_ZONE })}, ${new Date(iso).toLocaleTimeString('de-LU', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' })}`
    : new Date(iso).toLocaleString(intlLocale(locale), {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })

// The order's dishes matched against today's menu (orders store French names, not menu ids).
// Sold-out or removed dishes, and extras no longer offered, are left out.
async function reorderLines(items: Item[], locale: Locale) {
  const { categories, supplements } = await getMenu(locale)
  const dishes = categories.flatMap((c) => c.dishes.map((d) => ({ d, extrasOk: c.allowSupplements })))
  let missing = 0
  const lines = items.flatMap((i) => {
    const found = dishes.find((x) => x.d.baseName === i.name && !x.d.soldOut)
    if (!found) {
      missing++
      return []
    }
    const extras = found.extrasOk ? i.extras.flatMap((name) => supplements.filter((s) => s.baseName === name).slice(0, 1)) : []
    if (extras.length < i.extras.length) missing++
    return [{ dish: found.d, extras, note: i.note ?? '', qty: i.qty }]
  })
  return { lines, missing }
}

function Timeline({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="space-y-4">
      {steps.map((s, i) => (
        <li key={s} className={`flex items-center gap-3 ${i <= current ? 'text-white' : 'text-white/40'}`}>
          {i < current ? (
            <CheckCircle2 className="text-green-500" />
          ) : i === current ? (
            <span className="flex h-6 w-6 items-center justify-center">
              <span className="h-3.5 w-3.5 animate-pulse rounded-full bg-gold" />
            </span>
          ) : (
            <Circle />
          )}
          <span className={i === current ? 'font-bold text-gold' : ''}>{s}</span>
        </li>
      ))}
    </ol>
  )
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-3xl border border-white/10 bg-white/5 p-6">{children}</div>
}

function Help({ question }: { question: string }) {
  return (
    <a
      href={`tel:${site.phone.replace(/\s/g, '')}`}
      className="flex items-center justify-center gap-2 rounded-full border border-white/30 px-6 py-4 font-semibold active:bg-white/10"
    >
      <Phone size={18} /> {question} <span dir="ltr">{site.phone}</span>
    </a>
  )
}

export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ paid?: string }> }) {
  const { token } = await params
  const paid = (await searchParams).paid === '1' // back from Stripe after paying
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound()

  const locale = await getLocale()
  const all = dict[locale]
  const t = all.track
  const pt = PROMO[locale]
  const sb = db()

  const o = await sb
    .from('orders')
    .select('number,status,pickup_at,items,total_cents,discount_cents,promo_code,refuse_reason,customer_name')
    .eq('public_token', token)
    .maybeSingle()

  if (o.data) {
    const order = o.data as unknown as OrderData
    const index: Record<string, number> = { pending: 0, accepted: 1, ready: 2, completed: 4 }
    const failed = order.status === 'refused' || order.status === 'cancelled'
    const msg: Record<string, string> = t.orderMsg
    const first = order.customer_name.split(' ')[0]
    const discount = order.discount_cents ?? 0
    const again = ['completed', 'refused', 'cancelled'].includes(order.status) ? await reorderLines(order.items, locale) : { lines: [], missing: 0 }

    return (
      <main className="min-h-screen bg-[#0d0b0a] text-white">
        {!failed && order.status !== 'completed' && <AutoRefresh token={token} status={order.status} seconds={order.status === 'awaiting_payment' ? 2 : 4} />}
        {paid && <ClearCart />}
        <PageHero compact eyebrow={t.orderEyebrow} title={t.orderTitle(order.number)} />
        <div className="mx-auto max-w-xl space-y-5 px-4 pb-20">
          <Card>
            <p className="text-lg font-semibold">
              {first !== 'Anonymisé' ? `${first}, ` : ''}
              {order.status === 'awaiting_payment' ? t.paying : (msg[order.status] ?? '')}
            </p>
            {order.refuse_reason && failed && (
              <p className="mt-3 rounded-2xl bg-tomato/20 p-4 text-sm"><strong>{all.common.reason}</strong> {order.refuse_reason}</p>
            )}
            {!failed && (
              <div className="mt-6">
                <Timeline steps={t.orderSteps} current={index[order.status] ?? 0} />
              </div>
            )}
          </Card>

          <Card>
            <p className="text-sm text-white/60">{t.pickup}</p>
            <p className="text-lg font-bold first-letter:uppercase text-gold">{when(order.pickup_at, locale)}</p>
            <ul className="mt-5 divide-y divide-white/10">
              {order.items.map((i, k) => (
                <li key={k} className="flex justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-semibold">{i.qty} × {i.name}</p>
                    {i.extras.length > 0 && <p className="text-white/60">+ {i.extras.join(', ')}</p>}
                  </div>
                  <span className="shrink-0 text-white/70">{money(i.line_cents / 100)}</span>
                </li>
              ))}
              {discount > 0 && (
                <li className="flex justify-between gap-3 py-3 text-sm font-semibold text-green-400">
                  <span>{pt.discount(order.promo_code ?? '')}</span>
                  <span>−{money(discount / 100)}</span>
                </li>
              )}
            </ul>
            <p className="mt-3 flex justify-between border-t border-white/10 pt-3 text-lg font-bold">
              <span>{t.total}</span>
              <span>{money(order.total_cents / 100)}</span>
            </p>
          </Card>

          {/* Same order again, once this one is settled (not while it's still being handled) */}
          {['completed', 'refused', 'cancelled'].includes(order.status) && (
            <OrderAgain lines={again.lines} missing={again.missing} label={t.again} partial={t.againPartial} />
          )}

          <Help question={t.question} />
          <p className="text-center text-xs text-white/40">{t.auto}</p>
        </div>
      </main>
    )
  }

  const r = await sb
    .from('reservations')
    .select('number,status,reserved_at,party_size,refuse_reason,customer_name')
    .eq('public_token', token)
    .maybeSingle()

  if (r.data) {
    const res = r.data as unknown as ReservationData
    const index: Record<string, number> = { pending: 0, confirmed: 2 }
    const failed = res.status === 'refused' || res.status === 'cancelled'
    const msg: Record<string, string> = t.resMsg
    const first = res.customer_name.split(' ')[0]

    return (
      <main className="min-h-screen bg-[#0d0b0a] text-white">
        {res.status === 'pending' && <AutoRefresh token={token} status={res.status} />}
        <PageHero compact eyebrow={t.resEyebrow} title={t.resTitle(res.number)} />
        <div className="mx-auto max-w-xl space-y-5 px-4 pb-20">
          <Card>
            <p className="text-lg font-semibold">
              {first !== 'Anonymisé' ? `${first}, ` : ''}
              {msg[res.status] ?? ''}
            </p>
            {res.refuse_reason && failed && (
              <p className="mt-3 rounded-2xl bg-tomato/20 p-4 text-sm"><strong>{all.common.reason}</strong> {res.refuse_reason}</p>
            )}
            {!failed && (
              <div className="mt-6">
                <Timeline steps={t.resSteps} current={index[res.status] ?? 0} />
              </div>
            )}
          </Card>

          <Card>
            <p className="text-sm text-white/60">{t.table}</p>
            <p className="text-lg font-bold first-letter:uppercase text-gold">{when(res.reserved_at, locale)}</p>
            <p className="font-semibold">{all.reserve.form.persons(res.party_size)}</p>
          </Card>

          <Help question={t.question} />
          <p className="text-center text-xs text-white/40">{t.auto}</p>
        </div>
      </main>
    )
  }

  notFound()
}