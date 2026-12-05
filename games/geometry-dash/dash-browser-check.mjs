import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH||'../../tools/node_modules/playwright/index.mjs');
const url=process.env.DASH_TEST_URL||'http://127.0.0.1:5196/geometry-dash/dash/index.html';
const out=process.env.DASH_SCREENSHOTS||'/tmp/dash-factory';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[],state=p=>p.evaluate(()=>JSON.parse(window.render_game_to_text()));
const ready=async p=>{p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await p.waitForFunction(()=>typeof window.render_game_to_text==='function');};
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});await ready(p);
 await p.screenshot({path:`${out}/desktop-menu.png`});
 await p.locator('#start').click();await p.waitForFunction(()=>JSON.parse(window.render_game_to_text()).time>.15);
 await p.keyboard.down('Space');await p.waitForFunction(()=>JSON.parse(window.render_game_to_text()).y<360);await p.keyboard.up('Space');
 await p.keyboard.press('KeyP');assert.equal((await state(p)).status,'paused');assert.equal(await p.locator('#options').isVisible(),false);const paused=await state(p);await p.waitForTimeout(150);assert.deepEqual(await state(p),paused);
 await p.locator('#start').click();await p.waitForFunction(()=>JSON.parse(window.render_game_to_text()).status==='dead');
 assert.ok((await state(p)).best>0);await p.locator('#start').click();assert.equal((await state(p)).attempts,2);
 await p.keyboard.press('KeyR');assert.equal((await state(p)).attempts,3);
 await p.keyboard.press('KeyP');await p.locator('#menu').click();await p.locator('#practice').check();
 for(let i=0;i<10;i++){
  await p.locator('#section').selectOption(String(i));await p.locator('#start').click();const a=await state(p);assert.equal(a.section,i);assert.equal(a.practice,true);
  if(i===3){await p.keyboard.press('Space');await p.waitForFunction(()=>JSON.parse(window.render_game_to_text()).gravity===-1);}
  await p.locator('#pause').click();assert.equal((await state(p)).status,'paused');
  if([1,3,6].includes(i))await p.screenshot({path:`${out}/mode-${i}.png`});
  await p.locator('#menu').click();
 }
 await p.locator('#section').selectOption('7');await p.locator('#start').click();await p.keyboard.press('KeyR');assert.equal((await state(p)).checkpoint,69);
 await p.evaluate(()=>window.dispatchEvent(new Event('blur')));assert.equal((await state(p)).status,'paused');
 await p.reload();await p.waitForFunction(()=>typeof window.render_game_to_text==='function');assert.ok((await state(p)).best>0);
 await p.goto(url.replace('dash/index.html','index.html'));await p.setViewportSize({width:390,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await p.locator('a[href="dash/index.html"]').count(),1);
 const m=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await ready(m);
 assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await m.locator('#start').tap();
 await m.locator('#game').tap();await m.waitForFunction(()=>JSON.parse(window.render_game_to_text()).y<380);
 await m.locator('#pause').tap();assert.equal((await state(m)).status,'paused');await m.screenshot({path:`${out}/mobile.png`});
 const blocked=await browser.newPage();await blocked.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError');}}));await ready(blocked);await blocked.locator('#start').click();await blocked.waitForFunction(()=>JSON.parse(window.render_game_to_text()).time>.1);
 // Response fixture verifies the final overlay without changing production code.
 const win=await browser.newPage();await win.route('**/core.mjs',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('DURATION = 90','DURATION = 0.5')});});await ready(win);await win.locator('#start').click();await win.waitForFunction(()=>JSON.parse(window.render_game_to_text()).status==='won');assert.match(await win.locator('#title').innerText(),/COMPLETE/);
 assert.deepEqual(errors,[]);console.log('PASS: desktop controls, pause, collision, retry, restart, ten practice sections, swing, checkpoints, blur, saved best, mobile layout/touch, blocked storage, victory overlay. Runtime errors: 0.');
}finally{await browser.close();}
