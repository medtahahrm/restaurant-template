'use client'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Download, Share } from 'lucide-react'
import { useT } from '@/components/LocaleProvider'
import { useHydrated } from '@/lib/hooks'

// The browser's own install offer (Chrome, Edge, Samsung Internet on Android and computers)
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

// Shared by the menu button and the reminder sheet. Listening starts as soon as this file loads
// (the layout imports it), so the browser's offer isn't missed before a component appears.
let saved: InstallPrompt | null = null
let installedNow = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // show our own button / sheet instead of the browser's banner
    saved = e as InstallPrompt
    emit()
  })
  window.addEventListener('appinstalled', () => {
    saved = null
    installedNow = true
    emit()
  })
}

// What this visitor's phone can do. `installed` is also true until checked in the browser.
export function useInstall() {
  const hydrated = useHydrated()
  const prompt = useSyncExternalStore(subscribe, () => saved, () => null)
  const justInstalled = useSyncExternalStore(subscribe, () => installedNow, () => false)

  const standalone =
    hydrated &&
    (window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)
  const ua = hydrated ? navigator.userAgent : ''
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && hydrated && navigator.maxTouchPoints > 1) // iPads say "Mac"
  const android = /Android/.test(ua)

  // Opens the browser's install window; true when the visitor accepted
  const install = async () => {
    const p = saved
    if (!p) return false
    await p.prompt()
    const { outcome } = await p.userChoice
    saved = null
    emit()
    return outcome === 'accepted'
  }

  return { hydrated, installed: !hydrated || standalone || justInstalled, canPrompt: !!prompt, ios, android, install }
}

// "Install the app" button in the phone menu. Shown only where it can work: browsers that offer
// installing, or iPhone/iPad (which needs Share > Add to Home Screen, so a hint is shown).
// Hidden once the site is already open as an installed app.
export default function InstallApp({ className = '' }: { className?: string }) {
  const t = useT().nav
  const [hint, setHint] = useState(false)
  const { installed, canPrompt, ios, install } = useInstall()

  if (installed || (!canPrompt && !ios)) return null

  const click = () => {
    if (canPrompt) install()
    else setHint(!hint)
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={click}
        className="mx-auto flex items-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold text-white/90 transition active:bg-white/10 md:hover:border-gold md:hover:text-gold"
      >
        <Download size={16} /> {t.installApp}
      </button>
      {hint && (
        <p className="mx-auto mt-3 flex max-w-xs items-start justify-center gap-2 text-center text-sm text-white/70">
          <Share size={16} className="mt-0.5 shrink-0 text-gold" /> {t.installIos}
        </p>
      )}
    </div>
  )
}

// Registers the offline helper (public/sw.js) once the page has loaded. Live site only:
// during development it fights with the automatic reload, so it is removed there instead.
export function RegisterServiceWorker() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    if (process.env.NODE_ENV !== 'production') {
      navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {})
      return
    }
    const register = () => navigator.serviceWorker.register('/sw.js').catch(() => {})
    if (document.readyState === 'complete') register()
    else window.addEventListener('load', register, { once: true })
  }, [])
  return null
}
