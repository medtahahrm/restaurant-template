// Online card payment with Stripe Checkout (cards, Apple Pay, Google Pay, Bancontact…).
// The customer's card is only HELD when they order; the money is taken when the restaurant
// accepts the order, the hold is released if it refuses, and a cancelled order is refunded.
// Needs STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in .env.local; without them the option is hidden.
// Talks to Stripe's HTTP API directly (no extra package).
import crypto from 'node:crypto'
import type { Locale } from '@/lib/i18n'
import { siteUrl } from '@/lib/email-layout'
import { site } from '@/data/site'

export const onlinePaymentEnabled = () => !!process.env.STRIPE_SECRET_KEY && !!process.env.STRIPE_WEBHOOK_SECRET

export class PaymentError extends Error {}

// Stripe's form encoding: { a: { b: 1 } } -> a[b]=1
function form(data: Record<string, unknown>, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined || v === null) continue
    const key = prefix ? `${prefix}[${k}]` : k
    if (typeof v === 'object') form(v as Record<string, unknown>, key, out)
    else out.append(key, String(v))
  }
  return out
}

async function stripe<T>(path: string, data: Record<string, unknown> = {}, idempotencyKey?: string): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) throw new PaymentError('Paiement en ligne pas configuré (STRIPE_SECRET_KEY manquante).')
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: form(data),
  })
  const out = (await res.json().catch(() => ({}))) as T & { error?: { message?: string; code?: string } }
  if (!res.ok) {
    console.error('Stripe error:', path, res.status, out.error)
    throw new PaymentError(out.error?.message ?? `Stripe error ${res.status}`)
  }
  return out
}

// Languages of Stripe's payment page (Arabic and Luxembourgish aren't offered: "auto" follows the browser)
const STRIPE_LOCALE: Partial<Record<Locale, string>> = {
  fr: 'fr', en: 'en-GB', de: 'de', pt: 'pt', it: 'it', es: 'es', nl: 'nl', pl: 'pl', tr: 'tr', ru: 'ru', zh: 'zh',
}

// Opens Stripe's payment page for an order; returns its id and address
export async function createCheckout(o: {
  id: string
  number: number
  total_cents: number
  email: string
  public_token: string
  locale: Locale
}) {
  const session = await stripe<{ id: string; url: string }>(
    'checkout/sessions',
    {
      mode: 'payment',
      client_reference_id: o.id,
      customer_email: o.email,
      locale: STRIPE_LOCALE[o.locale] ?? 'auto',
      line_items: { 0: { quantity: 1, price_data: { currency: 'eur', unit_amount: o.total_cents, product_data: { name: `${site.name} – n° ${o.number}` } } } },
      // Hold only: captured when the restaurant accepts
      payment_intent_data: { capture_method: 'manual', description: `${site.name} – commande n°${o.number}`, metadata: { order_id: o.id } },
      metadata: { order_id: o.id },
      success_url: `${siteUrl()}/suivi/${o.public_token}?paid=1`,
      cancel_url: `${siteUrl()}/commander?payment=cancelled`,
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60, // Stripe's minimum is 30 minutes
    },
    `checkout-${o.id}`
  )
  return session
}

// Restaurant accepted: take the held money
export const capturePayment = (intent: string, orderId: string) =>
  stripe(`payment_intents/${intent}/capture`, {}, `capture-${orderId}`)

// Restaurant refused before accepting: release the hold, nothing is charged
export const releasePayment = (intent: string, orderId: string) =>
  stripe(`payment_intents/${intent}/cancel`, { cancellation_reason: 'requested_by_customer' }, `release-${orderId}`)

// Cancelled after accepting: full refund
export const refundPayment = (intent: string, orderId: string) =>
  stripe('refunds', { payment_intent: intent, reason: 'requested_by_customer' }, `refund-${orderId}`)

// Checks that a webhook really comes from Stripe (signed with STRIPE_WEBHOOK_SECRET)
export function verifyWebhook(raw: string, header: string | null): boolean {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret || !header) return false
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=') as [string, string]))
  const t = Number(parts.t)
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false // older than 5 minutes: replay
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')
  const given = header
    .split(',')
    .filter((kv) => kv.startsWith('v1='))
    .map((kv) => kv.slice(3))
  return given.some((sig) => sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)))
}
