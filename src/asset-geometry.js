import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { random, noise, fbm, smooth } from './world-data.js';

const TAU = Math.PI * 2;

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
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const warp=fbm(x*2+seed,z*2+y*.8,3)-.5,qx=x+warp*.18,qz=z-warp*.13;
    const broad = fbm(qx * 2.3 + seed, qz * 2.3 + y * 1.7,4);
    const grain = noise(qx * 8 + y * 3 + seed, qz * 8 - y * 4);
    const fracture=1-smooth(.015,.09,cellularEdge(qx*2.7,y*2.7,qz*2.7,seed));
    const bed=Math.sin(y*12+warp*5)*.012;
    const radius = .82 + broad * .32 + grain * .045 - fracture*.055 + bed;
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

// Each template stays within the original 15-tube / 8-tip coral's topology.
export const CORAL_VARIANT_BUDGET = Object.freeze({ vertices: 1152, indices: 4686, radius: .8, height: 1.9 });

/**
 * Eight reusable, grounded templates: coral0..3 (branching), then fan0..3.
 * Local-space bounds: y=0..1.9, horizontal radius <=0.8, before instance scale.
 * The bank owns its geometries; callers may batch instances and dispose the bank.
 */
export function createCoralVariants(seed = 42) {
  const forms = [
    { form: 'staghorn', splits: [2,2,2], lengths: [.57,.43,.32,.23], spread: .85, lift: .85, persistence: .8, taper: .48 },
    { form: 'finger', splits: [3,1,1], lengths: [.39,.48,.43,.34], spread: .48, lift: 1.7, persistence: .12, taper: .25 },
    { form: 'corymbose', splits: [2,2,1], lengths: [.42,.4,.32,.2], spread: 1.5, lift: .45, persistence: .7, taper: .58 },
    { form: 'antler', splits: [2,1,2], lengths: [.59,.4,.33,.23], spread: .62, lift: 1.2, persistence: .9, lean: .42, taper: .38 },
    { form: 'round-fan', splits: [2,2,2], lengths: [.44,.43,.34,.25], spread: .9, lift: .95, persistence: .85, taper: .5 },
    { form: 'vase-fan', splits: [2,2,1], lengths: [.43,.43,.36,.25], spread: 1.1, lift: 1.35, persistence: 1.25, taper: .58 },
    { form: 'feather-fan', feather: true, taper: .4 },
    { form: 'swept-fan', splits: [2,1,2], lengths: [.48,.42,.33,.25], spread: .7, lift: 1.05, persistence: .85, lean: .65, taper: .52 },
  ];
  return forms.map((form, index) => {
    const fan = index >= 4, rng = random((seed | 0) + index * 104729), parts = [];
    function tube(start, direction, length, radius, terminal) {
      const end = start.clone().addScaledVector(direction, length);
      const middle = start.clone().lerp(end, .5);
      middle.x += (rng() - .5) * length * .18;
      middle.z += (rng() - .5) * length * (fan ? .035 : .3);
      const curve = new THREE.QuadraticBezierCurve3(start, middle, end);
      const geometry = new THREE.TubeGeometry(curve, 5, radius, 7, false);
      const positions = geometry.attributes.position, colors = [];
      for (let i = 0; i < positions.count; i++) {
        const t = Math.floor(i / 8) / 5, axis = curve.getPointAt(t), taper = 1 - t * form.taper;
        positions.setXYZ(i,
          axis.x + (positions.getX(i) - axis.x) * taper,
          axis.y + (positions.getY(i) - axis.y) * taper,
          axis.z + (positions.getZ(i) - axis.z) * taper);
        const shade = .5 + .5 * Math.min(1, Math.max(0, positions.getY(i)) / 1.5);
        colors.push(shade, shade, shade);
      }
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.computeVertexNormals(); parts.push(geometry);
      if (terminal) {
        const tip = new THREE.SphereGeometry(radius * (1 - form.taper) * 1.1, 8, 5);
        tip.translate(end.x, end.y, end.z);
        tip.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(tip.attributes.position.count * 3).fill(1), 3));
        parts.push(tip);
      }
      return end;
    }
    function branch(start, direction, level, radius) {
      const count = form.splits[level] || 0;
      const end = tube(start, direction, form.lengths[level] * (.93 + rng() * .14), radius, !count);
      for (let child = 0; child < count; child++) {
        const sign = count === 1 ? (level % 2 ? .3 : -.3) : child * 2 / (count - 1) - 1;
        const angle = child * TAU / count + level * .7;
        const next = new THREE.Vector3(
          direction.x * form.persistence + sign * form.spread + (form.lean || 0) + (rng() - .5) * .2,
          form.lift + rng() * .25,
          fan ? direction.z * .2 : direction.z * .5 + Math.sin(angle) * .65 + (rng() - .5) * .35,
        ).normalize();
        branch(end, next, level + 1, radius * (form.form === 'finger' ? .8 : .68));
      }
    }
    if (form.feather) {
      let start = new THREE.Vector3();
      for (let level = 0; level < 4; level++) {
        const end = tube(start, new THREE.Vector3(.08,1,0).normalize(), .31 + rng() * .035, .06 * .77 ** level, level === 3);
        for (const sign of [-1,1]) {
          tube(end, new THREE.Vector3(sign, .45 + level * .12, (rng() - .5) * .04).normalize(),
            (.52 - level * .09) * (.93 + rng() * .14), .027 * .83 ** level, true);
        }
        start = end;
      }
    } else {
      branch(new THREE.Vector3(), new THREE.Vector3(0,1,0), 0, .075);
    }
    const geometry = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    geometry.computeBoundingBox();
    geometry.translate(0, -geometry.boundingBox.min.y, 0);
    let radius = 0;
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) radius = Math.max(radius, Math.hypot(positions.getX(i), positions.getZ(i)));
    // Keep every seed inside the same clearance envelope, including swept fans.
    geometry.scale(Math.min(1, CORAL_VARIANT_BUDGET.radius / radius),
      Math.min(1, CORAL_VARIANT_BUDGET.height / geometry.boundingBox.max.y),
      Math.min(1, CORAL_VARIANT_BUDGET.radius / radius));
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    return { name: `${fan ? 'fan' : 'coral'}${index % 4}`, geometry, fan };
  });
}

export function stalactiteGeometry(seed = 1) {
  const geometry = new THREE.CylinderGeometry(.035, .7, 1, 20, 12);
  geometry.translate(0, .5, 0);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const ripple = 1 + Math.sin(y * 55 + Math.atan2(z, x) * 5) * .09 + (noise(y * 8 + seed, x * 5 + z * 3) - .5) * .17;
    positions.setXYZ(i, x * ripple + Math.sin(y * 2) * .05, y, z * ripple);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function mountainGeometry() {
  const segments = 320, rings = 10, positions = [], indices = [], colors = [];
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= segments; i++) {
    const a = i / segments * TAU, t = j / rings, r = 500 + t * 320;
    const ridge = Math.pow(Math.sin(t * Math.PI), .9);
    const n = noise(Math.cos(a) * 5 + 13, Math.sin(a) * 5 + 8);
    const detail = noise(Math.cos(a) * 16 + t * 3, Math.sin(a) * 16 + t * 4);
    const y = 22 + ridge * (65 + n * 118 + detail * 30) - t * 26;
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
