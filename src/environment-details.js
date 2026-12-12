import * as THREE from 'three';
import { rockGeometry, leafGeometry, spongeGeometry, createCoralVariants, stalactiteGeometry, mountainGeometry } from './asset-geometry.js';
import { createTree, createTreeGeometries, treeSpeciesAt } from './tree-generation.js';
import { treeWindBounds } from './tree-motion.js';
import { lSystemCoralGeometry, fractalPlateGeometry, iceFormationGeometry } from './natural-geometry.js';
import { random, noise, floorHeight, density, CAVES, CAVE_HABITATS, REGIONS, REEF_GARDENS, AZURE_EYE, smooth, nearEye, PUZZLE_GATES, SLUICE_CHAMBER, PLANE, SANCTUARY, LANDMARKS, WORLD_BOTTOM, shorelineRadius } from './world-data.js';
import { CHESTS, HOTSPOTS, DISCOVERIES, makeMechanismParts } from './expedition.js';
const mechanismParts=makeMechanismParts();
const clearanceObjects=[...CHESTS,...HOTSPOTS,...DISCOVERIES];
const clearanceSegments=CAVES.flatMap(c=>{
  const route=c.system?.route||[c.entrance,c.center];
  return route.slice(1).map((p,i)=>{
    const [x,y,z]=route[i],dx=p[0]-x,dy=p[1]-y,dz=p[2]-z;
    return {x,y,z,dx,dy,dz,lengthSq:dx*dx+dy*dy+dz*dz,radius:c.system?c.system.tunnel:2.1};
  });
});
const templeClearanceHeight=floorHeight(34,-37)+17;

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);

const reefPalettes=[
  ['#ffc05c','#f5a344','#ffd087'],
  ['#fa7f87','#ee686e','#ffa59c'],
  ['#bd8be8','#d0a5ed','#a77cda'],
  ['#5fd0bb','#82ddcc','#50baa9'],
  ['#7aaee9','#96c5ef','#7095d4'],
  ['#ffe2ac','#f6d4ac','#fff0cb'],
];
const gardenColours=[
  [0,0,1,1,5,2,3,4],
  [3,3,4,0,5,1,2,2],
  [2,2,1,1,4,3,0,5],
  [4,4,3,3,2,5,1,0],
];
function reefColourAt(x,y,z){
  let garden=0,nearest=Infinity;
  REEF_GARDENS.forEach(({center},i)=>{
    const distance=Math.hypot(x-center[0],z-center[1]);
    if(distance<nearest){nearest=distance;garden=i;}
  });
  const u=x+y*.32,v=z-y*.19,cx=Math.floor(u/10),cz=Math.floor(v/10);
  let patch,closest=Infinity;
  // Neighbouring colonies inherit one habitat patch, rather than a random hue per branch.
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
    const rng=random(Math.imul(cx+dx,73856093)^Math.imul(cz+dz,19349663)^6689);
    const px=(cx+dx+.2+rng()*.6)*10,pz=(cz+dz+.2+rng()*.6)*10;
    const distance=(u-px)**2+(v-pz)**2,family=rng();
    if(distance<closest){closest=distance;patch=family;}
  }
  const order=gardenColours[garden%gardenColours.length],palette=reefPalettes[order[Math.floor(patch*order.length)]];
  return palette[Math.min(2,Math.floor(noise(x*.43+y*.17+81,z*.43-37)*3))];
}

export function caveSurface(cave, x, z, direction) {
  let air = cave.center[1];
  if (density(x, air, z) > -.3) return null;
  for (let distance = .8; distance < 85; distance += .8) {
    let solid = cave.center[1] + distance * direction;
    if (solid > 65 || solid < WORLD_BOTTOM) return null;
    if (density(x, solid, z) >= 0) {
      for (let i = 0; i < 9; i++) {
        const mid = (air + solid) / 2;
        if (density(x, mid, z) < 0) air = mid; else solid = mid;
      }
      return (air + solid) / 2;
    }
    air = solid;
  }
  return null;
}

