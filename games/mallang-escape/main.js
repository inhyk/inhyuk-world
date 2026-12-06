// Kardi의 말랑이 창고 탈출: 장면을 바꾸고, 그리고, 누른 것을 장면에 넘기고, 저장하는 곳
import * as C from './core.mjs';
import * as audio from './src/audio.js';
import { STORY } from './src/story.js';
import { TouchScene } from './src/touch.js';

const q = new URLSearchParams(location.search);
// 개발 서버에서만: ?fast=1 이면 한 번 만질 때 500 씩 (빌드된 게임에서는 꺼짐)
const FAST = import.meta.env.DEV && q.get('fast') === '1';

const canvas = document.getElementById('c');
const g = canvas.getContext('2d');
const $ = (s) => document.querySelector(s);
const layer = $('#layer'), capEl = $('#cap'), capText = capEl.querySelector('.cap-text'), capHint = capEl.querySelector('.cap-hint'), capActs = capEl.querySelector('.cap-actions');
const modalEl = $('#modal'), toastsEl = $('#toasts'), sndBtn = $('#snd');

function loadSave() { try { return C.loadSave(localStorage.getItem(C.SAVE_KEY)); } catch { return C.newSave(); } }

const app = {
  save: loadSave(), fast: FAST, W: 1, H: 1, dpr: 1, t: 0, token: 0, lastInput: 0, scene: null, sceneId: '',
  g, canvas, layer,
  persist() { try { localStorage.setItem(C.SAVE_KEY, JSON.stringify(this.save)); } catch { /* 저장이 막힌 브라우저: 그냥 계속 */ } },
  sfx(name, arg) { audio.sfx(name, arg); },
  el(tag, cls, html, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; if (parent) parent.appendChild(e); return e; },
  button(label, onClick, cls = 'btn', parent) { const b = this.el('button', cls, label, parent); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); this.sfx('ui'); onClick(e); }); return b; },
  // 장면이 바뀌었는지 (기다리는 동안 다른 장면으로 갔으면 멈춘다)
  alive(tok) { return tok === this.token; },
  wait(ms) { const tok = this.token; return new Promise((res) => setTimeout(() => res(this.alive(tok)), FAST ? Math.min(ms, 250) : ms)); },
  // ----- 자막 -----
  cap: { full: '', shown: 0, typing: false, resolve: null },
  say(text, hint = '') {
    const c = this.cap; if (c.resolve) c.resolve(false);
    capEl.hidden = false; capActs.innerHTML = ''; capHint.textContent = hint;
    c.full = text; c.shown = 0; c.typing = true;
    const tok = this.token;
    return new Promise((res) => { c.resolve = (ok) => res(ok !== false && this.alive(tok)); });
  },
  hint(text) { capHint.textContent = text; },
  actions(list) {
    capActs.innerHTML = '';
    for (const a of list) { const b = this.button(a.label, a.onClick, 'btn act' + (a.sub ? ' sub' : ''), capActs); if (a.id) b.dataset.act = a.id; }
  },
  hideCap() { capEl.hidden = true; const c = this.cap; c.typing = false; if (c.resolve) { c.resolve(false); c.resolve = null; } },
  capTop() { return capEl.hidden ? this.H : capEl.getBoundingClientRect().top; },
  // ----- 알림, 창 -----
  toast(html, img, ms = 3200) {
    const tEl = this.el('div', 'toast', (img ? `<img alt="" src="${img}">` : '') + `<div>${html}</div>`, toastsEl);
    while (toastsEl.children.length > 3) toastsEl.firstChild.remove();
    setTimeout(() => { tEl.classList.add('out'); setTimeout(() => tEl.remove(), 450); }, ms);
    return tEl;
  },
  clearToasts() { toastsEl.innerHTML = ''; toastsEl.style.top = ''; },
  setToastTop(px) { toastsEl.style.top = `${Math.round(px)}px`; },
  modal(build) {
    modalEl.innerHTML = ''; modalEl.hidden = false; this.modalOpen = true;
    const close = () => { modalEl.hidden = true; modalEl.innerHTML = ''; this.modalOpen = false; };
    build(modalEl, close);
    return close;
  },
  modalOpen: false,
  confirm(title, text, yes, onYes) {
    this.modal((m, close) => {
      const box = this.el('div', 'ask', `<h2>${title}</h2><p>${text}</p>`, m), row = this.el('div', 'row', '', box);
      this.button('아니', close, 'btn sub', row);
      this.button(yes, () => { close(); onYes(); }, 'btn', row).dataset.act = 'yes';
    });
  },
  // 설계 좌표 (dw x dh) 를 화면의 rect 안에 꼭 맞게 놓는다
  fit(rect, dw, dh, pad = 8) {
    const k = Math.min((rect.w - pad * 2) / dw, (rect.h - pad * 2) / dh);
    return { k, ox: rect.x + (rect.w - dw * k) / 2, oy: rect.y + (rect.h - dh * k) / 2, dw, dh };
  },
  apply(v) { g.setTransform(this.dpr * v.k, 0, 0, this.dpr * v.k, this.dpr * v.ox, this.dpr * v.oy); },
  screen() { g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); },
  toDesign(v, x, y) { return { x: (x - v.ox) / v.k, y: (y - v.oy) / v.k }; },
  // ----- 장면 바꾸기 -----
  go(id) {
    this.token++;
    if (this.scene && this.scene.leave) this.scene.leave();
    layer.innerHTML = ''; this.hideCap(); this.modalOpen = false; modalEl.hidden = true; modalEl.innerHTML = ''; this.clearToasts();
    this.sceneId = id;
    if (C.SCENES.includes(id)) { this.save.scene = id; this.persist(); }
    this.scene = id === 'touch' ? new TouchScene(this) : STORY[id](this);
    this.scene.enter();
  },
  restart() {
    const sound = this.save.sound;
    this.save = C.newSave(); this.save.sound = sound; this.persist();
    this.go('flyer');
  },
};

