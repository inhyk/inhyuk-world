// 이야기 장면: 제목, 1 전단, 2 달리기, 3 어두운 창고, 4 기분, 5 나갈 방법 찾기, 엔딩
// 자막은 인혁이 공책 문장 그대로 (맞춤법만 살짝 다듬음)
import * as C from '../core.mjs';
import { drawKardi, drawMallang, drawWarehouse, drawKeycap, drawWaxTin, drawWaxBall, drawClock, paper, pencilRect, rr, ellipse, font, iconURL, SPOT_RECTS, DESK_MALLANG, WAX_COLORS, BALL_COLORS } from './art.js';

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const lerp = (a, b, k) => a + (b - a) * k;
// 이야기 장면의 그림 자리: 위쪽 버튼 아래부터 자막 위까지
const stage = (app, top = 54) => ({ x: 0, y: top, w: app.W, h: Math.max(120, app.capTop() - top - 4) });
const SCENE_NAMES = { flyer: '전단', run: '달리기', dark: '어두운 창고', feel: '갇힌 기분', search: '나갈 방법 찾기', touch: '만지기', end: '탈출 성공' };
const ITEM_NAMES = { xkey: 'X키캡', wax: '왁스', ball: '왁뿌볼' };
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); if (c < 0xac00 || c > 0xd7a3) return w + b; return w + ((c - 0xac00) % 28 ? a : b); };

function text(g, s, x, y, px, color = '#2b2840', align = 'center', w = 900) {
  g.font = font(px, w); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y);
}
function bubble(g, s, x, y, px = 15, color = '#2b2840') {
  g.font = font(px); const w = g.measureText(s).width + 22, h = px + 16;
  g.fillStyle = 'rgba(255,253,243,.97)'; rr(g, x - w / 2, y - h / 2, w, h, h / 2); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 1.5; g.stroke();
  text(g, s, x, y + 1, px, color);
}

// ---------------- 제목 ----------------
function title(app) {
  let v;
  return {
    enter() {
      const s = app.save, has = s.scene !== 'flyer' || s.count > 0;
      app.el('div', 'title', '<h1><span>Kardi</span>의<br>말랑이 창고 탈출</h1><p>말랑이, X키캡, 왁스, 왁뿌볼을 만지면서 창고를 빠져나가자!</p>', app.layer);
      const m = app.el('div', 'menu', '', app.layer);
      if (has) {
        app.button('이어 하기', () => app.go(s.scene), 'btn', m).dataset.act = 'continue';
        app.el('small', '', s.scene === 'touch' ? `만지기 ${s.count} / ${C.GOAL}` : `지금: ${SCENE_NAMES[s.scene]}`, m);
        app.button('처음부터', () => app.confirm('정말 처음부터 할까?', '지금까지 센 숫자와 모은 말랑이가 모두 사라져.', '처음부터', () => app.restart()), 'btn sub', m).dataset.act = 'new';
      } else app.button('시작하기', () => app.go('flyer'), 'btn', m).dataset.act = 'start';
    },
    draw(g, W, H, t) {
      paper(g, W, H);
      const top = document.querySelector('.title'), menu = document.querySelector('.menu');
      const y0 = top ? top.getBoundingClientRect().bottom + 4 : H * 0.3, y1 = menu ? menu.getBoundingClientRect().top - 4 : H * 0.75;
      v = app.fit({ x: 0, y: y0, w: W, h: Math.max(80, y1 - y0) }, 420, 250, 4); app.apply(v);
      g.fillStyle = 'rgba(255,211,107,.35)'; ellipse(g, 210, 236, 200, 18); g.fill();
      const ms = C.MALLANGS;
      [[30, 0], [80, 1], [346, 2], [396, 5]].forEach(([x, i], k) => {
        const hop = Math.max(0, Math.sin(t * 3 + k * 1.3)) * 18, sq = 1 - Math.max(0, -Math.sin(t * 3 + k * 1.3)) * 0.12;
        drawMallang(g, ms[i], x, 236 - hop, 19, { sx: 2 - sq, sy: sq, face: hop > 10 ? 'wow' : 'happy' });
      });
      drawKeycap(g, 132, 212, 38, Math.max(0, Math.sin(t * 5)) * 0.8);
      drawWaxTin(g, 290, 222, 18, { color: WAX_COLORS[0], seed: 3, cracks: [[[-0.5, 0], [0, 0.1], [0.4, -0.3]]] });
      drawWaxBall(g, 322, 150 + Math.sin(t * 2) * 6, 16, { color: BALL_COLORS[1], removed: [1, 6, 10] });
      drawMallang(g, ms[6], 96, 158 + Math.sin(t * 2 + 1) * 6, 13, { t, shadow: false });
      drawKardi(g, 210, 236, 1.55, { t, face: 'grin', wave: true });
    },
  };
}

