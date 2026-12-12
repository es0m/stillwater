import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { spongeGeometry, erodedBlockGeometry, airfoilGeometry, airfoilPoint, shellGeometry } from '../src/asset-geometry.js';
import { caveSurface, decorationClearance, wallReefSites } from '../src/environment-details.js';
import { lSystemCoralGeometry, fractalPlateGeometry } from '../src/natural-geometry.js';
import { CAVES, REGIONS, AZURE_EYE, nearEye, density, makeRelics } from '../src/world-data.js';
import { buildTerrain } from '../src/terrain.js';
import { RELIC_TYPES, PART_TYPES } from '../src/relic-data.js';
import { createRelicModel, createPartModel, gearGeometry } from '../src/treasure-models.js';
import { createSealedGate,createValeModel } from '../src/mystery-models.js';
import { PUZZLE_GATES } from '../src/world-data.js';
let terrainGeometry;
const terrain=()=>terrainGeometry||=buildTerrain().geometry;

test('wall reefs attach to steep real terrain, keep branches in water and leave the Eye arch and puzzle routes clear',()=>{
  const relics=makeRelics(),sites=wallReefSites(terrain(),relics);
  assert.deepEqual(sites,wallReefSites(terrain(),relics));
  assert.ok(sites.length>400&&sites.length<=650,'wall growth covers the lake without unbounded placement');
  const eyeSites=sites.filter(s=>nearEye(s.position[0],s.position[2],5));
  assert.ok(eyeSites.length>60,'the accessible sinkhole has a substantial wall garden');
  const geometries=[lSystemCoralGeometry(418),lSystemCoralGeometry(921,true),fractalPlateGeometry(216)],up=new THREE.Vector3(0,1,0);
  let exposed=0,submerged=0;
  for(const [i,s]of sites.entries()){
    const root=new THREE.Vector3(...s.position),normal=new THREE.Vector3(...s.normal),eye=nearEye(root.x,root.z,5);
    assert.ok(Math.abs(normal.y)<.59,'not floor dressing relabeled as wall growth');
    assert.ok(decorationClearance(...s.position,relics,5,{eyeWall:eye}));
    const front=root.clone().addScaledVector(normal,1.85*s.scale),back=root.clone().addScaledVector(normal,-1);
    assert.ok(density(...front.toArray())<-.12&&density(...front.toArray())<density(...back.toArray()),'growth faces navigable water');
    if(eye){
      const [a,b]=AZURE_EYE.arch;
      assert.ok(!(root.x>a[0]-5&&root.x<b[0]+5&&Math.abs(root.z-a[2])<6&&Math.abs(root.y-a[1])<6),'the swim-through stays bare');
    }
    if(i%10)continue;
    const q=new THREE.Quaternion().setFromUnitVectors(up,normal).multiply(new THREE.Quaternion().setFromAxisAngle(up,s.spin));
    const p=geometries[s.variant].attributes.position;
    for(let j=0;j<p.count;j+=19){
      if(p.getY(j)<.2)continue;
      const v=new THREE.Vector3().fromBufferAttribute(p,j).multiplyScalar(s.scale).applyQuaternion(q).add(root).addScaledVector(normal,-.1);
      exposed++;if(density(...v.toArray())<.2)submerged++;
    }
  }
  assert.ok(submerged/exposed>.95,`${submerged}/${exposed} branch and plate samples must be outside rock`);
  for(const g of geometries)g.dispose();
});

test('closed sluice doors occlude the whole aperture and Vale is a detailed grounded skeletal diver',()=>{
  const mat=new THREE.MeshStandardMaterial(),m={metal:mat,brass:mat,organic:()=>mat};
  const gate=createSealedGate(PUZZLE_GATES[0],m);gate.updateMatrixWorld(true);
  for(const y of[-6,0,6])for(const z of[-5,-2,0,2,5]){
    const ray=new THREE.Raycaster(new THREE.Vector3(-260,-82+y,-365.5+z),new THREE.Vector3(-1,0,0));
    assert.ok(ray.intersectObject(gate,true).length,'no see-through bars or center seam');
  }
  const vale=createValeModel(m),bounds=new THREE.Box3().setFromObject(vale);
  assert.ok(Math.abs(bounds.min.y)<1e-5);assert.ok(bounds.max.z-bounds.min.z>3.5);
  let vertices=0;vale.traverse(o=>{if(o.isMesh)vertices+=o.geometry.attributes.position.count;});
  assert.ok(vertices>12000,'ribs, finger bones, skull, teeth, harness and cylinders are real geometry');
});

