import {sculptureStage,T} from './stage.js';
import {vertexShader,glass} from './glass-language.js';
import {colors,colorFor} from '../model.js';
const tau=Math.PI*2;
// Folded, double-ended cut-glass vessels rather than spherical network markers.
function vessel(radius,height,lobes=8){const p=[],uv=[],indices=[],rows=20,cols=lobes*4;for(let i=0;i<=rows;i++){const t=i/rows,profile=Math.pow(Math.sin(Math.PI*t),.58)*(.82+.18*Math.cos(t*Math.PI*4));for(let j=0;j<=cols;j++){const a=j/cols*tau+Math.sin(t*Math.PI)*.16,r=radius*profile*(1+.09*Math.cos(j/cols*tau*lobes));p.push(r*Math.cos(a),height*(t-.5),r*Math.sin(a));uv.push(j/cols,t);if(i<rows&&j<cols){const n=i*(cols+1)+j;indices.push(n,n+1,n+cols+1,n+1,n+cols+2,n+cols+1)}}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g}
export function openNexus(container,callbacks){
 let clock={value:0},first=true,docNow,lastMeta={},links=new Map(),loop=null,groupIds=[];
 const stage=sculptureStage(container,{...callbacks,moved(id,pos){moved(id,pos)},update(t){clock.value=t;for(const edge of links.values())if(edge.kind==='hierarchy'&&edge.state===1){const p=edge.curve.getPoint((t*.20)%1);edge.pulse.position.copy(p)}}},'nexus');
 const {scene}=stage,geometries={ethos:new T.TorusKnotGeometry(.52,.12,144,12,2,3),pillar:vessel(.35,1.3),objective:vessel(.27,.98,10),action:vessel(.18,.68,6),thought:vessel(.22,.78,7)},owned=new Set();
 const mat=(ink,state=-1,draft=false)=>{const m=new T.ShaderMaterial({uniforms:{pigment:{value:new T.Color(ink).convertLinearToSRGB()},signal:{value:new T.Vector3(state===0?.6:0,state===1?.9:0,state===2?.8:0)},time:clock,proposal:{value:draft?.42:1},emphasis:{value:1}},vertexShader,fragmentShader:glass.replace('uniform float time;','uniform float time; uniform float proposal,emphasis;').replace('gl_FragColor=vec4(1.-exp(-1.26*c),.76+.24*min(1.,rim+sky+edge+shine));','gl_FragColor=vec4((1.-exp(-1.26*c))*emphasis,proposal*(.76+.24*min(1.,rim+sky+edge+shine)));'),side:T.DoubleSide,transparent:true,depthWrite:false});owned.add(m);return m};
 const floorGeo=new T.PlaneGeometry(100,100),floorMat=new T.ShaderMaterial({uniforms:{time:clock},vertexShader,fragmentShader:`varying vec3 P;uniform float time;void main(){vec2 q=P.xz;float r=length(q);float c=pow(.5+.5*cos(r*5.+atan(q.y,q.x)*3.),20.);vec3 col=vec3(.014,.028,.053)+vec3(.04,.09,.11)*exp(-r*.15);col+=vec3(.13,.11,.06)*c*exp(-r*.32)*.35;gl_FragColor=vec4(col,1.);}`});const floor=new T.Mesh(floorGeo,floorMat);floor.rotation.x=-Math.PI/2;floor.position.y=-1.6;scene.add(floor);
 const archMat=new T.MeshStandardMaterial({color:'#455f71',metalness:.82,roughness:.29});owned.add(archMat);scene.add(new T.HemisphereLight(0xc5e5ff,0x111321,1.8));const light=new T.PointLight(0xffe3b5,70,40);light.position.set(-3,7,5);scene.add(light);
 function add(id,type,color,pos,state=-1,draft=false){const root=new T.Group(),material=mat(color,state,draft),body=new T.Mesh(geometries[type],material);root.add(body);root.position.copy(stage.positions.get(id)||pos);
  const inside=new T.Mesh(geometries[type],material);inside.scale.set(.68,.81,.68);inside.rotation.y=Math.PI/7;root.add(inside);const cage=new T.Group();root.add(cage);const geo=new T.TorusGeometry(type==='pillar'?.37:type==='objective'?.29:.20,.009,8,60);
  for(let j=0;j<(type==='thought'?2:3);j++){const rim=new T.Mesh(geo,archMat);rim.rotation.y=j*Math.PI/3;rim.rotation.x=Math.PI/2;rim.scale.set(1,type==='pillar'?1.7:1.45,1);cage.add(rim)}
  const coreMaterial=new T.MeshBasicMaterial({color:state===1?'#efb56e':color,transparent:true,opacity:.72}),core=new T.Mesh(geometries[type],coreMaterial);core.scale.set(.38,.58,.38);core.visible=type==='action'&&state>0;inside.visible=type!=='action'||state===2;root.add(core);
  const item={type,state,root,material,color,core,inside,coreMaterial,selected(on){material.uniforms.pigment.value.set(this.color||color).convertLinearToSRGB().multiplyScalar(on?1.8:1)},dispose(){material.dispose();owned.delete(material);coreMaterial.dispose();geo.dispose();if(this.assessmentRing){this.assessmentRing.geometry.dispose();this.assessmentRing.material.dispose()}}};stage.addRecord(id,root,item);
  if(!first)stage.animate(id,t=>{body.scale.set(Math.max(.0001,t),Math.max(.0001,t),Math.max(.0001,t));inside.scale.set(.68*Math.max(.0001,t),.81*Math.max(.0001,t),.68*Math.max(.0001,t));cage.rotation.y=(1-t)*.8;cage.scale.setScalar(Math.max(.0001,t))},1000);
  return stage.objects.get(id);
 }
 function path(a,b,kind){const mid=a.clone().add(b).multiplyScalar(.5),rise=kind==='dependency'?1.35:.72;return new T.CubicBezierCurve3(a,a.clone().lerp(mid,.8).add(new T.Vector3(0,rise,.25)),b.clone().lerp(mid,.8).add(new T.Vector3(0,rise,-.25)),b)}
 function edge(key,from,to,color,kind,state=0,draft=false){const start=stage.objects.get(from)?.root.position,end=stage.objects.get(to)?.root.position;if(!start||!end)return;const signature=JSON.stringify([start.toArray(),end.toArray(),kind,color,draft]);const old=links.get(key);if(old?.signature===signature){old.state=state;old.pulse.visible=kind==='hierarchy'&&state===1;return}
  if(old)removeEdge(key,false);const group=new T.Group(),curve=path(start,end,kind),mats=[],geos=[],material=new T.MeshStandardMaterial({color:kind==='dependency'?'#e8bd77':color,metalness:.65,roughness:.24,emissive:kind==='dependency'?'#422509':color,emissiveIntensity:.21,transparent:true,opacity:draft?.48:.85});mats.push(material);
  if(kind==='dependency'){
   for(let j=0;j<16;j++){const a=curve.getPoint(j/16),b=curve.getPoint((j+.58)/16),segment=new T.LineCurve3(a,b),g=new T.TubeGeometry(segment,1,.023,7,false);geos.push(g);group.add(new T.Mesh(g,material))}
   const coneGeo=new T.ConeGeometry(.105,.28,8),arrow=new T.Mesh(coneGeo,material),t=.84;arrow.position.copy(curve.getPoint(t));arrow.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),curve.getTangent(t).normalize());group.add(arrow);geos.push(coneGeo);
  }else{
   for(let i=-1;i<=1;i++){const points=Array.from({length:49},(_,j)=>curve.getPoint(j/48).add(new T.Vector3(i*.026*Math.cos(j*.65),i*.026*Math.sin(j*.65),0))),g=new T.TubeGeometry(new T.CatmullRomCurve3(points),32,i===0?.025:.009,7,false);geos.push(g);group.add(new T.Mesh(g,material))}
  }
  const pulseGeo=new T.SphereGeometry(.055,12,8),pulseMat=new T.MeshBasicMaterial({color:'#e0f7ff'}),pulse=new T.Mesh(pulseGeo,pulseMat);pulse.visible=kind==='hierarchy'&&state===1;group.add(pulse);mats.push(pulseMat);geos.push(pulseGeo);scene.add(group);
  links.set(key,{from,to,kind,state,group,curve,pulse,signature,material,color,draft,dispose(){scene.remove(group);geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose())}});
  if(!first)stage.animate('edge-'+key,t=>{let index=0;for(const mesh of group.children){if(mesh===pulse)continue;if(kind==='dependency')mesh.visible=index++/17<t;else if(mesh.geometry.index)mesh.geometry.setDrawRange(0,Math.floor(mesh.geometry.index.count*t/3)*3)}material.opacity=(draft?.48:.85)*(.5+.5*t)},1000);
 }
 function removeEdge(key,animate=true){const e=links.get(key);if(!e)return;links.delete(key);if(animate&&!first)stage.animate('remove-'+key,t=>e.material.opacity=1-t,550,e.dispose);else e.dispose()}
 function sync(doc,meta={}){
  docNow=doc;lastMeta=meta;const draftIds=new Set(meta.draftIds||[]),keep=new Set(['ethos']),relations=[];
  if(!stage.objects.has('ethos'))add('ethos','ethos','#f2c281',new T.Vector3(0,.8,0));
  doc.plan.areas.forEach((a,i)=>{
   const spread=Math.max(1,doc.plan.areas.length/5),theta=-Math.PI/2+i*tau/Math.max(1,doc.plan.areas.length),origin=new T.Vector3(Math.cos(theta)*3.15*spread,1.1+.45*Math.sin(theta),Math.sin(theta)*2.25*spread),color=colorFor(a,i);keep.add(a.id);if(!stage.objects.has(a.id))add(a.id,'pillar',color,origin);
   const pillar=stage.objects.get(a.id);pillar.root.position.copy(origin);pillar.color=color;pillar.material.uniforms.proposal.value=draftIds.has(a.id)?.42:1;pillar.material.uniforms.pigment.value.set(color).convertLinearToSRGB();
   relations.push(['h:ethos:'+a.id,'ethos',a.id,color,'hierarchy',-1]);
   a.groups.forEach((g,j)=>{const angle=theta+(j-(a.groups.length-1)/2)*.42,pos=new T.Vector3(Math.cos(angle)*(5.1*spread+j*.45),1.75+.55*Math.sin(angle+j),Math.sin(angle)*(3.65*spread+j*.26));keep.add(g.id);let node=stage.objects.get(g.id);if(!node)node=add(g.id,'objective',color,pos,-1,draftIds.has(g.id));{const from=node.material.uniforms.proposal.value,to=draftIds.has(g.id)?.42:1;if(from!==to)stage.animate('proposal-'+g.id,t=>node.material.uniforms.proposal.value=from+(to-from)*t,500)}
    node.color=color;node.material.uniforms.pigment.value.set(color).convertLinearToSRGB();if(!stage.positions.has(g.id))node.root.position.copy(pos);
    const assessment=g.attentionStatus||'not assessed';if(node.assessment!==assessment){if(node.assessmentRing){node.root.remove(node.assessmentRing);node.assessmentRing.geometry.dispose();node.assessmentRing.material.dispose();node.assessmentRing=null}if(assessment!=='not assessed'){const m=new T.MeshBasicMaterial({color:['adequate','well balanced'].includes(assessment)?'#88d5be':['intentional pause','intentionally paused'].includes(assessment)?'#a6b9d8':assessment==='needs less attention'?'#d1aff1':'#eac28e',transparent:true,opacity:.75}),halo=new T.Mesh(new T.TorusGeometry(.42,.014,8,64),m);halo.rotation.x=Math.PI/2;node.root.add(halo);halo.userData.recordId=g.id;node.assessmentRing=halo}node.assessment=assessment}
    relations.push(['h:'+a.id+':'+g.id,a.id,g.id,color,'hierarchy',-1]);
    g.actions.forEach((x,k)=>{const phi=angle+(k-(g.actions.length-1)/2)*.18,at=new T.Vector3(Math.cos(phi)*(5.9*spread+(k%3)*.28),.85+(k%2)*.65,Math.sin(phi)*(4.25*spread+(k%3)*.20));keep.add(x.id);let item=stage.objects.get(x.id);if(!item)item=add(x.id,'action',color,at,x.state,draftIds.has(x.id));{const from=item.material.uniforms.proposal.value,to=draftIds.has(x.id)?.42:1;if(from!==to)stage.animate('proposal-'+x.id,t=>item.material.uniforms.proposal.value=from+(to-from)*t,500)}item.color=color;item.material.uniforms.pigment.value.set(color).convertLinearToSRGB();if(!stage.positions.has(x.id))item.root.position.copy(at);
     if(item.state!==x.state){const from=item.material.uniforms.signal.value.clone(),to=new T.Vector3(x.state===0?.6:0,x.state===1?.9:0,x.state===2?.8:0);stage.animate('state:'+x.id,t=>item.material.uniforms.signal.value.lerpVectors(from,to,t),1000);item.state=x.state;item.core.visible=x.state>0;item.inside.visible=x.state===2;item.coreMaterial.color.set(x.state===1?'#efb56e':color)}
     relations.push(['h:'+(x.parentId||g.id)+':'+x.id,x.parentId||g.id,x.id,color,'hierarchy',x.state]);
     for(const dep of x.dependsOn||[])relations.push(['d:'+dep+':'+x.id,dep,x.id,'#edc080','dependency',-1]);
    });
   });
  });
  doc.thoughts.forEach((t,i)=>{keep.add(t.id);const x=(i-(doc.thoughts.length-1)/2)*1.15;if(!stage.objects.has(t.id))add(t.id,'thought','#bed7eb',new T.Vector3(x,1.0,4.3))});
  for(const id of [...stage.objects.keys()])if(!keep.has(id))stage.removeRecord(id,!first);
  const live=new Set(relations.map(r=>r[0]));for(const key of [...links.keys()])if(!live.has(key))removeEdge(key);
  for(const r of relations)edge(...r,draftIds.has(r[1])||draftIds.has(r[2]));
  first=false;stage.initialised();stage.schedule();
 }
 function select(ids){groupIds=ids;stage.select(ids);const neighbours=new Set(ids);for(const e of links.values())if(ids.includes(e.from)||ids.includes(e.to)){neighbours.add(e.from);neighbours.add(e.to)}for(const [id,item] of stage.objects)item.material.uniforms.emphasis.value=!ids.length||neighbours.has(id)?1:.28;for(const e of links.values())e.material.opacity=!ids.length||neighbours.has(e.from)&&neighbours.has(e.to)?.85:.13;
  if(loop){scene.remove(loop);loop.geometry.dispose();loop.material.dispose();loop=null}
  if(ids.length>1){const points=ids.map(id=>stage.objects.get(id)?.root.position).filter(Boolean);if(points.length>1){const center=points.reduce((a,b)=>a.add(b),new T.Vector3()).multiplyScalar(1/points.length),r=Math.max(.8,...points.map(p=>p.distanceTo(center)))+.35;const g=new T.TorusGeometry(r,.018,7,100),m=new T.MeshBasicMaterial({color:'#d4d9ed',transparent:true,opacity:.5});loop=new T.Mesh(g,m);loop.position.copy(center);loop.rotation.x=Math.PI/2;scene.add(loop)}}stage.schedule();
 }
 function moved(id,pos){for(const [key,e] of [...links])if(e.from===id||e.to===id)edge(key,e.from,e.to,e.color,e.kind,e.state,e.draft);callbacks.moved?.(id,pos)}
 // Move callback stays presentation-only. Rebuild affected fibres on each scene update.
 
 const baseDispose=stage.dispose;
 return {...stage,sync,select,selectRecord:stage.focus,skip:stage.finish,reflow(){if(docNow){sync(docNow,lastMeta);select(groupIds)}},get active(){return stage.active},get audit(){return {...stage.audit,relationships:[...links].map(([key,e])=>({key,from:e.from,to:e.to,kind:e.kind}))}},dispose(){for(const e of links.values())e.dispose();links.clear();if(loop){scene.remove(loop);loop.geometry.dispose();loop.material.dispose()}baseDispose();for(const g of Object.values(geometries))g.dispose();for(const m of owned)m.dispose()}};
}
