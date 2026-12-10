import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AZURE_EYE, CAVES, MAZES, TUNNEL_NODES, REGIONS, REGION_BASINS, WORLD_LIMIT, EQUIPMENT, PROTECTION, PUZZLE_GATES, density, solidDensity, floorHeight, regionAt, swimStep, purchase, lightAt, SANCTUARY, makeRelics } from '../src/world-data.js';
import { CHESTS, HOTSPOTS, MISSIONS, STORY, newExpeditionState, updateMissions, missionPoints, makeMechanismParts, openChest, useItem, collectPart, completeMechanisms, migrateFragments, hazardDamage, interactionReachable } from '../src/expedition.js';
import { MECHANISMS } from '../src/relic-data.js';

const owned=[...EQUIPMENT,...PROTECTION].map(e=>e.id),unlocks=PUZZLE_GATES.map(g=>g.unlock);
const fresh=()=>({credits:0,owned:[],collected:[],...newExpeditionState()});
function traverse(a,b,flags=unlocks){
  const end=swimStep(a,b.map((v,i)=>v-a[i]),owned,flags);
  assert.ok(Math.hypot(...end.map((v,i)=>v-b[i]))<.01,`${a} -> ${b} stopped at ${end}`);
}
test('Azure Eye has a sky-open shaft, solid limestone rim and continuous submerged arch',()=>{
  const [x,,z]=AZURE_EYE.center;
  for(let y=-26;y<25;y++)assert.ok(density(x,y,z)<-.8,`shaft at ${y}`);
  assert.ok(floorHeight(x+18,z)>3);assert.ok(density(x+18,0,z)>0);
  assert.ok(density(x+20,-3,z)>0,'rock ceiling above the arch');
  traverse([x,-2,z],[x,-11,z]);traverse(...AZURE_EYE.arch);
  const free=swimStep(AZURE_EYE.arch[0],AZURE_EYE.arch[1].map((v,i)=>v-AZURE_EYE.arch[0][i]),[]);
  assert.ok(Math.abs(free[0]-AZURE_EYE.arch[1][0])<.01,'starter divers can use the arch');
});
test('both generated mazes are branching trees with physically swimmable solutions',()=>{
  for(const maze of MAZES){
    const count=maze.width*maze.height;
    assert.equal(maze.passages.reduce((n,p)=>n+p.size,0),2*(count-1));
    const queue=[0],parents=new Map([[0,null]]);
    for(let i=0;i<queue.length;i++)for(const next of maze.passages[queue[i]])if(!parents.has(next)){parents.set(next,queue[i]);queue.push(next);}
    assert.equal(parents.size,count);
    const route=[];for(let i=count-1;i!==null;i=parents.get(i))route.unshift(i);
    assert.ok(route.length>maze.width+maze.height-1,'the solution must require detours');
    for(let i=1;i<route.length;i++)traverse(maze.point(route[i-1]),maze.point(route[i]));
    for(const [x,z]of maze.walls)assert.ok(density(x,maze.center[1],z)>0,'walls must be real colliders');
    const above=swimStep(maze.point(0),[0,90,0],owned,unlocks);
    assert.ok(above[1]<-10,'the maze cannot be bypassed over its roof');
  }
});
test('metaball tunnels connect the large cavern and both maze approaches',()=>{
  const approach=CAVES.find(c=>c.id==='caverns');
  traverse([approach.entrance[0],-3,approach.entrance[2]],approach.entrance);
  traverse(approach.entrance,approach.exit);
  for(let i=1;i<TUNNEL_NODES.length;i++)traverse(TUNNEL_NODES[i-1].slice(0,3),TUNNEL_NODES[i].slice(0,3));
  traverse(MAZES[0].point(62),TUNNEL_NODES[0].slice(0,3));
  traverse(TUNNEL_NODES.at(-1).slice(0,3),CAVES.find(c=>c.id==='vault').exit);
  const p=TUNNEL_NODES[5].slice(0,3);
  assert.equal(regionAt(...p).id,'caverns');
  const tunnelDaylight=lightAt(...p,1)-lightAt(...p,0),openDaylight=lightAt(0,p[1],50,1)-lightAt(0,p[1],50,0);
  assert.ok(tunnelDaylight<openDaylight*.05,'sealed tunnels do not receive open-water sunlight');
});
test('expanded open-water regions can be entered continuously from surface water',()=>{
  for(const r of REGIONS.filter(r=>r.bounds)){
    assert.equal(regionAt(...r.target).id,r.id);
    traverse([r.target[0],-3,r.target[2]],r.target);
  }
  for(const r of REGIONS)assert.ok(density(...r.target)<-.8,`${r.id} preview must be navigable`);
});
test('sloping channels connect the inner lake to every remote basin underwater',()=>{
  for(const basin of REGION_BASINS){
    const [x,z,depth]=basin.from;
    traverse([x,depth+8,z],[basin.center[0],basin.depth+8,basin.center[1]]);
  }
});
test('the irregular lake closes into dry shoreline before the terrain boundary',()=>{
  for(let t=-WORLD_LIMIT;t<=WORLD_LIMIT;t+=12)for(const p of[[t,WORLD_LIMIT],[t,-WORLD_LIMIT],[WORLD_LIMIT,t],[-WORLD_LIMIT,t]])assert.ok(floorHeight(...p)>0,`open lake edge at ${p}`);
});
test('85 m equipment reaches the remote sanctuary and protected basins without an abyssal suit',()=>{
  const gear=[...owned.filter(id=>id!=='suit'),'survey-suit','deep-suit'];
  for(const id of['greek','frozen','radiation']){
    const r=REGIONS.find(r=>r.id===id),start=[r.target[0],-3,r.target[2]];
    const end=swimStep(start,r.target.map((v,i)=>v-start[i]),gear,unlocks);
    assert.ok(Math.hypot(...end.map((v,i)=>v-r.target[i]))<.01,`${id} approach stopped at ${end}`);
  }
});
test('treasure and mechanisms are placed in accessible water, not embedded in terrain',()=>{
  for(const o of [...CHESTS,...HOTSPOTS,...makeMechanismParts()])assert.ok(solidDensity(...o.position)<-.8,`${o.id}: ${o.position}`);
});
test('SCUMM-style use requires finding the right object and reaching its target',()=>{
  const s=fresh(),wheel=HOTSPOTS[0];
  assert.equal(useItem(s,'crank',wheel.id,wheel.position).ok,false);
  assert.equal(openChest(s,'starter').ok,true);assert.ok(s.inventory.includes('crank'));
  const credits=s.credits;assert.equal(openChest(s,'starter').ok,false);assert.equal(s.credits,credits);
  assert.equal(useItem(s,'crank','temple-socket',HOTSPOTS[1].position).ok,false);
  assert.equal(useItem(s,'crank',wheel.id,[0,-7,95]).ok,false);
  assert.equal(useItem(s,'crank',wheel.id,wheel.position).ok,true);
  assert.equal(useItem(s,'crank',wheel.id,wheel.position).ok,false);
  assert.equal(s.unlocks.filter(x=>x==='sluice-open').length,1);
  assert.equal(openChest(s,'temple').ok,false);
  openChest(s,'circle');
  assert.equal(useItem(s,'sun-disc','temple-socket',HOTSPOTS[1].position).ok,true);
  assert.equal(openChest(s,'temple').ok,true);assert.ok(s.inventory.includes('lens'));
});
test('puzzle gates open real routes, not just narrative flags',()=>{
  for(const gate of PUZZLE_GATES){
    const axis=gate.size[0]<gate.size[2]?0:2;
    const a=[...gate.position],b=[...a];a[axis]-=4;b[axis]+=4;
    const blocked=swimStep(a,b.map((v,i)=>v-a[i]),owned,[]);
    assert.ok(Math.abs(blocked[axis]-b[axis])>1,'closed gate blocks passage');
    traverse(a,b,[gate.unlock]);
  }
  const wall=MAZES[0].walls.find(w=>w[2]<w[3]);
  assert.equal(interactionReachable([wall[0]-2,-45,wall[1]],[wall[0]+2,-45,wall[1]],fresh()),false);
});
test('missions award points once, unlock narrative recordings and survive serialization',()=>{
  const s=fresh();s.collected=['shallows-0','shallows-1','shallows-2'];s.facts=['azure-eye','sturgeon'];
  for(const c of CHESTS){if(c.requires)s.unlocks.push(c.requires);openChest(s,c.id);}
  for(const h of HOTSPOTS)if(!s.unlocks.includes(h.unlock))useItem(s,h.item,h.id,h.position);
  const parts=makeMechanismParts();for(const c of parts)assert.equal(collectPart(s,c.id,parts).ok,true);
  const credits=s.credits;assert.equal(collectPart(s,parts[0].id,parts).ok,false);assert.equal(s.credits,credits);
  assert.equal(updateMissions(s).length,MISSIONS.length);
  assert.equal(updateMissions(s).length,0);
  assert.ok(missionPoints(s)>=STORY.at(-1).points);
  assert.equal(missionPoints(JSON.parse(JSON.stringify(s))),missionPoints(s));
});
test('ten unique fragments automatically restore a mechanism and reward it exactly once',()=>{
  const s=fresh(),parts=makeMechanismParts(),first=parts.slice(0,10),set=MECHANISMS[0];
  for(const p of first.slice(0,9))assert.equal(collectPart(s,p.id,parts).ok,true);
  assert.equal(s.credits,0);assert.deepEqual(s.mechanisms,[]);
  assert.equal(collectPart(s,first[0].id,parts).ok,false);
  assert.match(collectPart(s,first[9].id,parts).message,/automatically restored/);
  assert.equal(s.credits,set.credits);assert.deepEqual(s.mechanisms,[set.id]);assert.ok(s.inventory.includes(set.item));
  const restored=JSON.parse(JSON.stringify(s));
  assert.deepEqual(completeMechanisms(restored),[]);assert.equal(restored.credits,set.credits);
  assert.equal(collectPart(restored,'part-900',parts).ok,false);
});
test('old research-coin saves migrate to unique fragments without resetting their credits',()=>{
  const data={coins:['coin-0','coin-0',...Array.from({length:9},(_,i)=>`coin-${i+1}`),'coin-80','invalid'],credits:23};
  const s={...fresh(),credits:data.credits,parts:migrateFragments(data)};
  assert.equal(s.parts.length,10);
  assert.equal(completeMechanisms(s).length,1);assert.equal(s.credits,23+MECHANISMS[0].credits);
  const saved=JSON.parse(JSON.stringify(s));
  assert.deepEqual(migrateFragments(saved),s.parts);assert.deepEqual(completeMechanisms(saved),[]);
});
test('plane course computer is assembled from its own ten parts before its case can open',()=>{
  const s=fresh(),parts=makeMechanismParts(),console=HOTSPOTS.find(h=>h.id==='plane-console');
  assert.equal(openChest(s,'plane').ok,false);
  for(const part of parts.filter(p=>p.set==='course'))collectPart(s,part.id,parts);
  assert.ok(s.inventory.includes('course-computer'));
  assert.equal(useItem(s,'course-computer',console.id,console.position).ok,true);
  assert.equal(openChest(s,'plane').ok,true);
});
test('sanctuary fragments, reliquary and socket share the platform and reserved non-overlapping slots',()=>{
  const parts=makeMechanismParts().filter(p=>p.set==='lunar'&&p.position[0]>0),chest=CHESTS.find(c=>c.id==='temple'),socket=HOTSPOTS.find(h=>h.id==='temple-socket');
  for(const o of[...parts,chest,socket])assert.ok(Math.abs(o.position[1]-1.4-SANCTUARY.floorY)<.001,o.id);
  const objects=[...parts,chest,socket];
  for(let i=0;i<objects.length;i++)for(let j=i+1;j<objects.length;j++)assert.ok(Math.hypot(objects[i].position[0]-objects[j].position[0],objects[i].position[2]-objects[j].position[2])>3);
});
test('larger artifact models, mechanical fragments and chests have separate recovery footprints',()=>{
  const objects=[...makeRelics(),...makeMechanismParts(),...CHESTS];
  for(let i=0;i<objects.length;i++)for(let j=i+1;j<objects.length;j++){
    const a=objects[i],b=objects[j];
    if(Math.abs(a.position[1]-b.position[1])>=2)continue;
    assert.ok(Math.hypot(a.position[0]-b.position[0],a.position[2]-b.position[2])>=2.1,`${a.id} overlaps ${b.id}`);
  }
});
test('hazards drain health without matching protection; protection upgrades are independent',()=>{
  for(const r of REGIONS.filter(r=>r.hazard)){
    assert.ok(hazardDamage(r,[],2)>0);
    assert.equal(hazardDamage(r,[r.hazard],2),0);
    assert.ok(hazardDamage(r,['unrelated'],2)>0);
  }
  assert.equal(hazardDamage(REGIONS[0],[],2),0);
  const s={credits:100,owned:EQUIPMENT.map(e=>e.id)};
  assert.equal(purchase(s,'radiation'),true);assert.equal(purchase(s,'cold'),true);assert.equal(purchase(s,'heat'),true);
  assert.equal(purchase(s,'heat'),false);
});