test('eroded masonry retains flat bearing planes and has genuinely irregular sides',()=>{
  const geometry=erodedBlockGeometry(41),p=geometry.attributes.position,top=[],bottom=[],sides=[];
  for(let i=0;i<p.count;i++){
    const y=p.getY(i);
    if(y>.499)top.push(y);else if(y<-.499)bottom.push(y);
    else if(p.getX(i)>.4)sides.push(p.getX(i));
  }
  assert.ok(top.length>20&&bottom.length>20);
  assert.ok(top.every(y=>y===.5)&&bottom.every(y=>y===-.5),'stacked stones must not float or pierce their supports');
  assert.ok(Math.max(...sides)-Math.min(...sides)>.02);
});

test('aircraft airfoils are tapered, cambered volumes with outward upper normals',()=>{
  for(const side of[-1,1]){
    const options={side},geometry=airfoilGeometry(options),p=geometry.attributes.position,n=geometry.attributes.normal;
    const upper=airfoilPoint(.5,.3,options),lower=airfoilPoint(.5,.3,options,false);
    assert.ok(upper.y-lower.y>.4,'not a flat polygon extruded to a constant thickness');
    assert.ok(airfoilPoint(.5,0,options).distanceTo(airfoilPoint(.5,0,options,false))<1e-8);
    assert.ok(airfoilPoint(.5,1,options).distanceTo(airfoilPoint(.5,1,options,false))<1e-8);
    assert.ok(airfoilPoint(0,1,options).z-airfoilPoint(0,0,options).z>airfoilPoint(1,1,options).z-airfoilPoint(1,0,options).z);
    for(let i=0;i<p.count;i++)assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)+n.getY(i)));
    assert.ok(n.getY(6*48+9)>.5,'upper skin faces the light on either wing');
  }
});

test('mechanical gears have real spoke windows, a central bore and solid outer rims',()=>{
  const mesh=new THREE.Mesh(gearGeometry(1,28,.12),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));mesh.updateMatrixWorld();
  const ray=new THREE.Raycaster(new THREE.Vector3(0,2,0),new THREE.Vector3(0,-1,0));
  assert.equal(ray.intersectObject(mesh).length,0,'central bore');
  ray.ray.origin.x=.5;assert.equal(ray.intersectObject(mesh).length,0,'spoke window, not a painted line');
  ray.ray.origin.x=.77;assert.ok(ray.intersectObject(mesh).length>0,'solid rim');
  ray.ray.origin.set(Math.cos(Math.PI/6)*.5,2,Math.sin(Math.PI/6)*.5);
  assert.ok(ray.intersectObject(mesh).length>0,'a real connecting spoke');
});

test('spiral shells have separated inner and outer walls around a real cavity',()=>{
  const geometry=shellGeometry(),mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));mesh.updateMatrixWorld();
  const ray=new THREE.Raycaster(new THREE.Vector3(.6,2,0),new THREE.Vector3(0,-1,0)),hits=ray.intersectObject(mesh);
  assert.ok(hits.length>=4,'outer skin, inner wall and open shell cavity');
  const heights=[...new Set(hits.map(h=>h.point.y.toFixed(5)))].map(Number).sort((a,b)=>a-b);
  assert.ok(heights.at(-2)-heights[1]>.2,'interior is not a solid blob');
});

test('artifact forms and mechanical fragments have grounded geometry at both LODs',()=>{
  const m={brass:new THREE.MeshStandardMaterial(),stone:new THREE.MeshStandardMaterial(),darkWood:new THREE.MeshStandardMaterial(),metal:new THREE.MeshStandardMaterial()};
  const signatures=new Set();
  for(const low of[false,true])for(const [types,create]of[[RELIC_TYPES,createRelicModel],[PART_TYPES,createPartModel]])for(const type of types){
    const model=create(type,m,low),bounds=new THREE.Box3().setFromObject(model);
    assert.ok(Math.abs(bounds.min.y+1.4)<.00001,type.kind);
    assert.ok(bounds.max.y>bounds.min.y);
    assert.ok(model.children.length<=3,'detailed assets merge by material');
    if(!low&&types===RELIC_TYPES)signatures.add(model.children.reduce((n,c)=>n+c.geometry.attributes.position.count,0));
  }
  assert.ok(signatures.size>=10,'artifacts must be different forms, not repeated diamonds');
});

test('cave dressing finds the real floor and roof, without sealing the skylight', () => {
  for (const cave of CAVES.filter(c=>c.id!=='maze'&&c.id!=='vault')) {
    for (const direction of [-1, 1]) {
      const x = cave.center[0] + 11, z = cave.center[2] + 3;
      const surface = caveSurface(cave, x, z, direction);
      assert.notEqual(surface, null);
      assert.ok(Math.abs(density(x, surface, z)) < .01);
      assert.ok(density(x, surface - direction * .3, z) < 0);
      assert.ok(density(x, surface + direction * .3, z) > 0);
    }
  }
  assert.equal(caveSurface(CAVES[0], CAVES[0].center[0], CAVES[0].center[2], 1), null);
});

