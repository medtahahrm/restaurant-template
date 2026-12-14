import type { Metadata, Viewport } from 'next'
import { Playfair_Display, Inter, Cairo } from 'next/font/google'
import Footer from '@/components/Footer'
import SiteChrome from '@/components/SiteChrome'
import { LocaleProvider } from '@/components/LocaleProvider'
import { RegisterServiceWorker } from '@/components/InstallApp'
import Analytics from '@/components/Analytics'
import { SettingsProvider } from '@/components/SettingsProvider'
import { getLocale } from '@/lib/locale'
import { dict, isRtl } from '@/lib/i18n'
import { pageMetadata } from '@/lib/seo'
import { restaurantJsonLd } from '@/lib/schema'
import { getSettings } from '@/lib/settings'
import { site } from '@/data/site'
import './globals.css'

// Settings (hours, banner, pause) and the language are read on every request
export const dynamic = 'force-dynamic'

// latin-ext: Polish, Turkish, Luxembourgish letters. cyrillic: Russian.
const playfair = Playfair_Display({ subsets: ['latin', 'latin-ext', 'cyrillic'], variable: '--font-playfair', style: ['normal', 'italic'] })
const inter = Inter({ subsets: ['latin', 'latin-ext', 'cyrillic'], variable: '--font-inter' })
// Arabic letters only: browsers download it just when Arabic text is on screen. Chinese uses the system font.
const cairo = Cairo({ subsets: ['arabic'], variable: '--font-arabic', preload: false })

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: site.appColors.theme,
}

// Home page title and description, in the visitor's language (other pages set their own)
export async function generateMetadata(): Promise<Metadata> {
  const t = dict[await getLocale()]
  return {
    metadataBase: new URL(site.url),
    ...(await pageMetadata('', `${site.name} | ${t.hero.a} ${t.hero.b}`, t.hero.sub)),
    // iPhone: full-screen app when added to the home screen (Android reads app/manifest.ts)
    appleWebApp: { capable: true, title: site.name, statusBarStyle: 'black-translucent' },
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [settings, locale] = await Promise.all([getSettings(), getLocale()])

  return (
    <html lang={locale} dir={isRtl(locale) ? 'rtl' : 'ltr'} className={`${playfair.variable} ${inter.variable} ${cairo.variable}`}>
      <body>
        <script
          type="application/ld+json"
          // "<" is written as \u003c so a stray "</script>" in the data can never break out of this tag
          dangerouslySetInnerHTML={{ __html: JSON.stringify(restaurantJsonLd(settings.weekHours)).replace(/</g, '\\u003c') }}
        />
        <RegisterServiceWorker />
        <Analytics />
        <LocaleProvider locale={locale}>
          <SettingsProvider settings={settings}>
            <SiteChrome footer={<Footer weekHours={settings.weekHours} />}>{children}</SiteChrome>
          </SettingsProvider>
        </LocaleProvider>
      </body>
    </html>
  )
}