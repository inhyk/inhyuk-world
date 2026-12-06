// 6. 만지기 (본게임): 10000번 만져야 나갈 수 있다
// 장난감 4개: 말랑이(누르고 늘이기), X키캡(딸깍), 왁스(금 가고 깨짐), 왁뿌볼(겉 왁스 부수기)
import * as C from '../core.mjs';
import { drawKardi, drawMallang, drawKeycap, drawWaxTin, drawWaxBall, drawThief, drawWarehouse, drawClock, ellipse, font, iconURL, seeded, PATCHES, patchCenter, WAX_COLORS, BALL_COLORS } from './art.js';

// Kardi 한마디 (공책에는 없고 우리가 붙인 것)
const LINES = {
  1000: '벌써 1000번! 손가락이 말랑말랑해졌어.',
  2500: '2500번! 말랑이들이 나를 응원해 주는 것 같아.',
  5000: '반이나 왔다! 문 너머에서 바람 냄새가 나.',
  7500: '7500번! 문이 덜컹덜컹 흔들리기 시작했어!',
  9999: '딱 한 번만 더 만지면 돼...!',
};
const spring = (o, key, vkey, target, k, c, dt) => { const a = k * (target - o[key]) - c * o[vkey]; o[vkey] += a * dt; o[key] += o[vkey] * dt; };
const rand = (a, b) => a + Math.random() * (b - a);

export class TouchScene {
  constructor(app) {
    this.app = app; this.s = app.save; this.rt = C.newRun();
    this.parts = []; this.area = { x: 0, y: 0, w: 1, h: 1 }; this.R = 100; this.cx = 0; this.cy = 0;
    this.ml = { sx: 1, sy: 1, vsx: 0, vsy: 0, held: false, pid: null, px: 0, py: 0, st: { x: 0, y: 0 }, vst: { x: 0, y: 0 }, squeezeT: 0 };
    this.kc = { d: 0, down: false, until: 0 };
    this.wax = { cracks: [], dents: [], round: this.s.toys.waxDone, pieces: [], inT: 1, emptyT: 0, pulse: 0 };
    this.ball = { removed: [], round: this.s.toys.ballDone, sx: 1, sy: 1, vsx: 0, vsy: 0, doneT: 0, inT: 1 };
    this.thiefLook = 0; this.thiefWalk = 0; this.stepT = 0; this.finishing = 0; this.kardiHop = 0; this.lastLevel = 0; this.flash = 0;
    this.restoreToys();
  }
  // 저장된 단계만큼 금과 빠진 조각을 다시 만든다
  restoreToys() {
    const r = seeded(this.wax.round + 11);
    this.wax.cracks = []; this.wax.dents = [];
    for (let i = 0; i < this.s.toys.wax; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.75; this.addCrack(Math.cos(a) * d, Math.sin(a) * d, r); }
    const order = PATCHES.map((_, i) => i), rb = seeded(this.ball.round + 5);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rb() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    this.ball.removed = order.slice(0, this.s.toys.ball);
  }
  addCrack(u, v, r = Math.random) {
    const pts = [[u, v]]; let a = r() * 6.283, x = u, y = v;
    for (let i = 0; i < 5; i++) { a += (r() - 0.5) * 1.2; const l = 0.12 + r() * 0.16; x += Math.cos(a) * l; y += Math.sin(a) * l; pts.push([x, y]); if (Math.hypot(x, y) > 1) break; }
    this.wax.cracks.push(pts);
    if (r() < 0.7) { const b = pts[1 + Math.floor(r() * (pts.length - 1))], ba = a + (r() < 0.5 ? 1 : -1) * (0.8 + r()); this.wax.cracks.push([b, [b[0] + Math.cos(ba) * 0.18, b[1] + Math.sin(ba) * 0.18], [b[0] + Math.cos(ba + 0.4) * 0.32, b[1] + Math.sin(ba + 0.4) * 0.32]]); }
    this.wax.dents.push([u, v]);
  }

