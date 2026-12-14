'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { Cormorant_Garamond } from 'next/font/google'
import { QRCodeSVG } from 'qrcode.react'
import { BookOpen, Printer } from 'lucide-react'
import Logo from '@/components/Logo'
import { ALLERGENS } from '@/lib/allergens'
import { dict, type BaseLocale } from '@/lib/i18n'
import { useHydrated, usePolling } from '@/lib/hooks'
import { site } from '@/data/site'

// Printable menu ("carte") in the style of fine-dining menus, built from the live menu.
// Print → "Save as PDF" also gives a PDF for the printer or for social media.

const cormorant = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '500', '600', '700'], style: ['normal', 'italic'] })

type Cat = { id: string; title: string; visible: boolean }
type Dish = { id: string; category_id: string; name: string; description: string | null; price_cents: number; visible: boolean; allergens: string[] | null }
type Supp = { id: string; name: string; price_cents: number; available: boolean }
type Menu = { categories: Cat[]; dishes: Dish[]; supplements: Supp[] }

type Theme = 'ivoire' | 'noir'
type Format = 'A4' | 'A5'
type Options = {
  theme: Theme
  format: Format
  columns: 1 | 2
  lang: BaseLocale
  title: string
  descriptions: boolean
  allergens: boolean
  extras: boolean
  qr: boolean
}

const THEMES: Record<Theme, { bg: string; ink: string; muted: string; gold: string; line: string }> = {
  ivoire: { bg: '#f8f2e6', ink: '#1d1915', muted: '#6e645a', gold: '#9b7a35', line: 'rgba(155,122,53,.45)' },
  noir: { bg: '#0e0c0a', ink: '#efe6d6', muted: '#a89c8c', gold: '#c9a961', line: 'rgba(201,169,97,.4)' },
}
const SIZE: Record<Format, { w: string; h: string; pad: string; base: number }> = {
  A4: { w: '210mm', h: '297mm', pad: '17mm 19mm', base: 1 },
  A5: { w: '148mm', h: '210mm', pad: '12mm 13mm', base: 0.82 },
}
// The printed menu stays in French, English or German
const COPY: Record<BaseLocale, { title: string; tagline: string; extras: string; allergens: string; prices: string; order: string }> = {
  fr: { title: 'La Carte', tagline: site.tagline, extras: 'Suppléments', allergens: 'Allergènes', prices: 'Prix en euros, TVA comprise', order: 'Commandez en ligne' },
  en: { title: 'The Menu', tagline: 'Homemade Italian cooking', extras: 'Extras', allergens: 'Allergens', prices: 'Prices in euros, VAT included', order: 'Order online' },
  de: { title: 'Speisekarte', tagline: 'Hausgemachte italienische Küche', extras: 'Extras', allergens: 'Allergene', prices: 'Preise in Euro, inkl. MwSt.', order: 'Online bestellen' },
}

// "13" for whole euros, "13,50" otherwise: no € sign, as on fine-dining menus
const price = (c: number) => (c % 100 === 0 ? String(c / 100) : (c / 100).toFixed(2).replace('.', ','))
const allergenNo = (k: string) => ALLERGENS.findIndex((a) => a.key === k) + 1

function Ornament({ color }: { color: string }) {
  return (
    <div className="flex items-center justify-center gap-3" aria-hidden>
      <span style={{ background: color }} className="h-px w-16" />
      <span style={{ color }} className="text-[9px]">◆</span>
      <span style={{ background: color }} className="h-px w-16" />
    </div>
  )
}

