import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { buildTerrain } from './terrain.js';
import { random, floorHeight, clamp, lightAt, caveAt, CAVE_HABITATS } from './world-data.js';
import { createAssetMaterials } from './asset-materials.js';
import { createEnvironmentDetails } from './environment-details.js';
import { createSetpieces, equipExplorer } from './setpieces.js';
import { createWater } from './water.js';
import { createWorldProps } from './world-props.js';
import { createRelicModel } from './treasure-models.js';
import { createFinaleScene } from './finale-scene.js';
import { createWildlifeSchool, FISH_HABITATS } from './wildlife-motion.js';
import { createCaveWildlife } from './cave-wildlife.js';
import { mountainCaveAt } from './mountain-caves.js';
import { createMountainCaveDetails } from './mountain-cave-details.js';

export function createScene(canvas, relicData) {
  const options = { canvas, antialias: true, powerPreference: 'high-performance' };
  if (new URLSearchParams(location.search).get('webgl') === '1') options.context = canvas.getContext('webgl', options);
  const renderer = new THREE.WebGLRenderer(options);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#a9c8bc');
  scene.fog = new THREE.FogExp2('#a9c8bc', .0017);
  const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, .15, 1100);
  const sun = new THREE.DirectionalLight('#fff0c8', 3.2);
  sun.position.set(-100, 160, -80); scene.add(sun);
  const ambient = new THREE.HemisphereLight('#b7e5df', '#34493e', 2);
  scene.add(ambient);
  const timeUniform = { value: 0 };
  const materials = createAssetMaterials(timeUniform);
  const previousDiver = new THREE.Vector3();
  let wakeStrength = 0;
  const terrain = buildTerrain();
  terrain.material.dispose();
  terrain.material = materials.textured('terrain','#ffffff', { vertexColors: true, side: THREE.DoubleSide, textureScale:.22,microBump: .075 });
  terrain.traverse(part => { if (part.isMesh) part.material = terrain.material; });
  scene.add(terrain);
  const rng = random();
  const organicCompile = terrain.material.onBeforeCompile;
  terrain.material.onBeforeCompile = shader => {
    organicCompile(shader);
    shader.uniforms.uTime = timeUniform;
    shader.vertexShader = 'attribute vec3 caveClimate; varying vec3 vCaveClimate; varying vec3 vWorld;\n' + shader.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz; vCaveClimate=caveClimate;');
    shader.fragmentShader = 'uniform float uTime; varying vec3 vCaveClimate; varying vec3 vWorld;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float ripple = sin(vWorld.x * .65 + sin(vWorld.z * .48 + uTime * .4) * 2.0 + uTime * .5)
        * sin(vWorld.z * .7 + sin(vWorld.x * .32 - uTime * .35) * 2.0);
      float caustic = pow(max(0.0, ripple), 7.0) * .28 * exp(min(0.0, vWorld.y) * .018);
      if(vWorld.y < 0.0) {
        diffuseColor.rgb *= mix(vec3(1.), vec3(.34,.62,.65), 1.-exp(vWorld.y*.019));
        diffuseColor.rgb += vec3(caustic * .7, caustic, caustic * .8);
      }
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.88,.98)*(.76+organicGrain.g*.22),vCaveClimate.x*.9);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.47,.42,.53),vCaveClimate.y);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.72,.86,.48),vCaveClimate.z*.7);
    `);
  };
  const water = createWater(renderer, camera, timeUniform, materials.surface);
  const details = createEnvironmentDetails(scene, terrain, materials, relicData);
  if (!renderer.capabilities.isWebGL2) details.setQuality(true);
  if (details.lowQuality) renderer.setPixelRatio(1);
  createSetpieces(scene, materials);
  const features = createWorldProps(scene, materials);
  const mountainDetails=createMountainCaveDetails(scene,materials);
  const wildlife=createCaveWildlife(scene,materials);
  const finaleScene=createFinaleScene(materials);
  // Buoys and the guide line establish a continuous route from shore into deep water.
  for (const z of [111,83,56,28,-1,-30,-60,-88]) {
    const buoy=new THREE.Mesh(new THREE.SphereGeometry(.65,28,20),new THREE.MeshStandardMaterial({color:'#edb569',emissive:'#9d6130',emissiveIntensity:.2,roughness:.47}));
    buoy.position.set(10,0,z);scene.add(buoy);
    const belt=new THREE.Mesh(new THREE.TorusGeometry(.64,.06,8,32),materials.wood);belt.rotation.x=Math.PI/2;buoy.add(belt);
    const points=[new THREE.Vector3(10,0,z),new THREE.Vector3(10,floorHeight(10,z)+1,z)];
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:'#afa784',transparent:true,opacity:.6})));
  }
  const rayMaterial=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
    uniforms:{uStrength:{value:.04}},
    vertexShader:`varying vec2 vUv; varying vec3 vNormal; varying vec3 vWorld;
      void main(){vUv=uv;vNormal=normalize(mat3(modelMatrix)*normal);vWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);}`,
    fragmentShader:`uniform float uStrength; varying vec2 vUv; varying vec3 vNormal; varying vec3 vWorld;
      void main(){
        float softEdge=pow(abs(dot(normalize(vNormal),normalize(cameraPosition-vWorld))),1.7);
        float ends=smoothstep(0.,.2,vUv.y)*(1.-smoothstep(.85,1.,vUv.y));
        float distanceFade=exp(-length(cameraPosition-vWorld)*.018);
        gl_FragColor=vec4(.7,.88,.69,uStrength*softEdge*ends*distanceFade);
      }`
  });
  const shafts=new THREE.Group();scene.add(shafts);
  for(const [x,z,height,base] of [[-98,-12,39,-32],[-94,-10,38,-32],[-235,80,28,-28],[-50,35,28,-28],[12,75,24,-24],[35,25,32,-32]]) {
    const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.7,5,height,16,1,true),rayMaterial);shaft.position.set(x,base+height/2,z);shaft.rotation.z=.09;shafts.add(shaft);
  }
  const relics = new Map();
  for(const relic of relicData){
    if(mountainDetails.models.has(relic.id))continue;
    const lod=new THREE.LOD();lod.addLevel(createRelicModel(relic,materials),0);lod.addLevel(createRelicModel(relic,materials,true),35);
    lod.position.set(...relic.position);lod.rotation.y=Number(relic.id.split('-').at(-1))*2.399;scene.add(lod);relics.set(relic.id,lod);
  }
  const positions=new Float32Array(3000*3);
  for(let i=0;i<3000;i++){positions[i*3]=(rng()-.5)*120;positions[i*3+1]=(rng()-.5)*65;positions[i*3+2]=(rng()-.5)*120;}
  const speck=document.createElement('canvas');speck.width=speck.height=32;
  const speckContext=speck.getContext('2d'),gradient=speckContext.createRadialGradient(16,16,0,16,16,16);
  gradient.addColorStop(0,'#ffffff');gradient.addColorStop(.3,'#ffffffb0');gradient.addColorStop(1,'#ffffff00');
  speckContext.fillStyle=gradient;speckContext.fillRect(0,0,32,32);
  const particles=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(positions,3)),new THREE.PointsMaterial({map:new THREE.CanvasTexture(speck),color:'#d2e5b7',size:.13,transparent:true,opacity:.45,depthWrite:false}));scene.add(particles);
  const lamp=new THREE.SpotLight('#d5efe4',0,48,.58,.7,1.25);scene.add(lamp,lamp.target);
  const fish=[],fishMotion=createWildlifeSchool(),mixers=[],modelStatus={loaded:[],failed:[]};
  const loader=new GLTFLoader();
  function fit(object,size){object.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(object),s=new THREE.Vector3();bounds.getSize(s);object.scale.multiplyScalar(size/Math.max(s.x,s.y,s.z));return object;}
  const assetsReady=Promise.all([
    loader.loadAsync('/models/barramundi.glb').then(gltf=>{
      fit(gltf.scene,2.3);
      for(let i=0;i<22;i++){const m=gltf.scene.clone(true),group=i<11?0:1;scene.add(m);fish.push({object:m,motion:fishMotion.add({...FISH_HABITATS[group],group})});}
      // An oversized, slow-moving specimen is the hollow's non-hostile resident.
      const guardian=gltf.scene.clone(true);guardian.scale.multiplyScalar(3.2);scene.add(guardian);fish.push({object:guardian,motion:fishMotion.add({...FISH_HABITATS[2],group:2})});
      for(const f of fish){f.object.position.copy(f.motion.position);f.object.visible=f.motion.active;}
      modelStatus.loaded.push('barramundi');
    }).catch(()=>modelStatus.failed.push('barramundi')),
    loader.loadAsync('/models/explorer.glb').then(gltf=>{
      const model=fit(clone(gltf.scene),3.7);model.position.set(-2,2.7,148);model.rotation.y=Math.PI;scene.add(model);
      equipExplorer(model,materials);
      if(gltf.animations.length){const mixer=new THREE.AnimationMixer(model);mixer.clipAction(gltf.animations[0]).play();mixers.push(mixer);}
      modelStatus.loaded.push('explorer');
    }).catch(()=>modelStatus.failed.push('explorer')),
    loader.loadAsync('/models/lantern.glb').then(gltf=>{
      fit(gltf.scene,1.5);for(const [x,y,z] of [[3,3,125],[-3,3,149],[9,9,175]]){const m=gltf.scene.clone(true);m.position.set(x,y,z);scene.add(m);const light=new THREE.PointLight('#ffd18c',8,14,1.4);light.position.set(x,y+1,z);scene.add(light);}modelStatus.loaded.push('lantern');
    }).catch(()=>modelStatus.failed.push('lantern')),
    materials.ready,
  ]);
  const skyDay=new THREE.Color('#b2cbbf'),skyNight=new THREE.Color('#101e34'),fogColor=new THREE.Color();
  function update(time,dt,env) {
    timeUniform.value=time;
    if(env.finale){finaleScene.render(renderer,env.finale.id,env.finale.progress,env.finale.reduced,env.state.profile?.rebirths||0);return;}
    const daylight=clamp(Math.sin((env.hour-6)/12*Math.PI)*1.3,0,1);
    const underwater=camera.position.y<-.3,indoor=mountainCaveAt(...camera.position.toArray());
    const wake=env.diver&&underwater&&dt>0?Math.min(1,camera.position.distanceTo(previousDiver)/(dt*6)):0;
    wakeStrength=THREE.MathUtils.lerp(wakeStrength,wake,1-Math.exp(-dt*5));
    materials.kelpDiver.value.set(camera.position.x,camera.position.y,camera.position.z,wakeStrength);
    previousDiver.copy(camera.position);
    const light=underwater||indoor?lightAt(...camera.position.toArray(),daylight):.3+daylight*.7;
    sun.intensity=3*light;ambient.intensity=.12+light*1.8;
    sun.position.set(Math.cos(env.hour/24*Math.PI*2)*150,Math.max(15,daylight*170),-90);
    water.uniforms.uSun.value=daylight;
    water.uniforms.uMurk.value=env.murk;
    water.uniforms.uSky.value.copy(skyNight).lerp(skyDay,daylight);
    if(underwater){
      const cave=caveAt(...camera.position.toArray()),habitat=cave?.cliff?CAVE_HABITATS[cave.habitat]:null;
      fogColor.set(habitat?.fog||env.region.fog).multiplyScalar(.18+light*.85);
      scene.fog.color.copy(fogColor);scene.background.copy(fogColor);
      scene.fog.density=(habitat?.murk||env.region.murk)+env.murk*.055;
      particles.visible=true;particles.position.set(camera.position.x, camera.position.y+Math.sin(time*.06)*2,camera.position.z);
      particles.material.opacity=.15+env.murk*.5;
    }else if(indoor){
      scene.background.set('#131a1c');scene.fog.color.copy(scene.background);scene.fog.density=.008;particles.visible=false;
    }else{
      scene.background.copy(skyNight).lerp(skyDay,daylight);scene.fog.color.copy(scene.background);scene.fog.density=.0017;
      particles.visible=false;
    }
    lamp.position.copy(camera.position);const direction=new THREE.Vector3();camera.getWorldDirection(direction);lamp.target.position.copy(camera.position).add(direction);
    lamp.intensity=env.lamp && (underwater||indoor)?55:0;
    rayMaterial.uniforms.uStrength.value=underwater?.12*daylight:.035*daylight;
    renderer.toneMappingExposure=underwater?1.5:1.15;
    for(const m of relics.values()){m.visible=camera.position.distanceToSquared(m.position)<85**2;m.update(camera);}
    fishMotion.update(dt);
    for(const f of fish){f.object.position.copy(f.motion.position);f.object.rotation.y=f.motion.yaw;f.object.rotation.z=f.motion.captureState==='stunned'?.3:0;f.object.visible=f.motion.active&&!['carried','respawning'].includes(f.motion.captureState);}
    for(const mixer of mixers)mixer.update(dt);
    const terrainRange=Math.sqrt(-Math.log(.003))/scene.fog.density;
    for(const chunk of terrain.children){
      const sphere=chunk.geometry.boundingSphere;
      chunk.visible=!underwater||camera.position.distanceToSquared(sphere.center)<(terrainRange+sphere.radius)**2;
    }
    details.update(camera);
    features.update(time,camera,env.state,details.lowQuality,dt);
    mountainDetails.update(time,camera,env.state);
    wildlife.animate(time,camera);
    water.render(scene);
  }
  function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
  window.addEventListener('resize',resize);
  return {renderer,scene,camera,materials,update,relics,assetsReady,modelStatus,textureStatus:materials.textureStatus,terrain,details,features,wildlife,mountainDetails,
    connectResearch(research){
      wildlife.members.forEach((body,i)=>research.add({id:body.id,type:`${body.habitat}-${body.species}-${body.role==='terminal'?'guardian':'juvenile'}`,position:()=>body.position,hitRadius:body.role==='terminal'?2.4:.6,model:wildlife.models[i].root,
        setState(phase){body.captureState=phase;if(phase==='active')body.position=[...body.home];}}));
      research.add({id:'keeper-sturgeon',type:'sturgeon',position:()=>features.sturgeon.position.toArray(),hitRadius:2.5,model:features.sturgeon,setState(phase){features.keeper.captureState=phase;}});
      return assetsReady.then(()=>fish.forEach((f,i)=>research.add({id:`school-fish-${i}`,type:i===22?'hollow-fish':'barramundi',position:()=>[f.motion.position.x,f.motion.position.y,f.motion.position.z],hitRadius:i===22?2:.65,model:f.object,setState(phase){f.motion.captureState=phase;}})));
    },
    get lowQuality(){return details.lowQuality;},
    setQuality(low){details.setQuality(low);renderer.setPixelRatio(low?1:Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);},
    removeRelic(id){const m=relics.get(id)||mountainDetails.models.get(id);if(m){m.removeFromParent();relics.delete(id);}}
  };
}
