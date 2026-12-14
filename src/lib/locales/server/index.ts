// Texts only the server sends (error messages, review page). Kept apart from the page
// translations so they never end up in the browser bundle.
import type { ExtraLocale } from '@/lib/i18n'
import type { ServerTexts } from '../types'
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

export const SERVER_TEXTS: Record<ExtraLocale, ServerTexts> = { lb, pt, it, es, nl, pl, tr, ru, ar, zh }
