import { MailCheck, Phone, PhoneCall, Send, Clock } from 'lucide-react'
import HoursList from '@/components/HoursList'
import PageHero from '@/components/PageHero'
import ReservationForm from '@/components/ReservationForm'
import { dict } from '@/lib/i18n'
import { galleryPhoto } from '@/lib/gallery-photo'
import { getLocale } from '@/lib/locale'
import { RESERVATION } from '@/lib/reservation-slots'
import { site } from '@/data/site'
import { pageMetadata, withSite } from '@/lib/seo'

export async function generateMetadata() {
  const t = dict[await getLocale()]
  return pageMetadata('/reserver', withSite(t.reserve.title), t.reserve.sub)
}

const stepIcons = [Send, PhoneCall, MailCheck]

export default async function Reserver() {
  const t = dict[await getLocale()].reserve

  return (
    <main className="min-h-screen bg-[#0d0b0a] text-white">
      <PageHero eyebrow={site.name} title={t.title} subtitle={t.sub} image={galleryPhoto('2')} />

      <section className="mx-auto grid max-w-6xl gap-8 px-4 pb-20 lg:grid-cols-[1fr_1.2fr]">
        {/* The form comes first on phones */}
        <div className="order-1 lg:order-2">
          <ReservationForm />
        </div>

        <div className="order-2 space-y-6 lg:order-1">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <h2 className="font-display text-2xl font-bold">{t.howTitle}</h2>
            <ol className="mt-5 space-y-5">
              {t.steps.map((s, i) => {
                const Icon = stepIcons[i]
                return (
                  <li key={s.title} className="flex gap-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold">
                      <Icon size={20} />
                    </span>
                    <span>
                      <span className="block font-semibold">{i + 1}. {s.title}</span>
                      <span className="block text-sm text-white/60">{s.text}</span>
                    </span>
                  </li>
                )
              })}
            </ol>
          </div>

          <a
            href={`tel:${site.phone.replace(/\s/g, '')}`}
            className="flex items-center gap-4 rounded-3xl border border-gold/40 bg-gold/10 p-6 active:bg-gold/20"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gold text-[#0d0b0a]">
              <Phone size={22} />
            </span>
            <span>
              <span className="block text-sm text-white/70">{t.bigTitle(RESERVATION.maxParty)}</span>
              <span dir="ltr" className="block text-xl font-bold text-gold">{site.phone}</span>
            </span>
          </a>

          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <h2 className="flex items-center gap-3 font-display text-2xl font-bold">
              <Clock className="text-gold" /> {t.hoursTitle}
            </h2>
            <div className="mt-3">
              <HoursList />
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}