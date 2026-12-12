import { ITEMS, CHESTS } from './expedition.js';
import { SPECIMEN_TYPES } from './research.js';
import { CHALLENGE_ZONES } from './challenges.js';
import { ENDINGS } from './endings.js';
import { MECHANISMS } from './relic-data.js';

export function collectibleRegistry(relics){
  return [
    ...relics.map(r=>({id:`relic-${r.id}`,name:r.name,category:'Archaeology'})),
    ...Array.from({length:80},(_,i)=>({id:`fragment-part-${i}`,name:`Instrument fragment ${i+1}`,category:'Fragments'})),
    ...ITEMS.map(i=>({id:`item-${i.id}`,name:i.name,category:'Expedition objects'})),
    ...SPECIMEN_TYPES.map(s=>({id:`specimen-${s.id}`,name:s.name,category:'Live specimens'})),
    ...CHALLENGE_ZONES.map(z=>({id:`trophy-${z.id}`,name:z.name,category:'Challenge trophies'})),
  ];
}
export function recordCatalogue(state,registry){
  const found=[
    ...(state.profile.catalogue||[]),
    ...[...(state.profile.relics||[]),...state.collected].map(id=>`relic-${id}`),
    ...state.parts.map(id=>`fragment-${id}`),
    ...state.inventory.map(id=>`item-${id}`),
    ...CHESTS.filter(c=>c.item&&state.opened.includes(c.id)).map(c=>`item-${c.item}`),
    ...MECHANISMS.filter(m=>state.mechanisms.includes(m.id)).map(m=>`item-${m.item}`),
  ];
  const valid=new Set(registry.map(i=>i.id));
  state.profile.catalogue=[...new Set(found.filter(id=>valid.has(id)))];
  return state.profile.catalogue.length;
}
export function endingBadges(profile){
  return ENDINGS.filter(e=>profile.endings.includes(e.id)).map(e=>({id:`ending-${e.id}`,title:e.title}));
}
