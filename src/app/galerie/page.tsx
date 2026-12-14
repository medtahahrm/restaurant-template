import fs from 'node:fs'
import path from 'node:path'
import Link from 'next/link'
import Gallery, { type GalleryImage } from '@/components/Gallery'
import FacebookIcon from '@/components/FacebookIcon'
import InstagramIcon from '@/components/InstagramIcon'
import PageHero from '@/components/PageHero'
import { dict } from '@/lib/i18n'
import { galleryPhoto } from '@/lib/gallery-photo'
import { getLocale } from '@/lib/locale'
import { readSize } from '@/lib/image-size'
import { getPhotos } from '@/lib/photos'
import { site } from '@/data/site'
import { pageMetadata, withSite } from '@/lib/seo'

export async function generateMetadata() {
  const t = dict[await getLocale()]
  return pageMetadata('/galerie', withSite(t.nav.gallery), t.gallery.sub)
}

// Used only until the photos are imported into /admin/photos
function loadFolder(alt: (i: number, n: string) => string): GalleryImage[] {
  const dir = path.join(process.cwd(), 'public', 'images', 'gallery')
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((f, i) => ({
      src: `/images/gallery/${encodeURIComponent(f)}`,
      alt: alt(i + 1, site.name),
      ...(readSize(path.join(dir, f)) ?? { width: 800, height: 1000 }),
    }))
}

export default async function Galerie() {
  const t = dict[await getLocale()]
  const photos = await getPhotos()
  const images: GalleryImage[] = photos.length
    ? photos.map((p, i) => ({ src: p.url, alt: t.gallery.alt(i + 1, site.name), width: p.width, height: p.height }))
    : loadFolder(t.gallery.alt)

  return (
    <main className="min-h-screen bg-[#0d0b0a] text-white">
      <PageHero eyebrow={site.name} title={t.nav.gallery} subtitle={t.gallery.sub} image={galleryPhoto('14')} />

      <div className="mx-auto max-w-6xl px-4 pb-20">
        {images.length > 0 ? (
          <Gallery images={images} />
        ) : (
          <p className="rounded-3xl border border-dashed border-white/15 px-6 py-16 text-center text-white/60">{t.gallery.empty}</p>
        )}

        <div className="mt-16 rounded-3xl border border-white/10 bg-white/5 p-8 text-center">
          <h2 className="font-display text-2xl font-bold md:text-3xl">{t.gallery.hungry}</h2>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/commander" className="rounded-full bg-tomato px-8 py-4 font-semibold text-white active:opacity-80">
              {t.gallery.order}
            </Link>
            {site.facebook && (
              <a
                href={site.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/30 px-8 py-4 font-semibold active:bg-white/10"
              >
                <FacebookIcon className="h-5 w-5" /> {t.gallery.fb}
              </a>
            )}
            {site.instagram && (
              <a
                href={site.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/30 px-8 py-4 font-semibold active:bg-white/10"
              >
                <InstagramIcon className="h-5 w-5" /> <span dir="ltr">{site.instagramHandle}</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}