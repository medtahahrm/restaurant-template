import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db, missingColumn } from '@/lib/supabase'
import { cleanTranslations, type MenuTranslations } from '@/lib/menu-i18n'
import { canTranslate, machineLangs, translateTexts, TranslateError } from '@/lib/translate'
import { isAdmin, requireAdmin } from '@/lib/auth'
import { euros, logActivity } from '@/lib/activity'
import { allergenLabel } from '@/lib/allergens'
import { ALLERGEN_KEYS } from '@/lib/allergens'
import { publicUrl } from '@/lib/photos'
import { resetSoldOutIfNewDay } from '@/lib/soldout-reset'
import { menu as seedMenu, supplements as seedSupplements, canHaveSupplements } from '@/data/menu'

const id = z.string().uuid()
const cents = z.number().int().min(0).max(100000)
const dir = z.enum(['up', 'down'])
const text = z.object({ name: z.string().trim().max(120).optional(), description: z.string().trim().max(250).optional() })
const translations = z.record(z.string(), text).optional() // cleaned to known languages before saving

const opSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('category.save'), id: id.optional(), title: z.string().trim().min(1).max(60), allow_supplements: z.boolean(), visible: z.boolean(), translations }),
  z.object({ op: z.literal('category.delete'), id }),
  z.object({ op: z.literal('category.move'), id, dir }),
  z.object({
    op: z.literal('dish.save'),
    id: id.optional(),
    category_id: id,
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(250).default(''),
    price_cents: cents,
    sold_out: z.boolean(),
    visible: z.boolean(),
    allergens: z.array(z.string().max(30)).max(14).default([]),
    translations,
  }),
  z.object({ op: z.literal('dish.delete'), id }),
  z.object({ op: z.literal('dish.move'), id, dir }),
  z.object({ op: z.literal('dish.soldout'), id, sold_out: z.boolean() }),
  z.object({ op: z.literal('dish.allergens'), id, allergens: z.array(z.string().max(30)).max(14) }),
  // Adds (on) or removes one allergen on every dish of a category
  z.object({ op: z.literal('category.allergen'), id, key: z.string().max(30), on: z.boolean() }),
  z.object({ op: z.literal('supplement.save'), id: id.optional(), name: z.string().trim().min(1).max(60), price_cents: cents, available: z.boolean(), translations }),
  z.object({ op: z.literal('supplement.delete'), id }),
  z.object({ op: z.literal('seed') }),
  // Machine-translates everything not translated yet (DeepL)
  z.object({ op: z.literal('menu.translate') }),
])

// Known keys only, in the standard order (keeps the chips stable on the menu)
const cleanAllergens = (keys: string[]) => ALLERGEN_KEYS.filter((k) => keys.includes(k))

const must = <T,>(r: { data: T | null; error: { message: string } | null }) => {
  if (r.error) throw new Error(r.error.message)
  return r.data as T
}

// Inserts or updates one row. Translations need supabase/setup.sql: before it is run,
// the row is saved without them and the admin is told why.
async function saveRow(
  table: 'categories' | 'dishes' | 'supplements',
  rowId: string | undefined,
  row: Record<string, unknown>,
  position: () => Promise<number>
) {
  const sb = db()
  const write = async (r: Record<string, unknown>) =>
    rowId ? sb.from(table).update(r).eq('id', rowId) : sb.from(table).insert({ ...r, position: await position() })
  const first = await write(row)
  if (!missingColumn(first.error) || !('translations' in row)) return must(first)
  const { translations: t, ...rest } = row
  must(await write(rest))
  if (Object.keys(t as object).length) {
    throw new Error('Enregistré, mais sans les traductions : lancez supabase/setup.sql dans Supabase pour les activer.')
  }
}

async function nextPosition(table: 'categories' | 'dishes' | 'supplements', categoryId?: string) {
  const base = db().from(table).select('position')
  const scoped = categoryId ? base.eq('category_id', categoryId) : base
  const rows = must(await scoped.order('position', { ascending: false }).limit(1)) as unknown as { position: number }[]
  return (rows[0]?.position ?? -1) + 1
}

async function move(table: 'categories' | 'dishes', rowId: string, direction: 'up' | 'down') {
  const sb = db()
  const row = must(await sb.from(table).select('*').eq('id', rowId).single()) as unknown as { category_id?: string }
  const base = sb.from(table).select('id')
  const scoped = table === 'dishes' ? base.eq('category_id', row.category_id as string) : base
  const list = must(await scoped.order('position').order('id')) as unknown as { id: string }[]
  const i = list.findIndex((x) => x.id === rowId)
  const j = direction === 'up' ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= list.length) return
  ;[list[i], list[j]] = [list[j], list[i]]
  await Promise.all(list.map((x, k) => sb.from(table).update({ position: k }).eq('id', x.id)))
}

