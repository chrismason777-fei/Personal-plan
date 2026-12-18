import {sculptureStage,T} from './stage.js';
import {sheet,vertexShader,glass,floorFS} from './glass-language.js';
import {colors,colorFor,find} from '../model.js';
const tau=Math.PI*2;
export function openGarden(container,callbacks){
 let stage,clock={value:0},entries=[],previous=new Map(),shared=[],owned=new Set(),first=true;
 stage=sculptureStage(container,{...callbacks,update(t){clock.value=t;for(const entry of entries){entry.flower.rotation.x=.11+.055*Math.sin(t*.58+entry.index);entry.flower.rotation.z=.07*Math.cos(t*.56+entry.index)}for(const item of stage.objects.values())if(item.pulse)item.pulse.scale.setScalar(1.05+.15*Math.sin(t*2.3))}},'garden');
 const {scene}=stage,sheets=[0,1,2].map(sheet),roots=new T.TorusGeometry(1,.048,12,100),sphere=new T.SphereGeometry(.235,24,16),ring=new T.TorusGeometry(.082,.021,9,36);shared.push(...sheets,roots,sphere,ring);
 const mat=(color,signal=[0,0,0],proposal=false)=>{const m=new T.ShaderMaterial({uniforms:{pigment:{value:new T.Color(color).convertLinearToSRGB()},signal:{value:new T.Vector3(...signal)},time:clock,proposal:{value:proposal?.42:1}},vertexShader,fragmentShader:glass.replace('uniform float time;','uniform float time; uniform float proposal;').replace('gl_FragColor=vec4(1.-exp(-1.26*c),.76+.24*min(1.,rim+sky+edge+shine));','gl_FragColor=vec4(1.-exp(-1.26*c),proposal*(.76+.24*min(1.,rim+sky+edge+shine)));'),side:T.DoubleSide,transparent:true,depthWrite:false});owned.add(m);return m};
 const mesh=(parent,geo,material,x=0,y=0,z=0)=>{const m=new T.Mesh(geo,material);m.position.set(x,y,z);parent.add(m);return m};
 const silver=new T.MeshStandardMaterial({color:'#bad6df',metalness:.78,roughness:.21}),gold=new T.MeshStandardMaterial({color:'#cba56d',metalness:.84,roughness:.23});owned.add(silver);owned.add(gold);
 scene.add(new T.HemisphereLight(0xc1eaff,0x162637,2));const key=new T.DirectionalLight(0xffe8b8,4);key.position.set(-3,7,5);scene.add(key);
 let floorColors=[],spots=[],floorCapacity=0;
 function foundation(a,i,n){
  const theta=i*tau/Math.max(1,n),radius=n<=5?3.53:3.53+(n-5)*.5,root=new T.Group();root.position.set(radius*Math.sin(theta),0,-radius*.714*Math.cos(theta));
  const ink=colorFor(a,i),material=mat(ink),flower=new T.Group();flower.position.y=.52;root.add(flower);
  for(let layer=0;layer<3;layer++)for(let j=0;j<10-layer*2;j++){const p=mesh(flower,sheets[layer],material);p.rotation.y=tau*j/(10-layer*2)+layer*.34+i;p.scale.y=1+.12*Math.sin(17*j+i)}
  mesh(flower,sphere,material,0,.25,0);
  const baseMat=mat(ink,[0,0,0]);baseMat.uniforms.pigment.value.multiplyScalar(.25);
  for(let j=0;j<3;j++){const r=mesh(root,roots,baseMat);r.rotation.x=Math.PI/2;r.scale.setScalar(1.43-j*.2);r.position.y=.15}
  stage.addRecord(a.id,root,{type:'pillar',flower,material,index:i,selected(on){material.uniforms.pigment.value.set(this.color||ink).convertLinearToSRGB().multiplyScalar(on?1.45:1)}});
  return {id:a.id,ink,root,flower,material,index:i};
 }
 const bead=new T.SphereGeometry(.073,16,12);shared.push(bead);
 const heart=new T.Group(),heartMat=mat('#ffbb66',[0,0,.52]);mesh(heart,new T.TorusKnotGeometry(.44,.104,140,12,2,3),heartMat,0,.86,0);stage.addRecord('ethos',heart);
 const floorMat=new T.ShaderMaterial({vertexShader,fragmentShader:floorFS,uniforms:{colors:{value:floorColors},spots:{value:spots},time:clock}});owned.add(floorMat);
 const floor=mesh(scene,new T.PlaneGeometry(150,150),floorMat);floor.rotation.x=-Math.PI/2;
 function tube(parent,points,radius,material){const g=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),28,radius,8,false);return mesh(parent,g,material)}
 function record(id,type,color,position,state=0,draft=false){const root=new T.Group();root.position.copy(position);const material=mat(color,type==='action'?[state===0?.7:0,state===1?.8:0,state===2?.8:0]:[0,0,0],draft),pieces=[];
  const add=(g,m=material,x=0,y=0,z=0)=>{const o=mesh(root,g,m,x,y,z);pieces.push(o);return o};
  if(type==='thought'){
   for(let j=0;j<5;j++){const p=add(sheets[2]);p.scale.setScalar(.24);p.rotation.set(.35,j*tau/5,.15)}
   const drop=add(new T.SphereGeometry(.105,24,18));drop.scale.y=1.6;
  }else if(type==='objective'){
   const stem=tube(root,[[0,0,0],[-.12,.3,.04],[.06,.65,-.04],[0,.95,0]],.026,material);pieces.push(stem);
   for(let layer=0;layer<2;layer++)for(let j=0;j<7-layer*2;j++){const p=add(sheets[layer+1],material,0,.72+layer*.08,0);p.scale.setScalar(.49-layer*.09);p.rotation.y=j*tau/(7-layer*2)+layer*.4}
   const r=add(new T.TorusGeometry(.28,.017,8,50),gold,0,.08,0);r.rotation.x=Math.PI/2;
  }else{
   const stem=tube(root,[[0,0,0],[.13,.18,0],[.04,.36,0]],.015,material);pieces.push(stem);
   for(let j=0;j<3;j++){const p=add(sheets[j%2],material,0,.27,0);p.scale.setScalar(.28);p.rotation.set(.24,j*tau/3,.1)}
   const stateMat=new T.MeshStandardMaterial({color:state===1?'#ffd49b':color,emissive:state===0?'#000000':state===1?'#ba661c':color,emissiveIntensity:state===0?0:1.1,metalness:.5,roughness:.2});owned.add(stateMat);
   const mark=add(state===0?ring:new T.SphereGeometry(.068,18,12),stateMat,0,.39,0);mark.rotation.x=-.75;
   if(state===1)root.userData.pulse=mark;
  }
  const item={root,material,type,state,color,pickHeight:type==='action'?.4:type==='objective'?.9:.1,pieces,pulse:root.userData.pulse,selected(on){material.uniforms.pigment.value.set(this.color||color).convertLinearToSRGB().multiplyScalar(on?1.65:1)},dispose(){root.traverse(m=>{if(m.geometry&&!shared.includes(m.geometry))m.geometry.dispose();if(m.material&&m.material!==material&&m.material!==gold&&m.material!==silver){m.material.dispose();owned.delete(m.material)}});material.dispose();owned.delete(material)}};
  stage.addRecord(id,root,item);
  if(!first){const rotations=pieces.map(p=>p.rotation.clone()),scales=pieces.map(p=>p.scale.clone());stage.animate(id,t=>{pieces.forEach((p,k)=>{const u=Math.max(.0001,Math.min(1,(t-k*.024)/.65));p.scale.copy(scales[k]).multiplyScalar(u);p.rotation.copy(rotations[k]);if(k)p.rotation.x+=(1-u)*1.05})},type==='thought'?700:1500)}
  return item;
 }
 function sync(doc,meta={}){
  const keep=new Set(['ethos',...doc.plan.areas.map(a=>a.id)]),draftIds=new Set(meta.draftIds||[]);
  const capacity=Math.max(1,doc.plan.areas.length);if(capacity!==floorCapacity){floorCapacity=capacity;floorColors=Array.from({length:capacity},()=>new T.Color(0));spots=Array.from({length:capacity},()=>new T.Vector3(10000,10000,0));floorMat.fragmentShader=floorFS.replaceAll('[5]','['+capacity+']').replace('i<5','i<'+capacity);floorMat.uniforms.colors.value=floorColors;floorMat.uniforms.spots.value=spots;floorMat.needsUpdate=true;}

  doc.plan.areas.forEach((a,i)=>{
   let e=entries.find(e=>e.id===a.id);const ink=colorFor(a,i);
   if(!e){e=foundation(a,i,doc.plan.areas.length);entries.push(e)}
   const theta=i*tau/Math.max(1,doc.plan.areas.length),radius=doc.plan.areas.length<=5?3.53:3.53+(doc.plan.areas.length-5)*.5;
   e.root.position.set(radius*Math.sin(theta),0,-radius*.714*Math.cos(theta));e.index=i;e.ink=ink;e.material.uniforms.pigment.value.set(ink).convertLinearToSRGB();e.material.uniforms.proposal.value=draftIds.has(a.id)?.42:1;stage.objects.get(a.id).color=ink;
   {floorColors[i].set(ink).convertLinearToSRGB();spots[i].set(e.root.position.x,e.root.position.z,0)}

   const totals=[0,0,0];for(const g of a.groups)for(const x of g.actions)totals[x.state]++;
   e.tracks??=[[],[],[]];e.trackMaterials??=[new T.MeshStandardMaterial({color:ink,metalness:.8,roughness:.22}),new T.MeshStandardMaterial({color:'#ffd7a0',emissive:'#ffc36a',emissiveIntensity:.8,roughness:.22,metalness:.1}),new T.MeshStandardMaterial({color:ink,emissive:ink,emissiveIntensity:1.7,roughness:.22,metalness:.1})];for(const m of e.trackMaterials)owned.add(m);e.trackMaterials[0].color.set(ink);e.trackMaterials[2].color.set(ink);e.trackMaterials[2].emissive.set(ink);
   for(let state=0;state<3;state++){const total=totals[state]<=7?totals[state]:7+Math.ceil(3*Math.log2(totals[state]/7)),track=e.tracks[state];while(track.length>total){const gone=track.pop();e.root.remove(gone)}while(track.length<total){const mark=new T.Mesh(state===0?ring:bead,e.trackMaterials[state]);mark.userData.recordId=a.id;e.root.add(mark);track.push(mark)}track.forEach((mark,j)=>{const angle=(j-(total-1)/2)*Math.min(.34,5.9/total),r=1.43-state*.2;mark.position.set(r*Math.sin(angle),.235,r*Math.cos(angle));mark.rotation.x=-.75})}
   e.material.uniforms.signal.value.set(...totals.map(n=>Math.sqrt(n)/(1.95+Math.sqrt(n))));spots[i].z=e.material.uniforms.signal.value.z;
   a.groups.forEach((g,j)=>{
    const angle=-.9+j*1.65,base=e.root.position.clone().add(new T.Vector3((j-.30)*1.12,.10,1.9+j*.34));
    keep.add(g.id);let item=stage.objects.get(g.id);if(!item)item=record(g.id,'objective',ink,base,0,draftIds.has(g.id));item.color=ink;item.material.uniforms.pigment.value.set(ink).convertLinearToSRGB();if(item.root.position.distanceTo(base)>.001)item.root.position.copy(base);{const from=item.material.uniforms.proposal.value,to=draftIds.has(g.id)?.42:1;if(from!==to)stage.animate('proposal-'+g.id,t=>item.material.uniforms.proposal.value=from+(to-from)*t,500)}
    g.actions.forEach((x,k)=>{
     keep.add(x.id);const theta=k*2.39996,dist=.33+.18*Math.sqrt(k),pos=base.clone().add(new T.Vector3(Math.cos(theta)*dist,.28+(x.parentId?.13:0),Math.sin(theta)*dist));
     let action=stage.objects.get(x.id);if(!action)action=record(x.id,'action',ink,pos,x.state,draftIds.has(x.id));
     {const from=action.material.uniforms.proposal.value,to=draftIds.has(x.id)?.42:1;if(from!==to)stage.animate('proposal-'+x.id,t=>action.material.uniforms.proposal.value=from+(to-from)*t,500)}
     const from=action.material.uniforms.signal.value.clone(),to=new T.Vector3(x.state===0?.7:0,x.state===1?.8:0,x.state===2?.8:0);
     if(action.state!==x.state){const old=action;stage.removeRecord(x.id,false);action=record(x.id,'action',ink,pos,x.state,draftIds.has(x.id));action.material.uniforms.signal.value.copy(from);stage.animate('state-'+x.id,t=>action.material.uniforms.signal.value.lerpVectors(from,to,t),1100)}
     action.state=x.state;action.color=ink;
     const actual=stage.objects.get(x.id);actual.state=x.state;actual.color=ink;actual.material.uniforms.pigment.value.set(ink).convertLinearToSRGB();
     if(actual.root.position.distanceTo(pos)>.001){const from=actual.root.position.clone();stage.animate('move-'+x.id,t=>actual.root.position.lerpVectors(from,pos,t),900)}
     const parentPosition=x.parentId?stage.objects.get(x.parentId)?.root.position:base.clone().add(new T.Vector3(0,.60,0));
     if(parentPosition){const delta=parentPosition.clone().sub(pos),signature=delta.toArray().join(',');if(actual.branchSignature!==signature){if(actual.branch){actual.root.remove(actual.branch);actual.branch.geometry.dispose()}actual.branch=tube(actual.root,[delta.toArray(),[delta.x*.6,delta.y+.12,delta.z*.6],[0,.10,0]],.012,actual.material);actual.branch.userData.recordId=x.id;actual.branchSignature=signature}}

     if(x.parentId){const parent=find(doc,x.parentId)?.x;if(parent)action.root.scale.setScalar(.78)}
    });
   });
  });
  doc.thoughts.forEach((t,i)=>{keep.add(t.id);if(!stage.objects.has(t.id)){const a=-.7+i*.46;record(t.id,'thought','#d5e8ed',new T.Vector3(Math.sin(a)*3.1,.42,3.5+Math.cos(a)*.35))}});
  for(const [id,item] of [...stage.objects])if(!keep.has(id))stage.removeRecord(id,!first);
  entries=entries.filter(e=>keep.has(e.id));for(let i=doc.plan.areas.length;i<floorCapacity;i++){floorColors[i].set(0);spots[i].set(10000,10000,0)}
  first=false;stage.initialised();stage.schedule();
 }
 return {...stage,sync,selectRecord:stage.focus,skip:stage.finish,get audit(){return stage.audit},get active(){return stage.active},dispose(){stage.dispose();for(const x of owned)x.dispose();for(const g of shared)g.dispose()}};
}
