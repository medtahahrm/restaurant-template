import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Phone } from 'lucide-react'
import FeedbackForm from '@/components/FeedbackForm'
import PageHero from '@/components/PageHero'
import { db } from '@/lib/supabase'
import { getLocale } from '@/lib/locale'
import type { BaseLocale } from '@/lib/i18n'
import type { FeedbackCopy } from '@/lib/locales/types'
import { SERVER_TEXTS } from '@/lib/locales/server'
import { site } from '@/data/site'

export const dynamic = 'force-dynamic'
export const metadata = { title: `Votre avis | ${site.name}`, robots: { index: false, follow: false } }

// Where the stars in the "how was it?" email lead.
// 4-5 stars: thank you + Google review link. 1-3 stars: private message to the restaurant.
// Other languages: src/lib/locales/server
const COPY: Record<BaseLocale, FeedbackCopy> = {
  fr: {
    eyebrow: 'Votre avis',
    pick: 'Comment était votre commande ?',
    labels: ['Décevant', 'Moyen', 'Bien', 'Très bien', 'Excellent'],
    goodTitle: 'Merci, ça nous fait très plaisir !',
    goodText: 'Pourriez-vous le dire aussi sur Google ? Cela prend une minute et aide énormément un petit restaurant comme le nôtre.',
    google: 'Laisser un avis sur Google',
    goodNoGoogle: 'Toute l’équipe vous remercie. À très bientôt !',
    badTitle: 'Désolés que ce ne soit pas parfait',
    badText: 'Dites-nous ce qui n’a pas été. Votre message arrive directement au restaurant, il n’est pas publié.',
    call: 'Ou appelez-nous',
    change: 'Changer ma note',
    form: {
      placeholder: 'Ce qui n’a pas été (cuisson, attente, plat manquant…)',
      send: 'Envoyer au restaurant',
      sending: 'Envoi…',
      sent: 'Merci, votre message a bien été transmis au restaurant. Nous revenons vers vous si besoin.',
      error: 'Envoi impossible. Réessayez ou appelez-nous.',
    },
    goodAsk: 'Un petit mot pour l’équipe ? (facultatif)',
    goodPlaceholder: 'Ce qui vous a plu : la pizza, l’accueil, l’attente…',
    goodSent: 'Merci, votre message a bien été transmis à toute l’équipe !',
  },
  en: {
    eyebrow: 'Your feedback',
    pick: 'How was your order?',
    labels: ['Poor', 'Average', 'Good', 'Very good', 'Excellent'],
    goodTitle: 'Thank you, that makes our day!',
    goodText: 'Could you say it on Google too? It takes a minute and really helps a small restaurant like ours.',
    google: 'Leave a Google review',
    goodNoGoogle: 'The whole team thanks you. See you soon!',
    badTitle: 'Sorry it wasn’t perfect',
    badText: 'Tell us what went wrong. Your message goes straight to the restaurant and is not published.',
    call: 'Or call us',
    change: 'Change my rating',
    form: {
      placeholder: 'What went wrong (cooking, waiting time, missing item…)',
      send: 'Send to the restaurant',
      sending: 'Sending…',
      sent: 'Thank you, your message has been passed on to the restaurant. We’ll get back to you if needed.',
      error: 'Could not send. Please try again or call us.',
    },
    goodAsk: 'A few words for the team? (optional)',
    goodPlaceholder: 'What you liked: the pizza, the welcome, the waiting time…',
    goodSent: 'Thank you, your message has been passed on to the whole team!',
  },
  de: {
    eyebrow: 'Ihre Meinung',
    pick: 'Wie war Ihre Bestellung?',
    labels: ['Enttäuschend', 'Mittel', 'Gut', 'Sehr gut', 'Ausgezeichnet'],
    goodTitle: 'Danke, das freut uns sehr!',
    goodText: 'Würden Sie das auch auf Google sagen? Es dauert eine Minute und hilft einem kleinen Restaurant wie unserem sehr.',
    google: 'Google-Bewertung schreiben',
    goodNoGoogle: 'Das ganze Team dankt Ihnen. Bis bald!',
    badTitle: 'Schade, dass nicht alles gepasst hat',
    badText: 'Sagen Sie uns, was nicht gut war. Ihre Nachricht geht direkt an das Restaurant und wird nicht veröffentlicht.',
    call: 'Oder rufen Sie uns an',
    change: 'Bewertung ändern',
    form: {
      placeholder: 'Was war nicht gut (Garzeit, Wartezeit, fehlendes Gericht…)',
      send: 'An das Restaurant senden',
      sending: 'Wird gesendet…',
      sent: 'Danke, Ihre Nachricht wurde an das Restaurant weitergeleitet. Wir melden uns bei Bedarf.',
      error: 'Senden nicht möglich. Bitte erneut versuchen oder uns anrufen.',
    },
    goodAsk: 'Ein paar Worte für das Team? (optional)',
    goodPlaceholder: 'Was Ihnen gefallen hat: die Pizza, der Empfang, die Wartezeit…',
    goodSent: 'Danke, Ihre Nachricht wurde an das ganze Team weitergeleitet!',
  },
}