export function decorationClearance(x, y, z, relics = [], radius = 2.4, { eyeWall = false } = {}) {
  if(Math.hypot((x-SLUICE_CHAMBER.center[0])/(SLUICE_CHAMBER.radius[0]+4),(y-SLUICE_CHAMBER.center[1])/(SLUICE_CHAMBER.radius[1]+4),(z-SLUICE_CHAMBER.center[2])/(SLUICE_CHAMBER.radius[2]+4))<1)return false;
  if (CAVES.some(c => (c.id === 'maze' || c.id === 'vault') && Math.abs(x-c.center[0]) < c.radius[0]+4 && Math.abs(z-c.center[2]) < c.radius[2]+4)) return false;
  if(CAVES.some(c=>c.cliff&&Math.hypot(x-c.center[0],z-c.center[2])<7))return false;
  if(CAVES.some(c=>c.system&&Math.hypot(x-c.terminal.center[0],z-c.terminal.center[2])<9&&Math.abs(y-c.terminal.center[1])<c.terminal.radius[1]+2))return false;
  if (nearEye(x, z, 5) && !eyeWall) return false;
  if(Math.abs(x-SANCTUARY.center[0])<24&&Math.abs(z-SANCTUARY.center[1])<26)return false;
  if(Math.hypot(x-PLANE.position[0],z-PLANE.position[2])<28)return false;
  if(Math.hypot(x-LANDMARKS.stone[0],z-LANDMARKS.stone[1])<32)return false;
  if(mechanismParts.some(p=>Math.hypot(x-p.position[0],y-p.position[1],z-p.position[2])<3))return false;
  if (clearanceObjects.some(o => Math.hypot(x-o.position[0],y-o.position[1],z-o.position[2]) < 5)) return false;
  if (PUZZLE_GATES.some(g => Math.hypot(x-g.position[0],z-g.position[2]) < 10)) return false;
  if (Math.hypot((x - 34) / 11, (z + 37) / 17) < 1 && y < templeClearanceHeight) return false;
  if (Math.hypot(x / 14, (z + 123) / 12) < 1 && y < -43) return false;
  if (REGIONS.some(r => Math.hypot(x - r.target[0], y - r.target[1], z - r.target[2]) < 4)) return false;
  if (relics.some(r => Math.hypot(x - r.position[0], y - r.position[1], z - r.position[2]) < radius)) return false;
  for (const s of clearanceSegments) {
    const t=THREE.MathUtils.clamp(((x-s.x)*s.dx+(y-s.y)*s.dy+(z-s.z)*s.dz)/s.lengthSq,0,1);
    const dx=x-(s.x+s.dx*t),dy=y-(s.y+s.dy*t),dz=z-(s.z+s.dz*t);
    if(Math.sqrt(dx*dx+dy*dy+dz*dz)<s.radius+radius)return false;
  }
  return true;
}

