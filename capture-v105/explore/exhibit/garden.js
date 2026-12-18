import * as T from '../lumen/three.module.js';
const pi=Math.PI, tau=2*pi, {cos,sin,pow}=Math;
const vertexShader=`
 varying vec3 N,V,P; varying vec2 st;
 void main(){
 vec4 q=modelViewMatrix*vec4(position,1.);
 V=-q.xyz;N=normalMatrix*normal;st=uv;P=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*q;}`;
const glass=`
 varying vec3 N,V,P; varying vec2 st;
 uniform vec3 pigment,signal;
 uniform float time;
 void main(){
 vec3 v=normalize(V),n=normalize(N);vec3 r=reflect(-v,n);
 float rim=pow(1.-abs(dot(n,v)),2.);
 float edge=pow(abs(st.x*2.-1.),24.);
 float veins=sin(45.*st.x+2.*sin(st.y*6.)+st.x*6.);
 float stripe=pow(abs(veins),24.);
 float shine=pow(max(0.,dot(r,normalize(vec3(-1.,2.,.3)))),18.)+pow(max(0.,dot(r,normalize(vec3(1.,.3,.6)))),40.);
 float sky=pow(max(0.,1.-abs(r.y+.12+.18*r.x)),24.)+.8*pow(abs(r.x),38.);
 vec3 irid=.66+.34*cos(8.*r.z+vec3(0.,1.8,3.6)+st.x*7.);
 vec3 c=pigment*(.14+.29*abs(n.y)+.18*sin(r.y*9.)+.12*stripe+.5*rim);
 c+=irid*(sky*.85+shine+rim*.6)+vec3(1.,.84,.56)*edge*.58;
 c+=signal.x*vec3(.36,.81,1.)*pow(abs(veins),9.)*.8;
 c+=signal.y*vec3(1.,.53,.06)*pow(.5+.5*cos(st.y*7.-time*2.3),3.);
 c+=signal.z*pigment*(.34+.72*stripe+rim);
 gl_FragColor=vec4(1.-exp(-1.26*c),.76+.24*min(1.,rim+sky+edge+shine));}`;
const floorFS=`
 varying vec3 P;
 uniform vec3 colors[5],spots[5];uniform float time;
 void main(){
 vec2 p=P.xz;
 vec3 c=vec3(.008,.023,.046)+vec3(.025,.064,.082)*exp(-.05*dot(p,p));
 for(int i=0;i<5;i++){
 vec2 s=p-spots[i].xy;float d=length(s),a=atan(s.y,s.x);
 float ripple=d+.018*sin(13.*a+time*.4)+.03*sin(a*7.-d*3.);
 float caustic=pow(.5+.5*cos(ripple*38.),9.);
 float shaft=pow(abs(sin(6.*a+sin(d*4.))),5.);
 c+=colors[i]*(.23+caustic*.19+shaft*.25+spots[i].z*.69)*exp(-.78*d*d);
 }
 c+=vec3(.7,.36,.09)*exp(-dot(p,p)*1.6);
 vec2 q=p*7.;float h=fract(sin(dot(floor(q),vec2(34.2,73.7)))*1392.23);
 if(h>.93)c+=vec3(.95,.8,.5)*exp(-length(fract(q)-.5)*22.)*exp(-.045*dot(p,p));
 gl_FragColor=vec4(c,1.);}`;