function Stars({ token, current, labels }: { token: string; current: number; labels: string[] }) {
  return (
    <div className="flex justify-center gap-1 sm:gap-3">
      {labels.map((label, i) => (
        <Link
          key={label}
          href={`/avis/${token}?note=${i + 1}`}
          className="flex w-16 flex-col items-center rounded-2xl py-2 active:bg-white/10"
          aria-label={`${i + 1}/5 – ${label}`}
        >
          <span className={`text-4xl leading-none ${i < current ? 'text-gold' : 'text-white/25'}`}>★</span>
          <span className="mt-1.5 text-center text-[11px] leading-tight text-white/60">{label}</span>
        </Link>
      ))}
    </div>
  )
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<{ note?: string }>
}) {
  const { token } = await params
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound()

  const { data } = await db().from('orders').select('number,status,customer_name').eq('public_token', token).maybeSingle()
  const order = data as { number: number; status: string; customer_name: string } | null
  if (!order || order.status !== 'completed') notFound()

  const locale = await getLocale()
  const t = locale === 'fr' || locale === 'en' || locale === 'de' ? COPY[locale] : SERVER_TEXTS[locale].feedback
  const n = Number((await searchParams).note)
  const note = Number.isInteger(n) && n >= 1 && n <= 5 ? n : 0
  const tel = `tel:${site.phone.replace(/\s/g, '')}`

  return (
    <main className="min-h-screen bg-[#0d0b0a] text-white">
      <PageHero compact eyebrow={t.eyebrow} title={note ? `${note}/5` : t.pick} />
      <div className="mx-auto max-w-xl space-y-6 px-4 pb-24">
        {!note && (
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <Stars token={token} current={0} labels={t.labels} />
          </div>
        )}

        {note >= 4 && (
          <div className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-6 text-center">
            <h2 className="font-display text-2xl font-bold">{t.goodTitle}</h2>
            {site.reviewUrl ? (
              <>
                <p className="text-white/75">{t.goodText}</p>
                <a
                  href={site.reviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-full bg-tomato px-6 py-4 font-semibold text-white active:opacity-80"
                >
                  {t.google} ★★★★★
                </a>
              </>
            ) : (
              <p className="text-white/75">{t.goodNoGoogle}</p>
            )}
            {/* Optional compliment for the team: emailed to the restaurant, never published */}
            <div className="space-y-3 border-t border-white/10 pt-5 text-start">
              <p className="font-semibold text-white/90">{t.goodAsk}</p>
              <FeedbackForm token={token} note={note} copy={{ ...t.form, placeholder: t.goodPlaceholder, sent: t.goodSent }} />
            </div>
          </div>
        )}

        {note >= 1 && note <= 3 && (
          <div className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-6">
            <h2 className="font-display text-2xl font-bold">{t.badTitle}</h2>
            <p className="text-white/75">{t.badText}</p>
            <FeedbackForm token={token} note={note} copy={t.form} />
            <a href={tel} className="flex items-center justify-center gap-2 rounded-full border border-white/30 px-6 py-3.5 font-semibold active:bg-white/10">
              <Phone size={18} /> {t.call} · <span dir="ltr">{site.phone}</span>
            </a>
          </div>
        )}

        {note > 0 && (
          <div className="text-center">
            <p className="mb-2 text-sm text-white/50">{t.change}</p>
            <Stars token={token} current={note} labels={t.labels} />
          </div>
        )}
      </div>
    </main>
  )
}
