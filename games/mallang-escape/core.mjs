// Kardi의 말랑이 창고 탈출: 화면과 상관없는 게임 규칙
// (만질 때 올라가는 수, 콤보, 말랑이 모으기, 왁스와 왁뿌볼 깨짐, 도둑 시간, 저장)

export const GOAL = 10000;
export const SAVE_KEY = 'mallang-escape-save-v1';
// 장면 순서: 전단 → 달리기 → 어두운 창고 → 기분 → 나갈 방법 찾기 → 만지기 → 엔딩
export const SCENES = ['flyer', 'run', 'dark', 'feel', 'search', 'touch', 'end'];
export const TOYS = ['mallang', 'xkey', 'wax', 'ball'];
export const TOY_NAMES = { mallang: '말랑이', xkey: 'X키캡', wax: '왁스', ball: '왁뿌볼' };

// 온갖 말랑이 (공책에는 없고 우리가 붙인 것). at 번을 넘으면 창고 어딘가에서 나온다.
export const MALLANGS = [
  { id: 'banjjak', name: '반짝콩', at: 0, color: '#8ff0d0', dark: '#3fbf9a', shape: 'bean', where: '어두운 책상 위에서 아주 작게 빛나던 첫 말랑이.' },
  { id: 'ttalgi', name: '딸기콩떡', at: 100, color: '#ff7f98', dark: '#d9485f', shape: 'berry', where: '선반 뒤에서 데굴데굴 굴러 나왔다!' },
  { id: 'pudding', name: '푸딩곰', at: 300, color: '#ffd76a', dark: '#c98a2e', shape: 'bear', where: '상자 틈에 몰래 숨어 있었다!' },
  { id: 'gureum', name: '구름떡', at: 700, color: '#f4f8ff', dark: '#9fb4d6', shape: 'cloud', where: '천장에서 퐁 하고 떨어졌다!' },
  { id: 'muneo', name: '젤리문어', at: 1200, color: '#c79bff', dark: '#8857d6', shape: 'octo', where: '양동이 안에서 꼬물꼬물 기어 나왔다!' },
  { id: 'boksung', name: '말랑복숭아', at: 2000, color: '#ffb59a', dark: '#e07a62', shape: 'peach', where: '담요 밑에서 따뜻하게 자고 있었다!' },
  { id: 'byeol', name: '별사탕이', at: 3000, color: '#ffcf4a', dark: '#e68a1f', shape: 'star', where: '환풍구에서 반짝 굴러 나왔다!' },
  { id: 'kkukkuk', name: '꾹꾹냥', at: 4200, color: '#cfd3dc', dark: '#7d8496', shape: 'cat', where: '책상 서랍에서 야옹 하고 나왔다!' },
  { id: 'subak', name: '수박말랑', at: 5600, color: '#ff6b7a', dark: '#2f9e5a', shape: 'melon', where: '문틈으로 쏙 들어왔다!' },
  { id: 'mujigae', name: '무지개방울', at: 7500, color: '#9fd8ff', dark: '#6a7bff', shape: 'drop', where: '창고 한가운데에 무지개가 뜨더니 나타났다!' },
];
const MALLANG_IDS = new Set(MALLANGS.map((m) => m.id));
export const mallangById = (id) => MALLANGS.find((m) => m.id === id);

