import { intlLocale, type BaseLocale, type Locale } from '@/lib/i18n'
import { SERVER_TEXTS } from '@/lib/locales/server'

// Error messages the server sends to customers, in the visitor's language.
// French, English and German are below; the other languages are in src/lib/locales/server.
// The French text is also the error's .message, so admin screens and logs keep reading French.

type Text = Record<BaseLocale, string>
type Param = string | number | ((l: Locale) => string)
export type ErrorParams = Record<string, Param>

const MESSAGES = {
  // Requests and forms
  invalidRequest: { fr: 'Requête invalide.', en: 'Invalid request.', de: 'Ungültige Anfrage.' },
  checkFields: {
    fr: 'Veuillez vérifier les champs du formulaire.',
    en: 'Please check the form fields.',
    de: 'Bitte überprüfen Sie die Formularfelder.',
  },
  fieldName: { fr: 'Veuillez entrer votre nom.', en: 'Please enter your name.', de: 'Bitte geben Sie Ihren Namen ein.' },
  fieldPhone: { fr: 'Numéro de téléphone invalide.', en: 'Invalid phone number.', de: 'Ungültige Telefonnummer.' },
  fieldEmail: { fr: 'Adresse email invalide.', en: 'Invalid email address.', de: 'Ungültige E-Mail-Adresse.' },
  fieldPickupDay: { fr: 'Jour de retrait invalide.', en: 'Invalid pickup day.', de: 'Ungültiger Abholtag.' },
  fieldPickupTime: { fr: 'Heure de retrait invalide.', en: 'Invalid pickup time.', de: 'Ungültige Abholzeit.' },
  fieldItems: { fr: 'Votre panier est invalide.', en: 'Your cart is invalid.', de: 'Ihr Warenkorb ist ungültig.' },
  fieldDate: { fr: 'Date invalide.', en: 'Invalid date.', de: 'Ungültiges Datum.' },
  fieldTime: { fr: 'Heure invalide.', en: 'Invalid time.', de: 'Ungültige Uhrzeit.' },
  fieldPeople: {
    fr: 'Nombre de personnes invalide (maximum {max} en ligne, au-delà appelez-nous).',
    en: 'Invalid number of guests (maximum {max} online; for more, please call us).',
    de: 'Ungültige Personenzahl (online maximal {max}, für mehr rufen Sie uns bitte an).',
  },
  phoneInvalid: {
    fr: 'Numéro de téléphone invalide. Exemple : +33 6 12 34 56 78',
    en: 'Invalid phone number. Example: +33 6 12 34 56 78',
    de: 'Ungültige Telefonnummer. Beispiel: +33 6 12 34 56 78',
  },
  realEmail: {
    fr: 'Veuillez utiliser une vraie adresse email.',
    en: 'Please use a real email address.',
    de: 'Bitte verwenden Sie eine echte E-Mail-Adresse.',
  },

  // Abuse protection
  tooManyOrders: {
    fr: 'Trop de commandes depuis cet appareil. Réessayez plus tard ou appelez-nous.',
    en: 'Too many orders from this device. Try again later or call us.',
    de: 'Zu viele Bestellungen von diesem Gerät. Versuchen Sie es später erneut oder rufen Sie uns an.',
  },
  tooManyRequests: {
    fr: 'Trop de demandes depuis cet appareil. Réessayez plus tard ou appelez-nous.',
    en: 'Too many requests from this device. Try again later or call us.',
    de: 'Zu viele Anfragen von diesem Gerät. Versuchen Sie es später erneut oder rufen Sie uns an.',
  },
  tooManyTries: {
    fr: 'Trop d’essais. Réessayez plus tard.',
    en: 'Too many attempts. Try again later.',
    de: 'Zu viele Versuche. Bitte versuchen Sie es später erneut.',
  },
  captchaFailed: {
    fr: 'Vérification anti-robot échouée. Rechargez la page et réessayez, ou appelez-nous.',
    en: 'Anti-bot check failed. Reload the page and try again, or call us.',
    de: 'Die Anti-Bot-Prüfung ist fehlgeschlagen. Laden Sie die Seite neu und versuchen Sie es erneut, oder rufen Sie uns an.',
  },

  // Orders
  ordersPaused: {
    fr: 'Les commandes en ligne sont momentanément suspendues. Appelez-nous.',
    en: 'Online ordering is paused for the moment. Please call us.',
    de: 'Online-Bestellungen sind vorübergehend ausgesetzt. Bitte rufen Sie uns an.',
  },
  orderSaveFailed: {
    fr: "Impossible d'enregistrer la commande. Appelez-nous s'il vous plaît.",
    en: "We couldn't save your order. Please call us.",
    de: 'Ihre Bestellung konnte nicht gespeichert werden. Bitte rufen Sie uns an.',
  },
  closedThatDay: {
    fr: 'Le restaurant est fermé ce jour-là.',
    en: 'The restaurant is closed that day.',
    de: 'Das Restaurant ist an diesem Tag geschlossen.',
  },
  notOpenAtTime: {
    fr: "Le restaurant n'est pas ouvert à cette heure.",
    en: "The restaurant isn't open at that time.",
    de: 'Das Restaurant ist zu dieser Uhrzeit nicht geöffnet.',
  },
  timePassed: {
    fr: 'Cette heure est déjà passée.',
    en: 'That time has already passed.',
    de: 'Diese Uhrzeit ist bereits vorbei.',
  },
  timeTooSoon: {
    fr: 'Cette heure est trop proche. Choisissez un créneau plus tard.',
    en: 'That time is too soon. Please choose a later slot.',
    de: 'Diese Uhrzeit ist zu früh. Bitte wählen Sie eine spätere Uhrzeit.',
  },
  dateTooFar: {
    fr: 'Cette date est trop éloignée.',
    en: 'That date is too far ahead.',
    de: 'Dieses Datum liegt zu weit in der Zukunft.',
  },
  dishGone: {
    fr: 'Un plat de votre panier n’est plus disponible. Rechargez la page.',
    en: 'A dish in your cart is no longer available. Please reload the page.',
    de: 'Ein Gericht in Ihrem Warenkorb ist nicht mehr verfügbar. Bitte laden Sie die Seite neu.',
  },
  dishSoldOut: { fr: '{name} est épuisé.', en: '{name} is sold out.', de: '{name} ist ausverkauft.' },
  noExtras: { fr: 'Pas de suppléments pour {name}.', en: 'No extras for {name}.', de: 'Keine Extras für {name}.' },
  extraGone: {
    fr: 'Un supplément n’est plus disponible. Rechargez la page.',
    en: 'An extra is no longer available. Please reload the page.',
    de: 'Ein Extra ist nicht mehr verfügbar. Bitte laden Sie die Seite neu.',
  },

  // Promo codes and gift vouchers
  promoEmpty: { fr: 'Entrez un code promo.', en: 'Enter a promo code.', de: 'Bitte geben Sie einen Gutscheincode ein.' },
  promoUnavailable: {
    fr: 'Codes promo indisponibles pour le moment.',
    en: 'Promo codes are unavailable right now.',
    de: 'Gutscheincodes sind derzeit nicht verfügbar.',
  },
  promoInvalid: { fr: 'Code promo invalide.', en: 'Invalid promo code.', de: 'Ungültiger Gutscheincode.' },
  giftUsed: {
    fr: 'Ce bon cadeau a déjà été utilisé.',
    en: 'This gift voucher has already been used.',
    de: 'Dieser Geschenkgutschein wurde bereits eingelöst.',
  },
  promoNotYet: {
    fr: "Ce code n'est pas encore valable.",
    en: "This code isn't valid yet.",
    de: 'Dieser Code ist noch nicht gültig.',
  },
  promoExpired: { fr: 'Ce code a expiré.', en: 'This code has expired.', de: 'Dieser Code ist abgelaufen.' },
  promoNoLonger: {
    fr: "Ce code n'est plus disponible.",
    en: 'This code is no longer available.',
    de: 'Dieser Code ist nicht mehr verfügbar.',
  },
  promoMinOrder: {
    fr: 'Commande minimum de {min} pour ce code.',
    en: 'Minimum order of {min} for this code.',
    de: 'Mindestbestellwert von {min} für diesen Code.',
  },
  promoNotApplicable: {
    fr: "Ce code ne s'applique pas à cette commande.",
    en: "This code doesn't apply to this order.",
    de: 'Dieser Code gilt nicht für diese Bestellung.',
  },

  // Reservations
  reservationSaveFailed: {
    fr: "Impossible d'enregistrer la demande. Appelez-nous s'il vous plaît.",
    en: "We couldn't save your request. Please call us.",
    de: 'Ihre Anfrage konnte nicht gespeichert werden. Bitte rufen Sie uns an.',
  },
  tooManyPending: {
    fr: 'Vous avez déjà plusieurs demandes en attente. Appelez-nous pour modifier votre réservation.',
    en: 'You already have several pending requests. Call us to change your booking.',
    de: 'Sie haben bereits mehrere offene Anfragen. Rufen Sie uns an, um Ihre Reservierung zu ändern.',
  },

  // Private feedback
  writeFewWords: {
    fr: 'Écrivez quelques mots, s’il vous plaît.',
    en: 'Please write a few words.',
    de: 'Bitte schreiben Sie ein paar Worte.',
  },
  alreadySent: { fr: 'Message déjà envoyé. Merci !', en: 'Message already sent. Thank you!', de: 'Nachricht bereits gesendet. Danke!' },
  orderNotFound: { fr: 'Commande introuvable.', en: 'Order not found.', de: 'Bestellung nicht gefunden.' },
  sendFailedCall: {
    fr: 'Envoi impossible pour le moment. Appelez-nous, s’il vous plaît.',
    en: "We can't send this right now. Please call us.",
    de: 'Senden ist gerade nicht möglich. Bitte rufen Sie uns an.',
  },
  sendFailedLater: {
    fr: 'Envoi impossible pour le moment. Réessayez plus tard.',
    en: "We can't send this right now. Please try again later.",
    de: 'Senden ist gerade nicht möglich. Bitte versuchen Sie es später erneut.',
  },

  // Online payment
  paymentUnavailable: {
    fr: 'Le paiement en ligne est indisponible pour le moment. Choisissez un autre moyen de paiement ou appelez-nous.',
    en: 'Online payment is unavailable right now. Choose another payment method or call us.',
    de: 'Online-Zahlung ist derzeit nicht möglich. Wählen Sie eine andere Zahlungsart oder rufen Sie uns an.',
  },

  // Unexpected problems
  generic: { fr: 'Une erreur est survenue.', en: 'Something went wrong.', de: 'Es ist ein Fehler aufgetreten.' },
  genericCall: {
    fr: 'Une erreur est survenue. Réessayez ou appelez-nous.',
    en: 'Something went wrong. Try again or call us.',
    de: 'Es ist ein Fehler aufgetreten. Versuchen Sie es erneut oder rufen Sie uns an.',
  },
} satisfies Record<string, Text>

export type ErrorKey = keyof typeof MESSAGES

export function errorText(key: ErrorKey, locale: Locale, params: ErrorParams = {}): string {
  const template = locale === 'fr' || locale === 'en' || locale === 'de' ? MESSAGES[key][locale] : SERVER_TEXTS[locale].errors[key]
  return template.replace(/\{(\w+)\}/g, (all, name: string) => {
    const p = params[name]
    if (p === undefined) return all
    return typeof p === 'function' ? p(locale) : String(p)
  })
}

// Amount in the reader's number format, e.g. "12,50 €" (fr/de) or "€12.50" (en)
export const euroParam = (cents: number) => (l: Locale) =>
  new Intl.NumberFormat(intlLocale(l), { style: 'currency', currency: 'EUR' }).format(cents / 100)

// An error a customer may see. Thrown in French; the API answers with text(locale).
export class CustomerError extends Error {
  constructor(
    readonly key: ErrorKey,
    readonly params: ErrorParams = {}
  ) {
    super(errorText(key, 'fr', params))
  }

  text(locale: Locale) {
    return errorText(this.key, locale, this.params)
  }
}
