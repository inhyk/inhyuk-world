// 똑딱 경: 한밤의 시계탑, 화면 그리기. 상태 g 를 읽기만 하고, 효과(톱니 조각, 별, 숫자)는 여기서만 기억한다.
// 시간은 g.t(로직 시간) + 보간 alpha 를 쓴다. 그래서 같은 상태면 늘 같은 그림이 나온다.
import * as C from './core.mjs';
import * as A from './art.mjs';
import * as L from './lines.mjs';

const { W, H, ARENA, UI, NUM_R } = C;
const { INK, COLOR, font, label, roundRect, circle } = A;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// 화면 배치 (800x640)
const PANEL = { x: 12, y: 10, w: 524, h: 96 };       // 왼쪽 위: 대사, 공격 이름, 안내
const BOSS_HUD = { x: 552, y: 12, w: 236, h: 86 };   // 오른쪽 위: 똑딱 경 태엽과 졸음
const HERO_HUD = { x: 12, y: 548, w: 204, h: 80 };   // 왼쪽 아래: 째깍이 체력과 태엽 감기
const BOSS_AT = { x: 676, y: 560 };                   // 똑딱 경 발
const MOON = { x: 684, y: 236, r: 84 };
const BUBBLE = { x: 446, w: 170, bottom: 206 };      // 똑딱 경 말풍선 (머리 왼쪽 위)
let reduced = false;
export function setReducedMotion(value) { reduced = !!value; }

// ---------- 효과 기억 ----------
const fx = { parts: [], pops: [], waves: [], wipe: null, pick: null, banner: null, speedBanner: null, shake: 0, flashC: null, hud: { energy: 100, sleep: 0, hp: 30, wind: 40 }, mood: { dawn: 0, deep: 0, dim: 0 }, cineMark: {}, midnight: null, ring: null };
let now = 0;
const part = p => fx.parts.push({ born: now, gy: 0, size: 4, kind: 'dot', spin: 0, ...p });
const pop = (text, x, y, color = '#fff', size = 22, life = .9) => fx.pops.push({ text, x, y, color, size, life, born: now });
const wave = (x, y, color, size = 60, life = .5, width = 5) => fx.waves.push({ x, y, color, size, life, width, born: now });
function burst(x, y, n, { speed = 120, color = COLOR.brass, kind = 'dot', life = .6, gy = 260, size = 4, up = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = hash(now * 13 + i * 7.3 + x) * TAU, s = speed * (.4 + hash(i * 3.1 + y) * .8);
    part({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - up, gy, life: life * (.7 + hash(i + x) * .6), color, kind, size: size * (.7 + hash(i * 1.7) * .6), spin: (hash(i * 5.3) - .5) * 12 });
  }
}
const bossHead = () => ({ x: BOSS_AT.x, y: BOSS_AT.y - 264 });
export function event(e, g) {
  now = g.t;
  switch (e.type) {
    case 'hit': burst(e.x, e.y, 10, { kind: 'gear', color: COLOR.brass, speed: 190, up: 80, size: 6 }); burst(e.x, e.y, 8, { color: COLOR.coral, speed: 160 }); pop(`-${e.dmg}`, e.x, e.y - 26, COLOR.coralLight, 28); fx.shake = .32; break;
    case 'graze': burst(e.x, e.y, 5, { kind: 'star', color: COLOR.mintLight, speed: 90, gy: 0, size: 4, life: .45 }); pop('아슬!', e.x + 20, e.y - 24, COLOR.mint, 19, .7); break;
    case 'star': burst(e.x, e.y, 12, { kind: 'star', color: COLOR.mint, speed: 140, gy: 0, size: 5, life: .7 }); wave(e.x, e.y, COLOR.mint, 40, .4); pop('태엽 +' + C.WIND.star, e.x, e.y - 26, COLOR.mintLight, 20); break;
    case 'heal': burst(e.x, e.y, 14, { kind: e.wind ? 'star' : 'spark', color: e.wind ? COLOR.mint : COLOR.gold, speed: 80, gy: -40, size: 5, life: .9 }); if (e.amount) pop(`체력 +${e.amount}`, e.x, e.y - 34, COLOR.gold, 24); if (e.wind) pop('태엽 가득!', e.x, e.y - 62, COLOR.mint, 20); fx.munch = { born: now, id: e.id }; break;
    case 'bell': {
      const p = numPos(e.num), good = e.judge !== 'miss';
      wave(p.x, p.y, good ? COLOR.gold : '#c9c3d9', good ? 120 : 50, .6, good ? 7 : 3);
      if (good) { burst(p.x, p.y, 14, { kind: 'spark', color: COLOR.gold, speed: 220, gy: 0, size: 5 }); const h = bossHead(); burst(h.x - 10, h.y + 20, e.judge === 'perfect' ? 16 : 9, { kind: 'gear', color: COLOR.brass, speed: 240, up: 120, gy: 520, size: 7, life: .9 }); pop(`-${e.dmg % 1 ? e.dmg.toFixed(1) : e.dmg}`, h.x - 70, h.y - 10, COLOR.gold, 30, 1.1); fx.shake = Math.max(fx.shake, e.judge === 'perfect' ? .25 : .14); }
      pop(L.BELL_NAME[e.judge], p.x, p.y - 44, good ? (e.judge === 'perfect' ? COLOR.gold : '#fff2c4') : '#cfc8e0', e.judge === 'perfect' ? 36 : 28, 1);
      fx.ring = { num: e.num, judge: e.judge, born: now };
      break;
    }
    case 'note': {
      const x = UI.track.hit, y = UI.track.y, good = e.judge !== 'miss';
      if (good) { burst(x, y, e.judge === 'perfect' ? 12 : 7, { kind: 'star', color: e.judge === 'perfect' ? COLOR.mintLight : COLOR.mint, speed: 130, gy: 0, size: 5 }); wave(x, y, COLOR.mint, 46, .35); const h = bossHead(); part({ kind: 'z', x: h.x - 40, y: h.y - 30, vx: -20, vy: -40, life: 1.4, size: 18, color: COLOR.lilac }); }
      pop(L.NOTE_NAME[e.judge], x, y - 46, good ? COLOR.mintLight : '#cfc8e0', e.judge === 'perfect' ? 28 : 22, .7);
      break;
    }
    case 'wake': { const h = bossHead(); if (e.amount >= 1) pop(`깜짝! 졸음 -${e.amount}`, h.x - 30, h.y - 78, COLOR.lilac, 18, 1.2); break; }
    case 'tempo': {
      const kind = e.to > e.from ? 'fast' : e.to < e.from ? (e.to >= 1 ? 'normal' : 'slow') : 'normal';
      fx.speedBanner = { kind: e.to === 1 ? 'normal' : kind, born: now, to: e.to };
      fx.flashC = { color: e.to > e.from ? COLOR.coral : COLOR.mint, born: now };
      break;
    }
    case 'rewind': fx.speedBanner = { kind: 'rewind', born: now, to: -1 }; fx.flashC = { color: COLOR.lilac, born: now }; break;
    case 'cue': cue(e); break;
    case 'bounce': if (e.style === 'gear') burst(e.x, e.y, 5, { kind: 'spark', color: COLOR.gold, speed: 110, gy: 0, size: 3, life: .3 }); break;
    case 'clear': for (const [x, y] of e.points) part({ x, y, kind: 'ring', life: .35, size: 14, color: COLOR.creamLight }); break;
    case 'wipe': fx.wipe = { born: now }; break;
    case 'pick': fx.pick = { index: e.index, born: now }; break;
    case 'attack': fx.banner = { name: L.ATTACKS[e.name].name, born: now }; fx.speedBanner = null; break;
    case 'turn': fx.pick = null; break;
    case 'dong': { const p = numPos(12); wave(p.x, p.y - 10, COLOR.gold, 260, .9, 8); pop('뎅!', p.x + (e.n % 2 ? -70 : 70), p.y - 6, COLOR.gold, 26 + e.n, .8); fx.midnight = { n: e.n, born: now }; fx.shake = Math.max(fx.shake, .1); break; }
    case 'awake': { const h = bossHead(); burst(h.x, h.y, 20, { kind: 'star', color: COLOR.mint, speed: 240, gy: 0, size: 6, life: .8 }); wave(h.x, h.y, COLOR.mint, 140, .6, 6); fx.flashC = { color: COLOR.mint, born: now }; break; }
    case 'down': burst(e.x, e.y, 12, { kind: 'gear', color: COLOR.brass, speed: 200, up: 140, gy: 500, size: 6, life: 1 }); part({ kind: 'spring', x: e.x, y: e.y - 20, vx: 30, vy: -260, gy: 520, life: 1.4, size: 14, color: COLOR.brass }); pop('띠용!', e.x, e.y - 40, COLOR.gold, 30, 1.2); break;
    case 'gift': pop('선물이오!', ARENA.x, ARENA.y - 120, COLOR.mint, 30, 1.4); break;
    case 'lull': fx.lullStart = now; break;
    default:
  }
}
function cue(e) {
  switch (e.name) {
    case 'bell': wave(e.x, e.y, COLOR.gold, 36, .35, 4); break;
    case 'dong': { const p = numPos(e.num); burst(p.x, p.y, 6, { kind: 'spark', color: COLOR.gold, speed: 120, gy: 0, size: 4, life: .4 }); break; }
    case 'clank': burst(e.x, e.y, e.big ? 12 : 7, { kind: 'spark', color: COLOR.gold, speed: 150, gy: 300, up: 60, size: 4, life: .4 }); wave(e.x, e.y, COLOR.brassLight, e.big ? 60 : 40, .3, 4); fx.shake = Math.max(fx.shake, e.big ? .14 : .06); break;
    case 'cuckoo': pop('뻐꾹!', e.x, e.y - 24, COLOR.creamLight, 18, .6); break;
    default:
  }
}
const numPos = (n, r = NUM_R) => { const a = C.clockAngle(n); return { x: ARENA.x + Math.cos(a) * r, y: ARENA.y + Math.sin(a) * r }; };

