import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/supabase'
import { feedbackEmail, sendEmail, type OrderRow } from '@/lib/email'
import { clientId, rateLimit } from '@/lib/rate-limit'
import { errorText, type ErrorKey } from '@/lib/customer-errors'
import { getLocale } from '@/lib/locale'

// Private feedback after a disappointing order (1-3 stars): emailed to the restaurant only, never published.
const schema = z.object({
  token: z.string().uuid(),
  note: z.number().int().min(1).max(5),
  message: z.string().trim().min(3).max(1500),
})

export async function POST(req: Request) {
  const locale = await getLocale()
  const fail = (key: ErrorKey, status = 400) => NextResponse.json({ error: errorText(key, locale) }, { status })

  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail('writeFewWords')
  const { token, note, message } = parsed.data

  const [perOrder, perDevice] = await Promise.all([
    rateLimit(`avis:${token}`, 3, 86_400),
    rateLimit(`avis-ip:${await clientId()}`, 10, 3_600),
  ])
  if (!perOrder.ok || !perDevice.ok) return fail('alreadySent', 429)

  const { data } = await db().from('orders').select('*').eq('public_token', token).maybeSingle()
  const order = data as unknown as (OrderRow & { status: string }) | null
  if (!order || order.status !== 'completed') return fail('orderNotFound', 404)

  const to = process.env.NOTIFY_EMAIL
  if (!to) {
    console.error('NOTIFY_EMAIL missing: private feedback cannot be delivered')
    return fail('sendFailedCall', 500)
  }
  const { subject, html } = feedbackEmail(order, note, message)
  if (!(await sendEmail(to, subject, html))) return fail('sendFailedLater', 500)
  return NextResponse.json({ ok: true })
}
