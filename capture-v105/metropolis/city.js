import {construction} from './construction.js';
import * as T from './engine.js';
import {basin, detailMaterial, twilight} from './atmosphere.js';

const PI = Math.PI;
const softwareReview=new URLSearchParams(location.search).has('review');
const palette = ['#4fafbc', '#d6a864', '#a1b781', '#c88a7c', '#9b9acc'];
const slate = '#39444b';
const bronze = '#88654b';
const steel = '#739199';
const scaffold = '#dd9b4d';

function random(seed) {
  let value = seed >>> 0;
  return () => ((value = (Math.imul(1664525, value) + 1013904223) >>> 0) / 4294967296);
}

function hash(text) {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.codePointAt(0), 16777619);
  return value >>> 0;
}

function chamfer(width, depth, corner) {
  const x = width / 2, z = depth / 2, c = Math.min(corner, x / 2, z / 2);
  return new T.Shape([
    [-x+c,-z],[x-c,-z],[x,-z+c],[x,z-c],
    [x-c,z],[-x+c,z],[-x,z-c],[-x,-z+c],
  ].map(([a,b]) => new T.Vector2(a,b)));
}

function architecture() {
  const bevel = new T.ExtrudeGeometry(chamfer(1, 1, .14), {
    depth: .92, bevelEnabled: true, bevelSize: .035, bevelThickness: .04, bevelSegments: 1,
  });
  bevel.rotateX(-PI / 2);
  bevel.translate(0, -.46, 0);
  const archShape = new T.Shape();
  archShape.moveTo(-.5, -.5);
  archShape.lineTo(.5, -.5);
  archShape.lineTo(.5, .02);
  archShape.absarc(0, .02, .5, 0, PI, false);
  archShape.closePath();
  const arch = new T.ExtrudeGeometry(archShape, {
    depth: .2, bevelEnabled: true, bevelThickness: .025, bevelSize: .025, bevelSegments: 1, curveSegments: 7,
  });
  arch.translate(0, 0, -.10);
  const spill=new T.PlaneGeometry(1,1);
  spill.rotateX(-PI/2);
  const gableShape=new T.Shape([
    new T.Vector2(-.5,-.5),new T.Vector2(.5,-.5),new T.Vector2(0,.5),
  ]);
  const gable=new T.ExtrudeGeometry(gableShape,{depth:1,bevelEnabled:false});
  gable.translate(0,0,-.5);
  return {plane:new T.PlaneGeometry(1,1),gable,spill,box: new T.BoxGeometry(1,1,1), bevel, arch, trunk: new T.CylinderGeometry(.67,1,1,7)};
}

// Shared by the main render and the water's reflection pass.
function planMaterial(material, emphasis, treatment) {
  const compile=material.onBeforeCompile;
  const cacheKey=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>cacheKey+':'+treatment;
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.uniforms.planEmphasis=emphasis;
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
      '#include <common>\nuniform float planEmphasis;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      ${treatment==='context'?`
        float luma=dot(outgoingLight,vec3(.2126,.7152,.0722));
        vec3 subdued=vec3(.53,.71,.96)*(.015+min(luma,.59)*.39);
        outgoingLight=mix(outgoingLight,subdued,planEmphasis*.94);
      `:`
        outgoingLight*=1.+planEmphasis*.15;
      `}
      #include <opaque_fragment>
    `);
  };
}

function batches(scene, meshes, geometries, library, maps, emphasis, materialCache=null) {
  const definitions = {
    bough:{map:maps.bough,side:T.DoubleSide,alphaTest:.42,roughness:.91},iron:{map:maps.iron,transparent:true,alphaTest:.04,side:T.DoubleSide},roof:{roughness:.54,metalness:.22},stone: {roughness:.87}, metal: {roughness:.44,metalness:.68},
    glass: {roughness:.19,metalness:.39}, lamp: {roughness:.54,emissive:'#ffac58',emissiveIntensity:1.06},
    road: {roughness:.94}, paving:{roughness:.80}, quay:{roughness:.76},
  };
  const opaque = new Map(), matrix = new T.Matrix4(), item = new T.Object3D();
  const lots=new Map();
  const hidden=new Set();
  const collapsed=new T.Matrix4().makeScale(1e-6,1e-6,1e-6);
  let owner=null;
  function add(g, mat, ink, x, y, z, sx, sy, sz, yaw=0, roll=0) {
    const context=mat==='context'||mat==='bough'||g.startsWith('tree');
    const key = g+':'+mat+(owner?':plan':'');
    if (!opaque.has(key)) opaque.set(key, {g,mat,list:[],context,plan:!!owner});
    item.position.set(x,y,z);
    item.rotation.set(0,yaw,roll,'YXZ');
    item.scale.set(sx,sy,sz);
    item.updateMatrix();
    opaque.get(key).list.push([item.matrix.clone(),ink,owner]);
  }
  function finish() {
    for (const {g,mat,list,context,plan} of opaque.values()) {
      const native=library.materials[g];
      const basis=native?.name||mat;
      const kind=mat==='context'&&basis==='interior'?'contextInterior':basis;
      const materialKey=g+':'+mat+':'+context+':'+plan;
      let material=materialCache?.get(materialKey);
      if(!material){
      material=mat==='spill'?new T.ShaderMaterial({
        transparent:true,depthWrite:false,blending:T.AdditiveBlending,
        vertexShader:`varying vec2 glowUV;
          void main(){glowUV=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec2 glowUV;
          void main(){
            float r=length(glowUV-.5)*2.;
            float light=pow(max(0.,1.-r),2.8);
            gl_FragColor=vec4(.46,.235,.087,light*.52);
          }`,
      }):native?.clone()||new T.MeshStandardMaterial(definitions[mat]);
      if(kind==='contextInterior'){
        material.emissive.set('#ffae69');
        material.emissiveIntensity=.46;
        material.color.set('#627782');
      }
      if(kind==='bough'){
        material.emissiveMap=maps.bough;
        material.emissive.set('#99816c');
        material.emissiveIntensity=.78;
      }
      detailMaterial(material,kind,maps);
      if(context||plan)planMaterial(material,emphasis,context?'context':'plan');
      materialCache?.set(materialKey,material);
      }
      const mesh = new T.InstancedMesh(geometries[g], material, list.length);
      const color = new T.Color();
      list.forEach(([transform,ink,owner],i)=>{
        mesh.setMatrixAt(i,matrix.copy(transform));
        mesh.setColorAt(i,color.set(ink));
        if(owner){
          if(!lots.has(owner))lots.set(owner,[]);
          lots.get(owner).push({mesh,i,transform});
        }
      });
      if(materialCache&&(mat==='lamp'||kind==='interior')){
        const local=material.clone();local.onBeforeCompile=material.onBeforeCompile;local.customProgramCacheKey=material.customProgramCacheKey;
        mesh.material=local;mesh.userData.ownsMaterial=true;mesh.userData.lightTarget=local.emissiveIntensity;
        const release=mesh.dispose.bind(mesh);mesh.dispose=()=>{if(mesh.userData.ownsMaterial)mesh.material.dispose();release()};
      }
      mesh.userData.parts=list.map(([matrix,ink])=>({matrix:matrix.clone(),ink,g,mat}));
      mesh.castShadow = mat!=='road'&&mat!=='lamp'&&mat!=='spill'&&(!native||kind==='limestone'||kind==='brick'||kind==='concrete');
      mesh.receiveShadow = true;
      scene.add(mesh);
      meshes.push(mesh);
    }
  }
  let isolatedLot=null;
  function isolate(building) {
    if(building===isolatedLot)return false;
    isolatedLot=building;
    for(const lot of hidden){
      for(const {mesh,i,transform} of lots.get(lot)){
        mesh.setMatrixAt(i,transform);
        mesh.instanceMatrix.needsUpdate=true;
      }
    }
    hidden.clear();
    if(building){
      for(const [lot,parts] of lots){
        if(lot===building||Math.hypot(lot.x-building.x,lot.z-building.z)>5.0)continue;
        hidden.add(lot);
        for(const {mesh,i} of parts){
          mesh.setMatrixAt(i,collapsed);
          mesh.instanceMatrix.needsUpdate=true;
        }
      }
    }
    return true;
  }
  add.model=(name,ink,x,y,z,sx,sy,sz,yaw=0,kind='asset')=>{
    for(const geometry of library.models[name]||[])add(geometry,kind,ink,x,y,z,sx,sy,sz,yaw);
  };
  return {add,finish,isolate,setOwner(value){owner=value;}};
}

