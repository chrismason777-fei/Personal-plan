'use strict';
let collectionMode=null;
const collection=[
 ['genesis','Genesis','Explore how your objectives shape a fractal.','Objective count sets the fractal power in steps of ten, up to thirty. Coloured sectors reflect the mix of execution states, with polish from completions. Drag to rotate.'],
 ['mosaic','Kintsugi','Read your attention across a field of joined fragments.','Each region belongs to a pillar. Look for attention in the shading and open the labels for review signals.'],
 ['landscape','Your life landscape','See assessments and activity around your ethos.','The terrain is scenery. Each place carries its current assessment and period totals. Additional areas appear below.'],
 ['cathedral','Cathedral','See your assessments in a rose window.','Light in the petals follows attention. Larger centres show completions and dots mark work underway.'],
 ['bloom','Arbor · botanical study','Follow attention along the branches of the original Arbor.','This earlier study uses attention to shade branches. Select a label for activity and review signals.'],
 ['tide','Tide','Read the rhythms of attention and activity.','Wave amplitude follows attention. Completed work adds rings and work underway adds dots.'],
 ['eclipse','Eclipse','Trace total activity along each pillar’s orbit.','Arc length responds to total activity with a minimum visible arc. Read each label for the exact breakdown.'],
 ['helix','Helix','Find active work along a coloured spiral.','Intensity follows attention. Rings include one base ring plus work underway and completions, up to five.']
];
function renderCollection(){
 studioStop();
 const panel=$('galleryPanel');panel.replaceChildren();
 const item=collection.find(x=>x[0]===collectionMode);
 if(!item){
  const room=el('div',null,'salon'),grid=el('div',null,'salon-grid');
  room.append(el('small','PERSONAL PLAN    /    COLLECTION'),el('h2','Gallery'),el('p','Eight earlier works. Choose one to see it with your plan.'),grid);
  for(const [id,name,description] of collection){
   const card=btn('',()=>{collectionMode=id;renderCollection();panel.scrollIntoView({block:'start'})});
   card.dataset.work=id;
   const image=new Image();image.alt='';image.src='exhibit/'+id+'.jpg';
   card.append(image,el('strong',name),el('span',description));grid.append(card);
  }
  panel.append(room);return;
 }
 const [id,name,,reading]=item;
 const stage=el('div',null,'graphical-stage');
 const back=btn('← Gallery',()=>{collectionMode=null;renderCollection();panel.querySelector('[data-work="'+id+'"]').focus()});
 const guide=disclosure('How to read this work');guide.append(el('p',reading),artLegend());
 panel.append(back,guide,stage);
 if(id==='genesis'){renderGenesis(stage);return}
 renderArtBalance(id);
 stage.append(...$(id+'Panel').childNodes);
 stage.querySelector('h2').textContent=name;
 const scene=stage.querySelector('.art-scene,.generative-scene');
 const frame=el('div',null,'salon-frame');
 scene.before(frame);frame.append(scene);
 const enter=btn('Immersive view',()=>{frame.classList.add('salon-full');exit.hidden=false;exit.focus()});
 const exit=btn('Exit immersive',()=>{frame.classList.remove('salon-full');exit.hidden=true;enter.focus()});
 exit.hidden=true;frame.append(exit);
 frame.onkeydown=e=>{if(e.key==='Escape'&&!exit.hidden)exit.click()};
 stage.querySelector('.art-period').append(enter);
}
