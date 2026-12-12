// These archaeological systems deliberately do not join the wildlife habitat roster.
const definitions = [
  {
    id:'ochre-mountain',name:'The Ochre Mountain',requiredSuit:'survey-suit',gear:'fins',depth:'18 - 35 m',
    route:[[-300,-26,45],[-340,-29,55],[-365,-31,85],[-397,-26,66],[-422,-21,94],[-414,-13,130],[-397,-5,154],[-380,4,172],[-359,15,186],[-333,15,190]],
    rooms:[
      {id:'pebble-pocket',center:[-343,-29,34],radius:[12,9,12]},
      {id:'echo-pool',center:[-365,-31,85],radius:[13,10,14]},
      {id:'western-pocket',center:[-407,-26,58],radius:[12,9,12]},
      {id:'ochre-sump',center:[-422,-21,94],radius:[13,10,14]},
      {id:'high-sump',center:[-438,-14,136],radius:[12,9,12]},
      {id:'painted-gallery',center:[-333,15,190],radius:[20,11,15],floor:10,dry:true},
    ],
    branches:[{from:1,to:[-343,-29,34]},{from:3,to:[-407,-26,58]},{from:5,to:[-438,-14,136]}],
    paintings:[{room:'painted-gallery',position:[-333,16,190],direction:[0,0,1],motif:'aurochs'},
      {room:'painted-gallery',position:[-339,16,190],direction:[0,0,-1],motif:'hands'}],
  },
  {
    id:'antler-mountain',name:'The Antler Archive',requiredSuit:'deep-suit',gear:'rebreather',depth:'35 - 65 m',
    route:[[306,-52,-105],[342,-58,-120],[376,-62,-104],[409,-55,-134],[435,-42,-105],[428,-25,-68],[409,-12,-43],[418,0,-13],[426,9,16],[407,19,39],[382,19,57]],
    rooms:[
      {id:'deep-vestibule',center:[342,-58,-120],radius:[13,11,13]},
      {id:'sediment-pocket',center:[344,-58,-145],radius:[12,10,12]},
      {id:'antler-pocket',center:[375,-61,-84],radius:[12,11,13]},
      {id:'split-sump',center:[409,-55,-134],radius:[13,12,14]},
      {id:'rising-pocket',center:[448,-25,-61],radius:[12,10,12]},
      {id:'air-bell',center:[426,9,16],radius:[12,10,14],floor:4,dry:true},
      {id:'antler-gallery',center:[382,19,57],radius:[21,12,17],floor:14,dry:true},
    ],
    branches:[{from:1,to:[344,-58,-145]},{from:2,to:[375,-61,-84]},{from:5,to:[448,-25,-61]}],
    paintings:[{room:'antler-gallery',position:[382,21,57],direction:[0,0,1],motif:'deer'},
      {room:'antler-gallery',position:[376,20,57],direction:[0,0,-1],motif:'spiral'}],
  },
];

function bounds(center,radius,padding=7){
  return [center[0]-radius[0]-padding,center[0]+radius[0]+padding,center[2]-radius[2]-padding,center[2]+radius[2]+padding];
}
function segment(a,b,radius=6,shell=true){
  const delta=b.map((v,i)=>v-a[i]);
  return {a,b,delta,inverseLength:1/delta.reduce((s,v)=>s+v*v,0),radius,shell,
    bounds:[Math.min(a[0],b[0])-radius-7,Math.max(a[0],b[0])+radius+7,Math.min(a[2],b[2])-radius-7,Math.max(a[2],b[2])+radius+7]};
}
export const MOUNTAIN_CAVES=definitions.map(c=>{
  const rooms=c.rooms.map(r=>({...r,bounds:bounds(r.center,r.radius),
    inner:{inverse:r.radius.map(v=>1/v),min:Math.min(...r.radius)},
    outer:{inverse:r.radius.map(v=>1/(v+7)),min:Math.min(...r.radius)+7}}));
  const segments=c.route.slice(1).map((p,i)=>({...segment(c.route[i],p,6,i!==0),mainRoute:true}));
  segments.push(...c.branches.map(b=>segment(c.route[b.from],b.to,5)));
  const all=[...rooms,...segments],box=[Math.min(...all.map(p=>p.bounds[0])),Math.max(...all.map(p=>p.bounds[1])),Math.min(...all.map(p=>p.bounds[2])),Math.max(...all.map(p=>p.bounds[3]))];
  const ys=[...c.route.map(p=>p[1]),...rooms.flatMap(r=>[r.center[1]-r.radius[1],r.center[1]+r.radius[1]])];
  return {...c,rooms,segments,bounds:box,densityY:[Math.min(...ys)-14,Math.max(...ys)+7],entrance:c.route[0],
    center:c.route.at(-1),radius:rooms.at(-1).radius,skylight:false,habitat:'reef',
    regionInfo:{id:c.id,name:c.name,short:c.name,depth:c.depth,gear:c.gear,requiredSuit:c.requiredSuit,color:'#cb9c74',fog:'#313136',murk:.018,
      description:'A submerged mountain passage rises through side chambers to a sealed prehistoric painted gallery.'}};
});
export const MOUNTAIN_CAVE_REGIONS=MOUNTAIN_CAVES.map(c=>c.regionInfo);

