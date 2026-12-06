import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from './core.mjs';

// 정해진 순서로만 나오는 가짜 주사위 (시험할 때 결과가 늘 같게)
const seeded = (seed = 1) => { let x = seed; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; };
const inTouch = (patch = {}) => Object.assign(C.newSave(), { scene: 'touch', found: { xkey: true, wax: true, ball: true } }, patch);
// 만지기 사이에 시간을 흘려 보낸다 (도둑은 오지 않게)
const press = (s, rt, toy, gapMs = 100, opts = {}) => { C.tick(rt, gapMs, () => 0.5, { noThief: true }); return C.touch(s, rt, toy, opts); };

test('처음 저장: 전단 장면에서 0번, 말랑이 없음', () => {
  const s = C.newSave();
  assert.equal(s.scene, 'flyer');
  assert.equal(s.count, 0);
  assert.deepEqual(C.ownedMallangs(s), []);
  assert.equal(C.power(s), 1);
});

test('말랑이 표: 10개, 이름과 모양이 다 다르고 나오는 숫자가 커지는 순서', () => {
  assert.equal(C.MALLANGS.length, 10);
  assert.equal(new Set(C.MALLANGS.map((m) => m.id)).size, 10);
  assert.equal(new Set(C.MALLANGS.map((m) => m.name)).size, 10);
  assert.equal(new Set(C.MALLANGS.map((m) => m.shape)).size, 10);
  assert.equal(C.MALLANGS[0].at, 0);
  for (let i = 1; i < C.MALLANGS.length; i++) assert.ok(C.MALLANGS[i].at > C.MALLANGS[i - 1].at);
  assert.ok(C.MALLANGS.at(-1).at < C.GOAL);
});

test('한 번 만지면 1 이 오르고, 진짜로 만진 횟수도 센다', () => {
  const s = inTouch(), rt = C.newRun(() => 0.5);
  const r = press(s, rt, 'mallang');
  assert.equal(r.counted, true);
  assert.equal(r.add, 1);
  assert.equal(s.count, 1);
  assert.equal(s.touches, 1);
});

test('만지기 장면이 아니거나 모르는 장난감이면 세지 않는다', () => {
  const rt = C.newRun(() => 0.5);
  const s = C.newSave();
  assert.equal(press(s, rt, 'mallang').ignored, true);
  const t = inTouch();
  assert.equal(press(t, rt, 'hammer').ignored, true);
  assert.equal(t.count, 0);
});

test('너무 빨리 두 번 들어온 누름은 한 번만 센다', () => {
  const s = inTouch(), rt = C.newRun(() => 0.5);
  press(s, rt, 'xkey');
  const r = press(s, rt, 'xkey', 10);
  assert.equal(r.ignored, true);
  assert.equal(s.touches, 1);
});

test('콤보: 쉬지 않고 만지면 배수가 오르고, 멈추면 천천히 내려간다', () => {
  const s = inTouch(), rt = C.newRun(() => 0.5);
  assert.equal(C.comboMult(rt.heat), 1);
  for (let i = 0; i < 30; i++) press(s, rt, 'mallang', 120);
  assert.equal(C.comboMult(rt.heat), 2);
  const top = rt.heat;
  C.tick(rt, 500, () => 0.5, { noThief: true });
  assert.equal(rt.heat, top, '잠깐(0.7초 안) 쉬면 그대로');
  for (let i = 0; i < 10; i++) C.tick(rt, 100, () => 0.5, { noThief: true });
  assert.ok(rt.heat < top && rt.heat > 0, '1초쯤 쉬면 조금만 내려간다');
  for (let i = 0; i < 60; i++) C.tick(rt, 100, () => 0.5, { noThief: true });
  assert.equal(rt.heat, 0);
  assert.equal(C.comboMult(rt.heat), 1);
});

test('말랑이를 모을수록 한 번에 오르는 수가 조금씩 는다', () => {
  const a = inTouch({ count: 0 }), b = inTouch({ count: 3000 });
  assert.equal(C.ownedMallangs(a).length, 1);
  assert.equal(C.ownedMallangs(b).length, 7);
  assert.ok(C.power(b) > C.power(a));
  assert.ok(Math.abs(C.power(b) - (1 + 6 * C.POWER_STEP)) < 1e-9);
});

