// Personal Plan v9.0 — coherent release. Never touches IndexedDB.
const RELEASE='v9.0',CACHE='life-plan-'+RELEASE;
const CORE={"app.js": "a67913df7126c9d3f3e050c65d3930663aceb256f81330b4cf8d110cfb1802cd", "atelier/ink.js": "c54568a9ad15087b9b38290d7d6204575daa825df71f056028854ad661216324", "atelier/movement.js": "5de04426c64e42c123a05752e4df12222866581910863c14a3b1b3988c6840c7", "atelier/parts.bin": "6a5cf4bb69b320afc0c4b2123067b0dd4eb6e2a25a7a77b6a4fd7df97b62af42", "atelier/parts.json": "539bb5b5f57656701874813b52fd6128ffba3515017b3245773fac3f9e645c25", "atelier/view.css": "584e88a76d3dd1954afd9e7b580e0ddf86ebe00ea209675882bf7a5bf7e41014", "atelier/view.js": "132febc0f02bb2c4c77e08c13d7c71c12710da7f641689cf2a125d7b75cb4ad3", "index.html": "60f58f652f4a67ccd7b0af7dcac7c871a2402dd1101c67c12e69fc5b9e61434f", "metropolis/abbey.glb": "8a69dcb32e914acca8a6229776cba81eceadf9271b009411e337d1309a835cc8", "metropolis/ashlar.jpg": "b1e4a36adaf9f5852c6b0acdbed9329fe8e1c12ca5c4ea70831f21337c3d9f2a", "metropolis/atmosphere.js": "ce71cc3809eb6287e7fe55a2136ce1d99edf07e210a2f1423fbbd63609bff638", "metropolis/belfast.hdr": "273003109ca1cfb798ce6b96e09ac8440f763d0ef0c376bbe77492613540b4a3", "metropolis/bough.png": "647d434287e51e8d3434fafbea862cc15d47690cb59710b6fee7c021b2ff8869", "metropolis/city.js": "2fc23580ea70fc168a700eebd30583e0e30887d6a6802cb96ce77f500a45ee2b", "metropolis/drapes.jpg": "73a8ae14eabf80cd9ff569394a5dbb105a1c3f68f6440ce50ba567190c8d3926", "metropolis/engine.js": "2008ddedd81c18ca687e12aaffd244a35dfabc4d97cba9c650005d4bcff71e48", "metropolis/harbour.glb": "8ea620f745edbb1a37e28e248034d927c0c2cdd387c22687e900e525c8e0ee43", "metropolis/iron.png": "cb2fdea16a9751adac506a10a52009bb752cbcab7499a0bb389f1996740e346d", "metropolis/marina.hdr": "dd33fa737855ef2272f872d5fc33f76de74c7c1a829dd95b81e22b364d58b631", "metropolis/metropolis.css": "b7f92497e81fa5bed37bedfddf077accc4e19ba46e0a9867d82e342260907145", "metropolis/pavilion.glb": "900572783897b6c6cca1478e67aa3c5a815db2f039e6e6bf76568cd6a78e6c77", "metropolis/salon.jpg": "a2d39a394d28739ad6e00cecffec9731ba5c79a75cc8f40c1bc34c47aac7097d", "metropolis/setts.jpg": "3a6e59a68096717c5d80e1fdcb3100cc29d9a5dc2b9ee6ad22ba6866c0f32aea", "metropolis/slate.jpg": "cbf01bd66d42d5dc020872151f366109643b0a94aab97b3a304b1d88cce3a1f2", "metropolis/venice_sunset_1k.hdr": "0e72ed46b5316cb5fb67fc81ff85b024a09146fd89ef3811a8d2299647ada118", "metropolis/view.js": "6a67a2371c709f30c195c4216610f0bd3a42009325df67c51305d35032133e07", "styles.css": "2406417c04f0fd45999a2b0892da61d8c9b85b06e257e41706c69f17a3a6f941", "wild/arbor.png": "9c0279fc7930b1f0f267c0be0781b5ac9bb5faa85fd876179af3919743d23925", "wild/growth.png": "bcda4fa27cc03196b9c52fa9b1fa90913d362b2babf30f50e520b8c255109803", "wild/lighthouse.png": "b239b62cf2bb316ee57f82f0f216530127a9d686eda1590b9daba90dd0a22738", "wild/terra.png": "49fdfdc55db0c156b9111e314291470f2862539673b1517023ef6beefe496d99", "wild/view.css": "2bb4942fa1b538b3a0693348c441b8933bf0f5af531d4c50758b7475be673b84", "wild/view.js": "a96bed316c304c735627858d04dae0fe27bb64485094b06f7f90237c4609955f", "wild/world.js": "03216cdcaf52213549f77d24a5690df7a0982346af029c7033cb7016db022b7e"};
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
