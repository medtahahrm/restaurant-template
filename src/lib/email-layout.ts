import fs from 'node:fs'
import path from 'node:path'
import { site, mapsUrl } from '@/data/site'
import type { Locale } from '@/lib/i18n'
import { emailRtl, emailText } from '@/lib/email-i18n'

// Shared look for every email. Built with tables and inline styles, the only thing
// email apps (Gmail, Outlook, Apple Mail) all render the same way.
// The logo and header photo travel inside the email (cid: images), so they show
// even before the site is online and without "load images" prompts in most apps.

const C = {
  ink: '#14110f',
  cream: '#fbf5ea',
  paper: '#ffffff',
  gold: '#b8995a',
  goldLight: '#d2b773',
  tomato: '#d62f1f',
  muted: '#6b635c',
  line: '#ece4d6',
}
const SANS = "Helvetica,Arial,sans-serif"
const SERIF = "Georgia,'Times New Roman',serif"

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

// In local tests SITE_URL=http://localhost:3000 in .env.local
export const siteUrl = () => (process.env.SITE_URL ?? site.url).replace(/\/$/, '')

/* ---------- embedded images ---------- */
// Optional: put logo.png (white, ~340 px wide) and header.jpg (1200 x 500) in public/images/email.
// Without them the email shows the name in large letters and no photo.
type Attachment = { filename: string; content: Buffer; contentId: string; contentType: string }
const ASSETS = [
  { file: 'logo.png', cid: 'site-logo', type: 'image/png' },
  { file: 'header.jpg', cid: 'site-header', type: 'image/jpeg' },
]
let cached: Attachment[] | null = null

// The images an email uses (only those referenced in its html)
export function emailAttachments(html: string): Attachment[] {
  if (!cached) {
    const dir = path.join(process.cwd(), 'public', 'images', 'email')
    cached = ASSETS.flatMap((a) => {
      try {
        return [{ filename: a.file, content: fs.readFileSync(path.join(dir, a.file)), contentId: a.cid, contentType: a.type }]
      } catch {
        return [] // optional image not added
      }
    })
  }
  return cached.filter((a) => html.includes(`cid:${a.contentId}`))
}

// true when the optional image public/images/email/<file> exists
const hasImage = (file: string) => fs.existsSync(path.join(process.cwd(), 'public', 'images', 'email', file))

/* ---------- building blocks ---------- */
export type Tone = 'success' | 'info' | 'danger' | 'neutral'
const TONES: Record<Tone, { bg: string; fg: string }> = {
  success: { bg: '#e7f5ec', fg: '#166534' },
  info: { bg: '#f8efd9', fg: '#7a5b17' },
  danger: { bg: '#fdecea', fg: '#b42318' },
  neutral: { bg: '#f1ede6', fg: '#4a433d' },
}

export function badge(label: string, tone: Tone) {
  const t = TONES[tone]
  return `<span style="display:inline-block;background:${t.bg};color:${t.fg};font:bold 11px/1 ${SANS};letter-spacing:1.5px;text-transform:uppercase;padding:7px 12px;border-radius:999px;">${esc(label)}</span>`
}

export function p(html: string, style = '') {
  return `<p style="margin:0 0 16px;font:15px/1.6 ${SANS};color:${C.ink};${style}">${html}</p>`
}

// Label / value rows in a framed box (values are trusted html: escape before passing)
export function details(rows: [string, string][]) {
  const cells = rows
    .map(
      ([label, value], i) => `<tr>
        <td class="lbl" style="padding:12px 18px;${i ? `border-top:1px solid ${C.line};` : ''}font:12px/1.4 ${SANS};color:${C.muted};text-transform:uppercase;letter-spacing:1px;white-space:nowrap;vertical-align:top;width:1%;">${esc(label)}</td>
        <td class="val" style="padding:12px 18px;${i ? `border-top:1px solid ${C.line};` : ''}font:bold 15px/1.4 ${SANS};color:${C.ink};">${value}</td>
      </tr>`
    )
    .join('')
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;background:${C.cream};border:1px solid ${C.line};border-radius:12px;margin:8px 0 24px;">${cells}</table>`
}

