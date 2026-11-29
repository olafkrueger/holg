const CACHE = 'sokn-v36';
const CORE=['/','/css/tokens.css','/css/theme.js','/css/fonts/fraunces.woff2','/css/app.css','/js/app.js','/js/i18n.js','/js/timeline.js','/manifest.webmanifest'];

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)));
});

self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(
    keys.filter(key=>key.startsWith('sokn-') && key!==CACHE).map(key=>caches.delete(key))
  )));
});

self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin || url.pathname.startsWith('/holg/')) return;
  if(url.pathname.startsWith('/api/')){
    event.respondWith(fetch(event.request).catch(()=>new Response(
      JSON.stringify({offline:true}),
      {status:503,headers:{'content-type':'application/json'}}
    )));
  }else{
    event.respondWith(fetch(event.request).then(async response=>{
      if(event.request.method==='GET' && response.ok && !url.pathname.startsWith('/c/') && !url.pathname.startsWith('/pair/')) {
        const cache=await caches.open(CACHE);
        await cache.put(event.request,response.clone());
      }
      return response;
    }).catch(async()=>await caches.match(event.request) ||
      (event.request.mode==='navigate' && (url.pathname==='/' || url.pathname.startsWith('/c/') || url.pathname.startsWith('/pair/')) ? caches.match('/') : undefined)));
  }
});