async function seed() {
  const sb = db()
  const { count } = await sb.from('categories').select('id', { count: 'exact', head: true })
  if (count) throw new Error('Le menu contient déjà des données.')

  const cats = must(
    await sb
      .from('categories')
      .insert(seedMenu.map((c, i) => ({ title: c.title, position: i, allow_supplements: canHaveSupplements(c.title) })))
      .select('id, title')
  ) as unknown as { id: string; title: string }[]
  const byTitle = new Map(cats.map((c) => [c.title, c.id]))

  must(
    await sb.from('dishes').insert(
      seedMenu.flatMap((c) =>
        c.dishes.map((d, i) => ({
          category_id: byTitle.get(c.title),
          name: d.name,
          description: d.description ?? null,
          price_cents: Math.round(d.price * 100),
          sold_out: !!d.soldOut,
          position: i,
        }))
      )
    )
  )
  must(
    await sb
      .from('supplements')
      .insert(seedSupplements.map((s, i) => ({ name: s.name, price_cents: Math.round(s.price * 100), position: i })))
  )
}

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  await resetSoldOutIfNewDay()
  const sb = db()
  const [c, d, s] = await Promise.all([
    sb.from('categories').select('*').order('position').order('id'),
    sb.from('dishes').select('*').order('position').order('id'),
    sb.from('supplements').select('*').order('position').order('id'),
  ])
  if (c.error || d.error || s.error) {
    console.error('Admin menu load error:', c.error ?? d.error ?? s.error)
    return NextResponse.json({ error: 'Erreur base de données.' }, { status: 500 })
  }
  // image: ready-to-show URL of the dish photo (image_path exists once supabase/setup.sql has run)
  const dishes = ((d.data ?? []) as { image_path?: string | null }[]).map((x) => ({
    ...x,
    image: x.image_path ? publicUrl(x.image_path) : null,
  }))
  return NextResponse.json({ categories: c.data, dishes, supplements: s.data, canTranslate: canTranslate() })
}

// Name of a dish / category / extra, read before it changes or disappears (for the history)
async function nameOf(table: 'dishes' | 'categories' | 'supplements', id: string) {
  const col = table === 'categories' ? 'title' : 'name'
  const { data } = await db().from(table).select(col).eq('id', id).maybeSingle()
  return ((data as Record<string, string> | null)?.[col] as string | undefined) ?? '?'
}

// One readable sentence per menu change (null = not worth recording)
async function describe(p: z.infer<typeof opSchema>): Promise<string | null> {
  switch (p.op) {
    case 'dish.save':
      return `Plat « ${p.name} » ${p.id ? 'modifié' : 'ajouté'} (${euros(p.price_cents)}${p.sold_out ? ', épuisé' : ''}${p.visible ? '' : ', caché'})`
    case 'dish.delete':
      return `Plat « ${await nameOf('dishes', p.id)} » supprimé`
    case 'dish.soldout':
      return `Plat « ${await nameOf('dishes', p.id)} » ${p.sold_out ? 'marqué épuisé' : 'de nouveau disponible'}`
    case 'dish.allergens':
      return `Allergènes de « ${await nameOf('dishes', p.id)} » : ${p.allergens.map(allergenLabel).join(', ') || 'aucun'}`
    case 'category.allergen':
      return `${allergenLabel(p.key)} ${p.on ? 'ajouté à' : 'retiré de'} toute la catégorie « ${await nameOf('categories', p.id)} »`
    case 'category.save':
      return `Catégorie « ${p.title} » ${p.id ? 'modifiée' : 'ajoutée'}`
    case 'category.delete':
      return `Catégorie « ${await nameOf('categories', p.id)} » supprimée`
    case 'supplement.save':
      return `Supplément « ${p.name} » ${p.id ? 'modifié' : 'ajouté'} (${euros(p.price_cents)})`
    case 'supplement.delete':
      return `Supplément « ${await nameOf('supplements', p.id)} » supprimé`
    case 'seed':
      return 'Menu de départ importé'
    default:
      return null // reordering: not recorded
  }
}