function MenuDocument({ menu, o }: { menu: Menu; o: Options }) {
  const t = THEMES[o.theme]
  const s = SIZE[o.format]
  const c = COPY[o.lang]
  const names = dict[o.lang].order.allergens as Record<string, string>
  const cats = menu.categories.filter((x) => x.visible)
  const extras = menu.supplements.filter((x) => x.available)
  const used = new Set(menu.dishes.filter((d) => d.visible).flatMap((d) => d.allergens ?? []))
  const fs = (pt: number) => `${(pt * s.base).toFixed(2)}pt`

  return (
    <div
      className={cormorant.className}
      style={{
        width: s.w,
        minHeight: s.h,
        padding: s.pad,
        background: t.bg,
        color: t.ink,
        boxDecorationBreak: 'clone',
        WebkitBoxDecorationBreak: 'clone',
        boxSizing: 'border-box',
      }}
    >
      {/* Header */}
      <header className="text-center" style={{ marginBottom: '9mm' }}>
        <div className="flex justify-center">
          <Logo size={Math.round(64 * s.base)} dark={o.theme === 'ivoire'} />
        </div>
        <div style={{ margin: '5mm 0 3mm' }}>
          <Ornament color={t.gold} />
        </div>
        <h1 style={{ fontSize: fs(34), fontStyle: 'italic', fontWeight: 500, lineHeight: 1.05, letterSpacing: '.01em' }}>{o.title || c.title}</h1>
        <p style={{ marginTop: '2mm', fontSize: fs(8), letterSpacing: '.38em', textTransform: 'uppercase', color: t.muted }}>{c.tagline}</p>
      </header>

      {/* Dishes */}
      <div style={{ columnCount: o.columns, columnGap: o.format === 'A4' ? '13mm' : '9mm' }}>
        {cats.map((cat) => {
          const dishes = menu.dishes.filter((d) => d.category_id === cat.id && d.visible)
          if (dishes.length === 0) return null
          return (
            <section key={cat.id} style={{ marginBottom: '7mm' }}>
              <h2
                className="flex items-center gap-3"
                style={{ breakAfter: 'avoid', breakInside: 'avoid', margin: '0 0 3.5mm', color: t.gold, fontSize: fs(11.5), fontWeight: 600, letterSpacing: '.3em', textTransform: 'uppercase' }}
              >
                <span style={{ background: t.line }} className="h-px flex-1" />
                <span className="text-center">{cat.title}</span>
                <span style={{ background: t.line }} className="h-px flex-1" />
              </h2>
              {dishes.map((d) => (
                <article key={d.id} style={{ breakInside: 'avoid', marginBottom: '3.2mm' }}>
                  <div className="flex items-baseline" style={{ fontSize: fs(13.5), fontWeight: 600, lineHeight: 1.2 }}>
                    <span>
                      {d.name}
                      {o.allergens && (d.allergens?.length ?? 0) > 0 && (
                        <sup style={{ marginLeft: '1.5mm', color: t.gold, fontSize: fs(7), fontWeight: 500, letterSpacing: '.05em' }}>
                          {d.allergens!.map(allergenNo).sort((a, b) => a - b).join(' ')}
                        </sup>
                      )}
                    </span>
                    <span className="flex-1" style={{ borderBottom: `1px dotted ${t.line}`, margin: '0 2mm', transform: 'translateY(-1.2mm)' }} />
                    <span style={{ fontVariantNumeric: 'lining-nums tabular-nums' }}>{price(d.price_cents)}</span>
                  </div>
                  {o.descriptions && d.description && (
                    <p style={{ marginTop: '.6mm', paddingRight: '10mm', fontSize: fs(10), fontStyle: 'italic', color: t.muted, lineHeight: 1.3 }}>{d.description}</p>
                  )}
                </article>
              ))}
            </section>
          )
        })}

        {o.extras && extras.length > 0 && (
          <section style={{ marginBottom: '7mm', breakInside: 'avoid' }}>
            <h2
              className="flex items-center gap-3"
              style={{ breakAfter: 'avoid', margin: '0 0 3.5mm', color: t.gold, fontSize: fs(11.5), fontWeight: 600, letterSpacing: '.3em', textTransform: 'uppercase' }}
            >
              <span style={{ background: t.line }} className="h-px flex-1" />
              <span>{c.extras}</span>
              <span style={{ background: t.line }} className="h-px flex-1" />
            </h2>
            <p className="text-center" style={{ fontSize: fs(10.5), fontStyle: 'italic', color: t.muted, lineHeight: 1.6 }}>
              {extras.map((x, i) => (
                <span key={x.id} style={{ whiteSpace: 'nowrap' }}>
                  {x.name} <span style={{ color: t.ink, fontStyle: 'normal', fontWeight: 600 }}>{price(x.price_cents)}</span>
                  {i < extras.length - 1 && <span style={{ color: t.gold }}> · </span>}
                </span>
              ))}
            </p>
          </section>
        )}
      </div>

      {/* Footer */}
      <footer style={{ breakInside: 'avoid', marginTop: '6mm', paddingTop: '5mm', borderTop: `1px solid ${t.line}` }}>
        <div className="flex items-start justify-between gap-6">
          <div style={{ fontSize: fs(8.5), color: t.muted, lineHeight: 1.5 }}>
            {o.allergens && used.size > 0 && (
              <p style={{ marginBottom: '2mm' }}>
                <span style={{ color: t.gold, letterSpacing: '.2em', textTransform: 'uppercase', fontWeight: 600 }}>{c.allergens} · </span>
                {ALLERGENS.filter((a) => used.has(a.key)).map((a, i, arr) => (
                  <span key={a.key}>
                    <span style={{ color: t.ink, fontWeight: 600 }}>{allergenNo(a.key)}</span> {names[a.key] ?? a.label}
                    {i < arr.length - 1 ? ' · ' : ''}
                  </span>
                ))}
              </p>
            )}
            <p style={{ fontStyle: 'italic' }}>{c.prices}</p>
            <p style={{ marginTop: '1.5mm', letterSpacing: '.08em' }}>
              {site.address} · {site.phone} · {site.url.replace(/^https?:\/\//, '')}
            </p>
          </div>
          {o.qr && (
            <div className="shrink-0 text-center">
              <div style={{ background: '#fff', padding: '1.5mm', borderRadius: '1.5mm' }}>
                <QRCodeSVG value={`${site.url}/commander`} size={Math.round(62 * s.base)} level="M" />
              </div>
              <p style={{ marginTop: '1.2mm', fontSize: fs(7.5), letterSpacing: '.18em', textTransform: 'uppercase', color: t.gold }}>{c.order}</p>
            </div>
          )}
        </div>
      </footer>
    </div>
  )
}

const card = 'rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5'
const chip = (on: boolean) => `rounded-full px-4 py-2.5 text-sm font-bold ${on ? 'bg-stone-900 text-white' : 'bg-stone-100'}`

export default function AdminPrintMenu() {
  const router = useRouter()
  const mounted = useHydrated()
  const [menu, setMenu] = useState<Menu | null>(null)
  const [o, setO] = useState<Options>({
    theme: 'ivoire',
    format: 'A4',
    columns: 2,
    lang: 'fr',
    title: '',
    descriptions: true,
    allergens: true,
    extras: true,
    qr: true,
  })
  const set = <K extends keyof Options>(k: K, v: Options[K]) => setO((x) => ({ ...x, [k]: v }))

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/menu', { cache: 'no-store' })
    if (res.status === 401) return router.refresh()
    if (res.ok) setMenu(await res.json())
  }, [router])
  usePolling(load)

  // Fit the preview to the available width
  const box = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(0.5)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const pageWidthPx = (o.format === 'A4' ? 210 : 148) * 3.7795
    const ro = new ResizeObserver(([e]) => setZoom(Math.min(1, e.contentRect.width / pageWidthPx)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [o.format, menu])

  const printCss = `
@page { size: ${o.format}; margin: 0; }
@media screen { #print-root { display: none; } }
@media print {
  body > *:not(#print-root) { display: none !important; }
  html, body { background: ${THEMES[o.theme].bg} !important; margin: 0 !important; padding: 0 !important; }
  #print-root { display: block !important; }
  #print-root * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`

  const missing = menu ? menu.dishes.filter((d) => d.visible && !d.allergens?.length).length : 0

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-6 md:pb-10">
      <style dangerouslySetInnerHTML={{ __html: printCss }} />
      <h1 className="flex items-center gap-3 font-display text-3xl font-bold">
        <BookOpen className="text-tomato" /> Carte imprimable
      </h1>
      <p className="mt-1 text-stone-600">
        Votre carte, mise en page automatiquement à partir du menu du site. Changez un prix dans « Menu » : la carte suit.
      </p>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
        {/* Options */}
        <section className={`${card} space-y-5 lg:sticky lg:top-6`}>
          <div>
            <p className="mb-2 text-sm font-bold">Style</p>
            <div className="grid grid-cols-2 gap-2">
              {(['ivoire', 'noir'] as const).map((th) => (
                <button
                  key={th}
                  onClick={() => set('theme', th)}
                  className={`flex items-center gap-2 rounded-2xl p-3 text-left text-sm font-bold ring-2 ${o.theme === th ? 'ring-tomato' : 'ring-transparent'} bg-stone-50`}
                >
                  <span className="h-8 w-8 rounded-lg border border-black/10" style={{ background: THEMES[th].bg, boxShadow: `inset 0 0 0 3px ${THEMES[th].gold}` }} />
                  {th === 'ivoire' ? 'Ivoire & or' : 'Noir & or'}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="mb-2 text-sm font-bold">Format</p>
              <div className="flex gap-2">
                {(['A4', 'A5'] as const).map((f) => (
                  <button key={f} onClick={() => setO((x) => ({ ...x, format: f, columns: f === 'A5' ? 1 : x.columns }))} className={chip(o.format === f)}>{f}</button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm font-bold">Colonnes</p>
              <div className="flex gap-2">
                {([1, 2] as const).map((n) => (
                  <button key={n} onClick={() => set('columns', n)} className={chip(o.columns === n)}>{n}</button>
                ))}
              </div>
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-bold">Langue des titres</p>
            <div className="flex gap-2">
              {(['fr', 'en', 'de'] as const).map((l) => (
                <button key={l} onClick={() => set('lang', l)} className={chip(o.lang === l)}>{l.toUpperCase()}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-bold">Titre</p>
            <input
              value={o.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder={COPY[o.lang].title}
              maxLength={40}
              className="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base outline-none focus:border-tomato"
            />
          </div>
          <div className="space-y-2">
            {([
              ['descriptions', 'Descriptions des plats'],
              ['allergens', 'Allergènes (numéros + légende)'],
              ['extras', 'Suppléments'],
              ['qr', 'QR code « Commandez en ligne »'],
            ] as const).map(([k, label]) => (
              <label key={k} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-stone-50 px-4 py-3 text-sm font-semibold">
                {label}
                <input type="checkbox" checked={o[k]} onChange={(e) => set(k, e.target.checked)} className="h-5 w-5 accent-tomato" />
              </label>
            ))}
          </div>
          {o.allergens && missing > 0 && (
            <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {missing} plat{missing > 1 ? 's n’ont' : ' n’a'} pas encore d’allergènes : ils apparaîtront sans numéro.
            </p>
          )}
          <button
            onClick={() => window.print()}
            disabled={!menu}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-tomato px-6 py-4 text-base font-bold text-white disabled:opacity-50"
          >
            <Printer size={20} /> Imprimer ou enregistrer en PDF
          </button>
          <p className="text-xs text-stone-500">
            Dans la fenêtre d’impression : choisissez « Enregistrer en PDF » pour un fichier, et cochez « Graphiques d’arrière-plan » si les couleurs n’apparaissent pas.
          </p>
        </section>

        {/* Preview */}
        <section>
          <p className="mb-2 text-sm font-bold text-stone-500">Aperçu</p>
          <div ref={box} className="w-full overflow-hidden rounded-2xl shadow-xl ring-1 ring-black/10">
            {!menu ? (
              <p className="bg-white py-20 text-center text-stone-500">Chargement…</p>
            ) : (
              <div style={{ zoom }}>
                <MenuDocument menu={menu} o={o} />
              </div>
            )}
          </div>
        </section>
      </div>

      {mounted && menu && createPortal(<div id="print-root"><MenuDocument menu={menu} o={o} /></div>, document.body)}
    </div>
  )
}
