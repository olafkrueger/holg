// Offline support for HOLG Chess. Scope /chess/; the cache prefix keeps it apart from the shell's and Sókn's caches.
// Bump the version when the list or any listed file changes.
const CACHE = 'holg-chess-v2';
const CB = '/chess/vendor/cm-chessboard';
const CORE = [
  '/chess/', '/chess/css/chess.css', '/chess/js/chess.js', '/chess/js/game.js',
  '/chess/vendor/chess.js/chess.js',
  `${CB}/src/Chessboard.js`, `${CB}/src/model/ChessboardState.js`, `${CB}/src/model/Extension.js`,
  `${CB}/src/model/Position.js`, `${CB}/src/view/ChessboardView.js`, `${CB}/src/view/PositionAnimationsQueue.js`,
  `${CB}/src/view/VisualMoveInput.js`, `${CB}/src/lib/Svg.js`, `${CB}/src/lib/Utils.js`,
  `${CB}/src/extensions/markers/Markers.js`,
  `${CB}/assets/chessboard.css`, `${CB}/assets/pieces/standard.svg`,
  `${CB}/assets/extensions/markers/markers.css`, `${CB}/assets/extensions/markers/markers.svg`,
  '/css/tokens.css', '/css/theme.js', '/holg/icon.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('holg-chess-') && key !== CACHE).map(key => caches.delete(key))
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
