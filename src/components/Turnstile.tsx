'use client'
import { useEffect, useRef } from 'react'

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''
export const TURNSTILE_ON = SITE_KEY !== ''
const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

type Api = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string
  reset: (id?: string) => void
  remove: (id?: string) => void
}
const api = () => (window as unknown as { turnstile?: Api }).turnstile

// A token works once: raise resetKey after a failed send to get a new one
export default function Turnstile({
  onToken,
  resetKey = 0,
  theme = 'light',
}: {
  onToken: (token: string) => void
  resetKey?: number
  theme?: 'light' | 'dark'
}) {
  const box = useRef<HTMLDivElement>(null)
  const widget = useRef<string | null>(null)
  const callback = useRef(onToken)

  useEffect(() => {
    callback.current = onToken
  }, [onToken])

  useEffect(() => {
    if (!TURNSTILE_ON) return
    let stopped = false

    const mount = () => {
      const ts = api()
      if (stopped || !ts || !box.current || widget.current) return
      widget.current = ts.render(box.current, {
        sitekey: SITE_KEY,
        theme,
        callback: (token: string) => callback.current(token),
        'expired-callback': () => callback.current(''),
        'error-callback': () => callback.current(''),
      })
    }

    if (!document.querySelector('script[data-turnstile]')) {
      const s = document.createElement('script')
      s.src = SRC
      s.async = true
      s.defer = true
      s.dataset.turnstile = '1'
      document.head.appendChild(s)
    }

    const poll = setInterval(() => {
      if (api()) {
        clearInterval(poll)
        mount()
      }
    }, 150)

    return () => {
      stopped = true
      clearInterval(poll)
      const ts = api()
      if (widget.current && ts) ts.remove(widget.current)
      widget.current = null
    }
  }, [theme])

  useEffect(() => {
    const ts = api()
    if (resetKey > 0 && widget.current && ts) ts.reset(widget.current)
  }, [resetKey])

  if (!TURNSTILE_ON) return null
  return <div ref={box} className="min-h-[65px]" />
}