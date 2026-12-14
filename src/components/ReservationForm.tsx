'use client'
import { useMemo, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { useHydrated } from '@/lib/hooks'
import { useLocale, useT } from '@/components/LocaleProvider'
import { useSettings } from '@/components/SettingsProvider'
import Turnstile, { TURNSTILE_ON } from '@/components/Turnstile'
import { RESERVATION, reservationDays, type ReservationDay } from '@/lib/reservation-slots'
import { site } from '@/data/site'

type Done = { number: number; when: string; people: number; name: string; email: string; track?: string }

const input =
  'w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3.5 text-base text-white placeholder:text-white/35 outline-none focus:border-gold [color-scheme:dark] [&>option]:bg-[#1a1613] [&>option]:text-white'
const label = 'mb-1.5 block text-sm font-medium text-white/80'

export default function ReservationForm() {
  const { weekHours, closures } = useSettings()
  const t = useT().reserve
  const common = useT().common
  const locale = useLocale()
  const hydrated = useHydrated()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [pickedDay, setDay] = useState('')
  const [pickedTime, setTime] = useState('')
  const [people, setPeople] = useState(2)
  const [comment, setComment] = useState('')
  const [trap, setTrap] = useState('') // honeypot
  const [token, setToken] = useState('')
  const [resetKey, setResetKey] = useState(0)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<Done | null>(null)

  // Computed in the browser so the times match the visitor's current time
  const days = useMemo<ReservationDay[] | null>(
    () => (hydrated ? reservationDays(weekHours, closures, locale) : null),
    [hydrated, weekHours, closures, locale]
  )

  // The picked day/time, falling back to the first one available
  const dayObj = days?.find((d) => d.value === pickedDay) ?? days?.[0]
  const day = dayObj?.value ?? ''
  const time = dayObj?.times.includes(pickedTime) ? pickedTime : (dayObj?.times[0] ?? '')

  const changeDay = (v: string) => {
    setDay(v)
    setTime(days?.find((d) => d.value === v)?.times[0] ?? '')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (sending) return
    if (TURNSTILE_ON && !token) return setError(t.form.captcha)
    setError('')
    setSending(true)
    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, email, day, time, people, comment, website: trap, turnstile: token }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? t.form.generic)
        setToken('')
        setResetKey((k) => k + 1)
        return
      }
      setDone({ number: data.number, when: `${dayObj?.label} ${common.at} ${time}`, people, name, email, track: data.track })
    } catch {
      setError(t.form.conn)
    } finally {
      setSending(false)
    }
  }

  if (done) {
    return (
      <div className="space-y-5 rounded-3xl border border-white/10 bg-white/5 p-8 text-center">
        <CheckCircle2 className="mx-auto text-green-500" size={52} />
        <h2 className="font-display text-3xl font-bold">{t.form.doneTitle}</h2>
        <p className="text-lg font-semibold">{t.form.doneThanks(done.name, done.number)}</p>
        <div className="rounded-2xl border border-gold/40 bg-gold/10 p-4">
          <p className="text-sm text-white/60">{t.form.yourRequestBox}</p>
          <p className="mt-1 text-lg font-bold first-letter:uppercase text-gold">{done.when}</p>
          <p className="font-semibold">{t.form.persons(done.people)}</p>
        </div>
        <ul className="space-y-2 text-left text-sm text-white/70">
          <li>→ {t.form.step1}</li>
          <li>→ {t.form.step2} <strong className="text-white">{done.email}</strong>.</li>
        </ul>
        {done.track && (
          <a
            href={`/suivi/${done.track}`}
            className="block rounded-full border border-gold px-6 py-4 font-semibold text-gold active:bg-gold/10"
          >
            {t.form.track}
          </a>
        )}
      </div>
    )
  }

  if (days && days.length === 0) {
    return (
      <p className="rounded-3xl border border-white/10 bg-white/5 p-8 text-center">
        {t.form.noSlots} <strong dir="ltr" className="text-gold">{site.phone}</strong>.
      </p>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-8">
      <h2 className="font-display text-2xl font-bold">{t.form.yourRequest}</h2>

      <div>
        <label className={label}>{t.form.name}</label>
        <input required minLength={2} className={input} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={label}>{t.form.phone}</label>
          <input required type="tel" className={input} placeholder="+33 6 12 34 56 78" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div>
          <label className={label}>{t.form.email}</label>
          <input required type="email" className={input} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <div>
          <label className={label}>{t.form.date}</label>
          <select required className={input} value={day} onChange={(e) => changeDay(e.target.value)} disabled={!days}>
            {days?.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
          </select>
        </div>
        <div>
          <label className={label}>{t.form.time}</label>
          <select required className={input} value={time} onChange={(e) => setTime(e.target.value)} disabled={!days}>
            {dayObj?.times.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </div>
        <div>
          <label className={label}>{t.form.people}</label>
          <select className={input} value={people} onChange={(e) => setPeople(Number(e.target.value))}>
            {Array.from({ length: RESERVATION.maxParty }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className={label}>{t.form.remark}</label>
        <textarea rows={3} maxLength={300} className={input} value={comment} onChange={(e) => setComment(e.target.value)} />
      </div>

      {/* Honeypot: hidden from real users */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} className="hidden" aria-hidden="true" />

      <Turnstile onToken={setToken} resetKey={resetKey} theme="dark" />

      {error && (
        <p role="alert" className="rounded-xl bg-tomato/20 px-4 py-3 text-sm font-medium text-[#ff9a8a]">{error}</p>
      )}

      <button
        type="submit"
        disabled={sending || !days}
        className="w-full rounded-full bg-tomato px-8 py-4 text-lg font-semibold text-white transition active:scale-[0.99] disabled:opacity-60 md:hover:bg-gold md:hover:text-[#0d0b0a]"
      >
        {sending ? t.form.sending : t.form.send}
      </button>
      <p className="text-center text-xs text-white/50">{t.form.notYet}</p>
    </form>
  )
}