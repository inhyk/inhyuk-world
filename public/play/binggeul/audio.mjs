// 빙글이: 비 오는 날의 결투, 소리 (Web Audio 실시간 합성. 곡은 전부 이 게임을 위해 새로 지었다)
// 1막: 통통 튀는 3/4 왈츠 (F 장조). 2막: 같은 곡을 빠르게, 북과 베이스를 더해서. 결말: 느린 오르골 곡 (Bb 장조).
const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const midi = name => { const m = /^([A-G][b#]?)(\d)$/.exec(name); return 12 * (Number(m[2]) + 1) + NOTE[m[1]]; };
const freq = n => 440 * 2 ** ((n - 69) / 12);
// "C5:1 A4:1 -:1" 처럼 적은 가락을 [음, 박] 목록으로
const tune = text => text.trim().split(/\s+/).filter(t => t !== '|').map(t => { const [n, b] = t.split(':'); return [n === '-' ? null : midi(n), Number(b)]; });

const WALTZ = {
  chords: ['F', 'F', 'Bb', 'C', 'F', 'Dm', 'G7', 'C7', 'Bb', 'C', 'Am', 'Dm', 'Gm', 'C', 'F', 'F'],
  melody: tune(`
    C5:1 A4:1 C5:1 | F5:2 E5:1 | D5:1 Bb4:1 D5:1 | C5:1.5 Bb4:.5 A4:1 |
    A4:1 C5:1 F5:1 | D5:2 A4:1 | B4:1 D5:1 G5:1 | E5:2 -:1 |
    F5:1 D5:1 Bb4:1 | G5:1 E5:1 C5:1 | A5:1 E5:1 C5:1 | F5:1.5 E5:.5 D5:1 |
    D5:1 Bb4:1 G4:1 | C5:1 E5:1 G5:1 | F5:2 C5:1 | F5:2 -:1`),
};
const LULLABY = {
  chords: ['Bb', 'Eb', 'Bb', 'F', 'Gm', 'Eb', 'F', 'Bb'],
  melody: tune(`
    F5:2 D5:1 | G5:2 Eb5:1 | F5:1 D5:1 Bb4:1 | C5:3 |
    D5:2 Bb4:1 | C5:1 Eb5:1 G5:1 | F5:2 A4:1 | Bb4:3`),
};
const VOICING = {
  F: [53, 57, 60], Bb: [53, 58, 62], C: [52, 55, 60], Dm: [53, 57, 62], G7: [53, 55, 59], C7: [52, 58, 60], Am: [52, 57, 60], Gm: [55, 58, 62], Eb: [51, 55, 58],
};
const ROOT = { F: 41, Bb: 46, C: 48, Dm: 50, G7: 43, C7: 48, Am: 45, Gm: 43, Eb: 39 };

// 곡 하나를 [박, 길이, 음, 악기, 세기] 사건 목록으로 만든다
function build(song, { bpm, lead, keys, drums = false, busy = false, up = 0, soft = 1 }) {
  const events = [];
  song.chords.forEach((name, bar) => {
    const b0 = bar * 3, chord = VOICING[name], root = ROOT[name];
    events.push([b0, 1, root, 'bass', .55 * soft]);
    if (busy) { events.push([b0 + 1, .5, root + 7, 'bass', .32 * soft], [b0 + 2, .5, root + 12, 'bass', .32 * soft], [b0 + 2.5, .5, root + 7, 'bass', .25 * soft]); }
    for (const beat of [1, 2]) for (const n of chord) events.push([b0 + beat, .7, n + 12, keys, .16 * soft]);
    if (drums) {
      events.push([b0, .2, 0, 'kick', .8]);
      for (const beat of [1, 2]) events.push([b0 + beat, .1, 0, 'snare', .28]);
      for (let h = 0; h < 6; h++) events.push([b0 + h * .5, .05, 0, 'hat', h % 2 ? .16 : .09]);
    } else events.push([b0 + 1, .1, 0, 'shaker', .08 * soft], [b0 + 2, .1, 0, 'shaker', .08 * soft]);
  });
  let beat = 0;
  for (const [n, len] of song.melody) { if (n != null) events.push([beat, len * .92, n + up, lead, .34 * soft]); beat += len; }
  events.sort((a, b) => a[0] - b[0]);
  return { events, beats: song.chords.length * 3, bpm };
}
const TRACKS = {
  title: build(WALTZ, { bpm: 112, lead: 'bell', keys: 'pluck', soft: .8 }),
  act1: build(WALTZ, { bpm: 138, lead: 'pluck', keys: 'pluck' }),
  act2: build(WALTZ, { bpm: 178, lead: 'lead', keys: 'pluck', drums: true, busy: true }),
  win: build(LULLABY, { bpm: 104, lead: 'bell', keys: 'pluck', up: 0 }),
  friend: build(LULLABY, { bpm: 86, lead: 'bell', keys: 'bell', up: 12, soft: .85 }),
};

export class Sound {
  constructor() { this.ctx = null; this.enabled = false; this.track = null; this.wantTrack = 'title'; this.rainOn = true; this.paused = false; this.lastSfx = {}; }
  async enable() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        const ctx = this.ctx = new AC();
        this.master = ctx.createGain(); this.master.gain.value = .7;
        const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
        this.master.connect(comp); comp.connect(ctx.destination);
        this.musicBus = ctx.createGain(); this.musicBus.gain.value = .3; this.musicBus.connect(this.master);
        this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = .55; this.sfxBus.connect(this.master);
        this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const data = this.noise.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.startRain();
      }
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      this.enabled = true;
      this.master.gain.setTargetAtTime(.7, this.ctx.currentTime, .05);
      if (!this.timer) this.timer = setInterval(() => this.schedule(), 40);
      this.music(this.wantTrack, true);
      return true;
    } catch { return false; }
  }
  disable() {
    this.enabled = false;
    if (this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, .05);
    clearInterval(this.timer); this.timer = null; this.track = null;
  }
  pause(on) { this.paused = on; if (this.ctx && this.enabled) this.master.gain.setTargetAtTime(on ? .15 : .7, this.ctx.currentTime, .08); }
  // 빗소리: 잡음을 두 갈래로 걸러 계속 튼다
  startRain() {
    const ctx = this.ctx, src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 1400; band.Q.value = .6;
    const hiss = ctx.createBiquadFilter(); hiss.type = 'highpass'; hiss.frequency.value = 6000;
    this.rainGain = ctx.createGain(); this.rainGain.gain.value = this.rainOn ? .05 : 0;
    const hissGain = ctx.createGain(); hissGain.gain.value = .35;
    src.connect(band); band.connect(this.rainGain); src.connect(hiss); hiss.connect(hissGain); hissGain.connect(this.rainGain);
    this.rainGain.connect(this.master); src.start();
  }
  rain(on) { this.rainOn = on; if (this.ctx) this.rainGain.gain.setTargetAtTime(on ? .05 : 0, this.ctx.currentTime, .8); }
  music(name, force = false) {
    this.wantTrack = name;
    if (!this.enabled || !this.ctx) return;
    if (!force && this.track?.name === name) return;
    if (this.track) { const old = this.track.bus; old.gain.setTargetAtTime(0, this.ctx.currentTime, .12); setTimeout(() => old.disconnect(), 900); }
    if (!name || !TRACKS[name]) { this.track = null; return; }
    const bus = this.ctx.createGain(); bus.gain.value = 0; bus.connect(this.musicBus); bus.gain.setTargetAtTime(1, this.ctx.currentTime, .1);
    this.track = { name, data: TRACKS[name], bus, index: 0, start: this.ctx.currentTime + .08 };
  }
  schedule() {
    const T = this.track;
    if (!T || !this.enabled || this.paused) { if (T && this.paused) T.start += .04; return; }
    const ctx = this.ctx, beat = 60 / T.data.bpm, ahead = ctx.currentTime + .2;
    for (let guard = 0; guard < 200; guard++) {
      const ev = T.data.events[T.index], at = T.start + ev[0] * beat;
      if (at > ahead) break;
      if (at > ctx.currentTime - .05) this.play(ev[3], ev[2], at, ev[1] * beat, ev[4], T.bus);
      T.index++;
      if (T.index >= T.data.events.length) { T.index = 0; T.start += T.data.beats * beat; }
    }
  }
  // 악기 한 음
  play(inst, n, at, dur, vol, out) {
    const ctx = this.ctx, g = ctx.createGain(); g.connect(out);
    const env = (attack, decay, peak = vol) => { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(.0008, at + attack + decay); };
    const osc = (type, f, gain = 1, detune = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune; let node = o; if (gain !== 1) { const gg = ctx.createGain(); gg.gain.value = gain; o.connect(gg); node = gg; } return { o, node }; };
    const noise = (type, f, q = 1) => { const s = ctx.createBufferSource(); s.buffer = this.noise; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; s.connect(fl); return { o: s, node: fl }; };
    const parts = [];
    switch (inst) {
      case 'pluck': env(.005, Math.max(.25, dur * .9)); parts.push(osc('triangle', freq(n)), osc('sine', freq(n) * 2, .25)); break;
      case 'bell': env(.004, Math.max(.6, dur * 1.4)); parts.push(osc('sine', freq(n)), osc('sine', freq(n) * 3.01, .18), osc('sine', freq(n) * 2, .3)); break;
      case 'lead': { env(.01, Math.max(.2, dur * .8)); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; lp.connect(g); const a = osc('square', freq(n), .35), b = osc('triangle', freq(n), 1, 6); a.node.connect(lp); b.node.connect(lp); a.o.start(at); b.o.start(at); a.o.stop(at + dur + .3); b.o.stop(at + dur + .3); return; }
      case 'bass': env(.008, Math.max(.3, dur * .9)); parts.push(osc('triangle', freq(n)), osc('sine', freq(n) / 2, .5)); break;
      case 'kick': { g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + .22); const o = ctx.createOscillator(); o.frequency.setValueAtTime(130, at); o.frequency.exponentialRampToValueAtTime(42, at + .14); o.connect(g); o.start(at); o.stop(at + .25); return; }
      case 'snare': env(.002, .12); parts.push(noise('bandpass', 1900, .8)); break;
      case 'hat': env(.001, .045); parts.push(noise('highpass', 7500)); break;
      case 'shaker': env(.004, .07); parts.push(noise('bandpass', 5200, 1.2)); break;
      default: return;
    }
    for (const p of parts) { p.node.connect(g); p.o.start(at); p.o.stop(at + dur + 1.6); }
  }
  // 효과음 (같은 소리가 한꺼번에 몰리면 하나만)
  sfx(name) {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime, gap = { spray: .09, graze: .05, tick: .03, heal: .06 }[name] ?? .035;
    if (t - (this.lastSfx[name] || 0) < gap) return;
    this.lastSfx[name] = t;
    const out = this.sfxBus;
    const tone = (type, f0, f1, dur, vol = .3, at = t) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
      o.frequency.setValueAtTime(f0, at); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, at + dur);
      g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + dur);
      o.connect(g); g.connect(out); o.start(at); o.stop(at + dur + .02);
    };
    const hiss = (type, f0, f1, dur, vol = .3, q = 1, at = t) => {
      const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = this.noise;
      fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, at); fl.frequency.exponentialRampToValueAtTime(f1, at + dur);
      g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + dur);
      s.connect(fl); fl.connect(g); g.connect(out); s.start(at, Math.random()); s.stop(at + dur + .02);
    };
    switch (name) {
      case 'tick': tone('triangle', 880, 990, .05, .12); break;
      case 'card': hiss('bandpass', 2500, 900, .12, .3, 1.5); tone('triangle', 660, 1320, .1, .14, t + .02); break;
      case 'back': tone('triangle', 700, 420, .1, .15); break;
      case 'nope': tone('square', 220, 180, .12, .08); tone('square', 180, 150, .14, .08, t + .12); break;
      case 'start': [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, .16, .18, t + i * .06)); break;
      case 'spray': tone('sine', 1400 + Math.random() * 500, 700, .08, .06); break;
      case 'fan': hiss('bandpass', 900, 3200, .25, .2, 1.2); break;
      case 'throw': hiss('bandpass', 600, 2400, .35, .18, 2); tone('triangle', 300, 600, .3, .06); break;
      case 'zoom': hiss('bandpass', 400, 2800, .3, .3, 1.4); tone('sawtooth', 120, 260, .3, .06); break;
      case 'whoosh': hiss('bandpass', 300, 3000, .6, .3, 1); break;
      case 'splash': hiss('lowpass', 2600, 300, .35, .4, .7); tone('sine', 420, 150, .18, .15); break;
      case 'bonk': tone('triangle', 260, 120, .14, .3); hiss('bandpass', 1200, 500, .1, .2, 1); break;
      case 'hit': tone('square', 330, 110, .2, .16); hiss('lowpass', 3000, 400, .25, .4, .8); break;
      case 'graze': tone('sine', 1760, 2350, .09, .12); tone('sine', 2637, 2637, .12, .07, t + .05); break;
      case 'heal': [784, 988, 1175, 1568].forEach((f, i) => tone('sine', f, f, .2, .13, t + i * .06)); break;
      case 'shield': tone('sine', 1200, 2400, .25, .15); hiss('highpass', 4000, 8000, .2, .12); break;
      case 'water': hiss('bandpass', 1800, 700, .22, .4, 1.3); tone('sine', 900, 400, .12, .12, t + .05); break;
      case 'squirt': hiss('bandpass', 1500, 2500, .15, .2, 2); break;
      case 'laugh': [0, 1, 2, 3].forEach(i => tone('triangle', 700 + (i % 2) * 140, 600 + (i % 2) * 140, .09, .14, t + i * .1)); break;
      case 'meh': tone('triangle', 400, 300, .25, .12); break;
      case 'thunder': hiss('lowpass', 900, 60, 1.1, .7, .6); tone('sawtooth', 70, 38, .5, .12); break;
      case 'sink': [523, 440, 349, 262].forEach((f, i) => tone('triangle', f, f * .96, .26, .16, t + i * .18)); hiss('lowpass', 1200, 200, .9, .15); break;
      default:
    }
  }
}
