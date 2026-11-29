// 똑딱 경 공격 패턴. 상태는 전부 g.attack(A) 과 g.hazards 안의 순수 데이터로 둔다.
// 패턴 하나는 { act, speeds, start(g, A, k), update(g, A, dt, k) } 이다.
//   dt 와 A.t 는 "탄막 시간"이다. 난이도, 시간 빠르기, 태엽 감기가 곱해져서 흐른다.
//   speeds 는 [[탄막 시각, 빠르기], ...] 시간 빠르기 일정이다. 바뀔 때마다 화면 테두리, 배경 톱니, 음악이 같이 바뀐다.
//   k.warn(초) 는 예고 시간이다. 가장 빠를 때도 실제 시간으로 0.4초 넘게 보이도록 늘려 준다.
//   k.rand() 난수, k.spawn(위험) 만들기, k.fx(종류, 값) 효과, k.A 시계판, k.mouse 째깍이
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
export const ORDER = {
  act1: ['sweep', 'chime', 'gears', 'pendulum', 'cuckoo', 'screws'],
  act2: ['triple', 'rewind', 'twelve', 'gearmaze'],
  finale: 'finale',
};
export const ALL = [...ORDER.act1, ...ORDER.act2, ORDER.finale];
export const NUM_R = 176;                                     // 숫자가 놓인 반지름
export const clockAngle = n => -Math.PI / 2 + n * Math.PI / 6;  // 12 는 위, 3 은 오른쪽
export const numeralAt = angle => { const n = Math.round((angle + Math.PI / 2) / (Math.PI / 6)); return ((n % 12) + 12) % 12 || 12; };
export const wrap12 = n => ((Math.round(n) - 1) % 12 + 12) % 12 + 1;
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

// ---------- 도우미 ----------
const at = (k, angle, radius) => ({ x: k.A.x + Math.cos(angle) * radius, y: k.A.y + Math.sin(angle) * radius });
const angleOf = (k, p) => Math.atan2(p.y - k.A.y, p.x - k.A.x);
const distOf = (k, p) => Math.hypot(p.x - k.A.x, p.y - k.A.y);
const playR = k => k.A.r - 14;
function randomIn(k, maxR) { const a = k.rand() * TAU, r = Math.sqrt(k.rand()) * maxR; return at(k, a, r); }
function inside(k, p, maxR) { return distOf(k, p) <= maxR ? p : at(k, angleOf(k, p), maxR); }
// 째깍이 쪽 각도. 한가운데 있으면 아무 쪽이나.
const mouseAngle = k => distOf(k, k.mouse) < 14 ? k.rand() * TAU : angleOf(k, k.mouse);
const mouseNum = k => numeralAt(mouseAngle(k));
const randInt = (k, a, b) => a + Math.floor(k.rand() * (b - a + 1));
// 원 안에서 S 에서 방향 (dx, dy) 로 가면 반지름 radius 의 원에 닿는 곳
function chordEnd(k, sx, sy, dx, dy, radius) {
  const ox = sx - k.A.x, oy = sy - k.A.y, b = ox * dx + oy * dy, c = ox * ox + oy * oy - radius * radius;
  const t = -b + Math.sqrt(Math.max(0, b * b - c));
  return { x: sx + dx * t, y: sy + dy * t, len: t };
}
const find = (g, id) => g.hazards.find(h => h.id === id);

