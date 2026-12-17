import {WebGLRenderer, Scene, Camera, PlaneGeometry, Mesh, ShaderMaterial, DoubleSide, Vector3} from './three.module.js';

// Orthographic coordinates in pixels. Surface derivatives are taken before projection.
const vertex=`
uniform vec3 origin,counts,view;
uniform vec2 screen;
uniform float clock,seed;
varying vec3 normalV,tangentV;
varying vec2 st;
varying float heightV;
vec3 form(vec2 p){
 float u=p.x,v=p.y,t=clock*.39+seed;
#ifdef CLOTH
 float a=u*(3.2+1.26*sin(seed*2.))+seed*.43+seed*1.43;
 float width=(.35+.025*counts.x)*(.91+.36*cos(a*1.16)+.14*sin(6.*u+t));
 float across=v*width;
 float sweep=.35*sin(a+sin(seed)*.5)+.12*sin(5.*u+seed)+.15*sin(t*.6+u*3.);
 float gather=sin(7.*u+v*2.+seed+t*.4);
 float fold=across*(23.+5.*cos(a+v))+3.4*sin(a*.73+across*3.)+1.4*sin(t+u*5.+v)+1.8*gather;
 float flutes=.048*sin(fold)+.012*sin(2.*fold+.6)+.004*cos(fold*3.7+u*9.);
 flutes+=.014*sin(fold*1.71+u*14.+seed)*cos(v*3.+t);
 float roll=a*.72+.47*cos(t+u*4.);
 float lift=sin(roll)*across+flutes+.14*sin(a*1.4+t*.43);
 return vec3(u, sweep+across*(.82+.46*cos(roll))+.34*flutes, lift);
#else
 vec2 q=p*1.14;
 q.y*=1.+.21*sin(seed*3.+q.x*4.);
 q.x+=.11*sin(q.y*4.+seed);
 q+=.043*vec2(sin(6.*q.y+t),cos(q.x*7.+seed));
 float r=length(q);
 float dome=exp(-3.6*r*r);
 // Hexagonal Rosensweig cells, softened tips and a capillary meniscus.
 vec2 h=q*(3.3+.48*cos(seed*2.)+.19*sin(t))+.12*vec2(sin(2.*q.y+t),cos(q.x*3.+t));
 h.x+=.5*h.y;h*=6.283185;
 float field=(cos(h.x)+cos(h.y)+cos(h.x-h.y))/3.;
 float spike=.35/(1.27-field)-.18;
 float strength=.52+.31*cos(4.*q.x+3.*q.y+t*1.45)+.16*sin(5.*q.y+seed+t);
 float z=(.33*dome+(.19+strength)*spike*exp(-2.7*r*r)+.066*exp(-100.*(r-.73)*(r-.73)))*(1.-smoothstep(.74,1.,r));
 return vec3(p.x,p.y*.54+z*.74,z*.61-p.y*.76);
#endif
}
void main(){
 vec2 p=position.xy*2.;
 vec3 a=form(p),du=form(p+vec2(.001,0))-a,dv=form(p+vec2(0,.001))-a;
 #ifdef CLOTH
 du.x*=3.4;dv.x*=3.4;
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
void main(){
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
 float sheen=band(dot(n,halfV)-1.,.112-.012*counts.z)*band(dot(T,halfV),.64);
 sheen+=.48*band(n.y+.7,.17)*band(n.x,.56);
 float glint=band(sin(4.*st.x+seed+st.y*.8-clock*.48),.38)*counts.y*.2;
 float rim=pow(1.-n.z,2.);
 float occ=clamp(.74+heightV*.94,.21,1.);
 float hem=smoothstep(.969,.998,abs(st.y));
 col=pow(dye,vec3(2.25))*(.21+.68*max(0.,dot(n,light)))*occ;
 col+=mix(dye,vec3(1.),.29)*(sheen*(.21+.14*counts.z)+rim*.18+glint*(.23+sheen*.63)+hem*.24);
 col*=1.+.064*line+.11*(grain-.5);
#else
 if(length(st)>1.)discard;
 float a=r.y+.23*r.x+.15*sin(r.x*4.);
 float strip=band(a-.42,.12)+.65*band(a-.64,.036);
 vec3 env=vec3(.038,.05,.081)+vec3(.54,.7,.88)*strip+vec3(.18,.21,.28)*smoothstep(.1,.8,r.y);
 env+=vec3(1.,.56,.26)*band(r.x+.72,.14)*smoothstep(-.7,.1,r.z);
 env+=vec3(.8,.88,1.)*band(r.x-.82,.08);
 env+=dye*(.3*band(a+.33,.12)+.16*pow(1.-n.z,3.));
 col=env*(.65+.35*smoothstep(-.35,.58,heightV+st.y*.76));
 col=mix(vec3(.0353,.0431,.0706),col,1.-smoothstep(.81,1.,length(st)));
#endif
 gl_FragColor=vec4(col,1.);
}`;

export function surface(silk,areas){
 const renderer=new WebGLRenderer({antialias:true,alpha:true});
 const scene=new Scene(),camera=new Camera();
 const geo=new PlaneGeometry(1,1,silk?256:200,silk?170:200);
 const value=value=>({value});
 const meshes=areas.map((a,i)=>{
   const uniforms={
     picking:value(false),view:value(new Vector3()),screen:value([1,1]),clock:value(0),seed:value(i+1),
     origin:value(new Vector3()),counts:value([a.m.pending,a.m.progress,a.m.done].map(v=>Math.min(5,v))),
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
       const pos=n===5?[[.19,.46],[.5,.42],[.81,.44],[.345,.79],[.665,.77]][i]:[(i+.5)/n,.6];
       const x=silk?W*.5:W*pos[0],y=silk?H*(.12+.76*(i+.5)/n):H*pos[1];
       const r=silk?H*2.06/n:Math.min(W*(n===5?.153:.49/n),H*.249);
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