export const MOUNTAIN_CAVE_ITEMS = [
  {id:'ochre-mountain-pigment',name:'Ochre pigment stone',kind:'sun-disc',position:[-338,10.8,189],value:8,region:'ochre-mountain',description:'An iron-rich rubbing stone beside the original ochre animal figures.'},
  {id:'ochre-mountain-beads',name:'Shell bead strand',kind:'jewelry',position:[-328,10.8,192],value:10,region:'ochre-mountain',description:'Perforated shells preserve evidence of an early lakeside community.'},
  {id:'antler-mountain-carving',name:'Engraved antler fragment',kind:'tablet',position:[377,14.8,56],value:14,region:'antler-mountain',description:'Repeated animal marks cut into shed antler, preserved above the flooded passage.'},
  {id:'antler-mountain-lamp',name:'Stone pigment bowl',kind:'bowl',position:[387,14.8,59],value:12,region:'antler-mountain',description:'A shallow stone vessel still bears traces of red mineral pigment.'},
];
export const PREHISTORIC_RELICS=MOUNTAIN_CAVE_ITEMS;

export function mountainColumn(x,z,margin=0){
  const result=[];
  for(const cave of MOUNTAIN_CAVES)if(inBounds(cave.bounds,x,z,margin)){
    const rooms=cave.rooms.filter(p=>inBounds(p.bounds,x,z,margin)),segments=cave.segments.filter(p=>inBounds(p.bounds,x,z,margin));
    if(rooms.length||segments.length)result.push({cave,x,z,floor:routeFloor(cave,x,z),rooms,segments});
  }
  return result;
}
function inBounds(b,x,z,padding=0){return x>=b[0]-padding&&x<=b[1]+padding&&z>=b[2]-padding&&z<=b[3]+padding;}
function routeFloor(cave,x,z){
  let nearest=Infinity,floor=-Infinity;
  for(const s of cave.segments)if(s.mainRoute){
    const length=s.delta[0]*s.delta[0]+s.delta[2]*s.delta[2];
    const t=Math.max(0,Math.min(1,((x-s.a[0])*s.delta[0]+(z-s.a[2])*s.delta[2])/length));
    const dx=x-s.a[0]-s.delta[0]*t,dz=z-s.a[2]-s.delta[2]*t,distance=dx*dx+dz*dz;
    if(distance<nearest){nearest=distance;floor=s.a[1]+s.delta[1]*t-5;}
  }
  return floor;
}
function roomValue(r,x,y,z,padding=0){
  const field=padding===0?r.inner:padding===7?r.outer:null;
  if(field)return (1-Math.hypot((x-r.center[0])*field.inverse[0],(y-r.center[1])*field.inverse[1],(z-r.center[2])*field.inverse[2]))*field.min;
  const radius=r.radius.map(v=>v+padding);
  return (1-Math.hypot((x-r.center[0])/radius[0],(y-r.center[1])/radius[1],(z-r.center[2])/radius[2]))*Math.min(...radius);
}
function segmentSample(s,x,y,z,padding=0){
  const t=Math.max(0,Math.min(1,((x-s.a[0])*s.delta[0]+(y-s.a[1])*s.delta[1]+(z-s.a[2])*s.delta[2])*s.inverseLength));
  const centerY=s.a[1]+s.delta[1]*t;
  return [s.radius+padding-Math.hypot(x-s.a[0]-s.delta[0]*t,y-centerY,z-s.a[2]-s.delta[2]*t),centerY-5];
}
export function mountainContains(cave,x,y,z,padding=2){
  if(!inBounds(cave.bounds,x,z,padding)||y<cave.densityY[0]||y>cave.densityY[1])return false;
  for(const room of cave.rooms)if(roomValue(room,x,y,z,padding)>0&&(room.floor===undefined||y>room.floor-padding))return true;
  return cave.segments.some(s=>{const [v,floor]=segmentSample(s,x,y,z,padding);return v>0&&y>floor-padding;});
}
export function mountainCaveAt(x,y,z){return MOUNTAIN_CAVES.find(c=>mountainContains(c,x,y,z));}

export function mountainDensity(x,y,z,value,column){
  const candidates=column??mountainColumn(x,z);
  let outer=-Infinity,inner=-Infinity;
  for(const entry of candidates){
    const {cave,rooms,segments}=entry;
    if(y<cave.densityY[0]||y>cave.densityY[1])continue;
    let cavity=-Infinity;
    const floor=entry.x===x&&entry.z===z?entry.floor:routeFloor(cave,x,z);
    for(const r of rooms){
      if(!inBounds(r.bounds,x,z))continue;
      outer=Math.max(outer,roomValue(r,x,y,z,7));
      cavity=Math.max(cavity,Math.min(roomValue(r,x,y,z),r.floor===undefined?Infinity:y-r.floor));
    }
    for(const s of segments){
      if(!inBounds(s.bounds,x,z))continue;
      if(s.shell)outer=Math.max(outer,segmentSample(s,x,y,z,7)[0]);
      cavity=Math.max(cavity,segmentSample(s,x,y,z)[0]);
    }
    // One horizontal route projection prevents overlapping round caps undercutting a dry ramp.
    inner=Math.max(inner,Math.min(cavity,y-floor));
  }
  return Math.min(Math.max(value,outer),-inner);
}
