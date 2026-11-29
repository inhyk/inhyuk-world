// 빙글이: 비 오는 날의 결투, 브라우저 연결부 (입력, 고정 간격 루프, 저장, 소리, 화면 맞춤)
import * as C from './core.mjs';
import * as R from './render.mjs';
import { Sound } from './audio.mjs';
import { ATTACKS } from './lines.mjs';

const SAVE_KEY = 'binggeul-rainy-duel';
const canvas = document.querySelector('#game'), ctx = canvas.getContext('2d');
const statusText = document.querySelector('#message'), pauseButton = document.querySelector('#pause'), soundButton = document.querySelector('#sound');
const stickEl = document.querySelector('#stick'), knob = stickEl.querySelector('.knob');
const params = new URLSearchParams(location.search);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
R.setReducedMotion(motion.matches); motion.addEventListener?.('change', event => R.setReducedMotion(event.matches));

function load() { try { return C.loadMeta(localStorage.getItem(SAVE_KEY)); } catch { return C.createMeta(); } }
function save() { try { localStorage.setItem(SAVE_KEY, C.saveText(g.meta)); } catch { /* 저장 공간을 못 쓰면 기록 없이 한다 */ } }
const g = C.createGame(load(), Number(params.get('seed')) || (Date.now() % 2147483647) || 1);
if (params.get('debug')) C.debugJump(g, params.get('debug'));
const sound = new Sound();

// ---------- 화면 맞춤: 기기 픽셀에 맞춰 그려서 선명하게 ----------
function fit() {
  const css = canvas.getBoundingClientRect().width || C.W;
  const size = Math.max(240, Math.round(css * Math.min(3, devicePixelRatio || 1)));
  if (canvas.width !== size) { canvas.width = size; canvas.height = size; }
}
new ResizeObserver(fit).observe(canvas); addEventListener('resize', fit);

// ---------- 소리 (처음엔 꺼져 있다) ----------
function showSound() { soundButton.textContent = sound.enabled ? '소리 끄기' : '소리 켜기'; soundButton.setAttribute('aria-pressed', String(sound.enabled)); soundButton.classList.toggle('on', sound.enabled); }
async function toggleSound() { if (sound.enabled) sound.disable(); else await sound.enable(); showSound(); }
soundButton.addEventListener('click', () => { toggleSound(); canvas.focus({ preventScroll: true }); });

