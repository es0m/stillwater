import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createWildlifeSchool, FISH_HABITATS } from '../src/wildlife-motion.js';
import { solidDensity } from '../src/world-data.js';
import { STURGEON } from '../src/expedition.js';

const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const openWater = () => -100;
function assertBodyClear(body, field) {
  const p=body.position,r=body.clearance;
  assert.ok(body.active);
  assert.ok(Math.hypot(p.x-body.center[0],p.z-body.center[2])<=body.radius+1e-8);
  assert.ok(Math.abs(p.y-body.center[1])<=body.height+1e-8);
  assert.ok(p.y+r<=-.7);
  for(let x=-1;x<=1;x++) for(let y=-1;y<=1;y++) for(let z=-1;z<=1;z++) {
    const scale=r/(Math.hypot(x,y,z)||1);
    assert.ok(field(p.x+x*scale,p.y+y*scale,p.z+z*scale)<-.44,`body intersects terrain at ${JSON.stringify(p)}`);
  }
}

test('seeded fixed ticks give the same schooling at different rendering rates', () => {
  function run(dt) {
    const school=createWildlifeSchool({seed:37,field:openWater});
    for(let i=0;i<5;i++) school.add({center:[0,-10,0],radius:12,height:3,speed:2,clearance:.8,position:[0,-10,0]});
    for(let i=0;i<12/dt;i++) school.update(dt);
    return school.members;
  }
  const slow=run(1/30),fast=run(1/120),repeat=run(1/30);
  for(let i=0;i<slow.length;i++) {
    assert.ok(distance(slow[i].position,fast[i].position)<1e-9);
    assert.deepEqual(slow[i].position,repeat[i].position);
    assert.ok(distance(slow[i].position,{x:0,y:-10,z:0})>1);
    assertBodyClear(slow[i],openWater);
  }
  // Coincident fish do not remain stacked while following the local school.
  assert.ok(distance(slow[0].position,slow[1].position)>1);
});

test('swept bodies avoid a thin wall, floor, roof and dry land over many ticks', () => {
  const field=(x,y,z)=>Math.max(-15-y,y+5,.12-Math.abs(x),z>7?2-y:-100);
  const school=createWildlifeSchool({seed:81,field});
  const body=school.add({center:[0,-10,0],radius:12,height:7,clearance:1.2,speed:3,position:[-5,-10,0]});
  let travel=0;
  for(let i=0;i<2400;i++) {
    const before={...body.position};
    school.update(1/30);
    assertBodyClear(body,field);
    assert.ok(body.position.x<-1.2,'must not tunnel through the wall to a valid endpoint');
    assert.ok(body.position.z<7,'must not swim under dry land');
    assert.ok(distance(before,body.position)<=3/30+1e-8);
    travel+=distance(before,body.position);
  }
  assert.ok(travel>20,'must navigate rather than freeze after an obstructed waypoint');
});

test('invalid starts recover locally; an entirely solid habitat stays hidden and bounded', () => {
  const field=(x,y)=>Math.max(-14-y,y+6,2-Math.hypot(x,y+10));
  const school=createWildlifeSchool({seed:2,field});
  const recovered=school.add({center:[0,-10,0],radius:10,height:3,clearance:.8,position:[NaN,-10,0]});
  assertBodyClear(recovered,field);
  const blocked=createWildlifeSchool({field:()=>1});
  const body=blocked.add({center:[0,-10,0],radius:5,clearance:1});
  assert.equal(body.active,false);
  for(let i=0;i<120;i++) {
    blocked.update(1/30);
    assert.equal(body.active,false);
    assert.ok(blocked.probes<=108);
  }
});

test('surface clearance holds even when most of the nominal habitat is above water', () => {
  const school=createWildlifeSchool({seed:11,field:openWater});
  const body=school.add({center:[0,-1.5,0],radius:7,height:4,clearance:.8,speed:2,position:[0,2,0]});
  let travel=0;
  for(let i=0;i<1200;i++) {
    const before={...body.position};
    school.update(1/30);
    assertBodyClear(body,openWater);
    travel+=distance(before,body.position);
  }
  assert.ok(travel>10);
});

