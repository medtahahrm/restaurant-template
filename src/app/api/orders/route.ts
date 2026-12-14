import { NextResponse } from 'next/server'
import { alertOwner } from '@/lib/alert'
import { db, insertRow, demoMode } from '@/lib/supabase'
import { createCheckout, onlinePaymentEnabled } from '@/lib/stripe'
import { orderSchema, normalizePhone, isDisposableEmail, fieldErrors } from '@/lib/validation'
import { priceItems, validatePickup } from '@/lib/order-server'
import { PromoError, lookupPromo, redeemPromo, releasePromo } from '@/lib/promo'
import { CustomerError, errorText, type ErrorKey } from '@/lib/customer-errors'
import { getLocale } from '@/lib/locale'
import { notifyRestaurant, type OrderRow } from '@/lib/email'
import { clientId, rateLimit } from '@/lib/rate-limit'
import { getSettings } from '@/lib/settings'
import { rawIp, verifyTurnstile } from '@/lib/turnstile'
import { site } from '@/data/site'

const reply = (error: string, status = 400) => NextResponse.json({ error }, { status })

export async function POST(req: Request) {
  const locale = await getLocale()
  const fail = (key: ErrorKey, status = 400) => reply(errorText(key, locale), status)
  if (demoMode()) return fail('orderSaveFailed', 503) // no database yet (see README, step 2)

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return fail('invalidRequest')
  }

  const parsed = orderSchema.safeParse(body)
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0] ?? '')
    return fail(fieldErrors[field] ?? 'checkFields')
  }
  const d = parsed.data

  // Honeypot: pretend success so bots learn nothing
  if (d.website) return NextResponse.json({ ok: true, number: 0 })

  const limit = await rateLimit(`order:${await clientId()}`, 8, 3600)
  if (!limit.ok) return fail('tooManyOrders', 429)

  if (!(await verifyTurnstile(d.turnstile, await rawIp()))) {
    return fail('captchaFailed', 403)
  }

  const phone = normalizePhone(d.phone)
  if (!phone) return fail('phoneInvalid')
  if (isDisposableEmail(d.email)) return fail('realEmail')

  let promoCode: string | null = null
  let inserted = false
  try {
    const settings = await getSettings()
    if (settings.ordersPaused) {
      // The owner's own pause text is shown as typed; otherwise the translated default
      return settings.pauseMessage ? reply(settings.pauseMessage, 503) : fail('ordersPaused', 503)
    }

    const pickupAt = await validatePickup(d.day, d.time)
    const { lines, totalCents: itemsCents } = await priceItems(d.items)

    let discount = 0
    if (d.promo) {
      const found = await lookupPromo(d.promo, itemsCents)
      if (!(await redeemPromo(found.promo.code))) throw new PromoError('promoNoLonger')
      promoCode = found.promo.code
      discount = found.discount
    }
    const total = itemsCents - discount
    const vat = total - Math.round(total / (1 + site.vatPercent / 100)) // VAT included in prices

    // Online payment: the order waits, unseen by the restaurant, until Stripe confirms the card
    const online = d.payment === 'online'
    if (online && !onlinePaymentEnabled()) throw new CustomerError('paymentUnavailable')

    const { data, error } = await insertRow<OrderRow & { id: string; public_token: string }>(
      'orders',
      {
        customer_name: d.name,
        phone,
        email: d.email,
        pickup_at: pickupAt.toISOString(),
        payment: d.payment,
        comment: d.comment || null,
        items: lines,
        vat_cents: vat,
        total_cents: total,
        discount_cents: discount,
        promo_code: promoCode,
        review_ok: d.reviewOk,
        locale, // so the customer's emails come in the language they ordered in
        ...(online ? { status: 'awaiting_payment', payment_status: 'pending' } : {}),
      },
      online ? [] : ['locale'] // online payment needs supabase/setup.sql: no silent fallback
    )

    if (error || !data) {
      console.error('Supabase insert error:', error)
      await alertOwner('order-insert', 'Une commande en ligne n’a pas pu être enregistrée', error?.message ?? 'aucune ligne')
      if (promoCode) await releasePromo(promoCode)
      return fail('orderSaveFailed', 500)
    }
    inserted = true

    if (online) {
      try {
        const session = await createCheckout({ ...data, locale })
        await db().from('orders').update({ stripe_session_id: session.id }).eq('id', data.id)
        // The restaurant is told once Stripe confirms the card (see /api/stripe/webhook)
        return NextResponse.json({ ok: true, number: data.number, track: data.public_token, checkoutUrl: session.url })
      } catch (e) {
        // Stripe unreachable: drop the waiting order so nothing is left half-done
        await db().from('orders').update({ status: 'cancelled', payment_status: 'released', refuse_reason: 'Paiement en ligne indisponible' }).eq('id', data.id)
        if (promoCode) await releasePromo(promoCode)
        await alertOwner('payment', 'Le paiement en ligne ne fonctionne pas', e instanceof Error ? e.message : String(e))
        return fail('paymentUnavailable', 503)
      }
    }

    await notifyRestaurant(data)
    return NextResponse.json({ ok: true, number: data.number, track: data.public_token })
  } catch (e) {
    if (promoCode && !inserted) await releasePromo(promoCode)
    if (e instanceof CustomerError) return reply(e.text(locale))
    console.error('Order error:', e)
    await alertOwner('order-error', 'Erreur pendant une commande en ligne', e instanceof Error ? e.message : String(e))
    return fail('genericCall', 500)
  }
}