// 한 번 만질 때 올라가는 수: 말랑이를 하나 모을 때마다 조금씩 는다
export const POWER_STEP = 0.1;
// 콤보: 쉬지 않고 만지면 열기(heat)가 오르고, 열기에 따라 배수가 오른다
export const COMBO_MAX = 30;
export const COMBO_TIERS = [
  { at: 0, mult: 1 },
  { at: 10, mult: 1.5 },
  { at: 25, mult: 2 },
];
export const COMBO_IDLE_MS = 700; // 이만큼 쉬면 콤보가 내려가기 시작한다
export const COMBO_DECAY_PER_S = 10; // 1초에 내려가는 열기 (천천히)
export const MIN_GAP_MS = 45; // 이보다 빠르게 들어온 만지기는 세지 않는다 (같은 누름이 두 번 들어오는 것 막기)
// 왁스와 왁뿌볼: 이만큼 누르면 다 깨지고 보너스
export const WAX_HITS = 10;
export const WAX_BONUS = 8;
export const BALL_HITS = 14;
export const BALL_BONUS = 12;
// Kardi 한마디가 나오는 숫자
export const MILESTONES = [1000, 2500, 5000, 7500, 9999];
// 도둑: 가끔 지나간다. warn 동안은 발소리만, pass 동안 만지면 콤보가 사라진다
export const THIEF = { firstMs: 30000, gapMinMs: 40000, gapMaxMs: 65000, warnMs: 2000, passMs: 4000 };
// 나갈 방법 찾기: 뒤질 수 있는 곳과 찾는 물건 (공책 순서: X키캡, 왁스, 왁뿌볼)
export const SPOTS = ['bigbox', 'smallbox', 'shelftop', 'shelflow', 'drawer', 'bucket', 'blanket'];
export const ITEMS = ['xkey', 'wax', 'ball'];

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const int = (v, lo, hi, d) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : d);
const sceneIndex = (id) => SCENES.indexOf(id);

export function newSave() {
  return {
    v: 1,
    scene: 'flyer',
    count: 0, // 센 숫자 (말랑 힘과 콤보가 곱해진 수)
    carry: 0, // 소수점 아래 남은 것 (다음 만지기에 더한다)
    touches: 0, // 진짜로 만진 횟수
    playMs: 0, // 갇혀 있던 시간 (문이 닫힌 뒤부터, 화면을 보고 있을 때만)
    escaped: false,
    escapedMs: null,
    escapedTouches: null,
    found: { xkey: false, wax: false, ball: false },
    searched: [],
    toy: 'mallang',
    pick: 'banjjak',
    toys: { wax: 0, waxDone: 0, ball: 0, ballDone: 0 },
    sound: true,
  };
}

// 지금 가진 말랑이: 첫 말랑이는 어두운 창고에서 집은 뒤부터, 나머지는 센 숫자로 정해진다
export function ownedMallangs(s) {
  if (sceneIndex(s.scene) < sceneIndex('feel')) return [];
  return MALLANGS.filter((m) => m.at <= s.count);
}
export function power(s) {
  const n = ownedMallangs(s).length;
  return 1 + POWER_STEP * Math.max(0, n - 1);
}
export function comboMult(heat) {
  let m = 1;
  for (const t of COMBO_TIERS) if (heat >= t.at) m = t.mult;
  return m;
}
export function comboLevel(heat) {
  let k = 0;
  COMBO_TIERS.forEach((t, i) => { if (heat >= t.at) k = i; });
  return k;
}

// ----- 만지기 한 판(장면 6)이 돌아가는 동안만 쓰는 값 (저장하지 않음) -----
export function newRun(rnd = Math.random) {
  return { clock: 0, heat: 0, lastTouch: -1e9, calmUntil: 0, thiefAt: THIEF.firstMs + rnd() * 15000, thiefTouched: false };
}
export function thiefPhase(rt) {
  const d = rt.clock - rt.thiefAt;
  if (d < 0) return 'none';
  if (d < THIEF.warnMs) return 'warn';
  if (d < THIEF.warnMs + THIEF.passMs) return 'pass';
  return 'gone';
}
// 시간 흐르기: 콤보가 천천히 내려가고, 도둑이 오고 간다. 일어난 일을 돌려준다.
export function tick(rt, dtMs, rnd = Math.random, opts = {}) {
  const ev = {};
  const dt = Math.max(0, Math.min(dtMs, 250));
  const before = thiefPhase(rt);
  rt.clock += dt;
  if (opts.noThief && before === 'none') rt.thiefAt = Math.max(rt.thiefAt, rt.clock + 1000);
  const phase = thiefPhase(rt);
  if (before === 'none' && phase !== 'none') ev.thiefComing = true;
  if (before !== 'pass' && phase === 'pass') ev.thiefPassing = true;
  if (phase === 'gone') {
    ev.thiefLeft = true;
    ev.quiet = !rt.thiefTouched;
    rt.thiefTouched = false;
    rt.thiefAt = rt.clock + THIEF.gapMinMs + rnd() * (THIEF.gapMaxMs - THIEF.gapMinMs);
    // 도둑이 간 뒤 다시 만지기 시작할 틈을 준다
    rt.calmUntil = rt.clock + 2000;
  }
  // 도둑이 지나가는 동안 가만히 있으면 콤보가 그대로 남는다
  const p = thiefPhase(rt);
  if (p === 'none' && rt.clock > rt.calmUntil && rt.clock - rt.lastTouch > COMBO_IDLE_MS) rt.heat = Math.max(0, rt.heat - (COMBO_DECAY_PER_S * dt) / 1000);
  return ev;
}

