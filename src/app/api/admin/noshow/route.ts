import { NextResponse } from 'next/server'
import { db } from '@/lib/supabase'
import { isAdmin } from '@/lib/auth'
import { normalizePhone } from '@/lib/validation'

// How many orders this phone number never picked up (used while typing a phone order)
export async function GET(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const phone = normalizePhone(new URL(req.url).searchParams.get('phone') ?? '')
  if (!phone) return NextResponse.json({ count: 0 })
  const { count, error } = await db().from('orders').select('id', { count: 'exact', head: true }).eq('no_show', true).eq('phone', phone)
  return NextResponse.json({ count: error ? 0 : (count ?? 0) })
}
