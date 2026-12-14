'use client'
import { useCallback, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Check } from 'lucide-react'
import { ALLERGENS } from '@/lib/allergens'
import { usePolling } from '@/lib/hooks'

type Cat = { id: string; title: string }
type Dish = { id: string; category_id: string; name: string; description: string | null; allergens: string[] | null }

const chip = 'rounded-full px-3 py-2 text-sm font-semibold transition active:scale-95 disabled:opacity-50'

// Fast allergen entry: one tap per allergen, saved at once. A category row applies to every dish in it.
export default function AdminAllergens() {
  const router = useRouter()
  const [cats, setCats] = useState<Cat[] | null>(null)
  const [dishes, setDishes] = useState<Dish[]>([])
  const [pickedCat, setCatId] = useState('')
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<{ msg: string; error: boolean } | null>(null)

  const flash = (msg: string, error = false) => {
    setToast({ msg, error })
    setTimeout(() => setToast(null), 2500)
  }

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/menu', { cache: 'no-store' })
    if (res.status === 401) return router.refresh()
    if (!res.ok) return flash('Impossible de charger le menu.', true)
    const out = await res.json()
    setCats(out.categories)
    setDishes(out.dishes)
  }, [router])
  usePolling(load)

  const send = async (payload: object) => {
    const res = await fetch('/api/admin/menu', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (res.status === 401) router.refresh()
    return res.ok
  }

  // One dish: change shown at once, put back if the save fails
  const toggleDish = async (d: Dish, key: string) => {
    const before = d.allergens ?? []
    const next = before.includes(key) ? before.filter((k) => k !== key) : [...before, key]
    setDishes((ds) => ds.map((x) => (x.id === d.id ? { ...x, allergens: next } : x)))
    if (!(await send({ op: 'dish.allergens', id: d.id, allergens: next }))) {
      setDishes((ds) => ds.map((x) => (x.id === d.id ? { ...x, allergens: before } : x)))
      flash("Pas enregistré, réessayez.", true)
    }
  }

  const catId = cats?.some((c) => c.id === pickedCat) ? pickedCat : (cats?.[0]?.id ?? '')
  const list = dishes.filter((d) => d.category_id === catId)
  const done = dishes.filter((d) => d.allergens?.length).length

  // Whole category: adds the allergen to all its dishes, or removes it if they all have it
  const toggleCategory = async (key: string, label: string) => {
    const on = !list.every((d) => d.allergens?.includes(key))
    setBusy(true)
    const ok = await send({ op: 'category.allergen', id: catId, key, on })
    setBusy(false)
    if (!ok) return flash("Pas enregistré, réessayez.", true)
    flash(on ? `${label} ajouté à toute la catégorie ✓` : `${label} retiré de toute la catégorie ✓`)
    await load()
  }

  if (!cats) return <p className="px-4 pt-10 text-center text-stone-500">Chargement…</p>

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28 pt-6 md:pb-10">
      <Link href="/admin/menu" className="inline-flex items-center gap-1 text-sm font-semibold text-stone-600">
        <ArrowLeft size={16} /> Menu
      </Link>
      <h1 className="mt-2 font-display text-3xl font-bold">Allergènes</h1>
      <p className="mt-1 text-sm text-stone-600">
        Touchez un allergène pour l’ajouter ou le retirer : c’est enregistré tout de suite et visible par les clients.
      </p>

      <div className="mt-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        <div className="flex items-center justify-between text-sm font-bold">
          <span>Plats renseignés</span>
          <span className={done === dishes.length ? 'text-green-700' : 'text-amber-800'}>
            {done} / {dishes.length}
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100">
          <div className="h-full rounded-full bg-green-600 transition-all" style={{ width: `${dishes.length ? (done / dishes.length) * 100 : 0}%` }} />
        </div>
      </div>

      <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4">
        {cats.map((c) => {
          const inCat = dishes.filter((d) => d.category_id === c.id)
          const complete = inCat.length > 0 && inCat.every((d) => d.allergens?.length)
          return (
            <button
              key={c.id}
              onClick={() => setCatId(c.id)}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold ${
                c.id === catId ? 'bg-tomato text-white' : 'bg-white ring-1 ring-black/10'
              }`}
            >
              {complete && <Check size={15} />}
              {c.title}
            </button>
          )
        })}
      </div>

      {list.length > 0 && (
        <section className="mt-4 rounded-2xl bg-stone-900 p-4 text-white">
          <h2 className="font-bold">Pour toute la catégorie</h2>
          <p className="mt-0.5 text-xs text-white/60">Ex : touchez « Gluten » et « Lait » pour toutes les pizzas d’un coup.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {ALLERGENS.map((a) => {
              const count = list.filter((d) => d.allergens?.includes(a.key)).length
              const all = count === list.length
              return (
                <button
                  key={a.key}
                  disabled={busy}
                  onClick={() => toggleCategory(a.key, a.label)}
                  className={`${chip} ${all ? 'bg-amber-400 text-stone-900' : count ? 'bg-amber-400/30 text-amber-100' : 'bg-white/10 text-white/80'}`}
                >
                  {a.label}
                  {count > 0 && !all && <span className="ml-1 text-xs">({count})</span>}
                </button>
              )
            })}
          </div>
        </section>
      )}

      <ul className="mt-4 space-y-3">
        {list.length === 0 && <li className="py-8 text-center text-stone-500">Aucun plat dans cette catégorie.</li>}
        {list.map((d) => (
          <li key={d.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold">{d.name}</p>
                {d.description && <p className="text-sm text-stone-500">{d.description}</p>}
              </div>
              {d.allergens?.length ? (
                <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-800">✓</span>
              ) : (
                <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">À remplir</span>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {ALLERGENS.map((a) => {
                const on = !!d.allergens?.includes(a.key)
                return (
                  <button
                    key={a.key}
                    onClick={() => toggleDish(d, a.key)}
                    aria-pressed={on}
                    className={`${chip} ${on ? 'bg-amber-400 text-stone-900' : 'bg-stone-100 text-stone-600'}`}
                  >
                    {a.label}
                  </button>
                )
              })}
            </div>
          </li>
        ))}
      </ul>

      {toast && (
        <div
          role="status"
          className={`fixed inset-x-4 bottom-24 z-50 mx-auto max-w-sm rounded-2xl px-5 py-4 text-center text-sm font-bold text-white shadow-2xl md:bottom-6 ${
            toast.error ? 'bg-red-700' : 'bg-stone-900'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  )
}
