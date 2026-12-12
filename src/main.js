import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createScene } from './scene.js';
import { REGIONS, REEF_GARDENS, EQUIPMENT, SHOP_EQUIPMENT, DIVING_SUITS, AZURE_EYE, PLANE, CAVES, MAZES, caveAt, clamp, floorHeight, walkingFloor, regionAt, canEnter, makeRelics, purchase, swimStep, solidDensity, lightAt, nearEye, equipmentReady, depthSuit, oxygenTank, oxygenUse } from './world-data.js';
import { ITEMS, CHESTS, HOTSPOTS, DISCOVERIES, MISSIONS, discoverEvidence, newExpeditionState, updateMissions, missionPoints, openChest, useItem, collectPart, completeMechanisms, migrateFragments, hazardDamage, closestInteractable, interactionReachable, magneticReading } from './expedition.js';
import { missionPanel, inventoryPanel } from './expedition-ui.js';
import { MECHANISMS } from './relic-data.js';
import { headingFromDirection, relativeBearing, chartProjection } from './navigation.js';
import { SAVE_KEY, CYCLE, WORLD_SEED, CONSEQUENCE } from './cycle.js';
import { ENDINGS, profileFrom, canEnd, beginEnding, completeEnding } from './endings.js';
import { RESEARCH_EQUIPMENT, RESEARCH_TOOLS, RESEARCH_STATION, createResearch, researchFrom, lampCapacity, atResearchStation } from './research.js';
import { CHALLENGE_ZONES, createChallenges, challengesFrom } from './challenges.js';
import { collectibleRegistry, recordCatalogue, endingBadges } from './catalogue.js';
import { createResearchVisuals } from './research-visuals.js';
import { MOUNTAIN_CAVES, MOUNTAIN_CAVE_REGIONS, PREHISTORIC_RELICS, mountainCaveAt } from './mountain-caves.js';

