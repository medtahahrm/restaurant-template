import { randomInt } from 'crypto'
import { NextResponse } from 'next/server'
import { euros, logActivity } from '@/lib/activity'
import { z } from 'zod'
import { db } from '@/lib/supabase'
import { requireAdmin } from '@/lib/auth'
import { GIFT_PREFIX, normalizeCode } from '@/lib/promo'
import { TIME_ZONE } from '@/data/site'

const id = z.string().uuid()
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()

const opSchema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('save'),
    id: id.optional(),
    code: z.string().trim().min(3).max(30),
    kind: z.enum(['percent', 'amount']),
    value: z.number().int().min(1).max(1_000_000),
    min_order_cents: z.number().int().min(0).max(1_000_000),
    valid_from: date,
    valid_until: date,
    max_uses: z.number().int().min(1).max(1_000_000).nullable(),
    active: z.boolean(),
  }),
  z.object({ op: z.literal('delete'), id }),
  z.object({ op: z.literal('toggle'), id, active: z.boolean() }),
  // Gift voucher: single-use code worth a fixed amount, valid for some months
  z.object({ op: z.literal('gift.create'), amount_cents: z.number().int().min(500).max(50_000), months: z.number().int().min(1).max(36) }),
])

// CADEAU-XXXXXX with letters/digits that can't be confused (no 0/O, 1/I)
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const giftCode = () => GIFT_PREFIX + Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')

const luxDate = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: TIME_ZONE })

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const { data, error } = await db().from('promo_codes').select('*').order('created_at', { ascending: false })
  if (error) {
    console.error('Promos load error (did you run the SQL?):', error.message)
    return NextResponse.json({ error: 'Erreur base de données.' }, { status: 500 })
  }
  return NextResponse.json({ promos: data })
}

const codeOf = async (id: string) => ((await db().from('promo_codes').select('code').eq('id', id).maybeSingle()).data as { code: string } | null)?.code ?? '?'

export async function POST(req: Request) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const parsed = opSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Données invalides.' }, { status: 400 })
  const p = parsed.data
  const sb = db()

  if (p.op === 'delete') {
    const code = await codeOf(p.id)
    const { error } = await sb.from('promo_codes').delete().eq('id', p.id)
    if (error) return NextResponse.json({ error: 'Erreur base de données.' }, { status: 500 })
    await logActivity(admin.email, 'promo', `Code ${code} supprimé`)
    return NextResponse.json({ ok: true })
  }

  if (p.op === 'gift.create') {
    const until = new Date()
    until.setMonth(until.getMonth() + p.months)
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error } = await sb
        .from('promo_codes')
        .insert({
          code: giftCode(),
          kind: 'amount',
          value: p.amount_cents,
          min_order_cents: 0,
          valid_from: luxDate(new Date()),
          valid_until: luxDate(until),
          max_uses: 1,
          active: true,
        })
        .select('*')
        .single()
      if (!error) {
        await logActivity(admin.email, 'promo', `Bon cadeau ${data.code} créé (${euros(p.amount_cents)})`)
        return NextResponse.json({ ok: true, promo: data })
      }
      if (error.code !== '23505') {
        console.error('Gift voucher error:', error.message)
        return NextResponse.json({ error: 'Erreur base de données.' }, { status: 500 })
      }
    }
    return NextResponse.json({ error: 'Réessayez.' }, { status: 500 })
  }

  if (p.op === 'toggle') {
    const { error } = await sb.from('promo_codes').update({ active: p.active }).eq('id', p.id)
    if (error) return NextResponse.json({ error: 'Erreur base de données.' }, { status: 500 })
    const code = await codeOf(p.id)
    await logActivity(admin.email, 'promo', code.startsWith('CADEAU-') ? `Bon ${code} ${p.active ? 'remis valable' : 'marqué utilisé au comptoir'}` : `Code ${code} ${p.active ? 'activé' : 'désactivé'}`)
    return NextResponse.json({ ok: true })
  }

  const code = normalizeCode(p.code)
  if (code.startsWith(GIFT_PREFIX)) {
    return NextResponse.json({ error: `Les codes « ${GIFT_PREFIX}… » sont réservés aux bons cadeaux.` }, { status: 400 })
  }
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
    return NextResponse.json({ error: 'Le code ne peut contenir que des lettres, chiffres et tirets.' }, { status: 400 })
  }
  if (p.kind === 'percent' && p.value > 100) {
    return NextResponse.json({ error: 'Un pourcentage ne peut pas dépasser 100.' }, { status: 400 })
  }
  if (p.valid_from && p.valid_until && p.valid_from > p.valid_until) {
    return NextResponse.json({ error: 'La date de fin doit être après le début.' }, { status: 400 })
  }

  const row = {
    code,
    kind: p.kind,
    value: p.value,
    min_order_cents: p.min_order_cents,
    valid_from: p.valid_from,
    valid_until: p.valid_until,
    max_uses: p.max_uses,
    active: p.active,
  }
  const { error } = p.id
    ? await sb.from('promo_codes').update(row).eq('id', p.id)
    : await sb.from('promo_codes').insert(row)

  if (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'Ce code existe déjà.' }, { status: 409 })
    console.error('Promo save error:', error.message)
    return NextResponse.json({ error: 'Erreur base de données.' }, { status: 500 })
  }
  await logActivity(admin.email, 'promo', `Code ${code} ${p.id ? 'modifié' : 'créé'} (${p.kind === 'percent' ? `−${p.value} %` : `−${euros(p.value)}`})`)
  return NextResponse.json({ ok: true })
}