'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, KeyRound, Lock } from 'lucide-react'
import Logo from '@/components/Logo'
import { site } from '@/data/site'

const field =
  'w-full rounded-xl border border-stone-300 bg-white px-4 py-3.5 text-base text-stone-900 outline-none focus:border-tomato'

export default function AdminLogin() {
  const router = useRouter()
  const [step, setStep] = useState<'login' | 'code'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const call = async (url: string, payload: object) => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? 'Erreur de connexion.')
        if (data.expired) {
          setStep('login')
          setCode('')
        }
        return null
      }
      return data
    } catch {
      setError('Connexion impossible.')
      return null
    } finally {
      setLoading(false)
    }
  }

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    const data = await call('/api/admin/login', { email, password })
    if (!data) return
    if (data.step === '2fa') setStep('code')
    else router.refresh()
  }

  const submitCode = async (e: React.FormEvent) => {
    e.preventDefault()
    const data = await call('/api/admin/login/2fa', { code })
    if (data) router.refresh()
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#0d0b0a] px-5 py-10">
      <Logo size={88} />

      <div className="mt-8 w-full max-w-sm rounded-3xl bg-white p-7 shadow-2xl">
        <div className="flex items-center gap-3">
          {step === 'login' ? <Lock className="text-tomato" /> : <KeyRound className="text-tomato" />}
          <h1 className="font-display text-2xl font-bold text-stone-900">
            {step === 'login' ? 'Espace restaurant' : 'Double authentification'}
          </h1>
        </div>

        {step === 'login' ? (
          <form onSubmit={submitLogin} className="mt-6 space-y-4">
            <input
              type="email"
              required
              autoFocus
              autoComplete="username"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={field}
            />
            <input
              type="password"
              required
              autoComplete="current-password"
              placeholder="Mot de passe"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={field}
            />
            {error && <p role="alert" className="text-sm font-medium text-tomato">{error}</p>}
            <button disabled={loading} className="w-full rounded-full bg-tomato px-6 py-4 font-semibold text-white disabled:opacity-60">
              {loading ? 'Connexion…' : 'Se connecter'}
            </button>
          </form>
        ) : (
          <form onSubmit={submitCode} className="mt-6 space-y-4">
            <div className="rounded-2xl bg-stone-50 p-4 text-sm text-stone-700">
              <p className="font-semibold">Sur votre téléphone :</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                <li>Ouvrez l’application <strong>Google Authenticator</strong>.</li>
                <li>Regardez la ligne <strong>{site.name}</strong>.</li>
                <li>Tapez ici les 6 chiffres affichés (ils changent toutes les 30 secondes).</li>
              </ol>
            </div>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              autoFocus
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              className={`${field} text-center text-2xl tracking-[0.5em]`}
            />
            {error && <p role="alert" className="text-sm font-medium text-tomato">{error}</p>}
            <button disabled={loading || code.length !== 6} className="w-full rounded-full bg-tomato px-6 py-4 font-semibold text-white disabled:opacity-60">
              {loading ? 'Vérification…' : 'Valider'}
            </button>
            <button type="button" onClick={() => { setStep('login'); setCode(''); setError('') }} className="w-full text-sm text-stone-500">
              Retour
            </button>
          </form>
        )}
      </div>

      <Link href="/" className="mt-6 inline-flex items-center gap-2 text-sm text-white/60">
        <ArrowLeft size={14} /> Retour au site
      </Link>
    </main>
  )
}