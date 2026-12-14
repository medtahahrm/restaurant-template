import { z } from 'zod'
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/max'
import { site } from '@/data/site'
import type { ErrorKey } from '@/lib/customer-errors'

const ALLOWED_COUNTRIES: string[] = site.phoneCountries

const DISPOSABLE = [
  'mailinator.com', 'yopmail.com', 'tempmail.com', 'guerrillamail.com',
  '10minutemail.com', 'trashmail.com', 'sharklasers.com', 'getnada.com',
]

export const itemsSchema = z
  .array(
    z.object({
      dishId: z.string().uuid(),
      extras: z.array(z.string().uuid()).max(30),
      note: z.string().trim().max(200).default(''),
      qty: z.number().int().min(1).max(20),
    })
  )
  .min(1)
  .max(30)

export const orderSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(6).max(25),
  email: z.string().trim().toLowerCase().email().max(120),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  payment: z.enum(['cash', 'card', 'online']), // online: card paid on Stripe's page (see lib/stripe.ts)
  comment: z.string().trim().max(300).default(''),
  reviewOk: z.boolean().default(false),
  promo: z.string().trim().max(40).optional(),
  turnstile: z.string().max(2048).optional(),
  website: z.string().optional(), // honeypot: real users leave it empty
  items: itemsSchema,
})

export type OrderInput = z.infer<typeof orderSchema>

// Returns the number in international format (+33...) or null if invalid
export function normalizePhone(raw: string): string | null {
  const p = parsePhoneNumberFromString(raw, site.phoneCountry as CountryCode)
  if (!p || !p.isValid()) return null
  if (!p.country || !ALLOWED_COUNTRIES.includes(p.country)) return null
  return p.number
}

export function isDisposableEmail(email: string): boolean {
  const domain = email.split('@')[1] ?? ''
  return DISPOSABLE.includes(domain)
}

export const fieldErrors: Record<string, ErrorKey> = {
  name: 'fieldName',
  phone: 'fieldPhone',
  email: 'fieldEmail',
  day: 'fieldPickupDay',
  time: 'fieldPickupTime',
  items: 'fieldItems',
}