const $ = id => document.getElementById(id);
const ALL_EQUIPMENT=[...SHOP_EQUIPMENT,...RESEARCH_EQUIPMENT];
const relicData=[...makeRelics(),...PREHISTORIC_RELICS],catalogue=collectibleRegistry(relicData);
function freshState(){return {credits:0,owned:[],collected:[],visited:['shallows'],complete:false,...newExpeditionState(),profile:profileFrom(null),research:researchFrom(null),challenges:challengesFrom(null)};}
function readSave(){
  try{
    const data=JSON.parse(localStorage.getItem(SAVE_KEY));
    if(!data || !Array.isArray(data.owned) || !Array.isArray(data.collected))return freshState();
    const extra=newExpeditionState();
    data.parts=migrateFragments(data);
    if(data.owned.includes('suit'))for(const suit of DIVING_SUITS)if(!data.owned.includes(suit.id))data.owned.push(suit.id);
    const allowed={inventory:ITEMS.map(i=>i.id),opened:CHESTS.map(c=>c.id),parts:Array.from({length:80},(_,i)=>`part-${i}`),mechanisms:MECHANISMS.map(m=>m.id),unlocks:HOTSPOTS.map(h=>h.unlock),facts:['azure-eye','sturgeon','plane',...DISCOVERIES.map(d=>d.fact)],missions:MISSIONS.map(m=>m.id)};
    for(const key of Object.keys(extra))extra[key]=[...new Set((Array.isArray(data[key])?data[key]:[]).filter(v=>allowed[key].includes(v)))];
    const owned=ALL_EQUIPMENT.filter(e=>data.owned.includes(e.id)).map(e=>e.id);
    return {credits:clamp(Number(data.credits)||0,0,100000),owned,collected:data.collected.filter(v=>typeof v==='string'),visited:[...REGIONS,...MOUNTAIN_CAVE_REGIONS].filter(r=>data.visited?.includes(r.id)).map(r=>r.id),complete:data.complete===true,...extra,profile:profileFrom(data),research:researchFrom(data.research,owned),challenges:challengesFrom(data.challenges)};
  }catch{return freshState();}
}
let state=readSave(), saveAvailable=true;
updateMissions(state);
function commitState(next){recordCatalogue(next,catalogue);try{localStorage.setItem(SAVE_KEY,JSON.stringify(next));saveAvailable=true;return true;}catch{saveAvailable=false;return false;}}
function save(){return commitState(state);}
if(completeMechanisms(state).length){updateMissions(state);save();}
recordCatalogue(state,catalogue);
const research=createResearch({state,commit:commitState,field:solidDensity});
const challenges=createChallenges({state,commit:commitState});
let graphics;
try{graphics=createScene($('world'),relicData);}
catch(error){
  document.body.classList.remove('booting');
  $('loading').remove();
  const box=document.createElement('div');box.id='error-message';
  const title=document.createElement('h1');title.textContent='A little more graphics power.';
  const text=document.createElement('p');text.textContent='Stillwater needs WebGL graphics (WebGL 1 or 2). Enable hardware acceleration and reopen this page in Chrome, Edge, Firefox or Safari.';
  box.append(title,text);document.body.append(box);console.error(error);throw error;
}
const {camera,renderer}=graphics;
graphics.connectResearch(research);
const researchVisuals=createResearchVisuals(graphics.scene,camera,graphics.materials,research,challenges);
for(const id of state.collected)graphics.removeRelic(id);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.dampingFactor=.045;orbit.minDistance=18;orbit.maxDistance=330;orbit.maxPolarAngle=Math.PI*.48;orbit.target.set(0,-5,0);orbit.enabled=false;
let mode='intro', selected=0, preview=null, paused=false, modalType=null, oxygen=100, health=100, lamp=false, hour=9.0, cycle=true, murk=.15, nearest=null, nearestObject=null, interactionTarget=null, toastTimer, last=performance.now(), elapsed=0, velocityY=0;
let wildlifeWarning=null,effectiveLamp=false;
const keys=new Set(), quaternion=new THREE.Euler(0,0,0,'YXZ');
const compassDirection=new THREE.Vector3();
let heading=0,magnet=null;
let evidenceTarget=null,finale=null;
const position=new THREE.Vector3(0,4.3,132);
let yaw=0,pitch=-.12,drag=null,region=REGIONS[0],hudElapsed=0;
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion=motionPreference.matches;
motionPreference.addEventListener('change',e=>reducedMotion=e.matches);
const touch=matchMedia('(pointer:coarse)').matches;
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200);}
function requestControl(){
  paused=false;$('pause').hidden=true;
  if(!touch) {
    try {const result=renderer.domElement.requestPointerLock();result?.catch(()=>toast('Mouse capture unavailable. Drag the scene to look around.'));} catch {toast('Drag the scene to look around.');}
  }
}
function pause(){if(mode!=='play'||$('panel').open)return;paused=true;keys.clear();$('pause').hidden=false;if(document.pointerLockElement)document.exitPointerLock();}
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement && mode==='play'&&!$('panel').open)pause();});
function enterWater(){
  research.release();challenges.cancel();
  mode='play';preview=null;orbit.enabled=false;selected=0;
  document.body.className='playing';$('hud').hidden=false;$('overview-controls').hidden=true;
  position.set(0,4.3,132);yaw=0;pitch=-.12;oxygen=100;health=100;velocityY=0;wildlifeWarning=null;
  camera.position.copy(position);requestControl();updateHUD();
  toast(touch?'Drag to look. Use the on-screen arrows to swim.':'Walk off the dock. WASD to swim, Space / C to change depth. Recover artifacts and complete bronze instruments to fund equipment.');
}
function overview(index=null){
  if(document.pointerLockElement)document.exitPointerLock();
  mode='overview';paused=false;$('pause').hidden=true;$('hud').hidden=true;document.body.className='overview';$('overview-controls').hidden=false;
  orbit.enabled=true;preview=index;
  orbit.minDistance=18;orbit.maxDistance=330;orbit.maxPolarAngle=Math.PI*.48;
  if(index===null){orbit.maxDistance=650;camera.position.set(340,310,390);orbit.target.set(0,-25,-130);}
  else if(index==='eye'){
    camera.position.set(AZURE_EYE.center[0]+37,43,AZURE_EYE.center[2]+48);orbit.target.set(...AZURE_EYE.center);
    toast('Azure Eye / Gozo-inspired limestone sinkhole. Descend to 11 m and swim through the eastern arch.');
  }else if(index==='plane'){
    camera.position.set(PLANE.position[0]+22,PLANE.position[1]+13,PLANE.position[2]+26);orbit.target.set(...PLANE.position);
    toast('The Wayfarer / a sunken survey aircraft. Ten scattered parts rebuild its course computer.');
  }else{
    const r=REGIONS[index],insideCave=CAVES.some(c=>c.id===r.id);
    if(insideCave){orbit.minDistance=4;orbit.maxDistance=18;orbit.maxPolarAngle=Math.PI*.9;}
    camera.position.set(r.target[0]+(insideCave?8:22),r.target[1]+(insideCave?2:9),r.target[2]+(insideCave?12:26));orbit.target.set(...r.target);
    const maze=r.id==='maze'?MAZES[0]:r.id==='vault'?MAZES[1]:null;
    if(maze){camera.position.set(...maze.point(0));orbit.target.set(...maze.point([...maze.passages[0]][0]));}
    toast(`${r.name} / preview only. Equipment is required during expeditions.`);
  }
  orbit.update();
}
function returnCamp(){
  research.release();challenges.cancel();
  position.set(0,4.3,132);oxygen=100;health=100;velocityY=0;yaw=0;pitch=-.12;preview=null;wildlifeWarning=null;camera.position.copy(position);
  toast('Back at the field station. Air refilled; unsubmitted live cargo released without reward. G: retrieval and paid recharging. B: equipment.');
}
function updateCards(){
  $('region-cards').innerHTML=REGIONS.map((r,i)=>`<button class="region-card ${i===selected?'selected':''}" data-region="${i}" aria-label="Preview ${r.name}"><div class="card-top"><span class="card-number">${r.number}</span><span class="card-lock">${canEnter(r,state.owned)&&-r.target[1]<=depthSuit(state.owned).maxDepth?'OPEN WATER':'EQUIPMENT / DEPTH RATING'}</span></div><h3>${r.short}</h3><span class="card-depth"><i class="region-dot" style="background:${r.color}"></i>${r.depth}</span></button>`).join('');
  $('region-cards').querySelectorAll('button').forEach(button=>button.onclick=()=>{selected=Number(button.dataset.region);updateCards();overview(selected);});
}
function updateHUD(){
  region=regionAt(...position.toArray());
  const atEye=nearEye(position.x,position.z);
  const cave=caveAt(...position.toArray());
  $('region-name').textContent=cave?.regionInfo?cave.name:atEye?'Azure Eye':position.y>0?'Stillwater Field Station':cave?.cliff?cave.name:region.name;
  $('region-description').textContent=cave?.regionInfo?position.y>0?'A dry prehistoric gallery inside the mountain. Bring a charged lamp; cave air does not refill your tank after rebirth.':cave.regionInfo.description:atEye?'An open limestone shaft. An arch to the lake, eleven meters below.':position.y>0?'A quiet shore. A lake full of possibilities.':region.description;
  $('depth').textContent=Math.max(0,-position.y).toFixed(1);
  $('oxygen').innerHTML=`${Math.ceil(oxygen)}<span>%</span>`;$('oxygen-bar').style.width=`${oxygen}%`;$('oxygen-bar').style.background=oxygen<25?'#edab82':'#e4e9a1';
  const tank=oxygenTank(state.owned),rate=oxygenUse(state.owned,-position.y,false,1)*(CONSEQUENCE.hard?1.2:1),seconds=rate?Math.floor(oxygen/rate):0;
  $('tank-label').textContent=`${tank.liters} L / ${tank.name.toUpperCase()}`;
  $('air-reserve').textContent=position.y<-.8?`~${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')} RESERVE`:atResearchStation(position.toArray())?'STATION AIR REFILL':state.profile.rebirths?state.research.surfaceAuto?'PAID SURFACE AIR':'STATION AIR ONLY':'FREE SURFACE REFILL';
  $('clock').textContent=formatTime(hour);
  $('visibility').textContent=`VISIBILITY ${Math.round(1/(region.murk+clamp(murk+(CONSEQUENCE.hard?.18:0),0,1)*.055))} M`;
  $('relic-count').textContent=state.credits;
  const suit=depthSuit(state.owned),depthLimited=-position.y>suit.maxDepth-2;
  $('gear-label').textContent=`${suit.name.toUpperCase()} / ${suit.maxDepth} M`;
  $('gear-label').style.color=suit.color;
  $('health').textContent=Math.ceil(health);$('mission-points').textContent=missionPoints(state);
  $('rebirth-count').textContent=state.profile.rebirths;
  $('collection-count').textContent=`${state.profile.catalogue.length} / ${catalogue.length} UNIQUE`;
  $('badge-count').textContent=`${endingBadges(state.profile).length} / ${ENDINGS.length} ENDING BADGES`;
  $('research-charge').textContent=`LAMP ${Math.ceil(research.lampRemaining)} / ${lampCapacity(state.owned)} S / SCOOTER ${Math.ceil(research.scooterRemaining*100)}%`;
  $('research-cargo').textContent=research.cargo.length?`${research.cargo.length} LIVE / ${research.cargo.map(a=>a.definition.name).join(', ')} / RETURN TO DOCK`:`${state.research.tool?RESEARCH_EQUIPMENT.find(g=>g.id===state.research.tool).name.toUpperCase():'NO RESEARCH TOOL'} / T: STUN / G: RESEARCH`;
  const challenge=challenges.active;
  $('challenge-status').textContent=challenge?`${CHALLENGE_ZONES.find(z=>z.id===challenge.id).name.toUpperCase()} / ${challenge.countdown>0?`START ${Math.ceil(challenge.countdown)}`:`${challenge.index+1} / ${CHALLENGE_ZONES.find(z=>z.id===challenge.id).points.length} / ${Math.ceil(challenge.remaining)} S`}`:'Z1-Z3: OPTIONAL LOCAL CHALLENGES';
  const exposed=region.hazard&&!state.owned.includes(region.hazard);
  const hazard=region.hazard?`${region.hazard.toUpperCase()} / ${exposed?'UNPROTECTED - HEALTH DRAINING':'PROTECTED'}`:depthLimited?`DEPTH LIMIT / ${suit.maxDepth} M - UPGRADE SUIT (B)`:'ENVIRONMENT STABLE';
  $('hazard-status').textContent=wildlifeWarning?`${hazard} / ${wildlifeWarning}`:hazard;
  $('hazard-status').classList.toggle('danger',!!exposed||depthLimited||!!wildlifeWarning);
  updateMagnet();
}
function updateNavigation(){
  camera.getWorldDirection(compassDirection);
  if(Math.hypot(compassDirection.x,compassDirection.z)>.0001)heading=headingFromDirection(compassDirection.x,compassDirection.z);
  const bearing=String(Math.round(heading)%360).padStart(3,'0');
  $('bearing').innerHTML=`${bearing}&deg;`;
  $('compass').style.setProperty('--north-angle',`${-heading}deg`);
  $('compass').style.setProperty('--north-counter',`${heading}deg`);
  $('compass-dial').setAttribute('aria-label',`Heading ${bearing} degrees. Arrow points north.`);
  if(magnet&&magnet.bearing!==null)$('magnet-arrow').style.transform=`rotate(${relativeBearing(magnet.bearing,heading)}deg)`;
}
function updateMagnet(){
  const active=mode==='play'&&state.owned.includes('magnet-sensor');
  $('magnet-sensor').hidden=!active;
  magnet=active?magneticReading(position.toArray(),state,graphics.features.parts):null;
  $('magnet-arrow').toggleAttribute('hidden',!magnet||magnet.bearing===null);
  $('magnet-strength').style.width=`${magnet?Math.max(3,magnet.strength*100):0}%`;
  $('magnet-sensor').classList.toggle('has-signal',!!magnet);
  $('magnet-range').textContent=magnet?`${Math.round(magnet.distance)} m`:position.y>=-.8?'Submerge to scan':'No local signal';
  $('magnet-depth').textContent=magnet?Math.abs(magnet.vertical)<2?'Same depth':`${Math.round(Math.abs(magnet.vertical))} m ${magnet.vertical>0?'above':'below'}`:'65 m search radius';
}
function formatTime(value){const h=Math.floor(value)%24,m=Math.floor(value%1*60);return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;}
function endingChoices(){
  if(!canEnd(state,position.toArray()))return evidenceTarget==='heart'?'<p class="help-line">Recover Vale\'s recorder in the labyrinth before responding to the chamber. Return here afterwards.</p>':'';
  return `<h3>How do you respond?</h3><p class="help-line">Each choice ends this expedition and awards one rebirth. Equipment, credits and all expedition objectives reset. Your archive survives. The next lake and maze regenerate, and your choice leaves a consequence.</p><div class="ending-choices">${ENDINGS.map(e=>`<div><button data-ending="${e.id}">${e.action}${state.profile.endings.includes(e.id)?' / previously witnessed':''}</button>${e.warning?`<p class="help-line">${e.warning}</p>`:''}</div>`).join('')}</div>`;
}
function bindEndings(content){content.querySelectorAll('[data-ending]').forEach(b=>b.onclick=()=>startFinale(b.dataset.ending));}
function startFinale(id,replay=false,resuming=false,debug=false){
  if(finale||debug&&!import.meta.env.DEV)return;
  const definition=ENDINGS.find(e=>e.id===id);
  if(!definition||replay&&!debug&&!state.profile.endings.includes(id))return;
  replay=replay||debug;
  let receipt=null;
  if(!replay){
    receipt=resuming?state.profile.pending:beginEnding(state,id,position.toArray());
    if(!receipt)return;
    if(!save()){if(!resuming)state.profile.pending=null;toast('Cannot save the ending. Free browser storage before starting a rebirth.');return;}
  }
  const previous={mode,paused};
  if($('panel').open)$('panel').close();
  modalType=null;keys.clear();paused=true;
  if(document.pointerLockElement)document.exitPointerLock();
  finale={definition,receipt,replay,debug,previous,elapsed:0,progress:0,caption:-1,failed:false};
  document.body.classList.add('cinematic');
  $('finale-title').textContent=definition.title;
  $('finale-cycle').textContent=debug?'DEBUG PREVIEW / PROGRESS UNCHANGED':replay?'ARCHIVED RECORDING / NO REBIRTH REWARD':`EXPEDITION ${CYCLE+1} / REBIRTH ${state.profile.rebirths+1}`;
  $('finale-save-error').hidden=true;
  $('finale-skip').textContent=debug?'Back to previews / F8':replay?'Close replay':'Skip sequence / Rebirth +1';
  $('finale').showModal();$('finale-skip').focus();
}
function finishFinale(){
  if(!finale||finale.completing)return;
  finale.completing=true;
  if(finale.replay){
    const previous=finale.previous,debug=finale.debug;finale=null;$('finale').close();document.body.classList.remove('cinematic');
    mode=previous.mode;paused=previous.paused;showPanel(debug?'ending-debug':'missions');return;
  }
  const next=completeEnding(state,finale.receipt,freshState);
  if(!next){finale.failed=true;finale.completing=false;$('finale-save-error').hidden=false;return;}
  try{
    localStorage.setItem(SAVE_KEY,JSON.stringify(next));state=next;
    location.reload();
  }catch{
    finale.failed=true;finale.completing=false;$('finale-save-error').hidden=false;
    $('finale-skip').textContent='Retry saving rebirth';
  }
}
$('finale-skip').onclick=finishFinale;
$('finale').addEventListener('cancel',e=>{e.preventDefault();});
function collect(){
  const p=position.toArray(),animal=research.nearby(p),other=nearestObject||nearest;
  if(animal&&(!other||position.distanceTo(new THREE.Vector3(...animal.position()))<position.distanceTo(new THREE.Vector3(...other.position)))){toast(research.collect(p).message);updateHUD();return;}
  const challengeAction=challenges.interact(p);
  if(challengeAction){toast(challengeAction.message);updateHUD();return;}
  if(!nearestObject&&!nearest){
    const zone=challenges.nearby(p);
    if(zone&&!challenges.active){toast(challenges.enroll(zone.id,p).message);return;}
    if(atResearchStation(p)){showPanel('research');return;}
  }
  if(nearestObject){
    if(nearestObject.kind==='evidence'){
      const result=discoverEvidence(state,nearestObject.id,position.toArray());
      if(result.ok){evidenceTarget=nearestObject.id;finishDiscovery();showPanel('evidence');}else toast(result.message);
      return;
    }
    if(nearestObject.kind==='hotspot'){interactionTarget=nearestObject.id;showPanel('inventory');return;}
    if(nearestObject.kind==='part'){
      const result=collectPart(state,nearestObject.id,graphics.features.parts);toast(result.message);
    }else{
      const result=openChest(state,nearestObject.id);toast(result.message);
    }
    nearestObject=null;finishDiscovery();return;
  }
  if(!nearest)return;
  const relic=nearest;
  if(state.collected.includes(relic.id)||!canEnter(REGIONS.find(r=>r.id===relic.region)||regionAt(...relic.position),state.owned))return;
  state.collected.push(relic.id);state.credits+=relic.value;graphics.removeRelic(relic.id);nearest=null;$('interaction').hidden=true;
  toast(`${relic.name} recovered. +${relic.value} research credit${relic.value>1?'s':''}. ${state.collected.length} / ${relicData.length} catalogued.`);
  if(relic.region==='abyss'&&!state.complete){state.complete=true;toast('The archive is found. The missing expedition continues: open Missions (N) for your next clues.');}
  finishDiscovery();updateCards();
}
function finishDiscovery(){
  const awarded=updateMissions(state);
  if(awarded.length)toast(`${awarded.map(m=>m.name).join(' / ')} complete. +${awarded.reduce((n,m)=>n+m.points,0)} mission points. Open Missions (N) for recovered recordings.`);
  save();updateHUD();
}
function showPanel(type){
  modalType=type;keys.clear();$('panel').showModal();paused=true;$('pause').hidden=true;
  if(document.pointerLockElement)document.exitPointerLock();
  renderPanel(type);
}
function closePanel(){
  $('panel').close();modalType=null;
  if(mode==='play')requestControl();else paused=false;
}
function renderPanel(type){
  const content=$('panel-content');
  if(type==='equipment'){
    content.innerHTML=`<h2 id="panel-title">A little further. A little deeper.</h2><p class="lead">Artifacts, chests, instruments and delivered live specimens fund equipment. Suits unlock 18 / 35 / 85 / 145 m. Tanks hold 8 / 12 / 24 / 36 L; the strongest owned tank and suit equip automatically. Depth and sprinting consume gas faster; the rebreather remains a separate efficiency upgrade.<br>Hazard liners are independent. Upgrading a tank preserves remaining gas. ${state.profile.rebirths?'After rebirth, refill at the station or explicitly enable paid surface air in Research (G).':'Surface to refill freely until your first rebirth.'} Lamps and scooters require paid station recharging.</p><div class="panel-balance">&#10023; ${state.credits} research credits available</div><div class="equipment-grid">${ALL_EQUIPMENT.map(g=>{const owned=state.owned.includes(g.id),ready=equipmentReady(g,state.owned);return `<article class="equipment-card"><div class="equipment-symbol" ${g.color?`style="color:${g.color}"`:''}>${g.symbol}${g.maxDepth?` ${g.maxDepth} m`:g.liters?` ${g.liters} L`:''}</div><h3>${g.name}</h3><p>${g.description}</p><button data-buy="${g.id}" ${owned||!ready||state.credits<g.cost?'disabled':''}>${owned?'Owned &#10003;':!ready?'Dive upgrade required':`Unlock / ${g.cost} credits`}</button></article>`;}).join('')}</div>`;
    content.insertAdjacentHTML('beforeend','<p class="help-line">Research tools only stun. T or click uses the selected tool; E collects a stunned animal. G opens live specimen delivery and recharging. V toggles scooter power. Lamp batteries do not recharge on rescue. After your first rebirth, station oxygen is free; surface auto-refill is opt-in and paid.</p>');
    content.querySelectorAll('[data-buy]').forEach(button=>button.onclick=()=>{const before=oxygenTank(state.owned).liters,id=button.dataset.buy;
      const result=RESEARCH_EQUIPMENT.some(g=>g.id===id)?research.purchase(id):{ok:purchase(state,id)};
      if(result.ok){if(position.y<-.8)oxygen*=before/oxygenTank(state.owned).liters;save();if(id==='lamp')lamp=true;updateCards();updateHUD();renderPanel('equipment');toast(result.message||'Equipment upgraded. Check your tank reserve and depth rating before heading out.');}
    });
  }else if(type==='research'){
    const station=atResearchStation(position.toArray()),badges=endingBadges(state.profile),selected=state.research.tool;
    content.innerHTML=`<h2 id="panel-title">Live research, not a hunting score.</h2><p class="lead">Stun with T or click, approach and collect with E. Carry three small specimens or one large specimen. Large cargo requires a charged scooter and a clear 4 m-wide tow route. Return physically: rescue, map-to-dock and reload release cargo without reward. Animals recover and respawn by size.</p>
      <div class="panel-balance">${state.credits} research credits / ${station?'AT RETRIEVAL STATION':'RETURN TO THE STATION DOCK TO DELIVER OR RECHARGE'}</div>
      <div class="research-actions"><button id="submit-specimens" ${!station||!research.cargo.length?'disabled':''}>Submit ${research.cargo.length} live specimens</button><button id="release-specimens" ${!research.cargo.length?'disabled':''}>Release live cargo / no reward</button><button id="recharge-scooter" ${!station||!state.owned.includes('dive-scooter')?'disabled':''}>Recharge scooter / up to 6 credits</button><button id="recharge-lamp" ${!station||!state.owned.includes('lamp')?'disabled':''}>Recharge lamp / up to ${lampCapacity(state.owned)/90} credits</button></div>
      <p class="help-line">Lamp ${Math.ceil(research.lampRemaining)} / ${lampCapacity(state.owned)} active seconds. Scooter ${Math.ceil(research.scooterRemaining*100)}%. Recharging costs proportionally to missing energy, rounded up. Animals in cargo: ${research.cargo.map(a=>a.definition.name).join(', ')||'none'}.</p>
      <div class="setting"><label for="research-tool">Non-lethal tool</label><select id="research-tool">${!selected?'<option value="">Purchase a tool in B</option>':''}${Object.keys(RESEARCH_TOOLS).filter(id=>state.owned.includes(id)).map(id=>`<option value="${id}" ${id===selected?'selected':''}>${RESEARCH_EQUIPMENT.find(g=>g.id===id).name}</option>`).join('')}</select></div>
      <div class="setting switch-row"><label for="scooter-power">Scooter power / V</label><input id="scooter-power" type="checkbox" ${state.research.powered?'checked':''} ${!state.owned.includes('dive-scooter')?'disabled':''}></div>
      <div class="setting switch-row"><label for="surface-auto">Paid surface oxygen after rebirth<br><small>1 credit per missing 25%; free at station</small></label><input id="surface-auto" type="checkbox" ${state.research.surfaceAuto?'checked':''}></div>
      <h3 class="story-heading">Optional local minigames</h3>${CHALLENGE_ZONES.map((z,i)=>`<article class="journal-entry"><h3>Z${i+1} / ${z.name}</h3><p>${z.description} ${z.seconds} seconds / +${z.reward} credits / ${z.cooldown} s reward cooldown. Start X ${z.anchor[0].toFixed(0)}, depth ${(-z.anchor[1]).toFixed(1)} m, Z ${z.anchor[2].toFixed(0)}.</p><button class="research-action" data-zone="${z.id}" ${challenges.active||position.distanceTo(new THREE.Vector3(...z.anchor))>5?'disabled':''}>Opt in at this buoy</button></article>`).join('')}<button id="cancel-challenge" class="research-action" ${!challenges.active?'disabled':''}>Cancel current challenge</button>
      <h3 class="story-heading">${state.profile.catalogue.length} / ${catalogue.length} unique collected items</h3><p class="help-line">Permanent, deduplicated archaeology, fragments, objects, delivered specimen types and challenge trophies. Credits, purchased equipment and badges are separate.</p>
      <details><summary>Collection checklist</summary>${catalogue.map(item=>`<p class="help-line">${state.profile.catalogue.includes(item.id)?'[FOUND]':'[----]'} ${item.category} / ${item.name}</p>`).join('')}</details>
      <h3 class="story-heading">${badges.length} / ${ENDINGS.length} ending badges</h3><div class="badge-grid">${ENDINGS.map(e=>`<article class="ending-badge ${state.profile.endings.includes(e.id)?'earned':''}"><strong>${state.profile.endings.includes(e.id)?'EARNED':'LOCKED'}</strong><span>${e.title}</span></article>`).join('')}</div>`;
    const action=result=>{if(result?.message)toast(result.message);updateHUD();renderPanel('research');};
    $('submit-specimens').onclick=()=>action(research.deliver(position.toArray()));
    $('release-specimens').onclick=()=>{research.release();action({message:'Live cargo released without research credit.'});};
    $('recharge-scooter').onclick=()=>action(research.recharge('scooter',position.toArray()));
    $('recharge-lamp').onclick=()=>action(research.recharge('lamp',position.toArray()));
    $('research-tool').onchange=e=>action(research.configure('tool',e.target.value));
    $('scooter-power').onchange=e=>action(research.configure('powered',e.target.checked));
    $('surface-auto').onchange=e=>action(research.configure('surfaceAuto',e.target.checked));
    content.querySelectorAll('[data-zone]').forEach(b=>b.onclick=()=>{const result=challenges.enroll(b.dataset.zone,position.toArray());action(result);if(result.ok)closePanel();});
    $('cancel-challenge').onclick=()=>action(challenges.cancel());
  }else if(type==='missions'){
    missionPanel(content,state);
    content.insertAdjacentHTML('beforeend',`<h3 class="story-heading">Permanent ending badges / ${endingBadges(state.profile).length} of ${ENDINGS.length}</h3><div class="badge-grid">${endingBadges(state.profile).map(b=>`<article class="ending-badge earned"><strong>ENDING BADGE</strong><span>${b.title}</span></article>`).join('')||'<p class="help-line">Earn an ending to receive its badge. Previews and replays never award badges.</p>'}</div>`);
    content.querySelectorAll('[data-replay]').forEach(b=>b.onclick=()=>startFinale(b.dataset.replay,true));
  }else if(import.meta.env.DEV&&type==='ending-debug'){
    content.innerHTML=`<h2 id="panel-title">Ending previews</h2><p class="lead">Debug shortcut: F8. Watch any ending without reaching the sluice. Nothing is unlocked, saved, reset or awarded. F8 during a preview returns here.</p><div class="ending-choices">${ENDINGS.map(e=>`<button data-preview="${e.id}">${e.title}</button>`).join('')}</div>`;
    content.querySelectorAll('[data-preview]').forEach(b=>b.onclick=()=>startFinale(b.dataset.preview,true,false,true));
  }else if(type==='evidence'){
    const d=DISCOVERIES.find(d=>d.id===evidenceTarget);
    content.innerHTML=`<h2 id="panel-title">${d.title}</h2><p class="lead">${d.text}</p><p class="help-line">Recorded permanently when you complete an expedition. Recovered evidence appears in Missions (N).</p>${endingChoices()}`;
    bindEndings(content);
  }else if(type==='inventory'){
    inventoryPanel(content,state,position.toArray(),(item,target)=>{
      const result=useItem(state,item,target,position.toArray());
      if(result.ok)finishDiscovery();
      return result;
    },interactionTarget);
    if(canEnd(state,position.toArray())){content.insertAdjacentHTML('beforeend',endingChoices());bindEndings(content);}
  }else if(type==='settings'){
    content.innerHTML=`<h2 id="panel-title">Set the atmosphere.</h2><p class="lead">One continuous world, seen in a different light. Changes apply immediately.</p>
      <div class="setting"><label for="time-slider">Time of day <span id="time-value">${formatTime(hour)}</span></label><input id="time-slider" type="range" min="0" max="23.99" step=".05" value="${hour}"><p>Sunlight fades naturally with depth. Sealed caves never receive direct sunlight.</p></div>
      <div class="setting switch-row"><label for="cycle">Day / night cycle <small>(12-minute day)</small></label><input id="cycle" type="checkbox" ${cycle?'checked':''}></div>
      <div class="setting"><label for="murk-slider">Suspended silt <span id="murk-value">${Math.round(murk*100)}%</span></label><input id="murk-slider" type="range" min="0" max="1" step=".01" value="${murk}"><p>Increases water turbidity and drifting sediment. Each region also has its own base visibility.</p></div>
      <div class="setting switch-row"><label for="quality">Render quality</label><select id="quality"><option value="high">High</option><option value="low" ${graphics.lowQuality?'selected':''}>Low / battery saver</option></select></div>
      <div class="setting switch-row"><label for="difficulty">Next expedition difficulty</label><select id="difficulty"><option value="standard">Standard</option><option value="challenging" ${state.profile.difficulty==='challenging'?'selected':''}>Challenging / more silt and gas use</option></select></div>
      <p class="help-line">Expedition ${CYCLE+1} / seed ${WORLD_SEED} / ${state.profile.rebirths} rebirths. ${ENDINGS.find(e=>e.id===state.profile.lastEnding)?.consequence||'Your first expedition.'} Difficulty changes take effect after rebirth.</p>
      <p class="help-line">WASD: walk / swim &middot; Mouse: look &middot; Space / C: ascend / descend &middot; Shift: boost &middot; E: recover / collect &middot; T / click: non-lethal stun &middot; 1 / 2 / 3: net / trident / harpoon &middot; F: lamp &middot; V: scooter &middot; G: research / delivery / charging &middot; R: rescue (forfeit cargo) &middot; B: equipment &middot; M: map &middot; J: journal &middot; Escape: release mouse.</p>${import.meta.env.DEV?'<button id="ending-previews">Ending previews / F8 / no progress changes</button>':''}<p class="help-line">${saveAvailable?'Progress saves automatically in this browser.':'Browser storage is unavailable. Progress lasts only for this visit.'}</p><button id="reset-save" class="danger-button">Reset expedition progress</button>`;
    $('time-slider').oninput=e=>{hour=Number(e.target.value);$('time-value').textContent=formatTime(hour);};
    $('cycle').onchange=e=>cycle=e.target.checked;
    $('murk-slider').oninput=e=>{murk=Number(e.target.value);$('murk-value').textContent=`${Math.round(murk*100)}%`;};
    $('quality').onchange=e=>graphics.setQuality(e.target.value==='low');
    $('difficulty').onchange=e=>{state.profile.difficulty=e.target.value;save();};
    if(import.meta.env.DEV)$('ending-previews').onclick=()=>renderPanel('ending-debug');
    let confirming=false;
    $('reset-save').onclick=()=>{if(!confirming){confirming=true;$('reset-save').textContent='Click again to erase saved discoveries';return;}state=freshState();save();location.reload();};
  }else if(type==='journal'){
    content.innerHTML=`<h2 id="panel-title">Notes from below.</h2><p class="lead">${state.collected.length} / ${relicData.length} relics catalogued &middot; ${state.visited.length} / ${REGIONS.length+MOUNTAIN_CAVES.length} regions surveyed${state.complete?' &middot; Archive discovered':''}. Missions (N) unlock Vale's narrative recordings. G tracks all ${catalogue.length} unique collectible items and ending badges.</p>
      ${REGIONS.map(r=>`<article class="journal-entry"><div class="eyebrow">${r.number} / ${r.depth} / ${state.visited.includes(r.id)?'SURVEYED':'UNDISCOVERED'}</div><h3>${r.name}</h3><p>${state.visited.includes(r.id)?r.description:'The field journal has no observations from this region yet.'} ${r.gear?'Requires '+EQUIPMENT.find(g=>g.id===r.gear).name.toLowerCase()+', plus a suit rated for your actual depth.':'No special equipment needed.'} Relics: ${state.collected.filter(id=>id.startsWith(r.id+'-')).length} / ${relicData.filter(v=>v.region===r.id).length}.</p>${relicData.filter(v=>v.region===r.id&&state.collected.includes(v.id)).map(v=>`<p><strong>${v.name}</strong> &mdash; ${v.description}</p>`).join('')}</article>`).join('')}
      <article class="journal-entry"><div class="eyebrow">LANDMARK / GOZO INSPIRATION</div><h3>Azure Eye</h3><p>A limestone sinkhole on the western shore, inspired by the Blue Hole at Dwejra, Gozo. Walk down its southern entry steps, descend the open shaft and swim east through the arch at 11 m. The floor is about 28 m down. An original adaptation, not a scale reconstruction. Find its preview on the lake map.</p></article>
      <article class="journal-entry"><div class="eyebrow">DESCENDING CAVE SYSTEMS / TERRITORIAL WILDLIFE</div><h3>Small residents at the mouth. Something larger below.</h3><p>Follow the cyan C markers on the map. Reef growth, white-blue ice, hot-vent life and chemical remains distinguish the habitats. Smaller critters inhabit the early chambers; linked passages descend to one large resident in each final chamber. Luminous growth, ice or leaking remains illuminate the destination, not the whole route. Bring a lamp, ample air and a suit rated for the deepest chamber, not just its entrance. Cold, heat and radiation protection still apply. Morays gape before biting, crabs can be passed above their claws, and octopuses release ink. Back out during a warning: residents stay near their dens. Suit liners stop environmental exposure, not wildlife bites.</p></article>
      ${MOUNTAIN_CAVES.map((c,i)=>`<article class="journal-entry"><div class="eyebrow">M${i+1} / SUBMERGED MOUNTAIN ENTRANCE / ${-c.entrance[1]} M</div><h3>${c.name}</h3><p>X ${c.entrance[0]} / Z ${c.entrance[2]}. ${Math.round(c.route.slice(1).reduce((sum,p,j)=>sum+Math.hypot(...p.map((v,k)=>v-c.route[j][k])),0))} meters of winding passages and three submerged side caves climb into sealed dry galleries above the lake. Bring ${c.requiredSuit==='survey-suit'?'a 35 m survey suit':'an 85 m deep suit'}, an upgraded tank and a charged lamp. Walk the rising stone floor once above the waterline. Original ochre animals, hands and spirals mark prehistoric research finds. The only exit is back through the flooded route. Air in a dry gallery does not refill your tank after rebirth.</p><p>${PREHISTORIC_RELICS.filter(r=>r.region===c.id).map(r=>`${state.collected.includes(r.id)?'RECOVERED':'UNRECOVERED'}: ${r.name} (+${r.value} credits)`).join(' / ')}</p></article>`).join('')}
      <article class="journal-entry"><div class="eyebrow">AIRCRAFT / SURVEY RECORD</div><h3>The Wayfarer</h3><p>A twin-engine survey aircraft lies east of the buoy line, near 118 E / 45 S on the chart. Its open fuselage contains a navigation console and locked pilot case. Find all ten course-computer parts around the wreck; they assemble automatically. Use the computer on its console. The map includes a preview.</p></article>
      <article class="journal-entry"><div class="eyebrow">PERMANENT RELIC CATALOGUE / ${state.profile.relics.length} FINDS FROM PREVIOUS EXPEDITIONS</div>${relicData.filter(r=>state.profile.relics.includes(r.id)).map(r=>`<h3>${r.name}</h3><p>${r.description}</p>`).join('')||'<p>Complete an expedition to preserve its discoveries here.</p>'}</article>
      <article class="journal-entry"><div class="eyebrow">FIELD GUIDE</div><p>Follow the bronze fragments away from the dock. E recovers named artifacts, instrument parts and chest contents, or examines a mechanism. Every ten-part set automatically restores an instrument and awards credits once; inspect progress in Objects (I), and see restored models on the station porch bench. I also offers Use X on Y; N opens missions and the narrative. Health drains in hot, freezing or radioactive water without matching protection. Research tools (T, click or 1/2/3 to select) stun rather than kill. E secures a live animal; G delivers it at the station and buys lamp/scooter recharges. V toggles the scooter. R rescues you and preserves archaeology, but forfeits unsubmitted live cargo. Lamp cells last 180/360/720 active seconds. After rebirth, station air is free; optional surface auto-refill costs credits.</p></article>
      <article class="journal-entry"><div class="eyebrow">OPEN ASSETS & INSPIRATION</div><p>Barramundi fish: Microsoft, CC0. Lantern: Microsoft / sbtron, CC0. Field-station character: Cesium, CC BY 4.0, includes Cesium logo. Original procedural terrain and scenery. Inspired by the seeded terrain, instanced kelp, light shafts and depth atmosphere of <a href="https://github.com/Noniv/abyssal-garden" target="_blank" rel="noreferrer">Abyssal Garden</a> (Maksymilian Dendura, MIT). See THIRD_PARTY_NOTICES.md for sources and licenses. No Quill Lake map or assets are used.</p></article>`;
  }else if(type==='map'){
    const entrance=CAVES.find(c=>c.id==='maze').entrance;
    content.innerHTML=`<h2 id="panel-title">An entire world, connected.</h2><p class="lead">A larger drowned valley. Thirteen regions, two mazes, flowing cave tunnels and one continuous lake.</p>
      <div class="map-coordinates"><strong id="map-player-position">YOUR POSITION / X ${position.x.toFixed(1)} / Z ${position.z.toFixed(1)}</strong><span id="map-cursor">Point or tap the chart to inspect X / Z.</span></div>
      <div class="map-wrap"><canvas id="lake-map" width="1000" height="675" aria-label="Lake chart with an X/Z coordinate grid, thirteen regions of the lake, two mountain systems, three local challenges, four coral gardens, ${CAVES.filter(c=>c.cliff).length} cliff cave systems, the Underlake approach to the labyrinth and your location" aria-describedby="map-coordinate-guide map-reef-guide map-cave-guide map-mountain-guide map-research-guide map-entrance-guide"></canvas><div id="map-probe" hidden aria-hidden="true"></div></div>
      <div class="map-caption" id="map-coordinate-guide"><span>N &#8593; / X + EAST / Z + SOUTH / METERS</span><span>&#9679; YOU &middot; &#9651; CAVE ENTRANCE</span></div>
      <aside class="map-entrance-guide" id="map-reef-guide"><span class="eyebrow">CORAL GARDENS / PINK R1-R4 MARKERS</span>${REEF_GARDENS.map((r,i)=>`<p><strong>R${i+1} / ${r.name} / X ${r.center[0]} / Z ${r.center[1]} / FLOOR ~${Math.round(-floorHeight(...r.center))} M</strong></p>`).join('')}<p>From the dock, swim north (decreasing Z) and west to R1. Look below the canopy for plate and brain corals. Branching corals and lace fans also grow sideways from steep drops and the Azure Eye shaft; its eastern arch remains open. Depths are approximate garden-center floors, not equipment guarantees: check your suit rating and air.</p></aside>
      <aside class="map-entrance-guide" id="map-cave-guide"><span class="eyebrow">CAVE SYSTEMS / CYAN C1-C${CAVES.filter(c=>c.cliff).length} MARKERS</span>${CAVES.filter(c=>c.cliff).map((c,i)=>`<p><strong>C${i+1} / ${c.name} / X ${c.entrance[0]} / Z ${c.entrance[2]} / ENTRANCE ${-c.entrance[1]} M${c.terminal?` / FINAL CHAMBER ${-c.terminal.center[1]} M`:''}</strong></p>`).join('')}<p>Small entrance residents give way to a large territorial resident at each system's illuminated end. Follow the descending passages; bring a lamp for the dark sections. Ice, vent growth or chemical remains light the final chamber. Cold, heat and radiation hazards remain active. Depths mark chamber centres, not the deeper floors: check your suit and air, and retreat during attack warnings.</p></aside>
      <aside class="map-entrance-guide" id="map-mountain-guide"><span class="eyebrow">MOUNTAIN ARCHAEOLOGY / OCHRE M1-M2</span>${MOUNTAIN_CAVES.map((c,i)=>`<p><strong>M${i+1} / ${c.name} / X ${c.entrance[0]} / Z ${c.entrance[2]} / ENTRANCE ${-c.entrance[1]} M</strong></p>`).join('')}<p>Lengthy dives and submerged side caves rise to dry painted galleries. No dry outside entrance: plan air for the return dive, and bring a charged lamp to see original prehistoric paintings and research finds.</p></aside>
      <aside class="map-entrance-guide" id="map-research-guide"><span class="eyebrow">LOCAL MINIGAMES / GOLD Z1-Z3</span>${CHALLENGE_ZONES.map((z,i)=>`<p><strong>Z${i+1} / ${z.name} / X ${z.anchor[0].toFixed(0)} / Z ${z.anchor[2].toFixed(0)} / DEPTH ${(-z.anchor[1]).toFixed(1)} M</strong></p>`).join('')}<p>Swim to a buoy and press E to opt in. G explains objectives, timing and rewards. The live specimen retrieval and paid recharge station is beside the starting dock at X 3 / Z 137. Rescue releases live cargo without reward.</p></aside>
      <aside class="map-entrance-guide" id="map-entrance-guide"><span class="eyebrow">DROWNED LABYRINTH / UNDERLAKE APPROACH</span><strong>X ${entrance[0].toFixed(1)} / Z ${entrance[2].toFixed(1)} / DEPTH ${(-entrance[1]).toFixed(1)} M</strong><p>Enter the Underlake through the sanctuary gate. Follow the western tunnel to this eastern maze entrance, then cross the labyrinth to the sealed sluice. Only the maze side has a crank socket. There is no outside access to the chamber. Bring an abyssal suit, a lamp and ample air; search below the passages for Vale's amber survey light.</p></aside>
      <div class="map-legend">${REGIONS.map((r,i)=>`<button data-map-region="${i}">${r.number} / ${r.short} ${canEnter(r,state.owned)?'':'&#9671;'}</button>`).join('')}<button data-map-eye>LANDMARK / Azure Eye</button><button data-map-plane>WRECK / The Wayfarer</button></div><p class="help-line">Region buttons preview terrain; they do not teleport your diver or bypass equipment or object puzzles. Close the chart to continue your expedition.</p>`;
    drawMap();
    const canvas=$('lake-map'),projection=chartProjection(canvas.width,canvas.height);
    const inspect=e=>{
      const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width,z=(e.clientY-rect.top)/rect.height;
      const coordinates=projection.coordinates(x*canvas.width,z*canvas.height);
      $('map-cursor').textContent=coordinates?`CHART POINT / X ${coordinates[0].toFixed(1)} / Z ${coordinates[1].toFixed(1)}`:'Outside surveyed chart';
      $('map-probe').hidden=!coordinates;
      if(coordinates){$('map-probe').style.left=`${x*100}%`;$('map-probe').style.top=`${z*100}%`;}
    };
    canvas.onpointermove=canvas.onpointerdown=inspect;
    content.querySelectorAll('[data-map-region]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.mapRegion);$('panel').close();modalType=null;overview(i);selected=i;updateCards();});
    content.querySelector('[data-map-eye]').onclick=()=>{$('panel').close();modalType=null;overview('eye');};
    content.querySelector('[data-map-plane]').onclick=()=>{$('panel').close();modalType=null;overview('plane');};
  }
}
function drawMap(){
  const canvas=$('lake-map');if(!canvas)return;
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  ctx.fillStyle='#1b3d34';ctx.fillRect(0,0,w,h);
  const {point}=chartProjection(w,h);
  for(let z=-480;z<250;z+=6)for(let x=-480;x<480;x+=6){
    const y=floorHeight(x,z),p=point(x,z);
    ctx.fillStyle=y>0?'#365441':y>-15?'#4b7f69':y>-30?'#3b6d61':y>-45?'#2a5755':'#214348';if(nearEye(x,z)&&y>0)ctx.fillStyle='#b9b08c';ctx.fillRect(p[0],p[1],8,8);
  }
  const [left,top]=point(-480,-480),[right,bottom]=point(480,250);
  ctx.font='13px sans-serif';ctx.lineWidth=1;
  for(let x=-400;x<=400;x+=100){
    const [px]=point(x,0);ctx.strokeStyle=x===0?'#d9e6be65':'#c9d6ac25';
    ctx.beginPath();ctx.moveTo(px,top);ctx.lineTo(px,bottom);ctx.stroke();
    ctx.fillStyle='#d5dfc8';ctx.textAlign='center';ctx.fillText(`X ${x}`,px,top-12);
  }
  for(let z=-400;z<=200;z+=100){
    const [,py]=point(0,z);ctx.strokeStyle=z===0?'#d9e6be65':'#c9d6ac25';
    ctx.beginPath();ctx.moveTo(left,py);ctx.lineTo(right,py);ctx.stroke();
    ctx.fillStyle='#d5dfc8';ctx.textAlign='right';ctx.fillText(`Z ${z}`,left-10,py+4);
  }
  ctx.strokeStyle='#c9d6ac40';ctx.strokeRect(left,top,right-left,bottom-top);
  ctx.setLineDash([5,7]);ctx.strokeStyle='#dae5b554';ctx.beginPath();
  [[0,132],[0,95],[-25,26],[-94,-9],[-25,26],[92,-66],[0,-122]].forEach(([x,z],i)=>{const p=point(x,z);if(i===0)ctx.moveTo(...p);else ctx.lineTo(...p);});ctx.stroke();ctx.setLineDash([]);
  REGIONS.forEach(r=>{
    const p=point(r.target[0],r.target[2]);ctx.fillStyle=r.color;ctx.beginPath();ctx.arc(...p,6,0,Math.PI*2);ctx.fill();
    const right=p[0]>w*.7||r.id==='stone',offset={cathedral:-30,kelp:25,radiation:-30,caverns:28,thermal:22}[r.id]??-8;
    ctx.textAlign=right?'right':'left';const labelX=p[0]+(right?-13:13),labelY=p[1]+offset;
    ctx.font='600 15px sans-serif';ctx.fillText(`${r.number}  ${r.name.toUpperCase()}`,labelX,labelY);
    ctx.font='12px sans-serif';ctx.fillStyle='#c1cfb5';ctx.fillText(r.depth+(canEnter(r,state.owned)?'':' / LOCKED'),labelX,labelY+20);
  });
  REEF_GARDENS.forEach((r,i)=>{
    const [x,y]=point(...r.center);ctx.strokeStyle='#e6a8b7';ctx.fillStyle='#e6a8b7';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(x,y-6);ctx.lineTo(x+6,y);ctx.lineTo(x,y+6);ctx.lineTo(x-6,y);ctx.closePath();ctx.stroke();
    ctx.font='600 12px sans-serif';ctx.textAlign='left';ctx.fillText(`R${i+1}`,x+9,y+5);
  });
  CAVES.filter(c=>c.cliff).forEach((c,i)=>{
    const [x,y]=point(c.entrance[0],c.entrance[2]);ctx.fillStyle='#8fd7e5';ctx.beginPath();
    ctx.moveTo(x,y-7);ctx.lineTo(x-6,y+5);ctx.lineTo(x+6,y+5);ctx.closePath();ctx.fill();
    ctx.font='600 12px sans-serif';ctx.textAlign='left';ctx.fillText(`C${i+1}`,x+10,y+4);
  });
  for(const [entries,prefix,color]of [[MOUNTAIN_CAVES,'M','#e1ab7d'],[CHALLENGE_ZONES,'Z','#edce82']])entries.forEach((entry,i)=>{
    const p=entry.entrance||entry.anchor,[x,y]=point(p[0],p[2]);ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();
    ctx.font='600 12px sans-serif';ctx.textAlign='left';ctx.fillText(`${prefix}${i+1}`,x+9,y-7);
  });
  ctx.textAlign='left';
  const eye=point(AZURE_EYE.center[0],AZURE_EYE.center[2]);ctx.fillStyle='#84c5dd';ctx.beginPath();ctx.arc(...eye,8,0,Math.PI*2);ctx.fill();ctx.font='600 13px sans-serif';ctx.fillText('AZURE EYE',eye[0]-37,eye[1]+24);
  const plane=point(PLANE.position[0],PLANE.position[2]);ctx.fillStyle='#dcc899';ctx.fillRect(plane[0]-6,plane[1]-3,12,6);ctx.fillText('WAYFARER',plane[0]+10,plane[1]+23);
  const p=point(position.x,position.z);ctx.fillStyle='#f0edb4';ctx.beginPath();ctx.arc(...p,7,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#f0edb455';ctx.beginPath();ctx.arc(...p,15,0,Math.PI*2);ctx.stroke();
  const camp=point(0,153);ctx.font='12px sans-serif';ctx.fillText('FIELD STATION',camp[0]+16,camp[1]);
  const entrance=CAVES.find(c=>c.id==='maze').entrance,entry=point(entrance[0],entrance[2]);
  ctx.strokeStyle='#f0edb4';ctx.lineWidth=2;ctx.beginPath();ctx.arc(...entry,14,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle='#f0edb4';ctx.beginPath();ctx.moveTo(entry[0],entry[1]-8);ctx.lineTo(entry[0]-7,entry[1]+6);ctx.lineTo(entry[0]+7,entry[1]+6);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(entry[0]-10,entry[1]-10);ctx.lineTo(entry[0]-28,entry[1]-42);ctx.lineTo(entry[0]-125,entry[1]-42);ctx.stroke();
  ctx.font='600 13px sans-serif';ctx.fillText('LABYRINTH ENTRANCE',entry[0]-125,entry[1]-63);
  ctx.font='12px sans-serif';ctx.fillText(`X ${entrance[0]} / Z ${entrance[2]} / ${-entrance[1]} M`,entry[0]-125,entry[1]-48);
}
function detectRelic(){
  nearest=null;let best=4.5;
  for(const r of relicData){if(state.collected.includes(r.id))continue;const d=position.distanceTo(new THREE.Vector3(...r.position));if(d<best&&interactionReachable(position.toArray(),r.position,state)){best=d;nearest=r;}}
  nearestObject=closestInteractable(position.toArray(),state,graphics.features.parts);
  if(nearest&&nearestObject&&position.distanceTo(new THREE.Vector3(...nearest.position))<position.distanceTo(new THREE.Vector3(...nearestObject.position)))nearestObject=null;
  const animal=research.nearby(position.toArray()),other=nearestObject||nearest;
  const preferAnimal=animal&&(!other||position.distanceTo(new THREE.Vector3(...animal.position()))<position.distanceTo(new THREE.Vector3(...other.position)));
  const zone=!nearest&&!nearestObject?challenges.nearby(position.toArray()):null,station=!nearest&&!nearestObject&&atResearchStation(position.toArray());
  $('interaction').hidden=!nearest&&!nearestObject&&!preferAnimal&&!zone&&!station;
  $('interaction').dataset.target=nearestObject?.id||nearest?.id||'';
  if(nearestObject)$('interaction').querySelector('span').textContent=`${nearestObject.kind==='hotspot'||nearestObject.kind==='evidence'?'Examine':nearestObject.kind==='chest'?'Open':'Collect'} ${nearestObject.name}`;
  else if(nearest)$('interaction').querySelector('span').textContent=`Recover ${nearest.name} / +${nearest.value} credit${nearest.value>1?'s':''}`;
  if(preferAnimal){$('interaction').dataset.target=animal.id;$('interaction').querySelector('span').textContent=`Collect live ${animal.definition.name} / deliver at station`;}
  else if(zone&&!other){$('interaction').dataset.target=zone.id;$('interaction').querySelector('span').textContent=`Opt in: ${zone.name} / E`;}
  else if(station&&!other){$('interaction').dataset.target='retrieval-station';$('interaction').querySelector('span').textContent='Live specimen retrieval and recharging / E or G';}
}
function step(dt){
  const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
  const side=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
  const vertical=(keys.has('Space')||keys.has('KeyQ')?1:0)-(keys.has('KeyC')||keys.has('ControlLeft')?1:0);
  const boosting=keys.has('ShiftLeft')||keys.has('ShiftRight');
  const underwater=position.y<.3;
  const energy=research.tick(dt,{position:position.toArray(),moving:!!(forward||side||vertical),lamp,boosting,indoors:!!mountainCaveAt(...position.toArray())});
  effectiveLamp=energy.lamp;
  if(energy.dropped)toast('Scooter battery empty. Heavy specimen released safely; return for a paid recharge.');
  const motion=research.movement(underwater,boosting),speed=motion.speed;
  const direction=new THREE.Vector3();
  if(underwater)direction.set(-Math.sin(yaw)*Math.cos(pitch)*forward+Math.cos(yaw)*side,Math.sin(pitch)*forward+vertical,-Math.cos(yaw)*Math.cos(pitch)*forward-Math.sin(yaw)*side);
  else direction.set(-Math.sin(yaw)*forward+Math.cos(yaw)*side,0,-Math.cos(yaw)*forward-Math.sin(yaw)*side);
  if(direction.length()>1)direction.normalize();direction.multiplyScalar(speed*dt);
  if(!underwater){
    velocityY-=15*dt;direction.y=velocityY*dt;
    const support=walkingFloor(position.x,position.z,position.y)+1.9;
    if(position.y+direction.y<support&&position.y>=support-.4){direction.y=support-position.y;velocityY=0;if(vertical>0)velocityY=5;}
  }else velocityY=0;
  const next=swimStep(position.toArray(),direction.toArray(),state.owned,state.unlocks);
  if(Math.hypot(direction.x,direction.y,direction.z)>.02 && Math.hypot(next[0]-position.x,next[1]-position.y,next[2]-position.z)<.005){
    const candidate=position.clone().add(direction.clone().normalize().multiplyScalar(2.5)),r=regionAt(...candidate.toArray());
    if(!canEnter(r,state.owned)&&!toastTimerActive())toast(`This route requires ${EQUIPMENT.find(g=>g.id===r.gear).name.toLowerCase()}. Open Equipment with B.`);
    else if(direction.y<0&&-position.y>depthSuit(state.owned).maxDepth-.6&&!toastTimerActive())toast(`${depthSuit(state.owned).name}: ${depthSuit(state.owned).maxDepth} m limit. Unlock a deeper-rated suit in Equipment (B).`);
  }
  if(research.canTow(next))position.set(...next);
  region=regionAt(...position.toArray());
  const challengeResult=challenges.update(dt,position.toArray());
  if(challengeResult?.message)toast(challengeResult.message);
  if(!state.visited.includes(region.id)){state.visited.push(region.id);save();toast(`New region surveyed / ${region.name}`);}
  if(nearEye(position.x,position.z)&&!state.facts.includes('azure-eye')){state.facts.push('azure-eye');finishDiscovery();}
  if(position.distanceTo(new THREE.Vector3(...PLANE.position))<22&&!state.facts.includes('plane')){state.facts.push('plane');save();toast('The Wayfarer survey plane. Rebuild its course computer from the ten scattered parts.');}
  if(position.distanceTo(graphics.features.sturgeon.position)<20&&!state.facts.includes('sturgeon')){state.facts.push('sturgeon');finishDiscovery();}
  const encounter=graphics.wildlife.update(dt,position.toArray());wildlifeWarning=encounter.warning;
  health=clamp(health-hazardDamage(region,state.owned,dt)-encounter.damage+(position.y>-.5?dt*9:0),0,100);
  if(health<=0){returnCamp();wildlifeWarning=null;toast('Your safety beacon triggered a rescue. Check habitat protection, keep wildlife at a distance and retreat during warnings. Discoveries preserved.');}
  if(position.y<-.8){
    oxygen-=oxygenUse(state.owned,-position.y,boosting&&!motion.powered,dt)*(CONSEQUENCE.hard?1.2:1);
    if(oxygen<=0){returnCamp();toast('Your safety beacon brought you back to camp. Discoveries preserved.');}
  }else if(!state.profile.rebirths||atResearchStation(position.toArray()))oxygen=clamp(oxygen+dt*18,0,100);
  else if(state.research.surfaceAuto&&oxygen<99.99&&!mountainCaveAt(...position.toArray())){const refill=research.refillOxygen(oxygen,position.toArray());oxygen=refill.oxygen;}
  camera.position.copy(position);
  quaternion.set(pitch,yaw,0);camera.quaternion.setFromEuler(quaternion);
}
let lastGateToast=0;
function toastTimerActive(){const active=performance.now()-lastGateToast<4000;if(!active)lastGateToast=performance.now();return active;}
$('dive-button').onclick=enterWater;$('overview-dive').onclick=enterWater;$('tour-button').onclick=()=>overview();
$('map-button').onclick=()=>showPanel('map');$('journal-button').onclick=()=>showPanel('journal');$('settings-button').onclick=()=>showPanel('settings');
$('equipment-button').onclick=()=>showPanel('equipment');$('return-button').onclick=returnCamp;$('resume-button').onclick=requestControl;$('close-panel').onclick=closePanel;
$('missions-button').onclick=()=>showPanel('missions');$('objects-button').onclick=()=>{interactionTarget=null;showPanel('inventory');};
$('research-button').onclick=()=>showPanel('research');
$('home').onclick=e=>{e.preventDefault();if(document.pointerLockElement)document.exitPointerLock();mode='intro';preview=null;paused=false;orbit.enabled=false;document.body.className='';$('hud').hidden=true;$('pause').hidden=true;$('overview-controls').hidden=true;};
$('panel').addEventListener('cancel',e=>{e.preventDefault();closePanel();});
window.addEventListener('keydown',e=>{
  if(document.body.classList.contains('booting'))return;
  if(import.meta.env.DEV&&e.code==='F8'){
    e.preventDefault();
    if(!e.repeat){if(finale?.debug)finishFinale();else if(!finale)showPanel('ending-debug');}
    return;
  }
  if(finale)return;
  if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code)&&mode==='play'&&!$('panel').open)e.preventDefault();
  if(e.repeat){keys.add(e.code);return;}
  if($('panel').open)return;
  if(e.code==='KeyM')showPanel('map');else if(e.code==='KeyJ')showPanel('journal');else if(e.code==='KeyB')showPanel('equipment');else if(e.code==='KeyP')showPanel('settings');else if(e.code==='KeyN')showPanel('missions');else if(e.code==='KeyI'){interactionTarget=null;showPanel('inventory');}
  if(mode==='play'&&!paused){keys.add(e.code);if(e.code==='KeyE')collect();if(e.code==='KeyR')returnCamp();if(e.code==='KeyG')showPanel('research');if(e.code==='KeyT')useResearchTool();if(e.code==='KeyV'){const r=research.configure('powered',!state.research.powered);toast(r.ok?`Scooter ${state.research.powered?'powered':'off'}. Heavy cargo automatically engages towing.`:r.message);}if(['Digit1','Digit2','Digit3'].includes(e.code)){const id=Object.keys(RESEARCH_TOOLS)[Number(e.code.slice(-1))-1],r=research.configure('tool',id);toast(r.ok?`Selected ${RESEARCH_EQUIPMENT.find(g=>g.id===id).name}.`:r.message);}if(e.code==='KeyF'){if(state.owned.includes('lamp')){lamp=!lamp;toast(lamp?'Dive lamp on; battery drains only during active underwater play.':'Dive lamp off');}else toast('Unlock the cave lamp in Equipment (B).');}if(e.code==='Escape')pause();}
});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();if(mode==='play')pause();});
window.addEventListener('mousemove',e=>{if(mode!=='play'||paused||$('panel').open)return;if(document.pointerLockElement||drag){yaw-=e.movementX*.002;pitch=clamp(pitch-e.movementY*.002,-1.45,1.45);}});
function useResearchTool(){camera.getWorldDirection(compassDirection);const result=research.strike(position.toArray(),compassDirection.toArray());toast(result.message);updateHUD();}
renderer.domElement.addEventListener('pointerdown',e=>{if(mode==='play'&&!paused){drag={x:e.clientX,y:e.clientY};if(!touch&&e.button===0)useResearchTool();}});
window.addEventListener('pointerup',()=>drag=null);
renderer.domElement.addEventListener('touchmove',e=>{if(mode==='play'&&!paused&&drag){const t=e.touches[0];yaw-=(t.clientX-drag.x)*.004;pitch=clamp(pitch-(t.clientY-drag.y)*.004,-1.45,1.45);drag={x:t.clientX,y:t.clientY};e.preventDefault();}},{passive:false});
if(touch){
  const controls=document.createElement('div');controls.id='touch-controls';controls.hidden=true;
  controls.innerHTML=[['Space','&#8593;'],['KeyW','&#9650;'],['KeyC','&#8595;'],['KeyA','&#9664;'],['KeyS','&#9660;'],['KeyD','&#9654;'],['KeyE','E'],['KeyF','F'],['KeyB','B'],['KeyT','Stun'],['KeyG','Lab'],['KeyV','DPV']].map(([key,label])=>`<button data-key="${key}" aria-label="${key}">${label}</button>`).join('');document.body.append(controls);
  controls.querySelectorAll('button').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);if(b.dataset.key==='KeyE')collect();else if(b.dataset.key==='KeyB')showPanel('equipment');else if(b.dataset.key==='KeyG')showPanel('research');else if(b.dataset.key==='KeyT')useResearchTool();else if(b.dataset.key==='KeyV')research.configure('powered',!state.research.powered);else if(b.dataset.key==='KeyF'){if(state.owned.includes('lamp'))lamp=!lamp;}else keys.add(b.dataset.key);};b.onpointerup=b.onpointercancel=()=>keys.delete(b.dataset.key);});
}
function frame(now){
  const dt=Math.min((now-last)/1000,.05);last=now;elapsed+=dt;
  if(finale){
    if(!finale.failed)finale.elapsed=Math.min(finale.definition.duration,finale.elapsed+dt);
    finale.progress=finale.elapsed/finale.definition.duration;
    const index=Math.min(3,Math.floor(finale.progress*4));
    if(index!==finale.caption){finale.caption=index;$('finale-caption').textContent=finale.definition.captions[index]+(finale.definition.id==='voice'&&state.profile.rebirths?` It has welcomed you ${state.profile.rebirths} times before.`:'');}
    $('finale-progress').value=finale.progress;
    if(finale.progress>=1&&!finale.failed)finishFinale();
  }
  if(cycle&&!paused&&!finale)hour=(hour+dt/30)%24;
  if(mode==='intro'){
    camera.position.set(112+Math.sin(reducedMotion?0:elapsed*.025)*8,78,182);
    camera.lookAt(-12,-7,8);
  }else if(mode==='overview')orbit.update();
  else if(!paused&&!$('panel').open&&!finale)step(dt);
  const r=mode==='play'?region:typeof preview==='number'?REGIONS[preview]:REGIONS[0];
  const environment={hour,murk:clamp(murk+(CONSEQUENCE.hard?.18:0),0,1),region:r,lamp:mode==='play'?effectiveLamp:lamp,state,diver:mode==='play'&&!paused&&!$('panel').open&&!finale,finale:finale?{id:finale.definition.scene,progress:finale.progress,reduced:reducedMotion}:null};
  researchVisuals.update(elapsed,paused?0:dt,environment);
  graphics.update(elapsed,paused?0:dt,environment);
  if(mode!=='play'){$('magnet-sensor').hidden=true;magnet=null;}
  hudElapsed+=dt;
  if(hudElapsed>.15){
    hudElapsed=0;
    if(mode==='play'){updateHUD();if(!paused)detectRelic();}
    $('day-label').textContent=`${formatTime(hour)} / ${hour>6&&hour<18?'DAYLIGHT':'NIGHT WATERS'}`;
    if(touch)$('touch-controls').hidden=mode!=='play'||paused;
  }
  updateNavigation();
  requestAnimationFrame(frame);
}
document.querySelector('.edition').textContent=`EXPEDITION ${String(CYCLE+1).padStart(3,'0')} / ${state.profile.rebirths} REBIRTHS`;
updateCards();requestAnimationFrame(frame);
$('loading').dataset.stage='assets';
$('load-status').textContent='Preparing field equipment, textures and lake life...';
graphics.assetsReady.then(()=>{
  $('loading').dataset.stage='ready';
  $('load-status').textContent='Your expedition is ready.';
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    document.body.classList.remove('booting');
    $('loading').style.opacity='0';setTimeout(()=>$('loading').remove(),700);
    if(state.profile.pending)startFinale(state.profile.pending.ending,false,true);
    else if(state.profile.returning){state.profile.returning=false;save();enterWater();toast(`Rebirth ${state.profile.rebirths}. A different lake, a new expedition. Your archive remembers. Open Missions (N).`);}
  }));
  if(graphics.modelStatus.failed.length)toast(`Some models could not load: ${graphics.modelStatus.failed.join(', ')}. Procedural scenery is available.`);
  else if(graphics.textureStatus.failed.length)toast('Some surface textures could not load. Procedural materials remain available.');
});
// Read-only diagnostics support real-browser verification without changing expedition behavior.
window.stillwater={get diagnostics(){return {mode,paused,heading,magnet,wildlife:graphics.wildlife.members.map(b=>({id:b.id,species:b.species,cave:b.cave,role:b.role,scale:b.scale,home:[...b.home],position:[...b.position],phase:b.phase})),wildlifeWarning,profile:structuredClone(state.profile),facts:[...state.facts],worldSeed:WORLD_SEED,cycle:CYCLE,finale:finale?{id:finale.definition.id,progress:finale.progress,replay:finale.replay,debug:finale.debug}:null,position:position.toArray(),region:region.id,oxygen,tankLiters:oxygenTank(state.owned).liters,health,credits:state.credits,owned:[...state.owned],depthRating:depthSuit(state.owned).maxDepth,collected:[...state.collected],inventory:[...state.inventory],opened:[...state.opened],parts:[...state.parts],mechanisms:[...state.mechanisms],unlocks:[...state.unlocks],missions:[...state.missions],missionPoints:missionPoints(state),sturgeon:graphics.features.sturgeon.position.toArray(),webgl:renderer.capabilities.isWebGL2?2:1,streaming:graphics.features.streaming,terrainChunks:graphics.terrain.children.length,visibleTerrainChunks:graphics.terrain.children.filter(c=>c.visible).length,hour,murk,lamp,models:graphics.modelStatus,textures:graphics.textureStatus,quality:graphics.lowQuality?'low':'high',detail:graphics.details.stats,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,light:lightAt(...camera.position.toArray(),1)};}};
Object.defineProperty(window.stillwater,'research',{get(){return {actors:research.status,cargo:research.cargo.map(a=>({id:a.id,type:a.type,large:a.definition.large})),lampSeconds:research.lampRemaining,lampCapacity:lampCapacity(state.owned),lampActive:effectiveLamp,scooterCharge:research.scooterRemaining,movement:research.movement(position.y<.3),tool:state.research.tool,surfaceAuto:state.research.surfaceAuto,challenge:challenges.active,collection:{found:state.profile.catalogue.length,total:catalogue.length},badges:endingBadges(state.profile),atStation:atResearchStation(position.toArray()),mountain:mountainCaveAt(...position.toArray())?.id||null};}});
if(import.meta.env.DEV && new URLSearchParams(location.search).has('test')){
  window.stillwater.test={setPosition(p){position.set(...p);camera.position.copy(position);},setCredits(n){state.credits=n;},resume(){paused=false;$('pause').hidden=true;},setLook(y,p){yaw=y;pitch=p;},getRelics(){return relicData.filter(r=>!state.collected.includes(r.id));}};
}