// ---------------- 1. 전단 ----------------
function flyer(app) {
  let v, circle = 0, wob = 0, step = 0;
  const tok = app.token;
  async function start() {
    if (!(await app.say('Kardi가 와서 봤는데, 이런 게 있었다.'))) return;
    app.actions([{ label: '다음 ▶', id: 'next', onClick: next }]);
  }
  async function next() {
    if (!app.alive(tok)) return;
    step = 1; app.sfx('glint');
    if (!(await app.say('Kardi는 이런 데를 보고 바로 뛰어간다. 왜냐하면 지금이 11시 59분이었기 때문이다.'))) return;
    app.actions([{ label: '뛰어간다! ▶', id: 'next', onClick: () => app.go('run') }]);
  }
  return {
    enter() { start(); },
    update(dt) { if (step) circle = Math.min(1, circle + dt * 1.6); wob = Math.max(0, wob - dt * 3); },
    down(x, y) { const p = app.toDesign(v, x, y); if (p.x > 26 && p.x < 300 && p.y > 10 && p.y < 420) { wob = 1; app.sfx('pop'); } },
    draw(g, W, H, t) {
      paper(g, W, H);
      v = app.fit(stage(app), 420, 440); app.apply(v);
      g.save(); g.translate(160, 220); g.rotate(-0.02 + Math.sin(t * 20) * 0.03 * wob); g.translate(-160, -220);
      // 전단 종이
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(36, 26, 260, 396);
      g.fillStyle = '#ffffff'; g.fillRect(30, 20, 260, 396);
      pencilRect(g, 30, 20, 260, 396, 7, '#3a3550', 2.6);
      g.fillStyle = 'rgba(255,226,120,.75)'; for (const [x, a] of [[46, -0.5], [274, 0.5]]) { g.save(); g.translate(x, 22); g.rotate(a); g.fillRect(-22, -9, 44, 18); g.restore(); }
      text(g, '말랑이', 160, 78, 46, '#e0452b');
      text(g, '나눠 줌!', 160, 128, 38, '#e0452b');
      drawMallang(g, C.MALLANGS[0], 92, 212, 22, { t });
      drawMallang(g, C.MALLANGS[1], 160, 212, 22, { t });
      drawMallang(g, C.MALLANGS[2], 228, 212, 22, { t });
      text(g, '먼저 온 사람에게!', 160, 240, 17, '#5d5675', 'center', 800);
      drawClock(g, 92, 292, 22, { h: 12, m: 0, s: 0 });
      text(g, '12시까지', 124, 293, 32, '#2b2840', 'left');
      g.strokeStyle = '#b8b0c8'; g.lineWidth = 2; g.setLineDash([7, 6]); g.beginPath(); g.moveTo(48, 330); g.lineTo(272, 330); g.stroke(); g.setLineDash([]);
      text(g, '11시 59분', 160, 374, 42, '#2b2840');
      if (circle > 0) {
        g.strokeStyle = '#e0452b'; g.lineWidth = 4; g.lineCap = 'round';
        g.beginPath(); g.ellipse(160, 374, 112, 32, -0.04, -2.2, -2.2 + circle * Math.PI * 2.15); g.stroke();
      }
      g.restore();
      // Kardi
      const look = step ? 'wow' : 'happy';
      drawKardi(g, 360, 420, 1.12, { t, face: look, dir: -1 });
      text(g, step ? '!' : '?', 372 + Math.sin(t * 6) * 1.5, 262, 34, step ? '#e0452b' : '#5d5675');
    },
  };
}

