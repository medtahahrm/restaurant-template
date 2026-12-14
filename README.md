<p align="center">
  <img src="docs/banner.svg" alt="Restaurant Template — website and admin for restaurants" width="100%">
</p>

<p align="center">
  <b>A complete website for a restaurant, and the admin to run it.</b><br>
  Online takeaway ordering without commission, table booking, live order tracking, a full back office,<br>
  13 languages, card payment, an installable app. Change one config file and it's yours.
</p>

<p align="center">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white">
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind-4-38bdf8?logo=tailwindcss&logoColor=white">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-database%20%2B%20auth-3ecf8e?logo=supabase&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white">
  <img alt="13 languages" src="https://img.shields.io/badge/languages-13-e2a73b">
  <img alt="MIT license" src="https://img.shields.io/badge/license-MIT-c9331f">
</p>

<p align="center">
  <a href="#-try-it-in-2-minutes">Try it</a> ·
  <a href="#-whats-inside">Features</a> ·
  <a href="#-make-it-yours">Make it yours</a> ·
  <a href="#-go-live">Go live</a> ·
  <a href="#-how-it-works">How it works</a> ·
  <a href="#-faq">FAQ</a>
</p>

---

## ⚡ Try it in 2 minutes

You need [Node.js 22.18 or newer](https://nodejs.org). Nothing else: without a database the site
starts in **demo mode** with a starter menu, so you can click around straight away.

```bash
git clone https://github.com/<you>/<your-copy>.git my-restaurant
cd my-restaurant
npm install
npm run dev
```

Open <http://localhost:3000>. Browse the menu, fill the cart, switch languages, try it on your phone.
Orders, bookings and the admin need the database: that's [step 2](#2-connect-the-database-supabase).

> [!TIP]
> On GitHub, press **Use this template** to start your own copy with a clean history.

---

## 🍽 What's inside

### For your customers

| | |
| --- | --- |
| 🛒 **Takeaway ordering** | Menu with categories, search, photos, extras, allergen filter, "popular" badges, pickup times taken from your real opening hours, promo codes and gift vouchers. No commission to any platform. |
| 💳 **Pay online or at pickup** | Cash, card at the counter, or Stripe. The card is only *held* until you accept the order: refusing releases it, so nobody pays for an order you can't make. |
| 📍 **Live order tracking** | A private page per order that updates by itself: received → accepted → ready. "Order again" in one tap. |
| 📅 **Table booking** | Only real free times are offered, with a party-size limit; the restaurant confirms and the customer gets an email. |
| 🌍 **13 languages** | French, English, German, Luxembourgish, Portuguese, Italian, Spanish, Dutch, Polish, Turkish, Russian, Arabic (right-to-left) and Chinese. Emails go out in the customer's language. Every language has its own address for Google. |
| 📱 **Phone first, installable** | Built for thumbs: bottom bar, big buttons, notch-safe. Customers can add the site to their home screen like an app (and get a gentle reminder every few days). Works offline with a "call us" page. |
| ⭐ **Reviews** | After pickup, a short email asks for a rating: happy customers are sent to Google, unhappy ones write to you privately. Optional live Google rating on the homepage. |
| 🔍 **Found on Google** | Title and description per page and language, `hreflang`, sitemap, robots, restaurant structured data (address, hours, cuisine), a share image drawn automatically. |

### For the restaurant (`/admin`)

| | |
| --- | --- |
| 🔔 **Live orders** | New orders ring and appear instantly. Accept with a pickup time, refuse with a reason, mark ready, "didn't come". Busy mode (extra minutes on every order) and a pause button. |
| ☎️ **Phone orders** | Type in an order taken by phone: it joins the same list and statistics. |
| 📅 **Bookings** | Confirm or refuse in one tap; the customer gets the email. |
| 🍕 **Menu** | Dishes, categories, extras, prices, photos, the 14 EU allergens, "sold out" that comes back by itself the next morning, translations (by hand, or DeepL in one click). |
| 🖨 **Printable menu & posters** | An A4 menu (light or dark) and QR-code posters for the window, ready to print as PDF. |
| 🖼 **Photos** | Gallery and page banners, uploaded straight from a phone. |
| 🎟 **Promo codes & gift vouchers** | Percent or amount, dates, minimum order, one-time vouchers with a printable card. |
| 📊 **Statistics** | Revenue, orders, best sellers, busiest hours, online vs cash, anonymous visits (no cookies), export for Excel. |
| 🕐 **Settings** | Opening hours, exceptional closures, a message banner across the whole site. |
| 👥 **Team & security** | Invite staff by email, owners that can't be removed, password rules, two-step login with Google Authenticator, a history of who did what. |

> [!NOTE]
> The admin is in **French** (it's written for the restaurant team). The public site speaks 13 languages.

### Under the hood

- **Safe by default**: every table locked with row-level security (only the server key reads or writes),
  signed sessions, rate limits, honeypots, Cloudflare Turnstile, security headers, prices always recomputed
  on the server.
- **Privacy**: no ad trackers, cookie-free visit counters, a daily job anonymises customers after 12 months.
- **Resilient**: the owner is emailed when something breaks; a health endpoint for uptime monitors.
- **No lock-in**: a plain Next.js app that runs on any Node server or on Vercel.

---

## 🎨 Make it yours

### 1. Your restaurant in one file

Everything the site says about you lives in **[`src/data/site.ts`](src/data/site.ts)**:

```ts
export const site = {
  name: 'Trattoria Esempio',                // ← your name
  tagline: 'Cuisine italienne faite maison',
  url: 'https://example.com',
  phone: '+00 123 45 67 89',
  phoneCountry: 'FR',                       // customers' numbers typed without +code
  address: '1 Example Street, 00000 Your City',
  facebook: '',                             // empty = hidden everywhere
  instagram: '',
  timeZone: 'Europe/Paris',                 // hours, "open now", statistics…
  vatPercent: 10,                           // shown on receipts and emails
  rating: 0,                                // 0 = hidden. Only real numbers!
  heroImage: '',                            // a photo, or the drawn background
  logo: { light: '', dark: '', ratio: 3 },  // your logo, or the name as a wordmark
  // …
}
```

Then draw the app icons and the offline page from it:

```bash
npm run brand
```

### 2. Your colors

Four colors in **[`src/app/globals.css`](src/app/globals.css)** drive the whole site:

```css
@theme {
  --color-cream: #fff8ec;   /* page background */
  --color-char: #1b2a22;    /* dark sections, text */
  --color-tomato: #c9331f;  /* buttons, prices */
  --color-gold: #e2a73b;    /* accents */
}
```

Run `npm run brand` again afterwards so the icons follow.

### 3. Your words

| What | Where |
| --- | --- |
| Homepage title, "about us", "why choose us"… (French, English, German) | [`src/lib/i18n.ts`](src/lib/i18n.ts) |
| The same in the 10 other languages | [`src/lib/locales/`](src/lib/locales) |
| Emails | [`src/lib/email-i18n.ts`](src/lib/email-i18n.ts) and [`src/lib/locales/email/`](src/lib/locales/email) |
| Legal pages (privacy, cookies, terms) | [`confidentialite`](src/app/confidentialite/page.tsx), [`cookies`](src/app/cookies/page.tsx), [`conditions`](src/app/conditions/page.tsx) + `legal` in `site.ts` |
| Starter menu (imported once from the admin) | [`src/data/menu.ts`](src/data/menu.ts) |
| Homepage category cards | `cards` in [`src/components/HomePage.tsx`](src/components/HomePage.tsx) |

Not a pizzeria? Change the four category cards, the words above and the menu, and it's a burger bar,
a sushi place or a café.

### 4. Your photos

All optional: the site looks finished without a single picture.

| Photo | How |
| --- | --- |
| Homepage background | a file in `public/images/`, its path in `site.heroImage` |
| Logo | SVG or PNG in `public/images/`, paths in `site.logo` |
| Gallery, page banners, dish photos | from the admin (Photos, Menu), straight from your phone |
| Email header | `public/images/email/logo.png` (white, ~340 px wide) and `header.jpg` (1200 × 500) |
| Share image (WhatsApp, Facebook…) | drawn from the name automatically; or add your own `src/app/opengraph-image.png` and delete `opengraph-image.tsx` |

---

## 🚀 Go live

### 1. Settings

```bash
cp .env.example .env.local
```

Every line is explained in [`.env.example`](.env.example). Only Supabase is needed to leave demo mode;
the others switch features on one by one.

| Service | For | Free plan |
| --- | --- | --- |
| [Supabase](https://supabase.com) | database, admin logins, photo storage | ✅ |
| [Resend](https://resend.com) | emails (confirmations, alerts) | ✅ |
| [Cloudflare Turnstile](https://www.cloudflare.com/products/turnstile/) | blocks bots on forms | ✅ |
| [Stripe](https://stripe.com) | online card payment (optional) | fee per payment |
| [DeepL API](https://www.deepl.com/pro-api) | one-click menu translation (optional) | ✅ |
| [Google Places API](https://developers.google.com/maps/documentation/places/web-service) | live Google rating (optional) | ✅ within the monthly credit |

### 2. Connect the database (Supabase)

1. Create a project on [supabase.com](https://supabase.com).
2. **SQL Editor → New query**: paste all of [`supabase/setup.sql`](supabase/setup.sql) → **Run**.
   It creates the tables, security rules, functions, the settings row and the `gallery` photo storage.
3. **Project Settings → API keys**: copy the project URL, the secret key and the publishable key into `.env.local`.
4. **Authentication → Users → Add user**: your email and a password. Put the same email in `ADMIN_EMAILS`.
5. Restart `npm run dev`, open <http://localhost:3000/admin> and sign in.
6. **Menu → "Importer le menu de départ"**, then edit it (or start from an empty menu).
7. Optional: enable the `pg_cron` extension and run the last line of `setup.sql` for the daily privacy clean-up.

### 3. Emails

Create a [Resend](https://resend.com) account, verify your domain, then set `RESEND_API_KEY`, `EMAIL_FROM`
and `NOTIFY_EMAIL`. Preview every email in every language at `/api/admin/email-preview` (signed in).

### 4. Online payment (optional)

1. Stripe → Developers → API keys: the secret key into `STRIPE_SECRET_KEY` (start with `sk_test_…`).
2. Developers → Webhooks → add `https://<your-domain>/api/stripe/webhook` with the events
   `checkout.session.completed` and `checkout.session.expired`; its signing secret into `STRIPE_WEBHOOK_SECRET`.
3. Customers now see "Pay online". Accepting the order takes the money, refusing releases it,
   cancelling after acceptance refunds it.

Test locally with the [Stripe CLI](https://docs.stripe.com/stripe-cli)
(`stripe listen --forward-to localhost:3000/api/stripe/webhook`) and the test card `4242 4242 4242 4242`.

### 5. Host it

<details>
<summary><b>Vercel</b> (simplest)</summary>

1. Push your copy to GitHub and import it on [vercel.com](https://vercel.com).
2. Paste the variables of `.env.local` in Project → Settings → Environment Variables
   (`SITE_URL` = your domain).
3. Add your domain, and add it in Cloudflare Turnstile too.

</details>

<details>
<summary><b>Your own server</b> (Ubuntu VPS)</summary>

1. Install Node.js 22+ and [Caddy](https://caddyserver.com). Copy the project (without `node_modules` and `.next`)
   and a production `.env.local` readable only by the app user.
2. `npm ci && npm run build`, then run `npm start` (port 3000) as a systemd service that restarts on failure.
3. Put Caddy in front; it adds HTTPS by itself:
   ```
   your-domain.com {
       reverse_proxy localhost:3000
   }
   ```
   Never expose port 3000 directly: rate limits rely on the real visitor IP passed on by Caddy, and admin
   cookies only work over HTTPS in production.
4. Firewall: only ports 22, 80 and 443. SSH with keys only. Automatic security updates.

</details>

Then point an uptime monitor (UptimeRobot is free) at `https://your-domain.com/api/health`.
For other problems the site emails the owner by itself.

### Before opening

- [ ] `src/data/site.ts` filled in, `legal` included, then `npm run brand`
- [ ] Opening hours set in admin → Réglages
- [ ] Legal pages read and adapted to your country
- [ ] A test order and a test booking, from a phone
- [ ] Two-step login turned on for every admin (`REQUIRE_2FA=true`)
- [ ] `npm run check` and `npm run build` pass

---

## 🧭 How it works

```mermaid
flowchart LR
    C["📱 Customer"] -->|order / booking| S["Next.js site<br/>(server)"]
    S -->|prices recomputed,<br/>checks, rate limits| DB[("Supabase<br/>Postgres + RLS")]
    S -->|card held| ST["Stripe"]
    S -->|confirmation in<br/>their language| E["Resend"]
    E --> C
    DB -->|new order| A["👩‍🍳 Admin<br/>(rings)"]
    A -->|accept / refuse / ready| S
    S -->|charge or release| ST
    C -.->|tracking page<br/>updates by itself| S
```

The life of an order:

```mermaid
stateDiagram-v2
    direction LR
    [*] --> awaiting_payment: pays online
    [*] --> pending: pays at pickup
    awaiting_payment --> pending: card held
    awaiting_payment --> cancelled: payment page abandoned
    pending --> accepted: accepted (card charged)
    pending --> refused: refused (hold released)
    accepted --> ready
    ready --> completed: picked up, review email
    accepted --> cancelled: cancelled (refunded)
```

### Project map

```
src/
├── data/site.ts             ← your restaurant (start here)
├── data/menu.ts             ← starter menu
├── app/                     pages: / commander reserver galerie contact suivi avis admin …
│   └── api/                 orders, bookings, tracking, Stripe webhook, admin API
├── components/              public site (Header, Hero, OrderApp…) and admin/ (one file per admin page)
├── lib/
│   ├── i18n.ts, locales/    every text, 13 languages
│   ├── email*.ts            email layout and texts
│   ├── order-server.ts      order checks and pricing
│   ├── slots.ts             pickup and booking times from the opening hours
│   ├── auth.ts              admin sessions, two-step login, invitations
│   └── supabase.ts          database access and demo mode
└── proxy.ts                 language from the address (?lang=de)
scripts/brand.mjs            icons and offline page from site.ts
supabase/setup.sql           the whole database, in one file
```

### Commands

| | |
| --- | --- |
| `npm run dev` | development server on <http://localhost:3000> |
| `npm run brand` | redraw the icons and the offline page from `site.ts` |
| `npm run check` | type check + lint |
| `npm run build` · `npm start` | production build · production server |

---

## ❓ FAQ

<details>
<summary><b>Do I pay anything per order?</b></summary>

No. Orders come straight to you. Only Stripe takes its usual card fee if you turn on online payment.
</details>

<details>
<summary><b>The menu isn't Italian. Is that a problem?</b></summary>

Not at all. Replace the starter menu, the four homepage category cards and the homepage words.
</details>

<details>
<summary><b>Can I remove a language?</b></summary>

Yes. Take it out of `LANGUAGES` in `src/lib/i18n.ts` and of the lists in `src/lib/locales/`
(`index.ts`, `server/`, `email/`). French stays: the menu is written in French first, then translated.
</details>

<details>
<summary><b>Can customers order for delivery?</b></summary>

Not built in: it's pickup only. `src/components/OrderApp.tsx` and `src/lib/order-server.ts` are the
places to add it.
</details>

<details>
<summary><b>Where are customer data kept, and for how long?</b></summary>

Only in your own Supabase project. Names, phone numbers and emails are anonymised after 12 months by
`purge_old_data()` (the daily job of step 2.7). Visit statistics never store anything personal.
</details>

---

## 🤝 Contributing

Issues and pull requests are welcome. Before sending one, run `npm run check` and `npm run build`.

## 📄 License

[MIT](LICENSE): use it for your own restaurant or for clients, and change anything.
The demo restaurant *Trattoria Esempio*, its address and its phone number are made up.
