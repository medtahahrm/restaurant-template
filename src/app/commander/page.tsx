import OrderApp from '@/components/OrderApp'
import PageHero from '@/components/PageHero'
import { dict } from '@/lib/i18n'
import { galleryPhoto } from '@/lib/gallery-photo'
import { getLocale } from '@/lib/locale'
import { getMenu } from '@/lib/menu-db'
import { bestSellerIds } from '@/lib/bestsellers'
import { site } from '@/data/site'
import { onlinePaymentEnabled } from '@/lib/stripe'
import { pageMetadata, withSite } from '@/lib/seo'

export const dynamic = 'force-dynamic'
export async function generateMetadata() {
  const t = dict[await getLocale()]
  return pageMetadata('/commander', withSite(t.nav.orderTakeaway), t.order.sub)
}

export default async function Commander({ searchParams }: { searchParams: Promise<{ c?: string; payment?: string; cart?: string }> }) {
  const { c, payment, cart } = await searchParams
  const locale = await getLocale()
  const t = dict[locale].order
  const { categories, supplements } = await getMenu(locale)
  // Orders keep French names, so best-sellers are matched on those
  const popular = await bestSellerIds(categories.flatMap((c) => c.dishes.map((d) => ({ ...d, name: d.baseName }))))

  return (
    <main className="min-h-screen bg-[#0d0b0a]">
      <PageHero compact eyebrow={site.name} title={t.title} subtitle={t.sub} image={galleryPhoto('3')} />
      <OrderApp
        categories={categories}
        supplements={supplements}
        popular={popular}
        initialQuery={c ?? ''}
        onlinePayment={onlinePaymentEnabled()}
        paymentCancelled={payment === 'cancelled'}
        openCart={cart === 'open'}
      />
    </main>
  )
}