import {WebGLRenderer, Scene, Camera, PlaneGeometry, Mesh, ShaderMaterial, DoubleSide, Vector3} from './three.module.js';

// Orthographic coordinates in pixels. Surface derivatives are taken before projection.
const vertex=`
uniform vec3 origin,counts,view;
uniform vec2 screen;
uniform float clock,seed;
varying vec3 normalV,tangentV;
varying vec2 st;
varying float heightV;
#ifndef CLOTH
varying vec3 wet;
varying vec2 basin;
vec2 warp(vec2 p){
 float a=seed*2.5;
 return p+vec2(.058*sin(p.y*5.+a),.054*sin(p.x*6.+a))*(1.-length(p)*.5);
}
// Three interfering waves generate a triangular lattice. Sharpen the
// crests separately for dormant, travelling and finished formations.
float cells(vec2 v,float frequency){
 vec2 h=vec2(v.x,.5*v.x+.8660254*v.y)*frequency*6.2831853;
 return clamp((1.5+cos(h.x)+cos(h.y)+cos(h.x-h.y))/4.5,0.,1.);
}
vec3 lobes(vec2 q){
 float twist=.30*sin(seed*4.2)+.28*q.y;
 q=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*q;
 vec2 l=q-vec2(-.435,.04),m=q-vec2(.0,-.205),h=q-vec2(.42,.12);
 float pulse=clock*.77+seed;
 vec3 d=vec3(dot(l,l),dot(m,m),dot(h,h));
 vec3 gain=exp(-d/(.041+.179*counts))*counts;
 float bud=cells(l,1.65+4.55*counts.x);
 float swell=cells(m+vec2(.061*sin(5.*m.y+pulse),.055*cos(4.*m.x-pulse)),1.94+4.65*counts.y);
 float tip=cells(h,1.7+5.45*counts.z);
 return gain*vec3(.24+.85*pow(bud,1.46),
    .25+1.27*pow(swell,2.8)*(.91+.13*sin(pulse+7.*q.y)),
    .22+1.6*pow(tip,3.45));
}
#endif
vec3 form(vec2 p){
 float u=p.x,v=p.y,t=clock*.39+seed;
#ifdef CLOTH
 float a=u*(3.2+1.26*sin(seed*2.))+seed*.43+seed*1.43;
 float width=(.265+.475*counts.x)*(.91+.36*cos(a*1.16)+.14*sin(6.*u+t));
 float across=v*width;
 float sweep=.35*sin(a+sin(seed)*.5)+.12*sin(5.*u+seed)+.15*sin(t*.6+u*3.);
 float gather=sin(7.*u+v*(1.7+counts.x*1.6)+seed+t*.4);
 float fold=across*(23.+5.*cos(a+v))+3.4*sin(a*.73+across*3.)+1.4*sin(t+u*5.+v)+1.8*gather;
 float flutes=.048*sin(fold)+.012*sin(2.*fold+.6)+.004*cos(fold*3.7+u*9.);
 flutes+=.014*sin(fold*1.71+u*14.+seed)*cos(v*3.+t);
 float roll=a*.72+.47*cos(t+u*4.);
 float lift=sin(roll)*across+flutes+.14*sin(a*1.4+t*.43);
 return vec3(u, sweep+across*(.82+.46*cos(roll))+.34*flutes, lift);
#else
 // One height field for each pillar. The three lobes share the same
 // meniscus, tangent plane and normal field, including at their joins.
 vec2 q=warp(p);
 float r=length(q);
 vec3 field=lobes(q);
 float pool=.108*(1.-smoothstep(.43,.98,r))+.062*exp(-240.*(r-.83)*(r-.83));
 // Low fixed undulation reflects the studio even when there are no records.
 pool+=.019*cos(q.x*5.+seed)*sin(q.y*6.+seed)*(1.-smoothstep(.5,.87,r));
 float lift=dot(field,vec3(1.));
 float z=pool+lift/(1.+.47*lift)*(1.-smoothstep(.69,.96,r));
 return vec3(p.x,p.y*.55+z*.835,z*.55-p.y*.835);
#endif
}
void main(){
 vec2 p=position.xy*2.;
 vec3 a=form(p),du=form(p+vec2(.001,0))-a,dv=form(p+vec2(0,.001))-a;
 #ifdef CLOTH
 du.x*=3.4;dv.x*=3.4;
 #endif
 #ifndef CLOTH
 basin=warp(p);
 wet=lobes(basin);
 #endif
 normalV=normalize(cross(du,dv));tangentV=normalize(du);
 st=p;heightV=a.z;
 vec2 xy=origin.xy+vec2(a.x,-a.y)*origin.z;
#ifdef CLOTH
 xy.x=origin.x+a.x*screen.x*.59;
 xy.y+=screen.y*(.095*a.x+.078*sin(4.7*a.x));
#endif
 gl_Position=vec4((xy*view.z+view.xy)/screen*vec2(2.,-2.)+vec2(-1.,1.),-.32*a.z,1.);
 #ifdef CLOTH
 gl_Position.z=(.5-seed/(1.+PILLARS))*1.7-.66*a.z/(1.+PILLARS);
 #endif
}`;
const fragment=`
uniform vec3 dye,counts;
uniform bool picking;
uniform float clock,seed;
varying vec3 normalV,tangentV;
varying vec2 st;
varying float heightV;
float band(float x,float w){return exp(-x*x/(w*w));}
#ifndef CLOTH
varying vec3 wet;
varying vec2 basin;
#endif
void main(){
 #ifndef CLOTH
 if(length(basin)>.977)discard;
 #endif
 if(picking){
   float id=seed;
   gl_FragColor=vec4(mod(id,256.)/255.,floor(id/256.)/255.,0.,1.);
   return;
 }
 vec3 n=normalize(normalV);
 if(n.z<0.)n=-n;
 vec3 eye=vec3(0,0,1),r=reflect(-eye,n);
 vec3 col;
#ifdef CLOTH
 vec3 T=normalize(tangentV);
 float line=sin(st.y*790.+.7*sin(st.x*360.));
 float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.);
 vec3 light=normalize(vec3(-.46,.68,1.));
 vec3 halfV=normalize(light+eye);
 float polish=counts.z;
 float sheen=band(dot(n,halfV)-1.,.148-.118*polish)*band(dot(T,halfV),.64);
 sheen+=.48*band(n.y+.7,.17)*band(n.x,.56);
 // A travelling caustic follows the weave only while work is underway.
 float phase=(3.2+6.*counts.y)*st.x+seed+.74*st.y-clock*(.68+counts.y);
 float glint=counts.y*(band(sin(phase),.32)+.36*band(sin(phase-.38),.15));
 float rim=pow(1.-n.z,2.);
 float occ=clamp(.74+heightV*.94,.21,1.);
 float hem=smoothstep(.969,.998,abs(st.y));
 col=pow(dye,vec3(2.25))*(.21+.68*max(0.,dot(n,light)))*occ;
 col+=mix(dye,vec3(1.),.29)*(sheen*(.27+1.34*polish)+rim*(.14+.32*polish)+glint*(.78+sheen*.55)+hem*.24);
 col+=polish*.44*band(r.y-.34,.09)*vec3(1.,.94,.83);
 col*=1.+.064*line+.11*(grain-.5);
#else
 float radius=length(basin);

 // Reflected softboxes, cut flags and warm side light in reflection space.
 float strip=r.y+.23*r.x+.12*sin(4.*r.x);
 vec3 env=vec3(.034,.044,.071)+vec3(.13,.17,.24)*smoothstep(.04,.79,r.y);
 env+=vec3(.67,.81,.99)*(band(strip-.36,.132)+.57*band(strip-.59,.029));
 env+=vec3(1.,.63,.32)*band(r.x+.74,.13)*smoothstep(-.7,.1,r.z);
 env+=vec3(.73,.87,1.)*(band(r.x-.82,.065)+.55*band(strip+.56,.034));
 env+=dye*(.38*band(strip+.24,.14)+.28*pow(1.-n.z,3.));
 vec3 intensity=1.-exp(-wet*vec3(8.,7.,7.));
 float rim=pow(1.-n.z,1.6);
 col=env*(.68+.35*smoothstep(-.2,.31,heightV+st.y*.8));
 col*=1.-.4*intensity.x;
 col+=intensity.y*vec3(.035,.69,.86)*(.47+rim+.37*band(strip-.31,.24));
 col+=intensity.z*vec3(1.,.56,.14)*(.56+rim+.5*band(strip+.11,.39));
 col+=.3*dye*band(radius-.866,.03);
 col=mix(vec3(.0353,.0431,.0706),col,1.-smoothstep(.905,.977,radius));
#endif
 // Soft shoulder retains colour in the brightest satin and chrome.
 vec3 over=max(col-.72,0.);
 col=min(col,vec3(.72))+.28*(1.-exp(-over/.28));
 gl_FragColor=vec4(col,1.);
}`;

