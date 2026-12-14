import fs from 'node:fs'
import path from 'node:path'
import { getPhotos, type BannerPage } from '@/lib/photos'

const SLOT: Record<string, BannerPage> = { '6': 'contact', '2': 'reserver', '3': 'commander', '14': 'galerie' }

function fromFolder(base: string): string | null {
  const dir = path.join(process.cwd(), 'public', 'images', 'gallery')
  try {
    const file = fs
      .readdirSync(dir)
      .find((n) => path.parse(n).name === base && /\.(jpe?g|png|webp)$/i.test(n))
    return file ? `/images/gallery/${encodeURIComponent(file)}` : null
  } catch {
    return null
  }
}

export async function galleryPhoto(base: string): Promise<string | null> {
  const photos = await getPhotos()
  if (photos.length > 0) {
    const page = SLOT[base]
    return photos.find((p) => p.bannerFor === page)?.url ?? null
  }
  return fromFolder(base)
}