// 똑딱 경: 한밤의 시계탑, 전투 흐름과 규칙을 상태 기계로 끝까지 돌려 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../../public/play/ttokttak/core.mjs';
import * as L from '../../public/play/ttokttak/lines.mjs';

const newGame = (level = 1, seed = 5, meta = C.createMeta()) => { meta.level = level; return C.createGame(meta, seed); };
const step = (g, seconds, held = {}) => { for (let i = 0; i < Math.round(seconds * 60); i++) C.tick(g, C.STEP, held); };
// 이야기와 짧은 장면을 넘긴다
const settle = g => { for (let i = 0; i < 800 && ['talk', 'cine', 'react'].includes(g.mode); i++) { if (g.mode === 'talk') C.press(g, 'confirm'); else step(g, .1); } };
// 똑딱 경 공격을 버틴다: 체력을 채워 가며 끝날 때까지 흘려보낸다
const survive = g => { for (let n = 0; g.mode === 'dodge' && n < 6000; n++) { g.hp = g.maxHp; step(g, C.STEP); } };
// 종 치기: 바늘이 목표 숫자를 딱 가리킬 때 누른다
function bellPerfect(g) {
  g.turn.index = 0; C.press(g, 'confirm'); assert.equal(g.mode, 'bell');
  for (let i = 0; i < 2000 && g.mode === 'bell'; i++) {
    const B = g.bell;
    if (B && B.wait <= 0 && B.doneT == null && Math.abs(C.angDiff(B.angle, C.clockAngle(B.target))) < B.speed * C.STEP * .6) C.press(g, 'confirm');
    step(g, C.STEP);
  }
}
// 자장가: 화살표가 고리에 닿는 순간 같은 화살표를 누른다
function lullPerfect(g) {
  g.turn.index = 1; C.press(g, 'confirm'); assert.equal(g.mode, 'lull');
  for (let i = 0; i < 2000 && g.mode === 'lull'; i++) {
    const S = g.lull;
    if (S) for (const n of S.notes) if (!n.judge && Math.abs(S.t - n.at) < C.STEP * .6) C.press(g, n.dir);
    step(g, C.STEP);
  }
}
const open = (level = 1, meta) => { const g = newGame(level, 5, meta); C.press(g, 'confirm'); settle(g); return g; };
const toTurn = (level = 1, meta) => { const g = open(level, meta); survive(g); settle(g); assert.equal(g.mode, 'turn'); return g; };
// 차례마다 action 을 하고 공격을 버티며 결말까지 간다
function playThrough(g, action) {
  const seen = [];
  for (let n = 0; n < 80 && g.mode !== 'ending'; n++) {
    if (g.mode === 'turn') action(g, n);
    else if (g.mode === 'dodge') { seen.push(g.attack.name); survive(g); }
    else if (g.mode === 'bell' || g.mode === 'lull') step(g, .1);
    settle(g);
  }
  return seen;
}

test('처음부터: 인사, 첫 공격(바늘 쓸기), 내 차례 행동 세 개가 12시, 4시, 8시에 있다', () => {
  const g = newGame();
  assert.equal(g.mode, 'title');
  C.press(g, 'confirm');
  assert.equal(g.mode, 'talk');
  settle(g);
  assert.equal(g.mode, 'dodge'); assert.equal(g.attack.name, 'sweep');
  survive(g); settle(g);
  assert.equal(g.mode, 'turn');
  assert.deepEqual(C.ACTIONS.map(a => [a.id, a.num]), [['bell', 12], ['lull', 4], ['snack', 8]]);
  assert.equal(C.summarize(g).turn, 'bell');
  C.press(g, 'right'); assert.equal(C.summarize(g).turn, 'lull');
  C.press(g, 'right'); assert.equal(C.summarize(g).turn, 'snack');
  C.press(g, 'right'); assert.equal(C.summarize(g).turn, 'bell');
  C.press(g, 'left'); assert.equal(C.summarize(g).turn, 'snack');
  C.press(g, 'up'); assert.equal(C.summarize(g).turn, 'bell');
  // 버튼은 시계판 숫자 자리에 있고, 누르면 그 행동이 된다
  const four = C.UI.actions[1];
  assert.ok(Math.abs(Math.atan2(four.y - C.ARENA.y, four.x - C.ARENA.x) - C.clockAngle(4)) < 1e-9);
  assert.equal(C.tap(g, four.x, four.y), true); assert.equal(g.mode, 'lull');
});

