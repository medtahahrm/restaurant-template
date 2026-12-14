import Image from 'next/image'
import { site } from '@/data/site'

// The restaurant's logo. size = height in pixels. dark = version for light backgrounds.
// With logo images set in src/data/site.ts they are shown; otherwise the name is written in the
// title font (a clean wordmark, so the template works before any design work).
export default function Logo({ size = 56, dark = false }: { size?: number; dark?: boolean }) {
  const src = dark ? site.logo.dark || site.logo.light : site.logo.light || site.logo.dark
  if (src) {
    return (
      <Image
        src={src}
        alt={site.name}
        width={Math.round(size * site.logo.ratio)}
        height={size}
        priority
        unoptimized
        style={{ height: size, width: 'auto' }}
      />
    )
  }

  // Wordmark: the name, a thin gold rule, and the tagline once the logo is big enough to read it
  return (
    <span
      className={`inline-flex flex-col justify-center leading-none ${dark ? 'text-char' : 'text-white'}`}
      style={{ height: size }}
    >
      <span className="whitespace-nowrap font-display font-bold tracking-tight" style={{ fontSize: Math.max(18, size * 0.36) }}>
        {site.name}
      </span>
      {size >= 72 && (
        <span className="mt-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-gold">
          <span className="h-px w-5 bg-gold" aria-hidden /> {site.tagline}
        </span>
      )}
    </span>
  )
}
