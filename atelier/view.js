const states=['Planned','In progress','Completed','All']
export async function open(shell,data,kind,signal){
 const watch=kind==='clockmaker'
 function add(parent,tag,str,fn){
  const e=document.createElement(tag);parent.append(e)
  if(str)e.textContent=str
  if(fn)e.onclick=fn
  return e
 }
 const canvas=add(shell,'canvas'),nav=add(shell,'nav'),foot=add(shell,'footer'),note=add(shell,'output'),panel=add(shell,'aside')
 const button=(p,t,f)=>add(p,'button',t,f)
 let paused=matchMedia('(prefers-reduced-motion: reduce)').matches,filter=3,engine,share=false
 const groups=data.areas.flatMap(a=>a.groups),index=new Map(),links=[]
 for(const g of groups)for(const a of g.actions)index.set(a.id,{a,g})
 for(const {a,g} of index.values())for(const id of data.dependencies[a.id]||[]){
  const from=index.get(id)
  if(from)links.push({from,to:{a,g}})
 }
 const visible=a=>filter===3||a.state===filter
 function inspect(item){
  if(watch)engine?.linkView(item===links&&links.length>0)
  panel.replaceChildren()
  if(!item)return
  button(panel,'Close ×',()=>inspect())
  add(panel,'p',data.period)
  if(item===links){
   add(panel,'h3','Recorded dependencies')
   if(links.length)add(panel,'p','Upper works hidden. Blue couplings join linked objectives. Crossings are separate. Prerequisites appear first.')
   if(!links.length)add(panel,'p','No linked actions in this period.')
   for(const {from,to} of links)button(panel,from.a.title+' → '+to.a.title,()=>inspect(to.g))
   return
  }
  add(panel,'h3',item.name||data.ethos)
  if(item===data){add(panel,'p','Ethos · central mainspring');return}
  if(item.flag)add(panel,'p','◆ Review indicated')
  for(const g of item.groups||[item]){
   const list=g.actions.filter(visible)
   if(item.groups)button(panel,g.name+' · '+list.length,()=>inspect(g))
   if(!list.length&&!item.groups)add(panel,'p','No matching actions this period.')
   for(const a of list){
    add(panel,'p',states[a.state]+' · '+a.title)
    for(const {from,to} of links){
     if(to.a.id===a.id)button(panel,'Requires · '+from.a.title,()=>inspect(from.g))
     if(from.a.id===a.id)button(panel,'Required by · '+to.a.title,()=>inspect(to.g))
    }
   }
  }
 }
 const filters=[]
 const summary=watch?null:add(shell,'section')
 if(summary)summary.className='ink-key'
 let scaleButton
 if(!watch)states.forEach((t,i)=>filters.push(button(nav,t,()=>{filter=i;update()})))
 else{
  for(const [t,z] of [['−',.75],['+',1.4],['Fit',0]])button(nav,t,()=>engine?.zoom(z))
  button(nav,'Links · '+links.length,()=>inspect(links))
 }
 if(!watch)scaleButton=button(nav,'Show shares',()=>{share=!share;update()})
 const pause=button(nav,paused?'Play':'Pause',()=>{paused=!paused;pause.textContent=paused?'Play':'Pause'})
 if(data.outside.length)button(nav,'Whole life',()=>inspect({name:'Outside pillars',actions:data.outside}))
 const full=button(nav,'Immersive',()=>{full.textContent=shell.classList.toggle('immersive')?'Exit immersive':'Immersive'})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(panel.childElementCount)inspect();else if(shell.classList.contains('immersive'))full.click()}},{signal})
 function update(){
  inspect();foot.replaceChildren()
  filters.forEach((b,i)=>b.setAttribute('aria-pressed',i===filter))
  const counts=data.areas.map(a=>a.groups.flatMap(g=>g.actions).filter(visible).length)
  const total=counts.reduce((sum,n)=>sum+n,0)
  if(!watch){
   scaleButton.textContent=share?'Show counts':'Show shares'
   summary.replaceChildren()
   add(summary,'strong',total+' pillar action'+(total===1?'':'s'))
   add(summary,'span',share?'Share view · equal dye budget for each non-empty selection':'Count view · same dye dose per action')
   const strip=add(summary,'div')
   counts.forEach((n,i)=>{
    if(!n)return
    const segment=add(strip,'i')
    segment.style.flex=n;segment.style.background=data.areas[i].color
   })
  }
  data.areas.forEach((a,i)=>{
   const n=counts[i]
   const b=button(foot,(watch?['I','II','III','IV','V'][i]+'  ':'')+a.name+' · '+n,()=>inspect(a))
   b.style.setProperty('--ink',watch?'#d2af74':a.color)
   if(!watch){
    const shareText=total?(100*n/total).toFixed(1)+'%':'–'
    b.replaceChildren()
    add(b,'span',a.name)
    add(b,'strong',n+'  ·  '+shareText)
    b.title=a.name+' · '+n+' of '+total
   }
  })
  note.textContent=!watch&&!counts.some(Boolean)?'No matching actions · '+data.period:''
  engine?.reset?.(counts,share)
 }
 update()
 try{
  const m=await import(watch?'./movement.js':'./ink.js')
  if(signal.aborted)return
  engine=await m.create(canvas,data,links,inspect,signal)
  if(signal.aborted){engine.dispose();return}
  update()
  let id,last=0
  function frame(now){
   const dt=Math.min(.06,(now-last)/1000);last=now
   engine.draw(paused?0:dt)
   id=requestAnimationFrame(frame)
  }
  signal.addEventListener('abort',()=>{cancelAnimationFrame(id);engine.dispose()},{once:true})
  frame(0)
 }catch(e){note.textContent='Rendering unavailable · '+e.message;console.error(e)}
}
