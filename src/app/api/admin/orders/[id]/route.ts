import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/supabase'
import { requireAdmin } from '@/lib/auth'
import { sendOrderEmail, sendReviewEmail, type EmailKind } from '@/lib/email'
import { releasePromo } from '@/lib/promo'
import { logActivity } from '@/lib/activity'
import { alertOwner } from '@/lib/alert'
import { capturePayment, refundPayment, releasePayment } from '@/lib/stripe'

const bodySchema = z.object({
  // noshow: the customer never came (cancelled, no email); noshow_undo: marked by mistake
  action: z.enum(['accept', 'refuse', 'ready', 'complete', 'cancel', 'noshow', 'noshow_undo']),
  reason: z.string().trim().max(300).optional(),
})

const TARGET = {
  accept: 'accepted',
  refuse: 'refused',
  ready: 'ready',
  complete: 'completed',
  cancel: 'cancelled',
} as const

// Which current statuses may move to each new status
const ALLOWED_FROM: Record<string, string[]> = {
  accepted: ['pending'],
  refused: ['pending'],
  ready: ['accepted'],
  completed: ['accepted', 'ready'],
  cancelled: ['accepted', 'ready'],
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Identifiant invalide.' }, { status: 400 })

  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 })
  const { action, reason } = parsed.data

  if ((action === 'refuse' || action === 'cancel') && !reason) {
    return NextResponse.json({ error: 'Indiquez une raison.' }, { status: 400 })
  }

  if (action === 'noshow' || action === 'noshow_undo') return noShow(id, action === 'noshow', admin.email)

  const target = TARGET[action]
  const update: Record<string, unknown> = {
    status: target,
    handled_at: new Date().toISOString(),
    handled_by: admin.email,
  }
  if (reason) update.refuse_reason = reason

  // Paid online: accepting takes the money held on the card. If that fails (hold expired,
  // card blocked), the order is NOT accepted and staff are told to call the customer.
  const { data: before } = await db().from('orders').select('*').eq('id', id).maybeSingle()
  const online = before?.payment === 'online' && before?.stripe_payment_intent
  if (target === 'accepted' && online && before.payment_status === 'authorized') {
    try {
      await capturePayment(before.stripe_payment_intent, id)
      update.payment_status = 'paid'
    } catch (e) {
      return NextResponse.json(
        { error: `Le paiement en ligne n’a pas pu être encaissé (${e instanceof Error ? e.message : 'erreur Stripe'}). Appelez le client : il peut payer au retrait.` },
        { status: 502 }
      )
    }
  }

  // The status check makes double-clicks and two staff members safe
  const { data: order, error } = await db()
    .from('orders')
    .update(update)
    .eq('id', id)
    .in('status', ALLOWED_FROM[target])
    .select('*')
    .maybeSingle()

  if (error) {
    console.error('Admin update error:', error)
    return NextResponse.json({ error: 'Erreur base de données.' }, { status: 500 })
  }
  if (!order) {
    return NextResponse.json({ error: 'Cette commande a déjà été traitée.' }, { status: 409 })
  }

  // A refused or cancelled order gives its promo code use back
  if ((target === 'refused' || target === 'cancelled') && order.promo_code) {
    await releasePromo(order.promo_code)
  }

  // Paid online: refused = the hold is released (nothing charged); cancelled after being paid = refunded
  if ((target === 'refused' || target === 'cancelled') && online) {
    await settleOnlinePayment(order, id)
  }

  // Phone orders may have no email: nothing is sent then
  let emailSent: boolean | null = null
  if (target === 'completed') {
    if (order.review_ok && order.email) await sendReviewEmail(order)
  } else if (order.email) {
    emailSent = await sendOrderEmail(target as EmailKind, order)
  }
  const verb = { accepted: 'acceptée', refused: 'refusée', ready: 'prête', completed: 'récupérée', cancelled: 'annulée' }[target]
  await logActivity(admin.email, 'order', `Commande n°${order.number} ${verb}${reason ? ` : ${reason}` : ''}`)
  return NextResponse.json({ order, emailSent })
}

// Gives the customer's money back for a refused / cancelled online order
async function settleOnlinePayment(order: { payment_status: string | null; stripe_payment_intent: string; number: number }, id: string) {
  try {
    if (order.payment_status === 'authorized') {
      await releasePayment(order.stripe_payment_intent, id)
      await db().from('orders').update({ payment_status: 'released' }).eq('id', id)
    } else if (order.payment_status === 'paid') {
      await refundPayment(order.stripe_payment_intent, id)
      await db().from('orders').update({ payment_status: 'refunded' }).eq('id', id)
    }
  } catch (e) {
    console.error('Refund error:', e)
    await alertOwner(
      'payment',
      `Commande n°${order.number} : le remboursement en ligne a échoué`,
      `${e instanceof Error ? e.message : String(e)} — remboursez le client depuis le tableau de bord Stripe.`
    )
  }
}

// "Pas venu": cancels without emailing the customer and remembers it for that phone number.
// An order paid online keeps its payment (the food was made); refund from Stripe if you prefer.
async function noShow(id: string, on: boolean, actor: string) {
  const q = db().from('orders').update(
    on
      ? { status: 'cancelled', no_show: true, refuse_reason: 'Commande non récupérée', handled_at: new Date().toISOString(), handled_by: actor }
      : { no_show: false }
  )
  const { data: order, error } = await (on ? q.eq('id', id).in('status', ['accepted', 'ready']) : q.eq('id', id).eq('no_show', true))
    .select('*')
    .maybeSingle()
  if (error) {
    console.error('No-show update error:', error.message)
    const missing = /no_show/.test(error.message)
    return NextResponse.json(
      { error: missing ? 'Fonction pas encore activée : lancez supabase/setup.sql dans Supabase.' : 'Erreur base de données.' },
      { status: 500 }
    )
  }
  if (!order) return NextResponse.json({ error: 'Cette commande a déjà été traitée.' }, { status: 409 })
  if (on && order.promo_code) await releasePromo(order.promo_code)
  await logActivity(actor, 'order', on ? `Commande n°${order.number} marquée « pas venu » (${order.customer_name})` : `Commande n°${order.number} : « pas venu » annulé`)
  return NextResponse.json({ order, emailSent: null })
}