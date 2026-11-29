// 똑딱 경: 한밤의 시계탑, 소리 (Web Audio 실시간 합성. 곡은 전부 이 게임을 위해 새로 지었다)
// 모든 곡 밑에는 시계 소리(똑, 딱)가 박자마다 깔린다. 시간 빠르기가 바뀌면 setRate 로 음악 빠르기도 같이 바뀐다.
// 1막: 오르골 가락 (D 단조, 4/4). 2막: 같은 화음을 빠르게, 북과 굴러가는 베이스를 더해서.
// 승리 결말: 종소리 행진 (C 장조). 잠든 결말: 느린 3/4 자장가 (F 장조).
const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const midi = name => { const m = /^([A-G][b#]?)(\d)$/.exec(name); return 12 * (Number(m[2]) + 1) + NOTE[m[1]]; };
const freq = n => 440 * 2 ** ((n - 69) / 12);
// "C5:1 A4:.5 -:1" 처럼 적은 가락을 [음, 박] 목록으로
const tune = text => text.trim().split(/\s+/).filter(t => t !== '|').map(t => { const [n, b] = t.split(':'); return [n === '-' ? null : midi(n), Number(b)]; });

const TOWER = {
  meter: 4,
  chords: ['Dm', 'Bb', 'C', 'A', 'Dm', 'Gm', 'C', 'A7', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A', 'Dm', 'Dm'],
  melody: tune(`
    A4:.5 D5:.5 F5:.5 E5:.5 D5:1 A4:1 | Bb4:.5 D5:.5 F5:.5 D5:.5 G5:1.5 F5:.5 |
    E5:.5 C5:.5 G4:.5 C5:.5 E5:1 G5:1 | F5:.5 E5:.5 C#5:.5 E5:.5 A4:2 |
    A4:.5 D5:.5 F5:.5 A5:.5 G5:.5 F5:.5 E5:.5 D5:.5 | Bb4:1 D5:.5 G5:.5 F5:1 E5:.5 D5:.5 |
    C5:.5 E5:.5 G5:.5 Bb5:.5 A5:1 G5:1 | A5:1.5 G5:.5 E5:1 C#5:1 |
    C5:.5 F5:.5 A5:.5 F5:.5 C6:1 A5:1 | G5:.5 E5:.5 C5:.5 E5:.5 G5:1.5 E5:.5 |
    F5:.5 D5:.5 A4:.5 D5:.5 F5:1 A5:1 | G5:.5 F5:.5 D5:.5 Bb4:.5 D5:2 |
    G4:.5 Bb4:.5 D5:.5 G5:.5 F5:.5 E5:.5 D5:.5 C5:.5 | C#5:1 E5:1 A5:1 G5:1 |
    F5:.5 E5:.5 D5:.5 E5:.5 F5:1 A4:1 | D5:3 -:1`),
};
const MARCH = {
  meter: 4,
  chords: ['C', 'F', 'G', 'C', 'Am', 'F', 'G', 'C'],
  melody: tune(`
    G4:.5 C5:.5 E5:.5 G5:.5 C6:1 G5:1 | A5:.5 F5:.5 C5:.5 F5:.5 A5:2 |
    B5:.5 G5:.5 D5:.5 G5:.5 B5:1 D6:1 | C6:1.5 G5:.5 E5:1 C5:1 |
    E5:.5 A5:.5 C6:.5 A5:.5 E5:1 C5:1 | F5:.5 A5:.5 C6:.5 A5:.5 F5:1 A5:1 |
    G5:1 B5:1 D6:1 B5:1 | C6:3 -:1`),
};
export const LULLABY = {
  meter: 3,
  chords: ['F', 'Dm', 'Bb', 'C', 'F', 'Am', 'Bb', 'F'],
  melody: tune(`
    C5:1.5 A4:.5 F4:1 | D5:1.5 C5:.5 A4:1 | Bb4:1 D5:1 F5:1 | E5:2 C5:1 |
    A4:1.5 C5:.5 F5:1 | E5:1 C5:1 A4:1 | G4:1 Bb4:1 E5:1 | F5:3`),
};
const VOICING = {
  Dm: [50, 53, 57], Bb: [50, 53, 58], C: [48, 52, 55], A: [49, 52, 57], A7: [49, 55, 57], Gm: [50, 55, 58], F: [48, 53, 57], Am: [48, 52, 57], G: [47, 50, 55],
};
const ROOT = { Dm: 38, Bb: 34, C: 36, A: 33, A7: 33, Gm: 31, F: 29, Am: 33, G: 31 };

// 곡 하나를 [박, 길이, 음, 악기, 세기] 사건 목록으로 만든다
function build(song, { bpm, lead, drums = false, run = false, roll = false, up = 0, soft = 1, tick = true }) {
  const events = [], M = song.meter;
  song.chords.forEach((name, bar) => {
    const b0 = bar * M, chord = VOICING[name], root = ROOT[name];
    if (run) for (let i = 0; i < M * 2; i++) events.push([b0 + i * .5, .45, root + 12 + [0, 7, 12, 7][i % 4], 'pizz', .32 * soft]);
    else { events.push([b0, 1.2, root + 12, 'pizz', .42 * soft]); if (M === 4) events.push([b0 + 2, 1, root + 19, 'pizz', .26 * soft]); }
    for (let beat = 1; beat < M; beat++) for (const n of chord) events.push([b0 + beat, .6, n + 12, 'celesta', .07 * soft]);
    if (roll) for (let i = 0; i < M * 2; i++) events.push([b0 + i * .5 + .25, .2, chord[i % 3] + 24, 'box', .06 * soft]);
    if (tick) for (let beat = 0; beat < M; beat++) events.push([b0 + beat, .1, 0, beat % 2 ? 'tock' : 'tick', (beat ? .16 : .22) * soft]);
    if (drums) {
      events.push([b0, .2, 0, 'kick', .7]); if (M === 4) events.push([b0 + 2, .2, 0, 'kick', .5]);
      for (let beat = 1; beat < M; beat += 2) events.push([b0 + beat, .1, 0, 'snare', .26]);
      for (let h = 0; h < M * 2; h++) events.push([b0 + h * .5, .05, 0, 'hat', h % 2 ? .12 : .07]);
    }
  });
  let beat = 0;
  for (const [n, len] of song.melody) { if (n != null) events.push([beat, len * .92, n + up, lead, .3 * soft]); beat += len; }
  events.sort((a, b) => a[0] - b[0]);
  return { events, beats: song.chords.length * M, bpm };
}
const TRACKS = {
  title: build(TOWER, { bpm: 80, lead: 'box', soft: .75 }),
  act1: build(TOWER, { bpm: 104, lead: 'box' }),
  act2: build(TOWER, { bpm: 138, lead: 'bell', drums: true, run: true, roll: true, up: 2 }),
  win: build(MARCH, { bpm: 120, lead: 'bell', drums: true }),
  sleep: build(LULLABY, { bpm: 66, lead: 'box', up: 12, soft: .8, tick: true }),
};
// 자장가 놀이에서 음표를 맞출 때 나오는 음 (자장가 첫 가락)
const LULL_NOTES = LULLABY.melody.filter(([n]) => n != null).slice(0, 6).map(([n]) => n + 12);

export class Sound {
  constructor() { this.ctx = null; this.enabled = false; this.track = null; this.wantTrack = 'title'; this.paused = false; this.lastSfx = {}; this.rate = 1; this.windNode = null; }
  async enable() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        const ctx = this.ctx = new AC();
        this.master = ctx.createGain(); this.master.gain.value = .7;
        const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
        this.master.connect(comp); comp.connect(ctx.destination);
        // 오르골이 탑 안에서 울리는 느낌: 짧은 메아리
        this.echo = ctx.createDelay(1); this.echo.delayTime.value = .19;
        const fb = ctx.createGain(); fb.gain.value = .28; const wet = ctx.createGain(); wet.gain.value = .25;
        this.echo.connect(fb); fb.connect(this.echo); this.echo.connect(wet); wet.connect(this.master);
        this.musicBus = ctx.createGain(); this.musicBus.gain.value = .32; this.musicBus.connect(this.master); this.musicBus.connect(this.echo);
        this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = .55; this.sfxBus.connect(this.master);
        this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const data = this.noise.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      this.enabled = true;
      this.master.gain.setTargetAtTime(.7, this.ctx.currentTime, .05);
      if (!this.timer) this.timer = setInterval(() => this.schedule(), 30);
      this.music(this.wantTrack, true);
      return true;
    } catch { return false; }
  }
  disable() {
    this.enabled = false;
    if (this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, .05);
    clearInterval(this.timer); this.timer = null; this.track = null; this.winding(false);
  }
  pause(on) { this.paused = on; if (this.ctx && this.enabled) this.master.gain.setTargetAtTime(on ? .15 : .7, this.ctx.currentTime, .08); if (on) this.winding(false); }
  // 시간 빠르기 (1 이 보통). 다음 음부터 바로 반영된다.
  setRate(rate) { this.rate = Math.max(.35, Math.min(2.2, rate)); }
  music(name, force = false) {
    this.wantTrack = name;
    if (!this.enabled || !this.ctx) return;
    if (!force && this.track?.name === name) return;
    if (this.track) { const old = this.track.bus; old.gain.setTargetAtTime(0, this.ctx.currentTime, .12); setTimeout(() => old.disconnect(), 900); }
    if (!name || !TRACKS[name]) { this.track = null; return; }
    const bus = this.ctx.createGain(); bus.gain.value = 0; bus.connect(this.musicBus); bus.gain.setTargetAtTime(1, this.ctx.currentTime, .1);
    // time 은 beat 박자에 해당하는 오디오 시각. 빠르기가 바뀌면 그 뒤 음들의 간격만 달라진다.
    this.track = { name, data: TRACKS[name], bus, index: 0, loop: 0, beat: 0, time: this.ctx.currentTime + .08 };
  }
  schedule() {
    const T = this.track;
    if (!T || !this.enabled) return;
    const ctx = this.ctx;
    if (this.paused) { T.time = Math.max(T.time, ctx.currentTime + .05); return; }
    const beatDur = 60 / (T.data.bpm * this.rate), ahead = ctx.currentTime + .15;
    if (T.time < ctx.currentTime - .3) T.time = ctx.currentTime;   // 탭이 잠들었다 깨어나면 따라잡지 않는다
    for (let guard = 0; guard < 200; guard++) {
      const ev = T.data.events[T.index], evBeat = ev[0] + T.loop * T.data.beats;
      const at = T.time + (evBeat - T.beat) * beatDur;
      if (at > ahead) break;
      if (at > ctx.currentTime - .05) this.play(ev[3], ev[2], at, ev[1] * beatDur, ev[4], T.bus);
      T.time = at; T.beat = evBeat;
      T.index++;
      if (T.index >= T.data.events.length) { T.index = 0; T.loop++; }
    }
  }
  // 악기 한 음
  play(inst, n, at, dur, vol, out) {
    const ctx = this.ctx, g = ctx.createGain(); g.connect(out);
    const env = (attack, decay, peak = vol) => { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(.0008, at + attack + decay); };
    const osc = (type, f, gain = 1) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; let node = o; if (gain !== 1) { const gg = ctx.createGain(); gg.gain.value = gain; o.connect(gg); node = gg; } return { o, node }; };
    const noise = (type, f, q = 1) => { const s = ctx.createBufferSource(); s.buffer = this.noise; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; s.connect(fl); return { o: s, node: fl }; };
    const parts = [];
    let tail = 1.6;
    switch (inst) {
      // 오르골: 맑은 기본음 + 높은 배음이 빨리 사라진다
      case 'box': env(.003, Math.max(.7, dur * 1.6)); parts.push(osc('sine', freq(n)), osc('sine', freq(n) * 4.07, .12), osc('triangle', freq(n) * 2, .08)); break;
      case 'bell': env(.003, Math.max(.9, dur * 1.8)); parts.push(osc('sine', freq(n)), osc('sine', freq(n) * 2.76, .2), osc('sine', freq(n) * 5.4, .07)); tail = 2.2; break;
      case 'celesta': env(.005, Math.max(.3, dur)); parts.push(osc('triangle', freq(n)), osc('sine', freq(n) * 2, .2)); break;
      case 'pizz': { env(.004, Math.max(.22, dur * .55)); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(g); const a = osc('triangle', freq(n)), b = osc('sine', freq(n) / 2, .4); a.node.connect(lp); b.node.connect(lp); a.o.start(at); b.o.start(at); a.o.stop(at + dur + 1); b.o.stop(at + dur + 1); return; }
      case 'tick': env(.001, .045); parts.push(osc('sine', 2100), noise('bandpass', 3800, 3)); tail = .1; break;
      case 'tock': env(.001, .06); parts.push(osc('sine', 1350), noise('bandpass', 2400, 3)); tail = .12; break;
      case 'kick': { g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + .22); const o = ctx.createOscillator(); o.frequency.setValueAtTime(120, at); o.frequency.exponentialRampToValueAtTime(40, at + .14); o.connect(g); o.start(at); o.stop(at + .25); return; }
      case 'snare': env(.002, .12); parts.push(noise('bandpass', 2100, .8)); tail = .2; break;
      case 'hat': env(.001, .04); parts.push(noise('highpass', 8000)); tail = .08; break;
      default: return;
    }
    for (const p of parts) { p.node.connect(g); p.o.start(at); p.o.stop(at + dur + tail); }
  }
  // 태엽 감는 소리: 누르고 있는 동안 드르륵 (딸깍이를 빠르게 되풀이)
  winding(on) {
    if (!this.ctx) return;
    if (on && this.enabled && !this.windTimer) {
      this.windTimer = setInterval(() => { if (!this.enabled || this.paused) return; const t = this.ctx.currentTime; this.click(t, 2600, .08); this.click(t + .045, 1900, .05); }, 90);
    } else if (!on && this.windTimer) { clearInterval(this.windTimer); this.windTimer = null; }
  }
  click(at, f, vol) {
    const ctx = this.ctx, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noise; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = 4;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + .03);
    s.connect(fl); fl.connect(g); g.connect(this.sfxBus); s.start(at, Math.random()); s.stop(at + .04);
  }
  // 효과음 (같은 소리가 한꺼번에 몰리면 하나만)
  sfx(name) {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime, gap = { tick: .05, graze: .05, clank: .06, gear: .1, dong: .05, bell: .08 }[name] ?? .035;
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
    // 종: 맞지 않는 배음을 겹쳐 길게 울린다
    const bellTone = (f, dur, vol, at = t) => { for (const [m, v] of [[1, 1], [2.76, .45], [5.4, .2], [.5, .3]]) tone('sine', f * m, f * m * .998, dur * (m < 1 ? 1.3 : 1 / Math.sqrt(m)), vol * v, at); };
    switch (name) {
      case 'tick': tone('sine', 2100, 2100, .04, .14); break;
      case 'pick': tone('triangle', 880, 1320, .08, .16); this.click(t + .02, 3000, .15); break;
      case 'back': tone('triangle', 900, 520, .1, .15); break;
      case 'nope': tone('square', 240, 190, .12, .08); tone('square', 190, 160, .14, .08, t + .12); break;
      case 'start': [587, 740, 880, 1175].forEach((f, i) => bellTone(f, .5, .12, t + i * .07)); break;
      case 'bell': bellTone(1046, .9, .1); break;
      case 'dong': bellTone(523, 1.1, .16); break;
      case 'midnight': bellTone(196, 2.2, .3); bellTone(392, 1.4, .12); break;
      case 'bell-perfect': bellTone(784, 1.8, .26); bellTone(1568, 1.2, .1, t + .02); break;
      case 'bell-great': bellTone(698, 1.4, .22); break;
      case 'bell-good': bellTone(587, 1, .18); break;
      case 'clunk': tone('triangle', 200, 120, .18, .2); hiss('lowpass', 1200, 300, .12, .2); break;
      case 'cuckoo': tone('sine', 988, 980, .16, .22); tone('sine', 784, 776, .26, .22, t + .2); break;
      case 'clank': tone('square', 520, 380, .07, .07); hiss('bandpass', 3200, 1800, .12, .3, 3); tone('sine', 1500, 1450, .25, .06); break;
      case 'gear': for (let i = 0; i < 4; i++) this.click(t + i * .05, 2200 + i * 200, .12); break;
      case 'swing': hiss('bandpass', 300, 1400, .5, .3, 1.2); break;
      case 'whoosh': hiss('bandpass', 250, 3200, .7, .3, 1); break;
      case 'hit': tone('square', 300, 90, .2, .14); hiss('lowpass', 3000, 400, .25, .4, .8); for (let i = 0; i < 3; i++) this.click(t + .05 + i * .04, 1800, .15); break;
      case 'graze': tone('sine', 1760, 2349, .08, .1); tone('sine', 3136, 3136, .1, .05, t + .05); break;
      case 'star': [1319, 1568, 1976, 2637].forEach((f, i) => tone('sine', f, f, .18, .1, t + i * .05)); break;
      case 'munch': for (let i = 0; i < 3; i++) hiss('bandpass', 900, 500, .07, .3, 2, t + i * .13); [784, 988, 1175].forEach((f, i) => tone('sine', f, f, .2, .1, t + .4 + i * .06)); break;
      case 'wind': tone('triangle', 400, 900, .25, .1); break;
      case 'faster': for (let i = 0; i < 6; i++) this.click(t + i * (.09 - i * .011), 2400, .14); tone('sawtooth', 220, 660, .4, .04); break;
      case 'slower': for (let i = 0; i < 5; i++) this.click(t + i * (.06 + i * .02), 1600, .14); tone('sawtooth', 500, 180, .45, .04); break;
      case 'rewind': hiss('bandpass', 3000, 300, .6, .3, 1.5); tone('sawtooth', 900, 200, .6, .05); for (let i = 0; i < 8; i++) this.click(t + i * .05, 3000 - i * 200, .1); break;
      case 'hup': tone('triangle', 500, 900, .12, .15); break;
      case 'yawn': tone('sawtooth', 420, 180, .9, .04); hiss('lowpass', 900, 300, .9, .08); break;
      case 'boing': tone('sine', 300, 900, .12, .25); tone('sine', 900, 200, .5, .2, t + .12); for (let i = 0; i < 5; i++) tone('sine', 600 - i * 60, 500 - i * 60, .08, .1, t + .3 + i * .1); break;
      case 'awake': bellTone(880, 1, .2); tone('sawtooth', 300, 1200, .4, .06); break;
      default:
        if (name.startsWith('note')) { const i = Number(name.slice(4)) || 0, n = LULL_NOTES[i % LULL_NOTES.length]; for (const [m, v] of [[1, .3], [4.07, .04], [2, .05]]) tone('sine', freq(n) * m, freq(n) * m, .9, v); }
    }
  }
}
