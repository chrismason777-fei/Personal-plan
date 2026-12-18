import * as T from './engine.js';
const up=new T.Vector3(0,1,0),ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
export function construction(scene,schedule,reduced){
 let jobs=[],enabled=true,craneJob=null,mode='Full',finished=0,pendingRelease=[],elapsed=0,last=0,maxAttachmentError=0,attachmentSamples=0;
 const root=new T.Object3D();scene.add(root);root.visible=false;
 const iron=new T.MeshStandardMaterial({color:'#cfb06c',metalness:.63,roughness:.39});
 const dark=new T.MeshStandardMaterial({color:'#414e55',metalness:.66,roughness:.37});
 const glass=new T.MeshStandardMaterial({color:'#6f9eac',metalness:.44,roughness:.2});
 const concrete=new T.MeshStandardMaterial({color:'#77776f',roughness:.86});
 const mats=[iron,dark,glass,concrete],geos=[],unitBox=new T.BoxGeometry(1,1,1),unitRod=new T.CylinderGeometry(1,1,1,6);
 geos.push(unitBox,unitRod);
 function box(parent,mat,x,y,z,w,h,d){const m=new T.Mesh(unitBox,mat);m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m}
 function rod(parent,mat,a,b,r=.024){const m=new T.Mesh(unitRod,mat),v=b.clone().sub(a);m.position.copy(a).add(b).multiplyScalar(.5);m.scale.set(r,v.length(),r);m.quaternion.setFromUnitVectors(up,v.normalize());parent.add(m);return m}
 const tower=new T.Object3D();root.add(tower);
 box(tower,concrete,0,.10,0,1.1,.2,1.1);
 for(const x of [-.43,.43])for(const z of [-.43,.43])box(tower,dark,x,.225,z,.07,.05,.07);
 const staging=new T.Object3D();staging.position.set(Math.cos(-.75)*3.9,0,-Math.sin(-.75)*3.9);root.add(staging);
 const timber=new T.MeshStandardMaterial({color:'#7e6751',roughness:.91});mats.push(timber);
 for(const x of [-.65,.65])for(const z of [-.24,.24])box(staging,dark,x,.3,z,.065,.6,.065);
 for(let i=0;i<6;i++)box(staging,timber,0,.64,(i-2.5)*.11,1.6,.04,.092);
 for(const x of [-.25,.25])for(const z of [-.25,.25])box(tower,iron,x,3.35,z,.06,6.5,.06);
 for(let i=0;i<13;i++){
  const y=.18+i*.49;
  for(const side of [-1,1]){
   box(tower,iron,0,y,side*.25,.56,.035,.04);box(tower,iron,side*.25,y,0,.04,.035,.56);
   rod(tower,iron,new T.Vector3(-.25,y,side*.25),new T.Vector3(.25,y+.49,side*.25),.019);
   rod(tower,iron,new T.Vector3(side*.25,y,-.25),new T.Vector3(side*.25,y+.49,.25),.019);
  }
  box(tower,dark,.10,y+.18,.12,.16,.027,.22);
 }
 const head=new T.Object3D();head.position.y=6.75;root.add(head);
 const slew=new T.Mesh(new T.CylinderGeometry(.42,.42,.14,28),dark);head.add(slew);geos.push(slew.geometry);
 for(const z of [-.19,.19]){
  box(head,iron,1.72,.13,z,5.5,.045,.045);
  box(head,iron,1.72,.59,z,5.5,.045,.045);
  for(let i=0;i<12;i++){
   const x=-1.03+i*.46;
   rod(head,iron,new T.Vector3(x,.13,z),new T.Vector3(x+.46,.59,z),.019);
   box(head,iron,x,.36,z,.028,.46,.028);
  }
 }
 for(let i=0;i<12;i++)box(head,dark,-1+i*.48,.13,0,.04,.04,.43);
 box(head,dark,-.75,.24,0,1.15,.10,.76);
 for(let i=0;i<3;i++)box(head,concrete,-.82+i*.26,-.05,0,.23,.48,.62);
 box(head,dark,.20,-.28,-.43,.67,.55,.47);
 box(head,glass,.20,-.28,-.68,.55,.37,.015);
 box(head,iron,.20,-.59,-.43,.85,.045,.64);
 for(const z of [-.31,.31]){rod(head,dark,new T.Vector3(-1,.6,z*.5),new T.Vector3(0,1.12,z*.5),.012);rod(head,dark,new T.Vector3(0,1.12,z*.5),new T.Vector3(4.4,.59,z*.5),.012)}
 const trolley=new T.Object3D();head.add(trolley);
 box(trolley,dark,0,.04,0,.29,.12,.52);
 for(const z of [-.22,.22])for(const x of [-.10,.10]){
  const w=new T.Mesh(new T.CylinderGeometry(.062,.062,.045,12),dark);w.rotation.x=Math.PI/2;w.position.set(x,.12,z);geos.push(w.geometry);trolley.add(w);
 }
 const cable=new T.Object3D();trolley.add(cable);
 for(const x of [-.045,.045])box(cable,dark,x,-.5,0,.009,1,.009);
 const hook=new T.Object3D();trolley.add(hook);
 box(hook,iron,0,0,0,.19,.22,.12);
 for(let i=0;i<7;i++){
  const a=-Math.PI*.2+i/7*Math.PI*1.55,b=-Math.PI*.2+(i+1)/7*Math.PI*1.55;
  rod(hook,dark,new T.Vector3(.075*Math.cos(a),-.18+.075*Math.sin(a),0),new T.Vector3(.075*Math.cos(b),-.18+.075*Math.sin(b),0),.021);
 }
 const slings=new T.Object3D();hook.add(slings);
 rod(slings,dark,new T.Vector3(0,-.24,0),new T.Vector3(0,-.40,0),.012);
 // Static members are instanced within each articulated assembly.
 function batch(parent){
  const groups=new Map();
  for(const m of [...parent.children]){
   if(!m.isMesh){batch(m);continue}
   if(m.geometry!==unitBox&&m.geometry!==unitRod)continue;
   const key=(m.geometry===unitBox?'box':'rod')+mats.indexOf(m.material);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(m);
  }
  for(const list of groups.values()){
   if(list.length<2)continue;
   const mesh=new T.InstancedMesh(list[0].geometry,list[0].material,list.length);
   list.forEach((m,i)=>{m.updateMatrix();mesh.setMatrixAt(i,m.matrix);parent.remove(m)});
   mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
  }
 }
 batch(root);
 function settle(rest=false){const hadCrane=!!craneJob;for(const m of pendingRelease){scene.remove(m);m.dispose?.()}pendingRelease=[];for(const j of jobs){j.mesh.setMatrixAt(j.index,j.end);j.mesh.instanceMatrix.needsUpdate=true;if(j.colorTo){j.mesh.setColorAt(j.index,j.colorTo);j.mesh.instanceColor.needsUpdate=true}if(j.light!==undefined)j.mesh.material.emissiveIntensity=j.light;j.done=true}for(const m of new Set(jobs.filter(j=>!j.remove).map(j=>j.mesh))){m.computeBoundingSphere();m.frustumCulled=true}jobs=[];root.visible=rest&&hadCrane;craneJob=null;schedule()}
 function start(next,representative,anchor,duration,releases=[]){
  settle();pendingRelease=releases;elapsed=0;last=performance.now();if(!enabled||reduced.matches||mode==='Off'){for(const j of next){j.mesh.setMatrixAt(j.index,j.end);j.mesh.instanceMatrix.needsUpdate=true;if(j.colorTo){j.mesh.setColorAt(j.index,j.colorTo);j.mesh.instanceColor.needsUpdate=true}if(j.light!==undefined)j.mesh.material.emissiveIntensity=j.light}for(const m of pendingRelease){scene.remove(m);m.dispose?.()}pendingRelease=[];return}
  const now=performance.now();jobs=next.map(j=>({...j,start:now,duration}));for(const j of jobs)j.mesh.frustumCulled=false;if(!jobs.length)return;
  craneJob=representative?{...representative,start:now,duration,anchor}:null;
  if(craneJob){root.position.set(anchor.x,0,anchor.z);head.position.y=Math.max(6.75,representative.end.elements[13]+3.4);tower.scale.y=head.position.y/6.75;root.visible=true}
  update(now);schedule();
 }
 function update(now){
  if(!jobs.length)return false;
  if(reduced.matches){settle();return false;}
  elapsed+=Math.min(120,Math.max(0,now-last));last=now;
  const speed=mode==='Fast'?2.5:1;
  let active=false;
  for(const j of jobs){
   const global=Math.min(1,elapsed/j.duration*speed);let t=Math.min(1,Math.max(0,(global-(j.windowStart||0))/(j.windowScale||1)));
   if(j.representative&&craneJob)continue;
   const a=ease((t-j.delay)/(j.span||.23)),m=j.end.clone();
   if(j.light!==undefined)j.mesh.material.emissiveIntensity=j.light*a;
   if(j.colorFrom){j.mesh.setColorAt(j.index,j.colorFrom.clone().lerp(j.colorTo,ease(t)));j.mesh.instanceColor.needsUpdate=true;}
   if(j.colorFrom){}else if(j.move){m.elements[13]=j.fromY+(m.elements[13]-j.fromY)*ease(t);
   }else if(j.remove){
    const out=ease((t-(j.delay||0))/(j.span||.25));m.elements[13]+=out*(.8+j.lift);m.scale(new T.Vector3(1,Math.max(.0001,1-out),1));
   }else{
    m.elements[12]+=(1-a)*j.side;m.elements[13]+=(1-a)*j.lift;
    if(j.column){const height=new T.Vector3().setFromMatrixScale(j.end).y;m.elements[13]-=height*(1-a)*.5;m.scale(new T.Vector3(1,Math.max(.0001,a),1));}
    else if(a===0)m.scale(new T.Vector3(.0001,.0001,.0001));
   }
   j.mesh.setMatrixAt(j.index,m);j.mesh.instanceMatrix.needsUpdate=true;
   if(global<1)active=true;
  }
  if(craneJob){
   const j=craneJob,global=Math.min(1,elapsed/j.duration*speed),t=Math.min(1,Math.max(0,(global-(j.windowStart||0))/(j.windowScale||1))),a=j.anchor;
   const target=new T.Vector3(j.end.elements[12],j.end.elements[13],j.end.elements[14]);
   const tx=target.x-a.x,tz=target.z-a.z,r=Math.hypot(tx,tz),goal=Math.atan2(-tz,tx);
   // Slew around the tower, trolley inward, then lower the attached component.
   const pickup=goal-.45;staging.position.set(Math.cos(pickup)*2.4,0,-Math.sin(pickup)*2.4);
   const yaw=pickup+(goal-pickup)*ease((t-.16)/.27);
   head.rotation.y=yaw;
   trolley.position.x=2.4+(Math.min(4.3,r)-2.4)*ease((t-.16)/.27);
   const liftY=1.1+(Math.max(5.35,target.y+1.6)-1.1)*ease(t/.20);
   const placeY=liftY+(target.y+.40-liftY)*ease((t-.43)/.22);
   hook.position.y=placeY-head.position.y;
   cable.scale.y=Math.max(.1,head.position.y-placeY);cable.position.y=0;
   const m=j.end.clone();
   if(t<.65){
    m.elements[12]=a.x+Math.cos(yaw)*trolley.position.x;
    m.elements[14]=a.z-Math.sin(yaw)*trolley.position.x;
    m.elements[13]=placeY-.40;
   }
   j.mesh.setMatrixAt(j.index,m);j.mesh.instanceMatrix.needsUpdate=true;
   hook.rotation.y=-head.rotation.y;
   if(t<.65){
     const point=new T.Vector3();hook.getWorldPosition(point);point.y-=.40;
     const actual=new T.Vector3().setFromMatrixPosition(m);
     maxAttachmentError=Math.max(maxAttachmentError,actual.distanceTo(point));attachmentSamples++;
   }
   if(t>=.65){
    slings.visible=false;hook.position.y=target.y+.40-head.position.y+ease((t-.65)/.20)*(head.position.y-target.y-1);
    cable.scale.y=Math.max(.1,-hook.position.y);head.rotation.y=goal+(pickup-goal)*ease((t-.76)/.24);trolley.position.x=Math.min(4.3,r)+(2.4-Math.min(4.3,r))*ease((t-.76)/.24);
   }else slings.visible=true;
   if(global<1)active=true;
  }
  if(active)schedule();
  else{settle(true);finished++}
  return active;
 }
 return {start,update,skip:settle,setMode(v){settle();mode=v},get inspectionPoint(){if(!craneJob)return null;return new T.Vector3(craneJob.end.elements[12]+1.2,3.0,craneJob.end.elements[14])},get status(){return {active:jobs.length>0,components:jobs.length,temporary:pendingRelease.length,crane:root.visible,finished,mode,objectiveId:craneJob?.anchor?.objectiveId,maxAttachmentError,attachmentSamples}},dispose(){settle();scene.remove(root);root.traverse(m=>{if(m.isInstancedMesh)m.dispose()});for(const g of new Set(geos))g.dispose();mats.forEach(m=>m.dispose())}};
}
