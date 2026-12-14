'use client'
import Link from 'next/link'
import { Award, ChefHat, Heart, Smartphone, Star } from 'lucide-react'
import Hero from '@/components/Hero'
import HeroBackdrop from '@/components/HeroBackdrop'
import Logo from '@/components/Logo'
import { useT } from '@/components/LocaleProvider'
import Reveal from '@/components/Reveal'
import { site } from '@/data/site'
import type { ReviewData } from '@/lib/google-reviews'

const featureIcons = [Award, ChefHat, Heart, Smartphone]

// q matches the category titles in the menu (French names)
const cards = [
  { emoji: '🍕', k: 'pizzas', q: 'pizzas' },
  { emoji: '🥟', k: 'calzones', q: 'calzones' },
  { emoji: '🍝', k: 'pasta', q: 'pâtes' },
  { emoji: '🍰', k: 'desserts', q: 'desserts' },
] as const

// Rendered by src/app/page.tsx, which fetches the Google rating and reviews on the server
export default function HomePage({ reviewData }: { reviewData: ReviewData }) {
  const t = useT()
  const { rating, count, reviews, googleUrl } = reviewData
  const countText = count.toLocaleString('fr')

  // Only real numbers: a box is left out while its value is unknown (0 in src/data/site.ts)
  const stats = [
    rating > 0 && { value: `${rating}/5`, label: t.home.stats.rating },
    count > 0 && { value: countText, label: t.home.stats.reviews },
    site.since > 0 && { value: String(site.since), label: t.home.stats.since },
  ].filter((s): s is { value: string; label: string } => !!s)

  return (
    <main>
      <Hero rating={rating} count={count} />

      {/* MARQUEE */}
      <div className="overflow-hidden bg-tomato py-3 text-white md:py-4">
        <div className="marquee flex w-max gap-8 whitespace-nowrap font-display text-xl md:gap-10 md:text-2xl">
          {/* The category names, repeated: the strip slides by half its width, then starts again */}
          {Array.from({ length: 8 }, () => Object.values(t.home.cats)).flat().map((c, i) => (
            <span key={i}>{c} <span className="text-gold">✦</span></span>
          ))}
        </div>
      </div>

      {/* CATEGORY CARDS */}
      <section className="mx-auto max-w-6xl px-5 py-16 md:py-24">
        <Reveal>
          <h2 className="text-center font-display text-3xl font-bold md:text-5xl">{t.home.catTitle}</h2>
          <p className="mt-3 text-center text-char/60">{t.home.catHint}</p>
        </Reveal>
        <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
          {cards.map((c, i) => (
            <Reveal key={c.k} delay={i * 0.08}>
              <Link
                href={`/commander?c=${encodeURIComponent(c.q)}`}
                className="flex h-full flex-col items-center rounded-3xl border border-gold/40 bg-white p-6 text-center shadow-sm transition active:scale-95 md:hover:-translate-y-2 md:hover:shadow-xl"
              >
                <span className="flex h-24 w-24 items-center justify-center rounded-full bg-cream text-5xl">{c.emoji}</span>
                <span className="mt-4 font-display text-xl font-bold">{t.home.cats[c.k]}</span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ABOUT */}
      <section className="bg-white px-5 py-16 md:py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
          <Reveal>
            <p className="text-sm font-semibold uppercase tracking-widest text-tomato">{t.home.aboutEyebrow}</p>
            <h2 className="mt-3 font-display text-3xl font-bold md:text-5xl">{t.home.aboutTitle}</h2>
            <p className="mt-5 text-char/70">{t.home.aboutText(site.name)}</p>
            <Link href="/commander" className="mt-7 inline-block rounded-full bg-tomato px-8 py-4 font-semibold text-white transition active:scale-95">
              {t.home.aboutCta}
            </Link>
          </Reveal>
          <Reveal delay={0.15}>
            {stats.length > 0 ? (
            <div className={`grid gap-4 text-center ${stats.length === 3 ? 'grid-cols-3' : stats.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {stats.map((s) => (
                <div key={s.label} className="rounded-3xl bg-cream p-5">
                  <p className="font-display text-3xl font-bold text-tomato md:text-4xl">{s.value}</p>
                  <p className="mt-1 text-xs text-char/70 md:text-sm">{s.label}</p>
                </div>
              ))}
            </div>
            ) : (
              // No numbers yet: the name on a warm card instead of empty space
              <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-3xl">
                <HeroBackdrop />
                <div className="relative">
                  <Logo size={96} />
                </div>
              </div>
            )}
          </Reveal>
        </div>
      </section>

      {/* FEATURES */}
      <section className="bg-[#0d0b0a] px-5 py-16 text-white md:py-24">
        <div className="mx-auto max-w-6xl">
          <Reveal><h2 className="text-center font-display text-3xl font-bold md:text-5xl">{t.home.whyTitle}</h2></Reveal>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 md:mt-14 md:gap-6 lg:grid-cols-4">
            {t.home.features.map((f, i) => {
              const Icon = featureIcons[i]
              return (
                <Reveal key={f.title} delay={i * 0.1}>
                  <div className="h-full rounded-3xl border border-white/10 bg-white/5 p-6 md:p-7">
                    <Icon className="text-gold" size={32} />
                    <h3 className="mt-4 font-display text-xl font-bold">{f.title}</h3>
                    <p className="mt-2 text-sm text-white/70">{f.text}</p>
                  </div>
                </Reveal>
              )
            })}
          </div>
        </div>
      </section>

      {/* REVIEWS: hidden until there are real ones (src/data/site.ts or live Google reviews) */}
      {reviews.length > 0 && (
      <section className="bg-char py-16 text-white md:py-24">
        <div className="mx-auto max-w-6xl">
          <Reveal className="px-5">
            <h2 className="text-center font-display text-3xl font-bold md:text-5xl">{t.home.reviewsTitle}</h2>
            {/* Links to the restaurant's Google page once live reviews are on */}
            {rating > 0 && count > 0 && (googleUrl ? (
              <a href={googleUrl} target="_blank" rel="noopener noreferrer" className="mt-3 block text-center text-white/60 underline-offset-4 md:hover:text-gold md:hover:underline">
                {t.home.reviewsSub(rating, countText)}
              </a>
            ) : (
              <p className="mt-3 text-center text-white/60">{t.home.reviewsSub(rating, countText)}</p>
            ))}
          </Reveal>
          <div className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 md:mt-14 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible">
            {reviews.map((r, i) => (
              <Reveal key={`${r.name}-${i}`} delay={i * 0.1} className="min-w-[85%] snap-center md:min-w-0">
                <div className="h-full rounded-3xl border border-white/10 bg-white/5 p-6 md:p-7">
                  <div className="flex gap-1 text-gold">
                    {Array.from({ length: r.stars }).map((_, k) => <Star key={k} size={16} className="fill-gold" />)}
                  </div>
                  {/* Reviews are quoted as written (French): keep them left-to-right in Arabic too */}
                  <p lang={r.lang ?? 'fr'} dir="auto" className="mt-4 line-clamp-6 text-white/85">“{r.text}”</p>
                  <p className="mt-5 font-semibold">
                    {r.authorUrl ? (
                      <a href={r.authorUrl} target="_blank" rel="noopener noreferrer" className="md:hover:text-gold">{r.name}</a>
                    ) : (
                      r.name
                    )}
                  </p>
                  {r.when && <p className="text-xs text-white/50">{r.when} · Google</p>}
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      )}
    </main>
  )
}