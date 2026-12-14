import { site } from '@/data/site'
import { DEFAULT_SETTINGS, type Slot } from '@/lib/settings-shared'

const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// What Google reads about the restaurant (schema.org). Everything comes from src/data/site.ts.
export function restaurantJsonLd(weekHours: Slot[][] = DEFAULT_SETTINGS.weekHours) {
  const a = site.addressParts
  const sameAs = [site.facebook, site.instagram].filter(Boolean)
  return {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: site.name,
    url: site.url,
    telephone: site.phone,
    ...(sameAs.length ? { sameAs } : {}),
    servesCuisine: site.cuisine,
    priceRange: site.priceRange,
    address: {
      '@type': 'PostalAddress',
      streetAddress: a.street,
      postalCode: a.postalCode,
      addressLocality: a.city,
      addressCountry: a.country,
    },
    // Only real numbers: left out while the rating is 0
    ...(site.rating > 0 && site.reviewCount > 0
      ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: site.rating, reviewCount: site.reviewCount } }
      : {}),
    openingHoursSpecification: weekHours.flatMap((slots, i) =>
      slots.map(([opens, closes]) => ({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: days[i],
        opens,
        closes,
      }))
    ),
  }
}