// ---------- 그리기 ----------
export function draw(ctx, g, alpha = 1) {
  now = g.t + (g.paused ? 0 : alpha * C.STEP);
  const k = clamp(alpha, 0, 1);
  const view = viewOf(g);
  updateMood(g, view);
  updateHud(g);
  ctx.save();
  const shake = Math.max(g.shake, fx.shake) * (reduced ? .25 : 1);
  fx.shake = Math.max(0, fx.shake - 1 / 60);
  if (shake > 0) ctx.translate(Math.sin(now * 93) * shake * 16, Math.cos(now * 71) * shake * 12);
  drawSky(ctx);
  drawBackGears(ctx, g);
  drawTown(ctx, view);
  drawLedge(ctx);
  drawClock(ctx, g, k, view);
  if (view === 'battle') {
    drawHazardsUnder(ctx, g, k);
    drawFaceHands(ctx, g, k);
    drawModeOnFace(ctx, g, k);
    drawHazardHands(ctx, g, k);
    drawPendulumRods(ctx, g, k);
    drawHero(ctx, g, k);
    drawHazardsOver(ctx, g, k);
    drawBoss(ctx, g);
  } else if (view === 'title') {
    drawFaceHands(ctx, g, k);
    drawHero(ctx, g, k);
    drawBoss(ctx, g);
  } else drawEndingCast(ctx, g, view === 'end-win' ? 'win' : 'sleep');
  drawParticles(ctx);
  ctx.restore();
  drawDim(ctx, g);
  drawUI(ctx, g, k, view);
  drawPops(ctx);
  drawSpeedFrame(ctx, g, view);
  drawFlash(ctx, g);
  drawWipe(ctx);
  if (g.paused) drawPause(ctx);
}
function viewOf(g) {
  if (g.mode === 'title') return 'title';
  if (g.result && (g.mode === 'talk' || g.mode === 'ending' || (g.mode === 'cine' && g.cine?.t > 1.3))) return 'end-' + g.result.kind;
  return 'battle';
}
function updateMood(g, view) {
  const m = fx.mood, sp = reduced ? 1 : .04;
  m.dawn += ((view === 'end-win' || (g.result?.kind === 'win' && g.mode === 'cine') ? 1 : 0) - m.dawn) * sp * .6;
  m.deep += ((view === 'end-sleep' || (g.result?.kind === 'sleep' && g.mode === 'cine') ? 1 : 0) - m.deep) * sp * .6;
  const dimTarget = g.mode === 'cine' && g.cine?.kind === 'midnight' ? (g.cine.t < 3.5 ? .5 : .2) : g.mode === 'down' || g.mode === 'gameover' ? .3 : 0;
  m.dim += (dimTarget - m.dim) * (reduced ? 1 : .08);
}
function updateHud(g) {
  const hud = fx.hud, sp = reduced ? 1 : .14;
  hud.energy += (g.energy - hud.energy) * sp; hud.sleep += (g.sleep - hud.sleep) * sp; hud.hp += (g.hp - hud.hp) * sp * 1.5; hud.wind += (g.wind - hud.wind) * .3;
}
function mix(a, b, t) {
  const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * clamp(t, 0, 1)).toString(16).padStart(2, '0')).join('');
}
// 지금 시간 빠르기 상태: 'fast' | 'slow' | 'normal' | 'rewind' | 'wind'
function tempoState(g) {
  if (g.mode !== 'dodge') return g.mode === 'cine' && g.cine?.kind === 'midnight' && g.cine.t > 3.4 ? 'fast' : 'normal';
  if (g.mouse.winding) return 'wind';
  if (g.attack?.name === 'rewind' && g.attack.rewinding) return 'rewind';
  if (g.speed > 1.08) return 'fast';
  if (g.speed < .92) return 'slow';
  return 'normal';
}
const TEMPO_COLOR = { fast: COLOR.coral, slow: COLOR.mint, normal: COLOR.brass, rewind: COLOR.lilac, wind: COLOR.mintLight };