test('dense decorations preserve entrances, destinations and collectible sightlines', () => {
  const relics = makeRelics();
  for (const c of CAVES) {
    assert.equal(decorationClearance(...c.entrance, relics), false);
    const mid = c.center.map((v, i) => (v + c.entrance[i]) / 2);
    assert.equal(decorationClearance(...mid, relics), false);
    if(c.approach){
      const tunnelMid=c.approach.map((v,i)=>(v+c.entrance[i])/2);
      assert.equal(decorationClearance(...tunnelMid,relics),false,'the bent outside passage stays free of decorative blockers');
    }
  }
  for (const r of REGIONS) assert.equal(decorationClearance(...r.target, relics), false);
  for (const r of relics) assert.equal(decorationClearance(...r.position, relics), false);
  assert.equal(decorationClearance(-40, -25, 70, relics), true);
  const changing=[];
  assert.equal(decorationClearance(-40,-25,70,changing),true);
  changing.push({position:[-40,-25,70]});
  assert.equal(decorationClearance(-40,-25,70,changing),false,'cached landmark data must not cache a caller-supplied relic list');
  changing[0].position[0]-=50;
  assert.equal(decorationClearance(-40,-25,70,changing),true);
});

test('barrel sponges have a recessed throat rather than a solid flat cap', () => {
  const mesh = new THREE.Mesh(spongeGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  mesh.updateMatrixWorld();
  const ray = new THREE.Raycaster(new THREE.Vector3(.1, 3, 0), new THREE.Vector3(0, -1, 0));
  const inner = ray.intersectObject(mesh)[0];
  ray.ray.origin.x = .58;
  const lip = ray.intersectObject(mesh)[0];
  assert.ok(inner && lip);
  assert.ok(lip.point.y - inner.point.y > .7);
});

test('exposed Cathedral bedding is limestone rather than grass-tinted terraces',()=>{
  const {position,color}=terrain().attributes,cathedral=CAVES.find(c=>c.id==='cathedral');
  let exposed=0;
  for(let i=0;i<position.count;i++){
    if(position.getY(i)<3||Math.hypot((position.getX(i)-cathedral.center[0])/(cathedral.radius[0]+12),(position.getZ(i)-cathedral.center[2])/(cathedral.radius[2]+12))>.7)continue;
    assert.ok(color.getX(i)>color.getY(i)&&color.getY(i)>color.getZ(i),'sunlit rock keeps its warm mineral colour');
    exposed++;
  }
  assert.ok(exposed>40,'the colour change reaches actual exposed outcrop geometry');
});

test('refined terrain has no interior open edges and normals face navigable space', () => {
  const geometry = terrain(), positions = geometry.attributes.position, normals = geometry.attributes.normal;
  const indices = geometry.index.array, edges = new Map();
  for (let i = 0; i < indices.length; i += 3) for (let j = 0; j < 3; j++) {
    const a = indices[i + j], b = indices[i + (j + 1) % 3], key = Math.min(a, b) * positions.count + Math.max(a, b);
    edges.set(key, (edges.get(key) || 0) + 1);
  }
  for (const [key, count] of edges) {
    // Surface-net saddle cells can join four faces; they are not open seams.
    if (count === 2 || count === 4) continue;
    const i = Math.floor(key / positions.count);
    assert.ok(Math.abs(positions.getX(i)) > 240 || Math.abs(positions.getZ(i)) > 240 || positions.getY(i) > 95);
  }
  let tested = 0, seamTested = 0;
  for (let i = 0; i < positions.count; i++) {
    // Keep the Cathedral's weathering-boundary cell covered independently of remote cave vertices.
    const cathedralSeam=positions.getX(i)>=-90&&positions.getX(i)<-88&&positions.getY(i)>=-16&&positions.getY(i)<-14&&positions.getZ(i)>=30&&positions.getZ(i)<32;
    if(i%47!==0&&!cathedralSeam)continue;
    const p = new THREE.Vector3().fromBufferAttribute(positions, i), n = new THREE.Vector3().fromBufferAttribute(normals, i);
    if (p.y > 0 || p.y < -67 || Math.abs(p.x) > 150 || Math.abs(p.z) > 150 || n.lengthSq() < .9) continue;
    const air = p.clone().addScaledVector(n, .5), solid = p.clone().addScaledVector(n, -.5);
    assert.ok(density(...air.toArray()) < density(...solid.toArray()), `inward normal at ${p.toArray()}`);
    tested++;
    if(cathedralSeam)seamTested++;
  }
  assert.ok(tested > 50);
  assert.ok(seamTested>0,'the weathering-boundary regression cell stays explicitly covered');
});
