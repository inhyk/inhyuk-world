// Online maps check (plan 4): two players on a local net server with the maps table.
// Start the server (services/net README "로컬에서 돌리기", migrations included) and a static
// server for public/, then:
// BASE_URL=http://127.0.0.1:3042 NET=http://127.0.0.1:8787 node games/dash-overdrive/classic/maps-check.mjs
import {chromium} from '../../../tools/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';

const base = process.env.BASE_URL || 'http://127.0.0.1:3042';
const net = process.env.NET || 'http://127.0.0.1:8787';
const url = `${base}/play/dash-overdrive/classic/index.html?net=${net}`;
const stamp = Date.now().toString(36).slice(-4);
const names = {a: `mapA${stamp}`, b: `mapB${stamp}`};
const password = 'test1234';
const browser = await chromium.launch({headless: true});
const errors = [];

async function player(tag) {
  const context = await browser.newContext({viewport: {width: 1280, height: 800}});
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(`${tag}: ${e.message}`));
  await page.goto(url);
  await page.waitForFunction(() => window.render_classic_status && JSON.parse(window.render_classic_status()).ready && window.classicMaps, null, {timeout: 60000});
  if (await page.locator('#gift').isVisible()) await page.click('#gift-close');
  return page;
}
async function signup(page, nickname) {
  await page.click('#social-open');
  await page.click('#social-mode-signup');
  await page.fill('#social-nick', nickname);
  await page.fill('#social-pass', password);
  await page.fill('#social-pass2', password);
  await page.click('#social-submit');
  await page.waitForFunction(n => window.classicSocial.status().nickname === n, nickname, {timeout: 20000});
  await page.click('#social-close');
  await page.waitForFunction(() => !document.body.classList.contains('lite'));
}
const note = page => page.textContent('#maps-note');

try {
  const a = await player('A');
  assert.equal(await a.evaluate(() => document.body.classList.contains('lite')), true, 'a guest has the lite game');
  await signup(a, names.a);
  await a.evaluate(() => {
    localStorage.setItem('dash-classic:editor-3', JSON.stringify({cells: [[4, 0, 8], [9, 0, 1], [10, 1, 1], [14, 0, 217]], song: 4, colors: 1}));
    window.classicEditor.switchSlot(3);
    Module.classicOpenEditor();
  });
  await a.click('#editor-upload');
  await a.waitForFunction(() => /올렸어/.test(document.getElementById('editor-saved').textContent), null, {timeout: 10000});
  await a.click('#editor-upload');
  await a.waitForFunction(() => /벌써 올렸어/.test(document.getElementById('editor-saved').textContent), null, {timeout: 10000});
  console.log('upload passed (and the same map twice is refused)');

  const b = await player('B');
  await signup(b, names.b);
  await b.evaluate(() => window.classicMaps.open());
  await b.waitForSelector(`.map-row:has-text("${names.a}의 맵 #1")`);
  assert.match(await b.textContent('.map-row small'), /블록 4개/);
  await b.click('.map-row button:has-text("좋아요")');
  await b.waitForSelector('.map-row button:has-text("좋아요 취소")');
  await b.click('.map-row button:has-text("해 보기")');
  await b.waitForFunction(() => JSON.parse(window.render_classic_status()).level === 112);
  const objects = await b.evaluate(() => Module._sim_end_x());
  assert.ok(objects > 1500, 'the online map is loaded');
  await b.evaluate(() => Module._classic_go_title());
  await b.waitForFunction(() => window.classicMaps.isOpen(), null, {timeout: 10000});
  console.log('list, like and play passed (back to the list after playing)');
  await b.click('.map-row button:has-text("신고")');
  await b.click('.map-row button:has-text("정말 신고")');
  await b.waitForSelector('.map-row button:has-text("신고함")');
  console.log('report passed');

  await a.evaluate(() => {
    window.classicEditor.close();
    window.classicMaps.open();
  });
  await a.click('#maps [data-sort="mine"]');
  await a.waitForSelector('.map-row:has-text("❤️ 1")');
  assert.match(await a.textContent('.map-row small'), /▶ 1/);
  await a.click('.map-row button:has-text("지우기")');
  await a.click('.map-row button:has-text("정말 지울까")');
  await a.waitForFunction(() => !document.querySelector('.map-row'));
  assert.match(await note(a), /지웠어/);
  console.log('my maps and delete passed');
  assert.deepEqual(errors, []);
  console.log('maps check passed');
} finally {
  await browser.close();
}
