'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useT } from '@/components/LocaleProvider'

export type GalleryImage = { src: string; alt: string; width: number; height: number }

export default function Gallery({ images }: { images: GalleryImage[] }) {
  const t = useT().gallery
  const [open, setOpen] = useState<number | null>(null)
  const touchX = useRef<number | null>(null)

  const total = images.length
  const go = useCallback(
    (d: number) => setOpen((i) => (i === null ? i : (i + d + total) % total)),
    [total]
  )

  // keyboard: Escape closes, arrows move
  useEffect(() => {
    if (open === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null)
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, go])

  // stop the page from scrolling behind the viewer
  useEffect(() => {
    document.body.style.overflow = open !== null ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  if (total === 0) {
    return <p className="mt-16 text-center text-white/60">{t.soon}</p>
  }

  const current = open !== null ? images[open] : null

  return (
    <>
      <div className="mt-12 columns-2 gap-3 md:columns-3 md:gap-4 lg:columns-4">
        {images.map((img, i) => (
          <motion.button
            key={img.src}
            type="button"
            onClick={() => setOpen(i)}
            aria-label={t.enlarge(img.alt)}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.5, delay: (i % 4) * 0.06 }}
            className="group relative mb-3 block w-full break-inside-avoid overflow-hidden rounded-2xl bg-white/5 md:mb-4"
            style={{ aspectRatio: `${img.width} / ${img.height}` }}
          >
            <Image
              src={img.src}
              alt={img.alt}
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
              className="object-cover transition duration-700 md:group-hover:scale-110"
            />
            <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 transition md:group-hover:opacity-100" />
          </motion.button>
        ))}
      </div>

      <AnimatePresence>
        {current && open !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(null)}
            onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchX.current === null) return
              const dx = e.changedTouches[0].clientX - touchX.current
              touchX.current = null
              if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
            }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4"
            role="dialog"
            aria-modal="true"
            aria-label={t.viewer}
          >
            <button
              onClick={() => setOpen(null)}
              aria-label={t.close}
              className="absolute right-4 top-4 z-10 flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white active:bg-white/20"
            >
              <X size={26} />
            </button>

            <p className="absolute left-1/2 top-6 -translate-x-1/2 text-sm font-medium text-white/70">
              {open + 1} / {total}
            </p>

            <button
              onClick={(e) => {
                e.stopPropagation()
                go(-1)
              }}
              aria-label={t.prev}
              className="absolute left-3 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white active:bg-white/20"
            >
              <ChevronLeft size={28} />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation()
                go(1)
              }}
              aria-label={t.next}
              className="absolute right-3 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white active:bg-white/20"
            >
              <ChevronRight size={28} />
            </button>

            <motion.div
              key={current.src}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
            >
              <Image
                src={current.src}
                alt={current.alt}
                width={current.width}
                height={current.height}
                sizes="100vw"
                priority
                className="max-h-[82vh] w-auto max-w-[calc(100vw-2rem)] rounded-xl object-contain"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}