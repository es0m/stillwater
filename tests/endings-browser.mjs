import {chromium} from 'playwright';
import {build,createServer,preview} from 'vite';
import {existsSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {ENDINGS} from '../src/endings.js';

const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const base=`http://127.0.0.1:${server.httpServer.address().port}`;
const executablePath=[process.env.CHROME_PATH,'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find(p=>p&&existsSync(p));
const args=['--enable-webgl','--ignore-gpu-blocklist',...(process.env.SOFTWARE_WEBGL==='1'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:process.platform==='win32'?['--use-angle=d3d11']:[])];
const browser=await chromium.launch({executablePath,headless:true,args}),errors=[];
let production=null;
mkdirSync('test-results',{recursive:true});
try{
  const page=await browser.newPage({viewport:{width:960,height:640}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(`${m.text()} (${m.location().url})`);});
  for(const webgl of[1,2]){
    await page.goto(`${base}/tests/finale-fixture.html?webgl=${webgl}`);
    await page.waitForFunction(()=>window.finaleFixture);
    for(const id of['drain','rupture','reset','singularity','starship']){
      const frames=[];
      const checkpoints=id==='starship'?[.08,.24,.42,.6,.75,.9]:[.08,.38,.68,.9];
      for(const p of checkpoints){
        const stats=await page.evaluate(([id,p])=>window.finaleFixture.render(id,p),[id,p]);
        assert.equal(stats.webgl,webgl);assert.equal(stats.error,0);assert.ok(stats.triangles>0);
        frames.push((await page.locator('#scene').screenshot()).toString('base64'));
        if(webgl===1)await page.screenshot({path:`test-results/ending-${id}-${Math.round(p*100)}.png`});
        if(id==='singularity'&&p===.08)assert.ok(stats.white>.2,'black hole starts against a white environment');
        if(id==='singularity'&&p===.9)assert.ok(stats.black>.95&&stats.lit>100,'white world becomes a visible starfield');
        if(id==='starship'){
          assert.ok(stats.drawCalls<180&&stats.triangles<250000,'launch uses bounded terrain, instancing and batched spray');
          assert.ok(stats.lit>100,'the outcrop, transformed engine and ascent remain visible');
        }
      }
      assert.equal(new Set(frames).size,checkpoints.length,`${id} has genuinely different rendered stages`);
      if(id==='starship'){
        const replay=await page.evaluate(()=>window.finaleFixture.render('starship',.42));
        assert.ok(replay.replayMeanDelta<.005&&replay.replayChangedFraction<.0001,`scrubbing back reconstructs the same lake transformation: ${JSON.stringify(replay)}`);
        await page.evaluate(()=>window.finaleFixture.render('starship',.45,true));
        const still=await page.evaluate(()=>window.finaleFixture.render('starship',.6,true));
        assert.ok(still.meanDelta<.005&&still.changedFraction<.0001,'reduced motion is static within each storyboard');
        const later=await page.evaluate(()=>window.finaleFixture.render('starship',.9,true));
        assert.ok(later.changedFraction>.05,'reduced motion still tells the ascent and space story');
        console.log(`PASS: starship exact outcrop, six launch stages, reversible scrubbing and reduced-motion storyboards on WebGL ${webgl}`);
        continue;
      }
      await page.evaluate(id=>window.finaleFixture.render(id,.15,true),id);
      const still=await page.evaluate(id=>window.finaleFixture.render(id,.8,true),id);
      assert.ok(still.meanDelta<.005&&still.changedFraction<.0001,`${id} freezes scene pixels apart from negligible GPU rounding: ${JSON.stringify(still)}`);
      if(id==='reset'){
        const end=await page.evaluate(()=>window.finaleFixture.render('reset',1));
        assert.ok(end.black>.999,'the self-aware diver ending fades completely to black');
      }
      console.log(`PASS: ${id} rendered stages and reduced motion on WebGL ${webgl}`);
    }
    console.log(`PASS: WebGL ${webgl} cinematics have distinct stages, starfield/blackout and reduced motion`);
  }
  await page.addInitScript(()=>localStorage.setItem('stillwater-expedition-v1',JSON.stringify({credits:19,owned:[],collected:[],profile:{rebirths:0}})));
  await page.goto(`${base}/?webgl=1`);await page.locator('#loading').waitFor({state:'detached',timeout:60000});
  await page.keyboard.press('F8');assert.equal(await page.locator('[data-preview]').count(),ENDINGS.length);
  const before=await page.evaluate(()=>({save:localStorage.getItem('stillwater-expedition-v1'),state:window.stillwater.diagnostics}));
  for(const ending of ENDINGS){
    await page.click(`[data-preview="${ending.id}"]`);
    await page.waitForFunction(id=>window.stillwater.diagnostics.finale?.id===id&&window.stillwater.diagnostics.finale.progress>.015,ending.id);
    assert.ok((await page.locator('#finale-cycle').textContent()).includes('PROGRESS UNCHANGED'));
    await page.keyboard.press('F8');assert.equal(await page.locator('[data-preview]').count(),ENDINGS.length);
  }
  await page.click('[data-preview="reset"]');
  await page.waitForFunction(()=>!window.stillwater.diagnostics.finale,null,{timeout:90000});
  assert.equal(await page.locator('[data-preview]').count(),ENDINGS.length,'automatic preview completion returns to selector');
  const after=await page.evaluate(()=>({save:localStorage.getItem('stillwater-expedition-v1'),state:window.stillwater.diagnostics}));
  assert.equal(after.save,before.save);
  for(const key of['position','credits','owned','profile','oxygen','health','hour','facts'])assert.deepEqual(after.state[key],before.state[key],key);
  await page.click('#close-panel');await page.setViewportSize({width:390,height:844});await page.keyboard.press('KeyP');
  await page.click('#ending-previews');assert.equal(await page.locator('[data-preview]').count(),ENDINGS.length);
  assert.equal(await page.locator('#panel').evaluate(e=>e.scrollWidth>e.clientWidth),false);
  await page.click('[data-preview="reset"]');await page.waitForFunction(()=>window.stillwater.diagnostics.finale?.progress>.03);
  assert.equal(await page.locator('#finale').evaluate(e=>e.scrollWidth>e.clientWidth),false);
  await page.screenshot({path:'test-results/ending-debug-mobile.png'});
  await page.keyboard.press('F8');
  assert.deepEqual(errors,[]);
  console.log('PASS: all locked endings preview with F8, natural completion and mobile settings access leave saved and live progress unchanged');
  await page.close();
  const previousEnvironment=process.env.NODE_ENV;
  // Vite's development server sets NODE_ENV in this test process.
  try{process.env.NODE_ENV='production';await build({logLevel:'warn'});}
  finally{if(previousEnvironment===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=previousEnvironment;}
  production=await preview({logLevel:'error',preview:{host:'127.0.0.1',port:0}});
  const release=await browser.newPage({viewport:{width:960,height:640}});
  release.on('pageerror',e=>errors.push(e.message));
  release.on('console',m=>{if(m.type()==='error')errors.push(`${m.text()} (${m.location().url})`);});
  await release.addInitScript(()=>{
    if(!localStorage.getItem('stillwater-expedition-v1'))localStorage.setItem('stillwater-expedition-v1',JSON.stringify({credits:19,owned:[],collected:[],profile:{rebirths:1,endings:['voice']}}));
  });
  await release.goto(`http://127.0.0.1:${production.httpServer.address().port}/?webgl=1&debug=1&test=1`);
  await release.locator('#loading').waitFor({state:'detached',timeout:60000});
  const saved=await release.evaluate(()=>localStorage.getItem('stillwater-expedition-v1'));
  await release.keyboard.press('F8');
  assert.equal(await release.locator('#panel').evaluate(e=>e.open),false,'production ignores F8, even with debug query flags');
  assert.equal(await release.evaluate(()=>window.stillwater.diagnostics.finale),null);
  assert.equal(await release.evaluate(()=>window.stillwater.test),undefined);
  await release.keyboard.press('KeyP');
  assert.equal(await release.locator('#ending-previews').count(),0,'production settings have no debug back door');
  await release.keyboard.press('F8');
  assert.equal(await release.locator('[data-preview]').count(),0);
  await release.click('#close-panel');await release.keyboard.press('KeyN');
  assert.equal(await release.locator('[data-replay="starship"]').count(),0,'unearned Cathedral launch is not exposed in the production archive');
  await release.click('[data-replay="voice"]');
  await release.waitForFunction(()=>window.stillwater.diagnostics.finale?.replay);
  await release.keyboard.press('F8');
  assert.equal(await release.evaluate(()=>window.stillwater.diagnostics.finale?.id),'voice','production F8 cannot interfere with legitimate archive replay');
  await release.click('#finale-skip');
  assert.equal(await release.locator('[data-replay="voice"]').isVisible(),true);
  assert.equal(await release.evaluate(()=>localStorage.getItem('stillwater-expedition-v1')),saved);
  assert.deepEqual(errors,[]);
  console.log('PASS: built production host ignores F8 and debug query flags, hides previews, and preserves normal archive replay');
  await release.evaluate(()=>{
    const data=JSON.parse(localStorage.getItem('stillwater-expedition-v1'));
    data.credits=47;data.owned=['fins'];data.profile={rebirths:2,endings:['voice'],pending:{cycle:2,ending:'starship'}};
    localStorage.setItem('stillwater-expedition-v1',JSON.stringify(data));
  });
  await release.reload();await release.locator('#loading').waitFor({state:'detached',timeout:60000});
  await release.waitForFunction(()=>window.stillwater.diagnostics.finale?.id==='starship'&&!window.stillwater.diagnostics.finale.replay);
  await Promise.all([release.waitForNavigation({waitUntil:'domcontentloaded'}),release.click('#finale-skip')]);
  await release.locator('#loading').waitFor({state:'detached',timeout:60000});
  const reborn=await release.evaluate(()=>window.stillwater.diagnostics);
  assert.equal(reborn.profile.rebirths,3);assert.equal(reborn.profile.lastEnding,'starship');
  assert.equal(reborn.profile.pending,null);assert.ok(reborn.profile.endings.includes('starship'));
  assert.equal(reborn.credits,0);assert.deepEqual(reborn.owned,[]);
  await release.reload();await release.locator('#loading').waitFor({state:'detached',timeout:60000});
  assert.equal(await release.evaluate(()=>window.stillwater.diagnostics.profile.rebirths),3,'reload cannot award the interrupted launch twice');
  await release.keyboard.press('KeyN');await release.click('[data-replay="starship"]');
  await release.waitForFunction(()=>window.stillwater.diagnostics.finale?.id==='starship'&&window.stillwater.diagnostics.finale.replay);
  const archived=await release.evaluate(()=>localStorage.getItem('stillwater-expedition-v1'));
  await release.click('#finale-skip');
  assert.equal(await release.evaluate(()=>localStorage.getItem('stillwater-expedition-v1')),archived);
  assert.deepEqual(errors,[]);
  console.log('PASS: interrupted production Cathedral launch recovers, awards exactly one rebirth, resets equipment and replays only after earning');
}finally{
  await browser.close();await server.close();
  if(production)await new Promise((resolve,reject)=>production.httpServer.close(error=>error?reject(error):resolve()));
}
