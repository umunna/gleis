// Lotse service worker: the app shell opens instantly and offline. The agent always goes to
// the network; nothing the traveller says is cached here.
const SHELL = 'lotse-shell-v5';
const FILES = ['/', '/index.html', '/styles.css', '/app.js', '/heatwave.js', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/apple-touch-icon.png', '/favicon.ico'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // API on another host, or POSTs: network only
  if (!FILES.includes(url.pathname) && !url.pathname.startsWith('/icons/')) return; // events, config.js, API: network only
  // network first, so a new deploy shows at once; the cache covers offline starts
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(SHELL).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then(m => m || caches.match('/'))));
});
