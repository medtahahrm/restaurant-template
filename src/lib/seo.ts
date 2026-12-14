import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { getLocale } from '@/lib/locale'
import { LOCALES, type Locale } from '@/lib/i18n'
import { site } from '@/data/site'

// Facebook / WhatsApp link previews want a language_COUNTRY code
const OG_LOCALE: Record<Locale, string> = {
  fr: 'fr_LU',
  en: 'en_GB',
  de: 'de_LU',
  lb: 'lb_LU',
  pt: 'pt_PT',
  it: 'it_IT',
  es: 'es_ES',
  nl: 'nl_NL',
  pl: 'pl_PL',
  tr: 'tr_TR',
  ru: 'ru_RU',
  ar: 'ar_AR',
  zh: 'zh_CN',
}

// Title, description and language links of a public page, in the visitor's language.
// Every language has its own address (?lang=xx), and each page tells search engines about all of them.
export async function pageMetadata(path: string, title: string, description: string): Promise<Metadata> {
  const locale = await getLocale()
  const explicit = !!(await headers()).get('x-lang') // the address itself names the language
  const url = (l: Locale) => `${path || '/'}?lang=${l}`
  const canonical = explicit ? url(locale) : path || '/'

  return {
    title,
    description,
    alternates: {
      canonical,
      languages: { ...Object.fromEntries(LOCALES.map((l) => [l, url(l)])), 'x-default': path || '/' },
    },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: site.name,
      locale: OG_LOCALE[locale],
      alternateLocale: LOCALES.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
      type: 'website',
    },
  }
}

// `Page | ${site.name}`
export const withSite = (page: string) => `${page} | ${site.name}`
