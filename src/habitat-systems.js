// Fixed routes keep return navigation and habitat gates stable across regenerated lakes.
export const HABITAT_SYSTEMS = {
  'reef-grotto': {habitat:'reef',species:'moray',route:[[-145,-10,130],[-145,-18,159],[-169,-30,169],[-189,-43,153],[-211,-57,166],[-237,-70,153]]},
  'ice-grotto': {habitat:'ice',species:'octopus',route:[[-380,-63,-190],[-404,-64,-190],[-415,-80,-213],[-395,-94,-237],[-415,-108,-259],[-399,-120,-280]]},
  'vent-grotto': {habitat:'thermal',species:'crab',route:[[380,-98,-240],[404,-100,-240],[417,-112,-261],[399,-122,-280],[419,-132,-302],[399,-136,-324]]},
  'chemical-grotto': {habitat:'chemical',species:'octopus',route:[[340,-58,42],[379,-68,42],[398,-80,62],[382,-94,84],[403,-108,104],[383,-122,124]]},
};

export function attachHabitatSystem(cave) {
  const definition=HABITAT_SYSTEMS[cave.id];
  if(!definition)return cave;
  const route=definition.route.map(p=>[...p]);
  const rooms=route.slice(1).map((center,i)=>({
    id:`${cave.id}-${i===4?'terminal':i===0?'nursery':`chamber-${i}`}`,
    center,radius:i===0?[...cave.radius]:i===4?[15,9,15]:[9,7,9],
    role:i===4?'terminal':i===0?'nursery':'passage',
  }));
  const terminal=rooms.at(-1);
  terminal.species=definition.species;
  const lightOffset=[8,['thermal','chemical'].includes(definition.habitat)?-4:4,definition.habitat==='ice'?7:-7];
  terminal.light={position:terminal.center.map((v,i)=>v+lightOffset[i]),color:{reef:'#8ce8ce',ice:'#a1dfff',thermal:'#ff9d67',chemical:'#bded72'}[definition.habitat],
    intensity:{reef:90,ice:90,thermal:170,chemical:145}[definition.habitat],distance:31,decay:1.3};
  cave.habitat=definition.habitat;
  cave.system={id:`${cave.id}-system`,route,rooms,tunnel:5.5,terminal};
  cave.terminal=terminal;
  cave.bounds=[
    Math.min(cave.bounds[0],...route.map(p=>p[0]-24)),
    Math.max(cave.bounds[1],...route.map(p=>p[0]+24)),
    Math.min(cave.bounds[2],...route.map(p=>p[2]-24)),
    Math.max(cave.bounds[3],...route.map(p=>p[2]+24)),
  ];
  cave.system.bounds=[
    [cave.bounds[0],Math.min(...rooms.map(r=>r.center[1]-r.radius[1]-8)),cave.bounds[2]],
    [cave.bounds[1],Math.max(...rooms.map(r=>r.center[1]+r.radius[1]+8)),cave.bounds[3]],
  ];
  cave.system.densityY=[
    Math.min(...rooms.map(r=>r.center[1]-r.radius[1]-7))-6,
    Math.max(cave.center[1]+cave.radius[1]+20,...rooms.map(r=>r.center[1]+r.radius[1]+7))+6,
  ];
  return cave;
}
