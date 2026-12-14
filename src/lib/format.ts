// Change 'EUR' to 'USD' if you really want dollars
const CURRENCY = 'EUR'

// Keeps a left-to-right bit (phone number, address) in one piece inside Arabic text.
// The marks are invisible in every other language.
export const isolate = (s: string) => `⁦${s}⁩`

export const money = (n: number) =>
  new Intl.NumberFormat('fr-LU', { style: 'currency', currency: CURRENCY }).format(n)