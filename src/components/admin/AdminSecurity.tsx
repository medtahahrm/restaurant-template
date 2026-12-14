'use client'
import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { usePolling } from '@/lib/hooks'
import { site } from '@/data/site'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Copy,
  Plus,
  ScanLine,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Trash2,
} from 'lucide-react'

type Device = { id: string; name: string; added: string }
type Status = { enabled: boolean; devices: Device[]; required: boolean; aal: string }
// What the page is showing
type View =
  | { k: 'home' }
  | { k: 'setup'; step: 1 | 2 | 3; qr?: string; secret?: string; name?: string }
  | { k: 'done' }
  | { k: 'remove'; device: Device }
  | { k: 'disable' }

const APP_STORE = 'https://apps.apple.com/app/google-authenticator/id388497605'
const PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2'

const field = 'w-full rounded-xl border border-stone-300 bg-white px-4 py-3.5 text-base text-stone-900 outline-none focus:border-tomato'
const card = 'rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5 md:p-6'
const primary = 'flex w-full items-center justify-center gap-2 rounded-full bg-tomato px-6 py-4 text-base font-bold text-white disabled:opacity-50'
const secondary = 'flex w-full items-center justify-center gap-2 rounded-full border-2 border-stone-300 px-6 py-3.5 text-base font-bold disabled:opacity-50'
const longDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

function CodeInput({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <input
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      autoFocus={autoFocus}
      placeholder="000000"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
      className={`${field} text-center text-3xl font-bold tracking-[0.4em]`}
      aria-label="Code à 6 chiffres"
    />
  )
}