// 한 번 만지기. 센 숫자는 절대 줄지 않는다.
// opts.fixedGain: 개발용 빨리 보기 (한 번에 그 수만큼)
export function touch(s, rt, toy, opts = {}) {
  const r = { counted: false, add: 0, bonus: 0, broke: null, unlocked: [], lines: [], done: false, blocked: false, ignored: false };
  if (!TOYS.includes(toy) || s.scene !== 'touch') { r.ignored = true; return r; }
  if (rt.clock - rt.lastTouch < MIN_GAP_MS) { r.ignored = true; return r; }
  rt.lastTouch = rt.clock;
  if (thiefPhase(rt) === 'pass') {
    // 도둑이 지나갈 때 만지면 콤보만 사라진다 (센 숫자는 그대로)
    r.blocked = true;
    r.lostCombo = rt.heat > 0;
    rt.heat = 0;
    rt.thiefTouched = true;
    return r;
  }
  rt.heat = Math.min(COMBO_MAX, rt.heat + 1);
  s.touches += 1;
  const t = s.toys;
  if (toy === 'wax') {
    t.wax += 1;
    if (t.wax >= WAX_HITS) { t.wax = 0; t.waxDone += 1; r.broke = 'wax'; r.bonus = WAX_BONUS; }
  } else if (toy === 'ball') {
    t.ball += 1;
    if (t.ball >= BALL_HITS) { t.ball = 0; t.ballDone += 1; r.broke = 'ball'; r.bonus = BALL_BONUS; }
  }
  const before = s.count;
  let add;
  if (opts.fixedGain) add = opts.fixedGain;
  else {
    const raw = power(s) * (comboMult(rt.heat) + r.bonus) + s.carry;
    add = Math.floor(raw);
    s.carry = Math.min(0.999, raw - add);
  }
  let next = before + add;
  if (!s.escaped) {
    // 9999 에서 한 번 멈춘다: 마지막 한 번은 꼭 직접 만져서 10000 을 만든다
    if (before < 9999 && next >= 9999) next = 9999;
    else if (before >= 9999) next = GOAL;
  }
  s.count = next;
  r.add = next - before;
  r.counted = true;
  r.unlocked = MALLANGS.filter((m) => m.at > before && m.at <= next);
  r.lines = MILESTONES.filter((m) => m > before && m <= next && !s.escaped);
  if (!s.escaped && next >= GOAL) r.done = true;
  return r;
}

// 10000 에 닿으면 문이 열린다
export function escape(s) {
  if (s.escaped) return;
  s.escaped = true;
  s.escapedMs = s.playMs;
  s.escapedTouches = s.touches;
  s.count = Math.max(s.count, GOAL);
  s.scene = 'end';
}
// 갇혀 있던 시간 더하기 (문이 닫힌 뒤, 나가기 전까지만)
export function addPlayTime(s, dtMs) {
  if (s.escaped) return;
  const i = sceneIndex(s.scene);
  if (i < sceneIndex('feel') || i > sceneIndex('touch')) return;
  s.playMs = Math.min(360000000, s.playMs + Math.max(0, Math.min(dtMs, 1000)));
}
export function formatTime(ms) {
  const sec = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = sec % 60;
  if (h > 0) return `${h}시간 ${m}분 ${x}초`;
  if (m > 0) return `${m}분 ${x}초`;
  return `${x}초`;
}
// 창고 시계: 11시 59분에서 멈춰 있다가, 센 숫자만큼 초침이 돌고 10000 이면 12시
export function clockAt(count) {
  if (count >= GOAL) return { h: 12, m: 0, s: 0 };
  return { h: 11, m: 59, s: Math.min(59, Math.floor((count / GOAL) * 60)) };
}

