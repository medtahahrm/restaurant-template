import { useEffect, useSyncExternalStore } from 'react'

// Client-only hooks: import them from 'use client' components only

const noSubscribe = () => () => {}

// false during the server render and hydration, true afterwards.
// Use it to read browser-only values (localStorage, the visitor's clock) without a hydration mismatch.
export function useHydrated() {
  return useSyncExternalStore(noSubscribe, () => true, () => false)
}

// Runs an async loader once when mounted (and whenever `load` changes), then every `ms` if given
export function usePolling(load: () => unknown, ms?: number) {
  useEffect(() => {
    load()
    if (!ms) return
    const t = setInterval(load, ms)
    return () => clearInterval(t)
  }, [load, ms])
}