// ---------------- 2. 달리기 (1m) ----------------
function run(app) {
  let v, phase = 'ready', rt = 0, kx = 150, runP = 0, enterT = 0, zoom = 0, dust = [];
  const tok = app.token, START = 150, END = 262;
  async function start() {
    if (!(await app.say('1m 앞에 있어서 기분이 좋았다.', '화면을 누르거나 "달려!" 버튼을 눌러 봐.'))) return;
    if (phase === 'ready') app.actions([{ label: '달려! ▶', id: 'next', onClick: go }]);
  }
  function go() {
    if (phase !== 'ready' || !app.alive(tok)) return;
    phase = 'run'; rt = 0; app.sfx('run'); app.actions([]); app.hint('');
  }
  async function arrived() {
    phase = 'arrived'; app.sfx('arrive');
    if (!(await app.wait(700))) return;
    zoom = 0.001;
    if (!(await app.say('하지만, Kardi는 도둑이 사는 창고라는 곳인지도 모르고 신나서 뛰어간다.'))) return;
    app.actions([{ label: '들어가 본다 ▶', id: 'next', onClick: () => { if (phase === 'arrived') { phase = 'enter'; enterT = 0; app.actions([]); } } }]);
  }
  return {
    enter() { start(); },
    down() { if (phase === 'ready') go(); },
    update(dt) {
      if (phase === 'run') {
        rt += dt; const k = ease(rt / 0.6); kx = lerp(START, END, k); runP += dt * 22;
        if (Math.random() < 0.6) dust.push({ x: kx - 14, y: 228, r: 4 + Math.random() * 5, life: 0.5 });
        if (rt >= 0.6) { kx = END; arrived(); }
      }
      if (phase === 'enter') { enterT += dt; kx = lerp(END, 282, Math.min(1, enterT / 0.6)); runP += dt * 10; if (enterT > 0.9) { phase = 'gone'; app.go('dark'); } }
      if (zoom > 0) zoom = Math.min(1, zoom + dt * 2.5);
      for (const d of dust) { d.life -= dt; d.x -= dt * 30; d.r += dt * 12; }
      dust = dust.filter((d) => d.life > 0);
    },
    draw(g, W, H, t) {
      const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#8fd3ff'); sky.addColorStop(1, '#e8f7ff'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
      v = app.fit(stage(app), 420, 300); app.apply(v);
      // 구름
      g.fillStyle = 'rgba(255,255,255,.9)'; for (const [cx, cy, s] of [[60 + Math.sin(t * 0.2) * 10, 40, 1], [190, 24, 0.7], [-80, 70, 0.9], [520, 50, 1.1]]) { ellipse(g, cx, cy, 30 * s, 12 * s); g.fill(); ellipse(g, cx + 18 * s, cy - 8 * s, 18 * s, 12 * s); g.fill(); }
      // 땅
      g.fillStyle = '#7fcf6a'; g.fillRect(-3000, 214, 6400, 20);
      g.fillStyle = '#d9d3cc'; g.fillRect(-3000, 230, 6400, 3000);
      g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 1.5; for (let x = -1200; x < 1600; x += 34) { g.beginPath(); g.moveTo(x, 230); g.lineTo(x - 30, 300); g.stroke(); }
      // 창고 건물
      g.fillStyle = '#6f7894'; g.fillRect(222, 70, 600, 160);
      g.fillStyle = '#58607a'; g.beginPath(); g.moveTo(212, 74); g.lineTo(360, 22); g.lineTo(830, 22); g.lineTo(830, 74); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 2; for (let x = 232; x < 820; x += 14) { g.beginPath(); g.moveTo(x, 74); g.lineTo(x, 230); g.stroke(); }
      // 문 (열려 있음)
      g.fillStyle = '#2a2236'; g.fillRect(256, 130, 56, 100); g.strokeStyle = '#3d3550'; g.lineWidth = 4; g.strokeRect(256, 130, 56, 100);
      g.fillStyle = '#c9a36a'; rr(g, 250, 100, 68, 24, 4); g.fill(); text(g, '창고', 284, 113, 15, '#3b2b10');
      // 창문 속 눈
      g.fillStyle = '#20182c'; rr(g, 340, 100, 40, 30, 4); g.fill();
      if (Math.sin(t * 1.7) < 0.92) { g.fillStyle = '#fff'; ellipse(g, 354, 115, 3.5, 3); g.fill(); ellipse(g, 366, 115, 3.5, 3); g.fill(); g.fillStyle = '#20182c'; ellipse(g, 354 + Math.sin(t) * 1.2, 115, 1.4, 1.6); g.fill(); ellipse(g, 366 + Math.sin(t) * 1.2, 115, 1.4, 1.6); g.fill(); }
      // 아주 작은 안내문 (Kardi 는 못 봤다)
      g.fillStyle = '#fff'; g.fillRect(326, 184, 26, 16); text(g, '도둑이 사는 창고', 339, 192, 3.2, '#e0452b');
      g.fillStyle = '#4fa85a'; for (const [bx, by, r] of [[332, 214, 14], [348, 210, 12], [362, 216, 13]]) { ellipse(g, bx, by, r, r * 0.9); g.fill(); }
      // 1m 자
      const left = Math.max(0, (END - kx) / (END - START));
      if (phase === 'ready' || phase === 'run') {
        g.strokeStyle = '#e0452b'; g.lineWidth = 3; g.beginPath(); g.moveTo(kx + 14, 246); g.lineTo(256, 246); g.stroke();
        for (const ax of [kx + 14, 256]) { g.beginPath(); g.moveTo(ax, 238); g.lineTo(ax, 254); g.stroke(); }
        bubble(g, `${left >= 0.995 ? '1' : left.toFixed(2)}m`, (kx + 14 + 256) / 2, 270, 20, '#e0452b');
      }
      for (const d of dust) { g.fillStyle = `rgba(160,150,140,${d.life})`; ellipse(g, d.x, d.y, d.r, d.r * 0.7); g.fill(); }
      const alpha = phase === 'enter' ? Math.max(0, 1 - enterT / 0.8) : 1;
      g.save(); g.globalAlpha = alpha;
      drawKardi(g, kx, 230, phase === 'enter' ? 0.82 - enterT * 0.2 : 0.82, { t, run: phase === 'run' || phase === 'enter' ? runP : null, face: phase === 'ready' ? 'grin' : 'wow', jump: phase === 'arrived' ? Math.max(0, Math.sin(t * 8)) * 6 : 0 });
      g.restore();
      if (!zoom) { text(g, '남은 거리', 70, 30, 15, '#2b2840'); text(g, `${left >= 0.995 ? '1' : left.toFixed(2)}m`, 70, 60, 34, '#e0452b'); }
      if (phase === 'arrived' || phase === 'enter') bubble(g, '도착! 0.6초 걸렸다', kx, 82, 16, '#2f9e5a');
      // 돋보기: 아주 작은 안내문을 크게
      if (zoom > 0) {
        const z = ease(zoom), zx = 96, zy = 96 - 10 * z, R = 58 * z;
        g.strokeStyle = 'rgba(224,69,43,.6)'; g.lineWidth = 2; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(zx + R * 0.7, zy + R * 0.7); g.lineTo(326, 192); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#fff'; ellipse(g, zx, zy, R, R); g.fill(); g.strokeStyle = '#2b2840'; g.lineWidth = 5; g.stroke();
        if (z > 0.6) { text(g, '도둑이 사는', zx, zy - 12, 16, '#e0452b'); text(g, '창고', zx, zy + 10, 22, '#e0452b'); text(g, 'Kardi는 못 봤다!', zx, zy + R + 14, 13, '#5d5675', 'center', 800); }
      }
    },
  };
}

