'use client'
import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { usePolling } from '@/lib/hooks'
import { Download } from 'lucide-react'
import type { Stats } from '@/lib/stats'
import { money } from '@/lib/format'
import { LANGUAGES } from '@/lib/i18n'

type Range = 'today' | '7d' | '30d' | 'month' | 'last_month' | 'custom'

const RANGES: [Range, string][] = [
  ['today', "Aujourd'hui"],
  ['7d', '7 jours'],
  ['30d', '30 jours'],
  ['month', 'Ce mois'],
  ['last_month', 'Mois dernier'],
  ['custom', 'Dates'],
]

const card = 'rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5'

/* ---------- Site visits (anonymous counters, see components/Analytics.tsx) ---------- */
type Count = { name: string; views: number }
type Visits =
  | { ready: false }
  | {
      ready: true
      totals: { views: number; visits: number }
      days: { day: string; views: number; visits: number }[]
      pages: Count[]
      sources: Count[]
      langs: Count[]
      devices: Count[]
    }

const PAGE_NAMES: Record<string, string> = {
  '/': 'Accueil',
  '/commander': 'Commander',
  '/reserver': 'Réserver',
  '/galerie': 'Galerie',
  '/contact': 'Contact',
  '/suivi': 'Suivi de commande',
  '/avis': 'Page d’avis',
  '/conditions': 'Conditions',
  '/confidentialite': 'Confidentialité',
  '/cookies': 'Cookies',
}
const SOURCE_NAMES: Record<string, string> = {
  direct: 'Accès direct (lien tapé, favori, QR code…)',
  google: 'Google',
  bing: 'Bing',
  facebook: 'Facebook',
  instagram: 'Instagram',
  tripadvisor: 'Tripadvisor',
  app: 'Appli installée',
}
const DEVICE_NAMES: Record<string, string> = { mobile: 'Téléphone', tablet: 'Tablette', desktop: 'Ordinateur' }

