import { MAZES, floorHeight } from './world-data.js';

const relayPoint=([x,y,z])=>[x,Math.min(-1.5,Math.max(y,floorHeight(x,z)+3)),z];

export const CHALLENGE_ZONES=[
  {id:'kelp-relay',name:'Kelp Relay',anchor:relayPoint([8,-3,114]),radius:48,seconds:75,reward:8,cooldown:120,mode:'swim',
    description:'Solo relay: swim through four numbered survey rings in order. Other divers will opt in individually when multiplayer is added.',
    points:[[8,-6,111],[16,-9,99],[5,-12,88],[-7,-8,101]].map(relayPoint)},
  {id:'cathedral-resonance',name:'Cathedral Resonance',anchor:[-73,-24,0],radius:65,seconds:90,reward:12,cooldown:180,mode:'interact',
    description:'Remember the resonator sequence: BLUE, GREEN, AMBER, VIOLET. Approach and press E. A wrong resonator ends the attempt.',
    points:[[-102,-22,-17],[-86,-22,-17],[-86,-22,1],[-102,-22,1]],order:[0,2,1,3]},
  {id:'labyrinth-survey',name:'Labyrinth Survey',anchor:MAZES[0].point(62),radius:160,seconds:180,reward:20,cooldown:300,mode:'swim',
    description:'Navigate the real branching maze: central survey marker, far survey marker, then return to the entrance. Walls remain solid.',
    points:[MAZES[0].point(31),MAZES[0].point(0),MAZES[0].point(62)]},
];
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
export function challengesFrom(data){
  const readyAt={};
  for(const z of CHALLENGE_ZONES)if(Number.isFinite(data?.readyAt?.[z.id])&&data.readyAt[z.id]>=0)readyAt[z.id]=data.readyAt[z.id];
  return {readyAt};
}
export function createChallenges({state,commit=()=>true,now=()=>Date.now()}){
  state.challenges=challengesFrom(state.challenges);
  let active=null,message='';
  function enroll(id,position){
    const zone=CHALLENGE_ZONES.find(z=>z.id===id);
    if(active)return {ok:false,message:'Finish or cancel your active challenge first.'};
    if(!zone||position[1]>=-.8||distance(position,zone.anchor)>5)return {ok:false,message:'Swim to this zone buoy to opt in.'};
    const wait=Math.ceil(((state.challenges.readyAt[id]||0)-now())/1000);
    if(wait>0)return {ok:false,message:`Research reward recovering: ${wait} seconds remaining.`};
    active={id,index:0,countdown:3,remaining:zone.seconds};
    message='Challenge starts in 3 seconds.';
    return {ok:true,message};
  }
  function cancel(reason='Challenge cancelled. No credits awarded.'){active=null;message=reason;return {ok:true,message};}
  function point(){if(!active)return null;const z=CHALLENGE_ZONES.find(z=>z.id===active.id);return z.points[z.order?.[active.index]??active.index];}
  function advance(){
    const zone=CHALLENGE_ZONES.find(z=>z.id===active.id);
    if(active.index+1<zone.points.length){active.index++;message=`${zone.name}: checkpoint ${active.index} / ${zone.points.length}.`;return {ok:true,message};}
    const next=structuredClone(state);
    next.credits+=zone.reward;
    next.challenges.readyAt[zone.id]=now()+zone.cooldown*1000;
    next.profile.catalogue=[...new Set([...(next.profile.catalogue||[]),`trophy-${zone.id}`])];
    if(!commit(next)){message='Storage unavailable. No reward committed; retry the final checkpoint.';return {ok:false,message};}
    Object.assign(state,next);active=null;message=`${zone.name} complete. +${zone.reward} credits and a permanent research trophy.`;
    return {ok:true,message,completed:zone.id};
  }
  function interact(position){
    if(!active)return null;
    const zone=CHALLENGE_ZONES.find(z=>z.id===active.id);
    if(zone.mode!=='interact'||active.countdown>0)return null;
    const index=zone.points.findIndex(p=>distance(position,p)<3);
    if(index<0)return null;
    if(index!==(zone.order?.[active.index]??active.index))return cancel('Wrong resonator. Review BLUE, GREEN, AMBER, VIOLET and opt in again.');
    return advance();
  }
  function update(dt,position){
    if(!active||!Number.isFinite(dt)||dt<=0)return null;
    const zone=CHALLENGE_ZONES.find(z=>z.id===active.id);
    if(position[1]>=-.8||distance(position,zone.anchor)>zone.radius)return cancel('You left the challenge zone. No credits awarded.');
    dt=Math.min(.1,dt);
    if(active.countdown>0){active.countdown=Math.max(0,active.countdown-dt);return null;}
    active.remaining=Math.max(0,active.remaining-dt);
    if(active.remaining<=0)return cancel('Time expired. No credits awarded; opt in to try again.');
    if(zone.mode==='swim'&&distance(position,point())<2.6)return advance();
    return null;
  }
  return {enroll,cancel,interact,update,point,get active(){return active?{...active}:null;},get message(){return message;},
    nearby(position){return CHALLENGE_ZONES.find(z=>distance(position,z.anchor)<5)||null;}};
}
