import { NextResponse } from 'next/server'
import { z } from 'zod'
import { itemsSchema } from '@/lib/validation'
import { priceItems } from '@/lib/order-server'
import { lookupPromo } from '@/lib/promo'
import { CustomerError, errorText, type ErrorKey } from '@/lib/customer-errors'
import { getLocale } from '@/lib/locale'
import { clientId, rateLimit } from '@/lib/rate-limit'

const reply = (error: string, status = 400) => NextResponse.json({ error }, { status })
const schema = z.object({ code: z.string().trim().min(1).max(40), items: itemsSchema })

export async function POST(req: Request) {
  const locale = await getLocale()
  const fail = (key: ErrorKey, status = 400) => reply(errorText(key, locale), status)

  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail('invalidRequest')

  const limit = await rateLimit(`promo:${await clientId()}`, 20, 3600)
  if (!limit.ok) return fail('tooManyTries', 429)

  try {
    const { totalCents } = await priceItems(parsed.data.items)
    const { promo, discount } = await lookupPromo(parsed.data.code, totalCents)
    return NextResponse.json({ ok: true, code: promo.code, discount_cents: discount })
  } catch (e) {
    if (e instanceof CustomerError) return reply(e.text(locale))
    console.error('Promo check error:', e)
    return fail('generic', 500)
  }
}
