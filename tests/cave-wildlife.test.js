import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CAVES,REGIONS,SHOP_EQUIPMENT,regionAt,caveAt,lightAt,swimStep,density,densityColumn,closestCaveHabitat} from '../src/world-data.js';
import {CAVE_SPECIES,createCaveEncounters,createCaveCreature,createCaveWildlife,wildlifeDanger,encounterDanger} from '../src/cave-wildlife.js';
import {createHabitatTerminalDressing,decorationClearance} from '../src/environment-details.js';

test('cliff mouths lead into sealed habitat caves with existing environmental and depth gates',()=>{
  const owned=SHOP_EQUIPMENT.map(e=>e.id);
  const residents=createCaveEncounters().members;
  for(const c of CAVES.filter(c=>c.cliff)){
    const roster=residents.filter(b=>b.cave===c.id),juveniles=roster.filter(b=>b.role==='juvenile'),boss=roster.filter(b=>b.role==='terminal');
    assert.deepEqual(juveniles.map(b=>b.species),['moray','crab','octopus'],'small entrance and early-passage residents fit the actual field');
    assert.equal(boss.length,1,'exactly one terminal resident fits the final chamber');
    assert.ok(juveniles.every(b=>b.scale<.5&&b.reach<1.7));
    assert.ok(boss[0].scale>2&&boss[0].reach>6);
    for(const body of roster){
      assert.deepEqual(body.bounds,CAVE_SPECIES[body.species].bounds.map(v=>v*body.scale),'collision envelope follows the rendered size');
      for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
        const length=Math.hypot(x,y,z)||1,p=body.home.map((v,i)=>v+[x,y,z][i]/length*body.bounds[i]);
        assert.ok(density(...p)<-.15,`${body.id}: scaled body fits the actual rock field`);
      }
    }
    assert.ok(Math.hypot(...boss[0].home.map((v,i)=>v-c.terminal.center[i]))<7);
    assert.ok(Math.hypot(...boss[0].home.map((v,i)=>v-c.center[i]))>70,'guardian is not in the nursery');
    assert.equal(c.habitat,closestCaveHabitat(c.center));
    const end=swimStep(c.entrance,c.exit.map((v,i)=>v-c.entrance[i]),owned);
    assert.ok(Math.hypot(...end.map((v,i)=>v-c.exit[i]))<.01);
    assert.ok(density(c.center[0],c.center[1]+c.radius[1]+3,c.center[2])>0,'no accidental skylight');
    assert.equal(regionAt(...c.center).id,c.region);
    if(c.habitat==='ice')assert.equal(regionAt(...c.center).hazard,'cold');
    if(c.habitat==='thermal')assert.equal(regionAt(...c.center).hazard,'heat');
    if(c.habitat==='chemical')assert.equal(regionAt(...c.center).hazard,'radiation');
    if(c.region!=='kelp'){
      const approach=REGIONS.find(r=>r.id===c.region).target,end=swimStep(approach,c.entrance.map((v,i)=>v-approach[i]),owned);
      assert.ok(Math.hypot(...end.map((v,i)=>v-c.entrance[i]))<.01,'entrance opens to the basin rather than a capped capsule');
    }
    assert.ok(c.system.route.at(-1)[1]<c.center[1]-30);
    for(let i=1;i<c.system.route.length;i++){
      const a=c.system.route[i-1],b=c.system.route[i];
      for(const [from,to]of[[a,b],[b,a]]){
        const end=swimStep(from,to.map((v,j)=>v-from[j]),owned);
        assert.ok(Math.hypot(...end.map((v,j)=>v-to[j]))<.01,`${c.id}: full outbound and return route`);
      }
      for(let t=0;t<=1;t+=.1){
        const p=a.map((v,j)=>v+(b[j]-v)*t);
        assert.equal(caveAt(...p)?.id,c.id,'habitat membership covers passages');
        assert.equal(regionAt(...p).id,c.region,'gear and hazard region follows the entire system');
        assert.ok(lightAt(...p,1)<.07,'sealed passages cannot leak daylight');
        assert.equal(decorationClearance(...p),false,'route is reserved against decorative collision');
      }
    }
    for(const room of c.system.rooms)assert.ok(density(room.center[0],room.center[1]+room.radius[1]+2,room.center[2])>0,'every descending chamber has a closed roof');
    const shortcut=swimStep(c.entrance,c.terminal.center.map((v,i)=>v-c.entrance[i]),owned);
    assert.ok(Math.hypot(...shortcut.map((v,i)=>v-c.terminal.center[i]))>5,'rock prevents a straight external shortcut');
  }
  const a=wildlifeDanger(15),b=wildlifeDanger(105);
  assert.ok(b.damage>a.damage*2&&b.notice>a.notice&&b.cooldown<a.cooldown&&b.windup<a.windup);
});

