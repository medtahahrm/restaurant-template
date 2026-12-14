'use client'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { QRCodeSVG } from 'qrcode.react'
import { AlertTriangle, Printer } from 'lucide-react'
import Logo from '@/components/Logo'
import { useHydrated } from '@/lib/hooks'
import { site } from '@/data/site'

type Lang = 'fr' | 'en' | 'de'
type Target = 'commander' | 'reserver'
type Format = 'a4' | 'cards'

type Copy = { title: string; sub: string; steps: [string, string, string]; or: string }

const COPY: Record<Target, Record<Lang, Copy>> = {
  commander: {
    fr: {
      title: 'Commandez à emporter',
      sub: 'Pizzas, pâtes et desserts préparés à la demande.',
      steps: ['Scannez', 'Choisissez', 'Retirez sur place'],
      or: 'Ou tapez :',
    },
    en: {
      title: 'Order for takeaway',
      sub: 'Pizzas, pasta and desserts made to order.',
      steps: ['Scan', 'Choose', 'Pick up'],
      or: 'Or type:',
    },
    de: {
      title: 'Zum Mitnehmen bestellen',
      sub: 'Pizza, Pasta und Desserts frisch auf Bestellung.',
      steps: ['Scannen', 'Auswählen', 'Abholen'],
      or: 'Oder eingeben:',
    },
  },
  reserver: {
    fr: {
      title: 'Réservez votre table',
      sub: 'Dites-nous quand vous venez, nous vous rappelons pour confirmer.',
      steps: ['Scannez', 'Choisissez la date', 'Nous vous rappelons'],
      or: 'Ou tapez :',
    },
    en: {
      title: 'Book your table',
      sub: 'Tell us when you are coming, we will call you to confirm.',
      steps: ['Scan', 'Pick a date', 'We call you back'],
      or: 'Or type:',
    },
    de: {
      title: 'Reservieren Sie Ihren Tisch',
      sub: 'Sagen Sie uns, wann Sie kommen, wir rufen Sie zur Bestätigung an.',
      steps: ['Scannen', 'Datum wählen', 'Wir rufen Sie zurück'],
      or: 'Oder eingeben:',
    },
  },
}

const PATH: Record<Target, string> = { commander: '/commander', reserver: '/reserver' }

// Sizes are in millimetres so that the printed result matches the paper
const BIG = {
  pad: 'p-[16mm]',
  logo: 118,
  title: 'text-[12mm]',
  sub: 'text-[4.6mm]',
  qr: 'h-[92mm] w-[92mm]',
  qrPad: 'p-[5mm] border-[0.6mm]',
  dot: 'h-[10mm] w-[10mm] text-[5mm]',
  step: 'text-[4.4mm]',
  foot: 'text-[3.6mm]',
}
const SMALL = {
  pad: 'p-[6mm]',
  logo: 50,
  title: 'text-[6.2mm]',
  sub: 'text-[3.1mm]',
  qr: 'h-[48mm] w-[48mm]',
  qrPad: 'p-[2.5mm] border-[0.4mm]',
  dot: 'h-[5.5mm] w-[5.5mm] text-[2.8mm]',
  step: 'text-[2.7mm]',
  foot: 'text-[2.4mm]',
}

// Returns the site address without any path, or null if it is not a web address
function cleanBase(v: string): URL | null {
  const raw = v.trim()
  if (!raw) return null
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u : null
  } catch {
    return null
  }
}

const isLocal = (host: string) =>
  host === 'localhost' || host === '127.0.0.1' || /^192\.168\./.test(host) || /^10\./.test(host)

