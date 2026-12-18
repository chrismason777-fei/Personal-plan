'use strict';
let foundationPage=0,readOnlyBaseline=null;
const originalGraphical=renderGraphical,originalCollection=renderCollection;
function displayPillars(){return pillars().slice(foundationPage*5,foundationPage*5+5)}
function artSnapshot(){const s=fullArtSnapshot(),visible=new Set(displayPillars().map(n=>n.id));return {...s,areas:s.areas.filter(a=>visible.has(a.n.id))}}
function pagePalette(){const areas=displayPillars();for(let i=0;i<5;i++){const c=areas[i]?.color||['#71d9eb','#b49ce7','#efbd7d','#88dfbc','#eaa9c7'][i];artInk[i]=c;studioColors[i]=c;glassPalette[i]=c;}}
function windowControls(){const panel=$(view==='gallery'?'galleryPanel':'graphicalPanel');if((view==='gallery'&&!collectionMode)||(view==='graphical'&&!graphicalMode))return;const allPillars=pillars(),bar=el('div',null,'foundation-window');bar.append(el('strong',allPillars.length+' foundations · equal standing'));if(allPillars.length>5){bar.append(el('span','This composition focuses on up to five at a time. No foundations or records are discarded. Cross-window prerequisites remain available in record inspection.'));const picker=el('select');picker.ariaLabel='Foundation window';for(let start=0;start<allPillars.length;start+=5)picker.append(new Option((start+1)+'–'+Math.min(start+5,allPillars.length)+' · '+allPillars.slice(start,start+5).map(n=>n.title).join(', '),start/5));picker.value=foundationPage;picker.onchange=()=>{foundationPage=+picker.value;view==='gallery'?renderCollection():renderGraphical()};bar.append(picker)}else if(!allPillars.length)bar.append(el('span','No foundations yet. Return to Capture whenever you are ready.'));panel.prepend(bar)}
renderGraphical=function(){pagePalette();originalGraphical();windowControls()};
renderCollection=function(){pagePalette();originalCollection();windowControls()};
// Inspect any underlying record, including a prerequisite on a different visual window.
const originalDetails=artDetails;artDetails=function(id,kind){const index=pillars().findIndex(n=>n.id===id);const old=foundationPage;if(index>=0)foundationPage=Math.floor(index/5);try{return originalDetails(id,kind)}finally{foundationPage=old}};
async function initSandbox(){document.querySelector('#message').textContent='Waiting for confirmed sandbox plan. No production storage is opened.';}
// The only data source is the confirmed parent snapshot. Never accepts cross-origin messages.
window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==parent||e.data?.type!=='capture105-plan')return;try{validate(e.data.document);doc=clone(e.data.document);readOnlyBaseline=clone(doc);foundationPage=0;selected=doc.nodes[0]?.id;expanded=new Set();balancePeriod='year';balanceDate=dayKey(new Date());view='graphical';graphicalMode=null;render();for(const v of ['graphical','gallery'])$('tab-'+v).onclick=()=>setView(v);document.querySelector('#message').textContent='Confirmed sandbox snapshot · read only';window.sandboxReady=true;}catch(error){msg('Cannot open this copy: '+error.message)}});
// Disable storage/SW helpers even if a retained inspector attempts to call them.
openDB=async()=>{throw Error('Production storage is disabled in this sandbox.')};get=async()=>undefined;put=async()=>{throw Error('This Explore copy is read only.')};setupUpdates=async()=>{};
save=function(){if(readOnlyBaseline)doc=clone(readOnlyBaseline);alert('This is a read-only copy. Return to Capture to change your plan.');};
window.sandboxAudit=()=>({foundations:pillars().map(n=>n.id),visible:displayPillars().map(n=>n.id),explore:exploreStories.flatMap(s=>s.modes.map(m=>m[0])),gallery:collection.map(m=>m[0]),unchanged:JSON.stringify(doc)===JSON.stringify(readOnlyBaseline)});
// Read-only exploration never runs automatic carry-forward or saves a reporting snapshot.
refreshCarryover=function(){};
