import type { MetadataRoute } from 'next'
import { LOCALES } from '@/lib/i18n'
import { site } from '@/data/site'

// Every public page, with the address of each language version (?lang=xx) so search engines
// show people the page in their own language
export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/commander', '/reserver', '/galerie', '/contact'].map((path) => ({
    url: `${site.url}${path}`,
    lastModified: '2026-11-25',
    alternates: {
      languages: Object.fromEntries(LOCALES.map((l) => [l, `${site.url}${path || '/'}?lang=${l}`])),
    },
  }))
}