export async function POST(req: Request) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const parsed = opSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Données invalides. Vérifiez le nom et le prix.' }, { status: 400 })
  }
  const p = parsed.data
  const sb = db()
  const summary = await describe(p).catch(() => null) // before the change: deleted names are still readable

  try {
    switch (p.op) {
      case 'category.save': {
        const row = { title: p.title, allow_supplements: p.allow_supplements, visible: p.visible, ...withTranslations(p.translations) }
        await saveRow('categories', p.id, row, () => nextPosition('categories'))
        break
      }
      case 'category.delete':
        must(await sb.from('categories').delete().eq('id', p.id))
        break
      case 'category.move':
        await move('categories', p.id, p.dir)
        break
      case 'dish.save': {
        const row = {
          category_id: p.category_id,
          name: p.name,
          description: p.description || null,
          price_cents: p.price_cents,
          sold_out: p.sold_out,
          visible: p.visible,
          allergens: p.allergens.filter((k) => ALLERGEN_KEYS.includes(k)),
          ...withTranslations(p.translations),
        }
        await saveRow('dishes', p.id, row, () => nextPosition('dishes', p.category_id))
        break
      }
      case 'dish.delete':
        must(await sb.from('dishes').delete().eq('id', p.id))
        break
      case 'dish.move':
        await move('dishes', p.id, p.dir)
        break
      case 'dish.soldout':
        must(await sb.from('dishes').update({ sold_out: p.sold_out }).eq('id', p.id))
        break
      case 'dish.allergens':
        must(await sb.from('dishes').update({ allergens: cleanAllergens(p.allergens) }).eq('id', p.id))
        break
      case 'category.allergen': {
        if (!ALLERGEN_KEYS.includes(p.key)) throw new Error('Allergène inconnu.')
        const rows = must(await sb.from('dishes').select('id, allergens').eq('category_id', p.id)) as unknown as {
          id: string
          allergens: string[] | null
        }[]
        await Promise.all(
          rows.map((r) => {
            const set = new Set(r.allergens ?? [])
            if (p.on) set.add(p.key)
            else set.delete(p.key)
            return sb.from('dishes').update({ allergens: cleanAllergens([...set]) }).eq('id', r.id)
          })
        )
        break
      }
      case 'supplement.save': {
        const row = { name: p.name, price_cents: p.price_cents, available: p.available, ...withTranslations(p.translations) }
        await saveRow('supplements', p.id, row, () => nextPosition('supplements'))
        break
      }
      case 'supplement.delete':
        must(await sb.from('supplements').delete().eq('id', p.id))
        break
      case 'seed':
        await seed()
        break
      case 'menu.translate': {
        const n = await translateMenu()
        await logActivity(admin.email, 'menu', `Menu traduit automatiquement (${n} textes)`)
        return NextResponse.json({ ok: true, translated: n })
      }
    }
    if (summary) await logActivity(admin.email, 'menu', summary)
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('Admin menu error:', e)
    if (e instanceof TranslateError) return NextResponse.json({ error: e.message }, { status: 503 })
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Erreur.' }, { status: 500 })
  }
}
// Only sent when the form had the translations section (keeps older admin screens working)
const withTranslations = (t: Record<string, { name?: string; description?: string }> | undefined) =>
  t === undefined ? {} : { translations: cleanTranslations(t) }

// Fills every missing translation of the whole menu with DeepL. Existing ones (typed or checked
// by hand) are never overwritten. Returns how many texts were translated.
async function translateMenu() {
  const sb = db()
  type Row = { id: string; translations: MenuTranslations; [k: string]: unknown }
  const tables = [
    { table: 'categories' as const, fields: [['title', 'name']] as const },
    { table: 'dishes' as const, fields: [['name', 'name'], ['description', 'description']] as const },
    { table: 'supplements' as const, fields: [['name', 'name']] as const },
  ]
  let count = 0
  for (const { table, fields } of tables) {
    const raw = must(await sb.from(table).select('*')) as unknown as Record<string, unknown>[]
    if (raw.length && !('translations' in raw[0])) {
      throw new Error('Traductions pas encore activées : lancez supabase/setup.sql dans Supabase.')
    }
    const rows: Row[] = raw.map((r) => ({ ...r, id: String(r.id), translations: cleanTranslations(r.translations) }))
    const changed = new Set<Row>()
    for (const lang of machineLangs()) {
      // Texts still missing in this language
      const todo = rows.flatMap((r) =>
        fields
          .filter(([col, key]) => String(r[col] ?? '').trim() && !r.translations[lang]?.[key])
          .map(([col, key]) => ({ r, key, fr: String(r[col]) }))
      )
      if (todo.length === 0) continue
      const out = await translateTexts(todo.map((x) => x.fr), lang)
      todo.forEach((x, i) => {
        x.r.translations[lang] = { ...x.r.translations[lang], [x.key]: out[i] }
        changed.add(x.r)
      })
      count += todo.length
    }
    for (const r of changed) must(await sb.from(table).update({ translations: r.translations }).eq('id', r.id))
  }
  return count
}
