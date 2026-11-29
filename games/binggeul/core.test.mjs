// 빙글이: 비 오는 날의 결투, 전투 흐름과 규칙을 상태 기계로 끝까지 돌려 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../../public/play/binggeul/core.mjs';
import * as L from '../../public/play/binggeul/lines.mjs';

const newGame = (level = 1, seed = 5, meta = C.createMeta()) => { meta.level = level; return C.createGame(meta, seed); };
const step = (g, seconds, held = {}) => { for (let i = 0; i < Math.round(seconds * 60); i++) C.tick(g, C.STEP, held); };
// 이야기와 짧은 장면을 넘긴다
const settle = g => { for (let i = 0; i < 600 && ['talk', 'cine', 'react'].includes(g.mode); i++) { if (g.mode === 'talk') C.press(g, 'confirm'); else step(g, .1); } };
// 빙글이 차례를 버틴다: 튼튼함을 채워 가며 끝날 때까지 흘려보낸다
const survive = g => { for (let n = 0; g.mode === 'dodge' && n < 4000; n++) { g.hp = g.maxHp; step(g, C.STEP); } };
// 물총: 원이 과녁 테두리에 딱 겹칠 때 누른다
function water(g) {
  g.turn.index = 0; C.press(g, 'confirm'); assert.equal(g.mode, 'aim');
  for (let i = 0; i < 600 && g.mode === 'aim'; i++) {
    const k = g.aim.shots.findIndex(s => !s.judge);
    if (k >= 0 && Math.abs(C.aimRadius(g, k) - C.AIM.r0) < 2.5) C.press(g, 'confirm');
    step(g, C.STEP);
  }
}
function play(g, id) {
  g.turn.index = 1; C.press(g, 'confirm'); assert.equal(g.mode, 'sub');
  g.sub.index = C.PLAYS.findIndex(p => p.id === id); C.press(g, 'confirm'); assert.equal(g.mode, 'react');
}
const open = (level = 1, meta) => { const g = newGame(level, 5, meta); C.press(g, 'confirm'); settle(g); return g; };
const toTurn = (level = 1, meta) => { const g = open(level, meta); survive(g); settle(g); assert.equal(g.mode, 'turn'); return g; };
// 차례마다 action 을 하고 빙글이 공격을 버티며 결말까지 간다
function playThrough(g, action) {
  const seen = [];
  for (let n = 0; n < 80 && !['ending'].includes(g.mode); n++) {
    if (g.mode === 'turn') action(g, n);
    else if (g.mode === 'dodge') { seen.push(g.attack.name); survive(g); }
    else if (g.mode === 'aim') step(g, .1);
    settle(g);
  }
  return seen;
}

test('처음부터: 인사, 첫 공격(빙글빙글 우산비), 내 차례 카드 세 장', () => {
  const g = newGame();
  assert.equal(g.mode, 'title');
  C.press(g, 'confirm');
  assert.equal(g.mode, 'talk');
  settle(g);
  assert.equal(g.mode, 'dodge'); assert.equal(g.attack.name, 'spin');
  survive(g); settle(g);
  assert.equal(g.mode, 'turn');
  assert.equal(C.CARDS.length, 3);
  assert.equal(C.summarize(g).turn, 'water');
  C.press(g, 'right'); assert.equal(C.summarize(g).turn, 'play');
  C.press(g, 'left'); C.press(g, 'left'); assert.equal(C.summarize(g).turn, 'snack');
});

test('물총으로 기운을 0으로 만들면 2막과 마지막 공격을 지나 "이겼다" 결말', () => {
  const g = newGame();
  C.press(g, 'confirm'); settle(g);
  let sawTop = false;
  const seen = playThrough(g, gg => { water(gg); if (gg.boss.top) sawTop = true; });
  if (g.boss.top) sawTop = true;
  assert.equal(g.mode, 'ending'); assert.equal(g.result.kind, 'win'); assert.equal(g.energy, 0);
  assert.ok(sawTop, '2막(팽이)을 거쳐야 한다');
  assert.ok(seen.includes('monsoon'), '마지막 장마 대소동이 나와야 한다: ' + seen.join(','));
  assert.ok(seen.some(n => C.ORDER.act1.includes(n)) && seen.some(n => C.ORDER.act2.includes(n)));
  assert.equal(g.meta.bossLosses, 1);
  assert.equal(g.meta.best.normal.endings.win, true);
  assert.equal(g.meta.best.normal.endings.friend, false);
  assert.ok(g.events.some(e => e.type === 'save'));
});

