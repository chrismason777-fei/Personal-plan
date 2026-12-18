import * as T from '../metropolis/engine.js'
const months='January February March April May June July August September October November December'.split(' ')
const palette=['ffbf62','75d5cf','ff958a','b4a2fe','c0de82']
const seasons=[0,0,1,1,1,2,2,2,3,3,3,0]
// Registration points in the overhead plate. Each arc spans one calendar month.
const route=[[64,794],[309,749],[590,790],[890,842],[1198,815],[1331,601],[1070,472],[753,493],[407,493],[208,339],[456,201],[791,251],[1165,234],[1482,124]]
function map(t,i=2){
 t=t*13/12
 let j=Math.floor(t),u=t-j
 function at(k){let a=route[Math.min(13,Math.max(0,k))];return a}
 function curve(k){
 let a=at(j-1)[k],b=at(j)[k],c=at(j+1)[k],d=at(j+2)[k]
 return b+.5*u*((c-a)+u*((2*a-5*b+4*c-d)+u*(3*(b-c)+d-a)))
 }
 let dx=at(j+1)[0]-at(j)[0],dy=at(j+1)[1]-at(j)[1],f=(i-2)*7/Math.hypot(dx,dy)
 return [(curve(0)-dy*f)/1536,(curve(1)+dx*f)/1024]
}
const vert='varying vec2 v;void main(){v=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}'
const relief=`
varying vec2 v;
uniform float travel,year,zoom;
uniform vec2 centre;
void main(){
 vec2 uv=vec2(.5+.5*position.x,.5-.5*position.y);
 float base=max(0.,uv.y-.345);
 float banks=position.z-base;
 float move=travel*banks*(1.-year);
 vec2 edge=smoothstep(vec2(0.),vec2(.21),min(uv,1.-uv));
 vec2 parallax=(uv-vec2(.5,.345))*move*edge;
 v=uv;
 gl_Position=vec4(position.xy+parallax*vec2(2.,-2.),0.,1.);
}`
const forest=`
varying vec2 v;
uniform sampler2D plate,atlas,previous;uniform float blend;
uniform float time,travel,season,missing,year,zoom,month;
uniform vec2 centre;
uniform vec3 pigment[5];
float hash(vec2 p){return fract(sin(dot(p,vec2(44.53,97.35)))*4758.35);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
float path(float y){
 return .5+.04*sin(y*15.+.3)-.04*exp(-pow(abs(y-.445)*16.,2.));}
void main(){
 vec2 q=centre+(v-.5)/zoom;
 float dz=max(0.,q.y-.345);
 vec2 uv=vec2(.5,.345)+(q-vec2(.5,.345))/(1.+travel*dz);
 float shade=clamp(1.-uv.y*1.95,0.,1.);
 uv.x+=shade*.0014*sin(uv.y*57.+uv.x*23.+time*.93);
 vec2 registered=vec2(uv.x,1.-uv.y);
 vec3 src=mix(texture2D(previous,registered).rgb,texture2D(plate,registered).rgb,blend);
 float lum=dot(src,vec3(.27,.6,.13));
 vec3 c=src*vec3(.64,.72,.82)+vec3(.018,.046,.079)*(1.-lum);
 c*=1.-.26*smoothstep(.28,.78,uv.y);
 float r=uv.x+uv.y*.52-.85;
 float rays=noise(vec2(r*36.+.03*time,month))*noise(vec2(r*12.,.02*time));
 c+=vec3(1.,.79,.46)*rays*exp(-r*r*6.)*(1.-smoothstep(.05,.73,uv.y))*.52;
 // Worn paths. Albedo and rough edges come from the forest floor.
 if(uv.y>.405){
 float d=max(.04,uv.y-.35),x=uv.x-path(uv.y);
 float grit=noise(uv*vec2(560.,280.));
 for(int i=0;i<5;i++){
 float k=float(i)-2.;
 float lateral=k*.294+.074*sin(uv.y*23.+k*1.8);
 float dist=abs(x/d-lateral+.045*(grit-.5));
 float tread=(1.-smoothstep(.054,.145,dist))*smoothstep(.405,.475,uv.y);
 c=mix(c,c*vec3(1.23,1.18,1.06)+pigment[i]*(.022+.078*grit),tread);
 float leaf=noise(vec2(uv.x*240.,uv.y*370.));
 c+=pigment[i]*smoothstep(.70,.91,leaf)*tread*.34;
 }}
 if(missing>.5){
 float f=noise(uv*4.+vec2(time*.05,0.))+.46*noise(uv*vec2(10.,23.)-.05*time);
 c=mix(c,vec3(.64,.735,.79),smoothstep(.22,.65,uv.y+.22*f)*(.52+.36*f));
 }
 vec3 aerial=texture2D(atlas,vec2(v.x,1.-v.y)).rgb;
 c=mix(c,aerial*vec3(.79,.91,1.),year);
 c*=.99-.54*dot(v-.5,v-.5);
 c*=.55+.45*smoothstep(.0,.18,v.y);
 gl_FragColor=vec4(c,1.);
}`
const lightVS=`
attribute vec4 rect;
attribute vec4 data;
varying vec2 local;
varying vec4 info;
void main(){
 local=position.xy*4.;info=data;
 vec2 p=rect.xy+local*rect.zw;
 gl_Position=vec4(2.*p.x-1.,1.-2.*p.y,0.,1.);
}`
const lightFS=`
varying vec2 local;
varying vec4 info;
uniform sampler2D lamp,plate;
uniform vec2 centre,res;
uniform float zoom,travel;
uniform float time;
uniform vec3 pigment[5];
void main(){
 vec2 q=local;float n=info.x;
 if(info.w<0.){
 float cloud=sin(11.*q.x+time)*.06+sin(21.*q.y-1.2*time)*.035;
 gl_FragColor=vec4(.71,.79,.84,info.y*(.45+cloud)*exp(-dot(q,q)*1.48));return;}
 vec3 enamel=pigment[int(n)];
 float pulse=1.+.047*sin(time*4.8+info.z)+.03*sin(time*7.+info.z*.3);
 float ground=exp(-dot(q*vec2(1.12,6.),q*vec2(1.12,6.)));
 float contact=exp(-dot(q*vec2(3.,26.),q*vec2(3.,26.)));
 vec2 radial=(q+vec2(0.,.415))*vec2(.77,1.);
 float halo=exp(-length(radial)*3.7)*pulse;
 vec3 fire=mix(vec3(1.,.51,.105),enamel,.24);
 float a=clamp(.64*ground+.97*halo,0.,1.);
 vec2 st=gl_FragCoord.xy/res;st.y=1.-st.y;
 vec2 soil=centre+(st-.5)/zoom;
 soil=vec2(.5,.345)+(soil-vec2(.5,.345))/(1.+travel*max(0.,soil.y-.345));
 vec3 base=texture2D(plate,vec2(soil.x,1.-soil.y)).rgb;
 vec3 col=mix(fire,base*vec3(2.9,1.75,.94),.79*ground)*(.78+.53*halo);
 col=mix(col,vec3(.045,.019,.012),contact);a=max(a,contact);
 
 if(info.w>.5){
 a=1.25*exp(-length(radial)*4.1);col=mix(fire,vec3(1.,.88,.61),a)*1.3;
 }else{
 vec2 uv=vec2(q.x+.5,.02-q.y);
 if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){
 vec4 b=texture2D(lamp,uv);
 float glass=smoothstep(.28,.44,uv.y)*(1.-smoothstep(.60,.71,uv.y));
 b.rgb*=.88+.38*glass*pulse;
 b.rgb=mix(b.rgb,enamel*dot(b.rgb,vec3(.8,.47,.17)),glass*.55);
 float op=smoothstep(.18,.86,b.a);
 col=mix(col,b.rgb,op);a=mix(a,1.,op);
 }}
 gl_FragColor=vec4(col,clamp(a,0.,1.)*info.y);
}`
export function woodland(host,p){
 const renderer=new T.WebGLRenderer({alpha:false,antialias:false}),scene=new T.Scene(),camera=new T.PerspectiveCamera()
 const canvas=renderer.domElement
 host.classList.add('woodland');host.append(canvas)
 const ui=(tag,cls,parent=host,text='')=>{let e=document.createElement(tag);e.className=cls;e.textContent=text;parent.append(e);return e}
 const header=ui('div','gladeHeader'),title=ui('strong','',header),sub=ui('div','',header)
 const key=ui('div','gladeKey')
 p.areas.forEach((a,i)=>{let n=ui('span','',key,(i+1)+'  '+a.name);n.style.setProperty('--ink','#'+palette[i])})
 const dock=ui('div','gladeDock'),select=ui('select','',dock)
 select.ariaLabel='Explore month or inspect achievement'
 const button=(s,fn,box=dock)=>{let b=ui('button','',box,s);b.onclick=fn;return b}
 const choose=(name)=>ui('option','',select,name)
 const total=m=>p.history[m]?.flat().length
 const summary=m=>p.future[m]?'Future month':p.history[m]==null?'History unavailable':total(m)+' recorded completion'+(total(m)===1?'':'s')
 choose('Year · '+p.year)
 const stops=months.map((name,m)=>{
 choose(name+' · '+summary(m))
 let pos=map(m+.5),b=button(name.slice(0,3)+'  '+(total(m)??(p.future[m]?'–':'?')),()=>visit(m),host)
 b.className='monthStop';b.title=b.ariaLabel=name+' · '+summary(m)
 b.style.left=100*pos[0]+'%';b.style.top=100*(pos[1]+(pos[1]>.62?-.081:.079))+'%'
 return b
 })
 let list=[]
 p.history.forEach((h,m)=>h?.forEach((items,i)=>{
 const byDay={}
 for(const e of items)(byDay[e.day]??=[]).push(e)
 items.forEach(e=>{
 const bunch=byDay[e.day],slot=bunch.indexOf(e),u=(e.day-.5+(slot+.5)/bunch.length-.5)/new Date(+p.year,m+1,0).getDate()
 const label=e.day+' '+months[m]+' · '+p.areas[i].name+' · '+e.name
 list.push({i,m,u,e,label,offset:bunch.length>1?((slot%3)-1)*.069:0})
 })
 }))
 list.sort((a,b)=>a.m-b.m||a.u-b.u)
 list.forEach((l,j)=>{l.id=13+j;choose(l.label)})
 let oldView=null;let prior=p.selectedMonth,since=-1000,wasYear=false;let m=p.selectedMonth,year=false,focus=null,playing=false,progress=.5,alive=true,last=0,raf,repaint=true
 const prev=button('‹',()=>visit(Math.max(0,m-1)));prev.ariaLabel='Previous month'
 const next=button('›',()=>visit(Math.min(11,m+1)));next.ariaLabel='Next month'
 const play=button('Play year',()=>{if(playing){stop();return}visit(0);progress=0;playing=true;play.textContent='Pause'})
 button('Year',()=>visit(-1))
 const back=button('Return to month',()=>visit(m))
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 function stop(){playing=false;play.textContent='Play year'}
 function visit(n,l=null){
 if(last)oldView=[U.centre.value.x,U.centre.value.y,U.travel.value,U.zoom.value];prior=m;wasYear=year;since=performance.now();stop();year=n<0;if(!year)m=n;focus=l;progress=.5
 select.selectedIndex=l?.id??(n+1)
 title.textContent=year?'A year in the woods · '+p.year:focus?l.e.day+' '+months[m]+' '+p.year:months[m]+' '+p.year
 sub.textContent=year?'January at lower left · follow the bends · ? unknown':focus?p.areas[l.i].name+'  /  '+l.e.name:summary(m)
 stops.forEach(b=>b.hidden=!year);key.hidden=year||!!focus;back.hidden=!focus
 prev.disabled=m===0;next.disabled=m===11
 repaint=true
 }
 select.onchange=()=>{let j=select.selectedIndex,l=list[j-13];visit(l?.m??j-1,l)}
 visit(m);since=-1000
 let hits=[]
 canvas.onclick=e=>{
 const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
 const h=hits.find(h=>Math.abs(h.x-x)<Math.max(.016,h.w*.44)&&Math.abs(h.y-h.h*.48-y)<Math.max(.022,h.h*.5))
 if(h)visit(h.l.m,h.l);else if(focus)visit(m)
 }
 const loader=new T.TextureLoader(),textures=['winter','spring','summer','autumn','year','lantern'].map(n=>loader.load(new URL(n+'.png',import.meta.url).href,t=>{if(!alive)t.dispose();else repaint=true}))
 const uni=value=>({value}),clock=uni(0),pigment=uni(palette.map(h=>new T.Vector3(...[0,2,4].map(j=>parseInt(h.slice(j,j+2),16)/255))))
 const U={previous:uni(textures[0]),blend:uni(1),time:clock,plate:uni(textures[0]),atlas:uni(textures[4]),travel:uni(0),zoom:uni(1),centre:uni(new T.Vector2(.5,.5)),season:uni(0),month:uni(m),missing:uni(0),year:uni(0),pigment}
 const ground=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:U,vertexShader:vert,fragmentShader:forest,depthTest:false}))
 ground.frustumCulled=false;scene.add(ground)
 const abort=new AbortController()
 fetch(new URL('banks.bin',import.meta.url),{signal:abort.signal}).then(r=>r.arrayBuffer()).then(bytes=>{
 if(!alive)return
 const num=169*121*3,mesh=new T.BufferGeometry()
 mesh.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(bytes,0,num),3))
 mesh.setIndex(Array.from(new Uint16Array(bytes,num*4)))
 ground.geometry.dispose();ground.geometry=mesh;ground.material.vertexShader=relief
 ground.material.needsUpdate=true;repaint=true
 }).catch(e=>{if(alive)console.warn('Using flat projection',e)})
 
 const N=list.length+144,screen=uni(new T.Vector2(1,1))
 const mat=new T.ShaderMaterial({uniforms:{res:screen,plate:U.plate,centre:U.centre,zoom:U.zoom,travel:U.travel,time:clock,lamp:uni(textures[5]),pigment},vertexShader:lightVS,fragmentShader:lightFS,depthTest:false,side:T.DoubleSide,transparent:true})
 const g=new T.BufferGeometry(),pos=[],idx=[]
 for(let j=0;j<N;j++){
 pos.push(-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0)
 let k=j*4;idx.push(k,k+1,k+2,k,k+2,k+3)
 }
 g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 const rect=new T.Float32BufferAttribute(new Float32Array(N*16),4),data=new T.Float32BufferAttribute(new Float32Array(N*16),4)
 g.setAttribute('rect',rect);g.setAttribute('data',data)
 const sprites=new T.Mesh(g,mat);sprites.frustumCulled=false;scene.add(sprites)
 let count=0,aspect=1
 function add(x,y,h,i,a,id,kind,w=h*.666/aspect){
 for(let k=0;k<4;k++){rect.setXYZW(4*count+k,x,y,w,h);data.setXYZW(4*count+k,i,a,id,kind)}
 count++
 return w
 }
 const ro=new ResizeObserver(()=>{let w=host.clientWidth,h=host.clientHeight;if(w*h){aspect=w/h;screen.value.set(w,h);renderer.setSize(w,h,false);repaint=true}});ro.observe(host)
 function point(l){
 const y=.444+.383*(1-l.u)**1.32,k=l.i-2,d=y-.35
 return [.5+.04*Math.sin(y*15+.3)-.04*Math.exp(-((y-.445)**2)*256)+d*(l.offset+k*.294+.074*Math.sin(y*23+k*1.8)),y]
 }
 function render(t){
 raf=requestAnimationFrame(render)
 const dt=Math.min(.1,(t-last)*.001);last=t
 if(document.hidden)return
 if(playing){
 progress+=dt/4
 if(progress>=1){if(m===11){stop();progress=1}else{visit(m+1);progress=0;playing=true;play.textContent='Pause'}}
 }
 const f=reduced?1:Math.min(1,Math.max(0,(t-since)/850)),mix=f*f*(3-2*f)
 if(!repaint&&!playing&&(reduced||year)&&f===1&&U.blend.value===1)return
 U.blend.value=mix;U.previous.value=textures[seasons[prior]]
 repaint=false
 clock.value=reduced?0:t*.001
 let travel=(progress-.5)*.44
 let z=focus?1.32:1.14+.065*(m%3),cx=.5+.045*Math.sin(m*3.5),cy=.526+.015*(m%3)
 if(focus){let a=point(focus);cx=Math.max(.39,Math.min(.61,a[0]));cy=Math.max(.39,Math.min(.61,a[1]-.10))}
 if(oldView&&mix<1){
 cx=oldView[0]+(cx-oldView[0])*mix;cy=oldView[1]+(cy-oldView[1])*mix
 travel=oldView[2]+(travel-oldView[2])*mix;z=oldView[3]+(z-oldView[3])*mix
 }
 U.centre.value.set(cx,cy);U.zoom.value=z;U.travel.value=travel
 U.month.value=m;U.plate.value=textures[seasons[m]];U.year.value=wasYear===year?+year:year?mix:1-mix;U.missing.value=+(!p.history[m]&&!p.future[m])
 count=0;hits=[];const visibility=.12+.88*mix
 if(year)for(let j=0;j<12;j++)if(!p.history[j]&&!p.future[j])for(let k=0;k<12;k++)add(...map(j+(k+.5)/12),.061,0,.68,0,-1,.056)
 for(let n=list.length-1;n>=0;n--){let l=list[n]
 if(!year&&l.m!==m)continue
 if(year){
 const [x,y]=map(l.m+l.u,l.i)
 add(x,y,.021,l.i,visibility,l.id,1)
 hits.push({x,y,h:.025,w:.012,l});continue
 }
 let [x,y]=point(l),persp=1/(1-travel*(y-.345))
 x=.5+((x-.5)*persp+.5-cx)*z;y=.5+((y-.345)*persp+.345-cy)*z
 let h=((y-.34)*.265+.016)*Math.min(1,Math.max(.32,Math.sqrt(30/p.history[m][l.i].length)))
 if(focus&&l!==focus&&Math.hypot(x-.5,y-.5)<.36)continue
 if(l===focus)continue
 let w=add(x,y,h,l.i,(focus?.32:1)*visibility,l.id,0);hits.push({x,y,h,w,l})
 }
 if(focus)add(.50,.813,.65*(.6+.4*mix),focus.i,visibility,focus.id,0)
 hits.sort((a,b)=>year?0:b.y-a.y)
 rect.needsUpdate=data.needsUpdate=true;g.setDrawRange(0,count*6)
 renderer.render(scene,camera)
 }
 render(0)
 return ()=>{alive=false;abort.abort();cancelAnimationFrame(raf);ro.disconnect();textures.forEach(t=>t.dispose());scene.traverse(o=>{o.material?.dispose();o.geometry?.dispose()});renderer.dispose();renderer.forceContextLoss()}
}
