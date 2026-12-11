import { test } from 'node:test';
import assert from 'node:assert/strict';
import { random, density, CAVES, REGIONS, EQUIPMENT, SHOP_EQUIPMENT, OXYGEN_TANKS, PUZZLE_GATES, makeRelics, canEnter, purchase, swimStep, regionAt, lightAt, depthSuit, oxygenTank, oxygenUse, solidDensity, supportBelow, walkingFloor, STATION_STEPS, SANCTUARY, standingStoneLayout, PLANE, MAZES } from '../src/world-data.js';

test('seeded procedural content is reproducible',()=>{
  const a=random(18),b=random(18),c=random(19);
  const values=Array.from({length:20},()=>a());
  assert.deepEqual(values,Array.from({length:20},()=>b()));
  assert.notDeepEqual(values,Array.from({length:20},()=>c()));
  assert.deepEqual(makeRelics(),makeRelics());
});
test('every relic spawns in navigable water in its declared region',()=>{
  const relics=makeRelics();
  assert.equal(new Set(relics.map(r=>r.id)).size,relics.length);
  for(const r of relics){
    assert.ok(density(...r.position)<-.8,`${r.id} must not be embedded in rock`);
    assert.equal(regionAt(...r.position).id,r.region,r.id);
  }
});
test('relic economy can unlock all regions without circular requirements',()=>{
  const state={credits:0,owned:[]},remaining=new Set(makeRelics());
  for(const gear of SHOP_EQUIPMENT){
    for(const relic of remaining)if(canEnter(REGIONS.find(r=>r.id===relic.region),state.owned)&&-relic.position[1]<=depthSuit(state.owned).maxDepth){state.credits+=relic.value;remaining.delete(relic);}
    assert.equal(purchase(state,gear.id),true,`${gear.id} is affordable from accessible artifacts`);
  }
  for(const region of REGIONS)assert.equal(canEnter(region,state.owned),true);
});
test('equipment gates cannot be bypassed by owning a later upgrade alone',()=>{
  assert.equal(canEnter(REGIONS[4],['suit']),false);
  assert.equal(canEnter(REGIONS[2],['fins','rebreather']),true);
  const state={credits:30,owned:[]};
  assert.equal(purchase(state,'lamp'),false);
  assert.equal(purchase(state,'fins'),true);
  assert.equal(state.credits,27);
  assert.equal(purchase(state,'fins'),false);
  assert.equal(purchase({credits:0,owned:[]},'fins'),false);
});
test('sunlit cave has an open skylight; sealed cave has a solid roof',()=>{
  const lit=CAVES[0],dark=CAVES[1];
  for(let y=lit.center[1];y<20;y+=1){
    const t=(y-lit.center[1])/(25-lit.center[1]);
    assert.ok(density(lit.center[0]-4*t,y,lit.center[2]-3*t)<0,`skylight at ${y}`);
  }
  let roof=false;
  for(let y=dark.center[1];y<0;y++)if(density(dark.center[0],y,dark.center[2])>0)roof=true;
  assert.ok(roof);
  assert.ok(lightAt(...lit.center,1)>lightAt(...dark.center,1)*4);
  assert.ok(lightAt(0,-5,1,1)>lightAt(0,-48,1,1));
  assert.ok(lightAt(0,-5,1,1)>lightAt(0,-5,1,0));
});
test('collision blocks solid terrain and large steps cannot tunnel through cave roofs',()=>{
  const owned=EQUIPMENT.map(e=>e.id);
  const start=[92,-42,-66],end=swimStep(start,[0,80,0],owned);
  assert.ok(end[1]<-20);
  assert.ok(density(...end)<-.8);
  const blocked=swimStep([0,-7,95],[0,-100,0],owned);
  assert.ok(density(...blocked)<-.8);
});
test('swim collision enforces region gates',()=>{
  const start=[0,-17.5,20];
  const blocked=swimStep(start,[0,-6,0],[]);
  assert.ok(blocked[1]>=-18.1);
  const allowed=swimStep(start,[0,-6,0],['fins','survey-suit']);
  assert.ok(allowed[1]<-20);
});
test('depth-rated suits stop descent but allow ascent and lateral escape',()=>{
  const gear=EQUIPMENT.map(e=>e.id).filter(id=>id!=='suit');
  for(const [owned,limit]of[[gear,18],[[...gear,'survey-suit'],35],[[...gear,'survey-suit','deep-suit'],85]]){
    const x=limit===18?-94:limit===85?MAZES[0].point(0)[0]:92,z=limit===18?-9:limit===85?MAZES[0].point(0)[2]:-66;
    const start=[x, -limit+1, z],end=swimStep(start,[0,-8,0],owned);
    assert.ok(end[1]>=-limit&&end[1]<-limit+.5,`${limit} m limit: ${end}`);
    const deeper=[x,-limit-2,z];
    assert.ok(swimStep(deeper,[0,1,0],owned)[1]>deeper[1]);
    assert.ok(swimStep(deeper,[1,0,0],owned)[0]>deeper[0]);
  }
  const all=EQUIPMENT.map(e=>e.id);
  assert.equal(depthSuit(all).maxDepth,145,'legacy pressure-suit ownership retains lakebed access');
  assert.ok(swimStep(CAVES[3].center,[0,-4,0],all)[1]<-111);
});
test('tank upgrades require earned equipment and reduce pressure-dependent gas consumption',()=>{
  const state={credits:100,owned:[]};
  assert.equal(purchase(state,'tank-reef'),false);
  state.owned.push('fins');assert.equal(purchase(state,'tank-reef'),true);
  assert.equal(purchase(state,'tank-twin'),false);
  state.owned.push('rebreather');assert.equal(purchase(state,'tank-twin'),true);
  assert.equal(purchase(state,'tank-expedition'),false);
  state.owned.push('deep-suit');assert.equal(purchase(state,'tank-expedition'),true);
  const base=oxygenUse([],10,false,10);
  for(const tank of OXYGEN_TANKS)assert.ok(Math.abs(oxygenUse([tank.id],10,false,10)*tank.liters-base*8)<1e-10);
  assert.equal(oxygenUse([],0,false,10),0);assert.equal(oxygenUse([],40,false,-1),0);
  assert.ok(oxygenUse([],100,false,10)>base*2);
  assert.ok(oxygenUse([],100,true,10)>oxygenUse([],100,false,10)*2);
  assert.equal(oxygenUse(['rebreather'],40,false,10)*2,oxygenUse([],40,false,10));
  assert.equal(oxygenTank([...state.owned].reverse()).liters,36);
});
test('stairs connect the dock to the porch using the same walking and collision supports',()=>{
  assert.equal(walkingFloor(8,154.6),2.6);
  let eye=walkingFloor(13,154.8)+1.9;
  for(let z=154.8;z<162;z+=.035){
    const next=walkingFloor(13,z)+1.9;
    assert.ok(Math.abs(next-eye)<.4,`unclimbable stair at ${z}`);
    assert.ok(solidDensity(13,next,z)<-.8);
    eye=next;
  }
  assert.ok(Math.abs(eye-8.5)<.001);
  assert.ok(STATION_STEPS.every(s=>Math.abs(s.position[1]+.1-walkingFloor(13,s.position[2]))<.001));
});
test('standing-stone pairs have terrain-embedded feet and two level lintel contacts',()=>{
  const {uprights,lintels}=standingStoneLayout();
  for(const lintel of lintels){
    const [a,b]=lintel.supports.map(i=>uprights[i]);
    assert.equal(a.top,b.top);
    assert.ok(Math.abs(lintel.position[1]-lintel.size[1]/2-a.top)<.06);
    assert.equal(lintel.position[0],(a.position[0]+b.position[0])/2);
    assert.equal(lintel.position[2],(a.position[2]+b.position[2])/2);
    for(const post of[a,b])assert.ok(post.position[1]-post.size[1]/2<supportBelow(post.position[0],post.position[2],0));
  }
});
test('all artifacts rest on their real support and sanctuary slots do not overlap',()=>{
  const relics=makeRelics();
  for(const r of relics)assert.ok(Math.abs(r.position[1]-1.4-supportBelow(r.position[0],r.position[2],r.position[1]))<.002,r.id);
  const temple=relics.filter(r=>r.region==='greek');
  for(const r of temple){
    assert.ok(Math.abs(r.position[1]-1.4-SANCTUARY.floorY)<.001);
    for(const other of temple)if(r!==other)assert.ok(Math.hypot(r.position[0]-other.position[0],r.position[2]-other.position[2])>4);
  }
  assert.ok(density(...PLANE.position)<-.8);
});
test('each cave entrance has a continuous, swimmable passage to its chamber',()=>{
  const owned=EQUIPMENT.map(e=>e.id);
  for(const c of CAVES){
    assert.ok(density(...c.entrance)<-1);
    const path=c.approach?[c.entrance,c.approach,c.exit]:[c.entrance,c.exit];
    for(let i=1;i<path.length;i++){
      const end=swimStep(path[i-1],path[i].map((v,a)=>v-path[i-1][a]),owned,PUZZLE_GATES.map(g=>g.unlock));
      assert.ok(Math.hypot(...end.map((v,a)=>v-path[i][a]))<.01,c.id);
    }
  }
});
test('the five original region destinations remain connected through water',()=>{
  const owned=EQUIPMENT.map(e=>e.id),step=4;
  const snap=p=>p.map(v=>Math.round(v/step));
  const origin=snap([0,-8,96]),queue=[origin],seen=new Set([origin.join(',')]);
  const targets=REGIONS.slice(0,5).map(r=>snap(r.target)),found=new Set();
  for(let head=0;head<queue.length && found.size<targets.length;head++){
    const p=queue[head];
    targets.forEach((t,i)=>{if(p.every((v,a)=>Math.abs(v-t[a])<=1))found.add(i);});
    for(let axis=0;axis<3;axis++)for(const dir of [-1,1]){
      const next=[...p];next[axis]+=dir;
      if(Math.abs(next[0])>40||next[1]>-1||next[1]<-17||next[2]>35||next[2]<-39)continue;
      const key=next.join(',');if(seen.has(key))continue;
      const world=next.map(v=>v*step);
      if(density(...world)>-1)continue;
      const end=swimStep(p.map(v=>v*step),world.map((v,i)=>v-p[i]*step),owned);
      if(Math.hypot(...end.map((v,i)=>v-world[i]))>.01)continue;
      seen.add(key);queue.push(next);
    }
  }
  assert.deepEqual([...found].sort(),[0,1,2,3,4]);
});
