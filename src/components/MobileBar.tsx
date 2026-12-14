'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Phone, CalendarDays, ShoppingBag } from 'lucide-react'
import { useT } from '@/components/LocaleProvider'
import { site } from '@/data/site'

export default function MobileBar() {
  const pathname = usePathname()
  const t = useT()
  if (pathname.startsWith('/admin')) return null

  const item = 'flex flex-col items-center gap-1 py-3 active:bg-white/10'
  const on = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))

  return (
    <nav aria-label={t.nav.quick} className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-char/95 backdrop-blur-lg md:hidden">
      <div className="grid grid-cols-4 text-center text-xs font-medium text-white">
        <Link href="/" className={`${item} ${on('/') ? 'text-gold' : ''}`}>
          <Home size={20} />
          {t.nav.home}
        </Link>
        <a href={`tel:${site.phone.replace(/\s/g, '')}`} className={item}>
          <Phone size={20} />
          {t.nav.call}
        </a>
        <Link href="/reserver" className={`${item} ${on('/reserver') ? 'text-gold' : ''}`}>
          <CalendarDays size={20} />
          {t.nav.book}
        </Link>
        <Link href="/commander" className={`${item} bg-tomato active:opacity-80`}>
          <ShoppingBag size={20} />
          {t.nav.order}
        </Link>
      </div>
    </nav>
  )
}