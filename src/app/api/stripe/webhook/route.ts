import { NextResponse } from 'next/server'
import { db } from '@/lib/supabase'
import { verifyWebhook } from '@/lib/stripe'
import { notifyRestaurant, type OrderRow } from '@/lib/email'
import { releasePromo } from '@/lib/promo'
import { alertOwner } from '@/lib/alert'

// Stripe calls this address when a customer finishes (or abandons) the payment page.
// In Stripe: Developers > Webhooks > Add endpoint: https://<site>/api/stripe/webhook,
// events "checkout.session.completed" and "checkout.session.expired". Copy its signing secret
// into STRIPE_WEBHOOK_SECRET.
type Session = { id: string; payment_intent: string | null; metadata?: { order_id?: string } }

export async function POST(req: Request) {
  const raw = await req.text()
  if (!verifyWebhook(raw, req.headers.get('stripe-signature'))) {
    return NextResponse.json({ error: 'bad signature' }, { status: 400 })
  }
  const event = JSON.parse(raw) as { type: string; data: { object: Session } }
  const session = event.data.object

  try {
    if (event.type === 'checkout.session.completed') {
      // Card held: the order now appears in the admin like any other, and the restaurant is told
      const { data, error } = await db()
        .from('orders')
        .update({ status: 'pending', payment_status: 'authorized', stripe_payment_intent: session.payment_intent })
        .eq('stripe_session_id', session.id)
        .eq('status', 'awaiting_payment') // Stripe may send an event twice: act once
        .select('*')
        .maybeSingle()
      if (error) throw new Error(error.message)
      if (data) await notifyRestaurant(data as OrderRow)
    }

    if (event.type === 'checkout.session.expired') {
      // Payment page abandoned: the waiting order is dropped and its promo code freed
      const { data, error } = await db()
        .from('orders')
        .update({ status: 'cancelled', payment_status: 'released', refuse_reason: 'Paiement non effectué' })
        .eq('stripe_session_id', session.id)
        .eq('status', 'awaiting_payment')
        .select('promo_code')
        .maybeSingle()
      if (error) throw new Error(error.message)
      if (data?.promo_code) await releasePromo(data.promo_code)
    }
  } catch (e) {
    console.error('Stripe webhook error:', e)
    await alertOwner('payment', 'Un paiement en ligne n’a pas pu être enregistré', e instanceof Error ? e.message : String(e))
    return NextResponse.json({ error: 'retry' }, { status: 500 }) // Stripe retries later
  }
  return NextResponse.json({ received: true })
}
