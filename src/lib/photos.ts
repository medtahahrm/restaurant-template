import { cache } from 'react'
import { db, demoMode } from '@/lib/supabase'

export type BannerPage = 'contact' | 'reserver' | 'commander' | 'galerie'
export type PhotoRow = {
  id: string
  path: string
  width: number
  height: number
  position: number
  banner_for: string | null
}
export type Photo = {
  id: string
  url: string
  width: number
  height: number
  position: number
  bannerFor: string | null
}

// Public address of a file in the "gallery" storage bucket
export const publicUrl = (path: string) =>
  `${(process.env.SUPABASE_URL ?? '').replace(/\/$/, '')}/storage/v1/object/public/gallery/${path}`

export const toPhoto = (r: PhotoRow): Photo => ({
  id: r.id,
  url: publicUrl(r.path),
  width: r.width,
  height: r.height,
  position: r.position,
  bannerFor: r.banner_for,
})

// Server only. Returns [] if the table does not exist yet, so the old folder keeps working.
export const getPhotos = cache(async (): Promise<Photo[]> => {
  if (demoMode()) return []
  const { data, error } = await db().from('photos').select('*').order('position').order('created_at')
  if (error) {
    console.error('Photos load error (did you run the SQL?):', error.message)
    return []
  }
  return ((data ?? []) as unknown as PhotoRow[]).map(toPhoto)
})