export function wallReefSites(geometry, relics = []) {
  const p=geometry.attributes.position,n=geometry.attributes.normal,rng=random(7183),sites=[],cells=new Map();
  const spacing=3.5,key=(x,y,z)=>`${x},${y},${z}`;
  const featured=[];
  for(let i=0;i<p.count;i++)if(p.getY(i)<-6&&p.getY(i)>-32&&nearEye(p.getX(i),p.getZ(i)))featured.push(i);
  for(let i=featured.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[featured[i],featured[j]]=[featured[j],featured[i]];}
  for(let i=0;i<featured.length+32000&&sites.length<650;i++){
    const index=i<featured.length?featured[i]:Math.floor(rng()*p.count),x=p.getX(index),y=p.getY(index),z=p.getZ(index),ny=n.getY(index);
    if(y>-6||y<-88||Math.abs(ny)>.58)continue;
    const normal=new THREE.Vector3(n.getX(index),ny,n.getZ(index)).normalize();
    if(normal.lengthSq()<.9)continue;
    const eye=nearEye(x,z,5);
    if(eye){
      const [a,b]=AZURE_EYE.arch;
      if(x>a[0]-5&&x<b[0]+5&&Math.abs(z-a[2])<6&&Math.abs(y-a[1])<6)continue;
    }else if(noise(x*.065+y*.03,z*.065)<.42)continue;
    if(!decorationClearance(x,y,z,relics,5,{eyeWall:eye}))continue;
    const cx=Math.floor(x/spacing),cy=Math.floor(y/spacing),cz=Math.floor(z/spacing);
    let crowded=false;
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
      const bucket=cells.get(key(cx+dx,cy+dy,cz+dz))||[];
      if(bucket.some(s=>Math.hypot(x-s.position[0],y-s.position[1],z-s.position[2])<(eye?2.5:spacing)))crowded=true;
    }
    if(crowded)continue;
    const scale=.9+rng()*.55,root=new THREE.Vector3(x,y,z);
    const tangent=new THREE.Vector3().crossVectors(normal,UP).normalize(),vertical=new THREE.Vector3().crossVectors(tangent,normal);
    const probes=[[.7,0,0],[1.85,0,0],[.7,.65,0],[.7,-.65,0],[.7,0,.65],[.7,0,-.65]];
    if(probes.some(([out,side,rise])=>{
      const q=root.clone().addScaledVector(normal,out*scale).addScaledVector(tangent,side*scale).addScaledVector(vertical,rise*scale);
      return density(q.x,q.y,q.z)>-.12||!decorationClearance(q.x,q.y,q.z,relics,5,{eyeWall:eye});
    }))continue;
    const site={position:[x,y,z],normal:normal.toArray(),scale,spin:rng()*TAU,variant:Math.floor(rng()*3)};
    sites.push(site);
    const cell=key(cx,cy,cz);if(!cells.has(cell))cells.set(cell,[]);cells.get(cell).push(site);
  }
  return sites;
}

