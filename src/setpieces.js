import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { floorHeight, random, STATION_STEPS } from './world-data.js';
import { coralGeometry, spongeGeometry } from './asset-geometry.js';

const UP = new THREE.Vector3(0, 1, 0), TAU = Math.PI * 2;

export function equipExplorer(model, materials) {
  const torso = model.getObjectByName('Skeleton_torso_joint_2');
  if (!torso) return;
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model), size = new THREE.Vector3(), center = new THREE.Vector3();
  bounds.getSize(size); bounds.getCenter(center);
  const gear = new THREE.Group();
  gear.position.set(center.x, bounds.min.y, center.z);
  gear.rotation.y = model.rotation.y;
  gear.scale.setScalar(size.y);
  const harness = new THREE.MeshStandardMaterial({ color: '#253d38', roughness: .8 });
  const canvas = new THREE.MeshStandardMaterial({ color: '#7e8d63', roughness: .93 });
  function part(geometry, material, position, rotation = [0, 0, 0]) {
    const mesh = new THREE.Mesh(geometry, material); mesh.position.set(...position); mesh.rotation.set(...rotation); gear.add(mesh);
    return mesh;
  }
  part(new RoundedBoxGeometry(.27, .33, .09, 3, .025), harness, [0, .56, -.095]);
  for (const sign of [-1, 1]) {
    const x = sign * .085;
    part(new THREE.CylinderGeometry(.064, .064, .34, 32), materials.metal, [x, .57, -.17]);
    part(new THREE.SphereGeometry(.064, 24, 16), materials.metal, [x, .74, -.17]).scale.y = .65;
    for (const y of [.46, .65]) part(new THREE.TorusGeometry(.066, .009, 8, 32), harness, [x, y, -.17], [Math.PI / 2, 0, 0]);
    part(new THREE.CylinderGeometry(.012, .012, .05, 16), materials.brass, [x, .79, -.17]);
    part(new THREE.TorusGeometry(.024, .005, 8, 24), materials.brass, [x, .82, -.17], [0, Math.PI / 2, 0]);
    part(new RoundedBoxGeometry(.036, .28, .018, 2, .008), canvas, [sign * .10, .61, .095], [0, 0, sign * .12]);
  }
  part(new RoundedBoxGeometry(.26, .028, .20, 2, .009), harness, [0, .48, 0]);
  part(new RoundedBoxGeometry(.045, .038, .018, 2, .006), materials.brass, [0, .48, .11]);
  const hose = new THREE.CatmullRomCurve3([
    new THREE.Vector3(.08, .79, -.17), new THREE.Vector3(.18, .82, -.04),
    new THREE.Vector3(.17, .7, .15), new THREE.Vector3(.075, .57, .15),
  ]);
  part(new THREE.TubeGeometry(hose, 28, .009, 9, false), harness, [0, 0, 0]);
  part(new THREE.CylinderGeometry(.025, .025, .012, 24), materials.brass, [.075, .57, .15], [Math.PI / 2, 0, 0]);
  const dial = part(new THREE.CircleGeometry(.021, 24), new THREE.MeshStandardMaterial({ color: '#e0dbc2', roughness: .45 }), [.075, .57, .158]);
  dial.rotation.z = .3;
  part(new THREE.BoxGeometry(.002, .026, .001), harness, [.075, .573, .159], [0, 0, -.5]);
  model.parent.add(gear);
  torso.attach(gear);
}