// Ordered items with prices, optional discount and the total
export function itemsTable(
  items: { qty: number; name: string; extras: string[]; note: string; price: string }[],
  total: string,
  discount?: { label: string; amount: string },
  locale: Locale = 'fr'
) {
  const T = emailText(locale)
  const end = emailRtl(locale) ? 'left' : 'right' // price column sits on the far side
  const gap = emailRtl(locale) ? 'padding:12px 12px 12px 0' : 'padding:12px 0 12px 12px'
  const rows = items
    .map(
      (i) => `<tr>
        <td style="padding:12px 0;border-bottom:1px solid ${C.line};font:15px/1.4 ${SANS};color:${C.ink};vertical-align:top;">
          <strong>${i.qty} ×</strong> ${esc(i.name)}
          ${i.extras.length ? `<div style="font-size:13px;color:${C.muted};margin-top:3px;">+ ${i.extras.map(esc).join(', ')}</div>` : ''}
          ${i.note ? `<div style="font-size:13px;color:${C.muted};font-style:italic;margin-top:3px;">« ${esc(i.note)} »</div>` : ''}
        </td>
        <td style="${gap};border-bottom:1px solid ${C.line};font:15px/1.4 ${SANS};color:${C.ink};text-align:${end};white-space:nowrap;vertical-align:top;">${i.price}</td>
      </tr>`
    )
    .join('')
  const promo = discount
    ? `<tr>
        <td style="padding:12px 0;border-bottom:1px solid ${C.line};font:bold 14px/1.4 ${SANS};color:#166534;">${esc(discount.label)}</td>
        <td style="padding:12px 0;border-bottom:1px solid ${C.line};font:bold 14px/1.4 ${SANS};color:#166534;text-align:${end};white-space:nowrap;">− ${discount.amount}</td>
      </tr>`
    : ''
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 24px;">
    ${rows}${promo}
    <tr>
      <td style="padding:14px 0 0;font:15px/1.4 ${SANS};color:${C.ink};"><strong>${T.total}</strong> <span style="color:${C.muted};font-size:13px;">${T.vatIncluded}</span></td>
      <td style="padding:14px 0 0;font:bold 20px/1.2 ${SERIF};color:${C.ink};text-align:${end};white-space:nowrap;">${total}</td>
    </tr>
  </table>`
}

// A button that also works in Outlook (table-based, no CSS-only tricks)
export function button(href: string, label: string, variant: 'primary' | 'secondary' = 'primary') {
  const primary = variant === 'primary'
  const bg = primary ? C.tomato : C.paper
  const fg = primary ? '#ffffff' : C.ink
  const border = primary ? C.tomato : C.ink
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="display:inline-table;margin:0 8px 12px 0;"><tr>
    <td bgcolor="${bg}" style="border-radius:999px;border:2px solid ${border};">
      <a href="${esc(href)}" style="display:inline-block;padding:13px 26px;font:bold 15px/1 ${SANS};color:${fg};text-decoration:none;border-radius:999px;">${esc(label)}</a>
    </td>
  </tr></table>`
}

export function buttons(...html: string[]) {
  return `<div style="margin:4px 0 20px;">${html.join('')}</div>`
}

// "Add to Google Calendar" link (UTC times)
export function calendarUrl(title: string, start: Date, minutes: number, details: string) {
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const end = new Date(start.getTime() + minutes * 60_000)
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${fmt(start)}/${fmt(end)}`,
    location: `${site.name}, ${site.address}`,
    details,
  })
  return `https://calendar.google.com/calendar/render?${q}`
}

export function note(html: string) {
  return `<p style="margin:8px 0 0;padding:14px 16px;background:${C.cream};border-left:3px solid ${C.goldLight};border-radius:6px;font:14px/1.6 ${SANS};color:${C.ink};">${html}</p>`
}

const tel = () => `tel:${site.phone.replace(/\s/g, '')}`
export const phoneLink = () =>
  `<a href="${tel()}" dir="ltr" style="color:${C.tomato};font-weight:bold;text-decoration:none;white-space:nowrap;">${esc(site.phone)}</a>`

