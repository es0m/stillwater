export const SAVE_KEY='stillwater-expedition-v1';
export function cycleSeed(cycle=0){
  if(!cycle)return 73129;
  return (Math.imul(cycle,1664525)+1013904223)>>>0;
}
export function readCycle(){
  if(typeof window==='undefined')return 0;
  try{
    const data=JSON.parse(globalThis.localStorage?.getItem(SAVE_KEY)||'null');
    if(!Array.isArray(data?.owned)||!Array.isArray(data?.collected))return 0;
    const n=data?.profile?.rebirths;
    return Number.isSafeInteger(n)&&n>=0&&n<1000000?n:0;
  }catch{return 0;}
}
export const CYCLE=readCycle();
export const WORLD_SEED=cycleSeed(CYCLE);
export function readConsequence(){
  if(typeof window==='undefined')return {ending:null,hard:false};
  try{
    const p=JSON.parse(globalThis.localStorage?.getItem(SAVE_KEY)||'null')?.profile;
    return {ending:typeof p?.lastEnding==='string'?p.lastEnding:null,hard:p?.difficulty==='challenging'};
  }catch{return {ending:null,hard:false};}
}
export const CONSEQUENCE=readConsequence();
