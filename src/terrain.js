import * as THREE from 'three';
import { density, densityColumn, noise, smooth, lerp, nearEye, eyeProfile, CAVES, caveContains } from './world-data.js';
import { MOUNTAIN_CAVES } from './mountain-caves.js';

// Surface nets: one averaged edge-crossing per mixed voxel, joined across shared edges.
export function buildTerrain() {
  const nx = 489, ny = 139, nz = 489, step = 2;
  const ox = -488, oy = -160, oz = -488;
  const field = new Float32Array(nx * ny * nz);
  const at = (x, y, z) => x + nx * (y + ny * z);
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    const X = ox + x * step, Z = oz + z * step,column=densityColumn(X,Z);
    for (let y = 0; y < ny; y++) field[at(x, y, z)] = density(X, oy + y * step, Z, column.floor,column.gradientBound,column);
  }
  const vertices = [], indices = [], colors = [], normals = [], climates = [], cells = new Int32Array(field.length).fill(-1);
  const climateCaves=CAVES.filter(c=>c.habitat!=='reef');
  const normalCaves=[...CAVES,...MOUNTAIN_CAVES];
  const cathedral=CAVES.find(c=>c.id==='cathedral');
  const corners = [[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
  const edges = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  const sand = new THREE.Color('#a5ae88'), rock = new THREE.Color('#6e837c'), grass = new THREE.Color('#65855e'), limestone = new THREE.Color('#d7c9a7');
  const ds = new Float32Array(8), slice = nx * ny;
  const reverses=(a,b,c,d)=>Math.min(a,b,c,d)<-.2&&Math.max(a,b,c,d)>.2;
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
    // Differentiate the extracted trilinear cell, not six new weathered world queries.
    const u=sx/n,v=sy/n,w=sz/n;
    let ax=-lerp(lerp(ds[1]-ds[0],ds[3]-ds[2],v),lerp(ds[5]-ds[4],ds[7]-ds[6],v),w);
    let ay=-lerp(lerp(ds[2]-ds[0],ds[3]-ds[1],u),lerp(ds[6]-ds[4],ds[7]-ds[5],u),w);
    let az=-lerp(lerp(ds[4]-ds[0],ds[5]-ds[1],u),lerp(ds[6]-ds[2],ds[7]-ds[3],u),v);
    let length=Math.hypot(ax,ay,az);
    let sharpCave=false;
    if(reverses(ds[1]-ds[0],ds[3]-ds[2],ds[5]-ds[4],ds[7]-ds[6])||
       reverses(ds[2]-ds[0],ds[3]-ds[1],ds[6]-ds[4],ds[7]-ds[5])||
       reverses(ds[4]-ds[0],ds[5]-ds[1],ds[6]-ds[2],ds[7]-ds[3])){
      for(const cave of normalCaves)if(X>cave.bounds[0]&&X<cave.bounds[1]&&Z>cave.bounds[2]&&Z<cave.bounds[3]){sharpCave=true;break;}
    }
    if(length<1e-7||sharpCave){
      const e=.45;
      ax=density(X-e,Y,Z)-density(X+e,Y,Z);
      ay=density(X,Y-e,Z)-density(X,Y+e,Z);
      az=density(X,Y,Z-e)-density(X,Y,Z+e);
      length=Math.hypot(ax,ay,az)||1;
    }
    if(Math.abs(Y-(cathedral.center[1]+7))<step&&X>cathedral.bounds[0]&&X<cathedral.bounds[1]&&Z>cathedral.bounds[2]&&Z<cathedral.bounds[3]){
      // Cells crossing the Cathedral's weathering cutoff can have a reversed monotone gradient.
      const px=Math.fround(X),py=Math.fround(Y),pz=Math.fround(Z);
      const dx=Math.fround(ax/length)*.5,dy=Math.fround(ay/length)*.5,dz=Math.fround(az/length)*.5;
      if(density(px+dx,py+dy,pz+dz)>density(px-dx,py-dy,pz-dz)){ax=-ax;ay=-ay;az=-az;}
    }
    normals.push(ax / length, ay / length, az / length);
    const c = sand.clone().lerp(rock, smooth(-10, -48, Y) * .6).lerp(grass, smooth(-1, 5, Y));
    if (nearEye(X, Z)) c.lerp(limestone, smooth(36, 29, eyeProfile(X, Z).radius) * .94);
    const outcrop=1-smooth(.8,1.15,Math.hypot((X-cathedral.center[0])/(cathedral.radius[0]+12),(Z-cathedral.center[2])/(cathedral.radius[2]+12)));
    c.lerp(limestone,outcrop*smooth(-3,2,Y)*.94);
    let cold=0,hot=0,chemical=0;
    for(const cave of climateCaves){
      const weight=cave.system?(caveContains(cave,X,Y,Z,6)?1:0):1-smooth(1,1.35,Math.hypot(...cave.center.map((v,i)=>([X,Y,Z][i]-v)/(cave.radius[i]+5))));
      if(cave.habitat==='ice')cold=Math.max(cold,weight);
      else if(cave.habitat==='thermal')hot=Math.max(hot,weight);
      else if(cave.habitat==='chemical')chemical=Math.max(chemical,weight);
    }
    c.multiplyScalar(.82 + noise(X * .15, Z * .15) * .28); colors.push(c.r, c.g, c.b);
    climates.push(cold,hot,chemical);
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
  geometry.setAttribute('caveClimate', new THREE.Float32BufferAttribute(climates, 3));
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
    for (const name of ['position','normal','color','caveClimate']) chunk.setAttribute(name, geometry.attributes[name]);
    chunk.setIndex(list);
    for (const i of list) bounds.expandByPoint(boundPoint.set(vertices[i*3],vertices[i*3+1],vertices[i*3+2]));
    chunk.boundingBox = bounds; chunk.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
    terrain.add(new THREE.Mesh(chunk, terrain.material));
  }
  return terrain;
}
