'use client'
import { useState } from 'react'

type Copy = { placeholder: string; send: string; sending: string; sent: string; error: string }

// Private message after a disappointing order: goes to the restaurant by email only
export default function FeedbackForm({ token, note, copy }: { token: string; note: number; copy: Copy }) {
  const [message, setMessage] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (state === 'sending' || message.trim().length < 3) return
    setState('sending')
    setError('')
    try {
      const res = await fetch('/api/avis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, note, message }),
      })
      const out = await res.json().catch(() => ({}))
      if (!res.ok) {
        setState('idle')
        return setError(out.error ?? copy.error)
      }
      setState('sent')
    } catch {
      setState('idle')
      setError(copy.error)
    }
  }

  if (state === 'sent') {
    return <p className="rounded-2xl bg-green-500/15 p-5 text-center font-semibold text-green-300">{copy.sent}</p>
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <textarea
        required
        minLength={3}
        maxLength={1500}
        rows={5}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={copy.placeholder}
        className="w-full rounded-2xl border border-white/15 bg-white/5 p-4 text-base text-white placeholder:text-white/40 outline-none focus:border-gold"
      />
      {error && <p role="alert" className="text-sm font-semibold text-tomato">{error}</p>}
      <button
        disabled={state === 'sending' || message.trim().length < 3}
        className="w-full rounded-full bg-tomato px-6 py-4 font-semibold text-white disabled:opacity-50"
      >
        {state === 'sending' ? copy.sending : copy.send}
      </button>
    </form>
  )
}