test('같이 놀기로 웃음을 가득 채우면 "친구가 됐다" 결말', () => {
  const g = newGame();
  C.press(g, 'confirm'); settle(g);
  const order = ['splash', 'praise', 'mimic', 'riddle', 'top'];
  playThrough(g, (gg, n) => play(gg, order[n % order.length]));
  assert.equal(g.mode, 'ending'); assert.equal(g.result.kind, 'friend'); assert.equal(g.laugh, 100);
  assert.ok(g.energy > 0);
  assert.equal(g.meta.friends, 1); assert.equal(g.meta.bossLosses, 0);
  assert.equal(g.meta.best.normal.endings.friend, true);
  C.press(g, 'confirm'); step(g, 1); C.press(g, 'confirm');
  assert.equal(g.mode, 'title');
});

test('같은 행동을 연달아 하면 웃음이 덜 오르고, 다른 행동을 하면 돌아온다', () => {
  const g = toTurn();
  const first = C.playGain(g, 'splash').gain;
  play(g, 'splash'); assert.equal(g.laugh, first);
  settle(g); survive(g); settle(g);
  const second = C.playGain(g, 'splash').gain;
  assert.ok(second < first, `${second} < ${first}`);
  play(g, 'splash'); assert.equal(g.laugh, first + second);
  assert.ok(g.react.lines.includes(L.REPEAT[1]), '반복하면 빙글이가 시큰둥하게 말한다');
  settle(g); survive(g); settle(g);
  const third = C.playGain(g, 'splash').gain;
  assert.ok(third < second);
  assert.equal(C.playGain(g, 'praise').gain, C.PLAYS.find(p => p.id === 'praise').base);
});

test('간식은 개수만큼만 먹을 수 있고, 다 먹으면 더 먹을 수 없다', () => {
  const g = toTurn();
  assert.deepEqual(g.items, { bread: 2, cocoa: 1, candy: 2 });
  for (let n = 0; n < 2; n++) {
    g.hp = 5;
    g.turn.index = 2; C.press(g, 'confirm'); assert.equal(g.mode, 'sub');
    g.sub.index = 0; C.press(g, 'confirm');
    assert.equal(g.mode, 'react'); assert.equal(g.hp, 17);
    settle(g); survive(g); settle(g);
  }
  assert.equal(g.items.bread, 0);
  g.turn.index = 2; C.press(g, 'confirm'); g.sub.index = 0; C.press(g, 'confirm');
  assert.equal(g.mode, 'sub', '붕어빵이 없으면 고를 수 없다');
  assert.equal(g.items.bread, 0);
  // 튼튼함은 최대를 넘지 않는다
  g.hp = g.maxHp - 3; g.sub.index = 1; C.press(g, 'confirm');
  assert.equal(g.hp, g.maxHp); assert.equal(g.items.cocoa, 0);
  settle(g); survive(g); settle(g);
  // 별사탕을 다 먹고 나면 간식 카드는 가방이 비었다고 말한다
  for (let n = 0; n < 2; n++) { g.turn.index = 2; C.press(g, 'confirm'); g.sub.index = 2; C.press(g, 'confirm'); assert.equal(g.shield, true); settle(g); g.shield = false; survive(g); settle(g); }
  g.turn.index = 2; C.press(g, 'confirm');
  assert.equal(g.mode, 'turn'); assert.equal(g.bubble.text, L.EMPTY_BAG);
});

