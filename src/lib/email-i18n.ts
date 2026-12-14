// Texts of the emails customers receive, in their language (the one they used on the site).
// French, English and German are here; the other languages are in src/lib/locales/email.
// Convention: "name" arguments of body texts are already HTML-escaped; subjects, preheaders
// and titles receive plain text (they are escaped where they are used).
import { formatDay, intlLocale, isLocale, isRtl, type Locale } from '@/lib/i18n'
import { EMAIL_TEXTS } from '@/lib/locales/email'
import { TIME_ZONE, site } from '@/data/site'

type N = number
type S = string

export type EmailText = {
  nav: { menu: S; book: S; contact: S }
  photoAlt: (site: S) => S
  help: (phone: S) => S
  tagline: S
  total: S
  vatIncluded: S
  reasonLabel: S
  question: (phone: S) => S
  order: {
    label: S
    pickup: S
    address: S
    payment: S
    pay: { cash: S; card: S; online: S }
    no: (n: N) => S
    footer: (n: N, site: S) => S
    track: S
    addCalendar: S
    calTitle: (n: N, site: S) => S
    accepted: { subject: (n: N, when: S) => S; preheader: (first: S, when: S) => S; status: S; title: (first: S) => S; body: (name: S) => S }
    ready: { subject: (n: N) => S; preheader: (n: N) => S; status: S; title: S; body: (name: S, n: N) => S }
    refused: { subject: (n: N) => S; preheader: (n: N) => S; status: S; title: S; body: (name: S, n: N) => S; help: (phone: S) => S; cta: S }
    cancelled: { subject: (n: N) => S; preheader: (n: N) => S; status: S; title: S; body: (name: S, n: N) => S; cta: S }
  }
  review: {
    subject: (first: S) => S
    preheader: S
    title: (first: S) => S
    body: (first: S, site: S, n: N) => S
    problem: (phone: S) => S
    footer: S
    stars: S[]
  }
  booking: {
    label: S
    date: S
    tableFor: S
    people: (n: N) => S
    footer: (n: N, site: S) => S
    see: S
    calTitle: (site: S, size: N) => S
    confirmed: { subject: (n: N, when: S) => S; preheader: (people: S, when: S) => S; status: S; title: (first: S) => S; body: (name: S) => S; change: (phone: S) => S }
    refused: { subject: (n: N) => S; preheader: S; status: S; title: S; body: (name: S, n: N) => S; help: (phone: S) => S; cta: S }
    cancelled: { subject: (n: N) => S; preheader: (n: N) => S; status: S; title: S; body: (name: S, n: N) => S; cta: S }
  }
}