function cladding(draw, style, x, y, z, w, h, d, tone, kind, maxBays=5) {
  const bays=Math.min(maxBays,[4,4,3,5,3,4][style]);
  for(let side=0;side<4;side++){
    const yaw=side*PI/2, front=side%2?d:w;
    const offset=side<2?1:-1;
    const stoneDepth=style===3?.58:.99;
    for(let j=0;j<bays;j++){
      const q=(j-(bays-1)/2)*front/bays;
      const px=x+(side%2?offset*w/2:q);
      const pz=z+(side%2?q:offset*d/2);
      if(kind==='asset'&&[0,1,2,5].includes(style)&&h>.4){
        const dz=style===2||style===5?.252:.172;
        draw('plane','iron','#392d28',px+Math.sin(yaw)*dz,y-h*.275,pz+Math.cos(yaw)*dz,front/bays*.81,h*.235,1,yaw);
        if(style<2)draw('box','stone','#baaa88',px+Math.sin(yaw)*.085,y-h*.405,pz+Math.cos(yaw)*.085,front/bays*.88,.033,.204,yaw);
      }
      draw.model((kind==='context'?'context':'facade')+style,tone,px,y,pz,front/bays*1.015,h,stoneDepth,yaw,kind);
    }
  }
}

function buildArchitecture(draw, building, district) {
  const {x,z,group,seed} = building;
  const rnd=random(seed);
  const style=(seed>>>3)%6;
  const trim=['#ae9880','#a38070','#b7ac90','#617d88','#a7937d','#75948d'][style];
  const width=[2.35,2.10,2.46,1.86,2.35,2.00][style]+rnd()*.14;
  const depth=[1.82,2.12,1.77,1.69,1.96,1.91][style];
  const levels=[...group.actions].sort((a,b)=>b.state-a.state);
  const step=Math.min(.72,8.4/Math.max(1,levels.length));
  let y=.28;
  const solid=(g,m,c,dx,cy,dz,w,h,d,angle=0,roll=0)=>draw(g,m,c,x+dx,cy,z+dz,w,h,d,angle,roll);
  draw.part?.(group.id+'-foundation');
  solid('bevel','quay','#716e64',0,.084,0,width+.23,.17,depth+.23);
  solid('bevel','stone',trim,0,.21,0,width,.19,depth);
  // Cast enamel set into each actual objective's plinth, visible from all sides.
  for(const side of [-1,1]){
    solid('box','inlay',district.color,0,.158,side*(depth/2+.12),width*.84,.039,.031);
    solid('box','inlay',district.color,side*(width/2+.12),.158,0,.031,.039,depth*.83);
  }
  const hits=[];
  let underwayLevel=null;
  for(const action of levels){
    draw.part?.(action.id);
    const i=hits.length;
    const taper=style===3?Math.max(.70,1-i*.043):style===2&&i>1?.78:style===5&&i>3?.83:1;
    const w=width*taper,d=depth*(style===3?taper:Math.max(.85,taper));
    const h=step,mid=y+h*.5;
    hits.push({action,y:mid,w,h,d});
    if(action.state===2){
      solid('bevel','glass','#2f4550',0,mid,0,w*.812,h*.96,d*.812);
      solid('bevel','stone',trim,0,y+h*.945,0,w+.048,h*.106,d+.048);
      solid('bevel','stone',trim,0,y+h*.06,0,w+.038,h*.11,d+.035);
      if(h>=.23){
        const tint=['#ddc6ad','#fff0d4','#f4d9be','#c8dde5','#eab790','#fff0cf'][(i+style)%6];
        cladding(draw,style,x,mid,z,w,h*.91,d,tint,'asset');
      }else{
        solid('bevel','lamp','#e5a36d',0,mid,0,w*.985,h*.38,d*.985);
      }
    }else{
      const work=action.state===1;
      if(work)underwayLevel=y+h;
      const alloy=work?'#dc995c':'#8db6c7';
      const frame=work?'work':'frame';
      const beam=Math.min(.059,h*.19);
      if(work)solid('bevel','stone','#7e766a',0,y+h*.068,0,w,h*.11,d);
      else for(const joist of [-1,0,1])solid('box',frame,alloy,joist*w*.30,y+h*.073,0,beam,h*.082,d);
      const sides=[-1,1];
      for(const side of sides){
        for(const end of sides){
          solid('box',frame,alloy,side*w*.452,mid,end*d*.453,beam,h,beam);
          if(h>.30)solid('box',frame,alloy,side*w*.452,y+h*.075,end*d*.453,beam*1.8,h*.058,beam*1.8);
        }
        solid('box',frame,alloy,0,y+h*.93,side*d*.452,w*.94,beam,beam);
        solid('box',frame,alloy,side*w*.452,y+h*.93,0,beam,beam,d*.94);
        if(h>=.23){
          for(const direction of sides){
            const span=w*.40,rise=h*.67;
            solid('box',frame,alloy,direction*w*.22,mid,side*d*.466,beam*.57,Math.hypot(span,rise),beam*.58,
              0,direction*Math.atan2(span,rise));
          }
          if(work){
            solid('box','paving','#9d704c',0,y+h*.68,side*d*.51,w,.035,.21);
            solid('box','metal','#dc9e58',0,y+h*.83,side*d*.59,w,.023,.021);
            for(let r=-2;r<=2;r++)solid('box','metal','#c28b5c',r*w*.22,y+h*.755,side*d*.59,.021,h*.22,.021);
            solid('box','lamp','#ffba58',side*w*.39,y+h*.77,side*d*.58,.056,.053,.034);
          }
        }
      }
    }
    y+=h;
  }

  draw.part?.(group.id+'-roof');
  // Roof forms change the silhouette without adding an action level.
  if(levels.at(-1)?.state===2){
    const {w,d}=hits.at(-1);
    solid('bevel','stone',trim,0,y+.023,0,w*.97,.071,d*.96);
    if(style===0||style===1||style===4){
      solid('gable','roof',style===1?'#4d525d':'#4a726f',0,y+.22,0,w*.96,.42,d*.89,style===4?PI/2:0);
      for(let j=-3;j<=3;j++)solid('box','metal','#716459',j*w*.124,y+.22+(1-Math.abs(j)/5)*.12,0,.026,.028,d*.85);
      solid('box','stone','#987b65',w*.21,y+.35,-d*.23,.16,.38,.17);
    }else{
      solid('bevel','glass','#45626c',0,y+.13,0,w*.70,.17,d*.65);
      for(const side of [-1,1])
        solid('box','stone',trim,side*w*.43,y+.078,0,.065,.082,d*.87);
      if(style===3){
        solid('trunk','metal','#b2c1bc',0,y+.41,0,.023,.64,.023);
        solid('box','lamp','#c09e78',0,y+.74,0,.044,.048,.044);
      }
    }
  }
  if(underwayLevel&&step>=.23){
    const cx=width*.51,cz=-depth*.44,top=underwayLevel+1.35;
    for(const c of [-1,1]){
      solid('box','metal','#b08a63',cx+c*.072,top/2,cz,.037,top,.043);
    }
    for(let l=.14;l<top;l+=.21){
      solid('box','metal','#c89966',cx,l,cz,.16,.023,.041);
      solid('box','metal','#a88964',cx,l+.082,cz,.020,.22,.021,0,.63);
    }
    solid('box','metal','#c89966',cx-.58,top-.03,cz,1.89,.038,.055);
    solid('box','metal','#c89966',cx-.58,top+.10,cz,1.52,.022,.039);
    for(let j=0;j<8;j++)solid('box','metal','#b58c62',cx-.46-j*.15,top+.043,cz,.019,.17,.032,0,(j%2?1:-1)*.7);
    solid('box','metal','#5c5550',cx-.98,top-.36,cz,.012,.64,.014);
    solid('box','metal','#ba926b',cx-.98,top-.70,cz,.077,.055,.048);
  }
  building.width=width;
  building.depth=depth;
  building.height=y;
  building.storeys=hits;
}

