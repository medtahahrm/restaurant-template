// Emails the owner when something breaks (orders failing, database unreachable, server errors),
// so problems are known before a customer calls. Server only.
// At most one email per kind of problem every 30 minutes.
// A server that is completely down cannot email itself: /api/health + a free uptime monitor covers that.

const QUIET_MS = 30 * 60_000
const lastSent = new Map<string, number>()

export function alertRecipient() {
  return process.env.ALERT_EMAIL || process.env.NOTIFY_EMAIL || (process.env.ADMIN_EMAILS ?? '').split(',')[0]?.trim() || ''
}

export async function alertOwner(key: string, what: string, details = '') {
  // Only on the live site: errors while developing locally don't email anyone
  if (process.env.NODE_ENV !== 'production' && process.env.ALERTS_IN_DEV !== 'true') {
    console.error(`[alerte, non envoyée en développement] ${what}${details ? ` — ${details}` : ''}`)
    return
  }
  const now = Date.now()
  if ((lastSent.get(key) ?? 0) > now - QUIET_MS) return
  lastSent.set(key, now)
  console.error(`[ALERTE] ${what}${details ? ` — ${details}` : ''}`)

  const to = alertRecipient()
  if (!to) return
  try {
    const { alertEmail, sendEmail } = await import('@/lib/email') // lazy: email.ts also uses this file
    const { subject, html } = alertEmail(what, details)
    await sendEmail(to, subject, html, { noAlert: true })
  } catch (e) {
    console.error('Alert email failed:', e)
  }
}
