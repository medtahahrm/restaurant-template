'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { CalendarDays } from 'lucide-react'

export default function ReservationsLink() {
  const [n, setN] = useState(0)

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const res = await fetch('/api/admin/reservations?count=1', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        if (alive) setN(data.pending ?? 0)
      } catch {
        // try again at the next refresh
      }
    }
    load()
    const t = setInterval(load, 15_000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [])

  return (
    <Link href="/admin/reservations" className="flex items-center gap-2 rounded-full bg-char px-4 py-2 text-sm font-medium text-white">
      <CalendarDays size={16} /> Réservations
      {n > 0 && <span className="rounded-full bg-tomato px-2 py-0.5 text-xs">{n}</span>}
    </Link>
  )
}