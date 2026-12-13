// Increment RELEASE for every deployment. BOOTSTRAP is true ONLY for the
// migration from v1/v2, which had no waiting-worker activation UI.
const RELEASE='v6.3';
const BOOTSTRAP=false;
const CACHE='life-plan-'+RELEASE;
const ASSETS=['./','index.html','styles.css','app.js','initial.json','manifest.webmanifest','icon-192.png','icon-512.png'];
const scope=new URL(self.registration.scope);
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(ASSETS.map(path=>new Request(new URL(path,scope),{cache:'reload'})));
    // Recover V4.7, whose startup exception prevented its update UI from registering.
    const keys=await caches.keys();
    if(BOOTSTRAP || keys.includes('life-plan-v4.7')) await self.skipWaiting();
  })());
});
self.addEventListener('message',event=>{
  if(event.data?.type==='ACTIVATE_UPDATE') event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    // Delete only this application's older named caches, never IndexedDB.
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>/^life-plan-v\d+(\.\d+)*$/.test(k)&&k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
  // Standalone experiments and other pages must load their own HTML.
  const appNavigation=url.pathname===scope.pathname||url.pathname===new URL('index.html',scope).pathname;
  if(req.mode==='navigate'&&!appNavigation)return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    if(req.mode==='navigate'){
      // Keep the HTML and assets in the same installed release.
      const page=await cache.match(new URL('index.html',scope));
      if(page)return page;
    }
    const hit=await cache.match(req);
    if(hit)return hit;
    return fetch(req);
  })());
});
