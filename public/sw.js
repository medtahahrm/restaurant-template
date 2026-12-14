// Service worker of the installed app. Deliberately simple: pages always come fresh from the
// network (menu, prices and opening hours must never be out of date). It only steps in when the
// phone is offline, to show a friendly page instead of the browser's error.
const OFFLINE = '/offline.html'
const CACHE = 'resto-offline-v1'

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, '/icons/icon-192.png'])))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  // Only page loads; everything else (images, API calls, Stripe…) goes straight to the network
  if (req.mode !== 'navigate') return
  event.respondWith(fetch(req).catch(() => caches.match(OFFLINE)))
})
