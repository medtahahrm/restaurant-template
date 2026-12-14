import { NextResponse, type NextRequest } from 'next/server'

// Language in the address: /commander?lang=de shows the German page and remembers German.
// This gives every language its own address, so search engines can list each version.
// (The list is repeated here on purpose: the proxy stays tiny and doesn't load the translations.
// Keep it in sync with LANGUAGES in src/lib/i18n.ts.)
const CODES = ['fr', 'en', 'de', 'lb', 'pt', 'it', 'es', 'nl', 'pl', 'tr', 'ru', 'ar', 'zh']

export function proxy(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get('lang')
  if (!lang || !CODES.includes(lang)) return NextResponse.next()

  // Tell the page which language to render, for this very request
  const headers = new Headers(request.headers)
  headers.set('x-lang', lang)
  const response = NextResponse.next({ request: { headers } })
  // ...and remember it for the next pages
  response.cookies.set('lang', lang, { path: '/', maxAge: 31_536_000, sameSite: 'lax' })
  return response
}

export const config = {
  // Pages only: not the API, Next.js files, images or other files with an extension
  matcher: ['/((?!api|_next|admin|.*\\..*).*)'],
}