// 방향을 바꾸는 바늘: 바꾸기 전 warnT 동안 깜빡이며 느려지고, 바꾼 뒤 0.4초 동안 다시 빨라진다
function handRate(H, t) {
  let dir = H.dir, scale = 1, warn = false;
  for (const f of H.flips) {
    if (t >= f) { dir = -dir; if (t < f + .4) scale = Math.min(scale, .15 + .85 * (t - f) / .4); }
    else if (t > f - H.warnT) { scale = Math.min(scale, .15 + .85 * (f - t) / H.warnT); warn = true; }
  }
  return { w: dir * H.w * scale, warn };
}
// 시계 바늘 위험 하나 (가운데 축에서 r1 까지). 처음 delay 동안은 깜빡이기만 하고 안 아프다.
function makeHand(k, A, { style, a, r1, th, dir, w, flips = [] }) {
  const delay = k.warn(1.05);
  const id = k.spawn({ kind: 'hand', style, x: k.A.x, y: k.A.y, a, r0: 0, r1, th, delay, ttl: 99, persist: true, w: 0 }).id;
  A.hands.push({ id, a, dir, w, flips, warnT: k.warn(.75), from: A.t + delay });
}
function turnHands(g, A, dt) {
  for (const H of A.hands) {
    const h = find(g, H.id);
    if (!h) continue;
    const { w, warn } = handRate(H, A.t);
    if (A.t >= H.from) H.a += w * dt;
    h.a = H.a; h.warn = warn; h.w = A.t >= H.from ? w : 0;
  }
}
function dropHands(g, A) {
  for (const H of A.hands) { const h = find(g, H.id); if (h) { h.off = true; h.fade = h.age; h.ttl = h.age + .4; } }
  A.hands = [];
}
// 작은 똑딱 알갱이: delay 동안 그 자리에서 반짝이다가 날아간다
function pellet(k, x, y, a, speed, delay, extra = {}) {
  return k.spawn({ kind: 'ball', style: 'pellet', x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 6, delay, ttl: delay + 6, bounce: 0, ...extra });
}
// 민트 별 조각: 닿으면 태엽 게이지가 찬다
function star(k, p, extra = {}) { return k.spawn({ kind: 'star', x: p.x, y: p.y, vx: 0, vy: 0, r: 10, ttl: 5.5, ...extra }); }
function starNear(k, radius = 120) { const a = k.rand() * TAU; return star(k, at(k, a, radius * (.6 + k.rand() * .4))); }

