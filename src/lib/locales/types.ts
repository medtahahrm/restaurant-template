import type { Dict } from '@/lib/i18n'
import type { PromoText } from '@/lib/promo-i18n'
import type { ErrorKey } from '@/lib/customer-errors'

export type UpsellText = { title: string; add: string }
export type PopularText = { title: string; badge: string; first: string }

// Everything a page in this language shows (sent to the browser)
export type LocalePack = {
  dict: Dict
  promo: PromoText
  upsell: UpsellText
  popular: PopularText
}

// "How was your order?" page reached from the review email
export type FeedbackCopy = {
  eyebrow: string
  pick: string
  labels: string[]
  goodTitle: string
  goodText: string
  google: string
  goodNoGoogle: string
  badTitle: string
  badText: string
  call: string
  change: string
  form: { placeholder: string; send: string; sending: string; sent: string; error: string }
  // Optional comment after 4-5 stars (sent to the restaurant, like the 1-3 star message)
  goodAsk: string
  goodPlaceholder: string
  goodSent: string
}

// Texts only the server uses (kept out of the browser bundle)
export type ServerTexts = {
  feedback: FeedbackCopy
  errors: Record<ErrorKey, string>
}
