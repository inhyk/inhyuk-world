import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {LEVELS} from '../../public/play/geometry-dash/dash/levels.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH||'../../tools/node_modules/playwright/index.mjs');
const url=process.env.GD_TEST_URL||'http://localhost:5196/geometry-dash/index.html';
const out=process.env.GD_SCREENSHOTS||'/Users/inkeun/Pictures/geometry-dash';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],http=[],external=[],results=[],optional404=[];
// Upstream probes a second ground layer for every style, then catches failure
// and uses null. Styles 01-07 have no second layer in the pinned distribution.
const absentGroundLayers=new Set(['01','02','04','05'].map(n=>`/assets/groundSquare_${n}_2_001-hd.png`));
function observe(p){p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400){const path=new URL(r.url()).pathname;const optional=r.status()===404&&[...absentGroundLayers].some(s=>path.endsWith(s));(optional?optional404:http).push([r.status(),r.url()]);}});p.on('request',r=>{if(r.url().startsWith('http')&&new URL(r.url()).origin!==new URL(url).origin)external.push(r.url());});}
async function click(p,f,global,id,touch=false){
 const c=await f.evaluate(({global,id})=>{const g=window[global],i=g.info;const controls=i.items||i.controls;const at=g.at?.(id)||controls.find(c=>c.id===id);if(!at)throw Error(`Missing ${id}`);return{x:(at.x/i.viewW+.5)*innerWidth,y:(.5-at.y/i.viewH)*innerHeight};},{global,id});
 if(touch)await p.touchscreen.tap(c.x,c.y);else await p.mouse.click(c.x,c.y);
}
async function main(p){await p.goto(url);const f=p.frames().find(f=>f.url().includes('/engine/'));await f.waitForFunction(()=>!!window.__mainMenu);return f;}
try{
 const p=await browser.newPage({viewport:{width:1280,height:768}});observe(p);let f=await main(p);
 await p.screenshot({path:`${out}/menu.png`});
 await click(p,f,'__mainMenu','play');await p.waitForFunction(()=>document.querySelector('iframe').contentWindow.__menu);
 f=p.frames().find(f=>f.url().includes('/engine/'));assert.equal(await f.evaluate(()=>window.__menu.info.level),1);
 await p.screenshot({path:`${out}/levels.png`});
 await click(p,f,'__menu','next');await f.waitForFunction(()=>window.__menu.info.level===2);
 await click(p,f,'__menu','back');await p.waitForFunction(()=>document.querySelector('iframe').contentWindow.__mainMenu);
 f=p.frames().find(f=>f.url().includes('/engine/'));await click(p,f,'__mainMenu','garage');await p.waitForFunction(()=>document.querySelector('iframe').contentWindow.__kit);
 f=p.frames().find(f=>f.url().includes('/engine/'));await click(p,f,'__kit','icon-2');assert.equal(await f.evaluate(()=>window.__kit.info.icon),2);
 await p.screenshot({path:`${out}/icons.png`});await p.reload();f=p.frames().find(f=>f.url().includes('/engine/'));await f.waitForFunction(()=>!!window.__mainMenu||!!window.__kit);
 if(!await f.evaluate(()=>!!window.__kit)){await click(p,f,'__mainMenu','garage');await p.waitForFunction(()=>document.querySelector('iframe').contentWindow.__kit);f=p.frames().find(f=>f.url().includes('/engine/'));}
 assert.equal(await f.evaluate(()=>window.__kit.info.icon),2);
 await click(p,f,'__kit','back');await p.waitForFunction(()=>document.querySelector('iframe').contentWindow.__mainMenu);f=p.frames().find(f=>f.url().includes('/engine/'));
 await click(p,f,'__mainMenu','options');await f.waitForFunction(()=>window.__mainMenu.info.options?.t>=1);await p.screenshot({path:`${out}/settings.png`});
 const oldSave=await f.evaluate(()=>JSON.stringify(localStorage));
 const option=await f.evaluate(()=>{const i=window.__mainMenu.info,a=i.options.controls.find(c=>c.id==='menuMusic');return{x:(a.x/i.viewW+.5)*innerWidth,y:(.5-a.y/i.viewH)*innerHeight};});await p.mouse.click(option.x,option.y);
 assert.notEqual(await f.evaluate(()=>JSON.stringify(localStorage)),oldSave);
 const engine=new URL('dash/engine/index.html',url);
 for(const level of Object.values(LEVELS)){
  await p.goto(`${engine}?level=${level.id}&manual=1`);await p.waitForFunction(()=>!!window.__play,{},{timeout:60000});const i=await p.evaluate(()=>window.__play.info);
  assert.equal(i.objects,level.objects,level.name);assert.equal(i.maxX,level.maxX,level.name);assert.equal(i.skippedArt,0,level.name);assert.deepEqual(i.unknownIds,[],level.name);
  await p.keyboard.down('Space');await p.evaluate(()=>{for(let t=0;t<8;t++)window.__play.stepTick(true);});await p.keyboard.up('Space');assert.ok((await p.evaluate(()=>window.__play.info.y))>30,level.name);
  if([1,20,22].includes(level.id))await p.screenshot({path:`${out}/level-${level.id}.png`});
  results.push({id:level.id,name:level.name,objects:i.objects,skippedArt:i.skippedArt,unknownIds:i.unknownIds});console.log(`PASS ${level.id} ${level.name}: ${i.objects} objects`);
 }
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});observe(mobile);const mf=await main(mobile);assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await click(mobile,mf,'__mainMenu','play',true);await mobile.waitForFunction(()=>document.querySelector('iframe').contentWindow.__menu);await mobile.screenshot({path:`${out}/mobile.png`});
 assert.deepEqual(errors,[]);assert.deepEqual(http,[]);assert.deepEqual(external,[]);
 await writeFile(`${out}/results.json`,JSON.stringify({levels:results,errors,http,external,optional404},null,2));
 console.log(`PASS full game: main menu, level selection, icon selection and persistence, settings save, 22 level loads and keyboard jumps, mobile touch; runtime errors 0, unexpected HTTP errors 0, external requests 0. Known upstream optional second-ground-layer probes: ${optional404.length} HTTP 404s.`);
}finally{await browser.close();}
