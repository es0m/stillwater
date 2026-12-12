import assert from 'node:assert/strict';
const cycle=Number(process.argv[2]||0);
globalThis.window={};
Object.defineProperty(globalThis,'localStorage',{value:{getItem:()=>JSON.stringify({owned:[],collected:[],profile:{rebirths:cycle}})},configurable:true});
const w=await import('../src/world-data.js');
const e=await import('../src/expedition.js');
const wildlife=await import('../src/cave-wildlife.js');
const {CHALLENGE_ZONES}=await import('../src/challenges.js');
for(const zone of CHALLENGE_ZONES)for(const p of[zone.anchor,...zone.points])
  assert.ok(w.solidDensity(...p)<-.5,`cycle ${cycle}: challenge ${zone.id} checkpoint ${p} must remain in open water`);
const flags=w.PUZZLE_GATES.map(g=>g.unlock),owned=w.SHOP_EQUIPMENT.map(e=>e.id);
function swim(a,b,unlocks=flags){
  const end=w.swimStep(a,b.map((v,i)=>v-a[i]),owned,unlocks);
  assert.ok(Math.hypot(...end.map((v,i)=>v-b[i]))<.01,`cycle ${cycle}: ${a} -> ${b} stopped at ${end}`);
}
for(const r of w.REGIONS.filter(r=>r.bounds))swim([r.target[0],-3,r.target[2]],r.target);
for(const b of w.REGION_BASINS)swim([b.from[0],b.from[2]+8,b.from[1]],[b.center[0],b.depth+8,b.center[1]]);
for(const maze of w.MAZES){
  const q=[0],parents=new Map([[0,null]]);
  for(const n of q)for(const v of maze.passages[n])if(!parents.has(v)){parents.set(v,n);q.push(v);}
  assert.equal(q.length,maze.width*maze.height);
  for(const [v,parent]of parents)if(parent!==null)swim(maze.point(v),maze.point(parent));
}
for(const c of w.CAVES)swim(c.entrance,c.exit);
const residents=wildlife.createCaveEncounters().members;
for(const c of w.CAVES.filter(c=>c.system)){
  if(c.region!=='kelp')swim(w.REGIONS.find(r=>r.id===c.region).target,c.entrance);
  const roster=residents.filter(b=>b.cave===c.id),terminal=roster.filter(b=>b.role==='terminal'),small=roster.filter(b=>b.role==='juvenile');
  assert.equal(terminal.length,1,`cycle ${cycle}: one terminal resident must fit ${c.id}`);
  assert.deepEqual(small.map(b=>b.species),['moray','crab','octopus'],`cycle ${cycle}: nursery and early passage residents must fit ${c.id}`);
  assert.ok(small.every(b=>b.scale<terminal[0].scale/4));
  for(let i=1;i<c.system.route.length;i++){
    const a=c.system.route[i-1],b=c.system.route[i];swim(a,b);swim(b,a);
    const midpoint=a.map((v,j)=>(v+b[j])/2);
    assert.equal(w.caveAt(...midpoint)?.id,c.id);
    assert.equal(w.regionAt(...midpoint).id,c.region);
  }
  for(const room of c.system.rooms)assert.ok(w.density(room.center[0],room.center[1]+room.radius[1]+2,room.center[2])>0,`cycle ${cycle}: ${room.id} roof must stay sealed`);
}
for(let i=1;i<w.TUNNEL_NODES.length;i++)swim(w.TUNNEL_NODES[i-1].slice(0,3),w.TUNNEL_NODES[i].slice(0,3));
swim(w.MAZE.point(62),w.TUNNEL_NODES[0].slice(0,3));
swim(w.MAZE.point(0),e.HOTSPOTS[0].position,[]);
swim(e.HOTSPOTS[0].position,w.SLUICE_CHAMBER.center);
const state={credits:0,owned:[]},remaining=new Set(w.makeRelics());
for(const gear of w.SHOP_EQUIPMENT){
  for(const r of remaining)if(w.canEnter(w.REGIONS.find(s=>s.id===r.region),state.owned)&&-r.position[1]<=w.depthSuit(state.owned).maxDepth){state.credits+=r.value;remaining.delete(r);}
  assert.ok(w.purchase(state,gear.id),`cycle ${cycle}: cannot afford ${gear.id}`);
}
for(const o of[...w.makeRelics(),...e.CHESTS,...e.HOTSPOTS,...e.DISCOVERIES,...e.makeMechanismParts()])assert.ok(w.solidDensity(...o.position)<-.8,`cycle ${cycle}: embedded ${o.id}`);
assert.ok(w.density(-299,-40,-296)>0,'the former external tunnel remains sealed');
console.log(JSON.stringify({cycle,seed:w.SEED,terrain:[[-300,-250],[-200,0],[280,-100],[50,-160]].map(p=>w.floorHeight(...p)),maze:w.MAZE.passages.map(p=>[...p])}));
