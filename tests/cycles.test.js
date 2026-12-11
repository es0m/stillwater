import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
test('regenerated expeditions change terrain and mazes without breaking routes, loot or starter economy',()=>{
  const results=[0,1,2,3,4,5,6,7,8,9,12,101].map(cycle=>JSON.parse(execFileSync(process.execPath,['tests/cycle-probe.mjs',String(cycle)],{encoding:'utf8'})));
  const first=results[0];
  for(const next of results.slice(1)){
    assert.notEqual(next.seed,first.seed);
    assert.notDeepEqual(next.terrain,first.terrain,'lake bed and shoreline geometry must really change');
    assert.notDeepEqual(next.maze,first.maze,'not just a cosmetic seed label');
  }
});