/* ---------- the page ---------- */
export function layout(opts: {
  preheader: string // grey preview line shown in the inbox list
  status?: { label: string; tone: Tone }
  title: string
  body: string
  photo?: boolean // header photo (off for the restaurant's own notifications)
  help?: boolean // "Une question ? Appelez-nous" line (off when the body already gives the phone)
  footerNote?: string
  locale?: Locale // the customer's language; staff emails stay French
}) {
  const base = siteUrl()
  const locale = opts.locale ?? 'fr'
  const T = emailText(locale)
  const dir = emailRtl(locale) ? 'rtl' : 'ltr'
  const nav = [
    [T.nav.menu, `${base}/commander`],
    [T.nav.book, `${base}/reserver`],
    [T.nav.contact, `${base}/contact`],
  ]
    .map(
      ([label, href]) =>
        `<a href="${href}" style="color:#ffffff;text-decoration:none;font:bold 12px/1 ${SANS};letter-spacing:2px;text-transform:uppercase;padding:0 12px;">${label}</a>`
    )
    .join(`<span style="color:${C.gold};">·</span>`)

  const photo =
    opts.photo === false || !hasImage('header.jpg')
      ? ''
      : `<tr><td style="padding:0;line-height:0;font-size:0;">
          <img src="cid:site-header" width="600" alt="${esc(T.photoAlt(site.name))}" style="display:block;width:100%;max-width:600px;height:auto;border:0;">
        </td></tr>`

  return `<!doctype html>
<html lang="${locale}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<style>
  @media (max-width:480px) {
    .outer { padding:0 !important; }
    .card { border-radius:0 !important; }
    .px { padding-left:20px !important; padding-right:20px !important; }
    .lbl { padding:10px 14px 2px !important; display:block !important; width:auto !important; }
    .val { padding:0 14px 10px !important; display:block !important; border-top:0 !important; }
    .h1 { font-size:24px !important; }
  }
</style>
<title>${esc(opts.title)}</title>
</head>
<body dir="${dir}" style="margin:0;padding:0;background:${C.cream};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.cream};">${esc(opts.preheader)}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.cream}" style="background:${C.cream};">
<tr><td class="outer" align="center" style="padding:28px 12px;">
  <table class="card" dir="${dir}" role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;border-collapse:separate;background:${C.paper};border-radius:18px;overflow:hidden;box-shadow:0 2px 12px rgba(20,17,15,.06);">

    <!-- Header: logo + links -->
    <tr><td bgcolor="${C.ink}" align="center" style="background:${C.ink};padding:26px 24px 20px;">
      <a href="${base}" style="text-decoration:none;">
        ${
          hasImage('logo.png')
            ? `<img src="cid:site-logo" width="170" alt="${esc(site.name)}" style="display:block;width:170px;height:auto;border:0;margin:0 auto;color:#ffffff;font:bold 26px ${SERIF};">`
            : `<span style="display:block;font:bold 28px/1.2 ${SERIF};color:#ffffff;letter-spacing:.5px;">${esc(site.name)}</span>`
        }
      </a>
      <div style="margin-top:18px;padding-top:16px;border-top:1px solid #2c2622;">${nav}</div>
    </td></tr>
    ${photo}

    <!-- Content -->
    <tr><td class="px" style="padding:34px 36px 12px;">
      ${opts.status ? `<div style="margin:0 0 14px;">${badge(opts.status.label, opts.status.tone)}</div>` : ''}
      <h1 class="h1" style="margin:0 0 18px;font:normal 28px/1.25 ${SERIF};color:${C.ink};">${esc(opts.title)}</h1>
      ${opts.body}
    </td></tr>

    <!-- Help -->
    ${opts.help === false ? '<tr><td style="padding:0 0 24px;"></td></tr>' : `<tr><td class="px" style="padding:8px 36px 32px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${C.line};">
        <tr><td style="padding-top:20px;font:14px/1.6 ${SANS};color:${C.muted};">
          ${T.help(phoneLink())}
        </td></tr>
      </table>
    </td></tr>`}

    <!-- Footer -->
    <tr><td bgcolor="${C.ink}" align="center" style="background:${C.ink};padding:26px 24px;font:13px/1.7 ${SANS};color:#b9afa4;">
      <div style="font:italic 16px/1.4 ${SERIF};color:${C.goldLight};margin-bottom:10px;">${esc(T.tagline)}</div>
      <a href="${esc(mapsUrl)}" dir="ltr" style="color:#e9e1d6;text-decoration:none;">${esc(site.address)}</a><br>
      <a href="${tel()}" dir="ltr" style="color:#e9e1d6;text-decoration:none;">${esc(site.phone)}</a>
      &nbsp;·&nbsp; <a href="${base}" style="color:#e9e1d6;text-decoration:none;">${esc(site.url.replace(/^https?:\/\//, ''))}</a>
      ${site.facebook ? `&nbsp;·&nbsp; <a href="${esc(site.facebook)}" style="color:#e9e1d6;text-decoration:none;">Facebook</a>` : ''}
      ${site.instagram ? `&nbsp;·&nbsp; <a href="${esc(site.instagram)}" style="color:#e9e1d6;text-decoration:none;">Instagram</a>` : ''}
      ${opts.footerNote ? `<div style="margin-top:14px;font-size:11px;line-height:1.5;color:#8a8078;">${opts.footerNote}</div>` : ''}
    </td></tr>

  </table>
</td></tr>
</table>
</body>
</html>`
}
