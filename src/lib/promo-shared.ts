// Safe to import from browser code (no database access here)

// Gift vouchers are promo codes with this prefix: single use, fixed amount
export const GIFT_PREFIX = 'CADEAU-'
export const isGiftCode = (code: string) => code.startsWith(GIFT_PREFIX)