function Steps({ step }: { step: 1 | 2 | 3 }) {
  const labels = ['Installer', 'Confirmer', 'Scanner']
  return (
    <ol className="flex items-center gap-2" aria-label={`Étape ${step} sur 3`}>
      {labels.map((l, i) => {
        const n = i + 1
        const state = n < step ? 'done' : n === step ? 'now' : 'next'
        return (
          <li key={l} className="flex flex-1 flex-col items-center gap-1">
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${
                state === 'done' ? 'bg-green-600 text-white' : state === 'now' ? 'bg-tomato text-white' : 'bg-stone-200 text-stone-500'
              }`}
            >
              {state === 'done' ? '✓' : n}
            </span>
            <span className={`text-xs font-semibold ${state === 'next' ? 'text-stone-400' : 'text-stone-700'}`}>{l}</span>
          </li>
        )
      })}
    </ol>
  )
}

function Faq() {
  const items: [string, React.ReactNode][] = [
    [
      'C’est quoi, la double authentification ?',
      'En plus du mot de passe, on vous demande un code à 6 chiffres affiché sur votre téléphone. Même si quelqu’un découvre votre mot de passe, il ne peut pas entrer sans votre téléphone.',
    ],
    ['Où trouver le code ?', `Ouvrez l’application Google Authenticator : le code est sous la ligne « ${site.name} ».`],
    [
      'Le code ne marche pas ?',
      'Il change toutes les 30 secondes : tapez celui affiché maintenant. Vérifiez aussi que l’heure du téléphone est réglée automatiquement (Réglages → Date et heure → Automatique).',
    ],
    [
      'J’ai changé de téléphone ou je l’ai perdu ?',
      'Connectez-vous avec votre téléphone de secours, puis retirez l’ancien ici et ajoutez le nouveau. C’est pour ça qu’on conseille d’enregistrer 2 téléphones. Sans téléphone de secours, contactez la personne qui a installé le site.',
    ],
    [
      'Je peux utiliser une autre application ?',
      'Oui : Microsoft Authenticator, Authy ou l’app « Mots de passe » de l’iPhone fonctionnent aussi. Les étapes sont presque les mêmes.',
    ],
  ]
  return (
    <section className={`${card} mt-5`}>
      <h2 className="text-lg font-bold">Questions fréquentes</h2>
      <div className="mt-2 divide-y divide-stone-100">
        {items.map(([q, a]) => (
          <details key={q} className="group py-3">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
              {q}
              <ChevronRight size={18} className="shrink-0 text-stone-400 transition group-open:rotate-90" />
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">{a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

export default function AdminSecurity({ locked = false }: { locked?: boolean }) {
  const router = useRouter()
  const [status, setStatus] = useState<Status | null>(null)
  const [view, setView] = useState<View>({ k: 'home' })
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/security', { cache: 'no-store' })
    if (res.status === 401) return router.refresh()
    if (res.ok) setStatus(await res.json())
  }, [router])
  usePolling(load)

  const go = (v: View) => {
    setView(v)
    setPassword('')
    setCode('')
    setError('')
    setCopied(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const call = async (payload: object) => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/admin/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? 'Une erreur est survenue.')
        return null
      }
      return data
    } catch {
      setError('Pas de connexion internet. Réessayez.')
      return null
    } finally {
      setBusy(false)
    }
  }

  const enabled = !!status?.enabled
  const adding = enabled // adding a backup phone needs the current code too

  const showQr = async (e: React.FormEvent) => {
    e.preventDefault()
    const data = await call({ step: 'start', password, code, name })
    if (data) {
      setView({ k: 'setup', step: 3, qr: data.qr, secret: data.secret, name: data.name })
      setPassword('')
      setCode('')
    }
  }

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (await call({ step: 'verify', code })) {
      go({ k: 'done' })
      setName('')
      await load()
      router.refresh()
    }
  }

  const removeOrDisable = async (e: React.FormEvent) => {
    e.preventDefault()
    const payload =
      view.k === 'remove' ? { step: 'remove', factorId: view.device.id, password, code } : { step: 'disable', password, code }
    if (await call(payload)) {
      go({ k: 'home' })
      await load()
      router.refresh()
    }
  }

  const copySecret = async (s: string) => {
    try {
      await navigator.clipboard.writeText(s)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const err = error && (
    <p role="alert" className="flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
      <AlertTriangle size={18} className="mt-0.5 shrink-0" /> {error}
    </p>
  )

  return (
    <div className="mx-auto max-w-xl px-4 pb-28 pt-6 md:pb-10">
      <h1 className="font-display text-3xl font-bold">Sécurité</h1>
      <p className="mt-1 text-stone-600">Protégez l’accès aux commandes et aux données de vos clients.</p>

      {!status ? (
        <p className="mt-10 text-center text-stone-500">Chargement…</p>
      ) : view.k === 'home' ? (
        <>
          {/* Status */}
          <section className={`${card} mt-5 ${enabled ? 'ring-2 ring-green-600/30' : 'ring-2 ring-amber-400/50'}`}>
            {enabled ? (
              <>
                <p className="flex items-center gap-3 text-xl font-bold text-green-700">
                  <ShieldCheck size={28} /> Protection activée
                </p>
                <p className="mt-2 text-stone-600">
                  À chaque connexion, on vous demande votre mot de passe <strong>et</strong> le code à 6 chiffres de votre téléphone.
                </p>
              </>
            ) : (
              <>
                <p className="flex items-center gap-3 text-xl font-bold text-amber-700">
                  <ShieldOff size={28} /> Protection désactivée
                </p>
                <p className="mt-2 text-stone-600">
                  Aujourd’hui, le mot de passe seul suffit pour entrer. Activez la double authentification : ça prend 3 minutes.
                  {locked && <strong> Elle est obligatoire pour accéder à l’espace restaurant.</strong>}
                </p>
                <button onClick={() => go({ k: 'setup', step: 1 })} className={`${primary} mt-5`}>
                  <ShieldCheck size={20} /> Activer la protection
                </button>
              </>
            )}
          </section>

          {/* Phones */}
          {enabled && (
            <section className={`${card} mt-5`}>
              <h2 className="text-lg font-bold">Vos téléphones</h2>
              <ul className="mt-3 space-y-2">
                {status.devices.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 rounded-2xl bg-stone-50 px-4 py-3">
                    <span className="flex min-w-0 items-center gap-3">
                      <Smartphone className="shrink-0 text-stone-500" />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{d.name}</span>
                        <span className="block text-xs text-stone-500">Ajouté le {longDate(d.added)}</span>
                      </span>
                    </span>
                    <button
                      onClick={() => go({ k: 'remove', device: d })}
                      className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold text-stone-600 ring-1 ring-stone-300 active:bg-stone-100"
                    >
                      <Trash2 size={15} /> Retirer
                    </button>
                  </li>
                ))}
              </ul>
              {status.devices.length === 1 && (
                <p className="mt-3 flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                  Conseil : ajoutez un 2e téléphone (le vôtre ou celui d’un responsable). Si vous perdez le premier, vous pourrez quand même entrer.
                </p>
              )}
              <div className="mt-4 space-y-2">
                <button onClick={() => go({ k: 'setup', step: 1 })} className={secondary}>
                  <Plus size={18} /> Ajouter un téléphone de secours
                </button>
                {status.required ? (
                  <p className="px-2 pt-2 text-center text-xs text-stone-500">
                    La protection est obligatoire sur ce site : elle ne peut pas être désactivée, mais vous pouvez changer de téléphone à tout moment.
                  </p>
                ) : (
                  <button onClick={() => go({ k: 'disable' })} className="w-full py-3 text-sm font-bold text-red-700 underline">
                    Désactiver la protection
                  </button>
                )}
              </div>
            </section>
          )}

          <Faq />
        </>
      ) : view.k === 'setup' ? (
        <section className={`${card} mt-5 space-y-5`}>
          <Steps step={view.step} />

          {view.step === 1 && (
            <>
              <div>
                <h2 className="text-xl font-bold">1. Installez l’application sur le téléphone</h2>
                <p className="mt-2 text-stone-600">
                  Sur le téléphone {adding ? 'à ajouter' : 'que vous gardez sur vous'}, installez l’application gratuite <strong>Google Authenticator</strong>.
                  Si elle est déjà installée, passez directement à la suite.
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <a href={APP_STORE} target="_blank" rel="noopener noreferrer" className={secondary}>
                  iPhone (App Store)
                </a>
                <a href={PLAY_STORE} target="_blank" rel="noopener noreferrer" className={secondary}>
                  Android (Google Play)
                </a>
              </div>
              <button onClick={() => setView({ k: 'setup', step: 2 })} className={primary}>
                C’est installé, continuer <ChevronRight size={20} />
              </button>
              <button onClick={() => go({ k: 'home' })} className="w-full text-sm font-semibold text-stone-500">Annuler</button>
            </>
          )}

          {view.step === 2 && (
            <form onSubmit={showQr} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold">2. Confirmez que c’est bien vous</h2>
                <p className="mt-2 text-stone-600">Tapez le mot de passe que vous utilisez pour entrer ici.</p>
              </div>
              <input
                type="password"
                required
                autoComplete="current-password"
                placeholder="Votre mot de passe"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={field}
              />
              {adding && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold">Et le code actuel de votre téléphone déjà enregistré :</p>
                  <CodeInput value={code} onChange={setCode} />
                </div>
              )}
              <div className="space-y-2">
                <p className="text-sm font-semibold">Nom du téléphone (pour le reconnaître plus tard)</p>
                <input
                  className={field}
                  maxLength={40}
                  placeholder={adding ? 'Ex : Téléphone de Marie' : 'Ex : Mon iPhone'}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              {err}
              <button disabled={busy || !password || (adding && code.length !== 6)} className={primary}>
                {busy ? 'Un instant…' : 'Afficher le QR code'}
              </button>
              <button type="button" onClick={() => setView({ k: 'setup', step: 1 })} className="w-full text-sm font-semibold text-stone-500">
                Retour
              </button>
            </form>
          )}

          {view.step === 3 && view.qr && (
            <form onSubmit={confirm} className="space-y-5">
              <div>
                <h2 className="text-xl font-bold">3. Scannez ce carré avec le téléphone</h2>
                <ol className="mt-3 space-y-2 text-stone-700">
                  <li className="flex gap-3"><b className="text-tomato">a.</b> Ouvrez <strong>Google Authenticator</strong>.</li>
                  <li className="flex gap-3"><b className="text-tomato">b.</b> Touchez le bouton <strong>+</strong> (en bas à droite).</li>
                  <li className="flex gap-3"><b className="text-tomato">c.</b> Choisissez <strong>« Scanner un code QR »</strong> et visez le carré ci-dessous.</li>
                </ol>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={view.qr} alt="QR code à scanner avec Google Authenticator" className="mx-auto h-56 w-56 rounded-2xl border-4 border-stone-900 bg-white p-2" />

              <details className="rounded-2xl bg-stone-50 p-4 text-sm">
                <summary className="flex cursor-pointer items-center gap-2 font-semibold">
                  <ScanLine size={16} /> Vous êtes sur ce même téléphone et ne pouvez pas scanner ?
                </summary>
                <ol className="mt-3 space-y-1.5 text-stone-700">
                  <li>1. Copiez la clé : <button type="button" onClick={() => copySecret(view.secret ?? '')} className="ml-1 inline-flex items-center gap-1 rounded-full bg-stone-900 px-3 py-1 text-xs font-bold text-white"><Copy size={12} /> {copied ? 'Copiée ✓' : 'Copier la clé'}</button></li>
                  <li>2. Dans Google Authenticator : <strong>+</strong> → <strong>« Saisir une clé de configuration »</strong>.</li>
                  <li>3. Nom : <strong>{site.name}</strong> · Clé : collez-la · puis <strong>Ajouter</strong>.</li>
                </ol>
                <p className="mt-2 break-all rounded-xl bg-white p-2 text-center font-mono text-xs text-stone-600 select-all">{view.secret}</p>
              </details>

              <div className="space-y-2">
                <p className="font-semibold">d. Tapez les 6 chiffres qui apparaissent sous « {site.name} » :</p>
                <CodeInput value={code} onChange={setCode} autoFocus />
                <p className="text-xs text-stone-500">Le code change toutes les 30 secondes : si l’un ne marche pas, tapez le suivant.</p>
              </div>
              {err}
              <button disabled={busy || code.length !== 6} className={primary}>
                {busy ? 'Vérification…' : 'Terminer l’activation'}
              </button>
              <button type="button" onClick={() => go({ k: 'home' })} className="w-full text-sm font-semibold text-stone-500">Annuler</button>
            </form>
          )}
        </section>
      ) : view.k === 'done' ? (
        <section className={`${card} mt-5 space-y-4 text-center`}>
          <CheckCircle2 size={56} className="mx-auto text-green-600" />
          <h2 className="text-2xl font-bold">C’est activé !</h2>
          <p className="text-stone-600">
            À la prochaine connexion, après le mot de passe, on vous demandera le code affiché dans Google Authenticator.
          </p>
          {status.devices.length < 2 && (
            <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Conseil : ajoutez maintenant un 2e téléphone de secours, au cas où vous perdriez celui-ci.
            </p>
          )}
          <button onClick={() => go({ k: 'home' })} className={primary}>Terminé</button>
        </section>
      ) : (
        <form onSubmit={removeOrDisable} className={`${card} mt-5 space-y-4`}>
          <h2 className="flex items-center gap-2 text-xl font-bold text-red-700">
            <AlertTriangle /> {view.k === 'remove' ? `Retirer « ${view.device.name} »` : 'Désactiver la protection'}
          </h2>
          <p className="text-stone-600">
            {view.k === 'remove'
              ? status.devices.length > 1
                ? 'Ce téléphone ne pourra plus servir à se connecter. Les autres restent actifs.'
                : 'C’est votre seul téléphone : la protection sera désactivée et le mot de passe seul suffira pour entrer.'
              : 'Le mot de passe seul suffira pour entrer. Tous les téléphones enregistrés seront retirés. Ce n’est pas conseillé.'}
          </p>
          <input
            type="password"
            required
            autoComplete="current-password"
            placeholder="Votre mot de passe"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={field}
          />
          <div className="space-y-2">
            <p className="text-sm font-semibold">Code actuel affiché dans Google Authenticator :</p>
            <CodeInput value={code} onChange={setCode} />
          </div>
          {err}
          <button
            disabled={busy || !password || code.length !== 6}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-red-700 px-6 py-4 font-bold text-white disabled:opacity-50"
          >
            {busy ? 'Un instant…' : view.k === 'remove' ? 'Retirer ce téléphone' : 'Désactiver'}
          </button>
          <button type="button" onClick={() => go({ k: 'home' })} className="w-full text-sm font-semibold text-stone-500">Annuler</button>
        </form>
      )}
    </div>
  )
}
