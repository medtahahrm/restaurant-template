import Link from 'next/link'
import { Home, Pizza } from 'lucide-react'
import { dict } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'
import { site } from '@/data/site'

// Shown for any address that doesn't exist (and for old tracking links), in the visitor's language
export default async function NotFound() {
  const t = dict[await getLocale()].notFound

  return (
    <main className="relative isolate flex min-h-[85svh] items-center justify-center overflow-hidden bg-[#0d0b0a] px-5 pb-20 pt-32 text-center text-white">
      {/* soft glow behind the number, like an oven's mouth */}
      <div aria-hidden className="absolute left-1/2 top-1/2 -z-10 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-tomato/20 blur-3xl" />
      <div className="max-w-lg">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-gold">{site.name}</p>
        <p aria-hidden className="mt-4 font-display text-[7rem] font-bold leading-none text-gold/90 md:text-[9rem]">
          4<span className="inline-block -rotate-12">🍕</span>4
        </p>
        <h1 className="mt-6 font-display text-3xl font-bold md:text-4xl">{t.title}</h1>
        <p className="mx-auto mt-4 max-w-md text-white/70">{t.text}</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/" className="inline-flex items-center justify-center gap-2 rounded-full bg-tomato px-7 py-3.5 font-semibold transition active:opacity-80 md:hover:bg-gold md:hover:text-[#14110f]">
            <Home size={18} /> {t.home}
          </Link>
          <Link href="/commander" className="inline-flex items-center justify-center gap-2 rounded-full border border-white/30 px-7 py-3.5 font-semibold transition active:bg-white/10 md:hover:border-gold md:hover:text-gold">
            <Pizza size={18} /> {t.menu}
          </Link>
        </div>
      </div>
    </main>
  )
}
