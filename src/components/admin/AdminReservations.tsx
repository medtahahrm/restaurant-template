'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { usePolling } from '@/lib/hooks'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, Mail, Phone, Users, Volume2, VolumeX, X } from 'lucide-react'
import { TIME_ZONE } from '@/data/site'

type Status = 'pending' | 'confirmed' | 'refused' | 'cancelled'
type Action = 'confirm' | 'refuse' | 'cancel'
type Reservation = {
  id: string
  number: number
  created_at: string
  status: Status
  customer_name: string
  phone: string
  email: string
  reserved_at: string
  party_size: number
  comment: string | null
  refuse_reason: string | null
}

const TABS = [
  { key: 'pending', label: 'À traiter', statuses: ['pending'] },
  { key: 'confirmed', label: 'Confirmées', statuses: ['confirmed'] },
  { key: 'done', label: 'Refusées / annulées', statuses: ['refused', 'cancelled'] },
] as const

const BADGE: Record<Status, { label: string; cls: string }> = {
  pending: { label: 'En attente', cls: 'bg-gold/30 text-char' },
  confirmed: { label: 'Confirmée', cls: 'bg-green-100 text-green-800' },
  refused: { label: 'Refusée', cls: 'bg-tomato/15 text-tomato' },
  cancelled: { label: 'Annulée', cls: 'bg-tomato/15 text-tomato' },
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })

const people = (n: number) => `${n} personne${n > 1 ? 's' : ''}`

