'use client'
import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { usePolling } from '@/lib/hooks'
import { CalendarX, Clock, Megaphone, Pause, Plus, Timer, Trash2 } from 'lucide-react'
import { DAY_NAMES, WEEK_ORDER, type Closure, type Settings, type Slot } from '@/lib/settings-shared'
import { TIME_ZONE } from '@/data/site'

const BUSY = [0, 10, 20, 30, 45, 60]
const card = 'rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5 md:p-6'
const field =
  'w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base text-stone-900 outline-none focus:border-tomato'
const timeField = 'rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base outline-none focus:border-tomato'
const btn = 'rounded-full px-5 py-3 text-sm font-bold disabled:opacity-50'

export default function AdminSettings() {
  const router = useRouter()
  const [s, setS] = useState<Settings | null>(null)
  const [hours, setHours] = useState<Slot[][]>([])
  const [closures, setClosures] = useState<Closure[]>([])
  const [bannerOn, setBannerOn] = useState(false)
  const [bannerText, setBannerText] = useState('')
  const [pauseMsg, setPauseMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<{ msg: string; error: boolean } | null>(null)

  const flash = (msg: string, error = false) => {
    setToast({ msg, error })
    setTimeout(() => setToast(null), 3000)
  }

  const apply = useCallback((x: Settings) => {
    setS(x)
    setHours(x.weekHours.map((d) => d.map((sl) => [sl[0], sl[1]] as Slot)))
    setClosures(x.closures.map((c) => ({ ...c })))
    setBannerOn(x.bannerVisible)
    setBannerText(x.bannerText)
    setPauseMsg(x.pauseMessage)
  }, [])

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/settings', { cache: 'no-store' })
    if (res.status === 401) return router.refresh()
    if (!res.ok) return flash('Impossible de charger les réglages.', true)
    apply((await res.json()).settings)
  }, [router, apply])

  usePolling(load)

  // Saves one part of the settings; the other drafts on the page are left untouched
  const save = async (patch: object, ok: string) => {
    setBusy(true)
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) return flash(data.error ?? 'Erreur.', true)
      setS(data.settings)
      flash(ok)
    } catch {
      flash('Connexion impossible.', true)
    } finally {
      setBusy(false)
    }
  }

  /* hours editing */
  const setTime = (d: number, i: number, k: 0 | 1, v: string) =>
    setHours((h) =>
      h.map((day, di) =>
        di !== d ? day : day.map((sl, si) => (si !== i ? sl : ((k === 0 ? [v, sl[1]] : [sl[0], v]) as Slot)))
      )
    )
  const addSlot = (d: number) =>
    setHours((h) => h.map((day, di) => (di !== d ? day : [...day, ['12:00', '14:00'] as Slot])))
  const removeSlot = (d: number, i: number) =>
    setHours((h) => h.map((day, di) => (di !== d ? day : day.filter((_, si) => si !== i))))

  const saveHours = () => {
    for (const d of WEEK_ORDER) {
      for (const sl of hours[d]) {
        if (!(sl[0] < sl[1])) return flash(`${DAY_NAMES[d]} : l’heure de fin doit être après le début.`, true)
      }
    }
    save({ weekHours: hours }, 'Horaires enregistrés ✓')
  }

  /* closures editing */
  const addClosure = () => {
    const t = new Date().toLocaleDateString('en-CA', { timeZone: TIME_ZONE })
    setClosures((c) => [...c, { from: t, to: t, reason: '' }])
  }
  const upClosure = (i: number, patch: Partial<Closure>) =>
    setClosures((c) => c.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  const saveClosures = () => {
    for (const c of closures) {
      if (!c.from || !c.to || c.from > c.to) return flash('Vérifiez les dates : la fin doit être après le début.', true)
    }
    save({ closures }, 'Fermetures enregistrées ✓')
  }

  if (!s) return <p className="px-4 pt-10 text-center text-stone-500">Chargement…</p>

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 pb-28 pt-6 md:pb-10">
      <h1 className="font-display text-3xl font-bold">Réglages</h1>

      {/* ORDERS */}
      <section className={card}>
        <h2 className="flex items-center gap-2 text-lg font-bold"><Pause size={20} className="text-tomato" /> Commandes en ligne</h2>
        <button
          disabled={busy}
          onClick={() =>
            save(
              { ordersPaused: !s.ordersPaused, pauseMessage: pauseMsg },
              s.ordersPaused ? 'Commandes réactivées ✓' : 'Commandes suspendues ✓'
            )
          }
          className={`mt-4 flex w-full items-center justify-between gap-3 rounded-2xl px-5 py-5 text-left text-lg font-bold text-white disabled:opacity-60 ${
            s.ordersPaused ? 'bg-red-600' : 'bg-green-600'
          }`}
        >
          <span>{s.ordersPaused ? 'Commandes SUSPENDUES' : 'Commandes ouvertes'}</span>
          <span className="rounded-full bg-white/20 px-4 py-1.5 text-sm">{s.ordersPaused ? 'Réactiver' : 'Suspendre'}</span>
        </button>
        <label className="mt-4 block text-sm font-medium">Message affiché aux clients (facultatif)</label>
        <input
          className={`${field} mt-1`}
          maxLength={200}
          value={pauseMsg}
          onChange={(e) => setPauseMsg(e.target.value)}
          placeholder="Ex : Forte affluence, reprise des commandes à 20h."
        />
        <button
          disabled={busy}
          onClick={() => save({ pauseMessage: pauseMsg }, 'Message enregistré ✓')}
          className={`${btn} mt-3 bg-stone-900 text-white`}
        >
          Enregistrer le message
        </button>

        <div className="mt-7 border-t border-stone-100 pt-5">
          <h3 className="flex items-center gap-2 font-bold"><Timer size={18} className="text-tomato" /> Mode occupé</h3>
          <p className="mt-1 text-sm text-stone-600">
            Ajoute du temps avant le premier retrait possible. Les clients ne peuvent plus choisir les créneaux trop proches.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {BUSY.map((n) => (
              <button
                key={n}
                disabled={busy}
                onClick={() => save({ busyExtraMinutes: n }, n ? `Mode occupé : +${n} min ✓` : 'Mode occupé désactivé ✓')}
                className={`${btn} ${s.busyExtraMinutes === n ? 'bg-tomato text-white' : 'bg-stone-100 text-stone-800'}`}
              >
                {n === 0 ? 'Normal' : `+${n} min`}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* BANNER */}
      <section className={card}>
        <h2 className="flex items-center gap-2 text-lg font-bold"><Megaphone size={20} className="text-tomato" /> Bannière d’annonce</h2>
        <p className="mt-1 text-sm text-stone-600">Un message visible en haut de tout le site (plat du jour, événement, terrasse ouverte…).</p>
        <button
          type="button"
          role="switch"
          aria-checked={bannerOn}
          onClick={() => setBannerOn(!bannerOn)}
          className="mt-4 flex w-full items-center justify-between rounded-xl border border-stone-300 px-4 py-3.5 text-left"
        >
          <span className="font-medium">Afficher la bannière</span>
          <span className={`relative h-7 w-12 rounded-full transition ${bannerOn ? 'bg-green-600' : 'bg-stone-300'}`}>
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white transition-all ${bannerOn ? 'left-[22px]' : 'left-0.5'}`} />
          </span>
        </button>
        <input
          className={`${field} mt-3`}
          maxLength={120}
          value={bannerText}
          onChange={(e) => setBannerText(e.target.value)}
          placeholder="Ex : Plat du jour : lasagnes maison, 14 €"
        />
        <button
          disabled={busy}
          onClick={() => save({ bannerVisible: bannerOn, bannerText }, 'Bannière enregistrée ✓')}
          className={`${btn} mt-3 bg-stone-900 text-white`}
        >
          Enregistrer
        </button>
      </section>

      {/* HOURS */}
      <section className={card}>
        <h2 className="flex items-center gap-2 text-lg font-bold"><Clock size={20} className="text-tomato" /> Horaires d’ouverture</h2>
        <p className="mt-1 text-sm text-stone-600">
          Ces horaires décident des créneaux de commande et de réservation, et s’affichent sur le site.
        </p>
        <ul className="mt-3 divide-y divide-stone-100">
          {WEEK_ORDER.map((d) => (
            <li key={d} className="py-4">
              <div className="flex items-center justify-between gap-3">
                <p className="font-bold">{DAY_NAMES[d]}</p>
                <button onClick={() => addSlot(d)} className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-3 py-2 text-xs font-bold">
                  <Plus size={14} /> {hours[d]?.length ? 'Ajouter une plage' : 'Ouvrir'}
                </button>
              </div>
              {!hours[d]?.length ? (
                <p className="mt-2 text-sm font-semibold text-stone-500">Fermé</p>
              ) : (
                hours[d].map((sl, i) => (
                  <div key={i} className="mt-2 flex items-center gap-2">
                    <input type="time" value={sl[0]} onChange={(e) => setTime(d, i, 0, e.target.value)} className={timeField} />
                    <span className="text-stone-500">à</span>
                    <input type="time" value={sl[1]} onChange={(e) => setTime(d, i, 1, e.target.value)} className={timeField} />
                    <button onClick={() => removeSlot(d, i)} aria-label="Supprimer cette plage" className="flex h-10 w-10 items-center justify-center text-stone-500 active:text-tomato">
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))
              )}
            </li>
          ))}
        </ul>
        <button disabled={busy} onClick={saveHours} className={`${btn} mt-2 w-full bg-tomato py-4 text-white`}>
          Enregistrer les horaires
        </button>
      </section>

      {/* CLOSURES */}
      <section className={card}>
        <h2 className="flex items-center gap-2 text-lg font-bold"><CalendarX size={20} className="text-tomato" /> Fermetures exceptionnelles</h2>
        <p className="mt-1 text-sm text-stone-600">
          Jours fériés, vacances, travaux. Le restaurant apparaît fermé et aucune commande ni réservation n’est possible ces jours-là.
        </p>
        {closures.length === 0 && <p className="mt-4 text-sm text-stone-500">Aucune fermeture prévue.</p>}
        <ul className="mt-3 space-y-3">
          {closures.map((c, i) => (
            <li key={i} className="rounded-2xl border border-stone-200 p-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-stone-600">
                  Du
                  <input type="date" value={c.from} onChange={(e) => upClosure(i, { from: e.target.value })} className={`${timeField} mt-1 w-full`} />
                </label>
                <label className="text-xs font-semibold text-stone-600">
                  Au (inclus)
                  <input type="date" value={c.to} onChange={(e) => upClosure(i, { to: e.target.value })} className={`${timeField} mt-1 w-full`} />
                </label>
              </div>
              <input
                className={`${field} mt-3`}
                maxLength={80}
                value={c.reason}
                onChange={(e) => upClosure(i, { reason: e.target.value })}
                placeholder="Raison (ex : Noël, vacances annuelles)"
              />
              <button onClick={() => setClosures((x) => x.filter((_, k) => k !== i))} className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-tomato">
                <Trash2 size={16} /> Supprimer
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={addClosure} className={`${btn} bg-stone-100 text-stone-800`}>
            <span className="inline-flex items-center gap-1"><Plus size={16} /> Ajouter une fermeture</span>
          </button>
          <button disabled={busy} onClick={saveClosures} className={`${btn} bg-tomato text-white`}>
            Enregistrer les fermetures
          </button>
        </div>
      </section>

      {toast && (
        <div
          role="status"
          className={`fixed inset-x-4 top-20 z-[90] rounded-2xl px-5 py-4 text-center font-semibold text-white shadow-xl md:left-1/2 md:right-auto md:w-96 md:-translate-x-1/2 ${
            toast.error ? 'bg-tomato' : 'bg-green-600'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  )
}