import { sendEmail } from '@/lib/email'
import { button, buttons, calendarUrl, details, esc, layout, note, p, phoneLink, siteUrl } from '@/lib/email-layout'
import { emailLocale, emailText, emailWhen } from '@/lib/email-i18n'
import type { Locale } from '@/lib/i18n'
import { site, mapsUrl } from '@/data/site'

export type ReservationRow = {
  number: number
  customer_name: string
  phone: string
  email: string
  reserved_at: string
  party_size: number
  comment: string | null
  refuse_reason: string | null
  public_token: string
  locale?: string | null // language the customer used on the site
}
export type ReservationEmailKind = 'confirmed' | 'refused' | 'cancelled'

const firstName = (full: string) => full.split(' ')[0] || full

function bookingDetails(r: ReservationRow, l: Locale) {
  const B = emailText(l).booking
  return details([
    [B.label, emailText(l).order.no(r.number)],
    [B.date, esc(emailWhen(r.reserved_at, l))],
    [B.tableFor, esc(B.people(r.party_size))],
    [emailText(l).order.address, `<a href="${esc(mapsUrl)}" dir="ltr" style="color:inherit;">${esc(site.address)}</a>`],
  ])
}

// Builds the customer email for each reservation step, in the customer's language (exported for previews)
export function reservationEmail(kind: ReservationEmailKind, r: ReservationRow): { subject: string; html: string } {
  const l = emailLocale(r.locale)
  const T = emailText(l)
  const B = T.booking
  const n = r.number
  const first = firstName(r.customer_name)
  const name = esc(first)
  const at = emailWhen(r.reserved_at, l)
  const trackUrl = `${siteUrl()}/suivi/${r.public_token}`
  const footerNote = esc(B.footer(n, site.name))
  const reason = r.refuse_reason ? note(`<strong>${esc(T.reasonLabel)}</strong> ${esc(r.refuse_reason)}`) : ''

  if (kind === 'confirmed') {
    const cal = calendarUrl(B.calTitle(site.name, r.party_size), new Date(r.reserved_at), 120, `${B.label} ${T.order.no(n)}. ${trackUrl}`)
    return {
      subject: B.confirmed.subject(n, at),
      html: layout({
        locale: l,
        help: false,
        preheader: B.confirmed.preheader(B.people(r.party_size), at),
        status: { label: B.confirmed.status, tone: 'success' },
        title: B.confirmed.title(first),
        body: `${p(B.confirmed.body(name))}
          ${bookingDetails(r, l)}
          ${buttons(button(trackUrl, B.see), button(cal, T.order.addCalendar, 'secondary'))}
          ${note(B.confirmed.change(phoneLink()))}`,
        footerNote,
      }),
    }
  }

  if (kind === 'refused') {
    return {
      subject: B.refused.subject(n),
      html: layout({
        locale: l,
        help: false,
        preheader: B.refused.preheader,
        status: { label: B.refused.status, tone: 'danger' },
        title: B.refused.title,
        body: `${p(B.refused.body(name, n))}
          ${bookingDetails(r, l)}${reason}
          ${p(B.refused.help(phoneLink()), 'margin-top:20px;')}
          ${buttons(button(`${siteUrl()}/reserver`, B.refused.cta))}`,
        footerNote,
      }),
    }
  }

  return {
    subject: B.cancelled.subject(n),
    html: layout({
      locale: l,
      help: false,
      preheader: B.cancelled.preheader(n),
      status: { label: B.cancelled.status, tone: 'neutral' },
      title: B.cancelled.title,
      body: `${p(B.cancelled.body(name, n))}
        ${bookingDetails(r, l)}${reason}
        ${p(T.question(phoneLink()), 'margin-top:20px;')}
        ${buttons(button(`${siteUrl()}/reserver`, B.cancelled.cta))}`,
      footerNote,
    }),
  }
}

export function sendReservationEmail(kind: ReservationEmailKind, r: ReservationRow) {
  const { subject, html } = reservationEmail(kind, r)
  return sendEmail(r.email, subject, html)
}

/* ---------- emails to the restaurant (always French) ---------- */

const people = (n: number) => `${n} personne${n > 1 ? 's' : ''}`
const when = (iso: string) => emailWhen(iso, 'fr')

// Email to the restaurant when a new request arrives (only if NOTIFY_EMAIL is set)
export function restaurantReservationEmail(r: ReservationRow) {
  return {
    subject: `Nouvelle réservation n°${r.number} – ${people(r.party_size)}`,
    html: layout({
      photo: false,
      help: false,
      preheader: `${r.customer_name} · ${people(r.party_size)} · ${when(r.reserved_at)}`,
      status: { label: 'À confirmer', tone: 'info' },
      title: `Nouvelle réservation n°${r.number}`,
      body: `${details([
        ['Client', esc(r.customer_name)],
        ['Téléphone', `<a href="tel:${esc(r.phone.replace(/\s/g, ''))}" style="color:inherit;">${esc(r.phone)}</a>`],
        ['Email', esc(r.email)],
        ['Date', esc(when(r.reserved_at))],
        ['Table pour', people(r.party_size)],
      ])}
        ${r.comment ? note(`<strong>Remarque :</strong> ${esc(r.comment)}`) : ''}
        ${buttons(button(`${siteUrl()}/admin/reservations`, "Ouvrir l'espace restaurant"))}`,
    }),
  }
}

export async function notifyRestaurantReservation(r: ReservationRow) {
  const to = process.env.NOTIFY_EMAIL
  if (!to) return
  const { subject, html } = restaurantReservationEmail(r)
  await sendEmail(to, subject, html)
}
