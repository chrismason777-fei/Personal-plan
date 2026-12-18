// Plate coordinates use a 1200 × 800 frame. Distance here has no planning meaning.
function wildLandscape(world,kind,p,mark){
 const tree=kind==='arbor',coast=kind==='lighthouse',rand=artRandom(391)
 const canvas=document.createElement('canvas')
 canvas.width=2400;canvas.height=1600
 world.append(canvas)
 const gl=canvas.getContext('webgl',{alpha:false,preserveDrawingBuffer:true})
 const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
 const fit=([x,y])=>[clamp(x,25,1175),clamp(y,28,770)]
 const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
 const plus=(a,b)=>a.map((x,i)=>x+b[i])
 const radial=(pt,r,t)=>plus(pt,[r*Math.cos(t),r*Math.sin(t)])
 const used=[]
 function separate(pt,spacing){
   for(let i=0;i<128;i++){
     const q=fit(radial(pt,spacing*.5*Math.sqrt(i),i*2.4))
     if(used.every(v=>Math.hypot(q[0]-v[0],q[1]-v[1])>=spacing)){used.push(q);return q}
   }
   return fit(pt)
 }
 const sites=[
  [[85,298],[206,335],[303,301]],
  [[155,416],[273,432],[370,469]],
  [[684,385],[759,362],[848,317]],
  [[71,584],[242,639],[380,692]],
  [[528,574],[640,651],[809,693]]
 ]
 function coastScene(){
   mark([600,333],'ethos',p)
   p.areas.forEach((area,i)=>{
     const row=sites[i%5],groups=area.groups.filter(g=>!g.direct)
     mark([row[1][0],row[1][1]+26],'pillar',area,area)
     groups.forEach((g,j)=>{
       const q=j<3?row[j]:mix(row[j%2],row[1+j%2],(j*.618)%1)
       mark(separate(q,43),'objective',g,area,g)
     })
   })
 }
 // Each track is a surveyed composition curve, shared by the actions of one destination.
 const valleys=[
  [[281,343],[[215,348],[165,320],[111,309]],[[331,348],[379,370],[420,371]],[[243,322],[293,305],[341,302]]],
  [[387,469],[[363,432],[291,397],[237,391]],[[429,488],[498,513],[528,550]],[[342,481],[308,465],[251,452]]],
  [[792,381],[[723,376],[700,405],[617,425]],[[843,390],[869,373],[875,356]],[[829,405],[801,426],[735,441]]],
  [[1037,427],[[995,402],[955,404],[909,414]],[[1102,437],[1094,464],[1049,492]],[[1061,384],[1123,365],[1150,337]]],
  [[249,640],[[291,594],[241,564],[174,575]],[[319,649],[396,693],[501,718]],[[190,663],[140,672],[100,698]]]
 ]
 const branchTargets=[],branches=[],verts=[],links=[],points=new Map(),routes=new Map()
 function trail(points,state,color,width){
   let last,dist=0
   for(let i=0;i<points.length;i++){
     const pt=points[i],prev=points[i-1]||pt,next=points[i+1]||pt
     const dx=next[0]-prev[0],dy=next[1]-prev[1],len=Math.hypot(dx,dy)||1
     dist+=Math.hypot(pt[0]-prev[0],pt[1]-prev[1])
     const r=width*(.51+pt[1]/950)
     const pair=[-1,1].map(k=>[pt[0]-k*dy/len*r,pt[1]+k*dx/len*r,k,dist,state,...color])
     if(last)for(const v of [last[0],last[1],pair[0],pair[0],last[1],pair[1]])verts.push(...v)
     last=pair
   }
 }
 function valleyScene(){
   mark([600,517],'ethos',p)
   p.areas.forEach((a,i)=>{
     const [root,...tracks]=valleys[i%5]
     mark(root,'pillar',a,a)
     a.groups.forEach((g,j)=>{
       const [b,c,end]=tracks[j%3],dest=separate(end,48)
       mark(dest,'objective',g,a,g);points.set(g.id,dest)
       const count=g.actions.length
       if(!count)return
       const steps=Math.max(96,count*12)
       const route=Array.from({length:steps+1},(_,k)=>{
         const t=k/steps,u=1-t
         return root.map((v,h)=>v*u*u*u+3*b[h]*t*u*u+3*c[h]*t*t*u+dest[h]*t*t*t+
           Math.sin(t*Math.PI)*(6*Math.sin(12*t+j+2*h)+2*Math.sin(29*t+i+3*h)+.7*Math.sin(57*t+h)))
       })
       // Segment order is solely spatial. It never generates dependency records.
       g.actions.forEach((action,k)=>{
         const segment=route.slice(Math.round(k*steps/count),Math.round((k+1)*steps/count)+1)
         const spot=segment[Math.floor(segment.length/2)]
         routes.set(action,{g,segment,color:studioRGB(a.color)})
         trail(segment,action.state,studioRGB(a.color),2.05)
         mark(spot,'action',action,a,g)
         points.set(action.id,spot)
         for(const id of p.dependencies[action.id]||[])links.push({action,g,id,spot})
       })
     })
   })
 }
 // Variable-radius swept sections. Longitudinal coordinates follow the wood grain.
 function branch(start,end,r,tip,depth,bow=0,detail=1){
   const len=Math.hypot(end[0]-start[0],end[1]-start[1])||1
   const count=Math.max(5,Math.ceil(len/(r>4?4:6))),phase=rand()*6
   const sections=r>8?14:r>3?6:2
   const spine=Array.from({length:count+1},(_,j)=>{
     const t=j/count,s=Math.sin(t*Math.PI)
     const amp=detail*Math.min(len*.075,15)
     const bend=h=>amp*s*(Math.sin(7*t+h+phase)+.33*Math.sin(17*t+h)+.12*Math.sin(33*t+h))
     return plus(mix(start,end,t),[bend(1),bend(3)+bow*s])
   })
   let last
   spine.forEach(([x,y],j)=>{
     const t=j/count,prev=spine[j-1]||spine[j],next=spine[j+1]||spine[j]
     const dx=next[0]-prev[0],dy=next[1]-prev[1],l=Math.hypot(dx,dy)||1
     const join=r>3&&r<60?.24+.76*Math.min(1,t*len/r):1
     const radius=join*(tip+(r-tip)*Math.pow(1-t,1.34))*(1+.055*Math.sin(17*t+phase)+.024*Math.sin(49*t))
     const row=[]
     for(let k=0;k<=sections;k++){
       const angle=(k/sections-.5)*Math.PI,n=Math.sin(angle),z=Math.cos(angle)
       const w=radius*(1+.06*Math.sin(angle*8+phase+t*7)+.04*Math.cos(angle*19+t*9))
       const light=.56+z*.5+.58*n*(-dy*.64-dx*.77)/l
       row.push([x-n*w*dy/l,y+n*w*dx/l,n,t*len,r>60?-.75:-1,light,depth+z*w*.003,phase+t*.08])
       if(last&&k)for(const v of [last[k-1],last[k],row[k-1],row[k-1],last[k],row[k]])verts.push(...v)
     }
     last=row
   })
   return Object.assign(t=>spine[Math.round(count*t)],{spine})
 }
 function twig(pt,theta,len,d,z){
   const end=radial(pt,len,theta)
   if(end[1]<6||end[0]<6||end[0]>1194)return
   const stem=branch(pt,end,.42+d*.53,.29+d*.23,z,0,.85)
   if(!d)return
   twig(end,theta+(rand()-.5)*.77,len*(.62+rand()*.25),d-1,z)
   twig(stem(.58+rand()*.3),theta+(rand()<.5?-1:1)*(.44+rand()*.76),len*(.41+rand()*.4),d-1,z-.05)
 }
 // Project a curled, double-sided growth surface from the terminal petiole.
 const vary=artRandom(712)
 function specimen(origin,angle,state,z){
   const size=[23,31,34][state]*(.82+vary()*.38)
   const width=size*(.72+vary()*.33)*(vary()<.5?-1:1)
   const light=.88+vary()*.27,fold=.08+vary()*.12
   const anchor=state===2?.74:.94,cs=Math.cos(angle),sn=Math.sin(angle)
   function vertex(u,v){
     const x=(u-.5)*width,y=(v-anchor)*size
     const curve=Math.sin(Math.PI*u)*Math.sin(Math.PI*v)
     return [origin[0]+cs*x-sn*y,origin[1]+sn*x+cs*y,(u*.987+.006+state)/3,v,5,
       light+(u-.5)*fold,z+curve*.08,curve*fold]
   }
   let prev
   for(let i=0;i<=8;i++){
     const row=Array.from({length:9},(_,k)=>vertex(k/8,i/8))
     if(prev)for(let k=1;k<=8;k++)for(const v of [prev[k-1],prev[k],row[k-1],row[k-1],prev[k],row[k]])verts.push(...v)
     prev=row
   }
   return vertex(.5,.5).slice(0,2)
 }
 function botanical(){
   if(!p.areas.length){mark([599,522],"ethos",p);return}
   const trunk=branch([583,534],[619,287],69,17,.25,-3,.91)
   mark([599,522],'ethos',p)
   const arms=[[242,387],[407,255],[598,165],[814,241],[974,365]]
   const forks=[.41,.52,.78,.59,.46]
   p.areas.forEach((area,i)=>{
     const idx=i%5,tip=arms[idx],depth=[.22,.04,.12,.27,.1][idx]
     const origin=trunk(forks[idx]),dir=Math.atan2(tip[1]-origin[1],tip[0]-origin[0])
     const limb=branch(origin,tip,Math.min(48,26+Math.sqrt(area.groups.length)*3),5.5,depth,[7,-14,4,-9,8][idx])
     branches.push([area,limb.spine]);branchTargets.push([limb,'pillar',area,area])
     for(let k=0;k<9;k++){
       const a=dir+(k%2?1:-1)*(.28+rand()*.83)
       twig(limb(.41+.58*rand()),a,37+rand()*37,3,depth-.19)
     }
     twig(tip,dir,61,4,depth)
     area.groups.forEach((g,j)=>{
       const fraction=(j+.5)/area.groups.length
       const start=limb(.47+fraction*.5)
       const theta=dir+(fraction-.5)*1.75*(idx<2?-1:1)+(.5-rand())*.29
       const end=separate(radial(start,96+rand()*54,theta),54)
       const stem=branch(start,end,9+Math.min(6,g.actions.length*.5),1.9,depth+.04,rand()*28-14)
       branches.push([g,stem.spine]);branchTargets.push([stem,'objective',g,area,g])
       for(let k=0;k<(area.groups.length>20?1:6);k++)twig(stem(.28+rand()*.72),theta+rand()*2.6-1.3,22+rand()*29,3,depth-.04)
       const ids=new Set(g.actions.map(a=>a.id)),children=new Map()
       for(const action of g.actions){
         let n=locate(action.id)?.p
         while(n&&!ids.has(n.id))n=locate(n.id)?.p
         if(!children.has(n?.id))children.set(n?.id,[])
         children.get(n?.id).push(action)
       }
       function grow(id,parent,angle,level){
         const list=children.get(id)||[]
         list.forEach((action,k)=>{
           const t=(k+.5)/list.length
           const base=parent(.36+.64*t)
           const turn=angle+(k%2?1:-1)*(.45+rand()*.88)
           const shoot=separate(radial(base,32+rand()*42,turn),29)
           const axis=branch(base,shoot,level?1.4:2.4,.59,depth+.14)
           twig(axis(.53),turn-.58,17,1,depth)
           const inclination=Math.atan2(shoot[0]-base[0],base[1]-shoot[1])
           branches.push([action,axis.spine]);const center=specimen(shoot,inclination,action.state,depth+.16)
           used.push(center);mark(center,'action',action,area,g)
           grow(action.id,axis,turn,level+1)
         })
       }
       grow(undefined,stem,theta,0)
     })
   })
 }
 if(tree){
   botanical()
   // Keep buttons on the wood while giving flowers and nearby forks their own tap targets.
   for(const [path,...record] of branchTargets){
     const t=[.47,.57,.38,.7,.24,.83,.14,.95].find(t=>{
       const q=path(t)
       return used.every(v=>Math.max(Math.abs(q[0]-v[0]),Math.abs(q[1]-v[1]))>18)
     })
     const q=path(t??.47)
     used.push(q);mark(q,...record)
   }
 }else if(coast)coastScene();else valleyScene()
 function fallback(){
   world.classList.add('fallback');canvas.hidden=true
   world.style.background='url(wild/'+kind+'.png) center/cover';world.dataset.ready='fallback'
   world.parentElement?.append(el('small','Compatibility view · markers only','compat'))
 }
 if(!gl){fallback();return ()=>{}}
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
 gl_Position=vec4(uv*vec2(2.,-2.)+vec2(-1.,1.),mode < -1.5 ? .99 : -tint.y*.32,1.);}`)
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 varying vec2 v,uv;varying float m;varying vec3 c;
 uniform sampler2D plate,wood,growth;uniform float time;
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
 vec2 barkUV=vec2(c.z+.23*v.x+.022*sin(v.y*.052),v.y*.004+c.z);
 vec3 bark=texture2D(wood,fract(barkUV)).rgb;
 float rim=pow(abs(v.x),5.);
 vec3 shade=mix(bark,vec3(dot(bark,vec3(.3,.6,.1))),.25)*vec3(.92,.92,.84)*(.36+.68*c.x)+vec3(.21,.15,.045)*rim*max(c.x-.3,0.);
 shade+=vec3(.14,.094,.032)*smoothstep(.36,.56,uv.x)*rim;
 shade=mix(shade,vec3(.99,.87,.61),clamp(.085-c.y*.42,0.,.35));
 col=mix(shade,col,m>-.9?smoothstep(.575,.66,uv.y):0.);
 }else if(m>4.5){
 vec4 petal=texture2D(growth,v);
 if(petal.a<.42)discard;
 col=petal.rgb*vec3(1.,.96,.89)*c.x+vec3(.56,.38,.15)*c.z;
 }else{
 float w=abs(v.x);
 float grain=fract(sin(dot(floor(uv*vec2(2400.,1600.)),vec2(17.73,37.11)))*4375.);
 vec3 soil=col*.45+vec3(.38,.28,.16)*(.69+.55*grain);
 float signal=m<.5?1.-smoothstep(1.15,1.9,length(vec2(w*2.,mod(v.y,6.)-3.))):
              m<1.5?step(mod(v.y,14.),8.):1.;
 vec3 paint=m<.5?vec3(1.,.93,.69):m<1.5?vec3(1.,.64,.09):m<2.5?c:vec3(.08,.64,1.);
 vec3 base=m>2.5?col:soil;
 col=mix(col,mix(base,paint,signal*(1.-smoothstep(.52,.86,w))*(.64+.32*grain)),1.-smoothstep(.69,1.,w));
 }
 gl_FragColor=vec4(col,1.);}`)
 gl.linkProgram(program);gl.useProgram(program)
 const background=[0,0,1200,0,0,800,0,800,1200,0,1200,800].flatMap((x,i)=>i%2?[x,0,0,-2,0,0,0]:[x])
 const data=new Float32Array(background.length+verts.length)
 data.set(background);data.set(verts,background.length);verts.length=0
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
 // Extra geometry is transient. Only the selection can reveal a dependency.
 world.reveal=selection=>{
   if(!routes.size||closed||!world.dataset.ready)return
   verts.length=0
   for(const [a,{g,segment,color}] of routes){
     if(selection===a||selection===g)trail(segment,a.state,color,3.2)
   }
   let count=0
   for(const {action,g,id,spot} of links){
     const end=points.get(id)
     if(!end||!selection)continue
     const relevant=selection===action||selection===g||selection.id===id||selection.actions?.some(item=>item.id===id)
     if(!relevant)continue
     const arc=Array.from({length:61},(_,k)=>{
       const q=mix(spot,end,k/60)
       q[1]-=Math.min(87,Math.hypot(spot[0]-end[0],spot[1]-end[1])*.21)*Math.sin(Math.PI*k/60)
       return q
     })
     trail(arc,3,[0,0,0],1.55);count++
   }
   world.dataset.links=count
   gl.bufferData(gl.ARRAY_BUFFER,data.byteLength+verts.length*4,gl.DYNAMIC_DRAW)
   gl.bufferSubData(gl.ARRAY_BUFFER,0,data)
   if(verts.length)gl.bufferSubData(gl.ARRAY_BUFFER,data.byteLength,new Float32Array(verts))
   draw()
 }
 world.routeAt=pt=>{
   let min=tree?14:9,hit
   for(const [item,spine] of branches)for(const q of spine){
     const distance=Math.hypot(q[0]-pt[0],q[1]-pt[1])
     if(distance<min){min=distance;hit=item}
   }
   for(const [action,{segment}] of routes)for(const q of segment){
     const distance=Math.hypot(q[0]-pt[0],q[1]-pt[1])
     if(distance<min){min=distance;hit=action}
   }
   return hit
 }
 for(const [name,n,offset] of [['xy',2,0],['st',2,2],['mode',1,4],['tint',3,5]]){
   const i=gl.getAttribLocation(program,name)
   gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,offset*4)
 }
 const clock=gl.getUniformLocation(program,'time'),img=new Image()
 const started=performance.now()
 let timer,closed=false
 const bark=new Image(),flowers=new Image()
 const load=(im,src)=>{im.src='wild/'+src+'.png';return im.decode()}
 function texture(im,unit,name){
   gl.activeTexture(gl.TEXTURE0+unit)
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
   gl.uniform1i(gl.getUniformLocation(program,name),unit)
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im)
 }
 function draw(){
   gl.clear(gl.DEPTH_BUFFER_BIT)
   gl.uniform1f(clock,(performance.now()-started)/1000)
   gl.drawArrays(gl.TRIANGLES,0,data.length/8)
   if(verts.length)gl.drawArrays(gl.TRIANGLES,data.length/8,verts.length/8)
 }
 Promise.all([load(img,kind),tree?load(bark,'bark'):null,tree?load(flowers,'growth'):null]).then(()=>{
   if(closed)return
   texture(img,0,'plate')
   if(tree){texture(bark,1,'wood');texture(flowers,2,'growth');gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)}
   draw();world.dataset.ready='true'
   if(coast&&!matchMedia('(prefers-reduced-motion: reduce)').matches)timer=setInterval(draw,66)
 }).catch(()=>{if(!closed)fallback()})
 return ()=>{delete world.reveal;delete world.routeAt;closed=true;clearInterval(timer);gl.getExtension('WEBGL_lose_context')?.loseContext()}
}
