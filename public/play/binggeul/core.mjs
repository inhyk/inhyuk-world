// 빙글이: 비 오는 날의 결투, 전투 로직 (DOM 없음)
// 상태 g 는 함수가 하나도 없는 순수 데이터다. structuredClone 으로 복제해 몇 수 앞을 미리 돌려 볼 수 있다.
// 바깥(브라우저)은 press(g, 키), tap(g, x, y), tick(g, dt, 누르고 있는 키) 만 부르고, g.events 를 꺼내 소리, 효과, 저장에 쓴다.
import { PATTERNS, ORDER, ALL } from './patterns.mjs';
import * as L from './lines.mjs';

export { PATTERNS, ORDER, ALL };
export const W = 720, H = 720, STEP = 1 / 60;
export const ARENA = { x: 360, y: 438, r: 168 };
export const HOME = { x: 360, y: 246 };           // 빙글이가 서 있는 땅 위 한 점 (발끝)
export const BOAT = { hit: 7, keep: 14 };          // 배동이 맞는 반지름, 벽에서 떨어지는 거리
export const SPEED = 205, SLOW = 100, GRAZE = 14, PULL_MAX = 110;
export const DIFFS = [
  { id: 'easy', name: '쉬움', note: '느린 탄막, 튼튼함 40', tempo: .8, hp: 40, dmg: 3, inv: 1.3, gun: 1.25, ring: 1.15 },
  { id: 'normal', name: '보통', note: '진심으로 놀아 줌', tempo: 1, hp: 30, dmg: 4, inv: 1.1, gun: 1, ring: 1 },
  { id: 'spicy', name: '매움', note: '탄막 1.3배, 더 아픔', tempo: 1.3, hp: 30, dmg: 6, inv: .95, gun: 1, ring: .9 },
];
export const CARDS = [
  { id: 'water', name: '물총 쏘기', note: '원이 겹칠 때 찍!' },
  { id: 'play', name: '같이 놀기', note: '웃음을 채우자' },
  { id: 'snack', name: '간식', note: '튼튼함 회복' },
];
export const PLAYS = L.PLAYS, SNACKS = L.SNACKS;
// 물총: 줄어드는 원이 과녁 테두리(r0)에 겹칠 때 누른다. 세 발.
export const AIM = { r0: 44, start: 150, dur: 1.2, gap: .62, shots: 3, lead: .45 };
export const JUDGES = [
  { id: 'perfect', within: 5, dmg: 6 },
  { id: 'great', within: 12, dmg: 4 },
  { id: 'good', within: 22, dmg: 2.5 },
];
export const MISS = { id: 'miss', dmg: .5 };
// 누를 수 있는 곳 (화면 좌표 720x720). render.mjs 도 같은 자리에 그린다.
export const UI = {
  cards: [0, 1, 2].map(i => ({ x: 40 + i * 220, y: 452, w: 200, h: 186 })),
  sub: { x: 120, y: 250, w: 480, top: 312, row: 56 },
  back: { x: 470, y: 262, w: 116, h: 38 },
  levels: [0, 1, 2].map(i => ({ x: 105 + i * 180, y: 468, w: 150, h: 92 })),
  start: { x: 230, y: 584, w: 260, h: 64 },
  over: [{ x: 140, y: 548, w: 210, h: 66 }, { x: 370, y: 548, w: 210, h: 66 }],
  end: { x: 250, y: 642, w: 220, h: 54 },
};

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const emit = (g, type, extra = {}) => g.events.push({ type, ...extra });
const sfx = (g, name) => emit(g, 'sfx', { name });
const inRect = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
export const diff = g => DIFFS[g.level];
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export function rand(g) {
  g.seed = (g.seed + 0x6D2B79F5) >>> 0; let t = g.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ---------- 저장 데이터 ----------
export function createMeta() { return { version: 1, level: 1, best: {}, bossLosses: 0, playerLosses: 0, friends: 0, plays: 0 }; }
// 저장된 글을 읽어 기본값과 합친다. 망가진 값은 버린다.
export function loadMeta(text) {
  const meta = createMeta();
  let raw;
  try { raw = typeof text === 'string' ? JSON.parse(text) : text; } catch { return meta; }
  if (!raw || typeof raw !== 'object') return meta;
  const count = v => Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
  meta.level = [0, 1, 2].includes(raw.level) ? raw.level : 1;
  for (const key of ['bossLosses', 'playerLosses', 'friends', 'plays']) meta[key] = count(raw[key]);
  for (const d of DIFFS) {
    const b = raw.best?.[d.id];
    if (!b || typeof b !== 'object') continue;
    meta.best[d.id] = {
      hits: Number.isFinite(b.hits) && b.hits >= 0 ? Math.floor(b.hits) : null,
      graze: count(b.graze), clears: count(b.clears),
      endings: { win: b.endings?.win === true, friend: b.endings?.friend === true },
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
  const d = diff(g);
  return {
    mode: 'title', modeT: 0, hp: d.hp, maxHp: d.hp, shield: false,
    items: Object.fromEntries(SNACKS.map(s => [s.id, s.count])),
    boat: { x: ARENA.x, y: ARENA.y + 70, px: ARENA.x, py: ARENA.y + 70, vx: 0, vy: 0, dir: -Math.PI / 2, inv: 0, near: 99, moving: false },
    boss: { x: HOME.x, y: HOME.y, z: 0, px: HOME.x, py: HOME.y, pz: 0, face: 'happy', faceT: 0, spin: 0, spinV: 1.2, squash: 0, top: false, topSpin: 0, umb: true, arm: null, harm: false, hr: 30, gz: 0 },
    energy: 100, laugh: 0, act: 1, done: [], lastAttack: null, finaleDone: false,
    hazards: [], nextId: 1, attack: null, bubble: null, talk: null,
    turn: { index: 0 }, sub: null, aim: null, react: null, cine: null, over: null, result: null,
    lastPlay: null, playStreak: 0, riddle: 0, checkpoint: null, shake: 0, flash: 0, hitstop: 0,
    stats: { hits: 0, graze: 0, heals: 0, turns: 0, time: 0, shots: { perfect: 0, great: 0, good: 0, miss: 0 } },
  };
}
export function toTitle(g) {
  g.level = clamp(g.meta.level ?? 1, 0, DIFFS.length - 1);
  Object.assign(g, fresh(g), { mode: 'title', modeT: 0 });
  emit(g, 'music', { name: 'title' });
}
function setMode(g, mode) { g.mode = mode; g.modeT = 0; }
function setFace(g, face, time = 1.6) { g.boss.face = face; g.boss.faceT = time; }
function baseFace(g) {
  if (g.mode === 'cine' && g.cine?.kind === 'win') return 'dizzy';
  if (g.energy <= 30) return 'grumpy';
  return 'happy';
}
function checkpoint(g) { g.checkpoint = { act: g.act, energy: g.energy, laugh: g.laugh, items: { ...g.items }, done: [...g.done] }; }

export function startBattle(g) {
  g.meta.level = g.level; g.meta.plays++;
  Object.assign(g, fresh(g));
  checkpoint(g);
  emit(g, 'music', { name: 'act1' }); emit(g, 'wipe'); emit(g, 'save');
  talk(g, L.intro(g.meta), { kind: 'attack', name: ORDER.act1[0] });
}
function talk(g, lines, next) {
  g.talk = { lines, index: 0, shown: 0, next };
  setMode(g, 'talk'); g.bubble = null;
  showLine(g);
}
function showLine(g) { const line = g.talk.lines[g.talk.index]; if (line?.who === 'boss') setFace(g, line.face || 'happy', 99); }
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
  g.attack = { name, t: 0, dur: 0 };
  g.hazards = []; g.sub = null; g.aim = null; g.react = null;
  if (P.act === 2) g.boss.top = true;
  g.boss.arm = null; g.boss.umb = true; g.boss.harm = false; g.boss.z = 0;
  g.bubble = { text: L.ATTACKS[name].shout, t: 2.2 };
  setMode(g, 'dodge'); setFace(g, 'happy', 2);
  P.start(g, g.attack, kit(g));
  emit(g, 'attack', { name });
}
function kit(g) {
  return {
    T: diff(g).tempo, A: ARENA, home: HOME, boat: g.boat,
    rand: () => rand(g),
    spawn: h => spawn(g, h),
    fx: (type, extra) => emit(g, type, extra),
  };
}
function spawn(g, h) {
  h.id = g.nextId++; h.age = 0; h.px = h.x; h.py = h.y;
  if (h.delay == null) h.delay = 0;
  if (h.kind === 'ring') h.pr = h.r;
  if (h.kind === 'spoke') h.pa = h.a;
  g.hazards.push(h);
  return h;
}
function endAttack(g) {
  const name = g.attack.name;
  if (!g.done.includes(name)) g.done.push(name);
  g.lastAttack = name;
  if (g.hazards.length) emit(g, 'clear', { points: g.hazards.filter(h => !h.visual).slice(0, 40).map(h => [Math.round(h.x), Math.round(h.y)]) });
  g.hazards = [];
  const b = g.boss;
  Object.assign(b, { x: HOME.x, y: HOME.y, z: 0, harm: false, arm: null, umb: true });
  g.boat.inv = Math.min(g.boat.inv, .2);
  g.attack = null; g.bubble = null;
  if (name === ORDER.finale) { g.finaleDone = true; talk(g, L.AFTER_FINALE, { kind: 'turn' }); return; }
  startTurn(g);
}
// 다음에 할 일: 결말인지, 2막으로 넘어가는지, 어떤 공격인지
function nextStep(g) {
  if (g.energy <= 0) return startEnding(g, 'win');
  if (g.laugh >= 100) return startEnding(g, 'friend');
  if (g.act === 1) {
    const left = ORDER.act1.filter(n => !g.done.includes(n));
    if (g.energy <= 50 || g.laugh >= 50 || !left.length) return startAct2(g);
    return startAttack(g, left[0]);
  }
  if (!g.finaleDone && (g.energy <= 25 || g.laugh >= 75)) return talk(g, L.FINALE, { kind: 'attack', name: ORDER.finale });
  const left = ORDER.act2.filter(n => !g.done.includes(n));
  if (left.length) return startAttack(g, left[0]);
  const pool = ORDER.act2.filter(n => n !== g.lastAttack);
  startAttack(g, pool[Math.floor(rand(g) * pool.length)]);
}
function startAct2(g) {
  g.act = 2; checkpoint(g);
  g.cine = { kind: 'top', t: 0, dur: 2.8 };
  setMode(g, 'cine'); setFace(g, 'grumpy', 1.2);
  emit(g, 'music', { name: 'act2' }); sfx(g, 'whoosh');
}

// ---------- 내 차례 ----------
function startTurn(g) {
  setMode(g, 'turn'); g.sub = null; g.stats.turns++;
  const pool = L.TURN[g.act];
  g.bubble = { text: pool[Math.floor(rand(g) * pool.length)], t: 99 };
  emit(g, 'turn');
}
function chooseCard(g) {
  const id = CARDS[g.turn.index].id;
  sfx(g, 'card'); emit(g, 'card', { index: g.turn.index });
  if (id === 'water') return startAim(g);
  if (id === 'play') { g.sub = { kind: 'play', index: 0 }; setMode(g, 'sub'); return; }
  const first = SNACKS.findIndex(s => g.items[s.id] > 0);
  if (first < 0) { g.bubble = { text: L.EMPTY_BAG, t: 2.5 }; sfx(g, 'nope'); return; }
  g.sub = { kind: 'snack', index: first }; setMode(g, 'sub');
}
export function playGain(g, id) {
  const P = PLAYS.find(p => p.id === id), streak = g.lastPlay === id ? g.playStreak + 1 : 0;
  return { gain: Math.max(1, Math.round((g.act === 2 ? P.act2 : P.base) * [1, .45, .2][Math.min(streak, 2)])), streak };
}
function doPlay(g, id) {
  const { gain, streak } = playGain(g, id);
  g.laugh = Math.min(100, g.laugh + gain); g.lastPlay = id; g.playStreak = streak;
  const lines = L.play(id, g.act, g.riddle);
  if (id === 'riddle') g.riddle++;
  if (streak) lines.splice(lines.length - 1, 1, L.REPEAT[Math.min(streak, 2)]);
  g.react = { kind: 'play', id, gain, t: 0, dur: 1.15, lines };
  setMode(g, 'react'); setFace(g, streak ? 'grumpy' : 'laugh', 1.4);
  g.bubble = null;
  emit(g, 'play', { id, gain, x: g.boss.x, y: g.boss.y - 70 }); sfx(g, streak ? 'meh' : 'laugh');
}
function doSnack(g, id) {
  const S = SNACKS.find(s => s.id === id);
  if (!(g.items[id] > 0)) { sfx(g, 'nope'); return; }
  g.items[id]--;
  const heal = Math.min(S.heal, g.maxHp - g.hp);
  g.hp += heal; g.stats.heals++;
  if (S.shield) g.shield = true;
  g.react = { kind: 'snack', id, gain: heal, t: 0, dur: 1.05, lines: L.snack(id, heal) };
  setMode(g, 'react'); g.bubble = null;
  emit(g, 'heal', { x: g.boat.x, y: g.boat.y, amount: heal, shield: !!S.shield }); sfx(g, 'heal');
}

// ---------- 물총 ----------
function startAim(g) { g.aim = { t: -AIM.lead, shots: Array.from({ length: AIM.shots }, () => ({ judge: null, r: 0 })), total: 0, doneT: null }; setMode(g, 'aim'); g.bubble = null; }
const aimScale = g => diff(g).ring;
export function aimRadius(g, i) {
  const s = aimScale(g), start = i * AIM.gap * s, u = (g.aim.t - start) / (AIM.dur * s);
  return AIM.start * (1 - u);
}
const aimStarted = (g, i) => g.aim.t >= i * AIM.gap * aimScale(g);
function shoot(g) {
  const A = g.aim, i = A.shots.findIndex(s => !s.judge);
  if (i < 0 || !aimStarted(g, i)) return;
  const r = aimRadius(g, i);
  if (r > AIM.r0 + 46) return;   // 너무 일찍 누르면 그냥 넘어간다
  const d = Math.abs(r - AIM.r0);
  judgeShot(g, i, JUDGES.find(j => d <= j.within) || MISS, r);
}
function judgeShot(g, i, J, r) {
  const A = g.aim, shot = A.shots[i];
  shot.judge = J.id; shot.r = r;
  const dmg = J.dmg * diff(g).gun;
  g.energy = Math.max(0, +(g.energy - dmg).toFixed(2)); A.total += dmg; g.stats.shots[J.id]++;
  if (J.id !== 'miss') { g.boss.squash = 1; setFace(g, J.id === 'perfect' ? 'dizzy' : 'grumpy', .9); }
  else setFace(g, 'happy', .9);
  emit(g, 'shot', { judge: J.id, dmg, x: g.boss.x, y: g.boss.y - 62, from: { x: g.boat.x, y: g.boat.y } });
  sfx(g, J.id === 'miss' ? 'squirt' : 'water');
}
function updateAim(g, dt) {
  const A = g.aim; A.t += dt;
  A.shots.forEach((s, i) => { if (!s.judge && aimStarted(g, i) && aimRadius(g, i) < AIM.r0 - 24) judgeShot(g, i, MISS, aimRadius(g, i)); });
  if (A.doneT == null && (A.shots.every(s => s.judge) || g.energy <= 0)) A.doneT = A.t;
  if (A.doneT != null && A.t - A.doneT > .75) {
    const lines = g.energy <= 0 ? L.WATER.last : A.total >= 14 ? L.WATER.big : A.total >= 7 ? L.WATER.mid : L.WATER.low;
    g.aim = null;
    talk(g, lines, { kind: 'next' });
  }
}

// ---------- 결말 ----------
function startEnding(g, kind) {
  const id = diff(g).id, best = g.meta.best[id] ||= { hits: null, graze: 0, clears: 0, endings: { win: false, friend: false } };
  const s = g.stats, firstEnding = !best.endings[kind];
  const newHits = best.hits == null || s.hits < best.hits, newGraze = s.graze > best.graze;
  if (newHits) best.hits = s.hits;
  if (newGraze) best.graze = s.graze;
  best.endings[kind] = true; best.clears++;
  if (kind === 'win') g.meta.bossLosses++; else g.meta.friends++;
  g.result = { kind, hits: s.hits, graze: s.graze, time: Math.round(s.time), newHits, newGraze, firstEnding };
  g.cine = { kind, t: 0, dur: 3 };
  g.hazards = []; g.bubble = null;
  setMode(g, 'cine'); setFace(g, kind === 'win' ? 'dizzy' : 'laugh', 99);
  emit(g, 'music', { name: kind === 'win' ? 'win' : 'friend' }); emit(g, 'save'); emit(g, 'wipe');
  if (kind === 'friend') emit(g, 'rain', { on: false });
}
function cineDone(g) {
  const kind = g.cine.kind;
  if (kind === 'top') { g.boss.top = true; g.cine = null; talk(g, L.ACT2, { kind: 'next' }); return; }
  talk(g, L.ENDINGS[kind].lines, { kind: 'ending' });
}

// ---------- 쓰러짐 ----------
function sink(g) {
  setMode(g, 'sink'); g.meta.playerLosses++;
  g.bubble = null; g.over = { index: 0, line: L.SINK[g.meta.playerLosses % L.SINK.length] };
  emit(g, 'save'); sfx(g, 'sink'); emit(g, 'music', { name: null });
}
function retry(g) {
  const cp = g.checkpoint, keep = { stats: g.stats, checkpoint: cp };
  Object.assign(g, fresh(g), keep);
  Object.assign(g, { act: cp.act, energy: cp.energy, laugh: cp.laugh, items: { ...cp.items }, done: [...cp.done] });
  g.boss.top = cp.act === 2;
  emit(g, 'music', { name: cp.act === 2 ? 'act2' : 'act1' }); emit(g, 'wipe'); emit(g, 'rain', { on: true });
  const left = (cp.act === 1 ? ORDER.act1 : ORDER.act2).filter(n => !g.done.includes(n));
  talk(g, L.retry(g.meta), { kind: 'attack', name: left[0] || (cp.act === 1 ? ORDER.act1[0] : ORDER.act2[0]) });
}

// ---------- 입력 ----------
export function press(g, key) {
  if (g.paused) return;
  switch (g.mode) {
    case 'title':
      if (key === 'left' || key === 'right') { g.level = clamp(g.level + (key === 'left' ? -1 : 1), 0, DIFFS.length - 1); g.meta.level = g.level; Object.assign(g, { hp: diff(g).hp, maxHp: diff(g).hp }); sfx(g, 'tick'); }
      else if (key === 'confirm') { sfx(g, 'start'); startBattle(g); }
      return;
    case 'talk': if (key === 'confirm') advanceTalk(g); else if (key === 'cancel') g.talk.shown = g.talk.lines[g.talk.index].text.length; return;
    case 'turn':
      if (key === 'left' || key === 'right') { g.turn.index = (g.turn.index + (key === 'left' ? 2 : 1)) % 3; sfx(g, 'tick'); }
      else if (key === 'confirm') chooseCard(g);
      return;
    case 'sub': {
      const list = g.sub.kind === 'play' ? PLAYS : SNACKS;
      if (key === 'up' || key === 'down') { g.sub.index = (g.sub.index + (key === 'up' ? list.length - 1 : 1)) % list.length; sfx(g, 'tick'); }
      else if (key === 'cancel') { setMode(g, 'turn'); g.sub = null; sfx(g, 'back'); }
      else if (key === 'confirm') { const item = list[g.sub.index]; if (g.sub.kind === 'play') doPlay(g, item.id); else doSnack(g, item.id); }
      return;
    }
    case 'aim': if (key === 'confirm') shoot(g); return;
    case 'cine': if (key === 'confirm' && g.modeT > .6) g.cine.t = g.cine.dur; return;
    case 'gameover':
      if (key === 'left' || key === 'right') { g.over.index = 1 - g.over.index; sfx(g, 'tick'); }
      else if (key === 'confirm' && g.modeT > .5) { sfx(g, 'start'); if (g.over.index === 0) retry(g); else toTitle(g); }
      return;
    case 'ending': if (key === 'confirm' && g.modeT > .8) { sfx(g, 'start'); toTitle(g); } return;
    default:
  }
}
// 화면을 눌렀을 때 (화면 좌표 720x720). 처리했으면 true.
export function tap(g, x, y) {
  if (g.paused) return false;
  switch (g.mode) {
    case 'title': {
      const i = UI.levels.findIndex(r => inRect(r, x, y));
      if (i >= 0) { if (i !== g.level) { g.level = i; g.meta.level = i; Object.assign(g, { hp: diff(g).hp, maxHp: diff(g).hp }); sfx(g, 'tick'); } return true; }
      if (inRect(UI.start, x, y)) { press(g, 'confirm'); return true; }
      return false;
    }
    case 'turn': {
      const i = UI.cards.findIndex(r => inRect(r, x, y));
      if (i < 0) return false;
      if (i !== g.turn.index) { g.turn.index = i; sfx(g, 'tick'); }
      chooseCard(g); return true;
    }
    case 'sub': {
      const S = UI.sub, list = g.sub.kind === 'play' ? PLAYS : SNACKS;
      if (inRect(UI.back, x, y)) { press(g, 'cancel'); return true; }
      const i = Math.floor((y - S.top) / S.row);
      if (x >= S.x && x <= S.x + S.w && i >= 0 && i < list.length) { g.sub.index = i; press(g, 'confirm'); return true; }
      if (!inRect({ x: S.x, y: S.y, w: S.w, h: S.top - S.y + list.length * S.row + 20 }, x, y)) { press(g, 'cancel'); return true; }
      return false;
    }
    case 'gameover': {
      const i = UI.over.findIndex(r => inRect(r, x, y));
      if (i >= 0) { g.over.index = i; press(g, 'confirm'); return true; }
      return false;
    }
    case 'ending': if (inRect(UI.end, x, y)) { press(g, 'confirm'); return true; } return false;
    case 'talk': case 'aim': case 'cine': press(g, 'confirm'); return true;
    default: return false;
  }
}

// ---------- 시간 흐름 ----------
function savePrev(g) {
  const b = g.boat, s = g.boss;
  b.px = b.x; b.py = b.y; s.px = s.x; s.py = s.y; s.pz = s.z;
  for (const h of g.hazards) { h.px = h.x; h.py = h.y; if (h.kind === 'ring') h.pr = h.r; if (h.kind === 'spoke') h.pa = h.a; }
}
export function tick(g, dt, held = {}) {
  if (g.paused) return;
  savePrev(g);
  g.t += dt; g.modeT += dt;
  g.shake = Math.max(0, g.shake - dt); g.flash = Math.max(0, g.flash - dt * 2.5);
  const b = g.boss;
  b.spin += b.spinV * dt; b.spinV += (1.2 - b.spinV) * Math.min(1, dt * 2.5);
  b.squash = Math.max(0, b.squash - dt * 3.2);
  if (b.gz > 0) b.gz -= dt;
  if (b.top) b.topSpin += dt * 14;
  if (b.faceT > 0) { b.faceT -= dt; if (b.faceT <= 0) b.face = baseFace(g); }
  if (g.bubble && g.mode !== 'turn') { g.bubble.t -= dt; if (g.bubble.t <= 0) g.bubble = null; }
  if (g.mode !== 'title' && g.mode !== 'ending' && g.mode !== 'gameover') g.stats.time += dt;
  if (g.boat.inv > 0) g.boat.inv = Math.max(0, g.boat.inv - dt);
  switch (g.mode) {
    case 'talk': if (g.talk) g.talk.shown = Math.min(g.talk.lines[g.talk.index].text.length, g.talk.shown + dt * 40); break;
    case 'dodge': updateDodge(g, dt, held); break;
    case 'aim': updateAim(g, dt); break;
    case 'react': g.react.t += dt; if (g.react.t >= g.react.dur) { const lines = g.react.lines; g.react = null; talk(g, lines, { kind: 'next' }); } break;
    case 'cine': g.cine.t += dt; if (g.cine.t >= g.cine.dur) cineDone(g); break;
    case 'sink': if (g.modeT >= 1.8) { setMode(g, 'gameover'); g.bubble = { text: L.retry({ playerLosses: g.meta.playerLosses })[0].text, t: 99 }; } break;
    default:
  }
  if (g.mode !== 'dodge' && g.mode !== 'sink') idleBoat(g, dt);
}
// 차례가 아닐 때 배동이는 천천히 가운데 쪽으로 떠간다
function idleBoat(g, dt) {
  const b = g.boat, tx = ARENA.x, ty = ARENA.y - 24;
  b.vx = (tx - b.x) * .8; b.vy = (ty - b.y) * .8;
  b.x += b.vx * dt; b.y += b.vy * dt; b.moving = false;
}
function updateDodge(g, dt, held) {
  if (g.hitstop > 0) { g.hitstop -= dt; return; }
  const A = g.attack;
  A.t += dt;
  moveBoat(g, dt, held);
  PATTERNS[A.name].update(g, A, dt, kit(g));
  stepHazards(g, dt);
  collide(g);
  if (g.hp <= 0) { g.hp = 0; sink(g); return; }
  if (A.dur && A.t >= A.dur) endAttack(g);
  else if (A.t > 40) endAttack(g);   // 안전장치
}
function moveBoat(g, dt, held) {
  const b = g.boat;
  let ix = (held.right ? 1 : 0) - (held.left ? 1 : 0) + (held.ax || 0), iy = (held.down ? 1 : 0) - (held.up ? 1 : 0) + (held.ay || 0);
  const len = Math.hypot(ix, iy);
  if (len > 1) { ix /= len; iy /= len; }
  const speed = held.slow ? SLOW : SPEED;
  let pullX = 0, pullY = 0;
  for (const h of g.hazards) {
    if (h.kind !== 'whirl' || h.age < h.delay) continue;
    const dx = h.x - b.x, dy = h.y - b.y, d = Math.hypot(dx, dy);
    if (d < h.pull && d > 1) { const f = h.power * (1 - d / h.pull); pullX += dx / d * f; pullY += dy / d * f; }
  }
  const pl = Math.hypot(pullX, pullY);
  if (pl > PULL_MAX) { pullX *= PULL_MAX / pl; pullY *= PULL_MAX / pl; }
  b.vx = ix * speed + pullX; b.vy = iy * speed + pullY;
  b.x += b.vx * dt; b.y += b.vy * dt;
  keepInside(b);
  b.moving = Math.hypot(ix, iy) > .05;
  if (b.moving) b.dir = Math.atan2(iy, ix);
}
export function keepInside(b) {
  const dx = b.x - ARENA.x, dy = b.y - ARENA.y, d = Math.hypot(dx, dy), max = ARENA.r - BOAT.keep;
  if (d > max) { b.x = ARENA.x + dx / d * max; b.y = ARENA.y + dy / d * max; }
}
function bezier(p0, c, p2, u) {
  const v = 1 - u;
  return { x: v * v * p0.x + 2 * v * u * c.x + u * u * p2.x, y: v * v * p0.y + 2 * v * u * c.y + u * u * p2.y };
}
function stepHazards(g, dt) {
  const list = g.hazards;
  for (const h of list) {
    h.age += dt;
    if (h.gz > 0) h.gz -= dt;
    const live = h.age >= h.delay;
    if (h.kind === 'drop' || h.kind === 'green') {
      if (live && (h.vx || h.vy)) {
        h.x += h.vx * dt; h.y += h.vy * dt;
        const dx = h.x - ARENA.x, dy = h.y - ARENA.y, d2 = dx * dx + dy * dy, lim = ARENA.r - h.r;
        if (d2 > lim * lim && dx * h.vx + dy * h.vy > 0) {
          if (h.bounce > 0) {
            const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, dot = h.vx * nx + h.vy * ny;
            h.vx -= 2 * dot * nx; h.vy -= 2 * dot * ny; h.bounce--;
            h.x = ARENA.x + nx * lim; h.y = ARENA.y + ny * lim;
          } else if (d2 > (ARENA.r + 14) ** 2) h.dead = true;
        }
      }
    } else if (h.kind === 'ring') {
      if (live) { h.r += h.vr * dt; if (h.va) for (const gap of h.gaps) gap.a += h.va * dt; }
      if ((h.min && h.r < h.min) || (h.max && h.r > h.max)) h.dead = true;
    } else if (h.kind === 'umb') {
      const u = clamp((h.age - h.delay) / h.fly, 0, 1), p = u < .5 ? bezier(h.p0, h.c1, h.p2, u * 2) : bezier(h.p2, h.c2, h.p0, (u - .5) * 2);
      h.x = p.x; h.y = p.y;
    }
    if (h.burst && !h.burst.done && live) {
      h.burst.done = true;
      const B = h.burst, off = rand(g) * TAU;
      for (let i = 0; i < B.n; i++) { const a = off + i * TAU / B.n; spawn(g, { kind: 'drop', x: h.x + Math.cos(a) * 18, y: h.y + Math.sin(a) * 18, vx: Math.cos(a) * B.speed, vy: Math.sin(a) * B.speed, r: B.r, ttl: B.ttl, small: true }); }
      emit(g, 'splash', { x: h.x, y: h.y, big: true }); g.shake = Math.max(g.shake, .12);
    }
    if (h.zap && !h.zapped && live) { h.zapped = true; emit(g, 'zap', { x: h.x, y: h.y }); g.flash = 1; g.shake = Math.max(g.shake, .18); }
    if (h.age > h.ttl) h.dead = true;
  }
  if (list.some(h => h.dead)) g.hazards = list.filter(h => !h.dead);
}
const isOn = h => !h.visual && h.age >= h.delay && (h.hold == null || h.age < h.delay + h.hold);
// 배동이 한가운데(x, y) 에서 위험 가장자리까지 거리. 0 보다 작으면 닿았다.
export function gapTo(h, x, y) {
  switch (h.kind) {
    case 'drop': case 'green': case 'zone': case 'umb': case 'whirl': return Math.hypot(x - h.x, y - h.y) - h.r;
    case 'ring': {
      const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy), radial = Math.abs(d - h.r) - h.th / 2;
      if (radial < BOAT.hit + GRAZE) {
        const ang = Math.atan2(dy, dx), margin = (BOAT.hit + 2) / Math.max(d, 1);
        for (const gap of h.gaps) {
          const half = h.arc ? gap.w / 2 / Math.max(h.r, 1) : gap.w;
          if (Math.abs(angDiff(ang, gap.a)) < half - margin) return 99;
        }
      }
      return radial;
    }
    case 'sector': {
      const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy), ad = Math.abs(angDiff(Math.atan2(dy, dx), h.a)) - h.hw;
      const angOut = ad > 0 ? d * Math.sin(Math.min(ad, Math.PI / 2)) : -1, radOut = Math.max(h.r0 - d, d - h.r1);
      if (angOut < 0 && radOut < 0) return -1;
      return Math.max(angOut, radOut);
    }
    case 'spoke': {
      const cx = Math.cos(h.a), cy = Math.sin(h.a), dx = x - h.x, dy = y - h.y;
      const along = clamp(dx * cx + dy * cy, h.r0, h.r1);
      return Math.hypot(dx - cx * along, dy - cy * along) - h.th / 2;
    }
    default: return 99;
  }
}
function collide(g) {
  const b = g.boat;
  b.near = 99;
  const check = (gap, h) => {
    if (gap < b.near) b.near = gap;
    if (gap < 0) { if (b.inv <= 0) hurt(g, h); }
    else if (gap < GRAZE && b.inv <= 0 && !(h.gz > 0)) {
      h.gz = h.persist || h === g.boss ? .8 : 999;
      g.stats.graze++;
      emit(g, 'graze', { x: b.x, y: b.y, n: g.stats.graze }); sfx(g, 'graze');
    }
  };
  for (const h of g.hazards) {
    if (!isOn(h)) continue;
    const gap = gapTo(h, b.x, b.y) - BOAT.hit;
    if (h.kind === 'green') {
      if (gap < 4) { h.dead = true; const heal = Math.min(3, g.maxHp - g.hp); g.hp += heal; emit(g, 'heal', { x: h.x, y: h.y, amount: heal, small: true }); sfx(g, 'heal'); }
      continue;
    }
    check(gap, h);
  }
  const s = g.boss;
  if (s.harm && s.z < 10) check(Math.hypot(s.x - b.x, s.y - b.y) - s.hr - BOAT.hit, s);
  if (g.hazards.some(h => h.dead)) g.hazards = g.hazards.filter(h => !h.dead);
}
function hurt(g, h) {
  const b = g.boat, d = diff(g);
  b.inv = d.inv; g.hitstop = .05; g.shake = .4;
  if (h && h.kind === 'drop') h.dead = true;
  if (g.shield) { g.shield = false; emit(g, 'shield', { x: b.x, y: b.y }); sfx(g, 'shield'); return; }
  g.hp = Math.max(0, g.hp - d.dmg); g.stats.hits++;
  setFace(g, 'laugh', .8);
  emit(g, 'hit', { x: b.x, y: b.y, dmg: d.dmg }); sfx(g, 'hit');
}

