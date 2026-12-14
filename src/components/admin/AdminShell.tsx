'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  BookOpen,
  CalendarDays,
  ClipboardList,
  ExternalLink,
  Gift,
  History,
  Images,
  LogOut,
  Menu,
  PhoneCall,
  QrCode,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  TrendingUp,
  UserCog,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react'
import Logo from '@/components/Logo'

type Counts = { orders: number; reservations: number; paused: boolean; busy: number }
// main = phone bar + sidebar, more = "Plus" panel on phones + sidebar, desktop = sidebar only
type NavItem = {
  href: string
  label: string
  short: string
  icon: LucideIcon
  badge: 'orders' | 'reservations' | null
  group: 'main' | 'more' | 'desktop'
}

const NAV: NavItem[] = [
  { href: '/admin', label: 'Commandes', short: 'Commandes', icon: ClipboardList, badge: 'orders', group: 'main' },
  { href: '/admin/commande-telephone', label: 'Commande téléphone', short: 'Tél.', icon: PhoneCall, badge: null, group: 'desktop' },
  { href: '/admin/reservations', label: 'Réservations', short: 'Réserv.', icon: CalendarDays, badge: 'reservations', group: 'main' },
  { href: '/admin/menu', label: 'Menu', short: 'Menu', icon: UtensilsCrossed, badge: null, group: 'main' },
  { href: '/admin/statistiques', label: 'Statistiques', short: 'Stats', icon: TrendingUp, badge: null, group: 'more' },
  { href: '/admin/photos', label: 'Photos', short: 'Photos', icon: Images, badge: null, group: 'more' },
  { href: '/admin/codes-promo', label: 'Codes promo', short: 'Promo', icon: Ticket, badge: null, group: 'more' },
  { href: '/admin/bons-cadeaux', label: 'Bons cadeaux', short: 'Cadeaux', icon: Gift, badge: null, group: 'more' },
  { href: '/admin/carte', label: 'Carte imprimable', short: 'Carte', icon: BookOpen, badge: null, group: 'desktop' },
  { href: '/admin/affiches', label: 'Affiches QR', short: 'Affiches', icon: QrCode, badge: null, group: 'desktop' },
  { href: '/admin/reglages', label: 'Réglages', short: 'Réglages', icon: Settings, badge: null, group: 'main' },
  { href: '/admin/historique', label: 'Historique', short: 'Historique', icon: History, badge: null, group: 'more' },
  { href: '/admin/compte', label: 'Mon compte', short: 'Compte', icon: UserCog, badge: null, group: 'more' },
  { href: '/admin/securite', label: 'Sécurité', short: 'Sécurité', icon: ShieldCheck, badge: null, group: 'more' },
]