function harbourLand(scene,resources,draw,districts) {
  const f=districts[0].footprint;
  // The inner shore is curved; the city continues on the far hillside.
  const bank=[
    [-2.14,1.17],[-2.24,.34],[-2.27,-1.28],[-1.95,-2.12],[-1.26,-2.68],
    [-.35,-3.04],[.85,-2.91],[1.82,-2.43],[2.22,-1.57],[2.29,-.30],
    [2.19,.82],[1.95,1.23],[1.42,1.35],[.94,1.28],[.73,1.08],
    [.62,.71],[.57,.35],[.55,.04],[.46,-.26],[.23,-.42],
    [-.08,-.47],[-.33,-.42],[-.53,-.31],[-.61,-.11],[-.65,.22],
    [-.65,.56],[-.69,.89],[-.83,1.11],[-1.23,1.25],[-1.72,1.28],
  ];
  const outline=new T.Shape(bank.map(([x,z])=>new T.Vector2(f*x,-f*z)));
  const geometry=new T.ExtrudeGeometry(outline,{depth:.50,bevelEnabled:true,bevelSize:.055,bevelThickness:.058,bevelSegments:1});
  geometry.rotateX(-PI/2);
  const land=new T.Mesh(geometry,[
    new T.MeshStandardMaterial({color:'#434f46',roughness:.92}),
    new T.MeshStandardMaterial({color:'#454c4f',roughness:.88}),
  ]);
  land.position.y=-.545;
  land.receiveShadow=true;
  scene.add(land);
  resources.push(land);
  const rng=random(8349);
  for(let i=0;i<bank.length;i++){
    const [a,b]=bank[i],[c,d]=bank[(i+1)%bank.length];
    const len=Math.hypot(c-a,d-b)*f,angle=Math.atan2(c-a,d-b);
    const x=(a+c)*f/2,z=(b+d)*f/2;
    if(i>=12&&i<=28){
      const count=Math.ceil(len/.79);
      for(let k=0;k<count;k++){
        const t=(k+.5)/count;
        const px=(a+t*(c-a))*f,pz=(b+t*(d-b))*f;
        draw('box','quay','#826956',px,-.17,pz,.33,.51,.17,angle);
        draw('box','lamp','#ffca7d',px,.096,pz,.18,.042,.15,angle);
      }
    }
    draw('box','quay','#829093',x,-.214,z,.19,.39,len+.09,angle);
    draw('box','lamp','#ffb150',x,-.037,z,.24,.022,len+.09,angle);
    draw('box','paving','#9c9c91',x,.010,z,.27,.054,len+.13,angle);
    if(i>=12&&i<=28){
      const number=Math.floor(len/.87);
      for(let j=0;j<number;j++){
        const t=(j+.5)/number;
        const tx=(a+(c-a)*t)*f,tz=(b+(d-b)*t)*f;
        draw('trunk','metal','#62594d',tx,.12,tz,.063,.26,.063);
        if(j%4===1)lantern(draw,tx,tz,.82);
        if(j%3===0)draw('box','quay','#786e62',tx,-.32,tz,.31,.48,.28,angle);
      }
    }
  }

  function contextHouse(x,z,i,yaw=0,base=0,bulk=1,high=false){
    const r=random(i+913);
    const style=[0,1,4,2,3,5][i%6];
    const w=(.96+r()*.50)*bulk,d=(.86+r()*.49)*bulk;
    const levelCount=(high?4:2)+Math.floor(r()*(high?4:3));
    const h=.36*bulk;
    const wall=['#57666a','#7b614f','#637071','#525e63','#685a54','#526b6c'][style];
    draw('bevel','quay',wall,x,base+.08,z,w+.11,.16,d+.11,yaw);
    for(let k=0;k<levelCount;k++){
      const y=base+.15+h*(k+.5);
      const inset=k>=4?.86:1;
      draw('box','glass',wall,x,y,z,w*.93*inset,h,d*.93*inset,yaw);
      if(yaw===0){
        cladding(draw,style,x,y,z,w*inset,h*.95,d*inset,'#849094','context',2);
      }else{
        for(const side of [-1,1]){
          const c=Math.cos(yaw),s=Math.sin(yaw);
          for(const offset of [-.24,.24]){
            const at=side*d*.50;
            draw.model('context'+style,'#899094',x+c*offset*w+s*at,y,z-s*offset*w+c*at,w*.49,h*.94,.54,yaw+(side<0?PI:0),'context');
          }
          draw('box','quay',wall,x+side*c*w*.5,y,z-side*s*w*.5,.08,h*1.01,d,yaw);
        }
      }
    }
    const roof=base+.15+levelCount*h;
    if(high&&i%3===1){
      const size=w*.29;
      draw('trunk','quay','#a08570',x,roof+.37,z,size,.77,size);
      draw('trunk','roof','#557071',x,roof+.98,z,size*.78,.52,size*.78);
      draw('trunk','metal','#bd8954',x,roof+1.4,z,.022,.51,.022);
    }
    draw('bevel','quay',wall,x,roof+.04,z,w*1.055,.085,d*1.055,yaw);
    if(style===3||style===5){
      draw('bevel','glass','#334b60',x,roof+.17,z,w*.65,.29,d*.62,yaw);
      if(high)draw('trunk','metal','#91a0a6',x,roof+.52,z,.028,.71,.028);
    }else{
      draw('gable','roof',style===1?'#46505d':'#47676a',x,roof+.22,z,w*1.02,.34,d*1.05,yaw);
      draw('box','quay','#68625c',x+.16,roof+.32,z-.14,.12,.42,.114,yaw);
    }
  }

  // Moorings and parallel waterfront streets continue outside the planning island.
  for(const side of [-1,1]){
    for(let j=0;j<2;j++){
      const x=f*side*(2.89+j*.65),z=-f*(1.3+j*.65);
      draw('bevel','quay','#69655d',x,-.27,z,.63*f,.63,3.9*f);
      for(let k=0;k<17;k++){
        const p=z+f*(k-8)*.221;
        contextHouse(x-side*.122*f,p,301+j*62+k*3+side,0,.06,1.52+rng()*.47,k%7===1);
        if(k%2)tree(draw,x+side*1.22,p,510+j*91+k,1.2+rng()*.61,.08);
        lantern(draw,x-side*.28*f,p,.85);
      }
    }
    for(let j=0;j<9;j++){
      const z=f*(-.95+.213*j);
      tree(draw,side*f*2.062,z,789+j*78,1.03+rng()*.75);
      if(j%3===1)draw.model('ferry','#b5b5ad',side*f*2.41,-.34,z,.87,.87,.87,.15,'context');
    }
  }
  // Dense quayside terraces climb to the basilica, beyond the plan lots.
  const hill=random(881);
  for(let row=0;row<5;row++){
    const z=f*(-1.46-row*.335);
    const tier=.16+row*.53;
    const width=f*(4.21+row*.18);
    draw('bevel','quay','#565452',0,tier-.73,z,width,1.46,f*.37);
    for(let x=-width*.5+1.2;x<width*.5-1;x+=2.06){
      if(Math.abs(x+f*.83)<3.5&&row<3)continue;
      const scale=1.36+hill()*.23;
      contextHouse(x,z+hill()*.43,Math.floor(hill()*800),0,tier,scale,row>0&&hill()>.67);
      if(hill()<.52)tree(draw,x+.8,z+1.35,Math.floor(hill()*999),1.11,tier);
      lantern(draw,x-.5,z+1.51,.87,tier);
    }
  }
  draw.model('beacon','#baaf99',f*1.48,.16,-f*1.50,1.64,2.22,1.64,.13,'context');
  draw('bevel','quay','#8f806c',-f*.83,.6,-f*1.86,6.7,1.65,7.3);
  for(let j=-3;j<=3;j++){
    const x=-f*.83+j*.91,z=-f*1.86+3.66;
    draw.model('facade0','#caa986',x,.86,z,.91,1.12,1,0,'context');
    draw('box','stone','#ac9076',x,1.47,z,.94,.10,.38);
    lantern(draw,x,z-.26,.67,1.49);
  }
  for(const side of [-1,1]){
    const x=-f*.83+side*2.75,z=-f*1.86+2.71;
    draw('box','stone','#aa9276',x,2.56,z,.83,2.32,.89);
    for(let j=0;j<4;j++){
      const a=j*PI/2;
      draw.model('facade0','#c8ab8c',x+.45*Math.sin(a),3.46,z+.45*Math.cos(a),.89,1.27,.83,a,'context');
    }
    draw('bevel','stone','#c7b497',x,4.12,z,1.04,.17,1.09);
    draw.model('cupola','#e4ccab',x,4.17,z,.316,.43,.316,0,'context');
  }
  draw.model('cupola','#ffe5c0',-f*.83,4.08,-f*1.86,1.41,1.35,1.41,0,'context');
  for(const side of [-1,1]){
    for(let i=0;i<11;i++){
      const z=f*(-1.13+i*.215);
      const x=side*f*(1.89+.057*Math.sin(i*.72));
      if(i%5!==2)contextHouse(x,z,460+i+side*21,0,0,1.16+rng()*.25,i%4===0);
      tree(draw,x-side*.60,z+.46,521+i+side*17,.62+rng()*.37);
    }
    for(let i=0;i<6;i++){
      const x=side*f*(.89+i*.17);
      const z=f*(1.18-.035*i);
      if(i%3!==1)contextHouse(x,z,660+i+side*13,side*.08,0,.80+rng()*.17);
      else tree(draw,x,z,800+side*23+i,.77);
    }
  }

  park(draw,-f*.57,-f*.98,1.30,f*.43,147);
  park(draw,f*.57,-f*.99,1.37,f*.40,481);
  for(const side of [-1,1]){
    park(draw,side*f*1.06,-f*.01,f*.73,1.75,524+side*22);
    for(let i=0;i<9;i++){
      const t=i/8,x=side*f*(.79+.89*t),z=f*(.06-.28*t*t);
      if(i%2===0)lantern(draw,x,z,.88);
      draw('bevel','quay','#7b7470',x,.061,z,.45,.13,.48);
    }
  }
  draw.model('ferry','#d7d0c4',-.22*f,-.34,.74*f,1.09,1.09,1.09,-.40,'context');
  draw.model('ferry','#92a9b0',.43*f,-.34,1.01*f,.74,.74,.74,.78,'context');
}

