import type { Locale } from '@/lib/i18n'
import { fromPacks } from '@/lib/locales'

export type PromoText = {
  title: string
  placeholder: string
  apply: string
  remove: string
  items: string
  discount: (code: string) => string
  applied: (code: string) => string
}

export const PROMO: Record<Locale, PromoText> = {
  fr: {
    title: 'Code promo',
    placeholder: 'Entrez votre code',
    apply: 'Appliquer',
    remove: 'Retirer',
    items: 'Articles',
    discount: (c) => `Code ${c}`,
    applied: (c) => `Code ${c} appliqué`,
  },
  en: {
    title: 'Promo code',
    placeholder: 'Enter your code',
    apply: 'Apply',
    remove: 'Remove',
    items: 'Items',
    discount: (c) => `Code ${c}`,
    applied: (c) => `Code ${c} applied`,
  },
  de: {
    title: 'Gutscheincode',
    placeholder: 'Code eingeben',
    apply: 'Einlösen',
    remove: 'Entfernen',
    items: 'Artikel',
    discount: (c) => `Code ${c}`,
    applied: (c) => `Code ${c} eingelöst`,
  },
  ...fromPacks('promo'),
}