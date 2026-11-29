// 빙글이 공격 패턴. 상태는 전부 g.attack(A) 과 g.hazards 안의 순수 데이터로 둔다.
// 패턴 하나는 { act, start(g, A, k), update(g, A, dt, k) } 이다. k 는 core 가 넘겨주는 도구 묶음이다.
//   k.T 빠르기(난이도), k.rand() 난수, k.spawn(위험) 만들기, k.fx(종류, 값) 효과, k.A 경기장, k.home 빙글이 자리, k.boat 배동이
// 모든 위험은 0.4초 넘게 미리 보여 준다(delay 동안은 닿아도 괜찮다). A.dur 을 정하면 그때 공격이 끝난다.
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ORDER = {
  act1: ['spin', 'fan', 'bigdrop', 'ringgap', 'stomp', 'boomerang'],
  act2: ['dash', 'whirl', 'spokes', 'thunder'],
  finale: 'monsoon',
};
export const ALL = [...ORDER.act1, ...ORDER.act2, ORDER.finale];

// ---------- 도우미 ----------
const at = (k, angle, radius) => ({ x: k.A.x + Math.cos(angle) * radius, y: k.A.y + Math.sin(angle) * radius });
const angleOf = (k, p) => Math.atan2(p.y - k.A.y, p.x - k.A.x);
const distOf = (k, p) => Math.hypot(p.x - k.A.x, p.y - k.A.y);
function randomIn(k, maxR) { const a = k.rand() * TAU, r = Math.sqrt(k.rand()) * maxR; return at(k, a, r); }
function inside(k, p, maxR) { const d = distOf(k, p); if (d <= maxR) return p; return at(k, angleOf(k, p), maxR); }
function drop(k, x, y, angle, speed, extra = {}) {
  return k.spawn({ kind: 'drop', x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: 6, ttl: 9, ...extra });
}
// 배동이 쪽 각도. 배동이가 한가운데 있으면 아무 쪽이나.
const boatAngle = k => distOf(k, k.boat) < 12 ? k.rand() * TAU : angleOf(k, k.boat);

// 빙글이 점프: 그림자가 먼저 내려앉을 자리로 가고, 몸은 포물선으로 날아간다.
function hop(A, boss, tx, ty, dur, height = 80) {
  A.hop = { fx: boss.x, fy: boss.y, tx, ty, t: 0, dur, h: height, landed: false };
  boss.harm = false;
}
function stepHop(A, boss, dt, k) {
  const h = A.hop;
  if (!h || h.landed) return false;
  h.t += dt;
  const u = Math.min(1, h.t / h.dur), e = u * u * (3 - 2 * u);
  boss.x = h.fx + (h.tx - h.fx) * e; boss.y = h.fy + (h.ty - h.fy) * e; boss.z = Math.sin(u * Math.PI) * h.h;
  if (u >= 1) { h.landed = true; boss.z = 0; boss.squash = 1; k.fx('land', { x: boss.x, y: boss.y }); return true; }
  return false;
}
const hopping = A => A.hop && !A.hop.landed;
// 내려앉을 자리 예고 (닿아도 괜찮은 그림자 표시)
const landMark = (k, x, y, delay) => k.spawn({ kind: 'zone', style: 'land', x, y, r: 30, delay, hold: 0, ttl: delay, visual: true });

// 원 안에서 S 에서 방향 (dx, dy) 로 가면 벽에 닿는 곳
function chordEnd(k, sx, sy, dx, dy, radius) {
  const ox = sx - k.A.x, oy = sy - k.A.y, b = ox * dx + oy * dy, c = ox * ox + oy * oy - radius * radius;
  const t = -b + Math.sqrt(Math.max(0, b * b - c));
  return { x: sx + dx * t, y: sy + dy * t, len: t };
}

