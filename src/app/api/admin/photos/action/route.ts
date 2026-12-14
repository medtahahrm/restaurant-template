import { NextResponse } from 'next/server'
import { logActivity } from '@/lib/activity'
import { z } from 'zod'
import { db } from '@/lib/supabase'
import { requireAdmin } from '@/lib/auth'

const id = z.string().uuid()
const opSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('move'), id, dir: z.enum(['up', 'down']) }),
  z.object({ op: z.literal('banner'), id, page: z.enum(['contact', 'reserver', 'commander', 'galerie']).nullable() }),
  z.object({ op: z.literal('delete'), id }),
])

const fail = (error: string, status = 500) => NextResponse.json({ error }, { status })

export async function POST(req: Request) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const parsed = opSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail('Requête invalide.', 400)
  const p = parsed.data
  const sb = db()

  if (p.op === 'move') {
    const { data, error } = await sb.from('photos').select('id').order('position').order('created_at')
    if (error) return fail('Erreur base de données.')
    const list = (data ?? []) as { id: string }[]
    const i = list.findIndex((x) => x.id === p.id)
    const j = p.dir === 'up' ? i - 1 : i + 1
    if (i < 0 || j < 0 || j >= list.length) return NextResponse.json({ ok: true })
    ;[list[i], list[j]] = [list[j], list[i]]
    await Promise.all(list.map((x, k) => sb.from('photos').update({ position: k }).eq('id', x.id)))
    return NextResponse.json({ ok: true })
  }

  if (p.op === 'banner') {
    if (p.page) await sb.from('photos').update({ banner_for: null }).eq('banner_for', p.page)
    const { error } = await sb.from('photos').update({ banner_for: p.page }).eq('id', p.id)
    if (error) return fail('Erreur base de données.')
    await logActivity(admin.email, 'photo', p.page ? `Photo choisie comme bannière de la page « ${p.page} »` : 'Bannière retirée d’une photo')
    return NextResponse.json({ ok: true })
  }

  const { data } = await sb.from('photos').select('path').eq('id', p.id).maybeSingle()
  const path = (data as { path: string } | null)?.path
  if (path) await sb.storage.from('gallery').remove([path])
  const { error } = await sb.from('photos').delete().eq('id', p.id)
  if (error) return fail('Erreur base de données.')
  await logActivity(admin.email, 'photo', 'Photo supprimée de la galerie')
  return NextResponse.json({ ok: true })
}