  enter() {
    const app = this.app, s = this.s, L = app.layer;
    this.hud = app.el('div', 'hud', '', L);
    this.cntEl = app.el('div', 'count', '', this.hud);
    this.barEl = app.el('div', 'bar', '<i></i>', this.hud).firstChild;
    this.statusEl = app.el('div', 'status', '', this.hud);
    const left = app.el('div', 'hudleft', '', L);
    app.button('☰', () => this.openMenu(), 'round', left).setAttribute('aria-label', '메뉴');
    this.dexBtn = app.button('📖', () => this.openDex(), 'round', left); this.dexBtn.setAttribute('aria-label', '말랑이 도감'); this.dexBtn.dataset.act = 'dex';
    const bottom = app.el('div', 'bottom', '', L);
    const info = app.el('div', 'info', '', bottom);
    this.comboEl = app.el('div', 'chip combo', '', info);
    this.powerEl = app.el('div', 'chip', '', info);
    this.dexChip = app.el('button', 'chip', '', info); this.dexChip.type = 'button'; this.dexChip.addEventListener('click', () => this.openDex());
    const tabs = app.el('div', 'tabs', '', bottom);
    this.tabBtns = {};
    C.TOYS.forEach((toy, i) => {
      const b = app.button('', () => this.select(toy), '', tabs);
      b.dataset.toy = toy; this.tabBtns[toy] = b;
      this.setTabIcon(toy);
      b.insertAdjacentHTML('beforeend', `<span>${C.TOY_NAMES[toy]}</span><kbd>${toy === 'xkey' ? 'X 키' : i + 1}</kbd>`);
    });
    this.bottomEl = bottom;
    this.select(C.TOYS.includes(s.toy) ? s.toy : 'mallang', true);
    this.refresh(true);
    if (s.count === 0 && !s.escaped) setTimeout(() => app.alive(this.tok) && app.toast('<b>장난감을 골라서 만져 보자!</b>키보드 X 키나 스페이스바로도 돼.', iconURL('kardi:grin', 104), 4200), 300);
    if (s.escaped) app.toast('<b>자유 모드</b>문은 열렸어. 실컷 만져도 돼!', iconURL('kardi:grin', 104));
    this.tok = app.token;
  }
  setTabIcon(toy) {
    const b = this.tabBtns[toy]; let img = b.querySelector('img');
    if (!img) { img = document.createElement('img'); img.alt = ''; b.prepend(img); }
    img.src = iconURL(toy === 'mallang' ? `mallang:${this.s.pick}` : toy, 96);
  }
  select(toy, quiet) {
    if (this.s.toy !== toy) { this.release(); this.ml.held = false; this.kc.down = false; }
    this.s.toy = toy;
    for (const [k, b] of Object.entries(this.tabBtns)) b.classList.toggle('on', k === toy);
    if (!quiet) { this.app.persist(); this.app.sfx('ui'); }
  }
  refresh(force) {
    const s = this.s, owned = C.ownedMallangs(s).length;
    this.cntEl.innerHTML = `${s.count}<small> / ${C.GOAL}</small>`;
    this.barEl.style.width = `${Math.min(100, (s.count / C.GOAL) * 100)}%`;
    const st = s.escaped ? '탈출 성공! 문은 열렸지만, 계속 만지는 중' : '지금은 아직 갇혀 있는 상태다...';
    if (force || this.statusEl.textContent !== st) { this.statusEl.textContent = st; this.statusEl.classList.toggle('free', s.escaped); }
    this.powerEl.textContent = `말랑 힘 ×${C.power(s).toFixed(1)}`;
    this.dexChip.textContent = `말랑이 ${owned} / ${C.MALLANGS.length}`;
  }
  refreshCombo() {
    const lv = C.comboLevel(this.rt.heat), m = C.comboMult(this.rt.heat);
    const html = `콤보 ×${m}<i style="width:${(this.rt.heat / C.COMBO_MAX) * 100}%"></i>`;
    if (this.comboEl.innerHTML !== html) this.comboEl.innerHTML = html;
    this.comboEl.classList.toggle('l1', lv === 1); this.comboEl.classList.toggle('l2', lv >= 2);
    if (lv > this.lastLevel) this.app.sfx('combo', lv);
    this.lastLevel = lv;
  }

