import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { random, noise, fbm, smooth, reliefHeight } from './world-data.js';
import { reefGeometry, caveFormationGeometry } from './natural-geometry.js';

const TAU = Math.PI * 2;
const triangle = phase => 1 - Math.abs((phase - Math.floor(phase)) * 2 - 1);

function cellularEdge(x,y,z,seed){
  const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
  let first=Infinity,second=Infinity;
  for(let dz=-1;dz<=1;dz++)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    let h=Math.imul(ix+dx,374761393)^Math.imul(iy+dy,668265263)^Math.imul(iz+dz,1442695041)^Math.floor(seed*997);
    h=Math.imul(h^h>>>13,1274126177);h^=h>>>16;
    const distance=(ix+dx+.125+(h&1023)/1364-x)**2+(iy+dy+.125+(h>>>10&1023)/1364-y)**2+(iz+dz+.125+(h>>>20&1023)/1364-z)**2;
    if(distance<first){second=first;first=distance;}else if(distance<second)second=distance;
  }
  return Math.sqrt(second)-Math.sqrt(first);
}

export function erodedBlockGeometry(seed=1,segments=12){
  const geometry=new THREE.BoxGeometry(1,1,1,segments,segments*2,segments),p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const warp=fbm(x*3+seed,z*3+y*2,3)-.5;
    const grain=noise(x*13+y*7+seed,z*13-y*3),broad=fbm(x*3+seed+warp,z*3+y*2,3);
    const crack=(1-smooth(.015,.085,cellularEdge(x*3+warp,y*2.5,z*3-warp,seed)))*.028;
    const corner=Math.pow(Math.min(1,Math.hypot(x,z)/.7071),6);
    const erosion=.015+grain*.035+corner*(.04+broad*.07)+crack;
    const inset=1-erosion;
    // Keep bearing planes flat so stacked lintels and their supports still meet.
    const dy=Math.abs(y)>.4999?0:(grain-.5)*.025*Math.cos(y*Math.PI);
    p.setXYZ(i,x*inset,y+dy,z*inset);
  }
  geometry.computeVertexNormals();return geometry;
}

export function airfoilPoint(t,u,options={},upper=true){
  const {side=1,root=1.3,span=13.7,rootZ=-2.5,tipZ=1,rootChord=5.3,tipChord=3.7,thickness=.11,dihedral=.02,twist=0}=options;
  const chord=rootChord+(tipChord-rootChord)*t;
  const profile=5*thickness*(.2969*Math.sqrt(u)-.126*u-.3516*u*u+.2843*u**3-.1036*u**4);
  const camber=chord*.025*Math.sin(Math.PI*u),height=chord*profile*(upper?1:-1)+camber;
  const angle=twist*(1-t*.75),offset=chord*(u-.3);
  return new THREE.Vector3(side*(root+span*t),span*t*dihedral+height*Math.cos(angle)-offset*Math.sin(angle),rootZ+(tipZ-rootZ)*t+chord*.3+offset*Math.cos(angle)+height*Math.sin(angle));
}