function sheet(layer){
 const g=new T.PlaneGeometry(1,1,24,26),{uv,position}=g.attributes;
 for(let i=0;i<uv.count;i++){
  const u=uv.getX(i)*2-1,v=uv.getY(i),s=pow(Math.max(0,sin(pi*v)),.64);
  const w=(.44+.12*v)*s+.002;
  const r=.04+v*(1.26-.33*layer);
  position.setXYZ(i,u*w*(1-.17*layer),v*(.28+.32*layer)+s*(.16*u*u-.14+.014*cos(u*23))+.19*v*v*v+.046*sin(v*8+u*3)*s,r);
 }
 g.computeVertexNormals();return g;
}
export function create(canvas,entries){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,4,-4,.1,80),clock={value:0};
 const meshes=[],blooms=[],pulse=[],colors=[],spots=[];
 const sheets=[0,1,2].map(sheet),ring=new T.TorusGeometry(.082,.021,7,32),bead=new T.SphereGeometry(.073,16,12);
 function add(parent,geo,mat,index){
  const m=new T.Mesh(geo,mat);parent.add(m);m.userData.index=index;meshes.push(m);return m;
 }
 const material=(color,state)=>new T.ShaderMaterial({uniforms:{pigment:{value:color},signal:{value:state},time:clock},vertexShader,fragmentShader:glass,side:T.DoubleSide,transparent:true});
 const tone=x=>new T.Color(x).convertLinearToSRGB();
 const amber=new T.MeshBasicMaterial({color:0xffad29}),white=new T.MeshBasicMaterial({color:0xbcefff});
 const roots=new T.TorusGeometry(1,.048,12,100);
 entries.slice(0,5).forEach(({color,values},i)=>{
  const a=i*tau/5,group=new T.Group();scene.add(group);
  group.position.set(3.53*sin(a),0,-2.52*cos(a));
  const signals=new T.Vector3(...values.map(n=>Math.sqrt(n)/(1.95+Math.sqrt(n))));
  const ink=tone(color);colors.push(ink);spots.push(new T.Vector3(group.position.x,group.position.z,signals.z));
  const mat=material(ink,signals),solid=new T.MeshBasicMaterial({color});
  const baseMat=material(ink.clone().multiplyScalar(.25),new T.Vector3());const flower=new T.Group();group.add(flower);flower.position.y=.52;blooms.push(flower);
  for(let layer=0;layer<3;layer++){
   for(let j=0;j<10-layer*2;j++){
    const petal=add(flower,sheets[layer],mat,i);
    petal.rotation.y=tau*j/(10-layer*2)+layer*.34+i;
    petal.scale.y=1+.12*sin(17*j+i);
   }
  }
  for(let j=0;j<3;j++){
   const stem=add(group,roots,baseMat,i);stem.rotation.x=pi/2;stem.scale.setScalar(1.43-j*.2);stem.position.y=.15;
   const n=values[j],total=n<=7?n:7+Math.ceil(3*Math.log2(n/7));
   for(let m=0;m<total;m++){
    const angle=(m-(total-1)*.5)*Math.min(.34,5.9/total),radius=1.43-j*.2;
    const b=add(group,j?bead:ring,[white,amber,solid][j],i);
    b.position.set(radius*sin(angle),.235,radius*cos(angle));b.rotation.x=-.75;
    if(j===1)pulse.push(b);
   }
  }
  const core=add(flower,new T.SphereGeometry(.235,32,20),mat,i);core.position.y=.25;
 });
 while(spots.length<5){spots.push(new T.Vector3(100,100,0));colors.push(new T.Color(0))}
 const heart=material(tone('#ffbb66'),new T.Vector3(0,0,.52));
 const knot=add(scene,new T.TorusKnotGeometry(.44,.104,196,16,2,3),heart,-2);knot.position.y=.86;
 const floor=add(scene,new T.PlaneGeometry(150,150),new T.ShaderMaterial({vertexShader,fragmentShader:floorFS,uniforms:{colors:{value:colors},spots:{value:spots},time:clock}}),-1);floor.rotation.x=-pi/2;
 return {
 draw(w,h,t,cam){
  const d=Math.min(devicePixelRatio,1.5);
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d))renderer.setSize(Math.round(w*d),Math.round(h*d),false);
  const y=Math.max(3.58,5.2*h/w)/cam.zoom,p=.91+cam.y;
  camera.top=y;camera.bottom=-y;camera.right=y*w/h;camera.left=-camera.right;camera.updateProjectionMatrix();
  camera.position.set(16*cos(p)*sin(cam.x),.75+16*sin(p),16*cos(p)*cos(cam.x));const target=blooms[cam.focus]?.parent.position||new T.Vector3();
  camera.position.add(target);camera.lookAt(target.x,.75,target.z);
  clock.value=t;knot.rotation.y=t*.09;
  blooms.forEach((m,i)=>{m.rotation.x=.11+.055*sin(t*.58+i);m.rotation.z=.07*cos(t*.56+i)});
  pulse.forEach(b=>b.scale.setScalar(1.12+.32*sin(t*2.3)));
  renderer.render(scene,camera);
 },
 pick(x,y){
  const r=new T.Raycaster();r.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera);
  return r.intersectObjects(meshes,false)[0]?.object.userData.index??-1;
 },
 dispose(){
  new Set(meshes.flatMap(m=>[m.geometry,m.material]).concat(sheets,ring,bead,amber,white,roots)).forEach(r=>r.dispose());
  renderer.dispose();renderer.forceContextLoss();
 }};
}
