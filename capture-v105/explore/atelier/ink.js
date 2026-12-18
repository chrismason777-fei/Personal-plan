// Passive scalar transport. RGB stores pigment mass, alpha total density.
// Stream-function derivatives produce divergence-free eddies at four scales.
const sources=Array.from({length:5},(_,i)=>[.5+.354*Math.cos(i*1.256637-.65),.5+.326*Math.sin(i*1.256637-.65)])
const field=`
vec2 curl(vec2 p){
 vec2 a=sin(p);
 vec2 b=cos(p);
 return vec2(a.x*b.y,-b.x*a.y);
}
vec2 vortex(vec2 p,float strength){
 return vec2(-p.y,p.x)*strength*exp(-dot(p,p)*67.);
}
vec2 flow(vec2 p,float time){
 vec2 q=p-vec2(.5);
 vec2 t=vec2(time*.46,-time*.31);
 vec2 v=vec2(-q.y,q.x)*(.44/(.32+dot(q,q)*4.))-q*.39;
 v+=vortex(q-.12*sin(t)-vec2(.18,.06),8.)+vortex(q+.08*cos(t.yx)+vec2(.21,.1),-8.);
 v+=vortex(q+vec2(.05,-.22)+.08*cos(t),5.)+vortex(q+vec2(-.03,.19)-.06*sin(t),-5.);
 v+=curl(p*12.+t)*.12+curl(p*28.-t.yx)*.121;
 v+=curl(p*61.+t*2.)*.056+curl(p*133.-t*3.)*.029;
 v+=curl(p*217.+t*4.)*.014+curl(p*396.-t*2.)*.007;
 return v;
}
vec4 solve(vec2 uv){
 float time=params[0].x;
 float dt=params[0].y;
 float load=params[6].z;
 float loss=.55+1.47*exp(-load*.035);
 float aperture=.32+.68*(1.-exp(-load*.009));
 vec2 p=uv;
 vec4 ink=vec4(0.);
 for(int j=0;j<38;j++){
  float h=dt;
  if(dt==0.){h=.078;}
  vec2 mid=p-flow(p,time)*h*.5;
  p-=flow(mid,time-h*.5)*h;
  time-=h;
  if(dt>0.){
   vec2 e=vec2(.0011,0.);
   vec4 mean=(readInk(p+e)+readInk(p-e)+readInk(p+e.yx)+readInk(p-e.yx))*.25;
   ink=mix(readInk(p),mean,min(.24,dt*4.))*exp(-dt*loss);
  }
  vec2 folded=p+.014*curl(p*63.+vec2(time*1.7,time))+.009*curl(p*147.-vec2(time))+.003*curl(p*337.+vec2(time*2.));
  for(int i=1;i<=5;i++){
   vec2 d=folded-params[i+5].xy;
   float r=dot(d,d);
   float dose=exp(-r*250./aperture)*(.53+.47*cos(r*1700./aperture+time*2.));
   ink+=params[i]*dose*(h*8./aperture*exp((time-params[0].x)*loss));
  }
  if(dt>0.){break;}
 }
 return ink;
}`
const shade=`
vec4 lightInk(vec2 p){
 vec4 ink=readInk(p);
 vec2 e=vec2(.0016,0.);
 float dx=readInk(p+e).a-readInk(p-e).a;
 float dy=readInk(p+e.yx).a-readInk(p-e.yx).a;
 float d=ink.a;
 vec3 c=ink.rgb/max(.0001,d);
 float veil=pow(1.-exp(-d*2.55),.55);
 vec3 base=vec3(.007,.014,.032);
 float height=log(1.+d*4.);
 vec3 normal=normalize(vec3(dx,dy,.037+.19*d));
 float light=max(0.,dot(normal,normalize(vec3(-.41,.57,.68))));
 float ridge=pow(light,14.);
 vec2 offset=vec2(.006,-.008);
 float behind=readInk(p+offset).a;
 float film=sin(height*8.+.35*sin(13.*height));
 float fringe=clamp(abs(d-behind)/(.25+d),0.,1.);
 vec3 glow=pow(c,vec3(.76))*(.58+.44*light+.15*film+.18*fringe);
 glow+=vec3(.71,.87,1.)*(.53*ridge+.21*fringe+.16*smoothstep(.35,2.,d));
 return vec4(base+glow*veil,1.);
}`
// The two shader backends share the same integration and optical model.
function wgsl(src){
 return src.replace(/(vec[234]|float) (\w+)\(([^)]*)\)\{/g,(_,type,name,args)=>
 'fn '+name+'('+args.replace(/(vec2|float) (\w+)/g,'$2:$1')+')->'+type+'{')
 .replace(/(vec[234]|float|int) (\w+)=/g,'var $2:$1=')
 .replace(/vec([234])/g,'vec$1f').replace(/float/g,'f32').replace(/\bint\b/g,'i32')
}
async function compute(canvas){
 const adapter=await navigator.gpu?.requestAdapter()
 if(!adapter)return
 const device=await adapter.requestDevice(),format=navigator.gpu.getPreferredCanvasFormat()
 const head=`
 @group(0) @binding(0) var src:texture_2d<f32>;
 @group(0) @binding(1) var sam:sampler;
 @group(0) @binding(2) var<uniform> params:array<vec4f,11>;
 fn readInk(p:vec2f)->vec4f{return textureSampleLevel(src,sam,p,0.);}`
 const module=code=>device.createShaderModule({code:head+code})
 try{
 const sim=await device.createComputePipelineAsync({layout:'auto',compute:{module:module(wgsl(field)+`
 @group(0) @binding(3) var dst:texture_storage_2d<rgba16float,write>;
 @compute @workgroup_size(8,8) fn run(@builtin(global_invocation_id) id:vec3u){
 let size=textureDimensions(dst);
 if(all(id.xy<size)){textureStore(dst,id.xy,solve((vec2f(id.xy)+.5)/vec2f(size)));}
 }`)}})
 const show=await device.createRenderPipelineAsync({layout:'auto',vertex:{module:module(`
 @vertex fn vert(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
 return vec4f(f32((i<<1u)&2u)*2.-1.,f32(i&2u)*2.-1.,0.,1.);}`)},
 fragment:{module:module(wgsl(shade)+`
 @fragment fn frag(@builtin(position) p:vec4f)->@location(0) vec4f{return lightInk(p.xy/params[0].zw);}`),targets:[{format}]}})
 const ctx=canvas.getContext('webgpu')
 ctx.configure({device,format})
 const sampler=device.createSampler({magFilter:'linear',minFilter:'linear'})
 const buffer=device.createBuffer({size:176,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
 let pair=[]
 function bind(pass,pipeline,resources){
  pass.setPipeline(pipeline)
  pass.setBindGroup(0,device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:resources.map((resource,binding)=>({resource,binding}))}))
 }
 return {name:'WebGPU',resize(w,h){
  pair.forEach(t=>t.destroy())
  pair=[0,1].map(()=>device.createTexture({size:[w,h],format:'rgba16float',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING}))
 },step(params){
  device.queue.writeBuffer(buffer,0,params)
  const enc=device.createCommandEncoder(),p=enc.beginComputePass()
  bind(p,sim,[pair[0].createView(),sampler,{buffer},pair[1].createView()])
  p.dispatchWorkgroups(Math.ceil(pair[0].width/8),Math.ceil(pair[0].height/8));p.end();pair.reverse()
  const r=enc.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store'}]})
  bind(r,show,[pair[0].createView(),sampler,{buffer}]);r.draw(3);r.end();device.queue.submit([enc.finish()])
 },dispose(){ctx.unconfigure();device.destroy()}}
 }catch(e){device.destroy();throw e}
}
function fallback(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false})
 if(!gl||!gl.getExtension('EXT_color_buffer_float'))throw Error('Requires WebGPU or floating point WebGL 2')
 function compile(type,src){
  const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\n'+src);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  return s
 }
 const programs=[field,shade].map((src,i)=>{
  const p=gl.createProgram()
  gl.attachShader(p,compile(gl.VERTEX_SHADER,'out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}'))
  gl.attachShader(p,compile(gl.FRAGMENT_SHADER,`precision highp float;
  uniform highp sampler2D src;uniform vec4 params[11];in vec2 uv;out vec4 result;
  vec4 readInk(vec2 p){return texture(src,p);}
  ${src}
  void main(){result=${i?'lightInk(vec2(uv.x,1.-uv.y))':'solve(uv)'};}`))
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  return p
 })
 let pair=[],w,h
 const fb=gl.createFramebuffer()
 return {name:'WebGL 2',resize(x,y){
  w=x;h=y;pair.forEach(t=>gl.deleteTexture(t))
  pair=[0,1].map(()=>{
   const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t)
   gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,w,h)
   for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);return t
  })
 },step(params){
  programs.forEach((p,i)=>{
   gl.bindFramebuffer(gl.FRAMEBUFFER,i?null:fb)
   if(!i)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,pair[1],0)
   gl.viewport(0,0,i?canvas.width:w,i?canvas.height:h)
   gl.useProgram(p);gl.uniform4fv(gl.getUniformLocation(p,'params'),params)
   gl.bindTexture(gl.TEXTURE_2D,pair[i]);gl.drawArrays(gl.TRIANGLES,0,3)
  });pair.reverse()
 },dispose(){gl.getExtension('WEBGL_lose_context')?.loseContext()}}
}
export async function create(canvas,data,links,inspect){
 const engine=await compute(canvas).catch(e=>console.warn(e))||fallback(canvas)
 canvas.dataset.engine=engine.name
 canvas.onclick=e=>sources.forEach(([x,y],i)=>{
  if(Math.hypot(e.offsetX/canvas.clientWidth-x,e.offsetY/canvas.clientHeight-y)<.115)inspect(data.areas[i])
 })
 let reset=true,time=0,total=0
 const params=new Float32Array(44)
 sources.forEach((v,i)=>params.set(v,24+i*4))
 return {dispose:engine.dispose,reset(counts,share){
  total=counts.reduce((a,b)=>a+b,0)
  params[26]=share&&total?100:total
  sources.forEach((_,i)=>{
   const n=(counts[i]||0)/(share?Math.max(1,total)*.42:42)
   const rgb=[0,1,2].map(k=>Math.pow(parseInt(data.areas[i]?.color.slice(k*2+1,k*2+3)||'00',16)/255,3))
   params.set([...rgb.map(v=>v*n),n],4+i*4)
  })
  time=share?0:2.65*Math.log((total+20)/278);reset=true
 },draw(dt){
  const scale=Math.min(devicePixelRatio,Math.sqrt(2600000/(canvas.clientWidth*canvas.clientHeight)))
  const w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale)
  if(!w||!h)return
  if(canvas.width!==w||canvas.height!==h){
   canvas.width=w;canvas.height=h
   const k=Math.min(1,Math.sqrt((navigator.hardwareConcurrency<=4?370000:960000)/(w*h)))
   engine.resize(Math.ceil(w*k),Math.ceil(h*k));reset=true
  }
  if(!reset&&(!dt||!total))return
  dt=reset?0:dt*.59;time+=dt;params.set([time,dt,w,h]);engine.step(params);reset=false
 }}
}
