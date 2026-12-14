'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import FacebookIcon from '@/components/FacebookIcon'
import InstagramIcon from '@/components/InstagramIcon'
import InstallApp from '@/components/InstallApp'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import Logo from '@/components/Logo'
import { useT } from '@/components/LocaleProvider'
import { site } from '@/data/site'

const links = [
  { href: '/', key: 'home' },
  { href: '/galerie', key: 'gallery' },
  { href: '/reserver', key: 'book' },
  { href: '/contact', key: 'contact' },
] as const

export default function Header() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const t = useT()

  // stops the page from scrolling behind the open menu
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  const active = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-char/80 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 text-white">
          <Link href="/" onClick={() => setOpen(false)} aria-label={t.nav.homeAria(site.name)}>
            <Logo size={52} />
          </Link>

          {/* Desktop menu */}
          <nav className="hidden items-center gap-6 text-sm md:flex">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active(l.href) ? 'page' : undefined}
                className={active(l.href) ? 'font-semibold text-gold' : 'hover:text-gold'}
              >
                {t.nav[l.key]}
              </Link>
            ))}
            <LanguageSwitcher />
            <Link href="/commander" className="rounded-full bg-tomato px-5 py-2 font-semibold transition hover:bg-gold hover:text-char">
              {t.nav.order}
            </Link>
          </nav>

          {/* Phone menu button, with the word "Menu" to be clear */}
          <button
            onClick={() => setOpen(!open)}
            aria-label={open ? t.nav.closeMenu : t.nav.openMenu}
            className="flex h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold md:hidden"
          >
            {open ? <X size={26} /> : <Menu size={26} />}
            <span>{open ? t.nav.close : t.nav.menu}</span>
          </button>
        </div>
      </header>

      {/* Full-screen menu on phones */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-char text-white md:hidden"
          >
            {/* Centered when it fits, scrollable from the top when the phone is short or the
                language list is open (justify-center alone cut off both ends) */}
            <div className="flex min-h-full flex-col justify-center px-8 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-20">
            <nav className="flex flex-col">
              {links.map((l, i) => (
                <motion.div
                  key={l.href}
                  initial={{ opacity: 0, x: -30 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 + i * 0.07 }}
                >
                  <Link
                    href={l.href}
                    onClick={() => setOpen(false)}
                    aria-current={active(l.href) ? 'page' : undefined}
                    className={`block border-b border-white/10 py-4 font-display text-[2rem] font-bold leading-tight active:text-gold min-[400px]:py-5 min-[400px]:text-4xl ${active(l.href) ? 'text-gold' : ''}`}
                  >
                    {t.nav[l.key]}
                  </Link>
                </motion.div>
              ))}
            </nav>

            <div className="mt-8">
              <LanguageSwitcher big />
            </div>

            <Link
              href="/commander"
              onClick={() => setOpen(false)}
              className="mt-8 rounded-full bg-tomato py-4 text-center text-lg font-semibold"
            >
              {t.nav.orderTakeaway}
            </Link>
            <a href={`tel:${site.phone.replace(/\s/g, '')}`} dir="ltr" className="mt-4 text-center text-white/70">
              {site.phone}
            </a>
            <div className="mt-4 flex items-center justify-center gap-6 text-white/80">
              {site.facebook && (
                <a href={site.facebook} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 active:text-gold">
                  <FacebookIcon className="h-5 w-5" /> Facebook
                </a>
              )}
              {site.instagram && (
                <a href={site.instagram} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 active:text-gold">
                  <InstagramIcon className="h-5 w-5" /> Instagram
                </a>
              )}
            </div>
            <InstallApp className="mt-6" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}