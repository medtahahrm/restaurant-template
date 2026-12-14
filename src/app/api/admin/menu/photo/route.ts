import { randomUUID } from 'crypto'
import { NextResponse } from 'next/server'
import { logActivity } from '@/lib/activity'
import { z } from 'zod'
import { db } from '@/lib/supabase'
import { requireAdmin } from '@/lib/auth'
import { imageInfo } from '@/lib/image-size'
import { publicUrl } from '@/lib/photos'

// Dish photo: POST (form data: dishId + file) sets or replaces it, DELETE ({ dishId }) removes it.
// Files go in the public "gallery" bucket under dishes/. Needs supabase/setup.sql.

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })
const EXT = { jpeg: 'jpg', png: 'png', webp: 'webp' } as const
const MIME = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const
const dishId = z.string().uuid()

const NEEDS_SQL = 'Photos des plats pas encore activées : lancez le fichier supabase/setup.sql dans Supabase.'
const missingColumn = (msg: string) => /image_path/.test(msg)

const dishName = async (id: string) =>
  ((await db().from('dishes').select('name').eq('id', id).maybeSingle()).data as { name: string } | null)?.name ?? '?'

async function currentPath(id: string) {
  const { data, error } = await db().from('dishes').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return { found: false as const }
  return { found: true as const, path: (data as { image_path?: string | null }).image_path ?? null }
}

export async function POST(req: Request) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return fail('Fichier invalide.')
  }
  const id = dishId.safeParse(form.get('dishId'))
  const file = form.get('file')
  if (!id.success) return fail('Plat inconnu.')
  if (!(file instanceof File)) return fail('Aucun fichier reçu.')
  if (file.size > 4_000_000) return fail('Photo trop lourde (4 Mo maximum).')

  const buf = Buffer.from(await file.arrayBuffer())
  const info = imageInfo(buf)
  if (!info) return fail('Format non pris en charge. Utilisez JPG, PNG ou WebP.')
  if (info.width > 8000 || info.height > 8000) return fail('Photo trop grande (8000 pixels maximum).')

  const sb = db()
  const before = await currentPath(id.data).catch(() => null)
  if (!before) return fail('Erreur base de données.', 500)
  if (!before.found) return fail('Plat introuvable.', 404)

  const key = `dishes/${randomUUID()}.${EXT[info.type]}`
  const up = await sb.storage.from('gallery').upload(key, buf, { contentType: MIME[info.type], cacheControl: '31536000' })
  if (up.error) {
    console.error('Dish photo upload error:', up.error.message)
    return fail("Impossible d'enregistrer la photo.", 500)
  }

  const { error } = await sb.from('dishes').update({ image_path: key }).eq('id', id.data)
  if (error) {
    await sb.storage.from('gallery').remove([key])
    console.error('Dish photo save error:', error.message)
    return fail(missingColumn(error.message) ? NEEDS_SQL : 'Erreur base de données.', 500)
  }
  if (before.path) await sb.storage.from('gallery').remove([before.path])
  await logActivity(admin.email, 'photo', `Photo du plat « ${await dishName(id.data)} » ${before.path ? 'remplacée' : 'ajoutée'}`)
  return NextResponse.json({ ok: true, image: publicUrl(key) })
}

export async function DELETE(req: Request) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  const id = dishId.safeParse(body?.dishId)
  if (!id.success) return fail('Plat inconnu.')

  const sb = db()
  const before = await currentPath(id.data).catch(() => null)
  if (!before) return fail('Erreur base de données.', 500)
  if (!before.found || !before.path) return NextResponse.json({ ok: true })

  const { error } = await sb.from('dishes').update({ image_path: null }).eq('id', id.data)
  if (error) return fail(missingColumn(error.message) ? NEEDS_SQL : 'Erreur base de données.', 500)
  await sb.storage.from('gallery').remove([before.path])
  await logActivity(admin.email, 'photo', `Photo du plat « ${await dishName(id.data)} » retirée`)
  return NextResponse.json({ ok: true })
}

// PUT ({ dishId, photoId }): uses a photo already in the gallery (/admin/photos) for the dish.
// The file is copied, so removing it from the gallery later doesn't leave the dish without a photo.
export async function PUT(req: Request) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  const id = dishId.safeParse(body?.dishId)
  const photoId = z.string().uuid().safeParse(body?.photoId)
  if (!id.success || !photoId.success) return fail('Photo ou plat inconnu.')

  const sb = db()
  const before = await currentPath(id.data).catch(() => null)
  if (!before) return fail('Erreur base de données.', 500)
  if (!before.found) return fail('Plat introuvable.', 404)

  const { data: photo } = await sb.from('photos').select('path').eq('id', photoId.data).maybeSingle()
  const source = (photo as { path: string } | null)?.path
  if (!source) return fail('Photo introuvable dans la galerie.', 404)

  const key = `dishes/${randomUUID()}.${source.split('.').pop() ?? 'jpg'}`
  const copy = await sb.storage.from('gallery').copy(source, key)
  if (copy.error) {
    console.error('Dish photo copy error:', copy.error.message)
    return fail("Impossible d'utiliser cette photo.", 500)
  }
  const { error } = await sb.from('dishes').update({ image_path: key }).eq('id', id.data)
  if (error) {
    await sb.storage.from('gallery').remove([key])
    return fail(missingColumn(error.message) ? NEEDS_SQL : 'Erreur base de données.', 500)
  }
  if (before.path) await sb.storage.from('gallery').remove([before.path])
  await logActivity(admin.email, 'photo', `Photo du plat « ${await dishName(id.data)} » choisie dans la galerie`)
  return NextResponse.json({ ok: true, image: publicUrl(key) })
}
