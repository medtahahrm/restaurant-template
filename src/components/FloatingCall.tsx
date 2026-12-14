'use client'
import { usePathname } from 'next/navigation'
import { Phone } from 'lucide-react'
import { useT } from '@/components/LocaleProvider'
import { site } from '@/data/site'

export default function FloatingCall() {
  const pathname = usePathname()
  const t = useT()
  if (pathname.startsWith('/admin') || pathname.startsWith('/commander')) return null
  return (
    <a
      href={`tel:${site.phone.replace(/\s/g, '')}`}
      aria-label={t.common.callRestaurant}
      className="fixed bottom-6 right-6 z-40 hidden h-14 w-14 items-center justify-center rounded-full bg-tomato text-white shadow-xl active:scale-95 md:flex"
    >
      <Phone size={24} />
    </a>
  )
}