'use client'
import { useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { motion, useScroll, useTransform } from 'framer-motion'
import { Star } from 'lucide-react'
import OpenNow from '@/components/OpenNow'
import { useT } from '@/components/LocaleProvider'
import HeroBackdrop from '@/components/HeroBackdrop'
import { site } from '@/data/site'

export default function Hero({ rating = site.rating, count = site.reviewCount }: { rating?: number; count?: number }) {
  const t = useT()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '20%'])
  const scale = useTransform(scrollYProgress, [0, 1], [1.05, 1.2])

  return (
    <section
      ref={ref}
      className="relative flex min-h-svh items-center justify-center overflow-hidden bg-char px-5 pb-16 pt-24 text-center text-white"
    >
      {/* Background with parallax: the photo set in site.heroImage, or a drawn one */}
      <motion.div style={{ y, scale }} className="absolute inset-0">
        {site.heroImage ? (
          <Image
            src={site.heroImage}
            alt={t.hero.alt}
            fill
            priority
            quality={80}
            sizes="100vw"
            className="object-cover object-center"
          />
        ) : (
          <HeroBackdrop />
        )}
      </motion.div>

      {/* Dark overlay: keeps the text readable on any photo */}
      <div className="absolute inset-0 bg-gradient-to-b from-char/80 via-char/65 to-char/95" />

      <div className="relative z-10 w-full max-w-4xl">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
          <OpenNow />
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9 }}
          className="mt-6 font-display text-[2.6rem] font-bold leading-[1.1] drop-shadow-lg sm:text-6xl md:text-8xl"
        >
          {t.hero.a} <span className="text-gold">{t.hero.b}</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="mx-auto mt-5 max-w-xl text-base text-white/90 drop-shadow md:text-lg"
        >
          {t.hero.sub}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="mt-9 flex flex-col gap-3 sm:flex-row sm:justify-center sm:gap-4"
        >
          <Link href="/commander" className="rounded-full bg-tomato px-8 py-4 text-center text-lg font-semibold transition active:scale-95 md:hover:scale-105 md:hover:bg-gold md:hover:text-char">
            {t.hero.order}
          </Link>
          <Link href="/reserver" className="rounded-full border border-white/50 bg-black/20 px-8 py-4 text-center text-lg font-semibold backdrop-blur-sm transition active:bg-white active:text-char md:hover:bg-white md:hover:text-char">
            {t.hero.book}
          </Link>
        </motion.div>

        {/* Only real numbers: hidden while there is no rating */}
        {rating > 0 && count > 0 && (
          <div className="mt-9 flex items-center justify-center gap-2 text-gold">
            <Star className="fill-gold" size={18} />
            <span className="font-semibold">{rating}</span>
            <span className="text-sm text-white/80">{t.hero.reviews(count.toLocaleString('fr'))}</span>
          </div>
        )}
      </div>
    </section>
  )
}