import * as T from './engine.js';

const noise = `
  float hash21(vec2 p) {
    p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);
  }
  float noise21(vec2 p) {
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),
               mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);
  }
  float fbm(vec2 p) {
    return .56*noise21(p)+.28*noise21(p*2.15+2.)+.16*noise21(p*4.51-1.);
  }
`;

export function detailMaterial(material, kind, maps) {
  const masonry=['limestone','trim','brick','concrete','quay','paving','stone'].includes(kind);
  const interior=kind==='interior'||kind==='contextInterior';
  const metal=kind==='zinc'||kind==='roof';
  const vegetation=kind==='leaf_a';
  if(!masonry&&!interior&&!metal&&!vegetation)return;
  const horizontal=kind==='paving';
  const joints=['limestone','brick','quay','paving'].includes(kind);
  const width=kind==='brick'?.105:kind==='quay'?.64:horizontal?.34:.33;
  const height=kind==='brick'?.049:kind==='quay'?.19:horizontal?.21:.14;
  material.customProgramCacheKey=()=>kind;
  material.onBeforeCompile=shader=>{
    shader.uniforms.fabric={value:maps.drapes};
    shader.uniforms.rooms={value:maps.salon};
    shader.uniforms.rock={value:metal?maps.slate:horizontal?maps.setts:maps.ashlar};
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`
       #include <common>
       varying vec3 vHarbourWorld;
       varying vec3 vHarbourLocal;
    `).replace('#include <begin_vertex>',`
       #include <begin_vertex>
       vec4 harbourPosition=vec4(position,1.);
       #ifdef USE_INSTANCING
       harbourPosition=instanceMatrix*harbourPosition;
       #endif
       vHarbourWorld=(modelMatrix*harbourPosition).xyz;
       vHarbourLocal=position;
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
       #include <common>
       varying vec3 vHarbourWorld;
       varying vec3 vHarbourLocal;
       uniform sampler2D rock, rooms, fabric;
       ${noise}
    `);
    if(interior){
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
         #include <emissivemap_fragment>
         float lightStrip=.42+.58*exp(-11.*(vHarbourLocal.y-.14)*(vHarbourLocal.y-.14));
         float sashVariation=.81+.19*smoothstep(.05,.11,abs(sin(vHarbourLocal.x*42.)));
         float oblique=.82+.18*abs(dot(normalize(vViewPosition),normal));
         vec2 local=vHarbourLocal.xy;
         vec2 windowUV=clamp(local*vec2(1.47,-1.38)+.5,.001,.999);
         vec2 blockID=floor((vHarbourWorld.xz-local.x*vec2(.48)) * 1.15);
         float seed=hash21(blockID+floor(vHarbourWorld.y*1.35));
         vec2 roomUV=clamp(.21+.56*windowUV+.15*normalize(vViewPosition).xy,.002,.998);
         vec3 room=texture2D(rooms,roomUV).rgb;
         float curtain=smoothstep(.26,.38,abs(windowUV.x-.5));
         vec3 cloth=texture2D(fabric,windowUV*vec2(.49,1.)).rgb;
         vec3 lamp=mix(.13+room*3.,cloth*.66,curtain);
         totalEmissiveRadiance*=lamp*lightStrip*sashVariation*oblique*(.45+seed*1.8);
         diffuseColor.rgb*=.16;
      `);
    }else{
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 px=dFdx(vHarbourWorld),py=dFdy(vHarbourWorld);
        vec3 axis=abs(normalize(cross(px,py)));
        vec2 surf=axis.y>.70?vHarbourWorld.xz:vec2(axis.x>axis.z?vHarbourWorld.z:vHarbourWorld.x,vHarbourWorld.y);
        float scaleFilter=1.-smoothstep(.025,.09,max(length(px),length(py)));
        float porous=.86+.28*fbm(surf*${metal?'33.':'24.'})+.12*noise21(surf*145.)*scaleFilter;
        float weather=fbm(surf*2.6+8.);
        float relief=0.;
        ${joints?`
          vec2 block=surf/vec2(${width.toFixed(4)},${height.toFixed(4)});
          block.x+=mod(floor(block.y),2.)*.5;
          vec2 tile=fract(block);
          float joint=min(min(tile.x,1.-tile.x)*1.7,min(tile.y,1.-tile.y));
          float bedding=smoothstep(.025,.095,joint+noise21(surf*90.)*.021);
          porous*=mix(.67+.28*weather,.92+.18*hash21(floor(block)),mix(.8,bedding,scaleFilter));
          relief=bedding*.0024*scaleFilter;
        `:''}
        vec3 grain=texture2D(rock,surf*${horizontal?'.47':metal?'1.4':'.62'}).rgb;
        ${vegetation?'':'diffuseColor.rgb*=.23+grain*3.1;relief+=grain.r*.006;'}
        diffuseColor.rgb*=porous*mix(.85,1.16,weather);
        ${kind==='quay'?'diffuseColor.rgb*=mix(.49,1.,smoothstep(-.43,-.10,vHarbourWorld.y+weather*.09));':''}
        ${vegetation?'diffuseColor.rgb*=.82+.32*noise21(vHarbourWorld.xz*17.+vHarbourWorld.y*13.);':''}
      `);
      if(masonry)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(normal+vec3(-dFdx(relief+weather*.001),dFdy(relief+weather*.001),0.)*58.);
      `);
    }
  };
}

export function twilight(scene,resources,extent,sky,marina) {
  // Belfast sunset. Keep the far shore at the optical horizon as the viewer orbits.
  const material=new T.ShaderMaterial({
    uniforms:{lagoon:{value:sky}},side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);}`,
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D lagoon;
      void main(){
        vec3 d=normalize(ray);
        float u=fract(.51+atan(d.x,-d.z)*.225);
        float v=.501+asin(d.y)*.56;
        vec3 hdr=texture2D(lagoon,vec2(u,max(.5,v))).rgb;
        vec3 dusk=hdr*vec3(.28,.21,.27);
        vec3 horizon=mix(dusk,vec3(.23,.24,.34),1.-smoothstep(-.012,.018,d.y));
        horizon=mix(horizon,vec3(.06,.13,.24),smoothstep(.018,.21,d.y)*.67);
        gl_FragColor=vec4(horizon,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome=new T.Mesh(new T.SphereGeometry(extent*6,64,32),material);
  dome.frustumCulled=false;
  dome.renderOrder=-100;
  scene.add(dome);
  resources.push(dome);

  // A distant photographic shore in the reflection pass too. Keep its foot
  // on the water plane. The upper edge dissolves into the sunset dome.
  const coast=new T.Mesh(new T.CylinderGeometry(extent*3.35,extent*3.35,extent*1.29,96,1,true),
    new T.ShaderMaterial({
      side:T.BackSide,transparent:true,depthWrite:false,
      uniforms:{harbour:{value:marina},radius:{value:extent*3.35}},
      vertexShader:`varying vec3 shore;
        void main(){shore=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`
        uniform sampler2D harbour;
        uniform float radius;
        varying vec3 shore;
        void main(){
          float h=shore.y/radius+.18;
          float t=atan(shore.x,-shore.z)*.31831;
          float u=.19+.57*abs(fract(.65+t*.5)*2.-1.);
          vec3 photo=texture2D(harbour,vec2(u,.493+h*.78)).rgb;
          vec3 haze=mix(vec3(.099,.126,.205),vec3(.295,.238,.265),smoothstep(-.72,.84,t));
          vec3 color=photo*vec3(.77,.60,.48)+haze*.62;
          gl_FragColor=vec4(color,.94*(1.-smoothstep(.044,.195,h)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
  coast.position.y=extent*3.35*.18-.34;
  coast.renderOrder=-90;
  scene.add(coast);
  resources.push(coast);
}

export function basin() {
  const base=T.Reflector.ReflectorShader;
  const shader={
    ...base,
    vertexShader:base.vertexShader.replace('varying vec4 vUv;', 'varying vec4 vUv; varying vec3 surface;')
      .replace('vUv = textureMatrix','surface=(modelMatrix*vec4(position,1.)).xyz; vUv = textureMatrix'),
    fragmentShader:`
      uniform sampler2D tDiffuse;
      varying vec4 vUv;
      varying vec3 surface;
      ${noise}
      void main(){
        vec2 p=surface.xz;
        vec3 eye=cameraPosition-surface;
        float distanceToEye=length(eye);
        vec3 v=eye/distanceToEye;
        float fade=1.-smoothstep(18.,100.,distanceToEye);
        float turbulence=fbm(p*.56);
        p+=.16*vec2(fbm(p*2.1),fbm(p*4.));
        float phase1=dot(p,vec2(.71,4.9))+turbulence*5.;
        float phase2=dot(p,vec2(2.1,-7.8))+fbm(p*.83+9.)*3.;
        float phase3=dot(p,vec2(-4.3,16.5))+turbulence*9.;
        vec2 slopes=vec2(.023,.046)*sin(phase1)+vec2(.023,-.039)*sin(phase2);
        slopes+=fade*vec2(-.026,.042)*sin(phase3);
        slopes+=fade*(vec2(fbm(p*vec2(5.,18.)),fbm(p*vec2(3.,24.)+1.))-.5)*.20;
        vec3 normal=normalize(vec3(slopes.x,1.,slopes.y));
        float facing=clamp(dot(v,normal),0.,1.);
        float fresnel=.028+.972*pow(1.-facing,4.5);
        vec2 uv=vUv.xy/vUv.w;
        uv+=slopes*vec2(.026,.038)*mix(.24,1.,fade);
        vec3 reflected=texture2D(tDiffuse,clamp(uv,.001,.999)).rgb;
        reflected=reflected/(1.+reflected*.98);
        vec3 water=mix(vec3(.004,.016,.031),vec3(.012,.047,.071),turbulence*.75);
        float sheen=pow(max(0.,dot(reflect(-v,normal),normalize(vec3(-.04,.125,-.995)))),55.);
        float fine=fade*pow(.5+.5*sin(phase3),12.)*(.15+.85*turbulence);
        vec3 color=mix(water,reflected*vec3(.54,.72,.89),clamp(.25+fresnel*.58,.0,.80));
        color+=vec3(.38,.14,.057)*sheen+vec3(.007,.013,.023)*fine;
        float mist=smoothstep(69.,174.,distanceToEye);
        color=mix(color,vec3(.105,.127,.18),mist*.91);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  };
  const water=new T.Reflector(new T.PlaneGeometry(2600,2600),{
    textureWidth:new URLSearchParams(location.search).has("review")?320:896,textureHeight:new URLSearchParams(location.search).has("review")?192:576,multisample:0,clipBias:.002,shader,
  });
  water.rotation.x=-Math.PI/2;
  water.position.y=-.34;
  return water;
}
