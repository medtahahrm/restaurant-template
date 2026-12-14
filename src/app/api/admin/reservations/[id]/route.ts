import { NextResponse } from 'next/server'
import { logActivity } from '@/lib/activity'
import { z } from 'zod'
import { db } from '@/lib/supabase'
import { requireAdmin } from '@/lib/auth'
import { sendReservationEmail, type ReservationEmailKind } from '@/lib/reservation-email'

const bodySchema = z.object({
  action: z.enum(['confirm', 'refuse', 'cancel']),
  reason: z.string().trim().max(300).optional(),
})

const TARGET = { confirm: 'confirmed', refuse: 'refused', cancel: 'cancelled' } as const

// Which current statuses may move to each new status
const ALLOWED_FROM: Record<string, string[]> = {
  confirmed: ['pending'],
  refused: ['pending'],
  cancelled: ['confirmed'],
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Identifiant invalide.' }, { status: 400 })

  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 })
  const { action, reason } = parsed.data

  if ((action === 'refuse' || action === 'cancel') && !reason) {
    return NextResponse.json({ error: 'Indiquez une raison.' }, { status: 400 })
  }

  const target = TARGET[action]
  const update: Record<string, unknown> = {
    status: target,
    handled_at: new Date().toISOString(),
    handled_by: 'staff',
  }
  if (reason) update.refuse_reason = reason

  // The status check makes double-clicks and two staff members safe
  const { data: row, error } = await db()
    .from('reservations')
    .update(update)
    .eq('id', id)
    .in('status', ALLOWED_FROM[target])
    .select('*')
    .maybeSingle()

  if (error) {
    console.error('Admin reservation update error:', error)
    return NextResponse.json({ error: 'Erreur base de données.' }, { status: 500 })
  }
  if (!row) return NextResponse.json({ error: 'Cette réservation a déjà été traitée.' }, { status: 409 })

  const emailSent = await sendReservationEmail(target as ReservationEmailKind, row)
  const verb = { confirmed: 'confirmée', refused: 'refusée', cancelled: 'annulée' }[target]
  await logActivity(admin.email, 'reservation', `Réservation n°${row.number} ${verb} (${row.customer_name}, ${row.party_size} pers.)${reason ? ` : ${reason}` : ''}`)
  return NextResponse.json({ reservation: row, emailSent })
}