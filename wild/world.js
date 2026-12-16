// Coordinates in the photographic plate, 1200 by 800.
function wildLandscape(world,kind,p,mark){
 const tree=kind==='arbor',coast=kind==='lighthouse',rand=artRandom(391)
 const canvas=document.createElement('canvas')
 canvas.width=2400;canvas.height=1600
 world.append(canvas)
 const gl=canvas.getContext('webgl',{alpha:false,preserveDrawingBuffer:true})
 const verts=[], dependencies=[], positions=new Map()
 function ribbon(a,b,w,end,mode=-1,color=[1,1,1],bend=1){
   const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1
   const phase=rand()*6,swing=Math.min(len*.105,23)*bend
   let prev
   for(let j=0;j<=48;j++){
     const t=j/48,u=Math.sin(t*Math.PI),s=swing*u*(Math.sin(t*7+phase)+.27*Math.sin(t*16+phase)+.08*Math.sin(t*31))
     const x=a[0]+dx*t-dy/len*s,y=a[1]+dy*t+dx/len*s,r=(w+(end-w)*t)*(mode<0?1+.06*Math.sin(t*15+phase):1)
     const side=k=>[x-k*dy/len*r,y+k*dx/len*r,k,t*len,mode,...color]
     const pair=[side(-1),side(1)]
     if(prev)for(const v of [prev[0],prev[1],pair[0],pair[0],prev[1],pair[1]])verts.push(...v)
     prev=pair
   }
 }
 function spray(a,angle,length,depth){
   const b=[a[0]+Math.cos(angle)*length,a[1]+Math.sin(angle)*length]
   if(b[1]<10||b[0]<10||b[0]>1190)return
   ribbon(a,b,depth*.6+.45,depth*.36,-1,undefined,.62)
   if(depth)for(const k of [-1,1])spray(b,angle*.78-.35+k*(.16+rand()*.62),length*(.53+rand()*.32),depth-1)
 }
 const roots=tree?[[330,355],[470,273],[602,208],[739,283],[883,350]]:
 coast?[[190,282],[296,453],[797,339],[240,615],[754,579]]:
 [[210,344],[420,302],[745,306],[996,436],[352,626]]
 const occupied=roots.slice()
 function space(pt,r){
   for(let j=0;j<320;j++){
     const a=j*2.4,l=6*Math.sqrt(j)
     const q=[pt[0]+Math.cos(a)*l,pt[1]+Math.sin(a)*l]
     if(q[0]>32&&q[0]<1168&&q[1]>32&&q[1]<768&&occupied.every(x=>Math.hypot(q[0]-x[0],q[1]-x[1])>r)){
       occupied.push(q);return q
     }
   }
   return pt
 }
 const center=tree?[596,503]:coast?[600,424]:[600,515]
 if(tree)ribbon([595,496],[593,361],60,22,-1,undefined,.48)
 mark(center,'ethos',p)
 p.areas.forEach((area,i)=>{
   const root=roots[i]||[600,400],groups=area.groups.filter(g=>!coast||!g.direct)
   const base=tree?[595,432-Math.min(i,4-i)*32]:root
   if(tree){
     ribbon(base,root,24,8)
     for(let k=0;k<6;k++)spray(root, -2.94+k*.51,49+rand()*35,3)
   }
   mark(root,'pillar',area,area)
   groups.forEach((g,j)=>{
     const n=groups.length,theta=j*2.4+i
     const offset=(j%4-(Math.min(n,4)-1)/2)
     const dest=tree?[root[0]+offset*61+(i-2)*34,root[1]-84-44*Math.floor(j/4)-rand()*35]:
       [root[0]+Math.cos(theta)*(136+7*j),root[1]+Math.sin(theta)*(89+6*j)]
     function fit(pt){return pt.map((v,k)=>Math.max(34,Math.min(k?762:1166,v)))}
     const coves=[[[105,303],[242,320],[165,253]],[[177,437],[354,487],[375,407]],[[703,357],[856,331],[758,369]],[[119,592],[339,576],[401,685]],[[699,512],[823,635],[634,651]]]
     const d=space(fit(coast&&coves[i]?.[j]||dest),coast?60:39)
     positions.set(g.id,d)
     if(tree){
       ribbon(root,d,7,2)
       for(let k=0;k<4;k++)spray(d,-3+k*.85,29+rand()*26,2)
     }
     mark(d,'objective',g,area,g)
     if(coast)return
     const byId=new Map(g.actions.map(a=>[a.id,a]))
     const children=new Map()
     for(const a of g.actions){
       let parent=locate(a.id)?.p
       while(parent&&!byId.has(parent.id))parent=locate(parent.id)?.p
       const key=parent?.id
       if(!children.has(key))children.set(key,[])
       children.get(key).push(a)
     }
     function shoot(key,start,depth){
       const actions=children.get(key)||[]
       actions.forEach((a,k)=>{
         const angle=-2.98+2.85*(k+.5)/actions.length+rand()*.25
         const radius=45+27*(k%3)
         let tip=fit(tree?[start[0]+Math.cos(angle)*radius,start[1]+Math.sin(angle)*radius]:
           [start[0]+Math.cos(theta+1.57)*(k-(actions.length-1)/2)*31+Math.cos(theta+depth)*depth*32,
            start[1]+Math.sin(theta+1.57)*(k-(actions.length-1)/2)*31+Math.sin(theta+depth)*depth*32])
         const origin=tree?start:depth?start:root
         if(tree){tip=space(tip,35);ribbon(origin,tip,2,.6)}
         else{
           const lane=(k-(actions.length-1)/2)*22
           tip=space(fit([(origin[0]+d[0])/2-Math.sin(theta)*lane,(origin[1]+d[1])/2+Math.cos(theta)*lane]),25)
           ribbon(origin,tip,4,4,a.state,studioRGB(area.color),.65)
           ribbon(tip,d,4,4,a.state,studioRGB(area.color),.65)
           dependencies.push([tip,a])
         }
         positions.set(a.id,tip)
         mark(tip,'action',a,area,g)
         shoot(a.id,tip,depth+1)
       })
     }
     shoot(undefined,d,0)
   })
 })
 for(const [pt,a] of dependencies)for(const id of p.dependencies[a.id]||[]){
   if(positions.has(id))ribbon(pt,positions.get(id),2,2,3,undefined,.55)
 }
 if(!gl){world.style.background='url(wild/'+kind+'.png) center/cover';world.dataset.ready='fallback';return ()=>{}}
 const program=gl.createProgram()
 function shader(type,source){
   const s=gl.createShader(type)
   gl.shaderSource(s,source);gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   gl.attachShader(program,s);gl.deleteShader(s)
 }
 shader(gl.VERTEX_SHADER,`
 attribute vec2 xy,st;attribute float mode;attribute vec3 tint;
 varying vec2 v,uv; varying float m;varying vec3 c;
 void main(){uv=xy/vec2(1200.,800.);v=st;m=mode;c=tint;
 gl_Position=vec4(uv*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`)
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 varying vec2 v,uv;varying float m;varying vec3 c;
 uniform sampler2D plate;uniform float time;
 void main(){
 vec3 col=texture2D(plate,uv).rgb;
 if(m< -1.5){
 ${coast?`vec2 q=uv-vec2(.5,.243);
 float turn=sin(time*.16+.98);
 float x=q.x*sign(turn);
 float ray=abs(q.y-x*.075)/(.008+max(x,0.)*.17);
 col+=vec3(1.,.76,.39)*exp(-ray*ray)*smoothstep(-.008,.015,x)*exp(-x*3.)*abs(turn)*.72;
 float sea=smoothstep(.055,.19,col.b-col.r)*smoothstep(.36,.44,uv.y);
 col+=sea*.038*sin(uv.y*520.+time*1.4+sin(uv.x*91.+time));`:''}
 }else if(m< -.5){
 float f=v.x+.09*sin(v.y*.055)+.03*sin(v.y*.21);
 float grain=.07*sin(f*43.)+.055*sin(f*97.+sin(v.y*.29));
 vec3 bark=texture2D(plate,vec2(.48+f*.022,.64+fract(v.y*.002)*.13)).rgb;
 col=bark*.57+vec3(.34,.204,.093)*(.78+grain*3.-.48*v.x-.4*v.x*v.x);
 col=mix(col,texture2D(plate,uv).rgb,smoothstep(.51,.617,uv.y));
 }else{
 float w=abs(v.x);
 if(m<.5 && length(vec2(w*4.,mod(v.y,12.)-6.))>3.7)discard;
 if(m>.5&&m<1.5&&mod(v.y,21.)>14.)discard;
 col=m<.5?vec3(1.,.98,.83):m<1.5?vec3(1.,.66,.07):m<2.5?c:vec3(.13,.61,1.);
 if(w>.68)col*=.32;
 }
 gl_FragColor=vec4(col,1.);}`)
 gl.linkProgram(program);gl.useProgram(program)
 const data=[...[0,0,1200,0,0,800,0,800,1200,0,1200,800].flatMap((x,i)=>i%2?[x,0,0,-2,0,0,0]:[x]),...verts]
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW)
 for(const [name,n,offset] of [['xy',2,0],['st',2,2],['mode',1,4],['tint',3,5]]){
   const i=gl.getAttribLocation(program,name)
   gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,offset*4)
 }
 const clock=gl.getUniformLocation(program,'time'),img=new Image()
 const started=performance.now()
 let timer
 img.onload=()=>{
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
   function draw(){
     gl.uniform1f(clock,(performance.now()-started)/1000)
     gl.drawArrays(gl.TRIANGLES,0,data.length/8)
   }
   draw();world.dataset.ready='true'
   if(coast&&!matchMedia('(prefers-reduced-motion: reduce)').matches)timer=setInterval(draw,66)
 }
 img.src='wild/'+kind+'.png'
 return ()=>{img.onload=null;clearInterval(timer);gl.getExtension('WEBGL_lose_context')?.loseContext()}
}
