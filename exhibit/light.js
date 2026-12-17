// Each fragment sees a continuous optical field. Coordinates start at top left.
const common=`#version 300 es
precision highp float;
uniform sampler2D plate;
uniform float time,aspect;
uniform vec3 ink[5],activity[5];
uniform vec2 record[5];
uniform int pillars;
uniform vec3 camera;
in vec2 uv;
out vec4 pixel;
float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float noise(float x){
 float f=fract(x);
 return mix(hash(vec2(floor(x),2.)),hash(vec2(floor(x)+1.,2.)),f*f*(3.-2.*f));
}
float bell(float x){return exp(-x*x);}
float light(vec2 v,float s){
 v.x*=aspect;
 float r=length(v)/s;
 return .82*exp(-r*.8)+.48/(1.+r*r);
}
vec3 tone(vec3 x){return min(x,vec3(.65))+.35*(1.-exp(-max(x-.65,0.)/.35));}
`;
const aurora=`
// The assessment is categorical. Activity stays in the beacon pass.
uniform int assessment[5];
vec3 assessedVeil(vec2 p,float dx,float k,int state,vec3 inkColor){
 float x=dx/.1;
 float drift=.018*sin(time*.23+k);
 float y=p.y;
 float u=x+.09*sin(k+time*.27+3.*y);
 float strand=.32+.54*noise(28.*u+time*.49)+.25*noise(94.*u-time*.31);
 float fold=sin(4.*x+k+time*.36);
 vec3 tint=mix(inkColor,vec3(.64,.36,.92),.68*smoothstep(.0,.36,.42-y));
 if(state==1){
  // A diffuse layer with no directional pull.
  return tint*(.45+.12*strand)*bell((y-.33-drift-.028*fold)/.15);
 }
 if(state==2){
  // Gather upward into tall, individually drifting shafts.
  float base=.48+.035*fold-.067*bell((x+.2)/.39)+.009*sin(13.*x+time*.42);
  float h=base-y;
  float rayNoise=noise(9.*u+.37*time);
  float rays=.31+1.64*rayNoise*rayNoise+.42*noise(34.*u+time*.32);
  float pen=smoothstep(-.028,.024,h)*exp(-max(h,0.)*(4.9-2.1*rayNoise));
  return tint*(strand*rays*pen*2.53+.88*bell(h/.022));
 }
 if(state==3){
  // Compressed folds descend in a shallow cascade.
  float b=.43+.075*cos(2.*x)+.017*fold;
  float s=b-y;
  float folds=bell(s/.019)+.86*bell((s-.05-.016*fold)/.022)+.54*bell((s-.104+.021*sin(4.1*u+time*.27))/.028);
  return tint*(folds*(.59+.61*strand)+.61*strand*bell((s-.087)/.12));
 }
 if(state==4){
  // A break in the light with a softly frayed edge.
  float split=abs(x+drift+.085*sin(9.*y+k+time*.29));
  float edge=smoothstep(.12,.43,split);
  float b=.49-.17*split+.025*fold;
  return tint*edge*(.94*strand*bell((y-b+.06)/.12)+1.26*bell((y-b)/.017)+.27*bell((y-b)/.042));
 }
 if(state==5){
  // A held, luminous arc. Its only motion is a slow breath.
  float h=y-(.315+.086*x*x+.007*sin(time*.28+k));
  return inkColor*(1.24*bell(h/.021)+.62*bell(h/.066)+.26*bell((h+.06)/.1));
 }
 // Mixed assessments are shown as two counter-moving folds.
 float t=.34*time;
 float h=y-.36;
 float d1=h-.088*sin(2.46*x+t+.43)-.031*cos(6.*u+t);
 float d2=h+.118*sin(2.18*x-t+.62)+.021*sin(8.*u-t);
 return tint*((.52+.65*strand)*(bell(d1/.021)+.88*bell(d2/.023))+strand*(.87*bell((d1+.045)/.089)+.54*bell((d2+.04)/.065)));
}
vec3 curtain(vec2 p,int i){
 float n=float(i),a=.10+.20*n;
 float k=n*1.79;
 // The curtains meet over the same point on the horizon. Integrate
 // neighbouring folds with a sharply ionised rim and fading upper rays.
 float dx=p.x-a;
 float breadth=.135+.028*sin(k);
 float dist=abs(dx)/breadth;
 float wave=dx*21.+k+.29*time;
 float y0=.43+.074*sin(21.*a)+.092*sin(wave)+.022*sin(wave*2.4+.2*time);
 float mask=exp(-1.6*dist*dist);
 vec3 v=vec3(0.);
 if(dist<2.45){
   for(int j=0;j<9;j++){
     float depth=float(j)/8.;
     float u=p.x+.018*depth+.036*(p.y-.4)*sin(k);
     float line=u*27.+k+time*.22+depth*.82;
     float bottom=y0+.039*depth+.021*cos(line*2.3)+.013*noise(u*66.+depth*.9+time*.24);
     float ray=bottom-p.y;
     float tex=noise(u*240.+time*.84+depth*1.3);
     float fibre=(.17+tex*.8+.43*noise(u*910.+time))*(.19+.94*noise(line*1.4));
     float plume=smoothstep(-.012,.018,ray)*exp(-max(ray,0.)*(8.+7.*depth));
     vec3 dye=mix(ink[i],vec3(.62,.3,.91),smoothstep(.04,.24,ray));
     v+=dye*fibre*(plume+.35*bell(ray/.014))*mask;
   }
 }
 int state=assessment[i];
 if(state!=0 && abs(dx)<.10){
   float blend=1.-smoothstep(.056,.10,abs(dx));
   v=mix(v,assessedVeil(p,dx,k,state,ink[i])*exp(-.52*pow(abs(dx)/.1,2.)) / (.075+.74*.68),blend);
 }
 float along=clamp((.72-p.y)/.26,0.,1.);
 float path=mix(.50,a,along)+sin(along*3.14159)*(.04*sin(k+along*5.+.14*time));
 float d=(p.x-path)/(.014+.044*along);
 v+=ink[i]*smoothstep(.14,.46,p.y)*(1.-smoothstep(.53,.73,p.y))*(.13*bell(d*.52)+.24*bell(d)+.08*bell(d*5.));
 return v*(.075+.74*record[i].x);
}
void main(){
 vec2 p=(uv-.5)/camera.z+.5-camera.xy;
 vec3 base=texture(plate,p).rgb;
 vec2 q=p;
 bool lake=p.y>.833;
 if(lake){
   float w=noise(p.y*720.+time*.45+noise(p.x*11.+time*.23));
   q.y=.69-(p.y-.833)*2.8+.041*w;
   q.x+=.024*(w-.5);
 }
 vec3 v=vec3(0.);
 for(int i=0;i<5;i++){
  if(i>=pillars)break;
  v+=curtain(q,i);
  vec2 delta=p-vec2(.1+.2*float(i),.60);
  for(int j=0;j<3;j++){
    vec2 b=delta-vec2((float(j)-1.)*.021/aspect,0.);
    float present=step(.5,activity[i][j]);
    float spot=length(b*vec2(aspect,1.));
    v+=ink[i]*(.37*bell((spot-.005)/.0013)+present*(light(b,.012)+1.6*bell(spot/.005)));
  }
  float arc=atan(delta.x*aspect,-delta.y);
  if(record[i].y>.5&&abs(arc)<1.05&&sin(arc*21.)>-.2)v+=vec3(1.,.59,.18)*bell((length(delta*vec2(aspect,1.))-.047)/.002)*2.;
 }
 float fade=lake?.32*(1.-smoothstep(.88,1.,p.y)):1.-smoothstep(.64,.80,p.y);
 vec2 heart=p-vec2(.5,.72);
 float star=light(heart,.018)+.29*bell(heart.y/.0017)*bell(heart.x/.082);
 pixel=vec4(tone(base+v*fade+vec3(1.,.87,.63)*star),1.);
}`;
const prism=`
void main(){
 vec2 p=(uv-.5)/camera.z+.5-camera.xy;
 vec2 glass=(p-vec2(.337,.502))*vec2(aspect,1.)/.603+.5;
 vec3 col=vec3(.012,.021,.052)+vec3(.036,.07,.14)*light(p-vec2(.35,.53),.36);
 vec4 gem=texture(plate,glass);
 if(any(lessThan(glass,vec2(0.)))||any(greaterThan(glass,vec2(1.))))gem=vec4(0.);
 vec2 bounce=glass;bounce.y=1.94-glass.y;
 if(bounce.y<.97&&bounce.y>0.&&abs(bounce.x-.5)<.5){
  vec4 mirror=texture(plate,bounce);
  col+=mirror.rgb*mirror.a*.18*exp(-9.*(glass.y-.97));
 }
 float line=p.y-.53-.12*(p.x-.26);
 col+=vec3(.71,.86,1.)*(.18*bell(line/.048)+.39*bell(line/.009)+1.4*bell(line/.0015))*(1.-smoothstep(.212,.31,p.x));
 col=mix(col,gem.rgb,gem.a);
 col+=vec3(.68,.86,1.)*.73*light(p-vec2(.258,.53),.021);
 float u=(p.x-.377)/.623;
 if(u>0.){
  for(int i=0;i<5;i++){
   if(i>=pillars)break;
   float n=float(i)-2.;
   float spread=pow(u,.74);
   float axis=.49+.194*n*spread+.018*sin(u*6.+n)*u;
   // The fan and decorative beam widths never depend on the records.
   float width=.005+.05*spread;
   float h=(p.y-axis)/width;
   float grain=noise(h*32.+n*2.+u*2.);
   float beam=.09*bell(h*.48)+(.095+.11*grain)*bell(h);
   vec3 lum=ink[i]*beam;
   for(int j=0;j<3;j++){
     float z=h-(float(j)-1.)*.62;
     float count=activity[i][j];
     float s=sqrt(count)/(sqrt(count)+2.8);
     float stripe=bell(z/.047)+.17*bell(z/.29);
     float f=u*50.+n;
     // Each inscription lies in the beam. Plans leave interrupted
     // reflections, underway work sweeps forward, completions fuse.
     float textureLight=j==0?smoothstep(-.31,.12,sin(f*2.2)):
       j==1?.27+1.28*pow(.5+.5*cos(f-time*2.1),5.):1.;
     float etch=.5+.5*cos(z*37.+4.*sin(u*11.+n));
     float exposure=s*(.68+1.6*etch)*bell(z/.27)+s*stripe*1.24;
     lum+=mix(ink[i],vec3(1.),.21)*(stripe*.075+textureLight*exposure);
   }
   col+=lum*smoothstep(0.,.13,u);
   vec2 d=p-vec2(.842,.49+.194*n*pow(.746,.74)+.018*sin(.746*6.+n)*.746);
   if(record[i].y>.5&&abs(d.x)<.015)col+=vec3(1.,.64,.18)*bell((d.y+.063-abs(d.x)*1.1)/.0026)*2.;
  }
 }
 col+=vec3(.97,.86,1.)*light(p-vec2(.391,.49),.023);
 col+=.023*(hash(floor(p*vec2(1500.,950.)))-.5);
 pixel=vec4(tone(col),1.);
}`;
export async function create(canvas,entries,sky){
 const image=new Image();
 image.src=sky?'exhibit/fjord.png':'exhibit/crystal.png';
 await image.decode();
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:false});
 if(!gl)throw Error('WebGL 2 unavailable');
 const program=gl.createProgram();
 function compile(type,source){
   const s=gl.createShader(type);
   gl.shaderSource(s,source);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   gl.attachShader(program,s);gl.deleteShader(s);
 }
 compile(gl.VERTEX_SHADER,`#version 300 es
 out vec2 uv;
 void main(){
   vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
   gl_Position=vec4(p*2.-1.,0.,1.);uv=vec2(p.x,1.-p.y);
 }`);
 compile(gl.FRAGMENT_SHADER,common+(sky?aurora:prism));
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const u=name=>gl.getUniformLocation(program,name);
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
 for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.generateMipmap(gl.TEXTURE_2D);
 const count=Math.min(5,entries.length);
 gl.uniform1i(u('pillars'),count);
 entries.slice(0,count).forEach(({color,values,level,review,attention},i)=>{
   if(sky){
     const states=['adequate','not assessed','needs attention','needs less attention','neglected','intentional pause','mixed'];
     const index=states.indexOf(attention);
     gl.uniform1i(u('assessment['+i+']'),index<0?1:index);
   }
   gl.uniform3fv(u('ink['+i+']'),color.slice(1).match(/../g).map(x=>parseInt(x,16)/255));
   gl.uniform3fv(u('activity['+i+']'),values);
   gl.uniform2f(u('record['+i+']'),sky ? .68 : level,+review);
 });
 const uniforms=['camera','time','aspect'].map(u);
 return {
  draw(w,h,t,cam){
   const d=Math.min(1.5,devicePixelRatio);
   if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
     canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
     gl.viewport(0,0,canvas.width,canvas.height);
   }
   gl.uniform3f(uniforms[0],cam.x,cam.y,cam.zoom);
   gl.uniform1f(uniforms[1],t);gl.uniform1f(uniforms[2],w/h);
   gl.drawArrays(gl.TRIANGLES,0,3);
  },
  pick(x,y,cam){
   x=(x-.5)/cam.zoom+.5-cam.x;y=(y-.5)/cam.zoom+.5-cam.y;
   if(sky){
     if(Math.hypot(x-.5,y-.72)<.05)return -2;
     return y<.67&&x<.2*count?Math.floor(x*5):-1;
   }
   if(x<.454&&Math.hypot(x-.337,y-.53)<.24)return -2;
   const u=(x-.377)/.623;
   if(u<=0)return -1;
   for(let i=0;i<count;i++){
     const n=i-2;
     if(Math.abs(y-.49-.194*n*u**.74-.018*Math.sin(u*6+n)*u)<.086*u**.74)return i;
   }
   return -1;
  },
  dispose(){gl.deleteTexture(texture);gl.deleteProgram(program);gl.getExtension('WEBGL_lose_context')?.loseContext()}
 };
}
