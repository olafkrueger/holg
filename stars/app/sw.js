// Offline support for HOLG Stars. Scope /stars/; the cache prefix keeps it apart from the other HOLG caches.
// Bump the version when the list or any listed file changes.
const CACHE = 'holg-stars-v2';
const CORE = [
  '/stars/', '/stars/css/stars.css', '/stars/js/stars.js', '/stars/js/game.js', '/stars/js/sound.js',
  '/css/tokens.css', '/holg/icon.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('holg-stars-') && key !== CACHE).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
// Network first, so updates arrive when online; the saved copy is used when the network fails.
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !CORE.includes(url.pathname)) return;
  event.respondWith(fetch(event.request).then(async response => {
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(url.pathname, response.clone());
    }
    return response;
  }).catch(async () => (await caches.match(url.pathname)) || Response.error()));
});
