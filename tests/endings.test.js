import {test} from 'node:test';
import assert from 'node:assert/strict';
import { ENDINGS,profileFrom,beginEnding,completeEnding,storyAvailable } from '../src/endings.js';
import { newExpeditionState,DISCOVERIES,STORY } from '../src/expedition.js';
import * as THREE from 'three';
import { cathedralLaunchState, createCathedralStarshipScene } from '../src/cathedral-starship-scene.js';
const fresh=()=>({credits:0,owned:[],collected:[],visited:['shallows'],complete:false,...newExpeditionState(),profile:profileFrom(null)});
const prepared=()=>{
  const s=fresh();s.credits=47;s.owned=['fins','suit'];s.collected=['maze-0'];s.opened=['starter'];s.parts=['part-0'];s.inventory=['crank'];
  s.facts=['vale-found','heart-seen'];s.unlocks=['sluice-open'];return s;
};
const position=DISCOVERIES.find(d=>d.id==='heart').position;
test('all registered endings require physical chamber access and evidence, not merely a journal selection',()=>{
  for(const e of ENDINGS){
    const s=prepared();
    assert.equal(beginEnding(s,e.id,[0,-3,100]),null);
    s.unlocks=[];assert.equal(beginEnding(s,e.id,position),null);
    s.unlocks=['sluice-open'];s.facts=[];assert.equal(beginEnding(s,e.id,position),null);
    s.facts=['vale-found','heart-seen'];
    assert.deepEqual(beginEnding(s,e.id,position),{cycle:0,ending:e.id});
    assert.equal(beginEnding(s,e.id,position),null,'cannot start two simultaneous outcomes');
  }
});
test('every ending commits once, resets the run completely and preserves only permanent discovery history',()=>{
  for(const e of ENDINGS){
    const s=prepared(),receipt=beginEnding(s,e.id,position);
    const restored={...s,profile:profileFrom(JSON.parse(JSON.stringify(s)))};
    assert.deepEqual(restored.profile.pending,receipt,'interrupted sequences survive reload');
    assert.equal(completeEnding(restored,{...receipt,cycle:1},fresh),null,'stale or foreign world receipt');
    const next=completeEnding(restored,receipt,fresh);
    assert.equal(next.profile.rebirths,1);assert.deepEqual(next.profile.endings,[e.id]);
    assert.deepEqual(next.profile.evidence,s.facts);assert.deepEqual(next.profile.relics,s.collected);
    assert.equal(next.credits,0);assert.deepEqual(next.owned,[]);assert.deepEqual(next.unlocks,[]);
    for(const key of['inventory','opened','collected','parts','mechanisms','facts','missions'])assert.deepEqual(next[key],[],key);
    assert.equal(completeEnding(next,receipt,fresh),null,'reloading or duplicate callback cannot award a second rebirth');
    assert.equal(s.credits,47,'constructing a personal result does not mutate an old world or another participant');
    const following={...prepared(),profile:next.profile},second=beginEnding(following,e.id,position);
    const twice=completeEnding(following,second,fresh);
    assert.equal(twice.profile.rebirths,2);assert.deepEqual(twice.profile.endings,[e.id]);
  }
});
test('legacy saves default to zero rebirths; malformed pending outcomes cannot be cashed in',()=>{
  assert.equal(profileFrom({owned:['fins']}).rebirths,0);
  for(const p of[{rebirths:-1,pending:{cycle:-1,ending:'voice'}},{rebirths:2,pending:{cycle:1,ending:'voice'}},{pending:{cycle:0,ending:'unknown'}}]){
    assert.equal(profileFrom({profile:p}).pending,null);
  }
});
test('the final recording stays secret without real evidence even at full mission points',()=>{
  const chapter=STORY.at(-1),s=prepared();s.points=100;
  assert.equal(storyAvailable(chapter,s),true);
  s.facts=[];assert.equal(storyAvailable(chapter,s),false);
  s.profile.evidence=['vale-found','heart-seen'];assert.equal(storyAvailable(chapter,s),true);
});
test('Cathedral launch keeps every transformation and ascent beat in reduced motion storyboards',()=>{
  const start=cathedralLaunchState(.1,true),open=cathedralLaunchState(.3,true),assembled=cathedralLaunchState(.55,true),burn=cathedralLaunchState(.7,true),space=cathedralLaunchState(.9,true);
  assert.equal(start.peel,0);assert.ok(open.peel>0&&open.turn>0);
  assert.equal(assembled.turn,1);assert.ok(assembled.assemble>open.assemble);
  assert.equal(burn.assemble,1);assert.equal(burn.ignition,1);
  assert.ok(space.ascent>0&&space.space>0);
  assert.deepEqual(cathedralLaunchState(.45,true),cathedralLaunchState(.6,true),'each reduced-motion storyboard is stationary');
  assert.equal(cathedralLaunchState(1,true).blackout,1);
  assert.equal(cathedralLaunchState(-1).progress,0);assert.equal(cathedralLaunchState(2).progress,1);
});
test('Cathedral launch can scrub backwards and replay without retaining previous transforms or effects',()=>{
  const material=new THREE.MeshStandardMaterial(),m={organic:()=>material,wood:material,darkWood:material};
  const s=createCathedralStarshipScene(m);
  const snapshot=(p,reduced=false)=>{
    s.update(p,reduced);s.scene.updateMatrixWorld(true);
    const nodes=[];s.scene.traverse(o=>nodes.push({visible:o.visible,matrix:o.matrixWorld.toArray(),intensity:o.intensity}));
    return {nodes,camera:s.camera.position.toArray(),background:s.scene.background.toArray()};
  };
  const initial=snapshot(.1),assembly=snapshot(.54),orbit=snapshot(.9);
  assert.notDeepEqual(initial,assembly);assert.notDeepEqual(assembly,orbit);
  snapshot(1);assert.deepEqual(snapshot(.54),assembly);
  snapshot(.9,true);assert.deepEqual(snapshot(.1),initial);
  const geometries=new Set(),materials=new Set();
  s.scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});
  for(const g of geometries)g.dispose();for(const m of materials)m.dispose();
});
