// 똑딱 경: 한밤의 시계탑, 전투 로직 (DOM 없음)
// 상태 g 는 함수가 하나도 없는 순수 데이터다. structuredClone 으로 복제해 몇 수 앞을 미리 돌려 볼 수 있다.
// 바깥(브라우저)은 press(g, 키), tap(g, x, y), tick(g, dt, 누르고 있는 키) 만 부르고, g.events 를 꺼내 소리, 효과, 저장에 쓴다.
// 시간은 두 가지다. 째깍이와 무적 시간은 실제 시간으로 흐르고, 탄막은 "탄막 시간"으로 흐른다.
//   탄막 시간 = 실제 시간 x 난이도 빠르기 x 시간 빠르기(패턴 일정) x 태엽 감기(누르고 있으면 0.45)
import { PATTERNS, ORDER, ALL, NUM_R, clockAngle, numeralAt } from './patterns.mjs';
import * as L from './lines.mjs';

export { PATTERNS, ORDER, ALL, NUM_R, clockAngle, numeralAt };
export const W = 800, H = 640, STEP = 1 / 60;
export const ARENA = { x: 300, y: 350, r: 214 };    // 시계판 (경기장)
export const MOUSE = { hit: 7, keep: 14 };          // 째깍이가 맞는 반지름, 시계판 가장자리에서 떨어지는 거리
export const SPEED = 205, GRAZE = 14;
export const WIND = { max: 100, start: 40, use: 34, graze: 9, star: 25, slow: .45 };
export const DIFFS = [
  { id: 'easy', name: '쉬움', note: '탄막 0.8배\n체력 40', tempo: .8, hp: 40, dmg: 3, inv: 1.3, bell: 1.25, lull: 1.2, wake: 4, hand: .85, beat: .7 },
  { id: 'normal', name: '보통', note: '딱 알맞은\n결투', tempo: 1, hp: 30, dmg: 4, inv: 1.1, bell: 1, lull: 1, wake: 5, hand: 1, beat: .62 },
  { id: 'spicy', name: '매움', note: '탄막 1.3배\n더 아픔', tempo: 1.3, hp: 30, dmg: 6, inv: .95, bell: 1, lull: .9, wake: 6, hand: 1.12, beat: .56 },
];
export const ACTIONS = [
  { id: 'bell', name: '종 치기', note: '태엽 풀기', num: 12 },
  { id: 'lull', name: '자장가', note: '졸음 올리기', num: 4 },
  { id: 'snack', name: '간식', note: '체력 채우기', num: 8 },
];
export const SNACKS = L.SNACKS;
// 종 치기: 도는 바늘이 빛나는 숫자를 가리킬 때 누른다. 세 번. 차례가 갈수록 바늘이 빨라진다.
export const BELL = { rounds: 3, base: 2.4, grow: .1, maxGrow: 7, gap: .7, turns: 2 };
export const BELL_JUDGES = [
  { id: 'perfect', within: 5, dmg: 10 },
  { id: 'great', within: 12, dmg: 7 },
  { id: 'good', within: 22, dmg: 4 },
];
export const BELL_MISS = { id: 'miss', dmg: 1 };
// 자장가: 화살표가 달 고리에 닿을 때 같은 화살표를 누른다. 4개에서 6개.
export const LULL = { lead: 1.6, window: .26, perfect: .085, gain: { perfect: 6, good: 4 } };
export const DIRS = ['left', 'down', 'up', 'right'];
// 누를 수 있는 곳 (화면 좌표 800x640). render.mjs 도 같은 자리에 그린다.
const pos = (n, r) => { const a = clockAngle(n); return { x: ARENA.x + Math.cos(a) * r, y: ARENA.y + Math.sin(a) * r }; };
export const UI = {
  actions: ACTIONS.map(a => ({ ...pos(a.num, 136), r: 50 })),
  snacks: [10, 12, 2].map(n => ({ ...pos(n, 130), r: 46 })),
  back: { ...pos(6, 148), r: 32 },
  arrows: DIRS.map((dir, i) => ({ dir, x: ARENA.x - 114 + i * 76, y: ARENA.y + 120, r: 31 })),
  track: { x0: ARENA.x - 160, x1: ARENA.x + 176, y: ARENA.y - 8, hit: ARENA.x - 122 },
  levels: [0, 1, 2].map(i => ({ x: ARENA.x - 126 + i * 126, y: ARENA.y - 46, r: 50 })),
  start: { x: ARENA.x - 100, y: ARENA.y + 30, w: 200, h: 54 },
  over: [{ x: ARENA.x - 174, y: ARENA.y - 2, w: 166, h: 58 }, { x: ARENA.x + 8, y: ARENA.y - 2, w: 166, h: 58 }],
  end: { x: ARENA.x - 92, y: ARENA.y + 134, w: 184, h: 52 },
};
// 쉴 때 째깍이가 서 있는 곳 (버튼이나 글 뒤에 숨지 않는 자리)
export const IDLE = { center: { x: ARENA.x, y: ARENA.y + 8 }, lull: { x: ARENA.x, y: ARENA.y - 94 }, talk: { x: ARENA.x, y: ARENA.y + 96 }, title: { x: ARENA.x, y: ARENA.y + 162 }, down: { x: ARENA.x, y: ARENA.y + 122 } };

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const emit = (g, type, extra = {}) => g.events.push({ type, ...extra });
const sfx = (g, name) => emit(g, 'sfx', { name });
const inRect = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const inCircle = (c, x, y, pad = 0) => Math.hypot(x - c.x, y - c.y) <= c.r + pad;
export const diff = g => DIFFS[g.level];
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export function rand(g) {
  g.seed = (g.seed + 0x6D2B79F5) >>> 0; let t = g.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const maxSpeed = P => Math.max(...P.speeds.map(s => s[1]));
export function speedAt(P, t) { let s = P.speeds[0][1]; for (const [at, v] of P.speeds) if (t >= at) s = v; return s; }

// ---------- 저장 데이터 ----------
export function createMeta() { return { version: 1, level: 1, best: {}, bossLosses: 0, bossSleeps: 0, playerLosses: 0, plays: 0 }; }
// 저장된 글을 읽어 기본값과 합친다. 망가진 값은 버린다.
export function loadMeta(text) {
  const meta = createMeta();
  let raw;
  try { raw = typeof text === 'string' ? JSON.parse(text) : text; } catch { return meta; }
  if (!raw || typeof raw !== 'object') return meta;
  const count = v => Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
  meta.level = [0, 1, 2].includes(raw.level) ? raw.level : 1;
  for (const key of ['bossLosses', 'bossSleeps', 'playerLosses', 'plays']) meta[key] = count(raw[key]);
  for (const d of DIFFS) {
    const b = raw.best?.[d.id];
    if (!b || typeof b !== 'object') continue;
    meta.best[d.id] = {
      hits: Number.isFinite(b.hits) && b.hits >= 0 ? Math.floor(b.hits) : null,
      graze: count(b.graze), clears: count(b.clears),
      endings: { win: b.endings?.win === true, sleep: b.endings?.sleep === true },
    };
  }
  return meta;
}
export const saveText = meta => JSON.stringify(meta);

// ---------- 상태 ----------
export function createGame(meta = createMeta(), seed = 20261129) {
  const g = { meta, seed: seed >>> 0, events: [], t: 0, paused: false };
  toTitle(g);
  return g;
}
function fresh(g) {
  const d = diff(g), m = IDLE.talk;
  return {
    mode: 'title', modeT: 0, hp: d.hp, maxHp: d.hp,
    items: Object.fromEntries(SNACKS.map(s => [s.id, s.count])),
    mouse: { x: m.x, y: m.y, px: m.x, py: m.y, vx: 0, vy: 0, face: 1, inv: 0, near: 99, moving: false, winding: false, key: 0 },
    boss: { face: 'sleepy', faceT: 0, pose: null, poseT: 0, hurt: 0, jolt: 0 },
    energy: 100, sleep: 0, wind: WIND.start, act: 1, done: [], lastAttack: null, finaleDone: false,
    speed: 1, speedTarget: 1, slow: 1, flow: 0,
    hazards: [], nextId: 1, attack: null, bubble: null, talk: null,
    turn: { index: 0 }, sub: null, bell: null, lull: null, react: null, cine: null, over: null, result: null,
    counts: { bell: 0, lull: 0 }, checkpoint: null, shake: 0, flash: 0, hitstop: 0,
    stats: { hits: 0, graze: 0, heals: 0, turns: 0, time: 0, stars: 0, bells: { perfect: 0, great: 0, good: 0, miss: 0 }, notes: { perfect: 0, good: 0, miss: 0 } },
  };
}
export function toTitle(g) {
  g.level = clamp(g.meta.level ?? 1, 0, DIFFS.length - 1);
  Object.assign(g, fresh(g), { mode: 'title', modeT: 0 });
  g.boss.face = 'asleep';
  emit(g, 'music', { name: 'title' });
}
function setMode(g, mode) { g.mode = mode; g.modeT = 0; }
export function setFace(g, face, time = 1.6) { g.boss.face = face; g.boss.faceT = time; }
function baseFace(g) {
  if (g.result?.kind === 'sleep') return 'asleep';
  if (g.result?.kind === 'win') return 'dizzy';
  if (g.mode === 'title') return 'asleep';
  if (g.act === 2) return g.energy <= 30 ? 'ouch' : 'smug';
  return g.sleep >= 60 ? 'asleep' : 'sleepy';
}
function pose(g, name, time = 1.2) { g.boss.pose = name; g.boss.poseT = time; }
function checkpoint(g) { g.checkpoint = { act: g.act, energy: g.energy, sleep: g.sleep, items: { ...g.items }, done: [...g.done], counts: { ...g.counts }, wind: g.wind, finaleDone: g.finaleDone }; }

export function startBattle(g) {
  g.meta.level = g.level; g.meta.plays++;
  Object.assign(g, fresh(g));
  checkpoint(g);
  emit(g, 'music', { name: 'act1' }); emit(g, 'wipe'); emit(g, 'save');
  talk(g, L.intro(g.meta), { kind: 'attack', name: ORDER.act1[0] });
}
function talk(g, lines, next) {
  if (!lines.length) { after(g, next); return; }
  g.talk = { lines, index: 0, shown: 0, next };
  setMode(g, 'talk'); g.bubble = null;
  showLine(g);
}
function showLine(g) { const line = g.talk.lines[g.talk.index]; if (line?.who === 'boss') setFace(g, line.face || 'sleepy', 99); }
function advanceTalk(g) {
  const T = g.talk, line = T.lines[T.index];
  if (T.shown < line.text.length) { T.shown = line.text.length; return; }
  T.index++; sfx(g, 'tick');
  if (T.index < T.lines.length) { T.shown = 0; showLine(g); return; }
  g.talk = null; g.boss.faceT = 0;
  after(g, T.next);
}
function after(g, next) {
  switch (next.kind) {
    case 'attack': return startAttack(g, next.name);
    case 'turn': return startTurn(g);
    case 'next': return nextStep(g);
    case 'ending': setMode(g, 'ending'); emit(g, 'wipe'); return;
    default: return startTurn(g);
  }
}

// ---------- 공격 ----------
export function startAttack(g, name) {
  const P = PATTERNS[name];
  g.attack = { name, t: 0, real: 0, dur: 0 };
  g.hazards = []; g.sub = null; g.bell = null; g.lull = null; g.react = null;
  g.speed = g.speedTarget = speedAt(P, 0);
  // 똑딱 경이 공격할 때마다 졸음이 조금 깬다
  const wake = Math.min(g.sleep, diff(g).wake + (g.act === 2 ? 2 : 0));
  if (wake > 0) { g.sleep = +(g.sleep - wake).toFixed(2); emit(g, 'wake', { amount: wake }); }
  g.bubble = { text: L.ATTACKS[name].shout, t: 2.4 };
  setMode(g, 'dodge'); setFace(g, g.act === 2 ? 'smug' : 'startled', 1.2); pose(g, 'point', 1.4);
  P.start(g, g.attack, kit(g));
  emit(g, 'attack', { name });
}
function kit(g) {
  const P = PATTERNS[g.attack.name], d = diff(g), top = maxSpeed(P);
  return {
    A: ARENA, mouse: g.mouse,
    rand: () => rand(g),
    spawn: h => spawn(g, h),
    fx: (type, extra) => emit(g, type, extra),
    warn: base => Math.max(base, .42 * d.tempo * top),
  };
}
function spawn(g, h) {
  h.id = g.nextId++; h.age = 0; h.px = h.x; h.py = h.y;
  if (h.delay == null) h.delay = 0;
  if (h.kind === 'ring') h.pr = h.r;
  if (h.kind === 'hand') h.pa = h.a;
  g.hazards.push(h);
  return h;
}
function endAttack(g) {
  const name = g.attack.name;
  if (!g.done.includes(name)) g.done.push(name);
  g.lastAttack = name;
  if (g.hazards.length) emit(g, 'clear', { points: g.hazards.filter(h => !h.visual && h.kind !== 'sector').slice(0, 40).map(h => [Math.round(h.x), Math.round(h.y)]) });
  g.hazards = [];
  g.mouse.inv = Math.min(g.mouse.inv, .2); g.mouse.winding = false;
  g.attack = null; g.bubble = null; g.speedTarget = 1; g.slow = 1;
  if (name === ORDER.finale) { g.finaleDone = true; talk(g, L.AFTER_FINALE, { kind: 'turn' }); return; }
  startTurn(g);
}
// 다음에 할 일: 결말인지, 2막(자정)으로 넘어가는지, 어떤 공격인지
function nextStep(g) {
  if (g.energy <= 0) return startEnding(g, 'win');
  if (g.sleep >= 100) return startEnding(g, 'sleep');
  if (g.act === 1) {
    const left = ORDER.act1.filter(n => !g.done.includes(n));
    if (g.energy <= 50 || g.sleep >= 50 || !left.length) return startMidnight(g);
    return startAttack(g, left[0]);
  }
  const left = ORDER.act2.filter(n => !g.done.includes(n));
  if (!g.finaleDone && (g.energy <= 22 || g.sleep >= 78 || !left.length)) return talk(g, L.FINALE, { kind: 'attack', name: ORDER.finale });
  if (left.length) return startAttack(g, left[0]);
  const pool = ORDER.act2.filter(n => n !== g.lastAttack);
  startAttack(g, pool[Math.floor(rand(g) * pool.length)]);
}
function startMidnight(g) {
  g.act = 2; checkpoint(g);
  g.cine = { kind: 'midnight', t: 0, dur: 4.4, rung: 0 };
  setMode(g, 'cine'); setFace(g, 'asleep', 99);
  emit(g, 'music', { name: null }); sfx(g, 'whoosh');
}

// ---------- 내 차례 ----------
function startTurn(g) {
  setMode(g, 'turn'); g.sub = null; g.stats.turns++;
  const pool = L.TURN[g.act];
  g.bubble = { text: pool[Math.floor(rand(g) * pool.length)], t: 99 };
  g.boss.faceT = 0; g.boss.face = baseFace(g);
  emit(g, 'turn');
}
function chooseAction(g) {
  const id = ACTIONS[g.turn.index].id;
  sfx(g, 'pick'); emit(g, 'pick', { index: g.turn.index });
  if (id === 'bell') return startBell(g);
  if (id === 'lull') return startLull(g);
  const first = SNACKS.findIndex(s => g.items[s.id] > 0);
  if (first < 0) { g.bubble = { text: L.EMPTY_BAG, t: 2.5, hero: true }; sfx(g, 'nope'); return; }
  g.sub = { kind: 'snack', index: first }; setMode(g, 'sub');
}
function doSnack(g, id) {
  const S = SNACKS.find(s => s.id === id);
  if (!(g.items[id] > 0)) { sfx(g, 'nope'); return; }
  g.items[id]--;
  const heal = Math.min(S.heal, g.maxHp - g.hp);
  g.hp += heal; g.stats.heals++;
  if (S.wind) g.wind = WIND.max;
  g.sub = null;
  g.react = { kind: 'snack', id, gain: heal, t: 0, dur: 1.1, lines: L.snack(id, heal) };
  setMode(g, 'react'); g.bubble = null;
  emit(g, 'heal', { x: g.mouse.x, y: g.mouse.y, amount: heal, wind: !!S.wind, id }); sfx(g, 'munch');
}

// ---------- 종 치기 ----------
export function bellSpeed(g) {
  const grow = 1 + BELL.grow * Math.min(g.counts.bell, BELL.maxGrow);
  return BELL.base * grow * diff(g).hand * (g.act === 2 ? 1.12 : 1);
}
function newBellTarget(g) {
  const B = g.bell;
  // 바늘보다 적어도 숫자 네 개 앞에 있는 숫자를 고른다
  const here = numeralAt(B.angle), ahead = 4 + Math.floor(rand(g) * 5);
  B.target = ((here - 1 + ahead) % 12) + 1;
  B.passed = 0; B.last = B.angle;
}
function startBell(g) {
  g.bell = { round: 0, angle: clockAngle(12) + rand(g) * TAU, speed: bellSpeed(g), target: 12, results: [], total: 0, wait: .5, doneT: null, t: 0, passed: 0, last: 0, stopped: false };
  newBellTarget(g);
  setMode(g, 'bell'); g.bubble = null;
  g.counts.bell++;
}
function strike(g) {
  const B = g.bell;
  if (B.wait > 0 || B.doneT != null) return;
  const err = Math.abs(angDiff(B.angle, clockAngle(B.target))) * 180 / Math.PI;
  judgeBell(g, BELL_JUDGES.find(j => err <= j.within) || BELL_MISS, err);
}
function judgeBell(g, J, err) {
  const B = g.bell, dmg = +(J.dmg * diff(g).bell).toFixed(2);
  g.energy = Math.max(0, +(g.energy - dmg).toFixed(2)); B.total += dmg;
  B.results.push({ judge: J.id, err: Math.round(err), num: B.target, dmg });
  g.stats.bells[J.id]++;
  B.round++; B.wait = BELL.gap; B.stopped = true;
  if (J.id !== 'miss') { setFace(g, 'ouch', .9); g.boss.hurt = 1; } else setFace(g, 'smug', .9);
  emit(g, 'bell', { judge: J.id, dmg, num: B.target, angle: B.angle });
  sfx(g, J.id === 'miss' ? 'clunk' : 'bell-' + J.id);
  if (B.round >= BELL.rounds || g.energy <= 0) B.doneT = 0;
}
function updateBell(g, dt) {
  const B = g.bell; B.t += dt;
  if (B.doneT != null) {
    B.doneT += dt;
    if (B.doneT > .9) { const lines = L.bell(B.total, g.act, g.energy); g.bell = null; talk(g, lines, { kind: 'next' }); }
    return;
  }
  if (B.wait > 0) {
    B.wait -= dt;
    if (B.wait <= 0) { B.stopped = false; if (B.round) newBellTarget(g); sfx(g, 'tick'); }
    return;
  }
  const before = B.angle;
  B.angle += B.speed * dt;
  // 목표 숫자를 지나친 바퀴 수를 센다. 너무 오래 안 누르면 헛방.
  const tA = clockAngle(B.target);
  if (angDiff(before, tA) < 0 && angDiff(B.angle, tA) >= 0) B.passed++;
  if (B.passed >= BELL.turns) judgeBell(g, BELL_MISS, 180);
}

// ---------- 자장가 ----------
export function lullBeat(g) { return diff(g).beat * (g.act === 2 ? .88 : 1); }
function startLull(g) {
  const count = 4 + Math.min(2, g.counts.lull), beat = lullBeat(g);
  const notes = [];
  for (let i = 0; i < count; i++) {
    let dir = DIRS[Math.floor(rand(g) * 4)];
    if (i && dir === notes[i - 1].dir && rand(g) < .6) dir = DIRS[(DIRS.indexOf(dir) + 1 + Math.floor(rand(g) * 3)) % 4];
    notes.push({ dir, at: LULL.lead + i * beat, judge: null, dt: 0 });
  }
  g.lull = { notes, t: 0, beat, total: 0, doneT: null, press: null };
  g.counts.lull++;
  setMode(g, 'lull'); g.bubble = null;
  emit(g, 'lull', { beat, count });
}
function lullPress(g, dir) {
  const S = g.lull;
  if (S.doneT != null) return;
  S.press = { dir, t: S.t };
  const note = S.notes.find(n => !n.judge && Math.abs(S.t - n.at) <= LULL.window);
  if (!note) { sfx(g, 'tick'); emit(g, 'arrow', { dir, judge: null }); return; }
  const off = Math.abs(S.t - note.at);
  const judge = note.dir !== dir ? 'miss' : off <= LULL.perfect ? 'perfect' : 'good';
  judgeNote(g, note, judge, S.t - note.at);
}
function judgeNote(g, note, judge, dt) {
  const S = g.lull, i = S.notes.indexOf(note);
  note.judge = judge; note.dt = dt;
  g.stats.notes[judge]++;
  if (judge !== 'miss') {
    const gain = +(LULL.gain[judge] * diff(g).lull * (g.act === 2 ? .85 : 1)).toFixed(2);
    g.sleep = Math.min(100, +(g.sleep + gain).toFixed(2)); S.total += gain;
    setFace(g, 'asleep', .7);
  }
  emit(g, 'note', { judge, index: i, dir: note.dir });
  sfx(g, judge === 'miss' ? 'clunk' : 'note' + i);
}
function updateLull(g, dt) {
  const S = g.lull; S.t += dt;
  for (const n of S.notes) if (!n.judge && S.t > n.at + LULL.window) judgeNote(g, n, 'miss', LULL.window);
  if (S.doneT == null && S.notes.every(n => n.judge)) S.doneT = 0;
  if (S.doneT != null) {
    S.doneT += dt;
    if (S.doneT > .8) {
      const gain = S.total, lines = L.lull(gain, g.act, g.sleep);
      g.lull = null;
      if (gain >= 9) setFace(g, 'asleep', 1.4);
      talk(g, lines, { kind: 'next' });
    }
  }
}

// ---------- 결말 ----------
function startEnding(g, kind) {
  const id = diff(g).id, best = g.meta.best[id] ||= { hits: null, graze: 0, clears: 0, endings: { win: false, sleep: false } };
  const s = g.stats, firstEnding = !best.endings[kind];
  const newHits = best.hits == null || s.hits < best.hits, newGraze = s.graze > best.graze;
  if (newHits) best.hits = s.hits;
  if (newGraze) best.graze = s.graze;
  best.endings[kind] = true; best.clears++;
  if (kind === 'win') g.meta.bossLosses++; else g.meta.bossSleeps++;
  g.result = { kind, hits: s.hits, graze: s.graze, time: Math.round(s.time), newHits, newGraze, firstEnding };
  g.cine = { kind, t: 0, dur: 3.6 };
  g.hazards = []; g.bubble = null;
  setMode(g, 'cine'); setFace(g, kind === 'win' ? 'dizzy' : 'asleep', 99);
  emit(g, 'music', { name: kind === 'win' ? 'win' : 'sleep' }); emit(g, 'save'); emit(g, 'wipe');
}
function updateCine(g, dt) {
  const c = g.cine; c.t += dt;
  if (c.kind === 'midnight') {
    // 1초 뒤부터 0.2초마다 종이 한 번씩, 열두 번
    while (c.rung < 12 && c.t >= 1 + c.rung * .2) { c.rung++; emit(g, 'dong', { n: c.rung }); sfx(g, 'midnight'); g.shake = Math.max(g.shake, .12); }
    if (c.t >= 3.5 && g.boss.face !== 'startled') { setFace(g, 'startled', 99); g.boss.jolt = 1; emit(g, 'music', { name: 'act2' }); emit(g, 'awake'); }
  }
  if (c.t >= c.dur) cineDone(g);
}
function cineDone(g) {
  const kind = g.cine.kind;
  g.cine = null;
  if (kind === 'midnight') { talk(g, L.MIDNIGHT, { kind: 'next' }); return; }
  talk(g, L.ENDINGS[kind].lines, { kind: 'ending' });
}

// ---------- 쓰러짐 ----------
function down(g) {
  setMode(g, 'down'); g.meta.playerLosses++;
  g.bubble = null; g.hazards = []; g.mouse.winding = false; g.slow = 1; g.speedTarget = 1;
  g.over = { index: 0, line: L.DOWN[(g.meta.playerLosses - 1) % L.DOWN.length] };
  setFace(g, 'smug', 99);
  emit(g, 'save'); sfx(g, 'boing'); emit(g, 'music', { name: null }); emit(g, 'down', { x: g.mouse.x, y: g.mouse.y });
}
function retry(g) {
  const cp = g.checkpoint, keep = { stats: g.stats, checkpoint: cp };
  Object.assign(g, fresh(g), keep);
  Object.assign(g, { act: cp.act, energy: cp.energy, sleep: cp.sleep, items: { ...cp.items }, done: [...cp.done], counts: { ...cp.counts }, wind: Math.max(WIND.start, cp.wind), finaleDone: cp.finaleDone });
  g.boss.face = cp.act === 2 ? 'smug' : 'sleepy';
  emit(g, 'music', { name: cp.act === 2 ? 'act2' : 'act1' }); emit(g, 'wipe');
  const order = cp.act === 1 ? ORDER.act1 : ORDER.act2, left = order.filter(n => !g.done.includes(n));
  talk(g, L.retry(g.meta), { kind: 'attack', name: left[0] || order[0] });
}

// ---------- 입력 ----------
const ARROW = { left: 'left', right: 'right', up: 'up', down: 'down' };
export function press(g, key) {
  if (g.paused) return;
  switch (g.mode) {
    case 'title':
      if (key === 'left' || key === 'right') setLevel(g, g.level + (key === 'left' ? -1 : 1));
      else if (key === 'confirm') { sfx(g, 'start'); startBattle(g); }
      return;
    case 'talk': if (key === 'confirm') advanceTalk(g); else if (key === 'cancel') g.talk.shown = g.talk.lines[g.talk.index].text.length; return;
    case 'turn':
      // 시계 방향: 12시(종 치기) → 4시(자장가) → 8시(간식)
      if (key === 'right' || key === 'down') { g.turn.index = (g.turn.index + 1) % 3; sfx(g, 'tick'); }
      else if (key === 'left') { g.turn.index = (g.turn.index + 2) % 3; sfx(g, 'tick'); }
      else if (key === 'up') { if (g.turn.index !== 0) { g.turn.index = 0; sfx(g, 'tick'); } }
      else if (key === 'confirm') chooseAction(g);
      return;
    case 'sub': {
      if (key === 'left' || key === 'up') { g.sub.index = (g.sub.index + SNACKS.length - 1) % SNACKS.length; sfx(g, 'tick'); }
      else if (key === 'right' || key === 'down') { g.sub.index = (g.sub.index + 1) % SNACKS.length; sfx(g, 'tick'); }
      else if (key === 'cancel') { setMode(g, 'turn'); g.sub = null; sfx(g, 'back'); }
      else if (key === 'confirm') doSnack(g, SNACKS[g.sub.index].id);
      return;
    }
    case 'bell': if (key === 'confirm') strike(g); return;
    case 'lull': if (ARROW[key]) lullPress(g, ARROW[key]); return;
    case 'cine': if (key === 'confirm' && g.modeT > .6) { g.cine.t = Math.max(g.cine.t, g.cine.dur); if (g.cine.kind === 'midnight') { g.cine.rung = 12; setFace(g, 'startled', 99); emit(g, 'music', { name: 'act2' }); } } return;
    case 'gameover':
      if (key === 'left' || key === 'right') { g.over.index = 1 - g.over.index; sfx(g, 'tick'); }
      else if (key === 'confirm' && g.modeT > .5) { sfx(g, 'start'); if (g.over.index === 0) retry(g); else toTitle(g); }
      return;
    case 'ending': if (key === 'confirm' && g.modeT > .8) { sfx(g, 'start'); toTitle(g); } return;
    default:
  }
}
function setLevel(g, level) {
  level = clamp(level, 0, DIFFS.length - 1);
  if (level === g.level) return;
  g.level = level; g.meta.level = level;
  Object.assign(g, { hp: diff(g).hp, maxHp: diff(g).hp });
  sfx(g, 'tick');
}
// 화면을 눌렀을 때 (화면 좌표 800x640). 처리했으면 true.
export function tap(g, x, y) {
  if (g.paused) return false;
  switch (g.mode) {
    case 'title': {
      const i = UI.levels.findIndex(c => inCircle(c, x, y, 4));
      if (i >= 0) { setLevel(g, i); return true; }
      if (inRect(UI.start, x, y)) { press(g, 'confirm'); return true; }
      return false;
    }
    case 'turn': {
      const i = UI.actions.findIndex(c => inCircle(c, x, y, 6));
      if (i < 0) return false;
      if (i !== g.turn.index) { g.turn.index = i; sfx(g, 'tick'); }
      chooseAction(g); return true;
    }
    case 'sub': {
      if (inCircle(UI.back, x, y, 6)) { press(g, 'cancel'); return true; }
      const i = UI.snacks.findIndex(c => inCircle(c, x, y, 6));
      if (i >= 0) { g.sub.index = i; press(g, 'confirm'); return true; }
      return false;
    }
    case 'lull': {
      const a = UI.arrows.find(c => inCircle(c, x, y, 8));
      if (a) { press(g, a.dir); return true; }
      return false;
    }
    case 'gameover': {
      const i = UI.over.findIndex(r => inRect(r, x, y));
      if (i >= 0) { g.over.index = i; press(g, 'confirm'); return true; }
      return false;
    }
    case 'ending': if (inRect(UI.end, x, y)) { press(g, 'confirm'); return true; } return false;
    case 'talk': case 'bell': case 'cine': press(g, 'confirm'); return true;
    default: return false;
  }
}

// ---------- 시간 흐름 ----------
function savePrev(g) {
  const m = g.mouse;
  m.px = m.x; m.py = m.y;
  for (const h of g.hazards) { h.px = h.x; h.py = h.y; if (h.kind === 'ring') h.pr = h.r; if (h.kind === 'hand') h.pa = h.a; }
}
export function tick(g, dt, held = {}) {
  if (g.paused) return;
  savePrev(g);
  g.t += dt; g.modeT += dt;
  g.shake = Math.max(0, g.shake - dt); g.flash = Math.max(0, g.flash - dt * 2.5);
  const b = g.boss;
  b.hurt = Math.max(0, b.hurt - dt * 2.4); b.jolt = Math.max(0, b.jolt - dt * 1.6);
  if (b.faceT > 0) { b.faceT -= dt; if (b.faceT <= 0) b.face = baseFace(g); }
  if (b.poseT > 0) { b.poseT -= dt; if (b.poseT <= 0) b.pose = null; }
  if (g.bubble && (g.mode !== 'turn' || g.bubble.hero)) { g.bubble.t -= dt; if (g.bubble.t <= 0) g.bubble = null; }
  if (!['title', 'ending', 'gameover'].includes(g.mode)) g.stats.time += dt;
  if (g.mouse.inv > 0) g.mouse.inv = Math.max(0, g.mouse.inv - dt);
  // 시간 빠르기는 목표 쪽으로 부드럽게 바뀐다
  g.speed += (g.speedTarget - g.speed) * Math.min(1, dt * 3.2);
  if (g.mode !== 'dodge') g.slow += (1 - g.slow) * Math.min(1, dt * 8);
  // 배경 톱니와 음악이 쓰는 "흐름" (태엽 감기 중이면 느려진다)
  g.flow += dt * g.speed * g.slow * (g.act === 2 && g.mode !== 'title' ? 1.5 : 1);
  switch (g.mode) {
    case 'talk': if (g.talk) g.talk.shown = Math.min(g.talk.lines[g.talk.index].text.length, g.talk.shown + dt * 38); break;
    case 'dodge': updateDodge(g, dt, held); break;
    case 'bell': updateBell(g, dt); break;
    case 'lull': updateLull(g, dt); break;
    case 'react': g.react.t += dt; if (g.react.t >= g.react.dur) { const lines = g.react.lines; g.react = null; talk(g, lines, { kind: 'next' }); } break;
    case 'cine': updateCine(g, dt); break;
    case 'down': if (g.modeT >= 1.9) { setMode(g, 'gameover'); g.bubble = { text: g.over.line, t: 99 }; } break;
    default:
  }
  if (g.mode === 'down' || g.mode === 'gameover') downMouse(g, dt);
  else if (g.mode !== 'dodge') idleMouse(g, dt);
}
// 차례가 아닐 때 째깍이는 정해진 자리로 종종걸음
function idleMouse(g, dt) {
  const m = g.mouse, target = g.mode === 'lull' ? IDLE.lull : g.mode === 'title' ? IDLE.title : ['turn', 'sub', 'bell', 'react'].includes(g.mode) ? IDLE.center : IDLE.talk;
  const dx = target.x - m.x, dy = target.y - m.y, d = Math.hypot(dx, dy), step = Math.min(d, 170 * dt);
  if (d > .5) { m.vx = dx / d * 170; m.vy = dy / d * 170; m.x += dx / d * step; m.y += dy / d * step; if (Math.abs(dx) > 2) m.face = dx > 0 ? 1 : -1; m.moving = d > 3; }
  else { m.vx = m.vy = 0; m.moving = false; }
  m.winding = false;
  m.key += dt * (m.moving ? 9 : 1.5);
}
// 쓰러진 째깍이는 톡 튀어 올라 시계판 아래쪽에 벌러덩 눕는다
function downMouse(g, dt) {
  const m = g.mouse, T = IDLE.down;
  m.x += (T.x - m.x) * Math.min(1, dt * 3); m.y += (T.y - m.y) * Math.min(1, dt * 3);
  m.vx = m.vy = 0; m.moving = false; m.winding = false; m.key += dt * 14 * Math.max(0, 1 - g.modeT / 2);
}
function updateDodge(g, dt, held) {
  if (g.hitstop > 0) { g.hitstop -= dt; return; }
  const A = g.attack, P = PATTERNS[A.name], d = diff(g), m = g.mouse;
  // 태엽 감기: 누르고 있고 게이지가 남아 있으면 탄막 시간이 느려진다
  const want = !!held.wind && g.wind > 0;
  if (want && !m.winding) sfx(g, 'wind');
  m.winding = want;
  if (want) g.wind = Math.max(0, +(g.wind - WIND.use * dt).toFixed(3));
  g.slow += ((want ? WIND.slow : 1) - g.slow) * Math.min(1, dt * 12);
  const target = speedAt(P, A.t);
  if (target !== g.speedTarget) { emit(g, 'tempo', { from: g.speedTarget, to: target }); g.speedTarget = target; }
  const hdt = dt * d.tempo * g.speed * g.slow;
  A.t += hdt; A.real += dt;
  moveMouse(g, dt, held);
  P.update(g, A, hdt, kit(g));
  stepHazards(g, hdt);
  collide(g);
  if (g.hp <= 0) { g.hp = 0; down(g); return; }
  if (A.dur && A.t >= A.dur) endAttack(g);
  else if (A.real > 40) endAttack(g);   // 안전장치
}
function moveMouse(g, dt, held) {
  const m = g.mouse;
  let ix = (held.right ? 1 : 0) - (held.left ? 1 : 0) + (held.ax || 0), iy = (held.down ? 1 : 0) - (held.up ? 1 : 0) + (held.ay || 0);
  const len = Math.hypot(ix, iy);
  if (len > 1) { ix /= len; iy /= len; }
  m.vx = ix * SPEED; m.vy = iy * SPEED;
  m.x += m.vx * dt; m.y += m.vy * dt;
  keepInside(m);
  m.moving = Math.hypot(ix, iy) > .05;
  if (Math.abs(ix) > .1) m.face = ix > 0 ? 1 : -1;
  m.key += dt * (m.winding ? 22 : m.moving ? 9 : 1.5);
}
export function keepInside(m) {
  const dx = m.x - ARENA.x, dy = m.y - ARENA.y, d = Math.hypot(dx, dy), max = ARENA.r - MOUSE.keep;
  if (d > max) { m.x = ARENA.x + dx / d * max; m.y = ARENA.y + dy / d * max; }
}
function stepHazards(g, dt) {
  const list = g.hazards;
  for (const h of list) {
    h.age += dt;
    if (h.gz > 0) h.gz -= dt;
    const live = h.age >= h.delay;
    if (h.kind === 'ball' || h.kind === 'star' || h.kind === 'gapmark') {
      if (live && (h.vx || h.vy)) {
        h.x += h.vx * dt; h.y += h.vy * dt;
        const dx = h.x - ARENA.x, dy = h.y - ARENA.y, d2 = dx * dx + dy * dy, lim = ARENA.r - 6 - h.r;
        if (h.kind === 'ball' && d2 > lim * lim && dx * h.vx + dy * h.vy > 0) {
          if (h.bounce > 0) {
            const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, dot = h.vx * nx + h.vy * ny;
            h.vx -= 2 * dot * nx; h.vy -= 2 * dot * ny; h.bounce--;
            h.x = ARENA.x + nx * lim; h.y = ARENA.y + ny * lim;
            emit(g, 'bounce', { x: h.x, y: h.y, style: h.style });
          } else if (d2 > (ARENA.r + h.r + 30) ** 2) h.dead = true;
        }
      }
    } else if (h.kind === 'ring') {
      if (live) h.r += h.vr * dt;
      if (h.max && h.r > h.max) h.dead = true;
    } else if (h.kind === 'spiral') {
      const local = h.age - h.delay;
      let s, phase;
      if (local < 0) { s = 0; phase = 'wait'; }
      else if (local < h.run) { s = local; phase = 'out'; }
      else if (local < h.run + h.hold) { s = h.run; phase = 'hold'; }
      else { s = h.run - (local - h.run - h.hold) * h.back; phase = 'back'; if (s <= 0) { s = 0; h.dead = true; } }
      h.s = s; h.phase = phase;
      const r = h.r0 + h.v * s, a = h.a0 + h.w * s;
      h.x = h.cx + Math.cos(a) * r; h.y = h.cy + Math.sin(a) * r;
    }
    if (h.cue && !h.cued && live) { h.cued = true; emit(g, 'cue', { name: h.cue, x: h.x, y: h.y, num: h.num, big: h.big }); }
    if (h.age > h.ttl) h.dead = true;
  }
  if (list.some(h => h.dead)) g.hazards = list.filter(h => !h.dead);
}
export const isOn = h => !h.visual && !h.off && h.age >= h.delay && (h.hold == null || h.age < h.delay + h.hold);
// 째깍이 한가운데(x, y) 에서 위험 가장자리까지 거리. 0 보다 작으면 닿았다.
export function gapTo(h, x, y) {
  switch (h.kind) {
    case 'ball': case 'star': case 'zone': case 'spiral': return Math.hypot(x - h.x, y - h.y) - (h.hitR ?? h.r);
    case 'ring': {
      const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy), radial = Math.abs(d - h.r) - h.th / 2;
      if (radial < MOUSE.hit + GRAZE) {
        const ang = Math.atan2(dy, dx), margin = (MOUSE.hit + 2) / Math.max(d, 1);
        for (const gap of h.gaps) if (Math.abs(angDiff(ang, gap.a)) < gap.w / 2 / Math.max(h.r, 1) - margin) return 99;
      }
      return radial;
    }
    case 'sector': {
      const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy), ad = Math.abs(angDiff(Math.atan2(dy, dx), h.a)) - h.hw;
      const angOut = ad > 0 ? d * Math.sin(Math.min(ad, Math.PI / 2)) : -1, radOut = Math.max(h.r0 - d, d - h.r1);
      if (angOut < 0 && radOut < 0) return -1;
      return Math.max(angOut, radOut);
    }
    case 'hand': {
      const cx = Math.cos(h.a), cy = Math.sin(h.a), dx = x - h.x, dy = y - h.y;
      const along = clamp(dx * cx + dy * cy, h.r0, h.r1);
      return Math.hypot(dx - cx * along, dy - cy * along) - h.th / 2;
    }
    default: return 99;
  }
}
function collide(g) {
  const m = g.mouse;
  m.near = 99;
  for (const h of g.hazards) {
    if (!isOn(h)) continue;
    const gap = gapTo(h, m.x, m.y) - MOUSE.hit;
    if (h.kind === 'star') {
      if (gap < 6) { h.dead = true; g.wind = Math.min(WIND.max, g.wind + WIND.star); g.stats.stars++; emit(g, 'star', { x: h.x, y: h.y }); sfx(g, 'star'); }
      continue;
    }
    if (gap < m.near) m.near = gap;
    if (gap < 0) { if (m.inv <= 0) hurt(g, h); }
    else if (gap < GRAZE && m.inv <= 0 && !(h.gz > 0)) {
      h.gz = h.persist ? .8 : 999;
      g.stats.graze++;
      g.wind = Math.min(WIND.max, g.wind + WIND.graze);
      emit(g, 'graze', { x: m.x, y: m.y, n: g.stats.graze }); sfx(g, 'graze');
    }
  }
  if (g.hazards.some(h => h.dead)) g.hazards = g.hazards.filter(h => !h.dead);
}
function hurt(g, h) {
  const m = g.mouse, d = diff(g);
  m.inv = d.inv; g.hitstop = .05; g.shake = .4;
  if (h && (h.style === 'pellet' || h.kind === 'spiral')) h.dead = true;
  g.hp = Math.max(0, g.hp - d.dmg); g.stats.hits++;
  setFace(g, 'smug', .9);
  emit(g, 'hit', { x: m.x, y: m.y, dmg: d.dmg }); sfx(g, 'hit');
}

