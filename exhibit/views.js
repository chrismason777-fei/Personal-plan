'use strict';
// V9.8 uses only the existing snapshot. Neither the renderer nor picking writes records.
function opticalView(stage,kind,classic=false){
 const garden=kind==='glass',sky=kind==='aurora';
 if(garden){
   const toggle=btn(classic?'Living glass':'Original Glass Garden',()=>{
     studioStop();stage.replaceChildren();opticalView(stage,kind,!classic);
   });
   stage.append(toggle);
   if(classic){
     renderGlassGarden(stage);
     stage.append(el('p','Original view shows up to seven marks per state. Exact counts remain in the list.','hint'));
     return;
   }
 }
 const {shell,snap,tools,world,canvas,caption}=studioShell(stage,kind);
 const palette=garden?glassPalette:artInk;
 const entries=snap.areas.map((a,i)=>({
   color:palette[i%5],level:artIntensity(a),...(sky?{attention:a.attention[0]}:{}),review:a.flags.length>0,
   values:[a.m.pending,a.m.progress,a.m.done],id:a.n.id
 }));
 shell.querySelectorAll('.studio-area').forEach((node,i)=>node.style.setProperty('--life',entries[i].color));
 if(garden)shell.querySelector('.studio-title h2').textContent='Glass Garden';
 const help=sky?'Follow each current from the ethos. Three lights show the presence of planned, underway and completed work, in that order.':
   garden?'Drag to orbit. Flower cycles through close views. Hollow loops, pulsing amber beads and solid coloured lights show planned, underway and completed work.':
   'Each light path carries broken, travelling and continuous lines for plans, work underway and completions.';
 stage.append(el('p',help+' Tap a pillar or its name for records.','hint'));
 const cam={zoom:1,x:0,y:0};
 let stopped=false,engine,dirty=true,t=0,last=0,id,paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const pointers=new Map();
 const pause=btn(paused?'Play':'Pause',()=>{paused=!paused;pause.textContent=paused?'Play':'Pause';dirty=true});
 function zoom(f){cam.zoom=studioClamp(cam.zoom*f,garden?.76:1,garden?3.5:5);limit();dirty=true}
 function limit(){
   if(garden){cam.y=studioClamp(cam.y,-.54,.48);return}
   const span=.5-.5/cam.zoom;
   for(const key of ['x','y'])cam[key]=studioClamp(cam[key],-span,span);
 }
 tools.append(pause,btn('−',()=>zoom(1/1.32)),btn('+',()=>zoom(1.32)),btn('Reset',()=>{Object.assign(cam,{focus:-1,zoom:1,x:0,y:0});t=0;dirty=true}));
 if(garden&&entries.length)tools.append(btn('Flower',()=>{cam.focus=((cam.focus??-1)+1)%Math.min(entries.length,5);cam.zoom=2.5;dirty=true}));
 const distance=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
 canvas.style.touchAction='none';
 canvas.onpointerdown=e=>{
   if(e.button!==0)return;
   canvas.setPointerCapture(e.pointerId);
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0});
   if(pointers.size>1)for(const p of pointers.values())p.moved=10;
 };
 canvas.onpointermove=e=>{
   const p=pointers.get(e.pointerId);if(!p)return;
   const prev=pointers.size===2?distance():0;
   const dx=e.clientX-p.x,dy=e.clientY-p.y;
   p.moved+=Math.hypot(dx,dy);p.x=e.clientX;p.y=e.clientY;
   if(prev){zoom(distance()/prev);return}
   cam.x+=garden?-dx*.006:dx/canvas.clientWidth/cam.zoom;
   cam.y+=garden?dy*.005:dy/canvas.clientHeight/cam.zoom;
   limit();dirty=true;
 };
 canvas.onpointercancel=e=>pointers.delete(e.pointerId);
 canvas.onpointerup=e=>{
   const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);
   if(!engine||!p||p.moved>8)return;
   const r=canvas.getBoundingClientRect();
   const index=engine.pick((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height,cam);
   if(index===-2&&snap.ethos)studioOpen(shell,()=>choose(snap.ethos.id));
   if(entries[index])studioOpen(shell,()=>artDetails(entries[index].id,kind));
 };
 canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.001))};
 const resize=new ResizeObserver(()=>dirty=true);resize.observe(world);
 const fail=error=>{
   if(stopped)return;
   console.error(error);
   caption.replaceChildren(el('strong','This view needs WebGL 2 and local artwork. Use the list below to inspect records.'));
   canvas.dataset.ready='failed';
 };
 function tick(now){
   if(stopped||!world.isConnected)return;
   if(!document.hidden&&(dirty||!paused&&now-last>=33)){
     if(!paused&&last)t+=Math.min(.1,(now-last)/1000);
     last=now;
     if(world.clientWidth&&world.clientHeight){
       try{engine.draw(world.clientWidth,world.clientHeight,t,cam)}
       catch(error){fail(error);return}
       canvas.dataset.ready='yes';dirty=false;
     }
   }
   id=requestAnimationFrame(tick);
 }
 stopStudio=()=>{
   stopped=true;cancelAnimationFrame(id);resize.disconnect();pointers.clear();engine?.dispose();
 };
 import(garden?'./garden.js':'./light.js').then(async m=>{
   if(stopped)return;
   engine=await m.create(canvas,entries,sky);
   if(stopped){engine.dispose();return}
   id=requestAnimationFrame(tick);
 }).catch(fail);
}
