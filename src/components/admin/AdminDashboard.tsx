'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { usePolling } from '@/lib/hooks'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Mail, Phone, PhoneCall, UserX, Volume2, VolumeX, X } from 'lucide-react'
import { money } from '@/lib/format'
import { TIME_ZONE } from '@/data/site'

type Status = 'pending' | 'accepted' | 'refused' | 'ready' | 'completed' | 'cancelled'
type Action = 'accept' | 'refuse' | 'ready' | 'complete' | 'cancel' | 'noshow' | 'noshow_undo'
type DialogAction = 'accept' | 'refuse' | 'cancel' | 'noshow'
type Item = { name: string; extras: string[]; note: string; qty: number; line_cents: number }
type Order = {
  id: string
  number: number
  created_at: string
  status: Status
  customer_name: string
  phone: string
  email: string
  pickup_at: string
  payment: 'cash' | 'card' | 'online'
  payment_status?: 'pending' | 'authorized' | 'paid' | 'released' | 'refunded' | null
  comment: string | null
  items: Item[]
  total_cents: number
  discount_cents: number | null
  promo_code: string | null
  source: string | null
  refuse_reason: string | null
  handled_by: string | null
  no_show?: boolean
  previous_no_shows?: number // earlier orders from this phone never picked up
}

// Where the money of an online-paid order is
const ONLINE_STATUS = {
  pending: { label: 'en attente', tone: 'bg-stone-100 text-stone-600' },
  authorized: { label: 'montant réservé · encaissé quand vous acceptez', tone: 'bg-amber-100 text-amber-900' },
  paid: { label: 'encaissé', tone: 'bg-green-100 text-green-800' },
  released: { label: 'rien débité', tone: 'bg-stone-100 text-stone-600' },
  refunded: { label: 'remboursé', tone: 'bg-blue-100 text-blue-800' },
} as const

const TABS = [
  { key: 'pending', label: 'À traiter', statuses: ['pending'] },
  { key: 'active', label: 'En cours', statuses: ['accepted', 'ready'] },
  { key: 'done', label: 'Terminées', statuses: ['completed', 'refused', 'cancelled'] },
] as const

const STATUS: Record<Status, { label: string; badge: string; bar: string }> = {
  pending: { label: 'À traiter', badge: 'bg-amber-100 text-amber-900', bar: 'bg-amber-400' },
  accepted: { label: 'Acceptée', badge: 'bg-green-100 text-green-800', bar: 'bg-green-500' },
  ready: { label: 'Prête', badge: 'bg-blue-100 text-blue-800', bar: 'bg-blue-500' },
  completed: { label: 'Terminée', badge: 'bg-stone-200 text-stone-700', bar: 'bg-stone-400' },
  refused: { label: 'Refusée', badge: 'bg-red-100 text-red-800', bar: 'bg-red-500' },
  cancelled: { label: 'Annulée', badge: 'bg-red-100 text-red-800', bar: 'bg-red-500' },
}

const TZ = TIME_ZONE
const dayKey = (ms: number) => new Date(ms).toLocaleDateString('en-CA', { timeZone: TZ })
const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString('fr-FR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })

function dayLabel(iso: string, now: number) {
  const d = new Date(iso)
  if (now) {
    const k = dayKey(d.getTime())
    if (k === dayKey(now)) return "Aujourd'hui"
    if (k === dayKey(now + 86_400_000)) return 'Demain'
  }
  return d.toLocaleDateString('fr-FR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' })
}

function relative(mins: number) {
  if (mins > 120) return null
  if (mins >= 0) return mins === 0 ? 'maintenant' : `dans ${mins} min`
  return `il y a ${-mins} min`
}