// ---------- 자동화와 시험용 ----------
export function summarize(g) {
  return {
    mode: g.mode, level: diff(g).id, act: g.act, hp: g.hp, maxHp: g.maxHp, shield: g.shield,
    energy: g.energy, laugh: g.laugh, attack: g.attack?.name || null, attackTime: g.attack ? +g.attack.t.toFixed(2) : null,
    hazards: g.hazards.length, boat: { x: Math.round(g.boat.x), y: Math.round(g.boat.y) }, boss: { x: Math.round(g.boss.x), y: Math.round(g.boss.y), face: g.boss.face, top: g.boss.top },
    turn: g.mode === 'turn' ? CARDS[g.turn.index].id : null, sub: g.sub, items: g.items, talk: g.talk ? g.talk.lines[g.talk.index].text : null,
    cine: g.cine?.kind || null, ending: g.result?.kind || null, stats: g.stats,
  };
}
// ?debug=... 로 장면을 바로 연다: turn, aim, play, act2, attack:이름, win, friend, end:win, end:friend, gameover
export function debugJump(g, spec) {
  const [what, arg] = String(spec).split(':');
  startBattle(g); g.events.length = 0;
  emit(g, 'music', { name: 'act1' });
  const toAct2 = () => { g.act = 2; g.boss.top = true; g.energy = 50; checkpoint(g); emit(g, 'music', { name: 'act2' }); };
  switch (what) {
    case 'attack': { const name = PATTERNS[arg] ? arg : 'spin'; if (PATTERNS[name].act === 2) toAct2(); startAttack(g, name); break; }
    case 'turn': startTurn(g); break;
    case 'turn2': toAct2(); startTurn(g); break;
    case 'aim': startTurn(g); startAim(g); break;
    case 'play': startTurn(g); g.turn.index = 1; chooseCard(g); break;
    case 'snack': startTurn(g); g.turn.index = 2; chooseCard(g); break;
    case 'act2': g.energy = 50; g.done = [...ORDER.act1]; startAct2(g); break;
    case 'win': toAct2(); g.energy = 0; startEnding(g, 'win'); break;
    case 'friend': toAct2(); g.laugh = 100; startEnding(g, 'friend'); break;
    case 'end': { const kind = arg === 'friend' ? 'friend' : 'win'; toAct2(); if (kind === 'win') g.energy = 0; else g.laugh = 100; startEnding(g, kind); g.cine = null; g.talk = null; setMode(g, 'ending'); break; }
    case 'gameover': startAttack(g, 'spin'); g.hp = 0; sink(g); g.modeT = 1.8; setMode(g, 'gameover'); g.bubble = { text: L.retry(g.meta)[0].text, t: 99 }; break;
    default: break;
  }
}
