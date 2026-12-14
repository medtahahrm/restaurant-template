import { db, demoMode } from '@/lib/supabase'
import { menu as starterMenu, supplements as starterSupplements, canHaveSupplements } from '@/data/menu'
import { alertOwner } from '@/lib/alert'
import { publicUrl } from '@/lib/photos'
import { resetSoldOutIfNewDay } from '@/lib/soldout-reset'
import { cleanTranslations, translated } from '@/lib/menu-i18n'
import type { Locale } from '@/lib/i18n'

export type Dish = {
  id: string
  name: string // in the visitor's language
  baseName: string // French name, as stored with orders
  description: string
  price: number
  soldOut: boolean
  allergens: string[]
  image: string | null // photo URL, null when the dish has none
}
export type Category = { id: string; title: string; baseTitle: string; allowSupplements: boolean; dishes: Dish[] }
export type Supplement = { id: string; name: string; baseName: string; price: number } // baseName: French, as stored with orders

type CatRow = { id: string; title: string; allow_supplements: boolean; translations?: unknown }
type DishRow = {
  id: string
  category_id: string
  name: string
  description: string | null
  price_cents: number
  sold_out: boolean
  allergens: string[] | null
  image_path?: string | null // column added by supabase/setup.sql
  translations?: unknown // column added by supabase/setup.sql
}
type SuppRow = { id: string; name: string; price_cents: number; translations?: unknown }

// Server-only: what customers see (hidden items are left out), in their language
export async function getMenu(locale: Locale = 'fr'): Promise<{ categories: Category[]; supplements: Supplement[] }> {
  if (demoMode()) return demoMenu()
  await resetSoldOutIfNewDay() // yesterday's "Épuisé" dishes come back each morning
  const sb = db()
  const [c, d, s] = await Promise.all([
    sb.from('categories').select('*').eq('visible', true).order('position').order('id'),
    sb.from('dishes').select('*').eq('visible', true).order('position').order('id'),
    sb.from('supplements').select('*').eq('available', true).order('position').order('id'),
  ])
  if (c.error || d.error || s.error) {
    console.error('Menu load error:', c.error ?? d.error ?? s.error)
    await alertOwner('menu', 'Le menu ne s’affiche plus (base de données injoignable ?)', (c.error ?? d.error ?? s.error)?.message ?? '')
    return { categories: [], supplements: [] }
  }

  const dishes = (d.data ?? []) as unknown as DishRow[]
  const categories = ((c.data ?? []) as unknown as CatRow[]).map((cat) => ({
    id: cat.id,
    title: translated(cat.title, cleanTranslations(cat.translations), locale),
    baseTitle: cat.title,
    allowSupplements: cat.allow_supplements,
    dishes: dishes
      .filter((x) => x.category_id === cat.id)
      .map((x) => ({
        id: x.id,
        name: translated(x.name, cleanTranslations(x.translations), locale),
        baseName: x.name,
        description: translated(x.description ?? '', cleanTranslations(x.translations), locale, 'description'),
        price: x.price_cents / 100,
        soldOut: x.sold_out,
        allergens: x.allergens ?? [],
        image: x.image_path ? publicUrl(x.image_path) : null,
      })),
  }))
  const supplements = ((s.data ?? []) as unknown as SuppRow[]).map((x) => ({
    id: x.id,
    name: translated(x.name, cleanTranslations(x.translations), locale),
    baseName: x.name,
    price: x.price_cents / 100,
  }))
  return { categories, supplements }
}
// Demo mode (no database yet): the starter menu of src/data/menu.ts, in French
function demoMenu(): { categories: Category[]; supplements: Supplement[] } {
  const categories = starterMenu.map((c, i) => ({
    id: `demo-c${i}`,
    title: c.title,
    baseTitle: c.title,
    allowSupplements: canHaveSupplements(c.title),
    dishes: c.dishes.map((d, j) => ({
      id: `demo-d${i}-${j}`,
      name: d.name,
      baseName: d.name,
      description: d.description ?? '',
      price: d.price,
      soldOut: !!d.soldOut,
      allergens: [],
      image: null,
    })),
  }))
  const supplements = starterSupplements.map((x, i) => ({ id: `demo-s${i}`, name: x.name, baseName: x.name, price: x.price }))
  return { categories, supplements }
}