test('종 치기로 태엽을 다 풀면 자정 종, 2막, 자정 대소동을 지나 "이겼다" 결말', () => {
  const g = newGame();
  C.press(g, 'confirm'); settle(g);
  let sawMidnight = false;
  const seen = [];
  for (let n = 0; n < 80 && g.mode !== 'ending'; n++) {
    if (g.mode === 'turn') bellPerfect(g);
    else if (g.mode === 'dodge') { seen.push(g.attack.name); survive(g); }
    if (g.mode === 'cine' && g.cine.kind === 'midnight') sawMidnight = true;
    for (let i = 0; i < 800 && ['talk', 'cine', 'react'].includes(g.mode); i++) {
      if (g.mode === 'cine' && g.cine.kind === 'midnight') sawMidnight = true;
      if (g.mode === 'talk') C.press(g, 'confirm'); else step(g, .1);
    }
  }
  assert.equal(g.mode, 'ending'); assert.equal(g.result.kind, 'win'); assert.equal(g.energy, 0);
  assert.ok(sawMidnight, '자정 종 장면을 거쳐야 한다');
  assert.equal(g.act, 2);
  assert.ok(seen.includes('finale'), '마지막 자정 대소동이 나와야 한다: ' + seen.join(','));
  assert.ok(seen.some(n => C.ORDER.act1.includes(n)) && seen.some(n => C.ORDER.act2.includes(n)));
  assert.equal(g.meta.bossLosses, 1); assert.equal(g.meta.bossSleeps, 0);
  assert.equal(g.meta.best.normal.endings.win, true);
  assert.equal(g.meta.best.normal.endings.sleep, false);
  assert.ok(g.stats.bells.perfect >= 9, '딱 맞춘 종이 기록된다');
  C.press(g, 'confirm'); step(g, 1); C.press(g, 'confirm');
  assert.equal(g.mode, 'title');
});

test('자장가로 졸음을 가득 채우면 "쿨쿨 잠들었다" 결말', () => {
  const g = newGame();
  C.press(g, 'confirm'); settle(g);
  playThrough(g, gg => lullPerfect(gg));
  assert.equal(g.mode, 'ending'); assert.equal(g.result.kind, 'sleep'); assert.equal(g.sleep, 100);
  assert.ok(g.energy > 0);
  assert.equal(g.meta.bossSleeps, 1); assert.equal(g.meta.bossLosses, 0);
  assert.equal(g.meta.best.normal.endings.sleep, true);
  assert.equal(g.boss.face, 'asleep');
});

test('종 치기: 정확할수록 많이 풀리고, 차례가 갈수록 바늘이 빨라진다', () => {
  const g = toTurn();
  const first = C.bellSpeed(g);
  bellPerfect(g);
  assert.equal(g.energy, 100 - 3 * 10);
  assert.deepEqual(g.stats.bells, { perfect: 3, great: 0, good: 0, miss: 0 });
  assert.ok(C.bellSpeed(g) > first, `${C.bellSpeed(g)} > ${first}`);
  // 아무것도 안 누르면 바늘이 목표를 두 번 지나친 뒤 헛방
  const h = toTurn();
  h.turn.index = 0; C.press(h, 'confirm');
  step(h, 18);
  assert.equal(h.stats.bells.miss, 3);
  assert.equal(h.energy, 100 - 3 * C.BELL_MISS.dmg);
});

test('자장가: 맞는 화살표를 제때 누르면 졸음, 다른 화살표나 놓치면 삐끗', () => {
  const g = toTurn();
  lullPerfect(g);
  assert.equal(g.stats.notes.perfect, 4);
  assert.equal(g.sleep, 4 * C.LULL.gain.perfect);
  const h = toTurn();
  h.turn.index = 1; C.press(h, 'confirm');
  const S = h.lull, first = S.notes[0], wrong = C.DIRS.find(d => d !== first.dir);
  for (let i = 0; i < 400 && Math.abs(S.t - first.at) > C.STEP; i++) step(h, C.STEP);
  C.press(h, wrong);
  assert.equal(first.judge, 'miss');
  step(h, 8);
  assert.equal(h.stats.notes.miss, S.notes.length);
  assert.equal(h.sleep, 0);
  // 차례가 갈수록 화살표가 늘어난다 (4, 5, 6)
  assert.ok(h.counts.lull === 1);
});

test('똑딱 경이 공격하면 졸음이 조금 깬다', () => {
  const g = toTurn();
  lullPerfect(g);
  const before = g.sleep;
  settle(g);
  assert.equal(g.mode, 'dodge');
  survive(g); settle(g);
  assert.equal(g.mode, 'turn');
  assert.equal(g.sleep, before - C.DIFFS[1].wake);
  assert.ok(g.events.some(e => e.type === 'wake'));
});