function tree(draw,x,z,seed,size=1,base=.04) {
  const rng=random(seed);
  for(let a=0;a<24;a++){
    const phi=a*2.4,rad=size*(.19+rng()*(seed%3===1?.32:.59));
    draw('plane','bough',seed%5===1?'#ff9b4c':a%3?'#fff1bc':'#b1c59b',x+Math.cos(phi)*rad,base+size*(1.06+rng()*1.25),z+Math.sin(phi)*rad,.97*size,1.24*size,1,phi+.8,rng()*1.7-.85);
  }
  draw.model('tree'+Math.floor(rng()*3),'#dce0d6',x,base,z,size,size*(.93+rng()*.15),size,rng()*2*PI);
}

function park(draw,x,z,w,d,seed) {
  const rng=random(seed);
  draw('bevel','paving','#465547',x,.03,z,w,.095,d);
  for(let i=0;i<Math.max(4,w*d*.87);i++){
    const u=rng()-.5,v=rng()-.5;
    if(Math.abs(v)<.12+.1*Math.sin(u*4.))continue;
    const scale=.34+rng()*.48;
    tree(draw,x+u*w*.90,z+v*d*.93,seed+i*39,scale,.06);
  }
  for(let i=0;i<9;i++){
    const u=(i-4)/9;
    draw('bevel','paving','#6e7164',x+u*w,.085,z+Math.sin(u*4.)*d*.14,w/8,.025,Math.min(.54,d*.25),0);
  }
}

function lantern(draw,x,z,size=1,base=.04) {
  draw('spill','spill','#ffffff',x,base+.021,z,1.43*size,1,1.43*size);
  draw('trunk','metal','#494a46',x,base+.33*size,z,.030*size,.66*size,.030*size);
  draw('bevel','metal','#7f7761',x,base+.041*size,z,.098*size,.082*size,.095*size);
  draw('bevel','lamp','#ffc07a',x,base+.68*size,z,.093*size,.103*size,.091*size);
  draw('bevel','metal','#64655a',x,base+.745*size,z,.11*size,.038*size,.107*size);
}

function pier(draw,x,z,angle,length,width) {
  const s=Math.sin(angle),c=Math.cos(angle);
  draw('bevel','quay','#7d8077',x,-.085,z,width,.21,length,angle);
  draw('box','paving','#9b8e7b',x,.026,z,width*.89,.036,length,angle);
  const bays=Math.ceil(length/.29);
  for(let i=0;i<bays;i++){
    const t=(i-(bays-1)/2)*length/bays;
    for(const side of [-1,1]){
      const a=t*s+side*width*.46*c,b=t*c-side*width*.46*s;
      draw('box','metal','#987d5d',x+a,.155,z+b,.027,.264,.028,angle);
      if(i%8===2)lantern(draw,x+a,z+b,.76,.037);
      if(i%5===1)draw('trunk','quay','#6e6960',x+a,-.25,z+b,.108,.34,.108);
    }
  }
  for(const side of [-1,1]){
    const xx=x+side*width*.46*c,zz=z-side*width*.46*s;
    draw('box','metal','#b49973',xx,.278,zz,.031,.032,length,angle);
    draw('box','metal','#6e7771',xx,.132,zz,.021,.023,length,angle);
  }
}

function districtsFor(payload) {
  const count=Math.max(1,payload.areas.length);
  const maxGroups=Math.max(1,...payload.areas.map(area=>area.groups.length));
  const plots=Math.max(3,Math.ceil(Math.sqrt(maxGroups)));
  const footprint=plots*3.05+2.50;
  const pitch=footprint+2.20;
  const centers=[[-pitch,-pitch*.57],[0,-pitch*.75],[pitch,-pitch*.57],[-pitch,pitch*.59],[pitch,pitch*.59]];
  return Array.from({length:count},(_,i)=>{
    const area=payload.areas[i];
    const [x,z]=centers[i]??[(i%3-1)*pitch,-pitch*(1.88+Math.floor((i-5)/3)*1.15)];
    return {
      id:area?.id,name:area?.name||'Available waterfront',color:area?.color||palette[i%palette.length],
      groups:area?.groups||[],x,z,footprint,plots,index:i,
    };
  });
}

