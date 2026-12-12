import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createResearch,researchFrom,lampCapacity,RESEARCH_STATION,RESEARCH_EQUIPMENT} from '../src/research.js';
const station=RESEARCH_STATION.position;
function setup({owned=['capture-net'],credits=100,commit=()=>true,field,rebirths=0,research}={}){
  const state={owned:[...owned],credits,profile:{rebirths,catalogue:[]},research};
  let time=100000;
  const r=createResearch({state,commit,field,now:()=>time});
  const p=[0,-5,0],actor=r.add({id:'fish-0',type:'barramundi',position:()=>p});
  const tick=(seconds,options={})=>{for(let t=0;t<seconds-1e-8;t+=.05)r.tick(.05,{position:[0,-5,2],...options});};
  return {state,r,actor,p,tick,advance(seconds){time+=seconds*1000;}};
}
test('non-lethal aiming respects range, direction, rock LOS and tool cooldown; stunned animals recover',()=>{
  const {r,actor,tick}=setup();
  assert.equal(r.strike([0,-5,3],[0,0,1]).ok,false);
  tick(2.5);
  assert.equal(r.strike([0,-5,3],[0,0,-1]).stunned,true);
  assert.equal(actor.phase,'stunned');
  assert.equal(r.strike([0,-5,3],[0,0,-1]).ok,false);
  tick(25);assert.equal(actor.phase,'active');
  const blocked=setup({field:(x,y,z)=>z>1&&z<2?1:-5});
  assert.equal(blocked.r.strike([0,-5,3],[0,0,-1]).ok,false);
  const far=setup();assert.equal(far.r.strike([0,-5,30],[0,0,-1]).ok,false);
});
test('only physical live delivery pays; duplicate submission, rescue, cooldown reload and cargo size are bounded',()=>{
  const {state,r,actor,advance,tick}=setup();
  r.strike([0,-5,2],[0,0,-1]);
  assert.equal(r.collect([0,-5,2]).ok,true);assert.equal(state.credits,100);
  assert.equal(r.deliver([0,-5,2]).ok,false);
  assert.equal(r.deliver(station).reward,3);assert.equal(state.credits,103);
  assert.deepEqual(state.profile.catalogue,['specimen-barramundi']);
  assert.equal(r.deliver(station).ok,false);
  const restored=createResearch({state:structuredClone(state),now:()=>100000});
  assert.equal(restored.add({id:'fish-0',type:'barramundi',position:()=>[0,-5,0]}).phase,'respawning');
  advance(46);tick(2.5);assert.equal(actor.phase,'active');
  r.strike([0,-5,2],[0,0,-1]);r.collect([0,-5,2]);r.release();
  assert.equal(state.credits,103);assert.equal(r.cargo.length,0);
  assert.equal(actor.phase,'respawning');
});
test('padded trident needs close contact and repeated faster strikes to stun a cave juvenile',()=>{
  const state={owned:['stun-trident'],credits:0,profile:{rebirths:0,catalogue:[]}},r=createResearch({state});
  const actor=r.add({id:'juvenile',type:'ice-moray-juvenile',position:()=>[0,-5,0]});
  const tick=()=>{for(let i=0;i<24;i++)r.tick(.05,{position:[0,-5,3]});};
  assert.equal(r.strike([0,-5,4.7],[0,0,-1]).ok,false);
  tick();assert.equal(r.strike([0,-5,3],[0,0,-1]).stunned,false);
  assert.equal(actor.phase,'active');assert.equal(r.strike([0,-5,3],[0,0,-1]).ok,false);
  tick();assert.equal(r.strike([0,-5,3],[0,0,-1]).stunned,true);
});
test('three small specimens fill the transport net and cannot respawn while still carried',()=>{
  const {r,actor,tick,advance}=setup(),animals=[actor];
  for(let i=1;i<4;i++)animals.push(r.add({id:`fish-${i}`,type:'barramundi',position:()=>[0,-5,0]}));
  for(let i=0;i<3;i++){r.strike([0,-5,2],[0,0,-1]);assert.equal(r.collect([0,-5,2]).ok,true);tick(2.5);}
  r.strike([0,-5,2],[0,0,-1]);assert.equal(r.collect([0,-5,2]).ok,false);
  advance(60);tick(.1);assert.equal(r.cargo.length,3);assert.ok(animals.slice(0,3).every(a=>a.phase==='carried'));
  r.release();tick(.1);assert.ok(animals.slice(0,3).every(a=>a.phase==='active'));
});
test('large animals need charged powered transport, towing is slower and reserves persist before use',()=>{
  let allow=true;
  const {state,r,tick}=setup({owned:['tether-harpoon'],commit:()=>allow});
  const big=r.add({id:'keeper',type:'sturgeon',position:()=>[10,-5,0],hitRadius:2});
  for(let i=0;i<3;i++){r.strike([10,-5,4],[0,0,-1]);tick(2.9);}
  assert.equal(big.phase,'stunned');assert.equal(r.collect([10,-5,2]).ok,false);
  state.owned.push('dive-scooter');state.research.scooterCharge=1;
  assert.equal(r.collect([10,-5,2]).ok,true);
  assert.equal(r.movement(true).speed,6);
  assert.equal(r.movement(true).powered,true);
  assert.equal(r.movement(false).speed,0,'a scooter cannot tow heavy cargo onto dry land');
  tick(2,{moving:true});
  assert.ok(state.research.scooterCharge<1-1/280);
  allow=false;tick(2.2,{moving:true});
  assert.equal(r.movement(true).speed,0,'a failed energy reservation cannot fall back to free, faster heavy towing');
  assert.equal(r.collect([0,-5,0]).ok,false);
  allow=true;r.release();tick(.1);state.research.powered=true;
  assert.equal(r.movement(true).speed,16);
  state.owned.push('fins','fast-fins');assert.equal(r.movement(false).speed,10,'fast flippers and scooter do not accelerate dry walking');
});
test('failed persistence never awards, hides a captured animal, buys equipment or recharges',()=>{
  let allow=true;
  const {state,r,actor,tick}=setup({owned:['capture-net','lamp','dive-scooter'],commit:()=>allow});
  r.strike([0,-5,2],[0,0,-1]);allow=false;
  assert.equal(r.collect([0,-5,2]).ok,false);assert.equal(actor.phase,'stunned');assert.equal(r.cargo.length,0);
  allow=true;r.collect([0,-5,2]);allow=false;
  assert.equal(r.deliver(station).ok,false);assert.equal(state.credits,100);assert.equal(r.cargo.length,1);
  assert.equal(r.purchase('stun-trident').ok,false);assert.equal(state.owned.includes('stun-trident'),false);
  allow=true;tick(.1,{lamp:true});const remaining=r.lampRemaining;allow=false;
  assert.equal(r.recharge('lamp',station).ok,false);assert.equal(r.lampRemaining,remaining);
});
test('lamp cells preserve energy when upgraded; use depletes, menus do not tick, recharge is paid and station-only',()=>{
  const {state,r,tick}=setup({owned:['lamp']});
  tick(2.2,{lamp:true});const before=r.lampRemaining;
  assert.ok(before<178&&before>177);
  assert.equal(r.purchase('lamp-cell-survey').ok,true);assert.equal(lampCapacity(state.owned),360);
  assert.ok(Math.abs(r.lampRemaining-before)<1e-6);
  assert.equal(r.recharge('lamp',[0,-5,0]).ok,false);
  const credits=state.credits;assert.equal(r.recharge('lamp',station).ok,true);
  assert.equal(r.lampRemaining,360);assert.ok(state.credits<credits);
  state.research.lampSeconds=.02;
  assert.equal(r.tick(.05,{position:[0,-5,0],lamp:true}).lamp,true);
  assert.equal(r.tick(.05,{position:[0,-5,0],lamp:true}).lamp,false);
});
test('rebirth changes oxygen refill policy, paid surface refill is explicit and unaffordable refill grants nothing',()=>{
  const first=setup();
  assert.equal(first.r.refillOxygen(15,[20,0,20]).oxygen,100);
  const {state,r}=setup({rebirths:1,credits:3});
  assert.equal(r.refillOxygen(10,[20,0,20]).ok,false);
  r.configure('surfaceAuto',true);
  assert.equal(r.refillOxygen(10,[20,0,20]).ok,false);assert.equal(state.credits,3);
  const refill=r.refillOxygen(30,[20,0,20]);
  assert.equal(refill.cost,3);assert.equal(refill.oxygen,100);assert.equal(state.credits,0);
  assert.equal(r.refillOxygen(10,station).oxygen,100);
  assert.equal(r.refillOxygen(10,[20,-3,20]).ok,false);
  assert.equal(r.refillOxygen(10,[20,10,20],{indoors:true}).ok,false);
});
test('research save migration rejects unknown tools and invalid energy while preserving earned equipment',()=>{
  assert.equal(researchFrom({lampSeconds:Infinity,scooterCharge:-3,tool:'unknown'},['lamp']).lampSeconds,180);
  assert.equal(researchFrom({tool:'tether-harpoon'},[]).tool,null);
  assert.equal(new Set(RESEARCH_EQUIPMENT.map(g=>g.id)).size,RESEARCH_EQUIPMENT.length);
});
