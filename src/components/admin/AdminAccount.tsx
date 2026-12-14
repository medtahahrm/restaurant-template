'use client'
import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, KeyRound, Mail, ShieldCheck, ShieldOff, Trash2, UserPlus, Users } from 'lucide-react'
import PasswordFields, { passwordRules } from '@/components/PasswordFields'
import { usePolling } from '@/lib/hooks'

type Member = { id: string; email: string; owner: boolean; me: boolean; twoFactor: boolean; since: string }
type Data = { email: string; team: Member[] }

const field = 'w-full rounded-xl border border-stone-300 bg-white px-4 py-3.5 text-base text-stone-900 outline-none focus:border-tomato'
const card = 'rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5 md:p-6'
const primary = 'flex w-full items-center justify-center gap-2 rounded-full bg-tomato px-6 py-4 text-base font-bold text-white disabled:opacity-50'
const longDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

function Note({ tone, children }: { tone: 'error' | 'ok'; children: React.ReactNode }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-2xl px-4 py-3 text-sm font-semibold ${tone === 'error' ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'}`}
    >
      {children}
    </p>
  )
}

export default function AdminAccount() {
  const router = useRouter()
  const [data, setData] = useState<Data | null>(null)

  // password
  const [pwStep, setPwStep] = useState<'idle' | 'code' | 'done'>('idle')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [pwError, setPwError] = useState('')
  const [pwBusy, setPwBusy] = useState(false)

  // team
  const [invite, setInvite] = useState('')
  const [teamMsg, setTeamMsg] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null)
  const [teamBusy, setTeamBusy] = useState(false)
  const [removing, setRemoving] = useState<Member | null>(null)

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/account', { cache: 'no-store' })
    if (res.status === 401) return router.refresh()
    if (res.ok) setData(await res.json())
  }, [router])
  usePolling(load)

  const post = async (payload: object) => {
    const res = await fetch('/api/admin/account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (res.status === 401) router.refresh()
    return { ok: res.ok, out: await res.json().catch(() => ({})) }
  }

  const sendCode = async () => {
    setPwBusy(true)
    setPwError('')
    const { ok, out } = await post({ op: 'password.code' })
    setPwBusy(false)
    if (!ok) return setPwError(out.error ?? 'Une erreur est survenue.')
    setPwStep('code')
  }

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwBusy(true)
    setPwError('')
    const { ok, out } = await post({ op: 'password.change', code, password, confirm })
    setPwBusy(false)
    if (!ok) return setPwError(out.error ?? 'Une erreur est survenue.')
    setPwStep('done')
    setCode('')
    setPassword('')
    setConfirm('')
  }

  const sendInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    setTeamBusy(true)
    setTeamMsg(null)
    const email = invite.trim()
    const { ok, out } = await post({ op: 'invite', email })
    setTeamBusy(false)
    if (!ok) return setTeamMsg({ tone: 'error', text: out.error ?? 'Une erreur est survenue.' })
    setTeamMsg({ tone: 'ok', text: `Invitation envoyée à ${email}. Le lien est valable 48 heures.` })
    setInvite('')
  }

  const remove = async () => {
    if (!removing) return
    setTeamBusy(true)
    const { ok, out } = await post({ op: 'remove', id: removing.id })
    setTeamBusy(false)
    setTeamMsg(ok ? { tone: 'ok', text: `${removing.email} n’a plus accès à l’espace restaurant.` } : { tone: 'error', text: out.error ?? 'Erreur.' })
    setRemoving(null)
    await load()
  }

  const ready = passwordRules(password, confirm, data?.email ?? '').every((r) => r.ok) && code.replace(/\D/g, '').length === 6

  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 pb-28 pt-6 md:pb-10">
      <div>
        <h1 className="font-display text-3xl font-bold">Mon compte</h1>
        <p className="mt-1 text-stone-600">Votre mot de passe et les personnes qui ont accès à l’espace restaurant.</p>
      </div>

      {/* Password */}
      <section className={`${card} space-y-4`}>
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <KeyRound size={20} className="text-tomato" /> Mon mot de passe
        </h2>

        {pwStep === 'idle' && (
          <>
            <p className="text-stone-600">
              Pour votre sécurité, on vous envoie d’abord un code par email{data && <> à <strong>{data.email}</strong></>}.
            </p>
            {pwError && <Note tone="error">{pwError}</Note>}
            <button onClick={sendCode} disabled={pwBusy || !data} className={primary}>
              <Mail size={18} /> {pwBusy ? 'Envoi…' : 'Changer mon mot de passe'}
            </button>
          </>
        )}

        {pwStep === 'code' && (
          <form onSubmit={changePassword} className="space-y-4">
            <Note tone="ok">Un code à 6 chiffres vient d’être envoyé à {data?.email}. Regardez aussi dans les spams.</Note>
            <div className="space-y-2">
              <p className="text-sm font-semibold">1. Code reçu par email</p>
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={7}
                placeholder="000 000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
                className={`${field} text-center text-2xl font-bold tracking-[0.3em]`}
              />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-semibold">2. Nouveau mot de passe</p>
              <PasswordFields password={password} confirm={confirm} email={data?.email ?? ''} onPassword={setPassword} onConfirm={setConfirm} inputClass={field} />
            </div>
            {pwError && <Note tone="error">{pwError}</Note>}
            <button disabled={!ready || pwBusy} className={primary}>
              {pwBusy ? 'Enregistrement…' : 'Enregistrer le nouveau mot de passe'}
            </button>
            <button type="button" onClick={sendCode} disabled={pwBusy} className="w-full text-sm font-semibold text-stone-500">
              Je n’ai pas reçu le code : renvoyer
            </button>
          </form>
        )}

        {pwStep === 'done' && (
          <div className="space-y-3 text-center">
            <CheckCircle2 size={44} className="mx-auto text-green-600" />
            <p className="font-bold">Mot de passe changé.</p>
            <p className="text-sm text-stone-600">Utilisez-le à la prochaine connexion. Un email de confirmation vous a été envoyé.</p>
            <button onClick={() => setPwStep('idle')} className="text-sm font-semibold text-stone-500 underline">Fermer</button>
          </div>
        )}
      </section>

      {/* Team */}
      <section className={`${card} space-y-4`}>
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Users size={20} className="text-tomato" /> Administrateurs
        </h2>
        {!data ? (
          <p className="text-stone-500">Chargement…</p>
        ) : (
          <ul className="space-y-2">
            {data.team.map((m) => (
              <li key={m.id} className="rounded-2xl bg-stone-50 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{m.email}</p>
                    <p className="mt-1 flex flex-wrap gap-1.5 text-xs font-bold">
                      {m.me && <span className="rounded-full bg-stone-900 px-2 py-0.5 text-white">Vous</span>}
                      {m.owner && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900">Propriétaire</span>}
                      {m.twoFactor ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-green-800"><ShieldCheck size={12} /> Protégé</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-red-800"><ShieldOff size={12} /> 2FA pas activée</span>
                      )}
                    </p>
                    <p className="mt-1 text-xs text-stone-500">Depuis le {longDate(m.since)}</p>
                  </div>
                  {!m.me && !m.owner && (
                    <button
                      onClick={() => setRemoving(m)}
                      className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold text-stone-600 ring-1 ring-stone-300"
                    >
                      <Trash2 size={15} /> Retirer
                    </button>
                  )}
                </div>
                {removing?.id === m.id && (
                  <div className="mt-3 space-y-2 rounded-2xl bg-red-50 p-3">
                    <p className="text-sm font-semibold text-red-800">Retirer l’accès de {m.email} ? Cette personne ne pourra plus se connecter.</p>
                    <div className="flex gap-2">
                      <button onClick={remove} disabled={teamBusy} className="flex-1 rounded-full bg-red-700 px-4 py-2.5 text-sm font-bold text-white">
                        Oui, retirer
                      </button>
                      <button onClick={() => setRemoving(null)} className="flex-1 rounded-full px-4 py-2.5 text-sm font-bold ring-1 ring-stone-300">
                        Annuler
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={sendInvite} className="space-y-3 border-t border-stone-100 pt-4">
          <p className="flex items-center gap-2 font-bold"><UserPlus size={18} /> Inviter un administrateur</p>
          <p className="text-sm text-stone-600">
            La personne reçoit un email avec un lien pour choisir son mot de passe. À sa première connexion, elle devra activer la double authentification.
          </p>
          <input
            type="email"
            required
            inputMode="email"
            autoComplete="off"
            placeholder="email@exemple.com"
            value={invite}
            onChange={(e) => setInvite(e.target.value)}
            className={field}
          />
          {teamMsg && <Note tone={teamMsg.tone}>{teamMsg.text}</Note>}
          <button disabled={teamBusy || !invite.includes('@')} className={primary}>
            <Mail size={18} /> {teamBusy ? 'Envoi…' : 'Envoyer l’invitation'}
          </button>
        </form>
      </section>
    </div>
  )
}