// Each count is independent. One record gives a visible step and the
// response continues towards one without forcing five pillars to compete.
function response(n){
 const root=Math.sqrt(n);
 return root/(root+2.8);
}
export function surface(silk,areas){
 const renderer=new WebGLRenderer({antialias:true,alpha:true});
 const scene=new Scene(),camera=new Camera();
 const geo=new PlaneGeometry(1,1,silk?256:200,silk?170:200);
 const value=value=>({value});
 const meshes=areas.map((a,i)=>{
   const uniforms={
     picking:value(false),view:value(new Vector3()),screen:value([1,1]),clock:value(0),seed:value(i+1),
     origin:value(new Vector3()),counts:value([a.m.pending,a.m.progress,a.m.done].map(response)),
     dye:value(a.color.slice(1).match(/../g).map(c=>parseInt(c,16)/255))
   };
   const material=new ShaderMaterial({uniforms,defines:silk?{CLOTH:1,PILLARS:areas.length+".0"}:{},vertexShader:vertex,fragmentShader:fragment,side:DoubleSide});
   const mesh=new Mesh(geo,material);mesh.frustumCulled=false;scene.add(mesh);return mesh;
 });
 return {
   draw(W,H,d,t,zoom,X,Y){
     const image=renderer.domElement;
     if(image.width!==Math.round(W*d)||image.height!==Math.round(H*d))renderer.setSize(Math.round(W*d),Math.round(H*d),false);
     renderer.setClearColor(silk?0x120e1c:0x090b12,1);
     const items=meshes.map((mesh,i)=>{
       const a=areas[i],n=areas.length,u=mesh.material.uniforms;
       const pos=n===5?[[.18,.403],[.5,.37],[.82,.403],[.337,.765],[.663,.765]][i]:[(i+.5)/n,.6];
       const x=silk?W*.5:W*pos[0],y=silk?H*(.12+.76*(i+.5)/n):H*pos[1];
       const r=silk?H*2.06/n:Math.min(W*(n===5?.162:.49/n),H*.263);
       u.origin.value.set(x,y,r);u.screen.value=[W,H];u.clock.value=t;u.view.value.set(X,Y,zoom);
       return {id:a.n.id,x,y,r:silk?H*.13:r,m:a.m,color:a.color};
     });
     renderer.render(scene,camera);
     return {items,image};
   },
   pick(x,y){
     // Render the very same displaced geometry with opaque pillar IDs on tap.
     const gl=renderer.getContext(),pixel=new Uint8Array(4);
     for(const m of meshes)m.material.uniforms.picking.value=true;
     renderer.setClearColor(0,1);
     renderer.render(scene,camera);
     gl.readPixels(Math.floor(x*gl.drawingBufferWidth),gl.drawingBufferHeight-1-Math.floor(y*gl.drawingBufferHeight),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
     for(const m of meshes)m.material.uniforms.picking.value=false;
     return areas[pixel[0]+256*pixel[1]-1]?.n.id;
   },
   dispose(){geo.dispose();meshes.forEach(m=>m.material.dispose());renderer.dispose();renderer.forceContextLoss()}
 };
}
