import HomePage from '@/components/HomePage'
import { getReviews } from '@/lib/google-reviews'
import { getLocale } from '@/lib/locale'

// Home page. The Google rating and reviews are read here, on the server (cached 12 hours)
export default async function Page() {
  return <HomePage reviewData={await getReviews(await getLocale())} />
}
