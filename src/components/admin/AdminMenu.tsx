'use client'
import { useCallback, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { usePolling } from '@/lib/hooks'
import { AnimatePresence, motion } from 'framer-motion'
import Image from 'next/image'
import { ArrowDown, ArrowUp, Camera, ChevronDown, Globe, Images, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { ALLERGENS } from '@/lib/allergens'
import { money } from '@/lib/format'
import { cleanTranslations, MENU_LANGS, translatedCount, type MenuTranslations } from '@/lib/menu-i18n'

type Cat = { id: string; title: string; position: number; allow_supplements: boolean; visible: boolean; translations?: MenuTranslations }
type DishRow = {
  id: string
  category_id: string
  name: string
  description: string | null
  price_cents: number
  sold_out: boolean
  visible: boolean
  allergens: string[] | null
  image?: string | null
  translations?: MenuTranslations
}
type Supp = { id: string; name: string; price_cents: number; available: boolean; translations?: MenuTranslations }
type Data = { categories: Cat[]; dishes: DishRow[]; supplements: Supp[]; canTranslate?: boolean }
type Sheet =
  | { kind: 'dish'; dish?: DishRow }
  | { kind: 'category'; cat?: Cat }
  | { kind: 'supp'; supp?: Supp }
  | { kind: 'confirm'; title: string; text: string; label: string; run: () => Promise<boolean> }

const toCents = (s: string) => {
  if (!s.trim()) return null
  const n = Number(s.replace(',', '.').replace(/\s/g, ''))
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null
}
const toInput = (c: number) => String(c / 100).replace('.', ',')

const field = 'w-full rounded-xl border border-char/15 bg-white px-4 py-3.5 text-base outline-none focus:border-tomato'
const pill = 'inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold disabled:opacity-50'

function SheetBox({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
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
        <div className="flex items-center justify-between border-b border-char/10 p-5">
          <h3 className="font-display text-2xl font-bold">{title}</h3>
          <button onClick={onClose} aria-label="Fermer" className="flex h-10 w-10 items-center justify-center rounded-full bg-char/5">
            <X size={20} />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </motion.div>
    </motion.div>
  )
}

function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-char/15 px-4 py-3.5 text-left"
    >
      <span>
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-sm text-char/50">{hint}</span>}
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? 'bg-green-600' : 'bg-char/20'}`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </button>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="mb-1 block text-sm font-medium">{children}</label>
}

function Err({ msg }: { msg: string }) {
  return msg ? <p role="alert" className="text-sm font-medium text-tomato">{msg}</p> : null
}

/* ---------- Forms ---------- */

// Phone photos are often several MB: shrink to 1600px JPEG in the browser before sending
// "Traductions" box of a dish / category / extra form. French is the original (the fields above);
// each other language can be typed by hand, or filled by DeepL with one tap.
function TranslationsEditor({
  value,
  onChange,
  french,
  withDescription,
  canTranslate,
}: {
  value: MenuTranslations
  onChange: (t: MenuTranslations) => void
  french: { name: string; description?: string }
  withDescription: boolean
  canTranslate: boolean
}) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null)
  const done = translatedCount(value)

  const set = (code: string, field: 'name' | 'description', text: string) =>
    onChange({ ...value, [code]: { ...value[code as keyof MenuTranslations], [field]: text } })

  // Fills only the empty boxes: anything already typed or corrected is kept
  const autoFill = async () => {
    if (!french.name.trim()) return setMsg({ text: 'Écrivez d’abord le nom en français.', error: true })
    setBusy(true)
    setMsg(null)
    try {
      const texts = withDescription && french.description?.trim() ? [french.name, french.description] : [french.name]
      const res = await fetch('/api/admin/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts }),
      })
      const out = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(out.error ?? 'Traduction impossible.')
      const next: MenuTranslations = { ...value }
      for (const [code, [name, description]] of Object.entries(out.translations as Record<string, string[]>)) {
        const cur = next[code as keyof MenuTranslations] ?? {}
        next[code as keyof MenuTranslations] = {
          ...cur,
          name: cur.name || name,
          ...(description !== undefined ? { description: cur.description || description } : {}),
        }
      }
      onChange(next)
      setOpen(true)
      setMsg({ text: 'Cases vides remplies. Relisez puis enregistrez.', error: false })
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : 'Traduction impossible.', error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-2xl border border-char/10 bg-char/[0.02]">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-start">
        <span className="flex items-center gap-2 font-semibold">
          <Globe size={17} className="text-tomato" /> Traductions
          <span className={`rounded-full px-2 py-0.5 text-xs ${done === MENU_LANGS.length ? 'bg-green-100 text-green-800' : 'bg-char/10 text-char/70'}`}>
            {done}/{MENU_LANGS.length} langues
          </span>
        </span>
        <ChevronDown size={18} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-char/10 px-4 pb-4 pt-3">
          <p className="text-xs text-char/60">Laissez une case vide pour afficher le français. Le luxembourgeois se remplit à la main.</p>
          {MENU_LANGS.map((l) => (
            <div key={l.code} className="rounded-xl bg-white p-3 ring-1 ring-black/5">
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-char/50">{l.name}</p>
              <input
                dir="auto"
                lang={l.code}
                className={`${field} py-2.5`}
                value={value[l.code]?.name ?? ''}
                onChange={(e) => set(l.code, 'name', e.target.value)}
                placeholder={french.name || 'Nom'}
              />
              {withDescription && (
                <textarea
                  dir="auto"
                  lang={l.code}
                  rows={2}
                  className={`${field} mt-2 py-2.5`}
                  value={value[l.code]?.description ?? ''}
                  onChange={(e) => set(l.code, 'description', e.target.value)}
                  placeholder={french.description || 'Description'}
                />
              )}
            </div>
          ))}
        </div>
      )}
      <div className="border-t border-char/10 px-4 py-3">
        <button
          type="button"
          disabled={busy || !canTranslate}
          onClick={autoFill}
          className={`${pill} w-full justify-center bg-char text-white`}
        >
          <Sparkles size={15} /> {busy ? 'Traduction…' : 'Remplir les cases vides automatiquement'}
        </button>
        {!canTranslate && (
          <p className="mt-2 text-xs text-char/50">Traduction automatique : ajoutez une clé DeepL gratuite (DEEPL_API_KEY) dans les réglages du site.</p>
        )}
        {msg && <p className={`mt-2 text-sm font-semibold ${msg.error ? 'text-tomato' : 'text-green-700'}`}>{msg.text}</p>}
      </div>
    </div>
  )
}

async function shrinkPhoto(file: File): Promise<Blob> {
  if (file.size <= 1_500_000 && /^image\/(jpeg|png|webp)$/.test(file.type)) return file
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bmp.width * scale)
    canvas.height = Math.round(bmp.height * scale)
    canvas.getContext('2d')?.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85))
    return blob ?? file
  } catch {
    return file // format the browser can't read: the server will say so
  }
}

function DishPhoto({ dishId, image, onChanged }: { dishId?: string; image: string | null; onChanged: () => void }) {
  const [src, setSrc] = useState(image)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [gallery, setGallery] = useState<{ id: string; url: string }[] | null>(null) // open photo picker

  if (!dishId) {
    return <p className="rounded-2xl bg-char/5 px-4 py-3 text-sm text-char/60">Enregistrez d’abord le plat, puis rouvrez-le pour ajouter une photo.</p>
  }

  const upload = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setErr('')
    try {
      const form = new FormData()
      form.append('dishId', dishId)
      form.append('file', await shrinkPhoto(file), 'photo.jpg')
      const res = await fetch('/api/admin/menu/photo', { method: 'POST', body: form })
      const out = await res.json().catch(() => ({}))
      if (!res.ok) return setErr(out.error ?? 'Envoi impossible.')
      setSrc(out.image)
      onChanged()
    } catch {
      setErr('Connexion impossible.')
    } finally {
      setBusy(false)
    }
  }

  // "Choose from the gallery": the restaurant's existing photos, one tap to use one
  const openGallery = async () => {
    if (gallery) return setGallery(null) // second tap closes it
    setErr('')
    const res = await fetch('/api/admin/photos', { cache: 'no-store' })
    const out = await res.json().catch(() => ({}))
    if (!res.ok) return setErr(out.error ?? 'Galerie indisponible.')
    if (!out.photos?.length) return setErr('La galerie est vide : ajoutez des photos dans « Photos ».')
    setGallery(out.photos)
  }
  const pick = async (photoId: string) => {
    setBusy(true)
    setErr('')
    const res = await fetch('/api/admin/menu/photo', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dishId, photoId }),
    })
    const out = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) return setErr(out.error ?? 'Impossible d’utiliser cette photo.')
    setSrc(out.image)
    setGallery(null)
    onChanged()
  }

  const remove = async () => {
    setBusy(true)
    setErr('')
    const res = await fetch('/api/admin/menu/photo', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dishId }),
    })
    setBusy(false)
    if (!res.ok) return setErr((await res.json().catch(() => ({}))).error ?? 'Suppression impossible.')
    setSrc(null)
    onChanged()
  }

  return (
    <div>
      <Label>Photo du plat</Label>
      <div className="flex items-center gap-3">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-char/5">
          {src ? (
            <Image src={src} alt="" fill sizes="80px" className="object-cover" />
          ) : (
            <span className="flex h-full items-center justify-center text-char/30"><Camera size={26} /></span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className={`${pill} cursor-pointer bg-char text-white ${busy ? 'pointer-events-none opacity-50' : ''}`}>
            <Camera size={16} /> {busy ? 'Envoi…' : src ? 'Changer' : 'Ajouter une photo'}
            <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          <button type="button" disabled={busy} onClick={openGallery} className={`${pill} border border-char/15`}>
            <Images size={16} /> {gallery ? 'Fermer la galerie' : 'Choisir dans la galerie'}
          </button>
          {src && (
            <button type="button" disabled={busy} onClick={remove} className={`${pill} border border-char/15`}>
              <Trash2 size={16} /> Retirer
            </button>
          )}
        </div>
      </div>
      {gallery && (
        <div className="mt-3 grid max-h-72 grid-cols-3 gap-2 overflow-y-auto rounded-2xl bg-char/5 p-2 sm:grid-cols-4">
          {gallery.map((g) => (
            <button
              key={g.id}
              type="button"
              disabled={busy}
              onClick={() => pick(g.id)}
              className="relative aspect-square overflow-hidden rounded-xl ring-tomato transition hover:ring-2 focus-visible:ring-2 disabled:opacity-50"
              aria-label="Utiliser cette photo"
            >
              <Image src={g.url} alt="" fill sizes="120px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
      {err && <p role="alert" className="mt-2 text-sm font-semibold text-tomato">{err}</p>}
    </div>
  )
}
function DishForm({
  dish,
  categories,
  defaultCategory,
  busy,
  onSave,
  onDelete,
  onPhotoChanged,
  canTranslate,
}: {
  dish?: DishRow
  categories: Cat[]
  defaultCategory: string
  busy: boolean
  onSave: (p: object) => void
  onDelete?: () => void
  onPhotoChanged: () => void
  canTranslate: boolean
}) {
  const [tr, setTr] = useState<MenuTranslations>(cleanTranslations(dish?.translations))
  const [name, setName] = useState(dish?.name ?? '')
  const [desc, setDesc] = useState(dish?.description ?? '')
  const [price, setPrice] = useState(dish ? toInput(dish.price_cents) : '')
  const [cat, setCat] = useState(dish?.category_id ?? defaultCategory)
  const [soldOut, setSoldOut] = useState(dish?.sold_out ?? false)
  const [visible, setVisible] = useState(dish?.visible ?? true)
  const [allergens, setAllergens] = useState<string[]>(dish?.allergens ?? [])
  const [err, setErr] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const cents = toCents(price)
    if (!name.trim()) return setErr('Entrez le nom du plat.')
    if (cents === null) return setErr('Entrez un prix valide, par exemple 13,50.')
    setErr('')
    onSave({
      op: 'dish.save',
      id: dish?.id,
      category_id: cat,
      name,
      description: desc,
      price_cents: cents,
      sold_out: soldOut,
      visible,
      allergens,
      translations: tr,
    })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <DishPhoto dishId={dish?.id} image={dish?.image ?? null} onChanged={onPhotoChanged} />
      <div><Label>Nom du plat</Label><input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex : Margherita" /></div>
      <div><Label>Description (ingrédients)</Label><textarea rows={2} className={field} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ex : Tomate, mozzarella, basilic" /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label>Prix (€)</Label><input className={field} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="13,50" /></div>
        <div>
          <Label>Catégorie</Label>
          <select className={field} value={cat} onChange={(e) => setCat(e.target.value)}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </div>
      </div>
      <Switch on={soldOut} onChange={setSoldOut} label="Épuisé" hint="Le client voit « Épuisé » et ne peut pas le commander. Revient tout seul le lendemain matin (5h). Pour retirer un plat plus longtemps, désactivez « Visible sur le site »." />
      <Switch on={visible} onChange={setVisible} label="Visible sur le site" hint="Désactivez pour cacher le plat sans le supprimer." />

      <div>
        <Label>Allergènes présents</Label>
        <div className="flex flex-wrap gap-2">
          {ALLERGENS.map((a) => {
            const on = allergens.includes(a.key)
            return (
              <button
                type="button"
                key={a.key}
                aria-pressed={on}
                onClick={() => setAllergens((x) => (on ? x.filter((k) => k !== a.key) : [...x, a.key]))}
                className={`rounded-full px-3.5 py-2 text-sm font-semibold ${on ? 'bg-amber-500 text-white' : 'bg-char/5 text-char/70'}`}
              >
                {a.label}
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-xs text-char/50">Cochez tout ce que contient la recette.</p>
      </div>

      <TranslationsEditor value={tr} onChange={setTr} french={{ name, description: desc }} withDescription canTranslate={canTranslate} />

      <Err msg={err} />
      <button disabled={busy} className="w-full rounded-full bg-tomato px-6 py-4 font-semibold text-white disabled:opacity-60">
        {busy ? 'Enregistrement…' : 'Enregistrer'}
      </button>
      {onDelete && (
        <button type="button" onClick={onDelete} className="w-full rounded-full border border-tomato px-6 py-3.5 font-semibold text-tomato">
          Supprimer ce plat
        </button>
      )}
    </form>
  )
}

function CategoryForm({ cat, busy, onSave, onDelete, canTranslate }: { cat?: Cat; busy: boolean; onSave: (p: object) => void; onDelete?: () => void; canTranslate: boolean }) {
  const [title, setTitle] = useState(cat?.title ?? '')
  const [tr, setTr] = useState<MenuTranslations>(cleanTranslations(cat?.translations))
  const [extras, setExtras] = useState(cat?.allow_supplements ?? false)
  const [visible, setVisible] = useState(cat?.visible ?? true)
  const [err, setErr] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return setErr('Entrez le nom de la catégorie.')
    onSave({ op: 'category.save', id: cat?.id, title, allow_supplements: extras, visible, translations: tr })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div><Label>Nom de la catégorie</Label><input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex : Pizzas classiques" /></div>
      <Switch on={extras} onChange={setExtras} label="Proposer des suppléments" hint="Pour les pizzas : champignons, jambon, etc." />
      <Switch on={visible} onChange={setVisible} label="Visible sur le site" />
      <TranslationsEditor value={tr} onChange={setTr} french={{ name: title }} withDescription={false} canTranslate={canTranslate} />
      <Err msg={err} />
      <button disabled={busy} className="w-full rounded-full bg-tomato px-6 py-4 font-semibold text-white disabled:opacity-60">Enregistrer</button>
      {onDelete && (
        <button type="button" onClick={onDelete} className="w-full rounded-full border border-tomato px-6 py-3.5 font-semibold text-tomato">
          Supprimer cette catégorie
        </button>
      )}
    </form>
  )
}

function SuppForm({ supp, busy, onSave, onDelete, canTranslate }: { supp?: Supp; busy: boolean; onSave: (p: object) => void; onDelete?: () => void; canTranslate: boolean }) {
  const [name, setName] = useState(supp?.name ?? '')
  const [tr, setTr] = useState<MenuTranslations>(cleanTranslations(supp?.translations))
  const [price, setPrice] = useState(supp ? toInput(supp.price_cents) : '')
  const [available, setAvailable] = useState(supp?.available ?? true)
  const [err, setErr] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const cents = toCents(price)
    if (!name.trim()) return setErr('Entrez le nom du supplément.')
    if (cents === null) return setErr('Entrez un prix valide, par exemple 2,50.')
    onSave({ op: 'supplement.save', id: supp?.id, name, price_cents: cents, available, translations: tr })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div><Label>Nom</Label><input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex : Champignon" /></div>
      <div><Label>Prix en plus (€)</Label><input className={field} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="2,50" /></div>
      <Switch on={available} onChange={setAvailable} label="Disponible" />
      <TranslationsEditor value={tr} onChange={setTr} french={{ name }} withDescription={false} canTranslate={canTranslate} />
      <Err msg={err} />
      <button disabled={busy} className="w-full rounded-full bg-tomato px-6 py-4 font-semibold text-white disabled:opacity-60">Enregistrer</button>
      {onDelete && (
        <button type="button" onClick={onDelete} className="w-full rounded-full border border-tomato px-6 py-3.5 font-semibold text-tomato">
          Supprimer ce supplément
        </button>
      )}
    </form>
  )
}

/* ---------- Page ---------- */
export default function AdminMenu() {
  const router = useRouter()
  const [data, setData] = useState<Data | null>(null)
  const [tab, setTab] = useState<'dishes' | 'categories' | 'supps'>('dishes')
  const [pickedCat, setCatId] = useState('')
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<{ msg: string; error: boolean } | null>(null)

  const flash = (msg: string, error = false) => {
    setToast({ msg, error })
    setTimeout(() => setToast(null), 3500)
  }

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/menu', { cache: 'no-store' })
    if (res.status === 401) return router.refresh()
    if (!res.ok) return flash('Impossible de charger le menu.', true)
    setData(await res.json())
  }, [router])

  usePolling(load)

  // The picked category, or the first one if it was deleted / none picked yet
  const catId = data?.categories.some((c) => c.id === pickedCat) ? pickedCat : (data?.categories[0]?.id ?? '')

  const run = async (payload: object, ok?: string) => {
    setBusy(true)
    try {
      const res = await fetch('/api/admin/menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const out = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(out.error ?? 'Erreur.')
      await load()
      if (ok) flash(ok)
      return true
    } catch (e) {
      flash(e instanceof Error ? e.message : 'Erreur.', true)
      return false
    } finally {
      setBusy(false)
    }
  }

  const save = async (payload: object) => {
    if (await run(payload, 'Enregistré ✓')) setSheet(null)
  }

  const ask = (title: string, text: string, label: string, payload: object) =>
    setSheet({
      kind: 'confirm',
      title,
      text,
      label,
      run: async () => {
        const ok = await run(payload, 'Supprimé ✓')
        if (ok) setSheet(null)
        return ok
      },
    })

  if (!data) return <div className="px-4 pt-10 text-center text-char/60">Chargement…</div>

  const dishes = data.dishes.filter((d) => d.category_id === catId)
  const missingAllergens = data.dishes.filter((d) => !d.allergens?.length).length
  // Items with at least one language missing a name (Luxembourgish isn't machine-translated: not counted)
  const machine = MENU_LANGS.filter((l) => l.code !== 'lb')
  const untranslated = [...data.categories, ...data.dishes, ...data.supplements].filter((x) =>
    machine.some((l) => !x.translations?.[l.code]?.name)
  ).length

  return (
    <div className="mx-auto max-w-3xl px-4 pb-40 pt-6">
      <h1 className="font-display text-3xl font-bold">Gérer le menu</h1>
      <p className="mt-1 text-sm text-char/60">Les changements sont visibles tout de suite sur le site.</p>

      <Link
        href="/admin/allergenes"
        className={`mt-4 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-bold ${
          missingAllergens ? 'bg-amber-100 text-amber-900' : 'bg-white text-char ring-1 ring-black/5'
        }`}
      >
        <span>
          {missingAllergens
            ? `${missingAllergens} plat${missingAllergens > 1 ? 's' : ''} sans allergènes (obligatoire)`
            : 'Allergènes : tous les plats sont renseignés ✓'}
        </span>
        <span className="shrink-0 underline">{missingAllergens ? 'Remplir' : 'Modifier'}</span>
      </Link>
      <Link href="/admin/carte" className="mt-2 flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-sm font-bold text-char ring-1 ring-black/5">
        <span>Imprimer la carte (PDF élégant pour le comptoir, les tables, les flyers)</span>
        <span className="shrink-0 underline">Ouvrir</span>
      </Link>
      <div className="mt-2 flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-sm font-bold text-char ring-1 ring-black/5">
        <span className="flex items-center gap-2">
          <Globe size={16} className="shrink-0 text-tomato" />
          {untranslated
            ? `${untranslated} élément${untranslated > 1 ? 's' : ''} du menu pas encore traduit${untranslated > 1 ? 's' : ''}`
            : 'Menu traduit dans toutes les langues ✓'}
        </span>
        {data.canTranslate ? (
          <button
            disabled={busy || !untranslated}
            onClick={() => run({ op: 'menu.translate' }, 'Menu traduit ✓ Relisez les plats si besoin.')}
            className="shrink-0 underline disabled:no-underline disabled:opacity-50"
          >
            {busy ? 'Traduction…' : 'Tout traduire'}
          </button>
        ) : (
          <span className="shrink-0 text-xs font-normal text-char/50">Clé DeepL à ajouter</span>
        )}
      </div>

      <div className="mt-6 grid grid-cols-3 gap-2">
        {([['dishes', 'Plats'], ['categories', 'Catégories'], ['supps', 'Suppléments']] as const).map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-2xl px-3 py-3 text-sm font-semibold ${tab === k ? 'bg-char text-white' : 'bg-white'}`}>
            {label}
          </button>
        ))}
      </div>

      {data.categories.length === 0 && tab !== 'supps' ? (
        <div className="mt-8 rounded-3xl bg-white p-8 text-center shadow-sm">
          <p className="font-display text-xl font-bold">Votre menu est vide</p>
          <p className="mt-2 text-sm text-char/60">Importez le menu de démonstration (src/data/menu.ts), puis modifiez-le comme vous voulez.</p>
          <button disabled={busy} onClick={() => run({ op: 'seed' }, 'Menu importé ✓')} className={`${pill} mt-5 bg-tomato text-white`}>
            {busy ? 'Import en cours…' : 'Importer le menu de départ'}
          </button>
          <p className="mt-4 text-sm text-char/50">Ou ajoutez vos catégories à la main dans l’onglet « Catégories ».</p>
        </div>
      ) : null}

      {/* ---- DISHES ---- */}
      {tab === 'dishes' && data.categories.length > 0 && (
        <>
          <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4">
            {data.categories.map((c) => (
              <button key={c.id} onClick={() => setCatId(c.id)} className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-medium ${c.id === catId ? 'bg-tomato text-white' : 'bg-white'}`}>
                {c.title}{!c.visible && ' (masquée)'}
              </button>
            ))}
          </div>

          {dishes.length === 0 && <p className="mt-10 text-center text-char/60">Aucun plat dans cette catégorie.</p>}

          <ul className="mt-5 space-y-3">
            {dishes.map((d) => (
              <li key={d.id} className={`rounded-2xl bg-white p-4 shadow-sm ${d.visible ? '' : 'opacity-60'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{d.name}</p>
                    {d.description && <p className="mt-0.5 text-sm text-char/60">{d.description}</p>}
                    <div className="mt-1 flex flex-wrap gap-2 text-xs font-semibold">
                      {d.sold_out && <span className="rounded-full bg-tomato/15 px-2 py-0.5 text-tomato">Épuisé</span>}
                      {!d.visible && <span className="rounded-full bg-char/10 px-2 py-0.5">Masqué</span>}
                      {!d.allergens?.length && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900">Allergènes non renseignés</span>}
                      <span className="inline-flex items-center gap-1 rounded-full bg-char/5 px-2 py-0.5 text-char/60">
                        <Globe size={11} /> {translatedCount(d.translations)}/{MENU_LANGS.length}
                      </span>
                    </div>
                  </div>
                  <p className="shrink-0 font-display text-lg font-bold text-tomato">{money(d.price_cents / 100)}</p>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button onClick={() => setSheet({ kind: 'dish', dish: d })} className={`${pill} bg-char text-white`}><Pencil size={15} /> Modifier</button>
                  <button disabled={busy} onClick={() => run({ op: 'dish.soldout', id: d.id, sold_out: !d.sold_out })} className={`${pill} border border-char/20`}>
                    {d.sold_out ? 'Remettre en vente' : 'Marquer épuisé'}
                  </button>
                  <span className="ml-auto flex gap-1">
                    <button disabled={busy} aria-label="Monter" onClick={() => run({ op: 'dish.move', id: d.id, dir: 'up' })} className="flex h-10 w-10 items-center justify-center rounded-full bg-char/5"><ArrowUp size={16} /></button>
                    <button disabled={busy} aria-label="Descendre" onClick={() => run({ op: 'dish.move', id: d.id, dir: 'down' })} className="flex h-10 w-10 items-center justify-center rounded-full bg-char/5"><ArrowDown size={16} /></button>
                  </span>
                </div>
              </li>
            ))}
          </ul>

          <button onClick={() => setSheet({ kind: 'dish' })} className="fixed bottom-24 right-5 z-40 flex items-center gap-2 rounded-full bg-tomato px-6 py-4 font-semibold text-white shadow-2xl md:bottom-6">
            <Plus size={20} /> Ajouter un plat
          </button>
        </>
      )}

      {/* ---- CATEGORIES ---- */}
      {tab === 'categories' && (
        <>
          <ul className="mt-5 space-y-3">
            {data.categories.map((c) => (
              <li key={c.id} className={`rounded-2xl bg-white p-4 shadow-sm ${c.visible ? '' : 'opacity-60'}`}>
                <p className="font-semibold">{c.title}</p>
                <p className="text-sm text-char/60">
                  {data.dishes.filter((d) => d.category_id === c.id).length} plats
                  {c.allow_supplements && ' · suppléments'}{!c.visible && ' · masquée'}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button onClick={() => setSheet({ kind: 'category', cat: c })} className={`${pill} bg-char text-white`}><Pencil size={15} /> Modifier</button>
                  <span className="ml-auto flex gap-1">
                    <button disabled={busy} aria-label="Monter" onClick={() => run({ op: 'category.move', id: c.id, dir: 'up' })} className="flex h-10 w-10 items-center justify-center rounded-full bg-char/5"><ArrowUp size={16} /></button>
                    <button disabled={busy} aria-label="Descendre" onClick={() => run({ op: 'category.move', id: c.id, dir: 'down' })} className="flex h-10 w-10 items-center justify-center rounded-full bg-char/5"><ArrowDown size={16} /></button>
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <button onClick={() => setSheet({ kind: 'category' })} className="fixed bottom-24 right-5 z-40 flex items-center gap-2 rounded-full bg-tomato px-6 py-4 font-semibold text-white shadow-2xl md:bottom-6">
            <Plus size={20} /> Ajouter une catégorie
          </button>
        </>
      )}

      {/* ---- SUPPLEMENTS ---- */}
      {tab === 'supps' && (
        <>
          <ul className="mt-5 space-y-3">
            {data.supplements.length === 0 && <p className="mt-10 text-center text-char/60">Aucun supplément.</p>}
            {data.supplements.map((s) => (
              <li key={s.id} className={`flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm ${s.available ? '' : 'opacity-60'}`}>
                <div>
                  <p className="font-semibold">{s.name}{!s.available && <span className="ml-2 text-xs text-char/50">(indisponible)</span>}</p>
                  <p className="text-sm text-char/60">+{money(s.price_cents / 100)}</p>
                </div>
                <button onClick={() => setSheet({ kind: 'supp', supp: s })} className={`${pill} bg-char text-white`}><Pencil size={15} /> Modifier</button>
              </li>
            ))}
          </ul>
          <button onClick={() => setSheet({ kind: 'supp' })} className="fixed bottom-24 right-5 z-40 flex items-center gap-2 rounded-full bg-tomato px-6 py-4 font-semibold text-white shadow-2xl md:bottom-6">
            <Plus size={20} /> Ajouter un supplément
          </button>
        </>
      )}

      {toast && (
        <div role="status" className={`fixed inset-x-4 top-20 z-[90] rounded-2xl px-5 py-4 text-center font-semibold shadow-xl md:left-1/2 md:right-auto md:w-96 md:-translate-x-1/2 ${toast.error ? 'bg-tomato text-white' : 'bg-green-600 text-white'}`}>
          {toast.msg}
        </div>
      )}

      <AnimatePresence>
        {sheet?.kind === 'dish' && (
          <SheetBox key="dish" title={sheet.dish ? 'Modifier le plat' : 'Nouveau plat'} onClose={() => setSheet(null)}>
            <DishForm
              dish={sheet.dish}
              categories={data.categories}
              defaultCategory={catId}
              busy={busy}
              onSave={save}
              onPhotoChanged={load}
              canTranslate={!!data.canTranslate}
              onDelete={sheet.dish ? () => ask('Supprimer ce plat ?', `« ${sheet.dish!.name} » sera supprimé définitivement.`, 'Supprimer', { op: 'dish.delete', id: sheet.dish!.id }) : undefined}
            />
          </SheetBox>
        )}
        {sheet?.kind === 'category' && (
          <SheetBox key="cat" title={sheet.cat ? 'Modifier la catégorie' : 'Nouvelle catégorie'} onClose={() => setSheet(null)}>
            <CategoryForm
              cat={sheet.cat}
              busy={busy}
              canTranslate={!!data.canTranslate}
              onSave={save}
              onDelete={
                sheet.cat
                  ? () => ask('Supprimer cette catégorie ?', `« ${sheet.cat!.title} » et ses ${data.dishes.filter((d) => d.category_id === sheet.cat!.id).length} plats seront supprimés définitivement.`, 'Tout supprimer', { op: 'category.delete', id: sheet.cat!.id })
                  : undefined
              }
            />
          </SheetBox>
        )}
        {sheet?.kind === 'supp' && (
          <SheetBox key="supp" title={sheet.supp ? 'Modifier le supplément' : 'Nouveau supplément'} onClose={() => setSheet(null)}>
            <SuppForm
              supp={sheet.supp}
              busy={busy}
              canTranslate={!!data.canTranslate}
              onSave={save}
              onDelete={sheet.supp ? () => ask('Supprimer ce supplément ?', `« ${sheet.supp!.name} » sera supprimé.`, 'Supprimer', { op: 'supplement.delete', id: sheet.supp!.id }) : undefined}
            />
          </SheetBox>
        )}
        {sheet?.kind === 'confirm' && (
          <SheetBox key="confirm" title={sheet.title} onClose={() => setSheet(null)}>
            <p className="text-char/70">{sheet.text}</p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button onClick={() => setSheet(null)} className="rounded-full border border-char/20 px-6 py-3.5 font-semibold">Annuler</button>
              <button disabled={busy} onClick={() => sheet.run()} className="rounded-full bg-tomato px-6 py-3.5 font-semibold text-white disabled:opacity-60">{sheet.label}</button>
            </div>
          </SheetBox>
        )}
      </AnimatePresence>
    </div>
  )
}