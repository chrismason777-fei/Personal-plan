// Prototype domain operations. No renderer, DOM, IndexedDB or production storage dependency.
export const names=['Health','Relationships','Learning','Creativity','Community'];
export const colors=['#71d9eb','#b49ce7','#efbd7d','#88dfbc','#eaa9c7'];
export const states=['Planned','In progress','Completed'];
export const clone=x=>structuredClone(x);
export const uid=()=>globalThis.crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
export function seed(){return {plan:{ethos:'A fulfilling, balanced and sustainable life',period:{kind:'all',label:'All fictional commitments'},originalIntentions:['action-0','action-1','action-2','action-3','action-4'],carryForwardHistory:[],areas:names.map((name,i)=>({id:'pillar-'+i,name,color:colors[i],attentionStatus:'not assessed',alignmentReviews:[],groups:[{id:'objective-'+i,name:['Enjoy time outdoors','Make time together','Learn something new','Develop a creative practice','Contribute locally'][i],attentionStatus:'not assessed',alignmentReviews:[],actions:[{id:'action-'+i,title:['Choose a walking route','Arrange a shared meal','Choose a short course','Collect ideas','Find a local group'][i],state:i%3,children:[],dependsOn:[]}]}]}))},thoughts:[]}}
export function find(doc,id){for(const a of doc.plan.areas){if(a.id===id)return {a};for(const g of a.groups){if(g.id===id)return {a,g};const x=g.actions.find(x=>x.id===id);if(x)return {a,g,x}}}const thought=doc.thoughts.find(t=>t.id===id);return thought?{thought}:null}
export function allActions(doc){return doc.plan.areas.flatMap(a=>a.groups.flatMap(g=>g.actions))}
export function validate(doc){
 if(!doc?.plan?.areas||!Array.isArray(doc.thoughts))throw Error('Invalid prototype document');
 const ids=new Set(),take=id=>{if(typeof id!=='string'||!id||ids.has(id))throw Error('Duplicate or missing stable identifier');ids.add(id)},actions=[];
 for(const a of doc.plan.areas){take(a.id);if(!a.name?.trim())throw Error('What matters to you? Give it a name.');if(a.color&&!/^#[0-9a-f]{6}$/i.test(a.color))throw Error('Choose a valid colour.');for(const g of a.groups){take(g.id);if(!g.name.trim())throw Error('Give the intention a name.');const titles=new Set();for(const x of g.actions){take(x.id);if(!x.title.trim())throw Error('Give the action a name.');const t=x.title.trim().toLowerCase();if(titles.has(t))throw Error('Possible duplicate action. Revise or select the existing record.');titles.add(t);if(![0,1,2].includes(x.state))throw Error('An action must have exactly one execution state.');actions.push(x)}
  for(const x of g.actions)if(x.parentId){let at=x,seen=new Set([x.id]);while(at.parentId){const parent=g.actions.find(y=>y.id===at.parentId);if(!parent)throw Error('A sub-action needs a parent in the same objective.');if(seen.has(parent.id))throw Error('This hierarchy would create a circle.');seen.add(parent.id);at=parent}}
 }}
 const map=new Map(actions.map(x=>[x.id,x])),visiting=new Set(),done=new Set();
 function visit(id){if(visiting.has(id))throw Error('This dependency would create a circle.');if(done.has(id))return;const x=map.get(id);if(!x)throw Error('The prerequisite record does not exist.');visiting.add(id);const unique=new Set();for(const dep of x.dependsOn||[]){if(unique.has(dep))throw Error('Duplicate dependency');unique.add(dep);visit(dep)}visiting.delete(id);done.add(id)}
 for(const x of actions)visit(x.id);
 for(const t of doc.thoughts){take(t.id);if(!t.text.trim())throw Error('Give the thought some words.')}
 return true;
}
export function diff(before,after){const rows=[];
 if(before.plan.ethos!==after.plan.ethos)rows.push({id:'ethos',text:'Revise your ethos'});
 for(const a of after.plan.areas){const old=find(before,a.id)?.a;if(!old)rows.push({id:a.id,text:'Create foundation · '+a.name});else if(old.name!==a.name||old.description!==a.description||old.color!==a.color)rows.push({id:a.id,text:'Revise foundation · '+a.name});}
 for(const a of before.plan.areas)if(!find(after,a.id))rows.push({id:a.id,text:'Remove foundation · '+a.name});
 if(before.plan.areas.filter(a=>find(after,a.id)).map(a=>a.id).join()!==after.plan.areas.filter(a=>find(before,a.id)).map(a=>a.id).join())rows.push({id:'foundation-order',text:'Reorder foundations · equal standing unchanged'});

 for(const a of after.plan.areas)for(const g of a.groups){const old=find(before,g.id);if(!old)rows.push({id:g.id,text:'Create intention · '+g.name});else if(old.g.name!==g.name||old.a.id!==a.id)rows.push({id:g.id,text:'Revise intention · '+g.name});for(const x of g.actions){const was=find(before,x.id)?.x;if(!was)rows.push({id:x.id,text:'Add '+(x.parentId?'sub-action':'action')+' · '+x.title});else {if(was.title!==x.title)rows.push({id:x.id,text:'Revise · '+x.title});if(was.state!==x.state)rows.push({id:x.id,text:x.title+' · '+states[was.state]+' → '+states[x.state]});if(was.parentId!==x.parentId||find(before,x.id)?.g.id!==g.id)rows.push({id:x.id,text:'Associate · '+x.title+' → '+g.name})}for(const dep of x.dependsOn||[])if(!was?.dependsOn?.includes(dep))rows.push({id:x.id,text:find(after,dep).x.title+' → before → '+x.title});for(const dep of was?.dependsOn||[])if(!x.dependsOn?.includes(dep))rows.push({id:x.id,text:'Remove prerequisite · '+(find(before,dep)?.x.title||dep)+' → '+x.title})}}
 for(const x of allActions(before))if(!find(after,x.id))rows.push({id:x.id,text:'Remove · '+x.title});
 for(const t of before.thoughts)if(!find(after,t.id))rows.push({id:t.id,text:'Resolve thought · '+t.text});else if(find(after,t.id).thought.text!==t.text)rows.push({id:t.id,text:'Revise thought · '+find(after,t.id).thought.text});
 return rows;
}
export class CaptureStore{
 constructor(persistence,initial=empty){this.io=persistence;this.listeners=new Set();this.undoStack=[];this.doc=this.io.load('confirmed')||initial();validate(this.doc);this.draft=this.io.load('draft')||null;if(this.draft){try{validate(this.draft)}catch{this.draft=null}}this.meta={reason:'open',ids:[]}}
 get current(){return this.draft||this.doc}
 subscribe(fn){this.listeners.add(fn);return()=>this.listeners.delete(fn)}
 emit(reason,ids=[]){this.meta={reason,ids};for(const fn of this.listeners)fn(this.current,this.meta)}
 propose(fn,ids=[]){const next=clone(this.current);fn(next);validate(next);this.io.save('draft',next);this.draft=next;this.emit('proposal',ids)}
 confirm(){if(!this.draft)throw Error('There are no proposed changes.');validate(this.draft);const next=clone(this.draft),before=clone(this.doc);delete next.captureSources;next.updatedAt=new Date().toISOString();this.io.save('confirmed',next);this.undoStack.push(before);this.doc=next;this.draft=null;this.io.remove('draft');this.emit('confirm')}
 cancel(){this.io.remove('draft');this.draft=null;this.emit('cancel')}
 undo(){if(this.draft)throw Error('Confirm or cancel the current proposal first.');if(!this.undoStack.length)throw Error('Nothing to undo in this session.');const previous=clone(this.undoStack.at(-1));validate(previous);this.io.save('confirmed',previous);this.undoStack.pop();this.doc=previous;this.emit('undo')}
 capture(text){if(this.draft)throw Error('Finish the current proposal before capturing another thought.');const next=clone(this.doc),thought={id:uid(),text:text.trim(),createdAt:new Date().toISOString()};if(!thought.text)return;next.thoughts.push(thought);validate(next);this.io.save('confirmed',next);this.undoStack.push(clone(this.doc));this.doc=next;this.emit('thought',[thought.id]);return thought.id}
 objective(areaId,title,thoughtIds=[]){const id=uid();this.propose(d=>{const a=find(d,areaId)?.a;if(!a)throw Error('Select a life pillar.');if(d.plan.areas.some(a=>a.groups.some(g=>g.name.toLowerCase()===title.trim().toLowerCase())))throw Error('A matching intention exists. Select it or revise the wording.');a.groups.push({id,name:title.trim(),attentionStatus:'not assessed',alignmentReviews:[],actions:[]});d.captureSources??={};d.captureSources[id]=thoughtIds;d.thoughts=d.thoughts.filter(t=>!thoughtIds.includes(t.id))},[id]);return id}
 actions(objectiveId,titles,thoughtIds=[],parentId=null){const ids=titles.map(()=>uid());this.propose(d=>{const f=find(d,objectiveId);if(!f?.g)throw Error('Choose an objective.');titles.forEach((title,i)=>f.g.actions.push({id:ids[i],title:title.trim(),state:0,children:[],dependsOn:[],...(parentId?{parentId}:{})}));d.captureSources??={};ids.forEach((id,i)=>d.captureSources[id]=thoughtIds[i]?[thoughtIds[i]]:[]);d.thoughts=d.thoughts.filter(t=>!thoughtIds.includes(t.id))},ids);return ids}
 state(id,state){this.propose(d=>{const x=find(d,id)?.x;if(!x)throw Error('Select an action.');x.state=state},[id])}
 rename(id,title){this.propose(d=>{const f=find(d,id);if(f?.thought)f.thought.text=title.trim();else if(f?.x)f.x.title=title.trim();else if(f?.g)f.g.name=title.trim();else if(f?.a)f.a.name=title.trim();else throw Error('Choose a record.')},[id])}
 dismiss(id){this.propose(d=>{d.thoughts=d.thoughts.filter(t=>t.id!==id)},[id])}
 removeAction(id){this.propose(d=>{const f=find(d,id);if(!f?.x)return;const removed=new Set([id]);let prev=0;while(removed.size!==prev){prev=removed.size;for(const x of f.g.actions)if(removed.has(x.parentId))removed.add(x.id)}if(allActions(d).some(x=>!removed.has(x.id)&&x.dependsOn?.some(dep=>removed.has(dep))))throw Error('Remove related dependencies before removing this action.');f.g.actions=f.g.actions.filter(x=>!removed.has(x.id))},[id])}
 dependency(before,after,remove=false){this.propose(d=>{if(before===after)throw Error('An action cannot depend on itself.');if(!find(d,before)?.x||!find(d,after)?.x)throw Error('Choose two action records.');const target=find(d,after).x;target.dependsOn??=[];target.dependsOn=target.dependsOn.filter(id=>id!==before);if(!remove)target.dependsOn.push(before)},[before,after])}
 associate(id,objectiveId,parentId=null){this.propose(d=>{const f=find(d,id),to=find(d,objectiveId);if(!f?.x||!to?.g)throw Error('Choose an action and an objective.');if(parentId&&!to.g.actions.some(x=>x.id===parentId))throw Error('Choose a parent action in this objective.');if(f.g.id!==to.g.id&&f.g.actions.some(x=>x.parentId===id))throw Error('Move the sub-actions first or keep this branch together.');f.g.actions=f.g.actions.filter(x=>x.id!==id);const moved={...f.x};if(parentId)moved.parentId=parentId;else delete moved.parentId;to.g.actions.push(moved)},[id,objectiveId])}
 foundation(name,color=colors[0],description=''){const id=uid();this.propose(d=>{if(d.plan.areas.some(a=>a.name.toLowerCase()===name.trim().toLowerCase()))throw Error('A foundation with this name already exists.');d.plan.areas.push({id,name:name.trim(),color,description,attentionStatus:'not assessed',alignmentReviews:[],groups:[]})},[id]);return id}
 foundationDetails(id,fields){this.propose(d=>{const a=find(d,id)?.a;if(!a)throw Error('Select a foundation.');for(const key of ['name','description','color'])if(fields[key]!=null)a[key]=fields[key].trim()},[id])}
 ethos(text){if(!text.trim())throw Error('Write a direction, or choose Not now.');this.propose(d=>{d.plan.ethos=text.trim()},['ethos'])}
 reorder(id,offset){this.propose(d=>{const a=d.plan.areas,i=a.findIndex(x=>x.id===id),to=Math.max(0,Math.min(a.length-1,i+offset));if(i<0)throw Error('Select a foundation.');a.splice(to,0,a.splice(i,1)[0])},[id])}
 moveObjective(id,areaId){this.propose(d=>{const f=find(d,id),to=d.plan.areas.find(a=>a.id===areaId);if(!f?.g||f.x||!to)throw Error('Choose an intention and a foundation.');f.a.groups=f.a.groups.filter(g=>g.id!==id);to.groups.push(f.g)},[id,areaId])}
 deleteFoundation(id,{reassignTo=null,deleteRecords=false}={}){this.propose(d=>{
 const a=d.plan.areas.find(a=>a.id===id);if(!a)throw Error('Select a foundation.');
 if(hasFoundationHistory(d,id))throw Error('This foundation has historical information. It is retained until a historical deletion policy is approved. You can move its current intentions individually.');
 if(a.groups.length){if(reassignTo){const to=d.plan.areas.find(b=>b.id===reassignTo&&b.id!==id);if(!to)throw Error('Choose another foundation.');to.groups.push(...a.groups)}else if(deleteRecords){const ids=new Set(a.groups.flatMap(g=>g.actions.map(x=>x.id)));if(allActions(d).some(x=>!ids.has(x.id)&&x.dependsOn?.some(dep=>ids.has(dep))))throw Error('Other records depend on these actions. Reassign instead.')}else throw Error('Reassign the intentions or explicitly choose to delete associated records.');}
 d.plan.areas=d.plan.areas.filter(a=>a.id!==id);
 },[id,reassignTo].filter(Boolean))}
 reject(id){if(!this.draft)return;const next=clone(this.draft),before=find(this.doc,id),after=find(next,id),restore=new Set();
 const restoreSources=recordId=>{for(const source of next.captureSources?.[recordId]||[])restore.add(source);if(next.captureSources)delete next.captureSources[recordId]};
 if(id==='ethos'){next.plan.ethos=this.doc.plan.ethos}
 else if(id==='foundation-order'){const order=this.doc.plan.areas.map(a=>a.id);next.plan.areas.sort((a,b)=>(order.includes(a.id)?order.indexOf(a.id):999)-(order.includes(b.id)?order.indexOf(b.id):999))}
 else if((before?.a&&!before.g)||(after?.a&&!after.g)){
  if(!before){if(after.a.groups.length)throw Error('Reject the new intentions first, or cancel the complete proposal.');next.plan.areas=next.plan.areas.filter(a=>a.id!==id)}
  else {const original=clone(before.a),groupIds=new Set(original.groups.map(g=>g.id));for(const a of next.plan.areas)a.groups=a.groups.filter(g=>!groupIds.has(g.id));const idx=next.plan.areas.findIndex(a=>a.id===id);if(idx>=0)next.plan.areas[idx]=original;else next.plan.areas.splice(this.doc.plan.areas.findIndex(a=>a.id===id),0,original)}
 }
 else if(before?.thought){if(after?.thought)after.thought.text=before.thought.text;else next.thoughts.push(clone(before.thought))}
 else if(before?.x){if(after?.x){const group=after.g;group.actions=group.actions.filter(x=>x.id!==id)}const originalGroup=find(next,before.g.id)?.g;if(!originalGroup)throw Error('Restore the parent intention first.');originalGroup.actions.splice(before.g.actions.findIndex(x=>x.id===id),0,clone(before.x))}
 else if(!before&&after?.x){const removed=new Set([id]);let oldSize=0;while(removed.size!==oldSize){oldSize=removed.size;for(const x of after.g.actions)if(removed.has(x.parentId))removed.add(x.id)}after.g.actions=after.g.actions.filter(x=>!removed.has(x.id));for(const x of allActions(next))x.dependsOn=x.dependsOn.filter(dep=>!removed.has(dep));for(const record of removed)restoreSources(record)}
 else if(!before&&after?.g){for(const x of after.g.actions)restoreSources(x.id);restoreSources(id);const removed=new Set(after.g.actions.map(x=>x.id));after.a.groups=after.a.groups.filter(g=>g.id!==id);for(const x of allActions(next))x.dependsOn=x.dependsOn.filter(dep=>!removed.has(dep))}
 else if(before?.g&&after?.g){const group=after.g;group.name=before.g.name;if(before.a.id!==after.a.id){after.a.groups=after.a.groups.filter(g=>g.id!==id);const target=find(next,before.a.id)?.a;if(!target)throw Error('Restore the original foundation first.');target.groups.splice(before.a.groups.findIndex(g=>g.id===id),0,group)}}else throw Error('Cancel the proposal to restore this change.');
 for(const source of restore){const thought=this.doc.thoughts.find(t=>t.id===source);if(thought&&!next.thoughts.some(t=>t.id===source))next.thoughts.push(clone(thought))}
 next.thoughts.sort((a,b)=>this.doc.thoughts.findIndex(t=>t.id===a.id)-this.doc.thoughts.findIndex(t=>t.id===b.id));validate(next);this.io.save('draft',next);this.draft=next;this.emit('proposal',[id])}

}
export function browserPersistence(storage,namespace='action-plan-graphical-capture-v105-personal'){
 return {load(k){const s=storage.getItem(namespace+'-'+k);return s?JSON.parse(s):null},save(k,v){storage.setItem(namespace+'-'+k,JSON.stringify(v))},remove(k){storage.removeItem(namespace+'-'+k)}};
}

export function empty(){return {documentId:uid(),updatedAt:new Date().toISOString(),plan:{ethos:'',period:{kind:'all',label:'All confirmed intentions'},originalIntentions:[],carryForwardHistory:[],areas:[]},thoughts:[]}}
export function colorFor(a,i=0){return a.color||colors[i%colors.length]}
export function hasFoundationHistory(doc,id){const a=find(doc,id)?.a;if(!a)return false;const ids=new Set([id,...a.groups.flatMap(g=>[g.id,...g.actions.map(x=>x.id)])]);const baseline=doc.plan.originalIntentions||[],history=doc.plan.carryForwardHistory||[];return baseline.some(x=>ids.has(typeof x==='string'?x:x.id))||history.some(x=>JSON.stringify(x).includes(id)||[...ids].some(k=>JSON.stringify(x).includes(k)))||[a,...a.groups].some(x=>x.alignmentReviews?.length||x.attentionStatus&&x.attentionStatus!=='not assessed')||Object.values(doc.sourceDocument?.weeks||{}).some(w=>w.entries.some(e=>e.pillarId===id||ids.has(e.id)));}