test('territorial wildlife warns, strikes once, respects cooldown and gives safe retreat and crab overpasses',()=>{
  for(const species of['moray','crab','octopus']){
    const e=createCaveEncounters({field:()=>-100,ground:()=>-30}),body=e.members.find(b=>b.species===species);
    assert.ok(body);e.members.splice(0,e.members.length,body);
    const player=body.position.map((v,i)=>v+(i===2?body.reach*.65:0));
    for(let i=0;i<10;i++){
      const frame=e.update(.05,player);assert.equal(frame.damage,0);assert.ok(frame.warning);
    }
    let damage=0;
    for(let i=0;i<35;i++)damage+=e.update(.05,player).damage;
    assert.equal(damage,encounterDanger(body).damage,'one telegraphed strike, not continuous contact drain');
    assert.equal(e.update(.05,[0,3,132]).warning,null,'retreat to the station clears the warning');
    assert.equal(e.update(0,player).damage,0,'paused simulation cannot attack');
    if(species==='crab'){
      const above=body.home.map((v,i)=>v+(i===1?4:0));
      for(let i=0;i<200;i++)assert.equal(e.update(.05,above).damage,0,'swimming above the claws avoids attacks');
    }
  }
});

test('terminal danger scales size, has a visible windup, bounded pursuit, escape and recovery',()=>{
  const e=createCaveEncounters({field:()=>-100,ground:()=>-130});
  const bosses=e.members.filter(b=>b.role==='terminal');
  for(const body of bosses){
    e.members.splice(0,e.members.length,body);
    const juvenile={...body,role:'juvenile'};
    assert.ok(encounterDanger(body).damage>encounterDanger(juvenile).damage*4);
    const player=body.position.map((v,i)=>v+(i===2?body.reach*.7:0));
    const danger=encounterDanger(body);let total=0;
    for(let i=0;i<Math.ceil((danger.windup+.2)/.05);i++)total+=e.update(.05,player).damage;
    assert.equal(total,danger.damage,'the guardian strikes once only after the telegraph');
    assert.ok(body.cooldown>0);
    const paused=[body.windup,body.cooldown,...body.position];
    assert.equal(e.update(0,player).damage,0);
    assert.deepEqual([body.windup,body.cooldown,...body.position],paused,'safety UI pause freezes wildlife clocks');
    const retreat=body.home.map((v,i)=>v+(i===0?35:0));
    for(let i=0;i<300;i++){
      assert.equal(e.update(.05,retreat).damage,0);
      assert.ok(Math.hypot(...body.position.map((v,j)=>v-body.home[j]))<=body.leash+.001);
    }
    assert.equal(e.warning,null);
    assert.ok(Math.hypot(...body.position.map((v,j)=>v-body.home[j]))<.1,'mobile guardians return home');
  }
});

