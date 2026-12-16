function expedition(stage,kind){
 const p=extendedArtPayload(kind),tree=kind==='arbor',coast=kind==='lighthouse'
 const bar=el('div',null,'gravity-controls'),shell=el('div',null,'studio-shell wild '+kind)
 const world=el('div',null,'plate'),dock=el('div',null,'tools-wild'),panel=el('div',null,'field-notes')
 const assessmentColors=['#e5e2d8','#53edaa','#ffb837','#c296ff','#ff5855','#84a7cc']
 const direct=a=>!a.groups.some(g=>!g.direct)
 const states=['Planned','In progress','Completed'],controls=[],labels=['I','II','III','IV','V']
 let zoom=1,x=.5,y=.5,drag
 function camera(z=zoom,cx=x,cy=y){
   zoom=Math.max(1,Math.min(6,z))
   const clamp=v=>Math.max(.5/zoom,Math.min(1-.5/zoom,v))
   x=clamp(cx);y=clamp(cy)
   world.style.transform='scale('+zoom+') translate('+(50-x*100)+'%,'+(50-y*100)+'%)'
   world.style.setProperty('--counter',Math.pow(zoom,tree?-.45:-.8))
 }
 function home(){panel.hidden=true;camera(1)}
 function enter(){shell.classList.toggle('immersive');exit.hidden=!shell.classList.contains('immersive')}
 const exit=btn('Exit immersive',enter)
 exit.hidden=true;exit.className='studio-exit'
 bar.append(artPeriodControls(kind),btn('Immersive view',enter))
 panel.hidden=true
 shell.append(world,dock,panel,exit)
 stage.append(bar,shell,studioLegend(studioData(),shell,kind))
 const textOf=o=>o.name||o.title||p.ethos
 function show(type,o,a,g){
   panel.hidden=false
   panel.replaceChildren(btn('Close ×',()=>panel.hidden=true))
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
     const [,label,symbol,,meaning]=attentionOptions[a.attention]
     panel.append(el('strong',symbol+' '+label),el('p',meaning))
   }
   if(type==='pillar')for(const group of a.groups)row('objective',group,a,group,coast&&!group.direct?attentionOptions[group.attention][2]+'  ':'')
   if(type==='objective'){
     if(coast&&!o.direct){
       const [,label,symbol,,meaning]=attentionOptions[o.attention]
       panel.append(el('strong',symbol+' '+label),el('p',meaning))
     }
     panel.append(el('small',p.period))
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
   if(point)camera(type==='pillar'?1.65:2.55,point.pt[0]/1200+.055,point.pt[1]/800)
   panel.classList.toggle('left',!!point&&point.pt[0]>800)
   show(type,o,a,g)
 }
 function mark(pt,type,o,a,g){
   const i=p.areas.indexOf(a),b=btn('',()=>focus(type,o,a,g))
   controls.push({pt,o})
   b.className='pin '+type
   b.style.left=pt[0]/12+'%';b.style.top=pt[1]/8+'%'
   b.style.setProperty('--ink',a?.color||'#fff')
   b.title=textOf(o)
   if(type==='ethos')b.textContent=kind==='terra'?'✥':'✧'
   if(type==='pillar'){
     b.textContent=labels[i]||i+1
     if(coast&&direct(a)){
       b.textContent+=' '+attentionOptions[a.attention][2]
       b.style.color=assessmentColors[a.attention];b.style.width='4cqw'
     }
   }
   if(type==='objective'){
     if(coast){
       b.textContent=attentionOptions[o.attention][2]
       b.title+=' · '+attentionOptions[o.attention][1]
       b.style.setProperty('--ink',assessmentColors[o.attention])
     }else b.textContent=tree?'◈':['⚑','◆','▲','✦','●'][a.groups.indexOf(o)%5]
   }
   if(type==='action'){
     b.title+=' · '+states[o.state]
     b.style.setProperty('--state',o.state)
     if(!tree&&p.prerequisites[o.id]?.some(l=>l.unresolved)){
       b.classList.add('blocked');b.textContent='!';b.title+=' · Outstanding prerequisite'
     }
   }
   b.setAttribute('aria-label',b.title)
   world.append(b)
 }
 const key=el('div',null,'field-key')
 const terms=coast?attentionOptions.map((option,i)=>[option[2]+' '+option[1],assessmentColors[i]]):tree?[['Bud · planned'],['Leaf · in progress'],['Blossom · completed'],['◈ Objective']]:[['••• Planned'],['– – In progress','#ffbc32'],['━━ Completed'],['! Open prerequisite','#ffbc32'],['━ Dependency','#58bfff']]
 for(const [label,color] of terms){
   const item=el('span',label);item.style.color=color||'#fff';key.append(item)
 }
 stage.insertBefore(key,shell.nextSibling)
 const dispose=wildLandscape(world,kind,p,mark)
 if(world.classList.contains('fallback'))shell.append(el('small','Compatibility view · markers only','compat'))
 dock.append(btn('Plan index',()=>show('index',{name:p.ethos})),btn('−',()=>camera(zoom/1.45)),btn('+',()=>camera(zoom*1.45)),btn('Full view',home))
 if(coast)dock.append(btn('Lantern',()=>camera(3.6,.5,.302)))
 world.onpointerdown=e=>{
   if(e.target.closest('button'))return
   drag=[e.clientX,e.clientY,x,y];world.setPointerCapture(e.pointerId)
   world.style.transition='none'
 }
 world.onpointermove=e=>{
   if(drag)camera(zoom,drag[2]+(drag[0]-e.clientX)/world.offsetWidth/zoom,drag[3]+(drag[1]-e.clientY)/world.offsetHeight/zoom)
 }
 world.onlostpointercapture=()=>{drag=null;world.style.transition=''}
 shell.onkeydown=e=>{if(e.key==='Escape'){if(!panel.hidden)panel.hidden=true;else if(!exit.hidden)enter();else home()}}
 stopStudio=()=>{dispose();shell.remove()}
}