// 종소리 고리: 숫자가 먼저 빛나고, 그 숫자 자리에서 고리가 퍼진다. 민트색 틈으로 빠져나간다.
function bellRing(k, num, extra = 0) {
  const a = clockAngle(num), p = at(k, a, NUM_R), delay = k.warn(.85) + extra;
  const gapA = a + Math.PI + (k.rand() - .5) * 1.3;
  k.spawn({ kind: 'glow', num, x: p.x, y: p.y, delay, hold: 0, ttl: delay, visual: true });
  k.spawn({ kind: 'ring', style: 'bell', num, x: p.x, y: p.y, r: 8, vr: 122, th: 12, gaps: [{ a: gapA, w: 78 }], delay, ttl: delay + 2.3, max: 245, cue: 'bell' });
}
// 뻐꾸기 돌진: 시계판 둘레 문이 열리고, 빨간 길이 보인 뒤 곧게 날아간다
function dash(k, num, extra = 0, speed = 400) {
  const a = clockAngle(num), p = at(k, a, k.A.r + 6), inward = a + Math.PI;
  let aim = Math.atan2(k.mouse.y - p.y, k.mouse.x - p.x) + (k.rand() - .5) * .22;
  const off = angDiff(aim, inward);
  if (Math.abs(off) > 1.05) aim = inward + Math.sign(off) * 1.05;
  const dx = Math.cos(aim), dy = Math.sin(aim), e = chordEnd(k, p.x, p.y, dx, dy, k.A.r + 46);
  const delay = k.warn(.85) + extra, fly = e.len / speed;
  k.spawn({ kind: 'door', num, x: p.x, y: p.y, a, delay, hold: .7, ttl: delay + .7, visual: true });
  k.spawn({ kind: 'lane', style: 'dash', x: p.x, y: p.y, x2: e.x, y2: e.y, w: 34, delay, hold: 0, ttl: delay + fly, visual: true });
  k.spawn({ kind: 'ball', style: 'bird', x: p.x, y: p.y, vx: dx * speed, vy: dy * speed, r: 15, a: aim, delay, ttl: delay + fly + .2, bounce: 0, cue: 'cuckoo' });
}
// 태엽 나사: 그림자가 커진 곳에 떨어져 잠깐 박혀 있다가 사라진다
function screw(k, p, big = false) {
  const delay = k.warn(.8);
  k.spawn({ kind: 'zone', style: 'screw', x: p.x, y: p.y, r: big ? 34 : 22, delay, hold: .12, ttl: delay + .12, cue: 'clank', big });
  k.spawn({ kind: 'ball', style: 'screw', x: p.x, y: p.y, vx: 0, vy: 0, r: big ? 15 : 10, delay: delay + .12, ttl: delay + 2.5, bounce: 0, big, spin: k.rand() * TAU });
}
// 굴러오는 톱니: 들어올 곳이 깜빡이고 점선 화살표가 굴러올 쪽을 보여 준다
function rollingGear(k, big = false) {
  const ma = mouseAngle(k);
  let a, tries = 0;
  do a = k.rand() * TAU; while (Math.abs(angDiff(a, ma)) < 1 && ++tries < 20);
  const p = at(k, a, k.A.r + 4), aim = Math.atan2(k.mouse.y - p.y, k.mouse.x - p.x) + (k.rand() - .5) * .5;
  const r = big ? 26 : 16 + k.rand() * 4, speed = big ? 108 : 138, delay = k.warn(.8);
  k.spawn({ kind: 'lane', style: 'arrow', x: p.x, y: p.y, a: aim, len: 110, delay, hold: 0, ttl: delay, visual: true });
  k.spawn({ kind: 'ball', style: 'gear', x: p.x, y: p.y, vx: Math.cos(aim) * speed, vy: Math.sin(aim) * speed, r, bounce: 2, delay, ttl: delay + 9, teeth: big ? 10 : 8, cue: 'gear' });
}
// 안전한 숫자 고르기: 첫 번째는 째깍이 바로 옆 숫자(지금 숫자는 아님), 나머지는 서로 떨어지게
function pickSafe(k, count, parity = null) {
  const here = mouseNum(k), list = [];
  let first = wrap12(here + (k.rand() < .5 ? 1 : -1) * (k.rand() < .3 ? 2 : 1));
  if (parity != null && first % 2 !== parity) first = wrap12(first + (first === wrap12(here + 1) ? 1 : -1));
  if (first === here) first = wrap12(here + 1);
  list.push(first);
  for (let tries = 0; list.length < count && tries < 60; tries++) {
    const c = randInt(k, 1, 12);
    if (c === here) continue;
    if (list.every(s => Math.min(Math.abs(s - c), 12 - Math.abs(s - c)) >= 3)) list.push(c);
  }
  return list;
}
// 열두 번의 종: 숫자 자리(30도 부채꼴)가 정해진 순서대로 터진다. safe 숫자는 안 터지고 민트색으로 빛난다.
function sectorBurst(k, num, delay, hold = .3) {
  k.spawn({ kind: 'sector', style: 'bell', num, x: k.A.x, y: k.A.y, a: clockAngle(num), hw: Math.PI / 12, r0: 0, r1: k.A.r + 24, delay, hold, ttl: delay + hold + .25, cue: 'dong' });
}
function safeMarks(k, safe, ttl) {
  for (const num of safe) k.spawn({ kind: 'safe', num, x: k.A.x, y: k.A.y, a: clockAngle(num), hw: Math.PI / 12, delay: 0, ttl, visual: true });
}
function twelveWave(k, order, lead, interval, safe, hold = .3) {
  order.forEach((num, i) => { if (!safe.includes(num)) sectorBurst(k, num, lead + i * interval, hold); });
  safeMarks(k, safe, lead + order.length * interval + hold);
}
const UP = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], DOWN = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
// 되감기 탄: 나갔다가 멈추고, 지나온 길을 거꾸로 돌아온다 (위치는 나이만으로 정해진다)
function spiralVolley(k, way, count, curl, vol) {
  const out = way === 'out', r0 = out ? 24 : k.A.r + 12, v = out ? 92 : -92, run = out ? 2 : 1.85;
  const ma = mouseAngle(k), md = distOf(k, k.mouse), sHit = clamp((md - r0) / v, 0, run);
  const a0 = ma - curl * sHit + (k.rand() - .5) * .25, delay = k.warn(.65), hold = k.warn(.8);
  for (let i = 0; i < count; i++) k.spawn({ kind: 'spiral', cx: k.A.x, cy: k.A.y, a0: a0 + i * TAU / count, w: curl, v, r0, s: 0, run, hold, back: 1.35, r: 7, x: k.A.x, y: k.A.y, delay, ttl: 30, vol, phase: 'wait' });
}
// 큰 톱니 한 줄: 오른쪽 밖에서 왼쪽으로 지나간다. gapC(가운데에서 잰 세로 위치)에 틈이 하나 있다.
function cogColumn(k, gapC, speed, gap = 92, drift = 0) {
  const R = k.A.r, sx = k.A.x + R + 72, list = [];
  for (const sign of [1, -1]) {
    let edge = gapC + sign * gap / 2, prev = null;
    for (let i = 0; i < 6 && Math.abs(edge) < R + 40; i++) {
      const r = 46 + randInt(k, 0, 2) * 8, c = prev ? prev.c + sign * (prev.r + r - 12) : edge + sign * r;
      prev = { c, r }; edge = c + sign * r;
      if (Math.abs(c) - r < R) list.push({ c, r });
    }
  }
  list.forEach((q, j) => k.spawn({ kind: 'ball', style: 'cog', x: sx, y: k.A.y + q.c, vx: -speed, vy: drift, r: q.r, hitR: q.r - 4, bounce: 0, ttl: 14, persist: true, spinDir: (q.c > gapC ? 1 : -1) * (j % 2 ? 1 : -1), teeth: Math.round(q.r / 5), delay: 0 }));
  const gx = k.A.x + Math.sqrt(Math.max(0, R * R - gapC * gapC));
  k.spawn({ kind: 'gapmark', x: gx, y: k.A.y + gapC, vx: 0, vy: drift, delay: 0, ttl: (sx - gx) / speed + .4, visual: true });
  return list.length;
}
// 시계추: 화면 위쪽 높이 매달린 축에서 길이 L 로 흔들린다. 지나갈 길(호)이 그림자 띠로 먼저 보인다.
const BOB_R = 34;
const phiMax = L => Math.asin(Math.min(.98, 300 / L));

