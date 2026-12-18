// Accepted V9.8/V9.9 Living Glass geometry and optical shaders, isolated capture reuse.
import * as T from '../vendor/three.module.js';
const pi=Math.PI, tau=2*pi, {cos,sin,pow}=Math;
export const vertexShader=`
 varying vec3 N,V,P; varying vec2 st;
 void main(){
 vec4 q=modelViewMatrix*vec4(position,1.);
 V=-q.xyz;N=normalMatrix*normal;st=uv;P=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*q;}`;
export const glass=`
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
export const floorFS=`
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
export function sheet(layer){
 const g=new T.PlaneGeometry(1,1,24,26),{uv,position}=g.attributes;
 for(let i=0;i<uv.count;i++){
  const u=uv.getX(i)*2-1,v=uv.getY(i),s=pow(Math.max(0,sin(pi*v)),.64);
  const w=(.44+.12*v)*s+.002;
  const r=.04+v*(1.26-.33*layer);
  position.setXYZ(i,u*w*(1-.17*layer),v*(.28+.32*layer)+s*(.16*u*u-.14+.014*cos(u*23))+.19*v*v*v+.046*sin(v*8+u*3)*s,r);
 }
 g.computeVertexNormals();return g;
}
