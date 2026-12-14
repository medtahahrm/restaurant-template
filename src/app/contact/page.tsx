import { Accessibility, Clock, MapPin, Navigation, ParkingCircle, PawPrint, Phone, Wifi } from 'lucide-react'
import FacebookIcon from '@/components/FacebookIcon'
import InstagramIcon from '@/components/InstagramIcon'
import HoursList from '@/components/HoursList'
import OpenNow from '@/components/OpenNow'
import PageHero from '@/components/PageHero'
import Reveal from '@/components/Reveal'
import { dict } from '@/lib/i18n'
import { galleryPhoto } from '@/lib/gallery-photo'
import { getLocale } from '@/lib/locale'
import { site, mapsUrl } from '@/data/site'
import { pageMetadata, withSite } from '@/lib/seo'

export async function generateMetadata() {
  const t = dict[await getLocale()]
  return pageMetadata('/contact', withSite(t.contact.title), t.contact.sub)
}

const card =
  'flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-5 transition active:bg-white/10 md:hover:border-gold/50'
const iconBox = 'flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold'

const facilityIcons = [ParkingCircle, Wifi, Accessibility, PawPrint]

export default async function Contact() {
  const t = dict[await getLocale()].contact
  const tel = `tel:${site.phone.replace(/\s/g, '')}`

  return (
    <main className="min-h-screen bg-[#0d0b0a] text-white">
      <PageHero eyebrow={site.name} title={t.title} subtitle={t.sub} image={galleryPhoto('6')} />

      <section className="mx-auto grid max-w-6xl gap-6 px-4 pb-10 lg:grid-cols-2">
        <Reveal>
          <div className="space-y-3">
            <a href={tel} className={card}>
              <span className={iconBox}><Phone size={22} /></span>
              <span>
                <span className="block text-sm text-white/60">{t.phone}</span>
                <span dir="ltr" className="block text-lg font-semibold">{site.phone}</span>
              </span>
            </a>

            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={card}>
              <span className={iconBox}><MapPin size={22} /></span>
              <span>
                <span className="block text-sm text-white/60">{t.address}</span>
                <span dir="ltr" className="block font-semibold">{site.address}</span>
              </span>
            </a>

            {site.facebook && (
              <a href={site.facebook} target="_blank" rel="noopener noreferrer" className={card}>
                <span className={iconBox}><FacebookIcon className="h-5 w-5" /></span>
                <span>
                  <span className="block text-sm text-white/60">{t.fb}</span>
                  <span className="block font-semibold">{site.name}</span>
                </span>
              </a>
            )}

            {site.instagram && (
              <a href={site.instagram} target="_blank" rel="noopener noreferrer" className={card}>
                <span className={iconBox}><InstagramIcon className="h-5 w-5" /></span>
                <span>
                  <span className="block text-sm text-white/60">Instagram</span>
                  <span dir="ltr" className="block font-semibold">{site.instagramHandle}</span>
                </span>
              </a>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2">
              {t.facilities.map((label, i) => {
                const Icon = facilityIcons[i]
                return (
                  <div key={label} className="flex items-center gap-3 rounded-2xl border border-white/10 px-4 py-3 text-sm text-white/80">
                    <Icon size={18} className="shrink-0 text-gold" />
                    {label}
                  </div>
                )
              })}
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-3 font-display text-2xl font-bold">
                <Clock className="text-gold" /> {t.hours}
              </h2>
              <OpenNow />
            </div>
            <div className="mt-4">
              <HoursList />
            </div>
          </div>
        </Reveal>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <Reveal>
          <div className="overflow-hidden rounded-3xl border border-white/10">
            <iframe
              title={t.mapTitle}
              className="h-80 w-full border-0 [filter:invert(90%)_hue-rotate(180deg)_contrast(90%)] md:h-[26rem]"
              loading="lazy"
              src={`https://www.google.com/maps?q=${encodeURIComponent(`${site.name} ${site.address}`)}&output=embed`}
            />
          </div>
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex items-center justify-center gap-2 rounded-full bg-tomato px-8 py-4 font-semibold text-white active:opacity-80 md:inline-flex"
          >
            <Navigation size={18} /> {t.start}
          </a>
        </Reveal>
      </section>
    </main>
  )
}