function Dialog({
  item,
  action,
  busy,
  onClose,
  onConfirm,
}: {
  item: Reservation
  action: Action
  busy: boolean
  onClose: () => void
  onConfirm: (reason?: string) => void
}) {
  const [reason, setReason] = useState('')
  const needsReason = action !== 'confirm'
  const title = action === 'confirm' ? 'Confirmer la réservation ?' : action === 'refuse' ? 'Refuser la réservation' : 'Annuler la réservation'
  const label = action === 'confirm' ? 'Oui, confirmer' : action === 'refuse' ? 'Refuser' : 'Annuler la réservation'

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
        <div className="flex items-center justify-between border-b border-char/10 p-5">
          <h3 className="font-display text-2xl font-bold">{title}</h3>
          <button onClick={onClose} aria-label="Fermer" className="flex h-10 w-10 items-center justify-center rounded-full bg-char/5">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <p className="text-char/70">
            n°{item.number} · <strong>{item.customer_name}</strong> · {people(item.party_size)}
            <br />
            <span className="first-letter:uppercase">{fmt(item.reserved_at)}</span>
          </p>

          {action === 'confirm' ? (
            <p className="rounded-2xl bg-gold/20 p-4 text-sm">
              Avez-vous <strong>appelé le client</strong> au {item.phone} et vérifié qu’il y a de la place ? Un email de confirmation lui sera envoyé.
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
                placeholder="Ex : nous sommes complets ce soir-là, désolé."
                className="w-full rounded-xl border border-char/15 px-4 py-3.5 text-base outline-none focus:border-tomato"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button onClick={onClose} className="rounded-full border border-char/20 px-6 py-3.5 font-semibold">Retour</button>
            <button
              disabled={busy || (needsReason && !reason.trim())}
              onClick={() => onConfirm(needsReason ? reason.trim() : undefined)}
              className={`rounded-full px-6 py-3.5 font-semibold text-white disabled:opacity-50 ${action === 'confirm' ? 'bg-green-600' : 'bg-tomato'}`}
            >
              {busy ? 'Envoi…' : label}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default function AdminReservations() {
  const router = useRouter()
  const [items, setItems] = useState<Reservation[]>([])
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('pending')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [soundOn, setSoundOn] = useState(false)
  const [dialog, setDialog] = useState<{ item: Reservation; action: Action } | null>(null)

  const soundRef = useRef(false)
  const ctxRef = useRef<AudioContext | null>(null)
  const seen = useRef<Set<string> | null>(null)

  useEffect(() => {
    soundRef.current = soundOn
  }, [soundOn])

  const beep = () => {
    const ctx = ctxRef.current
    if (!ctx) return
    ;[0, 0.25, 0.5].forEach((t) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.connect(g)
      g.connect(ctx.destination)
      o.frequency.value = 660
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
      const res = await fetch('/api/admin/reservations', { cache: 'no-store' })
      if (res.status === 401) {
        router.refresh()
        return
      }
      const data = await res.json()
      const list: Reservation[] = data.reservations ?? []

      const pendingIds = list.filter((r) => r.status === 'pending').map((r) => r.id)
      if (seen.current === null) {
        seen.current = new Set(pendingIds)
      } else {
        const fresh = pendingIds.filter((id) => !seen.current!.has(id))
        if (fresh.length > 0 && soundRef.current) beep()
        fresh.forEach((id) => seen.current!.add(id))
      }
      setItems(list)
    } catch {
      // keep the old list
    } finally {
      setLoading(false)
    }
  }, [router])

  usePolling(load, 10_000)

  const perform = async (item: Reservation, action: Action, reason?: string) => {
    setBusy(item.id)
    setNotice('')
    try {
      const res = await fetch(`/api/admin/reservations/${item.id}`, {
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
      setItems((list) => list.map((x) => (x.id === item.id ? data.reservation : x)))
      if (data.emailSent === false) {
        setNotice(`Statut mis à jour, mais l'email n'a pas pu être envoyé à ${item.email}. Prévenez le client par téléphone.`)
      }
    } catch {
      setNotice('Connexion impossible.')
    } finally {
      setBusy(null)
      setDialog(null)
    }
  }

  const current = TABS.find((t) => t.key === tab)!
  const visible = items
    .filter((r) => (current.statuses as readonly string[]).includes(r.status))
    .sort((a, b) =>
      tab === 'done'
        ? +new Date(b.created_at) - +new Date(a.created_at)
        : +new Date(a.reserved_at) - +new Date(b.reserved_at)
    )
  const count = (keys: readonly string[]) => items.filter((r) => keys.includes(r.status)).length
  const btn = 'rounded-full px-5 py-3 text-sm font-semibold disabled:opacity-50'

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 pb-24 pt-24">
      <Link href="/admin" className="inline-flex items-center gap-1 text-sm font-medium text-char/60">
        <ChevronLeft size={16} /> Retour aux commandes
      </Link>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Réservations</h1>
        <button
          onClick={toggleSound}
          className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${soundOn ? 'bg-green-600 text-white' : 'bg-white'}`}
        >
          {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
          {soundOn ? 'Son activé' : 'Activer le son'}
        </button>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-2">
        {TABS.map((t) => {
          const n = count(t.statuses)
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 rounded-2xl px-2 py-3 text-sm font-semibold ${tab === t.key ? 'bg-char text-white' : 'bg-white'}`}
            >
              {t.label}
              {n > 0 && (
                <span className={`rounded-full px-2 py-0.5 text-xs ${t.key === 'pending' ? 'bg-tomato text-white' : 'bg-char/10 text-char'}`}>
                  {n}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {notice && (
        <p role="alert" className="mt-4 rounded-2xl bg-tomato/10 px-4 py-3 text-sm font-medium text-tomato">{notice}</p>
      )}

      {loading ? (
        <p className="mt-10 text-center text-char/60">Chargement…</p>
      ) : visible.length === 0 ? (
        <p className="mt-10 text-center text-char/60">Aucune réservation ici.</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {visible.map((r) => (
            <li key={r.id} className="rounded-3xl bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-char/60">Réservation n°{r.number}</p>
                  <p className="font-display text-xl font-bold first-letter:uppercase">{fmt(r.reserved_at)}</p>
                  <p className="mt-1 flex items-center gap-2 font-semibold">
                    <Users size={16} className="text-tomato" /> {people(r.party_size)}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${BADGE[r.status].cls}`}>
                  {BADGE[r.status].label}
                </span>
              </div>

              <div className="mt-4 space-y-1 text-sm">
                <p className="font-semibold">{r.customer_name}</p>
                <a href={`tel:${r.phone}`} className="flex items-center gap-2 text-tomato"><Phone size={14} /> {r.phone}</a>
                <p className="flex items-center gap-2 text-char/60"><Mail size={14} /> {r.email}</p>
              </div>

              {r.comment && <p className="mt-3 text-sm"><strong>Remarque :</strong> {r.comment}</p>}
              {r.refuse_reason && <p className="mt-3 text-sm text-tomato"><strong>Raison :</strong> {r.refuse_reason}</p>}

              <div className="mt-4 flex flex-wrap gap-2">
                {r.status === 'pending' && (
                  <>
                    <a href={`tel:${r.phone}`} className={`${btn} bg-char text-white`}>Appeler</a>
                    <button disabled={busy === r.id} onClick={() => setDialog({ item: r, action: 'confirm' })} className={`${btn} bg-green-600 text-white`}>Confirmer</button>
                    <button disabled={busy === r.id} onClick={() => setDialog({ item: r, action: 'refuse' })} className={`${btn} border border-tomato text-tomato`}>Refuser</button>
                  </>
                )}
                {r.status === 'confirmed' && (
                  <button disabled={busy === r.id} onClick={() => setDialog({ item: r, action: 'cancel' })} className={`${btn} border border-tomato text-tomato`}>Annuler</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <AnimatePresence>
        {dialog && (
          <Dialog
            key={dialog.item.id + dialog.action}
            item={dialog.item}
            action={dialog.action}
            busy={busy === dialog.item.id}
            onClose={() => setDialog(null)}
            onConfirm={(reason) => perform(dialog.item, dialog.action, reason)}
          />
        )}
      </AnimatePresence>
    </main>
  )
}