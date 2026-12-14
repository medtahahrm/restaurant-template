'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { AnimatePresence, motion } from 'framer-motion'
import { CakeSlice, ChevronDown, CookingPot, Croissant, Flame, Pizza, Minus, Plus, Search, ShieldAlert, ShoppingBag, Tag, Trash2, X, User, Store, Clock, CreditCard, MessageSquare } from 'lucide-react'
import { ALLERGENS } from '@/lib/allergens'
import AllergenChips from '@/components/AllergenChips'
import { useLocale, useT } from '@/components/LocaleProvider'
import { useSettings } from '@/components/SettingsProvider'
import Turnstile, { TURNSTILE_ON } from '@/components/Turnstile'
import type { Category, Dish, Supplement } from '@/lib/menu-db'
import { site } from '@/data/site'
import { isolate, money } from '@/lib/format'
import { PROMO } from '@/lib/promo-i18n'
import type { Locale } from '@/lib/i18n'
import { fromPacks } from '@/lib/locales'
import type { PopularText, UpsellText } from '@/lib/locales/types'
import { pickupDays } from '@/lib/slots'
import { useHydrated } from '@/lib/hooks'

type CartItem = { id: number; dish: Dish; extras: Supplement[]; note: string; qty: number }
type Placed = { number: number; when: string; name: string; email: string; track?: string }
type Picked = { dish: Dish; allowExtras: boolean }
type Props = {
  categories: Category[]
  supplements: Supplement[]
  popular?: string[]
  initialQuery?: string
  onlinePayment?: boolean // Stripe is set up: offer "pay online now"
  paymentCancelled?: boolean // back from Stripe's page without paying
  openCart?: boolean // arriving from "order again": show the refilled cart straight away
}
const AVOID_KEY = 'resto-avoid-allergens' // the allergen filter is remembered on this device

const VAT_RATE = site.vatPercent / 100 // VAT included in prices (src/data/site.ts)
const CART_KEY = 'resto-cart-v1'

// The saved cart, refreshed with the current menu (prices may have changed, dishes may be gone)
function readSavedCart(categories: Category[], supplements: Supplement[]): CartItem[] | null {
  try {
    const saved = localStorage.getItem(CART_KEY)
    if (!saved) return null
    const parsed: CartItem[] = JSON.parse(saved)
    const dishes = new Map(categories.flatMap((c) => c.dishes).map((d) => [d.id, d]))
    const extras = new Map(supplements.map((s) => [s.id, s]))
    return parsed.flatMap((i) => {
      const dish = dishes.get(i.dish.id)
      if (!dish || dish.soldOut) return []
      return [{ ...i, dish, extras: i.extras.flatMap((e) => extras.get(e.id) ?? []) }]
    })
  } catch {
    return null
  }
}

type ItemPayload = { dishId: string; extras: string[]; note: string; qty: number }
type PromoResult = { ok: true; code: string; discount: number } | { ok: false; error?: string; offline?: boolean }

