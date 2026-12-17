'use strict';
// Only the snapshot and the existing inspector cross the rendering boundary.
function luminousView(stage,kind){
 const {snap,shell,world,canvas,tools,caption}=studioShell(stage,kind);
 const areas=snap.areas, sky=kind==='constellation', river=kind==='river', silk=kind==='silk';
 const glScene=!sky&&!river;
 if(river)shell.querySelector('.studio-title h2').textContent='River of Lights';
 if(sky)stage.append(artLegend());
 if(!areas.length)stage.append(el('p','There are no pillars in this plan.','hint'));
 const ctx=canvas.getContext('2d');
 let zoom=1,dx=0,dy=0,drag,dead=false,dirty=true,paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let time=0,last=0,frame,points=[],surface,focus=-1;
 let texture=new Image();
 if(!glScene){
   texture.onload=()=>dirty=true;
   texture.onerror=()=>world.append(el('p','Local artwork missing. Check the offline installation.'));
   texture.src=river?'lumen/lotus.png':'lumen/dust.png';
 }else{
   import('./metal.js').then(module=>{
     if(dead)return;
     surface=module.surface(silk,areas);
     dirty=true;
   }).catch(error=>{
     if(dead)return;
     console.error(error);
     caption.replaceChildren(el('strong','WebGL 2 unavailable. Use the record list below.'));
   });
 }
 const pause=btn(paused?'Play':'Pause',()=>{paused=!paused;pause.textContent=paused?'Play':'Pause';dirty=true});
 function magnify(z){
   zoom=Math.min(5,Math.max(1,z));
   if(zoom===1)dx=dy=0;
   dirty=true;
 }
 const home=()=>{zoom=1;dx=dy=time=0;focus=-1;if(sky)tools.lastChild.textContent='Trace';dirty=true};
 tools.append(pause,btn('−',()=>magnify(zoom/1.32)),btn('+',()=>magnify(zoom*1.32)),btn('Reset',home));
 if(sky){
   const trace=btn('Trace',()=>{focus=(focus+2)%(areas.length+1)-1;trace.textContent=focus<0?'Trace':'Trace '+(focus+1);dirty=true});
   tools.append(trace);
   stage.append(el('p','Trace cycles through individual ethos links. Reset restores the full sky. Only the large diffraction stars represent your plan. P, I and C mean planned, in progress and completed.','hint'));
 }
 stage.append(el('p','Drag to pan, use + for detail and tap a pillar to inspect. Counts in the list are exact, including records beyond the visual limits.','hint'));
 if(river)shell.querySelectorAll('.studio-area').forEach((b,i)=>b.append(el('small',areas[i].m.original+' original intentions')));
 let water;
 if(river){water=new Image();water.onload=()=>dirty=true;water.src=riverSceneImage}
 const random=artRandom(9812);
 const stars=sky?Array.from({length:4200},()=>[random(),random(),random()**6,random()]):[];
 const tau=2*Math.PI;
 function halo(x,y,r,color,alpha){
   const g=ctx.createRadialGradient(x,y,0,x,y,r);
   for(const [p,a] of [[0,1],[.12,.54],[.39,.13],[1,0]])g.addColorStop(p,studioAlpha(color,alpha*a));
   ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
 }
 function label(x,y,w,name,detail){
   ctx.save();ctx.textAlign='center';ctx.shadowBlur=6;ctx.shadowColor='black';
   ctx.fillStyle='#fff9eb';ctx.font='600 14px system-ui';ctx.fillText(name,x,y,w);
   if(detail){ctx.font='12px system-ui';ctx.fillStyle='#edf4ff';ctx.fillText(detail,x,y+17,w)}
   ctx.restore();
 }
 function heavens(W,H,t){
   const shift=Math.sin(.12*t)*W*.013;
   ctx.drawImage(texture,-W*.07+shift,-H*.07,W*1.14,H*1.14);
   ctx.fillStyle='#070e2452';ctx.fillRect(0,0,W,H);
   ctx.globalCompositeOperation='lighter';
   for(let [u,v,size,z] of stars){
     const x=(u*1.2-.1)*W+shift*(1+z*2),y=v*H+z*4*Math.sin(t*.15);
     ctx.fillStyle=z>.5?'#94bfff88':'#ffe9d799';
     ctx.beginPath();ctx.arc(x,y,.37+size*.93,0,tau);ctx.fill();
     if(size>.87)halo(x,y,size*5,'#97baff',.28);
   }
   const n=areas.length,cx=W*.49,cy=H*.49;
   const layout=[[.15,.34],[.42,.19],[.81,.31],[.72,.71],[.26,.68]];
   const nodes=areas.map((a,i)=>{
     const angle=tau*i/n-1.8;
     const [u,v]=n===5?layout[i]:[.5+.36*Math.cos(angle),.45+.3*Math.sin(angle)];
     return {a,x:u*W+shift*1.5,y:v*H,c:a.attention[3],i};
   });
   function beacon(x,y,c,r){
     halo(x,y,r*10,c,.39);halo(x,y,r*3,c,.83);
     for(let j=0;j<8;j++){
       ctx.save();ctx.translate(x,y);ctx.rotate(.21+j*tau/8);
       const length=r*(j%2?2.9:6),g=ctx.createLinearGradient(0,0,length,0);
       g.addColorStop(0,'#ffffffe8');g.addColorStop(1,studioAlpha(c,0));
       ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,-1.8);ctx.lineTo(length,0);ctx.lineTo(0,1.8);ctx.fill();ctx.restore();
     }
     halo(x,y,r,'#ffffff',1);
   }
   for(const {a,x,y,c,i} of nodes){
     if(focus>=0&&focus!==i)continue;
     ctx.save();ctx.shadowColor=c;ctx.shadowBlur=7;ctx.lineWidth=1.6;
     ctx.strokeStyle=studioAlpha(c,.92);
     if(a.flags.length)ctx.setLineDash([5,9]);
     ctx.beginPath();ctx.moveTo(cx,cy);ctx.quadraticCurveTo((x+cx)/2+(y-cy)*.17,(cy+y)/2-(x-cx)*.17,x,y);ctx.stroke();ctx.restore();
   }
   beacon(cx,cy,'#ffcb85',18);
   ctx.globalCompositeOperation='source-over';
   label(cx,cy+42,W*.3,'Your ethos');
   points.push({x:cx,y:cy,r:31,ethos:true});
   for(const {a,x,y,c,i} of nodes){
     ctx.globalAlpha=focus<0||focus===i?1:.28;
     ctx.globalCompositeOperation='lighter';beacon(x,y,c,12);ctx.globalCompositeOperation='source-over';
     const m=a.m;
     if(focus===i||focus<0&&n<=7){
       label(x,y+32,W*.27,a.n.title,a.attention[1]+' · '+m.pending+' P   '+m.progress+' I   '+m.done+' C');
     }
     points.push({x,y,r:46,id:a.n.id});
   }
   ctx.globalAlpha=1;
 }
 function basket(x,y,r,state,t,p){
   const lit=state==='pending'?0:state==='progress'?.47:1;
   ctx.save();ctx.translate(x+Math.sin(t*.42+p)*r*.025,y+Math.cos(t*.36+p)*r*.018);
   ctx.rotate(Math.sin(t*.21+p)*.025);
   if(state==='original'){
     ctx.strokeStyle='#ffe6bb';ctx.lineWidth=1.1;ctx.setLineDash([3,2]);ctx.beginPath();ctx.ellipse(0,0,r,r*.38,0,0,tau);ctx.stroke();ctx.restore();return;
   }
   // Reflect thin bands of the actual leaves and break the candle path at capillary ripples.
   for(let j=0;j<26;j++){
     const f=j/26,wave=Math.sin(j*2.41+p+t*1.3),xx=wave*r*(.025+f*.19);
     ctx.globalAlpha=.51*(1-f);
     ctx.drawImage(texture,0,texture.height*(.96-f*.9),texture.width,texture.height*.04,xx-r,f*r*1.25,r*2,r*.055);
     ctx.fillStyle='#ffbc53';ctx.globalAlpha=lit*(1-f)*(.46+.42*wave);
     ctx.fillRect(xx*2-r*.12,r*(.19+f*1.76),r*(.21+.12*wave),r*.04);
   }
   ctx.globalAlpha=1;halo(0,0,r*1.36,'#010615',.94);
   ctx.drawImage(texture,-r,-r*1.29,r*2,r*1.333);
   if(lit){
     ctx.globalCompositeOperation='lighter';
     ctx.globalAlpha=lit;
     halo(0,-r*1.3,r*1.15,'#ff861b',.58);
     halo(0,-r*1.39,r*.46,'#ffab32',.79);
     ctx.translate(0,-r*1.25);ctx.scale(r,r*(1+.04*Math.sin(t*4+p)));
     ctx.rotate(.045*Math.sin(2*t+p));ctx.fillStyle='#ffdc87';
     ctx.beginPath();ctx.moveTo(0,-.36);ctx.bezierCurveTo(-.24,.12,.16,.1,0,-.36);ctx.fill();
     halo(0,-.095,.14,'#fff6bd',1);
   }
   ctx.restore();
 }
 function bank(W,H,t){
   riverWater(ctx,W,H,t,water);
   const step=W/Math.max(1,areas.length),r=Math.min(step*.35,H*.081);
   areas.forEach((a,i)=>{
     const x=step*(i+.5)+Math.sin(.24*t+i)*2,y=H*(.855+.022*Math.cos(i*2.74+.64))+2*Math.sin(t*.43+i);
     const states=['original','pending','progress','done'];
     const size=Math.min(step*.061,H*.014);
     states.forEach((state,j)=>{
       const count=Math.min(7,a.m[state]);
       for(let k=0;k<count;k++){
         const phase=i*37+k*5+j;
         const xx=x+step*((k-(count-1)/2)*.13+.016*Math.sin(phase+t*.29));
         const yy=H*(.591+j*.035+.006*Math.sin(phase+t*.34));
         basket(xx,yy,size*(.82+.058*j),state,t,phase);
         points.push({x:xx,y:yy,r:size,id:a.n.id});
       }
     });
     if(a.flags.length){ctx.strokeStyle='#ffbe63';ctx.setLineDash([4,5]);ctx.beginPath();ctx.ellipse(x,y,r*1.2,r*.26,0,0,tau);ctx.stroke();ctx.setLineDash([])}
     basket(x,y,r,'pillar',t,i*1.9);
     label(x,y+r*.21+12,step*.95,a.n.title);
     points.push({x,y:y-r*.6,r:r*1.1,id:a.n.id});
   });
 }
 function render(now){
   if(dead)return;
   frame=requestAnimationFrame(render);
   if(document.hidden||!dirty&&(paused||now-last<32))return;
   if(!paused&&last)time+=Math.min(.1,(now-last)/1000);
   last=now;dirty=false;
   const W=world.clientWidth,H=world.clientHeight,d=Math.min(devicePixelRatio,1.6);
   if(!W||!H)return;
   if(canvas.width!==Math.round(W*d)||canvas.height!==Math.round(H*d)){
     canvas.width=Math.round(W*d);canvas.height=Math.round(H*d);
   }
   const X=W*(.5+zoom*(dx-.5)),Y=H*(.5+zoom*(dy-(river?.5+.33*(1-1/zoom):kind==="ferrofluid"?.5-.145*(1-1/zoom):.5)));
   ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='#060912';ctx.fillRect(0,0,W,H);
   points=[];
   ctx.save();ctx.translate(X,Y);ctx.scale(zoom,zoom);
   if(glScene&&surface){
     const result=surface.draw(W,H,d,time,zoom,X,Y);
     ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(result.image,0,0,canvas.width,canvas.height);ctx.restore();
     for(const item of result.items){
       points.push(item);
       if(!silk)inclusions(item);
     }
   }else if(texture.naturalWidth){
     if(sky)heavens(W,H,time);
     if(river&&water.naturalWidth)bank(W,H,time);
   }
   ctx.restore();
   points=points.map(p=>({...p,x:X+p.x*zoom,y:Y+p.y*zoom,r:p.r*zoom}));
 }
 function inclusions({x,y,r,m,color}){
   [m.pending,m.progress,m.done].forEach((count,j)=>{
     for(let k=0;k<Math.min(5,count);k++){
       const angle=(k-2)*.32,px=x+Math.sin(angle)*r*(.73+j*.12),py=y+r*(.25+j*.115)*Math.cos(angle);
       const radius=r*.043;
       if(j)halo(px,py,radius*(j===2?5:2.6),color,j===2?.88:.52);
       const grad=ctx.createRadialGradient(px-radius*.28,py-radius*.38,0,px,py,radius);
       grad.addColorStop(0,'white');grad.addColorStop(.38,['#141924',color,'#ffffdd'][j]);grad.addColorStop(.86,['#02020a','#57495d',color][j]);grad.addColorStop(1,'#fff5df');
       ctx.fillStyle=grad;ctx.beginPath();ctx.arc(px,py,radius,0,tau);ctx.fill();
     }
   });
 }
 canvas.style.touchAction='none';
 canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,dx,dy};canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{
   if(!drag)return;
   const limit=.5-.5/zoom;
   dx=studioClamp(drag.dx+(e.clientX-drag.x)/world.clientWidth/zoom,-limit,limit);
   const bias=river?.66:kind==='ferrofluid'?-.29:0;
   dy=studioClamp(drag.dy+(e.clientY-drag.y)/world.clientHeight/zoom,limit*(bias-1),limit*(bias+1));
   dirty=true;
 };
 canvas.onpointercancel=()=>drag=null;
 canvas.onpointerup=e=>{
   if(!drag)return;
   const moved=Math.hypot(e.clientX-drag.x,e.clientY-drag.y);drag=null;if(moved>7)return;
   const rect=canvas.getBoundingClientRect();
   const dist=p=>Math.hypot(e.clientX-rect.left-p.x,e.clientY-rect.top-p.y);
   let hit=points.filter(p=>dist(p)<=Math.max(24,p.r)).sort((a,b)=>dist(a)-dist(b))[0];
   if(silk&&surface)hit={id:surface.pick((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height)};
   if(hit?.ethos&&snap.ethos)studioOpen(shell,()=>choose(snap.ethos.id));
   if(hit?.id)studioOpen(shell,()=>artDetails(hit.id,kind));
 };
 const resize=new ResizeObserver(()=>dirty=true);resize.observe(world);
 frame=requestAnimationFrame(render);
 stopStudio=()=>{dead=true;resize.disconnect();cancelAnimationFrame(frame);surface?.dispose();texture.onload=texture.onerror=null;if(water)water.onload=null};
}
 function riverWater(ctx,W,H,t,photo){
  const horizon=H*.56;
  if(!photo.naturalWidth){let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#152e4e');g.addColorStop(.56,'#a78565');g.addColorStop(1,'#051421');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);return}
  const sw=photo.naturalWidth,sh=photo.naturalHeight,shore=sh*.577,crop=sw*.94,sourceX=sw*.03,waterH=H-horizon,sourceH=sh-shore;
  ctx.drawImage(photo,sourceX,0,crop,shore,0,0,W,horizon);
  // Travelling waves compress and stretch the photographed ripples, but stay understated.
  // The displacement fades to zero at both boundaries; the skyline stays fixed.
  const depth=y=>studioClamp(y/waterH,0,1);
  function offset(y){const d=depth(y),fade=Math.min(1,d*8,(1-d)*8),phase=24*Math.log(1+2*d)-t*(1.15+.45*d),drift=Math.sin(d*9.7+t*.21);return fade*(.35+2.1*d)*(.62*Math.sin(phase)+.23*Math.sin(phase*1.43+drift)+.10*Math.sin(phase*2.07+d*6.2))}
  ctx.save();ctx.beginPath();ctx.rect(0,horizon,W,waterH);ctx.clip();
  const step=4;
  for(let y=0;y<waterH;y+=step){const end=Math.min(waterH,y+step),d=depth((y+end)*.5),fade=Math.min(1,d*8.5,(1-d)*8.5),phase=24*Math.log(1+2*d)-t*(1.1+.42*d),drift=Math.sin(d*8.8+t*.19);
   const sy=shore+studioClamp(y+offset(y),0,waterH)*sourceH/waterH,ey=shore+studioClamp(end+offset(end),0,waterH)*sourceH/waterH;
   const dx=fade*(.45+3.1*d)*(.58*Math.sin(phase*.68+t*.22+d*1.6)+.19*Math.sin(phase*1.37+drift)+.08*Math.sin(phase*2.11+d*5.4));
   ctx.drawImage(photo,studioClamp(sourceX+dx*sw/W,0,sw-crop),sy,crop,Math.max(.15,ey-sy),0,horizon+y,W,end-y+.35);
  }
  const dark=ctx.createLinearGradient(0,horizon,0,H);dark.addColorStop(0,'rgba(5,12,24,0)');dark.addColorStop(.45,'rgba(4,14,24,.05)');dark.addColorStop(1,'rgba(2,10,18,.35)');ctx.fillStyle=dark;ctx.fillRect(0,horizon,W,waterH);ctx.restore();
  const vignette=ctx.createRadialGradient(W*.5,H*.42,Math.min(W,H)*.20,W*.5,H*.48,Math.max(W,H)*.69);vignette.addColorStop(0,'#00000000');vignette.addColorStop(1,'#02081355');ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
 }
