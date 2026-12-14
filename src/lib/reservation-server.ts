import { z } from 'zod'
import { CustomerError, type ErrorKey } from '@/lib/customer-errors'
import { getSettings } from '@/lib/settings'
import { closureOn } from '@/lib/settings-shared'
import { RESERVATION, timesForWeekday } from '@/lib/reservation-slots'
import { TIME_ZONE } from '@/data/site'

export class ReservationError extends CustomerError {}

export const reservationSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(6).max(25),
  email: z.string().trim().toLowerCase().email().max(120),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  people: z.number().int().min(1).max(RESERVATION.maxParty),
  comment: z.string().trim().max(300).default(''),
  turnstile: z.string().max(2048).optional(),
  website: z.string().optional(), // honeypot
})

export const reservationFieldErrors: Record<string, ErrorKey> = {
  name: 'fieldName',
  phone: 'fieldPhone',
  email: 'fieldEmail',
  day: 'fieldDate',
  time: 'fieldTime',
  people: 'fieldPeople',
}

// Convert a local date (site time zone) + time to a real UTC instant
function luxToUtc(day: string, time: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  const guess = Date.UTC(y, m - 1, d, hh, mm)
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date(guess))
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value)
  const asLux = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'))
  return new Date(guess - (asLux - guess))
}

export async function validateReservation(day: string, time: string): Promise<Date> {
  const s = await getSettings()
  const [y, m, d] = day.split('-').map(Number)
  const probe = new Date(Date.UTC(y, m - 1, d))
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) {
    throw new ReservationError('fieldDate')
  }
  if (closureOn(day, s.closures)) throw new ReservationError('closedThatDay')
  if (!timesForWeekday(probe.getUTCDay(), s.weekHours).includes(time)) {
    throw new ReservationError('notOpenAtTime')
  }

  const at = luxToUtc(day, time)
  const now = Date.now()
  if (at.getTime() < now + (RESERVATION.leadMinutes - 5) * 60_000) {
    throw new ReservationError('timeTooSoon')
  }
  if (at.getTime() > now + (RESERVATION.maxDaysAhead + 2) * 86_400_000) {
    throw new ReservationError('dateTooFar')
  }
  return at
}