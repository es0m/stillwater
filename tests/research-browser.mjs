import {chromium} from 'playwright';
import {createServer} from 'vite';
import {existsSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {SHOP_EQUIPMENT} from '../src/world-data.js';
import {RESEARCH_EQUIPMENT} from '../src/research.js';
import {MOUNTAIN_CAVES,PREHISTORIC_RELICS} from '../src/mountain-caves.js';

const phases=new Set((process.env.RESEARCH_BROWSER_PHASE||'research,zones,mountains').split(','));
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false}});await server.listen();
const base=`http://127.0.0.1:${server.httpServer.address().port}`;
const executablePath=[process.env.CHROME_PATH,'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find(p=>p&&existsSync(p));
const browser=await chromium.launch({executablePath,headless:true,args:['--enable-webgl','--ignore-gpu-blocklist',...(process.env.SOFTWARE_WEBGL==='1'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:process.platform==='win32'?['--use-angle=d3d11']:[])]});
const errors=[];mkdirSync('test-results',{recursive:true});
try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(saved=>{
    if(!localStorage.getItem('stillwater-expedition-v1'))localStorage.setItem('stillwater-expedition-v1',JSON.stringify(saved));
  },{owned:[...SHOP_EQUIPMENT.map(g=>g.id),...(!phases.has('research')?RESEARCH_EQUIPMENT.map(g=>g.id):[])],credits:500,collected:[],profile:{rebirths:1,endings:['voice']}});
  await page.goto(`${base}/?test=1&webgl=1`,{waitUntil:'commit'});
  await page.locator('#loading').waitFor({state:'detached',timeout:60000});
  assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.webgl),1);
  assert.equal(await page.evaluate(()=>window.stillwater.research.actors.length),40);
  await page.click('#dive-button');await page.evaluate(()=>window.stillwater.test.resume());
  async function close(){await page.click('#close-panel');await page.evaluate(()=>window.stillwater.test.resume());}
  async function place(p){
    await page.evaluate(p=>window.stillwater.test.setPosition(p),p);
    await page.waitForTimeout(100);
  }
  async function aim(target){
    await page.evaluate(target=>{
      const p=window.stillwater.diagnostics.position,d=target.map((v,i)=>v-p[i]);
      window.stillwater.test.setLook(Math.atan2(-d[0],-d[2]),Math.atan2(d[1],Math.hypot(d[0],d[2])));
    },target);
    await page.waitForTimeout(80);
  }
  async function travel(target,{dry=false}={}){
    const deadline=Date.now()+45000;
    await page.keyboard.down('KeyW');
    try{
      while(Date.now()<deadline){
        const p=await page.evaluate(()=>window.stillwater.diagnostics.position);
        const horizontal=Math.hypot(p[0]-target[0],p[2]-target[2]);
        if((dry&&p[1]>=.3?horizontal:Math.hypot(...p.map((v,i)=>v-target[i])))<.55)return;
        const goal=dry&&p[1]>=.3?[target[0],p[1],target[2]]:target;
        await aim(goal);await page.waitForTimeout(70);
      }
      assert.fail(`Keyboard travel to ${target} stopped at ${await page.evaluate(()=>window.stillwater.diagnostics.position)}`);
    }finally{await page.keyboard.up('KeyW');}
  }
  async function stun(id){
    const end=Date.now()+30000;
    while(Date.now()<end){
      const actor=await page.evaluate(id=>window.stillwater.research.actors.find(a=>a.id===id),id);
      if(actor.phase==='stunned')return actor;
      await aim(actor.position);await page.keyboard.press('KeyT');await page.waitForTimeout(400);
    }
    assert.fail(`Could not stun ${id}: ${JSON.stringify(await page.evaluate(id=>window.stillwater.research.actors.find(a=>a.id===id),id))}`);
  }
  if(phases.has('research')){
    await page.keyboard.press('KeyB');
    for(const gear of RESEARCH_EQUIPMENT)await page.click(`[data-buy="${gear.id}"]`);
    await close();
    assert.ok((await page.evaluate(()=>window.stillwater.diagnostics.owned)).includes('dive-scooter'));
    assert.ok((await page.evaluate(()=>window.stillwater.research.lampSeconds))<=180);
    assert.equal(await page.evaluate(()=>window.stillwater.research.lampCapacity),720);
    await page.keyboard.press('Digit1');await page.keyboard.press('KeyF');
    const fish=await page.evaluate(()=>window.stillwater.research.actors.find(a=>a.id==='school-fish-0'));
    await place(fish.position.map((v,i)=>v+(i===2?2:0)));
    await stun(fish.id);await page.keyboard.press('KeyE');
    await page.waitForFunction(()=>window.stillwater.research.cargo.length===1);
    const credits=await page.evaluate(()=>window.stillwater.diagnostics.credits);
    await page.keyboard.press('KeyG');assert.equal(await page.locator('#submit-specimens').isDisabled(),true);await close();
    await travel([3,-.1,135]);
    assert.equal(await page.evaluate(()=>window.stillwater.research.atStation),true);
    await page.keyboard.press('KeyG');await page.click('#submit-specimens');
    assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.credits),credits+3);
    assert.equal(await page.evaluate(()=>window.stillwater.research.cargo.length),0);
    assert.equal(await page.locator('#submit-specimens').isDisabled(),true);
    assert.ok(await page.evaluate(()=>window.stillwater.diagnostics.profile.catalogue.includes('specimen-barramundi')));
    await page.click('#recharge-lamp');
    assert.equal(await page.evaluate(()=>window.stillwater.research.lampSeconds),720);
    const paused=await page.evaluate(()=>[window.stillwater.research.lampSeconds,window.stillwater.research.scooterCharge]);
    await page.waitForTimeout(700);
    assert.deepEqual(await page.evaluate(()=>[window.stillwater.research.lampSeconds,window.stillwater.research.scooterCharge]),paused);
    await page.screenshot({path:'test-results/research-station-delivery.png'});await close();
    await place([8,-8,100]);await page.keyboard.press('KeyV');
    assert.equal(await page.evaluate(()=>window.stillwater.research.movement.speed),16);
    await aim([8,-8,80]);await page.keyboard.down('KeyW');await page.waitForTimeout(1400);await page.keyboard.up('KeyW');
    assert.ok((await page.evaluate(()=>window.stillwater.research.scooterCharge))<1);
    await page.keyboard.press('KeyV');
    const air=await page.evaluate(()=>window.stillwater.diagnostics.oxygen);
    assert.ok(air<99.9);
    await place([20,-.1,50]);await page.waitForTimeout(800);
    assert.ok(Math.abs((await page.evaluate(()=>window.stillwater.diagnostics.oxygen))-air)<.1,'post-rebirth surfacing does not refill free oxygen');
    await page.keyboard.press('KeyG');
    const beforeAirPurchase=await page.evaluate(()=>window.stillwater.diagnostics.credits);
    await page.check('#surface-auto');await close();
    await page.waitForFunction(()=>window.stillwater.diagnostics.oxygen>99.9);
    assert.ok((await page.evaluate(()=>window.stillwater.diagnostics.credits))<beforeAirPurchase);
    await page.keyboard.press('Digit3');
    const keeper=await page.evaluate(()=>window.stillwater.research.actors.find(a=>a.type==='sturgeon'));
    await place(keeper.position.map((v,i)=>v+(i===2?6:0)));
    const stunned=await stun(keeper.id);await travel(stunned.position.map((v,i)=>v+(i===2?3:0)));
    await page.keyboard.press('KeyE');await page.waitForFunction(()=>window.stillwater.research.cargo.some(a=>a.large));
    assert.equal(await page.evaluate(()=>window.stillwater.research.movement.speed),6);
    const towCharge=await page.evaluate(()=>window.stillwater.research.scooterCharge);
    await aim(stunned.position.map((v,i)=>v+(i===2?12:0)));await page.keyboard.down('KeyW');await page.waitForTimeout(700);await page.keyboard.up('KeyW');
    assert.ok((await page.evaluate(()=>window.stillwater.research.scooterCharge))<towCharge);
    await page.screenshot({path:'test-results/research-large-live-tow.png'});
    await travel([0,-3,90]);await travel([3,-.1,130]);
    assert.equal(await page.evaluate(()=>window.stillwater.research.atStation),true,'large live cargo can physically reach the station');
    await page.keyboard.press('KeyG');const largeCredits=await page.evaluate(()=>window.stillwater.diagnostics.credits);
    await page.click('#submit-specimens');assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.credits),largeCredits+25);
    await page.click('#recharge-scooter');
    assert.equal(await page.evaluate(()=>window.stillwater.research.scooterCharge),1);
    assert.ok((await page.evaluate(()=>window.stillwater.diagnostics.credits))<largeCredits+25,'scooter recharging spends earned credits');
    await close();
    await page.keyboard.press('Digit1');
    const releaseFish=await page.evaluate(()=>window.stillwater.research.actors.find(a=>a.id==='school-fish-1'));
    await place(releaseFish.position.map((v,i)=>v+(i===2?2:0)));await stun(releaseFish.id);await page.keyboard.press('KeyE');
    await page.waitForFunction(()=>window.stillwater.research.cargo.length===1);
    const beforeRescue=await page.evaluate(()=>window.stillwater.diagnostics.credits);
    await page.keyboard.press('KeyR');
    assert.equal(await page.evaluate(()=>window.stillwater.research.cargo.length),0);
    assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.credits),beforeRescue);
    await page.reload({waitUntil:'commit'});await page.locator('#loading').waitFor({state:'detached',timeout:60000});
    assert.equal(await page.evaluate(id=>window.stillwater.research.actors.find(a=>a.id===id).phase,releaseFish.id),'respawning');
    assert.ok(await page.evaluate(()=>window.stillwater.diagnostics.profile.catalogue.includes('specimen-barramundi')));
    assert.equal(await page.evaluate(()=>window.stillwater.research.badges.length),1);
    await page.click('#dive-button');await page.evaluate(()=>window.stillwater.test.resume());
    console.log('PASS: actual WebGL1 purchases, aimed non-lethal capture, keyboard cargo return, single paid delivery, recharge/pause, paid surface air, large scooter tow, rescue forfeiture and persisted respawn/catalogue/badge');
  }
  if(phases.has('zones')){
    const zones=await page.evaluate(async()=>(await import('/src/challenges.js')).CHALLENGE_ZONES);
    for(const z of zones){
      await place(z.anchor);await page.keyboard.press('KeyG');await page.click(`[data-zone="${z.id}"]`);await page.evaluate(()=>window.stillwater.test.resume());
      await page.waitForFunction(()=>window.stillwater.research.challenge?.countdown===0);
      const initial=await page.evaluate(()=>window.stillwater.diagnostics.credits);
      if(z.id==='labyrinth-survey'){
        const maze=await page.evaluate(async()=>{
          const {MAZES}=await import('/src/world-data.js'),m=MAZES[0];
          return {passages:m.passages.map(p=>[...p]),points:Array.from({length:m.width*m.height},(_,i)=>m.point(i))};
        });
        let current=62;
        for(const target of[31,0,62]){
          const parents=new Map([[current,null]]),queue=[current];
          for(const cell of queue)for(const next of maze.passages[cell])if(!parents.has(next)){parents.set(next,cell);queue.push(next);}
          const path=[];for(let cell=target;cell!==null;cell=parents.get(cell))path.unshift(cell);
          for(const cell of path.slice(1))await travel(maze.points[cell]);
          current=target;
        }
      }else for(const index of z.order||z.points.map((_,i)=>i)){
        await travel(z.points[index]);
        if(z.mode==='interact')await page.keyboard.press('KeyE');
      }
      await page.waitForFunction(()=>!window.stillwater.research.challenge);
      assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.credits),initial+z.reward);
      assert.ok(await page.evaluate(id=>window.stillwater.diagnostics.profile.catalogue.includes(`trophy-${id}`),z.id));
      console.log(`PASS: actual keyboard ${z.name} completes its physical objectives and awards one trophy/reward`);
    }
  }
  if(phases.has('mountains')){
    if(!await page.evaluate(()=>window.stillwater.diagnostics.lamp))await page.keyboard.press('KeyF');
    await page.keyboard.press('KeyG');await page.check('#surface-auto');await close();
    for(const cave of MOUNTAIN_CAVES){
      await page.keyboard.press('KeyR');await place(cave.entrance);
      for(let i=1;i<cave.route.length;i++){
        await travel(cave.route[i],{dry:true});
        if(i===cave.branches[0].from){await travel(cave.branches[0].to);await travel(cave.route[i]);}
      }
      const dry=await page.evaluate(()=>({p:window.stillwater.diagnostics.position,r:window.stillwater.research.mountain}));
      assert.ok(dry.p[1]>3);assert.equal(dry.r,cave.id);
      await page.waitForFunction(()=>window.stillwater.research.lampActive);
      const lamp=await page.evaluate(()=>window.stillwater.research.lampSeconds),dryAir=await page.evaluate(()=>[window.stillwater.diagnostics.oxygen,window.stillwater.diagnostics.credits]);
      await page.waitForTimeout(1200);
      assert.ok((await page.evaluate(()=>window.stillwater.research.lampSeconds))<lamp,'lamp consumes battery in the enclosed dry gallery');
      assert.deepEqual(await page.evaluate(()=>[window.stillwater.diagnostics.oxygen,window.stillwater.diagnostics.credits]),dryAir,'dry cave air never refills oxygen or charges a surface delivery');
      const painting=cave.paintings[0];await aim([painting.position[0],painting.position[1],painting.position[2]+13]);
      await page.screenshot({path:`test-results/research-${cave.id}-paintings.png`});
      const before=await page.evaluate(()=>window.stillwater.diagnostics.credits);
      for(const item of PREHISTORIC_RELICS.filter(i=>i.region===cave.id)){
        await travel(item.position,{dry:true});await aim(item.position);
        await page.waitForFunction(id=>document.getElementById('interaction').dataset.target===id,item.id);
        await page.keyboard.press('KeyE');await page.waitForFunction(id=>window.stillwater.diagnostics.collected.includes(id),item.id);
      }
      assert.ok((await page.evaluate(()=>window.stillwater.diagnostics.credits))>before);
      for(const point of cave.route.slice(0,-1).reverse())await travel(point,{dry:true});
      assert.ok((await page.evaluate(()=>window.stillwater.diagnostics.position[1]))<0);
      console.log(`PASS: ${cave.name} continuous keyboard dive, dry walking/paintings, lamp battery, collectible research rewards and return dive`);
    }
    await page.reload({waitUntil:'commit'});await page.locator('#loading').waitFor({state:'detached',timeout:60000});
    for(const item of PREHISTORIC_RELICS)assert.ok(await page.evaluate(id=>window.stillwater.diagnostics.collected.includes(id)&&window.stillwater.diagnostics.profile.catalogue.includes(`relic-${id}`),item.id));
    await page.click('#dive-button');await page.evaluate(()=>window.stillwater.test.resume());
    const item=PREHISTORIC_RELICS[0];await place(item.position.map((v,i)=>v+(i===1?1.1:0)));
    const savedCredits=await page.evaluate(()=>window.stillwater.diagnostics.credits);
    await page.keyboard.press('KeyE');assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.credits),savedCredits);
    assert.ok(await page.evaluate(id=>!window.stillwater.test.getRelics().some(r=>r.id===id),item.id));
    console.log('PASS: archaeological rewards and catalogue survive reload without duplicate collection');
  }
  await page.keyboard.press('KeyR');await page.keyboard.press('KeyG');await page.setViewportSize({width:390,height:844});
  assert.equal(await page.locator('#panel').evaluate(e=>e.scrollWidth>e.clientWidth),false);
  await page.screenshot({path:'test-results/research-mobile-panel.png'});
  const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,storageState:await page.context().storageState()});
  const phone=await mobile.newPage();phone.on('pageerror',e=>errors.push(e.message));
  await phone.goto(`${base}/?webgl=1`);await phone.locator('#loading').waitFor({state:'detached',timeout:60000});await phone.tap('#dive-button');
  await phone.locator('#touch-controls').waitFor({state:'visible'});
  for(const viewport of[{width:390,height:844},{width:320,height:568},{width:844,height:390}]){
    await phone.setViewportSize(viewport);
    const layout=await phone.evaluate(()=>{
      const ids=['compass','touch-controls','research-status'],rects=ids.map(id=>document.getElementById(id).getBoundingClientRect());
      const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
      const prompt=document.getElementById('interaction');
      return {fits:rects.every(r=>r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight),
        overlap:rects.some((r,i)=>rects.slice(i+1).some(other=>overlaps(r,other)))||!prompt.hidden&&overlaps(prompt.getBoundingClientRect(),rects[1])};
    });
    assert.ok(layout.fits&&!layout.overlap,JSON.stringify({viewport,layout}));
    await phone.screenshot({path:`test-results/research-touch-${viewport.width}.png`});
  }
  await mobile.close();
  assert.deepEqual(errors,[],'no runtime or WebGL shader errors');
  console.log('PASS: research catalogue/badges/actions fit mobile; no runtime or shader errors');
}finally{await browser.close();await server.close();}