/* ---------- Confirmation / reason sheet ---------- */
function Dialog({
  order,
  action,
  busy,
  onClose,
  onConfirm,
}: {
  order: Order
  action: DialogAction
  busy: boolean
  onClose: () => void
  onConfirm: (reason?: string) => void
}) {
  const [reason, setReason] = useState('')
  const needsReason = action === 'refuse' || action === 'cancel'
  const title = { accept: 'Accepter la commande ?', refuse: 'Refuser la commande', cancel: 'Annuler la commande', noshow: 'Le client n’est pas venu ?' }[action]
  const label = { accept: 'Oui, accepter', refuse: 'Refuser', cancel: 'Annuler la commande', noshow: 'Oui, pas venu' }[action]

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 md:items-center md:p-6"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'tween', duration: 0.25 }}
        className="pb-safe w-full max-w-md rounded-t-3xl bg-white md:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-stone-200 p-5">
          <h3 className="font-display text-2xl font-bold">{title}</h3>
          <button onClick={onClose} aria-label="Fermer" className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-100">
            <X size={20} />
          </button>
        </div>
        <div className="space-y-4 p-5">
          <p className="text-stone-700">
            n°{order.number} · <strong>{order.customer_name}</strong> · {money(order.total_cents / 100)}
          </p>

          {action === 'noshow' ? (
            <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-900">
              La commande sera annulée <strong>sans email au client</strong>. Si ce numéro ({order.phone}) commande à nouveau, un avertissement rouge s’affichera sur sa commande.
            </p>
          ) : action === 'accept' ? (
            <p className="rounded-2xl bg-amber-100 p-4 text-sm text-amber-900">
              Avez-vous <strong>appelé le client</strong> au {order.phone} pour confirmer ? Un email de confirmation lui sera envoyé.
            </p>
          ) : (
            <div>
              <label className="mb-1 block text-sm font-medium">Raison (envoyée au client par email)</label>
              <textarea
                rows={3}
                autoFocus
                maxLength={300}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ex : plus de pâte pour ce soir, désolé."
                className="w-full rounded-xl border border-stone-300 px-4 py-3.5 text-base outline-none focus:border-tomato"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button onClick={onClose} className="rounded-full border border-stone-300 px-6 py-3.5 font-semibold">Retour</button>
            <button
              disabled={busy || (needsReason && !reason.trim())}
              onClick={() => onConfirm(needsReason ? reason.trim() : undefined)}
              className={`rounded-full px-6 py-3.5 font-semibold text-white disabled:opacity-50 ${action === 'accept' ? 'bg-green-600' : action === 'noshow' ? 'bg-red-700' : 'bg-tomato'}`}
            >
              {busy ? 'Envoi…' : label}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

/* ---------- One order ticket ---------- */
function Ticket({ o, now, busy, onAct }: { o: Order; now: number; busy: boolean; onAct: (a: Action) => void }) {
  const st = STATUS[o.status]
  const live = o.status === 'pending' || o.status === 'accepted' || o.status === 'ready'
  const mins = now ? Math.round((new Date(o.pickup_at).getTime() - now) / 60_000) : null
  const rel = live && mins !== null ? relative(mins) : null
  const urgent = live && mins !== null && mins <= 30
  const waiting = o.status === 'pending' && now ? Math.round((now - new Date(o.created_at).getTime()) / 60_000) : null
  const discount = o.discount_cents ?? 0
  const btn = 'rounded-2xl px-4 py-4 text-center text-base font-bold disabled:opacity-50'

  return (
    <li className="relative overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-black/5">
      <span className={`absolute inset-y-0 left-0 w-2 ${st.bar}`} />
      <div className="py-5 pl-7 pr-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-stone-500">Retrait · {dayLabel(o.pickup_at, now)}</p>
            <p className="font-display text-4xl font-bold tabular-nums leading-tight">{clock(o.pickup_at)}</p>
            {rel && (
              <p className={`mt-1 inline-block rounded-full px-3 py-1 text-sm font-bold ${urgent ? 'bg-red-600 text-white' : 'bg-stone-100 text-stone-700'}`}>
                {rel}
              </p>
            )}
          </div>
          <div className="text-right">
            <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${st.badge}`}>{st.label}</span>
            {o.no_show && (
              <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white">
                <UserX size={12} /> Pas venu
              </p>
            )}
            <p className="mt-2 text-sm text-stone-500">n°{o.number}</p>
            {o.source === 'phone' && (
              <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800">
                <PhoneCall size={12} /> Téléphone
              </p>
            )}
            {waiting !== null && waiting >= 0 && (
              <p className={`text-xs font-semibold ${waiting >= 10 ? 'text-red-600' : 'text-stone-500'}`}>
                reçue il y a {waiting} min
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-lg font-bold">{o.customer_name}</p>
            {o.email && (
              <p className="flex items-center gap-1.5 text-sm text-stone-500">
                <Mail size={13} /> {o.email}
              </p>
            )}
          </div>
          {o.phone && (
            <a href={`tel:${o.phone}`} className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-5 py-3 text-sm font-bold text-white active:opacity-80">
              <Phone size={16} /> {o.phone}
            </a>
          )}
        </div>

        {(o.previous_no_shows ?? 0) > 0 && (
          <p className="mt-4 flex items-start gap-3 rounded-2xl bg-red-600 px-4 py-3 text-sm font-bold text-white">
            <UserX size={20} className="mt-0.5 shrink-0" />
            <span>
              Attention : ce numéro n’est pas venu chercher {o.previous_no_shows} commande{(o.previous_no_shows ?? 0) > 1 ? 's' : ''}.
              <span className="block font-normal text-white/90">Appelez le client pour confirmer avant de préparer.</span>
            </span>
          </p>
        )}

        <ul className="mt-4 divide-y divide-stone-100 border-y border-stone-100">
          {o.items.map((i, k) => (
            <li key={k} className="flex justify-between gap-3 py-3">
              <div className="flex gap-3">
                <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-stone-900 px-2 text-sm font-bold text-white">{i.qty}</span>
                <div>
                  <p className="font-semibold">{i.name}</p>
                  {i.extras.length > 0 && <p className="text-sm text-stone-600">+ {i.extras.join(', ')}</p>}
                  {i.note && <p className="text-sm italic text-stone-600">« {i.note} »</p>}
                </div>
              </div>
              <span className="shrink-0 text-sm text-stone-600">{money(i.line_cents / 100)}</span>
            </li>
          ))}
          {discount > 0 && (
            <li className="flex justify-between gap-3 py-3 text-sm font-bold text-green-700">
              <span>Code {o.promo_code}</span>
              <span>−{money(discount / 100)}</span>
            </li>
          )}
        </ul>

        {o.comment && (
          <p className="mt-4 flex items-start gap-2 rounded-2xl bg-amber-100 px-4 py-3 text-sm font-semibold text-amber-900">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" /> {o.comment}
          </p>
        )}
        {o.refuse_reason && (
          <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800"><strong>Raison :</strong> {o.refuse_reason}</p>
        )}

        <div className="mt-4 flex items-end justify-between">
          <div className="text-sm text-stone-500">
            {o.payment === 'online' ? (
              <p className="font-semibold text-stone-700">
                Payé en ligne{' '}
                <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${ONLINE_STATUS[o.payment_status ?? 'pending'].tone}`}>
                  {ONLINE_STATUS[o.payment_status ?? 'pending'].label}
                </span>
              </p>
            ) : (
              <p className="font-semibold text-stone-700">{o.payment === 'cash' ? 'Espèces' : 'Carte au comptoir'}</p>
            )}
            {o.handled_by && <p>Traitée par {o.handled_by}</p>}
          </div>
          <p className="font-display text-3xl font-bold">{money(o.total_cents / 100)}</p>
        </div>

        {(o.status === 'pending' || o.status === 'accepted' || o.status === 'ready') && (
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {o.status === 'pending' && (
              <>
                <a href={`tel:${o.phone}`} className={`${btn} col-span-2 bg-stone-900 text-white sm:col-span-1`}>Appeler</a>
                <button disabled={busy} onClick={() => onAct('accept')} className={`${btn} bg-green-600 text-white`}>Accepter</button>
                <button disabled={busy} onClick={() => onAct('refuse')} className={`${btn} border-2 border-tomato text-tomato`}>Refuser</button>
              </>
            )}
            {o.status === 'accepted' && (
              <>
                <button disabled={busy} onClick={() => onAct('ready')} className={`${btn} bg-blue-600 text-white`}>Prête</button>
                <button disabled={busy} onClick={() => onAct('complete')} className={`${btn} bg-stone-900 text-white`}>Récupérée</button>
                <button disabled={busy} onClick={() => onAct('noshow')} className={`${btn} border-2 border-stone-300 text-stone-700`}>Pas venu</button>
                <button disabled={busy} onClick={() => onAct('cancel')} className={`${btn} border-2 border-tomato text-tomato`}>Annuler</button>
              </>
            )}
            {o.status === 'ready' && (
              <>
                <button disabled={busy} onClick={() => onAct('complete')} className={`${btn} col-span-2 bg-stone-900 text-white sm:col-span-1`}>Récupérée</button>
                <button disabled={busy} onClick={() => onAct('noshow')} className={`${btn} border-2 border-stone-300 text-stone-700`}>Pas venu</button>
                <button disabled={busy} onClick={() => onAct('cancel')} className={`${btn} border-2 border-tomato text-tomato`}>Annuler</button>
              </>
            )}
          </div>
        )}
        {o.no_show && (
          <button disabled={busy} onClick={() => onAct('noshow_undo')} className="mt-4 w-full rounded-2xl border-2 border-stone-300 px-4 py-3 text-sm font-bold text-stone-700 disabled:opacity-50">
            Erreur : le client est bien venu (retirer « pas venu »)
          </button>
        )}
      </div>
    </li>
  )
}

