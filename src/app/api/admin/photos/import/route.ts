import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'crypto'
import { NextResponse } from 'next/server'
import { db } from '@/lib/supabase'
import { requireAdmin } from '@/lib/auth'
import { imageInfo } from '@/lib/image-size'

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })
const EXT = { jpeg: 'jpg', png: 'png', webp: 'webp' } as const
const MIME = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const
const BANNERS: Record<string, string> = { '6': 'contact', '2': 'reserver', '3': 'commander', '14': 'galerie' }

export async function POST() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const sb = db()

  const { count } = await sb.from('photos').select('id', { count: 'exact', head: true })
  if (count) return fail('La bibliothèque contient déjà des photos.')

  const dir = path.join(process.cwd(), 'public', 'images', 'gallery')
  if (!fs.existsSync(dir)) return fail('Dossier public/images/gallery introuvable. Lancez l’import depuis votre ordinateur.')

  const files = fs
    .readdirSync(dir)
    .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  if (files.length === 0) return fail('Aucune photo dans le dossier.')

  let imported = 0
  for (const [i, f] of files.entries()) {
    const buf = fs.readFileSync(path.join(dir, f))
    const info = imageInfo(buf)
    if (!info) continue

    const key = `${randomUUID()}.${EXT[info.type]}`
    const up = await sb.storage.from('gallery').upload(key, buf, {
      contentType: MIME[info.type],
      cacheControl: '31536000',
    })
    if (up.error) {
      console.error('Import upload error:', f, up.error.message)
      continue
    }
    await sb.from('photos').insert({
      path: key,
      width: info.width,
      height: info.height,
      position: i,
      banner_for: BANNERS[path.parse(f).name] ?? null,
    })
    imported++
  }
  return NextResponse.json({ ok: true, imported })
}