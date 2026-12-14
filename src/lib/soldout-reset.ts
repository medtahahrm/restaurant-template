import { db } from '@/lib/supabase'
import { TIME_ZONE } from '@/data/site'

// Dishes marked "Épuisé" come back on their own every morning, so nobody has to remember
// to switch them back. No cron needed: the first menu load after 05:00 (restaurant time) does it.
// Needs the sold_out_reset_on column (supabase/setup.sql); without it nothing happens.

// The restaurant's day changes at 05:00, so a dish sold out late at night stays sold out until morning
export const businessDay = (now = Date.now()) =>
  new Date(now - 5 * 3_600_000).toLocaleDateString('en-CA', { timeZone: TIME_ZONE })

let doneFor = '' // day already handled by this server process
let checkedAt = 0

export async function resetSoldOutIfNewDay(): Promise<void> {
  const day = businessDay()
  if (doneFor === day || Date.now() - checkedAt < 60_000) return // at most one check a minute
  checkedAt = Date.now()

  try {
    const sb = db()
    const { data, error } = await sb.from('settings').select('*').eq('id', 1).maybeSingle()
    if (error || !data) return
    const last = (data as { sold_out_reset_on?: string | null }).sold_out_reset_on
    if (last === undefined) return // column not added yet
    if (last === day) {
      doneFor = day
      return
    }

    // Claim today's reset first: if several requests arrive together, only one gets the row back
    const claim = await sb
      .from('settings')
      .update({ sold_out_reset_on: day })
      .eq('id', 1)
      .or(`sold_out_reset_on.is.null,sold_out_reset_on.neq.${day}`)
      .select('id')
    if (claim.error || !claim.data?.length) {
      doneFor = day
      return
    }

    const { error: resetError } = await sb.from('dishes').update({ sold_out: false }).eq('sold_out', true)
    if (resetError) console.error('Sold-out reset failed:', resetError.message)
    doneFor = day
  } catch (e) {
    console.error('Sold-out reset error:', e)
  }
}
