export const RESEARCH_STATION={position:[3,2.5,137],radius:8};
export const RESEARCH_EQUIPMENT=[
  {id:'capture-net',name:'Research capture net',cost:4,requires:[],symbol:'NET',description:'Wide, forgiving 5 m capture pulse. 0.9 stun; 2.4 s recovery. Animals remain alive.'},
  {id:'stun-trident',name:'Padded stun trident',cost:8,requires:['capture-net'],symbol:'III',description:'Precise 4 m electrical contact. 1.4 stun; 1.1 s recovery. No lethal prongs.'},
  {id:'tether-harpoon',name:'Reusable tether harpoon',cost:14,requires:['stun-trident'],symbol:'-->',description:'Narrow 20 m tranquilizing tether. 2.2 stun; 2.8 s recovery. No ammunition purchases.'},
  {id:'fast-fins',name:'Sprint research flippers',cost:16,requires:['fins'],symbol:'>>',description:'13 m/s unladen swimming versus current fins at 10 m/s. Sprinting uses more oxygen.'},
  {id:'dive-scooter',name:'Motorized dive scooter',cost:35,requires:['fast-fins','rebreather'],symbol:'DPV',description:'16 m/s powered travel; 6 m/s towing a large animal. Includes a full 500 s battery (280 s towing). Paid station recharging.'},
  {id:'lamp-cell-survey',name:'Survey lamp battery',cost:6,requires:['lamp'],symbol:'360',description:'360 active seconds. Upgrade preserves remaining energy; recharge at the station.'},
  {id:'lamp-cell-expedition',name:'Expedition lamp battery',cost:12,requires:['lamp-cell-survey'],symbol:'720',description:'720 active seconds. Upgrade preserves remaining energy; recharge at the station.'},
];
export const RESEARCH_TOOLS={
  'capture-net':{range:5,spread:.6,power:.9,cooldown:2.4},
  'stun-trident':{range:4,spread:.28,power:1.4,cooldown:1.1},
  'tether-harpoon':{range:20,spread:.07,power:2.2,cooldown:2.8},
};
const habitats=['reef','ice','thermal','chemical'];
export const SPECIMEN_TYPES=[
  {id:'barramundi',name:'Lake barramundi',large:false,reward:3,stun:.8,respawn:45},
  {id:'hollow-fish',name:'Hollow sentinel fish',large:true,reward:18,stun:4,respawn:150},
  {id:'sturgeon',name:'The Keeper sturgeon',large:true,reward:25,stun:5,respawn:150},
  ...habitats.flatMap(h=>['moray','crab','octopus'].map(species=>({id:`${h}-${species}-juvenile`,name:`${h} juvenile ${species}`,large:false,reward:h==='reef'?5:7,stun:1.5,respawn:60}))),
  ...[['reef','moray'],['ice','octopus'],['thermal','crab'],['chemical','octopus']].map(([h,species])=>({id:`${h}-${species}-guardian`,name:`${h} den guardian ${species}`,large:true,reward:35,stun:6,respawn:240})),
];
const finite=(v,fallback,max)=>Number.isFinite(v)?Math.max(0,Math.min(max,v)):fallback;
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
export function atResearchStation(position){return position[1]>-.8&&distance(position,RESEARCH_STATION.position)<=RESEARCH_STATION.radius;}
export function lampCapacity(owned){return owned.includes('lamp-cell-expedition')?720:owned.includes('lamp-cell-survey')?360:180;}
export function researchFrom(data,owned=[]){
  const r=data||{},timers={};
  for(const [id,time]of Object.entries(r.respawns||{}))if(/^[a-z0-9-]{1,100}$/.test(id)&&Number.isFinite(time)&&time>=0)timers[id]=time;
  return {lampSeconds:finite(r.lampSeconds,lampCapacity(owned),lampCapacity(owned)),scooterCharge:finite(r.scooterCharge,owned.includes('dive-scooter')?1:0,1),
    tool:Object.keys(RESEARCH_TOOLS).includes(r.tool)&&owned.includes(r.tool)?r.tool:RESEARCH_EQUIPMENT.find(g=>g.id in RESEARCH_TOOLS&&owned.includes(g.id))?.id||null,
    powered:r.powered===true&&owned.includes('dive-scooter'),surfaceAuto:r.surfaceAuto===true,respawns:timers};
}
export function oxygenRefillQuote(oxygen){return Math.ceil(Math.max(0,100-oxygen)/25);}
export function createResearch({state,commit=()=>true,field=()=>-Infinity,now=()=>Date.now()}){
  state.research=researchFrom(state.research,state.owned);
  const actors=[],cargo=[];
  let clock=0,nextStrike=0,lampBudget=0,scooterBudget=0,lastEffect=null,powerBlocked=false;
  function transact(change){
    const next=structuredClone(state),result=change(next);
    if(result?.ok===false)return result;
    if(!commit(next))return {ok:false,message:'Storage unavailable. Transaction cancelled; nothing spent or awarded.'};
    Object.assign(state,next);
    return result||{ok:true};
  }
  function add({id,type,position,setState,hitRadius=.5,model}){
    const definition=SPECIMEN_TYPES.find(s=>s.id===type);
    if(!definition||actors.some(a=>a.id===id))throw new Error(`Unknown or duplicate research animal: ${id}/${type}`);
    const actor={id,type,definition,position,setState,hitRadius,model,phase:(state.research.respawns[id]||0)>now()?'respawning':'active',stun:0,until:0};
    actors.push(actor);setState?.(actor.phase);return actor;
  }
  function line(a,b){
    const steps=Math.ceil(distance(a,b)/.45);
    for(let i=1;i<=steps;i++)if(field(...a.map((v,j)=>v+(b[j]-v)*i/steps))>-.1)return false;
    return true;
  }
  function strike(origin,direction){
    const tool=RESEARCH_TOOLS[state.research.tool];
    if(!tool||!state.owned.includes(state.research.tool))return {ok:false,message:'Purchase and select a non-lethal tool at Equipment (B).'};
    if(origin[1]>=-.8)return {ok:false,message:'Research tools operate underwater only.'};
    if(clock<nextStrike)return {ok:false,message:'Tool recovering.'};
    const length=Math.hypot(...direction);
    if(!length)return {ok:false,message:'Aim at an animal.'};
    nextStrike=clock+tool.cooldown;
    let target=null,best=Infinity;
    for(const actor of actors){
      if(actor.phase!=='active'&&actor.phase!=='stunned')continue;
      const p=actor.position(),d=distance(origin,p),dot=p.reduce((s,v,i)=>s+(v-origin[i])*direction[i]/length,0)/Math.max(.001,d);
      if(d>tool.range+actor.hitRadius||dot<.35||dot<Math.cos(tool.spread)&&d*Math.sqrt(Math.max(0,1-dot*dot))>actor.hitRadius||d>=best||!line(origin,p))continue;
      target=actor;best=d;
    }
    lastEffect={origin:[...origin],target:target?[...target.position()]:origin.map((v,i)=>v+direction[i]/length*tool.range),tool:state.research.tool,until:clock+.35};
    if(!target)return {ok:false,message:'Missed. Aim at the animal; rock blocks the research pulse.'};
    target.stun=Math.min(target.definition.stun,target.stun+tool.power);
    if(target.stun>=target.definition.stun){target.phase='stunned';target.until=clock+(target.definition.large?50:24);target.setState?.('stunned');}
    return {ok:true,target:target.id,message:target.phase==='stunned'?`${target.definition.name} stunned, alive. Approach and press E to collect.`:`${target.definition.name}: ${Math.round(target.stun/target.definition.stun*100)}% stun.`,stunned:target.phase==='stunned'};
  }
  function nearby(position){
    return actors.filter(a=>a.phase==='stunned'&&distance(position,a.position())<3+a.hitRadius&&line(position,a.position())).sort((a,b)=>distance(position,a.position())-distance(position,b.position()))[0]||null;
  }
  function collect(position){
    const actor=nearby(position);
    if(!actor)return {ok:false,message:'Approach a stunned live animal first.'};
    if(actor.definition.large&&(!state.owned.includes('dive-scooter')||state.research.scooterCharge+scooterBudget<.025))return {ok:false,message:'A large live specimen needs a charged motorized scooter (or cooperative divers in future multiplayer).'};
    if(cargo.some(a=>a.definition.large)||actor.definition.large&&cargo.length||cargo.length>=3)return {ok:false,message:'Carry three small specimens or one large specimen. Deliver or release your current cargo first.'};
    const result=transact(next=>{
      next.research.respawns[actor.id]=now()+actor.definition.respawn*1000;
      return {ok:true,message:`Live ${actor.definition.name} secured. Return physically to the retrieval station; rescue forfeits cargo.`};
    });
    if(result.ok){actor.phase='carried';actor.setState?.('carried');cargo.push(actor);}
    return result;
  }
  function deliver(position){
    if(!atResearchStation(position))return {ok:false,message:'Bring live cargo to the field-station retrieval dock.'};
    if(!cargo.length)return {ok:false,message:'No live specimens to submit.'};
    const reward=cargo.reduce((s,a)=>s+a.definition.reward,0),types=cargo.map(a=>`specimen-${a.type}`);
    const result=transact(next=>{
      next.credits+=reward;next.profile.catalogue=[...new Set([...(next.profile.catalogue||[]),...types])];
      return {ok:true,message:`${cargo.length} live specimen${cargo.length===1?'':'s'} received for research and release. +${reward} credits.`,reward};
    });
    if(result.ok)release();
    return result;
  }
  function release(){
    for(const actor of cargo){actor.phase='respawning';actor.stun=0;actor.setState?.('respawning');}
    cargo.length=0;
  }
  function purchase(id){
    const gear=RESEARCH_EQUIPMENT.find(g=>g.id===id);
    return transact(next=>{
      if(!gear||next.owned.includes(id)||!gear.requires.every(r=>next.owned.includes(r))||next.credits<gear.cost)return {ok:false,message:'Equipment is unavailable, already owned or unaffordable.'};
      next.credits-=gear.cost;next.owned.push(id);
      if(id in RESEARCH_TOOLS)next.research.tool=id;
      if(id==='dive-scooter')next.research.scooterCharge=1;
      return {ok:true,message:`${gear.name} purchased.`};
    });
  }
  function configure(key,value){
    return transact(next=>{
      if(key==='tool'&&(!RESEARCH_TOOLS[value]||!next.owned.includes(value))||key==='powered'&&!next.owned.includes('dive-scooter')||!['tool','powered','surfaceAuto'].includes(key))return {ok:false,message:'Purchase this equipment first.'};
      next.research[key]=key==='tool'?value:value===true;return {ok:true};
    });
  }
  function recharge(kind,position){
    if(!['scooter','lamp'].includes(kind))return {ok:false,message:'Unknown rechargeable equipment.'};
    if(!atResearchStation(position))return {ok:false,message:'Recharging is available at the retrieval station only.'};
    const scooter=kind==='scooter',capacity=scooter?1:lampCapacity(state.owned),remaining=scooter?state.research.scooterCharge+scooterBudget:state.research.lampSeconds+lampBudget;
    const cost=Math.ceil((scooter?6:capacity/90)*Math.max(0,capacity-remaining)/capacity-1e-8);
    const result=transact(next=>{
      if(!next.owned.includes(scooter?'dive-scooter':'lamp')||!cost||next.credits<cost)return {ok:false,message:cost?'Purchase the equipment and enough recharge credits first.':'Already fully charged.'};
      next.credits-=cost;if(scooter)next.research.scooterCharge=1;else next.research.lampSeconds=capacity;
      return {ok:true,message:`${scooter?'Scooter':'Lamp'} recharged for ${cost} credits.`,cost};
    });
    if(result.ok){if(scooter)scooterBudget=0;else lampBudget=0;}
    return result;
  }
  function refillOxygen(oxygen,position,{indoors=false}={}){
    if(atResearchStation(position)||!state.profile.rebirths)return {ok:true,oxygen:100,cost:0};
    if(position[1]<-.8||indoors||!state.research.surfaceAuto)return {ok:false,oxygen,message:'After rebirth, refill at the station or enable paid open-surface auto-refill.'};
    const cost=oxygenRefillQuote(oxygen);
    if(!cost)return {ok:true,oxygen,cost:0};
    const result=transact(next=>{
      if(next.credits<cost)return {ok:false,message:'Not enough credits for surface oxygen. Return to the station.'};
      next.credits-=cost;return {ok:true,cost,oxygen:100};
    });
    return {...result,oxygen:result.ok?100:oxygen};
  }
  function movement(underwater,boosting=false){
    const towing=cargo.some(a=>a.definition.large),powered=!powerBlocked&&underwater&&state.owned.includes('dive-scooter')&&(state.research.powered||towing)&&state.research.scooterCharge+scooterBudget>0;
    const base=towing&&!powered?0:powered?(towing?6:16):underwater&&state.owned.includes('fast-fins')?13:state.owned.includes('fins')?10:7;
    return {powered,towing,speed:base*(boosting?(powered?1.15:1.7):1)*(towing?1:Math.max(.7,1-cargo.length*.08)),drain:powered?(boosting?1.4:1)/(towing?280:500):0};
  }
  function tick(dt,{position,moving=false,lamp=false,boosting=false,indoors=false}){
    if(!Number.isFinite(dt)||dt<=0)return {lamp:false};
    dt=Math.min(.1,dt);clock+=dt;
    for(const actor of actors){
      if(actor.phase==='respawning'&&(state.research.respawns[actor.id]||0)<=now()){actor.phase='active';actor.stun=0;actor.setState?.('active');}
      if(actor.phase==='stunned'&&actor.until<=clock){actor.phase='active';actor.stun=0;actor.setState?.('active');}
      if(actor.phase==='active')actor.stun=Math.max(0,actor.stun-dt*.06);
    }
    powerBlocked=false;
    const motion=movement(position[1]<.3,boosting),useLamp=lamp&&(position[1]<-.3||indoors)&&state.owned.includes('lamp');
    let lampOn=useLamp;
    if(useLamp&&lampBudget<dt&&state.research.lampSeconds>0||motion.powered&&moving&&scooterBudget<dt*motion.drain){
      const result=transact(next=>{
        const lampReserve=useLamp&&lampBudget<dt?Math.min(1,next.research.lampSeconds):0;
        const scooterReserve=motion.powered&&moving&&scooterBudget<dt*motion.drain?Math.min(motion.drain,next.research.scooterCharge):0;
        next.research.lampSeconds-=lampReserve;next.research.scooterCharge-=scooterReserve;
        return {ok:true,lampReserve,scooterReserve};
      });
      if(result.ok){lampBudget+=result.lampReserve;scooterBudget+=result.scooterReserve;}else {lampOn=false;powerBlocked=true;}
    }
    if(useLamp){lampOn=lampOn&&lampBudget>0;lampBudget=Math.max(0,lampBudget-dt);}
    if(motion.powered&&moving)scooterBudget=Math.max(0,scooterBudget-dt*motion.drain);
    let dropped=false;
    if(motion.towing&&state.research.scooterCharge+scooterBudget<=0){release();dropped=true;}
    return {lamp:lampOn,dropped};
  }
  function canTow(position){
    if(!cargo.some(a=>a.definition.large))return true;
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
      const length=Math.hypot(x,y,z)||1;
      if(field(...position.map((v,i)=>v+[x,y,z][i]/length*2))>-.15)return false;
    }
    return true;
  }
  return {actors,cargo,add,strike,nearby,collect,deliver,release,purchase,configure,recharge,refillOxygen,movement,tick,canTow,
    get lampRemaining(){return state.research.lampSeconds+lampBudget;},get scooterRemaining(){return Math.min(1,state.research.scooterCharge+scooterBudget);},
    get effect(){return lastEffect&&lastEffect.until>clock?lastEffect:null;},
    get status(){return actors.map(a=>({id:a.id,type:a.type,phase:a.phase,stun:a.stun,needed:a.definition.stun,position:[...a.position()]}));}};
}
