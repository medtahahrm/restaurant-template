'use client'
import { useCallback, useRef, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { usePolling } from '@/lib/hooks'
import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from 'lucide-react'

type Photo = { id: string; url: string; width: number; height: number; position: number; bannerFor: string | null }

const BANNERS: [string, string][] = [
  ['', 'Aucune'],
  ['contact', 'Contact'],
  ['reserver', 'Réserver'],
  ['commander', 'Commander'],
  ['galerie', 'Galerie'],
]

// Shrinks the photo in the browser: 2000 px, JPEG. Also removes hidden data such as GPS position.
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale)
  const h = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Navigateur non compatible')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Conversion impossible'))), 'image/jpeg', 0.85)
  )
}

export default function AdminPhotos() {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [photos, setPhotos] = useState<Photo[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [toast, setToast] = useState<{ msg: string; error: boolean } | null>(null)

  const flash = (msg: string, error = false) => {
    setToast({ msg, error })
    setTimeout(() => setToast(null), 4500)
  }

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/photos', { cache: 'no-store' })
    if (res.status === 401) return router.refresh()
    const out = await res.json().catch(() => ({}))
    if (!res.ok) return flash(out.error ?? 'Impossible de charger les photos.', true)
    setPhotos(out.photos)
  }, [router])

  usePolling(load)

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setBusy(true)
    let ok = 0
    const failed: string[] = []
    for (let i = 0; i < files.length; i++) {
      setProgress(`Envoi ${i + 1} / ${files.length}…`)
      try {
        const blob = await shrink(files[i])
        const fd = new FormData()
        fd.append('file', blob, 'photo.jpg')
        const res = await fetch('/api/admin/photos', { method: 'POST', body: fd })
        if (res.status === 401) return router.refresh()
        if (!res.ok) {
          const out = await res.json().catch(() => ({}))
          throw new Error(out.error ?? 'Erreur')
        }
        ok++
      } catch (e) {
        failed.push(`${files[i].name} : ${e instanceof Error ? e.message : 'erreur'}`)
      }
    }
    setProgress('')
    setBusy(false)
    if (input.current) input.current.value = ''
    await load()
    flash(failed.length ? failed.join(' · ') : `${ok} photo${ok > 1 ? 's' : ''} ajoutée${ok > 1 ? 's' : ''} ✓`, failed.length > 0)
  }

  const act = async (payload: object, ok?: string) => {
    setBusy(true)
    try {
      const res = await fetch('/api/admin/photos/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const out = await res.json().catch(() => ({}))
      if (!res.ok) return flash(out.error ?? 'Erreur.', true)
      await load()
      if (ok) flash(ok)
    } catch {
      flash('Connexion impossible.', true)
    } finally {
      setBusy(false)
    }
  }

  const importFolder = async () => {
    setBusy(true)
    setProgress('Import en cours…')
    try {
      const res = await fetch('/api/admin/photos/import', { method: 'POST' })
      const out = await res.json().catch(() => ({}))
      if (!res.ok) return flash(out.error ?? 'Import impossible.', true)
      await load()
      flash(`${out.imported} photos importées ✓`)
    } catch {
      flash('Connexion impossible.', true)
    } finally {
      setProgress('')
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pb-28 pt-6 md:pb-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Photos</h1>
          <p className="mt-1 text-sm text-stone-600">Elles apparaissent dans la galerie du site, dans l’ordre ci-dessous.</p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="inline-flex items-center gap-2 rounded-full bg-tomato px-6 py-3.5 text-sm font-bold text-white disabled:opacity-60"
        >
          <ImagePlus size={18} /> {progress || 'Ajouter des photos'}
        </button>
        <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
      </div>

      {!photos ? (
        <p className="mt-10 text-center text-stone-500">Chargement…</p>
      ) : photos.length === 0 ? (
        <div className="mt-8 rounded-3xl bg-white p-8 text-center shadow-sm">
          <p className="font-display text-xl font-bold">Aucune photo dans la bibliothèque</p>
          <p className="mt-2 text-sm text-stone-600">
            Ajoutez des photos avec le bouton rouge, ou importez celles qui sont déjà dans le dossier du site (à faire depuis votre ordinateur).
          </p>
          <button disabled={busy} onClick={importFolder} className="mt-5 rounded-full bg-stone-900 px-6 py-3.5 text-sm font-bold text-white disabled:opacity-60">
            Importer les photos du dossier
          </button>
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
          {photos.map((p, i) => (
            <li key={p.id} className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-black/5">
              <div className="relative aspect-square bg-stone-200">
                <Image src={p.url} alt="" fill sizes="(min-width: 768px) 250px, 45vw" className="object-cover" />
                <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold text-white">{i + 1}</span>
              </div>
              <div className="space-y-2 p-3">
                <span className="block text-xs font-semibold uppercase tracking-wide text-stone-500">Bannière de page</span>
                <select
                  value={p.bannerFor ?? ''}
                  disabled={busy}
                  onChange={(e) => act({ op: 'banner', id: p.id, page: e.target.value || null }, 'Bannière enregistrée ✓')}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base"
                  aria-label="Utiliser comme bannière"
                >
                  {BANNERS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </select>
                <div className="flex items-center justify-between">
                  <div className="flex gap-1">
                    <button disabled={busy || i === 0} onClick={() => act({ op: 'move', id: p.id, dir: 'up' })} aria-label="Avant" className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-100 disabled:opacity-40"><ArrowLeft size={16} /></button>
                    <button disabled={busy || i === photos.length - 1} onClick={() => act({ op: 'move', id: p.id, dir: 'down' })} aria-label="Après" className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-100 disabled:opacity-40"><ArrowRight size={16} /></button>
                  </div>
                  {confirmId === p.id ? (
                    <div className="flex gap-1">
                      <button onClick={() => setConfirmId(null)} className="rounded-full border border-stone-300 px-3 py-2 text-xs font-bold">Non</button>
                      <button
                        disabled={busy}
                        onClick={async () => {
                          setConfirmId(null)
                          await act({ op: 'delete', id: p.id }, 'Photo supprimée ✓')
                        }}
                        className="rounded-full bg-red-600 px-3 py-2 text-xs font-bold text-white"
                      >
                        Supprimer
                      </button>
                    </div>
                  ) : (
                    <button onClick={() => setConfirmId(p.id)} aria-label="Supprimer" className="flex h-10 w-10 items-center justify-center rounded-full text-stone-500 active:text-tomato"><Trash2 size={18} /></button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed inset-x-4 top-20 z-[90] rounded-2xl px-5 py-4 text-center font-semibold text-white shadow-xl md:left-1/2 md:right-auto md:w-[28rem] md:-translate-x-1/2 ${toast.error ? 'bg-tomato' : 'bg-green-600'}`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  )
}