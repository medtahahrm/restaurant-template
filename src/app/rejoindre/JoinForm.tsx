'use client'
import { useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, UserPlus } from 'lucide-react'
import PasswordFields, { passwordRules } from '@/components/PasswordFields'

const field = 'w-full rounded-xl border border-stone-300 bg-white px-4 py-3.5 text-base text-stone-900 outline-none focus:border-tomato'

export default function JoinForm({ token, email, invitedBy }: { token: string; email: string; invitedBy: string }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const ready = passwordRules(password, confirm, email).every((r) => r.ok)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ready || busy) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/invitation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password, confirm }),
      })
      const out = await res.json().catch(() => ({}))
      if (!res.ok) return setError(out.error ?? 'Une erreur est survenue.')
      setDone(true)
    } catch {
      setError('Pas de connexion internet. Réessayez.')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div className="space-y-4 text-center">
        <CheckCircle2 size={52} className="mx-auto text-green-600" />
        <h1 className="font-display text-2xl font-bold">Votre accès est prêt</h1>
        <p className="text-stone-600">
          Connectez-vous avec <strong>{email}</strong> et votre nouveau mot de passe. On vous guidera ensuite pour protéger le compte avec votre téléphone.
        </p>
        <Link href="/admin" className="block rounded-full bg-tomato px-6 py-4 font-bold text-white">
          Se connecter
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 font-display text-2xl font-bold">
          <UserPlus className="text-tomato" /> Créer mon accès
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          <strong>{invitedBy}</strong> vous invite dans l’espace restaurant. Choisissez votre mot de passe.
        </p>
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">Votre email</p>
        <p className="rounded-xl bg-stone-100 px-4 py-3 text-stone-700">{email}</p>
      </div>
      <PasswordFields password={password} confirm={confirm} email={email} onPassword={setPassword} onConfirm={setConfirm} inputClass={field} />
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{error}</p>}
      <button disabled={!ready || busy} className="w-full rounded-full bg-tomato px-6 py-4 font-bold text-white disabled:opacity-50">
        {busy ? 'Création…' : 'Créer mon accès'}
      </button>
    </form>
  )
}
