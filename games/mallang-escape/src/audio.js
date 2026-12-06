// 소리: 효과음을 모두 Web Audio 로 직접 만든다 (소리 파일 없음)
let ctx = null, master = null, on = true, noiseBuf = null;

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = on ? 0.8 : 0;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export function setSound(v) { on = !!v; if (master) master.gain.value = on ? 0.8 : 0; }

function tone(type, f0, f1, t0, dur, vol, attack = 0.004) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.03);
}
function noise(t0, dur, vol, f0 = 2000, f1 = f0, q = 1, type = 'bandpass') {
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t0); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
}
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const seq = (notes, type, gap, dur, vol) => (t) => notes.forEach((n, i) => n && tone(type, hz(n), hz(n), t + i * gap, dur, vol));
const rand = (a, b) => a + Math.random() * (b - a);

const SFX = {
  ui: (t) => tone('sine', 660, 880, t, 0.07, 0.12),
  // 말랑이: 꾹 누르면 뿌직, 떼면 뽁, 많이 늘였다 놓으면 띠요옹
  squish: (t) => { const p = rand(0.9, 1.15); noise(t, 0.13, 0.35, 700 * p, 180 * p, 2.5); tone('sine', 240 * p, 130 * p, t, 0.12, 0.2, 0.01); },
  pop: (t) => { const p = rand(0.9, 1.15); tone('sine', 320 * p, 720 * p, t, 0.1, 0.22); tone('triangle', 640 * p, 1100 * p, t + 0.02, 0.06, 0.05); },
  boing: (t, k = 1) => { const f = 180 + 120 * k; const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.2, t + 0.35); lfo.frequency.value = 16; lg.gain.value = f * 0.12; lfo.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); o.connect(g); g.connect(master); o.start(t); lfo.start(t); o.stop(t + 0.42); lfo.stop(t + 0.42); },
  // X키캡: 딸깍 (누를 때), 딱 (올라올 때)
  keyDown: (t) => { noise(t, 0.018, 0.7, 4200, 4200, 0.9, 'highpass'); tone('square', 2100, 1500, t, 0.018, 0.05); tone('sine', 190, 120, t + 0.004, 0.05, 0.18); },
  keyUp: (t) => { noise(t, 0.012, 0.35, 5200, 5200, 0.9, 'highpass'); tone('square', 2600, 2200, t, 0.01, 0.03); },
  // 왁스: 바삭바삭 금 가는 소리
  crack: (t) => { const n = 4 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) noise(t + i * rand(0.008, 0.02), rand(0.008, 0.02), rand(0.4, 0.8), rand(2500, 6000), 2500, 1.2, 'highpass'); tone('triangle', rand(1400, 2000), 900, t, 0.03, 0.06); },
  shatter: (t) => { for (let i = 0; i < 14; i++) noise(t + i * rand(0.01, 0.025), rand(0.01, 0.04), rand(0.4, 0.9), rand(2000, 7000), 2000, 1, 'highpass'); [96, 100, 103, 108].forEach((n, i) => tone('sine', hz(n), hz(n), t + 0.05 + i * 0.04, 0.25, 0.05)); },
  // 왁뿌볼: 겉 왁스가 바스락 부서지고 가루가 사르르
  crumble: (t) => { noise(t, 0.14, 0.55, 1600, 500, 1.5); for (let i = 0; i < 3; i++) noise(t + rand(0, 0.05), 0.015, 0.5, rand(3000, 5000), 3000, 1, 'highpass'); noise(t + 0.04, 0.3, 0.12, 7000, 7000, 0.7, 'highpass'); tone('sine', 300, 170, t, 0.09, 0.12); },
  ballDone: (t) => { tone('sine', 260, 520, t, 0.14, 0.2); tone('sine', 390, 780, t + 0.1, 0.14, 0.18); seq([84, 88, 91, 96], 'triangle', 0.06, 0.2, 0.1)(t + 0.2); },
  bonus: seq([79, 84, 88, 91], 'triangle', 0.05, 0.16, 0.13),
  unlock: seq([84, 88, 91, 96, 91, 96], 'sine', 0.06, 0.22, 0.14),
  line: seq([79, 86], 'sine', 0.08, 0.14, 0.12),
  combo: (t, k = 1) => seq([72 + k * 4, 79 + k * 4], 'square', 0.05, 0.08, 0.05)(t),
  // 이야기 장면
  run: (t) => { for (let i = 0; i < 6; i++) noise(t + i * 0.08, 0.04, 0.3, 600, 300, 2); },
  arrive: seq([72, 76, 79, 84], 'triangle', 0.07, 0.2, 0.14),
  flash: (t) => { noise(t, 0.02, 0.5, 3000, 3000, 2, 'highpass'); tone('sine', 900, 900, t, 0.03, 0.05); },
  glint: seq([96, 103], 'sine', 0.07, 0.25, 0.07),
  pick: seq([84, 91], 'sine', 0.06, 0.12, 0.14),
  alarm: (t, dur = 2.4) => { for (let k = 0; k < dur / 0.055; k++) { const tt = t + k * 0.055; tone('triangle', 1650, 1640, tt, 0.05, 0.11, 0.002); tone('square', 2480, 2470, tt, 0.04, 0.025, 0.002); } },
  slam: (t) => { tone('sine', 110, 38, t, 0.45, 0.6, 0.003); noise(t, 0.3, 0.8, 400, 80, 0.8, 'lowpass'); noise(t + 0.02, 0.08, 0.4, 2500, 800, 1); },
  feelUp: seq([72, 76, 79], 'sine', 0.09, 0.2, 0.1),
  feelDown: seq([67, 63, 60], 'triangle', 0.12, 0.25, 0.08),
  rummage: (t) => { for (let i = 0; i < 5; i++) noise(t + i * 0.05, 0.06, 0.25, rand(800, 2000), 500, 1.5); tone('sine', 160, 110, t, 0.1, 0.12); },
  found: seq([79, 84, 88, 91, 96], 'triangle', 0.07, 0.25, 0.15),
  dud: (t) => { tone('sawtooth', 220, 110, t, 0.35, 0.06); tone('sine', 196, 98, t, 0.35, 0.12); },
  locked: (t) => { noise(t, 0.06, 0.6, 900, 600, 2); noise(t + 0.12, 0.06, 0.6, 900, 600, 2); tone('square', 140, 120, t, 0.2, 0.05); },
  quest: seq([72, 76, 79, 84, 0, 79, 84], 'square', 0.09, 0.18, 0.07),
  // 도둑
  step: (t) => { noise(t, 0.09, 0.55, 250, 120, 1.5, 'lowpass'); tone('sine', 80, 55, t, 0.1, 0.25); },
  oops: (t) => { tone('square', 520, 260, t, 0.2, 0.06); tone('sine', 300, 150, t, 0.25, 0.15); },
  phew: seq([76, 72, 79], 'sine', 0.1, 0.22, 0.1),
  // 엔딩
  ding: (t) => { [0, 0.9].forEach((d) => { tone('sine', 523, 523, t + d, 1.6, 0.25, 0.005); tone('sine', 1046, 1046, t + d, 1.0, 0.08, 0.005); tone('sine', 1569, 1569, t + d, 0.6, 0.04, 0.005); }); },
  door: (t) => { noise(t, 0.8, 0.25, 300, 900, 3); tone('sawtooth', 90, 140, t, 0.8, 0.03, 0.1); },
  cheer: seq([72, 76, 79, 84, 79, 84, 88, 91, 96], 'triangle', 0.1, 0.3, 0.14),
};

export function sfx(name, arg) {
  if (!ctx || !on || !SFX[name]) return;
  if (ctx.state === 'suspended') ctx.resume();
  SFX[name](ctx.currentTime + 0.005, arg);
}
