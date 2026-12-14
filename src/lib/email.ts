import { Resend } from 'resend'
import { site, TIME_ZONE } from '@/data/site'
import { money } from '@/lib/format'
import { alertOwner } from '@/lib/alert'
import { emailLocale, emailText, emailWhen } from '@/lib/email-i18n'
import type { Locale } from '@/lib/i18n'
import {
  button,
  buttons,
  calendarUrl,
  details,
  emailAttachments,
  esc,
  itemsTable,
  layout,
  note,
  p,
  phoneLink,
  siteUrl,
} from '@/lib/email-layout'

type Item = { name: string; extras: string[]; note: string; qty: number; line_cents: number }
export type OrderRow = {
  number: number
  customer_name: string
  phone: string
  email: string
  pickup_at: string
  payment: 'cash' | 'card' | 'online'
  comment: string | null
  items: Item[]
  total_cents: number
  discount_cents?: number | null
  promo_code?: string | null
  refuse_reason: string | null
  public_token: string
  review_ok?: boolean
  locale?: string | null // language the customer used on the site
}
export type EmailKind = 'accepted' | 'refused' | 'ready' | 'cancelled'

const when = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })

// Staff emails are French; customer emails use the customer's language (see email-i18n.ts)
const payLabel = (p: string, l: Locale = 'fr') => emailText(l).order.pay[p === 'cash' ? 'cash' : p === 'online' ? 'online' : 'card']
const firstName = (full: string) => full.split(' ')[0] || full
const trackUrl = (token: string) => `${siteUrl()}/suivi/${token}`

// noAlert: used by the alert email itself, so a broken email service can't loop
export async function sendEmail(to: string, subject: string, html: string, opts: { noAlert?: boolean } = {}): Promise<boolean> {
  if (!to) return false
  const key = process.env.RESEND_API_KEY
  if (!key) {
    console.error('RESEND_API_KEY missing in .env.local')
    return false
  }
  try {
    const resend = new Resend(key)
    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM ?? `${site.name} <onboarding@resend.dev>`,
      to,
      subject,
      html,
      attachments: emailAttachments(html),
    })
    if (error) {
      console.error('Resend error:', error)
      // A refused address (e.g. test sender, typo) is not an outage; a server-side failure is
      if (!opts.noAlert && /internal|application_error|rate_limit|daily_quota/i.test(`${error.name} ${error.message}`)) {
        await alertOwner('email', 'Les emails ne partent plus', `${error.name}: ${error.message}`)
      }
      return false
    }
    return true
  } catch (e) {
    console.error('Email error:', e)
    if (!opts.noAlert) await alertOwner('email', 'Les emails ne partent plus', e instanceof Error ? e.message : String(e))
    return false
  }
}

function orderItems(o: OrderRow, l: Locale = 'fr') {
  const discount = o.discount_cents ?? 0
  return itemsTable(
    o.items.map((i) => ({ qty: i.qty, name: i.name, extras: i.extras, note: i.note, price: money(i.line_cents / 100) })),
    money(o.total_cents / 100),
    discount > 0 ? { label: `Code ${o.promo_code ?? ''}`, amount: money(discount / 100) } : undefined,
    l
  )
}

function orderDetails(o: OrderRow, l: Locale) {
  const T = emailText(l).order
  return details([
    [T.label, T.no(o.number)],
    [T.pickup, esc(emailWhen(o.pickup_at, l))],
    [T.address, `<span dir="ltr">${esc(site.address)}</span>`],
    [T.payment, esc(payLabel(o.payment, l))],
  ])
}

// Builds the customer email for each order step, in the customer's language (exported for previews)
export function orderEmail(kind: EmailKind, o: OrderRow): { subject: string; html: string } {
  const l = emailLocale(o.locale)
  const T = emailText(l)
  const O = T.order
  const n = o.number
  const first = firstName(o.customer_name)
  const name = esc(first)
  const at = emailWhen(o.pickup_at, l)
  const footerNote = esc(O.footer(n, site.name))
  const track = o.public_token ? button(trackUrl(o.public_token), O.track) : ''
  const reason = o.refuse_reason ? note(`<strong>${esc(T.reasonLabel)}</strong> ${esc(o.refuse_reason)}`) : ''

  if (kind === 'accepted') {
    const cal = button(calendarUrl(O.calTitle(n, site.name), new Date(o.pickup_at), 15, trackUrl(o.public_token)), O.addCalendar, 'secondary')
    return {
      subject: O.accepted.subject(n, at),
      html: layout({
        locale: l,
        preheader: O.accepted.preheader(first, at),
        status: { label: O.accepted.status, tone: 'success' },
        title: O.accepted.title(first),
        body: `${p(O.accepted.body(name))}
          ${orderDetails(o, l)}${orderItems(o, l)}${buttons(track, cal)}`,
        footerNote,
      }),
    }
  }

  if (kind === 'ready') {
    return {
      subject: O.ready.subject(n),
      html: layout({
        locale: l,
        preheader: O.ready.preheader(n),
        status: { label: O.ready.status, tone: 'info' },
        title: O.ready.title,
        body: `${p(O.ready.body(name, n))}
          ${orderDetails(o, l)}${orderItems(o, l)}${buttons(track)}`,
        footerNote,
      }),
    }
  }

  if (kind === 'refused') {
    return {
      subject: O.refused.subject(n),
      html: layout({
        locale: l,
        help: false,
        preheader: O.refused.preheader(n),
        status: { label: O.refused.status, tone: 'danger' },
        title: O.refused.title,
        body: `${p(O.refused.body(name, n))}
          ${reason}
          ${p(O.refused.help(phoneLink()), 'margin-top:20px;')}
          ${buttons(button(`${siteUrl()}/commander`, O.refused.cta))}`,
        footerNote,
      }),
    }
  }

  return {
    subject: O.cancelled.subject(n),
    html: layout({
      locale: l,
      help: false,
      preheader: O.cancelled.preheader(n),
      status: { label: O.cancelled.status, tone: 'neutral' },
      title: O.cancelled.title,
      body: `${p(O.cancelled.body(name, n))}
        ${reason}
        ${p(T.question(phoneLink()), 'margin-top:20px;')}
        ${buttons(button(`${siteUrl()}/commander`, O.cancelled.cta))}`,
      footerNote,
    }),
  }
}