test('간식은 개수가 정해져 있고, 다 먹으면 더 고를 수 없다', () => {
  const g = toTurn();
  assert.deepEqual(g.items, { cheese: 2, milk: 1, seed: 2 });
  const eat = id => {
    for (let i = 0; i < 30 && g.mode !== 'turn'; i++) { if (g.mode === 'dodge') survive(g); settle(g); }
    g.hp = 5; g.turn.index = 2; C.press(g, 'confirm');
    if (g.mode !== 'sub') return false;
    g.sub.index = C.SNACKS.findIndex(s => s.id === id); C.press(g, 'confirm');
    return g.mode === 'react';
  };
  assert.ok(eat('cheese')); assert.equal(g.hp, 15); assert.equal(g.items.cheese, 1);
  assert.ok(eat('milk')); assert.equal(g.hp, 25); assert.equal(g.items.milk, 0);
  // 없는 간식은 골라도 그대로
  for (let i = 0; i < 30 && g.mode !== 'turn'; i++) { if (g.mode === 'dodge') survive(g); settle(g); }
  g.turn.index = 2; C.press(g, 'confirm'); g.sub.index = 1; C.press(g, 'confirm');
  assert.equal(g.mode, 'sub'); assert.equal(g.items.milk, 0);
  C.press(g, 'cancel'); assert.equal(g.mode, 'turn');
  g.wind = 0;
  assert.ok(eat('seed')); assert.equal(g.wind, C.WIND.max, '해바라기씨는 태엽 게이지를 가득 채운다');
  assert.ok(eat('cheese')); assert.ok(eat('seed'));
  for (let i = 0; i < 30 && g.mode !== 'turn'; i++) { if (g.mode === 'dodge') survive(g); settle(g); }
  g.turn.index = 2; C.press(g, 'confirm');
  assert.equal(g.mode, 'turn'); assert.equal(g.bubble.text, L.EMPTY_BAG);
  assert.equal(g.stats.heals, 5);
});

test('태엽 감기: 누르고 있으면 탄막 시간이 느려지고 게이지가 줄어든다', () => {
  const g = open();
  assert.equal(g.mode, 'dodge');
  g.wind = 100;
  const a = structuredClone(g), b = structuredClone(g);
  step(a, 1, {}); step(b, 1, { wind: true });
  assert.ok(b.attack.t < a.attack.t * .6, `감기 ${b.attack.t.toFixed(2)} < 그냥 ${a.attack.t.toFixed(2)} x 0.6`);
  assert.equal(a.wind, 100);
  assert.ok(Math.abs(b.wind - (100 - C.WIND.use)) < 1, `게이지 ${b.wind}`);
  assert.equal(b.mouse.winding, true);
  // 게이지가 없으면 감을 수 없다
  const c = structuredClone(g); c.wind = 0;
  step(c, 1, { wind: true });
  assert.equal(c.mouse.winding, false);
  assert.ok(Math.abs(c.attack.t - a.attack.t) < .01);
});

test('태엽 게이지: 아슬아슬하게 스치거나 민트 별 조각에 닿으면 찬다', () => {
  const g = open(); g.wind = 10;
  const h = { kind: 'ball', style: 'pellet', x: g.mouse.x + C.MOUSE.hit + 6 + 5, y: g.mouse.y, vx: 0, vy: 0, r: 6, delay: 0, ttl: 9, age: 1, id: 999, px: 0, py: 0 };
  g.hazards = [h];
  C.tick(g, C.STEP, {});
  assert.equal(g.stats.graze, 1); assert.equal(g.wind, 10 + C.WIND.graze);
  assert.equal(g.stats.hits, 0);
  C.tick(g, C.STEP, {});
  assert.equal(g.stats.graze, 1, '같은 탄으로는 한 번만');
  g.hazards = [{ kind: 'star', x: g.mouse.x, y: g.mouse.y, vx: 0, vy: 0, r: 10, delay: 0, ttl: 9, age: 1, id: 1000, px: 0, py: 0 }];
  C.tick(g, C.STEP, {});
  assert.equal(g.stats.stars, 1); assert.equal(g.wind, 10 + C.WIND.graze + C.WIND.star);
  assert.equal(g.hazards.length, 0);
  g.wind = 99; g.hazards = [{ kind: 'star', x: g.mouse.x, y: g.mouse.y, vx: 0, vy: 0, r: 10, delay: 0, ttl: 9, age: 1, id: 1001, px: 0, py: 0 }];
  C.tick(g, C.STEP, {});
  assert.equal(g.wind, C.WIND.max, '가득 넘게는 안 찬다');
});

