// Personal Plan v7.3 — recovery release. Never touches IndexedDB.
const RELEASE='v7.3',CACHE='life-plan-'+RELEASE;
const CORE={"index.html": "0f4e9ce31df01cbd0368a7c76245fef00a4f0b169f5284841945cee13905f9d3", "app.js": "937551bcfd2be6a33c9ecd79836328bdb3389b06272fd83664c6f0aa0c724d30", "styles.css": "73f75ca2a7976743f4176477476d03807da126f562765c66f2e3a9495dbfa327"};
const SUPPORT=['initial.json','manifest.webmanifest','icon-192.png','icon-512.png'];
const scope=new URL(self.registration.scope);
const isAppCache=k=>/^life-plan-v\d+(\.\d+)*$/.test(k);
const urlFor=p=>new URL(p,scope).href;
async function fresh(path){const r=await fetch(new Request(urlFor(path),{cache:'no-store'}));if(!r.ok)throw Error(path+' HTTP '+r.status);return r}
async function digest(r){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const old=(await caches.keys()).filter(k=>isAppCache(k)&&k!==CACHE);
  const cache=await caches.open(CACHE);
  try{
    // Fail closed on a partial deployment or stale CDN response. Only activate a coherent release.
    for(const [path,hash] of Object.entries(CORE)){const r=await fresh(path);if(await digest(r.clone())!==hash)throw Error('Release mismatch: '+path);await cache.put(urlFor(path),r)}
    for(const path of SUPPORT){let r;try{r=await fresh(path)}catch(e){for(const key of [...old].reverse()){r=await (await caches.open(key)).match(urlFor(path));if(r)break}if(!r)throw e}await cache.put(urlFor(path),r)}
    // One-time recovery: the previous UI may not offer activation. Existing page is not reloaded automatically.
    if(old.some(k=>['life-plan-v6.9','life-plan-v7.0','life-plan-v4.7'].includes(k)))await self.skipWaiting();
  }catch(e){await caches.delete(CACHE);throw e}
})()));
self.addEventListener('message',event=>{if(event.data?.type==='ACTIVATE_UPDATE')event.waitUntil(self.skipWaiting())});
self.addEventListener('activate',event=>event.waitUntil((async()=>{await self.clients.claim();const keys=await caches.keys();await Promise.all(keys.filter(k=>isAppCache(k)&&k!==CACHE).map(k=>caches.delete(k)))})()));
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);if(req.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
  const appNavigation=url.pathname===scope.pathname||url.pathname===new URL('index.html',scope).pathname;
  if(req.mode==='navigate'&&!appNavigation)return;
  event.respondWith((async()=>{const cache=await caches.open(CACHE);if(req.mode==='navigate'){const page=await cache.match(urlFor('index.html'));if(page)return page}const hit=await cache.match(req);return hit||fetch(req)})());
});
