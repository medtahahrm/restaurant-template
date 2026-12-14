import { Database } from 'lucide-react'
import Logo from '@/components/Logo'

// Shown at /admin while the site runs in demo mode (no Supabase keys in .env.local yet)
export default function AdminSetupNeeded() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-char px-5 py-16 text-white">
      <div className="w-full max-w-lg">
        <Logo size={72} />
        <div className="mt-8 rounded-3xl border border-white/10 bg-white/5 p-7">
          <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-gold">
            <Database size={16} /> Mode démo
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold">Base de données à connecter</h1>
          <p className="mt-3 text-white/70">
            Le site public fonctionne déjà avec le menu de démonstration. Pour l’espace restaurant
            (commandes, réservations, menu, photos…), il faut une base Supabase gratuite :
          </p>
          <ol className="mt-5 space-y-3 text-sm text-white/85">
            <li><strong className="text-gold">1.</strong> Créez un projet sur supabase.com.</li>
            <li><strong className="text-gold">2.</strong> SQL Editor : collez <code className="rounded bg-black/30 px-1.5">supabase/setup.sql</code>, puis Run.</li>
            <li><strong className="text-gold">3.</strong> Copiez <code className="rounded bg-black/30 px-1.5">.env.example</code> en <code className="rounded bg-black/30 px-1.5">.env.local</code> et remplissez les clés Supabase.</li>
            <li><strong className="text-gold">4.</strong> Authentication : ajoutez votre utilisateur, mettez son email dans <code className="rounded bg-black/30 px-1.5">ADMIN_EMAILS</code>, redémarrez.</li>
          </ol>
          <p className="mt-5 text-sm text-white/50">Tout est détaillé dans le README, étape 2.</p>
        </div>
      </div>
    </main>
  )
}
