// Wait for this folder's worker; an existing planning-app worker may control the first visit.
const ownWorker=new URL('./offline.js',import.meta.url).href;
if('serviceWorker' in navigator&&window.isSecureContext&&!new URLSearchParams(location.search).has('review')){
 navigator.serviceWorker.register(ownWorker).then(async registration=>{
  const worker=registration.installing||registration.waiting||registration.active;
  if(!worker)throw Error('Offline worker unavailable');
  if(worker.state!=='activated')await new Promise((resolve,reject)=>{
   const changed=()=>{if(worker.state==='activated'){worker.removeEventListener('statechange',changed);resolve()}else if(worker.state==='redundant'){worker.removeEventListener('statechange',changed);reject(Error('Offline installation did not complete'))}};
   worker.addEventListener('statechange',changed);changed();
  });
  const node=document.querySelector('#offlineStatus');if(node)node.textContent='Offline assets ready in this browser.';
 }).catch(error=>{const node=document.querySelector('#offlineStatus');if(node)node.textContent=navigator.serviceWorker.controller?.scriptURL===ownWorker?'Using saved offline assets in this browser.':'Offline installation is unavailable here. Keep the prototype connection open.';console.warn('Prototype offline cache:',error.message)});
}