// ---------- 하늘, 달, 별, 마을 ----------
function drawSky(ctx) {
  const m = fx.mood;
  const top = mix(mix('#0a1230', '#3b2f6b', m.dawn), '#050a22', m.deep), mid = mix(mix('#16245a', '#a3678f', m.dawn), '#0d1640', m.deep), bottom = mix(mix('#2b3f7c', '#ffc59a', m.dawn), '#1a2658', m.deep);
  const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, top); sky.addColorStop(.55, mid); sky.addColorStop(1, bottom);
  ctx.fillStyle = sky; ctx.fillRect(-30, -30, W + 60, H + 60);
  // 별: 반짝반짝 (새벽이면 흐려지고, 잠든 결말이면 더 많아진다)
  const count = 70 + Math.round(m.deep * 50);
  for (let i = 0; i < count; i++) {
    const x = hash(i * 3.7) * W, y = hash(i * 9.1) * 520, tw = .5 + .5 * Math.sin(now * (1.2 + hash(i) * 2.4) + i);
    const a = (.35 + tw * .65) * (1 - m.dawn * .8);
    if (a < .05) continue;
    ctx.globalAlpha = a; ctx.fillStyle = i % 7 === 0 ? COLOR.mintLight : '#fff7dd';
    const r = .8 + hash(i * 1.3) * 1.6;
    if (i % 11 === 0) { A.starPath(ctx, x, y, r * 2.6, now * .2 + i, 4, .3); ctx.fill(); }
    else { circle(ctx, x, y, r); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  // 별똥별 (가끔)
  const cyc = Math.floor(now / 7), u = (now % 7) / 1.1;
  if (u < 1 && !reduced) {
    const sx = 80 + hash(cyc) * 380, sy = 30 + hash(cyc + 3) * 120;
    ctx.strokeStyle = `rgba(255,247,221,${(1 - u) * .8})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx + u * 160, sy + u * 60); ctx.lineTo(sx + u * 160 - 50, sy + u * 60 - 19); ctx.stroke();
  }
  // 달 (똑딱 경 뒤)
  const glow = ctx.createRadialGradient(MOON.x, MOON.y, MOON.r * .6, MOON.x, MOON.y, MOON.r * 2.1);
  glow.addColorStop(0, `rgba(255,240,200,${.35 * (1 - m.dawn * .6)})`); glow.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = glow; ctx.fillRect(MOON.x - MOON.r * 2.2, MOON.y - MOON.r * 2.2, MOON.r * 4.4, MOON.r * 4.4);
  ctx.save(); ctx.globalAlpha = 1 - m.dawn * .45;
  const mg = ctx.createRadialGradient(MOON.x - 24, MOON.y - 26, 8, MOON.x, MOON.y, MOON.r);
  mg.addColorStop(0, '#fffaf0'); mg.addColorStop(1, '#f2deaa');
  circle(ctx, MOON.x, MOON.y, MOON.r); ctx.fillStyle = mg; ctx.fill();
  ctx.fillStyle = 'rgba(205,180,130,.35)';
  for (const [dx, dy, r] of [[-30, 18, 14], [22, -30, 10], [30, 26, 18], [-6, -8, 7], [-40, -28, 6]]) { circle(ctx, MOON.x + dx, MOON.y + dy, r); ctx.fill(); }
  if (m.deep > .05) {   // 잠든 결말: 달도 웃는다
    ctx.globalAlpha = m.deep; ctx.strokeStyle = 'rgba(120,90,60,.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(MOON.x - 26, MOON.y - 12, 8, Math.PI * .1, Math.PI * .9); ctx.moveTo(MOON.x + 34, MOON.y - 12); ctx.arc(MOON.x + 26, MOON.y - 12, 8, Math.PI * .1, Math.PI * .9); ctx.stroke();
    ctx.beginPath(); ctx.arc(MOON.x, MOON.y + 14, 16, Math.PI * .15, Math.PI * .85); ctx.stroke();
  }
  ctx.restore();
  // 얇은 구름
  ctx.fillStyle = `rgba(150,170,230,${.12 + m.dawn * .2})`;
  for (let i = 0; i < 4; i++) {
    const x = ((i * 233 + now * (6 + i * 2)) % 1100) - 200, y = 60 + i * 70;
    roundRect(ctx, x, y, 180 + i * 30, 14, 7); ctx.fill(); roundRect(ctx, x + 40, y - 9, 110, 12, 6); ctx.fill();
  }
}
// 배경의 커다란 황동 톱니: 시간 빠르기에 맞춰 돈다 (서로 맞물린 것은 반대로)
const BACK_GEARS = [
  { x: 52, y: 150, r: 116, teeth: 20, dir: 1 }, { x: 150, y: 298, r: 64, teeth: 12, dir: -1 },
  { x: 40, y: 470, r: 92, teeth: 16, dir: 1 }, { x: 560, y: 470, r: 80, teeth: 14, dir: -1 },
  { x: 540, y: 112, r: 58, teeth: 11, dir: 1 }, { x: 798, y: 370, r: 96, teeth: 17, dir: -1 },
];
function drawBackGears(ctx, g) {
  const flow = g.flow, rewind = g.mode === 'dodge' && g.attack?.name === 'rewind' && g.attack.rewinding ? -1 : 1;
  const st = tempoState(g), tint = st === 'fast' ? COLOR.coralDark : st === 'slow' || st === 'wind' ? COLOR.mintDark : COLOR.brassDark;
  for (const [i, G] of BACK_GEARS.entries()) {
    const rot = (flow * 60 / G.r) * G.dir * rewind + i;
    ctx.save(); ctx.globalAlpha = .5;
    A.drawGear(ctx, G.x, G.y, G.r, G.teeth, rot, { fill: mix(COLOR.brassDeep, tint, .25), stroke: '#2a1f3a', width: 3, spokes: 5, cut: 'rgba(10,14,40,.7)', shade: 'rgba(0,0,0,.25)', holeFill: '#2a1f3a' });
    ctx.restore();
  }
}
function drawTown(ctx, view) {
  const m = fx.mood;
  // 먼 마을 지붕 실루엣과 따뜻한 창문 불빛
  const base = 600;
  ctx.fillStyle = mix(mix('#141c45', '#5a3c66', m.dawn), '#0b112e', m.deep);
  ctx.beginPath(); ctx.moveTo(-10, H + 10);
  const roofs = [[-10, 40, 26], [30, 54, 44], [84, 40, 30], [124, 60, 50], [184, 44, 34], [228, 58, 28], [286, 46, 46], [332, 62, 30], [394, 40, 40], [434, 56, 26], [490, 44, 48], [534, 70, 34], [604, 50, 40], [654, 60, 30], [714, 46, 46], [760, 60, 36]];
  for (const [x, w, h] of roofs) { ctx.lineTo(x, base - h * .4); ctx.lineTo(x + w / 2, base - h); ctx.lineTo(x + w, base - h * .4); }
  ctx.lineTo(W + 10, H + 10); ctx.closePath(); ctx.fill();
  for (const [i, [x, w, h]] of roofs.entries()) {
    for (let j = 0; j < 3; j++) {
      if (hash(i * 5 + j) < .45) continue;
      const on = .55 + .45 * Math.sin(now * (.6 + hash(i + j) * .8) + i * 2);
      ctx.fillStyle = `rgba(255,214,120,${(.5 + on * .4) * (1 - m.dawn * .6)})`;
      ctx.fillRect(x + 8 + j * (w - 16) / 3, base - h * .4 + 8 + (j % 2) * 10, 6, 7);
    }
  }
  if (view === 'title') return;
}
// 똑딱 경이 서 있는 시계탑 난간
function drawLedge(ctx) {
  const x0 = 532, y0 = BOSS_AT.y - 6;
  ctx.fillStyle = '#26305c'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(W + 10, y0); ctx.lineTo(W + 10, H + 10); ctx.lineTo(x0 - 20, H + 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.brassGrad(ctx, 0, y0 - 8, 0, y0 + 8); roundRect(ctx, x0 - 8, y0 - 6, W - x0 + 20, 14, 6); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(10,14,40,.5)'; ctx.lineWidth = 2;
  for (let x = x0 + 10; x < W; x += 34) { ctx.beginPath(); ctx.moveTo(x, y0 + 14); ctx.lineTo(x - 6, H); ctx.stroke(); }
}

// ---------- 시계판 ----------
function drawClock(ctx, g, k, view) {
  const { x, y, r } = ARENA, st = view === 'battle' ? tempoState(g) : 'normal';
  // 바깥 테두리 (황동)
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  circle(ctx, x, y, r + 20); ctx.fillStyle = A.brassGrad(ctx, x - r, y - r, x + r, y + r, COLOR.brassLight, COLOR.brass, COLOR.brassDeep); ctx.fill();
  ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = INK; circle(ctx, x, y, r + 20); ctx.stroke();
  ctx.lineWidth = 3; circle(ctx, x, y, r + 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,190,.6)'; ctx.lineWidth = 2; circle(ctx, x, y, r + 15); ctx.stroke();
  // 둘레의 작은 뻐꾸기 문 12개
  const doors = view === 'battle' ? g.hazards.filter(h => h.kind === 'door') : [];
  for (let n = 1; n <= 12; n++) {
    const a = C.clockAngle(n), dx = x + Math.cos(a) * (r + 11), dy = y + Math.sin(a) * (r + 11);
    const d = doors.find(h => h.num === n), open = d ? clamp(d.age / Math.max(.2, d.delay * .6), 0, 1) : 0;
    ctx.save(); ctx.translate(dx, dy); ctx.rotate(a + Math.PI / 2);
    roundRect(ctx, -8, -6, 16, 13, 6); ctx.fillStyle = open > 0 ? '#120c24' : COLOR.brassDeep; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    if (open > 0) {
      ctx.save(); ctx.translate(-8, 0); ctx.scale(1 - open * .85, 1); roundRect(ctx, 0, -6, 16, 13, 5); ctx.fillStyle = COLOR.coral; ctx.fill(); ctx.stroke(); ctx.restore();
      if (Math.floor(now * 10) % 2) { ctx.strokeStyle = COLOR.coral; ctx.lineWidth = 3; roundRect(ctx, -11, -9, 22, 19, 8); ctx.stroke(); }
    } else { circle(ctx, 4, 1, 1.6); ctx.fillStyle = COLOR.brassLight; ctx.fill(); }
    ctx.restore();
  }
  // 시계판 (크림색). 빠르면 따뜻하게, 느리면 민트빛으로 물든다
  const face = ctx.createRadialGradient(x - 40, y - 50, 20, x, y, r);
  face.addColorStop(0, COLOR.creamLight); face.addColorStop(.75, COLOR.cream); face.addColorStop(1, COLOR.creamDark);
  circle(ctx, x, y, r); ctx.fillStyle = face; ctx.fill();
  const tintA = st === 'fast' ? clamp((g.speed - 1) * .35, 0, .18) : st === 'slow' ? clamp((1 - g.speed) * .45, 0, .2) : st === 'wind' ? .16 : st === 'rewind' ? .16 : 0;
  if (tintA > 0) { circle(ctx, x, y, r); ctx.fillStyle = TEMPO_COLOR[st]; ctx.globalAlpha = tintA; ctx.fill(); ctx.globalAlpha = 1; }
  // 무늬: 가운데 햇살 줄무늬와 안쪽 고리
  ctx.save(); circle(ctx, x, y, r); ctx.clip();
  ctx.strokeStyle = 'rgba(160,130,80,.16)'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 48; i++) { const a = i * TAU / 48; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 26, y + Math.sin(a) * 26); ctx.lineTo(x + Math.cos(a) * 150, y + Math.sin(a) * 150); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(29,24,56,.22)'; ctx.lineWidth = 2; circle(ctx, x, y, 150); ctx.stroke(); circle(ctx, x, y, 60); ctx.stroke();
  ctx.strokeStyle = 'rgba(29,24,56,.4)';
  for (let i = 0; i < 60; i++) {
    const a = -Math.PI / 2 + i * TAU / 60, big = i % 5 === 0;
    ctx.lineWidth = big ? 3 : 1.4;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4)); ctx.lineTo(x + Math.cos(a) * (r - (big ? 16 : 10)), y + Math.sin(a) * (r - (big ? 16 : 10))); ctx.stroke();
  }
  drawNumerals(ctx, g, view);
}
function drawNumerals(ctx, g, view) {
  const glows = view === 'battle' ? g.hazards.filter(h => h.kind === 'glow' || h.kind === 'sector' || h.kind === 'safe') : [];
  const target = g.mode === 'bell' && g.bell ? g.bell.target : null;
  for (let n = 1; n <= 12; n++) {
    const p = numPos(n);
    let fill = COLOR.navy, halo = null, scale = 1;
    const sec = glows.find(h => h.num === n && h.kind === 'sector'), safe = glows.find(h => h.num === n && h.kind === 'safe'), gl = glows.find(h => h.num === n && h.kind === 'glow');
    if (safe) { halo = COLOR.mint; fill = COLOR.mintDark; scale = 1.12; }
    if (gl) { const u = clamp(gl.age / gl.delay, 0, 1); halo = COLOR.gold; fill = Math.floor(now * 12) % 2 ? COLOR.coralDark : COLOR.navy; scale = 1 + u * .3; }
    if (sec) { const u = clamp(1 - (sec.delay - sec.age), 0, 1); if (u > 0) { halo = sec.age >= sec.delay ? '#fff6c8' : COLOR.gold; fill = COLOR.coralDark; scale = 1 + u * .25; } }
    if (target === n) { halo = COLOR.gold; fill = COLOR.navy; scale = 1.25 + Math.sin(now * 8) * .06; }
    if (halo) {
      ctx.save(); ctx.globalAlpha = .85; ctx.shadowColor = halo; ctx.shadowBlur = 18;
      circle(ctx, p.x, p.y, 19 * scale); ctx.fillStyle = halo; ctx.fill(); ctx.restore();
      circle(ctx, p.x, p.y, 19 * scale); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    }
    ctx.font = font(Math.round(27 * scale), 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = fill; ctx.fillText(String(n), p.x, p.y + 1.5);
  }
}
// 장식 바늘: 공격 바늘이 없을 때 지금 시각을 보여 준다. 자정 장면에서는 12시로 달려간다.
function drawFaceHands(ctx, g, at = null) {
  if (g.mode === 'bell') return;
  if (at) { handShape(ctx, ARENA.x, ARENA.y, C.clockAngle(at[0]), 100, 14, COLOR.navy, 'hour'); handShape(ctx, ARENA.x, ARENA.y, -Math.PI / 2 + at[1] / 60 * TAU, 168, 9, COLOR.navy, 'minute'); hub(ctx); return; }
  if (g.mode === 'dodge' && g.hazards.some(h => h.kind === 'hand')) { hub(ctx); return; }
  let hourA, minA;
  const base = 11 * 60 + 52 + (g.t / 6) % 7;   // 밤 11시 52분쯤에서 천천히 간다
  hourA = C.clockAngle(base / 60); minA = -Math.PI / 2 + (base % 60) / 60 * TAU;
  if (g.mode === 'cine' && g.cine?.kind === 'midnight') { const u = ease(g.cine.t / 1); hourA = lerp(hourA, -Math.PI / 2, u); minA = lerp(minA, -Math.PI / 2 + TAU, u); }
  else if (g.act === 2 && g.mode !== 'title') { const b2 = (g.t * 3) % 60; hourA = C.clockAngle(12 + b2 / 60); minA = -Math.PI / 2 + b2 / 60 * TAU * 4; }
  ctx.save(); ctx.globalAlpha = g.mode === 'dodge' || g.mode === 'gameover' || g.mode === 'down' ? .18 : .9;
  handShape(ctx, ARENA.x, ARENA.y, hourA, 100, 14, COLOR.navy, 'hour');
  handShape(ctx, ARENA.x, ARENA.y, minA, 168, 9, COLOR.navy, 'minute');
  ctx.restore();
  hub(ctx);
}
function hub(ctx) { circle(ctx, ARENA.x, ARENA.y, 15); A.circle(ctx, ARENA.x, ARENA.y, 15); ctx.fillStyle = A.brassGrad(ctx, ARENA.x - 15, ARENA.y - 15, ARENA.x + 15, ARENA.y + 15); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); circle(ctx, ARENA.x, ARENA.y, 5); ctx.fillStyle = COLOR.navy; ctx.fill(); }
// 바늘 모양: 가운데 축에서 len 까지. 시침은 끝이 삽 모양, 분침은 열린 고리 장식, 초침은 가늘고 꼬리가 있다.
function handShape(ctx, x, y, a, len, w, fill, style, edge = null) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (style === 'second') {
    ctx.moveTo(-26, -w * .5); ctx.lineTo(len - 10, -w * .4); ctx.lineTo(len, 0); ctx.lineTo(len - 10, w * .4); ctx.lineTo(-26, w * .5); ctx.closePath();
  } else if (style === 'hour') {
    ctx.moveTo(-14, -w * .5); ctx.lineTo(len - 30, -w * .5); ctx.quadraticCurveTo(len - 22, -w * 1.5, len - 12, -w); ctx.lineTo(len, 0); ctx.lineTo(len - 12, w); ctx.quadraticCurveTo(len - 22, w * 1.5, len - 30, w * .5); ctx.lineTo(-14, w * .5); ctx.closePath();
  } else {
    ctx.moveTo(-18, -w * .5); ctx.lineTo(len - 14, -w * .35); ctx.lineTo(len, 0); ctx.lineTo(len - 14, w * .35); ctx.lineTo(-18, w * .5); ctx.closePath();
  }
  if (edge) { ctx.save(); ctx.shadowColor = edge; ctx.shadowBlur = 14; ctx.lineWidth = 7; ctx.strokeStyle = edge; ctx.stroke(); ctx.restore(); }
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  if (style === 'minute' && len > 120) { circle(ctx, len * .62, 0, w * .9); ctx.fillStyle = COLOR.cream; ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); }
  if (style === 'second') { circle(ctx, -20, 0, w * 1.3); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); }
  ctx.restore();
}

// ---------- 위험 그리기 ----------
const lx = (h, k) => lerp(h.px ?? h.x, h.x, k), ly = (h, k) => lerp(h.py ?? h.y, h.y, k);
const warnU = h => clamp(h.age / Math.max(.01, h.delay), 0, 1);
function clipFace(ctx) { ctx.save(); circle(ctx, ARENA.x, ARENA.y, ARENA.r); ctx.clip(); }
function drawHazardsUnder(ctx, g, k) {
  clipFace(ctx);
  for (const h of g.hazards) {
    switch (h.kind) {
      case 'safe': {
        ctx.globalAlpha = .26 + Math.sin(now * 6) * .06;
        ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.arc(h.x, h.y, ARENA.r, h.a - h.hw, h.a + h.hw); ctx.closePath();
        ctx.fillStyle = COLOR.mint; ctx.fill(); ctx.globalAlpha = 1;
        break;
      }
      case 'sector': {
        const lead = h.delay - h.age, live = h.age >= h.delay;
        if (!live && lead > 1.1) break;
        ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.arc(h.x, h.y, h.r1, h.a - h.hw, h.a + h.hw); ctx.closePath();
        if (live) {
          const u = (h.age - h.delay) / h.hold;
          ctx.fillStyle = u < 1 ? `rgba(255,246,200,${.95 - u * .3})` : `rgba(255,210,94,${Math.max(0, .5 - (u - 1) * 2)})`; ctx.fill();
          ctx.strokeStyle = COLOR.coral; ctx.lineWidth = 4; ctx.stroke();
        } else {
          const u = clamp(1 - lead / 1.1, 0, 1);
          ctx.fillStyle = `rgba(255,111,97,${.12 + u * .3})`; ctx.fill();
          ctx.save(); ctx.clip(); ctx.strokeStyle = `rgba(200,66,58,${.25 + u * .3})`; ctx.lineWidth = 4;
          for (let i = -12; i < 12; i++) { const o = i * 16 + (now * 60 % 16); ctx.beginPath(); ctx.moveTo(h.x - 260 + o, h.y - 260); ctx.lineTo(h.x + 260 + o, h.y + 260); ctx.stroke(); }
          ctx.restore();
        }
        break;
      }
      case 'arc': {
        // 시계추가 지나갈 길: 그림자 띠
        const left = h.ttl - h.age, u = clamp(h.age / .5, 0, 1);
        ctx.lineWidth = h.w; ctx.strokeStyle = `rgba(18,29,68,${.16 + u * .18 + (left < 1.6 ? Math.sin(now * 20) * .05 : 0)})`;
        ctx.beginPath(); ctx.arc(h.x, h.y, h.L, Math.PI * .5 - 1.2, Math.PI * .5 + 1.2); ctx.stroke();
        ctx.setLineDash([10, 9]); ctx.lineWidth = 2.5; ctx.strokeStyle = `rgba(200,66,58,${.5 + u * .4})`;
        for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(h.x, h.y, h.L + side * h.w / 2, Math.PI * .5 - 1.2, Math.PI * .5 + 1.2); ctx.stroke(); }
        ctx.setLineDash([]);
        break;
      }
      case 'lane': {
        const u = warnU(h);
        if (h.style === 'dash') {
          const dx = h.x2 - h.x, dy = h.y2 - h.y, len = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
          ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(a);
          ctx.fillStyle = `rgba(255,111,97,${.14 + u * .2})`; ctx.fillRect(0, -h.w / 2, len, h.w);
          ctx.strokeStyle = `rgba(200,66,58,${.5 + u * .4})`; ctx.lineWidth = 2.5; ctx.setLineDash([12, 8]); ctx.lineDashOffset = -now * 60;
          ctx.beginPath(); ctx.moveTo(0, -h.w / 2); ctx.lineTo(len, -h.w / 2); ctx.moveTo(0, h.w / 2); ctx.lineTo(len, h.w / 2); ctx.stroke(); ctx.setLineDash([]);
          for (let s = 30; s < len; s += 44) { ctx.globalAlpha = .4 + u * .5; A.drawArrow(ctx, s + (now * 80 % 44), 0, 'right', 14, COLOR.coral, null); }
          ctx.globalAlpha = 1; ctx.restore();
        } else {
          ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.a);
          ctx.strokeStyle = `rgba(200,66,58,${.5 + u * .4})`; ctx.lineWidth = 3; ctx.setLineDash([6, 7]); ctx.lineDashOffset = -now * 40;
          ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(h.len, 0); ctx.stroke(); ctx.setLineDash([]);
          A.drawArrow(ctx, h.len, 0, 'right', 18, COLOR.coral, INK);
          ctx.restore();
        }
        break;
      }
      case 'zone': {
        if (h.style !== 'screw') break;
        const u = warnU(h), live = h.age >= h.delay;
        ctx.fillStyle = live ? 'rgba(255,111,97,.55)' : `rgba(18,29,68,${.12 + u * .3})`;
        A.circle(ctx, h.x, h.y, h.r * (.35 + u * .65)); ctx.fill();
        ctx.strokeStyle = `rgba(200,66,58,${.4 + u * .5})`; ctx.lineWidth = 2.5; ctx.setLineDash([6, 6]);
        circle(ctx, h.x, h.y, h.r); ctx.stroke(); ctx.setLineDash([]);
        break;
      }
      case 'ring': drawRing(ctx, h, k); break;
      case 'gapmark': {
        const y = ly(h, k), pulse = Math.sin(now * 8) * 4;
        ctx.save(); ctx.globalAlpha = .9; A.drawArrow(ctx, h.x - 16 + pulse, y, 'left', 26, COLOR.mint, INK); ctx.restore();
        break;
      }
      case 'spiral': {
        // 되감기 길: 멈춘 뒤에는 지나온 길이 흐리게 보인다
        if (h.phase === 'hold' || h.phase === 'back') {
          ctx.strokeStyle = `rgba(122,102,209,${h.phase === 'hold' ? .45 + Math.sin(now * 14) * .15 : .3})`; ctx.lineWidth = 6; ctx.setLineDash([3, 9]); ctx.lineCap = 'round';
          ctx.beginPath();
          for (let i = 0; i <= 24; i++) { const s = h.s * i / 24, r = h.r0 + h.v * s, a = h.a0 + h.w * s; ctx.lineTo(h.cx + Math.cos(a) * r, h.cy + Math.sin(a) * r); }
          ctx.stroke(); ctx.setLineDash([]);
        }
        break;
      }
      default:
    }
  }
  ctx.restore();
}
function drawRing(ctx, h, k) {
  if (h.age < h.delay) return;
  const r = lerp(h.pr ?? h.r, h.r, k), fade = h.max ? clamp((h.max - r) / 40, 0, 1) : 1;
  const segs = [];
  let a0 = 0, gaps = h.gaps.map(gp => ({ a: gp.a, half: Math.min(Math.PI, gp.w / 2 / Math.max(r, 1)) }));
  if (gaps.some(gp => gp.half >= Math.PI)) return;
  gaps = gaps.sort((p, q) => p.a - q.a);
  const gp = gaps[0]; a0 = gp.a + gp.half; segs.push([a0, gp.a - gp.half + TAU]);
  ctx.globalAlpha = fade;
  for (const [s0, s1] of segs) {
    ctx.lineCap = 'round';
    ctx.lineWidth = h.th + 6; ctx.strokeStyle = 'rgba(200,66,58,.55)'; ctx.beginPath(); ctx.arc(h.x, h.y, r, s0, s1); ctx.stroke();
    ctx.lineWidth = h.th; ctx.strokeStyle = COLOR.gold; ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff6c8'; ctx.stroke();
  }
  // 틈 양쪽 끝에 민트 표시
  for (const q of gaps) for (const side of [-1, 1]) { const a = q.a + side * q.half; circle(ctx, h.x + Math.cos(a) * r, h.y + Math.sin(a) * r, h.th * .55); ctx.fillStyle = COLOR.mint; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); }
  ctx.globalAlpha = 1;
}
function drawHazardHands(ctx, g, k) {
  const hands = g.hazards.filter(h => h.kind === 'hand');
  if (!hands.length) return;
  const order = { hour: 0, minute: 1, second: 2 };
  hands.sort((p, q) => order[p.style] - order[q.style]);
  for (const h of hands) {
    const a = lerp(h.pa ?? h.a, h.a, k), live = h.age >= h.delay;
    ctx.save();
    if (h.fade != null) ctx.globalAlpha = clamp(1 - (h.age - h.fade) / .4, 0, 1);
    if (!live) ctx.globalAlpha = .35 + (Math.floor(now * 8) % 2) * .35;
    const warnBlink = h.warn && Math.floor(now * 12) % 2;
    const fill = h.style === 'second' ? COLOR.coralDark : COLOR.navy;
    handShape(ctx, h.x, h.y, a, h.r1, h.th, warnBlink ? COLOR.creamLight : fill, h.style, live ? (warnBlink ? COLOR.mint : 'rgba(255,111,97,.8)') : null);
    ctx.restore();
  }
  hub(ctx);
}
function drawPendulumRods(ctx, g, k) {
  for (const h of g.hazards) {
    if (h.style !== 'bob') continue;
    const x = lx(h, k), y = ly(h, k);
    if (y < -200) continue;
    ctx.strokeStyle = 'rgba(29,24,56,.45)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(h.ax, h.ay); ctx.lineTo(x, y); ctx.stroke();
    ctx.strokeStyle = 'rgba(217,164,65,.55)'; ctx.lineWidth = 3; ctx.stroke();
  }
}
function drawHazardsOver(ctx, g, k) {
  for (const h of g.hazards) {
    const x = lx(h, k), y = ly(h, k), live = h.age >= h.delay, u = warnU(h);
    switch (h.kind) {
      case 'ball': {
        if (h.style === 'pellet') {
          if (!live) { ctx.globalAlpha = .45 + (Math.floor(now * 12) % 2) * .45; A.drawPellet(ctx, x, y, h.r * (.6 + u * .4), now, .3); ctx.globalAlpha = 1; }
          else A.drawPellet(ctx, x, y, h.r, now, 1);
        } else if (h.style === 'gear') {
          const rot = (h.age - h.delay) * Math.hypot(h.vx, h.vy) / h.r * (h.vx >= 0 ? 1 : -1);
          if (!live) ctx.globalAlpha = .5 + (Math.floor(now * 10) % 2) * .4;
          circle(ctx, x, y, h.r + 3); ctx.fillStyle = 'rgba(255,111,97,.35)'; ctx.fill();
          A.drawGear(ctx, x, y, h.r, h.teeth, rot, { fill: A.brassGrad(ctx, x - h.r, y - h.r, x + h.r, y + h.r, '#ffd9a0', COLOR.coral, COLOR.coralDark), spokes: h.r > 22 ? 4 : 0 });
          ctx.globalAlpha = 1;
        } else if (h.style === 'bird') {
          if (!live) break;
          A.drawCuckoo(ctx, x, y, Math.atan2(h.vy, h.vx), now, 1.05);
        } else if (h.style === 'screw') {
          if (!live) break;
          const left = h.ttl - h.age, out = left < .35 ? left / .35 : 1;
          ctx.globalAlpha = out; A.drawScrew(ctx, x, y - (1 - out) * 20, h.r, h.spin + (1 - out) * 6, h.big); ctx.globalAlpha = 1;
        } else if (h.style === 'bob') {
          A.drawBob(ctx, x, y, h.r, now);
        } else if (h.style === 'cog') {
          clipFace(ctx);
          const rot = h.age * 95 / h.r * h.spinDir;
          A.drawGear(ctx, x, y, h.r, h.teeth, rot, { fill: A.brassGrad(ctx, x - h.r, y - h.r, x + h.r, y + h.r, '#f0c680', '#b98232', COLOR.brassDeep), spokes: 5, width: 3.5 });
          ctx.restore();
        }
        break;
      }
      case 'zone': {
        // 떨어지는 나사: 그림자 위로 하늘에서 내려온다
        if (h.style === 'screw' && !live) { const fall = (1 - u) * 240; A.drawScrew(ctx, h.x, h.y - fall, h.big ? 15 : 10, now * 8, h.big); }
        break;
      }
      case 'spiral': {
        if (h.phase === 'wait') { ctx.globalAlpha = .4 + (Math.floor(now * 12) % 2) * .4; }
        const back = h.phase === 'back' || h.phase === 'hold';
        circle(ctx, h.x, h.y, h.r + 3); ctx.fillStyle = back ? 'rgba(122,102,209,.45)' : 'rgba(255,111,97,.35)'; ctx.fill();
        circle(ctx, h.x, h.y, h.r); ctx.fillStyle = back ? COLOR.lilac : COLOR.coral; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
        ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.a0 + h.w * h.s + (h.v < 0 ? Math.PI : 0)); ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-2, -3); ctx.lineTo(-2, 3); ctx.closePath(); ctx.fill(); ctx.restore();
        ctx.globalAlpha = 1;
        break;
      }
      case 'star': {
        if (!live) break;
        const left = h.ttl - h.age, a = left < .8 ? (Math.floor(now * 10) % 2 ? .4 : 1) : 1;
        ctx.globalAlpha = a;
        ctx.save(); ctx.shadowColor = COLOR.mint; ctx.shadowBlur = 14; A.drawStar(ctx, x, y + Math.sin(now * 4 + h.id) * 2, h.r, now * 1.5 + h.id, COLOR.mint); ctx.restore();
        ctx.globalAlpha = 1;
        break;
      }
      default:
    }
  }
}

// ---------- 째깍이와 똑딱 경 ----------
function drawHero(ctx, g, k) {
  const m = g.mouse, x = lerp(m.px, m.x, k), y = lerp(m.py, m.y, k);
  if (g.mode === 'down' || g.mode === 'gameover') {
    const u = clamp(g.modeT / .9, 0, 1), hop = g.mode === 'down' ? Math.sin(u * Math.PI) * 70 : 0;
    shadow(ctx, x, y + 12, 16);
    A.drawMouse(ctx, x, y - hop, { t: now, dir: m.face, down: true, key: m.key });
    return;
  }
  const inv = m.inv > 0 && g.mode === 'dodge' ? (Math.floor(now * 16) % 2 ? .35 : 1) : 1;
  shadow(ctx, x, y + 12, 15);
  if (m.winding) { ctx.save(); ctx.globalAlpha = .35 + Math.sin(now * 20) * .1; circle(ctx, x, y, 26); ctx.fillStyle = COLOR.mint; ctx.fill(); ctx.restore(); }
  A.drawMouse(ctx, x, y, { t: now, dir: m.face, moving: m.moving, key: m.key, winding: m.winding, alpha: inv, cheer: g.mode === 'react' && g.react?.kind === 'snack' });
  if (g.mode === 'dodge') { circle(ctx, x, y, 3.6); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = COLOR.mintDark; ctx.stroke(); }
  if (fx.munch && now - fx.munch.born < 1.1 && g.mode === 'react') A.drawSnackIcon(ctx, fx.munch.id, x + 20 * m.face, y - 6, .55);
}
function shadow(ctx, x, y, r) { ctx.fillStyle = 'rgba(18,29,68,.22)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * .35, 0, 0, TAU); ctx.fill(); }
// 똑딱 경의 졸음 움직임: 꾸벅 졸다가 깜짝 깨고, 가끔 하품한다
function bossMotion(g) {
  const b = g.boss, face = b.face, t = now;
  let nod = 0, yawn = 0;
  if (face === 'sleepy') {
    const c = t % 5.2;
    if (c > 3.4 && c < 4.5) nod = ease((c - 3.4) / .9);
    else if (c >= 4.5 && c < 4.7) nod = 1 - (c - 4.5) / .2;
    const y2 = (t + 2.1) % 9;
    if (y2 < 1.6) yawn = Math.sin(y2 / 1.6 * Math.PI);
  } else if (face === 'asleep') nod = .7 + Math.sin(t * 1.4) * .15;
  return { nod, yawn };
}
function drawBoss(ctx, g) {
  const b = g.boss, { nod, yawn } = bossMotion(g);
  const keySpeed = g.mode === 'title' ? 1 : g.act === 2 ? 5 : 2.4;
  const glow = g.act === 2 && g.mode !== 'title' ? .45 + Math.sin(now * 5) * .2 : 0;
  shadow(ctx, BOSS_AT.x, BOSS_AT.y - 2, 70);
  A.drawKnight(ctx, BOSS_AT.x, BOSS_AT.y, { t: now, face: b.face, nod, yawn, pose: b.pose, hurt: b.hurt, jolt: b.jolt, key: g.flow * keySpeed, glow: b.face === 'startled' || b.face === 'smug' ? glow : 0 });
  if (b.face === 'asleep' || (b.face === 'sleepy' && nod > .5)) zzz(ctx, BOSS_AT.x - 30, BOSS_AT.y - 320);
  drawBubble(ctx, g);
}
function zzz(ctx, x, y) {
  for (let i = 0; i < 3; i++) {
    const u = (now * .5 + i / 3) % 1;
    ctx.globalAlpha = Math.sin(u * Math.PI);
    label(ctx, 'Z', x - u * 40 - i * 4, y - u * 60, { size: 16 + i * 6, fill: COLOR.lilac, width: 4 });
  }
  ctx.globalAlpha = 1;
}
function drawBubble(ctx, g) {
  const B = g.bubble;
  if (!B) return;
  if (B.hero) {   // 째깍이 혼잣말: 머리 위 작은 말풍선
    const m = g.mouse; ctx.font = font(14, 800);
    const w = ctx.measureText(B.text).width + 24, x = clamp(m.x - w / 2, ARENA.x - 190, ARENA.x + 190 - w), y = m.y - 62;
    roundRect(ctx, x, y, w, 30, 15); ctx.fillStyle = COLOR.creamLight; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(B.text, x + w / 2, y + 16);
    return;
  }
  ctx.font = font(15, 800);
  const lines = A.wrap(ctx, B.text, BUBBLE.w - 24).slice(0, 4), h = 20 + lines.length * 20;
  const x = BUBBLE.x, y = BUBBLE.bottom - h, appear = g.mode === 'turn' ? 1 : clamp(B.t * 4, 0, 1);
  ctx.save(); ctx.globalAlpha = appear;
  roundRect(ctx, x, y, BUBBLE.w, h, 16); ctx.fillStyle = COLOR.creamLight; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + BUBBLE.w - 34, y + h - 2); ctx.lineTo(x + BUBBLE.w + 6, y + h + 30); ctx.lineTo(x + BUBBLE.w - 6, y + h - 2); ctx.closePath(); ctx.fillStyle = COLOR.creamLight; ctx.fill(); ctx.stroke();
  ctx.fillRect(x + BUBBLE.w - 32, y + h - 5, 25, 5);
  ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  lines.forEach((line, i) => ctx.fillText(line, x + 12, y + 20 + i * 20));
  ctx.restore();
}
// 결말 그림: 이겼다 = 새벽, 앉아서 어질어질한 똑딱 경과 열쇠를 든 째깍이 / 잠들었다 = 웃는 달, 누워 자는 똑딱 경
function drawEndingCast(ctx, g, kind) {
  const c = g.mode === 'cine' ? g.cine : null;
  if (kind === 'win') {
    shadow(ctx, BOSS_AT.x, BOSS_AT.y - 2, 76);
    A.drawKnight(ctx, BOSS_AT.x, BOSS_AT.y, { t: now, face: 'dizzy', sit: true, noKey: true, hurt: c ? clamp(1.6 - c.t, 0, .6) : 0 });
    // 똑딱 경 머리 위를 도는 작은 톱니
    for (let i = 0; i < 3; i++) { const a = now * 3 + i * TAU / 3; A.drawGear(ctx, BOSS_AT.x + Math.cos(a) * 46, BOSS_AT.y - 270 + Math.sin(a) * 12, 9, 8, now * 4, { spokes: 0 }); }
    drawFaceHands(ctx, g, [5.67, 40]);
    const mx = ARENA.x, my = ARENA.y - 70;
    if (g.mode !== 'ending') {
      shadow(ctx, mx, my + 12, 15);
      A.drawMouse(ctx, mx, my, { t: now, dir: 1, cheer: true, key: now * 6 });
      keyTrophy(ctx, mx + 4, my - 46 - Math.abs(Math.sin(now * 6)) * 6);
    }
    if (!reduced && Math.floor(now * 8) !== fx.cineMark.conf) { fx.cineMark.conf = Math.floor(now * 8); part({ kind: hash(now) > .5 ? 'gear' : 'star', x: hash(now * 3) * W, y: -10, vx: (hash(now * 5) - .5) * 40, vy: 60, gy: 40, life: 4, size: 6, color: [COLOR.gold, COLOR.mint, COLOR.coralLight][Math.floor(hash(now * 7) * 3)], spin: 4 }); }
  } else {
    drawFaceHands(ctx, g, [12.5, 31]);
    // 난간 위에 누워 잔다: 머리는 왼쪽 베개 위, 발은 오른쪽 끝
    const x = 800, y = 506;
    shadow(ctx, 700, 552, 110);
    roundRect(ctx, 566, 500, 80, 40, 18); ctx.fillStyle = COLOR.creamLight; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    A.drawKnight(ctx, x, y, { t: now, face: 'asleep', lie: true, scale: .72, cap: true, nod: .25, noKey: true });
    // 손수건 이불
    ctx.save(); ctx.translate(718, 506); ctx.rotate(-.04);
    ctx.beginPath(); ctx.moveTo(-70, -26); ctx.quadraticCurveTo(0, -42, 72, -24); ctx.lineTo(80, 30); ctx.quadraticCurveTo(0, 40, -78, 28); ctx.closePath();
    ctx.fillStyle = COLOR.mintLight; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(42,159,132,.35)';
    for (let i = -6; i < 8; i++) { ctx.fillRect(i * 22, -50, 11, 100); ctx.fillRect(-90, i * 22 - 40, 200, 11); }
    ctx.restore(); ctx.restore();
    zzz(ctx, 620, 440);
    if (g.mode !== 'ending') { shadow(ctx, 548, 554, 14); A.drawMouse(ctx, 548, 540, { t: now, dir: 1, key: now * .8 }); }
    lantern(ctx, 772, 548);
  }
}
function keyTrophy(ctx, x, y) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(now * 3) * .2);
  ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(0, -4); ctx.stroke(); ctx.strokeStyle = COLOR.brass; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = A.brassGrad(ctx, -20, -26, 20, 0); ctx.strokeStyle = INK; ctx.lineWidth = 3;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 12, -12, 11, 9, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.restore();
  A.drawStar(ctx, x + 22, y - 18, 6, now * 3, COLOR.gold);
}
function lantern(ctx, x, y) {
  const fl = .8 + Math.sin(now * 9) * .1 + Math.sin(now * 23) * .05;
  const gl = ctx.createRadialGradient(x, y - 10, 2, x, y - 10, 60); gl.addColorStop(0, `rgba(255,214,120,${.45 * fl})`); gl.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = gl; ctx.fillRect(x - 60, y - 70, 120, 120);
  roundRect(ctx, x - 9, y - 22, 18, 22, 4); ctx.fillStyle = `rgba(255,220,140,${fl})`; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 6, y - 22); ctx.lineTo(x, y - 30); ctx.lineTo(x + 6, y - 22); ctx.stroke();
}

// ---------- 시계판 위 차례 화면 (행동 버튼, 종 치기, 자장가, 간식) ----------
function drawModeOnFace(ctx, g) {
  switch (g.mode) {
    case 'turn': drawActions(ctx, g); break;
    case 'sub': drawSnacks(ctx, g); break;
    case 'bell': drawBellGame(ctx, g); break;
    case 'lull': drawLullGame(ctx, g); break;
    default:
  }
}
function roundButton(ctx, x, y, r, { on = false, dim = false, ring = COLOR.brass } = {}) {
  ctx.save();
  if (dim) ctx.globalAlpha = .45;
  ctx.shadowColor = 'rgba(18,29,68,.35)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
  circle(ctx, x, y, r); ctx.fillStyle = A.brassGrad(ctx, x - r, y - r, x + r, y + r, COLOR.brassLight, ring, COLOR.brassDeep); ctx.fill();
  ctx.restore();
  ctx.save(); if (dim) ctx.globalAlpha = .45;
  circle(ctx, x, y, r); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  const inner = ctx.createRadialGradient(x - r * .3, y - r * .4, 3, x, y, r * .82);
  inner.addColorStop(0, on ? '#2f5f9a' : COLOR.navyLight); inner.addColorStop(1, on ? COLOR.navyMid : COLOR.navy);
  circle(ctx, x, y, r * .8); ctx.fillStyle = inner; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  if (on) { ctx.save(); ctx.strokeStyle = COLOR.mint; ctx.lineWidth = 5; ctx.shadowColor = COLOR.mint; ctx.shadowBlur = 16; circle(ctx, x, y, r + 7 + Math.sin(now * 6) * 2); ctx.stroke(); ctx.restore(); }
}
function drawActions(ctx, g) {
  C.ACTIONS.forEach((act, i) => {
    const c = UI.actions[i], on = g.turn.index === i, bounce = on ? Math.sin(now * 6) * 3 : 0;
    const picked = fx.pick?.index === i && now - fx.pick.born < .3;
    const y = c.y - bounce + (picked ? 4 : 0), r = c.r * (on ? 1.06 : 1);
    const empty = act.id === 'snack' && !C.SNACKS.some(s => g.items[s.id] > 0);
    roundButton(ctx, c.x, y, r, { on, dim: empty });
    if (act.id === 'bell') A.drawBellIcon(ctx, c.x, y - 9, .95, on ? Math.sin(now * 8) * .25 : 0);
    else if (act.id === 'lull') A.drawMoonNote(ctx, c.x - 2, y - 8, .9);
    else A.drawSnackIcon(ctx, 'cheese', c.x, y - 8, 1);
    label(ctx, act.name, c.x, y + 26, { size: 16, fill: on ? COLOR.mintLight : COLOR.creamLight, width: 4 });
  });
}
function drawSnacks(ctx, g) {
  C.SNACKS.forEach((s, i) => {
    const c = UI.snacks[i], on = g.sub.index === i, count = g.items[s.id];
    roundButton(ctx, c.x, c.y - (on ? Math.sin(now * 6) * 3 : 0), c.r * (on ? 1.06 : 1), { on, dim: count <= 0 });
    const y = c.y - (on ? Math.sin(now * 6) * 3 : 0);
    ctx.save(); if (count <= 0) ctx.globalAlpha = .45; A.drawSnackIcon(ctx, s.id, c.x, y - 6, 1); ctx.restore();
    label(ctx, s.name, c.x, y + 24, { size: 13, fill: on ? COLOR.mintLight : COLOR.creamLight, width: 4 });
    roundRect(ctx, c.x + c.r * .45, y - c.r * .95, 34, 22, 11); ctx.fillStyle = count > 0 ? COLOR.coral : '#8c86a3'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    label(ctx, '×' + count, c.x + c.r * .45 + 17, y - c.r * .95 + 11.5, { size: 14, fill: '#fff', width: 3 });
  });
  const b = UI.back;
  roundButton(ctx, b.x, b.y, b.r, {});
  label(ctx, '돌아가기', b.x, b.y + 1, { size: 13, fill: COLOR.creamLight, width: 3 });
}
function drawBellGame(ctx, g) {
  const B = g.bell, ang = B.angle + (B.wait > 0 || B.doneT != null ? 0 : B.speed * (now - g.t));
  // 목표 숫자 쪽으로 빛줄기
  const tp = numPos(B.target), ta = C.clockAngle(B.target);
  ctx.save(); ctx.globalAlpha = .22 + Math.sin(now * 8) * .06;
  ctx.beginPath(); ctx.moveTo(ARENA.x, ARENA.y); ctx.arc(ARENA.x, ARENA.y, ARENA.r, ta - .09, ta + .09); ctx.closePath(); ctx.fillStyle = COLOR.gold; ctx.fill(); ctx.restore();
  A.drawBellIcon(ctx, ARENA.x + Math.cos(ta) * 132, ARENA.y + Math.sin(ta) * 132, .7, Math.sin(now * 9) * .2);
  // 도는 종 바늘
  const stopped = B.stopped && B.wait > 0;
  handShape(ctx, ARENA.x, ARENA.y, ang, 190, 14, stopped ? COLOR.gold : COLOR.navy, 'hour', stopped ? COLOR.gold : COLOR.mint);
  hub(ctx);
  if (fx.ring && now - fx.ring.born < .7) {
    const p = numPos(fx.ring.num), u = (now - fx.ring.born) / .7;
    ctx.globalAlpha = 1 - u; circle(ctx, p.x, p.y, 20 + u * 40); ctx.lineWidth = 6; ctx.strokeStyle = COLOR.gold; ctx.stroke(); ctx.globalAlpha = 1;
  }
  void tp;
}
function drawLullGame(ctx, g) {
  const S = g.lull, T = UI.track, speed = (T.x1 - T.hit) / C.LULL.lead, t = S.t + (now - g.t);
  // 오르골 띠
  roundRect(ctx, T.x0, T.y - 30, T.x1 - T.x0, 60, 30); ctx.fillStyle = 'rgba(30,45,99,.92)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = 'rgba(246,212,136,.35)'; ctx.lineWidth = 1.5;
  for (const dy of [-14, 0, 14]) { ctx.beginPath(); ctx.moveTo(T.x0 + 30, T.y + dy); ctx.lineTo(T.x1 - 20, T.y + dy); ctx.stroke(); }
  // 박자 점
  for (let i = 0; i < 40; i++) { const x = T.hit + (i * S.beat - t % S.beat) * speed; if (x > T.x0 + 20 && x < T.x1 - 10) { circle(ctx, x, T.y + 24, 2); ctx.fillStyle = 'rgba(246,212,136,.5)'; ctx.fill(); } }
  // 달 고리 (여기서 누른다)
  const hitPulse = S.notes.some(n => !n.judge && Math.abs(t - n.at) < .12);
  ctx.save(); ctx.shadowColor = COLOR.mint; ctx.shadowBlur = hitPulse ? 20 : 8;
  circle(ctx, T.hit, T.y, 27); ctx.lineWidth = 6; ctx.strokeStyle = hitPulse ? COLOR.mintLight : COLOR.mint; ctx.stroke(); ctx.restore();
  ctx.beginPath(); ctx.arc(T.hit - 3, T.y, 15, Math.PI * .3, Math.PI * 1.7); ctx.arc(T.hit + 3, T.y - 3, 11, Math.PI * 1.6, Math.PI * .4, true); ctx.closePath(); ctx.fillStyle = 'rgba(248,239,214,.35)'; ctx.fill();
  // 음표 (화살표)
  for (const n of S.notes) {
    const x = T.hit + (n.at - t) * speed;
    if (n.judge) {
      const age = t - (n.at + n.dt);
      if (n.judge === 'miss') { if (age < .6) { ctx.globalAlpha = 1 - age / .6; noteDisc(ctx, Math.max(T.hit, x), T.y + age * 60, n.dir, '#8c86a3'); ctx.globalAlpha = 1; } }
      else if (age < .3) { ctx.globalAlpha = 1 - age / .3; noteDisc(ctx, T.hit, T.y, n.dir, COLOR.mintLight, 1 + age * 2); ctx.globalAlpha = 1; }
      continue;
    }
    if (x > T.x1 + 20 || x < T.x0 - 20) continue;
    ctx.save(); if (x > T.x1 - 40) ctx.globalAlpha = clamp((T.x1 + 20 - x) / 60, 0, 1);
    noteDisc(ctx, x, T.y, n.dir, COLOR.mint); ctx.restore();
  }
  // 화살표 버튼 (직접 눌러도 된다)
  for (const a of UI.arrows) {
    const pressed = S.press && S.press.dir === a.dir && t - S.press.t < .15;
    roundButton(ctx, a.x, a.y + (pressed ? 3 : 0), a.r, { on: pressed });
    A.drawArrow(ctx, a.x, a.y + (pressed ? 3 : 0), a.dir, 26, pressed ? COLOR.mintLight : COLOR.creamLight, INK);
  }
}
function noteDisc(ctx, x, y, dir, fill, s = 1) {
  circle(ctx, x, y, 21 * s); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  A.drawArrow(ctx, x, y, dir, 22 * s, '#fff', INK);
}

// ---------- 화면 위 글과 상태판 ----------
function drawUI(ctx, g, k, view) {
  if (view === 'title') { drawTitle(ctx, g); return; }
  if (g.mode === 'ending') { drawEndingCard(ctx, g); return; }
  if (view === 'battle') { drawBossHud(ctx, g); drawHeroHud(ctx, g); }
  drawPanel(ctx, g);
  if (g.mode === 'gameover' || g.mode === 'down') drawGameOver(ctx, g);
  if (g.mode === 'cine') drawCineText(ctx, g);
  drawSpeedBanner(ctx, g);
}
function plaque(ctx, x, y, w, h, fill = 'rgba(18,29,68,.9)') {
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
  roundRect(ctx, x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill(); ctx.restore();
  roundRect(ctx, x, y, w, h, 14); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 11); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(246,212,136,.55)'; ctx.stroke();
}
function bar(ctx, x, y, w, h, value, max, color, back = 'rgba(0,0,0,.35)') {
  roundRect(ctx, x, y, w, h, h / 2); ctx.fillStyle = back; ctx.fill();
  const fw = Math.max(0, Math.min(1, value / max)) * w;
  if (fw > 1) { roundRect(ctx, x, y, Math.max(h, fw), h, h / 2); ctx.fillStyle = color; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.3)'; roundRect(ctx, x + 3, y + 2, Math.max(0, fw - 6), h * .35, h * .2); ctx.fill(); }
  roundRect(ctx, x, y, w, h, h / 2); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
}
function drawBossHud(ctx, g) {
  const { x, y, w, h } = BOSS_HUD, hud = fx.hud;
  plaque(ctx, x, y, w, h);
  label(ctx, L.BOSS, x + 16, y + 19, { size: 17, fill: COLOR.brassLight, width: 4, align: 'left' });
  label(ctx, g.act === 2 ? '자정 뒤' : '자정 전', x + w - 16, y + 19, { size: 13, fill: g.act === 2 ? COLOR.coralLight : COLOR.mintLight, width: 3, align: 'right' });
  // 태엽: 감긴 용수철 그림 + 막대
  spring(ctx, x + 22, y + 44);
  bar(ctx, x + 40, y + 36, w - 98, 16, hud.energy, 100, COLOR.gold);
  label(ctx, `태엽 ${Math.ceil(g.energy)}`, x + w - 14, y + 44, { size: 13, fill: '#fff', width: 3, align: 'right' });
  A.drawMoonNote(ctx, x + 22, y + 68, .45);
  bar(ctx, x + 40, y + 60, w - 98, 16, hud.sleep, 100, COLOR.lilac);
  label(ctx, `졸음 ${Math.floor(g.sleep)}`, x + w - 14, y + 68, { size: 13, fill: '#fff', width: 3, align: 'right' });
}
function spring(ctx, x, y) {
  ctx.strokeStyle = COLOR.brassLight; ctx.lineWidth = 2.5; ctx.beginPath();
  for (let i = 0; i <= 40; i++) { const a = i * .5, r = 1 + i * .2; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  ctx.stroke();
}
function drawHeroHud(ctx, g) {
  const { x, y, w, h } = HERO_HUD, hud = fx.hud;
  plaque(ctx, x, y, w, h);
  A.drawMouse(ctx, x + 28, y + 30, { t: now, dir: 1, key: g.mouse.key, scale: .78 });
  label(ctx, L.HERO, x + 54, y + 18, { size: 15, fill: COLOR.creamLight, width: 4, align: 'left' });
  label(ctx, `${Math.ceil(g.hp)}/${g.maxHp}`, x + w - 14, y + 18, { size: 13, fill: '#fff', width: 3, align: 'right' });
  bar(ctx, x + 54, y + 30, w - 68, 13, hud.hp, g.maxHp, g.hp / g.maxHp < .3 ? COLOR.coral : COLOR.pink);
  const winding = g.mouse.winding, full = g.wind >= C.WIND.max - .5;
  label(ctx, winding ? '태엽 감는 중!' : '태엽 감기', x + 16, y + 60, { size: 12, fill: winding ? COLOR.mintLight : COLOR.creamLight, width: 3, align: 'left' });
  bar(ctx, x + 88, y + 53, w - 102, 14, hud.wind, C.WIND.max, winding ? COLOR.mintLight : COLOR.mint);
  if (full && !winding) { ctx.globalAlpha = .5 + Math.sin(now * 6) * .3; label(ctx, '가득', x + 88 + (w - 102) / 2, y + 60, { size: 11, fill: '#fff', width: 3 }); ctx.globalAlpha = 1; }
}
function drawPanel(ctx, g) {
  const P = PANEL;
  if (g.mode === 'talk' && g.talk) { drawTalk(ctx, g); return; }
  let title = null, tip = null, color = COLOR.brassLight;
  switch (g.mode) {
    case 'dodge': title = L.ATTACKS[g.attack.name].name; tip = L.ATTACKS[g.attack.name].tip; break;
    case 'turn': title = '째깍이 차례! ' + C.ACTIONS[g.turn.index].name; tip = L.ACTION_TIPS[C.ACTIONS[g.turn.index].id]; color = COLOR.mintLight; break;
    case 'sub': { const s = C.SNACKS[g.sub.index]; title = '간식 고르기: ' + s.name; tip = `${s.note}. 남은 개수 ${g.items[s.id]}개. X 는 돌아가기.`; color = COLOR.mintLight; break; }
    case 'bell': { const B = g.bell; title = `종 치기 ${Math.min(B.round + 1, C.BELL.rounds)}/${C.BELL.rounds}`; tip = `바늘이 빛나는 숫자 ${B.target} 을 가리킬 때 Z! (화면을 눌러도 돼요)`; color = COLOR.gold; break; }
    case 'lull': title = '자장가'; tip = '화살표가 달 고리에 닿을 때 같은 방향키! 버튼을 직접 눌러도 돼요.'; color = COLOR.lilac; break;
    case 'react': title = g.react.kind === 'snack' ? '냠냠' : null; break;
    case 'down': case 'gameover': title = '째깍이의 태엽이 다 풀렸다...'; tip = '이 막의 처음부터 다시 할 수 있어요.'; color = COLOR.coralLight; break;
    default:
  }
  if (!title) return;
  plaque(ctx, P.x, P.y, P.w, P.h);
  const fade = g.mode === 'dodge' && fx.banner ? clamp((now - fx.banner.born) * 4, 0, 1) : 1;
  ctx.save(); ctx.globalAlpha = fade;
  label(ctx, title, P.x + 20, P.y + 28, { size: 22, fill: color, width: 5, align: 'left', weight: 900 });
  if (tip) { ctx.font = font(14, 700); ctx.fillStyle = COLOR.creamLight; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; A.wrap(ctx, tip, P.w - (g.mode === 'dodge' ? 150 : 40)).slice(0, 2).forEach((line, i) => ctx.fillText(line, P.x + 20, P.y + 58 + i * 20)); }
  ctx.restore();
  if (g.mode === 'dodge') speedDial(ctx, g, P.x + P.w - 66, P.y + 50);
  if (g.mode === 'bell') g.bell.results.forEach((r, i) => { A.drawBellIcon(ctx, P.x + P.w - 104 + i * 40, P.y + 30, .62, 0, r.judge === 'miss' ? '#8c86a3' : r.judge === 'perfect' ? COLOR.gold : COLOR.brass); label(ctx, L.BELL_NAME[r.judge], P.x + P.w - 104 + i * 40, P.y + 62, { size: 12, fill: '#fff', width: 3 }); });
  if (g.mode === 'lull') g.lull.notes.forEach((n, i, all) => { const x = P.x + P.w - 30 - (all.length - 1 - i) * 24; circle(ctx, x, P.y + 28, 9); ctx.fillStyle = !n.judge ? 'rgba(255,255,255,.2)' : n.judge === 'miss' ? '#8c86a3' : COLOR.mint; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); });
}
// 시간 빠르기 바늘판: 왼쪽 끝 느림, 위 보통, 오른쪽 끝 빠름
function speedDial(ctx, g, x, y) {
  const st = tempoState(g), col = TEMPO_COLOR[st], s = g.speed * g.slow;
  circle(ctx, x, y, 34); ctx.fillStyle = COLOR.cream; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.lineWidth = 7; ctx.lineCap = 'butt';
  ctx.strokeStyle = COLOR.mint; ctx.beginPath(); ctx.arc(x, y, 26, Math.PI * .8, Math.PI * 1.35); ctx.stroke();
  ctx.strokeStyle = COLOR.brass; ctx.beginPath(); ctx.arc(x, y, 26, Math.PI * 1.35, Math.PI * 1.65); ctx.stroke();
  ctx.strokeStyle = COLOR.coral; ctx.beginPath(); ctx.arc(x, y, 26, Math.PI * 1.65, Math.PI * 2.2); ctx.stroke();
  ctx.lineCap = 'round';
  const a = st === 'rewind' ? Math.PI * .7 + Math.sin(now * 20) * .1 : Math.PI * 1.5 + clamp((s - 1) / .7, -1, 1) * Math.PI * .7;
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 24, y + Math.sin(a) * 24); ctx.stroke();
  circle(ctx, x, y, 5); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  label(ctx, st === 'rewind' ? '◀◀' : '×' + s.toFixed(1), x, y + 17, { size: 12, fill: col, width: 3 });
}
function drawTalk(ctx, g) {
  const P = PANEL, T = g.talk, line = T.lines[T.index];
  plaque(ctx, P.x, P.y, P.w, P.h, line.who ? 'rgba(248,239,214,.97)' : 'rgba(18,29,68,.92)');
  const who = line.who === 'boss' ? L.BOSS : line.who === 'hero' ? L.HERO : null, dark = !!line.who;
  let tx = P.x + 18;
  if (who) {
    // 말하는 쪽 얼굴 그림
    ctx.save(); roundRect(ctx, P.x + 12, P.y + 12, 72, 72, 12); ctx.clip();
    ctx.fillStyle = line.who === 'boss' ? COLOR.navyMid : COLOR.capeLight; ctx.fillRect(P.x + 12, P.y + 12, 72, 72);
    if (line.who === 'boss') A.drawKnight(ctx, P.x + 48, P.y + 52 + 264 * .5, { t: now, face: g.boss.face, scale: .5, nod: 0, noKey: true });
    else A.drawMouse(ctx, P.x + 46, P.y + 54, { t: now, dir: 1, scale: 1.6, key: now * 3 });
    ctx.restore();
    roundRect(ctx, P.x + 12, P.y + 12, 72, 72, 12); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    tx = P.x + 98;
    label(ctx, who, tx, P.y + 22, { size: 16, fill: line.who === 'boss' ? COLOR.brassDark : COLOR.mintDark, stroke: null, align: 'left', weight: 900 });
  }
  ctx.font = font(17, 800); ctx.fillStyle = dark ? INK : COLOR.creamLight; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const shown = line.text.slice(0, Math.floor(T.shown)), lines = A.wrap(ctx, shown, P.x + P.w - tx - 26);
  const top = who ? P.y + 48 : P.y + 30;
  lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, tx, top + i * 23));
  if (T.shown >= line.text.length) { ctx.globalAlpha = .5 + Math.sin(now * 6) * .4; A.drawArrow(ctx, P.x + P.w - 22, P.y + P.h - 18, 'down', 14, dark ? COLOR.brass : COLOR.mint, INK); ctx.globalAlpha = 1; }
}
function drawSpeedBanner(ctx, g) {
  const S = fx.speedBanner;
  if (!S || g.mode !== 'dodge') return;
  const age = now - S.born;
  if (age > 1.3) return;
  const a = age < .15 ? age / .15 : age > 1 ? (1.3 - age) / .3 : 1, y = ARENA.y - ARENA.r - 2 + (1 - a) * 10;
  ctx.save(); ctx.globalAlpha = clamp(a, 0, 1);
  const text = L.SPEED_WORDS[S.kind] + (S.kind === 'rewind' ? '' : ` ×${S.to.toFixed(2).replace(/0$/, '')}`);
  ctx.font = font(18, 900); const w = ctx.measureText(text).width + 36;
  roundRect(ctx, ARENA.x - w / 2, y - 17, w, 34, 17); ctx.fillStyle = TEMPO_COLOR[S.kind] || COLOR.brass; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  label(ctx, text, ARENA.x, y + 1, { size: 18, fill: '#fff', width: 4, weight: 900 });
  ctx.restore();
}
function drawCineText(ctx, g) {
  const c = g.cine;
  if (c.kind === 'midnight') {
    if (fx.midnight && c.t < 3.5) { const n = fx.midnight.n; label(ctx, String(n), ARENA.x, ARENA.y + 4, { size: 64 + (now - fx.midnight.born < .1 ? 14 : 0), fill: COLOR.gold, width: 8, weight: 900 }); }
    if (c.t >= 3.5) { const u = clamp((c.t - 3.5) / .3, 0, 1); ctx.save(); ctx.globalAlpha = u; label(ctx, '자정!', ARENA.x, ARENA.y, { size: 70 + (1 - u) * 30, fill: COLOR.mint, width: 9, weight: 900 }); label(ctx, '똑딱 경이 깜짝 깼다', ARENA.x, ARENA.y + 54, { size: 20, fill: COLOR.creamLight, width: 5 }); ctx.restore(); }
  } else {
    const E = L.ENDINGS[c.kind], u = clamp((c.t - 1.6) / .5, 0, 1);
    if (u > 0) { ctx.save(); ctx.globalAlpha = u; label(ctx, E.title, ARENA.x, ARENA.y - 20, { size: 38, fill: c.kind === 'win' ? COLOR.gold : COLOR.lilac, width: 8, weight: 900 }); ctx.restore(); }
  }
}
function drawGameOver(ctx, g) {
  if (g.mode !== 'gameover') return;
  const cx = ARENA.x;
  ctx.save(); roundRect(ctx, cx - 190, ARENA.y - 120, 380, 106, 18); ctx.fillStyle = 'rgba(18,29,68,.9)'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
  label(ctx, '띠용! 태엽이 다 풀렸어요', cx, ARENA.y - 88, { size: 24, fill: COLOR.coralLight, width: 5, weight: 900 });
  label(ctx, `지금까지 ${g.meta.playerLosses}번 쓰러졌어요. 몇 번이든 다시!`, cx, ARENA.y - 50, { size: 15, fill: COLOR.creamLight, width: 4 });
  ['다시 하기', '처음 화면'].forEach((text, i) => {
    const r = UI.over[i], on = g.over.index === i;
    ctx.save(); roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.fillStyle = on ? COLOR.mint : COLOR.cream; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
    if (on) { ctx.save(); ctx.strokeStyle = COLOR.mintLight; ctx.lineWidth = 4; roundRect(ctx, r.x - 5, r.y - 5, r.w + 10, r.h + 10, 20); ctx.stroke(); ctx.restore(); }
    label(ctx, text, r.x + r.w / 2, r.y + r.h / 2 + 1, { size: 20, fill: INK, stroke: null, weight: 900 });
  });
}
function drawTitle(ctx, g) {
  // 제목
  const bob = Math.sin(now * 1.6) * 3;
  label(ctx, '똑딱 경', 34, 54 + bob, { size: 62, fill: COLOR.brassLight, width: 10, align: 'left', weight: 900 });
  ctx.save(); ctx.globalAlpha = .9; A.drawGear(ctx, 268, 42 + bob, 20, 10, now * .8, {}); ctx.restore();
  roundRect(ctx, 36, 88, 214, 30, 15); ctx.fillStyle = COLOR.mint; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  label(ctx, '한밤의 시계탑', 143, 104, { size: 18, fill: INK, stroke: null, weight: 900 });
  // 난이도 메달
  C.DIFFS.forEach((d, i) => {
    const c = UI.levels[i], on = g.level === i;
    roundButton(ctx, c.x, c.y - (on ? Math.sin(now * 5) * 3 : 0), c.r, { on, ring: [COLOR.mint, COLOR.brass, COLOR.coral][i] });
    const y = c.y - (on ? Math.sin(now * 5) * 3 : 0);
    label(ctx, d.name, c.x, y - 8, { size: 22, fill: on ? COLOR.mintLight : COLOR.creamLight, width: 5, weight: 900 });
    ctx.font = font(11, 800); ctx.fillStyle = COLOR.creamLight; ctx.textAlign = 'center';
    A.wrap(ctx, d.note, 84).slice(0, 2).forEach((line, j) => ctx.fillText(line, c.x, y + 14 + j * 13));
  });
  // 시작 버튼
  const s = UI.start, pulse = 1 + Math.sin(now * 4) * .03;
  ctx.save(); ctx.translate(s.x + s.w / 2, s.y + s.h / 2); ctx.scale(pulse, pulse);
  roundRect(ctx, -s.w / 2, -s.h / 2, s.w, s.h, 27); ctx.fillStyle = A.brassGrad(ctx, 0, -s.h / 2, 0, s.h / 2, COLOR.mintLight, COLOR.mint, COLOR.mintDark); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  label(ctx, '결투 시작!  Z', 0, 1, { size: 22, fill: INK, stroke: null, weight: 900 });
  ctx.restore();
  // 기록
  const best = g.meta.best[C.DIFFS[g.level].id];
  const rec = best ? `${C.DIFFS[g.level].name} 기록: 가장 적게 맞음 ${best.hits ?? '-'}번, 아슬 ${best.graze}번` : `${C.DIFFS[g.level].name}: 아직 기록이 없어요`;
  const ends = best ? `본 결말: ${best.endings.win ? '이겼다' : '???'}, ${best.endings.sleep ? '쿨쿨 잠들었다' : '???'}` : '결말은 두 가지예요';
  label(ctx, rec, ARENA.x, ARENA.y + 106, { size: 13, fill: INK, stroke: COLOR.creamLight, width: 4 });
  label(ctx, ends, ARENA.x, ARENA.y + 126, { size: 13, fill: COLOR.navyLight, stroke: COLOR.creamLight, width: 4 });
  // 오른쪽 위: 똑딱 경 소개
  plaque(ctx, BOSS_HUD.x, BOSS_HUD.y, BOSS_HUD.w, BOSS_HUD.h);
  label(ctx, '시계탑 기사 똑딱 경', BOSS_HUD.x + BOSS_HUD.w / 2, BOSS_HUD.y + 24, { size: 16, fill: COLOR.brassLight, width: 4 });
  ctx.font = font(12, 700); ctx.fillStyle = COLOR.creamLight; ctx.textAlign = 'center';
  ['종을 쳐서 태엽을 풀거나', '자장가로 재워 보세요'].forEach((line, i) => ctx.fillText(line, BOSS_HUD.x + BOSS_HUD.w / 2, BOSS_HUD.y + 50 + i * 17));
  // 왼쪽 아래: 조작
  plaque(ctx, HERO_HUD.x, HERO_HUD.y, HERO_HUD.w + 40, HERO_HUD.h);
  ctx.font = font(12, 700); ctx.fillStyle = COLOR.creamLight; ctx.textAlign = 'left';
  ['방향키 움직이기, Z 확인, X 취소', 'Shift 태엽 감기 (시간 느리게)', 'Esc 쉬기, M 소리'].forEach((line, i) => ctx.fillText(line, HERO_HUD.x + 16, HERO_HUD.y + 22 + i * 19));
}
function drawEndingCard(ctx, g) {
  const R = g.result, E = L.ENDINGS[R.kind], x = ARENA.x - 186, y = ARENA.y - 150, w = 372, h = 342;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 20;
  roundRect(ctx, x, y, w, h, 22); ctx.fillStyle = 'rgba(248,239,214,.97)'; ctx.fill(); ctx.restore();
  roundRect(ctx, x, y, w, h, 22); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  roundRect(ctx, x + 6, y + 6, w - 12, h - 12, 17); ctx.lineWidth = 2; ctx.strokeStyle = COLOR.brass; ctx.stroke();
  if (R.kind === 'win') { A.drawBellIcon(ctx, x + 34, y + 34, .62, Math.sin(now * 4) * .2); A.drawBellIcon(ctx, x + w - 34, y + 34, .62, -Math.sin(now * 4) * .2); }
  else { A.drawMoonNote(ctx, x + 34, y + 34, .62); A.drawMoonNote(ctx, x + w - 36, y + 34, .62); }
  label(ctx, E.title, ARENA.x, y + 42, { size: 25, fill: R.kind === 'win' ? COLOR.gold : COLOR.lilac, width: 6, weight: 900 });
  label(ctx, E.sub, ARENA.x, y + 76, { size: 15, fill: INK, stroke: null });
  const rows = [
    ['난이도', C.DIFFS[g.level].name, false],
    ['맞은 횟수', `${R.hits}번`, R.newHits],
    ['아슬 점수', `${R.graze}번`, R.newGraze],
    ['걸린 시간', `${Math.floor(R.time / 60)}분 ${R.time % 60}초`, false],
    ['처음 본 결말', R.firstEnding ? '네!' : '아니요', R.firstEnding],
  ];
  rows.forEach(([k2, v, isNew], i) => {
    const ry = y + 110 + i * 32;
    ctx.font = font(16, 700); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = COLOR.navyLight; ctx.fillText(k2, x + 40, ry);
    ctx.font = font(17, 900); ctx.textAlign = 'right'; ctx.fillStyle = INK; ctx.fillText(v, x + w - 40 - (isNew ? 52 : 0), ry);
    if (isNew) { roundRect(ctx, x + w - 86, ry - 11, 46, 22, 11); ctx.fillStyle = COLOR.coral; ctx.fill(); label(ctx, '새 기록', x + w - 63, ry + 1, { size: 11, fill: '#fff', width: 3 }); }
  });
  const b = UI.end;
  roundRect(ctx, b.x, b.y, b.w, b.h, 26); ctx.fillStyle = COLOR.mint; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  label(ctx, '처음으로  Z', b.x + b.w / 2, b.y + b.h / 2 + 1, { size: 19, fill: INK, stroke: null, weight: 900 });
}

// ---------- 효과 그리기 ----------
function drawParticles(ctx) {
  fx.parts = fx.parts.filter(p => now - p.born < p.life + (p.delay || 0));
  for (const p of fx.parts) {
    const age = now - p.born - (p.delay || 0);
    if (age < 0) continue;
    const u = age / p.life, x = p.x + (p.vx || 0) * age, y = p.y + (p.vy || 0) * age + .5 * p.gy * age * age;
    ctx.globalAlpha = 1 - u * u;
    switch (p.kind) {
      case 'gear': A.drawGear(ctx, x, y, p.size, 8, p.spin * age, { width: 1.5, spokes: 0 }); break;
      case 'star': A.starPath(ctx, x, y, p.size, p.spin * age); ctx.fillStyle = p.color; ctx.fill(); break;
      case 'spark': ctx.strokeStyle = p.color; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (p.vx || 0) * .05, y - (p.vy || 0) * .05); ctx.stroke(); break;
      case 'ring': circle(ctx, x, y, p.size * (.4 + u)); ctx.lineWidth = 2; ctx.strokeStyle = p.color; ctx.stroke(); break;
      case 'z': label(ctx, 'Z', x, y, { size: p.size, fill: p.color, width: 4 }); break;
      case 'spring': {
        ctx.strokeStyle = p.color; ctx.lineWidth = 3; ctx.beginPath();
        for (let i = 0; i <= 30; i++) { const a = i * .7 + age * 10; ctx.lineTo(x + Math.cos(a) * 7, y - i * 1.4 + Math.sin(a) * 3); }
        ctx.stroke(); break;
      }
      default: circle(ctx, x, y, p.size * (1 - u * .5)); ctx.fillStyle = p.color; ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  fx.waves = fx.waves.filter(w => now - w.born < w.life);
  for (const w of fx.waves) {
    const u = (now - w.born) / w.life;
    ctx.globalAlpha = 1 - u; circle(ctx, w.x, w.y, w.size * (.2 + u * .8)); ctx.lineWidth = w.width * (1 - u * .5); ctx.strokeStyle = w.color; ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function drawPops(ctx) {
  fx.pops = fx.pops.filter(p => now - p.born < p.life);
  for (const p of fx.pops) {
    const u = (now - p.born) / p.life, rise = u * 30, s = u < .15 ? .6 + u / .15 * .5 : 1.1 - Math.min(.1, (u - .15));
    ctx.save(); ctx.globalAlpha = u > .7 ? 1 - (u - .7) / .3 : 1; ctx.translate(clamp(p.x, 40, W - 40), clamp(p.y - rise, 20, H - 20)); ctx.scale(s, s);
    label(ctx, p.text, 0, 0, { size: p.size, fill: p.color, width: 5, weight: 900 });
    ctx.restore();
  }
}
// 화면 테두리: 시간 빠르기를 색과 흐르는 눈금으로 보여 준다
function drawSpeedFrame(ctx, g, view) {
  if (view !== 'battle') return;
  const st = tempoState(g), col = TEMPO_COLOR[st], dir = st === 'rewind' ? -1 : 1;
  const strength = st === 'normal' ? .5 : .85 + Math.sin(now * (st === 'fast' ? 14 : 5)) * .15;
  ctx.save();
  ctx.globalAlpha = strength;
  ctx.lineWidth = 8; ctx.strokeStyle = col; ctx.strokeRect(4, 4, W - 8, H - 8);
  if (st !== 'normal') {
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, H * .85);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, col);
    ctx.globalAlpha = .22; ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }
  // 흐르는 눈금
  ctx.globalAlpha = .9; ctx.fillStyle = INK;
  const per = 2 * (W + H), gap = 26, off = (g.flow * 60 * dir) % gap;
  for (let d = -gap; d < per; d += gap) {
    let p = (d + off + per) % per, x, y, w = 3, h = 8;
    if (p < W) { x = p; y = 0; } else if ((p -= W) < H) { x = W - 8; y = p; w = 8; h = 3; } else if ((p -= H) < W) { x = W - p; y = H - 8; } else { p -= W; x = 0; y = H - p; w = 8; h = 3; }
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}
function drawDim(ctx, g) {
  if (fx.mood.dim > .01) { ctx.fillStyle = `rgba(5,8,26,${fx.mood.dim})`; ctx.fillRect(0, 0, W, H); }
  if (g.mode === 'cine' && g.cine?.kind === 'midnight') { const p = numPos(12); const gl = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, 200); gl.addColorStop(0, `rgba(255,210,94,${.35 * fx.mood.dim * 2})`); gl.addColorStop(1, 'rgba(255,210,94,0)'); ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H); }
}
function drawFlash(ctx, g) {
  if (g.flash > 0) { ctx.fillStyle = `rgba(255,250,230,${g.flash * .6})`; ctx.fillRect(0, 0, W, H); }
  const F = fx.flashC;
  if (F && now - F.born < .35 && !reduced) { ctx.globalAlpha = (1 - (now - F.born) / .35) * .22; ctx.fillStyle = F.color; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
}
function drawWipe(ctx) {
  const w = fx.wipe;
  if (!w) return;
  const u = (now - w.born) / .55;
  if (u >= 1 || u < 0) { if (u >= 1) fx.wipe = null; return; }
  // 시계 바늘이 한 바퀴 돌며 화면을 연다
  ctx.save(); ctx.fillStyle = COLOR.night;
  ctx.beginPath(); ctx.moveTo(W / 2, H / 2); ctx.arc(W / 2, H / 2, W, -Math.PI / 2 + u * TAU, -Math.PI / 2 + TAU); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawPause(ctx) {
  ctx.fillStyle = 'rgba(5,8,26,.6)'; ctx.fillRect(0, 0, W, H);
  A.drawGear(ctx, W / 2, H / 2 - 50, 40, 12, 0, {});
  label(ctx, '잠깐 쉬는 중', W / 2, H / 2 + 20, { size: 34, fill: COLOR.creamLight, width: 7, weight: 900 });
  label(ctx, 'Z 나 Esc 를 누르면 계속해요', W / 2, H / 2 + 60, { size: 16, fill: COLOR.mintLight, width: 4 });
}