test('stalled, invalid and negative deltas never create giant jumps or unbounded catch-up', () => {
  const school=createWildlifeSchool({field:openWater});
  const body=school.add({center:[0,-10,0],radius:20,speed:2,clearance:1});
  school.update(1);
  const before={...body.position};
  for(const dt of [-1,0,NaN,Infinity]) school.update(dt);
  assert.deepEqual(body.position,before);
  school.update(100000);
  assert.ok(distance(body.position,before)<=.4+1e-8);
  assert.ok(school.probes<=1134);
  const after={...body.position};
  school.update(1/120);
  assert.deepEqual(body.position,after,'discarded stall time must not remain as a backlog');
});

function simulateActualResidents() {
  const school=createWildlifeSchool({seed:8147});
  for(let i=0;i<22;i++) school.add({...FISH_HABITATS[i<11?0:1],group:i<11?0:1});
  school.add({...FISH_HABITATS[2],group:2});
  const keeperSchool=createWildlifeSchool({seed:1941});
  const keeper=keeperSchool.add({center:STURGEON.center,radius:STURGEON.radius,height:2,clearance:7,speed:1.1});
  const residents=[...school.members,...keeperSchool.members];
  for(const body of residents) assertBodyClear(body,solidDensity);
  const starts=residents.map(body=>({...body.position}));
  const travel=residents.map(()=>0),excursion=residents.map(()=>0);
  let probes=0,peakProbes=0,updateMs=0;
  for(let tick=0;tick<1800;tick++) {
    const before=residents.map(body=>({...body.position}));
    const start=performance.now();
    school.update(1/30);keeperSchool.update(1/30);
    updateMs+=performance.now()-start;
    const count=school.probes+keeperSchool.probes;
    probes+=count;peakProbes=Math.max(peakProbes,count);
    assert.ok(count<=residents.length*189);
    for(const [i,body] of residents.entries()) {
      assert.ok(distance(before[i],body.position)<=body.speed/30+1e-8);
      travel[i]+=distance(before[i],body.position);
      excursion[i]=Math.max(excursion[i],distance(starts[i],body.position));
      assertBodyClear(body,solidDensity);
    }
  }
  for(let i=0;i<travel.length;i++) {
    assert.ok(travel[i]>15,`resident ${i} must actually swim`);
    assert.ok(excursion[i]>2,`resident ${i} must leave its initial position, not jitter against rock`);
  }
  assert.ok(distance(keeper.position,{x:STURGEON.center[0],y:STURGEON.center[1],z:STURGEON.center[2]})<18);
  return {
    activeAtSpawn:residents.length,minTravel:Math.min(...travel),minExcursion:Math.min(...excursion),
    meanProbes:probes/1800,peakProbes,updateMs,
  };
}

for(const cycle of [0,1,9,12]) test(`actual cycle ${cycle}: all residents recover locally and swim safely for 60 seconds`, t => {
  // Each child loads a fresh world-data module graph, exactly as a rebirth reload
  // does. Cache-busting just one import would leave its cycle dependency stale.
  const script=`
    import assert from 'node:assert/strict';
    globalThis.window={};
    globalThis.localStorage={getItem:()=>JSON.stringify({owned:[],collected:[],profile:{rebirths:${cycle}}})};
    const {createWildlifeSchool,FISH_HABITATS}=await import('./src/wildlife-motion.js');
    const {solidDensity,SEED}=await import('./src/world-data.js');
    const {STURGEON}=await import('./src/expedition.js');
    const distance=${distance.toString()};
    ${assertBodyClear.toString()}
    ${simulateActualResidents.toString()}
    console.log(JSON.stringify({cycle:${cycle},seed:SEED,...simulateActualResidents()}));
  `;
  const result=JSON.parse(execFileSync(process.execPath,['--input-type=module','--eval',script],{
    cwd:new URL('..',import.meta.url),encoding:'utf8',timeout:30000,
  }));
  assert.equal(result.activeAtSpawn,24);
  t.diagnostic(JSON.stringify(result));
});