function waterfront(scene, resources, draw, districts, setOwner) {
  const buildings=[];
  const footprint=districts[0].footprint;
  harbourLand(scene,resources,draw,districts);
  for(const district of districts){
    const {x,z,index}=district;
    if(index>=5){
      draw('bevel','stone','#a79b84',x,-.133,z,footprint,.315,footprint);
    }
    const limit=footprint/2;
    draw('bevel','paving','#525950',x,.020,z,footprint-.29,.061,footprint-.29);
    for(const sign of [-1,1]){
      draw('box','road',slate,x,.055,z+sign*(limit-.90),footprint-1.1,.023,.59);
      draw('box','road',slate,x+sign*(limit-.90),.055,z,.59,.023,footprint-1.10);
      const n=Math.ceil(footprint/2.3);
      for(let j=0;j<n;j++){
        const t=(j-(n-1)/2)*2.01;
        if(j%3!==1)tree(draw,x+t,z+sign*(limit-1.49),100*index+j+27*sign,.49+.12*(j%3));
        draw('box','road','#d9d1b1',x+t,.070,z+sign*(limit-.90),.48,.007,.022);
        if(j%2===0){
          lantern(draw,x+t,z+sign*(limit-.42),.72);
        }
      }
    }
    const cols=Math.min(district.plots,Math.ceil(Math.sqrt(district.groups.length)));
    const rows=Math.ceil(district.groups.length/Math.max(1,cols));
    district.groups.forEach((group,i)=>{
      if(group.captureOnly)return;
      const row=Math.floor(i/cols), rowSize=Math.min(cols,district.groups.length-row*cols);
      const item={
        x:x+((i%cols)-(rowSize-1)/2)*3.06,
        z:z+(row-(rows-1)/2)*3.06,
        group,district,seed:hash(group.id),crane:false,
      };
      setOwner(item);
      buildArchitecture(draw,item,district);
      setOwner(null);
      buildings.push(item);
    });
    // Garden plots fill unused land in small plans. They cannot be selected as objectives.
    const parked=footprint*.55;
    if(!district.groups.length){
      park(draw,x,z,parked,parked*.77,211+index*47);
      for(const side of [-1,1])park(draw,x+side*footprint*.34,z,1.41,parked,739+side*21+index);
    }else if(!district.groups.some(g=>g.captureOnly)&&cols<=3&&rows<=3){
      const edge=Math.min(footprint*.32,cols*1.53+.58);
      for(const side of [-1,1]){
        if(cols<3)park(draw,x+side*edge,z,1.46,Math.min(parked,rows*2.58),414+side*21+index);
        if(rows<3)park(draw,x,z+side*(rows*1.48+1.0),Math.min(parked,cols*2.45),1.01,515+side*30+index);
      }
    }
    // Coloured enamel plaques identify the districts independently of storey state.
    draw('bevel','stone',district.color,x,.083,z+limit-.24,footprint*.30,.062,.16);
    // Connect the district to the central public space or adjacent street.
    const ratio=Math.min((limit-.32)/Math.abs(x||.01),(limit-.32)/Math.abs(z||.01));
    const tx=x*(1-ratio),tz=z*(1-ratio);
    const length=Math.hypot(tx,tz), hubRadius=Math.min(3.05,footprint*.27);
    if(length>hubRadius) {
      const sx=tx/length*hubRadius, sz=tz/length*hubRadius;
      pier(draw,(sx+tx)/2,(sz+tz)/2,Math.atan2(tx,tz),length-hubRadius+.2,1.17);
    }
  }
  const radius=Math.min(3.05,footprint*.27);
  const terraces=new T.Mesh(new T.CylinderGeometry(radius,radius*.92,.55,56),new T.MeshStandardMaterial({color:'#777e78',roughness:.85}));
  terraces.position.y=-.26;
  terraces.receiveShadow=true;
  terraces.castShadow=true;
  scene.add(terraces);
  resources.push(terraces);
  const paving=new T.Mesh(new T.RingGeometry(1.30,2.45,64),new T.MeshStandardMaterial({color:'#8c8a78',roughness:.71}));
  paving.rotation.x=-PI/2;
  paving.position.y=.021;
  paving.receiveShadow=true;
  scene.add(paving);
  resources.push(paving);
  for(let i=0;i<5;i++){
    const a=i*2*PI/5+.38;
    tree(draw,Math.cos(a)*radius*.80,Math.sin(a)*radius*.80,747+i,.45);
    lantern(draw,Math.cos(a+.29)*radius*.87,Math.sin(a+.29)*radius*.87,.72);
  }
  // The curved promenade crosses the mouth of the basin on a steel tied arch.
  const span=footprint*1.11;
  function bridgePoint(t,offset=0){
    return [span*t,footprint*(1.10+.12*(1-t*t))+offset];
  }
  const bridgeDeck=t=>.04+.46*Math.pow(Math.max(0,1-t*t),1.55);
  const crown=t=>bridgeDeck(t)+2.20*Math.pow(Math.max(0,1-t*t),1.38);
  function segment(g,mat,ink,a,b,width,depth){
    const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,mz=(a[2]+b[2])/2;
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    draw(g,mat,ink,mx,my,mz,width,Math.hypot(dx,dy,dz)+.024,depth,Math.atan2(-dz,dx),Math.atan2(-Math.hypot(dx,dz),dy));
  }
  const ribs=Math.max(34,Math.ceil(span*2.2));
  for(let i=0;i<ribs;i++){
    const t=-1+2*i/ribs,u=-1+2*(i+1)/ribs,mid=(t+u)/2;
    const [x,z]=bridgePoint(mid);
    const [ax,az]=bridgePoint(t),[bx,bz]=bridgePoint(u);
    const yaw=Math.atan2(bx-ax,bz-az),length=Math.hypot(bx-ax,bz-az);
    draw('box','quay','#7b8588',x,bridgeDeck(mid),z,1.01,.11,length+.035,yaw);
    draw('box','paving','#a89880',x,bridgeDeck(mid)+.064,z,.93,.03,length+.022,yaw);
    for(const side of [-1,1]){
      const a=side*.55,deck=bridgeDeck(mid);
      segment('box','lamp','#ffce85',[ax,bridgeDeck(t)-.03,az+a],[bx,bridgeDeck(u)-.03,bz+a],.035,.038);
      if(i%2===0)draw('bevel','lamp','#ffc477',x,crown(mid),z+a,.087,.081,.132);
      segment('box','metal','#53727b',[ax,crown(t),az+a],[bx,crown(u),bz+a],.10,.109);
      segment('box','metal','#8c9c9e',[ax,bridgeDeck(t)+.26,az+a],[bx,bridgeDeck(u)+.26,bz+a],.03,.038);
      if(i%2===0&&Math.abs(mid)<.94){
        draw('trunk','metal','#738d94',x,(deck+crown(mid))/2,z+a,.017,crown(mid)-deck,.019);
      }
      if(i%4===1)lantern(draw,x,z+a,.56,deck+.075);
    }
  }
  // Rounded granite abutments and lamps separate the bridge from plan roofs.
  for(const sign of [-1,1]){
    const [x,z]=bridgePoint(sign);
    draw('bevel','quay','#89908a',x,-.11,z,.97,.48,1.53);
    lantern(draw,x,z+.78,1.1,.11);
  }
  return buildings;
}

function registerModels(root,geometries) {
  const models={}, materials={};
  root.traverse(object=>{
    if(!object.isMesh)return;
    const name=object.name.split('__')[0];
    if(!models[name])models[name]=[];
    models[name].push(object.name);
    geometries[object.name]=object.geometry;
    materials[object.name]=object.material;
  });
  return {models,materials};
}