function Poster({
  url,
  target,
  lang,
  dark,
  compact,
}: {
  url: string
  target: Target
  lang: Lang
  dark: boolean
  compact: boolean
}) {
  const c = COPY[target][lang]
  const s = compact ? SMALL : BIG
  const shown = url.replace(/^https?:\/\//, '').replace(/\/$/, '')
  const soft = dark ? 'text-white/70' : 'text-[#14110f]/70'

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-between text-center ${s.pad} ${
        dark ? 'bg-[#0d0b0a] text-white' : 'bg-white text-[#14110f]'
      }`}
    >
      <Logo size={s.logo} dark={!dark} />

      <div>
        <h2 className={`font-display font-bold leading-tight ${s.title}`}>{c.title}</h2>
        <p className={`mx-auto mt-[2mm] max-w-[92%] ${s.sub} ${soft}`}>{c.sub}</p>
      </div>

      <div className={`rounded-[3mm] border-[#e0a43a] bg-white ${s.qrPad}`}>
        <div className={s.qr}>
          <QRCodeSVG value={url} size={512} level="M" fgColor="#14110f" bgColor="#ffffff" className="h-full w-full" />
        </div>
      </div>

      <ol className="grid w-full grid-cols-3 gap-[3mm]">
        {c.steps.map((t, i) => (
          <li key={t} className="flex flex-col items-center gap-[1.5mm]">
            <span className={`flex items-center justify-center rounded-full bg-[#e0a43a] font-bold text-[#14110f] ${s.dot}`}>
              {i + 1}
            </span>
            <span className={`font-semibold ${s.step}`}>{t}</span>
          </li>
        ))}
      </ol>

      <div className={`${s.foot} ${soft}`}>
        <p>
          {c.or} <strong className={dark ? 'text-white' : 'text-[#14110f]'}>{shown}</strong>
        </p>
        <p className="mt-[0.5mm]">
          {site.phone} · {site.address}
        </p>
      </div>
    </div>
  )
}

function Choice<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: [T, string][]
  onChange: (v: T) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([k, label]) => (
        <button
          key={k}
          type="button"
          aria-pressed={value === k}
          onClick={() => onChange(k)}
          className={`rounded-full px-4 py-2.5 text-sm font-bold ${
            value === k ? 'bg-tomato text-white' : 'bg-white ring-1 ring-black/10'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

// Hides everything except the poster when printing
const PRINT_CSS = `
@page { size: A4; margin: 0; }
@media screen { #print-root { display: none; } }
@media print {
  body > *:not(#print-root) { display: none !important; }
  html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; }
  #print-root { display: block !important; }
  #print-root * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`

const card = 'rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5 md:p-6'
const label = 'mb-2 block text-sm font-bold'

export default function AdminPosters() {
  const [target, setTarget] = useState<Target>('commander')
  const [format, setFormat] = useState<Format>('a4')
  const [lang, setLang] = useState<Lang>('fr')
  const [dark, setDark] = useState(false)
  const [base, setBase] = useState<string>(site.url)
  const mounted = useHydrated()

  const parsed = cleanBase(base)
  const url = parsed ? `${parsed.origin}${PATH[target]}` : ''
  const local = parsed ? isLocal(parsed.hostname) : false

  const poster = (compact: boolean) => (
    <Poster url={url} target={target} lang={lang} dark={dark} compact={compact} />
  )

  const sheet =
    format === 'a4' ? (
      <div className="h-[296mm] w-[210mm] overflow-hidden">{poster(false)}</div>
    ) : (
      <div className="grid h-[296mm] w-[210mm] grid-cols-2 grid-rows-2 overflow-hidden bg-white">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="overflow-hidden border border-dashed border-stone-400">
            {poster(true)}
          </div>
        ))}
      </div>
    )

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 pb-28 pt-6 md:pb-10">
      <style dangerouslySetInnerHTML={{ __html: PRINT_CSS }} />

      <div>
        <h1 className="font-display text-3xl font-bold">Affiches QR</h1>
        <p className="mt-1 text-sm text-stone-600">
          Imprimez une affiche ou des cartes de table : les clients scannent avec leur téléphone et arrivent directement sur la page.
        </p>
      </div>

      <section className={`${card} space-y-5`}>
        <div>
          <span className={label}>Où mène le QR code ?</span>
          <Choice
            value={target}
            onChange={setTarget}
            options={[
              ['commander', 'Commander à emporter'],
              ['reserver', 'Réserver une table'],
            ]}
          />
        </div>
        <div>
          <span className={label}>Format</span>
          <Choice
            value={format}
            onChange={setFormat}
            options={[
              ['a4', 'Affiche A4'],
              ['cards', 'Cartes de table (4 par page)'],
            ]}
          />
        </div>
        <div>
          <span className={label}>Langue</span>
          <Choice
            value={lang}
            onChange={setLang}
            options={[
              ['fr', 'Français'],
              ['en', 'English'],
              ['de', 'Deutsch'],
            ]}
          />
        </div>
        <div>
          <span className={label}>Fond</span>
          <Choice
            value={dark ? 'dark' : 'light'}
            onChange={(v) => setDark(v === 'dark')}
            options={[
              ['light', 'Clair (économise l’encre)'],
              ['dark', 'Noir (comme le logo)'],
            ]}
          />
        </div>
        <div>
          <label htmlFor="base" className={label}>Adresse du site</label>
          <input
            id="base"
            value={base}
            onChange={(e) => setBase(e.target.value)}
            className="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base outline-none focus:border-tomato"
            placeholder="https://example.com"
          />
          {!parsed && base.trim() !== '' && (
            <p role="alert" className="mt-2 text-sm font-semibold text-red-700">Adresse invalide. Exemple : https://example.com</p>
          )}
          {url && <p className="mt-2 text-sm text-stone-600">Le QR code ouvre : <strong>{url}</strong></p>}
        </div>

        {local && (
          <p className="flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            Cette adresse ne fonctionne que sur votre réseau ou votre ordinateur. Ne l’imprimez pas pour de vrai.
          </p>
        )}
        <p className="flex items-start gap-2 rounded-2xl bg-amber-100 px-4 py-3 text-sm font-semibold text-amber-900">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          N’imprimez les vraies affiches que lorsque le nouveau site est en ligne à cette adresse. Sinon, le QR code mènera à l’ancien site.
        </p>
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Aperçu</h2>
          <button
            type="button"
            disabled={!parsed}
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-full bg-tomato px-6 py-3.5 text-sm font-bold text-white disabled:opacity-50"
          >
            <Printer size={18} /> Imprimer
          </button>
        </div>

        {parsed ? (
          <div className="mt-5 flex justify-center">
            <div className="h-[427px] w-[302px] overflow-hidden rounded-xl shadow-lg ring-1 ring-black/10 md:h-[561px] md:w-[397px]">
              <div className="origin-top-left scale-[0.38] md:scale-50" style={{ width: '210mm', height: '296mm' }}>
                {sheet}
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-5 text-center text-stone-500">Entrez l’adresse du site pour voir l’aperçu.</p>
        )}

        <div className="mt-6 rounded-2xl bg-stone-50 p-4 text-sm text-stone-700">
          <p className="font-bold">Pour une bonne impression</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Dans la fenêtre d’impression : papier A4, marges « Aucune », échelle 100 %.</li>
            <li>Cochez « Graphiques d’arrière-plan » (nécessaire pour le fond noir et les pastilles dorées).</li>
            <li>Pour un imprimeur, choisissez « Enregistrer au format PDF » à la place de l’imprimante.</li>
            <li>Cartes de table : découpez le long des pointillés, et pensez à plastifier.</li>
            <li>Après impression, scannez une affiche avec un téléphone avant de l’accrocher.</li>
          </ul>
        </div>
      </section>

      {mounted && parsed && createPortal(<div id="print-root">{sheet}</div>, document.body)}
    </div>
  )
}