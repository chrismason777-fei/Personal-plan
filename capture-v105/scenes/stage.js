import * as T from '../vendor/three.module.js';
export {T};
const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
export function sculptureStage(container,callbacks,kind){
 const review=new URLSearchParams(location.search).has('review');
 const renderer=new T.WebGLRenderer({antialias:!review,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,review?1:1.5));renderer.outputColorSpace=T.SRGBColorSpace;
 const canvas=renderer.domElement;container.append(canvas);canvas.setAttribute('aria-label',kind==='garden'?'Interactive glass garden':'Interactive Nexus spatial sculpture');
 const scene=new T.Scene();scene.background=new T.Color(kind==='garden'?'#040e18':'#050c18');
 const camera=new T.PerspectiveCamera(40,1,.08,160),ray=new T.Raycaster(),pointer=new T.Vector2(),target=new T.Vector3(0,.6,0);
 let yaw=.1,pitch=kind==='garden'?.83:.62,radius=kind==='garden'?15.5:14,dead=false,raf=0,dirty=true,last=0,clock=0,mode='Full',first=true,flight=null;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),jobs=new Map(),objects=new Map(),pointers=new Map();
 const positions=new Map();let moveMode=false,moving=null,dragPoint=null,dragStart=null,dragMembers=new Map(),pinch=0,interaction=false,selected=new Set();
 const plane=new T.Plane(new T.Vector3(0,1,0),0),floorPoint=new T.Vector3();
 function pointerAt(e){const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera)}
 function recordAt(e){pointerAt(e);const hits=ray.intersectObjects([...objects.values()].map(o=>o.root),true);const hit=hits.find(h=>h.object.userData.recordId)?.object.userData.recordId;const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;const nearest=[...objects].map(([id,o])=>{const point=o.root.getWorldPosition(new T.Vector3());point.y+=o.pickHeight||0;point.project(camera);return {id,d:Math.hypot((point.x+1)*canvas.clientWidth/2-x,(1-point.y)*canvas.clientHeight/2-y)}}).sort((a,b)=>a.d-b.d)[0];return nearest?.d<18?nearest.id:hit}
 function schedule(){if(!dead&&!raf)raf=requestAnimationFrame(frame)}
 function resize(){const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;schedule()}
 const observer=new ResizeObserver(resize);observer.observe(container);
 const contextLost=e=>{e.preventDefault();callbacks.notice?.('Graphics paused. Reopen this environment if needed.')};canvas.addEventListener('webglcontextlost',contextLost);
 function animate(key,apply,duration=1300,done){const previous=jobs.get(key);previous?.apply(1);previous?.done?.();if(mode==='Off'||reduced.matches||first){apply(1);done?.();return}apply(0);jobs.set(key,{apply,done,t:0,duration});schedule()}
 function finish(){for(const j of jobs.values()){j.apply(1);j.done?.()}jobs.clear();dirty=true;schedule()}
 function frame(now){raf=0;if(dead)return;const dt=last?Math.min(.09,(now-last)/1000):0;last=now;let active=false;
  if(!document.hidden){
   if(!reduced.matches&&mode!=='Off')clock+=dt;
   if(reduced.matches&&jobs.size)finish();
   for(const [key,j] of [...jobs]){j.t+=dt*1000*(mode==='Fast'?2.5:1);const t=ease(j.t/j.duration);j.apply(t);if(t>=1){jobs.delete(key);j.done?.()}else active=true}
   if(flight){flight.t+=dt*1000;const t=ease(flight.t/380);target.lerpVectors(flight.from,flight.to,t);radius=flight.radius+(flight.toRadius-flight.radius)*t;if(t>=1)flight=null;active=true}
   camera.position.set(target.x+radius*Math.cos(pitch)*Math.sin(yaw),target.y+radius*Math.sin(pitch),target.z+radius*Math.cos(pitch)*Math.cos(yaw));camera.lookAt(target);camera.updateMatrixWorld();
   callbacks.update?.(clock,dt);renderer.render(scene,camera);dirty=false;
  }
  if(active||jobs.size||flight||(!reduced.matches&&mode!=='Off'))schedule();
 }
 function addRecord(id,root,details={}){root.traverse(m=>{if(m.isMesh)m.userData.recordId=id});scene.add(root);objects.set(id,{root,...details});return root}
 function removeRecord(id,animateRemoval=true){const item=objects.get(id);if(!item)return;objects.delete(id);jobs.get(id)?.apply(1);jobs.delete(id);const y=item.root.scale.y;const remove=()=>{scene.remove(item.root);item.dispose?.()};if(animateRemoval)animate('retire-'+id,t=>{item.root.scale.setScalar(Math.max(.0001,1-t));item.root.position.y+=0},650,remove);else remove()}
 function focus(id){const item=objects.get(id);if(!item)return;const to=item.root.getWorldPosition(new T.Vector3());to.y+=kind==='garden'?.5:0;if(reduced.matches){target.copy(to);radius=kind==='garden'?7:8}else flight={from:target.clone(),to,radius,toRadius:kind==='garden'?7:8,t:0};schedule()}
 function overview(){target.set(0,.6,0);radius=Math.max(kind==='garden'?15.5:14,...[...objects.values()].map(o=>o.root.position.length()*1.8));flight=null;schedule()}
 function select(ids){selected=new Set(ids);for(const [id,o] of objects){o.selected?.(selected.has(id))}dirty=true;schedule()}
 canvas.onpointerdown=e=>{if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);flight=null;const p={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:0};pointers.set(e.pointerId,p);interaction=true;
  if(pointers.size===1&&moveMode&&kind==='nexus'){moving=recordAt(e);if(moving){pointerAt(e);plane.constant=-objects.get(moving).root.position.y;ray.ray.intersectPlane(plane,floorPoint);dragPoint=floorPoint.clone();dragStart=objects.get(moving).root.position.clone();dragMembers=new Map((selected.has(moving)?[...selected]:[moving]).filter(id=>objects.has(id)&&id!=='ethos'&&objects.get(id)?.type!=='pillar').map(id=>[id,objects.get(id).root.position.clone()]))}}else if(pointers.size>1)moving=null;pinch=0;
 };
 canvas.onpointermove=e=>{const p=pointers.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.moved+=Math.hypot(dx,dy);p.x=e.clientX;p.y=e.clientY;
  if(pointers.size===2){const [a,b]=[...pointers.values()],distance=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)radius=Math.max(4,Math.min(35,radius*pinch/distance));pinch=distance;for(const v of pointers.values())v.moved=99}
  else if(moving){pointerAt(e);if(ray.ray.intersectPlane(plane,floorPoint)){const pos=dragStart.clone().add(floorPoint.clone().sub(dragPoint));pos.x=Math.max(-11,Math.min(11,pos.x));pos.z=Math.max(-8,Math.min(8,pos.z));const delta=pos.clone().sub(dragStart);for(const [id,start] of dragMembers){const point=start.clone().add(delta);objects.get(id).root.position.copy(point);positions.set(id,point.clone());callbacks.moved?.(id,point)}}}
  else{yaw-=dx*.005;pitch=Math.max(.15,Math.min(1.35,pitch+dy*.004))}schedule();
 };
 canvas.onpointerup=e=>{const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);interaction=false;pinch=0;if(moving&&p?.moved>8){callbacks.drop?.(moving);moving=null;return}moving=null;if(p&&p.moved<8&&!pointers.size){const id=recordAt(e);if(id)callbacks.pick?.(id,e.shiftKey);else callbacks.empty?.()}schedule()};
 canvas.onpointercancel=e=>{pointers.delete(e.pointerId);moving=null;interaction=false};
 canvas.onwheel=e=>{e.preventDefault();radius=Math.max(4,Math.min(35,radius*Math.exp(e.deltaY*.001)));schedule()};
 reduced.addEventListener('change',finish);
 resize();schedule();
 return {T,scene,camera,renderer,canvas,objects,positions,animate,addRecord,removeRecord,focus,overview,select,schedule,finish,get clock(){return clock},get initial(){return first},initialised(){first=false},get active(){return jobs.size},get reduced(){return reduced.matches},get mode(){return mode},setMode(value){finish();mode=value;schedule()},zoomBy(f){radius=Math.max(4,Math.min(35,radius*f));schedule()},setManipulation(v){moveMode=v;canvas.style.cursor=v?'grab':'default'},project(id){const root=objects.get(id)?.root;if(!root)return null;const p=root.getWorldPosition(new T.Vector3());p.y+=objects.get(id).pickHeight||0;p.project(camera);return {x:(p.x+1)*canvas.clientWidth/2,y:(1-p.y)*canvas.clientHeight/2}},dispose(){dead=true;cancelAnimationFrame(raf);observer.disconnect();reduced.removeEventListener('change',finish);canvas.removeEventListener('webglcontextlost',contextLost);jobs.clear();const resources=new Set();scene.traverse(m=>{if(m.geometry)resources.add(m.geometry);for(const mat of Array.isArray(m.material)?m.material:m.material?[m.material]:[])resources.add(mat)});for(const r of resources)r.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();objects.clear();positions.clear()},get audit(){return {records:[...objects.keys()],animations:jobs.size,renderer:renderer.info.render,webgl:renderer.getContext().getParameter(renderer.getContext().VERSION)}}};
}