export function sendOrderEmail(kind: EmailKind, o: OrderRow) {
  const { subject, html } = orderEmail(kind, o)
  return sendEmail(o.email, subject, html)
}

// Email to the restaurant when a new order arrives (only if NOTIFY_EMAIL is set)
export function restaurantOrderEmail(o: OrderRow) {
  return {
    subject: `Nouvelle commande n°${o.number} – ${money(o.total_cents / 100)}`,
    html: layout({
      photo: false,
      help: false,
      preheader: `${o.customer_name} · retrait ${when(o.pickup_at)} · ${money(o.total_cents / 100)}`,
      status: { label: 'À accepter', tone: 'info' },
      title: `Nouvelle commande n°${o.number}`,
      body: `${details([
        ['Client', esc(o.customer_name)],
        ['Téléphone', o.phone ? `<a href="tel:${esc(o.phone.replace(/\s/g, ''))}" style="color:inherit;">${esc(o.phone)}</a>` : '—'],
        ['Email', o.email ? esc(o.email) : '—'],
        ['Retrait', esc(when(o.pickup_at))],
        ['Paiement', payLabel(o.payment)],
      ])}
        ${orderItems(o)}
        ${o.comment ? note(`<strong>Commentaire :</strong> ${esc(o.comment)}`) : ''}
        ${buttons(button(`${siteUrl()}/admin`, "Ouvrir l'espace restaurant"))}`,
    }),
  }
}

export async function notifyRestaurant(o: OrderRow) {
  const to = process.env.NOTIFY_EMAIL
  if (!to) return
  const { subject, html } = restaurantOrderEmail(o)
  await sendEmail(to, subject, html)
}

// Five tappable stars; each opens /avis/<token>?note=N. 4-5 stars lead to the Google review,
// 1-3 stars to a private message that only the restaurant receives.
function starRow(token: string, labels: string[]) {
  const cells = labels
    .map(
      (label, i) => `<td align="center" style="padding:0 4px;">
        <a href="${siteUrl()}/avis/${token}?note=${i + 1}" style="text-decoration:none;display:block;">
          <span style="display:block;font-size:38px;line-height:1;color:#d2b773;">★</span>
          <span style="display:block;margin-top:6px;font:12px/1.2 Helvetica,Arial,sans-serif;color:#6b635c;">${esc(label)}</span>
        </a>
      </td>`
    )
    .join('')
  return `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:8px auto 24px;"><tr>${cells}</tr></table>`
}

// Sent when staff mark an order as collected, only if the customer ticked the box
export function reviewEmail(o: OrderRow) {
  const l = emailLocale(o.locale)
  const R = emailText(l).review
  const first = firstName(o.customer_name)
  return {
    subject: R.subject(first),
    html: layout({
      locale: l,
      help: false,
      preheader: R.preheader,
      title: R.title(first),
      body: `${p(R.body(esc(first), esc(site.name), o.number))}
        ${starRow(o.public_token, R.stars)}
        ${p(R.problem(phoneLink()), 'color:#6b635c;font-size:14px;')}`,
      footerNote: esc(R.footer),
    }),
  }
}

export async function sendReviewEmail(o: OrderRow): Promise<boolean> {
  const { subject, html } = reviewEmail(o)
  return sendEmail(o.email, subject, html)
}

