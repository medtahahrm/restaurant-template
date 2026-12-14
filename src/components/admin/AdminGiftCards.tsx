'use client'
import { useCallback, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { QRCodeSVG } from 'qrcode.react'
import { Gift, Printer } from 'lucide-react'
import Logo from '@/components/Logo'
import { money } from '@/lib/format'
import { useHydrated, usePolling } from '@/lib/hooks'
import { isGiftCode } from '@/lib/promo-shared'
import { site, TIME_ZONE } from '@/data/site'

type Voucher = {
  id: string
  code: string
  value: number // cents
  valid_until: string | null
  max_uses: number | null
  uses: number
  active: boolean
  created_at?: string
}
type Status = { label: string; cls: string; usable: boolean }

const AMOUNTS = [20, 30, 50, 100]
const VALIDITY = [6, 12, 24]
const card = 'rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5'
const field = 'w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base text-stone-900 outline-none focus:border-tomato'
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: TIME_ZONE })
const longDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

function status(v: Voucher): Status {
  if (v.uses >= (v.max_uses ?? 1)) return { label: 'Utilisé', cls: 'bg-stone-200 text-stone-700', usable: false }
  if (!v.active) return { label: 'Utilisé au comptoir', cls: 'bg-stone-200 text-stone-700', usable: false }
  if (v.valid_until && v.valid_until < today()) return { label: 'Expiré', cls: 'bg-red-100 text-red-800', usable: false }
  return { label: 'Valable', cls: 'bg-green-100 text-green-800', usable: true }
}

// Prints only the voucher, on an A5 landscape sheet
const PRINT_CSS = `
@page { size: A5 landscape; margin: 0; }
@media screen { #print-root { display: none; } }
@media print {
  body > *:not(#print-root) { display: none !important; }
  html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; }
  #print-root { display: block !important; }
  #print-root * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`

function VoucherCard({ v, forName }: { v: Voucher; forName: string }) {
  const orderUrl = `${site.url}/commander`
  return (
    <div
      style={{ width: '210mm', height: '148mm' }}
      className="relative flex overflow-hidden bg-[#14110f] text-white"
    >
      <div className="flex flex-1 flex-col justify-between p-[12mm]">
        <div>
          <Logo size={64} />
          <p className="mt-6 text-sm font-semibold uppercase tracking-[0.35em] text-[#d2b773]">Bon cadeau</p>
          <p className="mt-2 font-display text-7xl font-bold text-[#d2b773]">{money(v.value / 100)}</p>
          {forName.trim() && <p className="mt-3 font-display text-2xl italic">Offert à {forName.trim()}</p>}
        </div>
        <div className="text-sm leading-relaxed text-white/80">
          <p>
            À utiliser en une seule fois : en ligne (champ « code promo » de votre commande), par téléphone au {site.phone} ou
            directement au restaurant.
          </p>
          {v.valid_until && <p className="mt-1 font-semibold text-white">Valable jusqu’au {longDate(v.valid_until)}</p>}
        </div>
      </div>
      <div className="flex w-[70mm] flex-col items-center justify-center gap-4 bg-[#fbf5ea] p-[8mm] text-[#14110f]">
        <div className="rounded-2xl bg-white p-3">
          <QRCodeSVG value={orderUrl} size={150} level="M" />
        </div>
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-stone-500">Votre code</p>
          <p className="mt-1 rounded-xl border-2 border-dashed border-[#14110f]/40 px-3 py-2 font-mono text-xl font-bold tracking-wider">{v.code}</p>
        </div>
        <p className="text-center text-xs text-stone-600">{site.address}</p>
      </div>
    </div>
  )
}

