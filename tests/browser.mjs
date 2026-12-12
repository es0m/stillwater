import { chromium } from 'playwright';
import { createServer } from 'vite';
import { existsSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { REGIONS, REEF_GARDENS, EQUIPMENT, PROTECTION, SHOP_EQUIPMENT, AZURE_EYE, SANCTUARY, PLANE, LANDMARKS, MAZES, CAVES, PUZZLE_GATES, planePoint, makeRelics } from '../src/world-data.js';
import { CHESTS, HOTSPOTS, DISCOVERIES, makeMechanismParts } from '../src/expedition.js';
import { ENDINGS,profileFrom } from '../src/endings.js';
import { MECHANISMS } from '../src/relic-data.js';
import { chartProjection } from '../src/navigation.js';
import { PREHISTORIC_RELICS } from '../src/mountain-caves.js';

const server=await createServer({server:{host:'127.0.0.1',port:0}});
await server.listen();
const address=server.httpServer.address(),base=`http://127.0.0.1:${address.port}`;
const executablePath=[process.env.CHROME_PATH,'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find(p=>p&&existsSync(p));
let browser,page;
const errors=[];
mkdirSync('test-results',{recursive:true});
try{
  const graphicsArgs=process.env.SOFTWARE_WEBGL==='1'
    ? ['--use-angle=swiftshader','--enable-unsafe-swiftshader']
    : ['--ignore-gpu-blocklist',...(process.platform==='win32'?['--use-angle=d3d11']:[])];
  browser=await chromium.launch({executablePath,headless:true,args:['--enable-webgl',...graphicsArgs]});
  page=await browser.newPage({viewport:{width:1440,height:1000}});
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  for(const webgl of [2,1]){
    await page.goto(`${base}/tests/water-fixture.html?webgl=${webgl}`);
    await page.waitForFunction(()=>window.waterFixture);
    const optics=await page.evaluate(()=>window.waterFixture.run());
    assert.equal(optics.webgl,webgl);
    assert.ok(optics.shallow>30,JSON.stringify(optics));
    assert.ok(optics.middle>5&&optics.middle<optics.shallow,JSON.stringify(optics));
    assert.ok(optics.deep<=1&&optics.deepGlow<=1,JSON.stringify(optics));
    assert.ok(optics.underwater>100&&optics.foreground>100,JSON.stringify(optics));
    assert.ok(optics.muddy<optics.shallow,JSON.stringify(optics));
    assert.ok(optics.resizedDeep<=1&&optics.resizedShallow>30,JSON.stringify(optics));
    console.log(`PASS: WebGL ${webgl} GPU pixels prove shallow/deep absorption, glowing-object opacity, underwater visibility, occlusion and resize correctness`,optics);
    const upward=await page.evaluate(()=>window.waterFixture.runUpward());
    assert.ok(upward.window>100&&upward.oblique>60&&upward.edge>20,JSON.stringify(upward));
    assert.ok(upward.critical<=1&&upward.outside<=1&&upward.outsideGlow<=1&&upward.grazing<=1,JSON.stringify(upward));
    assert.ok(Math.abs(upward.distantAir-upward.window)<=1,JSON.stringify(upward));
    assert.ok(upward.deeper<upward.window-40&&upward.longerPath<upward.deeper,JSON.stringify(upward));
    assert.ok(upward.deepSky.every((v,i)=>v<upward.shallowSky[i]-30),JSON.stringify(upward));
    assert.ok(Math.max(...upward.grazingSky)<180&&upward.foreground>100,JSON.stringify(upward));
    assert.ok(Math.abs(upward.crestForeground-optics.foreground)<=1,JSON.stringify(upward));
    assert.ok(Math.max(...upward.horizonSky)<100,JSON.stringify(upward));
    assert.ok(upward.crossingAbove>100&&upward.crossingBelow>100&&upward.belowCrest<=1,JSON.stringify(upward));
    assert.ok(upward.resizedWindow>100&&upward.resizedOutside<=1,JSON.stringify(upward));
    assert.equal(upward.error,0);
    console.log(`PASS: WebGL ${webgl} upward rays retain a shallow Snell window, reject air-side glow outside it, absorb sky with depth/path, preserve submerged foreground and cross/resize correctly`,upward);
    const haze=await page.evaluate(()=>window.waterFixture.runDeepHaze());
    assert.ok(haze.near>100&&haze.far<=2&&haze.seam<=2,JSON.stringify(haze));assert.equal(haze.error,0);
    console.log(`PASS: WebGL ${webgl} deep regional haze hides distant silhouettes without a differently colored sky/surface seam`,haze);
    await page.goto(`${base}/tests/materials-fixture.html?webgl=${webgl}`);
    await page.waitForFunction(()=>window.materialsFixture);
    const surfaces=await page.evaluate(()=>window.materialsFixture.run());
    assert.equal(surfaces.webgl,webgl);assert.equal(surfaces.error,0);
    assert.equal(surfaces.textures.loaded.length,14);assert.deepEqual(surfaces.textures.failed,[]);
    for(const sample of surfaces.samples){assert.ok(sample.mean>8&&sample.mean<250,JSON.stringify(sample));assert.ok(sample.colors>100,JSON.stringify(sample));}
    await page.screenshot({path:`test-results/24-materials-webgl-${webgl}.png`});
    console.log(`PASS: WebGL ${webgl} renders all six generated materials and terrain blending with detailed mesh forms`);
    const kelp=await page.evaluate(()=>window.materialsFixture.runKelp());
    assert.equal(kelp.error,0);assert.ok(kelp.rootMotion<.6,JSON.stringify(kelp));
    assert.ok(kelp.tipMotion>4,JSON.stringify(kelp));assert.ok(kelp.coverage>300,JSON.stringify(kelp));
    assert.ok(kelp.depthMismatch<.01,JSON.stringify(kelp));assert.ok(kelp.wakePixels>20,JSON.stringify(kelp));
    await page.screenshot({path:`test-results/27-kelp-motion-webgl-${webgl}.png`});
    console.log(`PASS: WebGL ${webgl} kelp has pinned roots, current-driven tips, diver response and matching animated color/depth silhouettes`,kelp);
    const coral=await page.evaluate(()=>window.materialsFixture.runCoral());
    assert.equal(coral.error,0);assert.equal(coral.samples.length,8);
    for(const sample of coral.samples)assert.ok(sample.coverage>100,JSON.stringify(sample));
    assert.equal(new Set(coral.samples.map(sample=>sample.silhouette)).size,8,'coral templates produce eight distinct rendered silhouettes');
    await page.screenshot({path:`test-results/28-coral-variants-webgl-${webgl}.png`});
    console.log(`PASS: WebGL ${webgl} renders eight distinct detailed reef silhouettes`,coral.samples);
    const wallCoral=await page.evaluate(()=>window.materialsFixture.runWallCoral());
    assert.equal(wallCoral.error,0);assert.ok(wallCoral.samples.every(s=>s.coverage>100),JSON.stringify(wallCoral));
    assert.equal(new Set(wallCoral.samples.map(s=>s.silhouette)).size,3);
    await page.screenshot({path:`test-results/32-wall-coral-webgl-${webgl}.png`});
    console.log(`PASS: WebGL ${webgl} renders distinct L-system antlers, lace fans and recursive plate colonies`,wallCoral.samples);
    const creatures=await page.evaluate(()=>window.materialsFixture.runWildlife());
    assert.equal(creatures.error,0);assert.ok(creatures.samples.every(n=>n>100),JSON.stringify(creatures));
    await page.screenshot({path:`test-results/33-cave-wildlife-webgl-${webgl}.png`});
    console.log(`PASS: WebGL ${webgl} renders moray jaws, crab claws and articulated octopus arms`,creatures.samples);
    const formations=await page.evaluate(()=>window.materialsFixture.runFormations());
    assert.equal(formations.error,0);assert.ok(formations.vertices.every(n=>n>300));
    await page.screenshot({path:`test-results/30-natural-formations-webgl-${webgl}.png`});
    const trees=await page.evaluate(()=>window.materialsFixture.runTrees());
    assert.equal(trees.error,0);assert.ok(trees.rootMotion<.6,JSON.stringify(trees));
    assert.ok(trees.tipMotion>1,JSON.stringify(trees));assert.ok(trees.coverage>300,JSON.stringify(trees));
    assert.ok(trees.depthMismatch<.01,JSON.stringify(trees));assert.ok(trees.motionPixels>20,JSON.stringify(trees));
    await page.screenshot({path:`test-results/29-tree-wind-webgl-${webgl}.png`});
    console.log(`PASS: WebGL ${webgl} renders three tree profiles with pinned roots, wind and matching alpha-tested color/depth silhouettes`,trees);
  }
  await page.route('**/textures/alloy-color.jpg',route=>route.fulfill({status:200,contentType:'image/png',body:'invalid-image'}));
  await page.goto(`${base}/tests/materials-fixture.html?webgl=1`);await page.waitForFunction(()=>window.materialsFixture);
  const fallback=await page.evaluate(()=>window.materialsFixture.run());
  assert.deepEqual(fallback.textures.failed,['alloy-color.jpg']);assert.equal(fallback.error,0);
  assert.ok(fallback.samples.find(s=>s.name==='alloy').mean>8,'missing image keeps a visible procedural material');
  await page.unroute('**/textures/alloy-color.jpg');
  console.log('PASS: an unavailable texture falls back without blocking initialization or breaking WebGL 1 rendering');
  await page.goto(`${base}/tests/natural-fixture.html?webgl=1`);
  await page.waitForFunction(()=>window.naturalFixture,null,{timeout:120000});
  for(const name of['works','eye','frost','reef','wall-reef','cathedral-outcrop','cathedral-wall',...CAVES.filter(c=>c.system).map(c=>c.id),'lakebed','cliffs','mountains']){
    const view=await page.evaluate(n=>window.naturalFixture.view(n),name);
    assert.equal(view.error,0);assert.equal(view.detail.reefBases,view.detail.coral+view.detail.fans);
    assert.ok(view.detail.wallReefs>400&&view.detail.wallAntlers>0&&view.detail.wallLace>0&&view.detail.wallPlates>0);
    for(const cave of CAVES.filter(c=>c.system)){
      const residents=view.encounters.filter(b=>b.cave===cave.id);
      assert.equal(residents.filter(b=>b.role==='terminal'&&b.scale>2).length,1);
      assert.equal(residents.filter(b=>b.role==='juvenile'&&b.scale<.6).length,3);
    }
    await page.screenshot({path:`test-results/31-natural-${name}.png`});
  }
  for(const cave of CAVES.filter(c=>c.system)){
    const name=`${cave.id}-terminal`;
    const lit=await page.evaluate(n=>window.naturalFixture.view(n,{lamp:false,hour:0,measure:true}),name);
    await page.screenshot({path:`test-results/36-${name}-habitat-light.png`});
    const dark=await page.evaluate(n=>window.naturalFixture.view(n,{lamp:false,hour:0,illuminated:false,measure:true}),name);
    assert.equal(lit.error,0);assert.equal(dark.error,0);
    assert.ok(lit.lighting.mean>dark.lighting.mean+.5&&dark.lighting.changedFraction>.02,JSON.stringify({name,lit:lit.lighting,dark:dark.lighting}));
  }
  console.log('PASS: ice, vent, reef and chemical terminal sources physically illuminate their guardian chambers without a diver lamp or daylight');
  console.log('PASS: actual WebGL 1 world renders regional deep haze, mainland-connected Azure Eye, ice formations, dense reefs, weathered Cathedral outcrop, lakebed and rocky terrain');
  let releaseBootstrap,releaseModels;
  const bootstrapGate=new Promise(resolve=>releaseBootstrap=resolve),modelGate=new Promise(resolve=>releaseModels=resolve);
  const requested=[];
  const recordRequest=request=>requested.push(request.url());
  page.on('request',recordRequest);
  await page.route('**/src/bootstrap.js*',async route=>{await bootstrapGate;await route.continue();});
  await page.route('**/models/*.glb',async route=>{await modelGate;await route.continue();});
  await page.goto(`${base}/?test=1&webgl=1`,{waitUntil:'commit'});
  await page.locator('#loading-title').waitFor({state:'visible'});
  assert.equal(await page.locator('#loading').getAttribute('data-stage'),'launch');
  assert.equal(await page.locator('#intro').isVisible(),false,'game controls stay hidden before startup');
  assert.equal(await page.evaluate(()=>typeof window.stillwater),'undefined');
  assert.ok(!requested.some(url=>/\/(?:src\/main\.js|models\/|textures\/)/.test(url)),'loading screen renders before game code or assets are requested');
  await page.screenshot({path:'test-results/00-loading-desktop.png'});
  for(const viewport of[{width:390,height:844},{width:320,height:568},{width:844,height:390}]){
    await page.setViewportSize(viewport);
    const layout=await page.evaluate(()=>{
      const screen=document.getElementById('loading').getBoundingClientRect();
      const elements=['loading-title','load-status'].map(id=>document.getElementById(id).getBoundingClientRect());
      const footer=document.querySelector('.loading-footer').getBoundingClientRect();
      return {fits:elements.every(r=>r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight),footerFits:footer.bottom<=innerHeight,overflow:document.documentElement.scrollWidth>innerWidth};
    });
    assert.ok(layout.fits&&layout.footerFits&&!layout.overflow,JSON.stringify({viewport,layout}));
    if(viewport.width===390)await page.screenshot({path:'test-results/00-loading-mobile.png'});
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.locator('.loading-orbit').evaluate(el=>getComputedStyle(el).animationName),'none');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width:1440,height:1000});
  releaseBootstrap();
  await page.waitForFunction(()=>document.getElementById('loading')?.dataset.stage==='assets',null,{timeout:120000});
  assert.equal(await page.locator('#loading').isVisible(),true,'loading screen remains while models are pending');
  assert.equal(await page.locator('#intro').isVisible(),false);
  await page.keyboard.press('KeyM');
  assert.equal(await page.locator('#panel').evaluate(el=>el.open),false,'shortcuts cannot open dialogs over the loading screen');
  await page.screenshot({path:'test-results/00-loading-assets.png'});
  releaseModels();
  await page.unrouteAll({behavior:'wait'});
  page.off('request',recordRequest);
  await page.waitForFunction(()=>window.stillwater?.diagnostics.models.loaded.length===3||document.getElementById('error-message'),null,{timeout:120000});
  assert.equal(await page.locator('#error-message').count(),0,'Scene initialization must succeed');
  await page.locator('#loading').waitFor({state:'detached'});
  assert.equal(await page.locator('body').evaluate(el=>el.classList.contains('booting')),false);
  console.log('PASS: first-paint loading screen needs no game assets, fits mobile/landscape, respects reduced motion and waits for real asset readiness');
  await page.screenshot({path:'test-results/01-surface.png'});
  const initial=await page.evaluate(()=>window.stillwater.diagnostics);
  assert.equal(initial.webgl,1,'Run the full expedition on an actual WebGL 1 context');
  assert.equal(initial.mode,'intro');assert.ok(initial.triangles>10000);assert.equal(initial.models.failed.length,0);
  assert.equal(initial.textures.loaded.length,14);assert.equal(initial.textures.failed.length,0);
  console.log('PASS: surface renders; all three local glTF models loaded',initial.triangles,'triangles,',initial.drawCalls,'draw calls');
  console.log('Procedural asset instances:',initial.detail);
  for(const species of['spruce','pine','alder'])assert.ok(initial.detail[`${species}Trees`]>0,`${species} participates in the generated forest`);
  for(const name of['coral0','coral1','coral2','coral3','fan0','fan1','fan2','fan3'])assert.ok(initial.detail[name]>0,`${name} participates in generated reef batches`);

  await page.click('#tour-button');
  assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.mode),'overview');
  await page.click('[data-region="2"]');
  await page.waitForTimeout(500);
  await page.screenshot({path:'test-results/02-cathedral-preview.png'});
  await page.click('#overview-dive');
  await page.evaluate(()=>window.stillwater.test.resume());
  const before=await page.evaluate(()=>window.stillwater.diagnostics.position);
  await page.keyboard.down('KeyW');
  await page.waitForFunction(()=>window.stillwater.diagnostics.position[2]<120,null,{timeout:45000});
  await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyC');
  await page.waitForFunction(()=>window.stillwater.diagnostics.position[1]<-.8,null,{timeout:15000});
  await page.keyboard.up('KeyC');
  const after=await page.evaluate(()=>window.stillwater.diagnostics.position);
  assert.ok(after[2]<before[2]-.5,`W movement ${before} -> ${after}`);
  console.log('PASS: real keyboard movement walks off the dock and submerges continuously');
  assert.equal(await page.locator('#magnet-sensor').isVisible(),false,'sensor is not granted to new divers');
  for(const [yaw,bearing]of[[0,'000'],[-Math.PI/2,'090'],[Math.PI,'180'],[Math.PI/2,'270'],[.0001,'000']]){
    await page.evaluate(y=>window.stillwater.test.setLook(y,.7),yaw);
    await page.waitForFunction(b=>document.getElementById('bearing').textContent===`${b}\u00b0`,bearing);
    const northAngle=await page.locator('#compass').evaluate(el=>parseFloat(el.style.getPropertyValue('--north-angle')));
    const heading=await page.evaluate(()=>window.stillwater.diagnostics.heading);
    assert.ok(Math.abs(northAngle+heading)<.001,'needle always counter-rotates against the actual camera heading');
    const needle=await page.locator('#north-needle').evaluate(el=>{const m=new DOMMatrix(getComputedStyle(el).transform);return{x:-m.c,y:-m.d};});
    assert.ok(Math.abs(needle.x-Math.sin(-heading*Math.PI/180))<.001);
    assert.ok(Math.abs(needle.y+Math.cos(-heading*Math.PI/180))<.001,'actual rendered north needle follows the camera heading');
  }
  await page.evaluate(()=>window.stillwater.test.setLook(0,-.12));
  console.log('PASS: camera-backed compass shows cardinal headings, rotates its north needle and wraps 360 to 000');

  const relic=await page.evaluate(()=>window.stillwater.test.getRelics().find(r=>r.region==='shallows'));
  await page.evaluate(p=>window.stillwater.test.setPosition(p),relic.position);
  await page.waitForFunction(id=>{const el=document.getElementById('interaction');return !el.hidden&&el.dataset.target===id;},relic.id);
  assert.ok((await page.locator('#interaction').textContent()).includes(relic.name));
  await page.keyboard.press('KeyE');
  assert.equal((await page.evaluate(()=>window.stillwater.diagnostics.collected)).length,1);
  assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.credits),1);
  await page.screenshot({path:'test-results/03-shallows.png'});
  console.log('PASS: proximity collection increments credits and removes a relic');

  // Place the diver only to bound test duration; purchases still execute through the real UI.
  await page.keyboard.press('KeyI');
  assert.equal(await page.locator('#use-object').isDisabled(),true);
  await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
  await page.evaluate(()=>window.stillwater.test.setCredits(160));
  await page.keyboard.press('KeyB');
  const diveEquipment=SHOP_EQUIPMENT.filter(e=>!PROTECTION.includes(e));
  async function checkDepthLimit(p,limit){
    await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
    await page.evaluate(p=>window.stillwater.test.setPosition(p),p);
    await page.keyboard.down('KeyC');
    await page.waitForFunction(limit=>window.stillwater.diagnostics.position[1]<-limit+.3,limit);
    await page.waitForTimeout(300);await page.keyboard.up('KeyC');
    assert.ok((await page.evaluate(()=>window.stillwater.diagnostics.position[1]))>=-limit,`${limit} m suit blocks real keyboard descent`);
    assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.depthRating),limit);
    await page.keyboard.press('KeyB');
  }
  await checkDepthLimit([AZURE_EYE.center[0],-17.5,AZURE_EYE.center[2]],18);
  for(const gear of diveEquipment){
    const beforeTank=gear.liters?await page.evaluate(()=>window.stillwater.diagnostics):null;
    await page.click(`[data-buy="${gear.id}"]`);
    if(gear.liters){
      const afterTank=await page.evaluate(()=>window.stillwater.diagnostics);
      assert.equal(afterTank.tankLiters,gear.liters);
      assert.ok(Math.abs(afterTank.oxygen*gear.liters-beforeTank.oxygen*beforeTank.tankLiters)<.01,'underwater tank purchase preserves existing gas');
      assert.ok((await page.locator('#tank-label').textContent()).startsWith(`${gear.liters} L /`));
    }
    if(gear.id==='rebreather')await checkDepthLimit([-94,-34.5,-9],35);
    if(gear.id==='lamp')await checkDepthLimit([MAZES[0].point(0)[0],-84.5,MAZES[0].point(0)[2]],85);
  }
  assert.deepEqual(await page.evaluate(()=>window.stillwater.diagnostics.owned),diveEquipment.map(e=>e.id));
  assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.depthRating),145);
  await page.screenshot({path:'test-results/04-equipment.png'});
  await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
  await page.evaluate(()=>window.stillwater.test.setPosition([0,4.3,132]));
  await page.waitForFunction(()=>document.getElementById('magnet-range').textContent==='Submerge to scan');
  assert.equal(await page.locator('#magnet-sensor').isVisible(),true);
  assert.equal(await page.locator('#magnet-arrow').isVisible(),false,'surface scans never show a stale direction');
  await page.evaluate(()=>window.stillwater.test.setPosition([460,-10,460]));
  await page.waitForFunction(()=>document.getElementById('magnet-range').textContent==='No local signal');
  assert.equal(await page.locator('#magnet-arrow').isVisible(),false,'out-of-range scans hide the SVG arrow');
  const sensedParts=makeMechanismParts();
  await page.evaluate(p=>window.stillwater.test.setPosition([p[0]+10,p[1]+4,p[2]+10]),sensedParts[0].position);
  await page.waitForFunction(()=>window.stillwater.diagnostics.magnet?.distance>1);
  assert.equal(await page.locator('#magnet-arrow').isVisible(),true);
  const sensor=await page.evaluate(()=>{
    const m=window.stillwater.diagnostics.magnet,heading=window.stillwater.diagnostics.heading;
    const matrix=new DOMMatrix(getComputedStyle(document.getElementById('magnet-arrow')).transform);
    return{m,heading,tip:{x:-matrix.c,y:-matrix.d},depth:document.getElementById('magnet-depth').textContent};
  });
  const relative=(sensor.m.bearing-sensor.heading)*Math.PI/180;
  assert.ok(Math.abs(sensor.tip.x-Math.sin(relative))<.001&&Math.abs(sensor.tip.y+Math.cos(relative))<.001,'sensor arrow really points toward its target in camera space');
  assert.ok(sensor.depth.includes(Math.abs(sensor.m.vertical)<2?'Same depth':sensor.m.vertical>0?'above':'below'));
  await page.screenshot({path:'test-results/28-magnetic-sensor.png'});
  for(const gear of PROTECTION){
    const r=REGIONS.find(r=>r.hazard===gear.id);
    await page.evaluate(p=>window.stillwater.test.setPosition(p),r.target);
    await page.waitForFunction(id=>window.stillwater.diagnostics.region===id,r.id);
    const start=await page.evaluate(()=>window.stillwater.diagnostics.health);
    await page.waitForFunction(h=>window.stillwater.diagnostics.health<h-1,start);
    await page.keyboard.press('KeyB');await page.click(`[data-buy="${gear.id}"]`);
    await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
    const protectedHealth=await page.evaluate(()=>window.stillwater.diagnostics.health);
    await page.waitForTimeout(500);
    assert.ok(Math.abs((await page.evaluate(()=>window.stillwater.diagnostics.health))-protectedHealth)<.1);
    await page.screenshot({path:`test-results/12-${r.id}.png`});
  }
  console.log('PASS: heat, freezing and radiation cause real health drain; each purchased protection stops its matching hazard');
  for(const r of REGIONS.slice(1)){
    await page.evaluate(p=>{window.stillwater.test.setPosition(p);window.stillwater.test.setLook(0,-.05);},r.target);
    await page.waitForFunction(id=>window.stillwater.diagnostics.region===id,r.id);
    await page.waitForFunction(name=>document.getElementById('region-name').textContent===name,r.name);
    assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.region),r.id);
    if(r.id==='cathedral')await page.evaluate(()=>window.stillwater.test.setLook(.15,.55));
    if(['cathedral','hollow','kelp','maze','vault','caverns','stone','greek'].includes(r.id))await page.screenshot({path:`test-results/05-${r.id}.png`});
  }
  console.log('PASS: equipment purchases, three tank capacities with conserved gas, and thirteen region classifications');
  assert.ok((await page.evaluate(()=>window.stillwater.diagnostics)).terrainChunks>50);
  assert.ok((await page.evaluate(()=>window.stillwater.diagnostics)).visibleTerrainChunks<50,'underwater terrain outside the fog range is culled');
  await page.evaluate(p=>window.stillwater.test.setPosition(p),[SANCTUARY.center[0],SANCTUARY.floorY+10,SANCTUARY.center[1]+100]);
  await page.waitForFunction(()=>window.stillwater.diagnostics.streaming.lowAreas>0);
  assert.ok((await page.evaluate(()=>window.stillwater.diagnostics)).streaming.lowAreas>0,'visible distant landmarks use lower-detail geometry');
  await page.evaluate(()=>{window.stillwater.test.setPosition([43,-28,-22]);window.stillwater.test.setLook(.55,-.4);});
  await page.waitForFunction(()=>document.getElementById('depth').textContent==='28.0');
  await page.screenshot({path:'test-results/09-detailed-wreck.png'});
  await page.evaluate(()=>{window.stillwater.test.setPosition([0,-49,-106]);window.stillwater.test.setLook(0,-.3);});
  await page.waitForFunction(()=>document.getElementById('depth').textContent==='49.0');
  await page.screenshot({path:'test-results/10-detailed-archive.png'});

  await page.keyboard.press('KeyM');await page.locator('#lake-map').waitFor();
  const chartPosition=await page.evaluate(()=>window.stillwater.diagnostics.position);
  assert.equal(await page.locator('#map-player-position').textContent(),`YOUR POSITION / X ${chartPosition[0].toFixed(1)} / Z ${chartPosition[2].toFixed(1)}`);
  const entrance=CAVES.find(c=>c.id==='maze').entrance;
  assert.ok((await page.locator('#map-entrance-guide').textContent()).includes(`X ${entrance[0].toFixed(1)} / Z ${entrance[2].toFixed(1)} / DEPTH ${(-entrance[1]).toFixed(1)} M`));
  for(const [i,r]of REEF_GARDENS.entries())assert.ok((await page.locator('#map-reef-guide').textContent()).includes(`R${i+1} / ${r.name} / X ${r.center[0]} / Z ${r.center[1]}`));
  for(const c of CAVES.filter(c=>c.cliff))assert.ok((await page.locator('#map-cave-guide').textContent()).includes(c.name));
  async function inspectChart(chartPage,x,z,tap=false){
    const canvas=chartPage.locator('#lake-map');await canvas.scrollIntoViewIfNeeded();
    const rect=await canvas.boundingBox(),[px,py]=chartProjection(1000,675).point(x,z);
    const point={x:px/1000*rect.width,y:py/675*rect.height};
    if(tap)await canvas.tap({position:point});else await chartPage.mouse.move(rect.x+point.x,rect.y+point.y);
    await chartPage.waitForFunction(()=>document.getElementById('map-cursor').textContent.startsWith('CHART POINT'));
    const coordinates=(await chartPage.locator('#map-cursor').textContent()).match(/X (-?[\d.]+) \/ Z (-?[\d.]+)/);
    assert.ok(coordinates&&Math.abs(Number(coordinates[1])-x)<1&&Math.abs(Number(coordinates[2])-z)<1,`chart pointer must use real X/Z at responsive size: ${coordinates}`);
    assert.equal(await chartPage.locator('#map-probe').isVisible(),true);
  }
  await inspectChart(page,150,100);
  const chartRect=await page.locator('#lake-map').boundingBox();
  await page.mouse.move(chartRect.x+3,chartRect.y+3);
  await page.waitForFunction(()=>document.getElementById('map-cursor').textContent==='Outside surveyed chart');
  assert.equal(await page.locator('#map-probe').isVisible(),false);
  await inspectChart(page,entrance[0],entrance[2]);
  assert.deepEqual(await page.evaluate(()=>window.stillwater.diagnostics.position),chartPosition,'inspecting chart coordinates never teleports the diver');
  await page.screenshot({path:'test-results/06-map.png'});
  console.log('PASS: map shows diver X/Z, the Underlake maze entrance and correctly scaled signed cursor coordinates');
  await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
  await page.keyboard.press('KeyJ');await page.locator('.journal-entry').first().waitFor();
  assert.ok((await page.locator('#panel-content').textContent()).includes(`1 / ${makeRelics().length+PREHISTORIC_RELICS.length}`));
  await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
  await page.keyboard.press('Escape');
  await page.click('#settings-button');
  await page.locator('#time-slider').fill('0');await page.locator('#time-slider').dispatchEvent('input');
  await page.locator('#cycle').uncheck();
  await page.locator('#murk-slider').fill('.85');await page.locator('#murk-slider').dispatchEvent('input');
  const atmosphere=await page.evaluate(()=>window.stillwater.diagnostics);
  assert.ok(atmosphere.hour<.1);assert.equal(atmosphere.murk,.85);
  await page.selectOption('#quality','high');
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const highTriangles=await page.evaluate(()=>window.stillwater.diagnostics.triangles);
  await page.selectOption('#quality','low');
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.quality),'low');
  assert.ok((await page.evaluate(()=>window.stillwater.diagnostics.triangles))<highTriangles*.9,'Low quality must actually reduce rendered geometry');
  await page.selectOption('#quality','high');
  assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.quality),'high');
  await page.screenshot({path:'test-results/07-environment.png'});
  await page.locator('#time-slider').fill('11.5');await page.locator('#time-slider').dispatchEvent('input');
  await page.locator('#murk-slider').fill('.15');await page.locator('#murk-slider').dispatchEvent('input');
  await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
  await page.keyboard.press('KeyR');
  await page.waitForFunction(()=>document.getElementById('region-name').textContent==='Stillwater Field Station');
  await page.evaluate(()=>window.stillwater.test.setLook(Math.PI,.15));
  await page.screenshot({path:'test-results/11-detailed-camp.png'});
  assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.oxygen),100);
  console.log('PASS: map, journal, night, silt control and camp rescue');

  async function place(p,yaw=0,pitch=0){
    await page.evaluate(({p,yaw,pitch})=>{window.stillwater.test.setPosition(p);window.stillwater.test.setLook(yaw,pitch);},{p,yaw,pitch});
    await page.waitForFunction(y=>Math.abs(Number(document.getElementById('depth').textContent)-Math.max(0,-y))<.2,p[1]);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  }
  async function chest(id){
    const c=CHESTS.find(c=>c.id===id);await place(c.position);
    await page.waitForFunction(id=>{const el=document.getElementById('interaction');return !el.hidden&&el.dataset.target===id;},c.id);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(id=>window.stillwater.diagnostics.opened.includes(id),id);
  }
  async function use(item,id){
    const h=HOTSPOTS.find(h=>h.id===id);await place(h.position);
    await page.keyboard.press('KeyI');
    await page.selectOption('#use-item',item);await page.selectOption('#use-target',id);
    await page.click('#use-object');
    await page.waitForFunction(flag=>window.stillwater.diagnostics.unlocks.includes(flag),h.unlock);
    await page.screenshot({path:`test-results/15-use-${item}.png`});
    await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
  }
  await place([13,4.5,154.9],Math.PI,0);
  await page.keyboard.down('KeyW');
  await page.waitForFunction(()=>window.stillwater.diagnostics.position[2]>161.3,null,{timeout:15000});
  await page.keyboard.up('KeyW');
  await page.waitForFunction(()=>Math.abs(window.stillwater.diagnostics.position[1]-8.5)<.05);
  await page.evaluate(()=>window.stillwater.test.setLook(.8,-.25));
  await page.screenshot({path:'test-results/18-aligned-station-stairs.png'});
  await place([21,8.5,154.5],1.98,-.42);
  await page.screenshot({path:'test-results/19-station-stair-profile.png'});
  console.log('PASS: actual keyboard walking crosses the dock connection and climbs every stair onto the station porch');
  await place([SANCTUARY.center[0],SANCTUARY.floorY+9,SANCTUARY.center[1]+21],0,-.3);
  await page.screenshot({path:'test-results/20-grounded-sanctuary.png'});
  await place([SANCTUARY.center[0],SANCTUARY.floorY+8,SANCTUARY.center[1]+26],0,-.55);
  await page.screenshot({path:'test-results/20b-sanctuary-mechanism-parts.png'});
  await place([LANDMARKS.stone[0],-20,LANDMARKS.stone[1]+24],0,-.25);
  await page.screenshot({path:'test-results/21-aligned-stone-circle.png'});
  await place([PLANE.position[0]+16,PLANE.position[1]+10,PLANE.position[2]+18],.72,-.35);
  await page.screenshot({path:'test-results/22-sunken-plane.png'});
  const engineCamera=planePoint(4.5,1.2,-5.7),engineTarget=planePoint(6,-.6,-2.0),direction=engineTarget.map((v,i)=>v-engineCamera[i]);
  await place(engineCamera,Math.atan2(-direction[0],-direction[2]),Math.atan2(direction[1],Math.hypot(direction[0],direction[2])));
  await page.screenshot({path:'test-results/25-plane-engine-detail.png'});
  await place([SANCTUARY.center[0],SANCTUARY.floorY+2,SANCTUARY.center[1]+16],0,-.55);
  await page.screenshot({path:'test-results/26-mechanical-find-detail.png'});
  await page.keyboard.press('KeyM');await page.click('[data-map-eye]');
  assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.mode),'overview');
  await page.waitForTimeout(300);await page.screenshot({path:'test-results/13-azure-eye-surface.png'});
  await page.click('#overview-dive');await page.evaluate(()=>window.stillwater.test.resume());
  await place(AZURE_EYE.arch[0],-Math.PI/2,0);
  await page.screenshot({path:'test-results/14-azure-eye-arch.png'});
  await page.keyboard.down('KeyW');
  await page.waitForFunction(x=>window.stillwater.diagnostics.position[0]>x,AZURE_EYE.arch[1][0],{timeout:20000});
  await page.keyboard.up('KeyW');
  console.log('PASS: Azure Eye preview and actual keyboard swim through its submerged arch');

  for(const cave of CAVES.filter(c=>c.cliff)){
    const d=cave.center.map((v,i)=>v-cave.entrance[i]);
    await place(cave.entrance,Math.atan2(-d[0],-d[2]),Math.atan2(d[1],Math.hypot(d[0],d[2])));
    await page.keyboard.down('KeyW');
    await page.waitForFunction(p=>Math.hypot(...window.stillwater.diagnostics.position.map((v,i)=>v-p[i]))<3,cave.center,{timeout:20000});
    await page.keyboard.up('KeyW');
    await page.waitForFunction(name=>document.getElementById('region-name').textContent===name,cave.name);
    await page.screenshot({path:`test-results/34-enter-${cave.id}.png`});
    for(const waypoint of cave.system.route.slice(2))await swimTo(waypoint);
    await page.waitForFunction(name=>document.getElementById('region-name').textContent===name,cave.name);
    const residents=await page.evaluate(id=>window.stillwater.diagnostics.wildlife.filter(b=>b.cave===id),cave.id);
    assert.equal(residents.filter(b=>b.role==='terminal'&&b.scale>2).length,1);
    assert.equal(residents.filter(b=>b.role==='juvenile'&&b.scale<.6).length,3);
    await page.screenshot({path:`test-results/37-descended-${cave.id}.png`});
    for(const waypoint of cave.system.route.slice(0,-1).reverse())await swimTo(waypoint);
    await page.keyboard.press('KeyR');
    await page.waitForFunction(()=>window.stillwater.diagnostics.health===100&&!window.stillwater.diagnostics.wildlifeWarning);
  }
  const moray=await page.evaluate(()=>window.stillwater.diagnostics.wildlife.find(b=>b.cave==='vent-grotto'&&b.species==='moray'&&b.role==='juvenile'));
  await place(moray.position.map((v,i)=>v+(i===2?.2:0)));
  await page.waitForFunction(()=>window.stillwater.diagnostics.wildlifeWarning?.includes('MORAY'));
  const beforeBite=await page.evaluate(()=>window.stillwater.diagnostics.health);
  await page.waitForFunction(h=>window.stillwater.diagnostics.health<h-.25,beforeBite,{timeout:20000});
  await page.keyboard.press('KeyM');
  const pausedHealth=await page.evaluate(()=>window.stillwater.diagnostics.health);
  await page.waitForTimeout(1000);
  assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.health),pausedHealth,'wildlife does not bite through open menus');
  await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
  await page.keyboard.press('KeyR');
  await page.waitForFunction(()=>!window.stillwater.diagnostics.wildlifeWarning&&window.stillwater.diagnostics.health===100);
  console.log('PASS: keyboard swimming descends and returns through all four habitat systems, reaches one guardian each, and juvenile strikes respect menu pauses and rescue');

  await chest('starter');
  assert.ok((await page.evaluate(()=>window.stillwater.diagnostics.inventory)).includes('crank'));
  const sluiceCave=CAVES.find(c=>c.id==='maze'),innerWheel=HOTSPOTS.find(h=>h.id==='sluice-wheel-inner');
  async function swimTo(target){
    const p=await page.evaluate(()=>window.stillwater.diagnostics.position),d=target.map((v,i)=>v-p[i]);
    await page.evaluate(d=>window.stillwater.test.setLook(Math.atan2(-d[0],-d[2]),Math.atan2(d[1],Math.hypot(d[0],d[2]))),d);
    await page.keyboard.down('KeyW');
    try{await page.waitForFunction(target=>Math.hypot(...window.stillwater.diagnostics.position.map((v,i)=>v-target[i]))<.9,target,{timeout:30000});}
    finally{await page.keyboard.up('KeyW');}
  }
  await place(sluiceCave.entrance);
  await swimTo(MAZES[0].point(62));
  const routeParents=new Map([[62,null]]),queue=[62];
  for(const cell of queue)for(const next of MAZES[0].passages[cell])if(!routeParents.has(next)){routeParents.set(next,cell);queue.push(next);}
  const solution=[];for(let cell=0;cell!==null;cell=routeParents.get(cell))solution.unshift(cell);
  for(const cell of solution.slice(1))await swimTo(MAZES[0].point(cell));
  const vale=DISCOVERIES.find(d=>d.id==='vale');
  await place([vale.position[0]+1.5,vale.position[1]+1.5,vale.position[2]+2],.55,-.65);
  await page.screenshot({path:'test-results/32-vale-remains.png'});
  await place(vale.position);
  await page.waitForFunction(()=>document.getElementById('interaction').dataset.target==='vale');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(()=>window.stillwater.diagnostics.facts.includes('vale-found'));
  assert.ok((await page.locator('#panel-content').textContent()).includes('DR. M. VALE'));
  await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
  await place(MAZES[0].point(0),Math.PI/2,0);
  await page.screenshot({path:'test-results/33-sealed-sluice.png'});
  await page.keyboard.down('KeyW');await page.waitForTimeout(1000);await page.keyboard.up('KeyW');
  assert.ok((await page.evaluate(()=>window.stillwater.diagnostics.position[0]))>PUZZLE_GATES[0].position[0]+1.5);
  await page.keyboard.press('KeyI');
  assert.equal(await page.locator('#use-target option[value="sluice-wheel"]').count(),0,'there is no exterior control');
  await page.selectOption('#use-item','crank');await page.selectOption('#use-target',innerWheel.id);
  await page.click('#use-object');
  await page.waitForFunction(()=>window.stillwater.diagnostics.unlocks.includes('sluice-open'));
  await page.screenshot({path:'test-results/31-sluice-maze-side-unlock.png'});
  await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
  await page.keyboard.down('KeyW');
  await page.waitForFunction(x=>window.stillwater.diagnostics.position[0]<x,PUZZLE_GATES[0].position[0]-6,{timeout:10000});
  await page.keyboard.up('KeyW');
  const heart=DISCOVERIES.find(d=>d.id==='heart');
  await place([-277,-82,-365.5],Math.PI/2,0);
  await page.waitForTimeout(1400);await page.screenshot({path:'test-results/34-answering-chamber.png'});
  await place(heart.position);
  await page.waitForFunction(()=>document.getElementById('interaction').dataset.target==='heart');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(()=>window.stillwater.diagnostics.facts.includes('heart-seen'));
  assert.equal(await page.locator('[data-ending]').count(),ENDINGS.length);
  await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
  console.log('PASS: actual swimming crosses the entire maze from its Underlake approach, discovers Vale, opens opaque doors from inside and reaches every ending choice');
  await chest('circle');
  await place(HOTSPOTS[1].position);await page.keyboard.press('KeyI');
  await page.selectOption('#use-item','crank');await page.selectOption('#use-target','temple-socket');
  await page.click('#use-object');assert.ok((await page.locator('#use-result').textContent()).includes('do not fit'));
  assert.ok(!(await page.evaluate(()=>window.stillwater.diagnostics.unlocks)).includes('temple-open'));
  await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
  await use('sun-disc','temple-socket');await chest('temple');
  await use('lens','survey-beacon');await chest('frost');
  await use('crystal','regulator');await chest('vent');
  await chest('maze');await chest('underlake');await chest('vault');
  const parts=makeMechanismParts(),beforeParts=await page.evaluate(()=>window.stillwater.diagnostics.credits);
  for(const part of parts.slice(0,30)){
    await place(part.position);
    await page.waitForFunction(id=>{const reading=window.stillwater.diagnostics.magnet;return reading?.id===id&&reading.distance<.1;},part.id);
    assert.equal(await page.locator('#magnet-sensor').isVisible(),true);
    assert.equal(await page.locator('#magnet-arrow').isVisible(),false,'directly above a fragment, the depth cue replaces the undefined horizontal bearing');
    await page.waitForFunction(id=>{const el=document.getElementById('interaction');return !el.hidden&&el.dataset.target===id;},part.id);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(id=>window.stillwater.diagnostics.parts.includes(id),part.id);
    await page.waitForFunction(id=>window.stillwater.diagnostics.magnet?.id!==id,part.id);
    if(part.id==='part-8')assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.credits),beforeParts,'individual fragments are not currency');
    if(part.id==='part-9')assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.credits),beforeParts+MECHANISMS[0].credits);
  }
  assert.deepEqual(await page.evaluate(()=>window.stillwater.diagnostics.mechanisms),MECHANISMS.slice(0,3).map(m=>m.id));
  await page.keyboard.press('KeyI');
  assert.equal(await page.locator('[data-mechanism][data-complete="true"]').count(),3);
  await page.screenshot({path:'test-results/23-automatic-mechanism-sets.png'});
  await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
  await use('course-computer','plane-console');await chest('plane');
  for(let i=0;i<2;i++){
    const r=await page.evaluate(()=>window.stillwater.test.getRelics().find(r=>r.region==='shallows'));
    await place(r.position);
    await page.waitForFunction(id=>{const el=document.getElementById('interaction');return !el.hidden&&el.dataset.target===id;},r.id);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(id=>window.stillwater.diagnostics.collected.includes(id),r.id);
  }
  const fish=await page.evaluate(()=>window.stillwater.diagnostics.sturgeon);
  await place([fish[0]+12,fish[1]+3,fish[2]+10],.8,-.12);
  await page.waitForFunction(()=>window.stillwater.diagnostics.missions.includes('keeper'));
  await page.screenshot({path:'test-results/16-great-sturgeon.png'});
  await page.keyboard.press('KeyN');
  assert.ok((await page.evaluate(()=>window.stillwater.diagnostics.missionPoints))>=40);
  assert.equal(await page.locator('.story-entry[data-unlocked="true"]').count(),6);
  await page.screenshot({path:'test-results/17-narrative-missions.png'});
  await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
  const finalProgress=await page.evaluate(()=>window.stillwater.diagnostics);
  console.log('PASS: named artifacts, three automatic ten-part reconstructions, real plane-console/case puzzle, inventory combinations, actual sluice traversal, sturgeon encounter and six narrative chapters');

  await page.reload();await page.waitForFunction(()=>window.stillwater?.diagnostics.models.loaded.length===3);
  assert.equal((await page.evaluate(()=>window.stillwater.diagnostics.collected)).length,3);
  assert.deepEqual(await page.evaluate(()=>window.stillwater.diagnostics.owned),SHOP_EQUIPMENT.map(e=>e.id));
  assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.tankLiters),36);
  for(const key of ['inventory','opened','parts','mechanisms','credits','unlocks','missions','missionPoints','facts'])assert.deepEqual((await page.evaluate(()=>window.stillwater.diagnostics))[key],finalProgress[key],key);
  console.log('PASS: progress survives reload');
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:'test-results/08-mobile.png'});
  assert.ok(await page.locator('#dive-button').isVisible());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  console.log('PASS: mobile layout fits viewport');
  const mobileContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const mobileSave=await page.evaluate(()=>localStorage.getItem('stillwater-expedition-v1'));
  await mobileContext.addInitScript(saved=>localStorage.setItem('stillwater-expedition-v1',saved),mobileSave);
  const mobilePage=await mobileContext.newPage();
  mobilePage.on('pageerror',error=>errors.push(error.message));
  await mobilePage.goto(base);
  await mobilePage.locator('#loading').waitFor({state:'detached',timeout:60000});
  await mobilePage.tap('#dive-button');
  await mobilePage.locator('#touch-controls').waitFor({state:'visible'});
  assert.equal(await mobilePage.locator('#magnet-sensor').isVisible(),true);
  for(const viewport of[{width:390,height:844},{width:320,height:568},{width:844,height:390}]){
    await mobilePage.setViewportSize(viewport);
    const layout=await mobilePage.evaluate(()=>{
      const sensor=document.getElementById('compass').getBoundingClientRect(),controls=document.getElementById('touch-controls').getBoundingClientRect();
      const overlaps=sensor.left<controls.right&&sensor.right>controls.left&&sensor.top<controls.bottom&&sensor.bottom>controls.top;
      return{fits:sensor.left>=0&&sensor.right<=innerWidth&&sensor.top>=0&&sensor.bottom<=innerHeight,overlaps};
    });
    assert.ok(layout.fits&&!layout.overlaps,JSON.stringify({viewport,layout}));
    await mobilePage.screenshot({path:`test-results/29-sensor-mobile-${viewport.width}.png`});
  }
  await mobilePage.setViewportSize({width:390,height:844});
  assert.equal(await mobilePage.evaluate(()=>window.stillwater.diagnostics.quality),'low');
  const mobileStart=await mobilePage.evaluate(()=>window.stillwater.diagnostics.position[2]);
  const forwardButton=await mobilePage.locator('#touch-controls [data-key="KeyW"]').boundingBox();
  const cdp=await mobileContext.newCDPSession(mobilePage);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:forwardButton.x+20,y:forwardButton.y+20}]});
  await mobilePage.waitForFunction(start=>window.stillwater.diagnostics.position[2]<start-.5,mobileStart);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await mobilePage.tap('#map-button');
  await mobilePage.locator('#lake-map').waitFor({state:'visible'});
  await inspectChart(mobilePage,entrance[0],entrance[2],true);
  assert.equal(await mobilePage.locator('#panel').evaluate(el=>el.scrollWidth>el.clientWidth),false,'map coordinates and entrance guidance fit on a phone');
  await mobilePage.screenshot({path:'test-results/30-coordinate-map-mobile.png'});
  await mobileContext.close();
  console.log('PASS: touch swim controls move the player on an emulated phone');
  await page.evaluate(owned=>localStorage.setItem('stillwater-expedition-v1',JSON.stringify({credits:23,owned,collected:['shallows-0'],visited:['shallows'],coins:Array.from({length:10},(_,i)=>`coin-${i}`)})),EQUIPMENT.map(e=>e.id));
  await page.reload();await page.waitForFunction(()=>window.stillwater?.diagnostics.models.loaded.length===3);
  const migrated=await page.evaluate(()=>window.stillwater.diagnostics);
  assert.equal(migrated.credits,23+MECHANISMS[0].credits);
  assert.equal(migrated.parts.length,10);assert.deepEqual(migrated.mechanisms,['sounder']);
  assert.equal(migrated.depthRating,145);assert.ok(migrated.owned.includes('deep-suit'));
  assert.equal(migrated.tankLiters,8,'old saves keep the starter tank without inventing purchased capacity');
  await page.reload();await page.waitForFunction(()=>window.stillwater?.diagnostics.models.loaded.length===3);
  assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.credits),migrated.credits);
  console.log('PASS: actual legacy browser save migrates coin progress and suit access, persists reconstruction, and cannot farm rewards by reload');
  await page.setViewportSize({width:1440,height:1000});
  let history=profileFrom(null);
  const finaleFrames=new Set();
  for(const ending of ENDINGS){
    await page.evaluate(saved=>localStorage.setItem('stillwater-expedition-v1',JSON.stringify(saved)),{...finalProgress,profile:history});
    await page.reload();await page.locator('#loading').waitFor({state:'detached',timeout:60000});
    await page.click('#dive-button');await page.evaluate(()=>window.stillwater.test.resume());
    await place(DISCOVERIES.find(d=>d.id==='heart').position);
    await page.keyboard.press('KeyI');
    await page.click(`[data-ending="${ending.id}"]`);
    await page.waitForFunction(()=>window.stillwater.diagnostics.finale?.progress>.12);
    finaleFrames.add((await page.locator('#world').screenshot()).toString('base64'));
    await page.screenshot({path:`test-results/ending-${ending.id}.png`});
    if(ending.id==='voice'){
      await page.reload();await page.locator('#loading').waitFor({state:'detached',timeout:60000});
      await page.waitForFunction(()=>window.stillwater.diagnostics.finale?.id==='voice');
      assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.profile.rebirths),0,'an interrupted sequence is pending, not already rewarded');
      await page.evaluate(()=>{
        window.originalSave=Storage.prototype.setItem;
        Storage.prototype.setItem=function(){throw new DOMException('Intentional full storage','QuotaExceededError');};
      });
      await page.click('#finale-skip');
      assert.equal(await page.locator('#finale-save-error').isVisible(),true);
      assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.profile.rebirths),0);
      await page.evaluate(()=>Storage.prototype.setItem=window.originalSave);
    }
    if(ending.id!=='reflection')await page.evaluate(()=>{document.getElementById('finale-skip').click();document.getElementById('finale-skip').click();});
    await page.waitForFunction(count=>window.stillwater?.diagnostics.profile.rebirths===count&&!window.stillwater.diagnostics.finale,history.rebirths+1,{timeout:60000});
    await page.locator('#loading').waitFor({state:'detached',timeout:60000});
    const reborn=await page.evaluate(()=>window.stillwater.diagnostics);
    assert.equal(reborn.credits,0);assert.deepEqual(reborn.owned,[]);assert.deepEqual(reborn.unlocks,[]);
    assert.deepEqual(reborn.parts,[]);assert.deepEqual(reborn.inventory,[]);
    assert.equal(reborn.cycle,history.rebirths+1);assert.notEqual(reborn.worldSeed,73129);
    assert.ok(reborn.profile.evidence.includes('vale-found'));assert.ok(reborn.profile.endings.includes(ending.id));
    assert.ok(reborn.position[1]>0&&Math.abs(reborn.position[2]-132)<1,'new run returns to camp');
    history=reborn.profile;history.returning=false;
    await page.evaluate(()=>window.stillwater.test.resume());
    await page.keyboard.press('KeyN');
    await page.click(`[data-replay="${ending.id}"]`);
    await page.waitForFunction(()=>window.stillwater.diagnostics.finale?.replay===true);
    await page.click('#finale-skip');
    assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.profile.rebirths),history.rebirths,'archived replay never rewards or resets a run');
    await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
  }
  assert.equal(finaleFrames.size,ENDINGS.length,'different rendered scenes, not text variants');
  assert.equal(history.rebirths,ENDINGS.length);assert.equal(history.endings.length,ENDINGS.length);
  console.log('PASS: all registered distinct WebGL 1 finales, interrupted-sequence recovery, quota-error retry, exactly-once rebirths, full resets, regenerated worlds and unscored replays');
  await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});
  await page.keyboard.press('KeyN');await page.click('[data-replay="reflection"]');
  await page.waitForFunction(()=>window.stillwater.diagnostics.finale?.replay);
  assert.equal(await page.locator('#finale').evaluate(el=>el.scrollWidth>el.clientWidth),false);
  const sceneClip={x:125,y:230,width:140,height:260};
  const stillFrame=await page.screenshot({clip:sceneClip});
  await page.waitForTimeout(600);
  assert.deepEqual(await page.screenshot({clip:sceneClip}),stillFrame,'reduced motion stops camera movement and diver animation, excluding the moving HTML progress bar');
  await page.screenshot({path:'test-results/ending-mobile-reduced-motion.png'});
  await page.click('#finale-skip');assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.profile.rebirths),ENDINGS.length);
  console.log('PASS: reduced-motion ending replay and caption controls fit mobile');
  const failedStartup=await browser.newPage({viewport:{width:390,height:844}});
  await failedStartup.route('**/src/main.js*',route=>route.fulfill({status:200,contentType:'text/javascript',body:'throw new Error("Intentional startup failure");'}));
  await failedStartup.goto(base);
  await failedStartup.waitForFunction(()=>document.getElementById('loading')?.dataset.stage==='error');
  assert.equal(await failedStartup.locator('#loading-retry').isVisible(),true);
  assert.ok((await failedStartup.locator('#load-status').textContent()).includes('try again'));
  assert.equal(await failedStartup.locator('#intro').isVisible(),false);
  await failedStartup.screenshot({path:'test-results/00-loading-retry.png'});
  await failedStartup.close();
  console.log('PASS: startup failure keeps the loading screen readable and exposes a retry action');
  assert.deepEqual(errors,[],'Browser must not emit runtime / WebGL shader errors');
  console.log('PASS: no browser runtime or shader errors');
}catch(error){
  console.log('Browser errors:',errors);
  if(page){console.log('FAIL diagnostics:',await page.evaluate(()=>window.stillwater?.diagnostics));await page.screenshot({path:'test-results/failure.png',timeout:10000}).catch(()=>{});}
  throw error;
}finally{
  await browser?.close();
  await server.close();
}
