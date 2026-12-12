import * as THREE from 'three';
import { random, noise, smooth, lerp } from './world-data.js';
import { animateKelp } from './kelp-motion.js';
import { animateTree } from './tree-motion.js';

function texture(canvas, repeatX = 1, repeatY = 1) {
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = 8;
  return map;
}

export function createAssetMaterials(time) {
  const kelpDiver = { value: new THREE.Vector4(0, 0, 0, 0) };
  const textureStatus={loaded:[],failed:[]},maps={},loads=[],loader=new THREE.TextureLoader();
  function placeholder(rgb){
    const map=new THREE.DataTexture(new Uint8Array([...rgb,255]),1,1);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;map.needsUpdate=true;return map;
  }
  for(const name of['silt','limestone','marble','bronze','timber','alloy','ice']){
    maps[name]={color:{value:placeholder([255,255,255])},detail:{value:placeholder([128,204,255])}};
    for(const channel of['color','detail']){
      const file=`${name}-${channel}.${channel==='color'?'jpg':'png'}`;
      loads.push(loader.loadAsync(`/textures/${file}`).then(map=>{
        map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;
        // Albedo is decoded explicitly by the custom sampler on both WebGL versions.
        map.colorSpace=THREE.NoColorSpace;
        const old=maps[name][channel].value;maps[name][channel].value=map;old.dispose();
        textureStatus.loaded.push(file);
      }).catch(()=>textureStatus.failed.push(file)));
    }
  }
  const ready=Promise.all(loads);
  const corallites=new Uint8Array(256*256*4);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const row=Math.floor(y/32),u=((x+(row%2)*16)%32)/32-.5,v=(y%32)/32-.5,d=Math.hypot(u,v);
    const ridges=Math.cos(Math.atan2(v,u)*12)*.025;
    const h=.55+.35*Math.exp(-(((d-.29)*12)**2))-.35*Math.exp(-d*d*65)+ridges;
    const i=(y*256+x)*4;
    corallites[i]=corallites[i+1]=corallites[i+2]=Math.max(0,Math.min(255,h*255));corallites[i+3]=255;
  }
  const polypMap=new THREE.DataTexture(corallites,256,256);polypMap.wrapS=polypMap.wrapT=THREE.RepeatWrapping;
  polypMap.generateMipmaps=true;polypMap.minFilter=THREE.LinearMipmapLinearFilter;polypMap.magFilter=THREE.LinearFilter;polypMap.needsUpdate=true;
  maps.coral={color:{value:polypMap},detail:{value:polypMap}};
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d'), data = ctx.createImageData(512, 512), rng = random(9912);
  function tileNoise(x, y, scale, seed = 0) {
    const u = smooth(0, 512, x), v = smooth(0, 512, y);
    return lerp(
      lerp(noise(x / scale + seed, y / scale), noise((x - 512) / scale + seed, y / scale), u),
      lerp(noise(x / scale + seed, (y - 512) / scale), noise((x - 512) / scale + seed, (y - 512) / scale), u),
      v,
    );
  }
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const n = tileNoise(x, y, 39), micro = rng();
    const ridge = Math.abs(Math.sin(x / 512 * Math.PI * 14 + tileNoise(x, y, 71, 8) * 10 + y / 512 * Math.PI * 4));
    const i = (x + y * 512) * 4;
    data.data[i] = 60 + n * 115 + micro * 65;
    data.data[i + 1] = 40 + tileNoise(x, y, 121, 18) * 185;
    data.data[i + 2] = 40 + ridge * 135 + micro * 45;
    data.data[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  const surface = texture(canvas);
  function woodMap(bark = false) {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const context = c.getContext('2d'), image = context.createImageData(512, 512), rand = random(bark ? 21 : 22);
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
      const wave = x + noise(x / 81, y / 210) * 43;
      const fine = Math.sin(wave * (bark ? .35 : .8) + Math.sin(y * .016) * 2);
      const n = noise(x / 15, y / 135), grain = rand() * .12;
      const value = .45 + n * .36 + fine * .085 + grain;
      const base = bark ? [103, 95, 74] : [158, 133, 95], i = (x + y * 512) * 4;
      for (let channel = 0; channel < 3; channel++) image.data[i + channel] = base[channel] * value * 1.45;
      image.data[i + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    context.strokeStyle = bark ? '#292b2260' : '#3a37243c'; context.lineWidth = bark ? 3 : 1;
    for (let i = 0; i < 80; i++) {
      const x = rand() * 512, y = rand() * 512;
      context.beginPath(); context.moveTo(x, y); context.bezierCurveTo(x + 2, y + 20, x - 3, y + 50, x + 1, y + 80 + rand() * 140); context.stroke();
    }
    const map = texture(c, bark ? 2 : 1, bark ? 2 : 1); map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }
  const bark = woodMap(true);
  const needles = document.createElement('canvas'); needles.width = 256; needles.height = 512;
  const nc = needles.getContext('2d'), nr = random(72);
  nc.fillStyle = '#91aa78c0'; nc.beginPath(); nc.moveTo(128, 5);
  for (let i = 1; i <= 32; i++) {
    const y = i / 32 * 508, width = Math.sin(y / 520 * Math.PI) * (58 + nr() * 22);
    nc.lineTo(128 + width, y);
  }
  for (let i = 32; i >= 0; i--) {
    const y = i / 32 * 508, width = Math.sin(y / 520 * Math.PI) * (58 + nr() * 22);
    nc.lineTo(128 - width, y);
  }
  nc.closePath(); nc.fill();
  nc.strokeStyle = '#b7c798'; nc.lineWidth = 3; nc.beginPath(); nc.moveTo(128, 512); nc.lineTo(128, 10); nc.stroke();
  for (let i = 0; i < 78; i++) {
    const y = 20 + i * 6.1, width = Math.sin(y / 520 * Math.PI) * 115;
    for (const sign of [-1, 1]) {
      const tipX = 128 + sign * width * (.72 + nr() * .28), tipY = y - 21 - nr() * 24;
      nc.strokeStyle = ['#afc79b', '#e1e4b7', '#729268', '#8ba677'][i % 4]; nc.lineWidth = 2.2 + nr() * 2.4;
      nc.beginPath(); nc.moveTo(128, y + 6); nc.quadraticCurveTo(128 + sign * width * .45, y - 3, tipX, tipY); nc.stroke();
    }
  }
  const needleMap = texture(needles); needleMap.colorSpace = THREE.SRGBColorSpace;
  const leaves = document.createElement('canvas'); leaves.width = leaves.height = 256;
  const lc = leaves.getContext('2d'), lr = random(731);
  for (let i = 0; i < 75; i++) {
    const a = lr() * Math.PI * 2, r = Math.sqrt(lr()), px = 128 + Math.cos(a) * r * 95, py = 129 + Math.sin(a) * r * 91;
    lc.strokeStyle = '#6f8054'; lc.lineWidth = 1.4;
    lc.beginPath(); lc.moveTo(128, 244); lc.quadraticCurveTo(128, py + 18, px, py); lc.stroke();
    lc.save(); lc.translate(px, py); lc.rotate(a + .5);
    lc.fillStyle = ['#b2c58d', '#d2d7a2', '#91ae7c', '#c4ce97'][i % 4];
    lc.beginPath(); lc.ellipse(0, 0, 8 + lr() * 5, 14 + lr() * 6, 0, 0, Math.PI * 2); lc.fill();
    lc.strokeStyle = '#e0e1b5'; lc.lineWidth = .8;
    lc.beginPath(); lc.moveTo(0, -12); lc.lineTo(0, 12); lc.stroke(); lc.restore();
  }
  const treeLeafMap = texture(leaves); treeLeafMap.colorSpace = THREE.SRGBColorSpace;

  function organic(color, options = {}) {
    const { microBump = .025, finish = null, textureScale = .5, ...standardOptions } = options;
    const material = new THREE.MeshStandardMaterial({ color, roughness: .92, ...standardOptions });
    const terrain=finish==='terrain',image=finish?maps[terrain?'silt':finish]:null;
    material.extensions = { derivatives: true };
    material.userData.finish=finish;
    material.customProgramCacheKey=()=>`stillwater-surface-v5-${finish||'procedural'}`;
    material.onBeforeCompile = shader => {
      shader.uniforms.uSurface = { value: surface };
      shader.uniforms.uOrganicBump = { value: microBump };
      if(image){
        shader.uniforms.uFinishColor=image.color;shader.uniforms.uFinishDetail=image.detail;
        shader.uniforms.uFinishScale={value:textureScale};
        if(terrain){shader.uniforms.uCliffColor=maps.limestone.color;shader.uniforms.uCliffDetail=maps.limestone.detail;}
      }
      shader.vertexShader = 'varying vec3 vOrganicWorld; varying vec3 vOrganicNormal;\n' + shader.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 organicPosition = vec4(transformed, 1.);
        vec3 organicNormal = normal;
        #ifdef USE_INSTANCING
          organicPosition = instanceMatrix * organicPosition;
          organicNormal = mat3(instanceMatrix) * organicNormal;
        #endif
        vOrganicWorld = (modelMatrix * organicPosition).xyz;
        vOrganicNormal = normalize(mat3(modelMatrix) * organicNormal);
      `);
      shader.fragmentShader = `uniform sampler2D uSurface; uniform float uOrganicBump; varying vec3 vOrganicWorld; varying vec3 vOrganicNormal;
        vec3 triplanarSample(sampler2D source, vec3 p) {
          vec3 weights = pow(abs(normalize(vOrganicNormal)), vec3(5.));
          weights /= max(.001, weights.x + weights.y + weights.z);
          return texture2D(source, p.yz).rgb * weights.x
            + texture2D(source, p.xz).rgb * weights.y
            + texture2D(source, p.xy).rgb * weights.z;
        }\n` + shader.fragmentShader;
      if(image)shader.fragmentShader=`uniform sampler2D uFinishColor; uniform sampler2D uFinishDetail; uniform float uFinishScale;
        ${terrain?'uniform sampler2D uCliffColor; uniform sampler2D uCliffDetail;':''}
        vec3 finishLinear(vec3 rgb){
          return mix(rgb/12.92,pow((rgb+.055)/1.055,vec3(2.4)),step(vec3(.04045),rgb));
        }\n`+shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec3 organicGrain = triplanarSample(uSurface,vOrganicWorld * .21);
        vec3 organicMacro = triplanarSample(uSurface,vOrganicWorld * .027 + vec3(7.3,11.1,3.8));
        ${image?`
          vec3 finishPoint=vOrganicWorld*uFinishScale+(organicMacro-.5)*${finish==='timber'?'.045':'.32'};
          vec3 finishColor=triplanarSample(uFinishColor,finishPoint);
          vec3 finishDetail=triplanarSample(uFinishDetail,finishPoint);
          ${terrain?`
            float cliff=smoothstep(.15,.55,1.-abs(normalize(vOrganicNormal).y)+organicGrain.g*.1);
            finishColor=mix(finishColor,triplanarSample(uCliffColor,vOrganicWorld*.32+(organicMacro-.5)*.32),cliff);
            finishDetail=mix(finishDetail,triplanarSample(uCliffDetail,vOrganicWorld*.32+(organicMacro-.5)*.32),cliff);
            float grass=smoothstep(-.4,2.,vOrganicWorld.y)*(1.-cliff);
            finishColor=mix(finishColor,vec3(.98),grass);
            finishDetail=mix(finishDetail,vec3(.5,.9,0.),grass);
          `:''}
          ${finish==='limestone'||terrain?`
            float rockWarp=sin(vOrganicWorld.x*.037+vOrganicWorld.z*.051)*.85
              +sin(vOrganicWorld.z*.083-vOrganicWorld.y*.025)*.38;
            float rockU=vOrganicWorld.x*.81+vOrganicWorld.z*.59;
            float rockV=vOrganicWorld.z*.81-vOrganicWorld.x*.59;
            float bed=(vOrganicWorld.y+rockU*.085-rockV*.045+rockWarp)/8.5;
            float footprint=max(fwidth(bed),.003);
            float joint=(1.-smoothstep(.025,.025+footprint*1.5,abs(fract(bed)-.5)))
              *(1.-smoothstep(.16,.5,footprint));
            float fault=rockU/17.+vOrganicWorld.y*.018+rockWarp*.12;
            float faultWidth=max(fwidth(fault),.003);
            float faultEdge=min(fract(fault),1.-fract(fault));
            float fracture=(1.-smoothstep(.018,.018+faultWidth*1.5,faultEdge))
              *(1.-smoothstep(.12,.4,faultWidth));
            float wall=1.-pow(abs(normalize(vOrganicNormal).y),3.);
            float rockFinish=wall*${terrain?'cliff':'1.'};
            finishColor*=1.-(joint*.11+fracture*.08)*rockFinish;
            finishDetail.g=mix(finishDetail.g,max(finishDetail.g,.84),rockFinish*.35);
            float encrust=smoothstep(.57,.76,organicMacro.g+organicGrain.g*.15)*smoothstep(-.2,.7,vOrganicNormal.y)*(1.-smoothstep(-.5,1.,vOrganicWorld.y));
            finishColor=mix(finishColor,finishColor*vec3(.76,.88,.68),encrust*.3);
          `:''}
          ${finish==='bronze'?`
            float patina=smoothstep(.42,.74,organicMacro.g*.7+finishDetail.r*.3);
            finishColor=mix(finishColor,finishColor*vec3(.56,.91,.81),patina*.38);
          `:''}
          ${finish==='marble'?`
            float veinPhase=vOrganicWorld.y*2.7+organicMacro.r*9.+organicGrain.g*2.;
            float veinWidth=max(fwidth(veinPhase),.025);
            float mineralVein=(1.-smoothstep(.055,.055+veinWidth,abs(sin(veinPhase))))*(1.-smoothstep(.25,1.2,veinWidth));
            finishColor=mix(finishColor,finishColor*vec3(.68,.75,.73),mineralVein*.3);
          `:''}
          diffuseColor.rgb*=finishLinear(finishColor)*(.92+organicGrain.g*.16);
        `:`
          diffuseColor.rgb *= .82 + organicGrain.r * .18 + organicMacro.g*.12;
          float algae = smoothstep(.6,.9,organicGrain.g) * smoothstep(-.1,.8,vOrganicNormal.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.72,.9,.65), algae*.22);
        `}
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        ${image?'roughnessFactor=clamp(roughnessFactor*(.65+finishDetail.g*.55),.08,1.);':''}
        ${finish==='bronze'?'roughnessFactor=mix(roughnessFactor*.68,.94,patina);':''}
      `).replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        ${image?'metalnessFactor*=finishDetail.b;':''}
        ${finish==='bronze'?'metalnessFactor*=1.-patina*.85;':''}
      `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float detailFootprint=max(length(dFdx(vOrganicWorld)),length(dFdy(vOrganicWorld)))*${image?'uFinishScale':'1.'};
        float detailFade=1.-smoothstep(.025,.16,detailFootprint);
        float organicHeight = ${image?'(finishDetail.r*3.+organicGrain.r*.08)':'(organicGrain.r + organicGrain.b * .27)'} * uOrganicBump * detailFade;
        vec3 organicDx = dFdx(-vViewPosition), organicDy = dFdy(-vViewPosition);
        vec3 organicR1 = cross(organicDy, normal), organicR2 = cross(normal, organicDx);
        float organicDet = dot(organicDx, organicR1);
        normal = normalize(abs(organicDet) * normal - sign(organicDet) * (dFdx(organicHeight) * organicR1 + dFdy(organicHeight) * organicR2));
      `);
    };
    return material;
  }
  const textured=(finish,color='#ffffff',options={})=>organic(color,{finish,...options});
  function plant(color, options = {}, kelp = false, tree = false) {
    const material = new THREE.MeshStandardMaterial({ color, roughness: .76, side: THREE.DoubleSide, ...options });
    material.extensions = { derivatives: true };
    material.customProgramCacheKey = () => 'stillwater-plant-v2';
    const animateBlade = shader => {
      shader.uniforms.uPlantTime = time;
      shader.vertexShader = 'uniform float uPlantTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float plantPhase = instanceMatrix[3].x*.31 + instanceMatrix[3].z*.23;
        transformed.x += sin(uPlantTime*.62 + plantPhase + position.y*2.7) * position.y*.13;
        transformed.z += cos(uPlantTime*.43 + plantPhase + position.y*3.1) * position.y*.075;
        ${kelp?'transformed.z += sin(position.y*10.+plantPhase+uPlantTime*.9)*abs(position.x)*position.y*.13;':''}
      `);
    };
    material.onBeforeCompile = shader => {
      animateBlade(shader);
      shader.vertexShader = 'varying vec2 vPlantUv; varying float vPlantPhase;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vPlantUv = uv;
        vPlantPhase = instanceMatrix[3].x*.31 + instanceMatrix[3].z*.23;
      `);
      shader.fragmentShader = 'varying vec2 vPlantUv; varying float vPlantPhase;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float ribWidth=max(.015,fwidth(vPlantUv.x)*1.5);
        float leafRib=1.-smoothstep(0.,ribWidth,abs(vPlantUv.x-.5));
        float veinPhase=vPlantUv.y*78.-abs(vPlantUv.x-.5)*25.;
        float veinAA=max(.025,fwidth(veinPhase));
        float vein=(1.-smoothstep(.1,.1+veinAA,abs(sin(veinPhase))))*(1.-smoothstep(.35,1.5,veinAA));
        float edge = pow(abs(vPlantUv.x-.5)*2.,3.);
        float shade = .68 + sin(vPlantPhase*1.7)*.12 + vPlantUv.y*.28 + edge*.25;
        diffuseColor.rgb *= shade;
        diffuseColor.rgb += vec3(.09,.13,.035)*(leafRib*.65+vein*.22);
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+edge*.12+vein*.08,.32,.94);
      `).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          float throughLeaf=pow(max(0.,-dot(normal,directionalLights[0].direction)),2.);
          reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*throughLeaf*.075;
        #endif
      `);
    };
    if(kelp){
      animateKelp(material,time,kelpDiver);
      material.userData.animateDepth=depth=>{
        depth.onBeforeCompile=animateBlade;
        animateKelp(depth,time,kelpDiver);
      };
    }
    if(tree){
      material.userData.animateDepth=depth=>{
        const compile=depth.onBeforeCompile,key=depth.customProgramCacheKey();
        depth.onBeforeCompile=(shader,renderer)=>{compile.call(depth,shader,renderer);animateBlade(shader);};
        depth.customProgramCacheKey=()=>`stillwater-tree-blade-v1-${key}`;
      };
      animateTree(material,time);
    }
    return material;
  }
  return {
    surface, organic, textured, plant, ready, textureStatus, kelpDiver,
    rock: textured('limestone','#b4c0b9',{textureScale:.33,microBump:.045}),
    rubble: textured('limestone','#e2dfcb',{textureScale:.65,microBump:.035}),
    wood: textured('timber','#efe8d8',{textureScale:.65,microBump:.018}),
    darkWood: textured('timber','#8d8777',{textureScale:.65,microBump:.025}),
    bark: new THREE.MeshStandardMaterial({ map: bark, bumpMap: bark, bumpScale: .17, roughness: .97 }),
    needles: plant('#ffffff', { map: needleMap, alphaTest: .35, alphaToCoverage: true }),
    treeBark: animateTree(new THREE.MeshStandardMaterial({ map: bark, bumpMap: bark, bumpScale: .17, roughness: .97 }), time),
    treeNeedles: plant('#ffffff', { map: needleMap, alphaTest: .35, alphaToCoverage: true }, false, true),
    treeLeaves: plant('#ffffff', { map: treeLeafMap, alphaTest: .35, alphaToCoverage: true }, false, true),
    kelp: plant('#d9dfb6', {roughness:.48}, true),
    kelpStem: animateKelp(new THREE.MeshStandardMaterial({ color: '#859450', roughness: .65 }), time, kelpDiver),
    grass: plant('#c1d5b6'),
    coral: textured('coral','#ffffff', { vertexColors: true, roughness: .86, textureScale:7,microBump:.065 }),
    ice: textured('ice','#dff7ff',{roughness:.22,metalness:.05,textureScale:.7,microBump:.028}),
    sponge: organic('#ffffff', { vertexColors: true, roughness: .93, microBump: .025 }),
    metal: textured('alloy','#9ba9a5',{metalness:.6,roughness:.65,textureScale:1.2,microBump:.008}),
    brass: textured('bronze','#f1d8a4',{metalness:.68,roughness:.6,textureScale:1.8,microBump:.012}),
    stone: textured('limestone','#deded0',{textureScale:.75,microBump:.025}),
    marble: textured('marble','#f2edd9',{textureScale:.75,microBump:.008}),
    ceramic: textured('marble','#bf9271',{textureScale:1.4,microBump:.012}),
    ink: new THREE.MeshStandardMaterial({color:'#263631',roughness:.82}),
  };
}
