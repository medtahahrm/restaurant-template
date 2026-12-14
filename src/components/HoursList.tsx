'use client'
import { useLocale, useT } from '@/components/LocaleProvider'
import { useSettings } from '@/components/SettingsProvider'
import { useHydrated } from '@/lib/hooks'
import { dayName, formatDay } from '@/lib/i18n'
import { WEEK_ORDER, ymd } from '@/lib/settings-shared'
import { TIME_ZONE } from '@/data/site'

export default function HoursList() {
  const { weekHours, closures } = useSettings()
  const t = useT()
  const locale = useLocale()
  // "Today" in the restaurant time zone, only known in the browser (avoids a hydration mismatch)
  const n = useHydrated() ? new Date(new Date().toLocaleString('en-US', { timeZone: TIME_ZONE })) : null
  const today = n ? n.getDay() : null
  const todayKey = n ? ymd(n) : ''

  const upcoming = closures.filter((c) => c.to >= todayKey)
  const fmt = (d: string) => formatDay(new Date(`${d}T12:00:00`), locale)

  return (
    <div>
      <ul className="divide-y divide-white/10">
        {WEEK_ORDER.map((d) => {
          const slots = weekHours[d]
          const isToday = today === d
          return (
            <li
              key={d}
              className={`flex items-center justify-between gap-4 py-3 text-sm ${isToday ? 'font-semibold text-gold' : 'text-white/80'}`}
            >
              <span className="flex items-center gap-2">
                {dayName(d, locale)}
                {isToday && <span className="rounded-full bg-gold/20 px-2 py-0.5 text-xs">{t.hoursList.today}</span>}
              </span>
              <span className="text-right">
                {slots.length ? slots.map(([a, b]) => `${a} - ${b}`).join('  ·  ') : t.common.closed}
              </span>
            </li>
          )
        })}
      </ul>
      {upcoming.length > 0 && (
        <div className="mt-4 rounded-2xl bg-gold/10 p-4 text-sm text-gold">
          <p className="font-semibold">{t.hoursList.closures}</p>
          <ul className="mt-1 space-y-0.5 text-white/80">
            {upcoming.map((c, i) => (
              <li key={i}>
                {c.from === c.to ? t.hoursList.one(fmt(c.from)) : t.hoursList.range(fmt(c.from), fmt(c.to))}
                {c.reason ? ` : ${c.reason}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}