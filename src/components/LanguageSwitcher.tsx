'use client'
import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, Globe } from 'lucide-react'
import { useLocale, useT } from '@/components/LocaleProvider'
import { LANGUAGES, LOCALE_COOKIE, type Locale } from '@/lib/i18n'

// Remembered for a year; the server reads it to pick the language
function saveLocale(l: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`
}

// Header: a "🌐 EN ⌄" button opening a list. Phone menu (big): a wide button opening a grid.
export default function LanguageSwitcher({ big = false }: { big?: boolean }) {
  const router = useRouter()
  const locale = useLocale()
  const t = useT()
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const root = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const current = LANGUAGES.find((l) => l.code === locale) ?? LANGUAGES[0]

  const choose = (l: Locale) => {
    setOpen(false)
    if (l === locale) return
    saveLocale(l)
    // An address like /commander?lang=de would bring German back: drop ?lang= when it's there
    const url = new URL(window.location.href)
    if (url.searchParams.has('lang')) {
      url.searchParams.delete('lang')
      startTransition(() => router.replace(url.pathname + url.search + url.hash))
    } else {
      startTransition(() => router.refresh())
    }
  }

  // Close on a click outside or on Escape
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  // Focus the current language when the list opens; arrow keys move between languages
  useEffect(() => {
    if (open) list.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus()
  }, [open])
  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = [...(list.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? [])]
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }

  const items = LANGUAGES.map((l) => {
    const active = l.code === locale
    return (
      <button
        key={l.code}
        type="button"
        role="menuitemradio"
        aria-checked={active}
        lang={l.code}
        onClick={() => choose(l.code)}
        className={`flex w-full items-center justify-between gap-2 rounded-xl text-start transition ${
          big ? 'border px-3 py-3 text-sm min-[360px]:px-3.5 min-[360px]:text-[15px]' : 'px-3 py-2.5'
        } ${
          active
            ? `bg-gold/15 font-semibold text-gold ${big ? 'border-gold/60' : ''}`
            : `text-white/85 hover:bg-white/10 hover:text-white focus-visible:bg-white/10 ${big ? 'border-white/10' : ''}`
        }`}
      >
        <span dir="auto" className={big ? 'min-w-0 break-words' : 'truncate'}>{l.name}</span>
        {active ? (
          <Check size={16} className="shrink-0" aria-hidden />
        ) : big ? null : (
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-white/35" aria-hidden>
            {l.code}
          </span>
        )}
      </button>
    )
  })

  return (
    <div ref={root} className={`relative ${big ? 'w-full' : ''}`}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t.nav.language}: ${current.name}`}
        className={`flex items-center gap-2 rounded-full border text-white transition ${
          open ? 'border-gold/70 bg-white/10' : 'border-white/20 bg-white/5 hover:border-white/40 hover:bg-white/10'
        } ${big ? 'mx-auto px-5 py-3 text-base' : 'h-9 px-3 text-sm'} ${pending ? 'opacity-60' : ''}`}
      >
        <Globe size={big ? 20 : 16} className={`text-gold ${pending ? 'animate-spin' : ''}`} aria-hidden />
        <span className="font-semibold">{big ? current.name : current.code.toUpperCase()}</span>
        <ChevronDown size={big ? 18 : 14} className={`text-white/60 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      <AnimatePresence>
        {open &&
          (big ? (
            <motion.div
              ref={list}
              role="menu"
              aria-label={t.nav.language}
              onKeyDown={onListKey}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              {/* No scroll of its own: the whole phone menu scrolls (two nested scroll areas confuse fingers) */}
              <div className="grid grid-cols-2 gap-2 pt-4">{items}</div>
            </motion.div>
          ) : (
            <motion.div
              ref={list}
              role="menu"
              aria-label={t.nav.language}
              onKeyDown={onListKey}
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.15 }}
              className="absolute end-0 top-full z-50 mt-3 w-60 origin-top-right rounded-2xl border border-white/10 bg-[#14110f]/95 p-1.5 shadow-2xl shadow-black/50 backdrop-blur-xl rtl:origin-top-left"
            >
              <p className="px-3 pb-1.5 pt-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold/80">{t.nav.language}</p>
              <div className="max-h-[min(75vh,36rem)] space-y-0.5 overflow-y-auto">{items}</div>
            </motion.div>
          ))}
      </AnimatePresence>
    </div>
  )
}
