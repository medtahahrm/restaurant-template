// Live Google rating and recent reviews of the restaurant, for the homepage.
// Uses Google's Places API (needs GOOGLE_PLACES_API_KEY in .env.local). Asked at most twice a day,
// so it stays far inside Google's free monthly allowance. Without a key, or if Google doesn't
// answer, the site shows the fixed rating and reviews from src/data/site.ts instead.
import { site, reviews as fixedReviews } from '@/data/site'

export type Review = {
  name: string
  stars: number
  text: string
  lang?: string // language the customer wrote in
  when?: string // "il y a 2 semaines", in the visitor's language
  authorUrl?: string
}
export type ReviewData = { rating: number; count: number; reviews: Review[]; googleUrl?: string; live: boolean }

const TTL = 12 * 60 * 60 * 1000
const cache = new Map<string, { at: number; data: ReviewData }>()
let placeId: string | null = process.env.GOOGLE_PLACE_ID ?? null

const fallback = (): ReviewData => ({ rating: site.rating, count: site.reviewCount, reviews: fixedReviews, live: false })

// Google's language code for each site language (no Luxembourgish: French)
const GOOGLE_LANG: Record<string, string> = { lb: 'fr', zh: 'zh-CN', pt: 'pt-PT' }

async function findPlaceId(key: string) {
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'places.id' },
    body: JSON.stringify({ textQuery: `${site.name} ${site.googleSearch}`.trim() }),
  })
  if (!res.ok) throw new Error(`Places search ${res.status}`)
  const data = (await res.json()) as { places?: { id: string }[] }
  return data.places?.[0]?.id ?? null
}

type GoogleReview = {
  rating: number
  relativePublishTimeDescription?: string
  originalText?: { text: string; languageCode?: string }
  text?: { text: string; languageCode?: string }
  authorAttribution?: { displayName?: string; uri?: string }
}

export async function getReviews(locale: string): Promise<ReviewData> {
  const key = process.env.GOOGLE_PLACES_API_KEY
  if (!key) return fallback()

  const hit = cache.get(locale)
  if (hit && Date.now() - hit.at < TTL) return hit.data

  try {
    placeId ??= await findPlaceId(key)
    if (!placeId) throw new Error('restaurant not found on Google')
    const lang = GOOGLE_LANG[locale] ?? locale
    const res = await fetch(`https://places.googleapis.com/v1/places/${placeId}?languageCode=${lang}`, {
      headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'rating,userRatingCount,reviews,googleMapsUri' },
    })
    if (!res.ok) throw new Error(`Places details ${res.status}`)
    const p = (await res.json()) as { rating?: number; userRatingCount?: number; reviews?: GoogleReview[]; googleMapsUri?: string }

    // Happy customers who wrote something, in the words they wrote (not machine-translated)
    const good = (p.reviews ?? [])
      .filter((r) => r.rating >= 4 && (r.originalText?.text ?? r.text?.text)?.trim())
      .slice(0, 3)
      .map((r) => ({
        name: r.authorAttribution?.displayName ?? 'Google',
        stars: r.rating,
        text: (r.originalText?.text ?? r.text?.text ?? '').trim(),
        lang: r.originalText?.languageCode ?? r.text?.languageCode,
        when: r.relativePublishTimeDescription,
        authorUrl: r.authorAttribution?.uri,
      }))

    const data: ReviewData = {
      rating: p.rating ? Math.round(p.rating * 10) / 10 : site.rating,
      count: p.userRatingCount ?? site.reviewCount,
      reviews: good.length >= 2 ? good : fixedReviews,
      googleUrl: p.googleMapsUri,
      live: true,
    }
    cache.set(locale, { at: Date.now(), data })
    return data
  } catch (e) {
    console.error('Google reviews:', e instanceof Error ? e.message : e)
    // Try again in an hour rather than at every page view
    const data = hit?.data ?? fallback()
    cache.set(locale, { at: Date.now() - TTL + 60 * 60 * 1000, data })
    return data
  }
}