export function airfoilGeometry(options={}){
  const {side=1,stations=12,segments=24}=options,n=segments*2,p=[],uv=[],indices=[];
  for(let i=0;i<=stations;i++)for(let j=0;j<n;j++){
    const angle=j/n*TAU,u=(1-Math.cos(angle))/2;
    p.push(...airfoilPoint(i/stations,u,options,j<=segments).toArray());uv.push(u,i/stations);
    if(i){
      const a=(i-1)*n+j,b=i*n+j,c=(i-1)*n+(j+1)%n,d=i*n+(j+1)%n;
      indices.push(...(side>0?[a,c,b,c,d,b]:[a,b,c,c,b,d]));
    }
  }
  for(const end of[0,stations]){
    const center=p.length/3,offset=end*n,average=new THREE.Vector3();
    for(let j=0;j<n;j++)average.add(new THREE.Vector3(...p.slice((offset+j)*3,(offset+j)*3+3)));
    p.push(...average.divideScalar(n).toArray());uv.push(.5,end/stations);
    for(let j=0;j<n;j++){
      const a=offset+j,b=offset+(j+1)%n,reverse=(end===0)===(side>0);
      indices.push(...(reverse?[center,b,a]:[center,a,b]));
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}

export function shellGeometry(segments=112,sides=16){
  const points=[];
  for(let i=0;i<=segments;i++){
    const t=i/segments,a=(1-t)*TAU*1.65,r=.025+.65*t;
    points.push(new THREE.Vector3(Math.cos(a)*r,.08+t*.16,Math.sin(a)*r));
  }
  const curve=new THREE.CatmullRomCurve3(points),frames=curve.computeFrenetFrames(segments,false),p=[],uv=[],indices=[],ring=sides+1,surface=(segments+1)*ring;
  for(let layer=0;layer<2;layer++)for(let i=0;i<=segments;i++){
    const t=i/segments,center=curve.getPointAt(t),radius=(.012+.2*t**1.7)*(1+.045*Math.cos(t*TAU*42))*(layer?.81:1);
    for(let j=0;j<=sides;j++){
      const a=j/sides*TAU,normal=frames.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i],Math.sin(a));
      p.push(...center.clone().addScaledVector(normal,radius*(1+.018*Math.cos(a*9))).toArray());uv.push(j/sides,t);
      if(i&&j){const d=layer*surface+i*ring+j,c=d-1,b=d-ring,a=b-1;indices.push(...(layer?[a,d,b,a,c,d]:[a,b,d,a,d,c]));}
    }
  }
  for(const end of[0,segments])for(let j=0;j<sides;j++){
    const a=end*ring+j,b=a+1,c=a+surface,d=b+surface;
    indices.push(...(end?[a,b,d,a,d,c]:[a,d,b,a,c,d]));
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}

export function rockGeometry(seed = 1, detail = 4) {
  let geometry = new THREE.IcosahedronGeometry(1, detail);
  geometry.deleteAttribute('normal');
  geometry.deleteAttribute('uv');
  geometry = mergeVertices(geometry);
  const positions = geometry.attributes.position;
  const angle=seed*2.399963,ca=Math.cos(angle),sa=Math.sin(angle);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const warp=fbm(x*2+seed,z*2+y*.8,3)-.5,qx=x+warp*.18,qz=z-warp*.13;
    const broad = fbm(qx * 2.3 + seed, qz * 2.3 + y * 1.7,4);
    const grain = noise(qx * 8 + y * 3 + seed, qz * 8 - y * 4);
    const fracture=1-smooth(.015,.09,cellularEdge(qx*2.7,y*2.7,qz*2.7,seed));
    const bed=triangle(y*2.4+qx*.21+warp*.18);
    const bedding=(1-smooth(.03,.24,bed))*.055;
    const u=x*ca+z*sa,v=z*ca-x*sa;
    // Intersect oblique cleavage planes instead of merely roughening a sphere.
    const cleavage=Math.min(
      .84/Math.max(.001,u*.91+y*.23+v*.34),
      .89/Math.max(.001,-u*.43+y*.38+v*.82),
      .86/Math.max(.001,u*.21-y*.56-v*.8),
    );
    const radius = Math.min(cleavage,.82 + broad * .32 + grain * .028 - fracture*.055 - bedding);
    positions.setXYZ(i, x * radius, y * radius * .84, z * radius);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function leafGeometry(segments = 7) {
  const positions = [], uvs = [], indices = [];
  for (let j = 0; j <= segments; j++) {
    const t = j / segments;
    const width = Math.pow(Math.sin(Math.PI * t), .8) * (.93 + .07 * Math.cos(t * 45)) + .008;
    for (let k = 0; k < 3; k++) {
      const side = k - 1;
      positions.push(side * width * .5, t, Math.sin(t * Math.PI) * .1 + Math.abs(side) * width * .1);
      uvs.push(k / 2, t);
    }
    if (j) for (let k = 0; k < 2; k++) {
      const a = (j - 1) * 3 + k, b = a + 3;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function spongeGeometry(tubes = false, seed = 1) {
  const rng = random(seed), parts = [];
  const count = tubes ? 7 : 1;
  for (let i = 0; i < count; i++) {
    const height = tubes ? .7 + rng() * .8 : 1.6;
    const radius = tubes ? .10 + rng() * .08 : .65;
    const profile = [
      [.01, 0], [.65, 0], [.92, .08], [1.08, .3], [1.1, .6],
      [1, .84], [.97, .97], [.91, 1], [.79, .98], [.73, .9],
      [.57, .58], [.36, .34], [.01, .3],
    ].map(([r, y]) => new THREE.Vector2(r * radius, y * height));
    const geometry = new THREE.LatheGeometry(profile, 40);
    const positions = geometry.attributes.position, colors = [];
    const angle = rng() * TAU, offset = tubes ? .16 + rng() * .28 : 0;
    for (let j = 0; j < positions.count; j++) {
      const x = positions.getX(j), y = positions.getY(j), z = positions.getZ(j);
      const a = Math.atan2(z, x);
      const lump = 1 + .055 * Math.sin(a * 11 + y * 5) + .065 * Math.sin(a * 5 - y * 3);
      const lean = y * y * (tubes ? .13 : .055);
      positions.setXYZ(j, x * lump + Math.cos(angle) * (offset + lean), y, z * lump + Math.sin(angle) * (offset + lean));
      const inner = Math.hypot(x, z) < radius * .76 && y > height * .28;
      const ao = inner ? .22 + .58 * y / height : .65 + .35 * y / height;
      colors.push(ao, ao, ao);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals(); parts.push(geometry);
  }
  return mergeGeometries(parts);
}

export function coralGeometry(seed = 1, fan = false) {
  const rng = random(seed), parts = [];
  function branch(start, direction, length, radius, depth) {
    const middle = start.clone().addScaledVector(direction, length * .5);
    middle.x += (rng() - .5) * length * .22;
    const end = start.clone().addScaledVector(direction, length);
    end.x += (rng() - .5) * length * .28;
    end.z += (rng() - .5) * length * (fan ? .08 : .35);
    const curve = new THREE.QuadraticBezierCurve3(start, middle, end);
    const geometry = new THREE.TubeGeometry(curve, 5, radius, 7, false);
    const positions = geometry.attributes.position, colors = [];
    for (let i = 0; i < positions.count; i++) {
      const t = Math.floor(i / 8) / 5;
      const axis = curve.getPointAt(t);
      const taper = 1 - t * .45;
      positions.setXYZ(i, axis.x + (positions.getX(i) - axis.x) * taper, positions.getY(i), axis.z + (positions.getZ(i) - axis.z) * taper);
      const c = .5 + .5 * Math.min(1, positions.getY(i) / 1.5);
      colors.push(c, c, c);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals(); parts.push(geometry);
    if (depth) for (const sign of [-1, 1]) {
      const next = new THREE.Vector3(direction.x * .6 + sign * (.35 + rng() * .6), .8 + rng() * .6, fan ? direction.z * .3 : direction.z + (rng() - .5) * 1.2).normalize();
      branch(end, next, length * (.67 + rng() * .14), radius * .69, depth - 1);
    } else {
      const tip = new THREE.SphereGeometry(radius * .72, 8, 5);
      tip.translate(end.x, end.y, end.z);
      const color = new Float32Array(tip.attributes.position.count * 3).fill(1);
      tip.setAttribute('color', new THREE.BufferAttribute(color, 3)); parts.push(tip);
    }
  }
  branch(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), .65, .075, 3);
  return mergeGeometries(parts);
}

export const CORAL_VARIANT_BUDGET = Object.freeze({ vertices: 16000, indices: 65000, radius: .8, height: 1.9 });

/**
 * Eight reusable, grounded templates: coral0..3 (branching), then fan0..3.
 * Local-space bounds: y=0..1.9, horizontal radius <=0.8, before instance scale.
 * The bank owns its geometries; callers may batch instances and dispose the bank.
 */
export function createCoralVariants(seed = 42) {
  return Array.from({length:8},(_,i)=>({name:`${i<4?'coral':'fan'}${i%4}`,geometry:reefGeometry((seed|0)+i*104729,i),fan:i>=4}));
}

export function stalactiteGeometry(seed = 1) {
  return caveFormationGeometry(seed);
}

export function mountainGeometry() {
  const segments = 384, rings = 80, positions = [], indices = [], colors = [];
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= segments; i++) {
    const a = i / segments * TAU, t = j / rings, r = 500 + t * 320;
    const ridge = Math.pow(Math.sin(t * Math.PI), .9);
    const n = noise(Math.cos(a) * 5 + 13, Math.sin(a) * 5 + 8);
    const detail = noise(Math.cos(a) * 16 + t * 3, Math.sin(a) * 16 + t * 4);
    const X=Math.cos(a)*r,Z=Math.sin(a)*r;
    const ravine=Math.pow(1-Math.abs(fbm(X*.012,Z*.012,4)*2-1),3);
    const scree=(reliefHeight(X,Z)-.5)*15+Math.sin(r*.21+n*7)*1.3;
    const u=X*.79+Z*.61,v=Z*.79-X*.61;
    const fault=triangle(u/39+v*.003+n*.22);
    const gully=1-smooth(.025,.3,fault);
    const crossJoint=1-smooth(.03,.2,triangle(v/57-u*.004+fault*.13));
    const bed=triangle((r+n*11)/14);
    const ledge=smooth(.12,.7,bed);
    const cut=(gully*13+crossJoint*7+ledge*4)*smooth(.03,.25,t)*(1-smooth(.78,.98,t));
    const y = 22 + ridge * (48 + n * 118 + detail * 30+ravine*45+scree-cut) - t * 26;
    positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
    const color = new THREE.Color('#61796e').lerp(new THREE.Color('#89918a'), Math.max(0, y - 100) / 180);
    colors.push(color.r, color.g, color.b);
    if (j && i) {
      const k = j * (segments + 1) + i;
      indices.push(k, k - 1, k - segments - 2, k, k - segments - 2, k - segments - 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}
