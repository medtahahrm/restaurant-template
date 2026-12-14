// Machine translation of the menu with DeepL (free plan: 500,000 characters a month).
// Needs DEEPL_API_KEY in .env.local; without it, translations are typed by hand in the admin.
import { site } from '@/data/site'
import type { Locale } from '@/lib/i18n'

// DeepL's code for each site language. Luxembourgish isn't offered: it keeps the French text.
const TARGET: Partial<Record<Locale, string>> = {
  en: 'EN-GB',
  de: 'DE',
  pt: 'PT-PT',
  it: 'IT',
  es: 'ES',
  nl: 'NL',
  pl: 'PL',
  tr: 'TR',
  ru: 'RU',
  ar: 'AR',
  zh: 'ZH-HANS',
}

export const canTranslate = () => !!process.env.DEEPL_API_KEY
export const machineLangs = () => Object.keys(TARGET) as Locale[]

export class TranslateError extends Error {}

// Translates French texts into one language, in order. Empty texts stay empty.
export async function translateTexts(texts: string[], to: Locale): Promise<string[]> {
  const key = process.env.DEEPL_API_KEY
  if (!key) throw new TranslateError('Traduction automatique pas configurée : ajoutez DEEPL_API_KEY dans .env.local.')
  const target = TARGET[to]
  if (!target) return texts // no machine translation for this language

  const out = texts.slice()
  const todo = texts.map((t, i) => [t.trim(), i] as const).filter(([t]) => t)
  // Free keys end with ":fx" and use another address
  const url = key.endsWith(':fx') ? 'https://api-free.deepl.com/v2/translate' : 'https://api.deepl.com/v2/translate'

  for (let start = 0; start < todo.length; start += 50) {
    const batch = todo.slice(start, start + 50) // DeepL takes up to 50 texts per request
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `DeepL-Auth-Key ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: batch.map(([t]) => t),
        source_lang: 'FR',
        target_lang: target,
        // Helps DeepL keep Italian dish names and treat lists as ingredients
        context: `Menu of a restaurant (${site.cuisine} cuisine): dish names, ingredient lists and menu categories.`,
        preserve_formatting: true,
      }),
    })
    if (res.status === 456) throw new TranslateError('Quota DeepL du mois atteint. Réessayez le mois prochain ou passez à une offre payante.')
    if (res.status === 403) throw new TranslateError('Clé DeepL refusée : vérifiez DEEPL_API_KEY dans .env.local.')
    if (!res.ok) throw new TranslateError(`DeepL ne répond pas (erreur ${res.status}). Réessayez dans un moment.`)
    const data = (await res.json()) as { translations: { text: string }[] }
    batch.forEach(([, i], k) => (out[i] = data.translations[k]?.text ?? texts[i]))
  }
  return out
}