// 번개 한 차례 (thunder 와 monsoon 이 같이 쓴다)
function bolt(k, type) {
  const delay = Math.max(.75, 1 / k.T), hold = .3, ttl = delay + hold + .45, ba = boatAngle(k), bd = distOf(k, k.boat);
  const zap = { delay, hold, ttl, zap: true, style: 'bolt' };
  if (type === 'circles') {
    const first = inside(k, { x: k.boat.x, y: k.boat.y }, k.A.r - 30);
    const spots = [first];
    for (let tries = 0; spots.length < 3 && tries < 40; tries++) {
      const p = randomIn(k, k.A.r - 40);
      if (spots.every(s => Math.hypot(s.x - p.x, s.y - p.y) > 135)) spots.push(p);
    }
    for (const p of spots) k.spawn({ kind: 'zone', x: p.x, y: p.y, r: 60, ...zap });
  } else if (type === 'half') {
    k.spawn({ kind: 'sector', x: k.A.x, y: k.A.y, a: ba, hw: .95, r0: 0, r1: k.A.r + 30, ...zap });
  } else if (type === 'wedges') {
    for (let i = 0; i < 3; i++) k.spawn({ kind: 'sector', x: k.A.x, y: k.A.y, a: ba + i * TAU / 3, hw: .42, r0: 0, r1: k.A.r + 30, ...zap });
  } else {
    // 가운데에 있으면 가운데가, 가장자리에 있으면 가장자리가 번쩍인다
    if (bd < 95) k.spawn({ kind: 'sector', x: k.A.x, y: k.A.y, a: 0, hw: 4, r0: 0, r1: 100, ...zap });
    else k.spawn({ kind: 'sector', x: k.A.x, y: k.A.y, a: 0, hw: 4, r0: 108, r1: k.A.r + 30, ...zap });
  }
}
// 왕방울: 그림자가 커진 뒤 떨어지고, 떨어진 자리에서 작은 물방울이 퍼진다
function bigDrop(k, p) {
  const delay = Math.max(.6, .95 / k.T);
  k.spawn({ kind: 'zone', style: 'big', x: p.x, y: p.y, r: 34, delay, hold: .16, ttl: delay + .7, burst: { n: 6, speed: 62 * k.T, r: 4.5, ttl: 1.4 } });
}
// 물결 고리: 가장자리에서 가운데로 좁혀 오고, 틈(arc 길이 고정)으로 빠져나간다
function waveRing(k, gapA, spin) {
  k.spawn({ kind: 'ring', x: k.A.x, y: k.A.y, r: k.A.r + 12, vr: -k.A.r / 2.7 * k.T, th: 12, arc: true, gaps: [{ a: gapA, w: 84 }], va: spin * k.T, delay: Math.max(.55, .75 / k.T), ttl: 8, min: 14 });
}
// 빗줄기 살 각속도: 빨라졌다가 느려지고, 반대로 한 번 더
function spokeSpeed(t, top) {
  if (t < 0) return 0;
  if (t < 2.4) return top * t / 2.4;
  if (t < 4) return top;
  if (t < 6) return top * (1 - (t - 4) / 2);
  if (t < 6.4) return 0;
  if (t < 8) return -.85 * top * (t - 6.4) / 1.6;
  if (t < 8.8) return -.85 * top;
  if (t < 10.4) return -.85 * top * (1 - (t - 8.8) / 1.6);
  return 0;
}
const whirlPoint = (k, A, s) => ({ x: k.A.x + 104 * Math.sin(s + A.ph), y: k.A.y + 98 * Math.sin(1.6 * s + A.ph * .7) });