// ---------- 자동화와 시험용 ----------
export function summarize(g) {
  return {
    mode: g.mode, level: diff(g).id, act: g.act, hp: g.hp, maxHp: g.maxHp, wind: Math.round(g.wind),
    energy: g.energy, sleep: g.sleep, speed: +g.speed.toFixed(2), slow: +g.slow.toFixed(2),
    attack: g.attack?.name || null, attackTime: g.attack ? +g.attack.t.toFixed(2) : null,
    hazards: g.hazards.length, mouse: { x: Math.round(g.mouse.x), y: Math.round(g.mouse.y), winding: g.mouse.winding },
    boss: { face: g.boss.face, pose: g.boss.pose },
    turn: g.mode === 'turn' ? ACTIONS[g.turn.index].id : null, sub: g.sub, items: g.items,
    bell: g.bell ? { round: g.bell.round, target: g.bell.target, results: g.bell.results } : null,
    lull: g.lull ? { notes: g.lull.notes.map(n => n.dir + ':' + (n.judge || '-')), t: +g.lull.t.toFixed(2) } : null,
    talk: g.talk ? g.talk.lines[g.talk.index].text : null,
    cine: g.cine?.kind || null, ending: g.result?.kind || null, stats: g.stats,
  };
}
// ?debug=... 로 장면을 바로 연다: turn, turn2, bell, lull, snack, act2, attack:이름, win, sleep, end:win, end:sleep, gameover
export function debugJump(g, spec) {
  const [what, arg] = String(spec).split(':');
  startBattle(g); g.events.length = 0;
  emit(g, 'music', { name: 'act1' });
  const toAct2 = () => { g.act = 2; g.energy = 50; g.done = [...ORDER.act1]; checkpoint(g); emit(g, 'music', { name: 'act2' }); };
  switch (what) {
    case 'attack': { const name = PATTERNS[arg] ? arg : 'sweep'; if (PATTERNS[name].act === 2) toAct2(); startAttack(g, name); break; }
    case 'turn': startTurn(g); break;
    case 'turn2': toAct2(); startTurn(g); break;
    case 'bell': startTurn(g); g.turn.index = 0; chooseAction(g); break;
    case 'lull': startTurn(g); g.turn.index = 1; chooseAction(g); break;
    case 'snack': startTurn(g); g.turn.index = 2; chooseAction(g); break;
    case 'act2': g.energy = 50; g.done = [...ORDER.act1]; startMidnight(g); break;
    case 'win': toAct2(); g.energy = 0; startEnding(g, 'win'); break;
    case 'sleep': toAct2(); g.sleep = 100; startEnding(g, 'sleep'); break;
    case 'end': { const kind = arg === 'sleep' ? 'sleep' : 'win'; toAct2(); if (kind === 'win') g.energy = 0; else g.sleep = 100; startEnding(g, kind); g.cine = null; g.talk = null; setMode(g, 'ending'); break; }
    case 'gameover': startAttack(g, 'sweep'); g.hp = 0; down(g); g.modeT = 1.9; setMode(g, 'gameover'); g.bubble = { text: g.over.line, t: 99 }; break;
    default: break;
  }
}