/* ---------- Page ---------- */
export default function AdminDashboard() {
  const router = useRouter()
  const [orders, setOrders] = useState<Order[]>([])
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('pending')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [soundOn, setSoundOn] = useState(false)
  const [now, setNow] = useState(0)
  const [dialog, setDialog] = useState<{ order: Order; action: DialogAction } | null>(null)

  const soundRef = useRef(false)
  const ctxRef = useRef<AudioContext | null>(null)
  const seen = useRef<Set<string> | null>(null)

  useEffect(() => {
    soundRef.current = soundOn
  }, [soundOn])

  useEffect(() => {
    const tick = () => setNow(Date.now())
    const first = setTimeout(tick, 0)
    const t = setInterval(tick, 30_000)
    return () => {
      clearTimeout(first)
      clearInterval(t)
    }
  }, [])

  const beep = () => {
    const ctx = ctxRef.current
    if (!ctx) return
    ;[0, 0.25, 0.5].forEach((t) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.connect(g)
      g.connect(ctx.destination)
      o.frequency.value = 880
      g.gain.value = 0.2
      o.start(ctx.currentTime + t)
      o.stop(ctx.currentTime + t + 0.15)
    })
  }

  const toggleSound = () => {
    if (!soundOn) {
      ctxRef.current = ctxRef.current ?? new AudioContext()
      ctxRef.current.resume()
      beep()
    }
    setSoundOn(!soundOn)
  }

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/orders', { cache: 'no-store' })
      if (res.status === 401) {
        router.refresh() // session ended: shows the login again
        return
      }
      const data = await res.json()
      const list: Order[] = data.orders ?? []

      const pendingIds = list.filter((o) => o.status === 'pending').map((o) => o.id)
      if (seen.current === null) {
        seen.current = new Set(pendingIds) // first load: no beep
      } else {
        const fresh = pendingIds.filter((id) => !seen.current!.has(id))
        if (fresh.length > 0 && soundRef.current) beep()
        fresh.forEach((id) => seen.current!.add(id))
      }
      setOrders(list)
    } catch {
      // keep the old list, try again at the next refresh
    } finally {
      setLoading(false)
    }
  }, [router])

  usePolling(load, 10_000)

  const perform = async (o: Order, action: Action, reason?: string) => {
    setBusy(o.id)
    setNotice('')
    try {
      const res = await fetch(`/api/admin/orders/${o.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setNotice(data.error ?? 'Erreur.')
        load()
        return
      }
      setOrders((list) => list.map((x) => (x.id === o.id ? { ...data.order, previous_no_shows: x.previous_no_shows } : x)))
      if (data.emailSent === false) {
        setNotice(`Statut mis à jour, mais l'email n'a pas pu être envoyé à ${o.email}. Prévenez le client par téléphone.`)
      }
    } catch {
      setNotice('Connexion impossible.')
    } finally {
      setBusy(null)
      setDialog(null)
    }
  }

  const act = (o: Order, action: Action) => {
    if (action === 'accept' || action === 'refuse' || action === 'cancel' || action === 'noshow') {
      setDialog({ order: o, action })
      return
    }
    perform(o, action)
  }

  const current = TABS.find((t) => t.key === tab)!
  const visible = orders
    .filter((o) => (current.statuses as readonly string[]).includes(o.status))
    .sort((a, b) =>
      tab === 'pending'
        ? +new Date(a.created_at) - +new Date(b.created_at)
        : tab === 'active'
          ? +new Date(a.pickup_at) - +new Date(b.pickup_at)
          : +new Date(b.created_at) - +new Date(a.created_at)
    )
  const count = (keys: readonly string[]) => orders.filter((o) => keys.includes(o.status)).length
  const pendingCount = count(['pending'])

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28 pt-6 md:pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Commandes</h1>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/commande-telephone"
            className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-5 py-3 text-sm font-bold text-white active:opacity-80"
          >
            <PhoneCall size={18} /> Commande téléphone
          </Link>
          <button
            onClick={toggleSound}
            className={`flex items-center gap-2 rounded-full px-5 py-3 text-sm font-bold ${soundOn ? 'bg-green-600 text-white' : 'bg-white ring-1 ring-black/10'}`}
          >
            {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
            {soundOn ? 'Son activé' : 'Activer le son'}
          </button>
        </div>
      </div>

      {!soundOn && pendingCount === 0 && (
        <p className="mt-3 text-sm text-stone-500">Activez le son pour être prévenu à chaque nouvelle commande, et laissez cette page ouverte.</p>
      )}

      <div className="mt-6 grid grid-cols-3 gap-2">
        {TABS.map((t) => {
          const n = count(t.statuses)
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 rounded-2xl px-2 py-4 text-sm font-bold ${tab === t.key ? 'bg-stone-900 text-white' : 'bg-white ring-1 ring-black/10'}`}
            >
              {t.label}
              {n > 0 && (
                <span className={`rounded-full px-2 py-0.5 text-xs ${t.key === 'pending' ? 'bg-tomato text-white' : tab === t.key ? 'bg-white/20' : 'bg-stone-100'}`}>
                  {n}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {notice && (
        <p role="alert" className="mt-4 rounded-2xl bg-red-100 px-4 py-3 text-sm font-semibold text-red-800">{notice}</p>
      )}

      {loading ? (
        <p className="mt-10 text-center text-stone-500">Chargement…</p>
      ) : visible.length === 0 ? (
        <p className="mt-10 text-center text-stone-500">
          {tab === 'pending' ? 'Aucune commande à traiter pour le moment.' : 'Aucune commande ici.'}
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {visible.map((o) => (
            <Ticket key={o.id} o={o} now={now} busy={busy === o.id} onAct={(a) => act(o, a)} />
          ))}
        </ul>
      )}

      <AnimatePresence>
        {dialog && (
          <Dialog
            key={dialog.order.id + dialog.action}
            order={dialog.order}
            action={dialog.action}
            busy={busy === dialog.order.id}
            onClose={() => setDialog(null)}
            onConfirm={(reason) => perform(dialog.order, dialog.action, reason)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}