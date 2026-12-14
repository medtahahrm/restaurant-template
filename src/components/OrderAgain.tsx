'use client'
import { useRouter } from 'next/navigation'
import { RotateCcw } from 'lucide-react'
import type { Dish, Supplement } from '@/lib/menu-db'

type Line = { dish: Dish; extras: Supplement[]; note: string; qty: number }

// "Order again": puts the same dishes back in the cart (with today's prices) and opens it.
// Dishes no longer on the menu were already left out by the page; `missing` says how many.
export default function OrderAgain({ lines, missing, label, partial }: { lines: Line[]; missing: number; label: string; partial: string }) {
  const router = useRouter()
  if (lines.length === 0) return null

  const go = () => {
    try {
      localStorage.setItem('resto-cart-v1', JSON.stringify(lines.map((l, i) => ({ ...l, id: i + 1 }))))
    } catch {}
    router.push('/commander?cart=open')
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={go}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-tomato px-6 py-4 font-semibold text-white transition active:opacity-80 md:hover:bg-gold md:hover:text-[#14110f]"
      >
        <RotateCcw size={18} /> {label}
      </button>
      {missing > 0 && <p className="text-center text-xs text-white/50">{partial}</p>}
    </div>
  )
}