export const PATTERNS = {
  // ===== 1막: 우산 =====
  // 빙글이가 웅덩이 한가운데로 뛰어들어 우산을 돌리며 빗방울을 나선으로 뿌린다
  spin: {
    act: 1,
    start(g, A, k) {
      hop(A, g.boss, k.A.x, k.A.y, .85, 90); landMark(k, k.A.x, k.A.y, .85);
      Object.assign(A, { next: 1.1, rot: k.rand() * TAU, dir: k.rand() < .5 ? 1 : -1, n: 0, back: false });
    },
    update(g, A, dt, k) {
      const b = g.boss;
      if (stepHop(A, b, dt, k) && !A.back) { b.harm = true; b.hr = 30; }
      if (A.t > 1 && A.t < 9.2) b.spinV = 12 * A.dir;
      while (A.t >= A.next && A.next < 9.1) {
        const n = 7;
        for (let i = 0; i < n; i++) {
          const a = A.rot + i * TAU / n, p = at(k, a, 36);
          // 우산 끝에서 0.4초 맺혔다가 날아간다 (예고)
          drop(k, p.x, p.y, a, 98 * k.T, A.n % 6 === 5 && i === 0 ? { kind: 'green', r: 7, delay: .4 } : { delay: .4 });
        }
        A.rot += .23 * A.dir; A.n++; A.next += .37 / k.T;
        if (A.n === 12) { A.dir *= -1; A.next += .45; }
        k.fx('sfx', { name: 'spray' });
      }
      if (!A.back && A.t >= 9.5) { A.back = true; hop(A, b, k.home.x, k.home.y, .85, 90); }
      if (A.back && !hopping(A) && !A.dur) A.dur = A.t + .2;
    },
  },
  // 우산을 활짝 펴서 빗방울을 부채꼴로 튕겨 보낸다. 벽에 한 번 튕긴다. 날아갈 길이 먼저 보인다.
  fan: {
    act: 1,
    start(g, A) { Object.assign(A, { next: .35, n: 0 }); g.boss.arm = 'up'; },
    update(g, A, dt, k) {
      while (A.t >= A.next && A.next < 8.3) {
        const side = [-.8, 0, .8, .4, -.4][A.n % 5], oa = -Math.PI / 2 + side + (k.rand() - .5) * .2;
        const o = at(k, oa, k.A.r - 6), aim = Math.atan2(k.boat.y - o.y, k.boat.x - o.x) + (k.rand() - .5) * .3;
        const count = 9, spread = .9, gap = 1 + Math.floor(k.rand() * (count - 3));
        for (let i = 0; i < count; i++) {
          if (i === gap || i === gap + 1) continue;
          drop(k, o.x, o.y, aim - spread + i * 2 * spread / (count - 1), 168 * k.T, { delay: Math.max(.5, .62 / k.T), bounce: 1, lane: true, ttl: 6 });
        }
        A.n++; A.next += Math.max(.75, 1.05 / k.T);
        k.fx('sfx', { name: 'fan' });
      }
      if (A.next >= 8.3 && !A.dur) A.dur = A.next + 1.6;
    },
  },
  // 하늘에서 굵은 빗방울. 떨어질 자리에 그림자가 먼저 커진다.
  bigdrop: {
    act: 1,
    start(g, A) { Object.assign(A, { next: .2, n: 0 }); g.boss.arm = 'up'; },
    update(g, A, dt, k) {
      while (A.t >= A.next && A.next < 8) {
        const p = A.n % 2 === 0 ? inside(k, { x: k.boat.x + k.boat.vx * .25, y: k.boat.y + k.boat.vy * .25 }, k.A.r - 20) : randomIn(k, k.A.r - 22);
        bigDrop(k, p);
        A.n++; A.next += Math.max(.42, .62 / k.T);
      }
      if (A.next >= 8 && !A.dur) A.dur = A.next + 1.7;
    },
  },
  // 웅덩이 둘레에서 물결 고리가 좁혀 온다. 반짝이는 틈으로 빠져나간다.
  ringgap: {
    act: 1,
    start(g, A, k) { Object.assign(A, { next: .1, n: 0, gapA: boatAngle(k) + (k.rand() < .5 ? .6 : -.6) }); },
    update(g, A, dt, k) {
      while (A.t >= A.next && A.next < 8) {
        if (A.n) A.gapA += (k.rand() < .5 ? -1 : 1) * (.8 + k.rand());
        waveRing(k, A.gapA, A.n % 2 ? .35 : -.35);
        A.n++; A.next += Math.max(1.2, 1.7 / k.T);
      }
      if (A.next >= 8 && !A.dur) A.dur = A.next + 2.6 / k.T;
    },
  },
  // 장화로 첨벙! 내려앉은 자리에서 충격파 고리가 퍼진다. 안전한 틈은 점프하는 동안 미리 보인다.
  stomp: {
    act: 1,
    start(g, A) { Object.assign(A, { next: 0, n: 0, harmT: 0, home: false }); },
    update(g, A, dt, k) {
      const b = g.boss;
      if (A.t >= A.next && A.next <= 8) {
        let p, tries = 0;
        do p = randomIn(k, 92); while (Math.hypot(p.x - k.boat.x, p.y - k.boat.y) < 85 && ++tries < 14);
        const dur = Math.max(.7, .9 / k.T), toBoat = Math.atan2(k.boat.y - p.y, k.boat.x - p.x);
        const g1 = toBoat + (k.rand() - .5) * .7, g2 = g1 + Math.PI + (k.rand() - .5) * 1.2;
        hop(A, b, p.x, p.y, dur, 110); landMark(k, p.x, p.y, dur);
        k.spawn({ kind: 'ring', style: 'shock', x: p.x, y: p.y, r: 30, vr: 185 * k.T, th: 14, gaps: [{ a: g1, w: .5 }, { a: g2, w: .42 }], delay: dur, ttl: dur + 2.4, max: 300 });
        A.n++; A.next += Math.max(1.5, 2 / k.T);
      }
      if (stepHop(A, b, dt, k)) {
        if (!A.home) { b.harm = true; b.hr = 30; A.harmT = .38; k.fx('stomp', { x: b.x, y: b.y }); } else A.dur = A.t + .25;
      }
      if (A.harmT > 0) { A.harmT -= dt; if (A.harmT <= 0) b.harm = false; }
      if (!A.home && A.next > 8 && A.t >= A.next - .3) { A.home = true; hop(A, b, k.home.x, k.home.y, .85, 100); }
    },
  },
  // 우산을 부메랑처럼 던진다. 갔다가 돌아오는 고리 길이 점선으로 먼저 보인다.
  boomerang: {
    act: 1,
    start(g, A) { Object.assign(A, { next: .2, n: 0 }); },
    update(g, A, dt, k) {
      const b = g.boss;
      while (A.t >= A.next && A.next < 8.4) {
        const twin = A.n >= 3, sides = twin ? [-1, 1] : [A.n % 2 ? 1 : -1];
        for (const side of sides) {
          const endA = twin ? Math.PI / 2 - side * (.55 + k.rand() * .35) : boatAngle(k) + (k.rand() - .5) * .8;
          const p0 = { x: b.x + side * 26, y: b.y - 40 }, p2 = at(k, endA, k.A.r - 28);
          const mx = (p0.x + p2.x) / 2, my = (p0.y + p2.y) / 2, dx = p2.x - p0.x, dy = p2.y - p0.y, len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len, ny = dx / len, bend = 92 * side;
          const delay = Math.max(.55, .8 / k.T), fly = 2 / k.T;
          k.spawn({ kind: 'umb', x: p0.x, y: p0.y, r: 24, p0, c1: { x: mx + nx * bend, y: my + ny * bend }, p2, c2: { x: mx - nx * bend, y: my - ny * bend }, delay, fly, ttl: delay + fly });
        }
        A.n++; A.next += twin ? Math.max(1.5, 2.1 / k.T) : Math.max(1.1, 1.5 / k.T);
        k.fx('sfx', { name: 'throw' });
        if (A.n === 3) for (let i = 0; i < 2; i++) { const p = randomIn(k, k.A.r - 40); k.spawn({ kind: 'green', x: p.x, y: p.y, vx: 0, vy: 0, r: 8, ttl: 4.5 }); }
      }
      b.umb = !g.hazards.some(h => h.kind === 'umb' && h.age >= h.delay);
      b.arm = b.umb ? null : 'head';
      if (A.next >= 8.4 && !A.dur) A.dur = A.next + .5;
    },
  },

  // ===== 2막: 팽이 =====
  // 팽이를 탄 빙글이가 예고선을 따라 웅덩이를 가로질러 돌진하고, 벽에 튕겨 다시 노린다.
  dash: {
    act: 2,
    start(g, A, k) {
      const s = at(k, -Math.PI / 2, k.A.r - 10);
      hop(A, g.boss, s.x, s.y, .7, 70);
      Object.assign(A, { legs: 0, max: k.T > 1.1 ? 7 : 6, state: 'enter', sx: s.x, sy: s.y });
      planLeg(A, k, s.x, s.y, 1.15);
    },
    update(g, A, dt, k) {
      const b = g.boss;
      b.spinV = 4;
      if (A.state === 'enter') { if (stepHop(A, b, dt, k)) { b.harm = true; b.hr = 30; A.state = 'warn'; } }
      if (A.state === 'warn') {
        A.leg.warn -= dt;
        if (A.leg.warn <= 0) { A.state = 'move'; A.leg.u = 0; k.fx('sfx', { name: 'zoom' }); }
      } else if (A.state === 'move') {
        const L = A.leg; L.u = Math.min(1, L.u + dt * 540 * k.T / Math.max(1, L.len));
        b.x = L.sx + (L.ex - L.sx) * L.u; b.y = L.sy + (L.ey - L.sy) * L.u;
        if (L.u >= 1) {
          A.legs++; k.fx('bonk', { x: b.x, y: b.y });
          if (A.legs < A.max) { planLeg(A, k, b.x, b.y, Math.max(.42, .55 / k.T)); A.state = 'warn'; }
          else { A.state = 'home'; hop(A, b, k.home.x, k.home.y, .85, 90); }
        }
      } else if (A.state === 'home' && stepHop(A, b, dt, k)) A.dur = A.t + .2;
    },
  },
  // 팽이가 웅덩이를 돌아다니고, 지나간 자리에 소용돌이가 남아 배동이를 끌어당긴다.
  whirl: {
    act: 2,
    start(g, A, k) {
      Object.assign(A, { ph: k.rand() * TAU, s: 0, state: 'enter', next: 0, preview: [] });
      const p = whirlPoint(k, A, 0); hop(A, g.boss, p.x, p.y, .8, 80); landMark(k, p.x, p.y, .8);
    },
    update(g, A, dt, k) {
      const b = g.boss;
      b.spinV = 5;
      if (A.state === 'enter') { if (stepHop(A, b, dt, k)) { b.harm = true; b.hr = 30; A.state = 'roam'; A.next = A.t + .2; } }
      else if (A.state === 'roam') {
        A.s += dt * .85 * k.T;
        const p = whirlPoint(k, A, A.s); b.x = p.x; b.y = p.y;
        A.preview = [];
        for (let i = 1; i <= 8; i++) A.preview.push(whirlPoint(k, A, A.s + i * .11 * .85 * k.T));
        while (A.t >= A.next) { k.spawn({ kind: 'whirl', x: b.x, y: b.y, r: 15, pull: 92, power: 62 * k.T, delay: .55, ttl: 3.4, persist: true }); A.next += .55 / k.T; }
        if (A.t >= 9) { A.state = 'home'; A.preview = []; hop(A, b, k.home.x, k.home.y, .85, 90); }
      } else if (stepHop(A, b, dt, k)) A.dur = A.t + .4;
    },
  },
  // 한가운데 팽이에서 빗줄기 살 다섯 개가 뻗어 돈다. 빨라졌다 느려졌다, 반대로도 돈다.
  spokes: {
    act: 2,
    start(g, A, k) {
      hop(A, g.boss, k.A.x, k.A.y, .8, 90); landMark(k, k.A.x, k.A.y, .8);
      Object.assign(A, { ang: k.rand() * TAU, state: 'enter', top: 1.0 * k.T });
      for (let i = 0; i < 5; i++) k.spawn({ kind: 'spoke', x: k.A.x, y: k.A.y, a: A.ang + i * TAU / 5, r0: 32, r1: k.A.r + 8, th: 8, delay: 1.1, ttl: 99, idx: i, n: 5, persist: true });
    },
    update(g, A, dt, k) {
      const b = g.boss;
      if (A.state === 'enter' && stepHop(A, b, dt, k)) { b.harm = true; b.hr = 30; A.state = 'spin'; }
      const w = spokeSpeed(A.t - 1.1, A.top);
      A.ang += w * dt; b.spinV = 3 + Math.abs(w) * 8;
      for (const h of g.hazards) if (h.kind === 'spoke') h.a = A.ang + h.idx * TAU / h.n;
      if (A.state === 'spin' && A.t >= 11.6) {
        A.state = 'home';
        for (const h of g.hazards) if (h.kind === 'spoke') h.dead = true;
        hop(A, b, k.home.x, k.home.y, .85, 90);
      } else if (A.state === 'home' && stepHop(A, b, dt, k)) A.dur = A.t + .2;
    },
  },
  // 우르르 쾅! 번쩍이는 구역이 먼저 깜빡이고, 그다음 번개가 떨어진다.
  thunder: {
    act: 2,
    start(g, A) { Object.assign(A, { next: .3, n: 0 }); g.boss.arm = 'up'; },
    update(g, A, dt, k) {
      while (A.t >= A.next && A.n < 7) {
        bolt(k, ['circles', 'half', 'wedges', 'coreRim'][A.n % 4]);
        A.n++; A.next += Math.max(1.15, 1.45 / k.T);
        if (A.n === 4) { const p = randomIn(k, k.A.r - 40); k.spawn({ kind: 'green', x: p.x, y: p.y, vx: 0, vy: 0, r: 8, ttl: 3.5 }); }
      }
      if (A.n >= 7 && !A.dur) A.dur = A.next + .4;
    },
  },
  // 마지막 장마 대소동: 빗줄기 살과 나선 빗방울, 번개와 왕방울, 물결 고리, 끝에는 초록 빗방울 선물
  monsoon: {
    act: 2,
    start(g, A, k) {
      hop(A, g.boss, k.A.x, k.A.y, .8, 90); landMark(k, k.A.x, k.A.y, .8);
      Object.assign(A, { ang: k.rand() * TAU, rot: k.rand() * TAU, next: 1.3, n: 0, seg: 'a', bolts: 0, drops: 0, rings: 0, gapA: boatAngle(k) + 1, gift: false });
      for (let i = 0; i < 3; i++) k.spawn({ kind: 'spoke', x: k.A.x, y: k.A.y, a: A.ang + i * TAU / 3, r0: 32, r1: k.A.r + 8, th: 8, delay: 1.2, ttl: 99, idx: i, n: 3, persist: true });
    },
    update(g, A, dt, k) {
      const b = g.boss, t = A.t;
      if (A.seg === 'a') {
        if (stepHop(A, b, dt, k)) { b.harm = true; b.hr = 30; }
        const w = .65 * k.T * clamp((t - 1.2) / 1.5, 0, 1);
        A.ang += w * dt; b.spinV = 3 + w * 8;
        for (const h of g.hazards) if (h.kind === 'spoke') h.a = A.ang + h.idx * TAU / h.n;
        while (t >= A.next && A.next < 5.9) {
          for (let i = 0; i < 5; i++) { const a = A.rot + i * TAU / 5, p = at(k, a, 36); drop(k, p.x, p.y, a, 90 * k.T, { delay: .4 }); }
          A.rot += .5; A.next += .55 / k.T; k.fx('sfx', { name: 'spray' });
        }
        if (t >= 6.2) { A.seg = 'b'; for (const h of g.hazards) if (h.kind === 'spoke') h.dead = true; hop(A, b, k.home.x, k.home.y, .8, 90); }
      } else {
        stepHop(A, b, dt, k);
        const boltAt = [6.9, 8.25, 9.6], dropAt = [7.5, 8.9, 10.3], ringAt = [11, 12.6, 14.2];
        while (A.bolts < 3 && t >= boltAt[A.bolts]) bolt(k, ['circles', 'wedges', 'half'][A.bolts++]);
        while (A.drops < 3 && t >= dropAt[A.drops]) { A.drops++; bigDrop(k, inside(k, { x: k.boat.x, y: k.boat.y }, k.A.r - 20)); }
        while (A.rings < 3 && t >= ringAt[A.rings]) { if (A.rings) A.gapA += (A.rings % 2 ? 1 : -1) * 1.3; waveRing(k, A.gapA, .3); A.rings++; }
        if (!A.gift && t >= 15.4) {
          A.gift = true;
          for (let i = 0; i < 8; i++) { const p = randomIn(k, k.A.r - 30); k.spawn({ kind: 'green', x: p.x, y: p.y, vx: 0, vy: 0, r: 8, ttl: 3, delay: i * .12 }); }
        }
        if (t >= 17.6) A.dur = t;
      }
    },
  },
};

// 돌진 한 번: S 에서 배동이를 노려 벽까지. 예고선(lane)이 먼저 보인다.
function planLeg(A, k, sx, sy, warn) {
  let dx = k.boat.x - sx, dy = k.boat.y - sy, len = Math.hypot(dx, dy);
  if (len < 30) { dx = k.A.x - sx; dy = k.A.y - sy; len = Math.hypot(dx, dy) || 1; }
  dx /= len; dy /= len;
  const e = chordEnd(k, sx, sy, dx, dy, k.A.r - 10);
  A.leg = { sx, sy, ex: e.x, ey: e.y, len: e.len, warn, u: 0 };
  k.spawn({ kind: 'lane', x: sx, y: sy, x2: e.x, y2: e.y, w: 30, delay: warn, hold: 0, ttl: warn + e.len / (540 * k.T) + .15, visual: true });
}