export const PATTERNS = {
  // ===== 1막: 자정 전 =====
  // 시침과 분침이 돌며 시계판을 쓴다. 긴 분침보다 앞서 달린다. 깜빡이면 곧 방향이 바뀐다.
  sweep: {
    act: 1, speeds: [[0, 1], [4.5, 1.25], [8.5, .8], [11, 1]],
    start(g, A, k) {
      const ma = mouseAngle(k);
      A.hands = []; A.next = 5.4; A.star = false;
      makeHand(k, A, { style: 'minute', a: ma + Math.PI, r1: k.A.r - 6, th: 10, dir: 1, w: .95, flips: [3.8, 7.4, 10.6] });
      makeHand(k, A, { style: 'hour', a: ma + Math.PI * .55, r1: 104, th: 15, dir: -1, w: .6, flips: [5.6, 9.4] });
    },
    update(g, A, dt, k) {
      turnHands(g, A, dt);
      // 뒤쪽에서는 숫자 자리에서 똑딱 알갱이가 가운데로 굴러온다
      while (A.t >= A.next && A.next < 11.6) {
        const num = wrap12(mouseNum(k) + randInt(k, -2, 2)), p = at(k, clockAngle(num), NUM_R + 8);
        pellet(k, p.x, p.y, clockAngle(num) + Math.PI + (k.rand() - .5) * .3, 92, k.warn(.6), { cue: 'tick' });
        A.next += 1.5;
      }
      if (!A.star && A.t >= 4) { A.star = true; starNear(k, 150); }
      if (A.hands.length && A.t >= 12.6) dropHands(g, A);
      if (!A.hands.length && A.t >= 12.6 && !A.dur) A.dur = A.t + .5;
    },
  },
  // 빛나는 숫자에서 종소리 고리가 퍼진다. 고리마다 민트색 틈이 하나.
  chime: {
    act: 1, speeds: [[0, 1], [5, 1.3], [9, .85]],
    start(g, A) { A.i = 0; A.plan = [[.3, 1], [2.1, 1], [3.9, 2], [5.9, 1], [7.5, 2], [9.4, 2]]; },
    update(g, A, dt, k) {
      while (A.i < A.plan.length && A.t >= A.plan[A.i][0]) {
        const count = A.plan[A.i][1], first = wrap12(mouseNum(k) + randInt(k, -1, 1));
        bellRing(k, first);
        if (count === 2) bellRing(k, wrap12(first + randInt(k, 4, 8)), .45);
        if (A.i === 2) starNear(k, 120);
        A.i++;
      }
      if (A.i >= A.plan.length && !A.dur) A.dur = A.plan[A.plan.length - 1][0] + 3.3;
    },
  },
  // 시계판 둘레에서 톱니가 굴러 들어와 벽에 두 번 튕긴다
  gears: {
    act: 1, speeds: [[0, 1], [4, 1.25], [8, .8], [10.5, 1.1]],
    start(g, A) { A.next = .3; A.n = 0; },
    update(g, A, dt, k) {
      while (A.t >= A.next && A.next < 10.2) {
        rollingGear(k, A.n % 4 === 3);
        if (A.n === 4) starNear(k, 130);
        A.n++; A.next += 1.25;
      }
      if (A.next >= 10.2 && !A.dur) A.dur = A.next + 2.4;
    },
  },
  // 화면 위에 매달린 큰 시계추가 좌우로 지나간다. 지나갈 길이 그림자 띠로 먼저 보인다.
  pendulum: {
    act: 1, speeds: [[0, 1], [6, 1.2], [9.6, .85]],
    start(g, A, k) {
      A.piv = { x: k.A.x, y: k.A.y - 470 };
      const mk = (side, swings) => ({ id: k.spawn({ kind: 'ball', style: 'bob', x: 0, y: -999, vx: 0, vy: 0, r: BOB_R, bounce: 0, ttl: 99, persist: true, delay: 0, L: 470, phi: 0, ax: A.piv.x, ay: A.piv.y }).id, side, swings, k: 0, planned: -1, L: 470, nextL: 470, warnT: k.warn(.85), planT: 0, D: 1.5, whoosh: -1 });
      A.pends = [mk(1, [1, 3.1, 5.2, 7.3, 9.4, 11.5]), mk(-1, [6.3, 8.4, 10.5])];
      A.n = 0; A.star = false;
    },
    update(g, A, dt, k) {
      for (const [pi, P] of A.pends.entries()) {
        const h = find(g, P.id), next = P.swings[P.k];
        if (next != null && P.planned !== P.k && A.t >= next - P.warnT - .05) {
          // 이번에 지나갈 길이: 홀수 번째는 째깍이를 노리고, 나머지는 아무 데나. 다른 추와는 떨어지게.
          const other = A.pends.find((Q, qi) => qi !== pi && Q.planned === Q.k && Q.swings[Q.k] != null);
          const aimL = clamp(Math.hypot(k.mouse.x - A.piv.x, k.mouse.y - A.piv.y), 345, 595);
          let L = A.n % 2 === 0 ? aimL : 470 + (k.rand() * 2 - 1) * 125;
          if (other && Math.abs(L - other.nextL) < 165) L = other.nextL + (other.nextL > 470 ? -1 : 1) * 175;
          L = clamp(L, 345, 595);
          P.planned = P.k; P.nextL = L; P.planT = A.t; A.n++;
          k.spawn({ kind: 'arc', x: A.piv.x, y: A.piv.y, L, w: BOB_R * 2, delay: 0, ttl: next - A.t + P.D, visual: true });
        }
        let L = P.L, phi = P.side * phiMax(P.L);
        if (next != null && A.t >= next) {
          const u = (A.t - next) / P.D;
          if (u >= 1) { P.side = -P.side; P.L = P.nextL; P.k++; L = P.L; phi = P.side * phiMax(L); }
          else { L = P.nextL; phi = P.side * phiMax(L) * Math.cos(Math.PI * u); if (u > .3 && P.whoosh !== P.k) { P.whoosh = P.k; k.fx('sfx', { name: 'swing' }); } }
        } else if (P.planned === P.k) { L = lerp(P.L, P.nextL, clamp((A.t - P.planT) / .4, 0, 1)); phi = P.side * phiMax(L); }
        if (h) { h.x = A.piv.x + L * Math.sin(phi); h.y = A.piv.y + L * Math.cos(phi); h.L = L; h.phi = phi; }
      }
      if (!A.star && A.t >= 4.4) { A.star = true; starNear(k, 110); }
      if (A.t >= 13.2 && !A.dur) A.dur = A.t;
    },
  },
  // 시계판 둘레의 작은 문이 열리고, 빨간 길을 따라 뻐꾸기가 곧게 날아간다
  cuckoo: {
    act: 1, speeds: [[0, 1], [4.5, 1.3], [8.5, .9]],
    start(g, A) { A.i = 0; A.plan = [[.3, 1], [1.8, 1], [3.3, 2], [5, 1], [6.3, 2], [8, 3], [9.8, 2]]; },
    update(g, A, dt, k) {
      while (A.i < A.plan.length && A.t >= A.plan[A.i][0]) {
        const count = A.plan[A.i][1], first = wrap12(numeralAt(mouseAngle(k) + Math.PI) + randInt(k, -2, 2));
        dash(k, first);
        if (count >= 2) dash(k, wrap12(first + randInt(k, 3, 4)), .28);
        if (count >= 3) dash(k, wrap12(first - randInt(k, 3, 4)), .56);
        if (A.i === 3) starNear(k, 120);
        A.i++;
      }
      if (A.i >= A.plan.length && !A.dur) A.dur = A.plan[A.plan.length - 1][0] + 2.4;
    },
  },
  // 하늘에서 태엽 나사가 쏟아진다. 그림자가 커지는 곳에 떨어져 잠깐 박혀 있다.
  screws: {
    act: 1, speeds: [[0, 1], [4, 1.25], [8, .85], [10, 1.15]],
    start(g, A) { A.next = .3; A.n = 0; },
    update(g, A, dt, k) {
      while (A.t >= A.next && A.next < 10.2) {
        const big = A.n % 5 === 4, m = k.mouse;
        let p = A.n % 2 === 0 ? inside(k, { x: m.x + m.vx * .3, y: m.y + m.vy * .3 }, playR(k) - 8) : randomIn(k, playR(k) - 10);
        for (let tries = 0; tries < 8 && g.hazards.some(h => h.style === 'screw' && Math.hypot(h.x - p.x, h.y - p.y) < 40); tries++) p = randomIn(k, playR(k) - 10);
        screw(k, p, big);
        if (A.n === 7) starNear(k, 120);
        A.n++; A.next += .55;
      }
      if (A.next >= 10.2 && !A.dur) A.dur = A.next + 2.6;
    },
  },

  // ===== 2막: 자정이 지난 뒤 =====
  // 시침, 분침, 초침 세 개. 시간 빠르기가 크게 출렁인다. 분침 끝에서는 알갱이가 밖으로 튄다.
  triple: {
    act: 2, speeds: [[0, 1], [2.4, 1.55], [4.6, .6], [6.6, 1.6], [8.6, .55], [10.4, 1.45], [12.4, 1]],
    start(g, A, k) {
      const ma = mouseAngle(k);
      A.hands = []; A.next = 1.8; A.stars = 0;
      makeHand(k, A, { style: 'second', a: ma + Math.PI, r1: k.A.r - 6, th: 6, dir: 1, w: .62, flips: [5.6, 10.6] });
      makeHand(k, A, { style: 'minute', a: ma + Math.PI * .5, r1: 126, th: 10, dir: -1, w: .85, flips: [8] });
      makeHand(k, A, { style: 'hour', a: ma - Math.PI * .5, r1: 82, th: 15, dir: 1, w: .5 });
    },
    update(g, A, dt, k) {
      turnHands(g, A, dt);
      const minute = A.hands.find(H => find(g, H.id)?.style === 'minute');
      while (minute && A.t >= A.next && A.next < 12) {
        const p = at(k, minute.a, 132);
        pellet(k, p.x, p.y, minute.a, 100, k.warn(.55), { cue: 'tick' });
        A.next += .75;
      }
      if (A.stars < 2 && A.t >= 3 + A.stars * 6) { A.stars++; starNear(k, 165); }
      if (A.hands.length && A.t >= 13) dropHands(g, A);
      if (!A.hands.length && A.t >= 13 && !A.dur) A.dur = A.t + .5;
    },
  },
  // 가운데에서 나선으로 퍼진 탄막이 멈췄다가, 지나온 길을 거꾸로 돌아온다. 돌아올 길이 흐리게 보인다.
  rewind: {
    act: 2, speeds: [[0, 1], [5.5, 1.2], [9.5, .85]],
    start(g, A) { A.n = 0; A.next = .3; A.told = []; A.rewinding = false; },
    update(g, A, dt, k) {
      while (A.n < 4 && A.t >= A.next) {
        const v = A.n, curl = v % 2 ? -.5 : .5;
        if (v !== 2) spiralVolley(k, 'out', v === 3 ? 7 : 9, curl, v);
        if (v >= 2) spiralVolley(k, 'in', v === 3 ? 7 : 9, -curl * .6, v);
        if (v === 1) starNear(k, 150);
        A.n++; A.next += 3.1;
      }
      A.rewinding = false;
      for (const h of g.hazards) {
        if (h.kind !== 'spiral') continue;
        if (h.phase === 'hold' || h.phase === 'back') A.rewinding = true;
        if (h.phase === 'hold' && !A.told.includes(h.vol)) { A.told.push(h.vol); k.fx('rewind', { vol: h.vol }); }
      }
      if (A.n >= 4 && !A.dur && !g.hazards.some(h => h.kind === 'spiral')) A.dur = A.t + .3;
    },
  },
  // 숫자 자리가 차례로 터진다: 1부터 12, 12부터 거꾸로, 홀짝 번갈아, 마지막엔 한꺼번에
  twelve: {
    act: 2, speeds: [[0, 1], [4.5, 1.2], [8.5, 1.35], [12, 1]],
    start(g, A) { A.step = 0; A.seq = [.3, 4.9, 9.1, 13.2]; },
    update(g, A, dt, k) {
      while (A.step < 4 && A.t >= A.seq[A.step]) {
        const s = A.step++;
        if (s === 0) twelveWave(k, UP, k.warn(1), .3, pickSafe(k, 3));
        else if (s === 1) twelveWave(k, DOWN, k.warn(1), .26, pickSafe(k, 3));
        else if (s === 2) {
          const lead = k.warn(1.1), safe = pickSafe(k, 2);
          if (safe.length > 1 && safe[0] % 2 === safe[1] % 2) safe[1] = wrap12(safe[1] + 1);
          for (const [i, parity] of [[0, 1], [1, 0], [2, 1]]) for (const num of UP) if (num % 2 === parity && !safe.includes(num)) sectorBurst(k, num, lead + i * 1.05);
          safeMarks(k, safe, lead + 2.1 + .3);
          starNear(k, 100);
        } else {
          const lead = k.warn(1.15), safe = pickSafe(k, 2);
          for (const num of UP) if (!safe.includes(num)) sectorBurst(k, num, lead, .32);
          safeMarks(k, safe, lead + .32);
        }
      }
      if (A.step >= 4 && !A.dur) A.dur = A.seq[3] + 1.9;
    },
  },
  // 맞물린 큰 톱니가 줄지어 지나간다. 민트색 화살표가 가리키는 틈으로 빠져나간다.
  gearmaze: {
    act: 2, speeds: [[0, 1], [5, 1.25], [9.5, .85]],
    start(g, A, k) {
      const off = k.mouse.y - k.A.y;
      A.gap = clamp(off > 0 ? off - 125 : off + 125, -105, 105);
      A.i = 0; A.times = [.2, 2.9, 5.6, 8.3]; A.last = 0;
    },
    update(g, A, dt, k) {
      while (A.i < A.times.length && A.t >= A.times[A.i]) {
        if (A.i) {
          let next = A.gap + (k.rand() < .5 ? -1 : 1) * (60 + k.rand() * 70);
          if (Math.abs(next) > 105) next = A.gap - Math.sign(next - A.gap) * (60 + k.rand() * 50);
          A.gap = clamp(next, -105, 105);
        }
        const drift = A.i >= 2 ? -Math.sign(A.gap || 1) * 20 : 0;
        cogColumn(k, A.gap, 95, 94, drift);
        if (A.i === 1) star(k, { x: k.A.x + k.A.r + 72, y: k.A.y + A.gap }, { vx: -95, vy: drift, ttl: 9 });
        A.i++; A.last = A.t;
      }
      if (A.i >= A.times.length && A.t > A.last + 1 && !A.dur && !g.hazards.some(h => h.style === 'cog')) A.dur = A.t + .2;
    },
  },
  // 마지막 자정 대소동: 바늘 쓸기와 종소리 고리, 뻐꾸기와 나사비, 열두 번의 종과 톱니, 끝에 별 조각 선물
  finale: {
    act: 2, speeds: [[0, 1], [3, 1.3], [6.4, .75], [9.2, 1.4], [12, .8], [14.6, 1.2], [17, 1]],
    start(g, A, k) {
      const ma = mouseAngle(k);
      A.hands = []; A.ev = 0;
      makeHand(k, A, { style: 'minute', a: ma + Math.PI, r1: k.A.r - 6, th: 10, dir: 1, w: .9, flips: [3.4] });
      makeHand(k, A, { style: 'hour', a: ma + Math.PI * .5, r1: 100, th: 15, dir: -1, w: .55 });
    },
    update(g, A, dt, k) {
      turnHands(g, A, dt);
      while (A.ev < FINALE_PLAN.length && A.t >= FINALE_PLAN[A.ev][0]) {
        const [, what, arg] = FINALE_PLAN[A.ev++];
        switch (what) {
          case 'ring': { const first = wrap12(mouseNum(k) + randInt(k, -1, 1)); bellRing(k, first); if (arg === 2) bellRing(k, wrap12(first + randInt(k, 4, 8)), .45); break; }
          case 'hands-off': dropHands(g, A); break;
          case 'dash': { const first = wrap12(numeralAt(mouseAngle(k) + Math.PI) + randInt(k, -2, 2)); dash(k, first); if (arg === 2) dash(k, wrap12(first + randInt(k, 3, 4)), .28); break; }
          case 'screw': { const m = k.mouse; screw(k, arg ? inside(k, { x: m.x + m.vx * .3, y: m.y + m.vy * .3 }, playR(k) - 8) : randomIn(k, playR(k) - 10), false); break; }
          case 'twelve': twelveWave(k, UP, k.warn(1), .28, pickSafe(k, 3)); break;
          case 'gear': rollingGear(k, !!arg); break;
          case 'star': starNear(k, 140); break;
          case 'gift': for (let i = 0; i < 8; i++) star(k, at(k, i * TAU / 8 + k.rand() * .3, 70 + (i % 2) * 70), { delay: i * .1, ttl: 3.4 }); k.fx('gift'); break;
          default:
        }
      }
      if (A.t >= 19.2 && !A.dur) A.dur = A.t;
    },
  },
};
const FINALE_PLAN = [
  [1.3, 'ring', 1], [3, 'ring', 1], [4.6, 'ring', 2], [5.2, 'star'], [6.4, 'hands-off'],
  [6.8, 'dash', 1], [7.3, 'screw', 1], [7.9, 'screw', 0], [8.2, 'dash', 2], [8.6, 'screw', 1], [9.2, 'screw', 0], [9.8, 'dash', 1], [10.3, 'screw', 1], [10.9, 'screw', 0],
  [11.9, 'twelve'], [12.8, 'gear', 0], [14, 'gear', 1], [15.3, 'gear', 0], [17.1, 'gift'],
];
