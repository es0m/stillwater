import { chromium } from 'playwright';
import { createServer } from 'vite';
import { existsSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { REGIONS, EQUIPMENT, PROTECTION, SHOP_EQUIPMENT, AZURE_EYE, SANCTUARY, PLANE, LANDMARKS, MAZES, PUZZLE_GATES, planePoint, makeRelics } from '../src/world-data.js';
import { CHESTS, HOTSPOTS, makeMechanismParts } from '../src/expedition.js';
import { MECHANISMS } from '../src/relic-data.js';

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
    await page.goto(`${base}/tests/materials-fixture.html?webgl=${webgl}`);
    await page.waitForFunction(()=>window.materialsFixture);
    const surfaces=await page.evaluate(()=>window.materialsFixture.run());
    assert.equal(surfaces.webgl,webgl);assert.equal(surfaces.error,0);
    assert.equal(surfaces.textures.loaded.length,12);assert.deepEqual(surfaces.textures.failed,[]);
    for(const sample of surfaces.samples){assert.ok(sample.mean>8&&sample.mean<250,JSON.stringify(sample));assert.ok(sample.colors>100,JSON.stringify(sample));}
    await page.screenshot({path:`test-results/24-materials-webgl-${webgl}.png`});
    console.log(`PASS: WebGL ${webgl} renders all six generated materials and terrain blending with detailed mesh forms`);
  }
  await page.route('**/textures/alloy-color.jpg',route=>route.fulfill({status:200,contentType:'image/png',body:'invalid-image'}));
  await page.goto(`${base}/tests/materials-fixture.html?webgl=1`);await page.waitForFunction(()=>window.materialsFixture);
  const fallback=await page.evaluate(()=>window.materialsFixture.run());
  assert.deepEqual(fallback.textures.failed,['alloy-color.jpg']);assert.equal(fallback.error,0);
  assert.ok(fallback.samples.find(s=>s.name==='alloy').mean>8,'missing image keeps a visible procedural material');
  await page.unroute('**/textures/alloy-color.jpg');
  console.log('PASS: an unavailable texture falls back without blocking initialization or breaking WebGL 1 rendering');
  await page.goto(`${base}/?test=1&webgl=1`);
  await page.waitForFunction(()=>window.stillwater?.diagnostics.models.loaded.length===3||document.getElementById('error-message'),null,{timeout:120000});
  assert.equal(await page.locator('#error-message').count(),0,'Scene initialization must succeed');
  await page.locator('#loading').waitFor({state:'detached'});
  await page.screenshot({path:'test-results/01-surface.png'});
  const initial=await page.evaluate(()=>window.stillwater.diagnostics);
  assert.equal(initial.webgl,1,'Run the full expedition on an actual WebGL 1 context');
  assert.equal(initial.mode,'intro');assert.ok(initial.triangles>10000);assert.equal(initial.models.failed.length,0);
  assert.equal(initial.textures.loaded.length,12);assert.equal(initial.textures.failed.length,0);
  console.log('PASS: surface renders; all three local glTF models loaded',initial.triangles,'triangles,',initial.drawCalls,'draw calls');
  console.log('Procedural asset instances:',initial.detail);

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

  await page.keyboard.press('KeyM');await page.locator('#lake-map').waitFor();await page.screenshot({path:'test-results/06-map.png'});
  await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());
  await page.keyboard.press('KeyJ');await page.locator('.journal-entry').first().waitFor();
  assert.ok((await page.locator('#panel-content').textContent()).includes(`1 / ${makeRelics().length}`));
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

  await chest('starter');
  assert.ok((await page.evaluate(()=>window.stillwater.diagnostics.inventory)).includes('crank'));
  const wheel=HOTSPOTS[0];await place(wheel.position,-Math.PI/2,0);
  await page.keyboard.down('KeyW');await page.waitForTimeout(1000);await page.keyboard.up('KeyW');
  assert.ok((await page.evaluate(()=>window.stillwater.diagnostics.position[0]))<PUZZLE_GATES[0].position[0]-1.5);
  await use('crank','sluice-wheel');
  await place(wheel.position,-Math.PI/2,0);await page.keyboard.down('KeyW');
  await page.waitForFunction(x=>window.stillwater.diagnostics.position[0]>x,PUZZLE_GATES[0].position[0]+6,{timeout:10000});
  await page.keyboard.up('KeyW');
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
    await page.waitForFunction(id=>{const el=document.getElementById('interaction');return !el.hidden&&el.dataset.target===id;},part.id);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(id=>window.stillwater.diagnostics.parts.includes(id),part.id);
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
  for(const key of ['inventory','opened','parts','mechanisms','credits','unlocks','missions','missionPoints'])assert.deepEqual((await page.evaluate(()=>window.stillwater.diagnostics))[key],finalProgress[key],key);
  console.log('PASS: progress survives reload');
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:'test-results/08-mobile.png'});
  assert.ok(await page.locator('#dive-button').isVisible());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  console.log('PASS: mobile layout fits viewport');
  const mobileContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const mobilePage=await mobileContext.newPage();
  mobilePage.on('pageerror',error=>errors.push(error.message));
  await mobilePage.goto(base);
  await mobilePage.locator('#loading').waitFor({state:'detached',timeout:60000});
  await mobilePage.tap('#dive-button');
  await mobilePage.locator('#touch-controls').waitFor({state:'visible'});
  assert.equal(await mobilePage.evaluate(()=>window.stillwater.diagnostics.quality),'low');
  const mobileStart=await mobilePage.evaluate(()=>window.stillwater.diagnostics.position[2]);
  const forwardButton=await mobilePage.locator('#touch-controls [data-key="KeyW"]').boundingBox();
  const cdp=await mobileContext.newCDPSession(mobilePage);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:forwardButton.x+20,y:forwardButton.y+20}]});
  await mobilePage.waitForFunction(start=>window.stillwater.diagnostics.position[2]<start-.5,mobileStart);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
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