export default function AdminGiftCards() {
  const router = useRouter()
  const mounted = useHydrated()
  const [list, setList] = useState<Voucher[] | null>(null)
  const [amount, setAmount] = useState('30')
  const [months, setMonths] = useState(12)
  const [forName, setForName] = useState('')
  const [current, setCurrent] = useState<Voucher | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/promos', { cache: 'no-store' })
    if (res.status === 401) return router.refresh()
    const out = await res.json().catch(() => ({}))
    if (!res.ok) return setError(out.error ?? 'Impossible de charger les bons.')
    setList((out.promos as Voucher[]).filter((p) => isGiftCode(p.code)))
  }, [router])
  usePolling(load)

  const post = async (payload: object) => {
    const res = await fetch('/api/admin/promos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (res.status === 401) router.refresh()
    return { ok: res.ok, out: await res.json().catch(() => ({})) }
  }

  const create = async () => {
    const euros = Number(amount.replace(',', '.'))
    if (!Number.isFinite(euros) || euros < 5 || euros > 500) return setError('Montant entre 5 et 500 €.')
    setBusy(true)
    setError('')
    const { ok, out } = await post({ op: 'gift.create', amount_cents: Math.round(euros * 100), months })
    setBusy(false)
    if (!ok) return setError(out.error ?? 'Erreur.')
    setCurrent(out.promo)
    await load()
  }

  const markUsed = async (v: Voucher, used: boolean) => {
    const { ok, out } = await post({ op: 'toggle', id: v.id, active: !used })
    if (!ok) return setError(out.error ?? 'Erreur.')
    await load()
  }

  const print = (v: Voucher) => {
    setCurrent(v)
    // let the portal render the chosen voucher before opening the print dialog
    setTimeout(() => window.print(), 50)
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28 pt-6 md:pb-10">
      <style dangerouslySetInnerHTML={{ __html: PRINT_CSS }} />
      <h1 className="font-display text-3xl font-bold">Bons cadeaux</h1>
      <p className="mt-1 text-sm text-stone-600">
        Un bon = un code unique, valable une fois, en ligne, par téléphone ou au comptoir. Imprimez-le pour l’offrir.
      </p>

      <section className={`${card} mt-5 space-y-4`}>
        <h2 className="flex items-center gap-2 text-lg font-bold"><Gift size={20} className="text-tomato" /> Nouveau bon</h2>
        <div>
          <p className="mb-2 text-sm font-bold">Montant</p>
          <div className="flex flex-wrap gap-2">
            {AMOUNTS.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAmount(String(a))}
                className={`rounded-full px-5 py-2.5 font-bold ${amount === String(a) ? 'bg-tomato text-white' : 'bg-stone-100'}`}
              >
                {a} €
              </button>
            ))}
            <input
              className="w-24 rounded-full border border-stone-300 bg-white px-4 py-2.5 text-center text-base font-bold outline-none focus:border-tomato"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-label="Autre montant en euros"
            />
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-bold">Valable</p>
          <div className="flex flex-wrap gap-2">
            {VALIDITY.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMonths(m)}
                className={`rounded-full px-5 py-2.5 font-bold ${months === m ? 'bg-stone-900 text-white' : 'bg-stone-100'}`}
              >
                {m} mois
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-bold">Offert à (facultatif, imprimé sur le bon)</p>
          <input className={field} value={forName} onChange={(e) => setForName(e.target.value)} maxLength={40} placeholder="Ex : Marie" />
        </div>
        {error && <p role="alert" className="rounded-xl bg-red-100 px-4 py-3 text-sm font-semibold text-red-800">{error}</p>}
        <button
          type="button"
          disabled={busy}
          onClick={create}
          className="w-full rounded-2xl bg-tomato px-6 py-4 text-lg font-bold text-white disabled:opacity-50"
        >
          {busy ? 'Création…' : `Créer un bon de ${amount || '…'} €`}
        </button>
      </section>

      {current && (
        <section className={`${card} mt-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-stone-600">Bon créé</p>
              <p className="font-mono text-2xl font-bold">{current.code}</p>
              <p className="text-sm font-semibold">{money(current.value / 100)}{current.valid_until && ` · jusqu’au ${longDate(current.valid_until)}`}</p>
            </div>
            <button
              type="button"
              onClick={() => print(current)}
              className="flex items-center gap-2 rounded-full bg-stone-900 px-6 py-3.5 font-bold text-white"
            >
              <Printer size={18} /> Imprimer
            </button>
          </div>
          {/* small on-screen preview of the printed card */}
          <div className="mt-4 overflow-hidden rounded-2xl ring-1 ring-black/10" style={{ width: 'calc(210mm * 0.4)', height: 'calc(148mm * 0.4)' }}>
            <div style={{ transform: 'scale(0.4)', transformOrigin: 'top left', width: '210mm', height: '148mm' }}>
              <VoucherCard v={current} forName={forName} />
            </div>
          </div>
        </section>
      )}

      <section className="mt-6">
        <h2 className="text-lg font-bold">Bons créés</h2>
        {!list ? (
          <p className="py-6 text-center text-stone-500">Chargement…</p>
        ) : list.length === 0 ? (
          <p className="mt-2 rounded-2xl bg-white p-5 text-center text-stone-500">Aucun bon pour le moment.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {list.map((v) => {
              const st = status(v)
              return (
                <li key={v.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-lg font-bold">{v.code}</p>
                      <p className="text-sm text-stone-600">
                        {money(v.value / 100)}
                        {v.valid_until && ` · jusqu’au ${longDate(v.valid_until)}`}
                      </p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${st.cls}`}>{st.label}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => print(v)} className="flex items-center gap-1.5 rounded-full bg-stone-100 px-4 py-2.5 text-sm font-bold">
                      <Printer size={15} /> Imprimer
                    </button>
                    {st.usable && (
                      <button type="button" onClick={() => markUsed(v, true)} className="rounded-full bg-stone-900 px-4 py-2.5 text-sm font-bold text-white">
                        Utilisé au comptoir
                      </button>
                    )}
                    {!v.active && v.uses < (v.max_uses ?? 1) && (
                      <button type="button" onClick={() => markUsed(v, false)} className="rounded-full border border-stone-300 px-4 py-2.5 text-sm font-bold">
                        Annuler (rendre valable)
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {mounted && current && createPortal(<div id="print-root"><VoucherCard v={current} forName={forName} /></div>, document.body)}
    </div>
  )
}
