'use client'
import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { usePolling } from '@/lib/hooks'
import { isGiftCode } from '@/lib/promo-shared'
import { AnimatePresence, motion } from 'framer-motion'
import { Pencil, Plus, X } from 'lucide-react'
import { money } from '@/lib/format'
import { TIME_ZONE } from '@/data/site'

type Promo = {
  id: string
  code: string
  kind: 'percent' | 'amount'
  value: number
  min_order_cents: number
  valid_from: string | null
  valid_until: string | null
  max_uses: number | null
  uses: number
  active: boolean
}
type Form = {
  code: string
  kind: 'percent' | 'amount'
  value: string
  min: string
  from: string
  until: string
  max: string
  active: boolean
}

const field = 'w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base text-stone-900 outline-none focus:border-tomato'
const label = 'mb-1 block text-sm font-bold'
const todayLux = () => new Date().toLocaleDateString('en-CA', { timeZone: TIME_ZONE })
const toCents = (s: string) => {
  const n = Number(s.replace(',', '.').replace(/\s/g, ''))
  return s.trim() && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null
}
const fromCents = (c: number) => String(c / 100).replace('.', ',')
const fr = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`
const describe = (p: Promo) => (p.kind === 'percent' ? `−${p.value} %` : `−${money(p.value / 100)}`)

function statusOf(p: Promo, today: string) {
  if (!p.active) return { label: 'Désactivé', cls: 'bg-stone-200 text-stone-700' }
  if (p.valid_until && today > p.valid_until) return { label: 'Expiré', cls: 'bg-red-100 text-red-800' }
  if (p.valid_from && today < p.valid_from) return { label: 'Pas encore valable', cls: 'bg-amber-100 text-amber-900' }
  if (p.max_uses !== null && p.uses >= p.max_uses) return { label: 'Épuisé', cls: 'bg-red-100 text-red-800' }
  return { label: 'Actif', cls: 'bg-green-100 text-green-800' }
}

function PromoSheet({
  promo,
  busy,
  onClose,
  onSave,
  onDelete,
}: {
  promo?: Promo
  busy: boolean
  onClose: () => void
  onSave: (payload: object) => void
  onDelete?: () => void
}) {
  const [f, setF] = useState<Form>(() =>
    promo
      ? {
          code: promo.code,
          kind: promo.kind,
          value: promo.kind === 'percent' ? String(promo.value) : fromCents(promo.value),
          min: promo.min_order_cents ? fromCents(promo.min_order_cents) : '',
          from: promo.valid_from ?? '',
          until: promo.valid_until ?? '',
          max: promo.max_uses ? String(promo.max_uses) : '',
          active: promo.active,
        }
      : { code: '', kind: 'percent', value: '10', min: '', from: '', until: '', max: '', active: true }
  )
  const [err, setErr] = useState('')
  const [confirm, setConfirm] = useState(false)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const code = f.code.trim().toUpperCase().replace(/\s+/g, '')
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return setErr('Le code doit avoir 3 à 30 lettres, chiffres ou tirets (sans accents).')

    const value = f.kind === 'percent' ? (Number.isInteger(Number(f.value)) ? Number(f.value) : 0) : (toCents(f.value) ?? 0)
    if (f.kind === 'percent' ? value < 1 || value > 100 : value < 1) {
      return setErr(f.kind === 'percent' ? 'Le pourcentage doit être un nombre entier entre 1 et 100.' : 'Entrez un montant valide, par exemple 5,00.')
    }
    const min = f.min.trim() ? toCents(f.min) : 0
    if (min === null) return setErr('Montant minimum invalide.')
    if (f.from && f.until && f.from > f.until) return setErr('La date de fin doit être après le début.')
    const max = f.max.trim() ? Number(f.max) : null
    if (max !== null && (!Number.isInteger(max) || max < 1)) return setErr("Nombre d'utilisations invalide.")

    setErr('')
    onSave({
      op: 'save',
      id: promo?.id,
      code,
      kind: f.kind,
      value,
      min_order_cents: min,
      valid_from: f.from || null,
      valid_until: f.until || null,
      max_uses: max,
      active: f.active,
    })
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 md:items-center md:p-6"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'tween', duration: 0.25 }}
        className="flex max-h-[92svh] w-full max-w-lg flex-col rounded-t-3xl bg-white md:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-stone-200 p-5">
          <h3 className="font-display text-2xl font-bold">{promo ? 'Modifier le code' : 'Nouveau code promo'}</h3>
          <button onClick={onClose} aria-label="Fermer" className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-100"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="space-y-4 overflow-y-auto p-5">
          <div>
            <label className={label}>Code (ce que le client tape)</label>
            <input className={`${field} uppercase`} value={f.code} onChange={(e) => set('code', e.target.value)} placeholder="BIENVENUE10" maxLength={30} />
          </div>
          <div>
            <span className={label}>Type de réduction</span>
            <div className="grid grid-cols-2 gap-2">
              {([['percent', 'Pourcentage'], ['amount', 'Montant fixe']] as const).map(([k, t]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={f.kind === k}
                  onClick={() => set('kind', k)}
                  className={`rounded-xl px-4 py-3 text-sm font-bold ${f.kind === k ? 'bg-tomato text-white' : 'bg-stone-100'}`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={label}>{f.kind === 'percent' ? 'Pourcentage (%)' : 'Montant (€)'}</label>
            <input className={field} inputMode="decimal" value={f.value} onChange={(e) => set('value', e.target.value)} placeholder={f.kind === 'percent' ? '10' : '5,00'} />
          </div>
          <div>
            <label className={label}>Commande minimum (€, facultatif)</label>
            <input className={field} inputMode="decimal" value={f.min} onChange={(e) => set('min', e.target.value)} placeholder="15,00" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={label}>Valable du</label>
              <input type="date" className={field} value={f.from} onChange={(e) => set('from', e.target.value)} />
            </div>
            <div>
              <label className={label}>jusqu’au (inclus)</label>
              <input type="date" className={field} value={f.until} onChange={(e) => set('until', e.target.value)} />
            </div>
          </div>
          <div>
            <label className={label}>Nombre d’utilisations maximum (vide = illimité)</label>
            <input className={field} inputMode="numeric" value={f.max} onChange={(e) => set('max', e.target.value)} placeholder="50" />
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={f.active}
            onClick={() => set('active', !f.active)}
            className="flex w-full items-center justify-between rounded-xl border border-stone-300 px-4 py-3.5 text-left"
          >
            <span className="font-semibold">Code actif</span>
            <span className={`relative h-7 w-12 rounded-full transition ${f.active ? 'bg-green-600' : 'bg-stone-300'}`}>
              <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white transition-all ${f.active ? 'left-[22px]' : 'left-0.5'}`} />
            </span>
          </button>

          {err && <p role="alert" className="text-sm font-semibold text-red-700">{err}</p>}
          <button disabled={busy} className="w-full rounded-full bg-tomato px-6 py-4 font-bold text-white disabled:opacity-60">
            {busy ? 'Enregistrement…' : 'Enregistrer'}
          </button>

          {onDelete &&
            (confirm ? (
              <div className="space-y-2 rounded-2xl bg-red-50 p-4">
                <p className="text-sm font-semibold text-red-800">Supprimer ce code ? Les commandes déjà passées gardent leur réduction.</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setConfirm(false)} className="rounded-full border border-stone-300 bg-white px-4 py-3 text-sm font-bold">Annuler</button>
                  <button type="button" onClick={onDelete} className="rounded-full bg-red-600 px-4 py-3 text-sm font-bold text-white">Supprimer</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirm(true)} className="w-full rounded-full border border-tomato px-6 py-3.5 font-bold text-tomato">
                Supprimer ce code
              </button>
            ))}
        </form>
      </motion.div>
    </motion.div>
  )
}

