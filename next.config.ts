import type { NextConfig } from 'next'

const supabaseHost = (() => {
  try {
    return new URL(process.env.SUPABASE_URL ?? '').hostname
  } catch {
    return ''
  }
})()

// Browser security headers on every page
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' }, // no other site can show ours in a hidden frame (clickjacking)
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, // tracking links don't leak to other sites
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  // HTTPS only (sent by the live site; browsers ignore it on plain http://localhost)
  ...(process.env.NODE_ENV === 'production' ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }] : []),
]

const nextConfig: NextConfig = {
  poweredByHeader: false, // don't advertise the framework
  // Development only: lets a phone on the same Wi-Fi open the dev site (http://192.168.x.x:3000)
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*'],
  // Emails embed the logo and header photo read from public/images/email at send time
  outputFileTracingIncludes: {
    '/api/**/*': ['./public/images/email/*'],
  },
  images: {
    qualities: [75, 80], // the home photo uses 80
    remotePatterns: supabaseHost
      ? [{ protocol: 'https', hostname: supabaseHost, pathname: '/storage/v1/object/public/gallery/**' }]
      : [],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
  async redirects() {
    return [{ source: '/menu', destination: '/commander', permanent: false }]
  },
}

export default nextConfig