test('정해진 숫자를 넘으면 새 말랑이가 나온다 (한 번에 여럿도)', () => {
  const s = inTouch({ count: 99 }), rt = C.newRun(() => 0.5);
  const r = press(s, rt, 'mallang');
  assert.deepEqual(r.unlocked.map((m) => m.id), ['ttalgi']);
  const f = inTouch({ count: 0 }), rt2 = C.newRun(() => 0.5);
  const r2 = press(f, rt2, 'mallang', 100, { fixedGain: 500 });
  assert.deepEqual(r2.unlocked.map((m) => m.id), ['ttalgi', 'pudding']);
});

test('왁스는 10번 누르면 다 깨지고 보너스, 새 왁스가 나온다', () => {
  const s = inTouch(), rt = C.newRun(() => 0.5);
  let last;
  for (let i = 0; i < C.WAX_HITS; i++) last = press(s, rt, 'wax', 800);
  assert.equal(last.broke, 'wax');
  assert.equal(last.bonus, C.WAX_BONUS);
  assert.ok(last.add >= C.WAX_BONUS);
  assert.equal(s.toys.wax, 0);
  assert.equal(s.toys.waxDone, 1);
  press(s, rt, 'wax', 800);
  assert.equal(s.toys.wax, 1);
});

test('왁뿌볼은 14번 누르면 겉 왁스가 다 부서지고 보너스', () => {
  const s = inTouch(), rt = C.newRun(() => 0.5);
  let broke = 0;
  for (let i = 0; i < C.BALL_HITS * 2; i++) if (press(s, rt, 'ball', 800).broke === 'ball') broke++;
  assert.equal(broke, 2);
  assert.equal(s.toys.ballDone, 2);
  assert.equal(s.toys.ball, 0);
});

test('도둑: 발소리 → 지나감 → 감. 지나갈 때 만지면 콤보만 사라지고 숫자는 그대로', () => {
  const s = inTouch(), rt = C.newRun(() => 0);
  for (let i = 0; i < 20; i++) press(s, rt, 'xkey', 100);
  const count = s.count, touches = s.touches;
  assert.equal(C.thiefPhase(rt), 'none');
  rt.thiefAt = rt.clock + 300;
  let ev = {};
  while (C.thiefPhase(rt) === 'none') ev = C.tick(rt, 100, () => 0);
  assert.equal(ev.thiefComing, true);
  assert.equal(C.thiefPhase(rt), 'warn');
  while (C.thiefPhase(rt) === 'warn') C.tick(rt, 100, () => 0);
  assert.equal(C.thiefPhase(rt), 'pass');
  assert.ok(rt.heat > 0);
  const r = C.touch(s, rt, 'xkey');
  assert.equal(r.blocked, true);
  assert.equal(r.lostCombo, true);
  assert.equal(rt.heat, 0);
  assert.equal(s.count, count, '숫자는 줄지 않는다');
  assert.equal(s.touches, touches, '도둑이 지나갈 때 만진 것은 세지 않는다');
  while (C.thiefPhase(rt) === 'pass') ev = C.tick(rt, 100, () => 0);
  assert.equal(ev.thiefLeft, true);
  assert.equal(ev.quiet, false);
  assert.equal(C.thiefPhase(rt), 'none');
  assert.ok(rt.thiefAt > rt.clock + C.THIEF.gapMinMs - 200);
});

test('도둑이 지나가는 동안 가만히 있으면 콤보가 그대로 남는다', () => {
  const s = inTouch(), rt = C.newRun(() => 0);
  for (let i = 0; i < 20; i++) press(s, rt, 'xkey', 100);
  rt.thiefAt = rt.clock + 100;
  C.tick(rt, 100, () => 0);
  const heat = rt.heat;
  let ev = {};
  while (C.thiefPhase(rt) !== 'none') ev = C.tick(rt, 100, () => 0);
  assert.equal(ev.quiet, true);
  assert.equal(rt.heat, heat);
  for (let i = 0; i < 15; i++) C.tick(rt, 100, () => 0);
  assert.equal(rt.heat, heat, '도둑이 간 뒤 2초쯤은 다시 만질 틈을 준다');
});

