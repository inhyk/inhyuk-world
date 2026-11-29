// 몇 수 앞을 미리 돌려 보고 덜 맞는 쪽으로 움직이는 봇. 패턴이 "피할 수 있게" 만들어졌는지 확인하는 데 쓴다.
// 상태가 순수 데이터라서 structuredClone 으로 복제한 뒤 후보 입력을 각각 굴려 본다.
import * as C from '../../public/play/binggeul/core.mjs';

const DT = C.STEP;
const LENGTHS = [4, 8, 14, 22, 34];
const MOVES = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]];
function makeRandom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const held = ([ax, ay]) => ({ ax, ay });
function randomPlan(random, horizon) {
  const plan = [];
  while (plan.length < horizon) {
    const move = MOVES[Math.floor(random() * MOVES.length)], n = LENGTHS[Math.floor(random() * LENGTHS.length)];
    for (let k = 0; k < n && plan.length < horizon; k++) plan.push(move);
  }
  return plan;
}
// 점수: 맞은 횟수가 제일 중요하고, 그다음엔 위험에 너무 붙지 않는 쪽, 경기장 가운데 고리(반지름의 절반쯤)에 가까운 쪽
function score(g, plan) {
  const sim = structuredClone(g); sim.events = [];
  const hits = sim.stats.hits, hp = sim.hp, attack = sim.attack.name;
  let danger = 0;
  for (let i = 0; i < plan.length && sim.mode === 'dodge' && sim.attack?.name === attack; i++) {
    C.tick(sim, DT, held(plan[i])); sim.events.length = 0;
    const near = sim.boat.near;
    if (near < 10) danger += (10 - Math.max(near, -10)) * (1 - i / plan.length * .5);
  }
  if (sim.mode === 'sink' || sim.mode === 'gameover') return 1e7;
  const b = sim.boat, ring = Math.abs(Math.hypot(b.x - C.ARENA.x, b.y - C.ARENA.y) - C.ARENA.r * .5) / C.ARENA.r;
  return (sim.stats.hits - hits) * 1000 + (hp - sim.hp) * 50 + danger * .4 + ring * 3;
}
// 공격 하나를 끝까지 돌리고 { hits, dead, seconds } 를 돌려준다.
export function playAttack(g, { horizon = 54, every = 3, samples = 22, seed = 1 } = {}) {
  const attack = g.attack.name, before = g.stats.hits, random = makeRandom(seed);
  let plan = null, age = 0, frame = 0;
  while (g.mode === 'dodge' && g.attack?.name === attack && frame < 60 * 40) {
    if (frame % every === 0) {
      const candidates = MOVES.map(move => Array(horizon).fill(move));
      if (plan) { const rest = plan.slice(age); while (rest.length < horizon) rest.push(rest[rest.length - 1] || MOVES[0]); candidates.push(rest); }
      for (let k = 0; k < samples; k++) candidates.push(randomPlan(random, horizon));
      let best = Infinity;
      for (const candidate of candidates) { const value = score(g, candidate); if (value < best) { best = value; plan = candidate; } }
      age = 0;
    }
    C.tick(g, DT, held(plan[age])); g.events.length = 0; age++; frame++;
  }
  return { hits: g.stats.hits - before, dead: g.mode === 'sink' || g.mode === 'gameover', seconds: frame / 60 };
}

// 전투를 원하는 공격 직전까지 건너뛴 상태로 만든다. (튼튼함은 넉넉하게 채워서 끝까지 돌려 본다)
export function gameAt(name, level = 1, seed = 7) {
  const meta = C.createMeta(); meta.level = level;
  const g = C.createGame(meta, seed);
  C.debugJump(g, 'attack:' + name);
  g.events.length = 0;
  g.hp = g.maxHp = 999;
  return g;
}
