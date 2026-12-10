import { chromium } from 'playwright';
import { createServer } from 'vite';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { AZURE_EYE, CAVES, LANDMARKS, MAZES, PLANE, SANCTUARY, SHOP_EQUIPMENT, floorHeight, solidDensity } from '../src/world-data.js';
import { caveSurface } from '../src/environment-details.js';

const output=new URL('../docs/screenshots/',import.meta.url);
mkdirSync(output,{recursive:true});
const server=await createServer({server:{host:'127.0.0.1',port:0}});
const executablePath=[process.env.CHROME_PATH,'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find(p=>p&&existsSync(p));
const errors=[];
let browser;
try{
  await server.listen();
  const base=`http://127.0.0.1:${server.httpServer.address().port}`;
  browser=await chromium.launch({executablePath,headless:true,args:['--enable-webgl','--ignore-gpu-blocklist',...(process.platform==='win32'?['--use-angle=d3d11']:[])]});
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  await page.addInitScript(owned=>localStorage.setItem('stillwater-expedition-v1',JSON.stringify({credits:0,owned,collected:[],visited:[]})),SHOP_EQUIPMENT.map(e=>e.id));
  await page.goto(`${base}/?test=1&webgl=1`);
  await page.locator('#loading').waitFor({state:'detached',timeout:120000});
  assert.equal(await page.locator('#error-message').count(),0);
  await page.click('#settings-button');
  await page.locator('#cycle').uncheck();
  await page.locator('#time-slider').fill('11.5');await page.locator('#time-slider').dispatchEvent('input');
  await page.locator('#murk-slider').fill('.1');await page.locator('#murk-slider').dispatchEvent('input');
  await page.selectOption('#quality','high');
  await page.click('#close-panel');
  await page.click('#dive-button');
  await page.evaluate(()=>window.stillwater.test.resume());
  await page.keyboard.press('KeyF');
  await page.addStyleTag({content:'body>:not(#world):not(#vignette):not(dialog){visibility:hidden!important}'});
  async function capture(name,position,target){
    if(position){
      assert.ok(solidDensity(...position)<-.8,`${name}: camera must not be embedded in terrain`);
      const direction=target.map((v,i)=>v-position[i]);
      await page.evaluate(({position,direction})=>{
        window.stillwater.test.setPosition(position);
        window.stillwater.test.setLook(Math.atan2(-direction[0],-direction[2]),Math.atan2(direction[1],Math.hypot(direction[0],direction[2])));
        window.stillwater.test.resume();
      },{position,direction});
      await page.waitForTimeout(300);
      await page.keyboard.press('Escape');
    }
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.screenshot({path:fileURLToPath(new URL(`${name}.jpg`,output)),type:'jpeg',quality:88});
    console.log(`Captured ${name}`);
  }
  await capture('field-station',[0,4.3,132],[4,7,160]);
  await capture('sunwash-shallows',[3,-5,111],[-3,-12,92]);
  await capture('kelp-wilds',[-23,-17,30],[-25,-25,9]);
  await capture('cathedral',[-100,-30,10],[-94,-13,-9]);
  await capture('lightless-hollow',[98,-49,-53],[91,-54,-68]);
  await capture('sunken-archive',[0,-49,-106],[0,-57,-122]);
  await capture('wooden-wreck',[43,-28,-22],[34,-32,-37]);
  const [stoneX,stoneZ]=LANDMARKS.stone;
  await capture('first-circle',[stoneX,-20,stoneZ+24],[stoneX,-26,stoneZ]);
  await capture('marble-sanctuary',[SANCTUARY.center[0],SANCTUARY.floorY+9,SANCTUARY.center[1]+21],[SANCTUARY.center[0],SANCTUARY.floorY+3,SANCTUARY.center[1]-5]);
  for(const [id,file]of[['thermal','ember-rift'],['frozen','frostmere-basin'],['radiation','silent-works']]){
    const [x,z]=LANDMARKS[id],y=floorHeight(x,z);
    await capture(file,[x+14,y+12,z+21],[x,y+7,z]);
  }
  for(const [i,file]of[[0,'drowned-labyrinth'],[1,'spiral-vault']]){
    const maze=MAZES[i],a=maze.point(0),b=maze.point([...maze.passages[0]][0]);
    await capture(file,[a[0],a[1]+1,a[2]],[b[0],b[1],b[2]]);
  }
  const cave=CAVES.find(c=>c.id==='caverns'),x=cave.center[0]+10,z=cave.center[2]+25,y=caveSurface(cave,x,z,-1);
  assert.notEqual(y,null);
  await capture('underlake',[x,y+5,z],[x-8,y+1,z-14]);
  await capture('wayfarer',[PLANE.position[0]+16,PLANE.position[1]+10,PLANE.position[2]+18],PLANE.position);
  await page.keyboard.press('KeyM');
  await page.click('[data-map-eye]');
  await capture('azure-eye');
  await page.locator('#overview-dive').evaluate(button=>button.click());
  await capture('azure-eye-arch',AZURE_EYE.arch[0],AZURE_EYE.arch[1]);
  await page.keyboard.press('KeyM');await page.click('#close-panel');
  await page.locator('#settings-button').evaluate(button=>button.click());
  await page.locator('#time-slider').fill('.5');await page.locator('#time-slider').dispatchEvent('input');
  await page.click('#close-panel');
  await capture('night-at-camp',[0,4.3,132],[4,7,160]);
  assert.equal(await page.evaluate(()=>window.stillwater.diagnostics.webgl),1);
  assert.deepEqual(errors,[],'Captures must not contain browser or shader errors');
  console.log('Captured 19 actual WebGL 1 game views, with high detail and no postprocessing.');
}finally{
  await browser?.close();
  await server.close();
}