// ---------- 입력 ----------
const DIRECTION = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
const CONFIRM = ['KeyZ', 'Enter', 'Space'], CANCEL = ['KeyX'], SLOW = ['ShiftLeft', 'ShiftRight'];
const MENUS = ['title', 'turn', 'sub', 'gameover'];
const held = new Map();          // 누르고 있는 키: 출처 → 키 이름
const stick = { x: 0, y: 0, dir: null, id: null };
function heldState() {
  const codes = [...held.values()], on = name => codes.some(code => DIRECTION[code] === name);
  return { left: on('left'), right: on('right'), up: on('up'), down: on('down'), slow: codes.some(code => SLOW.includes(code)), ax: stick.x, ay: stick.y };
}
function keyDown(code, repeat = false, source = 'key:' + code) {
  held.set(source, code);
  if (code === 'Escape' || code === 'KeyP') { if (!repeat) togglePause(); return; }
  if (code === 'KeyM') { if (!repeat) { toggleSound(); } return; }
  if (g.paused) { if (!repeat && CONFIRM.includes(code)) togglePause(); return; }
  if (DIRECTION[code]) { if (!repeat || MENUS.includes(g.mode)) C.press(g, DIRECTION[code]); return; }
  if (repeat) return;
  if (CONFIRM.includes(code)) C.press(g, 'confirm');
  else if (CANCEL.includes(code)) C.press(g, 'cancel');
}
const keyUp = source => held.delete(source);
const OURS = [...Object.keys(DIRECTION), ...CONFIRM, ...CANCEL, ...SLOW, 'Escape', 'KeyP', 'KeyM'];
addEventListener('keydown', event => {
  if (!OURS.includes(event.code)) return;
  if ((event.code === 'Enter' || event.code === 'Space') && event.target instanceof HTMLElement && event.target.closest('button, a')) return;
  event.preventDefault(); keyDown(event.code, event.repeat);
});
addEventListener('keyup', event => keyUp('key:' + event.code));
for (const button of document.querySelectorAll('[data-key]')) {
  const code = button.dataset.key;
  button.addEventListener('pointerdown', event => { event.preventDefault(); try { button.setPointerCapture(event.pointerId); } catch { /* 합성 입력 */ } button.classList.add('pressed'); keyDown(code, false, 'pointer:' + event.pointerId); });
  const up = event => { keyUp('pointer:' + event.pointerId); button.classList.remove('pressed'); };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, up);
}
// 가상 조이스틱: 끌면 그 방향으로. 메뉴에서는 한 번 기울일 때 한 번 옮긴다.
function stickMove(event) {
  const r = stickEl.getBoundingClientRect(), max = r.width * .34;
  let dx = event.clientX - (r.left + r.width / 2), dy = event.clientY - (r.top + r.height / 2);
  const len = Math.hypot(dx, dy);
  if (len > max) { dx *= max / len; dy *= max / len; }
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  const m = Math.min(1, len / max);
  stick.x = m < .16 ? 0 : dx / max; stick.y = m < .16 ? 0 : dy / max;
  const dir = m < .55 ? null : Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
  if (dir && dir !== stick.dir && MENUS.includes(g.mode) && !g.paused) C.press(g, dir);
  stick.dir = dir;
}
function stickReset() { stick.x = stick.y = 0; stick.dir = null; stick.id = null; knob.style.transform = ''; stickEl.classList.remove('active'); }
stickEl.addEventListener('pointerdown', event => { event.preventDefault(); stick.id = event.pointerId; try { stickEl.setPointerCapture(event.pointerId); } catch { /* 합성 입력 */ } stickEl.classList.add('active'); stickMove(event); });
stickEl.addEventListener('pointermove', event => { if (event.pointerId === stick.id) stickMove(event); });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) stickEl.addEventListener(type, event => { if (event.pointerId === stick.id) stickReset(); });
// 화면 누르기: 카드, 목록, 버튼은 그 자리를 고른다. 이야기와 물총은 아무 데나 누르면 된다.
canvas.addEventListener('pointerdown', event => {
  canvas.focus({ preventScroll: true });
  if (g.paused) { togglePause(); return; }
  const r = canvas.getBoundingClientRect();
  C.tap(g, (event.clientX - r.left) * C.W / r.width, (event.clientY - r.top) * C.H / r.height);
});
function canPause() { return !['title', 'ending', 'gameover'].includes(g.mode); }
function togglePause() {
  if (!g.paused && !canPause()) return;
  g.paused = !g.paused; held.clear(); stickReset(); sound.pause(g.paused);
}
pauseButton.addEventListener('click', () => { togglePause(); canvas.focus({ preventScroll: true }); });
addEventListener('blur', () => { held.clear(); stickReset(); if (!g.paused && canPause()) togglePause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && !g.paused && canPause()) togglePause(); });