// Asks the server whether a code applies to these items (the server computes the discount)
async function fetchPromo(code: string, items: ItemPayload[]): Promise<PromoResult> {
  try {
    const res = await fetch('/api/promo/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, items }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, error: data.error }
    return { ok: true, code: data.code, discount: data.discount_cents }
  } catch {
    return { ok: false, offline: true }
  }
}

const unitPrice = (i: { dish: Dish; extras: Supplement[] }) =>
  i.dish.price + i.extras.reduce((s, e) => s + e.price, 0)

/* ---------- Dish sheet ---------- */
function DishSheet({
  dish,
  allowExtras,
  supplements,
  onClose,
  onAdd,
}: {
  dish: Dish
  allowExtras: boolean
  supplements: Supplement[]
  onClose: () => void
  onAdd: (item: { dish: Dish; extras: Supplement[]; note: string; qty: number }) => void
}) {
  const t = useT().order
  const [picked, setPicked] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [qty, setQty] = useState(1)

  const extras = supplements.filter((s) => picked.includes(s.id))
  const unit = unitPrice({ dish, extras })
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 md:items-stretch md:justify-end"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'tween', duration: 0.25 }}
        className="flex max-h-[92svh] w-full flex-col rounded-t-3xl bg-white md:max-h-none md:w-[440px] md:rounded-none"
      >
        {dish.image && (
          <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-t-3xl bg-char/5 md:rounded-none">
            <Image src={dish.image} alt={dish.name} fill sizes="(min-width: 768px) 440px, 100vw" className="object-cover" />
          </div>
        )}
        <div className="flex items-start justify-between gap-4 border-b border-char/10 p-5">
          <div>
            <h3 className="font-display text-2xl font-bold">{dish.name}</h3>
            {dish.description && <p className="mt-1 text-sm text-char/60">{dish.description}</p>}
            <AllergenChips keys={dish.allergens} tone="light" />
            <p className="mt-2 font-display text-lg font-bold text-tomato">{money(dish.price)}</p>
          </div>
          <button onClick={onClose} aria-label={t.closeAria} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-char/5">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {allowExtras && supplements.length > 0 && (
            <div>
              <h4 className="font-semibold">{t.extras}</h4>
              <ul className="mt-3 divide-y divide-char/10 rounded-2xl border border-char/10">
                {supplements.map((s) => (
                  <li key={s.id}>
                    <label className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3.5 active:bg-char/5">
                      <span className="flex items-center gap-3">
                        <input type="checkbox" checked={picked.includes(s.id)} onChange={() => toggle(s.id)} className="h-5 w-5 accent-tomato" />
                        {s.name}
                      </span>
                      <span className="text-sm text-char/60">+{money(s.price)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h4 className="font-semibold">{t.instructions}</h4>
            <textarea
              rows={3}
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.instructionsPh}
              className="mt-3 w-full rounded-2xl border border-char/15 px-4 py-3 text-base outline-none focus:border-tomato"
            />
          </div>

          <div className="flex items-center justify-between">
            <h4 className="font-semibold">{t.qty}</h4>
            <div className="flex items-center gap-4">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label={t.less} className="flex h-11 w-11 items-center justify-center rounded-full bg-char/10 active:bg-char/20">
                <Minus size={18} />
              </button>
              <span className="w-6 text-center text-lg font-semibold">{qty}</span>
              <button onClick={() => setQty((q) => Math.min(20, q + 1))} aria-label={t.more} className="flex h-11 w-11 items-center justify-center rounded-full bg-char text-white active:opacity-80">
                <Plus size={18} />
              </button>
            </div>
          </div>
        </div>

        <div className="pb-safe border-t border-char/10 p-4">
          <button
            onClick={() => onAdd({ dish, extras, note: note.trim(), qty })}
            className="flex w-full items-center justify-between rounded-2xl bg-tomato px-6 py-4 font-semibold text-white active:opacity-80"
          >
            <span>{t.add}</span>
            <span>{money(unit * qty)}</span>
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

/* ---------- Checkout ---------- */
function Section({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-char/10 bg-white p-4">
      <h4 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-char/70">
        <Icon size={16} /> {title}
      </h4>
      <div className="mt-3">{children}</div>
    </section>
  )
}

// "A dessert with that?" — dishes from dessert / drink categories not yet in the cart
const UPSELL: Record<Locale, UpsellText> = {
  fr: { title: 'Un petit dessert avec ça ?', add: 'Ajouter' },
  en: { title: 'Fancy a dessert with that?', add: 'Add' },
  de: { title: 'Lust auf ein Dessert dazu?', add: 'Hinzufügen' },
  ...fromPacks('upsell'),
}
const UPSELL_CATEGORY = /dessert|boisson|drink|getr[äa]nk/i

// Shown instead of a photo when a dish has none: a warm tile with an icon for its kind of dish
function DishPlaceholder({ category, light = false }: { category: string; light?: boolean }) {
  const Icon = /dessert|tiramisu/i.test(category)
    ? CakeSlice
    : /calzone/i.test(category)
      ? Croissant
      : /p[âa]tes|pasta|lasagn|cannelloni/i.test(category)
        ? CookingPot
        : Pizza
  return (
    <span
      aria-hidden
      className={`absolute inset-0 flex items-center justify-center ${
        light ? 'bg-gradient-to-br from-gold/25 via-cream to-tomato/15' : 'bg-gradient-to-br from-tomato/25 via-white/5 to-gold/20'
      }`}
    >
      <span className={`flex h-12 w-12 items-center justify-center rounded-full ${light ? 'bg-white/70 text-tomato' : 'bg-black/25 text-gold'}`}>
        <Icon size={24} strokeWidth={1.75} />
      </span>
    </span>
  )
}

// Best-sellers (like delivery apps): a row at the top of the menu + a badge on the dish
const POPULAR: Record<Locale, PopularText> = {
  fr: { title: 'Les plus commandés', badge: 'Populaire', first: 'N°1 des ventes' },
  en: { title: 'Most ordered', badge: 'Popular', first: '#1 best seller' },
  de: { title: 'Am meisten bestellt', badge: 'Beliebt', first: 'Nr. 1 Bestseller' },
  ...fromPacks('popular'),
}

function PopularBadge({ rank }: { rank: number }) {
  const p = POPULAR[useLocale()]
  return (
    <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold text-[#14110f]">
      <Flame size={12} /> {rank === 0 ? p.first : p.badge}
    </span>
  )
}

function Suggestions({ dishes, onAdd }: { dishes: Dish[]; onAdd: (d: Dish) => void }) {
  const u = UPSELL[useLocale()]
  if (dishes.length === 0) return null
  return (
    <section className="rounded-2xl border border-gold/40 bg-cream p-4">
      <h4 className="font-display text-lg font-bold">{u.title}</h4>
      <ul className="no-scrollbar -mx-4 mt-3 flex gap-3 overflow-x-auto px-4 pb-1">
        {dishes.map((d) => (
          <li key={d.id} className="w-36 shrink-0 overflow-hidden rounded-2xl bg-white ring-1 ring-char/10">
            <div className="relative flex h-24 items-center justify-center bg-char/5 text-4xl">
              {d.image ? <Image src={d.image} alt="" fill sizes="144px" className="object-cover" /> : <DishPlaceholder category="dessert" light />}
            </div>
            <div className="p-3">
              <p className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-tight">{d.name}</p>
              {/* price on its own line: "Ajouter" + price didn't fit the card in French/German */}
              <p className="mt-1 text-sm font-bold text-tomato">{money(d.price)}</p>
              <button
                type="button"
                onClick={() => onAdd(d)}
                className="mt-2 flex w-full items-center justify-center gap-1 rounded-full bg-tomato px-3 py-2 text-sm font-bold text-white active:opacity-80"
              >
                <Plus size={14} /> {u.add}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function CartDrawer({
  cart,
  total,
  suggestions,
  onAdd,
  onClose,
  onQty,
  onRemove,
  onPlaced,
  onlinePayment,
}: {
  cart: CartItem[]
  total: number
  suggestions: Dish[]
  onAdd: (d: Dish) => void
  onClose: () => void
  onQty: (id: number, delta: number) => void
  onRemove: (id: number) => void
  onPlaced: (p: Placed) => void
  onlinePayment: boolean
}) {
  const t = useT().order
  const common = useT().common
  const locale = useLocale()
  const pt = PROMO[locale]
  const { weekHours, closures, busyExtraMinutes } = useSettings()
  const days = useMemo(
    () => pickupDays(30 + busyExtraMinutes, 7, weekHours, closures, locale),
    [weekHours, closures, busyExtraMinutes, locale]
  )
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [day, setDay] = useState(days[0]?.value ?? '')
  const [time, setTime] = useState(days[0]?.times[0] ?? '')
  const [payment, setPayment] = useState<'cash' | 'card' | 'online'>('cash')
  const [comment, setComment] = useState('')
  const [reviewOk, setReviewOk] = useState(false)
  const [trap, setTrap] = useState('') // honeypot
  const [token, setToken] = useState('')
  const [resetKey, setResetKey] = useState(0)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const [promoInput, setPromoInput] = useState('')
  const [promo, setPromo] = useState<{ code: string; discount: number } | null>(null)
  const [promoMsg, setPromoMsg] = useState('')
  const [promoBusy, setPromoBusy] = useState(false)

  const dayObj = days.find((d) => d.value === day)
  const discount = promo ? promo.discount / 100 : 0
  const payable = Math.max(0, total - discount)
  const vat = payable - payable / (1 + VAT_RATE)
  const subtotal = payable - vat

  const itemsPayload = cart.map((i) => ({
    dishId: i.dish.id,
    extras: i.extras.map((x) => x.id),
    note: i.note,
    qty: i.qty,
  }))

  const applyPromo = (r: PromoResult) => {
    if (r.ok) {
      setPromo({ code: r.code, discount: r.discount })
      setPromoInput('')
    } else if (r.offline) {
      setPromoMsg(t.conn)
    } else {
      setPromo(null)
      setPromoMsg(r.error ?? t.generic)
    }
  }

  const checkPromo = async (code: string) => {
    setPromoBusy(true)
    setPromoMsg('')
    applyPromo(await fetchPromo(code, itemsPayload))
    setPromoBusy(false)
  }

  // The cart changed: check the applied code again against the new total.
  // A newer cart change cancels the older check, so a stale answer can't win.
  const promoCode = promo?.code
  useEffect(() => {
    if (!promoCode || cart.length === 0) return
    let alive = true
    const recheck = async () => {
      const r = await fetchPromo(promoCode, itemsPayload)
      if (alive) applyPromo(r)
    }
    recheck()
    return () => {
      alive = false
    }
  }, [total]) // eslint-disable-line react-hooks/exhaustive-deps

  const changeDay = (v: string) => {
    setDay(v)
    setTime(days.find((d) => d.value === v)?.times[0] ?? '')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (sending) return
    if (TURNSTILE_ON && !token) return setError(t.captcha)
    setError('')
    setSending(true)
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          email,
          day,
          time,
          payment,
          comment,
          reviewOk,
          promo: promo?.code ?? '',
          turnstile: token,
          website: trap,
          items: itemsPayload,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? t.generic)
        setToken('')
        setResetKey((k) => k + 1)
        return
      }
      if (data.checkoutUrl) {
        // Online payment: off to Stripe's page. The cart stays until the payment succeeds
        // (it is emptied on the order tracking page), so "back" or cancel loses nothing.
        window.location.assign(data.checkoutUrl)
        return new Promise(() => {}) // keep the button in its "Going to payment…" state
      }
      onPlaced({ number: data.number, when: `${dayObj?.label} ${common.at} ${time}`, name, email, track: data.track })
    } catch {
      setError(t.conn)
    } finally {
      setSending(false)
    }
  }

  const input = 'w-full rounded-xl border border-char/15 bg-white px-4 py-3.5 text-base outline-none focus:border-tomato'

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 md:items-stretch md:justify-end"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'tween', duration: 0.25 }}
        className="flex max-h-[95svh] w-full flex-col rounded-t-3xl bg-white md:max-h-none md:w-[480px] md:rounded-none"
      >
        <div className="flex items-center justify-between border-b border-char/10 p-5">
          <h3 className="font-display text-2xl font-bold">{t.yourOrder}</h3>
          <button onClick={onClose} aria-label={t.closeAria} className="flex h-10 w-10 items-center justify-center rounded-full bg-char/5">
            <X size={20} />
          </button>
        </div>

        {cart.length === 0 ? (
          <p className="p-10 text-center text-char/60">{t.cartEmpty}</p>
        ) : days.length === 0 ? (
          <p className="p-10 text-center text-char/60">{t.noSlots} <span dir="ltr">{site.phone}</span></p>
        ) : (
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-4 overflow-y-auto bg-char/[0.03] p-4">
              <section className="rounded-2xl border border-char/10 bg-white">
                <ul className="divide-y divide-char/10 px-4">
                  {cart.map((i) => (
                    <li key={i.id} className="py-4">
                      <div className="flex justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold">{i.qty}x {i.dish.name}</p>
                          {i.extras.length > 0 && <p className="text-sm text-char/60">+ {i.extras.map((x) => x.name).join(', ')}</p>}
                          {i.note && <p className="text-sm italic text-char/60">« {i.note} »</p>}
                        </div>
                        <p className="shrink-0 font-semibold">{money(unitPrice(i) * i.qty)}</p>
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <button type="button" onClick={() => onQty(i.id, -1)} aria-label={t.less} className="flex h-9 w-9 items-center justify-center rounded-full bg-char/10"><Minus size={16} /></button>
                          <span className="w-5 text-center font-semibold">{i.qty}</span>
                          <button type="button" onClick={() => onQty(i.id, 1)} aria-label={t.more} className="flex h-9 w-9 items-center justify-center rounded-full bg-char text-white"><Plus size={16} /></button>
                        </div>
                        <button type="button" onClick={() => onRemove(i.id)} aria-label={t.remove} className="flex h-9 w-9 items-center justify-center text-char/50 active:text-tomato"><Trash2 size={18} /></button>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="space-y-1 border-t border-char/10 px-4 py-3 text-sm text-char/70">
                  {promo && (
                    <>
                      <div className="flex justify-between"><span>{pt.items}</span><span>{money(total)}</span></div>
                      <div className="flex justify-between font-semibold text-green-700"><span>{pt.discount(promo.code)}</span><span>−{money(discount)}</span></div>
                    </>
                  )}
                  <div className="flex justify-between"><span>{t.subtotal}</span><span>{money(subtotal)}</span></div>
                  <div className="flex justify-between"><span>{t.vat}</span><span>{money(vat)}</span></div>
                  <div className="flex justify-between pt-1 text-lg font-bold text-char"><span>{t.total}</span><span>{money(payable)}</span></div>
                </div>
              </section>

              <Suggestions dishes={suggestions} onAdd={onAdd} />

              <Section icon={Tag} title={pt.title}>
                {promo ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">
                    <span>{pt.applied(promo.code)}</span>
                    <button type="button" onClick={() => { setPromo(null); setPromoMsg('') }} className="underline">{pt.remove}</button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      className={`${input} uppercase`}
                      placeholder={pt.placeholder}
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          if (promoInput.trim()) void checkPromo(promoInput)
                        }
                      }}
                    />
                    <button
                      type="button"
                      disabled={promoBusy || !promoInput.trim()}
                      onClick={() => void checkPromo(promoInput)}
                      className="shrink-0 rounded-xl bg-char px-5 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {pt.apply}
                    </button>
                  </div>
                )}
                {promoMsg && <p role="alert" className="mt-2 text-sm font-medium text-tomato">{promoMsg}</p>}
              </Section>

              <Section icon={User} title={t.contact}>
                <div className="space-y-3">
                  <input required minLength={2} className={input} placeholder={t.name} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
                  <input required type="tel" className={input} placeholder={t.phone} autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  <input required type="email" className={input} placeholder={t.email} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                  <p className="text-xs text-char/50">{t.callNote}</p>
                  <label className="flex cursor-pointer items-start gap-3 text-sm text-char/70">
                    <input
                      type="checkbox"
                      checked={reviewOk}
                      onChange={(e) => setReviewOk(e.target.checked)}
                      className="mt-0.5 h-5 w-5 shrink-0 accent-tomato"
                    />
                    {t.reviewOk}
                  </label>
                  <input type="text" name="website" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} className="hidden" aria-hidden="true" />
                </div>
              </Section>

              <Section icon={Store} title={t.mode}>
                <p className="font-medium">{t.takeaway}</p>
              </Section>

              <Section icon={Clock} title={t.pickup}>
                <div className="grid grid-cols-2 gap-3">
                  <select className={input} value={day} onChange={(e) => changeDay(e.target.value)}>
                    {days.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                  </select>
                  <select className={input} value={time} onChange={(e) => setTime(e.target.value)}>
                    {dayObj?.times.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </div>
              </Section>

              <Section icon={CreditCard} title={t.payment}>
                <div className="space-y-2">
                  {(onlinePayment ? ([['online', t.online], ['cash', t.cash], ['card', t.card]] as const) : ([['cash', t.cash], ['card', t.card]] as const)).map(([val, label]) => (
                    <label key={val} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3.5 ${payment === val ? 'border-tomato bg-tomato/5' : 'border-char/15'}`}>
                      <input type="radio" name="payment" checked={payment === val} onChange={() => setPayment(val)} className="h-5 w-5 accent-tomato" />
                      {label}
                    </label>
                  ))}
                </div>
                {payment === 'online' && <p className="mt-2 text-xs text-char/60">{t.onlineNote}</p>}
              </Section>

              <Section icon={MessageSquare} title={t.comment}>
                <textarea rows={3} maxLength={300} className={input} placeholder={t.commentPh} value={comment} onChange={(e) => setComment(e.target.value)} />
              </Section>

              <Turnstile onToken={setToken} resetKey={resetKey} />
            </div>

            <div className="pb-safe border-t border-char/10 bg-white p-4">
              {error && <p role="alert" className="mb-3 rounded-xl bg-tomato/10 px-4 py-3 text-sm font-medium text-tomato">{error}</p>}
              <button type="submit" disabled={sending} className="flex w-full items-center justify-between rounded-2xl bg-tomato px-6 py-4 font-semibold text-white active:opacity-80 disabled:opacity-60">
                <span>{sending ? (payment === 'online' ? t.toPayment : t.sending) : t.place}</span>
                <span>{money(payable)}</span>
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </motion.div>
  )
}

/* ---------- Confirmation ---------- */
function Confirmation({ placed, onAgain }: { placed: Placed; onAgain: () => void }) {
  const t = useT().order
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 md:items-center md:p-6">
      <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="pb-safe max-h-[92svh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl bg-white md:max-h-[90vh] md:rounded-3xl">
        <div className="bg-gold px-6 py-5 text-center font-display text-2xl font-bold text-char">{t.doneTitle}</div>
        <div className="space-y-5 p-6 text-center">
          <p className="text-lg font-semibold">{t.doneThanks(placed.name, placed.number)}</p>
          <div className="rounded-2xl border border-char/10 p-4 text-sm">
            <p className="text-char/60">{t.pickupPlanned}</p>
            <p className="mt-1 text-base font-bold">{placed.when}</p>
          </div>
          <ul className="space-y-2 text-left text-sm text-char/70">
            <li>→ {t.s1}</li>
            <li>→ {t.s2} <strong className="text-char">{placed.email}</strong>.</li>
          </ul>
          {placed.track && (
            <a
              href={`/suivi/${placed.track}`}
              className="block w-full rounded-2xl border-2 border-tomato px-6 py-4 text-center font-semibold text-tomato active:bg-tomato/5"
            >
              {t.track}
            </a>
          )}
          <button onClick={onAgain} className="w-full rounded-2xl bg-tomato px-6 py-4 font-semibold text-white active:opacity-80">{t.back}</button>
        </div>
      </motion.div>
    </motion.div>
  )
}

/* ---------- Main ---------- */
export default function OrderApp({ categories, supplements, popular = [], initialQuery = '', onlinePayment = false, paymentCancelled = false, openCart = false }: Props) {
  const t = useT().order
  const locale = useLocale()
  const [active, setActive] = useState(() =>
    Math.max(0, categories.findIndex((c) => c.baseTitle.toLowerCase().includes(initialQuery.toLowerCase())))
  )
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Picked | null>(null)
  const [cart, setCart] = useState<CartItem[]>([])
  const [loaded, setLoaded] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [placed, setPlaced] = useState<Placed | null>(null)
  const [avoid, setAvoid] = useState<string[]>([]) // allergens the visitor doesn't want to see
  const [filterOpen, setFilterOpen] = useState(false)
  const [cancelNotice, setCancelNotice] = useState(paymentCancelled)
  const tabsRef = useRef<HTMLDivElement>(null)
  const { ordersPaused, pauseMessage, busyExtraMinutes } = useSettings()
  const hydrated = useHydrated()

  // Once in the browser: load the saved cart (adjusting state during render, not in an effect)
  if (hydrated && !loaded) {
    setLoaded(true)
    const saved = readSavedCart(categories, supplements)
    if (saved) setCart(saved)
    if (openCart && saved?.length) setCartOpen(true)
    try {
      const keys = JSON.parse(localStorage.getItem(AVOID_KEY) ?? '[]')
      if (Array.isArray(keys)) setAvoid(keys.filter((k) => ALLERGENS.some((a) => a.key === k)))
    } catch {}
  }

  const toggleAvoid = (key: string) => {
    const next = avoid.includes(key) ? avoid.filter((k) => k !== key) : [...avoid, key]
    setAvoid(next)
    try {
      localStorage.setItem(AVOID_KEY, JSON.stringify(next))
    } catch {}
  }
  const clearAvoid = () => {
    setAvoid([])
    try {
      localStorage.removeItem(AVOID_KEY)
    } catch {}
  }

  useEffect(() => {
    if (!loaded) return
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart))
    } catch {}
  }, [cart, loaded])

  useEffect(() => {
    const el = tabsRef.current?.children[active] as HTMLElement | undefined
    el?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [active])

  useEffect(() => {
    document.body.style.overflow = selected || cartOpen || placed ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [selected, cartOpen, placed])

  if (categories.length === 0) {
    return (
      <div className="mx-auto max-w-md px-5 pb-24 pt-10 text-center text-white">
        <h2 className="font-display text-3xl font-bold">{t.updating}</h2>
        <p className="mt-3 text-white/60">{t.updatingText(isolate(site.phone))}</p>
      </div>
    )
  }

  const q = query.trim().toLowerCase()
  const cat = categories[active]
  // Allergen filter: dishes containing a chosen allergen are hidden. A dish whose allergens were
  // never filled in is hidden too while the filter is on: unknown is not the same as safe.
  // The filter is only offered once the restaurant has filled in allergens (admin > Allergènes).
  const allergenData = categories.some((c) => c.dishes.some((d) => d.allergens.length > 0))
  const filterOn = allergenData && avoid.length > 0
  const safe = (d: Dish) => !filterOn || (d.allergens.length > 0 && !d.allergens.some((a) => avoid.includes(a)))
  const all = q
    ? categories.flatMap((c) =>
        c.dishes.filter((d) => `${d.name} ${d.description}`.toLowerCase().includes(q)).map((d) => ({ dish: d, cat: c }))
      )
    : cat.dishes.map((d) => ({ dish: d, cat }))
  const list = all.filter((x) => safe(x.dish))
  const hidden = all.length - list.length

  const count = cart.reduce((s, i) => s + i.qty, 0)
  const total = cart.reduce((s, i) => s + unitPrice(i) * i.qty, 0)

  const popularDishes = popular.flatMap((id) => {
    const c = categories.find((x) => x.dishes.some((d) => d.id === id))
    const dish = c?.dishes.find((d) => d.id === id)
    return c && dish && !dish.soldOut && safe(dish) ? [{ dish, cat: c }] : []
  })

  const suggestions = categories
    .filter((c) => UPSELL_CATEGORY.test(c.baseTitle)) // French title: same test in every language
    .flatMap((c) => c.dishes)
    .filter((d) => !d.soldOut && safe(d) && !cart.some((i) => i.dish.id === d.id))
    .slice(0, 6)

  const addToCart = (item: Omit<CartItem, 'id'>) => {
    setCart((c) => [...c, { ...item, id: c.reduce((m, i) => Math.max(m, i.id), 0) + 1 }])
    setSelected(null)
  }
  const changeQty = (id: number, delta: number) =>
    setCart((c) => c.map((i) => (i.id === id ? { ...i, qty: Math.min(20, Math.max(1, i.qty + delta)) } : i)))
  const remove = (id: number) => setCart((c) => c.filter((i) => i.id !== id))
  const handlePlaced = (p: Placed) => {
    setPlaced(p)
    setCart([])
    setCartOpen(false)
  }

  return (
    <div className="pb-32">
      {(ordersPaused || busyExtraMinutes > 0) && (
        <div
          className={`mx-5 mb-5 max-w-4xl rounded-2xl px-5 py-4 text-center text-sm font-semibold md:mx-auto ${
            ordersPaused ? 'bg-tomato text-white' : 'bg-gold text-[#14110f]'
          }`}
        >
          {ordersPaused ? pauseMessage || t.paused(isolate(site.phone)) : t.busy(busyExtraMinutes)}
        </div>
      )}

      <div className="relative mx-auto max-w-md px-5">
        <Search size={18} className="pointer-events-none absolute left-9 top-1/2 -translate-y-1/2 text-white/40" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.search}
          className="w-full rounded-full border border-white/15 bg-white/5 py-3.5 pl-12 pr-5 text-base text-white outline-none placeholder:text-white/40 focus:border-gold"
        />
      </div>

      {cancelNotice && (
        <div role="status" className="mx-5 mt-4 flex max-w-md items-start justify-between gap-3 rounded-2xl bg-gold px-5 py-3.5 text-sm font-semibold text-[#14110f] md:mx-auto">
          <span>{t.paymentCancelled}</span>
          <button onClick={() => setCancelNotice(false)} aria-label={t.closeAria} className="shrink-0"><X size={18} /></button>
        </div>
      )}

      {/* Allergen filter */}
      {allergenData && <div className="mx-auto mt-3 max-w-md px-5">
        <button
          type="button"
          onClick={() => setFilterOpen(!filterOpen)}
          aria-expanded={filterOpen}
          className={`mx-auto flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
            filterOn ? 'border-gold bg-gold/15 text-gold' : 'border-white/15 text-white/75 md:hover:border-white/40'
          }`}
        >
          <ShieldAlert size={16} />
          {t.allergenFilter}
          {avoid.length > 0 && <span className="rounded-full bg-gold px-2 text-xs text-[#14110f]">{avoid.length}</span>}
          <ChevronDown size={15} className={`transition-transform ${filterOpen ? 'rotate-180' : ''}`} />
        </button>
        <AnimatePresence>
          {filterOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-sm font-semibold text-white">{t.allergenTitle}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {ALLERGENS.map((a) => {
                    const on = avoid.includes(a.key)
                    return (
                      <button
                        key={a.key}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleAvoid(a.key)}
                        className={`rounded-full px-3.5 py-2 text-sm font-medium transition ${
                          on ? 'bg-gold font-semibold text-[#14110f]' : 'bg-white/10 text-white/80 md:hover:bg-white/15'
                        }`}
                      >
                        {t.allergens[a.key as keyof typeof t.allergens] ?? a.label}
                      </button>
                    )
                  })}
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-xs leading-snug text-white/50">{t.allergenNote}</p>
                  {avoid.length > 0 && (
                    <button type="button" onClick={clearAvoid} className="shrink-0 text-sm font-semibold text-gold underline">
                      {t.allergenClear}
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>}

      {!q && popularDishes.length >= 2 && (
        <section className="mx-auto mt-6 max-w-4xl">
          <h2 className="flex items-center gap-2 px-5 font-display text-xl font-bold text-white">
            <Flame size={20} className="text-gold" /> {POPULAR[locale].title}
          </h2>
          <ul className="no-scrollbar mt-3 flex gap-3 overflow-x-auto px-5 pb-1">
            {popularDishes.map(({ dish: d, cat: c }, i) => (
              <li key={d.id} className="w-40 shrink-0 md:w-48">
                <button
                  disabled={ordersPaused}
                  onClick={() => setSelected({ dish: d, allowExtras: c.allowSupplements })}
                  className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-gold/30 bg-white/5 text-left transition active:scale-[0.98] disabled:opacity-50 md:hover:border-gold/60"
                >
                  <span className="relative flex h-24 w-full items-center justify-center bg-white/5 text-4xl md:h-28">
                    {d.image ? <Image src={d.image} alt="" fill sizes="192px" className="object-cover" /> : <DishPlaceholder category={c.baseTitle} />}
                    <span className="absolute left-2 top-2 rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-[#14110f]">#{i + 1}</span>
                  </span>
                  <span className="flex flex-1 flex-col justify-between gap-2 p-3">
                    <span className="line-clamp-2 font-display font-bold leading-tight text-white">{d.name}</span>
                    <span className="flex items-center justify-between">
                      <span className="font-display font-bold text-gold">{money(d.price)}</span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-tomato text-white"><Plus size={16} /></span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="sticky top-16 z-30 mt-5 border-y border-white/10 bg-[#0d0b0a]/90 backdrop-blur-lg">
        <div ref={tabsRef} className="no-scrollbar mx-auto flex max-w-4xl gap-2 overflow-x-auto px-5 py-3 md:flex-wrap md:justify-center">
          {categories.map((c, i) => (
            <button
              key={c.id}
              onClick={() => {
                setQuery('')
                setActive(i)
              }}
              className={`shrink-0 whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-medium transition ${
                !q && i === active ? 'bg-tomato text-white' : 'bg-white/10 text-white/80 active:bg-white/20 md:hover:bg-white/15'
              }`}
            >
              {c.title}
            </button>
          ))}
        </div>
      </div>

      <motion.ul key={q ? 'search' : cat.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mx-auto mt-6 max-w-4xl space-y-3 px-5">
        {hidden > 0 && (
          <li className="flex items-center justify-center gap-2 text-center text-sm text-gold/90">
            <ShieldAlert size={15} /> {t.allergenHidden(hidden)}
          </li>
        )}
        {list.length === 0 && <li className="py-10 text-center text-white/60">{t.none}</li>}
        {list.map(({ dish: d, cat: c }) => (
          <li key={d.id}>
            <button
              disabled={d.soldOut || ordersPaused}
              onClick={() => setSelected({ dish: d, allowExtras: c.allowSupplements })}
              className="flex w-full items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 text-left transition active:scale-[0.99] disabled:opacity-50 md:hover:border-gold/50 md:hover:bg-white/10"
            >
              {d.image && (
                <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white/5 md:h-24 md:w-24">
                  <Image src={d.image} alt="" fill sizes="96px" className="object-cover" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                {q && <p className="text-xs font-semibold uppercase tracking-wide text-gold">{c.title}</p>}
                {popular.includes(d.id) && <PopularBadge rank={popular.indexOf(d.id)} />}
                <p className="font-display text-lg font-bold text-white md:text-xl">{d.name}</p>
                {d.description && <p className="mt-0.5 text-sm text-white/60">{d.description}</p>}
                <AllergenChips keys={d.allergens} tone="dark" />
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="font-display text-lg font-bold text-gold">{d.soldOut ? t.soldOut : money(d.price)}</span>
                {!d.soldOut && !ordersPaused && (
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-tomato text-white"><Plus size={18} /></span>
                )}
              </div>
            </button>
          </li>
        ))}
      </motion.ul>

      {count > 0 && !cartOpen && !ordersPaused && (
        <button
          onClick={() => setCartOpen(true)}
          className="fixed inset-x-4 bottom-24 z-40 flex items-center justify-between rounded-full bg-tomato px-6 py-4 font-semibold text-white shadow-2xl active:opacity-90 md:inset-x-auto md:bottom-6 md:right-6 md:w-80"
        >
          <span className="flex items-center gap-3"><ShoppingBag size={20} /> {t.viewCart(count)}</span>
          <span>{money(total)}</span>
        </button>
      )}

      <AnimatePresence>
        {selected && (
          <DishSheet
            key={selected.dish.id}
            dish={selected.dish}
            allowExtras={selected.allowExtras}
            supplements={supplements}
            onClose={() => setSelected(null)}
            onAdd={addToCart}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {cartOpen && (
          <CartDrawer cart={cart} total={total} suggestions={suggestions} onAdd={(d) => addToCart({ dish: d, extras: [], note: '', qty: 1 })} onClose={() => setCartOpen(false)} onQty={changeQty} onRemove={remove} onPlaced={handlePlaced} onlinePayment={onlinePayment} />
        )}
      </AnimatePresence>

      <AnimatePresence>{placed && <Confirmation placed={placed} onAgain={() => setPlaced(null)} />}</AnimatePresence>
    </div>
  )
}