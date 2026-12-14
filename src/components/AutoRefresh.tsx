'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

// Keeps the tracking page up to date by itself. Every few seconds it asks for the status only
// (a few bytes); the page is redrawn just when it changed. Paused while the phone screen is off
// or the tab is in the background, and checked again as soon as the customer comes back.
export default function AutoRefresh({ token, status, seconds = 4 }: { token: string; status: string; seconds?: number }) {
  const router = useRouter()

  useEffect(() => {
    let busy = false
    const check = async () => {
      if (busy || document.visibilityState !== 'visible') return
      busy = true
      try {
        const res = await fetch(`/api/suivi/${token}`, { cache: 'no-store' })
        if (res.ok) {
          const data = (await res.json()) as { status?: string }
          if (data.status && data.status !== status) router.refresh()
        }
      } catch {
        // offline for a moment: try again on the next tick
      } finally {
        busy = false
      }
    }
    const timer = setInterval(check, seconds * 1000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [router, token, status, seconds])

  return null
}