function Bars({ items, total, names }: { items: Count[]; total: number; names?: Record<string, string> }) {
  if (items.length === 0) return <p className="mt-2 text-sm text-stone-500">Pas encore de données.</p>
  return (
    <ul className="mt-3 space-y-2.5">
      {items.map((x) => (
        <li key={x.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-semibold">{names?.[x.name] ?? x.name}</span>
            <span className="shrink-0 text-stone-600">{x.views} · {Math.round((x.views / Math.max(1, total)) * 100)} %</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-stone-100">
            <div className="h-2 rounded-full bg-stone-800" style={{ width: `${(x.views / Math.max(1, items[0].views)) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

function VisitsSection({ visits, webOrders }: { visits: Visits | null; webOrders: number }) {
  if (!visits) return null
  if (!visits.ready) {
    return (
      <p className="mt-5 rounded-3xl bg-amber-50 p-5 text-sm text-amber-900 ring-1 ring-amber-200">
        Statistiques de visites pas encore activées : lancez le fichier <strong>supabase/setup.sql</strong> dans Supabase.
      </p>
    )
  }
  const { totals, days } = visits
  const langNames = Object.fromEntries(LANGUAGES.map((l) => [l.code, l.name]))
  const maxDay = Math.max(1, ...days.map((d) => d.visits))
  const every = Math.ceil(days.length / 8)
  const rate = totals.visits ? (webOrders / totals.visits) * 100 : 0

  return (
    <section className={`${card} mt-5`}>
      <h2 className="font-bold">Visites du site</h2>
      <p className="text-sm text-stone-500">Comptées sans cookie ni donnée personnelle. Une visite = une arrivée sur le site.</p>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <div>
          <p className="text-xs font-bold uppercase text-stone-500">Visites</p>
          <p className="font-display text-2xl font-bold">{totals.visits}</p>
        </div>
        <div>
          <p className="text-xs font-bold uppercase text-stone-500">Pages vues</p>
          <p className="font-display text-2xl font-bold">{totals.views}</p>
        </div>
        <div title="Commandes passées sur le site ÷ visites">
          <p className="text-xs font-bold uppercase text-stone-500">Visites → commande</p>
          <p className="font-display text-2xl font-bold">{totals.visits ? `${rate.toFixed(1).replace('.', ',')} %` : '—'}</p>
        </div>
      </div>

      {days.length > 1 && (
        <div className="mt-5 overflow-x-auto pb-6">
          <div className="flex h-28 min-w-full items-end gap-1">
            {days.map((d, i) => (
              <div key={d.day} title={`${shortDay(d.day)} : ${d.visits} visite(s), ${d.views} page(s)`} className="relative flex h-full min-w-[10px] flex-1 flex-col justify-end">
                <div className="rounded-t bg-gold" style={{ height: `${d.visits ? Math.max(3, (d.visits / maxDay) * 100) : 0}%` }} />
                {i % every === 0 && (
                  <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] text-stone-500">{shortDay(d.day)}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="text-sm font-bold uppercase text-stone-500">D’où viennent les visiteurs</h3>
          <Bars items={visits.sources} total={totals.visits} names={SOURCE_NAMES} />
        </div>
        <div>
          <h3 className="text-sm font-bold uppercase text-stone-500">Pages les plus vues</h3>
          <Bars items={visits.pages} total={totals.views} names={PAGE_NAMES} />
        </div>
        <div>
          <h3 className="text-sm font-bold uppercase text-stone-500">Langues</h3>
          <Bars items={visits.langs} total={totals.visits} names={langNames} />
        </div>
        <div>
          <h3 className="text-sm font-bold uppercase text-stone-500">Appareils</h3>
          <Bars items={visits.devices} total={totals.visits} names={DEVICE_NAMES} />
        </div>
      </div>
    </section>
  )
}
const dateField = 'rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base outline-none focus:border-tomato'
const shortDay = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`

export default function AdminStats() {
  const router = useRouter()
  const [range, setRange] = useState<Range>('7d')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [data, setData] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showAllUnsold, setShowAllUnsold] = useState(false)
  const [visits, setVisits] = useState<Visits | null>(null)

  const load = useCallback(async () => {
    if (range === 'custom' && !(from && to && from <= to)) return
    setLoading(true)
    setError('')
    try {
      const q = new URLSearchParams({ range })
      if (range === 'custom') {
        q.set('from', from)
        q.set('to', to)
      }
      const [res, vis] = await Promise.all([
        fetch(`/api/admin/stats?${q}`, { cache: 'no-store' }),
        fetch(`/api/admin/visits?${q}`, { cache: 'no-store' }).catch(() => null),
      ])
      if (res.status === 401) return router.refresh()
      if (!res.ok) throw new Error()
      setData(await res.json())
      setVisits(vis?.ok ? await vis.json() : null)
    } catch {
      setError('Impossible de charger les statistiques.')
    } finally {
      setLoading(false)
    }
  }, [range, from, to, router])

  usePolling(load)

  const maxRev = data ? Math.max(1, ...data.days.map((d) => d.revenue_cents)) : 1
  const every = data ? Math.ceil(data.days.length / 8) : 1
  const maxTop = data ? Math.max(1, ...data.top.map((t) => t.qty)) : 1
  const hourSlots = Array.from({ length: 14 }, (_, i) => i + 10) // 10h to 23h
  const maxHour = data ? Math.max(1, ...hourSlots.map((h) => data.hours[h])) : 1

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 pb-28 pt-6 md:pb-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Statistiques</h1>
          {data && (
            <p className="text-sm text-stone-600">
              Du {shortDay(data.range.from)} au {shortDay(data.range.to)}
            </p>
          )}
        </div>
        {data && (
          <a
            href={`/api/admin/stats/export?range=custom&from=${data.range.from}&to=${data.range.to}`}
            className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-5 py-3 text-sm font-bold text-white active:opacity-80"
          >
            <Download size={16} /> Télécharger (Excel)
          </a>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {RANGES.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setRange(k)}
            className={`rounded-full px-4 py-2.5 text-sm font-bold ${range === k ? 'bg-tomato text-white' : 'bg-white ring-1 ring-black/10'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {range === 'custom' && (
        <div className="flex flex-wrap items-center gap-3">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={dateField} aria-label="Début" />
          <span className="text-stone-500">au</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={dateField} aria-label="Fin" />
        </div>
      )}

      {error && <p role="alert" className="rounded-2xl bg-red-100 px-4 py-3 text-sm font-semibold text-red-800">{error}</p>}
      {loading && !data && <p className="py-10 text-center text-stone-500">Chargement…</p>}

      {data && (
        <div className={loading ? 'opacity-60' : ''}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className={card}>
              <p className="text-xs font-bold uppercase text-stone-500">Chiffre d’affaires</p>
              <p className="mt-1 font-display text-2xl font-bold">{money(data.totals.revenue_cents / 100)}</p>
            </div>
            <div className={card}>
              <p className="text-xs font-bold uppercase text-stone-500">Commandes</p>
              <p className="mt-1 font-display text-2xl font-bold">{data.totals.orders}</p>
            </div>
            <div className={card}>
              <p className="text-xs font-bold uppercase text-stone-500">Panier moyen</p>
              <p className="mt-1 font-display text-2xl font-bold">{money(data.totals.avg_cents / 100)}</p>
            </div>
            <div className={card}>
              <p className="text-xs font-bold uppercase text-stone-500">Articles vendus</p>
              <p className="mt-1 font-display text-2xl font-bold">{data.totals.items}</p>
            </div>
          </div>

          <VisitsSection visits={visits} webOrders={data.sources.web.orders} />

          {data.totals.orders === 0 ? (
            <p className="mt-6 rounded-3xl bg-white p-8 text-center text-stone-500 shadow-sm">Aucune commande sur cette période.</p>
          ) : (
            <div className="mt-5 space-y-5">
              <section className={card}>
                <h2 className="font-bold">Chiffre d’affaires par jour</h2>
                <div className="mt-4 overflow-x-auto pb-6">
                  <div className="flex h-44 min-w-full items-end gap-1">
                    {data.days.map((d, i) => (
                      <div
                        key={d.day}
                        title={`${shortDay(d.day)} : ${money(d.revenue_cents / 100)} (${d.orders} commande${d.orders > 1 ? 's' : ''})`}
                        className="relative flex h-full min-w-[14px] flex-1 flex-col justify-end"
                      >
                        <div
                          className="rounded-t bg-tomato"
                          style={{ height: `${d.revenue_cents ? Math.max(3, (d.revenue_cents / maxRev) * 100) : 0}%` }}
                        />
                        {i % every === 0 && (
                          <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] text-stone-500">
                            {shortDay(d.day)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className={card}>
                <h2 className="font-bold">Plats les plus commandés</h2>
                <ul className="mt-3 space-y-3">
                  {data.top.map((t) => (
                    <li key={t.name}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="font-semibold">{t.name}</span>
                        <span className="shrink-0 text-stone-600">
                          {t.qty} × · {money(t.revenue_cents / 100)}
                        </span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-stone-100">
                        <div className="h-2 rounded-full bg-tomato" style={{ width: `${(t.qty / maxTop) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section className={card}>
                <h2 className="font-bold">Codes promo et bons cadeaux</h2>
                {data.promos.length === 0 ? (
                  <p className="mt-2 text-sm text-stone-500">Aucun code utilisé sur la période.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-stone-100 text-sm">
                    {data.promos.map((p) => (
                      <li key={p.code} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5">
                        <span className="flex items-center gap-2 font-mono font-bold">
                          {p.code}
                          {p.gift && <span className="rounded-full bg-amber-100 px-2 py-0.5 font-sans text-xs font-bold text-amber-900">Bon cadeau</span>}
                        </span>
                        <span className="text-stone-600">
                          {p.orders} commande{p.orders > 1 ? 's' : ''} · remise {money(p.discount_cents / 100)} · ventes {money(p.revenue_cents / 100)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className={card}>
                <h2 className="font-bold">Plats jamais commandés sur la période</h2>
                {data.unsold.length === 0 ? (
                  <p className="mt-2 text-sm text-stone-500">Tous les plats du menu ont été commandés au moins une fois. 👏</p>
                ) : (
                  <>
                    <p className="mt-1 text-sm text-stone-500">
                      {data.unsold.length} plat{data.unsold.length > 1 ? 's' : ''} sur la carte sans aucune vente : à mettre en avant, à revoir ou à retirer.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(showAllUnsold ? data.unsold : data.unsold.slice(0, 12)).map((n) => (
                        <span key={n} className="rounded-full bg-stone-100 px-3 py-1.5 text-sm font-semibold text-stone-700">{n}</span>
                      ))}
                      {data.unsold.length > 12 && (
                        <button onClick={() => setShowAllUnsold((v) => !v)} className="rounded-full px-3 py-1.5 text-sm font-bold text-tomato underline">
                          {showAllUnsold ? 'Voir moins' : `Voir les ${data.unsold.length}`}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </section>

              <div className="grid gap-5 md:grid-cols-2">
                <section className={card}>
                  <h2 className="font-bold">Origine des commandes</h2>
                  <ul className="mt-3 space-y-3 text-sm">
                    {([['Site internet', data.sources.web], ['Téléphone (saisie restaurant)', data.sources.phone]] as const).map(([label, p]) => (
                      <li key={label} className="flex justify-between gap-3">
                        <span className="font-semibold">{label}</span>
                        <span className="text-stone-600">
                          {p.orders} · {money(p.revenue_cents / 100)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className={card}>
                  <h2 className="font-bold">Paiement</h2>
                  <ul className="mt-3 space-y-3 text-sm">
                    {([['Espèces', data.payments.cash], ['Carte au comptoir', data.payments.card], ['En ligne (Stripe)', data.payments.online]] as const).filter(([, p], i) => i < 2 || p.orders > 0).map(([label, p]) => (
                      <li key={label} className="flex justify-between gap-3">
                        <span className="font-semibold">{label}</span>
                        <span className="text-stone-600">
                          {p.orders} · {money(p.revenue_cents / 100)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-4 text-sm text-stone-500">TVA incluse sur la période : {money(data.totals.vat_cents / 100)}</p>
                </section>

                <section className={card}>
                  <h2 className="font-bold">Heures de retrait</h2>
                  <div className="mt-3 flex h-28 items-end gap-1">
                    {hourSlots.map((h) => (
                      <div key={h} title={`${h}h : ${data.hours[h]} commande(s)`} className="flex h-full flex-1 flex-col items-center justify-end">
                        <div className="w-full rounded-t bg-stone-800" style={{ height: `${data.hours[h] ? Math.max(4, (data.hours[h] / maxHour) * 100) : 0}%` }} />
                        <span className="mt-1 text-[10px] text-stone-500">{h}</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          <p className="mt-5 text-xs text-stone-500">
            Les ventes comptent les commandes acceptées, prêtes ou récupérées, par jour de retrait. En attente : {data.totals.pending} · refusées : {data.totals.refused} · annulées : {data.totals.cancelled} (non comptées).
          </p>
        </div>
      )}
    </div>
  )
}