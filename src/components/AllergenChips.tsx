'use client'
import { useT } from '@/components/LocaleProvider'

export default function AllergenChips({ keys, tone }: { keys?: string[]; tone: 'dark' | 'light' }) {
  const t = useT()
  if (!keys || keys.length === 0) return null
  const names = t.order.allergens as Record<string, string>

  return (
    <p className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className={`text-xs font-semibold ${tone === 'dark' ? 'text-white/50' : 'text-char/50'}`}>{t.order.allergensLabel}</span>
      {keys.map((k) => (
        <span
          key={k}
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
            tone === 'dark' ? 'bg-amber-400/15 text-amber-300' : 'bg-amber-100 text-amber-900'
          }`}
        >
          {names[k] ?? k}
        </span>
      ))}
    </p>
  )
}