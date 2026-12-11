import { ITEMS, HOTSPOTS, MISSIONS, STORY, DISCOVERIES, missionPoints, interactionReachable } from './expedition.js';
import { MECHANISMS, PART_TYPES } from './relic-data.js';
import { ENDINGS, storyAvailable } from './endings.js';

export function missionPanel(content, state) {
  const points=missionPoints(state);
  content.innerHTML=`<h2 id="panel-title">The missing expedition.</h2><p class="lead"><strong>${points} mission points</strong> &middot; ${state.missions.length} / ${MISSIONS.length} missions complete. Points automatically unlock the recordings below; credits buy equipment.</p>
    <h3>Active field missions</h3>${MISSIONS.map(m=>`<article class="journal-entry" data-mission="${m.id}"><div class="eyebrow">${state.missions.includes(m.id)?'COMPLETE':'FIELD MISSION'} / ${m.points} MP</div><h3>${m.name}</h3><p>${m.clue}</p></article>`).join('')}
    <h3 class="story-heading">Vale's recordings</h3>${STORY.map(chapter=>{
      const available=state.profile?.recordings?.includes(chapter.points)||storyAvailable(chapter,{...state,points});
      return `<article class="journal-entry story-entry" data-story-points="${chapter.points}" data-unlocked="${available}"><div class="eyebrow">${available?'RECORDING RECOVERED':`LOCKED / ${chapter.points} MISSION POINTS + FIELD EVIDENCE`}</div><h3>${available?chapter.title:'An unread recording'}</h3><p>${available?chapter.text:points<chapter.points?`Earn ${chapter.points-points} more mission points to reconstruct this part of the expedition.`:'Find Vale and examine the chamber beyond the sealed sluice.'}</p></article>`;
    }).join('')}
    <h3 class="story-heading">Permanent expedition archive / ${state.profile?.rebirths||0} rebirths</h3>
    <p class="help-line">Rebirth resets credits, equipment, relics, instruments, tools, missions and gates. The archive and rebirth count survive. Replays never award a rebirth.</p>
    ${DISCOVERIES.filter(d=>state.facts.includes(d.fact)||state.profile?.evidence.includes(d.fact)).map(d=>`<article class="journal-entry"><h3>${d.title}</h3><p>${d.text}</p></article>`).join('')}
    ${ENDINGS.map(e=>state.profile?.endings.includes(e.id)?`<article class="journal-entry"><h3>${e.title}</h3><p>${e.consequence}</p><button class="text-button" data-replay="${e.id}">Replay recording / no reward</button></article>`:'<article class="journal-entry"><h3>An undiscovered ending</h3><p>Find the sealed chamber and choose how to respond.</p></article>').join('')}`;
}

export function inventoryPanel(content, state, position, onUse, focus = null) {
  const nearby=HOTSPOTS.filter(h=>interactionReachable(position,h.position,state));
  const inventory=ITEMS.filter(i=>state.inventory.includes(i.id));
  const target=nearby.find(h=>h.id===focus)||nearby[0];
  content.innerHTML=`<h2 id="panel-title">Use one thing on another.</h2><p class="lead">Examine your objects, approach a mechanism, then choose <strong>Use X on Y</strong>. You must recover X first. Opening this panel pauses the expedition.</p>
    ${focus?`<article class="journal-entry"><div class="eyebrow">EXAMINE</div><h3>${HOTSPOTS.find(h=>h.id===focus).name}</h3><p>${HOTSPOTS.find(h=>h.id===focus).description}</p></article>`:''}
    <div class="use-controls"><label>Object X<select id="use-item" ${inventory.length?'':'disabled'}>${inventory.length?inventory.map(i=>`<option value="${i.id}">${i.name}</option>`).join(''):'<option>Find an object first</option>'}</select></label>
    <label>Target Y<select id="use-target" ${nearby.length?'':'disabled'}>${nearby.length?nearby.map(h=>`<option value="${h.id}" ${h===target?'selected':''}>${h.name}${state.unlocks.includes(h.unlock)?' (working)':''}</option>`).join(''):'<option>Approach a mechanism</option>'}</select></label>
    <button class="primary" id="use-object" ${inventory.length&&nearby.length?'':'disabled'}>Use X on Y</button><p id="use-result" role="status"></p></div>
    <h3>Clockwork fragments / automatic reconstruction</h3><p class="help-line">Find all ten matching parts to restore an instrument automatically. Rewards are granted once. Restored instruments appear here and on the station porch bench.</p>
    ${MECHANISMS.map((set,s)=>{const count=PART_TYPES.filter((_,i)=>state.parts.includes(`part-${s*10+i}`)).length;return `<article class="journal-entry" data-mechanism="${set.id}" data-complete="${state.mechanisms.includes(set.id)}"><div class="eyebrow">${count} / 10 PARTS / ${state.mechanisms.includes(set.id)?'RESTORED':`REWARD ${set.credits} CREDITS`}</div><h3>${set.name}</h3><progress max="10" value="${count}" aria-label="${set.name} fragments">${count}/10</progress><p>${set.description}</p><p class="help-line">${PART_TYPES.map((part,i)=>`${state.parts.includes(`part-${s*10+i}`)?'&#10003;':'&#9633;'} ${part.name}`).join(' &middot; ')}</p></article>`;}).join('')}
    <h3>Carried objects</h3>${inventory.length?inventory.map(i=>`<article class="journal-entry"><div class="eyebrow">EXAMINE OBJECT</div><h3>${i.name}</h3><p>${i.description}</p></article>`).join(''):'<p class="help-line">Your inventory is empty. Search the lost equipment chest east of the dock.</p>'}
    <p class="help-line">Tools remain in your inventory after use. Wrong combinations do not consume objects. Mechanisms cannot be used from a distance or through solid rock.</p>`;
  const item=content.querySelector('#use-item'),targetInput=content.querySelector('#use-target'),button=content.querySelector('#use-object');
  function sentence(){
    if(inventory.length&&nearby.length)button.textContent=`Use ${ITEMS.find(i=>i.id===item.value).name} on ${HOTSPOTS.find(h=>h.id===targetInput.value).name}`;
  }
  item.onchange=targetInput.onchange=sentence;sentence();
  button.onclick=()=>{
    const result=onUse(item.value,targetInput.value);
    content.querySelector('#use-result').textContent=result.message;
    if(result.ok)button.disabled=true;
  };
}