export async function openCity(world,payload,events,signal) {
  const renderer=new T.WebGLRenderer({antialias:!softwareReview,alpha:false});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.06;
  renderer.shadowMap.enabled=!softwareReview;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene();
  scene.background=new T.Color('#435680');
  scene.fog=new T.FogExp2('#626d8d',.0061);
  const districts=districtsFor(payload);
  const extent=Math.max(39,...districts.map(d=>Math.hypot(d.x,d.z)+d.footprint*.8));
  const camera=new T.PerspectiveCamera(38,1,.08,extent*12);
  const resources=[], assets=[];
  const maps={};
  let env;
  const key=new T.DirectionalLight('#ffae72',4.1);
  key.position.set(-32,18,-12);
  key.castShadow=true;
  key.shadow.mapSize.set(softwareReview?512:2048,softwareReview?512:2048);
  Object.assign(key.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,far:extent*4});
  key.shadow.normalBias=.043;
  key.shadow.camera.updateProjectionMatrix();
  scene.add(key,new T.HemisphereLight('#91b2ff','#475374',.51));
  const fill=new T.DirectionalLight('#99b8ff',.32);
  fill.position.set(8,22,26);
  scene.add(fill);
  const shore=districts[0].footprint;
  for(const [x,y,z,power,color] of [
    [0,2.01,1.28,13,'#ffc477'],[-.50*shore,3.3,-1.63*shore,29,'#ffba79'],
    [-.79*shore,1.9,.60*shore,18,'#ffcf9b'],[.84*shore,1.6,.59*shore,19,'#ffba86'],
  ]){
    const light=new T.PointLight(color,power,7.0,2);
    light.position.set(x,y,z);
    scene.add(light);
  }
  const water=basin();
  scene.add(water);
  const geometries=architecture();
  let library, buildings=[], isolate=()=>{};
  const selectorMaterial=new T.MeshStandardMaterial({color:'#e4c292',emissive:'#be8448',emissiveIntensity:.54});
  const selectorBars=Array.from({length:8},()=>{
    const edge=new T.Mesh(geometries.box,selectorMaterial);
    edge.visible=false;
    scene.add(edge);
    return edge;
  });

  const canvas=renderer.domElement;
  canvas.className='metropolis-canvas';
  canvas.setAttribute('aria-label','Interactive Metropolis city. Use district and objective buttons to inspect the same records by keyboard.');
  const controls=new T.OrbitControls(camera,canvas);
  controls.enableDamping=false;
  controls.minDistance=2.5;
  controls.maxDistance=extent*4;
  controls.maxPolarAngle=1.43;
  controls.enablePan=true;
  controls.zoomSpeed=.75;
  controls.rotateSpeed=.62;
  const direction=new T.Vector3(-.29,.295,1).normalize();
  const at=new T.Vector3();
  const screen=new T.Vector3();
  const ray=new T.Raycaster();
  const hitBox=new T.Box3();
  const intersection=new T.Vector3();
  const cursor=new T.Vector2();
  let pending=0, dirtyShadows=true, closed=false;
  let constructionPanel=false;
  let focused=null,isolated=null,cameraFlight=null,growth=null,growing=[],signatures=new Map();
  const emphasis={value:0};
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let transition=null;

  function setPlanFocus(enabled, immediate=false){
    const to=enabled?1:0;
    if(immediate||reducedMotion.matches){
      transition=null;
      emphasis.value=to;
    }else{
      transition={from:emphasis.value,to,start:performance.now()};
    }
    schedule();
  }

  function render(now) {
    pending=0;
    if(closed||!world.isConnected||!world.clientWidth||!world.clientHeight)return;
    if(cameraFlight){
      const t=Math.min(1,(now-cameraFlight.start)/320),v=t*t*(3-2*t);
      camera.position.lerpVectors(cameraFlight.p,cameraFlight.toP,v);
      controls.target.lerpVectors(cameraFlight.at,cameraFlight.toAt,v);
      controls.update();if(t===1)cameraFlight=null;else schedule();
    }
    const wasBuilding=animator.status.active;animator.update(now);if(wasBuilding)dirtyShadows=true;const lifting=animator.status.active&&animator.status.crane;if(lifting!==constructionPanel){constructionPanel=lifting;events.constructionStatus?.(lifting)}
    if(false&&growth){
      const t=Math.min(1,(now-growth)/420);
      for(const mesh of growing)mesh.scale.y=.91+.09*(t*t*(3-2*t));
      dirtyShadows=true;if(t===1)growth=null;else schedule();
    }
    if(transition){
      const t=Math.min(1,Math.max(0,(now-transition.start)/260));
      emphasis.value=transition.from+(transition.to-transition.from)*t*t*(3-2*t);
      if(t===1)transition=null;
      else schedule();
    }
    if(dirtyShadows)renderer.shadowMap.needsUpdate=true;
    renderer.render(scene,camera);
    dirtyShadows=false;
    events.positions(districts.map(d=>{
      screen.set(d.x,.36,d.z+d.footprint*.42).project(camera);
      return {x:(screen.x+1)*50,y:(1-screen.y)*50,visible:screen.z<1&&Math.abs(screen.x)<.93&&Math.abs(screen.y)<.82};
    }),focused);
  }

  function schedule() {
    if(!pending&&!closed)pending=requestAnimationFrame(render);
  }

  function markStorey(building,storey) {
    for(const edge of selectorBars)edge.visible=!!storey;
    if(!storey)return;
    const {x,z}=building;
    const {y,w,d,h}=storey;
    const line=.022;
    let index=0;
    for(const top of [-1,1]){
      for(const side of [-1,1]){
        const across=selectorBars[index++],along=selectorBars[index++];
        across.position.set(x,y+top*h*.47,z+side*(d*.51+.04));
        across.scale.set(w*1.03+.08,line,line);
        along.position.set(x+side*(w*.515+.04),y+top*h*.47,z);
        along.scale.set(line,line,d*1.02+.08);
      }
    }
  }

  function overview() {
    isolated=null;
    if(isolate(isolated))dirtyShadows=true;
    markStorey(null,null);
    focused=null;
    const aspect=Math.max(.56,camera.aspect);
    const farZ=Math.min(...districts.map(d=>d.z-d.footprint/2));
    const nearZ=Math.max(...districts.map(d=>d.z+d.footprint/2),districts[0].footprint*1.19);
    at.set(-districts[0].footprint*.04,2.12,(nearZ+farZ)*.44-districts[0].footprint*.20);
    const span=Math.max(districts[0].footprint*2.12,...districts.map(d=>Math.abs(d.x)+d.footprint*.56));
    const depth=(nearZ-farZ)/2;
    const distance=Math.max(48,span/(Math.min(1.46,aspect)*.283),depth/.242);
    controls.target.copy(at);
    camera.position.copy(at).addScaledVector(direction,distance);
    controls.update();
    schedule();
  }

  function focus(district, building=null, storey=null) {
    isolated=building;
    if(isolate(isolated))dirtyShadows=true;
    markStorey(building,storey);
    focused=district?.index??-1;
    if(building){
      at.set(building.x,storey?.y??building.height*.49,building.z);
    } else {
      at.set(district?.x??0,.66,district?.z??0);
    }
    const shotDirection=storey?new T.Vector3(.40,.31,1).normalize():direction;
    let distance=storey?Math.max(7.2,building.width*3.2,building.height*1.80):building?Math.max(8,building.height*2.7):
      district?district.footprint*2.10:11;
    if(building&&(!building.storeys?.length||(animator.status.active&&animator.status.crane&&animator.status.objectiveId===building.group.id))){distance=Math.max(distance,16);at.y=Math.max(at.y,3.6)}
    if(building&&camera.aspect>1){
      at.x+=shotDirection.z*distance*.087;
      at.z-=shotDirection.x*distance*.087;
    }
    const destination=at.clone().addScaledVector(shotDirection,distance*(camera.aspect<.8?1.17:1));
    if(!reducedMotion.matches){
      cameraFlight={p:camera.position.clone(),at:controls.target.clone(),toP:destination,toAt:at.clone(),start:performance.now()};
    }else{controls.target.copy(at);camera.position.copy(destination);}
    controls.update();
    schedule();
  }

  let captureMeshes=[],connections=[];const captureMaterials=[new Map(),new Map()];
  const retained=new Map();
  let firstCapture=true;
  const animator=construction(scene,schedule,reducedMotion);
  function syncCapture(data){
    let interrupted=false;const interrupt=()=>{if(!interrupted){animator.skip();interrupted=true}};isolated=null;isolate(null);markStorey(null,null);
    for(const m of connections){scene.remove(m);m.geometry.dispose();m.material.dispose();}
    connections=[];buildings=[];const keep=new Set(),jobs=[],removing=[];
    let representative=null,anchor=null,changedRecords=0,createdActions=0;
    for(const d of districts){
      const groups=data.areas.find(a=>a.id===d.id)?.groups||[];
      for(let i=0;i<groups.length;i++){
        const group=groups[i],item={x:d.x+(i%3-1)*3.06,z:d.z+(Math.floor(i/3)-.25)*3.06,group,district:d,seed:hash(group.id),crane:false};
        const descriptions=new Map();let tag='';
        const draw=(...args)=>{if(!descriptions.has(tag))descriptions.set(tag,[]);descriptions.get(tag).push(args)};
        draw.part=id=>tag=id;
        draw.model=(name,ink,x,y,z,sx,sy,sz,yaw=0,kind='asset')=>{for(const geometry of library.models[name]||[])draw(geometry,kind,ink,x,y,z,sx,sy,sz,yaw)};
        buildArchitecture(draw,item,d);
        for(const [id,parts] of descriptions){
          keep.add(id);const signature=JSON.stringify([!!group.draft,parts]),old=retained.get(id);
          if(old?.signature===signature)continue;
          // Confirmation changes proposal material only. Do not replay construction.
          const yShape=JSON.stringify(parts.map(args=>args.map((v,i)=>i===4?0:v)));
          const sameShape=old?.shape===JSON.stringify(parts),translationOnly=!!old&&old.yShape===yShape;
          if(!sameShape)interrupt();
          const own=[],batch=batches(scene,own,geometries,library,maps,emphasis,captureMaterials[+!!group.draft]);
          batch.setOwner(item);for(const args of parts)batch.add(...args);batch.finish();
          if(group.draft)for(const m of own){m.material.transparent=true;m.material.opacity=.40;m.material.depthWrite=false;}
          const oldParts=new Map(),oldGeometry=new Map(),oldShifted=new Map();
          if(old)for(const m of old.meshes)m.userData.parts.forEach((part,index)=>{
 oldParts.set(JSON.stringify([part.g,part.mat,part.ink,part.matrix.elements]),true);
 oldGeometry.set(JSON.stringify([part.g,part.matrix.elements]),{mesh:m,index,part});
 const flat=[...part.matrix.elements];flat[13]=0;oldShifted.set(JSON.stringify([part.g,part.mat,part.ink,flat]),{mesh:m,index,part});
});
          if(sameShape||translationOnly){
            own.forEach((newMesh,k)=>{scene.remove(newMesh);if(old.meshes[k].userData.ownsMaterial)old.meshes[k].material.dispose();old.meshes[k].material=newMesh.material;old.meshes[k].userData.ownsMaterial=newMesh.userData.ownsMaterial;old.meshes[k].userData.lightTarget=newMesh.userData.lightTarget;if(translationOnly)old.meshes[k].userData.parts=newMesh.userData.parts;newMesh.userData.ownsMaterial=false;newMesh.dispose?.();own[k]=old.meshes[k]});
          }
          let piece=0;
          for(const mesh of own)mesh.userData.parts.forEach((part,index)=>{
            const key=JSON.stringify([part.g,part.mat,part.ink,part.matrix.elements]);
            if(firstCapture||sameShape||oldParts.has(key))return;
            const m=part.matrix,end=m.clone(),size=new T.Vector3();size.setFromMatrixScale(m);
            const column=size.y>size.x*2&&size.y>size.z*2;
            const brace=Math.abs(m.elements[1])>.02;
            const delay=id.endsWith('foundation')?.04:column?.06:brace?.68:part.mat==='lamp'?.82:.40;
            const job={record:id,mesh,index,end,delay:Math.min(.82,delay+(piece%4)*.027),lift:column?0:part.mat==='glass'?.6:1.1,side:column?0:(piece%2?-.32:.32),column,span:column?.27:brace?.18:.23};
            const flat=[...part.matrix.elements];flat[13]=0;
            const shifted=oldShifted.get(JSON.stringify([part.g,part.mat,part.ink,flat]));
            const match=oldGeometry.get(JSON.stringify([part.g,part.matrix.elements]));
            if(shifted&&!match){job.move=true;job.fromY=shifted.part.matrix.elements[13];job.lift=job.side=0;job.column=false;job.delay=0;job.span=1}
            if(match){
              job.colorFrom=new T.Color(match.part.ink);job.colorTo=new T.Color(part.ink);job.lift=job.side=0;job.column=false;
              match.mesh.setMatrixAt(match.index,new T.Matrix4().makeScale(.00001,.00001,.00001));match.mesh.instanceMatrix.needsUpdate=true;
            }
            if(!job.move&&mesh.userData.lightTarget!==undefined){job.light=mesh.userData.lightTarget;job.delay=.76;job.span=.23}
            jobs.push(job);piece++;
            if(!job.move&&!match&&!representative&&!id.endsWith('foundation')&&!id.endsWith('roof')&&size.x>1&&size.y<.13&&part.mat!=='lamp'){
              representative=job;job.representative=true;
              const tx=end.elements[12],tz=end.elements[14];
              const candidates=[[2.8,-1.8],[-2.8,-1.8],[2.8,1.8],[-2.8,1.8]];
              const chosen=candidates.find(([x,z])=>!groups.some((g,k)=>g.id!==group.id&&Math.hypot(d.x+(k%3-1)*3.06-tx-x,d.z+(Math.floor(k/3)-.25)*3.06-tz-z)<1.9))||candidates[0];
              anchor={x:tx+chosen[0],z:tz+chosen[1],objectiveId:group.id};
            }
          });
          if(!sameShape&&!id.includes('-foundation')&&!id.includes('-roof')){changedRecords++;if(!old)createdActions++;}
          if(old&&!sameShape&&!translationOnly)for(const mesh of old.meshes){
            if(firstCapture){scene.remove(mesh);mesh.dispose?.()}
            else{
              removing.push(mesh);
              mesh.userData.parts.forEach((p,index)=>{
                const m=new T.Matrix4();mesh.getMatrixAt(index,m);if(Math.abs(m.determinant())<.000001)return;
                jobs.push({record:id,mesh,index,end:p.matrix,delay:.70,span:.28,lift:.3,side:0,remove:true});
              });
            }
          }
          retained.set(id,{signature,shape:JSON.stringify(parts),yShape,meshes:own});
        }
        buildings.push(item);
      }
    }
    for(const [id,old] of retained)if(!keep.has(id)){
      interrupt();
      retained.delete(id);
      if(!firstCapture)for(const mesh of old.meshes)mesh.userData.parts.forEach((p,index)=>jobs.push({record:id,mesh,index,end:p.matrix,delay:0,span:.85,lift:.3,side:0,remove:true}));
      removing.push(...old.meshes);
    }
    captureMeshes=[...retained.values()].flatMap(x=>x.meshes);
    // Removed drafts collapse in place, then are released. Interruption also disposes them.

    const order=[...new Set(jobs.filter(j=>!j.record?.endsWith('foundation')&&!j.record?.endsWith('roof')).map(j=>j.record))];
    if(createdActions>1){
      order.sort((a,b)=>Math.min(...jobs.filter(j=>j.record===a).map(j=>j.end.elements[13]))-Math.min(...jobs.filter(j=>j.record===b).map(j=>j.end.elements[13])));
      for(const j of jobs){const index=order.indexOf(j.record);if(index>=0&&!j.move){j.windowStart=index/order.length;j.windowScale=1/order.length}}
    }
    const duration=createdActions>1?4200:createdActions===1?2700:1500;
    if(interrupted||jobs.length||removing.length)animator.start(jobs,representative,anchor,duration,removing);
    firstCapture=false;
    const locations=new Map();
    for(const b of buildings)for(const level of b.storeys)locations.set(level.action.id,{b,level});
    for(const b of buildings)for(const level of b.storeys)for(const id of level.action.dependsOn||[]){
      const from=locations.get(id);if(!from)continue;
      const p=new T.Vector3(from.b.x+from.level.w*.59,from.level.y,from.b.z+.10);
      const q=new T.Vector3(b.x+level.w*.59,level.y,b.z+.10);
      // A bronze arch runs outside the façade. The arrow points to the dependent storey.
      const rise=Math.max(p.y,q.y)+.72,offset=Math.max(p.x,q.x)+.52;
      const c1=new T.Vector3(offset,rise,p.z+.30),c2=new T.Vector3(offset,rise,q.z+.30);
      const sample=t=>p.clone().multiplyScalar((1-t)**3).addScaledVector(c1,3*(1-t)**2*t).addScaledVector(c2,3*(1-t)*t*t).addScaledVector(q,t**3);
      const material=new T.MeshStandardMaterial({color:'#efc584',emissive:'#78532a',metalness:.6,roughness:.3});
      let last=p;
      for(let i=1;i<=24;i++){
        const next=sample(i/24),vector=next.clone().sub(last),length=vector.length();
        const part=new T.Mesh(new T.CylinderGeometry(.022,.022,length,6),material);
        part.position.copy(last).add(next).multiplyScalar(.5);
        part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),vector.normalize());
        scene.add(part);connections.push(part);last=next;
      }
      const tip=new T.Mesh(new T.CylinderGeometry(0,.09,.23,9),material.clone());
      tip.position.copy(q);tip.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.clone().sub(sample(.97)).normalize());
      scene.add(tip);connections.push(tip);
    }

    dirtyShadows=true;schedule();
  }
  function selectRecord(id){
    const b=buildings.find(b=>b.group.id===id||b.storeys.some(s=>s.action.id===id));
    if(b)focus(b.district,b,b.storeys.find(s=>s.action.id===id));
  }
  function resize() {
    const width=world.clientWidth,height=world.clientHeight;
    if(!width||!height)return;
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(softwareReview?.65:Math.min(Math.max(1.27,devicePixelRatio),1.5,Math.sqrt(1850000/(width*height))));
    renderer.setSize(width,height,false);
    schedule();
  }

  function pick(event) {
    const rect=canvas.getBoundingClientRect();
    cursor.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(cursor,camera);
    let result=null,closest=Infinity;
    for(const building of buildings){
      if(isolated&&building!==isolated&&Math.hypot(building.x-isolated.x,building.z-isolated.z)<=5.0)continue;
      const {x,z,width,depth,height}=building;
      hitBox.min.set(x-width*.52,.055,z-depth*.52);
      hitBox.max.set(x+width*.52,height+.10,z+depth*.52);
      if(!ray.ray.intersectBox(hitBox,intersection))continue;
      const distance=ray.ray.origin.distanceToSquared(intersection);
      if(distance>=closest)continue;
      closest=distance;
      result={building,storey:building.storeys.find(level=>Math.abs(level.y-intersection.y)<level.h*.5)};
    }
    if(result)events.pick(result.building,result.storey);
    else {
      const deck=new T.Plane(new T.Vector3(0,1,0),0);
      if(ray.ray.intersectPlane(deck,intersection)){
       if(Math.hypot(intersection.x,intersection.z)<3.1)events.ethos();
       else{
        const d=districts.find(d=>Math.abs(intersection.x-d.x)<d.footprint/2&&Math.abs(intersection.z-d.z)<d.footprint/2);
        if(d)events.district?.(d);
       }
      }
    }
  }

  let start=null;
  canvas.addEventListener('pointerdown',event=>{cameraFlight=null;start=event.isPrimary?[event.clientX,event.clientY]:null;});
  canvas.addEventListener('pointerup',event=>{
    if(start&&event.button===0&&Math.hypot(event.clientX-start[0],event.clientY-start[1])<6)pick(event);
    start=null;
  });
  canvas.addEventListener('pointercancel',()=>{start=null;});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();events.contextLost();});
  canvas.addEventListener('webglcontextrestored',()=>{dirtyShadows=true;events.contextRestored();schedule();});
  controls.addEventListener('change',schedule);
  let observer;
  function dispose() {
    if(closed)return;
    closed=true;
    cancelAnimationFrame(pending);
    observer?.disconnect();
    animator.dispose();
    for(const m of captureMeshes){m.dispose?.()}
    controls.dispose();
    for(const m of connections){m.geometry.dispose();m.material.dispose();}
    canvas.remove();
    for(const object of [...resources,...assets]){
      if(!object.isInstancedMesh)object.geometry.dispose();
      for(const material of [object.material].flat())material.dispose();
      object.dispose?.();
    }
    selectorMaterial.dispose();
    for(const geometry of Object.values(geometries))geometry.dispose();
    for(const material of new Set(Object.values(library?.materials||{})))material.dispose();
    water.geometry.dispose();
    water.dispose();
    env?.dispose();
    for(const texture of Object.values(maps))texture.dispose();
    key.shadow.dispose();
    for(const cache of captureMaterials)for(const material of cache.values())material.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  signal.addEventListener('abort',dispose,{once:true});

  try {
    const loader=new T.GLTFLoader();
    const textures=new T.TextureLoader();
    const [pavilionFile,harbourFile,abbey]=await Promise.all([

      loader.loadAsync(new URL('./pavilion.glb',import.meta.url).href),
      loader.loadAsync(new URL('./harbour.glb',import.meta.url).href),
      loader.loadAsync(new URL('./abbey.glb',import.meta.url).href),
      ...['ashlar.jpg','setts.jpg','salon.jpg','drapes.jpg','slate.jpg','bough.png','iron.png','marina.hdr','belfast.hdr','venice_sunset_1k.hdr'].map(async file=>{
        const hdr=file.endsWith('.hdr');
        const texture=await (hdr?new T.HDRLoader():textures).loadAsync(new URL(file,import.meta.url).href);
        if(closed){texture.dispose();return;}
        if(hdr)texture.mapping=T.EquirectangularReflectionMapping;
        else{
          texture.colorSpace=T.SRGBColorSpace;
          texture.wrapS=texture.wrapT=T.RepeatWrapping;
        }
        maps[file.split('.')[0]]=texture;
      })
    ]);
    const pavilion=pavilionFile.scene;
    const nave=abbey.scene;
    nave.rotation.y=PI/2;
    nave.scale.setScalar(.263);
    nave.position.set(-shore*.83+.38,1.44,-shore*1.86);
    const treated=new Set();
    nave.traverse(o=>{
      if(!o.isMesh)return;
      const m=o.material;
      for(const t of Object.values(m))if(t?.isTexture){
        if(closed)t.dispose();
        else maps[t.uuid]=t;
      }
      if(closed){m.dispose();o.geometry.dispose();return;}
      if(m.name==='StainedGlass'){m.emissiveMap=m.map;m.emissive.set('#ffe3bc');m.emissiveIntensity=2.4;}
      if(!treated.has(m)){
        planMaterial(m,emphasis,'context');
        treated.add(m);
      }
      o.castShadow=o.receiveShadow=true;
      assets.push(o);
    });
    if(!closed){
      scene.add(nave);
      twilight(scene,resources,extent,maps.belfast,maps.marina);
      const pmrem=new T.PMREMGenerator(renderer);
      env=pmrem.fromEquirectangular(maps.venice_sunset_1k);
      scene.environment=env.texture;
      scene.environmentIntensity=.52;
      pmrem.dispose();
    }
    pavilion.scale.setScalar(1.12);
    library=registerModels(harbourFile.scene,geometries);
    if(closed){
      for(const name of Object.keys(library.materials))geometries[name].dispose();
      for(const material of new Set(Object.values(library.materials)))material.dispose();
    }else{
      const batch=batches(scene,resources,geometries,library,maps,emphasis);
      isolate=batch.isolate;
      buildings=waterfront(scene,resources,batch.add,districts,batch.setOwner);
      batch.finish();
    }
    pavilion.traverse(object=>{
      if(!object.isMesh)return;
      if(closed){object.geometry.dispose();object.material.dispose();return;}
      if(!treated.has(object.material)){
        planMaterial(object.material,emphasis,'context');
        treated.add(object.material);
      }
      object.castShadow=true;
      object.receiveShadow=true;
      assets.push(object);
    });
    if(closed)return null;
    scene.add(pavilion);
    world.prepend(canvas);
    observer=new ResizeObserver(resize);
    observer.observe(world);
    resize();
    overview();
    return {districts,get buildings(){return buildings},projectDistrict(id){const d=districts.find(d=>d.id===id);if(!d)return null;const v=new T.Vector3(d.x+d.footprint*.27,0,d.z+d.footprint*.27).project(camera);return {x:(v.x+1)*world.clientWidth/2,y:(1-v.y)*world.clientHeight/2}},projectRecord(id){const b=buildings.find(b=>b.group.id===id||b.storeys.some(s=>s.action.id===id));if(!b)return null;const level=b.storeys.find(s=>s.action.id===id),v=new T.Vector3(b.x,level?.y??b.height*.5,b.z).project(camera);return {x:(v.x+1)*world.clientWidth/2,y:(1-v.y)*world.clientHeight/2}},zoomBy(f){camera.position.sub(controls.target).multiplyScalar(f).add(controls.target);controls.update();schedule()},focus,overview,setPlanFocus,dispose,syncCapture,selectRecord,focusLift(){const target=animator.inspectionPoint;if(!target)return false;const dir=camera.position.clone().sub(controls.target).normalize();cameraFlight=null;controls.target.copy(target);camera.position.copy(target).addScaledVector(dir,13);controls.update();schedule();return true},skipConstruction:()=>animator.skip(),setConstructionMode:v=>animator.setMode(v),get constructionStatus(){return animator.status},get captureAudit(){return [...retained].map(([id,p])=>({id,meshes:p.meshes.map(m=>m.uuid),instances:p.meshes.reduce((n,m)=>n+m.count,0)}))}};
  } catch(error) {
    dispose();
    throw error;
  }
}
