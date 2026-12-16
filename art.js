import {woodland} from './grove/woodland.js'
import * as T from './metropolis/engine.js'
const pi=Math.PI,V=T.Vector3
export function mount(host,mode,p){
 if(mode==='passage')return woodland(host,p)
 const renderer=new T.WebGLRenderer({antialias:true}),canvas=renderer.domElement
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.025,500)
 const node=(tag,text,parent=host)=>{let n=document.createElement(tag);n.textContent=text;parent.append(n);return n}
 host.classList.add('observatory');host.append(canvas)
 const header=node('div',''),title=node('strong',mode==='compass'?'The Compass':'Passage of Time',header),status=node('div','',header)
 const controls=node('div',''),select=node('select','',controls)
 select.ariaLabel='Inspect records'
 const button=(name,fn)=>{let b=node('button',name,controls);b.onclick=fn;return b}
 const targets=[],choices=[]
 function option(name,fn,obj){
  node('option',name,select);choices.push(fn)
  if(obj){obj.userData.pick=choices.length-1;targets.push(obj)}
 }
 select.onchange=()=>{dirty=true;choices[select.selectedIndex]()}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 function mesh(parent,g,m,x=0,y=0,z=0){
  let o=new T.Mesh(g,m);parent.add(o);o.position.set(x,y,z);return o
 }
 function group(parent,x=0,y=0,z=0){let o=new T.Object3D;parent.add(o);o.position.set(x,y,z);return o}
 const basic=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide})
 let goal=new V(),eye=new V(),aim=new V(),update,resource,drag,angle=0
 const ray=new T.Raycaster()
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,angle];canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{if(drag)angle=drag[2]+(e.clientX-drag[0])*.006}
 canvas.onpointerup=e=>{
 if(!drag)return
 let dx=Math.hypot(e.clientX-drag[0],e.clientY-drag[1]);drag=null
 if(dx>6)return
 let r=canvas.getBoundingClientRect()
 ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera)
 const pick=ray.intersectObjects(targets,true).find(h=>!h.object.userData.halo)
 if(pick?.object.userData.records){
 select.selectedIndex=pick.object.userData.records[pick.instanceId];select.onchange();return
 }
 let hit=pick?.object
 while(hit&&hit.userData.pick==null)hit=hit.parent
 if(hit){select.selectedIndex=hit.userData.pick;select.onchange()}
 }
 canvas.onpointercancel=()=>drag=null
 const beams=[]
 let disposed=false,selected=null
 const bearings=[],indicator=node('div','Latest saved reviews · independent of the activity period',header)
 indicator.className='interpret'
 const note=node('div','',header)
 note.className='review-note'
 const illuminate=g=>{
 selected=g;host.classList.toggle('focused',!!g)
 for(const b of beams)b.uniforms.strength.value=!g?.90:b.record===g?2.05:.014
 for(const [item,ring] of bearings)ring.visible=item===g
 }
 
 if(mode==='compass'){
 scene.background=new T.Color(0x071119)
 const pm=new T.PMREMGenerator(renderer),room=new T.RoomEnvironment()
 resource=pm.fromScene(room,.035);scene.environment=resource.texture;room.dispose();pm.dispose()
 const metal=(color,roughness=.24)=>new T.MeshStandardMaterial({color,metalness:.91,roughness,side:T.DoubleSide})
 const gold=metal(0xe5ab60),steel=metal(0x879aa5),ink=metal(0x213342,.36),bright=metal(0xffdb8d,.13)
 const key=new T.DirectionalLight(0xffe7c4,3);key.position.set(-4,6,3);scene.add(key)
 const lamp=new T.PointLight(0x77edff,15);lamp.position.y=1.6;scene.add(lamp)
 function turn(parent,profile,m){
 let pos=[],idx=[]
 for(let j=0;j<=80;j++){
 let a=pi*j/40
 for(let [r,y] of profile){
 let k=pos.length/3,l=profile.length
 if(j&&k%l)idx.push(k-l-1,k-l,k,k-l-1,k,k-1)
 pos.push(r*Math.sin(a),y,r*Math.cos(a))
 }}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return mesh(parent,g,m)
 }
 function rim(o,r,h,w,m){
 turn(o,[[r-w,h],[r-w,h+w*.7],[r-w*.7,h+w],[r-.004,h+w],[r,h+w*.75],[r,h],[r-w,h]],m)
 }
 function ticks(o,r,y,n){
 let inst=new T.InstancedMesh(new T.BoxGeometry(),bright,n),tmp=new T.Object3D
 for(let j=0;j<n;j++){let a=2*pi*j/n;tmp.position.set(r*Math.sin(a),y,r*Math.cos(a));tmp.rotation.y=a;tmp.scale.set(.008,.009,j%5?.038:.1);tmp.updateMatrix();inst.setMatrixAt(j,tmp.matrix)}
 o.add(inst)
 }
 function lens(o,r,y,color){
 let g=new T.SphereGeometry(r,64,32),m=new T.ShaderMaterial({uniforms:{tint:{value:new T.Color(color)}},vertexShader:`varying vec3 N,D;void main(){vec4 v=modelViewMatrix*vec4(position,1.);D=-v.xyz;N=normalMatrix*normal;gl_Position=projectionMatrix*v;}`,fragmentShader:`varying vec3 N,D;uniform vec3 tint;void main(){
 vec3 n=normalize(N),v=normalize(D),r=reflect(-v,n);
 float f=1.-abs(dot(n,v)),s=abs(r.y-.38*r.x);
 vec3 inner=refract(-v,n,.665);
 float radius=length(inner.xy+.31*v.xy);
 float aperture=exp(-abs(radius-.24)*62.)+.37*exp(-abs(radius-.27)*110.);
 vec3 c=.54*aperture*sqrt(tint)+.10*pow(.5+.5*sin(atan(inner.y,inner.x)*9.+radius*28.),6.)*smoothstep(.2,.55,radius)*tint+tint*(.09+.68*pow(f,.7)+.46*pow(max(0.,-r.y),4.));
 c+=vec3(.42,.77,1.)*exp(-abs(s-.51)*36.)+.83*exp(-abs(s-.56)*89.);
 c+=.55*(.5+.5*cos(vec3(0.,2.,4.)+f*31.))*pow(f,2.);
 c+=vec3(.96,.82,.59)*pow(max(0.,dot(r,normalize(vec3(-.6,.5,.7)))),62.);
 gl_FragColor=vec4(c,1.);}`})
 mesh(o,g,m,0,y).scale.y=.55
 }
 const bed=new T.ShaderMaterial({vertexShader:'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 v;void main(){float r=length(v),a=atan(v.x,v.y);
 float h=fract(sin(dot(floor(v*233.),vec2(13.6,76.2)))*4723.);
 float scratch=fract(sin(floor(r*610.))*2736.);
 vec3 c=vec3(.055,.112,.143)*(.85+.16*scratch+.16*h+.34*sin(a*3.))+.016*h;
 c+=vec3(.22,.16,.08)*(.65+.35*sin(5.*a))*(exp(-abs(r-4.57)*120.)+exp(-abs(r-4.65)*120.)+exp(-abs(r-1.58)*160.)+step(4.67,r)*step(r,4.85)*pow(abs(cos(120.*a)),32.));
 gl_FragColor=vec4(c*exp(-r*r*.018),1.);}`})
 mesh(scene,new T.PlaneGeometry(160,160),bed,0,-.55).rotation.x=-pi/2
 const center=group(scene)
 turn(center,[[0,-.46],[.85,-.46],[.88,-.4],[.88,-.24],[.72,-.19],[.71,.21],[0,.21]],ink)
 for(let j=0;j<8;j++)rim(center,.76-j*.009,-.17+j*.05,.024,j%3?gold:steel)
 rim(center,.94,-.38,.085,gold);ticks(center,.815,-.234,160)
 rim(center,.71,.18,.094,bright);lens(center,.625,.225,0x6cffff)
 new T.GLTFLoader().load(new URL('grove/mount.glb',import.meta.url).href,asset=>{
 if(disposed){asset.scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});return}
 for(let j=0;j<5;j++){
 let part=asset.scene.clone()
 part.traverse(o=>{if(o.name.startsWith('mark'))o.visible=o.name==='mark'+j})
 part.rotation.y=j*pi*2/5;scene.add(part)
 }
 dirty=true
 })
 rim(center,1.31,-.37,.094,steel);rim(center,1.27,-.256,.045,bright)
 rim(center,1.08,-.23,.035,gold);ticks(center,1.16,-.214,240)
 let distance=10,height=8
 function reset(){illuminate(null);note.textContent="";distance=8.6;height=9.9;goal.set(0,0,0);angle=.22;status.textContent='Ethos · '+p.ethos+'  /  Drag to rotate'}
 option('All bearings',reset);reset()
 const names=['Aligned · inward','Questionable · oblique','Drifting · outward','Not reviewed']
 p.areas.forEach((a,i)=>{
 let arm=group(scene);arm.rotation.y=i*2*pi/5
 for(let x of [-.14,.14]){
 mesh(arm,new T.BoxGeometry(.105,.13,2.9),ink,x,-.34,2.32)
 mesh(arm,new T.BoxGeometry(.025,.018,2.9),gold,x,-.217,2.32)
 }
 for(let sign of [-1,1]){
 let collar=group(arm,.34*sign,-.177,1.68)
 rim(collar,.086,0,.031,gold);rim(collar,.056,.002,.055,steel)
 mesh(collar,new T.BoxGeometry(.09,.009,.013),ink,0,.061).rotation.y=.6
 }
 let groups=a.groups.filter(g=>!g.direct)
 let scale=1/Math.max(1,Math.ceil(groups.length/3))
 for(let j=0;j<3;j++){
 let x=(j-1)*1.14,z=j===1?3.65:2.78
 let base=group(arm,x,-.23,z)
 rim(base,.58,-.11,.09,steel);rim(base,.55,-.04,.047,bright)
 turn(base,[[0,0],[.55,0],[.55,.07],[.51,.12],[0,.12]],ink)
 rim(base,.53,.09,.035,gold);ticks(base,.435,.125,90)
 }
 groups.forEach((g,j)=>{
 const slot=j%3,row=Math.floor(j/3),x=(row-(Math.ceil((groups.length-slot)/3)-1)/2)*.89*scale
 const o=group(arm,(slot-1)*1.14+x,-.08,slot===1?3.65:2.78)
 o.scale.setScalar(scale)
 turn(o,[[0,0],[.35,0],[.36,.03],[.32,.12],[.29,.15],[.29,.31],[0,.31]],steel)
 for(let k=0;k<5;k++)rim(o,.33,.035+k*.04,.021,k%2?gold:ink)
 rim(o,.325,.24,.055,bright)
 const k=g.alignment<0?3:g.alignment,c=[0xffd779,0xff9927,0xff5258,0x9aa5ac][k]
 lens(o,.272,.314,k===3?0x485260:c)
 ticks(o,.294,.299,80)
 const marker=group(o);rim(marker,.386,.065,.02,basic(0xffebaf));marker.visible=false;bearings.push([g,marker])
 for(let n=0;n<4;n++) {
 let a=n*pi/2+.78
 let lock=group(o,Math.cos(a)*.298,.293,Math.sin(a)*.298)
 rim(lock,.019,0,.018,steel)
 mesh(lock,new T.BoxGeometry(.027,.005,.004),ink,0,.019).rotation.y=a
 }
 const rotor=group(o,0,.36);rotor.rotation.y=[pi+Math.atan2(o.position.x,o.position.z),(o.position.x<0?-1:1)*1.35+Math.atan2(o.position.x,o.position.z),Math.atan2(o.position.x,o.position.z),0][k]
 let port=group(rotor,0,0,.23);port.rotation.x=pi/2
 rim(port,.13,0,.08,steel);rim(port,.12,.08,.035,gold)
 if(k<3){
 const len=(k===0?Math.hypot(o.position.x,o.position.z)-.72:1.29)/scale
 const beam=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{strength:{value:1},time:{value:0},tint:{value:new T.Color(c)}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float time,strength;uniform vec3 tint;varying vec2 v;void main(){float d=abs(v.x-.5);float a=exp(-d*12.)+.82*exp(-d*100.);gl_FragColor=vec4(tint,strength*a*(.30+1.52*pow(.5+.5*cos(12.*v.y-time*6.),6.))*(1.-smoothstep(.83,1.,v.y)));}'})
 beam.record=g;beams.push(beam)
 const stripe=mesh(port,new T.PlaneGeometry(.64,len),beam,0,len/2+.11);stripe.rotation.x=0
 }
 option(a.name+' / '+g.name+' · '+names[k],()=>{
 illuminate(g);o.getWorldPosition(goal)
 distance=3.1*scale;height=3.85*scale;angle=arm.rotation.y+1.24
 note.textContent=g.reviewNote||''
 if(k===0)goal.multiplyScalar(.78)
 else if(k===2)goal.multiplyScalar(1.10)
 status.textContent=a.name+' / '+g.name
 const review=node('div',names[k]+(g.reviewDate?'   ·   Reviewed '+g.reviewDate:''),status);review.className='bearing-status'
 
 },o)
 })
 })
 button('Macro',()=>{if(!selected)return;targets[select.selectedIndex-1].getWorldPosition(goal);distance=1.48*targets[select.selectedIndex-1].scale.x;height=distance*.94;goal.y+=.24*targets[select.selectedIndex-1].scale.x}).className='macro'
 button('Overview',()=>{select.selectedIndex=0;reset()})
 update=t=>{eye.set(distance*Math.sin(angle),height,distance*Math.cos(angle)).multiplyScalar(Math.max(1,1.05/camera.aspect)).add(goal);for(let b of beams)b.uniforms.time.value=t}
 }
 function resize(){dirty=true;let w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)}
 let dirty=true;let observer=new ResizeObserver(resize);observer.observe(host);resize()
 update(0);camera.position.copy(eye);aim.copy(goal)
 let id
 function draw(t){
 id=requestAnimationFrame(draw)
 if(document.hidden)return
 update(reduced&&mode==="compass"?0:t/1000)
 if(!dirty&&(mode==='passage'||reduced)&&camera.position.distanceToSquared(eye)<1e-9&&aim.distanceToSquared(goal)<1e-9)return
 dirty=false
 camera.position.lerp(eye,reduced?1:.14);aim.lerp(goal,reduced?1:.14);camera.lookAt(aim)
 renderer.render(scene,camera)
 }
 draw(0)
 return ()=>{disposed=true;cancelAnimationFrame(id);observer.disconnect();scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});resource?.dispose();renderer.dispose();renderer.forceContextLoss()}
}