// ----- 화면 크기 -----
function resize() {
  app.dpr = Math.min(window.devicePixelRatio || 1, 2);
  app.W = window.innerWidth; app.H = window.innerHeight;
  canvas.width = Math.round(app.W * app.dpr); canvas.height = Math.round(app.H * app.dpr);
  if (app.scene && app.scene.resize) app.scene.resize();
}
window.addEventListener('resize', resize);
resize();

// ----- 소리 버튼 -----
function syncSound() { sndBtn.textContent = app.save.sound ? '🔊' : '🔇'; sndBtn.setAttribute('aria-pressed', String(app.save.sound)); audio.setSound(app.save.sound); }
sndBtn.addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); app.save.sound = !app.save.sound; syncSound(); app.persist(); app.sfx('ui'); });
syncSound();

// ----- 자막: 누르면 글자가 한 번에 다 나온다 -----
capEl.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; audio.unlock(); const c = app.cap; if (c.typing) c.shown = c.full.length; });

// ----- 누르기 -----
const pos = (e) => ({ x: e.clientX, y: e.clientY });
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock(); app.lastInput = performance.now();
  if (app.modalOpen) return;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* 일부 브라우저 */ }
  const p = pos(e); if (app.scene.down) app.scene.down(p.x, p.y, e);
});
canvas.addEventListener('pointermove', (e) => { const p = pos(e); if (app.scene.move) app.scene.move(p.x, p.y, e); });
const up = (e) => { const p = pos(e); if (app.scene.up) app.scene.up(p.x, p.y, e); };
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
window.addEventListener('keydown', (e) => {
  app.lastInput = performance.now();
  if (e.key === 'Escape' && app.modalOpen) { modalEl.hidden = true; modalEl.innerHTML = ''; app.modalOpen = false; return; }
  if (app.modalOpen) return;
  audio.unlock();
  // 자막이 나오는 중이면 Enter/Space 로 다 보이기, 다 나왔으면 첫 버튼 누르기
  if ((e.key === 'Enter' || e.key === ' ') && !capEl.hidden && app.sceneId !== 'touch') {
    if (e.repeat) return;
    e.preventDefault();
    const c = app.cap; if (c.typing) { c.shown = c.full.length; return; }
    const b = capActs.querySelector('button'); if (b) { b.click(); return; }
  }
  if (app.scene.key) app.scene.key(e);
});
window.addEventListener('keyup', (e) => { if (app.scene.keyup) app.scene.keyup(e); });
document.addEventListener('visibilitychange', () => { if (document.hidden) app.persist(); });
window.addEventListener('pagehide', () => app.persist());

// ----- 그리기 -----
let last = performance.now(), saveT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; app.t += dt;
  // 자막 글자 하나씩
  const c = app.cap;
  if (c.typing) {
    c.shown = Math.min(c.full.length, c.shown + dt * (FAST ? 400 : 34));
    capText.textContent = c.full.slice(0, Math.floor(c.shown));
    if (c.shown >= c.full.length) { c.typing = false; const r = c.resolve; c.resolve = null; if (r) r(true); }
  }
  // 갇혀 있던 시간: 화면을 보고 있고, 1분 안에 무언가 했을 때만
  if (!document.hidden && now - app.lastInput < 60000) C.addPlayTime(app.save, dt * 1000);
  saveT += dt; if (saveT > 2) { saveT = 0; if (app.sceneId === 'touch' || app.sceneId === 'search') app.persist(); }
  app.screen(); g.clearRect(0, 0, app.W, app.H);
  if (app.scene.update) app.scene.update(dt);
  app.scene.draw(g, app.W, app.H, app.t);
  requestAnimationFrame(frame);
}

// 개발 서버에서만: 지금 상태를 글로 보기 (Playwright 시험용)
if (import.meta.env.DEV) window.mallangApp = app;
if (import.meta.env.DEV) window.mallangState = () => ({ scene: app.sceneId, count: app.save.count, touches: app.save.touches, escaped: app.save.escaped, found: app.save.found, owned: C.ownedMallangs(app.save).length, toy: app.save.toy, modal: app.modalOpen, fast: FAST });

app.go('title');
requestAnimationFrame(frame);
