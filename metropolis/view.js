import {openCity} from './city.js';

const states = ['Planned','In progress','Completed'];
let planFocus=false;
const colors = ['#a9ced6','#f0b268','#ffe0a0'];
const districtColors = ['#4fafbc','#d6a864','#a1b781','#c88a7c','#9b9acc'];

function element(tag,text,className) {
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(className)node.className=className;
  return node;
}

function button(text,handler,className) {
  const node=element('button',text,className);
  node.type='button';
  node.addEventListener('click',handler);
  return node;
}

function count(actions) {
  const totals=[0,0,0];
  for(const action of actions)totals[action.state]++;
  return totals;
}

function countsText(totals) {
  return `${totals[0]} planned · ${totals[1]} in progress · ${totals[2]} completed`;
}

export function mountMetropolis(shell,payload,signal) {
  const world=element('section',null,'metropolis-world');
  world.setAttribute('aria-label','Metropolis');
  const title=element('div',null,'metropolis-title');
  title.append(element('h3','Metropolis'),element('span',payload.period));
  const tools=element('div',null,'metropolis-tools');
  const districtNav=element('nav',null,'metropolis-districts');
  districtNav.setAttribute('aria-label','Metropolis districts');
  const markers=element('div',null,'metropolis-markers');
  const detail=element('section',null,'metropolis-detail');
  detail.setAttribute('aria-label','Metropolis inspector');
  detail.hidden=true;
  const legend=element('div',null,'metropolis-map-key');
  for(let i=0;i<states.length;i++){
    const item=element('span',states[i]);
    item.style.setProperty('--key',colors[i]);
    item.title=states[i];
    legend.append(item);
  }
  const status=element('p','Preparing city…','metropolis-status');
  status.setAttribute('role','status');
  const hint=element('span','Drag to orbit · Pinch or scroll to zoom','metropolis-hint');
  world.append(title,tools,markers,legend,hint,detail,status,districtNav);
  const modeGroup=element('div',null,'metropolis-modes');
  modeGroup.setAttribute('role','group');
  modeGroup.setAttribute('aria-label','Metropolis viewing mode');
  const experience=button('City experience',()=>setMode(false));
  const plan=button('Focus on my plan',()=>setMode(true));
  modeGroup.append(experience,plan);
  world.append(modeGroup);
  const hasObjectives=payload.areas.some(area=>area.groups.length);
  const hasStoreys=payload.areas.some(area=>area.groups.some(group=>group.actions.length));
  legend.hidden=!hasStoreys;
  const caption=element('p',!hasObjectives
    ? 'No objective buildings yet. The city is scenery.'
    : !hasStoreys
      ? 'No action storeys in this period.'
      : 'Objective buildings have coloured bases.',
    'metropolis-caption');
  world.append(caption);
  shell.prepend(world);
  let city, selection, detailInvoker;

  function setMode(enabled, immediate=false){
    planFocus=enabled;
    experience.setAttribute('aria-pressed',String(!enabled));
    plan.setAttribute('aria-pressed',String(enabled));
    world.dataset.view=enabled?'plan':'city';
    city?.setPlanFocus(enabled,immediate);
  }
  setMode(planFocus,true);

  function renderSelection(next,invoke) {
    if(invoke)detailInvoker=invoke;
    selection=next;
    detail.hidden=!next;
    world.classList.toggle('has-inspector',!!next);
    for(const [i,marker] of [...markers.children].entries()){
      marker.setAttribute('aria-pressed',String(next?.area===payload.areas[i]));
    }
    for(const [i,nav] of [...districtNav.children].entries()){
      nav.setAttribute('aria-pressed',String(next?.area===payload.areas[i]));
    }
    if(!next){
      detail.replaceChildren();
      if(invoke===null)detailInvoker?.focus({preventScroll:true});
      return;
    }
    const {area,group,action,ethos,outside}=next;
    detail.scrollTop=0;
    const head=element('div',null,'metropolis-detail-head');
    const eyebrow=element('small',area?.name??(ethos?'Central connection':outside?'Whole-life':'District'));
    const close=button('×',()=>{
      if(action){
        const building=buildingFor(area,group);
        if(building)city.focus(building.district,building);
      }
      renderSelection(null,null);
    },'metropolis-close');
    close.setAttribute('aria-label','Close inspector');
    head.append(eyebrow,close);
    const heading=element('h4',action?.title??group?.name??area?.name??(ethos?'Your ethos':'Outside the districts'));
    heading.tabIndex=-1;
    detail.replaceChildren(head,heading);
    if(ethos){
      detail.append(element('p',payload.ethos));
    }else if(action){
      const state = states[action.state];
      detail.append(element('span',state,'metropolis-state'));
      detail.lastElementChild.style.setProperty('--state',colors[action.state]);
      if(group)detail.append(button('← '+group.name,()=>showGroup(area,group),'metropolis-link'));
      else detail.append(button('← Whole-life actions',()=>showOutside(),'metropolis-link'));
    }else if(outside||group){
      const actions=group?.actions??payload.outside;
      detail.append(element('p',countsText(count(actions))));
      if(group)detail.append(button('← '+area.name,()=>showDistrict(area),'metropolis-link'));
      const list=element('ul',null,'metropolis-records');
      const sorted=[...actions].sort((a,b)=>b.state-a.state);
      for(const item of sorted){
        const row=element('li');
        const record=button('',()=>showAction(area,group,item));
        const badge=element('small',states[item.state],'metropolis-state');
        badge.style.setProperty('--state',colors[item.state]);
        record.append(badge,element('span',item.title));
        row.append(record);
        list.append(row);
      }
      if(actions.length)detail.append(list);
      else detail.append(element('p','No recorded actions in this period.'));
    }else if(area){
      const totals=[0,0,0];
      for(const item of area.groups)count(item.actions).forEach((n,i)=>{totals[i]+=n;});
      detail.append(element('p',countsText(totals)));
      const list=element('ul',null,'metropolis-records');
      for(const item of area.groups){
        const row=element('li');
        const objective=button('',()=>showGroup(area,item));
        objective.append(element('span',item.name),element('small',countsText(count(item.actions))));
        row.append(objective);
        list.append(row);
      }
      if(area.groups.length)detail.append(list);
      else detail.append(element('p','No objectives in this district.'));
    }
    heading.focus({preventScroll:true});
  }

  function buildingFor(area,group) {
    return city?.buildings.find(item=>item.district.id===area?.id&&item.group===group);
  }
  function showDistrict(area,invoke) {
    renderSelection({area},invoke);
    const district=city?.districts.find(item=>item.id===area.id);
    if(district)city.focus(district);
  }
  function showGroup(area,group) {
    renderSelection({area,group});
    const building=buildingFor(area,group);
    if(building)city.focus(building.district,building);
  }
  function showAction(area,group,action) {
    renderSelection({area,group,action});
    const building=buildingFor(area,group);
    if(building)city.focus(building.district,building,building.storeys.find(item=>item.action===action));
  }
  function showEthos(invoke) {
    renderSelection({ethos:true},invoke);
    city?.focus(null);
  }
  function showOutside(invoke) {
    city?.overview();
    renderSelection({outside:true},invoke);
  }
  tools.append(button('City view',()=>{
    renderSelection(null);
    city?.overview();
  }),button('Ethos',event=>showEthos(event.currentTarget)));
  if(payload.outside.length)tools.append(button('Whole-life',event=>showOutside(event.currentTarget)));
  payload.areas.forEach((area,index)=>{
    const activate=event=>showDistrict(area,event.currentTarget);
    const marker=button(area.name,activate,'metropolis-marker');
    marker.style.setProperty('--district',districtColors[index%districtColors.length]);
    marker.title=area.name;
    marker.hidden=true;
    markers.append(marker);
    const chip=button(area.name,activate);
    chip.style.setProperty('--district',districtColors[index%districtColors.length]);
    districtNav.append(chip);
  });
  if(!payload.areas.length)districtNav.hidden=true;

  const events={
    positions(points,focused){
      for(const [i,marker] of [...markers.children].entries()){
        const p=points[i];
        marker.hidden=!p?.visible||focused!==null||i>=5;
        if(!marker.hidden){
          marker.style.left=p.x+'%';
          marker.style.top=p.y+'%';
        }
      }
    },
    pick(building,storey){
      const area=payload.areas[building.district.index];
      if(storey&&selection?.group===building.group)showAction(area,building.group,storey.action);
      else showGroup(area,building.group);
    },
    ethos:showEthos,
    contextLost(){
      if(signal.aborted)return;
      status.textContent='3D view interrupted. District and action records are still available.';
      status.hidden=false;
    },
    contextRestored(){status.hidden=true;},
  };
  openCity(world,payload,events,signal).then(result=>{
    if(signal.aborted||!result)return;
    city=result;
    setMode(planFocus,true);
    status.hidden=true;
    world.dataset.ready='true';
  }).catch(error=>{
    if(signal.aborted)return;
    status.textContent='The 3D city could not open. Use the district buttons to inspect your records.';
    console.warn('Metropolis renderer:',error);
  });
}
