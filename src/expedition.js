import { AZURE_EYE, MAZE, MAZES, PUZZLE_GATES, REGIONS, solidDensity, groundedPosition, floorHeight, SANCTUARY, planePoint, makeRelics, regionAt } from './world-data.js';
import { MECHANISMS, PART_TYPES } from './relic-data.js';
import { headingFromDirection } from './navigation.js';
import { CYCLE } from './cycle.js';
const site=id=>REGIONS.find(r=>r.id===id).target;

export function magneticReading(position,state,parts,range=65) {
  if(!state.owned.includes('magnet-sensor')||position[1]>=-.8)return null;
  const recovered=new Set(state.parts);
  let closest=null;
  for(const part of parts){
    if(recovered.has(part.id))continue;
    const dx=part.position[0]-position[0],dy=part.position[1]-position[1],dz=part.position[2]-position[2];
    const distance=Math.hypot(dx,dy,dz);
    if(distance<=range&&(!closest||distance<closest.distance)){
      closest={id:part.id,distance,bearing:Math.hypot(dx,dz)<.5?null:headingFromDirection(dx,dz),vertical:dy,strength:1-distance/range};
    }
  }
  return closest;
}

export const ITEMS = [
  { id: 'crank', name: 'Rusted crank', description: 'A square spindle. The drowned sluice has the matching socket.' },
  { id: 'sun-disc', name: 'Bronze sun-disc', description: 'Recovered from the First Circle. A temple inscription depicts this shape.' },
  { id: 'lens', name: 'Survey lens', description: 'An intact optical assembly. Fits the Silent Works survey beacon.' },
  { id: 'crystal', name: 'Frost crystal', description: 'A cold mineral core. The thermal regulator needs a replacement heat sink.' },
  { id: 'field-log', name: 'Final expedition log', description: 'Dr. Vale recorded the last survey in the great cavern.' },
  ...MECHANISMS.map(m=>({id:m.item,name:m.name,description:m.description})),
];
export const HOTSPOTS = [
  { id:'sluice-wheel-inner',name:'Old sluice mechanism (maze side)',position:PUZZLE_GATES[0].position.map((v,i)=>v+(i===0?5:0)),yaw:Math.PI/2,item:'crank',unlock:'sluice-open',
    description:'The only square drive spindle is on this side of the sealed doors. Deep scratches surround a warning: DO NOT ANSWER THE LIGHT.',
    success:'The crank turns. Heavy sealed doors withdraw into the rock. A blue light answers from the chamber. Close Objects to look inside.' },
  { id: 'temple-socket', name: 'Temple sun socket', position: [SANCTUARY.center[0]-11,SANCTUARY.floorY+1.4,SANCTUARY.center[1]-15], item: 'sun-disc', unlock: 'temple-open',
    description: 'A circular bronze recess. A sun symbol matches the standing stones.',
    success: 'The sun-disc seats in the socket. The temple reliquary and Underlake gate open.' },
  { id: 'survey-beacon', name: 'Broken survey beacon', position: [...site('radiation')], item: 'lens', unlock: 'beacon-repaired',
    description: 'A broken optical housing. Without a survey lens the final signal cannot be recovered.',
    success: 'The lens focuses the beacon. A survey recording confirms that the contamination came from the works.' },
  { id: 'regulator', name: 'Thermal regulator', position: [...site('thermal')], item: 'crystal', unlock: 'vent-stabilized',
    description: 'The heat sink is fractured. A frost crystal could stabilize it and release the vent cache.',
    success: 'The cold crystal steadies the regulator. The vent cache unlocks; the surrounding water remains dangerously hot.' },
  {id:'plane-console',name:'Wayfarer navigation console',position:planePoint(0,.5,-6),item:'course-computer',unlock:'plane-decoded',
    description:'Its locked chart case needs the ten-part mechanical course computer scattered around the aircraft.',
    success:'The rebuilt course computer decodes the route. The pilot chart case opens: Vale used the plane to survey the spring.'},
];
for(const h of HOTSPOTS)if(h.id==='survey-beacon'||h.id==='regulator')h.position[1]=floorHeight(h.position[0],h.position[2])+(h.id==='survey-beacon'?3:1.4);
const valeCell=MAZE.point(7);
const valeFloor=groundedPosition(valeCell[0]-.7,valeCell[2]+.8,valeCell[1]);
export const DISCOVERIES=[
  {id:'vale',fact:'vale-found',name:'Dr. Mara Vale',position:valeFloor,
    title:'The diver who did not return',
    text:'A skeletal diver rests beneath a collapsed survey harness. The corroded nameplate reads DR. M. VALE. A torn guideline is looped around her empty twin tanks. Her waterproof recorder survived: "I shut the sluice. Then it answered my lamp. Two short flashes. My own voice came back through the rock. I ran the wrong branch. The line is gone. Do not follow an answering light." The surveyor never made it out of the labyrinth.'},
  {id:'heart',fact:'heart-seen',name:'The answering chamber',position:[-280,-82,-365.5],requires:'sluice-open',
    title:'The Stillwater Heart',
    text:'The works did not build a pump. They chained something alive beneath the spring. A vast iris turns inside a crown of translucent feelers; industrial collars and feed pipes disappear into its body. Its blue organs repeat Vale\'s two-flash survey signal. A corroded plate reads STILLWATER / ACOUSTIC MIMICRY TRIAL / DO NOT RETURN THE SIGNAL. Vale heard her own voice from a chamber she thought was empty. She sealed it, panicked, and lost her exit line in the maze. The reassuring voice on the survey channel was never a rescue team.'},
];
export function discoverEvidence(state,id,position){
  const discovery=DISCOVERIES.find(d=>d.id===id);
  if(!discovery||state.facts.includes(discovery.fact))return {ok:false,message:'This evidence is already recorded in your journal.'};
  if(discovery.requires&&!state.unlocks.includes(discovery.requires)||!interactionReachable(position,discovery.position,state))return {ok:false,message:'Reach the evidence by a clear, open passage first.'};
  state.facts.push(discovery.fact);
  return {ok:true,message:discovery.title,discovery};
}
export const CHESTS = [
  { id: 'starter', name: 'Lost equipment chest', position: [20,-10,98], credits: 5, item: 'crank' },
  { id: 'eye', name: 'Azure Eye survey chest', position: [AZURE_EYE.center[0]+2,-25,AZURE_EYE.center[2]-2], credits: 6 },
  { id: 'circle', name: 'Standing-stone offering', position: [...site('stone')], credits: 8, item: 'sun-disc' },
  { id: 'temple', name: 'Temple reliquary', position: [SANCTUARY.center[0],SANCTUARY.floorY+1.4,SANCTUARY.center[1]-15], credits: 10, item: 'lens', requires: 'temple-open' },
  { id: 'frost', name: 'Frozen survey cache', position: [...site('frozen')], credits: 8, item: 'crystal' },
  { id: 'vent', name: 'Thermal survey cache', position: site('thermal').map((v,i)=>v+(i===0?5:0)), credits: 12, requires: 'vent-stabilized' },
  { id: 'works', name: 'Works payroll chest', position: site('radiation').map((v,i)=>v+(i===0?9:0)), credits: 9 },
  { id: 'maze', name: 'Labyrinth navigator chest', position: MAZE.point(MAZE.width*MAZE.height-1), credits: 14 },
  { id: 'underlake', name: 'Final expedition chest', position: site('caverns').map((v,i)=>v+[18,-6,-8][i]), credits: 18, item: 'field-log' },
  { id: 'vault', name: 'Spiral Vault chest', position: MAZES[1].point(24), credits: 12 },
  {id:'plane',name:'Wayfarer pilot chart case',position:planePoint(0,.5,-2),credits:12,requires:'plane-decoded'},
];
for(const chest of CHESTS)if(!['temple','plane'].includes(chest.id))chest.position=groundedPosition(chest.position[0],chest.position[2],chest.position[1]+3)||chest.position;
export const STURGEON = { center: [-40,-29,-60], radius: 17 };
export const MISSIONS = [
  { id: 'relics', name: 'First discoveries', clue: 'Catalogue three archaeological finds near the camp.', points: 2, done: s => s.collected.length >= 3 },
  { id: 'coins', name: 'Ten pieces, one instrument', clue: 'Follow the fragments away from the dock. All ten automatically rebuild the Sounding Gauge.', points: 2, done: s => s.mechanisms.includes('sounder') },
  {id:'mechanisms',name:'The clockwork valley',clue:'Reconstruct three complete ten-part mechanisms. Check Objects (I) for missing parts.',points:4,done:s=>s.mechanisms.length>=3},
  {id:'plane',name:'The last flight of the Wayfarer',clue:'Rebuild its course computer and use it on the sunken aircraft console. Search the pilot chart case.',points:3,done:s=>s.opened.includes('plane')},
  { id: 'equipment', name: 'A missing mechanism', clue: 'Open the lost equipment chest east of the dock; keep its crank.', points: 2, done: s => s.opened.includes('starter') },
  { id: 'eye', name: 'Through the eye', clue: 'Visit Azure Eye, the limestone sinkhole on the western shore.', points: 2, done: s => s.facts.includes('azure-eye') },
  { id: 'keeper', name: 'The lake remembers', clue: 'Approach the great sturgeon north of the Kelp Wilds.', points: 3, done: s => s.facts.includes('sturgeon') },
  { id: 'circle', name: 'Before the water', clue: 'Search the chest inside the prehistoric standing-stone circle.', points: 3, done: s => s.opened.includes('circle') },
  { id: 'temple', name: 'A place for the sun', clue: 'Use the bronze sun-disc on the temple sun socket.', points: 4, done: s => s.unlocks.includes('temple-open') },
  { id: 'sluice', name: 'Turn back time', clue: 'Cross the labyrinth from the Underlake. Use the rusted crank on the maze-side control of the sealed sluice.', points: 3, done: s => s.unlocks.includes('sluice-open') },
  { id: 'maze', name: 'Thread the labyrinth', clue: 'Find the navigator chest at the far end of the stone maze.', points: 5, done: s => s.opened.includes('maze') },
  { id: 'beacon', name: 'The silent signal', clue: 'Use the survey lens on the broken beacon in the radioactive works.', points: 4, done: s => s.unlocks.includes('beacon-repaired') },
  { id: 'thermal', name: 'A balance of extremes', clue: 'Find a frost crystal and use it on the thermal regulator.', points: 4, done: s => s.unlocks.includes('vent-stabilized') },
  { id: 'last-log', name: 'The last expedition', clue: 'Recover the final expedition log from the Underlake.', points: 6, done: s => s.opened.includes('underlake') },
  { id: 'vault', name: 'One more turn', clue: 'Follow the east tunnel from the Underlake and solve the second maze.', points: 5, done: s => s.opened.includes('vault') },
];
export const STORY = [
  { points: 0, title: '01 / A diver never vanishes',
    text: 'Dr. Mara Vale left a marker on the field-station chart: "The lake is a valley, not a tomb." Her last survey never returned. Recover her equipment east of the dock and follow the bronze fragments. Ten matching pieces rebuild each instrument automatically. The journal will reconstruct her recordings as you earn mission points.' },
  { points: 5, title: '02 / The valley before water',
    text: 'The standing stones predate the flood. Later settlers built a Greek sanctuary above the same underground spring. Vale sketched a bronze sun-disc at the circle and a matching temple socket. Someone carried the disc away before the water rose.' },
  { points: 12, title: '03 / The keeper',
    text: 'The giant sturgeon has survived generations of surveyors. Vale called it the Keeper. Her survey trail leads through the Underlake into the eastern end of the labyrinth. The sealed sluice is at the far end, with only a maze-side crank socket. Watch for an amber survey light and a broken guideline below the passages.' },
  { points: 21, title: '04 / The works below',
    text: 'The industrial station diverted the ancient spring and failed. Hot vents, freezing discharge and radioactive wreckage are parts of one broken system. The temple survey lens can repair its beacon. A frost crystal can replace the regulator heat sink. Protection is essential; courage is not insulation.' },
  { points: 30, title: '05 / Follow the flowing stone',
    text: 'Vale fled the works through the great Underlake. Rounded tunnels link it to the labyrinth. Her survey cache is beyond the glowing cave gardens, southeast of the largest chamber. The last transmission claimed a rescue team had arrived, but the same breath and the same words repeat without changing. Find physical evidence before trusting the recording.' },
  { points: 40, title: '06 / What the lake kept', requires:['vale-found','heart-seen'],
    text: 'Vale evacuated the works, not the lake. The remains in the labyrinth and the living mimic behind the sluice explain the final transmission: it was repeating a voice it had learned. The works imprisoned the Stillwater Heart and used the spring to feed it. Vale sealed the doors, fled its answering signal and lost the guideline on her way out. Her recorder is recovered. The next expedition must be a containment team, not another survey.' },
];
export function newExpeditionState() {
  return { inventory: [], opened: [], parts: [], mechanisms: [], unlocks: [], facts: [], missions: [] };
}
export function missionPoints(state) {
  return MISSIONS.filter(m => state.missions.includes(m.id)).reduce((n,m) => n + m.points, 0);
}
export function updateMissions(state) {
  const awarded = [];
  for (const mission of MISSIONS) if (!state.missions.includes(mission.id) && mission.done(state)) {
    state.missions.push(mission.id); awarded.push(mission);
  }
  return awarded;
}
export function makeMechanismParts() {
  const sites=[['shallows'],['stone','greek'],['plane'],['cathedral','hollow'],['thermal','frozen'],['radiation','caverns'],['maze'],['vault','abyss']];
  const occupied=[...makeRelics(),...CHESTS,...HOTSPOTS,...DISCOVERIES];
  const clear=p=>p&&solidDensity(...p)<-.8&&!occupied.some(o=>Math.abs(p[1]-o.position[1])<2.8&&Math.hypot(p[0]-o.position[0],p[2]-o.position[2])<('credits'in o?3.4:2.8));
  return MECHANISMS.flatMap((set,s)=>PART_TYPES.map((type,i)=>{
    const region=sites[s][Math.floor(i/(10/sites[s].length))];
    let position;
    if(s===0)position=groundedPosition(8+Math.sin(i*.65)*5,119-i*3,-2);
    else if(region==='greek')position=[SANCTUARY.center[0]+(i-7)*6,SANCTUARY.floorY+1.4,SANCTUARY.center[1]+14];
    else if(region==='plane'){
      const p=planePoint((i%2?1:-1)*(5+Math.floor(i/2)*1.5),0,-9+Math.floor(i/2)*4.5);
      position=groundedPosition(p[0],p[2],PLANE_START);
    }else{
      const r=REGIONS.find(r=>r.id===region),maze=region==='maze'?MAZES[0]:region==='vault'?MAZES[1]:null;
      if(maze){
        const total=maze.width*maze.height,reserved=Array.from({length:10},(_,j)=>Math.floor(j*(total-1)/10));
        const cells=Array.from({length:total-1},(_,j)=>j).filter(j=>!reserved.includes(j));
        const index=Math.floor((i%(region==='maze'?10:5))*cells.length/(region==='maze'?10:5));
        const p=maze.point(cells[(index+CYCLE*7)%cells.length]);
        position=groundedPosition(p[0],p[2],p[1]);
      }
      else{
        for(let attempt=0;attempt<24&&!position;attempt++){
          const angle=(i%5)/5*Math.PI*2+attempt*.43+CYCLE*.37,radius=region==='stone'?14:8+attempt%4*2;
          const x=r.target[0]+Math.cos(angle)*radius,z=r.target[2]+Math.sin(angle)*radius;
          const p=groundedPosition(x,z,r.target[1]+3);
          if(clear(p)&&regionAt(...p).id===region)position=p;
        }
      }
    }
    if(position&&!clear(position)){
      const original=position;position=null;
      for(let attempt=0;attempt<48&&!position;attempt++){
        const angle=attempt*2.399,radius=1+attempt*.12;
        const p=groundedPosition(original[0]+Math.cos(angle)*radius,original[2]+Math.sin(angle)*radius,original[1]+3);
        if(clear(p)&&(s!==0||p[1]>=-17.8))position=p;
      }
    }
    if(!position)throw new Error(`No clear support for ${set.id}/${type.kind}`);
    const part={id:`part-${s*10+i}`,set:set.id,...type,name:`${set.name}: ${type.name}`,position};
    occupied.push(part);return part;
  }));
}
const PLANE_START=planePoint(0,6,0)[1];
export function completeMechanisms(state){
  const completed=[];
  for(let s=0;s<MECHANISMS.length;s++){
    const set=MECHANISMS[s];
    if(state.mechanisms.includes(set.id)||!PART_TYPES.every((_,i)=>state.parts.includes(`part-${s*10+i}`)))continue;
    state.mechanisms.push(set.id);state.credits+=set.credits;
    if(!state.inventory.includes(set.item))state.inventory.push(set.item);
    completed.push(set);
  }
  return completed;
}
export function migrateFragments(data){
  return [...new Set((Array.isArray(data.parts)?data.parts:Array.isArray(data.coins)?data.coins.map(id=>typeof id==='string'?id.replace(/^coin-/,'part-'):id):[]).filter(id=>/^part-(?:[0-9]|[1-7][0-9])$/.test(id)))];
}
export function openChest(state, id) {
  const chest = CHESTS.find(c => c.id === id);
  if (!chest) return { ok: false, message: 'Unknown chest.' };
  if (state.opened.includes(id)) return { ok: false, message: 'This chest has already been searched.' };
  if (chest.requires && !state.unlocks.includes(chest.requires)) return { ok: false, message: 'Locked. Examine the nearby mechanism and use the matching inventory object.' };
  state.opened.push(id); state.credits += chest.credits;
  if (chest.item && !state.inventory.includes(chest.item)) state.inventory.push(chest.item);
  return { ok: true, message: `${chest.name}: +${chest.credits} credits${chest.item ? `; found ${ITEMS.find(i=>i.id===chest.item).name}` : ''}.` };
}
export function interactionReachable(position, target, state) {
  const distance = Math.hypot(...position.map((v,i)=>v-target[i]));
  if (distance > 6) return false;
  const steps = Math.max(1,Math.ceil(distance/.5));
  for (let i=1;i<=steps;i++) {
    const p=position.map((v,a)=>v+(target[a]-v)*i/steps);
    if (solidDensity(...p)>-.25) return false;
    if (PUZZLE_GATES.some(g=>!state.unlocks.includes(g.unlock)&&p.every((v,a)=>Math.abs(v-g.position[a])<g.size[a]/2))) return false;
  }
  return true;
}
export function useItem(state, itemId, targetId, position) {
  if (!state.inventory.includes(itemId)) return { ok: false, message: 'You need to find that object first.' };
  const target = HOTSPOTS.find(h => h.id === targetId);
  if (target && (!position || !interactionReachable(position,target.position,state))) return { ok:false, message:'Move within six meters of the mechanism, with a clear path to it.' };
  if (!target || target.item !== itemId) return { ok: false, message: 'Those objects do not fit together. Examine the mechanism for a clue.' };
  if (state.unlocks.includes(target.unlock)) return { ok: false, message: 'This mechanism is already working.' };
  state.unlocks.push(target.unlock);
  return { ok: true, message: target.success };
}
export function collectPart(state, id, parts) {
  const part=parts.find(c=>c.id===id);
  if (!part || state.parts.includes(id)) return {ok:false,message:'This fragment is already catalogued.'};
  state.parts.push(id);
  const completed=completeMechanisms(state),count=parts.filter(p=>p.set===part.set&&state.parts.includes(p.id)).length;
  return{ok:true,message:completed.length?`${completed[0].name} automatically restored! +${completed[0].credits} credits. Added to Objects.`:`${part.name} recovered. ${count} / 10 matching pieces.`};
}
export function hazardDamage(region, owned, dt) {
  return region.hazard && !owned.includes(region.hazard) ? ({ heat: 9, cold: 6, radiation: 8 }[region.hazard] || 0) * dt : 0;
}
export function closestInteractable(position, state, parts) {
  const objects = [
    ...CHESTS.filter(c => !state.opened.includes(c.id)).map(c => ({ ...c, kind: 'chest' })),
    ...HOTSPOTS.map(h => ({ ...h, kind: 'hotspot' })),
    ...parts.filter(c => !state.parts.includes(c.id)).map(c => ({ ...c, kind: 'part' })),
    ...DISCOVERIES.filter(d=>!state.facts.includes(d.fact)&&(!d.requires||state.unlocks.includes(d.requires))).map(d=>({...d,kind:'evidence'})),
  ];
  let nearest = null, best = 6;
  for (const object of objects) {
    const distance = Math.hypot(...position.map((v,i) => v - object.position[i]));
    if (distance < best && interactionReachable(position,object.position,state)) { best = distance; nearest = object; }
  }
  return nearest;
}