// ---------------- 3. 어두운 창고 ----------------
function dark(app) {
  let v, phase = 'look', light = { x: 330, y: 250 }, target = { x: 330, y: 250 }, alarmT = 0, doorOpen = 1, shake = 0, glow = 0, busy = false;
  const tok = app.token, fog = document.createElement('canvas'), fg = fog.getContext('2d');
  const DESK = { x: 198, y: 248 }, M = DESK_MALLANG;
  async function say(t, h) { busy = true; const ok = await app.say(t, h); busy = false; return ok; }
  async function start() { await say('그리고 들어가 봤더니 분위기가 안 좋고 어두웠다.', '화면을 문질러서 손전등으로 둘러보자.'); }
  async function pick() {
    phase = 'alarm'; alarmT = 0; app.sfx('pick'); app.sfx('alarm', 2.6); app.hint('');
    setTimeout(() => { if (app.alive(tok)) { app.sfx('slam'); shake = 1; } }, 450);
    if (!(await say('그래서 가져가려고 집어 들었더니 비상벨이 울리고 나가는 문이 닫혔다.'))) return;
    if (!(await app.wait(900))) return;
    app.actions([{ label: '다음 ▶', id: 'next', onClick: () => app.go('feel') }]);
  }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const aim = (x, y) => { const p = app.toDesign(v, x, y); target = { x: Math.max(-20, Math.min(420, p.x)), y: Math.max(-20, Math.min(420, p.y)) }; };
  return {
    enter() { app.sfx('flash'); start(); },
    // 시험용: 말랑이가 화면 어디에 있는지
    where() { return { x: v.ox + M.x * v.k, y: v.oy + (M.y - 7) * v.k }; },
    move(x, y) { if (v) aim(x, y); },
    down(x, y) {
      if (!v) return; aim(x, y);
      const p = app.toDesign(v, x, y);
      if (phase === 'close' && dist(p, { x: M.x, y: M.y - 7 }) < 36) pick();
    },
    key(e) {
      const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (k) { e.preventDefault(); target = { x: target.x + k[0] * 18, y: target.y + k[1] * 18 }; }
      if ((e.key === 'Enter' || e.key === ' ') && phase === 'close' && dist(light, { x: M.x, y: M.y - 7 }) < 50) pick();
    },
    update(dt) {
      light.x += (target.x - light.x) * Math.min(1, dt * 12); light.y += (target.y - light.y) * Math.min(1, dt * 12);
      if (!busy && phase === 'look' && dist(light, DESK) < 95) { phase = 'desk'; app.sfx('glint'); say('둘러보니 책상 위에 말랑이가 올라가 있었다.', '말랑이 가까이 손전등을 비춰 봐.'); }
      if (!busy && phase === 'desk' && dist(light, M) < 46) { phase = 'close'; app.sfx('glint'); say('가까이 가 보니 아주 작게 빛나고 있었다.', '말랑이를 눌러서 집어 들자!'); }
      if (phase === 'close' || phase === 'desk') glow = Math.min(1, glow + dt * (phase === 'close' ? 1.5 : 0.4));
      if (phase === 'alarm') { alarmT += dt; if (alarmT > 0.45) doorOpen = Math.max(0, doorOpen - dt * 8); }
      shake = Math.max(0, shake - dt * 2.5);
    },
    draw(g, W, H, t) {
      g.fillStyle = '#120e1c'; g.fillRect(0, 0, W, H);
      v = app.fit(stage(app), 400, 400, 4);
      const sv = { ...v, ox: v.ox + Math.sin(t * 70) * shake * 10, oy: v.oy + Math.cos(t * 60) * shake * 6 };
      app.apply(sv);
      const alarm = phase === 'alarm' ? Math.min(1, alarmT * 3) : 0;
      drawWarehouse(g, { t, doorOpen, alarm, mallang: phase !== 'alarm', glow, clock: { h: 11, m: 59, s: 0 } });
      if (phase === 'alarm') {
        drawKardi(g, 200, 398, 1.05, { t, face: 'wow', hold: (gg, x, y) => drawMallang(gg, C.MALLANGS[0], x, y + 6, 11, { glow: 1, t }) });
        if (alarmT > 0.45 && alarmT < 1.6) { text(g, '쾅!', 330, 130 - (alarmT - 0.45) * 20, 40 + (1.6 - alarmT) * 10, '#ffd36b'); }
        text(g, '!!', 252, 282 + Math.sin(t * 9) * 3, 26, '#ff5a5a');
      }
      // 어둠 (손전등 자리만 보인다)
      app.screen();
      if (fog.width !== canvas_w(app) || fog.height !== canvas_h(app)) { fog.width = canvas_w(app); fog.height = canvas_h(app); }
      fg.setTransform(app.dpr, 0, 0, app.dpr, 0, 0); fg.globalCompositeOperation = 'source-over'; fg.clearRect(0, 0, W, H);
      const red = phase === 'alarm' ? 0.5 + 0.5 * Math.sin(alarmT * 12) : 0;
      fg.fillStyle = phase === 'alarm' ? `rgba(${30 + 90 * red},6,16,0.9)` : 'rgba(6,4,14,0.965)'; fg.fillRect(0, 0, W, H);
      fg.globalCompositeOperation = 'destination-out';
      const lx = sv.ox + light.x * v.k, ly = sv.oy + light.y * v.k, R = 78 * v.k;
      const lg = fg.createRadialGradient(lx, ly, R * 0.25, lx, ly, R); lg.addColorStop(0, 'rgba(0,0,0,1)'); lg.addColorStop(0.65, 'rgba(0,0,0,.85)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
      fg.fillStyle = lg; fg.beginPath(); fg.arc(lx, ly, R, 0, Math.PI * 2); fg.fill();
      if (doorOpen > 0) { const dx = sv.ox + 340 * v.k, dy = sv.oy + 250 * v.k, dR = 110 * v.k; const dg = fg.createRadialGradient(dx, dy, 0, dx, dy, dR); dg.addColorStop(0, `rgba(0,0,0,${0.75 * doorOpen})`); dg.addColorStop(1, 'rgba(0,0,0,0)'); fg.fillStyle = dg; fg.beginPath(); fg.arc(dx, dy, dR, 0, Math.PI * 2); fg.fill(); }
      if (phase === 'alarm') { const kx = sv.ox + 200 * v.k, ky = sv.oy + 340 * v.k, kR = 90 * v.k; const kg = fg.createRadialGradient(kx, ky, 0, kx, ky, kR); kg.addColorStop(0, 'rgba(0,0,0,.8)'); kg.addColorStop(1, 'rgba(0,0,0,0)'); fg.fillStyle = kg; fg.beginPath(); fg.arc(kx, ky, kR, 0, Math.PI * 2); fg.fill(); }
      g.drawImage(fog, 0, 0, W, H);
      // 어둠 속에서도 아주 작게 반짝이는 말랑이
      if (phase !== 'alarm') {
        const mx = sv.ox + M.x * v.k, my = sv.oy + (M.y - 7) * v.k, tw = 0.5 + 0.5 * Math.sin(t * 3.3);
        g.fillStyle = `rgba(190,255,235,${0.35 + tw * 0.5})`; ellipse(g, mx, my, (1.6 + tw * 1.6) * Math.max(1, v.k), (1.6 + tw * 1.6) * Math.max(1, v.k)); g.fill();
        g.strokeStyle = `rgba(220,255,245,${tw * 0.6})`; g.lineWidth = 1; const sl = (4 + tw * 5) * Math.max(1, v.k * 0.8);
        g.beginPath(); g.moveTo(mx - sl, my); g.lineTo(mx + sl, my); g.moveTo(mx, my - sl); g.lineTo(mx, my + sl); g.stroke();
      }
    },
  };
}
const canvas_w = (app) => app.canvas.width, canvas_h = (app) => app.canvas.height;

// ---------------- 4. 기분 ----------------
function feel(app) {
  let v, good = 0, stuffy = 0, goodT = 0, stuffyT = 0, hearts = [], squeeze = 0;
  async function start() {
    goodT = 0.5; stuffyT = 0.45; app.sfx('feelUp');
    if (!(await app.say('하지만 Kardi는 기분이 좋기도 하고 또 한편은 안 좋기도 했다.'))) return;
    if (!(await app.wait(300))) return;
    goodT = 0.95; stuffyT = 0.92; app.sfx('feelDown');
    if (!(await app.say('왜냐하면 온갖 말랑이를 갖고 있어 좋은데, 갇혀서 답답하고 나가고 싶었다.', 'Kardi를 누르면 말랑이를 꾹 눌러 봐.'))) return;
    app.actions([{ label: '나갈 방법을 찾자 ▶', id: 'next', onClick: () => app.go('search') }]);
  }
  return {
    enter() { start(); },
    down(x, y) {
      const p = app.toDesign(v, x, y);
      if (Math.abs(p.x - 200) < 70 && p.y > 150 && p.y < 360) { squeeze = 1; app.sfx('squish'); goodT = Math.min(1, goodT + 0.02); for (let i = 0; i < 3; i++) hearts.push({ x: 200 + (Math.random() < 0.5 ? -1 : 1) * (48 + Math.random() * 30), y: 290, vy: -40 - Math.random() * 30, life: 1.4 }); }
    },
    up() { if (squeeze > 0.5) app.sfx('pop'); },
    update(dt) {
      good += (goodT - good) * Math.min(1, dt * 2.5); stuffy += (stuffyT - stuffy) * Math.min(1, dt * 2.2); squeeze = Math.max(0, squeeze - dt * 4);
      if (Math.random() < dt * 2.5) hearts.push({ x: 200 + (Math.random() < 0.5 ? -1 : 1) * (48 + Math.random() * 30), y: 290, vy: -30 - Math.random() * 20, life: 1.6 });
      for (const h of hearts) { h.y += h.vy * dt; h.life -= dt; } hearts = hearts.filter((h) => h.life > 0);
    },
    draw(g, W, H, t) {
      g.fillStyle = '#1a1424'; g.fillRect(0, 0, W, H);
      v = app.fit(stage(app), 400, 380); app.apply(v);
      drawWarehouse(g, { t, doorOpen: 0, alarm: 0.3, mallang: false, clock: { h: 11, m: 59, s: 0 } });
      app.screen(); g.fillStyle = `rgba(20,8,24,${0.66 + 0.06 * Math.sin(t * 3)})`; g.fillRect(0, 0, W, H); app.apply(v);
      g.fillStyle = 'rgba(255,240,200,.08)'; ellipse(g, 200, 330, 150, 40); g.fill();
      const happy = Math.sin(t * 3.4) > 0;
      drawKardi(g, 200, 360, 1.45, { t, face: squeeze > 0.3 ? 'squeeze' : happy ? 'grin' : 'sad', hold: (gg, x, y) => drawMallang(gg, C.MALLANGS[0], x, y + 8, 12, { glow: 0.9, t, sx: 1 + squeeze * 0.3, sy: 1 - squeeze * 0.3, face: squeeze > 0.3 ? 'squeeze' : 'happy' }) });
      // 답답한 구름
      if (!happy) { g.strokeStyle = 'rgba(200,200,230,.8)'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 4; const px = 236 + i * 2.4, py = 160 + Math.sin(a + t * 6) * 5 - i * 0.4; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); }
      for (const h of hearts) { g.globalAlpha = Math.min(1, h.life); text(g, '♥', h.x, h.y, 18, '#ff7f98'); } g.globalAlpha = 1;
      // 게이지 두 개
      const gauge = (x, val, col, label, icon) => {
        g.fillStyle = 'rgba(255,255,255,.14)'; rr(g, x - 16, 120, 32, 200, 16); g.fill();
        g.fillStyle = col; const h = 192 * val; rr(g, x - 12, 316 - h, 24, h, 12); g.fill();
        g.fillStyle = 'rgba(255,255,255,.35)'; rr(g, x - 8, 316 - h + 4, 6, Math.max(0, h - 8), 3); g.fill();
        text(g, icon, x, 98, 26, col); text(g, label, x, 340, 15, '#ffffff');
        text(g, `${Math.round(val * 100)}`, x, 360, 13, '#cfc8f0', 'center', 800);
      };
      gauge(48, good, '#ff7f98', '기분 좋음', '♥');
      gauge(352, stuffy, '#9aa6c8', '답답함', '☁');
    },
  };
}