export default function AdminShell({
  email,
  mfa,
  locked,
  children,
}: {
  email: string
  mfa: boolean
  locked: boolean
  children: React.ReactNode
}) {
  const pathname = usePathname() ?? ''
  const router = useRouter()
  const [counts, setCounts] = useState<Counts>({ orders: 0, reservations: 0, paused: false, busy: 0 })
  const [more, setMore] = useState(false)

  useEffect(() => {
    if (locked) return
    let alive = true
    const load = async () => {
      try {
        const res = await fetch('/api/admin/counts', { cache: 'no-store' })
        if (res.status === 401) return router.refresh()
        if (!res.ok) return
        const data = await res.json()
        if (alive) setCounts(data)
      } catch {
        // try again at the next refresh
      }
    }
    load()
    const t = setInterval(load, 10_000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [locked, router])

  // number of waiting items in the browser tab title
  useEffect(() => {
    const n = counts.orders + counts.reservations
    document.title = n > 0 ? `(${n}) Espace restaurant` : 'Espace restaurant'
  }, [counts])

  const active = (href: string) => (href === '/admin' ? pathname === '/admin' : pathname.startsWith(href))

  const logout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' })
    // The admin layout re-checks the (now cleared) session cookie and shows the login
    router.replace('/admin')
    router.refresh()
  }

  const Badge = ({ n }: { n: number }) =>
    n > 0 ? <span className="ml-auto rounded-full bg-tomato px-2 py-0.5 text-xs font-bold text-white">{n}</span> : null

  const items = locked ? NAV.filter((n) => n.href === '/admin/securite') : NAV
  const phoneMain = locked ? items : items.filter((n) => n.group === 'main')
  const phoneMore = locked ? [] : items.filter((n) => n.group === 'more')
  const moreActive = phoneMore.some((n) => active(n.href))

  return (
    <div className="min-h-screen bg-[#f3efe7] text-stone-900">
      {/* Sidebar (PC) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col overflow-y-auto bg-[#14110f] p-5 text-white md:flex">
        <Logo size={64} />
        <nav className="mt-8 flex-1 space-y-1">
          {items.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                active(n.href) ? 'bg-white text-stone-900' : 'text-white/75 hover:bg-white/10'
              }`}
            >
              <n.icon size={18} />
              {n.label}
              {n.badge && <Badge n={counts[n.badge]} />}
            </Link>
          ))}
        </nav>
        <div className="space-y-2 border-t border-white/10 pt-4 text-sm">
          <p className="truncate text-white/50">{email}</p>
          <a href="/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-white/75 hover:text-white">
            <ExternalLink size={15} /> Voir le site
          </a>
          <button onClick={logout} className="flex items-center gap-2 text-white/75 hover:text-white">
            <LogOut size={15} /> Déconnexion
          </button>
        </div>
      </aside>

      {/* Top bar (phone) */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between bg-[#14110f] px-4 md:hidden">
        <Logo size={40} />
        <button onClick={logout} aria-label="Déconnexion" className="flex h-10 w-10 items-center justify-center rounded-full text-white/80 active:bg-white/10">
          <LogOut size={20} />
        </button>
      </header>

      {/* "Plus" panel (phone) */}
      {more && (
        <div className="fixed inset-0 z-[45] md:hidden" onClick={() => setMore(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] rounded-3xl bg-white p-2 shadow-2xl"
          >
            {phoneMore.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setMore(false)}
                className={`flex items-center gap-3 rounded-2xl px-4 py-4 text-base font-bold ${active(n.href) ? 'bg-stone-100 text-tomato' : 'text-stone-800'}`}
              >
                <n.icon size={22} /> {n.label}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Bottom tab bar (phone) */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#14110f] md:hidden">
        <div className={`grid ${locked ? 'grid-cols-1' : 'grid-cols-5'}`}>
          {phoneMain.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setMore(false)}
              className={`relative flex flex-col items-center gap-1 py-3 text-[10px] font-semibold ${active(n.href) ? 'text-gold' : 'text-white/70'}`}
            >
              <n.icon size={21} />
              {n.short}
              {n.badge && counts[n.badge] > 0 && (
                <span className="absolute right-[10%] top-1.5 rounded-full bg-tomato px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                  {counts[n.badge]}
                </span>
              )}
            </Link>
          ))}
          {!locked && (
            <button
              type="button"
              onClick={() => setMore((v) => !v)}
              aria-expanded={more}
              className={`flex flex-col items-center gap-1 py-3 text-[10px] font-semibold ${more || moreActive ? 'text-gold' : 'text-white/70'}`}
            >
              <Menu size={21} />
              Plus
            </button>
          )}
        </div>
      </nav>

      <div className="pb-20 pt-14 md:pb-0 md:pl-60 md:pt-0">
        {!locked && (counts.paused || counts.busy > 0) && (
          <div className="mx-auto max-w-3xl px-4 pt-4">
            <Link
              href="/admin/reglages"
              className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold ${
                counts.paused ? 'bg-red-600 text-white' : 'bg-amber-200 text-amber-900'
              }`}
            >
              {counts.paused
                ? 'Les commandes en ligne sont SUSPENDUES. Toucher pour les réactiver.'
                : `Mode occupé : +${counts.busy} min sur les retraits. Toucher pour modifier.`}
            </Link>
          </div>
        )}

        {locked ? (
          <div className="mx-auto max-w-3xl px-4 pt-6">
            <p className="flex items-start gap-3 rounded-2xl bg-red-600 px-4 py-4 text-sm font-bold text-white shadow-lg">
              <ShieldAlert size={22} className="shrink-0" />
              <span>
                Dernière étape : activez la double authentification pour protéger votre compte.
                <span className="mt-1 block font-normal text-white/90">Suivez le guide ci-dessous (3 minutes). Le reste de l’espace restaurant s’ouvrira ensuite.</span>
              </span>
            </p>
          </div>
        ) : (
          !mfa &&
          !pathname.startsWith('/admin/securite') && (
            <div className="mx-auto max-w-3xl px-4 pt-6">
              <Link href="/admin/securite" className="flex items-center gap-3 rounded-2xl bg-red-600 px-4 py-4 text-sm font-bold text-white shadow-lg active:opacity-90">
                <ShieldAlert size={22} className="shrink-0" />
                <span className="flex-1">Votre compte n’est pas protégé : activez la double authentification.</span>
                <span className="shrink-0 rounded-full bg-white px-3 py-1.5 text-red-700">Activer</span>
              </Link>
            </div>
          )
        )}
        {children}
      </div>
    </div>
  )
}