export default function AdminPromos() {
  const router = useRouter()
  const [promos, setPromos] = useState<Promo[] | null>(null)
  const [sheet, setSheet] = useState<{ promo?: Promo } | null>(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<{ msg: string; error: boolean } | null>(null)

  const flash = (msg: string, error = false) => {
    setToast({ msg, error })
    setTimeout(() => setToast(null), 3500)
  }

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/promos', { cache: 'no-store' })
    if (res.status === 401) return router.refresh()
    const out = await res.json().catch(() => ({}))
    if (!res.ok) return flash(out.error ?? 'Impossible de charger les codes.', true)
    // Gift vouchers have their own page (/admin/bons-cadeaux)
    setPromos((out.promos as Promo[]).filter((p) => !isGiftCode(p.code)))
  }, [router])

  usePolling(load)

  const run = async (payload: object, ok: string) => {
    setBusy(true)
    try {
      const res = await fetch('/api/admin/promos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const out = await res.json().catch(() => ({}))
      if (!res.ok) {
        flash(out.error ?? 'Erreur.', true)
        return false
      }
      await load()
      flash(ok)
      return true
    } catch {
      flash('Connexion impossible.', true)
      return false
    } finally {
      setBusy(false)
    }
  }

  const today = todayLux()

  return (
    <div className="mx-auto max-w-3xl px-4 pb-40 pt-6">
      <h1 className="font-display text-3xl font-bold">Codes promo</h1>
      <p className="mt-1 text-sm text-stone-600">
        Le client tape le code dans son panier. Exemples : BIENVENUE10 (−10 %), FLYER5 (−5 € dès 20 € de commande).
      </p>

      {!promos ? (
        <p className="mt-10 text-center text-stone-500">Chargement…</p>
      ) : promos.length === 0 ? (
        <p className="mt-10 rounded-3xl bg-white p-8 text-center text-stone-500 shadow-sm">Aucun code promo pour le moment.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {promos.map((p) => {
            const st = statusOf(p, today)
            return (
              <li key={p.id} className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xl font-bold tracking-wide">{p.code}</p>
                    <p className="text-lg font-bold text-tomato">{describe(p)}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${st.cls}`}>{st.label}</span>
                </div>
                <ul className="mt-3 space-y-0.5 text-sm text-stone-600">
                  <li>Utilisé {p.uses} fois{p.max_uses !== null ? ` sur ${p.max_uses}` : ' (illimité)'}</li>
                  {p.min_order_cents > 0 && <li>Commande minimum : {money(p.min_order_cents / 100)}</li>}
                  {(p.valid_from || p.valid_until) && (
                    <li>
                      {p.valid_from ? `Du ${fr(p.valid_from)}` : 'Jusqu’au'} {p.valid_until ? `${p.valid_from ? 'au' : ''} ${fr(p.valid_until)}` : ''}
                    </li>
                  )}
                </ul>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button onClick={() => setSheet({ promo: p })} className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-4 py-2.5 text-sm font-bold text-white">
                    <Pencil size={15} /> Modifier
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => run({ op: 'toggle', id: p.id, active: !p.active }, p.active ? 'Code désactivé ✓' : 'Code activé ✓')}
                    className="rounded-full border border-stone-300 px-4 py-2.5 text-sm font-bold disabled:opacity-50"
                  >
                    {p.active ? 'Désactiver' : 'Activer'}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <button
        onClick={() => setSheet({})}
        className="fixed bottom-24 right-5 z-40 flex items-center gap-2 rounded-full bg-tomato px-6 py-4 font-bold text-white shadow-2xl md:bottom-6"
      >
        <Plus size={20} /> Nouveau code
      </button>

      {toast && (
        <div
          role="status"
          className={`fixed inset-x-4 top-20 z-[90] rounded-2xl px-5 py-4 text-center font-semibold text-white shadow-xl md:left-1/2 md:right-auto md:w-96 md:-translate-x-1/2 ${toast.error ? 'bg-tomato' : 'bg-green-600'}`}
        >
          {toast.msg}
        </div>
      )}

      <AnimatePresence>
        {sheet && (
          <PromoSheet
            key={sheet.promo?.id ?? 'new'}
            promo={sheet.promo}
            busy={busy}
            onClose={() => setSheet(null)}
            onSave={async (payload) => {
              if (await run(payload, 'Enregistré ✓')) setSheet(null)
            }}
            onDelete={
              sheet.promo
                ? async () => {
                    if (await run({ op: 'delete', id: sheet.promo!.id }, 'Supprimé ✓')) setSheet(null)
                  }
                : undefined
            }
          />
        )}
      </AnimatePresence>
    </div>
  )
}