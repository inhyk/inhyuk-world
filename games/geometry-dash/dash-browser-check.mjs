import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {LEVELS} from '../../public/play/geometry-dash/dash/levels.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH||'../../tools/node_modules/playwright/index.mjs');
const url=process.env.DASH_TEST_URL||'http://localhost:5196/geometry-dash/dash/index.html';
const level=LEVELS[url.includes('/deadlocked/')?20:22];
const out=process.env.DASH_SCREENSHOTS||'/tmp/dash-original';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],failed=[],external=[];
function observe(p){p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)failed.push([r.status(),r.url()]);});p.on('request',r=>{if(r.url().startsWith('http')&&new URL(r.url()).origin!==new URL(url).origin)external.push(r.url());});}
async function gameFrame(p){await p.waitForFunction(()=>document.getElementById('launch').hidden,{},{timeout:60000});return p.frames().find(f=>f.url().includes('/engine/'));}
const info=f=>f.evaluate(()=>window.__play.info);
function assertMap(i){assert.equal(i.objects,level.objects);assert.equal(i.maxX,level.maxX);assert.equal(i.skippedArt,0);assert.deepEqual(i.unknownIds,[]);}
try{
 const p=await browser.newPage({viewport:{width:1280,height:768}});observe(p);await p.goto(url);await p.locator('#start').click();let f=await gameFrame(p);assertMap(await info(f));
 await f.locator('#game').click();await p.waitForTimeout(100);assert.equal((await info(f)).audioState,'running');
 await p.keyboard.press('Escape');await f.waitForFunction(()=>window.__play.info.paused);const frozen=await info(f);await p.waitForTimeout(150);assert.equal((await info(f)).x,frozen.x);
 await p.keyboard.press('Escape');await f.waitForFunction(()=>!window.__play.info.paused);
 await p.locator('#restart').click();f=await gameFrame(p);assert.equal((await info(f)).attempts,1);
 await p.locator('#practice').click();f=await gameFrame(p);assert.equal((await info(f)).practice,true);
 await p.keyboard.press('KeyZ');await f.waitForFunction(()=>window.__play.info.checkpoints.some(c=>c.manual));
 await p.keyboard.press('Escape');await f.waitForFunction(()=>window.__play.info.paused);await p.screenshot({path:`${out}/practice.png`});
 // Manual clock is an upstream testing interface, used here only to check
 // actual keyboard input and complete map rendering without losing attempts.
 const direct=new URL(`../dash/engine/index.html?level=${level.id}&manual=1`,url).href;
 await p.goto(direct);await p.waitForFunction(()=>!!window.__play);assertMap(await p.evaluate(()=>window.__play.info));
 await p.keyboard.down('Space');await p.evaluate(()=>{for(let i=0;i<8;i++)window.__play.stepTick(true);});await p.keyboard.up('Space');assert.ok((await p.evaluate(()=>window.__play.info)).y>30);
 await p.screenshot({path:`${out}/start.png`});
 for(const x of (level.id===20?[5000,16000,27000,34000]:[2300,9500,17000,22700])){
  await p.goto(direct+`&x=${x}`);await p.waitForFunction(()=>!!window.__play);assertMap(await p.evaluate(()=>window.__play.info));await p.screenshot({path:`${out}/map-${x}.png`});
 }
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});observe(mobile);await mobile.goto(url);assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await mobile.locator('#start').tap();const mf=await gameFrame(mobile);assertMap(await info(mf));await mf.locator('#game').tap();assert.equal((await info(mf)).audioState,'running');await mobile.screenshot({path:`${out}/mobile.png`});
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);assert.deepEqual(external,[]);
 console.log(`PASS ${level.name}: original ${level.objects} objects; missing artwork 0; unknown IDs 0; desktop start/audio/pause/restart/practice/checkpoints/keyboard; five map positions; mobile layout/touch/audio. Runtime errors: 0. HTTP errors: 0. External runtime requests: 0.`);
}finally{await browser.close();}
