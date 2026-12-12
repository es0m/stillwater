import * as THREE from 'three';
import { createDiverEcho, createDrainPlug, createForbiddenLever, createResetConsole } from './mystery-models.js';
import { createCathedralStarshipScene } from './cathedral-starship-scene.js';

const TAU=Math.PI*2;
const phase=(p,a,b)=>THREE.MathUtils.smoothstep(p,a,b);
const noise=n=>{const f=Math.sin(n*127.1+311.7)*43758.5453;return f-Math.floor(f);};
function mesh(root,geometry,material,p=[0,0,0]){
  const o=new THREE.Mesh(geometry,material);o.position.set(...p);root.add(o);return o;
}
function label(root,lines,p,width=3,height=1){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=320;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#102824';ctx.fillRect(0,0,1024,320);
  ctx.strokeStyle='#c9d6a5';ctx.lineWidth=8;ctx.strokeRect(12,12,1000,296);
  ctx.fillStyle='#edf0ca';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font=`600 ${lines.length>2?44:72}px sans-serif`;
  lines.forEach((s,i)=>ctx.fillText(s,512,160+(i-(lines.length-1)/2)*(lines.length>2?64:95),940));
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  return mesh(root,new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map,toneMapped:false}),p);
}
function stage(background='#071b22'){
  const scene=new THREE.Scene();scene.background=new THREE.Color(background);
  scene.add(new THREE.HemisphereLight('#d0f0ed','#263a34',2));
  const sun=new THREE.DirectionalLight('#fff0d6',3);sun.position.set(20,50,35);scene.add(sun);
  const camera=new THREE.PerspectiveCamera(54,1,.1,900);
  const curtain=new THREE.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,
    uniforms:{uOpacity:{value:0}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'uniform float uOpacity;void main(){gl_FragColor=vec4(0.,0.,0.,uOpacity);}',
  });
  const screen=mesh(scene,new THREE.PlaneGeometry(2,2),curtain);screen.frustumCulled=false;screen.renderOrder=10000;
  return {scene,camera,curtain};
}
function heightAt(x,z){
  const radius=Math.hypot(x*1.05,z*.92)+Math.sin(z*.12)*3+Math.cos(x*.17)*2;
  return -17+24*phase(radius,26,52)+Math.sin(x*.19)*Math.cos(z*.13)*(1+phase(radius,36,55)*4);
}
function valley(m,{hole=false}={}){
  const root=new THREE.Group(),halves=[new THREE.Group(),new THREE.Group()];
  root.add(...halves);
  const terrainMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93});
  const stoneColor=new THREE.Color('#7f8975'),sandColor=new THREE.Color('#b6a37b'),grassColor=new THREE.Color('#54674a');
  for(let ix=0;ix<10;ix++)for(let iz=0;iz<10;iz++){
    const cx=(ix-4.5)*13,cz=(iz-4.5)*13,geometry=new THREE.PlaneGeometry(13,13,10,10);
    geometry.rotateX(-Math.PI/2);
    const p=geometry.attributes.position,colors=new Float32Array(p.count*3),color=new THREE.Color();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)+cx,z=p.getZ(i)+cz,y=heightAt(x,z);
      p.setX(i,p.getX(i)+(Math.sin(z*.15)*1.5+Math.sin(z*.49)*.6)*(1-phase(Math.abs(x),0,13)));p.setY(i,y);
      color.copy(y<0?stoneColor:grassColor).lerp(sandColor,(1-phase(Math.abs(y),0,5))*.65);
      color.multiplyScalar(.84+noise(i+ix*19+iz*201)*.23);color.toArray(colors,i*3);
    }
    if(hole){
      const indices=[];
      for(let i=0;i<geometry.index.count;i+=3){
        const triangle=[0,1,2].map(n=>geometry.index.getX(i+n));
        if(triangle.every(j=>Math.hypot(p.getX(j)+cx,p.getZ(j)+cz)>3.5))indices.push(...triangle);
      }
      geometry.setIndex(indices);
    }
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));geometry.computeVertexNormals();
    mesh(halves[cx<0?0:1],geometry,terrainMaterial,[cx,0,cz]);
  }
  const trunkGeometry=new THREE.CylinderGeometry(.13,.25,4,12),crownGeometry=new THREE.ConeGeometry(1.7,5.5,16);
  const trunkMaterial=m.organic('#574638',{roughness:.9}),crownMaterial=m.organic('#35513d',{roughness:.95});
  const dummy=new THREE.Object3D();
  for(let side=0;side<2;side++){
    const trunks=new THREE.InstancedMesh(trunkGeometry,trunkMaterial,85);
    const crowns=new THREE.InstancedMesh(crownGeometry,crownMaterial,85*3);
    const rocks=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,2),m.stone,90);
    for(let i=0;i<85;i++){
      const a=(side*.5+noise(i+3)*.5)*TAU-Math.PI/2,r=47+noise(i+700)*13;
      const x=Math.cos(a)*r,z=Math.sin(a)*r,y=heightAt(x,z),s=.7+noise(i+950)*.8;
      dummy.position.set(x,y+2*s,z);dummy.scale.set(s,s,s);dummy.rotation.set(0,a,0);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
      for(let j=0;j<3;j++){
        dummy.position.y=y+(3+j*1.4)*s;dummy.scale.setScalar(s*(1-j*.21));dummy.updateMatrix();crowns.setMatrixAt(i*3+j,dummy.matrix);
      }
    }
    for(let i=0;i<90;i++){
      const a=(side*.5+noise(i+85)*.5)*TAU-Math.PI/2,r=33+noise(i+150)*24;
      const x=Math.cos(a)*r,z=Math.sin(a)*r;
      dummy.position.set(x,heightAt(x,z)+.2,z);dummy.scale.set(1+noise(i)*2,.5+noise(i+9),.7+noise(i+5));
      dummy.rotation.set(i,.7*i,.3);dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix);
    }
    halves[side?0:1].add(trunks,crowns,rocks);
  }
  const waterGeometry=new THREE.RingGeometry(hole?3.5:0,43,128,24);waterGeometry.rotateX(-Math.PI/2);
  const waterMaterial=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{uTime:{value:0},uDrain:{value:0},uRift:{value:0},uFade:{value:1}},
    vertexShader:`uniform float uTime,uDrain,uRift;varying vec3 vWater;
      void main(){
        vec3 p=position;float r=length(p.xz),a=uDrain*8.*exp(-r*.075);
        p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
        p.y+=sin(r*1.8-uTime*18.)*.12-uDrain*(14.+12.*exp(-r*.15));
        p.x+=sign(p.x)*uRift*9.;vWater=p;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform float uTime,uFade;varying vec3 vWater;
      void main(){
        float ripple=.5*(sin(vWater.x*.77+sin(vWater.z*.31+uTime*3.)*2.8+uTime*4.)
          +sin(vWater.z*1.1+sin(vWater.x*.37-uTime*4.)*2.2));
        float foam=pow(max(0.,ripple),14.);
        vec3 water=mix(vec3(.035,.22,.25),vec3(.13,.38,.42),.5+.5*ripple);
        gl_FragColor=vec4(water+foam*.18,uFade*.86);
      }`,
  });
  const water=mesh(root,waterGeometry,waterMaterial,[0,0,0]);
  const station=new THREE.Group();station.position.set(5,2,43);root.add(station);
  for(let i=0;i<22;i++)mesh(station,new THREE.BoxGeometry(7,.16,.48),m.wood,[0,-1.7,-i*.5]);
  for(const x of[-3.2,3.2])for(const z of[-9,-5,0])mesh(station,new THREE.CylinderGeometry(.14,.2,6,12),m.darkWood,[x,-3,z]);
  for(let i=0;i<14;i++){
    for(const x of[-3,3])mesh(station,new THREE.BoxGeometry(.2,.25,5.4),m.wood,[x,-1.5+i*.27,3]);
    for(const x of[-2,2])mesh(station,new THREE.BoxGeometry(2,.25,.2),m.wood,[x,-1.5+i*.27,.3]);
  }
  for(const side of[-1,1]){
    const roof=mesh(station,new THREE.BoxGeometry(3.6,.18,6.4),m.darkWood,[side*1.45,2.7,3]);roof.rotation.z=-side*.38;
  }
  mesh(station,new THREE.BoxGeometry(1.3,2.5,.15),m.darkWood,[0,-.3,.25]);
  const windowMaterial=new THREE.MeshStandardMaterial({color:'#e4ce93',emissive:'#c09b42',emissiveIntensity:.7});
  for(const x of[-2,2])mesh(station,new THREE.BoxGeometry(.8,1,.17),windowMaterial,[x,.4,.15]);
  return {root,halves,water,station,waterMaterial};
}
function fadingDiver(m){
  const root=createDiverEcho(m),materials=new Map();
  root.traverse(o=>{
    if(!o.isMesh)return;
    if(!materials.has(o.material)){
      const material=o.material.clone();material.transparent=true;materials.set(o.material,material);
    }
    o.material=materials.get(o.material);
  });
  return {root,fade(alpha){root.visible=alpha>.005;for(const mat of materials.values())mat.opacity=alpha;}};
}
function drainScene(m){
  const s=stage('#809fa1'),lake=valley(m,{hole:true});s.scene.add(lake.root);
  const socket=mesh(s.scene,new THREE.CylinderGeometry(3.45,3.45,33,64,1,true),m.metal,[0,-33,0]);
  socket.material=socket.material.clone();socket.material.side=THREE.DoubleSide;
  const collar=mesh(s.scene,new THREE.TorusGeometry(3.5,.27,12,64),m.brass,[0,-16,0]);collar.rotation.x=Math.PI/2;
  mesh(s.scene,new THREE.CircleGeometry(3.4,64),new THREE.MeshBasicMaterial({color:'#010406'}),[0,-49.4,0]).rotation.x=-Math.PI/2;
  const plug=createDrainPlug(m);s.scene.add(plug);
  const divers=Array.from({length:3},()=>{const d=createDiverEcho(m);d.scale.setScalar(.85);s.scene.add(d);return d;});
  const streams=new THREE.Group();s.scene.add(streams);
  const foam=new THREE.MeshBasicMaterial({color:'#b8eeed',transparent:true,opacity:.6,depthWrite:false});
  for(let i=0;i<9;i++){
    const points=Array.from({length:65},(_,j)=>{
      const r=35*(1-j/64)+1.4,a=i/9*TAU+j/64*TAU*1.8;
      return new THREE.Vector3(Math.cos(a)*r,-17+r*.42,Math.sin(a)*r);
    });
    mesh(streams,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),96,.055+i%3*.025,5,false),foam);
  }
  s.update=(p,reduced)=>{
    const pull=phase(p,.03,.24),empty=phase(p,.25,.82),wide=phase(p,.14,.4),fall=phase(p,.73,1);
    plug.position.set(0,-16+pull*31,0);plug.rotation.z=pull*.35;
    lake.waterMaterial.uniforms.uDrain.value=empty;lake.waterMaterial.uniforms.uTime.value=p;
    lake.waterMaterial.uniforms.uFade.value=1-phase(p,.73,.88);
    streams.visible=p>.22&&p<.94;streams.rotation.y=empty*4;streams.position.y=-empty*3;
    foam.opacity=phase(p,.22,.38)*(1-phase(p,.78,.94))*.7;
    divers.forEach((d,i)=>{
      const caught=phase(p,.35+i*.025,.96),a=i*2.1+caught*13,r=(15+i*3)*(1-caught)**1.1;
      d.position.set(Math.sin(a)*r,-3-empty*10-caught**5*31,Math.cos(a)*r);
      d.rotation.set(Math.PI/2+caught*.6,0,-a);d.visible=caught<.995;
    });
    s.camera.position.set(2+wide*43,5+wide*35,18+wide*50);
    s.camera.position.lerp(new THREE.Vector3(1,-38,5),fall);
    s.camera.lookAt(0,-13-fall*28,0);
    s.curtain.uniforms.uOpacity.value=phase(p,.95,1);
  };
  return s;
}
function ruptureScene(m){
  const s=stage('#819998'),lake=valley(m);s.scene.add(lake.root);
  const console=new THREE.Group();console.position.set(-5,-5,16);s.scene.add(console);
  const lever=createForbiddenLever(m);console.add(lever);label(console,['DO NOT PULL'],[0,2,.4],3,1);
  const riftMaterial=new THREE.ShaderMaterial({
    uniforms:{uHeat:{value:0}},side:THREE.DoubleSide,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uHeat;varying vec2 vUv;
      void main(){
        float rock=sin(vUv.y*91.+sin(vUv.x*47.)*3.)*sin(vUv.x*53.+sin(vUv.y*63.)*2.);
        float hot=smoothstep(-.4,.8,rock+uHeat*.4);
        gl_FragColor=vec4(mix(vec3(.26,.035,.008),vec3(1.,.72,.23),hot),1.);
      }`,
  });
  const rift=mesh(s.scene,new THREE.PlaneGeometry(1,113),riftMaterial,[0,-19,0]);rift.rotation.x=-Math.PI/2;
  const glow=new THREE.PointLight('#ff8c35',0,100,1);glow.position.set(0,-10,0);s.scene.add(glow);
  const positions=new Float32Array(500*3),steamGeometry=new THREE.BufferGeometry();
  steamGeometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  const vapor=document.createElement('canvas');vapor.width=vapor.height=64;
  const context=vapor.getContext('2d'),gradient=context.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'#ffffffaa');gradient.addColorStop(.4,'#ffffff55');gradient.addColorStop(1,'#ffffff00');
  context.fillStyle=gradient;context.fillRect(0,0,64,64);
  const steamMaterial=new THREE.PointsMaterial({map:new THREE.CanvasTexture(vapor),color:'#e8e5d6',size:5.3,transparent:true,opacity:0,depthWrite:false});
  s.scene.add(new THREE.Points(steamGeometry,steamMaterial));
  const diver=fadingDiver(m);diver.root.position.set(4,-4,16);s.scene.add(diver.root);
  const cold=new THREE.Color('#819998'),hot=new THREE.Color('#fff3db');
  s.update=(p,reduced)=>{
    const open=phase(p,.25,.66),evaporate=phase(p,.44,.8),wide=phase(p,.12,.43);
    lever.userData.handle.rotation.x=-phase(p,.03,.19)*1.5;
    for(let i=0;i<2;i++){
      const side=i?1:-1;lake.halves[i].position.x=side*open*9;lake.halves[i].rotation.z=-side*open*.12;
    }
    lake.waterMaterial.uniforms.uRift.value=open;lake.waterMaterial.uniforms.uFade.value=1-evaporate;
    lake.waterMaterial.uniforms.uTime.value=p;
    rift.scale.x=.05+open*18;glow.intensity=open*130;riftMaterial.uniforms.uHeat.value=open;
    for(let i=0;i<500;i++){
      const a=noise(i+60)*TAU,r=noise(i+120)*36,rise=(noise(i+30)+p*3)%1;
      positions.set([Math.sin(a)*r,-13+rise*56,Math.cos(a)*r],i*3);
    }
    steamGeometry.attributes.position.needsUpdate=true;
    steamMaterial.opacity=phase(p,.38,.55)*(1-phase(p,.82,.96))*.6;
    diver.root.position.y=-4+evaporate*15;diver.root.rotation.z=evaporate*.8;diver.fade(1-phase(p,.58,.84));
    s.scene.background.copy(cold).lerp(hot,evaporate);
    const quake=reduced?0:open*(1-phase(p,.65,.85));
    s.camera.position.set(-5+wide*59+Math.sin(p*210)*quake,wide*45+Math.cos(p*191)*quake*.6,23+wide*57);
    s.camera.lookAt(-5*(1-wide),-5-wide*3,0);
    s.curtain.uniforms.uOpacity.value=phase(p,.94,1);
  };
  return s;
}
function resetScene(m){
  const s=stage('#03090d'),console=createResetConsole(m);console.position.set(0,1,0);s.scene.add(console);
  label(s.scene,['RESET'],[0,2,.35],2.2,.7);
  label(s.scene,['this will reset your stats,','your player will start','all over again'],[0,-.15,.4],2.8,.85);
  for(let i=-4;i<=4;i++)for(let j=-2;j<=12;j++)mesh(s.scene,new THREE.BoxGeometry(.96,.1,.96),m.metal,[i,-1.35,j]);
  const diver=createDiverEcho(m);diver.position.set(0,-.2,3.3);s.scene.add(diver);
  const light=new THREE.PointLight('#b4e8e8',15,13,1.3);light.position.set(0,3,7);s.scene.add(light);
  const strings=new THREE.Group();s.scene.add(strings);
  for(const x of[-.48,.48])mesh(strings,new THREE.CylinderGeometry(.012,.012,13,6),m.brass,[x,7,3.3]);
  const accepted=label(s.scene,['INPUT ACCEPTED'],[0,2.8,.35],2.5,.55);
  s.update=p=>{
    const detach=phase(p,.22,.57),turn=phase(p,.5,.75),start=Math.max(4.6,1.7/(Math.tan(s.camera.fov*Math.PI/360)*s.camera.aspect));
    console.userData.button.position.z=.51-phase(p,.04,.14)*.13;
    accepted.visible=p>.14;diver.rotation.y=Math.PI+turn*Math.PI;diver.position.z=start+.9;
    diver.visible=detach>.015;strings.visible=p>.69;strings.position.z=diver.position.z-3.3;
    s.camera.position.set(detach*.9,1.2+detach*1.15,start+detach*8.7);
    s.camera.lookAt(0,.9+detach*.25,detach*(start+.2));
    light.intensity=10+turn*15;
    s.curtain.uniforms.uOpacity.value=phase(p,.81,.99);
  };
  return s;
}
function singularityScene(m){
  const s=stage('#ffffff'),lake=valley(m);s.scene.add(lake.root);
  lake.root.updateMatrixWorld(true);
  const pieces=[];lake.root.traverse(o=>{if(o.isMesh)pieces.push(o);});
  for(const o of pieces){
    lake.root.attach(o);o.userData.origin=o.position.clone();o.userData.size=o.scale.clone();o.userData.rotation=o.quaternion.clone();
  }
  const black=mesh(s.scene,new THREE.SphereGeometry(5,64,48),new THREE.MeshBasicMaterial({color:'#000000',toneMapped:false}),[0,13,0]);
  const lens=mesh(s.scene,new THREE.TorusGeometry(5.35,.17,16,128),new THREE.MeshBasicMaterial({color:'#cc9860',toneMapped:false}),[0,13,0]);
  const starsPosition=new Float32Array(1600*3);
  for(let i=0;i<1600;i++){
    const a=noise(i+9)*TAU,z=noise(i+219)*2-1,r=200*Math.sqrt(1-z*z);
    starsPosition.set([Math.cos(a)*r,z*200,Math.sin(a)*r],i*3);
  }
  const starsMaterial=new THREE.PointsMaterial({color:'#ffffff',size:1.1,transparent:true,opacity:0,depthWrite:false,toneMapped:false});
  const stars=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(starsPosition,3)),starsMaterial);s.scene.add(stars);
  const white=new THREE.Color('#ffffff'),dark=new THREE.Color('#02030b'),target=new THREE.Vector3(0,13,0);
  s.update=p=>{
    pieces.forEach((o,i)=>{
      const q=phase(p,.13+(i%13)*.009,.68+(i%7)*.008),a=q*q*10;
      o.position.copy(o.userData.origin).sub(target).multiplyScalar(1-q).applyAxisAngle(new THREE.Vector3(0,1,0),a).add(target);
      o.position.y+=Math.sin(q*Math.PI)*8;
      o.scale.copy(o.userData.size).multiplyScalar(Math.max(.0001,(1-q)**1.5));
      o.quaternion.copy(o.userData.rotation);o.rotateY(a);o.rotateZ(q*2);
      o.visible=q<.999;
    });
    lake.waterMaterial.uniforms.uTime.value=p;
    const size=(.35+phase(p,0,.4)*1.5)*(1-phase(p,.65,.82));
    black.scale.setScalar(size);lens.scale.setScalar(size);
    black.visible=lens.visible=p<.82;
    s.scene.background.copy(white).lerp(dark,phase(p,.66,.85));
    starsMaterial.opacity=phase(p,.74,.9);stars.rotation.y=p*.12;
    s.camera.position.set(16,54,104);s.camera.lookAt(0,6,0);lens.quaternion.copy(s.camera.quaternion);
    s.curtain.uniforms.uOpacity.value=phase(p,.96,1);
  };
  return s;
}
export function createCatastropheScenes(m){
  const builders={drain:drainScene,rupture:ruptureScene,reset:resetScene,singularity:singularityScene,starship:createCathedralStarshipScene},scenes=new Map();
  return {
    render(renderer,id,progress,reduced){
      if(!Object.hasOwn(builders,id))return false;
      if(!scenes.has(id))scenes.set(id,builders[id](m));
      const s=scenes.get(id);
      const aspect=renderer.domElement.clientWidth/renderer.domElement.clientHeight,resized=s.camera.aspect!==aspect;
      s.camera.aspect=aspect;
      if(s.stagedReduced||!reduced||!s.reduced||resized)s.update(reduced&&!s.stagedReduced?.52:progress,reduced);
      s.reduced=reduced;
      s.camera.updateProjectionMatrix();
      renderer.toneMappingExposure=1.2;renderer.render(s.scene,s.camera);return true;
    },
  };
}