test('시계판 밖으로 나갈 수 없다', () => {
  const g = open();
  for (const held of [{ right: true }, { up: true, left: true }, { ax: .3, ay: 1 }]) {
    g.hazards = []; step(g, 4, held);
    const d = Math.hypot(g.mouse.x - C.ARENA.x, g.mouse.y - C.ARENA.y);
    assert.ok(d <= C.ARENA.r - C.MOUSE.keep + 1e-6, `${d.toFixed(2)} <= ${C.ARENA.r - C.MOUSE.keep}`);
    assert.ok(d > C.ARENA.r - C.MOUSE.keep - 2, '벽까지는 간다');
  }
});

test('맞으면 잠깐 무적이고, 무적이 끝나면 다시 맞는다', () => {
  const g = open();
  const d = C.DIFFS[1], hp = g.hp;
  const zone = id => ({ kind: 'zone', x: g.mouse.x, y: g.mouse.y, r: 30, delay: 0, ttl: 99, age: 1, id, px: 0, py: 0 });
  g.hazards = [zone(1)];
  C.tick(g, C.STEP, {});
  assert.equal(g.hp, hp - d.dmg); assert.equal(g.stats.hits, 1);
  assert.ok(Math.abs(g.mouse.inv - d.inv) < .02);
  step(g, d.inv - .2);
  g.hazards = [zone(2)]; C.tick(g, C.STEP, {});
  assert.equal(g.stats.hits, 1, '무적 시간에는 안 맞는다');
  step(g, .4);
  g.hazards = [zone(3)]; C.tick(g, C.STEP, {});
  assert.equal(g.stats.hits, 2);
  assert.equal(g.hp, hp - 2 * d.dmg);
});

test('예고 중인 위험은 닿아도 괜찮다', () => {
  const g = open();
  g.hazards = [{ kind: 'zone', x: g.mouse.x, y: g.mouse.y, r: 30, delay: .5, ttl: 99, age: 0, id: 1, px: 0, py: 0 }];
  step(g, .3);
  assert.equal(g.stats.hits, 0);
});

test('쓰러지면 그 막의 처음부터 다시 하고, 진 횟수가 저장된다', () => {
  const g = open();
  g.hp = 1;
  g.hazards = [{ kind: 'zone', x: g.mouse.x, y: g.mouse.y, r: 30, delay: 0, ttl: 99, age: 1, id: 1, px: 0, py: 0 }];
  C.tick(g, C.STEP, {});
  assert.equal(g.mode, 'down'); assert.equal(g.meta.playerLosses, 1);
  step(g, 2.6);
  assert.equal(g.mode, 'gameover');
  C.press(g, 'confirm');
  assert.equal(g.mode, 'talk'); assert.equal(g.hp, g.maxHp);
  settle(g);
  assert.equal(g.mode, 'dodge'); assert.equal(g.attack.name, 'sweep');
  assert.equal(L.intro(g.meta)[0].text.includes('또 왔구려'), true, '진 적이 있으면 인사가 달라진다');
});

test('2막에서 쓰러지면 2막 처음(자정 뒤)부터 다시 한다', () => {
  const meta = C.createMeta();
  const g = C.createGame(meta, 9);
  C.debugJump(g, 'attack:triple');
  g.hp = 1; g.hazards = [{ kind: 'zone', x: g.mouse.x, y: g.mouse.y, r: 30, delay: 0, ttl: 99, age: 1, id: 1, px: 0, py: 0 }];
  C.tick(g, C.STEP, {}); step(g, 2.6);
  g.over.index = 0; C.press(g, 'confirm'); settle(g);
  assert.equal(g.act, 2); assert.equal(g.mode, 'dodge'); assert.equal(g.attack.name, 'triple');
});

