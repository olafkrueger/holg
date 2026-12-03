const CACHE = 'holg-shell-v32';
const CORE = ['/holg/', '/holg/play/', '/holg/shell.css', '/holg/shell.js', '/holg/speech.js',
  '/holg/communicate/', '/holg/communicate/communicate.css', '/holg/communicate/communicate.js',
  '/holg/communicate/menu.js', '/holg/communicate/menu.json',
  '/holg/skills/', '/holg/skills/skills.css', '/holg/skills/skills.js', '/holg/skills/check.js', '/holg/skills/items.json',
  '/holg/skills/fonts/playwrite-de-grund.woff2', '/holg/skills/fonts/playwrite-de-va.woff2', '/holg/skills/fonts/playwrite-de-sas.woff2', '/holg/skills/fonts/OFL.txt',
  '/holg/practice/', '/holg/practice/trace/', '/holg/practice/trace/trace.css', '/holg/practice/trace/trace.js', '/holg/practice/trace/tracing.js',
  '/holg/settings/', '/holg/settings/settings.css', '/holg/settings/settings.js',
  '/holg/welcome/', '/holg/welcome/welcome.css', '/holg/welcome/welcome.js',
  '/holg/manifest.webmanifest',
  '/holg/icon.svg', '/holg/icon-192.png', '/holg/icon-512.png', '/css/tokens.css', '/css/theme.js', '/css/fonts/fraunces.woff2', '/holg/config.json'];

// Shared files outside /holg/ that the shell uses.
const SHARED = ['/css/tokens.css', '/css/theme.js', '/css/fonts/fraunces.woff2'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('holg-shell-') && key !== CACHE).map(key => caches.delete(key))
  )));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin ||
      (!url.pathname.startsWith('/holg/') && !SHARED.includes(url.pathname))) return;
  event.respondWith(fetch(event.request).then(async response => {
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(event.request, response.clone());
    }
    return response;
  }).catch(() => caches.match(event.request)));
});
