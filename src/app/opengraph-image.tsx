import { ImageResponse } from 'next/og'
import { site } from '@/data/site'

// The picture shown when the site is shared (WhatsApp, Facebook, Google…), drawn from
// src/data/site.ts. Drop a real photo at src/app/opengraph-image.png and delete this file
// to use a photo instead.
export const alt = site.name
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const GOLD = '#e2a73b'
const TOMATO = '#c9331f'

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: `radial-gradient(circle at 15% 10%, ${TOMATO}55, transparent 55%), radial-gradient(circle at 90% 95%, ${GOLD}44, transparent 55%), ${site.appColors.background}`,
          color: '#fff',
          fontFamily: 'serif',
        }}
      >
        <div style={{ display: 'flex', width: 90, height: 4, background: GOLD, marginBottom: 40 }} />
        <div style={{ display: 'flex', fontSize: 92, fontWeight: 700, letterSpacing: -2, textAlign: 'center', padding: '0 60px' }}>
          {site.name}
        </div>
        <div style={{ display: 'flex', marginTop: 24, fontSize: 34, color: GOLD, letterSpacing: 6, textTransform: 'uppercase' }}>
          {site.tagline}
        </div>
        <div style={{ display: 'flex', marginTop: 56, fontSize: 26, color: 'rgba(255,255,255,.65)', fontFamily: 'sans-serif' }}>
          {site.url.replace(/^https?:\/\//, '')}
        </div>
      </div>
    ),
    size
  )
}