test('저장: 쓰고 다시 읽으면 같고, 망가진 값은 버린다', () => {
  const g = newGame(2);
  g.meta.best.spicy = { hits: 3, graze: 40, clears: 1, endings: { win: true, sleep: false } };
  g.meta.bossLosses = 2; g.meta.bossSleeps = 1; g.meta.playerLosses = 4;
  const back = C.loadMeta(C.saveText(g.meta));
  assert.deepEqual(back, g.meta);
  const bad = C.loadMeta(JSON.stringify({ level: 7, bossLosses: -3, playerLosses: 'x', best: { normal: { hits: -1, graze: 2.7, endings: { win: 'yes', sleep: true } } } }));
  assert.equal(bad.level, 1); assert.equal(bad.bossLosses, 0); assert.equal(bad.playerLosses, 0);
  assert.equal(bad.best.normal.hits, null); assert.equal(bad.best.normal.graze, 2);
  assert.deepEqual(bad.best.normal.endings, { win: false, sleep: true });
  assert.deepEqual(C.loadMeta('{망가진'), C.createMeta());
  assert.deepEqual(C.loadMeta(null), C.createMeta());
  // 결말을 보면 기록이 남는다
  const h = newGame(0); C.debugJump(h, 'sleep');
  assert.equal(h.meta.best.easy.endings.sleep, true); assert.equal(h.meta.bossSleeps, 1);
  assert.ok(h.events.some(e => e.type === 'save'));
});

test('난이도: 쉬움은 체력이 많고 탄막이 느리며, 매움은 더 아프고 빠르다', () => {
  const runFor = level => { const g = newGame(level); C.debugJump(g, 'attack:gears'); g.speed = g.speedTarget = 1; step(g, 1); return g; };
  const easy = runFor(0), normal = runFor(1), spicy = runFor(2);
  assert.equal(easy.maxHp, 40); assert.equal(normal.maxHp, 30);
  assert.ok(easy.attack.t < normal.attack.t && normal.attack.t < spicy.attack.t);
  assert.ok(Math.abs(easy.attack.t / normal.attack.t - .8) < .03);
  assert.ok(Math.abs(spicy.attack.t / normal.attack.t - 1.3) < .03);
  assert.ok(C.DIFFS[2].dmg > C.DIFFS[1].dmg);
  // 타이틀에서 난이도를 바꾸면 기억한다
  const g = newGame(1); C.press(g, 'left'); assert.equal(g.level, 0); assert.equal(g.meta.level, 0);
  C.tap(g, C.UI.levels[2].x, C.UI.levels[2].y); assert.equal(g.level, 2);
});

test('시간 빠르기: 공격 중에 일정대로 빨라졌다 느려지고, 끝나면 보통으로 돌아온다', () => {
  const g = open();
  const seen = new Set();
  for (let i = 0; i < 1200 && g.mode === 'dodge'; i++) { g.hp = g.maxHp; C.tick(g, C.STEP, {}); seen.add(g.speedTarget); }
  assert.ok([...seen].some(s => s > 1.1) && [...seen].some(s => s < .9), [...seen].join(','));
  assert.ok(g.events.some(e => e.type === 'tempo'));
  survive(g); settle(g);
  assert.equal(g.speedTarget, 1);
});

test('모든 위험은 실제 시간으로 0.4초 넘게 미리 보여 준다', () => {
  for (const level of [1, 2]) for (const name of C.ALL) {
    const meta = C.createMeta(); meta.level = level;
    const g = C.createGame(meta, 3); C.debugJump(g, 'attack:' + name);
    const P = C.PATTERNS[name], top = C.maxSpeed(P) * C.DIFFS[level].tempo;
    for (let i = 0; i < 3000 && g.mode === 'dodge'; i++) {
      g.hp = g.maxHp;
      for (const h of g.hazards) if (!h.visual && h.age === 0 && h.kind !== 'hand' && h.style !== 'cog' && h.style !== 'bob' && h.kind !== 'star' && !(h.style === 'screw' && h.kind === 'ball')) {
        assert.ok(h.delay / top >= .4 - 1e-9, `${name} ${h.kind}/${h.style}: 예고 ${(h.delay / top).toFixed(2)}초`);
      }
      C.tick(g, C.STEP, { ax: Math.cos(i / 40), ay: Math.sin(i / 50) });
    }
  }
});

test('2막과 결말 장면으로 바로 가기 (화면 확인용)', () => {
  for (const spec of ['turn', 'turn2', 'bell', 'lull', 'snack', 'act2', 'win', 'sleep', 'end:win', 'end:sleep', 'gameover', ...C.ALL.map(n => 'attack:' + n)]) {
    const g = newGame(); C.debugJump(g, spec);
    step(g, 1);
    assert.ok(g.mode, spec);
  }
  const g = newGame(); C.debugJump(g, 'act2');
  assert.equal(g.mode, 'cine'); step(g, 5); settle(g);
  assert.equal(g.act, 2); assert.equal(g.mode, 'dodge'); assert.equal(g.attack.name, 'triple');
});