// ---------------- 5. 나갈 방법 찾기 ----------------
const DUDS = {
  bigbox: '꽝! 빈 과자 봉지만 있다.', smallbox: '꽝! 양말 한 짝이 나왔다.', shelftop: '꽝! 먼지만 풀풀...', shelflow: '꽝! 거미가 손을 흔들었다.',
  drawer: '꽝! 도둑의 낙서: "말랑이는 내 거"', bucket: '꽝! 물 한 방울도 없다.', blanket: '꽝! 따뜻하기만 하다.',
};
function search(app) {
  let v, pops = [], shake = null, tray, done = false, quest = null;
  const tok = app.token, s = app.save;
  function drawTray() {
    tray.innerHTML = '';
    for (const k of C.ITEMS) app.el('div', s.found[k] ? 'on' : '', `<img alt="" src="${iconURL(k, 80)}"><span>${s.found[k] ? ITEM_NAMES[k] : '?'}</span>`, tray);
  }
  async function finish() {
    done = true; app.hint('');
    if (!(await app.say('그리고 나갈 방법을 찾던 도중에 X키캡, 왁스, 왁뿌볼을 찾았다.'))) return;
    app.actions([{ label: '다음 ▶', id: 'next', onClick: showQuest }]);
  }
  async function showQuest() {
    if (!app.alive(tok)) return;
    app.sfx('quest'); app.clearToasts();
    quest = app.el('div', '', '', app.layer);
    quest.style.cssText = 'position:absolute;left:0;right:0;top:0;display:grid;place-items:center;padding:16px;pointer-events:none';
    const fitQuest = () => { quest.style.bottom = `${Math.max(0, app.H - app.capTop() + 8)}px`; };
    app.el('div', 'quest', '<div class="qh">! 퀘스트</div><h2><b>10000</b>번 만져야<br>나갈 수 있다</h2><p>말랑이, X키캡, 왁스, 왁뿌볼을 만지자.</p>', quest);
    fitQuest();
    if (!(await app.say('그리고 무슨 퀘스트가 나왔다. 10000번 만져야 나갈 수 있다고 나온다.'))) return;
    fitQuest();
    app.actions([{ label: '퀘스트 받기 ▶', id: 'next', onClick: () => app.go('touch') }]);
  }
  function tap(id) {
    if (done) return;
    const r = C.searchSpot(s, id), rect = SPOT_RECTS[id], px = rect.x + rect.w / 2, py = rect.y + 6;
    shake = { id, k: 1 };
    if (r.door) { app.sfx('locked'); pops.push({ x: 340, y: 140, text: '문이 꽉 닫혀 있다! 안 열린다.', life: 2 }); return; }
    if (r.already) { app.sfx('ui'); pops.push({ x: px, y: py, text: '여기는 벌써 뒤졌다.', life: 1.4 }); return; }
    app.sfx('rummage');
    if (r.item) {
      setTimeout(() => app.sfx('found'), 150);
      pops.push({ x: px, y: py, text: `${josa(ITEM_NAMES[r.item], '을', '를')} 찾았다!`, item: r.item, life: 2.4 });
      app.toast(`<b>${josa(ITEM_NAMES[r.item], '을', '를')} 찾았다!</b>${rect.name}에서 나왔다.`, iconURL(r.item, 104), 2400);
    } else { setTimeout(() => app.sfx('dud'), 120); pops.push({ x: px, y: py, text: DUDS[id], life: 2 }); }
    drawTray(); app.persist();
    if (C.allFound(s)) setTimeout(() => { if (app.alive(tok)) finish(); }, 900);
  }
  return {
    async enter() {
      tray = app.el('div', 'tray', '', app.layer); drawTray();
      if (C.allFound(s)) { finish(); return; }
      await app.say('그리고 나갈 방법을 찾던 도중에...', '상자, 선반, 서랍, 양동이, 담요를 눌러서 뒤져 보자!');
    },
    // 시험용: 뒤질 곳이 화면 어디에 있는지
    where(id) { const r = SPOT_RECTS[id]; return { x: v.ox + (r.x + r.w / 2) * v.k, y: v.oy + (r.y + r.h / 2) * v.k }; },
    down(x, y) {
      const p = app.toDesign(v, x, y);
      const hit = Object.entries(SPOT_RECTS).find(([, r]) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
      if (hit) tap(hit[0]);
    },
    update(dt) {
      for (const p of pops) p.life -= dt; pops = pops.filter((p) => p.life > 0);
      if (shake) { shake.k -= dt * 3; if (shake.k <= 0) shake = null; }
    },
    draw(g, W, H, t) {
      g.fillStyle = '#1a1424'; g.fillRect(0, 0, W, H);
      v = app.fit(stage(app, 84), 400, 400, 4); app.apply(v);
      drawWarehouse(g, { t, doorOpen: 0, alarm: 0.15, mallang: false, opened: new Set(s.searched), shake, clock: { h: 11, m: 59, s: 0 } });
      app.screen(); g.fillStyle = `rgba(30,6,20,${0.22 + 0.06 * Math.sin(t * 2.5)})`; g.fillRect(0, 0, W, H); app.apply(v);
      // 아직 안 뒤진 곳 표시
      if (!done) for (const [id, r] of Object.entries(SPOT_RECTS)) {
        if (id === 'door' || s.searched.includes(id)) continue;
        const a = 0.55 + 0.35 * Math.sin(t * 4 + r.x);
        g.fillStyle = `rgba(255,211,107,${a})`; ellipse(g, r.x + r.w / 2, r.y + r.h / 2, 11, 11); g.fill();
        text(g, '?', r.x + r.w / 2, r.y + r.h / 2 + 1, 15, '#3b2b00');
      }
      for (const p of pops) {
        const up = (2.4 - p.life) * 12, a = Math.min(1, p.life * 2);
        g.globalAlpha = a;
        if (p.item) {
          const ix = Math.max(60, Math.min(340, p.x)), iy = p.y - 40 - up;
          g.fillStyle = 'rgba(255,240,170,.5)'; ellipse(g, ix, iy, 34, 34); g.fill();
          if (p.item === 'xkey') drawKeycap(g, ix, iy, 40); else if (p.item === 'wax') drawWaxTin(g, ix, iy, 20, { color: WAX_COLORS[0], seed: 2 }); else drawWaxBall(g, ix, iy, 20, { color: BALL_COLORS[0] });
          bubble(g, p.text, ix, iy + 40, 14, '#e0452b');
        } else {
          g.font = font(13); const w = g.measureText(p.text).width + 22;
          bubble(g, p.text, Math.max(w / 2 + 4, Math.min(396 - w / 2, p.x)), p.y - 14 - up, 13);
        }
        g.globalAlpha = 1;
      }
    },
  };
}

// ---------------- 엔딩 ----------------
function end(app) {
  let v, T = 0, card = null, doorOpen = 0, dinged = false, opened = false;
  const tok = app.token, s = app.save, owned = C.ownedMallangs(s);
  async function start() {
    if (!(await app.say('10000번! 시계가 12시가 되었다. 땡!'))) return;
    if (!(await app.wait(900))) return;
    if (!(await app.say('나가는 문이 열렸다! Kardi는 말랑이를 꼭 안고 창고를 나왔다.'))) return;
    while (T < 6.4) { if (!(await app.wait(100))) return; }
    showCard();
  }
  function showCard() {
    if (card) return;
    app.hideCap();
    card = app.el('div', 'endcard', '', app.layer);
    app.el('h2', '', '탈출 성공!', card);
    app.el('dl', '', `<dt>갇혀 있던 시간</dt><dd>${C.formatTime(s.escapedMs ?? s.playMs)}</dd><dt>모은 말랑이</dt><dd>${owned.length} / ${C.MALLANGS.length}</dd><dt>진짜로 만진 횟수</dt><dd>${s.escapedTouches ?? s.touches}번</dd><dt>깬 왁스</dt><dd>${s.toys.waxDone}개</dd><dt>부순 왁뿌볼</dt><dd>${s.toys.ballDone}개</dd>`, card);
    const mini = app.el('div', 'mini', '', card);
    for (const m of C.MALLANGS) app.el('img', '', undefined, mini).src = iconURL((owned.includes(m) ? 'mallang:' : 'lock:') + m.id, 68);
    const row = app.el('div', 'row', '', card);
    app.button('계속 만지기', () => app.go('touch'), 'btn mint', row).dataset.act = 'free';
    app.button('처음부터', () => app.confirm('정말 처음부터 할까?', '탈출 기록과 모은 말랑이가 모두 사라져.', '처음부터', () => app.restart()), 'btn sub', row).dataset.act = 'new';
  }
  return {
    enter() { start(); },
    down() { if (!card && !app.cap.typing && T > 6.4) showCard(); },
    update(dt) {
      T += dt;
      if (T > 1.2 && !dinged) { dinged = true; app.sfx('ding'); }
      if (T > 2.6 && !opened) { opened = true; app.sfx('door'); setTimeout(() => app.alive(tok) && app.sfx('cheer'), 700); }
      if (T > 2.6) doorOpen = Math.min(1, doorOpen + dt * 0.9);
    },
    draw(g, W, H, t) {
      g.fillStyle = '#1a1424'; g.fillRect(0, 0, W, H);
      const bottom = card ? card.getBoundingClientRect().top - 4 : app.capTop() - 4;
      v = app.fit({ x: 0, y: 54, w: W, h: Math.max(120, bottom - 54) }, 400, 400, 4); app.apply(v);
      const sweep = Math.min(1, T / 1.2);
      drawWarehouse(g, { t, doorOpen, alarm: 0, mallang: false, opened: new Set(C.SPOTS), clock: sweep < 1 ? { h: 11, m: 59, s: 59 } : { h: 12, m: 0, s: 0 }, clockFrac: sweep < 1 ? sweep : 0 });
      if (doorOpen > 0) { app.screen(); g.fillStyle = `rgba(255,240,190,${0.12 * doorOpen})`; g.fillRect(0, 0, W, H); app.apply(v); }
      if (T > 1.2 && T < 3) text(g, '땡!', 214 + 34, 46 - (T - 1.2) * 10, 22 + Math.sin(T * 20) * 2, '#ffd36b');
      // Kardi 가 말랑이를 안고 나간다
      const k = ease((T - 3.2) / 2.4), kx = lerp(200, 345, k), ky = lerp(372, 298, k), ks = lerp(1.05, 0.62, k);
      g.save(); g.globalAlpha = 1 - ease((T - 5.3) / 0.8);
      drawKardi(g, kx, ky, ks, {
        t, run: k > 0 && k < 1 ? T * 12 : null, face: 'grin',
        hold: (gg, x, y) => { owned.slice(0, 6).forEach((m, i) => drawMallang(gg, m, x + ((i % 3) - 1) * 14, y + 6 - Math.floor(i / 3) * 14, 8, { t, shadow: false })); },
      });
      g.restore();
    },
  };
}

export const STORY = { title, flyer, run, dark, feel, search, end };
