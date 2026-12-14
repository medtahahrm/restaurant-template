import { db } from '@/lib/supabase'
import { CustomerError, euroParam } from '@/lib/customer-errors'
import { GIFT_PREFIX } from '@/lib/promo-shared'
import { TIME_ZONE } from '@/data/site'

export { GIFT_PREFIX }
export class PromoError extends CustomerError {}

export type PromoRow = {
  id: string
  code: string
  kind: 'percent' | 'amount'
  value: number
  min_order_cents: number
  valid_from: string | null
  valid_until: string | null
  max_uses: number | null
  uses: number
  active: boolean
}

const todayLux = () => new Date().toLocaleDateString('en-CA', { timeZone: TIME_ZONE })

export const normalizeCode = (raw: string) => raw.trim().toUpperCase().replace(/\s+/g, '')

export function discountFor(p: Pick<PromoRow, 'kind' | 'value'>, subtotalCents: number) {
  const raw = p.kind === 'percent' ? Math.round((subtotalCents * p.value) / 100) : p.value
  return Math.max(0, Math.min(raw, subtotalCents))
}

// Checks a code without using it
export async function lookupPromo(rawCode: string, subtotalCents: number) {
  const code = normalizeCode(rawCode)
  if (!code) throw new PromoError('promoEmpty')

  const { data, error } = await db().from('promo_codes').select('*').eq('code', code).maybeSingle()
  if (error) {
    console.error('Promo lookup error (did you run the SQL?):', error.message)
    throw new PromoError('promoUnavailable')
  }
  const p = data as unknown as PromoRow | null
  if (!p) throw new PromoError('promoInvalid')
  const gift = code.startsWith(GIFT_PREFIX)
  if (!p.active) throw new PromoError(gift ? 'giftUsed' : 'promoInvalid')

  const today = todayLux()
  if (p.valid_from && today < p.valid_from) throw new PromoError('promoNotYet')
  if (p.valid_until && today > p.valid_until) throw new PromoError('promoExpired')
  if (p.max_uses !== null && p.uses >= p.max_uses) {
    throw new PromoError(gift ? 'giftUsed' : 'promoNoLonger')
  }
  if (subtotalCents < p.min_order_cents) {
    throw new PromoError('promoMinOrder', { min: euroParam(p.min_order_cents) })
  }

  const discount = discountFor(p, subtotalCents)
  if (discount <= 0) throw new PromoError('promoNotApplicable')
  return { promo: p, discount }
}

// Uses the code once. Atomic: two customers cannot take the last use together.
export async function redeemPromo(code: string): Promise<boolean> {
  const { data, error } = await db().rpc('redeem_promo', { p_code: code })
  if (error) {
    console.error('redeem_promo failed:', error.message)
    return false
  }
  return data === true
}

export async function releasePromo(code: string) {
  const { error } = await db().rpc('release_promo', { p_code: code })
  if (error) console.error('release_promo failed:', error.message)
}