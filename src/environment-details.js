import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rockGeometry, leafGeometry, spongeGeometry, coralGeometry, stalactiteGeometry, mountainGeometry } from './asset-geometry.js';
import { random, noise, floorHeight, density, CAVES, REGIONS, smooth, nearEye, PUZZLE_GATES, SLUICE_CHAMBER, PLANE, SANCTUARY, LANDMARKS, WORLD_BOTTOM, shorelineRadius } from './world-data.js';
import { CHESTS, HOTSPOTS, DISCOVERIES, makeMechanismParts } from './expedition.js';
const mechanismParts=makeMechanismParts();

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);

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

export function decorationClearance(x, y, z, relics = [], radius = 2.4) {
  if(Math.hypot(...SLUICE_CHAMBER.center.map((v,i)=>([x,y,z][i]-v)/(SLUICE_CHAMBER.radius[i]+4)))<1)return false;
  if (CAVES.some(c => (c.id === 'maze' || c.id === 'vault') && Math.abs(x-c.center[0]) < c.radius[0]+4 && Math.abs(z-c.center[2]) < c.radius[2]+4)) return false;
  if (nearEye(x, z, 5)) return false;
  if(Math.abs(x-SANCTUARY.center[0])<24&&Math.abs(z-SANCTUARY.center[1])<26)return false;
  if(Math.hypot(x-PLANE.position[0],z-PLANE.position[2])<28)return false;
  if(Math.hypot(x-LANDMARKS.stone[0],z-LANDMARKS.stone[1])<32)return false;
  if(mechanismParts.some(p=>Math.hypot(x-p.position[0],y-p.position[1],z-p.position[2])<3))return false;
  if ([...CHESTS, ...HOTSPOTS, ...DISCOVERIES].some(o => Math.hypot(x-o.position[0],y-o.position[1],z-o.position[2]) < 5)) return false;
  if (PUZZLE_GATES.some(g => Math.hypot(x-g.position[0],z-g.position[2]) < 10)) return false;
  if (Math.hypot((x - 34) / 11, (z + 37) / 17) < 1 && y < floorHeight(34, -37) + 17) return false;
  if (Math.hypot(x / 14, (z + 123) / 12) < 1 && y < -43) return false;
  if (REGIONS.some(r => Math.hypot(x - r.target[0], y - r.target[1], z - r.target[2]) < 4)) return false;
  if (relics.some(r => Math.hypot(x - r.position[0], y - r.position[1], z - r.position[2]) < radius)) return false;
  for (const c of CAVES) {
    const path=[c.entrance,c.center];
    for(let i=1;i<path.length;i++){
      const a = new THREE.Vector3(...path[i-1]), b = new THREE.Vector3(...path[i]), p = new THREE.Vector3(x, y, z);
      const axis = b.clone().sub(a), t = THREE.MathUtils.clamp(p.sub(a).dot(axis) / axis.lengthSq(), 0, 1);
      if (new THREE.Vector3(x, y, z).distanceTo(a.addScaledVector(axis, t)) < 4.5) return false;
    }
  }
  return true;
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
  function mount(name, geometry, material, distance, thinning = false) {
    const list = groups.get(name) || [], buckets = new Map();
    for (const item of list) {
      const key = `${Math.floor(item.p[0] / 64)},${Math.floor(item.p[2] / 64)}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(item);
    }
    for (const items of buckets.values()) {
      if (thinning) items.sort((a, b) => detailPriority(a) - detailPriority(b));
      const kelp = !!items[0].root, instanceGeometry = kelp ? geometry.clone() : geometry;
      if(kelp)instanceGeometry.setAttribute('kelpRoot',new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap(v=>v.root)),4));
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
      if(kelp)mesh.boundingSphere.radius+=Math.max(...items.map(v=>v.root[3]))*.35+2;
      mesh.userData = { distance, thinning, count: items.length };
      meshes.push(mesh); scene.add(mesh);
    }
  }
  const treeRng = random(421);
  const evergreen = ['#d2d7b6', '#b6cba3', '#c7d0ac', '#e0d9b8', '#aac297'];
  for (let i = 0; i < 5300; i++) {
    const x = (treeRng() - .5) * 960, z = (treeRng() - .5) * 960, y = floorHeight(x, z);
    if (y < 3 || nearEye(x,z,8) || Math.hypot(x, z - 155) < 21 || shorelineRadius(x,z) > 1.35) continue;
    const height = 8 + treeRng() * 14, phase = treeRng() * TAU;
    add('trunks', [x, y + height * .48, z], [.38 + height * .013, height * .96, .38 + height * .013]);
    for (let root = 0; root < 4; root++) {
      const a = root / 4 * TAU + phase, length = 1.6 + treeRng();
      add('branches', [x + Math.cos(a) * length * .35, y + .3, z + Math.sin(a) * length * .35], [.13, length, .13], null, directionQuaternion(Math.cos(a), -.25, Math.sin(a)));
    }
    for (let tier = 0; tier < 9; tier++) {
      const t = tier / 9, h = height * (.27 + t * .69);
      const length = height * (.30 * (1 - t) + .035);
      for (let j = 0; j < 6; j++) {
        const a = j / 6 * TAU + phase + tier * 1.37 + treeRng() * .22;
        const l = length * (.8 + treeRng() * .35), dx = Math.cos(a), dz = Math.sin(a);
        const q = directionQuaternion(dx, .08 + t * .4, dz, treeRng() * TAU);
        add('needles', [x + dx * .15, y + h, z + dz * .15], [l * .87, l, l * .87], evergreen[Math.floor(treeRng() * evergreen.length)], q);
        if (j % 2 === 0) add('branches', [x + dx * l * .43, y + h + l * .06, z + dz * l * .43], [.025 + (1 - t) * .04, l * .88, .025 + (1 - t) * .04], null, q);
      }
    }
    add('needles', [x, y + height * .91, z], [.9, height * .19, .9], '#9cac79');
  }
  const needleA = new THREE.PlaneGeometry(1, 1); needleA.translate(0, .5, 0);
  const needleB = needleA.clone().rotateY(Math.PI / 2);
  mount('trunks', new THREE.CylinderGeometry(.65, 1, 1, 14, 5), materials.bark, 550);
  mount('branches', new THREE.CylinderGeometry(.35, 1, 1, 6), materials.bark, 200, true);
  mount('needles', mergeGeometries([needleA, needleB]), materials.needles, 550, true);

  const kelpRng = random(882), colors = ['#8ca84d', '#a6b764', '#759d52', '#a7ad58', '#6a985f'];
  for (let i = 0; i < 5000; i++) {
    const x = (kelpRng() - .5) * 570, z = (kelpRng() - .5) * 440 - 65;
    const y = floorHeight(x, z);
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
  const coverRng = random(119), rubbleRng = random(120), growthRng = random(121);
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
  for (let i = 0; i < 6500; i++) {
    const v = pick(growthRng);
    if (v.y > -8 || v.y < -85 || v.ny < -.25 || Math.hypot(v.x / 305, v.z / (v.z > 0 ? 166 : 305)) > 1) continue;
    const patch = noise(v.x * .043 + 7, v.z * .043 + 15);
    if (patch < .53 || !decorationClearance(v.x, v.y + 1, v.z, relics, 3.2)) continue;
    const kind = growthRng() < .42 ? 'sponges' : growthRng() < .45 ? 'tubeSponges' : i % 2 ? 'coral' : 'fans';
    const scale = .42 + growthRng() * 1.25, hollow = Math.hypot(v.x - 92, v.z + 66) < 29;
    const palette = hollow ? ['#898aba', '#879bc0', '#aca0cb'] : ['#bd9b86', '#b7a56c', '#9fa87c', '#bdb292', '#a5909b'];
    add(kind, [v.x - v.nx * .08, v.y - v.ny * .08, v.z - v.nz * .08], [scale, scale, scale],
      palette[Math.floor(growthRng() * palette.length)], directionQuaternion(v.nx, v.ny + 1.2, v.nz, growthRng() * TAU));
  }
  mount('groundLeaves', leafGeometry(3), materials.grass, 68, true);
  for (let i = 0; i < 3; i++) mount(`rocks${i}`, rockGeometry(30 + i * 7, 4), materials.rock, 160);
  mount('pebbles', rockGeometry(14, 0), materials.rubble, 48, true);
  mount('sponges', spongeGeometry(false), materials.sponge, 100, true);
  mount('tubeSponges', spongeGeometry(true, 51), materials.sponge, 95, true);
  mount('coral', coralGeometry(42), materials.coral, 100, true);
  mount('fans', coralGeometry(47, true), materials.coral, 100, true);

  const caveRng = random(335);
  for (const c of CAVES) {
    for (let i = 0; i < (c.id === 'caverns' ? 600 : c.id === 'maze' || c.id === 'vault' ? 0 : 230); i++) {
      const a = caveRng() * TAU, radius = .25 + Math.sqrt(caveRng()) * .67;
      const x = c.center[0] + Math.cos(a) * c.radius[0] * radius, z = c.center[2] + Math.sin(a) * c.radius[2] * radius;
      const floor = caveSurface(c, x, z, -1), roof = caveSurface(c, x, z, 1);
      if (floor === null || !decorationClearance(x, floor + 1, z, relics, 3)) continue;
      const color = c.skylight ? '#a6b09b' : '#969fa8';
      if (i % 3 === 0) {
        const h = .8 + caveRng() * 3.2;
        add('stalagmites', [x, floor - .15, z], [.4 + caveRng() * .4, h, .4 + caveRng() * .4], color);
      }
      if (roof !== null && i % 2 === 0 && roof - floor > 8) {
        const h = 1.3 + caveRng() * 4.5;
        add('stalactites', [x, roof + .15, z], [.4 + caveRng() * .55, h, .4 + caveRng() * .55], color,
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI).toArray());
      }
      if (i % 3 !== 0) {
        const h = .45 + caveRng() * .8;
        add('caveStems', [x, floor + h * .5, z], [.06, h, .06], c.skylight ? '#829c70' : '#858ba3');
        add('glowCaps', [x, floor + h, z], [.2 + caveRng() * .3, .11 + caveRng() * .15, .2 + caveRng() * .3], c.skylight ? '#abd5ad' : '#6c89cf');
      }
      if (i % 6 === 0) add('caveTubes', [x, floor - .06, z], [.8, 1.1 + caveRng(), .8], c.skylight ? '#a5b99c' : '#8d94c3');
    }
  }
  mount('stalagmites', stalactiteGeometry(3), materials.stone, 110);
  mount('stalactites', stalactiteGeometry(7), materials.stone, 110);
  mount('caveStems', new THREE.CylinderGeometry(.5, 1, 1, 8), materials.coral, 75);
  const glowMaterial = materials.organic('#c4d5d4', { emissive: '#5487a2', emissiveIntensity: .65 });
  mount('glowCaps', new THREE.SphereGeometry(1, 18, 12, 0, TAU, 0, Math.PI * .72), glowMaterial, 85);
  mount('caveTubes', spongeGeometry(true, 63), materials.sponge, 85);
  const mountains = new THREE.Mesh(mountainGeometry(), materials.organic('#c2c9c1', { vertexColors: true, side: THREE.DoubleSide }));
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
  return { stats, update, get lowQuality() { return low; }, setQuality(value) { low = value; } };
}
