// npm run brand
// Draws the app icons and the offline page from src/data/site.ts, so the site needs no image
// files to look finished. Run it again after changing the name, phone or app colors.
//
//   public/icons/icon-192.png, icon-512.png, maskable-512.png   installable app (manifest)
//   src/app/icon.png, src/app/apple-icon.png                   browser tab, iPhone home screen
//   public/offline.html                                         shown when the phone has no internet
//
// Have a real logo? Replace the PNG files with your own (same names and sizes) and don't run this again.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { site } from '../src/data/site.ts'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const out = (...p) => path.join(root, ...p)

// Colors from src/app/globals.css (@theme), so the icons follow the site's palette
const css = fs.readFileSync(out('src', 'app', 'globals.css'), 'utf8')
const color = (name, fallback) => css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{3,8})`))?.[1] ?? fallback
const gold = color('gold', '#e2a73b')
const tomato = color('tomato', '#c9331f')
const bg = site.appColors.background

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// "Trattoria Esempio" -> "TE"; one word -> its first letter
const initials =
  site.name
    .split(/[\s'’-]+/)
    .filter((w) => /\p{L}/u.test(w))
    .slice(0, 2)
    .map((w) => w.match(/\p{L}/u)[0].toUpperCase())
    .join('') || 'R'

// safe = share of the square the drawing may use (maskable icons get cropped to a circle)
function iconSvg(size, { safe = 1, rounded = true } = {}) {
  const c = size / 2
  const r = (size / 2) * 0.78 * safe
  const font = initials.length > 1 ? size * 0.3 * safe : size * 0.42 * safe
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <radialGradient id="glow" cx="30%" cy="20%" r="90%">
      <stop offset="0" stop-color="${tomato}" stop-opacity=".45"/>
      <stop offset=".6" stop-color="${tomato}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${rounded ? size * 0.22 : 0}" fill="${bg}"/>
  <rect width="${size}" height="${size}" rx="${rounded ? size * 0.22 : 0}" fill="url(#glow)"/>
  <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${gold}" stroke-width="${size * 0.018}"/>
  <circle cx="${c}" cy="${c}" r="${r * 0.86}" fill="none" stroke="${gold}" stroke-opacity=".35" stroke-width="${size * 0.008}"/>
  <text x="${c}" y="${c}" dy=".35em" text-anchor="middle" fill="${gold}"
        font-family="Georgia, 'Playfair Display', 'Times New Roman', serif" font-weight="700"
        font-size="${font}" letter-spacing="${size * 0.01}">${esc(initials)}</text>
</svg>`
}

async function png(svg, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  await sharp(Buffer.from(svg)).png().toFile(file)
  console.log('  wrote', path.relative(root, file))
}

console.log(`Branding for "${site.name}" (${initials})`)
await png(iconSvg(192), out('public', 'icons', 'icon-192.png'))
await png(iconSvg(512), out('public', 'icons', 'icon-512.png'))
await png(iconSvg(512, { safe: 0.72, rounded: false }), out('public', 'icons', 'maskable-512.png'))
await png(iconSvg(512), out('src', 'app', 'icon.png'))
await png(iconSvg(180, { rounded: false }), out('src', 'app', 'apple-icon.png'))

// Offline page: plain HTML (no JavaScript framework is available offline)
const tel = site.phone.replace(/[^\d+]/g, '')
const offline = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="${esc(site.appColors.theme)}">
<title>${esc(site.name)} – hors ligne</title>
<style>
  body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: ${bg}; color: #fff; font: 16px/1.6 system-ui, sans-serif; text-align: center; padding: 24px; box-sizing: border-box; }
  img { width: 72px; height: 72px; border-radius: 18px; }
  h1 { font: bold 26px/1.25 Georgia, serif; margin: 20px 0 8px; }
  p { color: rgba(255,255,255,.7); margin: 0 0 6px; }
  a, button { display: inline-block; margin-top: 18px; padding: 14px 26px; border-radius: 999px; border: 0; font: 600 16px system-ui, sans-serif; text-decoration: none; }
  button { background: ${tomato}; color: #fff; }
  a { background: transparent; color: ${gold}; border: 1px solid rgba(255,255,255,.25); margin-left: 8px; }
</style>
</head>
<body>
  <main>
    <img src="/icons/icon-192.png" alt="">
    <h1>Pas de connexion internet</h1>
    <p>No internet connection · Keine Internetverbindung</p>
    <p>Vérifiez votre réseau, ou appelez-nous pour commander.</p>
    <button onclick="location.reload()">Réessayer</button>
    <a href="tel:${esc(tel)}">${esc(site.phone)}</a>
  </main>
</body>
</html>
`
fs.writeFileSync(out('public', 'offline.html'), offline)
console.log('  wrote public/offline.html')
console.log('Done.')
