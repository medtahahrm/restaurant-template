import { NextResponse } from 'next/server'
import { euros, logActivity } from '@/lib/activity'
import { z } from 'zod'
import { db } from '@/lib/supabase'
import { requireAdmin } from '@/lib/auth'
import { isDisposableEmail, itemsSchema, normalizePhone } from '@/lib/validation'
import { OrderError, priceItems, validatePickup } from '@/lib/order-server'
import { PromoError, lookupPromo, redeemPromo, releasePromo } from '@/lib/promo'
import { sendOrderEmail } from '@/lib/email'
import { site } from '@/data/site'

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(6).max(25),
  email: z.string().trim().toLowerCase().max(120).default(''),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  payment: z.enum(['cash', 'card']),
  comment: z.string().trim().max(300).default(''),
  promo: z.string().trim().max(40).default(''),
  items: itemsSchema,
})

export async function POST(req: Request) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    const f = parsed.error.flatten().fieldErrors
    if (f.name) return fail('Entrez le nom du client.')
    if (f.phone) return fail('Entrez le numéro de téléphone du client.')
    return fail('Veuillez vérifier la commande (plats, jour et heure).')
  }
  const d = parsed.data

  if (d.email && (!z.string().email().safeParse(d.email).success || isDisposableEmail(d.email))) {
    return fail('Adresse email invalide.')
  }
  const phone = normalizePhone(d.phone)
  if (!phone) return fail('Numéro de téléphone invalide. Exemple : +33 6 12 34 56 78 ou 06 12 34 56 78')

  let promoCode: string | null = null
  let inserted = false
  try {
    const pickupAt = await validatePickup(d.day, d.time, { staff: true })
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

    const { data, error } = await db()
      .from('orders')
      .insert({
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
        status: 'accepted',
        source: 'phone',
        handled_at: new Date().toISOString(),
        handled_by: admin.email,
      })
      .select('*')
      .single()

    if (error) {
      console.error('Phone order insert error:', error)
      if (promoCode) await releasePromo(promoCode)
      return fail("Impossible d'enregistrer la commande.", 500)
    }
    inserted = true
    await logActivity(admin.email, 'order', `Commande téléphone n°${data.number} enregistrée (${d.name}, ${euros(total)})`)

    const emailSent = data.email ? await sendOrderEmail('accepted', data) : null
    return NextResponse.json({ ok: true, order: data, emailSent })
  } catch (e) {
    if (promoCode && !inserted) await releasePromo(promoCode)
    if (e instanceof OrderError || e instanceof PromoError) return fail(e.message)
    console.error('Phone order error:', e)
    return fail('Une erreur est survenue.', 500)
  }
}