test('9999 에서 한 번 멈추고, 마지막 한 번으로 10000 이 되어 끝난다', () => {
  const s = inTouch({ count: 9990 }), rt = C.newRun(() => 0.5);
  const r = press(s, rt, 'mallang', 100, { fixedGain: 500 });
  assert.equal(s.count, 9999);
  assert.deepEqual(r.lines, [9999]);
  assert.equal(r.done, false);
  const r2 = press(s, rt, 'mallang', 100, { fixedGain: 500 });
  assert.equal(s.count, C.GOAL);
  assert.equal(r2.add, 1);
  assert.equal(r2.done, true);
  C.escape(s);
  assert.equal(s.escaped, true);
  assert.equal(s.scene, 'end');
  assert.equal(s.escapedTouches, s.touches);
});

test('Kardi 한마디: 1000, 2500, 5000, 7500 을 넘을 때 한 번씩', () => {
  const s = inTouch({ count: 995 }), rt = C.newRun(() => 0.5);
  let lines = [];
  for (let i = 0; i < 10; i++) lines = lines.concat(press(s, rt, 'mallang').lines);
  assert.deepEqual(lines, [1000]);
  const big = inTouch({ count: 2000 }), rt2 = C.newRun(() => 0.5);
  assert.deepEqual(press(big, rt2, 'mallang', 100, { fixedGain: 6000 }).lines, [2500, 5000, 7500]);
});

test('나간 뒤(자유 모드)에는 10000 을 넘어 계속 센다', () => {
  const s = inTouch({ count: C.GOAL }), rt = C.newRun(() => 0.5);
  C.escape(s);
  s.scene = 'touch';
  const r = press(s, rt, 'xkey');
  assert.equal(r.done, false);
  assert.ok(s.count > C.GOAL);
  assert.deepEqual(r.lines, []);
});

test('열심히(1초에 4번쯤) 만지면 10분에서 15분 사이에 10000 에 닿는다', () => {
  for (const seed of [1, 7, 42]) {
    const rnd = seeded(seed), s = inTouch(), rt = C.newRun(rnd);
    let t = 0, next = 0, toy = 'mallang', switchAt = 20000;
    while (s.count < C.GOAL && t < 3600e3) {
      C.tick(rt, 10, rnd); t += 10;
      if (t >= switchAt) { toy = C.TOYS[Math.floor(rnd() * 4)]; switchAt = t + 10000 + rnd() * 20000; }
      if (t < next) continue;
      next = t + 250 * (0.6 + rnd() * 0.8);
      if (C.thiefPhase(rt) === 'pass') continue; // 도둑이 지나갈 때는 참는다
      C.touch(s, rt, toy);
    }
    const min = t / 60000;
    assert.ok(min >= 10 && min <= 15, `seed ${seed}: ${min.toFixed(1)}분`);
  }
});

test('갇혀 있던 시간은 문이 닫힌 뒤부터 나가기 전까지만 센다', () => {
  const s = C.newSave();
  C.addPlayTime(s, 500);
  assert.equal(s.playMs, 0);
  s.scene = 'search';
  C.addPlayTime(s, 500);
  C.addPlayTime(s, 99999); // 한 번에 너무 큰 값은 1초로 자른다
  assert.equal(s.playMs, 1500);
  s.scene = 'touch'; s.count = C.GOAL; C.escape(s);
  C.addPlayTime(s, 500);
  assert.equal(s.playMs, 1500);
  assert.equal(s.escapedMs, 1500);
  assert.equal(C.formatTime(754000), '12분 34초');
  assert.equal(C.formatTime(9000), '9초');
});

