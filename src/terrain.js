import * as THREE from 'three';
import { density, floorHeight, noise, smooth, lerp, nearEye, eyeProfile } from './world-data.js';

// Surface nets: one averaged edge-crossing per mixed voxel, joined across shared edges.
export function buildTerrain() {
  const nx = 389, ny = 111, nz = 389, step = 2;
  const ox = -388, oy = -104, oz = -388;
  const field = new Float32Array(nx * ny * nz);
  const at = (x, y, z) => x + nx * (y + ny * z);
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    const X = ox + x * step, Z = oz + z * step, floor = floorHeight(X, Z);
    for (let y = 0; y < ny; y++) field[at(x, y, z)] = density(X, oy + y * step, Z, floor);
  }
  const vertices = [], indices = [], colors = [], normals = [], cells = new Int32Array(field.length).fill(-1);
  const corners = [[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
  const edges = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  const sand = new THREE.Color('#a5ae88'), rock = new THREE.Color('#6e837c'), grass = new THREE.Color('#65855e'), limestone = new THREE.Color('#d7c9a7');
  const ds = new Float32Array(8), slice = nx * ny;
  const offsets = [0, 1, nx, nx + 1, slice, slice + 1, slice + nx, slice + nx + 1];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const index = at(x, y, z);
    let mask = 0;
    for (let i = 0; i < 8; i++) { ds[i] = field[index + offsets[i]]; if (ds[i] > 0) mask |= 1 << i; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) if ((ds[a] > 0) !== (ds[b] > 0)) {
      const t = ds[a] / (ds[a] - ds[b]);
      sx += lerp(corners[a][0], corners[b][0], t); sy += lerp(corners[a][1], corners[b][1], t); sz += lerp(corners[a][2], corners[b][2], t); n++;
    }
    const X = ox + (x + sx / n) * step, Y = oy + (y + sy / n) * step, Z = oz + (z + sz / n) * step;
    cells[at(x, y, z)] = vertices.length / 3; vertices.push(X, Y, Z);
    const e = .45;
    const ax = density(X - e, Y, Z) - density(X + e, Y, Z);
    const ay = density(X, Y - e, Z) - density(X, Y + e, Z);
    const az = density(X, Y, Z - e) - density(X, Y, Z + e);
    const length = Math.hypot(ax, ay, az) || 1;
    normals.push(ax / length, ay / length, az / length);
    const c = sand.clone().lerp(rock, smooth(-10, -48, Y) * .6).lerp(grass, smooth(-1, 5, Y));
    if (nearEye(X, Z)) c.lerp(limestone, smooth(36, 29, eyeProfile(X, Z).radius) * .94);
    c.multiplyScalar(.82 + noise(X * .15, Z * .15) * .28); colors.push(c.r, c.g, c.b);
  }
  function quad(a, b, c, d, flip) {
    if ([a,b,c,d].some(i => i < 0)) return;
    if (flip) indices.push(a,b,c,a,c,d); else indices.push(a,c,b,a,d,c);
  }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const i = at(x,y,z), d = field[i];
    if ((d > 0) !== (field[i + 1] > 0)) quad(cells[i], cells[at(x,y-1,z)], cells[at(x,y-1,z-1)], cells[at(x,y,z-1)], d > 0);
    if ((d > 0) !== (field[i + nx] > 0)) quad(cells[i], cells[at(x,y,z-1)], cells[at(x-1,y,z-1)], cells[at(x-1,y,z)], d > 0);
    if ((d > 0) !== (field[i + nx * ny] > 0)) quad(cells[i], cells[at(x-1,y,z)], cells[at(x-1,y-1,z)], cells[at(x,y-1,z)], d > 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  const terrain = new THREE.Group(), buckets = new Map();
  terrain.geometry = geometry;
  terrain.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, side: THREE.DoubleSide });
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]*3, b = indices[i+1]*3, c = indices[i+2]*3;
    const key = `${Math.floor((vertices[a]+vertices[b]+vertices[c])/288)},${Math.floor((vertices[a+2]+vertices[b+2]+vertices[c+2])/288)}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(indices[i], indices[i+1], indices[i+2]);
  }
  const boundPoint = new THREE.Vector3();
  for (const list of buckets.values()) {
    const chunk = new THREE.BufferGeometry(), bounds = new THREE.Box3();
    for (const name of ['position','normal','color']) chunk.setAttribute(name, geometry.attributes[name]);
    chunk.setIndex(list);
    for (const i of list) bounds.expandByPoint(boundPoint.set(vertices[i*3],vertices[i*3+1],vertices[i*3+2]));
    chunk.boundingBox = bounds; chunk.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
    terrain.add(new THREE.Mesh(chunk, terrain.material));
  }
  return terrain;
}
