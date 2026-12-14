import Image from 'next/image'

export default async function PageHero({
  eyebrow,
  title,
  subtitle,
  image,
  compact = false,
}: {
  eyebrow: string
  title: string
  subtitle?: string
  image?: string | null | Promise<string | null>
  compact?: boolean
}) {
  const src = await image
  return (
    <section
      className={`relative isolate overflow-hidden bg-[#0d0b0a] px-5 text-center text-white ${
        compact ? 'pb-8 pt-28 md:pb-10 md:pt-32' : 'pb-14 pt-32 md:pb-20 md:pt-40'
      }`}
    >
      {src ? (
        <>
          <Image src={src} alt="" fill priority sizes="100vw" className="-z-10 object-cover object-center opacity-50" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#0d0b0a]/70 via-[#0d0b0a]/60 to-[#0d0b0a]" />
        </>
      ) : (
        // No banner photo yet (admin > Photos): a warm glow in the theme colors
        <div
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--color-gold)_22%,transparent),transparent_65%)]"
          aria-hidden
        />
      )}
      <p className="text-sm font-semibold uppercase tracking-[0.3em] text-gold">{eyebrow}</p>
      {/* hyphens/break-words: long words (Russian, German…) wrap on phones instead of being cut off */}
      <h1
        className={`mt-3 hyphens-auto break-words font-display font-bold ${
          compact ? 'text-4xl md:text-5xl' : 'text-[2.6rem] leading-tight sm:text-5xl md:text-6xl'
        }`}
      >
        {title}
      </h1>
      <div className="mx-auto mt-5 h-px w-24 bg-gold" />
      {subtitle && <p className="mx-auto mt-5 max-w-xl text-white/75">{subtitle}</p>}
    </section>
  )
}