'use client'
import { useCallback, useSyncExternalStore } from 'react'
import { useT } from '@/components/LocaleProvider'
import { useSettings } from '@/components/SettingsProvider'
import { closureOn, ymd } from '@/lib/settings-shared'
import { TIME_ZONE } from '@/data/site'

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))

// Re-check every minute
const everyMinute = (cb: () => void) => {
  const timer = setInterval(cb, 60_000)
  return () => clearInterval(timer)
}

export default function OpenNow() {
  const { weekHours, closures } = useSettings()
  const t = useT()

  const check = useCallback(() => {
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: TIME_ZONE }))
    if (closureOn(ymd(now), closures)) return false
    const mins = now.getHours() * 60 + now.getMinutes()
    return weekHours[now.getDay()].some(([a, b]) => mins >= toMin(a) && mins < toMin(b))
  }, [weekHours, closures])

  // null on the server and during hydration: the visitor's clock is only known in the browser
  const open = useSyncExternalStore<boolean | null>(everyMinute, check, () => null)

  if (open === null) return null
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium ${open ? 'bg-green-500/15 text-green-400' : 'bg-white/10 text-white/70'}`}>
      <span className={`h-2 w-2 rounded-full ${open ? 'animate-pulse bg-green-400' : 'bg-white/50'}`} />
      {open ? t.common.openNow : t.common.closedNow}
    </span>
  )
}