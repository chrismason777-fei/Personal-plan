// Static-asset preparation runs in a page, outside service-worker installation.
export const sha=async response=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
export function assetPreparation({manifestURL,baseURL,cacheName,status}){
 let running=null;const tell=text=>{const node=document.querySelector(status);if(node)node.textContent=text};
 async function run(){
  let done=0,total=0,path='manifest';
  try{const response=await fetch(manifestURL,{cache:'no-store'});if(!response.ok)throw Error('HTTP '+response.status);const manifest=await response.json(),files=manifest.files;total=files.length;const target=await caches.open(typeof cacheName==='function'?cacheName(manifest):cacheName),names=(await caches.keys()).filter(n=>/^life-plan-v\d+(\.\d+)*$/.test(n)||n.startsWith('action-plan-capture-v105-'));
   for(const item of files){path=item.path;const url=new URL(path,baseURL).href;let found=await target.match(url);if(found&&await sha(found.clone())!==item.sha256){await target.delete(url);found=null;}
    if(!found)for(const name of names){const candidate=await (await caches.open(name)).match(url);if(candidate&&await sha(candidate.clone())===item.sha256){found=candidate;break}}
    if(!found){tell('Preparing offline artwork '+done+' / '+total+' · '+path);found=await fetch(url,{cache:'no-store'});if(!found.ok)throw Error('HTTP '+found.status);if(await sha(found.clone())!==item.sha256)throw Error('Release integrity mismatch')}
    await target.put(url,found);done++;tell('Offline files '+done+' / '+total+' · keep this page open to finish');
   }tell('All artwork is ready offline ('+done+' files).');return {done,total,complete:true};
  }catch(e){tell('Offline preparation paused at '+done+' / '+total+' · '+path+': '+e.message+'. Use Resume offline download when connected; saved files are retained.');return {done,total,complete:false,error:e.message,path}}
 }
 return {start(){if(running)return running;running=run().finally(()=>running=null);return running}};
}
const button=document.getElementById('offlineDownload');
if(button&&'caches' in window&&'serviceWorker' in navigator){const base=new URL('./',import.meta.url),job=assetPreparation({manifestURL:new URL('release-files.json',base),baseURL:base,cacheName:m=>'life-plan-'+m.release,status:'#offlineDownloadStatus'});window.offlineDownload=job;button.onclick=()=>job.start();navigator.serviceWorker.ready.then(()=>job.start());window.addEventListener('online',()=>job.start());}
