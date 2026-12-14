import { db } from '@/lib/supabase'

// "Historique": one readable line per admin action (who, what, when). Server only.
// Never blocks the action itself: if the table is missing (SQL not run yet) it just skips.

export type ActivityKind = 'order' | 'reservation' | 'menu' | 'settings' | 'promo' | 'account' | 'security' | 'login' | 'photo'

let warned = false

export async function logActivity(actor: string, kind: ActivityKind, summary: string) {
  try {
    const { error } = await db().from('activity_log').insert({ actor, kind, summary: summary.slice(0, 500) })
    if (error && !warned) {
      warned = true
      console.warn('Activity log not saved (did you run supabase/setup.sql?):', error.message)
    }
  } catch {
    // history is a nice-to-have: never break the real action
  }
}

export const euros = (cents: number) => `${(cents / 100).toFixed(2).replace('.', ',')} €`
