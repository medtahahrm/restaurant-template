'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Minus, Plus, Search, Trash2, X } from 'lucide-react'
import { useSettings } from '@/components/SettingsProvider'
import { money } from '@/lib/format'
import { pickupDays, type PickupDay } from '@/lib/slots'

type Cat = { id: string; title: string; allow_supplements: boolean; visible: boolean }
type Dish = {
  id: string
  category_id: string
  name: string
  description: string | null
  price_cents: number
  sold_out: boolean
  visible: boolean
}
type Supp = { id: string; name: string; price_cents: number; available: boolean }
type Line = { key: number; dish: Dish; extras: Supp[]; note: string; qty: number }
type Done = { number: number; when: string; email: string; emailSent: boolean | null }

const field = 'w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base text-stone-900 outline-none focus:border-tomato'
const card = 'rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5'
const cents = (n: number) => money(n / 100)
const unit = (l: { dish: Dish; extras: Supp[] }) => l.dish.price_cents + l.extras.reduce((s, e) => s + e.price_cents, 0)

function DishSheet({
  dish,
  allowExtras,
  supplements,
  onClose,
  onAdd,
}: {
  dish: Dish
  allowExtras: boolean
  supplements: Supp[]
  onClose: () => void
  onAdd: (extras: Supp[], note: string, qty: number) => void
}) {
  const [picked, setPicked] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [qty, setQty] = useState(1)
  const extras = supplements.filter((s) => picked.includes(s.id))
  const total = unit({ dish, extras }) * qty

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
        className="flex max-h-[92svh] w-full max-w-lg flex-col rounded-t-3xl bg-white md:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 p-5">
          <div>
            <h3 className="font-display text-2xl font-bold">{dish.name}</h3>
            {dish.description && <p className="mt-1 text-sm text-stone-600">{dish.description}</p>}
            <p className="mt-1 font-bold text-tomato">{cents(dish.price_cents)}</p>
          </div>
          <button onClick={onClose} aria-label="Fermer" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-stone-100">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {allowExtras && supplements.length > 0 && (
            <div>
              <h4 className="font-bold">Suppléments</h4>
              <ul className="mt-2 divide-y divide-stone-100 rounded-2xl border border-stone-200">
                {supplements.map((s) => (
                  <li key={s.id}>
                    <label className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 active:bg-stone-50">
                      <span className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={picked.includes(s.id)}
                          onChange={() => setPicked((p) => (p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id]))}
                          className="h-5 w-5 accent-tomato"
                        />
                        {s.name}
                      </span>
                      <span className="text-sm text-stone-500">+{cents(s.price_cents)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <h4 className="font-bold">Remarque pour la cuisine</h4>
            <input className={`${field} mt-2`} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex : sans oignons" />
          </div>
          <div className="flex items-center justify-between">
            <h4 className="font-bold">Quantité</h4>
            <div className="flex items-center gap-4">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Moins" className="flex h-11 w-11 items-center justify-center rounded-full bg-stone-100"><Minus size={18} /></button>
              <span className="w-6 text-center text-lg font-bold">{qty}</span>
              <button type="button" onClick={() => setQty((q) => Math.min(20, q + 1))} aria-label="Plus" className="flex h-11 w-11 items-center justify-center rounded-full bg-stone-900 text-white"><Plus size={18} /></button>
            </div>
          </div>
        </div>

        <div className="pb-safe border-t border-stone-200 p-4">
          <button
            onClick={() => onAdd(extras, note.trim(), qty)}
            className="flex w-full items-center justify-between rounded-2xl bg-tomato px-6 py-4 font-bold text-white active:opacity-80"
          >
            <span>Ajouter</span>
            <span>{cents(total)}</span>
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default function AdminPhoneOrder() {
  const router = useRouter()
  const { weekHours, closures } = useSettings()
  const nextKey = useRef(1)

  const [data, setData] = useState<{ categories: Cat[]; dishes: Dish[]; supplements: Supp[] } | null>(null)
  const [loadError, setLoadError] = useState('')
  const [catId, setCatId] = useState('')
  const [query, setQuery] = useState('')
  const [sheet, setSheet] = useState<Dish | null>(null)
  const [lines, setLines] = useState<Line[]>([])

  const [days, setDays] = useState<PickupDay[] | null>(null)
  const [day, setDay] = useState('')
  const [time, setTime] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [payment, setPayment] = useState<'cash' | 'card'>('cash')
  const [comment, setComment] = useState('')
  const [promoInput, setPromoInput] = useState('')
  const [promo, setPromo] = useState<{ code: string; discount: number } | null>(null)
  const [promoMsg, setPromoMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<Done | null>(null)
  const [noShows, setNoShows] = useState(0)

  // Warn when this phone number already failed to pick up orders
  const checkNoShows = async (value: string) => {
    if (value.replace(/\D/g, '').length < 6) return setNoShows(0)
    try {
      const res = await fetch(`/api/admin/noshow?phone=${encodeURIComponent(value)}`, { cache: 'no-store' })
      setNoShows(res.ok ? ((await res.json()).count ?? 0) : 0)
    } catch {
      setNoShows(0)
    }
  }

  // The "Voir la commande" shortcut hides while the order itself is on screen (it covered it)
  const recapRef = useRef<HTMLFormElement>(null)
  const [recapInView, setRecapInView] = useState(false)
  useEffect(() => {
    const el = recapRef.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setRecapInView(e.isIntersecting), { threshold: 0.15 })
    io.observe(el)
    return () => io.disconnect()
  }, [data, done])

  useEffect(() => {
    let alive = true
    ;(async () => {
      const res = await fetch('/api/admin/menu', { cache: 'no-store' })
      if (res.status === 401) return router.refresh()
      if (!res.ok) return alive && setLoadError('Impossible de charger le menu.')
      const out = await res.json()
      if (alive) setData(out)
    })()
    return () => {
      alive = false
    }
  }, [router])

  // Times start from "now"; refreshed every minute
  useEffect(() => {
    const run = () => setDays(pickupDays(0, 7, weekHours, closures, 'fr'))
    run()
    const t = setInterval(run, 60_000)
    return () => clearInterval(t)
  }, [weekHours, closures])

  const effDay = days?.find((d) => d.value === day) ?? days?.[0]
  const effTime = effDay && effDay.times.includes(time) ? time : (effDay?.times[0] ?? '')

  const itemsPayload = lines.map((l) => ({
    dishId: l.dish.id,
    extras: l.extras.map((e) => e.id),
    note: l.note,
    qty: l.qty,
  }))
  const subtotal = lines.reduce((s, l) => s + unit(l) * l.qty, 0)
  const discount = promo?.discount ?? 0
  const payable = Math.max(0, subtotal - discount)
  const count = lines.reduce((s, l) => s + l.qty, 0)

  // isCurrent: false once a newer check has started, so a stale answer is ignored
  const checkPromo = async (code: string, isCurrent: () => boolean = () => true) => {
    let res: Response
    let out: { error?: string; code?: string; discount_cents?: number }
    try {
      res = await fetch('/api/promo/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, items: itemsPayload }),
      })
      out = await res.json().catch(() => ({}))
    } catch {
      if (isCurrent()) setPromoMsg('Connexion impossible.')
      return
    }
    if (!isCurrent()) return
    if (!res.ok) {
      setPromo(null)
      return setPromoMsg(out.error ?? 'Code invalide.')
    }
    setPromoMsg('')
    setPromo({ code: out.code ?? code, discount: out.discount_cents ?? 0 })
    setPromoInput('')
  }

  // The order changed: check the applied code again against the new total
  const promoCode = promo?.code
  useEffect(() => {
    if (!promoCode || lines.length === 0) return
    let alive = true
    const recheck = async () => {
      await checkPromo(promoCode, () => alive)
    }
    recheck()
    return () => {
      alive = false
    }
  }, [subtotal]) // eslint-disable-line react-hooks/exhaustive-deps

  const addLine = (dish: Dish, extras: Supp[], note: string, qty: number) => {
    setLines((ls) => {
      const sig = extras.map((e) => e.id).sort().join(',')
      const same = ls.find(
        (l) => l.dish.id === dish.id && l.note === note && l.extras.map((e) => e.id).sort().join(',') === sig
      )
      if (same) return ls.map((l) => (l === same ? { ...l, qty: Math.min(20, l.qty + qty) } : l))
      return [...ls, { key: nextKey.current++, dish, extras, note, qty }]
    })
    setSheet(null)
  }
  const changeQty = (key: number, d: number) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, qty: Math.min(20, Math.max(1, l.qty + d)) } : l)))
  const removeLine = (key: number) => setLines((ls) => ls.filter((l) => l.key !== key))

  const reset = () => {
    setLines([])
    setName('')
    setPhone('')
    setEmail('')
    setComment('')
    setPromo(null)
    setPromoInput('')
    setPromoMsg('')
    setError('')
    setDone(null)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy || lines.length === 0 || !effDay || !effTime) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/admin/phone-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          email,
          day: effDay.value,
          time: effTime,
          payment,
          comment,
          promo: promo?.code ?? '',
          items: itemsPayload,
        }),
      })
      if (res.status === 401) return router.refresh()
      const out = await res.json().catch(() => ({}))
      if (!res.ok) return setError(out.error ?? 'Erreur.')
      setDone({ number: out.order.number, when: `${effDay.label} à ${effTime}`, email: out.order.email, emailSent: out.emailSent })
    } catch {
      setError('Connexion impossible.')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div className="mx-auto max-w-lg px-4 pb-28 pt-10 md:pb-10">
        <div className={`${card} space-y-4 text-center`}>
          <CheckCircle2 className="mx-auto text-green-600" size={52} />
          <h1 className="font-display text-3xl font-bold">Commande n°{done.number} enregistrée</h1>
          <p className="text-lg font-semibold first-letter:uppercase">{done.when}</p>
          <p className="text-sm text-stone-600">
            {done.emailSent === true && `Email de confirmation envoyé à ${done.email}.`}
            {done.emailSent === false && `Commande enregistrée, mais l'email n'a pas pu être envoyé à ${done.email}.`}
            {done.emailSent === null && "Pas d'email : aucune confirmation envoyée au client."}
          </p>
          <div className="grid gap-2 pt-2">
            <button onClick={reset} className="rounded-2xl bg-tomato px-6 py-4 font-bold text-white">Nouvelle commande</button>
            <Link href="/admin" className="rounded-2xl border-2 border-stone-300 px-6 py-4 font-bold">Voir les commandes</Link>
          </div>
        </div>
      </div>
    )
  }

  if (loadError) return <p className="px-4 pt-10 text-center font-semibold text-red-700">{loadError}</p>
  if (!data) return <p className="px-4 pt-10 text-center text-stone-500">Chargement…</p>

  const cats = data.categories.filter((c) => c.visible)
  const catSet = new Set(cats.map((c) => c.id))
  const activeCat = cats.some((c) => c.id === catId) ? catId : (cats[0]?.id ?? '')
  const supplements = data.supplements.filter((s) => s.available)
  const q = query.trim().toLowerCase()
  const list = q
    ? data.dishes.filter((d) => d.visible && catSet.has(d.category_id) && `${d.name} ${d.description ?? ''}`.toLowerCase().includes(q))
    : data.dishes.filter((d) => d.visible && d.category_id === activeCat)

  return (
    <div className="mx-auto max-w-6xl px-4 pb-44 pt-6 md:pb-10">
      <h1 className="font-display text-3xl font-bold">Commande téléphone</h1>
      <p className="mt-1 text-sm text-stone-600">La commande est enregistrée comme déjà acceptée.</p>

      {/* minmax(0, …) + min-w-0: the scrolling category row must not widen the column
          (it pushed the order summary off-screen) */}
      <div className="mt-5 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] xl:items-start">
        {/* Menu */}
        <section className="min-w-0">
          <div className="relative">
            <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un plat"
              className={`${field} pl-11`}
            />
          </div>
          <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
            {cats.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setQuery('')
                  setCatId(c.id)
                }}
                className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold ${
                  !q && c.id === activeCat ? 'bg-tomato text-white' : 'bg-white ring-1 ring-black/10'
                }`}
              >
                {c.title}
              </button>
            ))}
          </div>
          <ul className="mt-4 space-y-2">
            {list.length === 0 && <li className="py-8 text-center text-stone-500">Aucun plat.</li>}
            {list.map((d) => (
              <li key={d.id}>
                <button
                  disabled={d.sold_out}
                  onClick={() => setSheet(d)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-black/5 active:bg-stone-50 disabled:opacity-50"
                >
                  <span className="min-w-0">
                    <span className="block font-bold">{d.name}</span>
                    {d.description && <span className="block truncate text-sm text-stone-500">{d.description}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    <span className="font-bold text-tomato">{d.sold_out ? 'Épuisé' : cents(d.price_cents)}</span>
                    {!d.sold_out && <span className="flex h-9 w-9 items-center justify-center rounded-full bg-tomato text-white"><Plus size={18} /></span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Order */}
        <form id="recap" ref={recapRef} onSubmit={submit} className={`${card} min-w-0 space-y-5 xl:sticky xl:top-6`}>
          <h2 className="text-lg font-bold">Commande ({count})</h2>

          {lines.length === 0 ? (
            <p className="rounded-2xl bg-stone-50 p-4 text-center text-sm text-stone-500">Touchez un plat pour l’ajouter.</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {lines.map((l) => (
                <li key={l.key} className="py-3">
                  <div className="flex justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{l.dish.name}</p>
                      {l.extras.length > 0 && <p className="text-sm text-stone-600">+ {l.extras.map((x) => x.name).join(', ')}</p>}
                      {l.note && <p className="text-sm italic text-stone-600">« {l.note} »</p>}
                    </div>
                    <p className="shrink-0 font-semibold">{cents(unit(l) * l.qty)}</p>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={() => changeQty(l.key, -1)} aria-label="Moins" className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100"><Minus size={16} /></button>
                      <span className="w-5 text-center font-bold">{l.qty}</span>
                      <button type="button" onClick={() => changeQty(l.key, 1)} aria-label="Plus" className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-900 text-white"><Plus size={16} /></button>
                    </div>
                    <button type="button" onClick={() => removeLine(l.key)} aria-label="Supprimer" className="flex h-9 w-9 items-center justify-center text-stone-500 active:text-tomato"><Trash2 size={18} /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="space-y-2">
            {promo ? (
              <div className="flex items-center justify-between rounded-xl bg-green-50 px-4 py-3 text-sm font-bold text-green-800">
                <span>Code {promo.code} appliqué</span>
                <button type="button" onClick={() => { setPromo(null); setPromoMsg('') }} className="underline">Retirer</button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  className={`${field} uppercase`}
                  placeholder="Code promo (facultatif)"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      if (promoInput.trim() && lines.length) void checkPromo(promoInput)
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={!promoInput.trim() || lines.length === 0}
                  onClick={() => void checkPromo(promoInput)}
                  className="shrink-0 rounded-xl bg-stone-900 px-5 text-sm font-bold text-white disabled:opacity-50"
                >
                  Appliquer
                </button>
              </div>
            )}
            {promoMsg && <p role="alert" className="text-sm font-semibold text-red-700">{promoMsg}</p>}
          </div>

          <div className="space-y-1 border-t border-stone-100 pt-3 text-sm">
            {promo && (
              <>
                <div className="flex justify-between text-stone-600"><span>Articles</span><span>{cents(subtotal)}</span></div>
                <div className="flex justify-between font-semibold text-green-700"><span>Code {promo.code}</span><span>−{cents(discount)}</span></div>
              </>
            )}
            <div className="flex justify-between text-xl font-bold"><span>Total à payer</span><span>{cents(payable)}</span></div>
          </div>

          <div className="space-y-3">
            <h3 className="font-bold">Client</h3>
            <input className={field} required minLength={2} placeholder="Nom du client *" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" />
            <input className={field} required type="tel" inputMode="tel" placeholder="Téléphone du client *" value={phone} onChange={(e) => setPhone(e.target.value)} onBlur={(e) => checkNoShows(e.target.value)} maxLength={25} autoComplete="off" />
            {noShows > 0 && (
              <p role="alert" className="rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white">
                Attention : ce numéro n’est pas venu chercher {noShows} commande{noShows > 1 ? 's' : ''}. Demandez-lui de confirmer.
              </p>
            )}
            <input className={field} type="email" placeholder="Email (facultatif, pour envoyer la confirmation)" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} />
          </div>

          <div className="space-y-3">
            <h3 className="font-bold">Retrait</h3>
            {days && days.length === 0 ? (
              <p className="rounded-xl bg-amber-100 px-4 py-3 text-sm font-semibold text-amber-900">Aucun créneau disponible (restaurant fermé).</p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <select className={field} value={effDay?.value ?? ''} onChange={(e) => { setDay(e.target.value); setTime('') }}>
                  {days?.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                </select>
                <select className={field} value={effTime} onChange={(e) => setTime(e.target.value)}>
                  {effDay?.times.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              {([['cash', 'Espèces'], ['card', 'Carte']] as const).map(([v, label]) => (
                <label key={v} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 ${payment === v ? 'border-tomato bg-tomato/5' : 'border-stone-300'}`}>
                  <input type="radio" name="pay" checked={payment === v} onChange={() => setPayment(v)} className="h-5 w-5 accent-tomato" />
                  {label}
                </label>
              ))}
            </div>
            <textarea className={field} rows={2} maxLength={300} placeholder="Commentaire (allergies…)" value={comment} onChange={(e) => setComment(e.target.value)} />
          </div>

          {error && <p role="alert" className="rounded-xl bg-red-100 px-4 py-3 text-sm font-semibold text-red-800">{error}</p>}

          <button
            type="submit"
            disabled={busy || lines.length === 0 || !effDay || !effTime || name.trim().length < 2 || phone.trim().length < 6}
            className="flex w-full items-center justify-between rounded-2xl bg-tomato px-6 py-4 text-lg font-bold text-white active:opacity-80 disabled:opacity-50"
          >
            <span>{busy ? 'Enregistrement…' : 'Enregistrer la commande'}</span>
            <span>{cents(payable)}</span>
          </button>
        </form>
      </div>

      {count > 0 && !recapInView && (
        <button
          type="button"
          onClick={() => recapRef.current?.scrollIntoView({ behavior: 'smooth' })}
          // md+: starts after the 240px sidebar (w-60) and sits low, as there is no phone tab bar
          className="fixed inset-x-4 bottom-24 z-30 flex items-center justify-between rounded-full bg-stone-900 px-6 py-4 font-bold text-white shadow-2xl md:bottom-6 md:left-64 xl:hidden"
        >
          <span>Voir la commande ({count})</span>
          <span>{cents(payable)}</span>
        </button>
      )}

      <AnimatePresence>
        {sheet && (
          <DishSheet
            key={sheet.id}
            dish={sheet}
            allowExtras={!!cats.find((c) => c.id === sheet.category_id)?.allow_supplements}
            supplements={supplements}
            onClose={() => setSheet(null)}
            onAdd={(extras, note, qty) => addLine(sheet, extras, note, qty)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}