test('창고 시계: 11시 59분에서 초침만 돌다가 10000 이면 12시', () => {
  assert.deepEqual(C.clockAt(0), { h: 11, m: 59, s: 0 });
  assert.deepEqual(C.clockAt(5000), { h: 11, m: 59, s: 30 });
  assert.deepEqual(C.clockAt(9999), { h: 11, m: 59, s: 59 });
  assert.deepEqual(C.clockAt(C.GOAL), { h: 12, m: 0, s: 0 });
});

test('나갈 방법 찾기: 문은 잠겨 있고, 다 뒤지면 X키캡, 왁스, 왁뿌볼이 순서대로 꼭 나온다', () => {
  for (const seed of [1, 2, 3, 99]) {
    const s = Object.assign(C.newSave(), { scene: 'search' }), rnd = seeded(seed), got = [];
    assert.equal(C.searchSpot(s, 'door').door, true);
    for (const id of C.SPOTS) { const r = C.searchSpot(s, id, rnd); if (r.item) got.push(r.item); }
    assert.deepEqual(got, ['xkey', 'wax', 'ball']);
    assert.equal(C.allFound(s), true);
    assert.equal(C.searchSpot(s, 'bigbox', rnd).already, true);
  }
  const s = Object.assign(C.newSave(), { scene: 'search' });
  assert.equal(C.searchSpot(s, 'bigbox', () => 0.99).item, null, '꽝도 있다');
});

test('저장 불러오기: 그대로 다시 읽힌다', () => {
  const s = inTouch({ count: 1234, touches: 600, playMs: 90000, toy: 'wax', pick: 'ttalgi', sound: false });
  s.toys.wax = 3;
  const back = C.loadSave(JSON.stringify(s));
  assert.equal(back.scene, 'touch');
  assert.equal(back.count, 1234);
  assert.equal(back.touches, 600);
  assert.equal(back.toy, 'wax');
  assert.equal(back.pick, 'ttalgi');
  assert.equal(back.sound, false);
  assert.equal(back.toys.wax, 3);
});

test('고장 난 저장은 고쳐서 읽는다', () => {
  for (const bad of [null, '', '{', 'null', '[]', '42', '"hi"']) assert.deepEqual(C.loadSave(bad), C.newSave());
  const s = C.fixSave({ scene: 'moon', count: -5, carry: 7, touches: 'x', playMs: NaN, toy: 'hammer', pick: 'nope', toys: { wax: 99, ball: -3 }, found: 'yes', searched: ['bigbox', 'bigbox', 'roof'] });
  assert.equal(s.scene, 'flyer');
  assert.equal(s.count, 0);
  assert.equal(s.carry, 0);
  assert.equal(s.touches, 0);
  assert.equal(s.playMs, 0);
  assert.equal(s.toy, 'mallang');
  assert.equal(s.pick, 'banjjak');
  assert.equal(s.toys.wax, C.WAX_HITS - 1);
  assert.equal(s.toys.ball, 0);
  assert.deepEqual(s.found, { xkey: false, wax: false, ball: false });
  assert.deepEqual(s.searched, ['bigbox']);
});

test('고장 난 저장: 아직 못 모은 말랑이를 고르고 있으면 첫 말랑이로', () => {
  const s = C.fixSave({ scene: 'touch', count: 50, pick: 'mujigae' });
  assert.equal(s.pick, 'banjjak');
  assert.deepEqual(s.found, { xkey: true, wax: true, ball: true });
});

test('고장 난 저장: 만지기 전 장면인데 숫자가 있으면 0, 10000 을 넘었는데 안 나갔으면 엔딩', () => {
  assert.equal(C.fixSave({ scene: 'search', count: 500 }).count, 0);
  const s = C.fixSave({ scene: 'touch', count: 25000, playMs: 60000 });
  assert.equal(s.count, C.GOAL);
  assert.equal(s.escaped, true);
  assert.equal(s.scene, 'end');
  assert.equal(s.escapedMs, 60000);
  const free = C.fixSave({ scene: 'touch', count: 12000, escaped: true, escapedMs: 5000 });
  assert.equal(free.scene, 'touch');
  assert.equal(free.count, 12000);
  assert.equal(free.escapedMs, 5000);
  assert.equal(C.fixSave({ scene: 'touch', count: 3, escaped: true }).count, C.GOAL);
});
