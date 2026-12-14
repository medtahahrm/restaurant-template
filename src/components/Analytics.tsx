'use client'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

// Privacy-friendly visitor counting: no cookie, no identifier, nothing personal.
// Each page view sends only: which page, where the visitor came from (on their first page),
// the language shown and whether it's a phone, tablet or computer. Results: admin > Statistiques.

// Group private links (tracking, review) under one name: their token says nothing useful
const cleanPath = (p: string) =>
  p.replace(/^\/(suivi|avis)\/[^/]+.*/, '/$1').replace(/\/+$/, '') || '/'

const KNOWN: [RegExp, string][] = [
  [/(^|\.)google\./, 'google'],
  [/(^|\.)bing\.com$/, 'bing'],
  [/facebook\.com$|fb\.com$|fb\.me$/, 'facebook'],
  [/instagram\.com$/, 'instagram'],
  [/tripadvisor\./, 'tripadvisor'],
]

function sourceOf(): string {
  const params = new URLSearchParams(location.search)
  if (params.get('source') === 'app') return 'app' // opened from the installed app
  const utm = params.get('utm_source')
  if (utm) return utm.toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 40) || 'direct'
  if (!document.referrer) return 'direct'
  try {
    const host = new URL(document.referrer).hostname.replace(/^www\./, '')
    if (host === location.hostname) return 'internal'
    return KNOWN.find(([re]) => re.test(host))?.[1] ?? host.slice(0, 40)
  } catch {
    return 'direct'
  }
}

let first = true // the first page of this visit carries the source; later ones are "internal"

export default function Analytics() {
  const path = usePathname()

  useEffect(() => {
    if (path.startsWith('/admin') || path.startsWith('/rejoindre')) return // staff pages aren't visits
    const w = window.innerWidth
    const body = JSON.stringify({
      path: cleanPath(path),
      source: first ? sourceOf() : 'internal',
      lang: document.documentElement.lang || 'fr',
      device: w < 768 ? 'mobile' : w < 1100 ? 'tablet' : 'desktop',
    })
    first = false
    // sendBeacon survives the visitor leaving the page; fetch is the fallback
    if (!navigator.sendBeacon?.('/api/track', new Blob([body], { type: 'application/json' }))) {
      fetch('/api/track', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } }).catch(() => {})
    }
  }, [path])

  return null
}