  // ----- 화면 자리 -----
  layout() {
    const app = this.app, top = this.hud.getBoundingClientRect().bottom + 6, bot = this.bottomEl.getBoundingClientRect().top - 6;
    app.setToastTop(top + (this.bubbleEl ? this.bubbleEl.offsetHeight + 8 : 0));
    this.area = { x: 0, y: top, w: app.W, h: Math.max(80, bot - top) };
    const a = this.area, land = app.W > app.H * 1.05;
    this.R = Math.max(50, Math.min(a.w * (land ? 0.2 : 0.34), a.h * 0.36, 210));
    this.cx = a.x + a.w / 2 + (land ? this.R * 0.25 : 0); this.cy = a.y + a.h * 0.52;
  }
  hit(x, y) {
    const dx = x - this.cx, dy = y - this.cy, R = this.R;
    if (this.s.toy === 'xkey') return Math.abs(dx) < R * 1.0 && Math.abs(dy) < R * 0.9;
    return Math.hypot(dx, dy) < R * 1.05;
  }

  // ----- 만지기 -----
  press(x, y, src) {
    if (this.finishing) return null;
    const app = this.app, s = this.s, toy = s.toy;
    // 개발 서버의 ?fast=1 에서만 한 번에 500 (빌드에서는 이 줄이 빠진다)
    const r = C.touch(s, this.rt, toy, import.meta.env.DEV && app.fast ? { fixedGain: 500 } : {});
    if (r.ignored) return r;
    const R = this.R;
    // 장난감마다 손맛
    if (toy === 'mallang') {
      if (!this.ml.held) { this.ml.px = x; this.ml.py = y; } this.ml.held = true; this.ml.vsx -= 3; this.ml.vsy += 3; app.sfx('squish');
      if (r.counted && Math.random() < 0.5) this.burst(x, y - R * 0.3, 'heart', 2);
    } else if (toy === 'xkey') {
      this.kc.down = true; this.kc.until = performance.now() + 70; app.sfx('keyDown');
      if (r.counted) this.burst(this.cx + rand(-R * 0.4, R * 0.4), this.cy - R * 0.5, 'x', 1);
    } else if (toy === 'wax') {
      const u = Math.max(-0.85, Math.min(0.85, (x - this.cx) / (R * 0.8))), v = Math.max(-0.85, Math.min(0.85, (y - this.cy) / (R * 0.8)));
      app.sfx('crack'); this.wax.pulse = 1;
      if (r.counted && !r.broke) { this.addCrack(u, v); this.burst(this.cx + u * R * 0.8, this.cy + v * R * 0.8, 'chip', 5, this.waxColor()[0]); }
      if (r.broke) this.breakWax();
    } else if (toy === 'ball') {
      app.sfx('crumble'); this.ball.vsx += 2.5; this.ball.vsy -= 2.5;
      if (r.counted) {
        const u = (x - this.cx) / (R * 0.72), v = (y - this.cy) / (R * 0.72);
        let best = -1, bd = 1e9; PATCHES.forEach((p, i) => { if (this.ball.removed.includes(i)) return; const [px, py] = patchCenter(p), d = Math.hypot(px - u, py - v); if (d < bd) { bd = d; best = i; } });
        if (best >= 0) {
          this.ball.removed.push(best);
          const [px, py] = patchCenter(PATCHES[best]), c = this.ballColor();
          this.burst(this.cx + px * R * 0.72, this.cy + py * R * 0.72, 'powder', 16, c.shell);
          this.burst(this.cx + px * R * 0.72, this.cy + py * R * 0.72, 'chip', 3, c.dot);
        }
        if (r.broke) this.breakBall();
      }
    }
    if (r.blocked) { this.thiefLook = 1.2; app.sfx('oops'); this.banner(r.lostCombo ? '앗! 콤보가 사라졌어' : '앗! 도둑이 쳐다본다', 'bad', 1200); this.comboEl.classList.remove('gone'); void this.comboEl.offsetWidth; this.comboEl.classList.add('gone'); return r; }
    if (!r.counted) return r;
    this.kardiHop = 1;
    const lv = C.comboLevel(this.rt.heat);
    this.float(x + rand(-12, 12), y - R * 0.15, `+${r.add}`, ['#ffffff', '#ffe08a', '#ff9ec4'][lv], 22 + lv * 5);
    if (r.bonus) { this.float(this.cx, this.cy - R * 0.9, `보너스 +${Math.floor(r.bonus * C.power(s))}!`, '#ffd36b', 30); app.sfx('bonus'); }
    this.cntEl.classList.remove('bump'); void this.cntEl.offsetWidth; this.cntEl.classList.add('bump');
    for (const m of r.unlocked) this.unlocked(m);
    for (const n of r.lines) this.say(LINES[n]);
    this.refresh(); this.refreshCombo();
    if (r.done) this.finish();
    return r;
  }
  release() {
    const toy = this.s.toy;
    if (toy === 'mallang' && this.ml.held) {
      this.ml.held = false; const k = Math.hypot(this.ml.st.x, this.ml.st.y) / (this.R * 0.62);
      if (k > 0.35) this.app.sfx('boing', Math.min(1.5, k)); else this.app.sfx('pop');
      this.ml.vsx += 4; this.ml.vsy -= 5;
    }
    if (toy === 'xkey' && this.kc.down) { this.kc.down = false; this.app.sfx('keyUp'); }
  }
  waxColor() { return WAX_COLORS[this.wax.round % WAX_COLORS.length]; }
  ballColor() { return BALL_COLORS[this.ball.round % BALL_COLORS.length]; }
  breakWax() {
    const R = this.R * 0.8, [c1, c2] = this.waxColor(), n = 9, a0 = Math.random();
    this.wax.pieces = [];
    for (let i = 0; i < n; i++) {
      const a1 = a0 + (i / n) * 6.283, a2 = a0 + ((i + 1) / n) * 6.283, mid = (a1 + a2) / 2, pts = [[0, 0]];
      for (let k = 0; k <= 4; k++) { const a = a1 + ((a2 - a1) * k) / 4; pts.push([Math.cos(a), Math.sin(a)]); }
      this.wax.pieces.push({ pts, x: this.cx, y: this.cy, vx: Math.cos(mid) * rand(120, 260), vy: Math.sin(mid) * rand(120, 260) - 120, rot: 0, vr: rand(-6, 6), r: R, c1, c2, life: 1 });
    }
    this.burst(this.cx, this.cy, 'chip', 14, c1);
    this.app.sfx('shatter'); this.shake = 0.5; this.wax.emptyT = 0.45; this.wax.inT = 0;
    this.wax.round = this.s.toys.waxDone; this.wax.cracks = []; this.wax.dents = [];
  }
  breakBall() {
    this.ball.removed = PATCHES.map((_, i) => i); this.ball.doneT = 0.9; this.app.sfx('ballDone');
    this.burst(this.cx, this.cy, 'powder', 30, this.ballColor().shell); this.burst(this.cx, this.cy - this.R * 0.6, 'heart', 4);
  }
  unlocked(m) {
    const app = this.app;
    setTimeout(() => app.sfx('unlock'), 120);
    app.toast(`<b>새 말랑이! ${m.name}</b>${m.where}<br>한 번 만질 때 조금 더 올라가! (말랑 힘 ×${C.power(this.s).toFixed(1)})`, iconURL(`mallang:${m.id}`, 104), 3800);
    this.dexBtn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 400 });
    for (let i = 0; i < 12; i++) this.burst(rand(0, app.W), this.area.y + rand(0, 40), 'spark', 1);
  }
  say(text) {
    if (!text) return;
    this.app.sfx('line');
    if (this.bubbleEl) this.bubbleEl.remove();
    const b = this.app.el('div', 'bubble', `<img alt="" src="${iconURL('kardi:grin', 96)}"><span>Kardi: ${text}</span>`, this.app.layer);
    b.style.top = `${this.hud.getBoundingClientRect().bottom + 8}px`;
    this.bubbleEl = b;
    setTimeout(() => { if (this.bubbleEl === b) { b.remove(); this.bubbleEl = null; } }, 3800);
  }
  banner(html, cls = '', ms = 0) {
    if (this.bannerEl) this.bannerEl.remove();
    const b = this.app.el('div', `banner ${cls}`, html, this.app.layer);
    b.style.top = `${this.area.y + this.area.h - 52}px`;
    this.bannerEl = b; this.bannerCls = cls;
    if (ms) setTimeout(() => { if (this.bannerEl === b) { b.remove(); this.bannerEl = null; this.thiefBanner(); } }, ms);
  }
  thiefBanner() {
    const ph = C.thiefPhase(this.rt);
    if (ph === 'warn') this.banner('저벅... 저벅... 발소리가 들려!<small>도둑이 오고 있어. 곧 손을 떼!</small>', 'warn');
    else if (ph === 'pass') this.banner('쉿! 도둑이 지나간다<small>만지지 말고 기다려!</small><div class="tb"><i></i></div>');
  }
  finish() {
    const app = this.app;
    this.finishing = 1; this.flash = 1;
    C.escape(app.save); app.persist();
    this.float(this.cx, this.cy - this.R, '10000!', '#ffd36b', 56);
    for (let i = 0; i < 40; i++) this.burst(this.cx, this.cy, 'spark', 1);
    app.sfx('cheer');
    setTimeout(() => { if (app.alive(this.tok)) app.go('end'); }, 1600);
  }

  // ----- 조각, 가루, 글자 -----
  burst(x, y, kind, n, color) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.283), sp = kind === 'powder' ? rand(40, 220) : kind === 'spark' ? rand(80, 320) : rand(80, 240);
      this.parts.push({ kind, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'heart' ? 120 : 80), life: kind === 'powder' ? rand(0.4, 0.8) : rand(0.6, 1.1), max: 1, size: kind === 'powder' ? rand(1.5, 3.5) : rand(4, 9), color: color || ['#ffd36b', '#ff9ec4', '#9fd8ff', '#a6f5c4'][i % 4], rot: rand(0, 6), vr: rand(-10, 10) });
    }
  }
  float(x, y, text, color, size) { this.parts.push({ kind: 'text', x, y, vx: 0, vy: -70, life: 1, max: 1, text, color, size }); }

  // ----- 입력 -----
  down(x, y, e) {
    if (!this.hit(x, y)) return;
    if (this.s.toy === 'mallang' && this.ml.held && this.ml.pid !== e.pointerId) { this.press(x, y); return; }
    this.ml.pid = e.pointerId;
    this.press(x, y, 'pointer');
  }
  move(x, y, e) {
    if (this.s.toy === 'mallang' && this.ml.held && e.pointerId === this.ml.pid) {
      let dx = x - this.ml.px, dy = y - this.ml.py; const max = this.R * 0.7, d = Math.hypot(dx, dy);
      if (d > max) { dx *= max / d; dy *= max / d; }
      this.ml.st.x = dx; this.ml.st.y = dy; this.ml.vst.x = 0; this.ml.vst.y = 0;
    }
  }
  up(x, y, e) { if (this.s.toy !== 'mallang' || e.pointerId === this.ml.pid) this.release(); }
  key(e) {
    if (e.repeat) { if (e.code === 'KeyX' || e.key === ' ') e.preventDefault(); return; }
    const n = ['1', '2', '3', '4'].indexOf(e.key);
    if (n >= 0) { this.select(C.TOYS[n]); return; }
    if (e.code === 'KeyX') { e.preventDefault(); if (this.s.toy !== 'xkey') this.select('xkey', true); this.press(this.cx + rand(-8, 8), this.cy + rand(-8, 8), 'key'); return; }
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.press(this.cx + rand(-this.R * 0.3, this.R * 0.3), this.cy + rand(-this.R * 0.3, this.R * 0.3), 'key'); }
  }
  keyup(e) { if (e.code === 'KeyX' || e.key === ' ' || e.key === 'Enter') this.release(); }

  // ----- 시간 -----
  update(dt) {
    const app = this.app, paused = app.modalOpen || document.hidden || this.finishing;
    if (!paused) {
      const ev = C.tick(this.rt, dt * 1000);
      if (ev.thiefComing) { this.thiefBanner(); this.stepT = 0; }
      if (ev.thiefPassing) { this.thiefBanner(); app.sfx('step'); }
      if (ev.thiefLeft) {
        if (this.bannerEl) { this.bannerEl.remove(); this.bannerEl = null; }
        app.sfx('phew'); app.toast(ev.quiet ? '<b>휴~ 조용히 잘 참았어!</b>콤보가 그대로 남았어.' : '<b>휴~ 도둑이 갔다.</b>다시 만지자!', iconURL('kardi:grin', 104), 2400);
      }
      const ph = C.thiefPhase(this.rt);
      if (ph === 'warn' || ph === 'pass') {
        this.stepT -= dt; if (this.stepT <= 0) { this.stepT = ph === 'warn' ? 0.55 : 0.45; app.sfx('step'); }
        if (ph === 'pass' && this.bannerEl && this.bannerCls === '') { const tb = this.bannerEl.querySelector('.tb i'); if (tb) tb.style.width = `${Math.max(0, 100 - ((this.rt.clock - this.rt.thiefAt - C.THIEF.warnMs) / C.THIEF.passMs) * 100)}%`; }
      }
      this.refreshCombo();
    }
    this.thiefLook = Math.max(0, this.thiefLook - dt);
    this.kardiHop = Math.max(0, this.kardiHop - dt * 5);
    this.flash = Math.max(0, this.flash - dt * 1.5);
    this.shake = Math.max(0, (this.shake || 0) - dt * 2);
    // 말랑이 용수철
    const ml = this.ml;
    spring(ml, 'sx', 'vsx', ml.held ? 1.22 : 1, 320, 9, dt); spring(ml, 'sy', 'vsy', ml.held ? 0.74 : 1, 320, 9, dt);
    if (!ml.held) { for (const k of ['x', 'y']) { const a = 260 * (0 - ml.st[k]) - 8 * ml.vst[k]; ml.vst[k] += a * dt; ml.st[k] += ml.vst[k] * dt; } }
    // 키캡
    const kd = this.kc.down || performance.now() < this.kc.until ? 1 : 0;
    this.kc.d += (kd - this.kc.d) * Math.min(1, dt * 40);
    // 왁스
    this.wax.pulse = Math.max(0, this.wax.pulse - dt * 6);
    if (this.wax.emptyT > 0) this.wax.emptyT -= dt; else if (this.wax.inT < 1) this.wax.inT = Math.min(1, this.wax.inT + dt * 3);
    for (const p of this.wax.pieces) { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt * 1.2; }
    this.wax.pieces = this.wax.pieces.filter((p) => p.life > 0);
    // 왁뿌볼
    spring(this.ball, 'sx', 'vsx', 1, 300, 10, dt); spring(this.ball, 'sy', 'vsy', 1, 300, 10, dt);
    if (this.ball.doneT > 0) { this.ball.doneT -= dt; if (this.ball.doneT <= 0) { this.ball.removed = []; this.ball.round = this.s.toys.ballDone; this.ball.inT = 0; } }
    if (this.ball.inT < 1) this.ball.inT = Math.min(1, this.ball.inT + dt * 2.5);
    // 조각
    for (const p of this.parts) {
      p.life -= dt;
      if (p.kind === 'text') { p.y += p.vy * dt; p.vy *= 0.96; continue; }
      p.vy += (p.kind === 'heart' ? -40 : p.kind === 'powder' ? 260 : 620) * dt; p.vx *= 0.98; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    if (this.parts.length > 400) this.parts.splice(0, this.parts.length - 400);
  }

  // ----- 그리기 -----
  draw(g, W, H, t) {
    const app = this.app; this.layout();
    // 뒤: 창고 (화면을 꽉 채우게)
    const k = Math.max(H / 420, W / 760), sh = this.shake ? Math.sin(t * 70) * this.shake * 8 : 0, oy = (H - 420 * k) / 2;
    g.setTransform(app.dpr * k, 0, 0, app.dpr * k, app.dpr * ((W - 400 * k) / 2 + sh), app.dpr * oy);
    drawWarehouse(g, { t, doorOpen: this.s.escaped ? 1 : 0, alarm: 0, mallang: false, opened: new Set(C.SPOTS), clock: null });
    this.floorY = oy + 300 * k;
    app.screen();
    const ph = C.thiefPhase(this.rt);
    const dark = ph === 'pass' ? 0.74 : ph === 'warn' ? 0.66 : 0.6;
    g.fillStyle = `rgba(16,10,32,${dark})`; g.fillRect(0, 0, W, H);
    const R = this.R, cx = this.cx + sh, cy = this.cy;
    const lg = g.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 2.2); lg.addColorStop(0, 'rgba(255,236,190,.28)'); lg.addColorStop(1, 'rgba(255,236,190,0)');
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
    // 도둑
    if (ph === 'warn' || ph === 'pass') this.drawThief(g, W, t, ph);
    // 장난감
    this.drawToy(g, cx, cy, R, t);
    // Kardi
    const land = W > H * 1.05, ks = land ? Math.min(1.6, R / 95) : Math.max(0.5, Math.min(0.8, R / 200));
    const kx = land ? Math.max(70 * ks, cx - R * 2.3) : 16 + 30 * ks, ky = land ? Math.min(this.area.y + this.area.h - 4, Math.max(cy + R * 0.7, this.floorY + 24)) : this.area.y + this.area.h - 2;
    drawKardi(g, kx, ky, ks, { t, face: this.finishing ? 'wow' : this.ml.held || this.kc.down ? 'squeeze' : ph === 'pass' ? 'worried' : 'grin', jump: this.kardiHop * 8 });
    // 조각
    for (const p of this.parts) this.drawPart(g, p);
    // 창고 시계 (11시 59분 → 12시)
    const c = C.clockAt(this.s.count);
    drawClock(g, W - 32, this.hud.getBoundingClientRect().bottom + 30, 20, c);
    if (this.flash > 0) { g.fillStyle = `rgba(255,250,230,${this.flash * 0.7})`; g.fillRect(0, 0, W, H); }
  }
  drawThief(g, W, t, ph) {
    const rt = this.rt, d = rt.clock - rt.thiefAt, a = this.area;
    const s = Math.max(0.6, Math.min(1.5, Math.min(W, this.app.H) / 520));
    let x;
    if (ph === 'warn') x = -60 * s + (d / C.THIEF.warnMs) * 90 * s;
    else { const k = (d - C.THIEF.warnMs) / C.THIEF.passMs; x = 30 * s + k * (W + 60 * s); }
    if (this.thiefLook > 0) { this.thiefStop = this.thiefStop ?? x; x = this.thiefStop; } else this.thiefStop = null;
    const y = a.y + Math.min(a.h * 0.42, 150 * s);
    if (ph === 'pass') {
      // 손전등 빛
      g.save(); g.globalAlpha = 0.18 + 0.06 * Math.sin(t * 5); g.fillStyle = '#fff2b0';
      const bx = x + 20 * s, by = y - 60 * s, sweep = Math.sin(t * 1.6) * 0.5;
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(0.5 + sweep) * 700, by + Math.sin(0.5 + sweep) * 700); g.lineTo(bx + Math.cos(1.0 + sweep) * 700, by + Math.sin(1.0 + sweep) * 700); g.closePath(); g.fill(); g.restore();
    }
    this.thiefWalk = this.thiefLook > 0 ? this.thiefWalk : t * 7;
    drawThief(g, x, y, s, { t, walk: this.thiefWalk, look: this.thiefLook > 0 ? '?' : null });
  }
  drawToy(g, cx, cy, R, t) {
    const s = this.s;
    if (s.toy === 'mallang') {
      const m = C.mallangById(s.pick) || C.MALLANGS[0], r = R * 0.62, ml = this.ml;
      drawMallang(g, m, cx, cy + r, r, { sx: ml.sx, sy: ml.sy, stretch: ml.st, face: ml.held ? 'squeeze' : Math.hypot(ml.vsx, ml.vsy) > 3 ? 'wow' : 'happy', glow: m.id === 'banjjak' ? 0.5 : 0, t });
    } else if (s.toy === 'xkey') {
      drawKeycap(g, cx, cy - R * 0.1, R * 1.45, this.kc.d);
    } else if (s.toy === 'wax') {
      const w = this.wax, k = w.emptyT > 0 ? 0 : 1 - Math.pow(1 - w.inT, 3), pul = 1 - w.pulse * 0.03;
      drawWaxTin(g, cx, cy, R * 0.8 * pul, { empty: true });
      if (k > 0) { g.save(); g.translate(cx, cy); g.scale(k, k); g.translate(-cx, -cy); drawWaxTin(g, cx, cy, R * 0.8 * pul, { color: this.waxColor(), seed: w.round + 1, cracks: w.cracks, dents: w.dents }); g.restore(); }
      for (const p of w.pieces) {
        g.save(); g.globalAlpha = Math.max(0, p.life); g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); p.pts.forEach(([u, v], i) => (i ? g.lineTo(u * p.r, v * p.r) : g.moveTo(u * p.r, v * p.r))); g.closePath();
        g.fillStyle = p.c1; g.fill(); g.strokeStyle = p.c2; g.lineWidth = 2; g.stroke(); g.restore();
      }
    } else {
      const b = this.ball, k = 1 - Math.pow(1 - b.inT, 3), done = b.doneT > 0;
      g.save(); g.translate(cx + (1 - k) * 260, cy - (done ? Math.abs(Math.sin(t * 10)) * 20 : 0)); g.rotate((1 - k) * -4);
      drawWaxBall(g, 0, 0, R * 0.72, { color: this.ballColor(), removed: b.removed, sx: b.sx, sy: b.sy, face: done || b.removed.length > 9 ? 'happy' : null, seed: b.round + 5 });
      g.restore();
    }
  }
  drawPart(g, p) {
    const a = Math.max(0, Math.min(1, p.life / 0.4));
    g.globalAlpha = a;
    if (p.kind === 'text') {
      g.font = font(p.size); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = Math.max(3, p.size * 0.16); g.strokeStyle = 'rgba(40,20,70,.85)'; g.strokeText(p.text, p.x, p.y); g.fillStyle = p.color; g.fillText(p.text, p.x, p.y);
    } else if (p.kind === 'heart') {
      g.font = font(p.size * 3); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ff7f98'; g.fillText('♥', p.x, p.y);
    } else if (p.kind === 'x') {
      g.font = font(p.size * 3.4); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fffcf3'; g.strokeStyle = '#2b2840'; g.lineWidth = 2; g.save(); g.translate(p.x, p.y); g.rotate(p.rot * 0.2); g.strokeText('X', 0, 0); g.fillText('X', 0, 0); g.restore();
    } else if (p.kind === 'chip') {
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.color; g.beginPath(); g.moveTo(-p.size, -p.size * 0.4); g.lineTo(p.size * 0.8, -p.size * 0.7); g.lineTo(p.size * 0.3, p.size * 0.8); g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.stroke(); g.restore();
    } else if (p.kind === 'powder') {
      g.fillStyle = p.color; ellipse(g, p.x, p.y, p.size, p.size); g.fill();
    } else {
      g.fillStyle = p.color; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); g.restore();
    }
    g.globalAlpha = 1;
  }

  // ----- 창 -----
  openDex() {
    const app = this.app, s = this.s, owned = C.ownedMallangs(s);
    app.modal((m, close) => {
      const card = app.el('div', 'card', '', m), head = app.el('header', '', `<h2>말랑이 도감 <small>${owned.length} / ${C.MALLANGS.length}</small></h2>`, card);
      app.button('✕', close, 'x', head).setAttribute('aria-label', '닫기');
      const body = app.el('div', 'body', '<p class="note">말랑이를 하나 모을 때마다 한 번 만질 때 올라가는 수가 조금 늘어나. 모은 말랑이를 누르면 그 말랑이를 만질 수 있어.</p>', card);
      const grid = app.el('div', 'dex', '', body);
      for (const mm of C.MALLANGS) {
        const has = owned.includes(mm);
        const b = app.el('button', (has ? '' : 'lock') + (s.pick === mm.id ? ' pick' : ''), `<img alt="" src="${iconURL((has ? 'mallang:' : 'lock:') + mm.id, 140)}"><span>${has ? mm.name : '???'}</span><small>${has ? mm.where : `${mm.at}번에서 나와`}</small>`, grid);
        b.type = 'button';
        if (has) b.addEventListener('click', () => { s.pick = mm.id; this.setTabIcon('mallang'); this.select('mallang', true); app.persist(); app.sfx('pop'); close(); });
        else b.disabled = true;
      }
    });
  }
  openMenu() {
    const app = this.app;
    app.modal((m, close) => {
      const box = app.el('div', 'ask', '<h2>메뉴</h2><p>지금까지 한 것은 저절로 저장돼.</p>', m), list = app.el('div', 'menulist', '', box);
      app.button('계속 만지기', close, 'btn mint', list);
      app.button('제목 화면으로', () => { close(); app.go('title'); }, 'btn sub', list);
      app.button('처음부터', () => { close(); app.confirm('정말 처음부터 할까?', '지금까지 센 숫자와 모은 말랑이가 모두 사라져.', '처음부터', () => app.restart()); }, 'btn sub', list).dataset.act = 'new';
    });
  }
}