// ---------- 화면 밖 안내 글 ----------
const TIPS = {
  spin: '가운데 빙글이에게서 빗방울이 퍼져요. 빈틈으로 피해요.',
  fan: '점선 방향으로 빗방울이 날아와요. 벽에 한 번 튕겨요.',
  bigdrop: '그림자가 커지는 곳에 왕방울이 떨어져요.',
  ringgap: '초록 틈으로 물결 고리를 빠져나가요.',
  stomp: '초록 부채 쪽에 있으면 충격파가 비켜 가요.',
  boomerang: '점선 고리를 따라 우산이 갔다가 돌아와요.',
  dash: '빨간 길로 팽이가 돌진해요. 옆으로 비켜요!',
  whirl: '소용돌이가 끌어당겨요. 가운데 점과 빨간 길을 피해요.',
  spokes: '빗줄기 바퀴 사이에 있으면서 같이 돌아요.',
  thunder: '노랗게 깜빡이는 곳에 번개가 떨어져요.',
  monsoon: '마지막 공격! 끝에 초록 빗방울 선물이 있어요.',
};
function hint() {
  if (g.paused) return '잠깐 쉬는 중이에요. Z 나 Esc 를 누르면 계속해요.';
  switch (g.mode) {
    case 'title': return '← → 로 난이도를 고르고 Z 로 시작해요. M 을 누르면 소리가 켜져요.';
    case 'talk': return 'Z 다음 말, X 한 번에 보기';
    case 'dodge': return `${ATTACKS[g.attack.name].name}: ${TIPS[g.attack.name]} (Shift 천천히)`;
    case 'turn': return '← → 로 카드를 고르고 Z. 카드를 직접 눌러도 돼요.';
    case 'sub': return '↑ ↓ 고르기, Z 하기, X 돌아가기';
    case 'aim': return '줄어드는 원이 흰 테두리에 딱 겹칠 때 Z! 화면을 눌러도 돼요.';
    case 'cine': return 'Z 로 넘길 수 있어요.';
    case 'sink': return '꼬르륵...';
    case 'gameover': return '← → 고르고 Z. 몇 번이든 다시 할 수 있어요.';
    case 'ending': return 'Z 를 누르면 처음 화면으로 가요.';
    default: return '...';
  }
}
let shown = '';
function sync() {
  const text = hint();
  if (text !== shown) statusText.textContent = shown = text;
  pauseButton.disabled = !g.paused && !canPause();
  pauseButton.textContent = g.paused ? '계속하기' : '잠깐 쉬기';
}
function drain() {
  for (const event of g.events.splice(0)) {
    R.event(event, g);
    switch (event.type) {
      case 'sfx': sound.sfx(event.name); break;
      case 'music': sound.music(event.name); break;
      case 'rain': sound.rain(event.on); break;
      case 'save': save(); break;
      case 'land': case 'splash': case 'stomp': sound.sfx('splash'); break;
      case 'zap': sound.sfx('thunder'); break;
      case 'bonk': sound.sfx('bonk'); break;
      default:
    }
  }
}
function paint(alpha) { const scale = canvas.width / C.W; ctx.setTransform(scale, 0, 0, scale, 0, 0); R.draw(ctx, g, alpha); }

// ---------- 루프: 1/60초 고정 간격으로 계산하고, 그 사이는 보간해서 그린다 ----------
let last = performance.now(), acc = 0;
function frame(nowMs) {
  const dt = Math.min(.1, (nowMs - last) / 1000); last = nowMs;
  if (!g.paused) {
    acc += dt;
    let steps = 0;
    while (acc >= C.STEP && steps < 8) { C.tick(g, C.STEP, heldState()); acc -= C.STEP; steps++; drain(); }
    if (steps >= 8) acc = 0;
  }
  drain(); sync(); paint(acc / C.STEP);
  requestAnimationFrame(frame);
}

// ---------- 자동화용 ----------
window.render_game_to_text = () => JSON.stringify({ ...C.summarize(g), paused: g.paused, sound: sound.enabled, coordinates: '720x720, 원점 왼쪽 위, x 오른쪽, y 아래' });
window.advanceTime = milliseconds => { for (let left = milliseconds / 1000; left > 1e-9; left -= C.STEP) { C.tick(g, C.STEP, heldState()); drain(); } sync(); paint(1); };
window.__binggeul = { g, C, R, sound };

fit(); showSound(); drain(); sync(); paint(1);
requestAnimationFrame(frame);
canvas.focus({ preventScroll: true });
