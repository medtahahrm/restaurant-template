// Customer email texts beyond French, English and German (those are in src/lib/email-i18n.ts)
import type { ExtraLocale } from '@/lib/i18n'
import type { EmailText } from '@/lib/email-i18n'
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

export const EMAIL_TEXTS: Record<ExtraLocale, EmailText> = { lb, pt, it, es, nl, pl, tr, ru, ar, zh }
