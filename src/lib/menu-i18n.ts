// Menu translations: dishes, categories and extras are written in French in the admin;
// each can carry translations, stored as {"en": {"name": "...", "description": "..."}, ...}.
// Anything not translated is shown in French.
import { LANGUAGES, type Locale } from '@/lib/i18n'

export type MenuText = { name?: string; description?: string }
export type MenuTranslations = Partial<Record<Locale, MenuText>>

// Languages the admin can translate into (French is the original)
export const MENU_LANGS = LANGUAGES.filter((l) => l.code !== 'fr')

// Cleans what comes from the database or the admin form: known languages, trimmed, no empty strings
export function cleanTranslations(raw: unknown): MenuTranslations {
  if (!raw || typeof raw !== 'object') return {}
  const out: MenuTranslations = {}
  for (const { code } of MENU_LANGS) {
    const t = (raw as Record<string, unknown>)[code]
    if (!t || typeof t !== 'object') continue
    const name = String((t as MenuText).name ?? '').trim()
    const description = String((t as MenuText).description ?? '').trim()
    if (name || description) out[code] = { ...(name ? { name } : {}), ...(description ? { description } : {}) }
  }
  return out
}

// The text to show in a language, French when there is no translation
export function translated(french: string, t: MenuTranslations | null | undefined, l: Locale, field: keyof MenuText = 'name') {
  if (l === 'fr') return french
  return t?.[l]?.[field] || french
}

// How many languages have at least a name (shown as a small counter in the admin)
export const translatedCount = (t: MenuTranslations | null | undefined) =>
  MENU_LANGS.filter((l) => t?.[l.code]?.name).length