test('배동이는 원형 웅덩이 밖으로 못 나간다 (어느 쪽으로 밀어도)', () => {
  const max = C.ARENA.r - C.BOAT.keep;
  for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1], [5, 5], [-3, 1]]) {
    const g = newGame(); C.debugJump(g, 'attack:ringgap');
    for (let i = 0; i < 150; i++) { g.hp = g.maxHp; g.hazards = []; C.tick(g, C.STEP, { ax, ay }); }
    assert.equal(g.mode, 'dodge');
    const d = Math.hypot(g.boat.x - C.ARENA.x, g.boat.y - C.ARENA.y);
    assert.ok(d <= max + 1e-6, `${ax},${ay}: ${d}`);
    assert.ok(d > max - 2, '벽까지는 갈 수 있다');
  }
  // 키보드로 대각선을 눌러도 더 빨라지지 않는다
  const b = newGame(); C.debugJump(b, 'attack:ringgap'); b.boat.x = C.ARENA.x; b.boat.y = C.ARENA.y;
  C.tick(b, C.STEP, { right: true, down: true });
  assert.ok(Math.abs(Math.hypot(b.boat.vx, b.boat.vy) - C.SPEED) < 1e-6);
});

test('맞으면 잠깐 무적이고, 무적이 끝나면 다시 맞는다. 별사탕 보호막은 한 번 막아 준다', () => {
  const g = newGame(); C.debugJump(g, 'attack:ringgap');
  const D = C.DIFFS[1];
  const dropOn = () => { g.hazards = [{ id: 900 + g.nextId++, kind: 'drop', x: g.boat.x, y: g.boat.y, px: g.boat.x, py: g.boat.y, vx: 0, vy: 0, r: 6, delay: 0, age: 0, ttl: 9 }]; };
  const hp = g.hp;
  dropOn(); C.tick(g, C.STEP);
  assert.equal(g.hp, hp - D.dmg); assert.equal(g.stats.hits, 1); assert.ok(g.boat.inv > 1);
  assert.ok(g.events.some(e => e.type === 'hit'));
  for (let i = 0; i < 30; i++) { dropOn(); C.tick(g, C.STEP); }
  assert.equal(g.hp, hp - D.dmg, '무적 동안은 안 아프다');
  for (let i = 0; i < Math.ceil(D.inv * 60); i++) { g.hazards = []; C.tick(g, C.STEP); }
  assert.equal(g.boat.inv, 0);
  dropOn(); C.tick(g, C.STEP);
  assert.equal(g.hp, hp - 2 * D.dmg); assert.equal(g.stats.hits, 2);
  // 보호막
  for (let i = 0; i < 80; i++) { g.hazards = []; C.tick(g, C.STEP); }
  g.shield = true; dropOn(); C.tick(g, C.STEP);
  assert.equal(g.hp, hp - 2 * D.dmg); assert.equal(g.shield, false); assert.ok(g.boat.inv > 0);
  // 매움은 더 아프다
  const s = newGame(2); C.debugJump(s, 'attack:ringgap');
  s.hazards = [{ id: 1, kind: 'drop', x: s.boat.x, y: s.boat.y, vx: 0, vy: 0, r: 6, delay: 0, age: 0, ttl: 9 }];
  C.tick(s, C.STEP); assert.equal(s.hp, C.DIFFS[2].hp - C.DIFFS[2].dmg);
  assert.ok(C.DIFFS[2].dmg > D.dmg && C.DIFFS[2].tempo === 1.3 && C.DIFFS[0].tempo === .8);
});

test('예고 중인 위험은 닿아도 괜찮고, 초록 빗방울은 튼튼함을 조금 채운다', () => {
  const g = newGame(); C.debugJump(g, 'attack:ringgap');
  g.hazards = [{ id: 1, kind: 'zone', x: g.boat.x, y: g.boat.y, r: 40, delay: .5, hold: .2, age: 0, ttl: 1 }];
  const hp = g.hp;
  step(g, .3); assert.equal(g.hp, hp, '예고 중');
  step(g, .3); assert.equal(g.hp, hp - 4, '떨어진 뒤');
  g.hp = 10; g.hazards = [{ id: 2, kind: 'green', x: g.boat.x, y: g.boat.y, vx: 0, vy: 0, r: 8, delay: 0, age: 0, ttl: 9 }];
  C.tick(g, C.STEP); assert.equal(g.hp, 13); assert.equal(g.hazards.length, 0);
});