export function createEnvironmentDetails(scene, terrain, materials, relics) {
  const meshes = [], groups = new Map(), stats = {};
  const dummy = new THREE.Object3D(), tempColor = new THREE.Color();
  function add(name, p, s, color, q = null, yaw = 0, root = null) {
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push({ p, s, color, q, yaw, root });
    stats[name] = (stats[name] || 0) + 1;
  }
  function directionQuaternion(x, y, z, spin = 0) {
    return new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(x, y, z).normalize())
      .multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin)).toArray();
  }
  function detailPriority(v) {
    const n = Math.sin(v.p[0] * 12.9898 + v.p[1] * 78.233 + v.p[2] * 37.19) * 43758.5453;
    return n - Math.floor(n);
  }
  function mount(name, geometry, material, distance, thinning = false, rootAttribute='kelpRoot') {
    const list = groups.get(name) || [], buckets = new Map();
    for (const item of list) {
      const key = `${Math.floor(item.p[0] / 64)},${Math.floor(item.p[2] / 64)}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(item);
    }
    for (const items of buckets.values()) {
      if (thinning) items.sort((a, b) => detailPriority(a) - detailPriority(b));
      const rooted = !!items[0].root, instanceGeometry = rooted ? geometry.clone() : geometry;
      if(rooted)instanceGeometry.setAttribute(rootAttribute,new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap(v=>v.root)),4));
      const mesh = new THREE.InstancedMesh(instanceGeometry, material, items.length);
      items.forEach((v, i) => {
        dummy.position.set(...v.p); dummy.scale.set(...v.s);
        dummy.quaternion.identity();
        if (v.q) dummy.quaternion.fromArray(v.q); else dummy.rotation.set(0, v.yaw, 0);
        dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
        if (v.color) mesh.setColorAt(i, tempColor.set(v.color));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      if(rooted){
        const height=Math.max(...items.map(v=>v.root[3]));
        mesh.boundingSphere.radius+=rootAttribute==='treeRoot'?treeWindBounds(height):height*.35+2;
      }
      mesh.name=name;
      mesh.userData = { distance, thinning, count: items.length };
      meshes.push(mesh); scene.add(mesh);
    }
  }
  const treeRng = random(421);
  for (let i = 0; i < 5300; i++) {
    const x = (treeRng() - .5) * 960, z = (treeRng() - .5) * 960, y = floorHeight(x, z);
    if (y < 3 || nearEye(x,z,8) || Math.hypot(x, z - 155) < 21 || shorelineRadius(x,z) > 1.35) continue;
    const height=8+treeRng()*14,phase=treeRng()*TAU,species=treeSpeciesAt(x,y,z);
    stats[`${species}Trees`]=(stats[`${species}Trees`]||0)+1;
    createTree({x,y,z,height,phase,seed:421+i*131,species},
      v=>add(v.part,v.p,v.s,v.color,v.q||null,0,v.root));
  }
  const treeGeometries=createTreeGeometries();
  mount('trunks',treeGeometries.trunks,materials.treeBark,550,false,'treeRoot');
  mount('branches',treeGeometries.branches,materials.treeBark,200,true,'treeRoot');
  mount('needles',treeGeometries.needles,materials.treeNeedles,550,true,'treeRoot');
  mount('broadLeaves',treeGeometries.broadLeaves,materials.treeLeaves,550,true,'treeRoot');

  const kelpRng = random(882), colors = ['#8ca84d', '#a6b764', '#759d52', '#a7ad58', '#6a985f'];
  for (let i = 0; i < 5000; i++) {
    const x = (kelpRng() - .5) * 570, z = (kelpRng() - .5) * 440 - 65;
    const y = floorHeight(x, z);
    if(REEF_GARDENS.some(r=>Math.hypot(x-r.center[0],z-r.center[1])<r.radius*.72))continue;
    const patch = noise(x * .036, z * .036);
    if (y > -7 || y < -49 || patch < .39 || kelpRng() > .78) continue;
    if (CAVES.some(c => Math.hypot((x - c.center[0]) / (c.radius[0] + 5), (z - c.center[2]) / (c.radius[2] + 5)) < 1)) continue;
    if (!decorationClearance(x, y + 6, z, relics, 3)) continue;
    const h = Math.min(-y - 2, 9 + kelpRng() * 22);
    const strands = 2 + (kelpRng() > .7 ? 1 : 0), phase = kelpRng() * TAU;
    for (let strand = 0; strand < strands; strand++) {
      const a = phase + strand / strands * TAU, ox = Math.cos(a) * .35, oz = Math.sin(a) * .35;
      const root=[x+ox,y,z+oz,h];
      add('kelpStems', [x + ox, y, z + oz], [h, h, h], '#c4cc97', null, a, root);
      const count = Math.floor(h * 2.7);
      for (let j = 0; j < count; j++) {
        const t = (j + .5) / count, angle = a + j * 2.399, length = (1 - t * .55) * (1.3 + kelpRng() * 1.8);
        const bendX = .035 * h * t * t, bendZ = .022 * h * Math.sin(t * 5) * t;
        const p = [x + ox + Math.cos(a) * bendX + Math.sin(a) * bendZ, y + h * t, z + oz - Math.sin(a) * bendX + Math.cos(a) * bendZ];
        add('kelpLeaves', p, [.24 + length * .17, length, 1], colors[Math.floor(kelpRng() * colors.length)],
          directionQuaternion(Math.cos(angle), .35 + kelpRng() * .65, Math.sin(angle), kelpRng() * .7),0,root);
      }
    }
  }
  const stalk = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    return new THREE.Vector3(.035 * t * t, t, .022 * Math.sin(t * 5) * t);
  }));
  mount('kelpStems', new THREE.TubeGeometry(stalk, 16, .0025, 6, false), materials.kelpStem, 155);
  mount('kelpLeaves', leafGeometry(7), materials.kelp, 155, true);

  const p = terrain.geometry.attributes.position, n = terrain.geometry.attributes.normal;
  const coverRng = random(119), rubbleRng = random(120), growthRng = random(121), coralRng=random(122);
  const coralVariants=createCoralVariants();
  const wallGeometry=[lSystemCoralGeometry(418),lSystemCoralGeometry(921,true),fractalPlateGeometry(216)];
  const reefMaterial=materials.coral.clone();
  reefMaterial.onBeforeCompile=materials.coral.onBeforeCompile;
  reefMaterial.customProgramCacheKey=materials.coral.customProgramCacheKey;
  // The grey corallite albedo multiplies both vertex and colony colours; restore reflectance, not emission.
  reefMaterial.color.multiplyScalar(1.7);
  function pick(rng) {
    const i = Math.floor(rng() * p.count);
    return { x: p.getX(i), y: p.getY(i), z: p.getZ(i), nx: n.getX(i), ny: n.getY(i), nz: n.getZ(i) };
  }
  for (let i = 0; i < 33000; i++) {
    const v = pick(coverRng);
    if (v.ny < .72 || v.y < -85 || v.y > -3 || Math.hypot(v.x / 305, v.z / (v.z > 0 ? 166 : 305)) > .98) continue;
    if (noise(v.x * .12, v.z * .12) < .41 || !decorationClearance(v.x, v.y + 1, v.z, relics)) continue;
    const cave = CAVES.find(c => Math.hypot((v.x - c.center[0]) / c.radius[0], (v.z - c.center[2]) / c.radius[2]) < 1);
    for (let j = 0; j < 4; j++) {
      const a = coverRng() * TAU, l = .22 + coverRng() * (cave ? .6 : 1.1);
      add('groundLeaves', [v.x + Math.cos(a) * .28, v.y - .04, v.z + Math.sin(a) * .28],
        [.065 + coverRng() * .1, l, 1], cave ? '#aaa1b4' : colors[Math.floor(coverRng() * colors.length)],
        directionQuaternion(Math.cos(a) * .5, 1, Math.sin(a) * .5, a));
    }
  }
  for (let i = 0; i < 46000; i++) {
    const v = pick(rubbleRng);
    if (v.y > 1 || v.y < -85 || Math.hypot(v.x / 305, v.z / (v.z > 0 ? 166 : 305)) > 1.08) continue;
    const big = i < 3300, scale = big ? .38 + Math.pow(rubbleRng(), 2) * 2.8 : .055 + Math.pow(rubbleRng(), 2) * .23;
    if (big && !decorationClearance(v.x, v.y + scale * .4, v.z, relics, 3)) continue;
    if (!big && v.ny < .7) continue;
    add(big ? `rocks${i % 3}` : 'pebbles',
      [v.x - v.nx * scale * .2, v.y - v.ny * scale * .2, v.z - v.nz * scale * .2],
      [scale, scale * (.7 + rubbleRng() * .5), scale * (.7 + rubbleRng() * .5)],
      ['#b0ac91', '#8f9e85', '#7b8b7d', '#b9b29b'][i % 4],
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rubbleRng() * 3, rubbleRng() * TAU, rubbleRng() * 3)).toArray());
  }
  for (let i = 0; i < 11000; i++) {
    const v = pick(growthRng);
    if (v.y > -8 || v.y < -85 || v.ny < -.25 || Math.hypot(v.x / 305, v.z / (v.z > 0 ? 166 : 305)) > 1) continue;
    const patch = noise(v.x * .043 + 7, v.z * .043 + 15);
    if (patch < .53 || !decorationClearance(v.x, v.y + 1, v.z, relics, 3.2)) continue;
    const kind = growthRng() < .42 ? 'sponges' : growthRng() < .45 ? 'tubeSponges' : i % 2 ? 'coral' : 'fans';
    const reef=kind==='coral'||kind==='fans';
    const scale = (reef ? .85 : .42) + growthRng() * (reef?1.35:1.25), hollow = Math.hypot(v.x - 92, v.z + 66) < 29;
    const palette = hollow ? ['#a885c9', '#779bc7', '#c4a0d4'] : ['#d59278', '#d2ad63', '#b3b485', '#cfbaa1', '#b68ca9'];
    const group=reef?coralVariants[Math.floor(coralRng()*4)+(kind==='fans'?4:0)].name:kind;
    const tint=palette[Math.floor(growthRng()*palette.length)];
    if(reef)stats[kind]=(stats[kind]||0)+1;
    add(group, [v.x - v.nx * .08, v.y - v.ny * .08, v.z - v.nz * .08], [scale, scale, scale],
      reef ? reefColourAt(v.x,v.y,v.z) : tint, directionQuaternion(v.nx, v.ny + 1.2, v.nz, growthRng() * TAU));
    if(reef)add('reefBases',[v.x,v.y-.12,v.z],[scale*.85,scale*.23,scale*.8],'#c4b39b');
  }
  const reefRng=random(6671);
  for(let i=0;i<560;i++){
    const {center:[cx,cz],radius}=REEF_GARDENS[i%REEF_GARDENS.length],a=reefRng()*TAU,r=Math.sqrt(reefRng())*radius;
    const x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r,y=floorHeight(x,z);
    if(y>-8||y<-64||density(x,y+.9,z)>-.25||!decorationClearance(x,y+1,z,relics,3.2))continue;
    const kind=i%4?'coral':'fans',variant=coralVariants[Math.floor(reefRng()*4)+(kind==='fans'?4:0)],s=.75+reefRng()*1.1;
    stats[kind]=(stats[kind]||0)+1;
    add(variant.name,[x,y-.08,z],[s,s,s],reefColourAt(x,y,z),null,reefRng()*TAU);
    add('reefBases',[x,y-.15,z],[s*.9,s*.25,s*.85],'#c3af98');
  }
  const coreNames=['reefAntlers','reefLace','reefPlates'];
  for(let i=0;i<400;i++){
    const {center:[cx,cz],radius}=REEF_GARDENS[i%REEF_GARDENS.length],a=reefRng()*TAU,r=Math.sqrt(reefRng())*radius*.65;
    const x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r,y=floorHeight(x,z),variant=i%3,s=1.1+reefRng()*.7;
    if(y>-8||y<-64||density(x,y+.9,z)>-.25||!decorationClearance(x,y+1,z,relics,3.2))continue;
    stats[variant===1?'fans':'coral']=(stats[variant===1?'fans':'coral']||0)+1;
    add(coreNames[variant],[x,y-.08,z],[s,s,s],reefColourAt(x,y,z),null,reefRng()*TAU);
    add('reefBases',[x,y-.15,z],[s*.7,s*.18,s*.7],'#c3af98');
  }
  mount('groundLeaves', leafGeometry(3), materials.grass, 68, true);
  for (let i = 0; i < 3; i++) mount(`rocks${i}`, rockGeometry(30 + i * 7, 4), materials.rock, 160);
  mount('pebbles', rockGeometry(14, 0), materials.rubble, 48, true);
  mount('sponges', spongeGeometry(false), materials.sponge, 100, true);
  mount('tubeSponges', spongeGeometry(true, 51), materials.sponge, 95, true);
  for(const variant of coralVariants)mount(variant.name,variant.geometry,reefMaterial,100,true);
  coreNames.forEach((name,i)=>mount(name,wallGeometry[i],reefMaterial,90,true));
  mount('reefBases',rockGeometry(191,2),materials.rock,110,true);
  const wallReefs=wallReefSites(terrain.geometry,relics),wallNames=['wallAntlers','wallLace','wallPlates'];
  for(const site of wallReefs){
    const {position:p,normal:n,scale:s,spin,variant}=site,q=directionQuaternion(...n,spin);
    const color=reefColourAt(...p);
    add(wallNames[variant],[p[0]-n[0]*.1,p[1]-n[1]*.1,p[2]-n[2]*.1],[s,s,s],color,q);
  }
  wallNames.forEach((name,i)=>mount(name,wallGeometry[i],reefMaterial,85));
  stats.wallReefs=wallReefs.length;

  const caveRng = random(335);
  for (const c of CAVES) {
    for (let i = 0; i < (c.id === 'caverns' ? 600 : c.id === 'maze' || c.id === 'vault' ? 0 : c.system?430:230); i++) {
      const room=c.system?c.system.rooms[i%c.system.rooms.length]:c;
      const a = caveRng() * TAU, radius = .25 + Math.sqrt(caveRng()) * .67;
      const x = room.center[0] + Math.cos(a) * room.radius[0] * radius, z = room.center[2] + Math.sin(a) * room.radius[2] * radius;
      const floor = caveSurface(room, x, z, -1), roof = caveSurface(room, x, z, 1);
      if (floor === null || !decorationClearance(x, floor + 1, z, relics, 3)) continue;
      const habitat=CAVE_HABITATS[c.habitat],color=habitat.rock,prefix=c.habitat==='ice'?'ice':c.habitat==='thermal'?'thermal':'';
      if (i % 3 === 0) {
        const h = .8 + caveRng() * 3.2;
        add(`${prefix}stalagmites`, [x, floor - .15, z], [.4 + caveRng() * .4, h, .4 + caveRng() * .4], color);
      }
      if (roof !== null && i % 2 === 0 && roof - floor > 8) {
        const h = 1.3 + caveRng() * 4.5;
        add(`${prefix}stalactites`, [x, roof + .15, z], [.4 + caveRng() * .55, h, .4 + caveRng() * .55], color,
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI).toArray());
      }
      if (i % 3 !== 0) {
        const h = .45 + caveRng() * .8;
        if(c.habitat==='ice')add('iceShards',[x,floor-.08,z],[.4,h*1.6,.4],habitat.growth);
        else{
          add('caveStems', [x, floor + h * .5, z], [.06, h, .06], habitat.growth);
          add(`${prefix}glowCaps`, [x, floor + h, z], [.2 + caveRng() * .3, .11 + caveRng() * .15, .2 + caveRng() * .3], habitat.growth);
        }
      }
      if (i % 6 === 0&&c.habitat!=='ice') add('caveTubes', [x, floor - .06, z], [.8, 1.1 + caveRng(), .8], habitat.growth);
    }
  }
  mount('stalagmites', stalactiteGeometry(3), materials.stone, 110);
  mount('stalactites', stalactiteGeometry(7), materials.stone, 110);
  mount('icestalagmites',iceFormationGeometry(42),materials.ice,100);
  mount('icestalactites',iceFormationGeometry(47),materials.ice,100);
  mount('iceShards',iceFormationGeometry(51),materials.ice,90,true);
  mount('thermalstalagmites',stalactiteGeometry(13),materials.stone,100);
  mount('thermalstalactites',stalactiteGeometry(19),materials.stone,100);
  mount('caveStems', new THREE.CylinderGeometry(.5, 1, 1, 8), materials.coral, 75);
  const glowMaterial = materials.organic('#c4d5d4', { emissive: '#5487a2', emissiveIntensity: .65 });
  mount('glowCaps', new THREE.SphereGeometry(1, 18, 12, 0, TAU, 0, Math.PI * .72), glowMaterial, 85);
  const thermalGlow=materials.organic('#ffffff',{emissive:CAVE_HABITATS.thermal.glow,emissiveIntensity:1.5});
  mount('thermalglowCaps',new THREE.SphereGeometry(1,18,12,0,TAU,0,Math.PI*.72),thermalGlow,85);
  mount('caveTubes', spongeGeometry(true, 63), materials.sponge, 85);
  for(const cave of CAVES.filter(c=>c.cliff&&c.habitat==='thermal')){
    for(let i=0;i<9;i++){
      const a=i/9*TAU,x=cave.center[0]+Math.cos(a)*9,z=cave.center[2]+Math.sin(a)*9,y=caveSurface(cave,x,z,-1);
      if(y===null||!decorationClearance(x,y+1,z,relics))continue;
      const height=1.2+(i%3)*.65;
      add('caveVentChimneys',[x,y-.08,z],[.85,height,.85],'#675968');
      add('caveVentBlooms',[x,y+height*1.6,z],[.6,.18,.6],['#ffb17d','#ed8ab3','#b2b6f0'][i%3]);
    }
  }
  mount('caveVentChimneys',spongeGeometry(false,79),materials.stone,90);
  mount('caveVentBlooms',new THREE.TorusGeometry(.7,.12,10,28).rotateX(Math.PI/2),materials.organic('#ffffff',{emissive:'#ff8c77',emissiveIntensity:1.8}),90);
  const terminalSources=createHabitatTerminalDressing(scene,materials);
  stats.terminalSources=terminalSources.length;
  const mountains = new THREE.Mesh(mountainGeometry(), materials.textured('limestone','#b9b8a5', { vertexColors: true, side: THREE.DoubleSide,textureScale:.12,microBump:.18 }));
  scene.add(mountains);

  let low = matchMedia('(pointer:coarse)').matches;
  function update(camera) {
    const submerged = camera.position.y < 0;
    for (const mesh of meshes) {
      const data = mesh.userData, sphere = mesh.boundingSphere;
      const baseDistance = submerged ? Math.min(data.distance, 112) : data.distance;
      const distance = low ? baseDistance * .72 : baseDistance;
      mesh.visible = camera.position.distanceToSquared(sphere.center) < (distance + sphere.radius) ** 2;
      mesh.count = low && data.thinning ? Math.max(1, Math.floor(data.count / 3)) : data.count;
    }
  }
  return { stats, wallReefs, terminalSources, update, get lowQuality() { return low; }, setQuality(value) { low = value; } };
}

export function createHabitatTerminalDressing(scene,materials,caves=CAVES.filter(c=>c.system)){
  return caves.map(cave=>{
    const root=new THREE.Group(),terminal=cave.system.terminal;
    root.name=`${cave.id}-terminal-source`;root.position.set(...terminal.light.position);
    root.userData={cave:cave.id,role:'terminal-source',habitat:cave.habitat};
    const glow=materials.organic(terminal.light.color,{emissive:terminal.light.color,emissiveIntensity:1.5,roughness:.48});
    const mineral=cave.habitat==='ice'?materials.ice:materials.stone;
    function piece(geometry,material,p,s=[1,1,1]){
      const mesh=new THREE.Mesh(geometry,material);mesh.position.set(...p);mesh.scale.set(...s);root.add(mesh);return mesh;
    }
    if(cave.habitat==='chemical'){
      const metal=materials.organic('#585e60',{roughness:.82,metalness:.55});
      for(let i=0;i<3;i++){
        const tank=piece(new THREE.CylinderGeometry(.72,.79,2.1,14,2,true),metal,[.2+i*.55,-.4,-.4+i*.5]);tank.rotation.z=.45+i*.35;
        piece(new THREE.TorusGeometry(.72,.09,7,18),metal,[.2+i*.55,-1.1,-.4+i*.5]).rotation.x=Math.PI/2;
        const leak=piece(new THREE.SphereGeometry(1,12,8),glow,[-.5+i*.55,-2,-.3+i*.3],[.9,.18,.65]);leak.rotation.z=.3;
      }
      for(let i=0;i<7;i++)piece(new THREE.ConeGeometry(.15,.7+i*.11,5),glow,[Math.sin(i*2.4),-1.6,Math.cos(i*2.4)],[1,1,1]);
    }else if(cave.habitat==='thermal'){
      for(let i=0;i<4;i++){
        const h=1.6+(i%3)*.65,x=(i%2)*1.1-.6,z=Math.floor(i/2)*1.1-.5;
        piece(spongeGeometry(false,791+i),mineral,[x,-2.3,z],[.65,h,.65]);
        piece(new THREE.TorusGeometry(.45,.13,8,18),glow,[x,h*1.6-2.3,z]).rotation.x=Math.PI/2;
      }
    }else{
      for(let i=0;i<8;i++){
        const a=i*2.399,r=.4+(i%3)*.45;
        const crystal=piece(cave.habitat==='ice'?iceFormationGeometry(880+i):stalactiteGeometry(880+i),i%3?glow:mineral,
          [Math.cos(a)*r,.3,Math.sin(a)*r],[.3+(i%2)*.2,1.4+(i%3)*.65,.35]);
        crystal.rotation.z=Math.PI+(i%3-1)*.2;
      }
    }
    // A mineral backing joins the source to the chamber roof, away from the return corridor.
    piece(rockGeometry(914,2),mineral,[.8,['thermal','chemical'].includes(cave.habitat)?-2.7:2,-.8],[2.5,1.4,2.3]);
    scene.add(root);return root;
  });
}
