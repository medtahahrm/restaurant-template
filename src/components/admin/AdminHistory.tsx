'use client'
import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  CalendarDays,
  ClipboardList,
  History,
  Image as ImageIcon,
  KeyRound,
  LogIn,
  Settings,
  ShieldCheck,
  Ticket,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react'
import { usePolling } from '@/lib/hooks'
import { TIME_ZONE } from '@/data/site'

type Item = { id: number; at: string; actor: string; kind: string; summary: string }
type Data = { items: Item[]; actors: string[]; more?: boolean; missing?: boolean }

const KIND: Record<string, { icon: LucideIcon; color: string; label: string }> = {
  order: { icon: ClipboardList, color: 'bg-tomato text-white', label: 'Commande' },
  reservation: { icon: CalendarDays, color: 'bg-emerald-600 text-white', label: 'Réservation' },
  menu: { icon: UtensilsCrossed, color: 'bg-amber-500 text-white', label: 'Menu' },
  settings: { icon: Settings, color: 'bg-stone-700 text-white', label: 'Réglages' },
  promo: { icon: Ticket, color: 'bg-fuchsia-600 text-white', label: 'Codes & bons' },
  account: { icon: KeyRound, color: 'bg-sky-600 text-white', label: 'Compte' },
  security: { icon: ShieldCheck, color: 'bg-sky-800 text-white', label: 'Sécurité' },
  login: { icon: LogIn, color: 'bg-stone-400 text-white', label: 'Connexion' },
  photo: { icon: ImageIcon, color: 'bg-violet-600 text-white', label: 'Photos' },
}

// Filter chips (some group several kinds)
const FILTERS: { label: string; kinds: string[] }[] = [
  { label: 'Tout', kinds: [] },
  { label: 'Commandes', kinds: ['order'] },
  { label: 'Réservations', kinds: ['reservation'] },
  { label: 'Menu', kinds: ['menu', 'photo'] },
  { label: 'Codes & bons', kinds: ['promo'] },
  { label: 'Réglages', kinds: ['settings'] },
  { label: 'Comptes & sécurité', kinds: ['account', 'security', 'login'] },
]

const luxDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: TIME_ZONE })
const clock = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' })
function dayTitle(day: string) {
  const today = luxDay(new Date().toISOString())
  const yesterday = luxDay(new Date(Date.now() - 86_400_000).toISOString())
  if (day === today) return 'Aujourd’hui'
  if (day === yesterday) return 'Hier'
  return new Date(`${day}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}
const who = (actor: string) => actor.split('@')[0]

export default function AdminHistory() {
  const router = useRouter()
  const [filter, setFilter] = useState(0)
  const [actor, setActor] = useState('')
  const [data, setData] = useState<Data | null>(null)
  const [older, setOlder] = useState<Item[]>([])
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreLeft, setMoreLeft] = useState(true)

  const query = useCallback(
    (before?: number) => {
      const q = new URLSearchParams()
      if (FILTERS[filter].kinds.length) q.set('kinds', FILTERS[filter].kinds.join(','))
      if (actor) q.set('actor', actor)
      if (before) q.set('before', String(before))
      return fetch(`/api/admin/activity?${q}`, { cache: 'no-store' })
    },
    [filter, actor]
  )

  // newest page, refreshed every 30 s
  const load = useCallback(async () => {
    const res = await query()
    if (res.status === 401) return router.refresh()
    if (res.ok) setData(await res.json())
  }, [query, router])
  usePolling(load, 30_000)

  const pick = (i: number, a: string) => {
    setFilter(i)
    setActor(a)
    setOlder([])
    setMoreLeft(true)
    setData(null)
  }

  const items = [...(data?.items ?? []), ...older.filter((o) => !(data?.items ?? []).some((n) => n.id === o.id))]
  const canLoadMore = (data?.more ?? false) && moreLeft

  const loadMore = async () => {
    const last = items[items.length - 1]
    if (!last) return
    setLoadingMore(true)
    const res = await query(last.id)
    setLoadingMore(false)
    if (!res.ok) return
    const out: Data = await res.json()
    setOlder((o) => [...o, ...out.items])
    setMoreLeft(!!out.more)
  }

  const days: [string, Item[]][] = []
  for (const it of items) {
    const d = luxDay(it.at)
    const g = days.find(([k]) => k === d)
    if (g) g[1].push(it)
    else days.push([d, [it]])
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28 pt-6 md:pb-10">
      <h1 className="flex items-center gap-3 font-display text-3xl font-bold">
        <History className="text-tomato" /> Historique
      </h1>
      <p className="mt-1 text-stone-600">Qui a fait quoi, et quand, dans l’espace restaurant.</p>

      <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        {FILTERS.map((f, i) => (
          <button
            key={f.label}
            onClick={() => pick(i, actor)}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold ${
              filter === i ? 'bg-stone-900 text-white' : 'bg-white ring-1 ring-black/10'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {(data?.actors.length ?? 0) > 1 && (
        <select
          value={actor}
          onChange={(e) => pick(filter, e.target.value)}
          className="mt-3 w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base"
          aria-label="Filtrer par personne"
        >
          <option value="">Toutes les personnes</option>
          {data!.actors.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      )}

      {!data ? (
        <p className="py-10 text-center text-stone-500">Chargement…</p>
      ) : data.missing ? (
        <p className="mt-6 rounded-3xl bg-amber-50 p-5 text-amber-900">
          L’historique n’est pas encore activé : lancez le fichier <strong>supabase/setup.sql</strong> dans Supabase (SQL Editor).
        </p>
      ) : items.length === 0 ? (
        <p className="mt-6 rounded-3xl bg-white p-8 text-center text-stone-500 shadow-sm">Rien pour le moment.</p>
      ) : (
        <div className="mt-6 space-y-6">
          {days.map(([day, list]) => (
            <section key={day}>
              <h2 className="sticky top-14 z-10 -mx-4 bg-[#f3efe7]/95 px-4 py-2 text-sm font-bold uppercase tracking-wide text-stone-500 backdrop-blur md:top-0">
                {dayTitle(day)}
              </h2>
              <ol className="relative mt-2 space-y-3 border-l-2 border-stone-200 pl-6">
                {list.map((it) => {
                  const k = KIND[it.kind] ?? KIND.settings
                  const Icon = k.icon
                  return (
                    <li key={it.id} className="relative">
                      <span className={`absolute -left-[38px] top-2 flex h-7 w-7 items-center justify-center rounded-full ring-4 ring-[#f3efe7] ${k.color}`}>
                        <Icon size={14} />
                      </span>
                      <div className="rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-black/5">
                        <p className="font-semibold leading-snug">{it.summary}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-stone-500">
                          <span className="font-bold text-stone-700">{who(it.actor)}</span>
                          <span>·</span>
                          <span>{clock(it.at)}</span>
                          <span>·</span>
                          <span>{k.label}</span>
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ol>
            </section>
          ))}
          {canLoadMore && (
            <button
              onClick={loadMore}
              disabled={loadingMore}
              className="w-full rounded-full border-2 border-stone-300 px-6 py-3.5 font-bold disabled:opacity-50"
            >
              {loadingMore ? 'Chargement…' : 'Voir plus ancien'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