const fr: EmailText = {
  nav: { menu: 'Menu', book: 'Réserver', contact: 'Contact' },
  photoAlt: (s) => `Pizza au feu de bois chez ${s}`,
  help: (ph) => `Une question&nbsp;? Appelez-nous au ${ph}, nous sommes là pour vous.`,
  tagline: 'La cuisine italienne faite maison',
  total: 'Total',
  vatIncluded: `TVA ${site.vatPercent}&nbsp;% incluse`,
  reasonLabel: 'Motif :',
  question: (ph) => `Pour toute question, appelez-nous au ${ph}.`,
  order: {
    label: 'Commande',
    pickup: 'Retrait',
    address: 'Adresse',
    payment: 'Paiement',
    pay: { cash: 'Espèces au retrait', card: 'Carte au comptoir', online: 'Payé en ligne par carte' },
    no: (n) => `n°${n}`,
    footer: (n, s) => `Vous recevez cet email suite à votre commande n°${n} chez ${s}.`,
    track: 'Suivre ma commande',
    addCalendar: 'Ajouter au calendrier',
    calTitle: (n, s) => `Retrait commande n°${n} – ${s}`,
    accepted: {
      subject: (n, w) => `Commande n°${n} confirmée – retrait ${w}`,
      preheader: (f, w) => `Merci ${f} ! Votre commande sera prête ${w}.`,
      status: 'Commande confirmée',
      title: (f) => `Merci ${f}, c'est en préparation !`,
      body: (name) => `Bonjour ${name}, votre commande est confirmée. Nos pizzaïolos la préparent pour l'heure indiquée.`,
    },
    ready: {
      subject: (n) => `Commande n°${n} prête 🍕`,
      preheader: (n) => `Votre commande n°${n} vous attend au restaurant.`,
      status: 'Prête à emporter',
      title: 'Votre commande est prête !',
      body: (name, n) => `Bonjour ${name}, votre commande n°${n} sort du four et vous attend au comptoir. Bon appétit&nbsp;!`,
    },
    refused: {
      subject: (n) => `Commande n°${n} non acceptée`,
      preheader: (n) => `Nous n'avons pas pu accepter votre commande n°${n}.`,
      status: 'Non acceptée',
      title: "Nous n'avons pas pu accepter votre commande",
      body: (name, n) => `Bonjour ${name}, nous sommes sincèrement désolés&nbsp;: votre commande n°${n} n'a pas pu être acceptée. Rien ne vous sera facturé.`,
      help: (ph) => `Appelez-nous au ${ph}, nous trouverons peut-être une solution.`,
      cta: 'Voir le menu',
    },
    cancelled: {
      subject: (n) => `Commande n°${n} annulée`,
      preheader: (n) => `Votre commande n°${n} a été annulée.`,
      status: 'Annulée',
      title: 'Votre commande est annulée',
      body: (name, n) => `Bonjour ${name}, votre commande n°${n} a été annulée.`,
      cta: 'Commander à nouveau',
    },
  },
  review: {
    subject: (f) => `${f}, comment était votre commande ?`,
    preheader: 'Un clic sur une étoile, c’est tout.',
    title: (f) => `Comment était votre commande, ${f} ?`,
    body: (f, s, n) => `Bonjour ${f}, merci d'avoir commandé chez ${s} (commande n°${n}). Touchez une étoile pour nous dire comment c'était&nbsp;:`,
    problem: (ph) => `Un souci&nbsp;? Dites-le-nous directement, ou appelez-nous au ${ph}&nbsp;: nous ferons au mieux.`,
    footer: "Vous recevez cet email car vous avez accepté d'être invité à donner votre avis lors de votre commande. C'est le seul que nous vous enverrons.",
    stars: ['Décevant', 'Moyen', 'Bien', 'Très bien', 'Excellent'],
  },
  booking: {
    label: 'Réservation',
    date: 'Date',
    tableFor: 'Table pour',
    people: (n) => `${n} personne${n > 1 ? 's' : ''}`,
    footer: (n, s) => `Vous recevez cet email suite à votre réservation n°${n} chez ${s}.`,
    see: 'Voir ma réservation',
    calTitle: (s, size) => `${s} – table pour ${size}`,
    confirmed: {
      subject: (n, w) => `Réservation n°${n} confirmée – ${w}`,
      preheader: (pp, w) => `Votre table pour ${pp} est réservée ${w}.`,
      status: 'Réservation confirmée',
      title: (f) => `À très bientôt, ${f} !`,
      body: (name) => `Bonjour ${name}, votre table est réservée. Toute l'équipe a hâte de vous accueillir.`,
      change: (ph) => `Un empêchement ou un changement&nbsp;? Prévenez-nous au ${ph} : nous pourrons offrir la table à quelqu'un d'autre.`,
    },
    refused: {
      subject: (n) => `Réservation n°${n} non acceptée`,
      preheader: 'Nous ne pouvons pas vous accueillir à ce créneau.',
      status: 'Non acceptée',
      title: 'Nous ne pouvons pas vous accueillir à ce créneau',
      body: (name, n) => `Bonjour ${name}, nous sommes sincèrement désolés&nbsp;: nous ne pouvons pas confirmer votre réservation n°${n}.`,
      help: (ph) => `Appelez-nous au ${ph}, nous trouverons peut-être un autre horaire.`,
      cta: 'Choisir un autre créneau',
    },
    cancelled: {
      subject: (n) => `Réservation n°${n} annulée`,
      preheader: (n) => `Votre réservation n°${n} a été annulée.`,
      status: 'Annulée',
      title: 'Votre réservation est annulée',
      body: (name, n) => `Bonjour ${name}, votre réservation n°${n} a été annulée.`,
      cta: 'Réserver à nouveau',
    },
  },
}

