import { relicIdentity } from './relic-data.js';
import { WORLD_SEED, CYCLE } from './cycle.js';
import { attachHabitatSystem } from './habitat-systems.js';
import { weatherRockDensity } from './rock-weathering.js';
import { mountainColumn, mountainDensity, mountainCaveAt } from './mountain-caves.js';
export const SEED = WORLD_SEED;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function random(seed = SEED) {
  return () => {
    seed |= 0; seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash(x, z) {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + SEED | 0;
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967295;
}
export function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const u = smooth(0, 1, x - ix), v = smooth(0, 1, z - iz);
  return lerp(lerp(hash(ix, iz), hash(ix + 1, iz), u), lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), u), v);
}
export function fbm(x,z,octaves=4){
  let value=0,weight=0,amplitude=.5;
  for(let i=0;i<octaves;i++){value+=noise(x,z)*amplitude;weight+=amplitude;const q=x;x=x*1.73-z*.91+17.3;z=q*.91+z*1.73-29.1;amplitude*=.5;}
  return value/weight;
}
const RELIEF_SIZE=128,RELIEF_SPAN=192;
let reliefMap;
export function reliefHeight(x,z){
  if(!reliefMap){
    reliefMap=new Float32Array(RELIEF_SIZE*RELIEF_SIZE);
    for(let j=0;j<RELIEF_SIZE;j++)for(let i=0;i<RELIEF_SIZE;i++){
      const a=i/RELIEF_SIZE*Math.PI*2,b=j/RELIEF_SIZE*Math.PI*2;
      const u=Math.cos(a)*3+Math.sin(b)*2,v=Math.sin(a)*3+Math.cos(b)*2,warp=fbm(u+13,v-9,3);
      reliefMap[j*RELIEF_SIZE+i]=(1-Math.abs(noise(u*3+warp*2,v*3-warp)-.5)*2)*.7+fbm(u*7,v*7,3)*.3;
    }
  }
  const u=((x/RELIEF_SPAN%1+1)%1)*RELIEF_SIZE,v=((z/RELIEF_SPAN%1+1)%1)*RELIEF_SIZE;
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
  const p=reliefMap[j*RELIEF_SIZE+i]*(1-a)+reliefMap[j*RELIEF_SIZE+(i+1)%RELIEF_SIZE]*a;
  const q=reliefMap[((j+1)%RELIEF_SIZE)*RELIEF_SIZE+i]*(1-a)+reliefMap[((j+1)%RELIEF_SIZE)*RELIEF_SIZE+(i+1)%RELIEF_SIZE]*a;
  return p*(1-b)+q*b;
}
export const WORLD_LIMIT = 472;
export const WORLD_BOTTOM = -150;
export const LANDMARKS={
  stone:[-260,8],greek:[125,-265],thermal:[325,-240],frozen:[-330,-190],radiation:[300,30],
};
export const REGION_BASINS=[
  {id:'stone',center:LANDMARKS.stone,depth:-33,radius:[58,50],from:[-145,25,-30]},
  {id:'greek',center:LANDMARKS.greek,depth:-84,radius:[70,58],from:[30,-140,-59]},
  {id:'thermal',center:LANDMARKS.thermal,depth:-122,radius:[75,65],from:[120,-135,-60]},
  {id:'frozen',center:LANDMARKS.frozen,depth:-80,radius:[70,62],from:[-150,-40,-35]},
  {id:'radiation',center:LANDMARKS.radiation,depth:-72,radius:[65,58],from:[120,45,-25]},
];
export function shorelineRadius(x,z){
  const distant=clamp(smooth(35,110,Math.abs(x))+smooth(140,300,-z),0,1);
  const wx=x+distant*(fbm(x*.009+41,z*.009,3)-.5)*75;
  const wz=z+distant*(fbm(x*.009-63,z*.009,3)-.5)*65;
  const angle=Math.atan2(wz/(z>0?166:455),wx/415);
  const lobes=1+distant*(Math.sin(angle*3+.4)*.13+Math.sin(angle*5-1)*.09+Math.cos(angle*7)*.045);
  const coast=Math.hypot(wx/(x<0?405:425),wz/(z>0?166:455))/lobes;
  const envelope=Math.pow((Math.abs(x)/440)**8+(Math.max(0,-z)/440)**8,1/8)*1.12;
  return Math.max(coast,envelope);
}
export const AZURE_EYE = {
  id: 'azure-eye', name: 'Azure Eye', center: [-235, 0, 80], radius: 36,
  arch: [[-235, -11, 80], [-194, -10, 80]],
  shelf: [[-235,99],[-225,140]],
};
export const REEF_GARDENS = [
  {name:'Sunwash Reef',center:[-36,54],radius:17},
  {name:'Western Coral Garden',center:[-145,58],radius:21},
  {name:'Cathedral Drop',center:[-43,-48],radius:18},
  {name:'Archive Terraces',center:[45,-95],radius:20},
];
export function eyeShelf(x,z){
  const [a,b]=AZURE_EYE.shelf,dx=b[0]-a[0],dz=b[1]-a[1];
  const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
  const distance=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
  return {weight:(1-smooth(8+t*4,20+t*8,distance))*smooth(96,102,z),height:-.45+smooth(0,1,t)*4.3};
}
export function eyeProfile(x, z) {
  const dx = x - AZURE_EYE.center[0], dz = z - AZURE_EYE.center[2];
  const radius = Math.hypot(dx, dz * 1.08);
  const angle = Math.atan2(dz, dx);
  let top = 3.8 + noise(x * .19, z * .19) * 1.1 - Math.pow(Math.max(0, radius - 21), 1.35) * .8;
  if (Math.abs(dx) < 3.6 && dz > 9) top = Math.min(top, -3 + (dz - 10) * .48);
  return { radius, shaft: 11.7 + Math.sin(angle * 5) * .55 + Math.cos(angle * 9) * .3,
    top, bottom: -28 + noise(x * .15, z * .15) * 1.1 };
}
export function nearEye(x, z, margin = 0) {
  return Math.hypot(x - AZURE_EYE.center[0], (z - AZURE_EYE.center[2]) * 1.08) < AZURE_EYE.radius + margin;
}
export function floorHeight(x, z) {
  const r = shorelineRadius(x,z);
  const softEdge=smooth(.80,1.15,r);
  const edge=lerp(softEdge,softEdge*.38+smooth(.94,1.025,r)*.62,smooth(45,90,Math.hypot(x,z-162)));
  const north = smooth(100, -130, z);
  const basin = -13 - north * 46 - smooth(-170,-380,z)*46 + (noise(x * .033, z * .033) - .5) * 9;
  const shore = 7 + noise(x * .022, z * .022) * 20;
  let height = lerp(basin, shore, edge) + smooth(1.13, 1.5, r) * (12 + noise(x * .025 + 40, z * .025) * 43);
  const protectedStation=1-smooth(22,45,Math.hypot(x,z-162));
  height+=(reliefHeight(x,z)-.5)*(smooth(.7,1.2,r)*5+.45)*(1-protectedStation);
  for (const b of REGION_BASINS) {
    const [cx,cz]=b.center,distance=Math.hypot((x-cx)/b.radius[0],(z-cz)/b.radius[1]);
    if(distance<1.4)height=Math.min(height,lerp(b.depth+(noise(x*.09,z*.09)-.5)*1.5,height,smooth(.58,1.4,distance)));
    const dx=cx-b.from[0],dz=cz-b.from[1],t=clamp(((x-b.from[0])*dx+(z-b.from[1])*dz)/(dx*dx+dz*dz),0,1);
    const channel=Math.hypot(x-b.from[0]-dx*t,z-b.from[1]-dz*t);
    if(channel<36)height=Math.min(height,lerp(lerp(b.from[2],b.depth,t),height,smooth(15,36,channel)));
  }
  if (nearEye(x, z)) {
    const p = eyeProfile(x, z);
    height = p.radius < p.shaft ? Math.min(height, p.bottom) : Math.max(height, p.top);
  }
  if(z>96&&z<170&&x>-270&&x<-185){
    const shelf=eyeShelf(x,z);
    height=lerp(height,Math.max(height,shelf.height),shelf.weight);
  }
  return height;
}
export const SLUICE_CHAMBER = {
  center: [-291,-82,-365.5], radius: [14,11,11],
  corridor: [[-291,-82,-365.5],[-254,-82,-365.5]], tunnel: 7,
};
export const CAVE_HABITATS = {
  reef:{rock:'#a8b7a0',growth:'#d5aa9a',glow:'#85c9b0',fog:'#285f62',murk:.018},
  ice:{rock:'#d8f1ff',growth:'#b7e5ff',glow:'#8bd7ff',fog:'#345c7d',murk:.017},
  thermal:{rock:'#595266',growth:'#eb9a82',glow:'#ff9870',fog:'#543647',murk:.022},
  chemical:{rock:'#777b69',growth:'#bbdc74',glow:'#c5f176',fog:'#354c37',murk:.026},
};
export function closestCaveHabitat(center){
  const nearest=REGION_BASINS.map(b=>({id:b.id,d:Math.hypot((center[0]-b.center[0])/b.radius[0],(center[2]-b.center[1])/b.radius[1])})).sort((a,b)=>a.d-b.d)[0];
  return nearest.d<1.6?(nearest.id==='frozen'?'ice':nearest.id==='thermal'?'thermal':nearest.id==='radiation'?'chemical':'reef'):'reef';
}
export const CAVES = [
  { id: 'cathedral', name: 'The Cathedral', center: [-94, -22, -9], radius: [24, 16, 29], entrance: [-68, -25, 4], exit: [-94, -22, -9], tunnel: 8, skylight: true },
  { id: 'hollow', name: 'The Lightless Hollow', center: [92, -42, -66], radius: [25, 17, 26], entrance: [64, -40, -48], exit: [92, -42, -66], tunnel: 8, skylight: false },
  { id: 'maze', name: 'The Drowned Labyrinth', center: [-220, -82, -340], radius: [57, 29, 48], entrance: [-174, -82, -314.5], exit: [-186, -82, -314.5], tunnel: 7, skylight: false },
  { id: 'caverns', name: 'The Underlake', center: [90, -108, -375], radius: [72, 30, 58], entrance: [110, -82, -300], exit: [80, -108, -365], tunnel: 11, skylight: false },
  { id: 'vault', name: 'The Spiral Vault', center: [300, -112, -385], radius: [40, 25, 39], entrance: [259, -112, -402], exit: [283, -112, -402], tunnel: 7, skylight: false },
  { id:'reef-grotto',name:'The Lace Grotto',region:'kelp',cliff:true,center:[-145,-18,159],radius:[15,9,16],entrance:[-145,-10,130],exit:[-145,-18,159],tunnel:5,skylight:false },
  { id:'ice-grotto',name:'Blueglass Cave',region:'frozen',cliff:true,center:[-404,-64,-190],radius:[14,10,14],entrance:[-380,-63,-190],exit:[-404,-64,-190],tunnel:5,skylight:false },
  { id:'vent-grotto',name:'The Cinder Bloom',region:'thermal',cliff:true,center:[404,-100,-240],radius:[15,10,14],entrance:[380,-98,-240],exit:[404,-100,-240],tunnel:5,skylight:false },
  { id:'chemical-grotto',name:'The Leaching Deep',region:'radiation',cliff:true,center:[379,-68,42],radius:[14,10,14],entrance:[340,-58,42],exit:[379,-68,42],tunnel:5,skylight:false },
].map((c,i)=>({...c,habitat:closestCaveHabitat(c.center),radius:[c.radius[0],c.radius[1]+(CYCLE?Math.sin((SEED%997)*.17+i*2.7)*2.5:0),c.radius[2]],bounds:[
  Math.min(c.center[0]-c.radius[0]-30,c.entrance[0]-c.tunnel),
  Math.max(c.center[0]+c.radius[0]+30,c.entrance[0]+c.tunnel),
  Math.min(c.center[2]-c.radius[2]-30,c.entrance[2]-c.tunnel),
  Math.max(c.center[2]+c.radius[2]+30,c.entrance[2]+c.tunnel),
]})).map(attachHabitatSystem).map(compileCaveField);
function fieldEllipsoid(center,radius){
  return {center,radius,ix:1/radius[0],iy:1/radius[1],iz:1/radius[2],min:Math.min(radius[0],radius[1],radius[2])};
}
function fieldSegment(a,b,radius){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
  return {a,dx,dy,dz,inverseLength:1/(dx*dx+dy*dy+dz*dz),radius};
}
function compileCaveField(c){
  c.field={
    body:fieldEllipsoid([c.center[0],c.center[1]+8,c.center[2]],[c.radius[0]+10,c.radius[1]+12,c.radius[2]+10]),
    inner:fieldEllipsoid(c.center,c.radius),entrance:fieldSegment(c.entrance,c.exit,c.tunnel),
    shell:fieldEllipsoid(c.center,[c.radius[0]+4,c.radius[1]+4,c.radius[2]+4]),
    skylight:c.skylight?fieldSegment(c.center,[c.center[0]-4,25,c.center[2]-3],6):null,
  };
  if(c.system){
    c.field.rooms=c.system.rooms.map(r=>({
      inner:fieldEllipsoid(r.center,r.radius),outer:fieldEllipsoid(r.center,r.radius.map(v=>v+7)),
    }));
    c.field.segments=c.system.route.slice(1).map((p,i)=>({
      inner:fieldSegment(c.system.route[i],p,c.system.tunnel),
      outer:i?fieldSegment(c.system.route[i],p,c.system.tunnel+7):null,
    }));
  }
  return c;
}
function ellipsoidValue(x,y,z,s,best=-Infinity){
  const dx=(x-s.center[0])*s.ix,dy=(y-s.center[1])*s.iy,dz=(z-s.center[2])*s.iz;
  if((1-Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dz)))*s.min<=best)return best;
  return Math.max(best,(1-Math.sqrt(dx*dx+dy*dy+dz*dz))*s.min);
}
function segmentValue(x,y,z,s,best=-Infinity){
  const ax=x-s.a[0],ay=y-s.a[1],az=z-s.a[2];
  const t=clamp((ax*s.dx+ay*s.dy+az*s.dz)*s.inverseLength,0,1);
  const dx=ax-t*s.dx,dy=ay-t*s.dy,dz=az-t*s.dz;
  if(Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dz))>=s.radius-best)return best;
  return Math.max(best,s.radius-Math.sqrt(dx*dx+dy*dy+dz*dz));
}
export function caveContains(c,x,y,z,padding=2){
  if(x<c.bounds[0]||x>c.bounds[1]||z<c.bounds[2]||z>c.bounds[3])return false;
  if(c.system){
    for(const room of c.system.rooms){
      const dx=(x-room.center[0])/(room.radius[0]+padding),dy=(y-room.center[1])/(room.radius[1]+padding),dz=(z-room.center[2])/(room.radius[2]+padding);
      if(dx*dx+dy*dy+dz*dz<1)return true;
    }
    for(const segment of c.field.segments)if(segmentValue(x,y,z,segment.inner,-padding)>-padding)return true;
    return false;
  }
  return Math.hypot((x-c.center[0])/(c.radius[0]+padding),(y-c.center[1])/(c.radius[1]+padding),(z-c.center[2])/(c.radius[2]+padding))<1.1;
}
export function caveAt(x,y,z){
  return CAVES.find(c=>caveContains(c,x,y,z))||mountainCaveAt(x,y,z);
}
export const TUNNEL_NODES = [
  [-179,-82,-314.5,14],[-158,-84,-325,14],[-137,-87,-339,14],[-116,-90,-352,14],
  [-94,-93,-363,14],[-72,-96,-371,14],[-50,-99,-375,14],[-28,-102,-379,14],
  [-6,-104,-379,14],[16,-106,-376,14],[38,-108,-372,14],[60,-108,-368,14],[80,-108,-365,14],
  [145,-109,-375,14],[166,-110,-379,14],[188,-111,-385,14],[210,-112,-392,14],[232,-112,-400,14],[254,-112,-405,14],
];
const TUNNEL_BOUNDS=[0,1,2].map(axis=>[Math.min(...TUNNEL_NODES.map(n=>n[axis]-n[3]*2)),Math.max(...TUNNEL_NODES.map(n=>n[axis]+n[3]*2))]);
function nearTunnels(x,y,z){return x>TUNNEL_BOUNDS[0][0]&&x<TUNNEL_BOUNDS[0][1]&&y>TUNNEL_BOUNDS[1][0]&&y<TUNNEL_BOUNDS[1][1]&&z>TUNNEL_BOUNDS[2][0]&&z<TUNNEL_BOUNDS[2][1];}
export function tunnelPotential(x,y,z) {
  if(!nearTunnels(x,y,z))return 0;
  let field=0;
  for(const [cx,cy,cz,r]of TUNNEL_NODES){
    const distance2=(x-cx)**2+(y-cy)**2+(z-cz)**2;
    field+=(r*r/Math.max(.1,distance2))**2;
  }
  return Math.pow(field,.25);
}
export function makeMaze(width = 9, height = 7, seed = 1884, center = CAVES[2].center) {
  seed=(seed+Math.imul(CYCLE,7919))>>>0;
  const cell = 8.5, rng = random(seed);
  const passages = Array.from({ length: width * height }, () => new Set());
  const stack = [0], seen = new Set(stack);
  while (stack.length) {
    const i = stack.at(-1), x = i % width, z = Math.floor(i / width);
    const choices = [[x-1,z],[x+1,z],[x,z-1],[x,z+1]]
      .filter(([a,b]) => a >= 0 && a < width && b >= 0 && b < height && !seen.has(a + b * width));
    if (!choices.length) { stack.pop(); continue; }
    const [a,b] = choices[Math.floor(rng() * choices.length)], next = a + b * width;
    passages[i].add(next); passages[next].add(i); seen.add(next); stack.push(next);
  }
  const origin = [center[0] - width * cell / 2, center[2] - height * cell / 2];
  const walls = [];
  for (let z = 0; z < height; z++) for (let x = 0; x < width; x++) {
    const i = x + z * width, cx = origin[0] + (x + .5) * cell, cz = origin[1] + (z + .5) * cell;
    if (z === 0) walls.push([cx, cz - cell / 2, cell + 2.8, 2.8]);
    if (x === 0 && z !== 0) walls.push([cx - cell / 2, cz, 2.8, cell + 2.8]);
    if (x === width - 1 ? z !== height - 1 : !passages[i].has(i + 1)) walls.push([cx + cell / 2, cz, 2.8, cell + 2.8]);
    if (z === height - 1 || !passages[i].has(i + width)) walls.push([cx, cz + cell / 2, cell + 2.8, 2.8]);
  }
  const point = i => [origin[0] + (i % width + .5) * cell, center[1], origin[1] + (Math.floor(i / width) + .5) * cell];
  return { width, height, cell, origin, center, passages, walls, point };
}
export const MAZE = makeMaze();
export const MAZES = [MAZE, makeMaze(5,5,9301,CAVES[4].center)];
export const PUZZLE_GATES = [
  { id: 'sluice', unlock: 'sluice-open', position: [-271, -82, -365.5], size: [2, 20, 14] },
  { id: 'temple-door', unlock: 'temple-open', position: [...CAVES[3].entrance], size: [18, 30, 2] },
];
function ellipsoid(x, y, z, center, radii) {
  const dx=(x-center[0])/radii[0],dy=(y-center[1])/radii[1],dz=(z-center[2])/radii[2];
  return (1-Math.sqrt(dx*dx+dy*dy+dz*dz))*Math.min(radii[0],radii[1],radii[2]);
}
function capsule(x, y, z, a, b, r) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  return r - Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy, z - a[2] - t * dz);
}
function cathedralOutcrop(x,y,z,c,body) {
  const dx=x-c.center[0],dz=z-c.center[2],height=y-c.center[1];
  const u=dx*.86+dz*.51,v=dz*.86-dx*.51;
  const phase=((height+u*.16-v*.09)%6+6)%6;
  const bedding=(smooth(0,.9,phase)-smooth(2,6,phase))*2.2-.65;
  // Meter-scale bedding and intersecting V joints survive the two-meter terrain grid.
  const joints=Math.max(
    Math.max(0,1-Math.abs(u+v*.19-10)/4.2),
    Math.max(0,1-Math.abs(u-v*.13+13)/3.6)*.85,
    Math.max(0,1-Math.abs(v+u*.27-8)/4.8)*.8,
  );
  const shoulder=Math.max(0,1-Math.abs(u+7)/13)*Math.max(0,1-Math.abs(v+12)/23)*3.8;
  const facets=Math.min(
    32-u*.84-v*.34-(height-8)*.32,
    31+u*.73-v*.38-(height-8)*.22,
    35+u*.22+v*.9-(height-8)*.38,
    34-u*.14-v*.94-(height-8)*.26,
  );
  const crest=Math.min(35+u*.15-v*.09,35-u*.25+v*.06,37+u*.05+v*.3)-height;
  const weathered=Math.min(body+shoulder+bedding-joints*4.8,facets+bedding*.6,crest-joints*3+bedding*.35);
  // Preserve a continuous shell around the original chamber; all openings are carved afterwards.
  const shell=ellipsoidValue(x,y,z,c.field.shell);
  return Math.max(shell,lerp(body,weathered,smooth(-22,-7,height)));
}
// Positive is solid. This same field drives both mesh extraction and swimming collision.
function unweatheredDensity(x, y, z, floor = floorHeight(x, z), column=null) {
  if(column?.plain)return floor-y;
  if(column?.basePlain)return mountainDensity(x,y,z,floor-y,column.mountains);
  let d = floor - y, cavity = -Infinity;
  const caves=column?.caves||CAVES;
  for (let ci=0;ci<caves.length;ci++) {
    const c=caves[ci],f=c.field;
    if (x<c.bounds[0]||x>c.bounds[1]||z<c.bounds[2]||z>c.bounds[3]) continue;
    if(c.system&&(y<c.system.densityY[0]||y>c.system.densityY[1]))continue;
    // Blend the rock mass into the lakebed instead of leaving a sharp CSG crease.
    const warp=(noise(x*.06+y*.025,z*.06)-.5)*1.6;
    let body = ellipsoidValue(x+warp,y,z-warp*.7,f.body);
    if(c.system){
      for(const room of f.rooms)body=ellipsoidValue(x,y,z,room.outer,body);
      // The entrance capsule opens through the cliff; wrapping its outer end would cap the mouth.
      for(let i=1;i<f.segments.length;i++)body=segmentValue(x,y,z,f.segments[i].outer,body);
    }
    if(c.id==='cathedral')body=cathedralOutcrop(x,y,z,c,body);
    const blend = Math.max(3.2 - Math.abs(d - body), 0) / 3.2;
    d = Math.max(d, body) + blend * blend * .8;
    let carve = ellipsoidValue(x+warp*.45,y+warp*.2,z-warp*.35,f.inner);
    carve=segmentValue(x,y,z,f.entrance,carve);
    if(c.system){
      for(const room of f.rooms)carve=ellipsoidValue(x,y,z,room.inner,carve);
      for(const segment of f.segments)carve=segmentValue(x,y,z,segment.inner,carve);
    }
    if (c.skylight) carve=segmentValue(x,y,z,f.skylight,carve);
    cavity = Math.max(cavity, carve);
    d = Math.min(d, -carve);
  }
  const chamber=SLUICE_CHAMBER;
  if(x>chamber.center[0]-chamber.radius[0]&&x<chamber.corridor[1][0]+chamber.tunnel&&Math.abs(z-chamber.center[2])<chamber.radius[2]){
    const carve=Math.max(ellipsoid(x,y,z,chamber.center,chamber.radius),capsule(x,y,z,...chamber.corridor,chamber.tunnel));
    d=Math.min(d,-carve);
  }
  if (nearEye(x, z)) {
    const p = eyeProfile(x, z);
    d = Math.max(d, p.top - y);
    const wallRelief=Math.sin(y*1.7+Math.atan2(z-AZURE_EYE.center[2],x-AZURE_EYE.center[0])*7)*.14+(noise(x*.7+y*.8,z*.7)-.5)*.22;
    d = Math.min(d, Math.max(p.radius - p.shaft+wallRelief, p.bottom - y));
    d = Math.min(d, -capsule(x, y, AZURE_EYE.center[2] + (z - AZURE_EYE.center[2]) * .78, ...AZURE_EYE.arch, 4.8));
  } else if (x > AZURE_EYE.center[0] && x < AZURE_EYE.arch[1][0] + 8 && Math.abs(z - AZURE_EYE.center[2]) < 8) {
    d = Math.min(d, -capsule(x, y, AZURE_EYE.center[2] + (z - AZURE_EYE.center[2]) * .78, ...AZURE_EYE.arch, 4.8));
  }
  if (nearTunnels(x,y,z)) {
    const potential = tunnelPotential(x,y,z);
    d = Math.max(d, (potential * 1.65 - 1) * 12);
    d = Math.min(d, -(potential - 1) * 8);
  }
  d = Math.min(d, -cavity);
  for (const maze of MAZES) if (Math.abs(x-maze.center[0]) < maze.width*maze.cell/2+3 && Math.abs(z-maze.center[2]) < maze.height*maze.cell/2+3 && Math.abs(y-maze.center[1])<42) {
    for (const [cx,cz,w,h] of maze.walls) {
      d = Math.max(d, Math.min(w/2 - Math.abs(x-cx), h/2 - Math.abs(z-cz), 42-Math.abs(y-maze.center[1])));
    }
  }
  return mountainDensity(x,y,z,d,column?.mountains);
}
export function rockGradientBound(x,z){
  const h=.75;
  const dx=(floorHeight(x+h,z)-floorHeight(x-h,z))/(2*h);
  const dz=(floorHeight(x,z+h)-floorHeight(x,z-h))/(2*h);
  return Math.max(2,(Math.abs(dx)+Math.abs(dz)+2)*1.25);
}
export function densityColumn(x,z){
  const h=.75,floor=floorHeight(x,z);
  const left=floorHeight(x-h,z),right=floorHeight(x+h,z),back=floorHeight(x,z-h),front=floorHeight(x,z+h);
  const gx=(right-left)/(2*h),gz=(front-back)/(2*h);
  const gradient=[gx,-1,gz,Math.sqrt(gx*gx+1+gz*gz)];
  const gradientBound=Math.max(2,(Math.abs(gx)+Math.abs(gz)+2)*1.25);
  const caves=CAVES.filter(c=>x>=c.bounds[0]-12&&x<=c.bounds[1]+12&&z>=c.bounds[2]-12&&z<=c.bounds[3]+12);
  const eye=nearEye(x,z,12)||(x>AZURE_EYE.center[0]-12&&x<AZURE_EYE.arch[1][0]+20&&Math.abs(z-AZURE_EYE.center[2])<20);
  const tunnels=x>TUNNEL_BOUNDS[0][0]-12&&x<TUNNEL_BOUNDS[0][1]+12&&z>TUNNEL_BOUNDS[2][0]-12&&z<TUNNEL_BOUNDS[2][1]+12;
  const sluice=x>-317&&x<-235&&Math.abs(z-SLUICE_CHAMBER.center[2])<30;
  const mountains=mountainColumn(x,z,12);
  const basePlain=!caves.length&&!eye&&!tunnels&&!sluice;
  const column={floor,gradient,gradientBound,caves,mountains,basePlain,plain:basePlain&&!mountains.length};
  let heights=null;
  function height(a,c){
    if(a===x){
      if(c===z)return floor;
      if(c===z-h)return back;
      if(c===z+h)return front;
    }else if(c===z){
      if(a===x-h)return left;
      if(a===x+h)return right;
    }
    if(!heights)heights=new Map();
    const key=`${a},${c}`;
    if(heights.has(key))return heights.get(key);
    if(heights.size>=64)heights.clear();
    const value=floorHeight(a,c);heights.set(key,value);return value;
  }
  column.sample=(a,b,c)=>unweatheredDensity(a,b,c,height(a,c),column);
  return column;
}
// Exact floating-point keys reuse body-shell probes without moving any collision surface.
const RUNTIME_COLUMNS=2048,runtimeColumns=new Map(),runtimeSlots=new Array(RUNTIME_COLUMNS);
let runtimeCursor=0;
function runtimeColumn(x,z){
  let row=runtimeColumns.get(x);
  const cached=row?.get(z);
  if(cached)return cached;
  const previous=runtimeSlots[runtimeCursor];
  if(previous){
    const oldRow=runtimeColumns.get(previous.x);
    oldRow.delete(previous.z);
    if(!oldRow.size)runtimeColumns.delete(previous.x);
  }
  const column=densityColumn(x,z);
  column.x=x;column.z=z;
  column.supports=SUPPORT_BOXES.filter(b=>Math.abs(x-b.position[0])<=b.size[0]/2+2&&Math.abs(z-b.position[2])<=b.size[2]/2+2);
  row=runtimeColumns.get(x);
  if(!row){row=new Map();runtimeColumns.set(x,row);}
  row.set(z,column);runtimeSlots[runtimeCursor]=column;
  runtimeCursor=(runtimeCursor+1)%RUNTIME_COLUMNS;
  return column;
}
export function density(x,y,z,floor,gradientBound,column=null){
  if(floor===undefined&&gradientBound===undefined&&!column){
    column=runtimeColumn(x,z);floor=column.floor;gradientBound=column.gradientBound;
  }
  const fixedFloor=floor!==undefined&&gradientBound===undefined;
  const value=unweatheredDensity(x,y,z,floor,column);
  if(gradientBound===undefined){
    if(fixedFloor)gradientBound=2;
    else gradientBound=rockGradientBound(x,z);
  }
  if(Math.abs(value)>=6*gradientBound)return value;
  // This outcrop already has dedicated meter-scale erosion and bedding shelves.
  const cathedral=CAVES[0];
  if(x>cathedral.bounds[0]&&x<cathedral.bounds[1]&&z>cathedral.bounds[2]&&z<cathedral.bounds[3]&&y>cathedral.center[1]+7)return value;
  // Keep the Eye's narrow mainland footbridge connected while its surrounding cliffs weather.
  if(z>96&&z<148&&x>-253&&x<-207&&eyeShelf(x,z).weight>.05&&y>-4)return value;
  if(MAZES.some(m=>Math.abs(x-m.center[0])<m.width*m.cell/2+5&&Math.abs(z-m.center[2])<m.height*m.cell/2+5&&Math.abs(y-m.center[1])<44))return value;
  if(x>-310&&x<-249&&Math.abs(z-SLUICE_CHAMBER.center[2])<16&&Math.abs(y-SLUICE_CHAMBER.center[1])<18)return value;
  // A fifth argument identifies terrain's prefetched local floor, not a spatially constant override.
  return weatherRockDensity(x,y,z,value,column?column.sample:fixedFloor?(a,b,c)=>unweatheredDensity(a,b,c,floor):unweatheredDensity,gradientBound,column?.plain?column.gradient:undefined);
}
export const FIELD_STATION = {
  deckY:2.6,porchY:6.6,stairX:13,stairStart:155.1,stairRun:.48,stairCount:12,
};
export const STATION_STEPS=Array.from({length:13},(_,i)=>({
  position:[13,2.6+i/3-.1,155.1+i*.48],size:[4.5,.2,.56],
}));
const templeHeights=[];
for(let x=LANDMARKS.greek[0]-22;x<=LANDMARKS.greek[0]+22;x+=4)for(let z=LANDMARKS.greek[1]-24;z<=LANDMARKS.greek[1]+24;z+=4)templeHeights.push(floorHeight(x,z));
export const SANCTUARY={
  center:LANDMARKS.greek,floorY:Math.ceil(Math.max(...templeHeights))+3,
  bottomY:Math.floor(Math.min(...templeHeights))-.5,
};
export const SANCTUARY_STEPS=Array.from({length:4},(_,i)=>({
  position:[SANCTUARY.center[0],SANCTUARY.floorY-2.15+i*.6,SANCTUARY.center[1]],size:[44-i*2,.7,48-i*2],
}));
export const PLANE={name:'The Wayfarer',position:[118,floorHeight(118,45)+1.85,45],yaw:.45};
export function planePoint(x,y,z){
  return [PLANE.position[0]+x*Math.cos(PLANE.yaw)+z*Math.sin(PLANE.yaw),PLANE.position[1]+y,PLANE.position[2]-x*Math.sin(PLANE.yaw)+z*Math.cos(PLANE.yaw)];
}
export const SUPPORT_BOXES=[
  {position:[0,2.425,139.5],size:[9,.35,32]},
  {position:[0,2.4,153],size:[17,.4,8]},
  {position:[9,2.4,154.6],size:[13,.4,4]},
  {position:[13,6.45,162.6],size:[14,.3,3.5]},
  {position:[13,6.45,169],size:[12,.3,10]},
  ...STATION_STEPS,...SANCTUARY_STEPS,
  {position:[SANCTUARY.center[0],(SANCTUARY.bottomY+SANCTUARY.floorY-2.5)/2,SANCTUARY.center[1]],size:[44,SANCTUARY.floorY-2.5-SANCTUARY.bottomY,48]},
];
export function solidDensity(x,y,z){
  const column=runtimeColumn(x,z);
  const cached=column.solids;
  if(cached)for(let i=0;i<cached.length;i+=2)if(cached[i]===y)return cached[i+1];
  let d=density(x,y,z,column.floor,column.gradientBound,column);
  for(const b of column.supports){
    d=Math.max(d,Math.min(b.size[0]/2-Math.abs(x-b.position[0]),b.size[1]/2-Math.abs(y-b.position[1]),b.size[2]/2-Math.abs(z-b.position[2])));
  }
  if(!cached)column.solids=[y,d];
  else{
    if(cached.length>=16)cached.splice(0,2);
    cached.push(y,d);
  }
  return d;
}
export function walkingFloor(x,z,startY){
  // The current eye height distinguishes a sealed gallery from the mountain surface above it.
  if(startY!==undefined&&mountainCaveAt(x,startY,z)){
    const floor=supportBelow(x,z,startY);
    if(floor!==null)return floor;
  }
  let y=floorHeight(x,z);
  for(const b of SUPPORT_BOXES)if(Math.abs(x-b.position[0])<=b.size[0]/2&&Math.abs(z-b.position[2])<=b.size[2]/2)y=Math.max(y,b.position[1]+b.size[1]/2);
  return y;
}
export function supportBelow(x,z,startY){
  let air=startY;
  for(let i=0;i<35&&solidDensity(x,air,z)>=0;i++)air++;
  if(solidDensity(x,air,z)>=0)return null;
  for(let y=air-.5;y>=WORLD_BOTTOM;y-=.5){
    if(solidDensity(x,y,z)>=0){
      let a=y,b=y+.5;
      for(let i=0;i<12;i++){const m=(a+b)/2;if(solidDensity(x,m,z)>=0)a=m;else b=m;}
      return(a+b)/2;
    }
  }
  return null;
}
export function groundedPosition(x,z,startY,lift=1.4){
  const ground=supportBelow(x,z,startY);
  return ground===null?null:[x,ground+lift,z];
}
export function standingStoneLayout(){
  const rng=random(774),uprights=[],lintels=[];
  for(let pair=0;pair<6;pair++){
    const angle=pair/6*Math.PI*2;
    const bases=[-.19,.19].map(offset=>{
      const a=angle+offset,x=LANDMARKS.stone[0]+Math.cos(a)*18,z=LANDMARKS.stone[1]+Math.sin(a)*18;
      let ground=Infinity;
      for(const dx of[-2,0,2])for(const dz of[-2,0,2])ground=Math.min(ground,floorHeight(x+dx,z+dz));
      return{x,z,ground};
    });
    const top=Math.max(...bases.map(b=>b.ground))+11.5+rng()*1.5;
    for(const b of bases){const h=top-b.ground+.2;uprights.push({position:[b.x,b.ground-.2+h/2,b.z],size:[3.5,h,3.1],yaw:-angle,top,ground:b.ground});}
    const dx=bases[1].x-bases[0].x,dz=bases[1].z-bases[0].z;
    lintels.push({position:[(bases[0].x+bases[1].x)/2,top+1.05,(bases[0].z+bases[1].z)/2],size:[Math.hypot(dx,dz)+4,2.2,3.7],yaw:-Math.atan2(dz,dx),supports:[pair*2,pair*2+1]});
  }
  return{uprights,lintels};
}
export const REGIONS = [
  { id: 'shallows', name: 'Sunwash Shallows', short: 'The shallows', depth: '0 - 18 m', color: '#b8d7a2', number: '01', gear: null, target: [0, -7, 95], description: 'Warm light. Familiar waters. Your first discoveries.', fog: '#287f75', murk: .012 },
  { id: 'kelp', name: 'The Kelp Wilds', short: 'Kelp wilds', depth: '18 - 35 m', color: '#bdd16f', number: '02', gear: 'fins', target: [-25, -23, 10], description: 'An emerald forest moving with the current.', fog: '#276957', murk: .019 },
  { id: 'cathedral', name: 'The Cathedral', short: 'Sunlit caves', depth: '22 - 38 m', color: '#e5c992', number: '03', gear: 'rebreather', target: [-94, -22, -9], description: 'A break in the stone. A cathedral made of light.', fog: '#337e7b', murk: .013 },
  { id: 'hollow', name: 'Lightless Hollow', short: 'Lightless hollow', depth: '35 - 58 m', color: '#b7a3d8', number: '04', gear: 'lamp', target: [92, -42, -66], description: 'Beyond the reach of daylight, life makes its own.', fog: '#162e48', murk: .028 },
  { id: 'abyss', name: 'The Sunken Archive', short: 'Sunken archive', depth: '50 - 70 m', color: '#82c6d6', number: '05', gear: 'suit', target: [0, -54, -122], description: 'At the bottom of the lake, a story waits to surface.', fog: '#13364b', murk: .024 },
  { id: 'stone', name: 'The First Circle', short: 'Prehistoric circle', depth: '22 - 35 m', color: '#cfb99a', number: '06', gear: 'fins', target: [LANDMARKS.stone[0],-26,LANDMARKS.stone[1]], bounds: [44,20,40], description: 'Upright stones mark a western valley older than the lake. A sun-disc waits among them.', fog: '#397c70', murk: .014 },
  { id: 'greek', name: 'The Marble Sanctuary', short: 'Greek sanctuary', depth: '58 - 84 m', color: '#e9d7ae', number: '07', gear: 'rebreather', target: [SANCTUARY.center[0],SANCTUARY.floorY+5,SANCTUARY.center[1]], bounds: [42,24,34], description: 'Fluted columns, a flooded temple and a socket shaped like the sun.', fog: '#316d7a', murk: .013 },
  { id: 'thermal', name: 'Ember Rift', short: 'Hydrothermal vents', depth: '88 - 124 m', color: '#efac72', number: '08', gear: 'suit', hazard: 'heat', target: [LANDMARKS.thermal[0],-109,LANDMARKS.thermal[1]], bounds: [58,30,52], description: 'Black smokers boil in the remote eastern rift. Expedition tanks and heat protection recommended.', fog: '#576248', murk: .027 },
  { id: 'frozen', name: 'Frostmere Basin', short: 'Freezing basin', depth: '55 - 82 m', color: '#a5dfea', number: '09', gear: 'rebreather', hazard: 'cold', target: [LANDMARKS.frozen[0],-69,LANDMARKS.frozen[1]], bounds: [55,29,52], description: 'A freezing spring has grown blue crystals around a lost survey cache in the western arm.', fog: '#427a91', murk: .018 },
  { id: 'radiation', name: 'The Silent Works', short: 'Radioactive works', depth: '46 - 74 m', color: '#c4df78', number: '10', gear: 'rebreather', hazard: 'radiation', target: [LANDMARKS.radiation[0],-59,LANDMARKS.radiation[1]], bounds: [53,27,50], description: 'An industrial ruin in the eastern inlet. Repair the survey beacon; do not linger unshielded.', fog: '#44724d', murk: .033 },
  { id: 'maze', name: 'The Drowned Labyrinth', short: 'Stone labyrinth', depth: '60 - 112 m', color: '#c5b498', number: '11', gear: 'lamp', target: MAZE.point(0), description: 'Enter from the Underlake. Follow the branching maze to the sealed sluice; its only crank socket is inside.', fog: '#263c4b', murk: .022 },
  { id: 'caverns', name: 'The Underlake', short: 'Great cave system', depth: '78 - 140 m', color: '#a899cf', number: '12', gear: 'suit', target: [...CAVES[3].center], description: 'Vast northern chambers and flowing stone tunnels. The last expedition log is here.', fog: '#1e354f', murk: .019 },
  { id: 'vault', name: 'The Spiral Vault', short: 'Second stone maze', depth: '87 - 139 m', color: '#b7c9a8', number: '13', gear: 'suit', target: MAZES[1].point(0), description: 'A second branching maze beyond the great cavern. Every turn belongs to the same lake.', fog: '#2c4850', murk: .020 },
];
const OPEN_WATER={id:'open-water',name:'Open-water passage',description:'Broad channels link the distant basins. Watch your depth and gas reserve.',depth:'18 - 145 m',number:'--',gear:'fins',color:'#82b8bd',fog:'#25566a',murk:.019};
export const EQUIPMENT = [
  { id: 'fins', name: 'Current fins', cost: 3, symbol: '&#8779;', description: 'Swim against the kelp current. Unlock the Kelp Wilds.' },
  { id: 'rebreather', name: 'Deep-water rebreather', cost: 5, symbol: '&#9678;', description: 'Double your air supply. Explore the sunlit Cathedral.' },
  { id: 'lamp', name: 'Cave lamp', cost: 7, symbol: '&#9788;', description: 'A powerful dive light. Enter the Lightless Hollow.' },
  { id: 'suit', name: 'Abyssal exosuit', cost: 9, requires:['lamp','deep-suit'],maxDepth:145,color:'#d7b85b',symbol: '&#9671;', description: 'A 145 m pressure-rated exosuit. Reach the rift, Underlake and deepest vault.' },
];
export const DIVING_SUITS=[
  {id:'survey-suit',name:'Reef survey suit',cost:4,requires:['fins'],maxDepth:35,color:'#67b7b0',symbol:'&#9671;',description:'A teal 35 m wetsuit. Explore the kelp, standing stones and plane wreck.'},
  {id:'deep-suit',name:'Reinforced deep suit',cost:8,requires:['survey-suit','rebreather'],maxDepth:85,color:'#7799cb',symbol:'&#9671;',description:'A blue 85 m drysuit. Reach the remote sanctuary, freezing basin and works.'},
];
export const PROTECTION = [
  { id: 'heat', name: 'Heat protection suit', cost: 12, requires: ['suit'], symbol: '&#9832;', description: 'Insulates against the boiling water of Ember Rift.' },
  { id: 'cold', name: 'Thermal cold liner', cost: 12, requires: ['rebreather'], symbol: '&#10052;', description: 'Prevents hypothermia in Frostmere Basin.' },
  { id: 'radiation', name: 'Radiation shielding', cost: 16, requires: ['rebreather'], symbol: '&#9762;', description: 'Seals your dive kit against the Silent Works contamination.' },
];
export const OXYGEN_TANKS=[
  {id:'tank-reef',name:'Reef 12 L tank',liters:12,cost:4,requires:['fins'],color:'#73c9bc',symbol:'&#9675;',description:'50% more breathing gas than the starter 8 L bottle. Longer reef surveys.'},
  {id:'tank-twin',name:'Twin 12 L tanks',liters:24,cost:9,requires:['tank-reef','rebreather'],color:'#8cb7dc',symbol:'&#9675;',description:'Three times the starter supply. Recommended for remote basins and the sanctuary.'},
  {id:'tank-expedition',name:'Expedition twin 18 L tanks',liters:36,cost:16,requires:['tank-twin','deep-suit'],color:'#d7b85b',symbol:'&#9675;',description:'4.5 times the starter supply. Extended reserves for the deep cave network.'},
];
export const MAGNET_SENSOR={id:'magnet-sensor',name:'Magnetic fragment sensor',cost:6,requires:['fins'],symbol:'&#8745;',description:'Automatically tracks the nearest missing mechanism fragment within 65 m underwater. Follow its bearing, signal strength and depth cue. Magnetic signals pass through rock: find a safe, unlocked route.'};
export const SHOP_EQUIPMENT=[EQUIPMENT[0],DIVING_SUITS[0],OXYGEN_TANKS[0],MAGNET_SENSOR,EQUIPMENT[1],DIVING_SUITS[1],OXYGEN_TANKS[1],EQUIPMENT[2],EQUIPMENT[3],OXYGEN_TANKS[2],...PROTECTION];
export function oxygenTank(owned){return [...OXYGEN_TANKS].reverse().find(t=>owned.includes(t.id))||{id:'starter-tank',name:'Shore 8 L tank',liters:8,color:'#d4a077'};}
export function oxygenUse(owned,depth,boosting,dt){
  if(depth<=.8)return 0;
  const pressure=clamp(1+Math.max(0,depth-10)/70,1,2.7);
  return Math.max(0,dt)*(boosting?1.35:.65)*pressure*(owned.includes('rebreather')?.5:1)*8/oxygenTank(owned).liters;
}
export function depthSuit(owned){
  return [EQUIPMENT[3],DIVING_SUITS[1],DIVING_SUITS[0]].find(s=>owned.includes(s.id))||{id:'starter',name:'Shoreline suit',maxDepth:18,color:'#d4a077'};
}
export function equipmentReady(gear, owned) {
  const required = gear.requires || EQUIPMENT.slice(0, EQUIPMENT.indexOf(gear)).map(g => g.id);
  return required.every(id => owned.includes(id));
}
export function regionAt(x, y, z) {
  const mountain=mountainCaveAt(x,y,z);
  if(mountain)return mountain.regionInfo;
  if (y > -2) return REGIONS[0];
  if(Math.hypot(...SLUICE_CHAMBER.center.map((v,i)=>([x,y,z][i]-v)/(SLUICE_CHAMBER.radius[i]+2)))<1.12)return REGIONS.find(r=>r.id==='maze');
  for (const c of CAVES) if (caveContains(c,x,y,z)) return REGIONS.find(r => r.id === (c.region||c.id));
  if(tunnelPotential(x,y,z)>1)return REGIONS.find(r=>r.id==='caverns');
  for (const r of REGIONS) if (r.bounds && Math.hypot(...r.target.map((v,i) => ([x,y,z][i] - v) / r.bounds[i])) < 1) return r;
  if (z < -90 && z > -185 && Math.abs(x)<110 && y < -38 || y < -51 && Math.abs(x)<135 && z > -185 && z < 20) return REGIONS[4];
  if(y<-18&&(Math.abs(x)>145||z<-185))return OPEN_WATER;
  if (y < -18 && z < 64) return REGIONS[1];
  return REGIONS[0];
}
export function canEnter(region, owned) {
  if(region.requiredSuit&&!owned.includes(region.requiredSuit)&&!owned.includes('suit')&&!(region.requiredSuit==='survey-suit'&&owned.includes('deep-suit')))return false;
  if (!region.gear) return true;
  const index = EQUIPMENT.findIndex(e => e.id === region.gear);
  return EQUIPMENT.slice(0, index + 1).every(e => owned.includes(e.id));
}
export function lightAt(x, y, z, daylight) {
  const c = caveAt(x,y,z);
  const sealed=x<-250&&Math.abs(z-SLUICE_CHAMBER.center[2])<14&&Math.abs(y-SLUICE_CHAMBER.center[1])<14;
  const cave = c ? (c.skylight ? .48 : .035) : sealed||tunnelPotential(x,y,z)>1 ? .035 : 1;
  return .025 + daylight * Math.exp(-Math.max(0, -y) * .028) * cave;
}
export function makeRelics() {
  const rng = random(876+Math.imul(CYCLE,1013));
  const relics = [];
  for (let region = 0; region < REGIONS.length; region++) {
    const r = REGIONS[region], count = region === 0 ? 12 : 10;
    for (let i = 0; i < count; i++) {
      const angle = i / count * Math.PI * 2, radius = 5 + rng() * (region === 0 ? 24 : 12);
      const x = r.target[0] + Math.cos(angle) * radius, z = r.target[2] + Math.sin(angle) * radius;
      let y = floorHeight(x, z) + 2;
      if (region === 0) y = Math.max(y, -14);
      if (region === 2 || region === 3 || region >= 5) y = r.target[1] - 2 + rng() * 4;
      // Keep collectibles inside navigable water and within their intended equipment gate.
      if (density(x, y, z) > -1 || regionAt(x, y, z).id !== r.id) {
        let position = [r.target[0] + Math.cos(angle) * 4, r.target[1] + i * .12, r.target[2] + Math.sin(angle) * 4];
        if (region >= 5) {
          const maze = r.id === 'maze' ? MAZE : r.id === 'vault' ? MAZES[1] : null;
          position = maze ? maze.point(Math.floor(i*(maze.width*maze.height-1)/count)) : [r.target[0]+Math.cos(angle)*1.5,r.target[1],r.target[2]+Math.sin(angle)*1.5];
        }
        relics.push({ id: `${r.id}-${i}`, region: r.id, position, value: region < 5 ? region + 1 : 3 });
      } else relics.push({ id: `${r.id}-${i}`, region: r.id, position: [x, y, z], value: region < 5 ? region + 1 : 3 });
      const relic=relics.at(-1);
      const maze=r.id==='maze'?MAZES[0]:r.id==='vault'?MAZES[1]:null;
      if(maze)relic.position=maze.point(Math.floor(i*(maze.width*maze.height-1)/10));
      if(r.id==='stone'||r.id==='thermal'){
        const distance=r.id==='stone'?10.5:12;
        relic.position=[r.target[0]+Math.cos(angle)*distance,r.target[1],r.target[2]+Math.sin(angle)*distance];
      }
      if(r.id==='greek')relic.position=[SANCTUARY.center[0]+(i%5-2)*5.5,SANCTUARY.floorY+1.4,SANCTUARY.center[1]+(i<5?-7:7)];
      else{
        let p=groundedPosition(relic.position[0],relic.position[2],r.target[1]+3);
        if(r.id==='shallows'&&p&&p[1]<-17.5)p=groundedPosition(relic.position[0],relic.position[2]+28,-3);
        if(p&&regionAt(...p).id===r.id)relic.position=p;
      }
      Object.assign(relic,relicIdentity(r.id,i));
    }
  }
  return relics;
}
export function purchase(state, id) {
  const gear = SHOP_EQUIPMENT.find(g => g.id === id);
  if (!gear || state.owned.includes(id)) return false;
  if (!equipmentReady(gear, state.owned) || state.credits < gear.cost) return false;
  state.credits -= gear.cost; state.owned.push(id);
  return true;
}
export function swimStep(position, delta, owned, unlocks = []) {
  const result = [...position];
  // Axis-separated collision produces wall sliding; substeps prevent tunneling through roofs.
  const steps = Math.max(1, Math.ceil(Math.hypot(...delta) / .45));
  for (let s = 0; s < steps; s++) for (let axis = 0; axis < 3; axis++) {
    const candidate = [...result]; candidate[axis] += delta[axis] / steps;
    if (Math.abs(candidate[0]) > WORLD_LIMIT || Math.abs(candidate[2]) > WORLD_LIMIT || candidate[1] > 65 || candidate[1] < WORLD_BOTTOM+2) continue;
    if(candidate[1]<-depthSuit(owned).maxDepth&&candidate[1]<result[1])continue;
    if (PUZZLE_GATES.some(g => !unlocks.includes(g.unlock) && candidate.every((v,i) => Math.abs(v-g.position[i]) < g.size[i]/2 + .8))) continue;
    if (solidDensity(...candidate) < -.8 && canEnter(regionAt(...candidate), owned)) result[axis] = candidate[axis];
  }
  return result;
}