test('스치면 아슬 점수가 오른다 (같은 빗방울은 한 번만)', () => {
  const g = newGame(); C.debugJump(g, 'attack:ringgap');
  const x = g.boat.x + C.BOAT.hit + 6 + 8;
  g.hazards = [{ id: 1, kind: 'drop', x, y: g.boat.y, vx: 0, vy: 0, r: 6, delay: 0, age: 0, ttl: 9 }];
  step(g, .5);
  assert.equal(g.stats.graze, 1); assert.equal(g.stats.hits, 0);
});

test('물총: 과녁에 딱 맞추면 많이, 안 누르면 조금 깎인다', () => {
  const g = toTurn();
  water(g);
  assert.equal(g.stats.shots.perfect, 3);
  assert.equal(g.energy, 100 - 18);
  settle(g); survive(g); settle(g);
  g.turn.index = 0; C.press(g, 'confirm');
  step(g, 3.5);
  assert.equal(g.stats.shots.miss, 3);
  assert.equal(g.energy, 100 - 18 - 1.5);
});

test('기운이 절반 아래로 떨어지면 팽이에 올라탄 2막이 시작된다', () => {
  const g = toTurn();
  g.energy = 51; water(g); settle(g);
  assert.equal(g.act, 2); assert.equal(g.boss.top, true);
  assert.equal(g.mode, 'dodge'); assert.equal(g.attack.name, C.ORDER.act2[0]);
  assert.equal(g.checkpoint.act, 2);
});

test('가라앉으면 다시 하기: 2막이었다면 2막 처음부터, 처음으로 고르면 타이틀', () => {
  const g = newGame(); C.press(g, 'confirm'); settle(g);
  g.hp = 1; g.hazards = []; g.attack = { name: 'ringgap', t: 0, dur: 0 };
  C.debugJump(g, 'attack:dash');
  g.hp = 1; g.hazards = [{ id: 1, kind: 'drop', x: g.boat.x, y: g.boat.y, vx: 0, vy: 0, r: 6, delay: 0, age: 0, ttl: 9 }];
  C.tick(g, C.STEP);
  assert.equal(g.mode, 'sink'); assert.equal(g.meta.playerLosses, 1);
  step(g, 2.5); assert.equal(g.mode, 'gameover');
  C.press(g, 'confirm'); settle(g);
  assert.equal(g.act, 2); assert.equal(g.energy, 50); assert.equal(g.hp, g.maxHp); assert.equal(g.boss.top, true);
  assert.equal(g.mode, 'dodge'); assert.ok(C.ORDER.act2.includes(g.attack.name));
  g.hazards = [{ id: 2, kind: 'drop', x: g.boat.x, y: g.boat.y, vx: 0, vy: 0, r: 6, delay: 0, age: 0, ttl: 9 }]; g.hp = 1; C.tick(g, C.STEP);
  step(g, 2.5); C.press(g, 'right'); C.press(g, 'confirm');
  assert.equal(g.mode, 'title');
});

test('빙글이는 진 횟수에 따라, 플레이어가 진 횟수에 따라 다른 말을 한다', () => {
  const texts = n => L.intro({ ...C.createMeta(), bossLosses: n }).map(l => l.text).join('/');
  assert.notEqual(texts(0), texts(1)); assert.notEqual(texts(1), texts(2)); assert.notEqual(texts(2), texts(5));
  assert.match(texts(5), /5번/);
  assert.ok(L.intro({ ...C.createMeta(), friends: 1 }).length > L.intro(C.createMeta()).length, '친구 결말을 봤으면 한마디 더');
  const again = n => L.retry({ playerLosses: n })[0].text;
  assert.notEqual(again(1), again(2)); assert.notEqual(again(2), again(4)); assert.notEqual(again(4), again(9));
  // 실제로 이긴 다음 판의 첫인사가 바뀐다
  const meta = C.createMeta(); meta.bossLosses = 1;
  const g = newGame(1, 5, meta); C.press(g, 'confirm');
  assert.equal(g.talk.lines[1].text, L.intro(meta)[1].text);
});

