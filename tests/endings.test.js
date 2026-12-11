import {test} from 'node:test';
import assert from 'node:assert/strict';
import { ENDINGS,profileFrom,beginEnding,completeEnding,storyAvailable } from '../src/endings.js';
import { newExpeditionState,DISCOVERIES,STORY } from '../src/expedition.js';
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
