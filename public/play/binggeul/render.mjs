// 빙글이: 비 오는 날의 결투, 화면 그리기. 상태 g 를 읽기만 하고, 효과(물방울, 별, 숫자)는 여기서만 기억한다.
// 시간은 g.t(로직 시간) + 보간 alpha 를 쓴다. 그래서 같은 상태면 늘 같은 그림이 나온다.
import * as C from './core.mjs';
import * as A from './art.mjs';
import * as L from './lines.mjs';

const { W, H, ARENA, HOME, UI } = C;
const { INK, COLOR, font, label, roundRect } = A;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const back = t => { t = clamp(t, 0, 1); const s = 1.7; return 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2; };
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
let reduced = false;
const TOP_SCALE = .9;   // 팽이를 탄 빙글이는 조금 작게 (위 상태판에 가리지 않게)
export function setReducedMotion(value) { reduced = !!value; }

// ---------- 효과 기억 ----------
const fx = { parts: [], pops: [], wakes: [], bolts: [], wipe: null, pick: null, banner: null, lastWake: 0, mood: { sun: 0, storm: 0, rainbow: 0, rain: 1 }, shake: 0 };
let now = 0;
const part = p => fx.parts.push({ born: now, gy: 0, size: 4, kind: 'dot', ...p });
const pop = (text, x, y, color = '#fff', size = 22, life = .9) => fx.pops.push({ text, x, y, color, size, life, born: now });
function burst(x, y, n, { speed = 120, color = '#9fd6ff', kind = 'drop', life = .6, gy = 260, size = 4, up = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = hash(now * 13 + i * 7.3 + x) * TAU, s = speed * (.4 + hash(i * 3.1 + y) * .8);
    part({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - up, gy, life: life * (.7 + hash(i + x) * .6), color, kind, size: size * (.7 + hash(i * 1.7) * .6) });
  }
}
export function event(e, g) {
  now = g.t;
  switch (e.type) {
    case 'hit': burst(e.x, e.y, 16, { speed: 170, up: 60 }); burst(e.x, e.y, 6, { kind: 'star', color: '#ffe066', speed: 120, gy: 0, size: 6 }); pop(`-${e.dmg}`, e.x, e.y - 24, '#ff6b6b', 26); fx.shake = .3; break;
    case 'graze': burst(e.x, e.y, 5, { kind: 'star', color: '#fff27a', speed: 90, gy: 0, size: 4, life: .45 }); pop('아슬!', e.x + 18, e.y - 22, '#ffe24d', 18, .7); break;
    case 'heal': burst(e.x, e.y, e.small ? 7 : 14, { kind: e.shield ? 'star' : 'plus', color: '#7ef0a0', speed: 70, gy: -40, size: 5, life: .9 }); if (e.amount) pop(`+${e.amount}`, e.x, e.y - 26, '#5fe08f', e.small ? 18 : 26); if (e.shield) pop('보호막!', e.x, e.y - 52, '#bfe8ff', 20); break;
    case 'shield': burst(e.x, e.y, 14, { kind: 'star', color: '#bfe8ff', speed: 150, gy: 0, size: 5 }); pop('막았다!', e.x, e.y - 26, '#bfe8ff', 22); break;
    case 'splash': burst(e.x, e.y, 12, { speed: 150, up: 90, gy: 420 }); part({ x: e.x, y: e.y, kind: 'ring', life: .5, size: 40, color: '#e8f6ff' }); break;
    case 'land': burst(e.x, e.y, 14, { speed: 170, up: 120, gy: 460, size: 5 }); part({ x: e.x, y: e.y, kind: 'ring', life: .55, size: 52, color: '#ffffff' }); fx.shake = Math.max(fx.shake, .12); break;
    case 'stomp': part({ x: e.x, y: e.y, kind: 'ring', life: .45, size: 70, color: '#fff6c9' }); fx.shake = Math.max(fx.shake, .22); break;
    case 'bonk': burst(e.x, e.y, 8, { kind: 'star', color: '#ffd24d', speed: 160, gy: 0, size: 6, life: .4 }); burst(e.x, e.y, 10, { speed: 140, up: 80 }); fx.shake = Math.max(fx.shake, .16); break;
    case 'zap': fx.bolts.push({ x: e.x, y: e.y, born: now, seed: hash(e.x + now) * 100 }); burst(e.x, e.y, 6, { kind: 'star', color: '#fff7a8', speed: 130, gy: 0, size: 5, life: .35 }); break;
    case 'shot': {
      const from = e.from, good = e.judge !== 'miss';
      for (let i = 0; i < 10; i++) part({ kind: 'stream', x: from.x, y: from.y - 10, tx: e.x + (good ? 0 : (hash(i + now) - .5) * 160), ty: e.y + (good ? 0 : -60), delay: i * .018, life: .32, size: 6 - i * .3, color: '#8fd3ff' });
      if (good) { burst(e.x, e.y, 14, { speed: 160, up: 60, size: 5, color: '#bfe6ff' }); pop(`-${e.dmg % 1 ? e.dmg.toFixed(1) : e.dmg}`, e.x + 46, e.y - 10, '#ffb347', 24); }
      const tone = { perfect: '#ffe24d', great: '#7fe0ff', good: '#c9f0c0', miss: '#d0d6de' }[e.judge];
      pop(L.JUDGE_NAME[e.judge], e.x, e.y - 52, tone, e.judge === 'perfect' ? 34 : 26, 1);
      break;
    }
    case 'play': for (let i = 0; i < 9; i++) part({ kind: i % 3 ? 'heart' : 'note', x: e.x + (hash(i + now) - .5) * 80, y: e.y, vx: (hash(i * 2 + now) - .5) * 60, vy: -70 - hash(i) * 50, life: 1.3, size: 8, color: i % 2 ? COLOR.pink : COLOR.gold }); pop(`+${e.gain} 웃음`, e.x + 70, e.y - 10, '#ff8fb6', 26, 1.2); break;
    case 'clear': for (const [x, y] of e.points) part({ x, y, kind: 'ring', life: .35, size: 14, color: '#e8f6ff' }); break;
    case 'wipe': fx.wipe = { born: now }; break;
    case 'card': fx.pick = { index: e.index, born: now }; break;
    case 'attack': fx.banner = { name: L.ATTACKS[e.name].name, born: now }; break;
    case 'turn': fx.pick = null; break;
    default:
  }
}

// ---------- 그리기 ----------
export function draw(ctx, g, alpha = 1) {
  now = g.t + (g.paused ? 0 : alpha * C.STEP);
  const k = clamp(alpha, 0, 1);
  updateMood(g);
  ctx.save();
  const shake = Math.max(g.shake, fx.shake) * (reduced ? .25 : 1);
  fx.shake = Math.max(0, fx.shake - 1 / 60);
  if (shake > 0) ctx.translate(Math.sin(now * 93) * shake * 18, Math.cos(now * 71) * shake * 14);
  const view = viewOf(g);
  drawWorld(ctx, g, k, view);
  ctx.restore();
  drawFlash(ctx, g);
  drawUI(ctx, g, k, view);
  drawWipe(ctx);
  if (g.paused) drawPause(ctx);
}
// 지금 무슨 장면인지: 타이틀, 결말, 보통 전투
function viewOf(g) {
  if (g.mode === 'title') return 'title';
  if (g.result && (g.mode === 'cine' || g.mode === 'talk' || g.mode === 'ending')) return 'end-' + g.result.kind;
  return 'battle';
}
function updateMood(g) {
  const m = fx.mood, end = g.result?.kind;
  const target = { sun: end === 'win' ? .75 : end === 'friend' ? 1 : 0, rainbow: end === 'friend' ? 1 : 0, storm: !end && g.mode !== 'title' && g.act === 2 ? 1 : 0, rain: end === 'friend' ? 0 : end === 'win' ? .2 : g.act === 2 && g.mode !== 'title' ? 1.45 : 1 };
  const speed = g.result && g.mode === 'cine' ? .02 : .05;
  for (const key in target) m[key] += (target[key] - m[key]) * (reduced ? 1 : speed);
}
function mix(a, b, t) {
  const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * clamp(t, 0, 1)).toString(16).padStart(2, '0')).join('');
}

