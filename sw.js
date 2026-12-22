const CACHE_NAME = 'xtremex-portal-v7.0.1';
const CORE = ['./index.html','./assets/css/premium.css?v=7.0.1','./assets/js/catalog.js?v=6.0.3','./assets/js/line-health.js?v=7.0.0','./assets/js/premium.js?v=7.0.1','./manifest.json','./assets/icons/icon-192.png','./assets/icons/xtremex-tab.png'];
self.addEventListener('install', event => event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME);
  await Promise.allSettled(CORE.map(url=>cache.add(url)));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith('xtremex-portal-')&&key!==CACHE_NAME).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request, url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin)return;
  if(req.mode==='navigate'){
    event.respondWith((async()=>{
      try{
        const response=await fetch(req);
        if(response.ok && (url.pathname==='/'||url.pathname==='/index.html')){
          const cache=await caches.open(CACHE_NAME);
          await cache.put('./index.html',response.clone());
        }
        return response;
      }catch(e){
        const cached=await caches.match('./index.html');
        if(cached&&(url.pathname==='/'||url.pathname==='/index.html'))return cached;
        return new Response('Offline — reconnect and try again.',{status:503,headers:{'Content-Type':'text/plain'}});
      }
    })());return;
  }
  if(!CORE.some(asset=>new URL(asset,self.location.href).href===url.href))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_NAME),cached=await cache.match(req);if(cached)return cached;
    const response=await fetch(req);if(response.ok)await cache.put(req,response.clone());return response;
  })());
});


