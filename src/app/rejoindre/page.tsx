import Logo from '@/components/Logo'
import JoinForm from './JoinForm'
import { readInvite } from '@/lib/auth'
import { site } from '@/data/site'

export const dynamic = 'force-dynamic'
export const metadata = { title: `Créer mon accès | ${site.name}`, robots: { index: false, follow: false } }

// Page opened from the invitation email: the new admin chooses a password
export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams
  const invite = readInvite(t)

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#14110f] px-4 py-24">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo size={70} />
        </div>
        <div className="rounded-3xl bg-white p-6 text-stone-900 shadow-2xl">
          {invite ? (
            <JoinForm token={t ?? ''} email={invite.email} invitedBy={invite.by} />
          ) : (
            <div className="space-y-3 text-center">
              <h1 className="font-display text-2xl font-bold">Lien expiré</h1>
              <p className="text-stone-600">
                Ce lien d’invitation n’est plus valable (il dure 48 heures). Demandez à la personne qui vous a invité de vous en envoyer un nouveau.
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
