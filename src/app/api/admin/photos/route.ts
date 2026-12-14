import { randomUUID } from 'crypto'
import { NextResponse } from 'next/server'
import { logActivity } from '@/lib/activity'
import { db } from '@/lib/supabase'
import { requireAdmin } from '@/lib/auth'
import { imageInfo } from '@/lib/image-size'
import { toPhoto, type PhotoRow } from '@/lib/photos'

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })
const EXT = { jpeg: 'jpg', png: 'png', webp: 'webp' } as const
const MIME = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const { data, error } = await db().from('photos').select('*').order('position').order('created_at')
  if (error) {
    console.error('Photos list error (did you run the SQL?):', error.message)
    return fail('Erreur base de données.', 500)
  }
  return NextResponse.json({ photos: ((data ?? []) as unknown as PhotoRow[]).map(toPhoto) })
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
  const file = form.get('file')
  if (!(file instanceof File)) return fail('Aucun fichier reçu.')
  if (file.size > 4_000_000) return fail('Photo trop lourde (4 Mo maximum).')

  const buf = Buffer.from(await file.arrayBuffer())
  const info = imageInfo(buf)
  if (!info) return fail('Format non pris en charge. Utilisez JPG, PNG ou WebP.')
  if (info.width > 8000 || info.height > 8000) return fail('Photo trop grande (8000 pixels maximum).')

  const sb = db()
  const key = `${randomUUID()}.${EXT[info.type]}`
  const up = await sb.storage.from('gallery').upload(key, buf, {
    contentType: MIME[info.type],
    cacheControl: '31536000',
  })
  if (up.error) {
    console.error('Storage upload error (is the "gallery" bucket public and created?):', up.error.message)
    return fail("Impossible d'enregistrer la photo.", 500)
  }

  const last = await sb.from('photos').select('position').order('position', { ascending: false }).limit(1)
  const position = ((last.data?.[0] as { position: number } | undefined)?.position ?? -1) + 1

  const { data, error } = await sb
    .from('photos')
    .insert({ path: key, width: info.width, height: info.height, position })
    .select('*')
    .single()
  if (error) {
    await sb.storage.from('gallery').remove([key])
    console.error('Photo insert error:', error.message)
    return fail('Erreur base de données.', 500)
  }
  await logActivity(admin.email, 'photo', 'Photo ajoutée à la galerie')
  return NextResponse.json({ photo: toPhoto(data as unknown as PhotoRow) })
}