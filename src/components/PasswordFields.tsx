'use client'
import { useState } from 'react'
import { Check, Eye, EyeOff, X } from 'lucide-react'

// New password + confirmation, with the rules ticked live so beginners see what's missing
export function passwordRules(pw: string, confirm: string, email: string) {
  const name = email.split('@')[0]?.toLowerCase() ?? ''
  return [
    { ok: pw.length >= 10, label: 'Au moins 10 caractères' },
    { ok: /[a-zA-Z]/.test(pw) && /\d/.test(pw), label: 'Des lettres et au moins un chiffre' },
    { ok: pw.length > 0 && !(name.length >= 3 && pw.toLowerCase().includes(name)), label: 'Ne contient pas votre email' },
    { ok: pw.length > 0 && pw === confirm, label: 'Les deux mots de passe sont identiques' },
  ]
}

export default function PasswordFields({
  password,
  confirm,
  email,
  onPassword,
  onConfirm,
  inputClass,
}: {
  password: string
  confirm: string
  email: string
  onPassword: (v: string) => void
  onConfirm: (v: string) => void
  inputClass: string
}) {
  const [show, setShow] = useState(false)
  const rules = passwordRules(password, confirm, email)
  return (
    <div className="space-y-3">
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Nouveau mot de passe"
          value={password}
          onChange={(e) => onPassword(e.target.value)}
          className={`${inputClass} pr-12`}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-stone-500"
        >
          {show ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
      <input
        type={show ? 'text' : 'password'}
        autoComplete="new-password"
        placeholder="Retapez le nouveau mot de passe"
        value={confirm}
        onChange={(e) => onConfirm(e.target.value)}
        className={inputClass}
      />
      <ul className="space-y-1 text-sm">
        {rules.map((r) => (
          <li key={r.label} className={`flex items-center gap-2 ${r.ok ? 'text-green-700' : 'text-stone-500'}`}>
            {r.ok ? <Check size={16} /> : <X size={16} />} {r.label}
          </li>
        ))}
      </ul>
    </div>
  )
}
