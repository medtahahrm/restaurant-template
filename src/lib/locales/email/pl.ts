import type { EmailText } from '@/lib/email-i18n'
import { site } from '@/data/site'

const osoby = (n: number) => {
  if (n === 1) return 'osoba'
  const last = n % 10
  const lastTwo = n % 100
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? 'osoby' : 'osób'
}

const t: EmailText = {
  nav: { menu: 'Menu', book: 'Rezerwacja', contact: 'Kontakt' },
  photoAlt: (s) => `Pizza z pieca opalanego drewnem w ${s}`,
  help: (ph) => `Masz pytanie? Zadzwoń pod numer ${ph}, jesteśmy do Twojej dyspozycji.`,
  tagline: 'Domowa kuchnia włoska',
  total: 'Razem',
  vatIncluded: `w tym ${site.vatPercent}% VAT`,
  reasonLabel: 'Powód:',
  question: (ph) => `W razie pytań zadzwoń pod numer ${ph}.`,
  order: {
    label: 'Zamówienie',
    pickup: 'Odbiór',
    address: 'Adres',
    payment: 'Płatność',
    pay: { cash: 'Gotówka przy odbiorze', card: 'Karta przy ladzie', online: 'Zapłacono online kartą' },
    no: (n) => `nr ${n}`,
    footer: (n, s) => `Otrzymujesz ten e-mail w związku z zamówieniem nr ${n} w ${s}.`,
    track: 'Śledź moje zamówienie',
    addCalendar: 'Dodaj do kalendarza',
    calTitle: (n, s) => `Odbiór zamówienia nr ${n} – ${s}`,
    accepted: {
      subject: (n, w) => `Zamówienie nr ${n} potwierdzone – odbiór ${w}`,
      preheader: (f, w) => `Dziękujemy ${f}! Zamówienie będzie gotowe: ${w}.`,
      status: 'Zamówienie potwierdzone',
      title: (f) => `Dziękujemy ${f}, już przygotowujemy!`,
      body: (name) => `Dzień dobry ${name}, Twoje zamówienie jest potwierdzone. Nasi pizzaiolo przygotowują je na wybraną godzinę.`,
    },
    ready: {
      subject: (n) => `Zamówienie nr ${n} gotowe 🍕`,
      preheader: (n) => `Twoje zamówienie nr ${n} czeka na Ciebie w restauracji.`,
      status: 'Gotowe do odbioru',
      title: 'Twoje zamówienie jest gotowe!',
      body: (name, n) => `Dzień dobry ${name}, Twoje zamówienie nr ${n} właśnie wyjechało z pieca i czeka przy ladzie. Smacznego!`,
    },
    refused: {
      subject: (n) => `Zamówienie nr ${n} nieprzyjęte`,
      preheader: (n) => `Nie mogliśmy przyjąć Twojego zamówienia nr ${n}.`,
      status: 'Nieprzyjęte',
      title: 'Nie mogliśmy przyjąć Twojego zamówienia',
      body: (name, n) => `Dzień dobry ${name}, bardzo nam przykro: Twoje zamówienie nr ${n} nie mogło zostać przyjęte. Nie zostaniesz obciążony żadną kwotą.`,
      help: (ph) => `Zadzwoń pod numer ${ph}, może znajdziemy rozwiązanie.`,
      cta: 'Zobacz menu',
    },
    cancelled: {
      subject: (n) => `Zamówienie nr ${n} anulowane`,
      preheader: (n) => `Twoje zamówienie nr ${n} zostało anulowane.`,
      status: 'Anulowane',
      title: 'Twoje zamówienie zostało anulowane',
      body: (name, n) => `Dzień dobry ${name}, Twoje zamówienie nr ${n} zostało anulowane.`,
      cta: 'Zamów ponownie',
    },
  },
  review: {
    subject: (f) => `${f}, jak smakowało?`,
    preheader: 'Jedno kliknięcie w gwiazdkę i gotowe.',
    title: (f) => `Jak oceniasz zamówienie, ${f}?`,
    body: (f, s, n) => `Dzień dobry ${f}, dziękujemy za zamówienie w ${s} (zamówienie nr ${n}). Dotknij gwiazdki, aby powiedzieć nam, jak było:`,
    problem: (ph) => `Coś poszło nie tak? Napisz nam bezpośrednio lub zadzwoń pod numer ${ph}: zrobimy, co w naszej mocy.`,
    footer: 'Otrzymujesz ten e-mail, ponieważ przy zamówieniu zgodziłeś się na prośbę o opinię. To jedyny, jaki Ci wyślemy.',
    stars: ['Rozczarowujące', 'Przeciętne', 'Dobre', 'Bardzo dobre', 'Doskonałe'],
  },
  booking: {
    label: 'Rezerwacja',
    date: 'Data',
    tableFor: 'Stolik dla',
    people: (n) => `${n} ${osoby(n)}`,
    footer: (n, s) => `Otrzymujesz ten e-mail w związku z rezerwacją nr ${n} w ${s}.`,
    see: 'Zobacz moją rezerwację',
    calTitle: (s, size) => `${s} – stolik dla ${size}`,
    confirmed: {
      subject: (n, w) => `Rezerwacja nr ${n} potwierdzona – ${w}`,
      preheader: (pp, w) => `Twój stolik (${pp}) jest zarezerwowany: ${w}.`,
      status: 'Rezerwacja potwierdzona',
      title: (f) => `Do zobaczenia, ${f}!`,
      body: (name) => `Dzień dobry ${name}, Twój stolik jest zarezerwowany. Cały zespół czeka na Ciebie.`,
      change: (ph) => `Coś Ci wypadło lub chcesz coś zmienić? Daj nam znać pod numerem ${ph}, abyśmy mogli oddać stolik komuś innemu.`,
    },
    refused: {
      subject: (n) => `Rezerwacja nr ${n} nieprzyjęta`,
      preheader: 'O tej godzinie nie możemy Cię przyjąć.',
      status: 'Nieprzyjęta',
      title: 'O tej godzinie nie możemy Cię przyjąć',
      body: (name, n) => `Dzień dobry ${name}, bardzo nam przykro: nie możemy potwierdzić Twojej rezerwacji nr ${n}.`,
      help: (ph) => `Zadzwoń pod numer ${ph}, może znajdziemy inną godzinę.`,
      cta: 'Wybierz inną godzinę',
    },
    cancelled: {
      subject: (n) => `Rezerwacja nr ${n} anulowana`,
      preheader: (n) => `Twoja rezerwacja nr ${n} została anulowana.`,
      status: 'Anulowana',
      title: 'Twoja rezerwacja została anulowana',
      body: (name, n) => `Dzień dobry ${name}, Twoja rezerwacja nr ${n} została anulowana.`,
      cta: 'Zarezerwuj ponownie',
    },
  },
}

export default t
