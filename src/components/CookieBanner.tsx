'use client'
import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Cookie } from 'lucide-react'
import { useT } from '@/components/LocaleProvider'
import { useHydrated } from '@/lib/hooks'

const KEY = 'resto-consent'

function hasChosen() {
  try {
    return !!localStorage.getItem(KEY)
  } catch {
    return true // storage blocked: don't nag
  }
}

export default function CookieBanner() {
  const pathname = usePathname()
  const t = useT()
  const hydrated = useHydrated()
  const [chosen, setChosen] = useState(false)
  const show = hydrated && !chosen && !hasChosen()

  const choose = (v: 'all' | 'essential') => {
    try {
      localStorage.setItem(KEY, v)
    } catch {}
    setChosen(true)
  }

  if (!show || pathname.startsWith('/admin')) return null

  return (
    // z-30: under the phone menu (z-40) and the dish / cart windows, which would otherwise be hidden.
    // Compact on phones: it shouldn't cover half of a small screen.
    <div className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 rounded-3xl border border-white/10 bg-char p-4 text-white shadow-2xl md:inset-x-auto md:bottom-6 md:left-6 md:max-w-sm md:p-5">
      <div className="flex items-center gap-2 font-display text-base font-bold md:text-lg">
        <Cookie size={18} className="shrink-0 text-gold" /> {t.cookie.title}
      </div>
      <p className="mt-1.5 text-[13px] leading-snug text-white/70 md:mt-2 md:text-sm">
        {t.cookie.text}{' '}
        <Link href="/cookies" className="underline">{t.cookie.link}</Link>.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 md:mt-4">
        <button onClick={() => choose('all')} className="rounded-full bg-gold px-3 py-2.5 text-sm font-semibold text-char">{t.cookie.all}</button>
        <button onClick={() => choose('essential')} className="rounded-full border border-white/30 px-3 py-2.5 text-sm font-semibold">{t.cookie.essential}</button>
      </div>
    </div>
  )
}