// ---------- 세계: 하늘, 놀이터, 웅덩이, 캐릭터 ----------
function drawWorld(ctx, g, k, view) {
  const m = fx.mood;
  drawSky(ctx, m);
  drawPlayground(ctx, m);
  drawGround(ctx, m);
  drawPuddle(ctx, g, k, view);
  if (view === 'battle') {
    drawHazardsUnder(ctx, g, k);
    drawCast(ctx, g, k);
    drawHazardsOver(ctx, g, k);
  } else if (view === 'title') drawTitleCast(ctx);
  else drawEndingCast(ctx, g, view === 'end-win' ? 'win' : 'friend');
  drawParticles(ctx);
  drawRain(ctx, m.rain);
}
function cloud(ctx, x, y, s, fill, shade) {
  ctx.fillStyle = shade;
  for (const [dx, dy, r] of [[-38, 8, 22], [-10, 10, 28], [22, 9, 24], [44, 12, 16]]) { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s + 5 * s, r * s, 0, TAU); ctx.fill(); }
  ctx.fillStyle = fill;
  for (const [dx, dy, r] of [[-38, 8, 20], [-14, -6, 26], [16, -12, 30], [42, 6, 18], [4, 8, 24]]) { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU); ctx.fill(); }
}
function drawSky(ctx, m) {
  const top = mix(mix('#7895b6', '#86c2ef', m.sun), '#56688a', m.storm * .9), bottom = mix(mix('#c6d5e2', '#fde9c4', m.sun * .85), '#97a7bb', m.storm * .8);
  const sky = ctx.createLinearGradient(0, 0, 0, 260); sky.addColorStop(0, top); sky.addColorStop(1, bottom);
  ctx.fillStyle = sky; ctx.fillRect(-30, -30, W + 60, 300);
  if (m.sun > .02) {
    ctx.save(); ctx.globalAlpha = m.sun;
    const glow = ctx.createRadialGradient(560, 96, 10, 560, 96, 170); glow.addColorStop(0, 'rgba(255,240,170,.9)'); glow.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = glow; ctx.fillRect(380, -80, 360, 340);
    ctx.translate(560, 96); ctx.rotate(now * .15);
    ctx.fillStyle = 'rgba(255,226,120,.55)';
    for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); ctx.beginPath(); ctx.moveTo(-6, -50); ctx.lineTo(0, -78); ctx.lineTo(6, -50); ctx.fill(); }
    ctx.beginPath(); ctx.arc(0, 0, 38, 0, TAU); ctx.fillStyle = '#ffe07a'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#f2a93b'; ctx.stroke();
    ctx.restore();
  }
  if (m.rainbow > .02) {
    ctx.save(); ctx.globalAlpha = m.rainbow * .7; ctx.lineWidth = 13;
    ['#ff6b6b', '#ffa94d', '#ffe066', '#8ce99a', '#74c0fc', '#9775fa'].forEach((c, i) => { ctx.beginPath(); ctx.arc(360, 330, 300 - i * 12, Math.PI * 1.06, Math.PI * 1.94); ctx.strokeStyle = c; ctx.stroke(); });
    ctx.restore();
  }
  const fill = mix(mix('#eef3f8', '#ffffff', m.sun), '#8b9bb1', m.storm * .7), shade = mix(mix('#c5d2df', '#f2e4cf', m.sun), '#6c7c93', m.storm * .7);
  ctx.save(); ctx.globalAlpha = 1 - m.sun * .35;
  for (let i = 0; i < 7; i++) {
    const speed = 5 + (i % 3) * 4 + m.storm * 8, x = ((i * 191 + now * speed) % 1000) - 140, y = 34 + (i % 3) * 36 + Math.sin(i * 2.1) * 8;
    cloud(ctx, x, y, .75 + (i % 3) * .22, fill, shade);
  }
  ctx.restore();
}
// 놀이터 실루엣: 먼 아파트, 나무, 그네, 미끄럼틀, 시소, 정글짐. 안개 색이 섞여 멀어 보인다.
function drawPlayground(ctx, m) {
  const sway = (amp, ph) => reduced ? 0 : Math.sin(now * .13 + ph) * amp;
  // 아파트
  ctx.save(); ctx.translate(sway(3, 0), 0);
  const city = mix('#a3b4c8', '#7f90a6', m.storm);
  [[-10, 70, 96], [70, 54, 120], [128, 62, 84], [212, 50, 108], [470, 58, 112], [536, 70, 90], [612, 52, 124], [670, 70, 98]].forEach(([x, w, h], i) => {
    ctx.fillStyle = city; ctx.fillRect(x, 238 - h, w, h);
    ctx.fillStyle = m.storm > .5 ? 'rgba(255,220,130,.55)' : 'rgba(255,235,170,.35)';
    for (let wy = 238 - h + 10; wy < 226; wy += 14) for (let wx = x + 8; wx < x + w - 8; wx += 13) if (hash(wx * 3 + wy + i) > .55) ctx.fillRect(wx, wy, 6, 6);
  });
  ctx.restore();
  // 나무
  ctx.save(); ctx.translate(sway(6, 1), 0);
  const tree = mix('#86b59c', '#6c8f82', m.storm);
  for (let i = 0; i < 9; i++) {
    const x = i * 84 + 20, wob = Math.sin(now * 1.1 + i) * 2;
    ctx.fillStyle = mix('#8a7058', '#6d5a49', m.storm); ctx.fillRect(x - 4, 214, 8, 30);
    ctx.fillStyle = tree;
    ctx.beginPath(); ctx.arc(x + wob, 200, 26 + (i % 3) * 5, 0, TAU); ctx.arc(x - 18 + wob, 214, 18, 0, TAU); ctx.arc(x + 20 + wob, 212, 19, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // 놀이 기구: 색이 살짝 보이게, 안개를 35% 섞는다
  const c = hex => mix(mix(hex, '#b9c7d6', .36), '#7d8ca2', m.storm * .35);
  ctx.save(); ctx.translate(sway(9, 2), 0); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // 그네 (왼쪽)
  ctx.strokeStyle = c('#e4685a'); ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(40, 252); ctx.lineTo(62, 170); ctx.lineTo(84, 252); ctx.moveTo(176, 252); ctx.lineTo(198, 170); ctx.lineTo(220, 252); ctx.moveTo(58, 172); ctx.lineTo(202, 172); ctx.stroke();
  [[100, 0], [150, 1.3]].forEach(([sx, ph]) => {
    const a = Math.sin(now * 1.7 + ph) * .42, ex = sx + Math.sin(a) * 58, ey = 172 + Math.cos(a) * 58;
    ctx.strokeStyle = c('#6b7a8c'); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(sx - 10, 172); ctx.lineTo(ex - 10, ey); ctx.moveTo(sx + 10, 172); ctx.lineTo(ex + 10, ey); ctx.stroke();
    ctx.fillStyle = c('#ffcd38'); roundRect(ctx, ex - 14, ey - 3, 28, 7, 3); ctx.fill();
  });
  // 시소
  const tilt = Math.sin(now * 1.2) * .22;
  ctx.fillStyle = c('#6b7a8c'); ctx.beginPath(); ctx.moveTo(262, 252); ctx.lineTo(272, 232); ctx.lineTo(282, 252); ctx.fill();
  ctx.save(); ctx.translate(272, 232); ctx.rotate(tilt); ctx.fillStyle = c('#35b4a6'); roundRect(ctx, -46, -4, 92, 8, 4); ctx.fill(); ctx.fillStyle = c('#ef4b5a'); ctx.fillRect(-44, -12, 6, 8); ctx.fillRect(38, -12, 6, 8); ctx.restore();
  // 미끄럼틀 (오른쪽)
  ctx.strokeStyle = c('#6b7a8c'); ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(560, 252); ctx.lineTo(560, 168); ctx.moveTo(588, 252); ctx.lineTo(588, 168); ctx.stroke();
  ctx.lineWidth = 3; for (let y = 180; y < 250; y += 14) { ctx.beginPath(); ctx.moveTo(560, y); ctx.lineTo(588, y); ctx.stroke(); }
  ctx.fillStyle = c('#ef4b5a'); ctx.beginPath(); ctx.moveTo(552, 168); ctx.lineTo(574, 146); ctx.lineTo(596, 168); ctx.closePath(); ctx.fill();
  ctx.fillStyle = c('#ffcd38'); ctx.beginPath(); ctx.moveTo(588, 166); ctx.quadraticCurveTo(630, 176, 660, 246); ctx.lineTo(678, 246); ctx.quadraticCurveTo(646, 168, 588, 152); ctx.closePath(); ctx.fill();
  // 정글짐 반구 (오른쪽 앞)
  ctx.strokeStyle = c('#4a90d9'); ctx.lineWidth = 3.5;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(470, 252, 46 - i * 2, 48 - i * 12, 0, Math.PI, TAU); ctx.stroke(); }
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(470, 252, Math.abs(i) * 15 + 2, 48, 0, Math.PI, TAU); ctx.stroke(); }
  ctx.restore();
}
function drawGround(ctx, m) {
  const g = ctx.createLinearGradient(0, 240, 0, H);
  g.addColorStop(0, mix(mix('#9acf98', '#b5e39a', m.sun * .6), '#6f9a7b', m.storm * .7));
  g.addColorStop(1, mix(mix('#5d9c74', '#6fb47a', m.sun * .5), '#3f6b58', m.storm * .7));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-30, 250);
  for (let x = -30; x <= W + 30; x += 30) ctx.quadraticCurveTo(x + 15, 242 + Math.sin(x * .05) * 3, x + 30, 248);
  ctx.lineTo(W + 30, H + 30); ctx.lineTo(-30, H + 30); ctx.closePath(); ctx.fill();
  // 풀잎, 꽃, 땅에 떨어지는 빗방울
  ctx.strokeStyle = 'rgba(40,90,60,.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    const x = hash(i) * W, y = 262 + hash(i + 50) * 440;
    if (Math.hypot(x - ARENA.x, y - ARENA.y) < ARENA.r + 26) continue;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y - 7); ctx.moveTo(x + 3, y); ctx.lineTo(x + 5, y - 8); ctx.stroke();
    if (i % 4 === 0) { ctx.fillStyle = i % 8 ? '#fff6a8' : '#ffffff'; ctx.beginPath(); ctx.arc(x + 8, y - 4, 3, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.arc(x + 8, y - 4, 1.2, 0, TAU); ctx.fill(); }
  }
  if (m.rain > .05) {
    ctx.strokeStyle = 'rgba(230,245,255,.55)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 16; i++) {
      const p = (now * 1.6 + hash(i * 9)) % 1, cyc = Math.floor(now * 1.6 + hash(i * 9));
      const x = hash(i * 31 + cyc) * W, y = 256 + hash(i * 17 + cyc * 3) * 450;
      if (Math.hypot(x - ARENA.x, y - ARENA.y) < ARENA.r + 12 || p > .4) continue;
      ctx.globalAlpha = (1 - p / .4) * m.rain; ctx.beginPath(); ctx.ellipse(x, y, 3 + p * 22, 1.5 + p * 7, 0, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}
function drawPuddle(ctx, g, k, view) {
  const { x, y, r } = ARENA, m = fx.mood;
  ctx.fillStyle = 'rgba(40,80,60,.28)'; ctx.beginPath(); ctx.ellipse(x + 6, y + 10, r + 20, r + 16, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = mix('#8a7a63', '#6a5d4c', m.storm); ctx.beginPath(); ctx.arc(x, y, r + 9, 0, TAU); ctx.fill();
  const water = ctx.createRadialGradient(x - 50, y - 70, 20, x, y, r);
  water.addColorStop(0, mix('#a6d2f2', '#c9ecff', m.sun)); water.addColorStop(.55, mix('#6c9fcd', '#7fbbe6', m.sun)); water.addColorStop(1, mix('#41709f', '#4d86bb', m.sun));
  ctx.fillStyle = water; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  // 하늘과 구름이 비친다
  ctx.globalAlpha = .28;
  for (let i = 0; i < 3; i++) cloud(ctx, ((i * 260 - now * 7) % 600 + 600) % 600 + 80, y - 110 + i * 30, .7, '#ffffff', '#dceaf6');
  ctx.globalAlpha = 1;
  if (m.rainbow > .05) { ctx.globalAlpha = m.rainbow * .35; ctx.lineWidth = 9; ['#ff6b6b', '#ffe066', '#8ce99a', '#74c0fc'].forEach((c, i) => { ctx.beginPath(); ctx.arc(x, y - 300, 330 + i * 9, .35 * Math.PI, .65 * Math.PI); ctx.strokeStyle = c; ctx.stroke(); }); ctx.globalAlpha = 1; }
  // 웅덩이 건너편 빙글이가 비친다 (거꾸로)
  if (view === 'battle') {
    const b = g.boss, bx = lerp(b.px, b.x, k), by = lerp(b.py, b.y, k), bz = lerp(b.pz, b.z, k);
    if (by < y - r + 8) {
      // 웅덩이 위쪽에만 흐리게 (아래쪽까지 내려오면 위험물처럼 보인다)
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, y - 56); ctx.clip();
      ctx.globalAlpha = .14; ctx.translate(bx, by * 2 - (y - r) + 34 + bz); ctx.scale(1, -1);
      A.drawBinggeul(ctx, 0, 0, { ...bossLook(g, b), umb: false, arm: null });
      ctx.restore(); ctx.restore();
    }
  }
  // 물결 무늬
  ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) { const yy = y - 120 + i * 58, off = Math.sin(now * .8 + i) * 18; ctx.beginPath(); ctx.moveTo(x - 150 + off, yy); ctx.bezierCurveTo(x - 60 + off, yy - 8, x + 40 + off, yy + 8, x + 140 + off, yy); ctx.stroke(); }
  // 빗방울이 떨어져 생기는 동그라미
  if (m.rain > .05) {
    for (let i = 0; i < 20; i++) {
      const cyc = Math.floor(now * .95 + hash(i)), p = (now * .95 + hash(i)) % 1;
      const a = hash(i * 13 + cyc) * TAU, rr = Math.sqrt(hash(i * 7 + cyc * 5)) * (r - 12);
      ctx.globalAlpha = (1 - p) * .55 * Math.min(1, m.rain); ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 2 + p * 16, 1.5 + p * 11, 0, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // 배동이가 지나간 자리의 잔물결
  fx.wakes = fx.wakes.filter(w => now - w.born < 1.1);
  for (const w of fx.wakes) {
    const p = (now - w.born) / 1.1;
    ctx.globalAlpha = (1 - p) * .6; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 - p;
    ctx.beginPath(); ctx.ellipse(w.x, w.y + 6, 8 + p * 26, 4 + p * 12, 0, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // 테두리 빛
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(x, y, r - 3, Math.PI * .95, Math.PI * 1.65); ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(30,60,90,.35)'; ctx.beginPath(); ctx.arc(x, y, r - 2, Math.PI * .05, Math.PI * .75); ctx.stroke();
}
function drawRain(ctx, amount) {
  if (amount < .03) return;
  const n = Math.round(80 * amount);
  ctx.strokeStyle = 'rgba(235,245,255,.55)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const speed = 560 + hash(i * 3) * 260, y = ((now * speed + hash(i * 5) * (H + 80)) % (H + 80)) - 40;
    const x = ((hash(i * 7) * (W + 200) - y * .28) % (W + 200) + W + 200) % (W + 200) - 100;
    ctx.moveTo(x, y); ctx.lineTo(x + 5, y + 17);
  }
  ctx.stroke();
}

// ---------- 캐릭터 ----------
function bossLook(g, b) {
  const blink = (now % 3.6) < .12 && b.face !== 'laugh' && b.face !== 'dizzy';
  return { t: now, face: b.face, spin: b.spin, squash: b.squash, umb: b.umb, arm: b.arm, top: b.top, topSpin: b.topSpin, blink, scale: b.top ? TOP_SCALE : 1 };
}
function drawCast(ctx, g, k) {
  const b = g.boss, boat = g.boat;
  const bx = lerp(b.px, b.x, k), by = lerp(b.py, b.y, k), bz = lerp(b.pz, b.z, k);
  const tx = lerp(boat.px, boat.x, k), ty = lerp(boat.py, boat.y, k);
  if (boat.moving && g.mode === 'dodge' && now - fx.lastWake > .07) { fx.wakes.push({ x: tx, y: ty, born: now }); fx.lastWake = now; }
  const bossFirst = by < ty;
  const drawBoss = () => {
    // 그림자: 웅덩이 안에서는 닿으면 아픈 자리
    const inside = Math.hypot(bx - ARENA.x, by - ARENA.y) < ARENA.r;
    ctx.fillStyle = inside ? 'rgba(30,50,90,.32)' : 'rgba(30,60,40,.25)';
    ctx.beginPath(); ctx.ellipse(bx, by + 2, 32 - Math.min(bz, 120) * .1, 10 - Math.min(bz, 120) * .03, 0, 0, TAU); ctx.fill();
    if (inside && b.harm) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(bx, by, b.hr, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    A.drawBinggeul(ctx, bx, by - bz, bossLook(g, b));
    if (b.face === 'dizzy') dizzyStars(ctx, bx, by - bz - (b.top ? (A.TOP_H + 106) * TOP_SCALE : 106));
  };
  const drawBoatNow = () => {
    let visible = true;
    if (g.mode === 'sink') { drawSinking(ctx, g, tx, ty); return; }
    if (boat.inv > 0 && g.mode === 'dodge') visible = Math.floor(now * 16) % 2 === 0;
    ctx.save(); if (!visible) ctx.globalAlpha = .35;
    const d = C.diff(g);
    A.drawBoat(ctx, tx, ty, { t: now, tilt: clamp(boat.vx / C.SPEED, -1, 1) * .22, shield: g.shield, face: boat.inv > d.inv - .45 && g.mode === 'dodge' ? 'ouch' : (g.mode === 'react' ? 'wow' : 'happy') });
    ctx.restore();
  };
  if (g.mode === 'cine' && g.cine?.kind === 'top') { drawBoatNow(); drawTopCine(ctx, g); return; }
  if (bossFirst) { drawBoss(); drawBoatNow(); } else { drawBoatNow(); drawBoss(); }
}
function dizzyStars(ctx, x, y) {
  for (let i = 0; i < 3; i++) { const a = now * 4 + i * TAU / 3; A.star(ctx, x + Math.cos(a) * 26, y + Math.sin(a) * 7, 7, 3, 5, a); ctx.fillStyle = '#ffe24d'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke(); }
}
function drawSinking(ctx, g, x, y) {
  const p = clamp(g.modeT / 1.6, 0, 1);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, y + 8); ctx.clip();
  A.drawBoat(ctx, x, y + p * 26, { t: now, tilt: Math.sin(now * 9) * .3 * (1 - p) + p * .5, face: 'ouch' });
  ctx.restore();
  for (let i = 0; i < 6; i++) { const q = (now * 1.3 + i / 6) % 1; ctx.globalAlpha = 1 - q; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + Math.sin(i * 2 + now * 3) * 12, y - q * 40, 3 + i % 3, 0, TAU); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
// 2막 들어갈 때: 빙글이가 높이 뛰고, 큰 팽이가 떨어지고, 그 위에 올라탄다
function drawTopCine(ctx, g) {
  const t = g.cine.t, b = g.boss;
  const topY = t < .7 ? null : HOME.y - (1 - ease((t - .7) / .7)) * 300;
  const bossZ = t < .7 ? Math.sin(ease(t / .7) * Math.PI / 2) * 320 : t < 1.5 ? 320 : 320 * (1 - ease((t - 1.5) / .7));
  const landed = t >= 2.2;
  if (topY != null && !landed) {
    ctx.fillStyle = 'rgba(30,60,40,.25)'; ctx.beginPath(); ctx.ellipse(HOME.x, HOME.y + 2, 30, 9, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(HOME.x, topY); ctx.scale(TOP_SCALE, TOP_SCALE); A.drawTop(ctx, 0, -A.TOP_H, now * (t > 1.4 ? 14 : 3), now); ctx.restore();
  }
  const look = { ...bossLook(g, b), top: landed, face: t < 1.5 ? 'grumpy' : 'happy', arm: t > .1 && t < 2.2 ? 'up' : null, scale: TOP_SCALE };
  const y = landed ? HOME.y : HOME.y - (topY != null && t >= 1.4 ? A.TOP_H * TOP_SCALE : 0) - bossZ;
  A.drawBinggeul(ctx, HOME.x, y, look);
  if (t > 1.38 && t < 1.6) { ctx.globalAlpha = 1 - (t - 1.38) / .22; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (landed) {
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) { const a = now * 6 + i; ctx.beginPath(); ctx.ellipse(HOME.x, HOME.y - 20, 70 + (i % 3) * 8, 20, 0, a, a + .5); ctx.stroke(); }
    label(ctx, '왕빙글이 등장!', 172, 118, { size: 32, fill: COLOR.gold, width: 7 });
  }
}
function drawTitleCast(ctx) {
  A.drawBinggeul(ctx, ARENA.x - 34, ARENA.y + 12, { t: now, face: Math.floor(now / 2.4) % 3 === 2 ? 'laugh' : 'happy', spin: now * 5, squash: Math.max(0, Math.sin(now * 3.4)) * .25, blink: (now % 3.3) < .12, scale: 1.25 });
  A.drawBoat(ctx, ARENA.x + 96, ARENA.y + 4, { t: now, scale: 1.5 });
}
// 결말 장면
function drawEndingCast(ctx, g, kind) {
  const cine = g.mode === 'cine' ? g.cine : null, t = cine ? cine.t : 3;
  if (kind === 'win') {
    // 팽이는 옆으로 쓰러져 있다
    ctx.save(); ctx.translate(170, 258); ctx.rotate(1.25); A.drawTop(ctx, 0, -30, 0, 0); ctx.restore();
    const sx = 300, sy = ARENA.y - 6;
    if (t < 1.2) {
      A.drawBinggeul(ctx, HOME.x, HOME.y, { t: now, face: 'dizzy', spin: now * 20, lean: Math.sin(now * 10) * .2, umb: true });
      dizzyStars(ctx, HOME.x, HOME.y - 106);
    } else if (t < 2) {
      const p = ease((t - 1.2) / .8);
      A.drawBinggeul(ctx, lerp(HOME.x, sx, p), lerp(HOME.y, sy, p) - Math.sin(p * Math.PI) * 90, { t: now, face: 'dizzy', umb: false, arm: 'head', lean: p * .4 });
      A.drawUmbrella(ctx, lerp(HOME.x + 24, 430, p), lerp(HOME.y - 42, ARENA.y + 10, p) - Math.sin(p * Math.PI) * 220, now * 12, p * 6, now);
    } else {
      A.drawFloatingUmbrella(ctx, 452, ARENA.y + 56, now);
      A.drawBinggeul(ctx, sx, sy, { t: now, face: g.mode === 'talk' ? g.boss.face : 'dizzy', umb: false, sit: true, squash: Math.max(0, .6 - (t - 2) * 2) });
      dizzyStars(ctx, sx, sy - 108);
    }
    // 배동이는 뒤집힌 우산 안에 쏙 들어가 탄다
    A.drawBoat(ctx, t < 2 ? lerp(g.boat.x, 430, ease(t / 2)) : 430, t < 2 ? lerp(g.boat.y, ARENA.y + 44, ease(t / 2)) : ARENA.y + 44, { t: now, flag: t >= 2, face: 'wow', scale: 1.15 });
  } else {
    const p = ease((t - .8) / .8), bx = lerp(HOME.x, 322, p), by = lerp(HOME.y, ARENA.y + 4, p) - Math.sin(clamp((t - .8) / .8, 0, 1) * Math.PI) * 100;
    const boatX = lerp(g.boat.x, 404, ease(t / 1.6)), boatY = lerp(g.boat.y, ARENA.y + 22, ease(t / 1.6));
    A.drawBoat(ctx, boatX, boatY, { t: now, face: 'wow', scale: 1.25 });
    A.drawBinggeul(ctx, bx, by, { t: now, face: t < .8 ? 'laugh' : (g.mode === 'talk' ? g.boss.face : 'laugh'), spin: now * 1.5, arm: 'up', umbTilt: lerp(-.15, .5, p), blink: (now % 3.3) < .12 });
    for (let i = 0; i < 5; i++) {
      const q = (now * .5 + i / 5) % 1;
      ctx.globalAlpha = Math.sin(q * Math.PI);
      if (i % 2) { A.heart(ctx, 360 + Math.sin(i * 3 + now) * 60, 360 - q * 140, 8); ctx.fillStyle = COLOR.pink; ctx.fill(); }
      else A.drawIcon(ctx, 'spark', 330 + Math.cos(i * 2 + now) * 80, 370 - q * 150, .7, now);
    }
    ctx.globalAlpha = 1;
  }
}

// ---------- 위험 ----------
const pos = (h, k) => [lerp(h.px, h.x, k), lerp(h.py, h.y, k)];
const warnPulse = h => .55 + .45 * Math.sin((h.age / Math.max(.01, h.delay)) * (h.age / Math.max(.01, h.delay)) * 26);
function drawHazardsUnder(ctx, g, k) {
  for (const h of g.hazards) {
    const live = h.age >= h.delay, p = h.delay ? clamp(h.age / h.delay, 0, 1) : 1;
    switch (h.kind) {
      case 'zone': {
        const [x, y] = pos(h, k);
        if (h.style === 'land') {
          ctx.fillStyle = `rgba(20,40,80,${.12 + p * .25})`; ctx.beginPath(); ctx.arc(x, y, h.r * (.5 + p * .5), 0, TAU); ctx.fill();
          ctx.setLineDash([6, 6]); ctx.lineDashOffset = -now * 30; ctx.strokeStyle = `rgba(255,255,255,${.5 * warnPulse(h)})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, h.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        } else if (h.style === 'big') {
          if (!live) { ctx.fillStyle = `rgba(20,40,90,${.15 + p * .35})`; ctx.beginPath(); ctx.ellipse(x, y, h.r * (.35 + p * .65), h.r * (.35 + p * .65) * .9, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = `rgba(255,255,255,${.6 * warnPulse(h)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, h.r, 0, TAU); ctx.stroke(); }
          else { const q = clamp((h.age - h.delay) / .5, 0, 1); ctx.globalAlpha = 1 - q; ctx.strokeStyle = '#e8f6ff'; ctx.lineWidth = 5 * (1 - q) + 1; ctx.beginPath(); ctx.arc(x, y, h.r * (1 + q * .9), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
        } else drawBoltZone(ctx, h, () => { ctx.beginPath(); ctx.arc(x, y, h.r, 0, TAU); });
        break;
      }
      case 'sector': drawBoltZone(ctx, h, () => { ctx.beginPath(); if (h.hw >= Math.PI) { ctx.arc(h.x, h.y, Math.min(h.r1, ARENA.r), 0, TAU); if (h.r0 > 0) ctx.arc(h.x, h.y, h.r0, 0, TAU, true); } else { ctx.moveTo(h.x + Math.cos(h.a - h.hw) * h.r0, h.y + Math.sin(h.a - h.hw) * h.r0); ctx.arc(h.x, h.y, Math.min(h.r1, ARENA.r), h.a - h.hw, h.a + h.hw); ctx.arc(h.x, h.y, h.r0, h.a + h.hw, h.a - h.hw, true); ctx.closePath(); } }); break;
      case 'lane': {
        const dx = h.x2 - h.x, dy = h.y2 - h.y, len = Math.hypot(dx, dy), a = Math.atan2(dy, dx), left = h.delay - h.age;
        if (left < -.05) break;
        ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(a);
        ctx.fillStyle = `rgba(255,90,90,${left < .25 ? (Math.floor(now * 20) % 2 ? .38 : .14) : .2})`; roundRect(ctx, 0, -h.w, len, h.w * 2, h.w); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3;
        for (let s = ((now * 160) % 40); s < len - 10; s += 40) { ctx.beginPath(); ctx.moveTo(s - 8, -10); ctx.lineTo(s, 0); ctx.lineTo(s - 8, 10); ctx.stroke(); }
        ctx.restore();
        break;
      }
      case 'whirl': {
        const q = live ? 1 : p, fade = clamp((h.ttl - h.age) / .5, 0, 1);
        ctx.save(); ctx.translate(h.x, h.y); ctx.globalAlpha = fade;
        if (live) { ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, h.pull, 0, TAU); ctx.stroke(); }
        for (let arm = 0; arm < 3; arm++) {
          ctx.beginPath();
          for (let s = 0; s < 1; s += .05) { const a = -now * 5 + arm * TAU / 3 + s * 4.2, r = (h.r + s * 34) * q; if (s) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
          ctx.lineWidth = 4; ctx.strokeStyle = live ? 'rgba(40,80,150,.75)' : 'rgba(255,255,255,.5)'; ctx.stroke();
        }
        if (live) { ctx.beginPath(); ctx.arc(0, 0, h.r, 0, TAU); const core = ctx.createRadialGradient(0, 0, 2, 0, 0, h.r); core.addColorStop(0, '#16325e'); core.addColorStop(1, '#3d77b8'); ctx.fillStyle = core; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#d6efff'; ctx.stroke(); }
        ctx.restore();
        break;
      }
      case 'ring': drawRing(ctx, h, k); break;
      default:
    }
  }
  // 소용돌이 길 예고: 팽이가 곧 지나갈 길
  const A2 = g.attack;
  if (A2?.preview?.length) {
    ctx.fillStyle = 'rgba(255,120,120,.35)';
    A2.preview.forEach((p, i) => { ctx.beginPath(); ctx.arc(p.x, p.y, 10 - i * .6, 0, TAU); ctx.fill(); });
  }
}
function drawBoltZone(ctx, h, path) {
  const live = h.age >= h.delay, struck = live && h.age < h.delay + h.hold, p = clamp(h.age / h.delay, 0, 1);
  ctx.save(); ctx.beginPath(); ctx.arc(ARENA.x, ARENA.y, ARENA.r, 0, TAU); ctx.clip();
  if (!live) {
    const blink = Math.floor(now * (6 + p * 14)) % 2;
    path(); ctx.fillStyle = `rgba(255,232,90,${.12 + p * .2 + blink * .12})`; ctx.fill();
    ctx.setLineDash([8, 6]); ctx.lineDashOffset = -now * 40; ctx.lineWidth = 3; ctx.strokeStyle = `rgba(255,245,170,${.6 + blink * .4})`; path(); ctx.stroke(); ctx.setLineDash([]);
  } else if (struck) {
    path(); ctx.fillStyle = 'rgba(255,250,200,.85)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#ffd43b'; ctx.stroke();
  } else {
    const q = clamp((h.age - h.delay - h.hold) / .45, 0, 1);
    path(); ctx.fillStyle = `rgba(60,60,90,${.25 * (1 - q)})`; ctx.fill();
  }
  ctx.restore();
}
function ringArcs(ctx, h, r, cx, cy) {
  // 틈을 뺀 고리 조각들
  const gaps = h.gaps.map(gap => { const half = h.arc ? gap.w / 2 / Math.max(r, 1) : gap.w; return [gap.a - half, gap.a + half]; }).filter(([a, b]) => b - a < TAU);
  if (!gaps.length) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); return; }
  gaps.sort((a, b) => ((a[0] % TAU) + TAU) % TAU - ((b[0] % TAU) + TAU) % TAU);
  const norm = gaps.map(([a, b]) => { const s = ((a % TAU) + TAU) % TAU; return [s, s + (b - a)]; });
  for (let i = 0; i < norm.length; i++) {
    const end = norm[i][1], next = i + 1 < norm.length ? norm[i + 1][0] : norm[0][0] + TAU;
    if (next > end) { ctx.beginPath(); ctx.arc(cx, cy, r, end, next); ctx.stroke(); }
  }
}
function drawRing(ctx, h, k) {
  const r = lerp(h.pr ?? h.r, h.r, k), live = h.age >= h.delay;
  ctx.save();
  if (h.style === 'shock') {
    if (!live) {
      // 안전한 틈 예고: 내려앉을 자리에서 바깥으로 뻗는 초록 부채
      for (const gap of h.gaps) {
        ctx.fillStyle = `rgba(140,255,170,${.16 + .1 * Math.sin(now * 12)})`;
        ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.arc(h.x, h.y, 330, gap.a - gap.w, gap.a + gap.w); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(200,255,210,.7)'; ctx.lineWidth = 2; ctx.setLineDash([6, 7]); ctx.stroke(); ctx.setLineDash([]);
      }
    } else {
      ctx.beginPath(); ctx.arc(ARENA.x, ARENA.y, ARENA.r + 10, 0, TAU); ctx.clip();
      ctx.lineCap = 'round';
      ctx.lineWidth = h.th + 6; ctx.strokeStyle = 'rgba(40,90,160,.55)'; ringArcs(ctx, h, r, h.x, h.y);
      ctx.lineWidth = h.th - 4; ctx.strokeStyle = '#f2fbff'; ringArcs(ctx, h, r, h.x, h.y);
    }
  } else {
    ctx.lineCap = 'round';
    if (!live) {
      ctx.globalAlpha = .45 + .3 * Math.sin(now * 14); ctx.lineWidth = 6; ctx.strokeStyle = '#d9f0ff'; ctx.setLineDash([10, 8]); ringArcs(ctx, h, ARENA.r - 2, h.x, h.y); ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      for (const gap of h.gaps) { const half = gap.w / 2 / ARENA.r; ctx.strokeStyle = '#8cffb0'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(h.x, h.y, ARENA.r - 2, gap.a - half, gap.a + half); ctx.stroke(); }
    } else {
      ctx.lineWidth = h.th + 5; ctx.strokeStyle = 'rgba(32,82,150,.75)'; ringArcs(ctx, h, r, h.x, h.y);
      ctx.lineWidth = h.th - 3; ctx.strokeStyle = '#7fc4ff'; ringArcs(ctx, h, r, h.x, h.y);
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff'; ringArcs(ctx, h, r - 2, h.x, h.y);
      for (const gap of h.gaps) { const half = gap.w / 2 / Math.max(r, 1); for (const s of [-1, 1]) { const a = gap.a + s * half; ctx.fillStyle = '#c8ffd8'; ctx.beginPath(); ctx.arc(h.x + Math.cos(a) * r, h.y + Math.sin(a) * r, 4, 0, TAU); ctx.fill(); } }
    }
  }
  ctx.restore();
}
function drawHazardsOver(ctx, g, k) {
  for (const h of g.hazards) {
    const live = h.age >= h.delay, p = h.delay ? clamp(h.age / h.delay, 0, 1) : 1;
    switch (h.kind) {
      case 'drop': case 'green': {
        const [x, y] = pos(h, k);
        const d = Math.hypot(x - ARENA.x, y - ARENA.y), fade = clamp((ARENA.r + 14 - d) / 14, 0, 1);
        if (!live && h.lane) {
          const a = Math.atan2(h.vy, h.vx);
          ctx.strokeStyle = `rgba(255,255,255,${.25 + p * .4})`; ctx.lineWidth = 2; ctx.setLineDash([5, 6]); ctx.lineDashOffset = -now * 40;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (60 + p * 110), y + Math.sin(a) * (60 + p * 110)); ctx.stroke(); ctx.setLineDash([]);
        }
        const r = h.r * (live ? 1 : .4 + p * .6);
        ctx.globalAlpha = (live ? 1 : .7) * fade;
        if (h.kind === 'green') {
          A.raindrop(ctx, x, y + Math.sin(now * 5 + h.id) * 2, r, h.vx, h.vy, '#86f0a8', '#2f9e5a');
          A.star(ctx, x + r, y - r * 1.4, 4, 1.6, 4, now * 3); ctx.fillStyle = '#ffffff'; ctx.fill();
        } else A.raindrop(ctx, x, y, r, h.vx, h.vy, h.small ? '#b8e2ff' : '#7cc3ff', '#2a5f9e');
        ctx.globalAlpha = 1;
        break;
      }
      case 'zone':
        if (h.style === 'big' && !live) {
          const [x, y] = pos(h, k), fall = (1 - p) ** 1.6 * 300;
          A.raindrop(ctx, x, y - fall - 10, 13 + p * 4, 0, 1, '#7cc3ff', '#2a5f9e');
        }
        break;
      case 'umb': {
        if (!live) {
          ctx.strokeStyle = `rgba(255,140,150,${.35 + .35 * warnPulse(h)})`; ctx.lineWidth = 4; ctx.setLineDash([3, 9]); ctx.lineDashOffset = -now * 50;
          ctx.beginPath();
          for (let i = 0; i <= 40; i++) { const u = i / 40, q = u < .5 ? bez(h.p0, h.c1, h.p2, u * 2) : bez(h.p2, h.c2, h.p0, (u - .5) * 2); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); }
          ctx.stroke(); ctx.setLineDash([]);
          break;
        }
        const [x, y] = pos(h, k);
        ctx.save(); ctx.translate(x, y); ctx.rotate(now * 14);
        for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, h.r, i * TAU / 8, (i + 1) * TAU / 8); ctx.closePath(); ctx.fillStyle = i % 2 ? COLOR.umb : '#ffe9ec'; ctx.fill(); }
        ctx.beginPath(); ctx.arc(0, 0, h.r, 0, TAU); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fillStyle = COLOR.gold; ctx.fill();
        ctx.restore();
        break;
      }
      case 'spoke': {
        const a = lerp(h.pa ?? h.a, h.a, k), cx = Math.cos(a), cy = Math.sin(a);
        const x0 = h.x + cx * h.r0, y0 = h.y + cy * h.r0, x1 = h.x + cx * Math.min(h.r1, ARENA.r), y1 = h.y + cy * Math.min(h.r1, ARENA.r);
        ctx.lineCap = 'round';
        if (!live) { ctx.setLineDash([8, 8]); ctx.lineDashOffset = -now * 30; ctx.lineWidth = 3; ctx.strokeStyle = `rgba(255,255,255,${.35 + .4 * warnPulse(h)})`; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]); break; }
        ctx.lineWidth = h.th + 5; ctx.strokeStyle = 'rgba(30,70,140,.7)'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.lineWidth = h.th - 2; ctx.strokeStyle = '#bfe4ff'; ctx.stroke();
        for (let s = (now * 220) % 26; s < h.r1 - h.r0; s += 26) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x0 + cx * s, y0 + cy * s, 2.2, 0, TAU); ctx.fill(); }
        break;
      }
      default:
    }
  }
  // 번개 줄기
  fx.bolts = fx.bolts.filter(b => now - b.born < .28);
  for (const b of fx.bolts) {
    const q = (now - b.born) / .28;
    ctx.globalAlpha = 1 - q; ctx.strokeStyle = '#fff9c4'; ctx.lineWidth = 6 * (1 - q) + 2; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(b.x + (hash(b.seed) - .5) * 60, -10);
    for (let i = 1; i <= 7; i++) ctx.lineTo(b.x + (hash(b.seed + i) - .5) * 50 * (1 - i / 8), -10 + (b.y + 10) * i / 7);
    ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
function bez(p0, c, p2, u) { const v = 1 - u; return { x: v * v * p0.x + 2 * v * u * c.x + u * u * p2.x, y: v * v * p0.y + 2 * v * u * c.y + u * u * p2.y }; }

// ---------- 파티클과 숫자 ----------
function drawParticles(ctx) {
  fx.parts = fx.parts.filter(p => now - p.born < p.life + (p.delay || 0));
  for (const p of fx.parts) {
    const age = now - p.born - (p.delay || 0);
    if (age < 0) continue;
    const q = age / p.life;
    if (p.kind === 'stream') {
      const u = ease(q), x = lerp(p.x, p.tx, u), y = lerp(p.y, p.ty, u) - Math.sin(u * Math.PI) * 60;
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(x, y, p.size, 0, TAU); ctx.fill();
      continue;
    }
    if (p.kind === 'ring') { ctx.globalAlpha = 1 - q; ctx.strokeStyle = p.color; ctx.lineWidth = 4 * (1 - q) + 1; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * (.3 + q), p.size * (.3 + q) * .8, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; continue; }
    const x = p.x + (p.vx || 0) * age, y = p.y + (p.vy || 0) * age + .5 * p.gy * age * age;
    ctx.globalAlpha = 1 - q * q;
    if (p.kind === 'star') { A.star(ctx, x, y, p.size * (1 - q * .5), p.size * .45, 5, age * 6); ctx.fillStyle = p.color; ctx.fill(); }
    else if (p.kind === 'heart') { A.heart(ctx, x, y, p.size); ctx.fillStyle = p.color; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke(); }
    else if (p.kind === 'note') label(ctx, '♪', x, y, { size: 22, fill: p.color, width: 4 });
    else if (p.kind === 'plus') label(ctx, '+', x, y, { size: 18, fill: p.color, width: 4 });
    else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(x, y, p.size * (1 - q * .5), 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
}
function drawPops(ctx) {
  fx.pops = fx.pops.filter(p => now - p.born < p.life);
  for (const p of fx.pops) {
    const q = (now - p.born) / p.life, s = back(q / .25) * (1 - Math.max(0, q - .75) * 2);
    ctx.save(); ctx.translate(p.x, p.y - ease(q) * 34); ctx.scale(s, s); ctx.globalAlpha = 1 - Math.max(0, q - .7) / .3;
    label(ctx, p.text, 0, 0, { size: p.size, fill: p.color, width: 6 });
    ctx.restore();
  }
}
function drawFlash(ctx, g) {
  if (g.flash > 0 && !reduced) { ctx.fillStyle = `rgba(255,252,220,${g.flash * .45})`; ctx.fillRect(0, 0, W, H); }
}

// ---------- 화면 위 글과 메뉴 ----------
function panel(ctx, x, y, w, h, r = 18, fill = 'rgba(255,252,243,.94)') {
  roundRect(ctx, x + 3, y + 5, w, h, r); ctx.fillStyle = 'rgba(30,40,60,.25)'; ctx.fill();
  roundRect(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
}
function bar(ctx, x, y, w, h, value, from, to) {
  roundRect(ctx, x, y, w, h, h / 2); ctx.fillStyle = 'rgba(60,70,90,.18)'; ctx.fill();
  const v = clamp(value, 0, 1);
  if (v > 0) {
    const grad = ctx.createLinearGradient(x, 0, x + w, 0); grad.addColorStop(0, from); grad.addColorStop(1, to);
    roundRect(ctx, x, y, Math.max(h, w * v), h, h / 2); ctx.fillStyle = grad; ctx.fill();
    roundRect(ctx, x + 4, y + 2, Math.max(0, w * v - 8), h * .32, h * .16); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fill();
  }
  roundRect(ctx, x, y, w, h, h / 2); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
}
function drawUI(ctx, g, k, view) {
  if (view === 'title') { drawTitle(ctx, g); drawPops(ctx); return; }
  const narrating = g.mode === 'talk' && g.talk?.lines[g.talk.index]?.who === 'nar';
  if (view === 'battle') drawHud(ctx, g, !narrating && !['turn', 'sub', 'aim'].includes(g.mode));
  if (view === 'battle' && fx.banner && g.mode === 'dodge') {
    const q = (now - fx.banner.born) / 2.4;
    if (q < 1) {
      const s = back(q / .15) * (q > .85 ? 1 - (q - .85) / .15 : 1);
      ctx.save(); ctx.translate(172, 98); ctx.scale(s, s);
      ctx.font = font(19); const w = ctx.measureText(fx.banner.name).width + 44;
      panel(ctx, -w / 2, -19, w, 38, 19, g.act === 2 ? '#ffe3e3' : '#e3f3ff');
      label(ctx, fx.banner.name, 0, 1, { size: 19, fill: INK, stroke: null });
      ctx.restore();
    }
  }
  drawPops(ctx);
  if (g.bubble && (g.mode === 'dodge' || g.mode === 'turn' || g.mode === 'sub' || g.mode === 'gameover')) bubbleAtBoss(ctx, g, g.bubble.text, g.bubble.text.length, k);
  switch (g.mode) {
    case 'talk': drawTalk(ctx, g, k); break;
    case 'turn': drawCards(ctx, g); break;
    case 'sub': drawCards(ctx, g, true); drawSub(ctx, g); break;
    case 'aim': drawAim(ctx, g, k); break;
    case 'gameover': drawGameover(ctx, g); break;
    case 'ending': drawEnding(ctx, g); break;
    default:
  }
}
function drawHud(ctx, g, bottom) {
  // 빙글이 기운
  // 위 가운데는 빙글이 우산 자리라서 비워 둔다
  panel(ctx, 16, 14, 276, 52);
  A.drawIcon(ctx, 'bolt', 40, 40, 1);
  label(ctx, '빙글이 기운', 60, 30, { size: 15, fill: INK, stroke: null, align: 'left' });
  label(ctx, String(Math.ceil(g.energy)), 276, 30, { size: 15, fill: '#d9480f', stroke: null, align: 'right' });
  bar(ctx, 60, 42, 216, 14, g.energy / 100, '#ff922b', '#ff5c5c');
  // 웃음
  panel(ctx, 428, 14, 276, 52);
  A.drawIcon(ctx, 'smile', 452, 40, 1);
  label(ctx, '웃음', 472, 30, { size: 15, fill: INK, stroke: null, align: 'left' });
  label(ctx, `${Math.round(g.laugh)} / 100`, 688, 30, { size: 15, fill: '#d6336c', stroke: null, align: 'right' });
  bar(ctx, 472, 42, 216, 14, g.laugh / 100, '#ffd43b', '#ff7fa8');
  if (!bottom) return;
  // 배동이 튼튼함
  panel(ctx, 16, 652, 330, 54);
  A.drawBoat(ctx, 42, 683, { t: now, scale: .8 });
  label(ctx, '배동이 튼튼함', 66, 670, { size: 15, fill: INK, stroke: null, align: 'left' });
  label(ctx, `${g.hp} / ${g.maxHp}`, 330, 670, { size: 15, fill: '#1c7ed6', stroke: null, align: 'right' });
  bar(ctx, 66, 682, 264, 14, g.hp / g.maxHp, '#4dabf7', '#38d9a9');
  if (g.shield) { ctx.beginPath(); ctx.arc(42, 680, 20, 0, TAU); ctx.strokeStyle = '#74c0fc'; ctx.lineWidth = 2.5; ctx.stroke(); }
  // 아슬 점수와 간식
  panel(ctx, 374, 652, 330, 54);
  A.drawIcon(ctx, 'spark', 398, 679, 1, now);
  label(ctx, '아슬', 418, 668, { size: 13, fill: '#868e96', stroke: null, align: 'left' });
  label(ctx, String(g.stats.graze), 418, 690, { size: 22, fill: '#f08c00', stroke: null, align: 'left' });
  L.SNACKS.forEach((s, i) => {
    const x = 520 + i * 62, n = g.items[s.id];
    ctx.globalAlpha = n ? 1 : .3; A.drawIcon(ctx, s.id, x, 680, .5, now); ctx.globalAlpha = 1;
    label(ctx, `x${n}`, x + 30, 690, { size: 15, fill: INK, stroke: '#fff', width: 4 });
  });
}
function bossHead(g, k) {
  const b = g.boss;
  return { x: lerp(b.px, b.x, k), y: lerp(b.py, b.y, k) - lerp(b.pz, b.z, k) - (b.top ? (A.TOP_H + 82) * TOP_SCALE : 82) };
}
function bubbleAtBoss(ctx, g, text, shown, k, more = false) {
  const head = bossHead(g, k), view = viewOf(g);
  if (view === 'end-win') { head.x = 300; head.y = ARENA.y - 90; }
  if (view === 'end-friend') { head.x = 322; head.y = ARENA.y - 78; }
  bubble(ctx, text, shown, head.x, head.y, more);
}
// 말풍선: 머리 옆에, 화면 밖으로 나가지 않게
function bubble(ctx, text, shown, ax, ay, more) {
  ctx.font = font(18);
  const maxW = 250, lines = A.wrap(ctx, text, maxW), lh = 25;
  const w = Math.min(maxW, Math.max(...lines.map(l => ctx.measureText(l).width))) + 36, h = lines.length * lh + 26;
  const right = ax < W - 300;
  let x = right ? ax + 46 : ax - 46 - w, y = ay - h / 2 - 10;
  x = clamp(x, 10, W - w - 10); y = clamp(y, 74, H - h - 10);
  const tx = right ? x : x + w, ty = clamp(ay, y + 18, y + h - 14);
  roundRect(ctx, x + 3, y + 5, w, h, 20); ctx.fillStyle = 'rgba(30,40,60,.22)'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(tx, ty - 10); ctx.lineTo(right ? ax + 22 : ax - 22, ay + 4); ctx.lineTo(tx, ty + 8); ctx.closePath(); ctx.fillStyle = '#fffef8'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  roundRect(ctx, x, y, w, h, 20); ctx.fillStyle = '#fffef8'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(tx + (right ? 2 : -2), ty - 8); ctx.lineTo(tx + (right ? 2 : -2), ty + 6); ctx.lineWidth = 5; ctx.strokeStyle = '#fffef8'; ctx.stroke();
  let left = Math.floor(shown);
  ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = font(18);
  lines.forEach((line, i) => { if (left <= 0) return; const part = [...line].slice(0, left).join(''); left -= [...line].length + 1; ctx.fillText(part, x + 18, y + 14 + i * lh); });
  if (more) { const b = Math.sin(now * 6) * 2; ctx.fillStyle = COLOR.umb; ctx.beginPath(); ctx.moveTo(x + w - 24, y + h - 16 + b); ctx.lineTo(x + w - 14, y + h - 16 + b); ctx.lineTo(x + w - 19, y + h - 9 + b); ctx.closePath(); ctx.fill(); }
}
function drawTalk(ctx, g, k) {
  const T = g.talk, line = T.lines[T.index], done = T.shown >= line.text.length;
  if (line.who === 'boss') { bubbleAtBoss(ctx, g, line.text, T.shown, k, done); return; }
  ctx.font = font(19);
  const lines = A.wrap(ctx, line.text, 600), h = Math.max(78, lines.length * 28 + 34);
  panel(ctx, 40, H - h - 14, 640, h, 22, 'rgba(255,248,230,.97)');
  let left = Math.floor(T.shown);
  ctx.fillStyle = '#5b4636'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = font(19);
  lines.forEach((l, i) => { if (left <= 0) return; ctx.fillText([...l].slice(0, left).join(''), 64, H - h - 14 + 18 + i * 28); left -= [...l].length + 1; });
  if (done) { const b = Math.sin(now * 6) * 2; ctx.fillStyle = COLOR.umb; ctx.beginPath(); ctx.moveTo(650, H - 36 + b); ctx.lineTo(662, H - 36 + b); ctx.lineTo(656, H - 28 + b); ctx.closePath(); ctx.fill(); }
}
const CARD_LOOK = { water: ['#3fa9f5', '#e3f3ff'], play: ['#ff7fa8', '#ffe8f0'], snack: ['#f59f00', '#fff3d6'] };
function drawCards(ctx, g, dim = false) {
  const enter = g.mode === 'turn' ? g.modeT : 1;
  C.CARDS.forEach((card, i) => {
    const r = UI.cards[i], sel = g.turn.index === i, [edge, tint] = CARD_LOOK[card.id];
    const q = reduced ? 1 : back((enter - i * .07) / .38);
    let dy = (1 - q) * 260, s = 1, rot = (i - 1) * .04, alpha = 1;
    if (sel && !dim) { dy -= 16 + Math.sin(now * 4) * 3; s = 1.05; rot = 0; }
    if (fx.pick && g.mode !== 'turn' && fx.pick.index === i && now - fx.pick.born < .35) { const p = (now - fx.pick.born) / .35; dy -= p * 60; alpha = 1 - p; s = 1.05 + p * .2; }
    if (dim) alpha *= .55;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(r.x + r.w / 2, r.y + r.h / 2 + dy); ctx.rotate(rot); ctx.scale(s, s);
    if (sel && !dim) { roundRect(ctx, -r.w / 2 - 7, -r.h / 2 - 7, r.w + 14, r.h + 14, 24); ctx.fillStyle = 'rgba(255,240,150,.55)'; ctx.fill(); }
    panel(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 18, '#fffaf0');
    roundRect(ctx, -r.w / 2 + 8, -r.h / 2 + 8, r.w - 16, 40, 12); ctx.fillStyle = edge; ctx.fill();
    label(ctx, card.name, 0, -r.h / 2 + 29, { size: 21, fill: '#fff', stroke: INK, width: 4 });
    roundRect(ctx, -r.w / 2 + 12, -r.h / 2 + 56, r.w - 24, 86, 12); ctx.fillStyle = tint; ctx.fill();
    A.drawIcon(ctx, card.id, card.id === 'water' ? -4 : 0, -r.h / 2 + 100, card.id === 'play' ? 1.05 : 1.15, sel ? now : 0);
    let note = card.note;
    if (card.id === 'snack') { const left = Object.values(g.items).reduce((a, b) => a + b, 0); note = left ? `남은 간식 ${left}개` : '가방이 비었어'; }
    label(ctx, note, 0, r.h / 2 - 22, { size: 15, fill: '#6b5848', stroke: null });
    ctx.restore();
  });
}
function drawSub(ctx, g) {
  const S = UI.sub, play = g.sub.kind === 'play', list = play ? L.PLAYS : L.SNACKS, h = S.top - S.y + list.length * S.row + 16;
  const q = reduced ? 1 : back(g.modeT / .25);
  ctx.save(); ctx.translate(S.x + S.w / 2, S.y + h / 2); ctx.scale(q, q); ctx.translate(-S.x - S.w / 2, -S.y - h / 2);
  panel(ctx, S.x, S.y, S.w, h, 22, '#fffaf0');
  label(ctx, play ? '같이 놀기' : '간식 가방', S.x + 26, S.y + 31, { size: 23, fill: play ? '#e64980' : '#e67700', stroke: null, align: 'left' });
  const B = UI.back; roundRect(ctx, B.x, B.y, B.w, B.h, 14); ctx.fillStyle = '#f1f3f5'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  label(ctx, 'X 돌아가기', B.x + B.w / 2, B.y + B.h / 2 + 1, { size: 15, fill: INK, stroke: null });
  list.forEach((item, i) => {
    const y = S.top + i * S.row, sel = g.sub.index === i;
    const off = !play && !(g.items[item.id] > 0);
    if (sel) { roundRect(ctx, S.x + 12, y + 3, S.w - 24, S.row - 6, 14); ctx.fillStyle = play ? '#ffe3ee' : '#fff0cc'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = play ? '#f783ac' : '#fcc419'; ctx.stroke(); }
    ctx.globalAlpha = off ? .38 : 1;
    A.drawIcon(ctx, item.id, S.x + 44, y + S.row / 2 + (item.id === 'top' ? 8 : 0), item.id === 'top' ? .6 : .62, sel ? now : 0);
    label(ctx, item.name, S.x + 82, y + 20, { size: 19, fill: INK, stroke: null, align: 'left' });
    label(ctx, item.note, S.x + 82, y + 41, { size: 13, fill: '#868e96', stroke: null, align: 'left' });
    if (play) {
      const { gain, streak } = C.playGain(g, item.id);
      label(ctx, `+${gain}`, S.x + S.w - 28, y + S.row / 2, { size: 20, fill: streak ? '#adb5bd' : '#e64980', stroke: null, align: 'right' });
      if (streak) label(ctx, '또?', S.x + S.w - 76, y + S.row / 2, { size: 13, fill: '#adb5bd', stroke: null, align: 'right' });
    } else label(ctx, `x${g.items[item.id]}`, S.x + S.w - 28, y + S.row / 2, { size: 20, fill: '#e67700', stroke: null, align: 'right' });
    ctx.globalAlpha = 1;
    if (sel) { ctx.fillStyle = COLOR.umb; const b = Math.sin(now * 8) * 3; ctx.beginPath(); ctx.moveTo(S.x + 6 + b, y + S.row / 2 - 7); ctx.lineTo(S.x + 16 + b, y + S.row / 2); ctx.lineTo(S.x + 6 + b, y + S.row / 2 + 7); ctx.closePath(); ctx.fill(); }
  });
  ctx.restore();
}
function drawAim(ctx, g, k) {
  const head = bossHead(g, k), cx = head.x, cy = head.y + 26, A2 = g.aim;
  // 과녁
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(cx, cy, C.AIM.r0 + 12, 0, TAU); ctx.fill();
  ctx.lineWidth = 7; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, cy, C.AIM.r0, 0, TAU); ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = COLOR.umb; ctx.setLineDash([10, 7]); ctx.lineDashOffset = now * 20; ctx.beginPath(); ctx.arc(cx, cy, C.AIM.r0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (C.AIM.r0 - 10), cy + Math.sin(a) * (C.AIM.r0 - 10)); ctx.lineTo(cx + Math.cos(a) * (C.AIM.r0 + 10), cy + Math.sin(a) * (C.AIM.r0 + 10)); ctx.stroke(); }
  // 줄어드는 원
  A2.shots.forEach((s, i) => {
    const r = C.aimRadius(g, i);
    if (s.judge || r > C.AIM.start || r < 0) return;
    const close = Math.abs(r - C.AIM.r0) < 12;
    ctx.lineWidth = close ? 6 : 4; ctx.strokeStyle = close ? '#ffe24d' : '#74e0ff';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
  });
  ctx.restore();
  const boat = g.boat;
  A.drawIcon(ctx, 'water', boat.x + 34, boat.y - 2, .5, now);
  // 남은 물총알
  panel(ctx, W / 2 - 150, H - 84, 300, 66, 20, 'rgba(255,252,243,.96)');
  label(ctx, '원이 흰 테두리에 겹칠 때 찍!', W / 2, H - 64, { size: 17, fill: INK, stroke: null });
  A2.shots.forEach((s, i) => {
    const x = W / 2 - 40 + i * 40, y = H - 36;
    ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU);
    ctx.fillStyle = !s.judge ? '#a5d8ff' : { perfect: '#ffe24d', great: '#74e0ff', good: '#b2f2bb', miss: '#dee2e6' }[s.judge]; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    if (s.judge && s.judge !== 'miss') { A.star(ctx, x, y, 7, 3, 5, 0); ctx.fillStyle = '#fff'; ctx.fill(); }
  });
}
function drawGameover(ctx, g) {
  const q = ease(g.modeT / .6);
  ctx.fillStyle = `rgba(28,44,74,${.45 * q})`; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = q;
  label(ctx, g.over.line, W / 2, 470, { size: 30, fill: '#d0ebff', width: 7 });
  ['다시 해 보기', '처음으로'].forEach((text, i) => {
    const r = UI.over[i], sel = g.over.index === i;
    ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); if (sel) ctx.scale(1.05 + Math.sin(now * 5) * .02, 1.05 + Math.sin(now * 5) * .02);
    panel(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 20, sel ? '#ffe066' : '#f8f9fa');
    label(ctx, text, 0, 2, { size: 22, fill: INK, stroke: null });
    ctx.restore();
  });
  const cp = g.checkpoint?.act === 2 ? '팽이 싸움부터 다시' : '처음 공격부터 다시';
  label(ctx, cp, UI.over[0].x + UI.over[0].w / 2, UI.over[0].y + UI.over[0].h + 22, { size: 14, fill: '#e7f5ff', stroke: '#1c3150', width: 4 });
  ctx.restore();
}
function drawEnding(ctx, g) {
  const R = g.result, E = L.ENDINGS[R.kind], q = back(g.modeT / .5);
  ctx.save(); ctx.translate(W / 2, 112); ctx.scale(q, q);
  label(ctx, E.title, 0, 0, { size: 62, fill: R.kind === 'win' ? '#ffd43b' : '#ff8fb6', width: 10 });
  label(ctx, E.sub, 0, 54, { size: 21, fill: '#fff', width: 6 });
  ctx.restore();
  const y0 = 530;
  panel(ctx, 140, y0, 440, 98, 20, 'rgba(255,252,243,.96)');
  const cells = [['맞은 횟수', `${R.hits}번`, R.newHits], ['아슬 점수', String(R.graze), R.newGraze], ['걸린 시간', `${Math.floor(R.time / 60)}분 ${R.time % 60}초`, false]];
  cells.forEach(([name, value, fresh], i) => {
    const x = 213 + i * 147;
    label(ctx, name, x, y0 + 26, { size: 14, fill: '#868e96', stroke: null });
    label(ctx, value, x, y0 + 56, { size: 24, fill: INK, stroke: null });
    if (fresh) label(ctx, '새 기록!', x, y0 + 84, { size: 13, fill: '#f03e3e', stroke: null });
  });
  // 본 결말 모음
  const best = g.meta.best[C.diff(g).id]?.endings || {};
  [['win', '이겼다'], ['friend', '친구']].forEach(([id, name], i) => {
    const x = 92 + i * 536, y = y0 + 48, seen = best[id];
    ctx.beginPath(); ctx.arc(x, y, 30, 0, TAU); ctx.fillStyle = seen ? (id === 'win' ? '#ffe066' : '#ffc9de') : 'rgba(255,255,255,.4)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    if (seen) A.drawIcon(ctx, id === 'win' ? 'water' : 'heart', x + (id === 'win' ? -4 : 0), y + (id === 'win' ? 6 : 0), id === 'win' ? .42 : 1, now); else label(ctx, '?', x, y + 1, { size: 26, fill: '#adb5bd', stroke: null });
    label(ctx, name, x, y + 46, { size: 14, fill: '#fff', width: 4 });
  });
  const B = UI.end, s = 1 + Math.sin(now * 4) * .03;
  ctx.save(); ctx.translate(B.x + B.w / 2, B.y + B.h / 2); ctx.scale(s, s);
  panel(ctx, -B.w / 2, -B.h / 2, B.w, B.h, 20, '#ffe066');
  label(ctx, 'Z  처음으로', 0, 2, { size: 21, fill: INK, stroke: null });
  ctx.restore();
}
function drawTitle(ctx, g) {
  // 제목: 글자마다 통통 튄다
  const title = L.TITLE, chars = [...title];
  ctx.font = font(92, 900);
  const widths = chars.map(c => ctx.measureText(c).width), total = widths.reduce((a, b) => a + b, 0) + (chars.length - 1) * 4;
  let x = W / 2 - total / 2;
  chars.forEach((ch, i) => {
    const bob = reduced ? 0 : Math.sin(now * 3 + i * .9) * 6;
    ctx.save(); ctx.translate(x + widths[i] / 2, 112 + bob); ctx.rotate(reduced ? 0 : Math.sin(now * 2 + i) * .05);
    label(ctx, ch, 4, 6, { size: 92, fill: 'rgba(30,40,60,.3)', stroke: null, weight: 900 });
    label(ctx, ch, 0, 0, { size: 92, fill: ['#ffcd38', '#ff8f98', '#7fd0ff'][i % 3], width: 12, weight: 900 });
    ctx.restore();
    x += widths[i] + 4;
  });
  ctx.font = font(24); const sw = ctx.measureText(L.SUBTITLE).width + 48;
  panel(ctx, W / 2 - sw / 2, 172, sw, 44, 22, '#fffaf0');
  label(ctx, L.SUBTITLE, W / 2, 195, { size: 24, fill: '#4a6fa5', stroke: null });
  C.DIFFS.forEach((d, i) => {
    const r = UI.levels[i], sel = g.level === i;
    ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2 + (sel ? -6 + Math.sin(now * 4) * 2 : 0));
    if (sel) { roundRect(ctx, -r.w / 2 - 6, -r.h / 2 - 6, r.w + 12, r.h + 12, 24); ctx.fillStyle = 'rgba(255,240,150,.6)'; ctx.fill(); }
    panel(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 18, sel ? '#fffbe6' : 'rgba(255,255,255,.86)');
    label(ctx, d.name, 0, -18, { size: 24, fill: ['#2f9e44', '#1c7ed6', '#e03131'][i], stroke: null });
    for (let j = 0; j <= i; j++) A.drawIcon(ctx, 'drop', (j - i / 2) * 20, 12, .62);
    label(ctx, d.note, 0, 34, { size: 12, fill: '#868e96', stroke: null });
    ctx.restore();
  });
  const S = UI.start, s = 1 + Math.sin(now * 4) * .035;
  ctx.save(); ctx.translate(S.x + S.w / 2, S.y + S.h / 2); ctx.scale(s, s);
  panel(ctx, -S.w / 2, -S.h / 2, S.w, S.h, 24, '#ffcd38');
  label(ctx, 'Z  결투 시작!', 0, 2, { size: 26, fill: INK, stroke: null });
  ctx.restore();
  // 고른 난이도의 기록
  const best = g.meta.best[C.diff(g).id];
  const seen = best ? [best.endings.win && '이겼다', best.endings.friend && '친구가 됐다'].filter(Boolean).join(', ') : '';
  const text = best ? `${C.diff(g).name} 기록: 가장 적게 맞은 횟수 ${best.hits}번, 아슬 최고 ${best.graze}, 본 결말 ${seen || '없음'}` : `${C.diff(g).name}: 아직 기록이 없어요. 첫 결투를 해 보자!`;
  roundRect(ctx, 60, 664, 600, 36, 18); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fill();
  label(ctx, text, W / 2, 683, { size: 15, fill: '#495057', stroke: null });
}
function drawWipe(ctx) {
  if (!fx.wipe) return;
  const q = (now - fx.wipe.born) / .6;
  if (q >= 1 || q < 0) { if (q >= 1) fx.wipe = null; return; }
  const r = ease(q) * 560;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, r, 0, TAU, true);
  ctx.fillStyle = '#5f93c2'; ctx.fill('evenodd');
  ctx.lineWidth = 10; ctx.strokeStyle = '#d9f0ff'; ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, TAU); ctx.stroke();
  ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(W / 2, H / 2, r + 22, 0, TAU); ctx.stroke();
  ctx.restore();
}
function drawPause(ctx) {
  ctx.fillStyle = 'rgba(30,45,70,.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 180, 280, 360, 150, 26, '#fffaf0');
  label(ctx, '잠깐 쉬는 중', W / 2, 330, { size: 32, fill: '#1c7ed6', stroke: null });
  label(ctx, 'Z, Esc 또는 화면을 누르면 계속해요', W / 2, 382, { size: 16, fill: '#868e96', stroke: null });
}
