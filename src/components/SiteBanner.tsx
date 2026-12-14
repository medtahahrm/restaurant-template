'use client'
import { useLocale, useT } from '@/components/LocaleProvider'
import { useSettings } from '@/components/SettingsProvider'
import { useHydrated } from '@/lib/hooks'
import { formatDay } from '@/lib/i18n'
import { ymd } from '@/lib/settings-shared'
import { TIME_ZONE } from '@/data/site'

export default function SiteBanner() {
  const { bannerVisible, bannerText, closures } = useSettings()
  const t = useT()
  const locale = useLocale()
  // Today's date in the restaurant time zone, only known in the browser (avoids a hydration mismatch)
  const today = useHydrated()
    ? ymd(new Date(new Date().toLocaleString('en-US', { timeZone: TIME_ZONE })))
    : ''

  const fmt = (d: string) => formatDay(new Date(`${d}T12:00:00`), locale)

  const lines: string[] = []
  if (bannerVisible && bannerText.trim()) lines.push(bannerText.trim())

  if (today) {
    const limit = ymd(new Date(new Date(`${today}T12:00:00`).getTime() + 14 * 86_400_000))
    const c = closures.find((x) => x.to >= today && x.from <= limit)
    if (c) {
      const when = c.from === c.to ? t.banner.one(fmt(c.from)) : t.banner.range(fmt(c.from), fmt(c.to))
      lines.push(`${t.banner.closure} ${when}${c.reason ? ` (${c.reason})` : ''}`)
    }
  }

  if (lines.length === 0) return null

  return (
    <div className="pt-16">
      <div className="bg-gold px-4 py-2.5 text-center text-sm font-semibold text-[#14110f]">
        {lines.map((l, i) => (
          <p key={i}>{l}</p>
        ))}
      </div>
    </div>
  )
}