import * as T from '../metropolis/engine.js'
const tau=Math.PI*2
const xy=(r,a)=>[r*Math.cos(a),r*Math.sin(a)]
async function loadParts(){
 const get=async ext=>{const r=await fetch(new URL('parts.'+ext,import.meta.url));if(!r.ok)throw Error('Missing mechanical assets');return r}
 const [buf,ranges]=await Promise.all([get('bin').then(r=>r.arrayBuffer()),get('json').then(r=>r.json())])
 const parts={}
 for(const [name,[offset,count]] of Object.entries(ranges)){
  const input=new Float32Array(buf,offset*24,count*6),g=parts[name]=new T.BufferGeometry()
  for(const [key,start] of [['position',0],['normal',3]]){
   const values=new Float32Array(count*3)
   for(let i=0;i<count;i++)values.set(input.subarray(i*6+start,i*6+start+3),i*3)
   g.setAttribute(key,new T.Float32BufferAttribute(values,3))
  }
 }
 return parts
}
export async function create(canvas,data,links,inspect,signal){
 const parts=await loadParts()
 if(signal.aborted)return {dispose(){}}
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.08
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
 const camera=new T.PerspectiveCamera(32,1,.1,80),scene=new T.Scene()
 const studio=new T.RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer)
 const env=pmrem.fromScene(studio,.025)
 scene.environment=env.texture;scene.environmentIntensity=.44
 studio.dispose();pmrem.dispose()
 const sun=new T.DirectionalLight(0xffe8d2,2.1)
 sun.position.set(-5,4,7);sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-8,right:8,bottom:-8,top:8,near:.1,far:25})
 sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.009;sun.shadow.bias=-.00025
 scene.add(sun)
 const rim=new T.DirectionalLight(0x9ad5ff,1.6);rim.position.set(4,-3,1.6);scene.add(rim)
 const metal=(color,roughness=.23,metalness=.94)=>new T.MeshStandardMaterial({color,roughness,metalness})
 const gold=metal(0xd59945),rose=metal(0xd47f47),silver=metal(0xabb6c4,.18),steel=metal(0x788998,.32),navy=metal(0x152636,.35,.8),blue=metal(0x11243a,.17,.72),voidM=metal(0x05080e,.52,.24)
 // Procedural satin finish. Reflect a bank of narrow softboxes across bevels.
 for(const m of [gold,silver,rose,steel,blue,navy]){
  m.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 bench;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
    bench=(modelMatrix*vec4(transformed,1.)).xyz;`)
   shader.fragmentShader='varying vec3 bench;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 N=inverseTransformDirection(normal,viewMatrix);
    vec3 R=reflect(normalize(bench-cameraPosition),N);
    float grain=fract(52.982*fract(dot(floor(vec2(bench.x*9.,bench.y*386.)),vec2(.06711,.005837))));
    float h=R.x+.24*R.y+.035*bench.x;
    float strip=exp(-pow(abs(h+.22)*7.,2.))+.75*exp(-pow(abs(h-.34)*12.,2.))+.7*exp(-pow(abs(R.z-.23)*16.,2.));
    float sheen=.37+.81*strip+.19*grain+.17*cos(h*23.);
    outgoingLight=outgoingLight*sheen+diffuseColor.rgb*(.12+strip*strip*.72)*(.73+.44*grain)*max(N.z,0.);
    #include <opaque_fragment>`)
  }
 }
 function corundum(tint){
  return new T.ShaderMaterial({uniforms:{tint:{value:new T.Color(tint)}},
   vertexShader:`varying vec3 n,v,p;
    void main(){n=normalMatrix*normal;p=position;vec4 q=modelViewMatrix*vec4(position,1.);v=-q.xyz;gl_Position=projectionMatrix*q;}`,
   fragmentShader:`uniform vec3 tint;varying vec3 n,v,p;
    void main(){
     vec3 eye=normalize(v),N=normalize(n),r=reflect(-eye,N),through=refract(-eye,N,1./1.77);
     vec3 back=reflect(through,normalize(vec3(p.xy*1.5,-.68)));
     float sparkle=pow(max(0.,dot(back,normalize(vec3(.5,.4,.8)))),5.);
     float band=pow(max(0.,1.-abs(r.x+.37)),19.);
     float rim=pow(1.-max(dot(eye,N),0.),4.);
     vec3 c=tint*(.06+sparkle*2.4+.61*pow(abs(back.y),4.))+vec3(band*1.2+rim*.47);
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`})
 }
 const ruby=corundum(0xdc0031),amber=corundum(0xff9708)
 const hits=[],active=[],centres=new Map()
 function group(parent,x,y,z,pick){
  const o=new T.Object3D();o.position.set(x,y,z);parent.add(o)
  if(pick){o.userData.pick=pick;hits.push(o)}
  return o
 }
 function part(parent,name,m,x,y,z,r,h,w=r,t=0){
  const o=new T.Mesh(parts[name],m)
  o.position.set(x,y,z);o.scale.set(r,w,h);o.rotation.z=t
  o.castShadow=o.receiveShadow=true;parent.add(o);return o
 }
 function screw(p,x,y,z,r=.13){
  part(p,'cap',voidM,x,y,z,r*1.3,.06)
  part(p,'collet',silver,x,y,z+.025,r*1.21,.045)
  part(p,'cap',blue,x,y,z+.055,r,.067)
  part(p,'bar',voidM,x,y,z+.089,r*1.86,.007,r*.23,x*4+y)
 }
 function bearing(p,x,y,z,r,state){
  part(p,'cap',voidM,x,y,z,r,.035)
  part(p,'collet',gold,x,y,z+.02,r,.05)
  if(state)part(p,'stone',state===1?amber:ruby,x,y,z+.05,r*.73,r*.92)
 }
 function gear(p,type,m,x,y,z,r,n){
  const g=group(p,x,y,z)
  part(g,type,m,0,0,0,r,.116)
  for(let i=0;i<n;i++)part(g,'spoke',m,0,0,0,r,.094,r,i*tau/n)
  part(g,'cap',m,0,0,0,r*.25,.137)
  part(g,'cap',steel,0,0,-z/2,.115,z)
  return g
 }
 function bridge(p,x,y,u,v,z,w,m,name='bridge'){
  const a=Math.atan2(v-y,u-x),l=Math.hypot(v-y,u-x)
  part(p,name,m,x,y,z,l,.165,w,a)
  for(const [X,Y] of [[x,y],[u,v]])part(p,'disc',m,X,Y,z,w*.48,.165)
 }
 // Black rhodium plate and nested bezels
 const shadowMat=new T.ShaderMaterial({transparent:true,depthWrite:false,
 vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 q;void main(){gl_FragColor=vec4(.002,.004,.008,.93*(1.-smoothstep(.6,1.,length(q))));}'})
 parts.shade=new T.PlaneGeometry(2,2)
 function shade(x,y,r,z=.052){
  const o=part(scene,'shade',shadowMat,x+.065,y-.08,z,r,1)
  o.castShadow=false
 }
 function outline(s,w,h,r){
  s.moveTo(-w+r,-h);s.lineTo(w-r,-h);s.quadraticCurveTo(w,-h,w,-h+r)
  s.lineTo(w,h-r);s.quadraticCurveTo(w,h,w-r,h);s.lineTo(-w+r,h);s.quadraticCurveTo(-w,h,-w,h-r)
  s.lineTo(-w,-h+r);s.quadraticCurveTo(-w,-h,-w+r,-h);return s
 }
 function casework(w,h,r,z,depth,m,cut){
  const path=outline(new T.Shape(),w,h,r)
  if(cut)path.holes.push(outline(new T.Shape(),w-cut,h-cut,r-cut))
  const geo=new T.ExtrudeGeometry(path,{depth,bevelSize:.036,bevelThickness:.035,bevelSegments:3,curveSegments:18})
  const o=new T.Mesh(geo,m);o.position.z=z;o.receiveShadow=o.castShadow=true;scene.add(o)
 }
 casework(5.9,4.08,1.6,-.64,.62,navy)
 casework(5.99,4.17,1.7,-.55,.32,gold,.12)
 casework(5.91,4.09,1.62,0,.56,steel,.29)
 casework(5.86,4.04,1.57,.56,.02,silver,.09)
 casework(5.59,3.77,1.3,0,.37,rose,.066)
 for(const x of [-5.74,5.74])for(const y of [-2.25,0,2.25])screw(scene,x,y,.59,.092)
 const frameParts=new Set(scene.children)
 const spring=group(scene,-.25,.31,0,data)
 shade(-.25,.31,2.02)
 part(spring,'disc',voidM,0,0,.17,1.56,.23)
 part(spring,'train',rose,0,0,.45,1.66,.21)
 part(spring,'spring',silver,0,0,.56,1.4,.48)
 part(spring,'lip',rose,0,0,.76,1.51,.12)
 part(spring,'lip',gold,0,0,.83,1.46,.08)
 for(let i=0;i<24;i++){
  const coords=xy(1.445,i*tau/24)
  if(i%4===0)screw(spring,...coords,.87,.058)
  else part(spring,'cap',rose,...coords,.87,.036,.038)
 }
 part(spring,'disc',gold,0,0,.78,.32,.35)
 bridge(spring,-1.62,-.82,0,0,1.03,.61,silver)
 screw(spring,-1.62,-.82,1.13,.18)
 bearing(spring,0,0,1.14,.253,2)
 const trains=[[-2.94,1.21,1.31],[-2.88,-1.31,1.14],[.19,-1.89,1.02],[2.94,-1.17,1.31],[2.51,1.5,1.19]]
 const tracks=[[[-4.74,.58],[-4.53,2.19],[-3.13,2.99]],[[-4.76,-1.12],[-4.17,-2.74],[-2.58,-2.96]],[[-1.27,-2.94],[.22,-3.02],[1.69,-2.92]],[[3.13,-2.96],[4.57,-2.25],[4.79,-.71]],[[4.76,.86],[4.47,2.46],[3.05,3.02]]]
 data.areas.forEach((a,i)=>{
  if(!tracks[i])return
  const [x,y,r]=trains[i],p=group(scene,x,y,0,a)
  shade(x,y,r*1.27)
  part(p,'disc',voidM,0,0,.07,r*1.06,.062)
  part(p,'ring',steel,0,0,.18,r*.86,.08)
  gear(p,'train',i%2?rose:gold,0,0,.49+i%2*.12,r,5+i%3)
  part(p,'lip',gold,0,0,.561+i%2*.12,r*.912,.024)
  gear(p,'pinion',silver,0,0,.76,r*.32,6)
  const [u,v]=[[-1.23,2.87],[-1.7,-2.1],[1.55,-1.34],[3.82,.06],[1.09,2.98]][i]
  bridge(scene,u,v,x,y,.989,.63,i%2?steel:silver)
  part(scene,'bar',navy,(u+x)/2,(v+y)/2,1.073,Math.hypot(x-u,y-v)*.55,.009,.03,Math.atan2(y-v,x-u))
  part(scene,'disc',steel,u,v,.49,.23,.97)
  screw(scene,u,v,1.09,.18);bearing(p,0,0,1.1,.211,2)
  part(p,'cap',silver,0,0,1.246,.052,.03)
  // Alternating countersinks in the chapter ring
  for(let k=0;k<18;k++){
   const [cx,cy]=xy(r*.876,k*tau/18)
   part(p,'cap',k%3===0?rose:navy,cx,cy,.579+i%2*.12,.024,.012)
  }
  a.groups.forEach((g,j)=>{
   const t=a.groups.length===1?1:2*j/(a.groups.length-1),k=Math.min(1,Math.floor(t))
   const [X,Y]=tracks[i][k].map((q,d)=>q+(tracks[i][k+1][d]-q)*(t-k))
   const z=.81+.07*(i%2),r=.652*Math.min(1,2/Math.max(1,a.groups.length-1))
   const obj=group(scene,X,Y,0,g);frameParts.add(obj);centres.set(g,[X,Y,z])
   shade(X,Y,r*1.4)
   part(obj,'disc',navy,0,0,z-.28,r*.85,.52)
   const rotor=gear(obj,'wheel',gold,0,0,z,r,6)
   if(g.actions.some(a=>a.state===1))active.push(rotor)
   part(rotor,'band',steel,0,0,.075,r*.85,.08)
   part(rotor,'lip',rose,0,0,.117,r*.855,.045)
   part(rotor,'lip',gold,0,0,.123,r*.5,.049)
   g.actions.slice(0,12).forEach((a,k)=>bearing(rotor,...xy(r*.666,k*tau/Math.min(12,g.actions.length)),.126,r*.164,a.state))
   screw(obj,0,0,z+.13,r*.267)
   if(g.flag)part(obj,'bar',new T.MeshBasicMaterial({color:0x65ffff}),0,-r*.85,z+.2,.091,.08,.091,.785)
  })
 })
 const escapement=gear(scene,'escape',gold,.23,2.82,.46,.78,5)
 screw(escapement,0,0,.11)
 part(scene,'fork',silver,-.99,2.89,.66,.82,.105,.69,-.18)
 for(const y of [2.48,3.04])part(scene,'bar',ruby,-.23,y,.68,.145,.135,.105)
 for(const [x,y,r] of [[-1.85,2.22,.61],[-1.4,-1.45,.57],[1.55,-.62,.57],[3.95,1.85,.56],[2.06,-2.27,.48]]){
  gear(scene,'wheel',steel,x,y,.258,r,6);screw(scene,x,y,.34,.102)
 }
 const upper=scene.children.filter(o=>!frameParts.has(o))
 const rods=group(scene,0,0,0)
 const blued=metal(0x2677aa,.25,.75)
 const connected=new Set()
 for(const {from,to} of links){
  const a=centres.get(from.g),b=centres.get(to.g)
  if(!a||!b||a===b)continue
  const [x,y]=a,[u,v]=b
  const z=.14+(.04*(rods.children.length%5))
  bridge(rods,x,y,u,v,z,.3,blued)
  part(rods,'bar',silver,(x+u)/2,(y+v)/2,z+.085,Math.hypot(u-x,v-y)*.86,.014,.024,Math.atan2(v-y,u-x))
  for(const end of [a,b]){
   if(connected.has(end))continue
   connected.add(end)
   const [X,Y,H]=end
   part(rods,'cap',blued,X,Y,.27,.176,.4)
   part(rods,'collet',blued,X,Y,H+.229,.138,.052)
  }
 }
 let width,height,dirty=true
 const target=new T.Vector3(0,-.43,.54)
 camera.up.set(0,0,1)
 const controls=new T.OrbitControls(camera,canvas)
 camera.up.set(0,0,1);controls.target.copy(target)
 controls.minDistance=4;controls.maxDistance=27;controls.maxPolarAngle=1.35
 controls.addEventListener('change',()=>dirty=true)
 function fit(){
  const d=Math.max(16.5,25.4/camera.aspect)
  controls.maxDistance=d*1.5
  controls.target.copy(target);camera.position.set(1.12,-10.8,11.45).normalize().multiplyScalar(d).add(target);controls.update()
 }
 function adjust(z){if(!z)fit();else camera.position.sub(controls.target).multiplyScalar(1/z).add(controls.target);controls.update();dirty=true}
 let start
 canvas.onpointerdown=e=>start=[e.clientX,e.clientY]
 canvas.onpointerup=e=>{
  if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return
  const ray=new T.Raycaster()
  ray.setFromCamera(new T.Vector2(2*e.offsetX/width-1,1-2*e.offsetY/height),camera)
  let o=ray.intersectObjects(hits.filter(h=>h.visible),true)[0]?.object
  while(o&&!o.userData.pick)o=o.parent
  inspect(o?.userData.pick)
 }
 return {zoom:adjust,linkView(open){
  upper.forEach(o=>o.visible=!open)
  renderer.shadowMap.needsUpdate=true
  dirty=true
 },draw(dt){
  if(width!==canvas.clientWidth||height!==canvas.clientHeight){
   width=canvas.clientWidth;height=canvas.clientHeight
   renderer.setPixelRatio(Math.min(1.7,devicePixelRatio));renderer.setSize(width,height,false)
   camera.aspect=width/height;camera.updateProjectionMatrix();fit()
  }
  if(dt&&active.length){for(const o of active)o.rotation.z-=dt*.12;dirty=true}
  if(dirty){renderer.render(scene,camera);dirty=false;canvas.dataset.ready='true'}
 },dispose(){
  controls.dispose();env.dispose();sun.shadow.dispose()
  scene.traverse(o=>{o.material?.dispose();o.geometry?.dispose()})
  renderer.dispose();renderer.forceContextLoss()
 }}
}
