import { createClient } from '@supabase/supabase-js'

// Demo mode: no database configured yet (.env.local without Supabase). The public pages still
// work with the starter menu of src/data/menu.ts and the default settings; orders, bookings and
// the admin explain what is missing instead of crashing. Set the Supabase keys to leave it.
export const demoMode = () => !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY

// Server-only: never import this file from a 'use client' component
export function db() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local')
  return createClient(url, key, { auth: { persistSession: false } })
}

// True when Supabase says a column doesn't exist yet (an SQL update in supabase/ not run)
export const missingColumn = (error: { code?: string; message?: string } | null) =>
  !!error && (error.code === 'PGRST204' || error.code === '42703' || /column .* does not exist|schema cache/i.test(error.message ?? ''))

// Inserts one row and returns it. If the database doesn't have the "newer" columns yet,
// inserts again without them, so the site keeps working before the SQL update is run.
export async function insertRow<T = Record<string, unknown>>(table: string, row: Record<string, unknown>, newer: string[] = []) {
  const sb = db()
  const first = await sb.from(table).insert(row).select('*').single()
  if (!missingColumn(first.error) || newer.length === 0) return first as { data: T | null; error: typeof first.error }
  console.warn(`${table}: columns ${newer.join(', ')} missing, saved without them (run supabase/setup.sql)`)
  const rest = Object.fromEntries(Object.entries(row).filter(([k]) => !newer.includes(k)))
  const second = await sb.from(table).insert(rest).select('*').single()
  return second as { data: T | null; error: typeof second.error }
}
