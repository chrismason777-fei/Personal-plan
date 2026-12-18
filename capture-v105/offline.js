// Isolated prototype scope only. Never registers on, reads or updates production storage.
const PREFIX='action-plan-capture-v105-';
const RELEASE='b67366e181a5cf7c9574';
let cacheName;
async function manifest(){const r=await fetch(new URL('assets.json',self.registration.scope),{cache:'no-store'});if(!r.ok)throw Error('Offline asset list unavailable');return r.json()}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const list=await manifest();if(list.release!==RELEASE)throw Error('Mismatched offline release');cacheName=PREFIX+list.release;const cache=await caches.open(cacheName);
 try{for(let i=0;i<list.files.length;i+=4)await Promise.all(list.files.slice(i,i+4).map(async item=>{
  const url=new URL(item.path,self.registration.scope);const response=await fetch(url,{cache:'no-store'});if(!response.ok)throw Error('Missing local asset '+item.path);const data=await response.clone().arrayBuffer();const digest=await crypto.subtle.digest('SHA-256',data);const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');if(hash!==item.sha256)throw Error('Offline integrity failed: '+item.path);await cache.put(url,response);
 }));await cache.put(new URL('assets.json',self.registration.scope),new Response(JSON.stringify(list),{headers:{'Content-Type':'application/json'}}));await self.skipWaiting();}
 catch(error){await caches.delete(cacheName);throw error}
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{if(!cacheName){const names=await caches.keys();cacheName=names.filter(n=>n.startsWith(PREFIX)).at(-1)}for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==cacheName)await caches.delete(name);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{if(event.request.method!=='GET'||!event.request.url.startsWith(self.registration.scope))return;event.respondWith((async()=>{const url=new URL(event.request.url);url.search='';if(url.pathname.endsWith('/'))url.pathname+='index.html';if(!cacheName){const names=await caches.keys();cacheName=names.filter(n=>n.startsWith(PREFIX)).at(-1)}const cache=cacheName?await caches.open(cacheName):null;return await cache?.match(url)||fetch(event.request)})())});
