// Schema-1 copies only. Never opens production storage. Unknown fields/history retained.
import {empty,clone,uid,validate,find,colors} from './model.js';
import {validatePlanningJSON} from './schema1-validation.js';
export function fromProduction(source){
 validatePlanningJSON(source);
 if(source?.schemaVersion!==1||!source.documentId||!Array.isArray(source.nodes)||!Number.isSafeInteger(source.revision))throw Error('Choose an Action Plan schema-1 JSON backup.');
 const d=empty(),nodes=[],ids=new Set();const walk=ns=>{for(const n of ns){if(!n.id||ids.has(n.id)||!n.title?.trim()||!Array.isArray(n.children))throw Error('Invalid record or duplicate identifier in the backup.');ids.add(n.id);nodes.push(n);walk(n.children)}};walk(source.nodes);
 const actionNodes=nodes.filter(n=>['action','sub-action'].includes(n.type));const visiting=new Set(),done=new Set();function visit(n){if(visiting.has(n.id))throw Error('Circular prerequisites in the backup.');if(done.has(n.id))return;visiting.add(n.id);for(const id of n.dependencies||[]){const target=nodes.find(n=>n.id===id);if(!target)throw Error('A prerequisite record is missing.');visit(target)}visiting.delete(n.id);done.add(n.id)}nodes.forEach(visit);
 d.sourceDocument=clone(source);d.plan.ethos=nodes.find(n=>n.type==='ethos')?.title||'';
 d.plan.originalIntentions=Object.values(source.weeks||{}).flatMap(w=>w.entries.filter(e=>e.baseline&&!e.carriedFrom).map(e=>e.id));d.plan.carryForwardHistory=Object.entries(source.weeks||{}).flatMap(([week,w])=>w.entries.filter(e=>e.carriedFrom||e.carriedTo).map(e=>({week,...clone(e)})));
 const descend=(n,parentId=null)=>{const result=[];for(const x of n.children){if(!['action','sub-action'].includes(x.type))throw Error('This backup has a hierarchy that needs the structured editor. It has not been imported.');const dependencies=x.dependencies||[];if(dependencies.some(id=>!actionNodes.some(a=>a.id===id)))throw Error('This backup has prerequisites involving non-action records. Keep it in the structured editor for now.');result.push({...clone(x),title:x.title,state:x.status==='completed'?2:x.status==='in progress'?1:0,children:[],dependsOn:clone(dependencies),...(parentId?{parentId}:{})});result.push(...descend(x,x.id))}return result};
 for(const a of nodes.filter(n=>n.type==='pillar')){
 const groups=[];for(const g of a.children){if(g.type==='objective')groups.push({...clone(g),name:g.title,actions:descend(g),children:[]});else if(!['action','sub-action'].includes(g.type))throw Error('This foundation contains an unsupported structure. Use the structured editor; no copy was imported.');}
 const direct=a.children.filter(x=>['action','sub-action'].includes(x.type));if(direct.length)groups.push({id:uid(),name:'Direct foundation actions',projectionOnly:true,actions:descend({children:direct})});
 d.plan.areas.push({...clone(a),name:a.title,color:a.color||colors[d.plan.areas.length%colors.length],description:a.notes||'',groups,children:[]});
 }
 d.importProjection=clone(d.plan);validate(d);return d;
}
export function toProduction(d){
 validate(d);if(d.sourceDocument&&JSON.stringify(d.plan)===JSON.stringify(d.importProjection))return clone(d.sourceDocument);
 const original=d.sourceDocument?clone(d.sourceDocument):{schemaVersion:1,documentId:d.documentId||'sandbox-copy',title:'My personal plan',revision:1,updatedAt:d.updatedAt||'2026-12-18T00:00:00Z',nodes:[],weeks:{}};
 const all=[];const walk=ns=>ns.forEach(n=>{all.push(n);walk(n.children)});walk(original.nodes);const old=new Map(all.map(n=>[n.id,n]));
 const makeAction=(x,g)=>{const base=clone(old.get(x.id)||{id:x.id,type:x.parentId?'sub-action':'action',notes:''});base.title=x.title;base.dependencies=clone(x.dependsOn||[]);base.children=g.actions.filter(y=>y.parentId===x.id).map(y=>makeAction(y,g));if(!old.has(x.id)||x.state!==(old.get(x.id)?.status==='completed'?2:old.get(x.id)?.status==='in progress'?1:0))base.status=['not started','in progress','completed'][x.state];return base};
 const foundations=d.plan.areas.map(a=>{const base=clone(old.get(a.id)||{id:a.id,type:'pillar',attentionStatus:'not assessed',alignmentReviews:[]});base.title=a.name;base.notes=a.description??base.notes??'';if(a.color)base.color=a.color;base.children=a.groups.flatMap(g=>{if(g.projectionOnly)return g.actions.filter(x=>!x.parentId).map(x=>makeAction(x,g));const obj=clone(old.get(g.id)||{id:g.id,type:'objective',attentionStatus:'not assessed',alignmentReviews:[]});obj.title=g.name;obj.children=g.actions.filter(x=>!x.parentId).map(x=>makeAction(x,g));return [obj]});return base});
 const oldEthos=all.find(n=>n.type==='ethos'),ethos=oldEthos?clone(oldEthos):null;
 // Preserve non-foundation whole-life branches. Existing hierarchy has one ethos; reject ambiguous structures on import separately.
 const strip=ns=>ns.filter(n=>n.type!=='pillar').map(n=>({...n,children:strip(n.children)}));original.nodes=strip(original.nodes);
 const existingEthos=(()=>{let found;const visit=ns=>ns.forEach(n=>{if(n.type==='ethos')found=n;visit(n.children)});visit(original.nodes);return found})();
 if(existingEthos){existingEthos.title=d.plan.ethos||existingEthos.title;existingEthos.children.push(...foundations)}else if(d.plan.ethos)original.nodes.push({id:uid(),type:'ethos',title:d.plan.ethos,children:foundations});else original.nodes.push(...foundations);
 original.revision++;original.updatedAt=d.updatedAt||original.updatedAt;return original;
}
// Uses the unchanged reporting model: unscheduled intentions do not become weekly activity.
export function explorationSnapshot(d){return toProduction(d)}