export function createSetpieces(scene, m) {
  const batches = new Map(), object = new THREE.Object3D(), rng = random(525);
  const ropeMaterial = new THREE.MeshStandardMaterial({ color: '#b3ad8b', roughness: 1 });
  const paint = m.organic('#9da879');
  const rubber = new THREE.MeshStandardMaterial({ color: '#283e3c', roughness: .88 });
  const glass = new THREE.MeshStandardMaterial({ color: '#92bca9', metalness: .45, roughness: .19, emissive: '#8c9c61', emissiveIntensity: .16 });
  function assembly(position, rotation = [0, 0, 0]) {
    const root = new THREE.Object3D(); root.position.set(...position); root.rotation.set(...rotation); root.updateMatrix();
    return root.matrix.clone();
  }
  const identity = new THREE.Matrix4();
  function add(geometry, material, position, rotation = [0, 0, 0], root = identity, scale = [1, 1, 1]) {
    object.position.set(...position); object.rotation.set(...rotation); object.scale.set(...scale); object.updateMatrix();
    const matrix = root.clone().multiply(object.matrix);
    let copy = geometry.clone(); copy.applyMatrix4(matrix);
    if (copy.index) copy = copy.toNonIndexed();
    copy.deleteAttribute('color');
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(copy);
  }
  function box(size, position, material = m.wood, rotation = [0, 0, 0], root = identity, bevel = .045) {
    add(new RoundedBoxGeometry(...size, 2, Math.min(bevel, ...size.map(v => v / 3))), material, position, rotation, root);
  }
  function cylinder(top, bottom, height, position, material = m.wood, root = identity, rotation = [0, 0, 0]) {
    add(new THREE.CylinderGeometry(top, bottom, height, 24), material, position, rotation, root);
  }
  function beam(a, b, radius, material = m.darkWood, root = identity) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), direction = end.clone().sub(start);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, direction.clone().normalize());
    const rotation = new THREE.Euler().setFromQuaternion(q);
    cylinder(radius * .8, radius, direction.length(), start.add(end).multiplyScalar(.5).toArray(), material, root, [rotation.x, rotation.y, rotation.z]);
  }
  function rope(points, radius = .045, root = identity) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(curve, Math.max(12, points.length * 7), radius, 6, false), ropeMaterial, [0, 0, 0], [0, 0, 0], root);
  }
  for (let i = 0; i < 29; i++) {
    const z = 124 + i * 1.1;
    box([9, .35, 1.05], [0, 2.4 + (rng() - .5) * .025, z]);
    for (const x of [-3.6, 3.6]) for (const dz of [-.32, .32]) cylinder(.036, .036, .025, [x, 2.59, z + dz], m.metal);
  }
  for (const z of [125, 136, 149]) for (const x of [-4, 4]) {
    cylinder(.23, .3, 13, [x, -2, z], m.darkWood);
    cylinder(.31, .31, .12, [x, 4.52, z], m.brass);
    cylinder(.26, .28, 1.6, [x, -1.1, z], paint);
    for (let ring = 0; ring < 3; ring++) add(new THREE.TorusGeometry(.24, .035, 7, 24), ropeMaterial, [x, 3.8 + ring * .08, z], [Math.PI / 2, 0, 0]);
  }
  for (const x of [-4, 4]) for (const [a, b] of [[125, 136], [136, 149]]) {
    rope([[x, 4.2, a], [x, 3.5, (a + b) / 2], [x, 4.2, b]], .06);
    beam([x, -.6, a], [x, 1.9, b], .16);
  }
  box([17, .4, 8], [0, 2.4, 153]);
  for (let i = 0; i < 15; i++) box([.045, .012, 7.9], [-7.6 + i * 1.1, 2.61, 153], m.darkWood, [0, 0, 0], identity, .005);
  for (const x of [-7, 7]) for (const z of [150, 156]) {
    cylinder(.2, .26, 9, [x, -1.9, z], m.darkWood);
    box([.9, .15, .16], [x, 2.78, z], m.metal);
  }
  for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(.75 - i * .12, .055, 8, 48), ropeMaterial, [-6.4, 2.74 + i * .07, 152], [Math.PI / 2, 0, .13]);
  for (const [x, z] of [[2.6, 150.4], [3.7, 150.7]]) {
    cylinder(.32, .32, 1.7, [x, 3.45, z], m.metal);
    add(new THREE.SphereGeometry(.32, 20, 12), m.metal, [x, 4.29, z], [0, 0, 0], identity, [1, .6, 1]);
    for (const y of [2.91, 3.83]) cylinder(.335, .335, .13, [x, y, z], rubber);
    cylinder(.07, .07, .25, [x, 4.57, z], m.brass);
    add(new THREE.TorusGeometry(.13, .025, 7, 20), m.brass, [x, 4.7, z], [0, Math.PI / 2, 0]);
    rope([[x, 4.57, z], [x + .42, 4.4, z + .08], [x + .4, 3.45, z + .25]], .034);
  }
  for (const [x, y, z, s] of [[-5.8, 3.1, 155, 1], [-6, 4.1, 155, .8], [6.8, 3.2, 154, 1.3]]) {
    box([s * 1.4, s, s * 1.3], [x, y, z], m.darkWood);
    for (let j = 0; j < 5; j++) box([s * 1.45, s * .13, .06], [x, y - s * .4 + j * s * .2, z + s * .67], m.wood);
    for (const sign of [-1, 1]) box([.10, s * 1.05, s * 1.36], [x + sign * s * .6, y, z], m.wood);
  }
  const hut = assembly([13, 10, 169], [0, Math.PI, 0]);
  for (const x of [7.5, 18.5]) for (const z of [164.5, 173.5]) {
    const ground = floorHeight(x, z);
    beam([x, ground - .25, z], [x, 6.5, z], .24, m.darkWood);
  }
  box([12, 7, 10], [0, 0, 0], m.darkWood, [0, 0, 0], hut);
  for (let row = 0; row < 17; row++) {
    const y = -3.2 + row * .4;
    for (const z of [-5.06, 5.06]) box([12.1, .35, .18], [0, y, z], m.wood, [0, 0, 0], hut);
    for (const x of [-6.06, 6.06]) box([.18, .35, 10], [x, y, 0], m.wood, [0, 0, 0], hut);
  }
  for (const x of [-6.15, 6.15]) for (const z of [-5.15, 5.15]) box([.34, 7.3, .34], [x, -.1, z], paint, [0, 0, 0], hut);
  for (const sign of [-1, 1]) {
    box([7.4, .25, 12.4], [sign * 3.35, 4.65, 0], m.darkWood, [0, 0, -sign * .34], hut);
    for (let row = 0; row < 6; row++) for (let tile = 0; tile < 15; tile++) {
      const x = sign * (.3 + row * 1.16), y = 5.87 - row * .4;
      box([1.3, .10, .78], [x, y, -5.7 + tile * .81 + (row % 2 ? .18 : 0)], paint, [0, 0, -sign * .34], hut, .025);
    }
  }
  beam([0, 5.95, -6.4], [0, 5.95, 6.4], .16, m.darkWood, hut);
  box([2.7, 5.3, .3], [0, -1.1, 5.32], m.darkWood, [0, 0, 0], hut);
  for (const x of [-1.5, 1.5]) box([.22, 5.6, .35], [x, -1, 5.48], paint, [0, 0, 0], hut);
  box([3.2, .23, .35], [0, 1.8, 5.48], paint, [0, 0, 0], hut);
  add(new THREE.SphereGeometry(.1, 12, 8), m.brass, [.9, -1, 5.57], [0, 0, 0], hut);
  for (const x of [-4.3, 4.3]) {
    box([2.2, 2.4, .2], [x, .3, 5.3], glass, [0, 0, 0], hut);
    for (const dx of [-1.15, 0, 1.15]) box([.1, 2.65, .25], [x + dx, .3, 5.46], paint, [0, 0, 0], hut);
    for (const y of [-1, .3, 1.6]) box([2.4, .1, .25], [x, y, 5.46], paint, [0, 0, 0], hut);
    box([2.8, .18, .65], [x, -1.12, 5.56], m.wood, [0, 0, 0], hut);
  }
  box([14, .3, 3.5], [0, -3.55, 6.4], m.darkWood, [0, 0, 0], hut);
  box([13,.4,4],[9,2.4,154.6]);
  for(let i=0;i<12;i++)box([.035,.015,3.9],[3.1+i*1.05,2.61,154.6],m.darkWood);
  for(const step of STATION_STEPS)box(step.size,step.position,m.wood);
  for(const x of[11,15]){
    beam([x,2.32,154.85],[x,6.32,161.1],.15);
    beam([x,3.65,155.1],[x,7.65,160.86],.07,m.wood);
    for(const i of[0,4,8,12]){
      const step=STATION_STEPS[i],y=step.position[1]+.1,z=step.position[2];
      beam([x,y,z],[x,y+1.05,z],.065,m.metal);
    }
  }
  for(const x of[9,15])for(const z of[153.1,156.1])beam([x,floorHeight(x,z)-.3,z],[x,2.3,z],.2);
  box([6.7,.18,1.8],[16,7.55,162.2]);
  for(const x of[13.1,18.9])for(const z of[161.6,162.8])box([.14,.9,.14],[x,7, z],m.darkWood);
  const signCanvas = document.createElement('canvas'); signCanvas.width = 768; signCanvas.height = 192;
  const ctx = signCanvas.getContext('2d'); ctx.fillStyle = '#243f34'; ctx.fillRect(0, 0, 768, 192);
  ctx.strokeStyle = '#b7bd8c'; ctx.lineWidth = 3; ctx.strokeRect(9, 9, 750, 174);
  ctx.fillStyle = '#e5e3c2'; ctx.textAlign = 'center'; ctx.font = 'bold 51px Georgia'; ctx.fillText('STILLWATER', 384, 87);
  ctx.font = '25px monospace'; ctx.fillText('FIELD STATION / EST. 1928', 384, 137);
  const signTexture = new THREE.CanvasTexture(signCanvas); signTexture.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.PlaneGeometry(8, 2), new THREE.MeshStandardMaterial({ map: signTexture, roughness: .9 }), [13, 14.4, 163.35], [0, Math.PI, 0]);

  const wreck = assembly([34, floorHeight(34, -37) + 3, -37], [.16, .48, .12]);
  const halfLength = 12;
  function hullPoint(z, angle, offset = 0) {
    const t = Math.abs(z / halfLength), width = 4.8 * Math.sqrt(Math.max(.02, 1 - t ** 2.8));
    const depth = 4 * (1 - t * .3), sheer = t ** 3 * 2;
    return new THREE.Vector3(Math.sin(angle) * (width + offset), -Math.cos(angle) * (depth + offset) + sheer, z);
  }
  for (let strip = 0; strip < 19; strip++) {
    const lo = -Math.PI * .5 + strip / 19 * Math.PI, hi = lo + Math.PI / 19 * .92;
    const positions = [], uvs = [], indices = [];
    for (let i = 0; i < 40; i++) {
      const za = -11.9 + i / 40 * 23.8, zb = -11.9 + (i + 1) / 40 * 23.8;
      if (strip > 11 && strip < 17 && za > .5 && za < 5.5) continue;
      const vertices = [hullPoint(za, lo), hullPoint(zb, lo), hullPoint(zb, hi), hullPoint(za, hi)];
      const start = positions.length / 3;
      vertices.forEach((v, j) => { positions.push(v.x, v.y, v.z); uvs.push(j < 2 ? 0 : 1, (j === 0 || j === 3 ? za : zb) / 3); });
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    add(geometry, strip % 3 ? m.wood : m.darkWood, [0, 0, 0], [0, 0, 0], wreck);
  }
  for (let z = -11; z <= 11; z += 1.15) {
    const points = [];
    for (let i = 0; i <= 24; i++) points.push(hullPoint(z, -Math.PI / 2 + i / 24 * Math.PI, -.12));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 28, .14, 8, false), m.darkWood, [0, 0, 0], [0, 0, 0], wreck);
  }
  for (const side of [-1, 1]) {
    const points = Array.from({ length: 41 }, (_, i) => hullPoint(-11.9 + i / 40 * 23.8, side * Math.PI / 2));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 60, .18, 8, false), m.darkWood, [0, 0, 0], [0, 0, 0], wreck);
  }
  beam([0, -3.8, -11.4], [0, -3.8, 11.4], .24, m.darkWood, wreck);
  for (let z = -9; z < 9; z += .47) {
    const width = Math.abs(hullPoint(z, Math.PI / 2).x);
    if (z > -4 && z < 5) continue;
    box([width * 1.75, .12, .42], [0, -.2 + Math.abs(z / 12) ** 3 * 2, z], m.wood, [0, 0, 0], wreck);
  }
  beam([0, -2.6, -2], [1.4, 12.4, -2.7], .22, m.darkWood, wreck);
  beam([-4.4, 8.6, -2.4], [5.4, 8.6, -2.4], .13, m.darkWood, wreck);
  beam([0, -.3, 7], [0, 5.2, 7.3], .16, m.darkWood, wreck);
  for (const side of [-1, 1]) {
    rope([[1.4, 12.4, -2.7], [side * 2, 6, -6], [side * 3.6, .8, -9]], .025, wreck);
    rope([[side * 4.5, 8.6, -2.4], [side * 3, 4, .5], [side * 4.2, .3, 4]], .025, wreck);
  }
  for (let i = 0; i < 80; i++) {
    const z = (rng() - .5) * 22, angle = (rng() - .5) * Math.PI, p = hullPoint(z, angle, .04);
    const h = .07 + rng() * .12;
    add(new THREE.ConeGeometry(h * .65, h, 9), m.stone, p.toArray(), [angle * .4, rng() * 6, angle], wreck);
  }
  const wreckCoral = coralGeometry(844, true), wreckTubes = spongeGeometry(true, 851);
  for (const [x, y, z, scale] of [[-3.3, 1, -5, .8], [3.8, 1, 5.5, 1.1], [-2.4, -1, 9, .7]]) {
    add(wreckCoral, m.coral, [x, y, z], [0, rng() * TAU, .12], wreck, [scale, scale, scale]);
    add(wreckTubes, m.sponge, [x + .7, y, z + .5], [0, rng() * TAU, 0], wreck, [.7, .8, .7]);
  }

  const archive = assembly([0, -60, -123]);
  for (let x = -12; x < 12; x += 2.1) for (let z = -9; z < 9; z += 2.1) {
    if (rng() < .12) continue;
    box([2, .45, 2], [x, -.8 + rng() * .08, z], m.stone, [rng() * .025, rng() * .035, 0], archive, .10);
  }
  const profile = [[0, 0], [1.8, 0], [1.8, .18], [1.4, .25], [1.4, .4], [1.18, .56], [1.15, .75]].map(p => new THREE.Vector2(...p));
  const base = new THREE.LatheGeometry(profile, 40);
  for (const x of [-10, 10]) for (const z of [-8, 8]) {
    const height = x > 0 && z < 0 ? 8.1 : 11.8;
    add(base, m.stone, [x, -.4, z], [0, 0, 0], archive);
    const shaft = new THREE.CylinderGeometry(1, 1.18, height, 64, 18);
    const p = shaft.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)), r = 1 + .055 * Math.cos(a * 18);
      p.setXYZ(i, p.getX(i) * r, p.getY(i), p.getZ(i) * r);
    }
    shaft.computeVertexNormals();
    add(shaft, m.stone, [x, height / 2 + .34, z], [0, .07, 0], archive);
    if (height > 10) {
      add(base, m.stone, [x, 12.9, z], [Math.PI, 0, 0], archive);
      box([3.5, .5, 3.5], [x, 13, z], m.stone, [0, 0, 0], archive, .13);
    }
  }
  for (const x of [-10, 10]) box([3.1, .9, 19], [x, 13.8, 0], m.stone, [0, 0, 0], archive, .15);
  box([23, 1.1, 2.5], [0, 13.8, 8], m.stone, [0, 0, 0], archive, .15);
  for (const x of [-4, 4]) box([1.6, 5.5, 2.1], [x, 2.2, 0], m.stone, [0, 0, 0], archive, .13);
  add(new THREE.TorusGeometry(4, .8, 16, 48, Math.PI), m.stone, [0, 5, 0], [0, 0, 0], archive);
  for (let i = 0; i < 13; i++) {
    const a = i / 12 * Math.PI;
    box([.07, 1.65, 2.05], [Math.cos(a) * 4, 5 + Math.sin(a) * 4, .02], m.darkWood, [0, 0, a - Math.PI / 2], archive, .01);
  }
  for (let i = 0; i < 28; i++) {
    const x = (rng() - .5) * 22, z = (rng() - .5) * 16;
    if (Math.hypot(x, z) < 4.5) continue;
    box([.7 + rng() * 1.8, .5 + rng(), .7 + rng()], [x, .1, z], m.stone, [rng() * .3, rng() * TAU, rng() * .3], archive, .16);
  }
  for (let step = 0; step < 4; step++) box([11 - step * .7, .35, 1.2], [0, -.6 + step * .25, 11 - step], m.stone, [0, 0, 0], archive);
  for (const [material, geometries] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
    if (material === m.wood || material === m.darkWood) mesh.material.side = THREE.DoubleSide;
    scene.add(mesh);
  }
}
