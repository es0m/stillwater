import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CHALLENGE_ZONES,createChallenges} from '../src/challenges.js';
import {collectibleRegistry,recordCatalogue,endingBadges} from '../src/catalogue.js';
import {makeRelics,solidDensity} from '../src/world-data.js';
import {MECHANISMS} from '../src/relic-data.js';
import {profileFrom,beginEnding,completeEnding} from '../src/endings.js';
import {newExpeditionState,DISCOVERIES} from '../src/expedition.js';
const fresh=()=>({credits:0,owned:[],collected:[],...newExpeditionState(),profile:profileFrom(null)});
test('all local zones occupy real water and award only ordered physical success, with persisted cooldowns',()=>{
  for(const z of CHALLENGE_ZONES){
    for(const p of[z.anchor,...z.points])assert.ok(solidDensity(...p)<-.5,`${z.id} ${p}`);
    const state=fresh(),c=createChallenges({state,now:()=>100000});
    assert.equal(c.enroll(z.id,[0,0,0]).ok,false);
    assert.equal(c.enroll(z.id,z.anchor).ok,true);
    for(let i=0;i<31;i++)c.update(.1,z.anchor);
    for(const index of z.order||z.points.map((_,i)=>i)){
      const p=z.points[index];
      if(z.mode==='interact')assert.equal(c.interact(p).ok,true);else c.update(.05,p);
    }
    assert.equal(state.credits,z.reward);assert.equal(c.active,null);
    assert.ok(state.profile.catalogue.includes(`trophy-${z.id}`));
    const restored=createChallenges({state:structuredClone(state),now:()=>100001});
    assert.equal(restored.enroll(z.id,z.anchor).ok,false);
  }
});
test('wrong resonance, leaving the zone, timeout and storage failures cannot award challenge credits',()=>{
  const z=CHALLENGE_ZONES[1],state=fresh(),c=createChallenges({state,commit:()=>false});
  c.enroll(z.id,z.anchor);for(let i=0;i<31;i++)c.update(.1,z.anchor);
  c.interact(z.points[1]);assert.equal(c.active,null);assert.equal(state.credits,0);
  c.enroll(z.id,z.anchor);c.update(.1,[0,0,0]);assert.equal(c.active,null);
  c.enroll(z.id,z.anchor);for(let i=0;i<940;i++)c.update(.1,z.anchor);
  assert.equal(c.active,null);assert.equal(state.credits,0);
  c.enroll(z.id,z.anchor);for(let i=0;i<31;i++)c.update(.1,z.anchor);
  for(const index of z.order)c.interact(z.points[index]);
  assert.equal(state.credits,0);assert.notEqual(c.active,null);
});
test('unique catalogue migrates consumed chest contents, crafted objects and historical relics without counting unknowns twice',()=>{
  const state=fresh(),registry=collectibleRegistry(makeRelics());
  state.collected=['shallows-0','shallows-0','not-real'];state.profile.relics=['kelp-0'];
  state.parts=['part-0','part-0'];state.opened=['starter'];state.mechanisms=['sounder'];
  state.profile.catalogue=['unknown','specimen-barramundi','trophy-kelp-relay'];
  recordCatalogue(state,registry);
  assert.equal(state.profile.catalogue.length,7);
  assert.ok(state.profile.catalogue.includes(`item-${MECHANISMS[0].item}`));
  assert.equal(recordCatalogue(state,registry),7);
});
test('ending badges and permanent catalogue survive a genuine rebirth, not preview-style registry lookups',()=>{
  const state=fresh();state.facts=['vale-found','heart-seen'];state.unlocks=['sluice-open'];state.profile.catalogue=['specimen-barramundi'];
  assert.equal(endingBadges(state.profile).length,0);
  const receipt=beginEnding(state,'voice',DISCOVERIES.find(d=>d.id==='heart').position);
  assert.equal(endingBadges(state.profile).length,0);
  const next=completeEnding(state,receipt,fresh);
  assert.equal(endingBadges(next.profile)[0].id,'ending-voice');
  assert.deepEqual(next.profile.catalogue,['specimen-barramundi']);
});