test('terminal light sources are actual geometry paired with point lights, not entrance lamps',()=>{
  const scene=new THREE.Scene(),materials={organic:(color,{microBump:_microBump,...options}={})=>new THREE.MeshStandardMaterial({color,...options}),stone:new THREE.MeshStandardMaterial(),ice:new THREE.MeshStandardMaterial()};
  const wildlife=createCaveWildlife(scene,materials),sources=createHabitatTerminalDressing(scene,materials);
  assert.equal(wildlife.lights.length,4);assert.equal(sources.length,4);
  for(const cave of CAVES.filter(c=>c.system)){
    const light=wildlife.lights.find(l=>l.userData.cave===cave.id),source=sources.find(s=>s.userData.cave===cave.id);
    assert.ok(light.isPointLight&&light.intensity>=90&&light.distance>=30);
    assert.deepEqual(light.position.toArray(),cave.terminal.light.position);
    assert.deepEqual(source.position.toArray(),light.position.toArray());
    assert.ok(density(...light.position.toArray())<0,'light must illuminate water-facing rock and resident');
    let physical=0,emissive=0;
    source.traverse(o=>{if(o.isMesh){physical++;if(o.material.emissiveIntensity>0)emissive++;}});
    assert.ok(physical>=8&&emissive>=4);
    assert.equal(decorationClearance(...cave.terminal.center),false,'resident volume is uncluttered');
  }
});

test('Silent Works approach reaches the chemical mouth without crossing buried shoreline rock',()=>{
  const cave=CAVES.find(c=>c.habitat==='chemical'),start=REGIONS.find(r=>r.id==='radiation').target;
  const end=swimStep(start,cave.entrance.map((v,i)=>v-start[i]),SHOP_EQUIPMENT.map(e=>e.id));
  assert.ok(Math.hypot(...end.map((v,i)=>v-cave.entrance[i]))<.01);
  assert.equal(regionAt(...cave.terminal.center).hazard,'radiation');
});

test('cached terrain columns retain the exact cave and heightfield weathered sampler',()=>{
  const sites=[[-300,-250],[-200,0],[280,-100],[50,-160],[-235,80],[-230,120],[-291,-365.5],
    ...CAVES.filter(c=>c.system).flatMap(c=>c.system.route.map(p=>[p[0],p[2]]))];
  for(const [x,z]of sites){
    const column=densityColumn(x,z);
    for(let y=-148;y<48;y+=7.25){
      const cached=density(x,y,z,column.floor,column.gradientBound,column),direct=density(x,y,z,column.floor,column.gradientBound);
      assert.ok(Math.abs(cached-direct)<1e-8,`column cache changed the field at ${x},${y},${z}: ${cached} != ${direct}`);
      assert.ok(Math.abs(density(x,y,z)-direct)<1e-8,'runtime caching retains the same shared terrain field');
    }
  }
});

test('wildlife cannot attack through solid rock or turn long frame stalls into damage bursts',()=>{
  let blocked=false;
  const e=createCaveEncounters({field:()=>blocked?10:-100,ground:()=>-30}),body=e.members.find(b=>b.species==='moray');
  e.members.splice(0,e.members.length,body);
  blocked=true;
  for(let i=0;i<100;i++)assert.deepEqual(e.update(.1,body.position),{damage:0,warning:null});
  blocked=false;
  assert.equal(e.update(100,body.position).damage,0,'a stall grants no instant windup or repeated strikes');
  assert.ok(body.windup<=.1);
});

test('detailed creature models animate finite geometry and matching territorial species',()=>{
  const materials={organic:color=>new THREE.MeshStandardMaterial({color})};
  for(const species of['moray','crab','octopus']){
    const model=createCaveCreature(species,materials,'ice','terminal'),root=model.root;
    model.animate(3,{position:[1,-20,2],yaw:.4,phase:'windup',pulse:1,scale:2.5});root.updateMatrixWorld(true);
    assert.equal(root.scale.x,2.5);
    let vertices=0;
    root.traverse(o=>{if(o.isMesh){vertices+=o.geometry.attributes.position.count;assert.ok(o.matrixWorld.elements.every(Number.isFinite));}});
    assert.ok(vertices>6000&&vertices<30000,'detailed bodies and appendages stay within the resident mesh budget');
    const bounds=new THREE.Box3().setFromObject(root);assert.ok(bounds.max.y<0&&Number.isFinite(bounds.min.x));
  }
});
