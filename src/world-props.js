import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rockGeometry, spongeGeometry, coralGeometry, erodedBlockGeometry, airfoilGeometry, airfoilPoint } from './asset-geometry.js';
import { AZURE_EYE, PUZZLE_GATES, SLUICE_CHAMBER, MAZE, supportBelow, floorHeight, eyeProfile, random, fbm, standingStoneLayout, SANCTUARY, SANCTUARY_STEPS, PLANE, DIVING_SUITS, EQUIPMENT, OXYGEN_TANKS, LANDMARKS, makeRelics } from './world-data.js';
import { CHESTS, HOTSPOTS, DISCOVERIES, STURGEON, makeMechanismParts } from './expedition.js';
import { MECHANISMS } from './relic-data.js';
import { createPartModel, createRestoredMechanism } from './treasure-models.js';
import { createSealedGate, createValeModel, createHeartModel, createDiverEcho, createDrainPlug, createForbiddenLever, createResetConsole } from './mystery-models.js';
import { CONSEQUENCE, CYCLE } from './cycle.js';
import { createWildlifeSchool } from './wildlife-motion.js';
import { iceFormationGeometry } from './natural-geometry.js';

const UP = new THREE.Vector3(0,1,0), TAU = Math.PI*2;

export function createWorldProps(scene, m) {
  const areas = [], parts = makeMechanismParts(), partMeshes = new Map(), chests = new Map(), gates = new Map();
  const treasure=[...makeRelics(),...parts,...CHESTS,...HOTSPOTS];
  const reserved=(x,z,r=3)=>treasure.some(p=>Math.hypot(x-p.position[0],z-p.position[2])<r);
  const rng = random(7134), temp = new THREE.Object3D();
  const limestone = m.textured('limestone','#f0e2c6',{textureScale:.4,microBump:.04}), marble = m.textured('marble','#efe9d8',{textureScale:.22,microBump:.01}), basalt = m.textured('limestone','#61675e',{textureScale:.6,microBump:.045});
  const ice = m.ice;
  const rust = m.organic('#997b4e', { metalness: .45, roughness: .83 });
  const glow = new THREE.MeshStandardMaterial({ color: '#b8cc6f', emissive: '#94bd43', emissiveIntensity: 1.4 });
  const blue = new THREE.MeshStandardMaterial({ color: '#83b9cc', emissive: '#417e9f', emissiveIntensity: .65 });
  const rubble = rockGeometry(381,3);
  function area(center, radius = 30) {
    const root = new THREE.LOD(), high = new THREE.Group(), low = new THREE.Group(), batches = new Map();
    root.position.set(...center); root.addLevel(high,0); root.addLevel(low,95); scene.add(root);
    const data = { root, high, low, batches, radius }; areas.push(data); return data;
  }
  function add(a, geometry, material, position, scale = [1,1,1], rotation = [0,0,0], low = false) {
    temp.position.set(...position); temp.rotation.set(...rotation); temp.scale.set(...scale); temp.updateMatrix();
    if (low) {
      const mesh = new THREE.Mesh(geometry,material); mesh.applyMatrix4(temp.matrix); a.low.add(mesh); return mesh;
    }
    let copy = geometry.clone(); copy.applyMatrix4(temp.matrix);
    if (copy.index) copy = copy.toNonIndexed();
    copy.deleteAttribute('color');
    if(!copy.hasAttribute('uv'))copy.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(copy.attributes.position.count*2),2));
    if (!a.batches.has(material)) a.batches.set(material,[]);
    a.batches.get(material).push(copy);
  }
  function flush(a){
    for(const [material,geometries]of a.batches){a.high.add(new THREE.Mesh(mergeGeometries(geometries),material));for(const g of geometries)g.dispose();}
  }
  const boxGeo = new THREE.BoxGeometry(1,1,1);
  const cylinderGeo = new THREE.CylinderGeometry(1,1,1,24);
  function box(a, p, size, material = m.stone, low = false) { return add(a,boxGeo,material,p,size,[0,0,0],low); }
  function sign(a, text, p, color = '#d7dfad', rotation = 0) {
    const canvas = document.createElement('canvas'); canvas.width=512; canvas.height=192;
    const ctx=canvas.getContext('2d'); ctx.fillStyle='#153830'; ctx.fillRect(0,0,512,192);
    ctx.strokeStyle=color; ctx.lineWidth=7; ctx.strokeRect(10,10,492,172);
    ctx.fillStyle=color; ctx.textAlign='center'; ctx.font='600 35px sans-serif';
    text.split('\n').forEach((line,i)=>ctx.fillText(line,256,77+i*48,460));
    const map=new THREE.CanvasTexture(canvas); map.colorSpace=THREE.SRGBColorSpace;
    const panel=new THREE.Mesh(new THREE.PlaneGeometry(5.5,2.1),new THREE.MeshStandardMaterial({map,side:THREE.DoubleSide,roughness:.7}));
    panel.position.set(...p); panel.rotation.y=rotation; a.high.add(panel);
  }
  const eye=area(AZURE_EYE.center,42);
  for(let i=0;i<190;i++){
    const angle=rng()*TAU,radius=13+rng()*18,x=Math.cos(angle)*radius,z=Math.sin(angle)*radius/1.08;
    if(Math.abs(x)<4&&z>8)continue;
    const y=floorHeight(x+AZURE_EYE.center[0],z+AZURE_EYE.center[2]),s=.12+rng()*.65;
    add(eye,rubble,limestone,[x,y+.05,z],[s*1.6,s*.38,s],[rng(),rng()*TAU,rng()]);
  }
  for(let step=0;step<13;step++){
    const z=11+step*.9,y=floorHeight(AZURE_EYE.center[0],AZURE_EYE.center[2]+z);
    box(eye,[0,y+.04,z],[5.3,.16,.9],limestone);
  }
  for(const x of[-4.2,4.2])for(const z of[14,18,22]){
    const y=floorHeight(AZURE_EYE.center[0]+x,AZURE_EYE.center[2]+z);
    add(eye,cylinderGeo,m.metal,[x,y+1,z],[.065,2,.065]);
    if(z<22)box(eye,[x,y+1.6,z+2],[.07,.08,4.4],m.wood);
  }
  const signY=eyeProfile(AZURE_EYE.center[0]+9,AZURE_EYE.center[2]+16).top;
  sign(eye,'AZURE EYE\nARCH AT 11 m',[9,signY+1.8,16]);
  const [stoneX,stoneZ]=LANDMARKS.stone,stone=area([stoneX,0,stoneZ],60),standing=standingStoneLayout(),dressedRock=rubble.clone();
  dressedRock.computeBoundingBox();
  const rockSize=dressedRock.boundingBox.getSize(new THREE.Vector3()),rockCenter=dressedRock.boundingBox.getCenter(new THREE.Vector3());
  dressedRock.translate(-rockCenter.x,-rockCenter.y,-rockCenter.z).scale(1/rockSize.x,1/rockSize.y,1/rockSize.z);
  for(const block of[...standing.uprights,...standing.lintels]){
    const p=[block.position[0]-stoneX,block.position[1],block.position[2]-stoneZ];
    add(stone,erodedBlockGeometry(29+block.position[0]*.37+block.position[2]*.73),limestone,p,block.size,[0,block.yaw,0]);
    add(stone,boxGeo,limestone,p,block.size,[0,block.yaw,0],true);
  }
  for(let i=0;i<36;i++){
    const a=i/36*TAU,x=Math.cos(a)*7,z=Math.sin(a)*7; add(stone,dressedRock,limestone,[x,floorHeight(x+stoneX,z+stoneZ)+.2,z],[1.1,.6,1.2]);
  }
  sign(stone,'THE FIRST CIRCLE\nFOLLOW THE SUN',[0,floorHeight(stoneX,stoneZ+23)+3,23]);

  const greek=area([SANCTUARY.center[0],SANCTUARY.floorY-2.15,SANCTUARY.center[1]],46);
  const foundationTop=SANCTUARY.floorY-2.5,foundationHeight=foundationTop-SANCTUARY.bottomY;
  box(greek,[0,(foundationTop+SANCTUARY.bottomY)/2-greek.root.position.y,0],[44,foundationHeight,48],marble);
  box(greek,[0,(SANCTUARY.floorY+SANCTUARY.bottomY)/2-greek.root.position.y,0],[44,SANCTUARY.floorY-SANCTUARY.bottomY,48],marble,true);
  for(const step of SANCTUARY_STEPS)box(greek,[0,step.position[1]-greek.root.position.y,0],step.size,marble);
  const column=new THREE.CylinderGeometry(1.05,1.35,17,64,16),cp=column.attributes.position;
  for(let i=0;i<cp.count;i++){
    const angle=Math.atan2(cp.getZ(i),cp.getX(i)),r=1+.07*Math.cos(angle*20);
    cp.setXYZ(i,cp.getX(i)*r,cp.getY(i),cp.getZ(i)*r);
  }
  column.computeVertexNormals();
  for(const x of[-17,17])for(let z=-17;z<=17;z+=8.5){
    box(greek,[x,2.5,z],[3.6,.7,3.6],marble);
    add(greek,column,marble,[x,11.3,z]);
    add(greek,new THREE.TorusGeometry(1.3,.16,10,48),marble,[x,3.05,z],[1,1,1],[Math.PI/2,0,0]);
    add(greek,new THREE.CylinderGeometry(1.7,1.12,.5,48),marble,[x,19.45,z]);
    box(greek,[x,20,z],[3.8,1,3.8],marble);
    add(greek,new THREE.CylinderGeometry(1.05,1.35,17,12),marble,[x,11.3,z],[1,1,1],[0,0,0],true);
  }
  for(const x of[-17,17])box(greek,[x,21.2,0],[4,1.5,39],marble);
  box(greek,[0,21.2,-17],[38,1.5,4],marble);
  for(const x of[-17,17])for(let z=-17;z<=17;z+=1.3)box(greek,[x,20.45,z],[3.5,.4,.55],marble);
  for(let x=-15;x<=15;x+=1.3)box(greek,[x,20.45,-17],[.55,.4,3.5],marble);
  for(let i=0;i<45;i++){
    const x=(rng()-.5)*46,z=(rng()-.5)*45;
    if(Math.abs(x)<15&&Math.abs(z)<18)continue;
    add(greek,rubble,marble,[x,2.3,z],[.8+rng()*1.7,.3+rng(),.7+rng()],[rng(),rng()*TAU,rng()]);
  }
  sign(greek,'THE MARBLE SANCTUARY\nA PLACE FOR THE SUN',[0,16,19]);

  const plane=area(PLANE.position,36);plane.root.rotation.y=PLANE.yaw;
  const aircraft=m.textured('alloy','#dbe1db',{metalness:.55,roughness:.67,textureScale:.7,microBump:.008});
  const aircraftInterior=m.textured('alloy','#7b9185',{metalness:.3,roughness:.83,textureScale:.9,microBump:.008,side:THREE.BackSide});
  const engineDark=m.organic('#2f3c37',{metalness:.4,roughness:.76,microBump:.008}),canopy=m.organic('#294c52',{metalness:.35,roughness:.24,microBump:.003});
  add(plane,new THREE.CylinderGeometry(1.7,1.7,17,56,24,true,Math.PI+.55,TAU-1.1),aircraft,[0,0,0],[1,1,1],[Math.PI/2,0,0]);
  add(plane,new THREE.CylinderGeometry(1.55,1.65,16.9,40,12,true,Math.PI+.55,TAU-1.1),aircraftInterior,[0,0,0],[1,1,1],[Math.PI/2,0,0]);
  box(plane,[0,-.96,0],[2.75,.12,16],m.metal);
  for(let z=-7.5;z<=8;z+=1.3){
    add(plane,new THREE.TorusGeometry(1.72,.055,8,48,TAU-1.1),m.metal,[0,0,z],[1,1,1],[0,0,Math.PI/2+.55]);
    for(let i=0;i<10;i++){const a=.65+i/9*(Math.PI*2-1.3);add(plane,new THREE.SphereGeometry(.04,8,6),m.brass,[Math.sin(a)*1.73,-Math.cos(a)*1.73,z]);}
  }
  for(let i=0;i<9;i++){
    const a=Math.PI+.6+i/8*(TAU-1.2);
    box(plane,[Math.sin(a)*1.71,-Math.cos(a)*1.71,0],[.035,.035,16.8],m.metal);
  }
  add(plane,new THREE.SphereGeometry(1,40,24),aircraft,[0,0,-9.6],[1.65,1.65,3.1]);
  add(plane,new THREE.SphereGeometry(1,32,20,0,TAU,0,Math.PI/2),canopy,[0,1.2,-7.8],[1.35,.8,1.9]);
  for(const x of[-.85,.85])box(plane,[x,1.5,-7.6],[.07,1.1,3],m.metal);
  add(plane,new THREE.CylinderGeometry(.35,1.68,6,40),aircraft,[0,0,11.5],[1,1,1],[Math.PI/2,0,0]);
  for(const side of[-1,1]){
    const wingOptions={side};
    add(plane,airfoilGeometry(wingOptions),aircraft,[0,-.25,0]);
    add(plane,airfoilGeometry({side,root:.3,span:4.7,rootZ:9,tipZ:12.5,rootChord:3,tipChord:1.5,thickness:.085,stations:8}),aircraft,[0,.25,0]);
    function panelLine(points){
      const positions=[],indices=[];
      for(let i=0;i<points.length;i++){
        const tangent=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]);
        const across=new THREE.Vector3(tangent.z,0,-tangent.x).normalize().multiplyScalar(.016);
        for(const sign of[-1,1]){
          const p=points[i].clone().addScaledVector(across,sign),t=Math.max(0,Math.min(1,(Math.abs(p.x)-1.3)/13.7));
          const u=Math.max(0,Math.min(1,(p.z+2.5-t*3.5)/(5.3-t*1.6))),skin=airfoilPoint(t,u,wingOptions);
          positions.push(skin.x,skin.y+.008,skin.z);
        }
        if(i){const a=(i-1)*2,b=i*2;indices.push(a,b,a+1,a+1,b,b+1);}
      }
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();add(plane,geometry,m.ink,[0,-.25,0]);
    }
    for(let i=1;i<=9;i++){
      const t=i/10,points=[];for(let j=0;j<=64;j++)points.push(airfoilPoint(t,.05+j/64*.88,wingOptions));
      panelLine(points);
      for(const u of[.08,.22,.38,.55,.73,.9]){
        const p=airfoilPoint(t,u,wingOptions);p.y-=.215;
        add(plane,new THREE.SphereGeometry(.027,8,6),m.brass,p.toArray());
      }
    }
    for(const u of[.15,.76,.93]){
      const points=[];for(let i=0;i<=32;i++)points.push(airfoilPoint(i/32,u,wingOptions));panelLine(points);
    }
    add(plane,new THREE.CylinderGeometry(.84,.72,3,48,8,true),aircraft,[side*6,-.6,-.3],[1,1,1],[Math.PI/2,0,0]);
    add(plane,new THREE.CylinderGeometry(.65,.65,.16,32),engineDark,[side*6,-.6,-1.92],[1,1,1],[Math.PI/2,0,0]);
    add(plane,new THREE.TorusGeometry(.72,.055,10,48),m.metal,[side*6,-.6,-1.84]);
    for(let i=0;i<9;i++){
      const a=i/9*TAU,direction=new THREE.Vector3(Math.cos(a),Math.sin(a),0),rotation=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP,direction)).toArray().slice(0,3);
      const p=[side*6+direction.x*.46,-.6+direction.y*.46,-2.03];
      add(plane,new THREE.CylinderGeometry(.1,.1,.3,12),engineDark,p,[1,1,1],rotation);
      for(let j=0;j<4;j++)add(plane,new THREE.CylinderGeometry(.13,.13,.025,12),m.metal,[side*6+direction.x*(.34+j*.07),-.6+direction.y*(.34+j*.07),-2.03],[1,1,1],rotation);
    }
    const blade=airfoilGeometry({root:.2,span:1.2,rootZ:-.16,tipZ:.02,rootChord:.36,tipChord:.15,thickness:.2,dihedral:0,twist:.5,stations:9,segments:12}).rotateX(Math.PI/2);
    for(const angle of[0,TAU/3,TAU*2/3])add(plane,blade,m.metal,[side*6,-.6,-2.28],[1,1,1],[0,0,angle]);
    add(plane,new THREE.SphereGeometry(.25,24,16),aircraft,[side*6,-.6,-2.3],[1,1,1.4]);
    for(let z=-6;z<5;z+=1.8)box(plane,[side*1.46,.65,z],[.1,.55,.85],canopy);
  }
  add(plane,airfoilGeometry({root:0,span:3.3,rootZ:9.6,tipZ:12.2,rootChord:4,tipChord:1,thickness:.09,dihedral:0,stations:9}),aircraft,[0,.35,0],[1,1,1],[0,0,Math.PI/2]);
  for(const x of[-.65,.65]){
    add(plane,new RoundedBoxGeometry(.65,.38,.7,3,.09),engineDark,[x,-.62,-6]);
    add(plane,new RoundedBoxGeometry(.65,.9,.18,3,.08),engineDark,[x,.02,-5.7],[1,1,1],[.12,0,0]);
    add(plane,new THREE.TorusGeometry(.22,.025,6,24),m.metal,[x,.15,-6.7]);
  }
  box(plane,[0,.32,-7.03],[2.5,.7,.22],engineDark);
  for(const x of[-.8,-.4,0,.4,.8]){
    add(plane,new THREE.CylinderGeometry(.13,.13,.035,24),m.marble,[x,.42,-6.89],[1,1,1],[Math.PI/2,0,0]);
    box(plane,[x,.42,-6.86],[.015,.15,.015],m.ink);
  }
  add(plane,new THREE.CylinderGeometry(1.7,1.7,23,12),aircraft,[0,0,1],[1,1,1],[Math.PI/2,0,0],true);
  box(plane,[0,-.25,1],[29,.3,5],aircraft,true);box(plane,[0,1.7,11.8],[.2,3.8,2.4],aircraft,true);

  const [ventX,ventZ]=LANDMARKS.thermal,vents=area([ventX,floorHeight(ventX,ventZ),ventZ],55);
  const ventMouths=[],ventProfile=[[0,0],[3,0],[2.4,2],[1.7,6],[1.4,9],[1.2,10],[.8,10],[.7,8]].map(p=>new THREE.Vector2(...p));
  for(let i=0;i<12;i++){
    const a=i*2.399,r=7+rng()*22,x=Math.cos(a)*r,z=Math.sin(a)*r,s=.6+rng()*.9;
    if(reserved(x+ventX,z+ventZ,4))continue;
    add(vents,new THREE.LatheGeometry(ventProfile,40),basalt,[x,0,z],[s,s,s]);
    add(vents,new THREE.CylinderGeometry(1.4,2.4,10,8),basalt,[x,s*5,z],[s,s,s],[0,0,0],true);
    add(vents,new THREE.TorusGeometry(1.05,.17,10,36),m.brass,[x,s*9.8,z],[s,s,s],[Math.PI/2,0,0]);
    ventMouths.push([x,s*10,z]);
  }
  sign(vents,'DANGER / HOT VENTS\nHEAT SUIT ADVISED',[0,18,10],'#edb078');
  const [frostX,frostZ]=LANDMARKS.frozen,frost=area([frostX,floorHeight(frostX,frostZ),frostZ],52);
  const iceClusters=Array.from({length:4},(_,i)=>iceFormationGeometry(900+i)),iceNeedle=iceFormationGeometry(902,false);
  for(let i=0;i<65;i++){
    const a=rng()*TAU,r=rng()*29,h=3+rng()*14,x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(reserved(x+frostX,z+frostZ))continue;
    const ground=floorHeight(frostX+x,frostZ+z)-frost.root.position.y;
    add(frost,iceClusters[i%4],ice,[x,ground-.1,z],[2+rng()*2,h,2+rng()*2],[0,a,0]);
    add(frost,iceNeedle,ice,[x,ground-.1,z],[3,h,3],[0,a,0],true);
  }
  for(const x of[-23,23]){
    const z=-19,ground=floorHeight(frostX+x,frostZ+z)-frost.root.position.y;
    for(const side of[-1,1])add(frost,rubble,ice,[x+side*3,ground+5,z],[2.5,7,3]);
    add(frost,rubble,ice,[x,ground+11,z],[6,2.5,4]);
    for(let i=0;i<9;i++)add(frost,iceClusters[i%4],ice,[x+(rng()-.5)*8,ground+10,z+(rng()-.5)*4],[.7,2+rng()*4,.7],[Math.PI,0,0]);
  }
  for(const g of iceClusters)g.dispose();
  sign(frost,'FROSTMERE BASIN\nCOLD LINER ADVISED',[0,23,12],'#b3e8ec');
  const [worksX,worksZ]=LANDMARKS.radiation,works=area([worksX,floorHeight(worksX,worksZ),worksZ],52);
  box(works,[0,1,0],[42,1.2,34],rust);
  for(const x of[-12,12]){
    add(works,new THREE.CylinderGeometry(4,4,14,40),rust,[x,8,-4]);
    add(works,new THREE.CylinderGeometry(4,4,14,10),rust,[x,8,-4],[1,1,1],[0,0,0],true);
    for(let y=3;y<15;y+=3)add(works,new THREE.TorusGeometry(4.05,.14,8,36),m.metal,[x,y,-4],[1,1,1],[Math.PI/2,0,0]);
  }
  for(let i=0;i<24;i++){
    const x=(rng()-.5)*34,z=(rng()-.5)*28;
    if(reserved(x+worksX,z+worksZ))continue;
    add(works,new THREE.CylinderGeometry(.75,.75,1.8,20),rust,[x,2.1,z],[1,1,1],[0,0,rng()>.5?1.57:0]);
    if(i%3===0)add(works,new THREE.SphereGeometry(.65,12,8),glow,[x,1.3,z],[1,.2,1]);
  }
  sign(works,'RADIOACTIVE WORKS\nSHIELDING ADVISED',[0,17,14],'#d7e48c');

  for(const part of parts){
    const lod=new THREE.LOD();lod.addLevel(createPartModel(part,m),0);lod.addLevel(createPartModel(part,m,true),35);
    lod.position.set(...part.position);lod.rotation.y=Number(part.id.slice(5))*2.399;scene.add(lod);partMeshes.set(part.id,lod);
  }
  for(const chest of CHESTS){
    const lod=new THREE.LOD(),high=new THREE.Group();lod.position.set(...chest.position);lod.addLevel(high,0);
    const base={high,batches:new Map()};
    box(base,[0,-.82,0],[2.7,.16,1.7],m.darkWood);
    for(let row=0;row<7;row++){
      const y=-.8+row*.2;
      for(const z of[-.79,.79])box(base,[0,y,z],[2.7,.185,.13],m.wood);
      for(const x of[-1.28,1.28])box(base,[x,y,0],[.14,.185,1.56],m.darkWood);
    }
    const hinge=new THREE.Group();hinge.position.set(0,.5,-.85);high.add(hinge);
    const lid={high:hinge,batches:new Map()};
    add(lid,new THREE.CylinderGeometry(.925,.925,2.85,48,6,false,0,Math.PI),m.wood,[0,0,.85],[1,1,1],[0,0,Math.PI/2]);
    for(const x of[-1,1]){
      add(lid,new THREE.TorusGeometry(.94,.06,8,48,Math.PI),m.brass,[x,0,.85],[1,1,1],[0,Math.PI/2,0]);
      for(const z of[-.87,.87])box(base,[x,-.2,z],[.14,1.4,.065],m.brass);
      for(const z of[-.82,.82])for(const y of[-.65,.1]){
        add(base,new THREE.SphereGeometry(.07,10,8),m.brass,[x,y,z]);
      }
      add(lid,new THREE.TorusGeometry(.11,.04,8,24),m.brass,[x,0,0],[1,1,1],[0,Math.PI/2,0]);
    }
    box(base,[0,.37,.98],[.35,.5,.16],m.brass);
    add(base,new THREE.TorusGeometry(.14,.04,8,24,Math.PI),m.brass,[0,.62,.98]);
    box(base,[0,.37,1.07],[.045,.13,.015],m.ink);
    flush(base);flush(lid);
    high.position.y=-.5;
    const low=new THREE.Mesh(new THREE.BoxGeometry(2.7,1.8,1.7),m.wood);low.position.y=-.5;lod.addLevel(low,75);
    scene.add(lod);chests.set(chest.id,{lod,hinge});
  }
  for(const gate of PUZZLE_GATES){
    const root=createSealedGate(gate,m);root.userData.open=0;
    scene.add(root);gates.set(gate.id,root);
  }
  const vale=DISCOVERIES.find(d=>d.id==='vale'),remains=area([vale.position[0],vale.position[1]-1.4,vale.position[2]],9);
  const skeleton=createValeModel(m);
  const northFloor=supportBelow(vale.position[0],vale.position[2]-2,vale.position[1]+3),southFloor=supportBelow(vale.position[0],vale.position[2]+2,vale.position[1]+3);
  skeleton.rotation.x=-Math.atan2(southFloor-northFloor,4);skeleton.position.y=.15;remains.high.add(skeleton);
  sign(remains,'DR. M. VALE\nFINAL SURVEY',[1.3,.5,.4],'#dfc99a');
  remains.high.children.at(-1).scale.setScalar(.11);
  const recorder=new THREE.Mesh(new RoundedBoxGeometry(.22,.12,.35,3,.025),rust);recorder.position.set(.9,.15,.6);remains.high.add(recorder);
  const amber=new THREE.PointLight('#ffd18c',3,8,1.5);amber.position.set(.9,.45,.6);remains.high.add(amber);
  const line=new THREE.CatmullRomCurve3([[0,.12,1],[.5,.1,1.8],[-.4,.09,2.4],[.4,.1,2.6],[1.2,.12,2.1]].map(p=>new THREE.Vector3(...p)));
  remains.high.add(new THREE.Mesh(new THREE.TubeGeometry(line,32,.018,6,false),m.brass));
  const chamber=area(SLUICE_CHAMBER.center,20),heart=createHeartModel(m);
  heart.position.set(-2,0,0);heart.rotation.y=Math.PI/2;chamber.high.add(heart);
  sign(chamber,'STILLWATER / MIMICRY TRIAL\nDO NOT RETURN THE SIGNAL',[2,4,0],'#a0d8dd',Math.PI/2);
  for(const z of[-5,5]){
    box(chamber,[-3,-7,z],[13,.6,.8],m.metal);
    add(chamber,cylinderGeo,rust,[-4,-3,z],[.4,8,.4]);
    for(let y=-6;y<=0;y+=1)add(chamber,new THREE.TorusGeometry(.45,.06,8,20),m.brass,[-4,y,z],[1,1,1],[0,0,Math.PI/2]);
  }
  const chamberGears=new THREE.Group();chamberGears.position.set(1,-5.7,3);chamber.high.add(chamberGears);
  for(let i=0;i<3;i++){const restored=createRestoredMechanism(m);restored.position.x=i*.9;restored.scale.setScalar(.7);chamberGears.add(restored);}
  const glass=new THREE.Mesh(new THREE.BoxGeometry(.2,5,4),m.metal);glass.position.set(-2,0,-7);chamber.high.add(glass);
  const echo=createDiverEcho(m);echo.scale.setScalar(1.2);echo.rotation.y=Math.PI/2;echo.position.set(-1,-1,-6.5);chamber.high.add(echo);
  const plug=createDrainPlug(m);plug.position.set(1,-7,-3);chamber.high.add(plug);
  const forbidden=createForbiddenLever(m);forbidden.position.set(5,0,-5);forbidden.rotation.y=Math.PI/2;chamber.high.add(forbidden);
  sign(chamber,'DO NOT PULL\nGEOLOGICAL CONTAINMENT',[5,2,-5],'#ffd398',Math.PI/2);
  chamber.high.children.at(-1).scale.setScalar(.5);
  const reset=createResetConsole(m);reset.position.set(5,0,5);reset.rotation.y=Math.PI/2;chamber.high.add(reset);
  sign(chamber,'RESET',[5,1.3,5],'#ffd398',Math.PI/2);chamber.high.children.at(-1).scale.setScalar(.3);
  sign(chamber,'this will reset your stats,\nyour player will start all over again',[5,-1,5],'#d7dfad',Math.PI/2);
  chamber.high.children.at(-1).scale.setScalar(.4);
  add(chamber,new THREE.TorusGeometry(.8,.09,12,48),m.brass,[4,3,-4],[1,1,1],[0,Math.PI/2,0]);
  const anchor=new THREE.Mesh(new THREE.SphereGeometry(.55,32,24),new THREE.MeshBasicMaterial({color:'#000000'}));anchor.position.set(4,3,-4);chamber.high.add(anchor);
  box(chamber,[5,-3,0],[.5,1.3,1.8],m.metal);
  add(chamber,new THREE.TorusGeometry(.45,.08,8,24),m.brass,[5.3,-2.5,0],[1,1,1],[0,Math.PI/2,0]);
  sign(chamber,'CATHEDRAL\nLAUNCH CLEARANCE',[5,-1.2,0],'#b0e6df',Math.PI/2);chamber.high.children.at(-1).scale.setScalar(.32);
  const chamberLight=new THREE.PointLight('#6bd7e8',0,24,1.5);chamberLight.position.set(0,1,0);chamber.high.add(chamberLight);
  const consequenceProps=new THREE.Group();scene.add(consequenceProps);
  if(CYCLE){
    if(CONSEQUENCE.ending==='reflection'){
      const guide=createDiverEcho(m);guide.position.set(...MAZE.point(62));guide.scale.setScalar(.6);consequenceProps.add(guide);
    }else if(CONSEQUENCE.ending==='rewind'){
      const relic=createRestoredMechanism(m);relic.position.set(3,3,144);consequenceProps.add(relic);
    }else if(['drain','rupture','reset','singularity','starship'].includes(CONSEQUENCE.ending)){
      const x=24,z=153,y=floorHeight(x,z)+1;
      if(CONSEQUENCE.ending==='drain'){
        const washedUp=createDrainPlug(m);washedUp.scale.setScalar(.4);washedUp.position.set(x,y,z);washedUp.rotation.z=.25;consequenceProps.add(washedUp);
      }else if(CONSEQUENCE.ending==='rupture'){
        const broken=createForbiddenLever(m);broken.position.set(x,y,z);broken.rotation.z=.65;broken.userData.handle.rotation.x=-1.5;consequenceProps.add(broken);
      }else if(CONSEQUENCE.ending==='reset'){
        const remembered=area([x,y,z],8),console=createResetConsole(m);remembered.high.add(console);
        sign(remembered,'I REMEMBER YOU',[0,1.25,0]);remembered.high.children.at(-1).scale.setScalar(.35);
      }else if(CONSEQUENCE.ending==='starship'){
        const petal=area([x,y,z],8);
        const crust=new THREE.Mesh(rubble,limestone);crust.scale.set(1.5,.22,.85);crust.rotation.z=.15;petal.high.add(crust);
        const lining=new THREE.Mesh(new THREE.BoxGeometry(3,.1,1.2),m.metal);lining.position.set(0,.45,0);lining.rotation.z=.15;petal.high.add(lining);
        const chart=new THREE.BufferGeometry().setFromPoints(Array.from({length:14},(_,i)=>new THREE.Vector3(Math.sin(i*12.7)*1.25,.65+Math.sin(i*12.7)*.18,Math.cos(i*4.9)*.45)));
        petal.high.add(new THREE.Points(chart,new THREE.PointsMaterial({color:'#b8eeeb',size:.07})));
        sign(petal,'CATHEDRAL / SHED NOZZLE PETAL\nUNKNOWN STAR CHART',[0,1.8,0]);petal.high.children.at(-1).scale.setScalar(.4);
      }else{
        const lens=new THREE.Mesh(new THREE.SphereGeometry(.55,32,24),new THREE.MeshBasicMaterial({color:'#000000'}));lens.position.set(x,y+1,z);consequenceProps.add(lens);
        for(let i=0;i<12;i++){
          const a=i/12*TAU,stone=new THREE.Mesh(rubble,limestone);stone.scale.setScalar(.13);
          stone.position.set(x+Math.cos(a)*2,y-.7,z+Math.sin(a)*2);consequenceProps.add(stone);
        }
      }
    }else{
      for(let i=0;i<7;i++){
        const beacon=new THREE.Mesh(new THREE.SphereGeometry(.25,16,12),CONSEQUENCE.ending==='containment'?glow:blue);
        beacon.position.set(...(CONSEQUENCE.ending==='voice'?MAZE.point((i*9)%63):[15+i*2,-7-i,112-i*4]));consequenceProps.add(beacon);
      }
      if(CONSEQUENCE.ending==='invitation'){
        const watcher=createHeartModel(m);watcher.scale.setScalar(.7);watcher.position.set(23,-17,103);consequenceProps.add(watcher);
      }
    }
  }
  const mechanisms=new Map();
  for(const h of HOTSPOTS){
    const root=new THREE.Group();root.position.set(...h.position);root.rotation.y=h.yaw||0;
    const pedestal=new THREE.Mesh(new THREE.CylinderGeometry(.9,1.2,2,24),rust);pedestal.position.y=-.4;root.add(pedestal);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.9,.13,12,40),h.item==='sun-disc'?m.brass:m.metal);ring.position.z=.45;root.add(ring);
    for(let i=0;i<4;i++){const spoke=new THREE.Mesh(new THREE.BoxGeometry(.1,1.65,.12),m.brass);spoke.rotation.z=i*Math.PI/4;spoke.position.z=.45;root.add(spoke);}
    const indicator=new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),blue);indicator.position.set(0,1.25,0);root.add(indicator);
    scene.add(root);mechanisms.set(h.id,{root,ring});
  }
  const restored=new Map();
  for(let i=0;i<MECHANISMS.length;i++){
    const display=createRestoredMechanism(m);display.scale.setScalar(.65);display.position.set(13.6+i%4*1.6,7.67,161.8+Math.floor(i/4)*.75);scene.add(display);restored.set(MECHANISMS[i].id,display);
  }
  const suitRack=area([1.5,2.6,155.7],12);
  const suitRubber=new THREE.MeshStandardMaterial({color:'#233a38',roughness:.85});
  for(const [i,suit]of[...DIVING_SUITS,EQUIPMENT[3]].entries()){
    const x=(i-1)*2.5,fabric=m.organic(suit.color,{roughness:.8,microBump:.008});
    box(suitRack,[x,.08,0],[1.8,.16,1.2],m.darkWood);
    add(suitRack,new THREE.LatheGeometry([[0,.95],[.28,.95],[.34,1.15],[.31,1.4],[.44,1.8],[.49,2.05],[.3,2.2],[.16,2.28],[0,2.28]].map(p=>new THREE.Vector2(...p)),40),fabric,[x,0,0],[1,1,.65]);
    add(suitRack,new THREE.TorusGeometry(.18,.05,8,32),suitRubber,[x,2.33,0],[1,1,1],[Math.PI/2,0,0]);
    add(suitRack,new THREE.TorusGeometry(.34,.04,8,32),suitRubber,[x,1.3,0],[1,1,.65],[Math.PI/2,0,0]);
    for(const side of[-1,1]){
      add(suitRack,new THREE.CylinderGeometry(.17,.2,1.2,16),fabric,[x+side*.24,.72,0]);
      add(suitRack,new THREE.CylinderGeometry(.15,.19,1.25,16),fabric,[x+side*.57,1.6,0],[1,1,1],[0,0,side*.15]);
      add(suitRack,new RoundedBoxGeometry(.4,.28,.7,3,.07),suitRubber,[x+side*.24,.26,-.1]);
      add(suitRack,new RoundedBoxGeometry(.26,.32,.13,3,.04),suitRubber,[x+side*.24,.73,-.17]);
      add(suitRack,new THREE.SphereGeometry(.16,20,12),suitRubber,[x+side*.67,.98,0],[1,1.3,.7]);
      add(suitRack,new RoundedBoxGeometry(.08,.75,.05,2,.015),suitRubber,[x+side*.27,1.85,-.29],[1,1,1],[0,0,-side*.1]);
      add(suitRack,new THREE.CylinderGeometry(.19,.19,1,20),m.metal,[x+side*.22,1.7,.45]);
      add(suitRack,new THREE.CylinderGeometry(.045,.045,.15,12),m.brass,[x+side*.22,2.25,.45]);
    }
    add(suitRack,new THREE.SphereGeometry(.4,28,20),fabric,[x,2.65,0]);
    add(suitRack,new RoundedBoxGeometry(.57,.3,.12,3,.055),canopy,[x,2.68,-.34]);
    box(suitRack,[x,1.8,-.27],[.22,.3,.06],m.brass);
    sign(suitRack,`${suit.maxDepth} m\n${i===0?'SURVEY':i===1?'DEEP':'ABYSSAL'}`,[x,.57,-.72],'#d7dfad',Math.PI);
    suitRack.high.children.at(-1).scale.setScalar(.28);
  }
  const tankRack=area([5.2,2.6,147],8);
  for(const [i,tank]of OXYGEN_TANKS.entries()){
    const x=(i-1)*1.3,paint=m.textured('alloy',tank.color,{metalness:.3,microBump:.006,textureScale:2});
    box(tankRack,[x,.04,0],[1,.08,.8],m.darkWood);
    for(let n=0;n<(i?2:1);n++){
      const bx=x+(i?(n-.5)*.4:0),radius=i===2?.22:.18,height=i===2?1.35:1.15;
      add(tankRack,new THREE.LatheGeometry([[0,0],[radius*.8,0],[radius,.07],[radius,height-.12],[radius*.75,height],[.055,height+.035]].map(p=>new THREE.Vector2(...p)),32),paint,[bx,.08,0]);
      add(tankRack,new THREE.CylinderGeometry(.045,.045,.15,16),m.brass,[bx,height+.18,0]);
      for(const y of[.35,.8])add(tankRack,new THREE.TorusGeometry(radius+.012,.025,8,32),m.ink,[bx,y,0],[1,1,1],[Math.PI/2,0,0]);
    }
    sign(tankRack,`${tank.liters} L\n${i===0?'REEF':i===1?'TWIN':'EXPEDITION'}`,[x,.32,-.48],'#d7dfad',Math.PI);
    tankRack.high.children.at(-1).scale.setScalar(.17);
  }

  const sturgeon=new THREE.LOD(),fishHigh=new THREE.Group(),fishLow=new THREE.Group();
  const sturgeonMotion=createWildlifeSchool({seed:1941});
  const keeper=sturgeonMotion.add({center:STURGEON.center,radius:STURGEON.radius,height:2,clearance:7,speed:1.1});
  sturgeon.position.copy(keeper.position);
  const skin=m.organic('#7f9490',{roughness:.63}),belly=m.organic('#c1c6a8',{roughness:.7});
  const profile=[[0,0],[.12,.8],[.48,1.6],[.85,2.6],[1.02,3.6],[1,4.7],[.85,6],[.58,7.3],[.3,8.5],[.12,9.5],[0,9.8]].map(p=>new THREE.Vector2(...p));
  const bodyGeo=new THREE.LatheGeometry(profile,64).rotateZ(-Math.PI/2).translate(-4.5,0,0);
  fishHigh.add(new THREE.Mesh(bodyGeo,skin));
  fishLow.add(new THREE.Mesh(new THREE.LatheGeometry(profile,12).rotateZ(-Math.PI/2).translate(-4.5,0,0),skin));
  const eyeMaterial=new THREE.MeshStandardMaterial({color:'#101d1c',roughness:.17});
  for(const sign of[-1,1]){
    const eyeMesh=new THREE.Mesh(new THREE.SphereGeometry(.105,20,16),eyeMaterial);eyeMesh.position.set(-2.8,.26,sign*.55);fishHigh.add(eyeMesh);
    for(let row=0;row<3;row++)for(let i=0;i<19;i++){
      const x=-2.3+i*.36,angle=(row*.8+.25)*sign,radius=.65+Math.sin((x+3)/8*Math.PI)*.32;
      const plate=new THREE.Mesh(new THREE.ConeGeometry(.20,.29,5),belly);
      plate.position.set(x,Math.cos(angle)*radius,Math.sin(angle)*radius);plate.rotation.x=angle;fishHigh.add(plate);
    }
    const fin=new THREE.Mesh(new THREE.SphereGeometry(1,20,10),skin);
    fin.scale.set(1.45,.07,.85);fin.rotation.y=sign*.4;fin.position.set(-.7,-.5,sign*1.1);fishHigh.add(fin);
    for(let i=0;i<2;i++){
      const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-3.1-i*.22,-.28,sign*.18),new THREE.Vector3(-3.3-i*.2,-.65,sign*.25),new THREE.Vector3(-3.45-i*.2,-.85,sign*.29)]);
      fishHigh.add(new THREE.Mesh(new THREE.TubeGeometry(curve,10,.025,5),belly));
    }
  }
  const tail=new THREE.Group();tail.position.x=4.5;
  for(const sign of[-1,1]){
    const lobe=new THREE.Mesh(new THREE.SphereGeometry(1,24,12),skin);
    lobe.position.set(.5,sign*(sign>0?1.0:.65),0);lobe.scale.set(1.1,sign>0?1.6:1,.08);lobe.rotation.z=-sign*.35;tail.add(lobe);
  }
  fishHigh.add(tail);sturgeon.addLevel(fishHigh,0);sturgeon.addLevel(fishLow,65);scene.add(sturgeon);
  const smokeCount=300,smokePositions=new Float32Array(smokeCount*3);
  const smokeGeometry=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(smokePositions,3));
  const smokeCanvas=document.createElement('canvas');smokeCanvas.width=smokeCanvas.height=128;
  const smokeContext=smokeCanvas.getContext('2d'),smokePixels=smokeContext.createImageData(128,128);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const r=Math.hypot((x-63.5)/63.5,(y-63.5)/63.5),n=fbm(x*.075,y*.075,4),i=(x+y*128)*4;
    smokePixels.data.set([255,255,255,Math.round(Math.max(0,1-r*r)**2*(.35+n*.65)*200)],i);
  }
  smokeContext.putImageData(smokePixels,0,0);
  const smoke=new THREE.Points(smokeGeometry,new THREE.PointsMaterial({map:new THREE.CanvasTexture(smokeCanvas),color:'#596656',size:4.1,transparent:true,opacity:.18,depthWrite:false}));
  scene.add(smoke);
  for(const a of areas){
    flush(a);
    if(!a.low.children.length){a.root.remove(a.low);a.root.levels.pop();}
  }
  // The fish has many small scutes; merge static parts so they do not become draw calls.
  const fishBatches=new Map();
  for(const child of [...fishHigh.children]){
    if(!child.isMesh)continue;
    child.updateMatrix();let geometry=child.geometry.clone().applyMatrix4(child.matrix);
    if(geometry.index)geometry=geometry.toNonIndexed();
    if(!fishBatches.has(child.material))fishBatches.set(child.material,[]);
    fishBatches.get(child.material).push(geometry);fishHigh.remove(child);
  }
  for(const [material,geometries] of fishBatches)fishHigh.add(new THREE.Mesh(mergeGeometries(geometries),material));
  return {
    parts, sturgeon, keeper,
    get streaming(){return {visibleAreas:areas.filter(a=>a.root.visible).length,lowAreas:areas.filter(a=>a.root.visible&&a.root.getCurrentLevel()>0).length};},
    update(time,camera,state,lowQuality,dt=0){
      const submerged=camera.position.y<-.3,range=lowQuality?105:155;
      for(const a of areas){
        a.root.visible=camera.position.distanceTo(a.root.position)<range+a.radius || (!submerged&&a===eye);
        a.root.levels[1] && (a.root.levels[1].distance=lowQuality?55:95);
        a.root.update(camera);
      }
      for(const [id,mesh]of partMeshes){
        mesh.visible=!state.parts.includes(id)&&camera.position.distanceToSquared(mesh.position)<75**2;
        mesh.update(camera);
      }
      for(const [id,display]of restored)display.visible=state.mechanisms.includes(id)&&camera.position.distanceToSquared(display.position)<65**2;
      for(const [id,{lod,hinge}]of chests){
        lod.visible=camera.position.distanceToSquared(lod.position)<145**2;
        hinge.rotation.x=state.opened.includes(id)?-1.25:0;lod.update(camera);
      }
      for(const gate of PUZZLE_GATES){
        const root=gates.get(gate.id),target=state.unlocks.includes(gate.unlock)?1:0;
        root.userData.open=THREE.MathUtils.damp(root.userData.open,target,2.8,dt);
        for(const leaf of root.userData.doors)leaf.position[root.userData.axis]=leaf.userData.side*(root.userData.width/4+root.userData.open*root.userData.width*.55);
      }
      const revealed=state.unlocks.includes('sluice-open');
      chamber.root.visible=chamber.root.visible&&revealed;
      chamberLight.intensity=revealed?15+Math.max(0,Math.sin(time*2.7))*6:0;
      heart.userData.iris.rotation.z=Math.sin(time*.22)*.08;
      heart.userData.iris.scale.setScalar(1+Math.sin(time*.9)*.025);
      chamberGears.rotation.y=time*.12;
      amber.intensity=2+Math.sin(time*1.3)*.6;
      consequenceProps.visible=CYCLE>0;
      for(const child of consequenceProps.children)if(child.isMesh)child.scale.setScalar(.8+Math.sin(time*2.5)*.2);
      for(const h of HOTSPOTS)mechanisms.get(h.id).ring.rotation.z=state.unlocks.includes(h.unlock)?time*.25:0;
      sturgeonMotion.update(dt);sturgeon.position.copy(keeper.position);
      sturgeon.rotation.y=keeper.yaw+Math.PI/2;tail.rotation.y=Math.sin(time*1.8)*.19;
      sturgeon.visible=keeper.active&&!['carried','respawning'].includes(keeper.captureState)&&camera.position.distanceToSquared(sturgeon.position)<145**2;sturgeon.update(camera);
      smoke.visible=submerged&&camera.position.distanceToSquared(vents.root.position)<120**2;
      if(smoke.visible){
        for(let i=0;i<smokeCount;i++){
          const age=(time*.07+i*.037)%1,a=i*2.399+age,r=.25+age*4,mouth=ventMouths[i%ventMouths.length];
          smokePositions[i*3]=ventX+mouth[0]+Math.cos(a)*r+age*3;
          smokePositions[i*3+1]=vents.root.position.y+mouth[1]+age*23;
          smokePositions[i*3+2]=ventZ+mouth[2]+Math.sin(a)*r;
        }
        smokeGeometry.attributes.position.needsUpdate=true;
      }
    },
  };
}
