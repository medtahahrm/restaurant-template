'use client'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Download, EllipsisVertical, Share, SquarePlus, X } from 'lucide-react'
import { useInstall } from '@/components/InstallApp'
import { useT } from '@/components/LocaleProvider'
import { site } from '@/data/site'

const LATER = 'resto-install-later' // when the visitor last closed the sheet
const CONSENT = 'resto-consent' // set by the cookie banner: wait until it has been answered
const AGAIN_AFTER = 5 * 24 * 60 * 60 * 1000 // asked again 5 days after closing
const DELAY = 15_000 // after 15 s on the site, not straight away
// Never while ordering, paying or following an order, nor on staff pages
const QUIET = ['/admin', '/rejoindre', '/commander', '/suivi', '/avis']

function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return 'blocked' // storage blocked: behave as if already answered, so we never nag
  }
}

function remember() {
  try {
    localStorage.setItem(LATER, String(Date.now()))
  } catch {}
}

// Bottom sheet reminding phone visitors that the site installs as an app.
// Every few days at most, on phones only, never once installed.
export default function InstallReminder() {
  const t = useT().install
  const pathname = usePathname() ?? ''
  const { installed, canPrompt, ios, android, install } = useInstall()
  const [open, setOpen] = useState(false)

  const quiet = QUIET.some((p) => pathname.startsWith(p))
  const possible = !installed && (canPrompt || ios || android)

  useEffect(() => {
    if (!possible || quiet || !window.matchMedia('(max-width: 767px)').matches) return
    const last = Number(read(LATER) ?? 0)
    if (Date.now() - last < AGAIN_AFTER) return
    const timer = setTimeout(() => {
      if (read(CONSENT)) setOpen(true) // the cookie question comes first
    }, DELAY)
    return () => clearTimeout(timer)
  }, [possible, quiet])

  const close = () => {
    remember()
    setOpen(false)
  }

  const installNow = async () => {
    await install()
    close()
  }

  // Close with Escape
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      remember()
      setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const steps = ios
    ? [
        { icon: Share, text: t.iosShare },
        { icon: SquarePlus, text: t.iosAdd },
        { icon: Check, text: t.iosConfirm },
      ]
    : [
        { icon: EllipsisVertical, text: t.androidMenu },
        { icon: Download, text: t.androidAdd },
      ]

  return (
    <AnimatePresence>
      {open && possible && !quiet && (
        <div className="fixed inset-0 z-[60] flex items-end md:hidden" role="dialog" aria-modal="true" aria-labelledby="install-title">
          <motion.button
            type="button"
            aria-label={t.later}
            onClick={close}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="pb-safe relative max-h-[90svh] w-full overflow-y-auto overscroll-contain rounded-t-3xl border-t border-white/10 bg-char text-white shadow-2xl"
          >
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/20" aria-hidden />
            <div className="px-5 pb-5 pt-4">
              <div className="flex items-start gap-3.5">
                {/* eslint-disable-next-line @next/next/no-img-element -- small static icon */}
                <img src="/icons/icon-192.png" alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-2xl ring-1 ring-white/15" />
                <div className="min-w-0 flex-1">
                  <h2 id="install-title" className="font-display text-xl font-bold leading-tight">
                    {t.title}
                  </h2>
                  <p className="mt-1 text-sm leading-snug text-white/65">{t.text(site.name)}</p>
                </div>
                <button
                  type="button"
                  onClick={close}
                  aria-label={t.later}
                  className="-me-1 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 active:bg-white/20"
                >
                  <X size={20} />
                </button>
              </div>

              {canPrompt ? (
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <button type="button" onClick={close} className="rounded-full border border-white/25 py-3 text-sm font-semibold">
                    {t.later}
                  </button>
                  <button
                    type="button"
                    onClick={installNow}
                    className="flex items-center justify-center gap-2 rounded-full bg-gold py-3 text-sm font-bold text-char"
                  >
                    <Download size={17} /> {t.install}
                  </button>
                </div>
              ) : (
                <>
                  <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-gold/85">{t.how}</p>
                  <ol className="mt-2.5 space-y-1.5 rounded-2xl border border-white/10 bg-white/[0.04] p-2">
                    {steps.map((s, i) => (
                      <li key={i} className="flex items-center gap-3 rounded-xl px-2 py-2">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold text-sm font-bold text-char">
                          {i + 1}
                        </span>
                        <span className="min-w-0 flex-1 text-[15px] leading-snug">{s.text}</span>
                        <s.icon size={20} className="shrink-0 text-gold" aria-hidden />
                      </li>
                    ))}
                  </ol>
                  <button type="button" onClick={close} className="mt-4 w-full rounded-full bg-gold py-3 text-sm font-bold text-char">
                    {t.gotIt}
                  </button>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