// Customer's message to the restaurant after rating their order: a complaint (1-3 stars, with the
// details needed to call them back) or a compliment for the team (4-5 stars)
export function feedbackEmail(o: OrderRow, note: number, message: string) {
  const good = note >= 4
  return {
    subject: good
      ? `💛 Compliment ${note}/5 – commande n°${o.number} (${o.customer_name})`
      : `Avis privé ${note}/5 – commande n°${o.number} (${o.customer_name})`,
    html: layout({
      photo: false,
      help: false,
      preheader: message.slice(0, 120),
      status: { label: `${'★'.repeat(note)}${'☆'.repeat(5 - note)}  ${note}/5`, tone: good ? 'success' : note <= 2 ? 'danger' : 'info' },
      title: good ? `Un client vous félicite (commande n°${o.number})` : `Avis privé sur la commande n°${o.number}`,
      body: `${message ? `<p style="margin:0 0 16px;padding:16px;background:#fbf5ea;border-radius:12px;font:15px/1.6 Helvetica,Arial,sans-serif;white-space:pre-wrap;">${esc(message)}</p>` : ''}
        ${details([
          ['Client', esc(o.customer_name)],
          ['Téléphone', o.phone ? `<a href="tel:${esc(o.phone.replace(/\s/g, ''))}" style="color:inherit;">${esc(o.phone)}</a>` : '—'],
          ['Email', o.email ? esc(o.email) : '—'],
          ['Retrait', esc(when(o.pickup_at))],
        ])}
        ${orderItems(o)}
        ${p(
          good
            ? 'À partager avec l’équipe ! Ce message n’est visible que par vous.'
            : "Ce message n'est visible que par vous. Un appel rapide au client peut éviter un avis négatif public.",
          'color:#6b635c;font-size:14px;'
        )}`,
    }),
  }
}

/* ---------- admin account emails ---------- */

// 6-digit code to confirm a sensitive change (e.g. the password)
export function codeEmail(code: string) {
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`
  return {
    subject: `Votre code de vérification : ${spaced}`,
    html: layout({
      photo: false,
      help: false,
      preheader: `Code : ${spaced} (valable 10 minutes)`,
      title: 'Votre code de vérification',
      body: `${p('Tapez ce code dans l’espace restaurant pour confirmer le changement de mot de passe :')}
        <p style="margin:8px 0 20px;text-align:center;font:bold 36px/1 Georgia,serif;letter-spacing:8px;color:#14110f;">${spaced}</p>
        ${p('Il est valable 10 minutes. Si vous n’êtes pas à l’origine de cette demande, ignorez cet email : votre mot de passe ne change pas.', 'color:#6b635c;font-size:14px;')}`,
    }),
  }
}

// Invitation for a new admin: the link proves they own the email address
export function inviteEmail(link: string, invitedBy: string) {
  return {
    subject: `Invitation : espace restaurant ${site.name}`,
    html: layout({
      photo: false,
      help: false,
      preheader: `${invitedBy} vous invite à gérer les commandes et réservations.`,
      title: 'Vous êtes invité(e) dans l’espace restaurant',
      body: `${p(`<strong>${esc(invitedBy)}</strong> vous invite à gérer les commandes, les réservations et le menu de ${esc(site.name)}.`)}
        ${p('Touchez le bouton, choisissez votre mot de passe, puis activez la double authentification avec votre téléphone (un guide vous accompagne).')}
        ${buttons(button(link, 'Créer mon accès'))}
        ${p('Ce lien est valable 48 heures. Si vous ne connaissez pas cette personne, ignorez cet email.', 'color:#6b635c;font-size:14px;')}`,
    }),
  }
}

// Sent after a password change, so the owner notices if it wasn't them
export function passwordChangedEmail() {
  return {
    subject: 'Votre mot de passe a été changé',
    html: layout({
      photo: false,
      help: false,
      preheader: 'Le mot de passe de votre espace restaurant vient d’être modifié.',
      title: 'Mot de passe changé',
      body: `${p(`Le mot de passe de votre espace restaurant ${esc(site.name)} vient d’être modifié.`)}
        ${p('Si ce n’était pas vous, changez-le immédiatement depuis l’espace restaurant (Mon compte), ou prévenez la personne qui gère le site.')}`,
    }),
  }
}

// Sent to the owner when something breaks (see lib/alert.ts)
export function alertEmail(what: string, details: string) {
  const when = new Date().toLocaleString('fr-FR', { timeZone: TIME_ZONE, dateStyle: 'full', timeStyle: 'short' })
  return {
    subject: `⚠️ Site ${site.name} : ${what}`,
    html: layout({
      photo: false,
      help: false,
      preheader: `${what} — ${when}`,
      status: { label: 'Alerte', tone: 'danger' },
      title: what,
      body: `${p(`Détecté le ${esc(when)}.`)}
        ${details ? `<p style="margin:0 0 16px;padding:14px;background:#fdecea;border-radius:12px;font:13px/1.5 Menlo,Consolas,monospace;color:#7a1d14;word-break:break-word;">${esc(details.slice(0, 800))}</p>` : ''}
        ${p('Que faire : ouvrez le site et l’espace restaurant pour vérifier que les commandes passent. Si le problème continue, prévenez la personne qui gère le site.')}
        ${p('Vous ne recevrez pas d’autre alerte pour ce même problème pendant 30 minutes.', 'color:#6b635c;font-size:13px;')}`,
    }),
  }
}
