import { NextResponse } from 'next/server'
import { alertOwner } from '@/lib/alert'
import { db, insertRow, demoMode } from '@/lib/supabase'
import { normalizePhone, isDisposableEmail } from '@/lib/validation'
import {
  ReservationError,
  reservationSchema,
  reservationFieldErrors,
  validateReservation,
} from '@/lib/reservation-server'
import { RESERVATION } from '@/lib/reservation-slots'
import { errorText, type ErrorKey } from '@/lib/customer-errors'
import { getLocale } from '@/lib/locale'
import { notifyRestaurantReservation, type ReservationRow } from '@/lib/reservation-email'
import { clientId, rateLimit } from '@/lib/rate-limit'
import { rawIp, verifyTurnstile } from '@/lib/turnstile'

const reply = (error: string, status = 400) => NextResponse.json({ error }, { status })

export async function POST(req: Request) {
  const locale = await getLocale()
  const fail = (key: ErrorKey, status = 400) => reply(errorText(key, locale, { max: RESERVATION.maxParty }), status)
  if (demoMode()) return fail('reservationSaveFailed', 503) // no database yet (see README, step 2)

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return fail('invalidRequest')
  }

  const parsed = reservationSchema.safeParse(body)
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0] ?? '')
    return fail(reservationFieldErrors[field] ?? 'checkFields')
  }
  const d = parsed.data

  // Honeypot: pretend success so bots learn nothing
  if (d.website) return NextResponse.json({ ok: true, number: 0 })

  const limit = await rateLimit(`reservation:${await clientId()}`, 5, 3600)
  if (!limit.ok) return fail('tooManyRequests', 429)

  if (!(await verifyTurnstile(d.turnstile, await rawIp()))) {
    return fail('captchaFailed', 403)
  }

  const phone = normalizePhone(d.phone)
  if (!phone) return fail('phoneInvalid')
  if (isDisposableEmail(d.email)) return fail('realEmail')

  try {
    const reservedAt = await validateReservation(d.day, d.time)
    const sb = db()

    // Simple spam guard: max 3 pending requests per phone number
    const { count } = await sb
      .from('reservations')
      .select('id', { count: 'exact', head: true })
      .eq('phone', phone)
      .eq('status', 'pending')
    if ((count ?? 0) >= 3) {
      return fail('tooManyPending')
    }

    const { data, error } = await insertRow<ReservationRow>(
      'reservations',
      {
        customer_name: d.name,
        phone,
        email: d.email,
        reserved_at: reservedAt.toISOString(),
        party_size: d.people,
        comment: d.comment || null,
        locale, // so the customer's emails come in the language they booked in
      },
      ['locale']
    )

    if (error || !data) {
      console.error('Reservation insert error:', error)
      await alertOwner('reservation-insert', 'Une réservation n’a pas pu être enregistrée', error?.message ?? 'aucune ligne')
      return fail('reservationSaveFailed', 500)
    }

    await notifyRestaurantReservation(data)
    return NextResponse.json({ ok: true, number: data.number, track: data.public_token })
  } catch (e) {
    if (e instanceof ReservationError) return reply(e.text(locale))
    console.error('Reservation error:', e)
    await alertOwner('reservation-error', 'Erreur pendant une réservation', e instanceof Error ? e.message : String(e))
    return fail('genericCall', 500)
  }
}