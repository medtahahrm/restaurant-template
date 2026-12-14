import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { alertEmail, feedbackEmail, orderEmail, restaurantOrderEmail, reviewEmail, type EmailKind, type OrderRow } from '@/lib/email'
import {
  reservationEmail,
  restaurantReservationEmail,
  type ReservationEmailKind,
  type ReservationRow,
} from '@/lib/reservation-email'
import { isLocale, LANGUAGES, type Locale } from '@/lib/i18n'

// Shows every email with sample data, without sending anything.
// /api/admin/email-preview lists them; add &lang=pt (etc.) to see a customer email in another language. Login required, except in local development.

const inDays = (d: number, h: number) => {
  const t = new Date()
  t.setDate(t.getDate() + d)
  t.setHours(h, 0, 0, 0)
  return t.toISOString()
}

const order: OrderRow = {
  number: 128,
  customer_name: 'Hajar Benali',
  phone: '+33 6 12 34 56 78',
  email: 'client@example.com',
  pickup_at: inDays(0, 19),
  payment: 'card',
  comment: 'Bien cuite, merci !',
  items: [
    { name: 'Margherita', extras: [], note: '', qty: 2, line_cents: 2600 },
    { name: 'Quatre fromages', extras: ['Roquette', 'Jambon de Parme'], note: 'Sans gorgonzola', qty: 1, line_cents: 2050 },
    { name: 'Tiramisu maison', extras: [], note: '', qty: 2, line_cents: 1300 },
  ],
  total_cents: 5355,
  discount_cents: 595,
  promo_code: 'BIENVENUE10',
  refuse_reason: null,
  public_token: '00000000-0000-0000-0000-000000000000',
  review_ok: true,
}

const booking: ReservationRow = {
  number: 3,
  customer_name: 'Hajar Benali',
  phone: '+33 6 12 34 56 78',
  email: 'client@example.com',
  reserved_at: inDays(1, 12),
  party_size: 7,
  comment: 'Une chaise haute pour bébé si possible.',
  refuse_reason: null,
  public_token: '00000000-0000-0000-0000-000000000000',
}
const reason = 'Le restaurant est complet ce soir-là.'

const EMAILS: Record<string, (l: Locale) => { subject: string; html: string }> = {
  'reservation-confirmed': (l) => reservationEmail('confirmed', { ...booking, locale: l }),
  'reservation-refused': (l) => reservationEmail('refused' as ReservationEmailKind, { ...booking, refuse_reason: reason, locale: l }),
  'reservation-cancelled': (l) => reservationEmail('cancelled', { ...booking, locale: l }),
  'reservation-restaurant': () => restaurantReservationEmail(booking),
  'order-accepted': (l) => orderEmail('accepted', { ...order, locale: l }),
  'order-ready': (l) => orderEmail('ready', { ...order, locale: l }),
  'order-refused': (l) => orderEmail('refused' as EmailKind, { ...order, refuse_reason: 'Nous sommes en rupture de pâte ce soir.', locale: l }),
  'order-cancelled': (l) => orderEmail('cancelled', { ...order, locale: l }),
  'order-restaurant': () => restaurantOrderEmail(order),
  review: (l) => reviewEmail({ ...order, locale: l }),
  alert: () => alertEmail('Une commande en ligne n’a pas pu être enregistrée', 'connect ETIMEDOUT db.example.supabase.co:5432'),
  'review-private-feedback': () =>
    feedbackEmail(order, 2, 'La pizza était un peu froide à l’arrivée et il manquait le tiramisu.\nSinon l’accueil était très sympa.'),
}

export async function GET(req: Request) {
  if (process.env.NODE_ENV !== 'development' && !(await requireAdmin())) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const type = new URL(req.url).searchParams.get('type')
  const lang = new URL(req.url).searchParams.get('lang')
  const locale: Locale = isLocale(lang) ? lang : 'fr'
  const build = type ? EMAILS[type] : undefined

  if (!build) {
    const links = Object.keys(EMAILS)
      .map((k) => `<li><a href="?type=${k}&lang=${locale}">${k}</a></li>`)
      .join('')
    return new NextResponse(
      `<!doctype html><meta charset="utf-8"><title>Emails</title><body style="font:16px/1.8 sans-serif;padding:24px"><h1>Aperçu des emails</h1><p>Langue des emails clients : ${LANGUAGES.map((x) => (x.code === locale ? `<strong>${x.name}</strong>` : `<a href="?lang=${x.code}">${x.name}</a>`)).join(" · ")}</p><ul>${links}</ul></body>`,
      { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    )
  }

  const { subject, html } = build(locale)
  // In the real email the images travel inside the message (cid:); here they load from the site
  const page = html
    .replace(/cid:site-logo/g, '/images/email/logo.png')
    .replace(/cid:site-header/g, '/images/email/header.jpg')
    .replace('<body', `<body data-subject="${subject.replace(/"/g, '&quot;')}"`)
  return new NextResponse(page, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}