test('저장 데이터: 그대로 읽고 쓰고, 망가진 값은 기본값으로', () => {
  const g = newGame(); C.debugJump(g, 'end:win');
  const meta = g.meta;
  assert.equal(meta.best.normal.endings.win, true); assert.equal(meta.best.normal.clears, 1);
  assert.equal(typeof meta.best.normal.hits, 'number');
  const back = C.loadMeta(C.saveText(meta));
  assert.deepEqual(back, meta);
  assert.deepEqual(C.loadMeta('{망가진'), C.createMeta());
  assert.deepEqual(C.loadMeta(null), C.createMeta());
  const odd = C.loadMeta(JSON.stringify({ level: 9, bossLosses: -3, playerLosses: 2.7, best: { normal: { hits: -1, graze: 'x', endings: { win: 'yes' } }, nope: {} } }));
  assert.equal(odd.level, 1); assert.equal(odd.bossLosses, 0); assert.equal(odd.playerLosses, 2);
  assert.deepEqual(odd.best, { normal: { hits: null, graze: 0, clears: 0, endings: { win: false, friend: false } } });
  // 기록: 맞은 횟수는 적을수록, 아슬은 많을수록 새 기록
  const g2 = C.createGame(back, 9); g2.level = 1; C.debugJump(g2, 'friend');
  assert.equal(g2.meta.best.normal.endings.friend, true); assert.equal(g2.meta.best.normal.endings.win, true);
  assert.equal(g2.meta.best.normal.clears, 2);
  assert.equal(g2.result.firstEnding, true);
});

test('난이도: 쉬움은 튼튼함이 많고 탄막이 느리다. 고른 난이도는 저장된다', () => {
  const g = newGame();
  C.press(g, 'left'); assert.equal(C.diff(g).id, 'easy'); assert.equal(g.meta.level, 0); assert.equal(g.maxHp, 40);
  C.press(g, 'right'); C.press(g, 'right'); assert.equal(C.diff(g).id, 'spicy');
  C.press(g, 'right'); assert.equal(C.diff(g).id, 'spicy', '끝에서 멈춘다');
  // 같은 공격, 같은 시간에 매움이 빗방울을 더 많이 뿌린다
  const count = level => { const x = newGame(level); C.debugJump(x, 'attack:spin'); x.hp = x.maxHp = 999; step(x, 6); return x.nextId; };
  assert.ok(count(2) > count(1) && count(1) > count(0));
});

test('화면 누르기: 카드, 목록, 타이틀 난이도', () => {
  const g = newGame();
  const center = r => [r.x + r.w / 2, r.y + r.h / 2];
  C.tap(g, ...center(C.UI.levels[2])); assert.equal(C.diff(g).id, 'spicy');
  C.tap(g, ...center(C.UI.start)); assert.equal(g.mode, 'talk');
  settle(g); survive(g); settle(g);
  C.tap(g, ...center(C.UI.cards[1])); assert.equal(g.mode, 'sub');
  C.tap(g, ...center(C.UI.back)); assert.equal(g.mode, 'turn');
  C.tap(g, ...center(C.UI.cards[1]));
  C.tap(g, C.UI.sub.x + 100, C.UI.sub.top + C.UI.sub.row * 1.5);
  assert.equal(g.mode, 'react'); assert.equal(g.lastPlay, C.PLAYS[1].id);
});

test('상태는 순수 데이터라서 복제해도 똑같이 흘러간다', () => {
  const a = newGame(); C.debugJump(a, 'attack:monsoon');
  const b = structuredClone(a);
  for (let i = 0; i < 600; i++) { C.tick(a, C.STEP, { left: true }); C.tick(b, C.STEP, { left: true }); }
  assert.deepEqual(C.summarize(a), C.summarize(b));
  assert.equal(JSON.stringify(a.hazards), JSON.stringify(b.hazards));
});