const en: EmailText = {
  nav: { menu: 'Menu', book: 'Book', contact: 'Contact' },
  photoAlt: (s) => `Wood-fired pizza at ${s}`,
  help: (ph) => `A question? Call us on ${ph}, we’re here for you.`,
  tagline: 'Homemade Italian cooking',
  total: 'Total',
  vatIncluded: `${site.vatPercent}% VAT included`,
  reasonLabel: 'Reason:',
  question: (ph) => `Any questions? Call us on ${ph}.`,
  order: {
    label: 'Order',
    pickup: 'Pickup',
    address: 'Address',
    payment: 'Payment',
    pay: { cash: 'Cash on pickup', card: 'Card at the counter', online: 'Paid online by card' },
    no: (n) => `no. ${n}`,
    footer: (n, s) => `You are receiving this email because of your order no. ${n} at ${s}.`,
    track: 'Track my order',
    addCalendar: 'Add to calendar',
    calTitle: (n, s) => `Pick up order no. ${n} – ${s}`,
    accepted: {
      subject: (n, w) => `Order no. ${n} confirmed – pickup ${w}`,
      preheader: (f, w) => `Thank you ${f}! Your order will be ready ${w}.`,
      status: 'Order confirmed',
      title: (f) => `Thank you ${f}, it’s being prepared!`,
      body: (name) => `Hello ${name}, your order is confirmed. Our pizzaioli are preparing it for the time you chose.`,
    },
    ready: {
      subject: (n) => `Order no. ${n} is ready 🍕`,
      preheader: (n) => `Your order no. ${n} is waiting for you at the restaurant.`,
      status: 'Ready for pickup',
      title: 'Your order is ready!',
      body: (name, n) => `Hello ${name}, your order no. ${n} is fresh out of the oven and waiting for you at the counter. Enjoy your meal!`,
    },
    refused: {
      subject: (n) => `Order no. ${n} not accepted`,
      preheader: (n) => `We couldn’t accept your order no. ${n}.`,
      status: 'Not accepted',
      title: 'We couldn’t accept your order',
      body: (name, n) => `Hello ${name}, we are truly sorry: your order no. ${n} could not be accepted. You will not be charged anything.`,
      help: (ph) => `Call us on ${ph}, we may be able to find a solution.`,
      cta: 'See the menu',
    },
    cancelled: {
      subject: (n) => `Order no. ${n} cancelled`,
      preheader: (n) => `Your order no. ${n} has been cancelled.`,
      status: 'Cancelled',
      title: 'Your order is cancelled',
      body: (name, n) => `Hello ${name}, your order no. ${n} has been cancelled.`,
      cta: 'Order again',
    },
  },
  review: {
    subject: (f) => `${f}, how was your order?`,
    preheader: 'One tap on a star, that’s all.',
    title: (f) => `How was your order, ${f}?`,
    body: (f, s, n) => `Hello ${f}, thank you for ordering at ${s} (order no. ${n}). Tap a star to tell us how it was:`,
    problem: (ph) => `Something wrong? Tell us directly, or call us on ${ph}: we’ll do our best.`,
    footer: 'You are receiving this email because you agreed to be invited to leave a review when you ordered. It is the only one we will send you.',
    stars: ['Poor', 'Average', 'Good', 'Very good', 'Excellent'],
  },
  booking: {
    label: 'Booking',
    date: 'Date',
    tableFor: 'Table for',
    people: (n) => `${n} ${n > 1 ? 'guests' : 'guest'}`,
    footer: (n, s) => `You are receiving this email because of your booking no. ${n} at ${s}.`,
    see: 'View my booking',
    calTitle: (s, size) => `${s} – table for ${size}`,
    confirmed: {
      subject: (n, w) => `Booking no. ${n} confirmed – ${w}`,
      preheader: (pp, w) => `Your table for ${pp} is booked ${w}.`,
      status: 'Booking confirmed',
      title: (f) => `See you soon, ${f}!`,
      body: (name) => `Hello ${name}, your table is booked. The whole team is looking forward to welcoming you.`,
      change: (ph) => `Can’t make it or need a change? Let us know on ${ph} so we can offer the table to someone else.`,
    },
    refused: {
      subject: (n) => `Booking no. ${n} not accepted`,
      preheader: 'We can’t welcome you at that time.',
      status: 'Not accepted',
      title: 'We can’t welcome you at that time',
      body: (name, n) => `Hello ${name}, we are truly sorry: we can’t confirm your booking no. ${n}.`,
      help: (ph) => `Call us on ${ph}, we may be able to find another time.`,
      cta: 'Choose another time',
    },
    cancelled: {
      subject: (n) => `Booking no. ${n} cancelled`,
      preheader: (n) => `Your booking no. ${n} has been cancelled.`,
      status: 'Cancelled',
      title: 'Your booking is cancelled',
      body: (name, n) => `Hello ${name}, your booking no. ${n} has been cancelled.`,
      cta: 'Book again',
    },
  },
}

