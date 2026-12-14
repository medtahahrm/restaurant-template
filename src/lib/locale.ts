import { cookies, headers } from 'next/headers'
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale } from '@/lib/i18n'

// Server only: the language in the address (?lang=, see src/proxy.ts) first, then the saved choice,
// then the browser language, then French
export async function getLocale(): Promise<Locale> {
  const fromUrl = (await headers()).get('x-lang')
  if (isLocale(fromUrl)) return fromUrl
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value
  if (isLocale(saved)) return saved

  const accept = (await headers()).get('accept-language') ?? ''
  for (const part of accept.split(',')) {
    const code = part.trim().slice(0, 2).toLowerCase()
    if (isLocale(code)) return code
  }
  return DEFAULT_LOCALE
}