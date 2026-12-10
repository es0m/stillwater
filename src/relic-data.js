export const RELIC_TYPES = [
  { kind:'watch', name:'Surveyor Pocket Watch', description:'Its hands stopped during the first survey of the valley.' },
  { kind:'compass', name:'Tidekeeper Compass', description:'A brass compass whose needle still finds north.' },
  { kind:'amphora', name:'Springwater Amphora', description:'A handled offering vessel, stained blue by the drowned spring.' },
  { kind:'helmet', name:'Bronze Sentinel Helm', description:'A crested ceremonial helmet from a forgotten procession.' },
  { kind:'crown', name:'Reed-King Diadem', description:'A small crown worked into the shapes of lake reeds.' },
  { kind:'necklace', name:'Anchorstone Pendant', description:'A green stone set in a sailor-made bronze chain.' },
  { kind:'tablet', name:'Valley Survey Tablet', description:'Measured lines and water marks cut into a stone record.' },
  { kind:'shell', name:'Pearl Chamber Shell', description:'An intact spiral shell protecting a pale freshwater pearl.' },
  { kind:'fossil', name:'Spiral Bedrock Fossil', description:'A coiled impression from the rock beneath the old valley.' },
  { kind:'flower', name:'Frostglass Blossom', description:'A mineral flower with translucent, six-pointed petals.' },
  { kind:'sextant', name:'Horizon Finder', description:'An angular brass instrument made to measure distant lights.' },
  { kind:'recorder', name:'Copper Flight Recorder', description:'A riveted instrument case with one surviving gauge.' },
];
const PREFIXES = {
  shallows:'Shore',kelp:'Reedwater',cathedral:'Skylight',hollow:'Nightwater',abyss:'Archive',
  stone:'First Circle',greek:'Sanctuary',thermal:'Ember',frozen:'Frostmere',radiation:'Works',
  maze:'Labyrinth',caverns:'Underlake',vault:'Spiral Vault',
};
export function relicIdentity(region,index) {
  const type=RELIC_TYPES[index%RELIC_TYPES.length];
  return {...type,name:`${PREFIXES[region]} ${type.name}`};
}
export const PART_TYPES = [
  ['drive-gear','Main drive gear'],['idler-gear','Idler gear'],['crown-gear','Crown wheel'],
  ['dial','Engraved dial fragment'],['ring','Calendar ring'],['pointer','Indicator hand'],
  ['axle','Bronze axle'],['bridge','Bearing bridge'],['plate','Backplate fragment'],['crank','Winding crank'],
].map(([kind,name])=>({kind,name}));
export const MECHANISMS = [
  {id:'sounder',name:'Sounding Gauge',item:'sounding-gauge',credits:8,description:'A restored depth-recording instrument. Its bronze gear train follows the pressure dial.'},
  {id:'lunar',name:'Lunar Tide Calculator',item:'lunar-calculator',credits:12,description:'Ten fragments from the standing stones and sanctuary form a lunar calendar.'},
  {id:'course',name:'Aviator Course Computer',item:'course-computer',credits:14,description:'A mechanical navigation computer. Use it on the sunken plane console to decode its locked case.'},
  {id:'eclipse',name:'Eclipse Dial',item:'eclipse-dial',credits:12,description:'An interlocking dial reconstructed from pieces in both original caves.'},
  {id:'orrery',name:'Thermal Orrery',item:'thermal-orrery',credits:16,description:'A miniature bronze model rebuilt from the hot and freezing survey sites.'},
  {id:'integrator',name:'Survey Integrator',item:'survey-integrator',credits:14,description:'An analog instrument connecting the works survey to the great cavern.'},
  {id:'astrolabe',name:'Labyrinth Astrolabe',item:'labyrinth-astrolabe',credits:16,description:'A ringed direction finder reconstructed from the stone maze.'},
  {id:'calendar',name:'Underlake Calendar',item:'underlake-calendar',credits:20,description:'A geared calendar assembled from the archive and eastern vault fragments.'},
];
