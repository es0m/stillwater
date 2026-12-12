import { interactionReachable, DISCOVERIES, STORY, missionPoints } from './expedition.js';

export const ENDINGS=[
  {id:'voice',title:'The answering voice',action:'Answer the light',scene:'voice',duration:16,
    consequence:'The lake answers your lamp. Blue decoy signals pulse near the real route.',
    captions:['Two short flashes. Something answers.','Your breathing returns through the chamber speakers.','The chained iris opens. "Welcome back."','It remembers the diver. Even when the diver forgets.']},
  {id:'reflection',title:'The diver behind the glass',action:'Approach the observation glass',scene:'reflection',duration:16,
    consequence:'An echo diver waits at labyrinth junctions. Its amber lamp marks a real passage.',
    captions:['A diver behind the observation glass copies every movement.','You stop. The reflection does not.','It turns toward daylight, leaving you behind the glass.','At dawn, someone wearing your suit steps onto the dock.']},
  {id:'containment',title:'The containment vessel',action:'Pull emergency isolation',scene:'containment',duration:18,
    consequence:'Emergency lamps and broken collars expose the containment installation.',
    captions:['Emergency shutters close around the spring.','The works were only the uppermost restraint.','The entire lake is a containment vessel.','SURVEY CYCLE RESTARTING. The thing inside is still awake.']},
  {id:'rewind',title:'The valley resets',action:'Engage the ancient mechanism',scene:'rewind',duration:18,
    consequence:'Clockwork echoes remain. The next mechanism layout and maze are different.',
    captions:['Your restored instruments fit a machine older than the flood.','The gears turn. Sediment begins to fall upward.','Night unravels into morning. The lake rewinds.','A fresh tally beside Vale\'s name. This has happened before.']},
  {id:'invitation',title:'The rescue invitation',action:'Transmit the rescue code',scene:'invitation',duration:18,
    consequence:'False rescue beacons gather near the station. A silhouette watches from below.',
    captions:['Broken restraints. An empty shell. The chamber was a nursery.','Your radio reports a visitor waiting at the field station.','A shadow passes between you and the surface.','The station lantern flashes your signal. No one is holding it.']},
  {id:'drain',title:'The last plug',action:'Pull the giant drain plug',scene:'drain',duration:24,
    consequence:'An abandoned drain collar and its broken chain have washed up beside the station.',
    captions:['Behind the sluice is a plug the size of a diving bell. You pull.','The current turns. The entire lake begins to empty.','Every diver is caught in the same spiral. There is nothing left to hold.','The last water takes you with it. Somewhere above, the chain falls silent.']},
  {id:'rupture',title:'Do not pull',action:'Pull the second lever marked DO NOT PULL',scene:'rupture',duration:24,
    warning:'DO NOT PULL. Geological containment release.',
    consequence:'A scorched fault marker and a broken red lever remain on the shore.',
    captions:['A second lever. Two words: DO NOT PULL.','The valley shudders. A fault tears the lake bed apart.','Heat rises from the rift. The water flashes into steam.','Your silhouette disappears with the lake. The warning was not a joke.']},
  {id:'reset',title:'Who is holding the controls?',action:'Press the RESET button',scene:'reset',duration:24,
    warning:'this will reset your stats, your player will start all over again',
    consequence:'A disconnected reset console waits at camp. Its screen reads: I REMEMBER YOU.',
    captions:['this will reset your stats, your player will start all over again','You press RESET. The viewpoint begins to pull away.','Your diver turns around. Not toward the exit. Toward you.','For the first time, the diver sees who has been holding the controls.']},
  {id:'singularity',title:'The lake was never the whole world',action:'Release the black-hole anchor',scene:'singularity',duration:26,
    consequence:'An impossible black lens floats above a ring of pale stones near camp.',
    captions:['A black point opens beyond the sluice. The horizon turns white.','Water, trees, shore and station spiral toward the same impossible center.','Nothing remains but the dark between the stars.','A familiar morning at the field station. Were the stars always there?']},
  {id:'starship',title:'The Cathedral was an engine',action:'Authorize Cathedral launch',scene:'starship',duration:34,
    warning:'The Cathedral and sections of the lake will depart. This expedition will end.',
    consequence:'A shed Cathedral nozzle petal rests beside the station. Its stone crust hides a star chart.',
    captions:['The Cathedral. The same weathered rock, the same shaft of sunlight. Seams open beneath the stone.',
      'The outcrop turns over into an enormous rocket engine. Sections of lake and shoreline begin to rotate upright.',
      'A ship assembles around the Cathedral. Ignition. White water races across the lake as the vessel lifts.',
      'The lake-shaped ship leaves for the stars. Dawn returns to the field station. One stone petal remains.']},
];
export function profileFrom(data){
  const p=data?.profile||{};
  const rebirths=Number.isSafeInteger(p.rebirths)&&p.rebirths>=0&&p.rebirths<1000000?p.rebirths:0;
  const strings=v=>[...new Set((Array.isArray(v)?v:[]).filter(s=>typeof s==='string'&&/^[a-z0-9-]{1,60}$/.test(s)))];
  const pending=p.pending&&p.pending.cycle===rebirths&&ENDINGS.some(e=>e.id===p.pending.ending)?{cycle:rebirths,ending:p.pending.ending}:null;
  return {rebirths,endings:strings(p.endings),evidence:strings(p.evidence),relics:strings(p.relics),catalogue:strings(p.catalogue),recordings:[...new Set((Array.isArray(p.recordings)?p.recordings:[]).filter(n=>Number.isSafeInteger(n)&&n>=0))],
    lastEnding:ENDINGS.some(e=>e.id===p.lastEnding)?p.lastEnding:null,difficulty:p.difficulty==='challenging'?'challenging':'standard',pending,returning:p.returning===true};
}
export function canEnd(state,position){
  return !state.profile?.pending&&state.facts.includes('vale-found')&&state.facts.includes('heart-seen')&&state.unlocks.includes('sluice-open')
    &&interactionReachable(position,DISCOVERIES.find(d=>d.id==='heart').position,state);
}
export function beginEnding(state,id,position){
  if(!ENDINGS.some(e=>e.id===id)||!canEnd(state,position))return null;
  state.profile=profileFrom(state);
  state.profile.pending={cycle:state.profile.rebirths,ending:id};
  return {...state.profile.pending};
}
export function completeEnding(state,receipt,newRun){
  const p=profileFrom(state),pending=p.pending;
  if(!pending||!receipt||receipt.cycle!==p.rebirths||receipt.cycle!==pending.cycle||receipt.ending!==pending.ending)return null;
  const next=newRun();
  next.profile={...p,rebirths:p.rebirths+1,pending:null,returning:true,lastEnding:pending.ending,
    endings:[...new Set([...p.endings,pending.ending])],
    evidence:[...new Set([...p.evidence,...state.facts])],
    recordings:[...new Set([...p.recordings,...STORY.filter(c=>storyAvailable(c,{...state,points:missionPoints(state)})).map(c=>c.points)])],
    relics:[...new Set([...p.relics,...state.collected])]};
  return next;
}
export function storyAvailable(chapter,state){
  return state.missions&&chapter.points<=state.points&&(chapter.requires||[]).every(f=>state.facts.includes(f)||state.profile?.evidence.includes(f));
}
