function expedition(stage,kind){
 const symbolOf=i=>i===5?'II':attentionOptions[i][2]
 const p=extendedArtPayload(kind),tree=kind==='arbor',coast=kind==='lighthouse'
 const bar=el('div',null,'gravity-controls'),shell=el('div',null,'studio-shell wild '+kind)
 const world=el('div',null,'plate'),dock=el('div',null,'tools-wild'),panel=el('div',null,'field-notes')
 const assessmentColors=['#fff7e5','#2eff90','#ffad17','#be80ff','#ff4148','#81b5e5']
 const direct=a=>!a.groups.some(g=>!g.direct)
 const states=['Planned','In progress','Completed'],controls=[],labels=['I','II','III','IV','V']
 let zoom=1,x=.5,y=.5,drag,origin
 function camera(z=zoom,cx=x,cy=y){
   zoom=Math.max(1,Math.min(6,z))
   const clamp=v=>Math.max(.5/zoom,Math.min(1-.5/zoom,v))
   x=clamp(cx);y=clamp(cy)
   world.style.transform='scale('+zoom+') translate('+(50-x*100)+'%,'+(50-y*100)+'%)'

 }
 function closePanel(){
   panel.hidden=true
   world.reveal?.(null)
   world.querySelector('.selected')?.classList.remove('selected')
 }
 function home(){closePanel();camera(1)}
 function enter(){shell.classList.toggle('immersive');exit.hidden=!shell.classList.contains('immersive')}
 const exit=btn('Exit immersive',enter)
 exit.hidden=true;exit.className='studio-exit'
 bar.append(artPeriodControls(kind),btn('Immersive view',enter))
 panel.hidden=true
 shell.append(world,dock,panel,exit)
 const snapshot=studioData()
 for(const area of snapshot.areas)if(area.attention[0]==='intentional pause'){
   area.attention=area.attention.slice();area.attention[2]=symbolOf(5)
 }
 stage.append(bar,shell,studioLegend(snapshot,shell,kind))
 const textOf=o=>o.name||o.title||p.ethos
 function show(type,o,a,g){
   panel.hidden=false
   panel.replaceChildren(btn('Close ×',closePanel))
   world.reveal?.(o)
   world.querySelector('.selected')?.classList.remove('selected')
   controls.find(entry=>entry.o===o)?.b.classList.add('selected')
   const title=el('h3',textOf(o))
   panel.append(el('small',type==='index'?p.period:type==='ethos'?'ETHOS':(a?.name||'')+' · '+(o.direct?'DIRECT':type.toUpperCase())),title)
   function row(t,item,area,group,prefix=''){
     panel.append(btn(prefix+textOf(item),()=>focus(t,item,area,group)))
   }
   if(type==='index'||type==='ethos'){
     p.areas.forEach((area,i)=>row('pillar',area,area,null,labels[i]+'   '))
     if(p.outside.length){
       panel.append(el('h4','Outside pillars'))
       for(const action of p.outside)row('action',action,null,null,states[action.state]+' · ')
     }
   }
   if(type==='pillar'&&coast&&direct(a)){
     const [,label,,,meaning]=attentionOptions[a.attention]
     panel.append(el('strong',symbolOf(o.attention)+' '+label),el('p',meaning))
   }
   if(type==='pillar')for(const group of a.groups)row('objective',group,a,group,coast&&!group.direct?symbolOf(group.attention)+'  ':'')
   if(type==='objective'){
     if(coast&&!o.direct){
       const [,label,,,meaning]=attentionOptions[o.attention]
       panel.append(el('strong',symbolOf(o.attention)+' '+label),el('p',meaning))
     }
     panel.append(el('small',p.period))
     if(kind==='terra')panel.append(el('p','Trail length and position carry no priority or sequence. Blue links show recorded dependencies with both ends in view.'))
     if(!o.actions.length)panel.append(el('p','No actions in this period.'))
     for(const action of o.actions){
       row('action',action,a,g,states[action.state]+' · ')
       if(kind==='terra')requirements(action,true)
     }
   }
   function requirements(action,onlyOpen){
     for(const link of p.prerequisites[action.id]||[]){
       if(!onlyOpen||link.unresolved)panel.append(el('p',(link.unresolved?'◆ Outstanding prerequisite · ':'✓ Completed prerequisite · ')+link.title))
     }
   }
   if(type==='action'){
     panel.append(el('strong',states[o.state]),el('p',p.period))
     let parent=locate(o.id)?.p
     while(parent&&parent.id!==g?.id&&parent.type!=='pillar'){
       panel.append(el('p','Supports · '+parent.title));parent=locate(parent.id)?.p
     }
     requirements(o,false)
     if(g)row('objective',g,a,g,'← ')
   }
   if(g)row('pillar',a,a,null,'← ')
   panel.scrollTop=0
 }
 function focus(type,o,a,g){
   const point=controls.find(v=>v.o===o)
   if(point)camera(type==='pillar'?1.65:type==='action'?3.55:2.55,point.pt[0]/1200+(point.pt[0]>800?-.066:.066),point.pt[1]/800)
   panel.classList.toggle('left',!!point&&point.pt[0]>800)
   show(type,o,a,g)
 }
 
 function mark(pt,type,o,a,g){
   const b=btn('',()=>focus(type,o,a,g)),depth=pt[1]/800
   controls.push({pt,o,b})
   b.className='pin '+type
   b.style.left=pt[0]/12+'%';b.style.top=pt[1]/8+'%'
   b.title=textOf(o);b.dataset.record=o.id||'ethos'
   let size=32
   const art=el('span',null,'specimen')
   if(type==='action')b.title+=' · '+states[o.state]
   if(coast){
     if(type==='objective'||type==='pillar'&&direct(a)){
       const state=o.attention
       b.title+=' · '+attentionOptions[state][1]
       b.classList.add('beacon')
       size=34+depth*43
       b.style.setProperty('--ink',assessmentColors[state])
       const lens=el('span',symbolOf(state),'lens')
       art.append(lens)
     }else if(type==='ethos')size=105
   }else if(tree){
     if(type==='action'){
       size=26
       b.dataset.state=o.state
     }
   }else{
     let frame=0
     size=17+depth*44
     if(type==='ethos'){frame=2;size=76}
     if(type==='objective'){frame=(a.groups.indexOf(g)+p.areas.indexOf(a))%3;size*=1.18}
     if(type==='action'){
       size=19
       if(p.prerequisites[o.id]?.some(l=>l.unresolved)){
         frame=1;size=15+depth*13
         b.classList.add('blocked');b.title+=' · Outstanding prerequisite'
       }else frame=-1
     }
     if(frame>=0){
       art.style.backgroundImage='url(wild/'+(type==='objective'?'huts':'alpine')+'.png)'
       art.style.backgroundPosition=frame*50+'% center'
       b.classList.add('landmark')
     }
   }
   b.style.setProperty('--size',size/12+'cqw')
   b.style.zIndex=type==='action'?3:type==='objective'?2:1
   b.setAttribute('aria-label',b.title)
   b.append(art);world.append(b)
 }
 const key=el('div',null,'field-key')
 const terms=coast?attentionOptions.map((option,i)=>[symbolOf(i)+' '+option[1],assessmentColors[i]]):tree?[['Bud · planned'],['Leaf · in progress'],['Blossom · completed'],['Branch · objective']]:[['••• Planned'],['– – In progress','#ffbc32'],['━━ Completed'],['Amber cairn · open prerequisite','#ffbc32'],['Blue · inspected dependency','#58bfff']]
 for(const [label,color] of terms){
   const item=el('span',label);item.style.color=color||'#fff';key.append(item)
 }
 stage.insertBefore(key,shell.nextSibling)
 const dispose=wildLandscape(world,kind,p,mark)

 dock.append(btn('Plan index',()=>show('index',{name:p.ethos})),btn('−',()=>camera(zoom/1.45)),btn('+',()=>camera(zoom*1.45)),btn('Full view',home))
 if(coast)dock.append(btn('Lantern',()=>camera(3.6,.5,.302)))
 world.onclick=e=>{
   if((e.target!==canvasElement&&e.target!==world)||!origin||Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>6)return
   const r=world.getBoundingClientRect()
   const hit=world.routeAt?.([(e.clientX-r.x)*1200/r.width,(e.clientY-r.y)*800/r.height])
   if(hit)controls.find(item=>item.o===hit)?.b.click()
 }
 const canvasElement=world.querySelector('canvas')
 world.onpointerdown=e=>{
   if(e.target.closest('button'))return
   origin=[e.clientX,e.clientY];drag=[e.clientX,e.clientY,x,y];world.setPointerCapture(e.pointerId)
   world.style.transition='none'
 }
 world.onpointermove=e=>{
   if(drag)camera(zoom,drag[2]+(drag[0]-e.clientX)/world.offsetWidth/zoom,drag[3]+(drag[1]-e.clientY)/world.offsetHeight/zoom)
 }
 world.onlostpointercapture=()=>{drag=null;world.style.transition=''}
 shell.onkeydown=e=>{if(e.key==='Escape'){if(!panel.hidden)closePanel();else if(!exit.hidden)enter();else home()}}
 stopStudio=()=>{dispose();shell.remove()}
}
