// =====================================================================================
//  YOUR RESTAURANT — the one file to edit first.
//  Everything the website says about the restaurant (name, address, phone, links,
//  opening hours…) comes from here. Colors live in src/app/globals.css (@theme).
//  Words shown to visitors live in src/lib/i18n.ts (fr/en/de) and src/lib/locales/*.
// =====================================================================================

export const site = {
  name: 'Trattoria Esempio',
  tagline: 'Cuisine italienne faite maison',
  url: 'https://example.com', // public address, no trailing slash
  phone: '+00 123 45 67 89',
  // Customer phone numbers: the country assumed when typed without +code, and the countries accepted
  phoneCountry: 'FR',
  phoneCountries: ['FR', 'BE', 'LU', 'DE', 'CH', 'IT', 'ES', 'NL'],
  // Shown as written. The parts below are used for Google (structured data).
  address: '1 Example Street, 00000 Your City',
  addressParts: { street: '1 Example Street', postalCode: '00000', city: 'Your City', country: 'FR' },
  // Opens the route in Google Maps. Leave empty to build it from the address.
  mapsUrl: '',
  // Social links. Leave empty ('') to hide a network everywhere on the site and in emails.
  facebook: '',
  instagram: '',
  instagramHandle: '',
  orderUrl: '/commander',
  cuisine: 'Italian', // schema.org "servesCuisine"
  priceRange: '€€',
  // VAT included in menu prices, in % (shown on receipts and emails; e.g. 10 for takeaway food in France)
  vatPercent: 10,
  // Every date and time (opening hours, "open now", stats) is read in this time zone
  timeZone: 'Europe/Paris',
  // Google rating shown in the hero until live reviews are on (GOOGLE_PLACES_API_KEY).
  // 0 = hide the rating everywhere. Never put numbers you don't really have.
  rating: 0,
  reviewCount: 0,
  since: 0, // opening year, shown on the homepage. 0 = hidden
  // Words added to the name to find the restaurant on Google (live reviews)
  googleSearch: 'Your City',
  // Google "write a review" link (Google Business Profile > Ask for reviews). Empty = the
  // review email only collects private feedback.
  reviewUrl: '',
  // Optional photo behind the homepage title, e.g. '/images/hero.jpg' (file in public/images).
  // Empty = a soft, colored background drawn by the site.
  heroImage: '',
  // Optional logo images (light version for dark backgrounds, dark version for the footer).
  // ratio = width / height of the image. Empty = the name written in the title font.
  logo: { light: '', dark: '', ratio: 3 },
  // Installable app colors. Regenerate the icons after a change: npm run icons
  appColors: { background: '#14110f', theme: '#1b2a22' },
  legal: {
    company: 'TO COMPLETE (company name)',
    form: 'TO COMPLETE (legal form)',
    rcs: 'TO COMPLETE (company register number)',
    vat: 'TO COMPLETE (VAT number)',
    email: 'hello@example.com',
    // Data protection authority customers can complain to, and the law that applies
    authority: 'TO COMPLETE (data protection authority, e.g. CNIL in France)',
    law: 'TO COMPLETE (e.g. French law)',
  },
}

export const TIME_ZONE = site.timeZone

// Directions link: the one set above, or a Google Maps search for the address
export const mapsUrl =
  site.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${site.name} ${site.address}`)}`

// Default opening hours. 0 = Sunday ... 6 = Saturday. Once saved in /admin/reglages,
// the database values replace these (this list is the fallback).
export const hours: { day: string; slots: [string, string][] }[] = [
  { day: 'Dimanche', slots: [['12:00', '14:30'], ['18:30', '22:00']] },
  { day: 'Lundi', slots: [] },
  { day: 'Mardi', slots: [['18:30', '22:00']] },
  { day: 'Mercredi', slots: [['12:00', '14:30'], ['18:30', '22:00']] },
  { day: 'Jeudi', slots: [['12:00', '14:30'], ['18:30', '22:00']] },
  { day: 'Vendredi', slots: [['12:00', '14:30'], ['18:30', '23:00']] },
  { day: 'Samedi', slots: [['12:00', '14:30'], ['18:30', '23:00']] },
]

// Reviews shown on the homepage while live Google reviews are off. Only real reviews, copied
// with the customer's agreement. Empty = the reviews section is hidden.
export const reviews: { name: string; stars: number; text: string }[] = []
