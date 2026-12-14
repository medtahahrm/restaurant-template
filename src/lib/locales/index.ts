// Languages beyond French, English and German, one file each.
// French, English and German live in src/lib/i18n.ts and next to the code that uses them.
import type { ExtraLocale } from '@/lib/i18n'
import type { LocalePack } from './types'
import lb from './lb'
import pt from './pt'
import it from './it'
import es from './es'
import nl from './nl'
import pl from './pl'
import tr from './tr'
import ru from './ru'
import ar from './ar'
import zh from './zh'

export const PACKS: Record<ExtraLocale, LocalePack> = { lb, pt, it, es, nl, pl, tr, ru, ar, zh }

// Picks one part of every pack, e.g. fromPacks('promo') -> { lb: {...}, pt: {...}, ... }
export function fromPacks<K extends keyof LocalePack>(key: K): Record<ExtraLocale, LocalePack[K]> {
  return Object.fromEntries(Object.entries(PACKS).map(([l, p]) => [l, p[key]])) as Record<ExtraLocale, LocalePack[K]>
}
