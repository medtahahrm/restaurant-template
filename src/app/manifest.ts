import type { MetadataRoute } from 'next'
import { site } from '@/data/site'

// Lets customers add the site to their phone's home screen: it then opens full-screen with the
// restaurant's icon, like an app (no app store involved)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name,
    short_name: site.name,
    description: site.tagline,
    start_url: '/?source=app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: site.appColors.background,
    theme_color: site.appColors.theme,
    categories: ['food', 'shopping'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // Long-press the app icon: straight to ordering or booking
    shortcuts: [
      { name: 'Commander', url: '/commander?source=app', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Réserver', url: '/reserver?source=app', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  }
}