const de: EmailText = {
  nav: { menu: 'Speisekarte', book: 'Reservieren', contact: 'Kontakt' },
  photoAlt: (s) => `Pizza aus dem Holzofen bei ${s}`,
  help: (ph) => `Eine Frage? Rufen Sie uns an unter ${ph}, wir sind für Sie da.`,
  tagline: 'Hausgemachte italienische Küche',
  total: 'Gesamt',
  vatIncluded: `inkl. ${site.vatPercent} % MwSt.`,
  reasonLabel: 'Grund:',
  question: (ph) => `Bei Fragen rufen Sie uns an unter ${ph}.`,
  order: {
    label: 'Bestellung',
    pickup: 'Abholung',
    address: 'Adresse',
    payment: 'Zahlung',
    pay: { cash: 'Bar bei Abholung', card: 'Karte an der Theke', online: 'Online mit Karte bezahlt' },
    no: (n) => `Nr. ${n}`,
    footer: (n, s) => `Sie erhalten diese E-Mail wegen Ihrer Bestellung Nr. ${n} bei ${s}.`,
    track: 'Bestellung verfolgen',
    addCalendar: 'Zum Kalender hinzufügen',
    calTitle: (n, s) => `Abholung Bestellung Nr. ${n} – ${s}`,
    accepted: {
      subject: (n, w) => `Bestellung Nr. ${n} bestätigt – Abholung ${w}`,
      preheader: (f, w) => `Danke ${f}! Ihre Bestellung ist ${w} fertig.`,
      status: 'Bestellung bestätigt',
      title: (f) => `Danke ${f}, sie wird zubereitet!`,
      body: (name) => `Hallo ${name}, Ihre Bestellung ist bestätigt. Unsere Pizzaioli bereiten sie für die gewählte Uhrzeit zu.`,
    },
    ready: {
      subject: (n) => `Bestellung Nr. ${n} ist fertig 🍕`,
      preheader: (n) => `Ihre Bestellung Nr. ${n} wartet im Restaurant auf Sie.`,
      status: 'Abholbereit',
      title: 'Ihre Bestellung ist fertig!',
      body: (name, n) => `Hallo ${name}, Ihre Bestellung Nr. ${n} kommt frisch aus dem Ofen und wartet an der Theke auf Sie. Guten Appetit!`,
    },
    refused: {
      subject: (n) => `Bestellung Nr. ${n} nicht angenommen`,
      preheader: (n) => `Wir konnten Ihre Bestellung Nr. ${n} nicht annehmen.`,
      status: 'Nicht angenommen',
      title: 'Wir konnten Ihre Bestellung nicht annehmen',
      body: (name, n) => `Hallo ${name}, es tut uns wirklich leid: Ihre Bestellung Nr. ${n} konnte nicht angenommen werden. Ihnen wird nichts berechnet.`,
      help: (ph) => `Rufen Sie uns an unter ${ph}, vielleicht finden wir eine Lösung.`,
      cta: 'Zur Speisekarte',
    },
    cancelled: {
      subject: (n) => `Bestellung Nr. ${n} storniert`,
      preheader: (n) => `Ihre Bestellung Nr. ${n} wurde storniert.`,
      status: 'Storniert',
      title: 'Ihre Bestellung ist storniert',
      body: (name, n) => `Hallo ${name}, Ihre Bestellung Nr. ${n} wurde storniert.`,
      cta: 'Erneut bestellen',
    },
  },
  review: {
    subject: (f) => `${f}, wie war Ihre Bestellung?`,
    preheader: 'Ein Klick auf einen Stern, das ist alles.',
    title: (f) => `Wie war Ihre Bestellung, ${f}?`,
    body: (f, s, n) => `Hallo ${f}, danke für Ihre Bestellung bei ${s} (Bestellung Nr. ${n}). Tippen Sie auf einen Stern und sagen Sie uns, wie es war:`,
    problem: (ph) => `Ein Problem? Sagen Sie es uns direkt oder rufen Sie uns an unter ${ph}: Wir geben unser Bestes.`,
    footer: 'Sie erhalten diese E-Mail, weil Sie bei Ihrer Bestellung zugestimmt haben, um eine Bewertung gebeten zu werden. Es ist die einzige, die wir Ihnen senden.',
    stars: ['Enttäuschend', 'Mittel', 'Gut', 'Sehr gut', 'Ausgezeichnet'],
  },
  booking: {
    label: 'Reservierung',
    date: 'Datum',
    tableFor: 'Tisch für',
    people: (n) => `${n} ${n > 1 ? 'Personen' : 'Person'}`,
    footer: (n, s) => `Sie erhalten diese E-Mail wegen Ihrer Reservierung Nr. ${n} bei ${s}.`,
    see: 'Meine Reservierung ansehen',
    calTitle: (s, size) => `${s} – Tisch für ${size}`,
    confirmed: {
      subject: (n, w) => `Reservierung Nr. ${n} bestätigt – ${w}`,
      preheader: (pp, w) => `Ihr Tisch für ${pp} ist reserviert: ${w}.`,
      status: 'Reservierung bestätigt',
      title: (f) => `Bis bald, ${f}!`,
      body: (name) => `Hallo ${name}, Ihr Tisch ist reserviert. Das ganze Team freut sich auf Sie.`,
      change: (ph) => `Verhindert oder eine Änderung? Sagen Sie uns Bescheid unter ${ph}, damit wir den Tisch weitergeben können.`,
    },
    refused: {
      subject: (n) => `Reservierung Nr. ${n} nicht angenommen`,
      preheader: 'Zu dieser Uhrzeit können wir Sie leider nicht empfangen.',
      status: 'Nicht angenommen',
      title: 'Zu dieser Uhrzeit können wir Sie leider nicht empfangen',
      body: (name, n) => `Hallo ${name}, es tut uns wirklich leid: Wir können Ihre Reservierung Nr. ${n} nicht bestätigen.`,
      help: (ph) => `Rufen Sie uns an unter ${ph}, vielleicht finden wir eine andere Uhrzeit.`,
      cta: 'Andere Uhrzeit wählen',
    },
    cancelled: {
      subject: (n) => `Reservierung Nr. ${n} storniert`,
      preheader: (n) => `Ihre Reservierung Nr. ${n} wurde storniert.`,
      status: 'Storniert',
      title: 'Ihre Reservierung ist storniert',
      body: (name, n) => `Hallo ${name}, Ihre Reservierung Nr. ${n} wurde storniert.`,
      cta: 'Erneut reservieren',
    },
  },
}

// The language saved with the order/booking; old rows (before languages were saved) are French
export const emailLocale = (v: unknown): Locale => (isLocale(v) ? v : 'fr')

export function emailText(l: Locale): EmailText {
  if (l === 'fr') return fr
  if (l === 'en') return en
  if (l === 'de') return de
  return EMAIL_TEXTS[l]
}

export const emailRtl = (l: Locale) => isRtl(l)

// "Tuesday 9 January, 19:00" in the customer's language, restaurant time
export function emailWhen(iso: string, l: Locale) {
  const d = new Date(iso)
  const time = d.toLocaleTimeString(intlLocale(l), { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' })
  if (l === 'lb') return `${formatDay(d, 'lb', { weekday: true, timeZone: TIME_ZONE })}, ${time}`
  return d.toLocaleString(intlLocale(l), {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })
}