// ----- 나갈 방법 찾기 -----
// 남은 물건 수 / 남은 곳 수 의 확률로 물건이 나온다. 다 뒤지면 셋 다 꼭 나온다.
export function searchSpot(s, id, rnd = Math.random) {
  if (id === 'door') return { door: true };
  if (!SPOTS.includes(id)) return { ignored: true };
  if (s.searched.includes(id)) return { already: true };
  const left = ITEMS.filter((k) => !s.found[k]);
  const spotsLeft = SPOTS.filter((k) => !s.searched.includes(k)).length;
  s.searched.push(id);
  if (!left.length) return { item: null };
  const item = rnd() < left.length / spotsLeft ? left[0] : null;
  if (item) s.found[item] = true;
  return { item, all: ITEMS.every((k) => s.found[k]) };
}
export const allFound = (s) => ITEMS.every((k) => s.found[k]);

// ----- 저장 불러오기와 고장 난 저장 고치기 -----
export function fixSave(raw) {
  const d = newSave();
  if (!isObj(raw)) return d;
  const s = { ...d };
  s.scene = SCENES.includes(raw.scene) ? raw.scene : 'flyer';
  s.escaped = raw.escaped === true;
  s.count = int(raw.count, 0, s.escaped ? 1e12 : GOAL, 0);
  s.carry = Number.isFinite(raw.carry) && raw.carry >= 0 && raw.carry < 1 ? raw.carry : 0;
  s.touches = int(raw.touches, 0, 1e12, 0);
  s.playMs = int(raw.playMs, 0, 360000000, 0);
  s.escapedMs = s.escaped ? int(raw.escapedMs, 0, 360000000, s.playMs) : null;
  s.escapedTouches = s.escaped ? int(raw.escapedTouches, 0, 1e12, s.touches) : null;
  s.sound = raw.sound !== false;
  s.toy = TOYS.includes(raw.toy) ? raw.toy : 'mallang';
  const rt = isObj(raw.toys) ? raw.toys : {};
  s.toys = { wax: int(rt.wax, 0, WAX_HITS - 1, 0), waxDone: int(rt.waxDone, 0, 1e9, 0), ball: int(rt.ball, 0, BALL_HITS - 1, 0), ballDone: int(rt.ballDone, 0, 1e9, 0) };
  const rf = isObj(raw.found) ? raw.found : {};
  s.found = { xkey: rf.xkey === true, wax: rf.wax === true, ball: rf.ball === true };
  s.searched = Array.isArray(raw.searched) ? [...new Set(raw.searched.filter((k) => SPOTS.includes(k)))] : [];
  // 앞 장면으로 되돌아간 것처럼 보이는 저장: 장면 순서와 숫자를 맞춘다
  const i = sceneIndex(s.scene);
  if (i > sceneIndex('search')) { s.found = { xkey: true, wax: true, ball: true }; }
  if (i < sceneIndex('touch') && !s.escaped) { s.count = 0; s.carry = 0; }
  if (i < sceneIndex('feel')) s.playMs = 0;
  // 10000 에 닿았는데 아직 안 나간 저장은 엔딩으로
  if (!s.escaped && s.count >= GOAL) { s.scene = 'touch'; escape(s); }
  if (s.escaped && s.scene !== 'end' && s.scene !== 'touch') s.scene = 'end';
  if (s.escaped && s.count < GOAL) s.count = GOAL;
  s.touches = Math.max(s.touches, 0);
  const owned = ownedMallangs(s).map((m) => m.id);
  s.pick = MALLANG_IDS.has(raw.pick) && owned.includes(raw.pick) ? raw.pick : 'banjjak';
  return s;
}
export function loadSave(text) {
  if (typeof text !== 'string' || !text) return newSave();
  try { return fixSave(JSON.parse(text)); } catch { return newSave(); }
}
