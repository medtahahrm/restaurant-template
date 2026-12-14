'use client'
import Link from 'next/link'
import { MapPin, Phone, Clock } from 'lucide-react'
import FacebookIcon from '@/components/FacebookIcon'
import InstagramIcon from '@/components/InstagramIcon'
import Logo from '@/components/Logo'
import { useLocale, useT } from '@/components/LocaleProvider'
import { dayName } from '@/lib/i18n'
import { WEEK_ORDER, type Slot } from '@/lib/settings-shared'
import { site, mapsUrl } from '@/data/site'

export default function Footer({ weekHours }: { weekHours: Slot[][] }) {
  const t = useT()
  const locale = useLocale()

  return (
    <footer className="bg-[#f3e6cf] px-5 py-14 text-[#14110f]/75">
      <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-3">
        <div>
          <Logo size={96} dark />
          <p className="mt-3 text-sm">{t.hero.a} {t.hero.b}</p>
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex items-start gap-2 py-2.5 text-sm hover:text-tomato"
          >
            <MapPin size={16} className="mt-0.5 shrink-0 text-tomato" /> <span dir="ltr">{site.address}</span>
          </a>
          <a href={`tel:${site.phone.replace(/\s/g, '')}`} className="flex items-center gap-2 py-2.5 text-sm hover:text-tomato">
            <Phone size={16} className="text-tomato" /> <span dir="ltr">{site.phone}</span>
          </a>
          <div className="mt-3 flex flex-wrap gap-2">
            {site.facebook && (
              <a
                href={site.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t.footer.facebook}
                className="inline-flex items-center gap-2 rounded-full bg-[#1877F2] px-4 py-2.5 text-sm font-semibold text-white active:opacity-80"
              >
                <FacebookIcon className="h-4 w-4" /> Facebook
              </a>
            )}
            {site.instagram && (
              <a
                href={site.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Instagram ${site.instagramHandle}`}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] px-4 py-2.5 text-sm font-semibold text-white active:opacity-80"
              >
                <InstagramIcon className="h-4 w-4" /> Instagram
              </a>
            )}
          </div>
        </div>

        <div>
          <p className="flex items-center gap-2 font-semibold text-[#14110f]">
            <Clock size={16} className="text-tomato" /> {t.common.hours}
          </p>
          <ul className="mt-3 space-y-1 text-sm">
            {WEEK_ORDER.map((d) => (
              <li key={d} className="flex justify-between gap-4">
                <span>{dayName(d, locale)}</span>
                <span className="text-end">
                  {weekHours[d].length ? weekHours[d].map(([a, b]) => `${a}-${b}`).join(' · ') : t.common.closed}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="font-semibold text-[#14110f]">{t.footer.links}</p>
          <ul className="mt-1 text-sm">
            <li><Link href="/commander" className="block py-2 hover:text-tomato">{t.footer.order}</Link></li>
            <li><Link href="/reserver" className="block py-2 hover:text-tomato">{t.footer.book}</Link></li>
            <li><Link href="/confidentialite" className="block py-2 hover:text-tomato">{t.footer.privacy}</Link></li>
            <li><Link href="/cookies" className="block py-2 hover:text-tomato">{t.footer.cookies}</Link></li>
            <li><Link href="/conditions" className="block py-2 hover:text-tomato">{t.footer.terms}</Link></li>
          </ul>
        </div>
      </div>
      <p className="mt-12 text-center text-xs text-[#14110f]/50">{t.footer.rights(new Date().getFullYear(), site.name)}</p>
    </footer>
  )
}