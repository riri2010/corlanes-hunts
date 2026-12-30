// All the game's sound. Recordings and engines come from one packed file (tools/sounds/make.py); until it has loaded, and for the
// calls it lacks, everything is made on the spot from noise and tones.
import { clamp, rand, pick } from './utils.js';
import { SOUND_FILE, SOUNDS, LOOPS, ENGINE_RPM } from '../data/soundMap.js';
import { OCEAN } from '../world/layout.js';

// animal call -> [recording, loudness, speed]
const CALLS = { bark: ['bark', 0.9], woof: ['woof', 1], bay: ['bay', 1], meow: ['meow', 0.35], mrrp: ['mrrp', 0.35], moo: ['moo', 0.9], calf: ['calf', 0.8], moose: ['moose', 1], moosebull: ['moosebull', 1], deergrunt: ['deergrunt', 0.8], raven: ['raven', 0.8], thrush: ['thrush', 0.7], sparrow: ['songbird', 0.7], roar: ['roar', 1.5], bearroar: ['bearroar', 1.3], bear: ['bear', 1.1], growl: ['growl', 0.9], bigfoot: ['bigfoot', 1.3], knock: ['treeknock', 1.4], plop: ['plop', 0.7], rooster: ['rooster', 0.8], hen: ['hen', 0.5] };
const STEPS = { gravel: ['st_gravel', 1], paved: ['st_hard', 0.7, 0.92], sand: ['st_grass', 0.9, 0.8], wood: ['st_wood', 1], tile: ['st_hard', 0.8, 1.08], concrete: ['st_hard', 0.8], snow: ['st_snow', 1], water: ['st_wet', 1.2, 0.85], mud: ['st_wet', 1, 0.72], forest: ['st_forest', 0.75] };
const GUNS = { rifle: 'g_rifle', magnum: 'g_magnum', shotgun: 'g_shotgun', pistol: 'g_pistol', small: 'g_small', boom: 'g_boom', muzzle: 'g_muzzle' };
// engine kind -> [recorded family, pitch]
const MOTORS = { truck: ['truck', 1], diesel: ['diesel', 1], oldDiesel: ['diesel', 0.92], atv: ['thumper', 0.8], bike: ['thumper', 1], sled: ['twostroke', 1], sxs: ['four', 0.9], outboard: ['four', 1.05], inboard: ['truck', 0.9], plane: ['plane', 1], hellcat: ['v8', 1.05], camino: ['v8hot', 0.95], pontiac: ['v8hot', 0.9], harley: ['vtwin', 1], hemi: ['v8hot', 1.02], vw: ['four', 0.8], donk: ['v8', 0.88], rail: ['four', 1.15] };

export class AudioEngine {
  constructor(game) { this.game = game; this.ctx = null; this.ready = false; this.nextBird = 2; this.nextAmb = 5; this.fireT = 0; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -2.5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12; this.master.connect(comp); comp.connect(lim); lim.connect(ctx.destination); // the limiter keeps a V8 beside your ear from crackling
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.amb = ctx.createGain(); this.amb.connect(this.master);
    this.musicBus = ctx.createGain(); this.musicBus.connect(this.master);
    // noise buffers
    const len = ctx.sampleRate * 2; this.noise = ctx.createBuffer(1, len, ctx.sampleRate); const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.brown = ctx.createBuffer(1, len, ctx.sampleRate); const bd = this.brown.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.5; }
    // echo send (valley reverb)
    this.echo = ctx.createDelay(3); this.echo.delayTime.value = 0.45; const fb = ctx.createGain(); fb.gain.value = 0.38; const elp = ctx.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 1400;
    this.echo.connect(elp); elp.connect(fb); fb.connect(this.echo); this.echoOut = ctx.createGain(); this.echoOut.gain.value = 0.5; elp.connect(this.echoOut); this.echoOut.connect(this.sfx);
    // ambience loops
    this.loops = {
      wind: this.loop(this.noise, [['bandpass', 420, 0.6], ['lowpass', 900]]),
      gust: this.loop(this.brown, [['lowpass', 260]]),
      rain: this.loop(this.noise, [['highpass', 1800], ['lowpass', 7000]]),
      roof: this.loop(this.brown, [['bandpass', 900, 0.7]]),
      creek: this.loop(this.noise, [['bandpass', 1100, 0.9], ['peaking', 2600, 1, 6]]),
      room: this.loop(this.brown, [['lowpass', 180]]),
      dread: this.loop(this.brown, [['lowpass', 62], ['peaking', 38, 2, 9]]),
      hum: this.oscLoop(120, 'sine'),
      fire: this.loop(this.brown, [['bandpass', 600, 0.5]]),
    };
    // open-air reverb: what every far-off call picks up on its way through the trees
    { const n = Math.floor(ctx.sampleRate * 1.7), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const h = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n; y += (Math.random() * 2 - 1 - y) * (0.55 - 0.47 * Math.sqrt(t)); h[i] = y * Math.exp(-t * 5.2) * Math.min(1, i / 900); } }
      this.verb = ctx.createConvolver(); this.verb.buffer = ir; this.verbOut = ctx.createGain(); this.verbOut.gain.value = 0.9; this.verb.connect(this.verbOut); this.verbOut.connect(this.sfx); }
    this.applyVolumes();
    this.ready = true; this.loadPack();
  }
  async loadPack() {
    try {
      const data = await (await fetch(SOUND_FILE)).arrayBuffer(); const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const buf = await new Promise((ok, no) => { const p = new OC(1, 1, 32000).decodeAudioData(data, ok, no); p?.catch?.(no); });
      const d = buf.getChannelData(0); let i = 0; while (i < buf.sampleRate * 0.5 && Math.abs(d[i]) < 0.4) i++; this.t0 = i / buf.sampleRate; this.pack = buf; // packing shifts everything a little: line up on the click
      for (const [name, k] of [['wind', 1.9], ['gust', 1.6], ['rain', 2.4], ['roof', 1.5], ['fire', 5], ['crickets', 1], ['sea', 1], ['frogs', 1]]) {
        const old = this.loops[name], src = this.loopSource(name), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(), trim = this.ctx.createGain(); f.type = 'lowpass'; f.frequency.value = name === 'wind' ? 1200 : 14000; trim.gain.value = k; g.gain.value = 0;
        src.connect(f); f.connect(trim); trim.connect(g); g.connect(this.amb); src.start(0, this.t0 + LOOPS[name][0]); if (old) { old.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.5); setTimeout(() => old.g.disconnect(), 3000); } this.loops[name] = { g, filters: f };
      }
    } catch (e) { console.warn('sound pack did not load; using made-up sounds', e); }
  }
  loopSource(name) { const s = this.ctx.createBufferSource(), [a, d] = LOOPS[name]; s.buffer = this.pack; s.loop = true; s.loopStart = this.t0 + a; s.loopEnd = this.t0 + a + d; return s; }
  // play a recording: never the same take twice in a row, and never at quite the same pitch. False when it is not loaded yet.
  play(name, { pos = null, dest = null, gain = 1, rate = 1, t = 0, jit = 0.05, ref = 8, roll = 1.2 } = {}) {
    if (!this.pack || !SOUNDS[name]) return false; const takes = SOUNDS[name], last = (this.lastTake ||= {}); let n = Math.floor(Math.random() * takes.length); if (n === last[name] && takes.length > 1) n = (n + 1) % takes.length; last[name] = n;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.pack; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jit); g.gain.value = gain; s.connect(g); g.connect(dest || this.at(pos, ref, roll)); s.start(this.ctx.currentTime + t, this.t0 + takes[n][0], takes[n][1]); return true;
  }
  applyVolumes() { if (!this.ctx) return; const s = this.game.settings; this.sfx.gain.value = s.sfxVol; this.amb.gain.value = s.sfxVol * 0.9; this.musicBus.gain.value = s.musicVol; }
  loop(buf, filters) {
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = Math.random(); let node = src;
    for (const [type, f, q = 1, gain = 0] of filters) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (type === 'peaking') b.gain.value = gain; node.connect(b); node = b; }
    const g = this.ctx.createGain(); g.gain.value = 0; node.connect(g); g.connect(this.amb); src.start(0, Math.random() * 1.5);
    return { g, filters: node };
  }
  oscLoop(f, type) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f; const g = this.ctx.createGain(); g.gain.value = 0; o.connect(g); g.connect(this.amb); o.start(); return { g }; }
  setLoop(name, v, tc = 0.4) { const l = this.loops?.[name]; if (l) l.g.gain.setTargetAtTime(v, this.ctx.currentTime, tc); }

  // positional output node
  at(pos, ref = 8, roll = 1.2) {
    if (!pos) return this.sfx;
    const p = this.ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.maxDistance = 5000;
    p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
    const c = this.game.camera.position, d = Math.hypot(pos.x - c.x, pos.y - c.y, pos.z - c.z); if (d < 12) { p.connect(this.sfx); return p; }
    const air = this.ctx.createBiquadFilter(), send = this.ctx.createGain(); air.type = 'lowpass'; air.frequency.value = clamp(19000 / (1 + d / 60), 900, 19000); send.gain.value = clamp(d / 160, 0.1, 0.9); p.connect(air); air.connect(this.sfx); air.connect(send); send.connect(this.verb); return p; // far away: duller, with more of the valley in it
  }
  burst({ t = 0, dur = 0.1, f = 1000, q = 1, type = 'bandpass', gain = 0.5, dest, buf, attack = 0.002, f2 = null }) {
    const ctx = this.ctx; const now = ctx.currentTime + t;
    const s = ctx.createBufferSource(); s.buffer = buf || this.noise; const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.setValueAtTime(f, now); flt.Q.value = q;
    if (f2) flt.frequency.exponentialRampToValueAtTime(f2, now + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(gain, now + attack); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    s.connect(flt); flt.connect(g); g.connect(dest || this.sfx); s.start(now, Math.random()); s.stop(now + dur + 0.05);
    return g;
  }
  tone({ t = 0, f0 = 440, f1 = null, dur = 0.2, type = 'sine', gain = 0.3, dest, attack = 0.01, vib = 0, vibF = 5, filter = null, curve = null }) {
    const ctx = this.ctx; const now = ctx.currentTime + t;
    const o = ctx.createOscillator(); o.type = type;
    if (curve) { o.frequency.value = curve[0]; o.frequency.setValueCurveAtTime(new Float32Array(curve), now + 0.001, dur); }
    else { o.frequency.setValueAtTime(f0, now); if (f1) o.frequency.exponentialRampToValueAtTime(f1, now + dur); }
    let node = o;
    if (vib) { const l = ctx.createOscillator(); l.frequency.value = vibF; const lg = ctx.createGain(); lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(now); l.stop(now + dur + 0.1); }
    if (filter) { const b = ctx.createBiquadFilter(); b.type = filter[0]; b.frequency.value = filter[1]; b.Q.value = filter[2] || 1; node.connect(b); node = b; }
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(gain, now + attack); g.gain.setValueAtTime(gain, now + Math.max(attack, dur * 0.7)); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    node.connect(g); g.connect(dest || this.sfx); o.start(now); o.stop(now + dur + 0.05);
  }
  ok() { return this.ready && this.ctx.state === 'running'; }

  // ---------- events
  footstep(surface, k = 1) {
    if (!this.ok()) return; const v = clamp(k, 0.1, 1.2);
    { const [n, g, r = 1] = STEPS[surface] || ['st_grass', 0.9]; if (this.play(n, { gain: g * (0.12 + v * 0.36), rate: r * (0.95 + v * 0.06), jit: 0.07 })) return; }
    switch (surface) {
      case 'gravel': case 'paved': for (let i = 0; i < 5; i++) this.burst({ t: i * 0.012 + Math.random() * 0.01, dur: 0.05, f: surface === 'paved' ? 900 : 2500 + Math.random() * 2000, q: 1.5, gain: 0.12 * v }); break;
      case 'sand': this.burst({ dur: 0.18, f: 1100, q: 0.5, gain: 0.1 * v, attack: 0.03 }); break;
      case 'wood': this.burst({ dur: 0.12, f: 220, q: 3, gain: 0.35 * v }); this.burst({ dur: 0.05, f: 1500, q: 1, gain: 0.05 * v }); break;
      case 'tile': case 'concrete': this.burst({ dur: 0.06, f: 1800, q: 1.2, gain: 0.12 * v }); this.burst({ dur: 0.08, f: 300, q: 2, gain: 0.12 * v }); break;
      case 'snow': this.burst({ dur: 0.16, f: 1800, q: 0.8, gain: 0.1 * v, attack: 0.04 }); this.tone({ f0: 2400, f1: 1900, dur: 0.06, type: 'triangle', gain: 0.015 * v }); break;
      case 'water': case 'mud': this.burst({ dur: 0.25, f: 700, q: 0.7, gain: 0.25 * v, attack: 0.02, f2: 300 }); break;
      case 'forest': this.burst({ dur: 0.14, f: 3200, q: 0.6, gain: 0.09 * v, attack: 0.02 }); if (Math.random() < 0.15) this.burst({ t: 0.03, dur: 0.03, f: 3000, q: 4, gain: 0.25 * v }); break;
      default: this.burst({ dur: 0.12, f: 1300, q: 0.6, gain: 0.07 * v, attack: 0.02 });
    }
  }
  gunshot(pos, kind = 'rifle') {
    if (!this.ok()) return; const dest = this.at(pos, 30, 0.6);
    if (this.play(kind === 'bow' ? 'bow' : GUNS[kind] || 'g_rifle', { dest, gain: kind === 'bow' ? 1.2 : 1.85, jit: 0.025 })) return;
    const big = { magnum: 1.3, shotgun: 1.05, bow: 0, pistol: 0.6, small: 0.35, muzzle: 1.2, boom: 1.45 }[kind] ?? 1;
    if (kind === 'bow') { this.burst({ dur: 0.12, f: 400, q: 2, gain: 0.25, dest }); this.tone({ f0: 180, f1: 90, dur: 0.15, type: 'triangle', gain: 0.2, dest }); this.burst({ t: 0.05, dur: 0.3, f: 2500, q: 0.6, gain: 0.04, dest, attack: 0.05 }); return; }
    this.burst({ dur: 0.5 * big, f: 7000, f2: 300, q: 0.5, type: 'lowpass', gain: 0.9, dest });
    this.tone({ f0: 90, f1: 35, dur: 0.6, type: 'sine', gain: 0.8 * big, dest });
    const e = this.burst({ dur: 1.2, f: 1800, f2: 200, q: 0.5, type: 'lowpass', gain: 0.4, dest: this.echo, attack: 0.01 });
    for (const [t, gn] of [[0.9, 0.12], [1.9, 0.07], [3.1, 0.04]]) this.burst({ t, dur: 0.9, f: 900, f2: 150, type: 'lowpass', gain: gn, attack: 0.05 });
  }
  dryFire() { if (this.ok() && !this.play('dry')) this.burst({ dur: 0.04, f: 3000, q: 3, gain: 0.2 }); }
  bolt() { if (!this.ok()) return; if (this.play('bolt', { gain: 0.75, jit: 0.03 })) return; this.burst({ dur: 0.05, f: 2200, q: 4, gain: 0.25 }); this.burst({ t: 0.18, dur: 0.06, f: 1600, q: 4, gain: 0.3 }); this.burst({ t: 0.32, dur: 0.04, f: 2500, q: 5, gain: 0.25 }); }
  reload() { if (!this.ok()) return; if (this.play('reload', { jit: 0.03 })) return; for (let i = 0; i < 3; i++) this.burst({ t: i * 0.35, dur: 0.05, f: 2800, q: 4, gain: 0.2 }); }
  impact(pos, soft = false) { if (!this.ok()) return; this.burst({ dur: 0.12, f: soft ? 300 : 1500, q: 1, gain: 0.5, dest: this.at(pos, 6) }); }
  thunder(dist) {
    if (!this.ok()) return; const k = clamp(1.6 - dist / 2500, 0.15, 1.4);
    if (this.play(dist < 1100 ? 'thunder' : 'thunderfar', { gain: k * 0.85, jit: 0.12 })) return;
    this.burst({ dur: 3.5, f: 900, f2: 60, type: 'lowpass', gain: 0.6 * k, buf: this.brown, attack: dist < 800 ? 0.01 : 0.3 });
    this.burst({ t: 0.2, dur: 4, f: 200, type: 'lowpass', gain: 0.5 * k, buf: this.brown, attack: 0.4 });
  }
  chime(pos, pitch = 1) { if (!this.ok()) return; const d = this.at(pos, 4); this.tone({ f0: 1320 * pitch, dur: 0.6, type: 'sine', gain: 0.12, dest: d }); this.tone({ t: 0.18, f0: 990 * pitch, dur: 0.9, type: 'sine', gain: 0.12, dest: d }); }
  door(open) { if (!this.ok()) return; if (this.play(open ? 'dooropen' : 'doorclose', { gain: open ? 0.4 : 0.45 })) return; this.tone({ f0: open ? 180 : 140, f1: open ? 240 : 100, dur: 0.35, type: 'sawtooth', gain: 0.03, filter: ['lowpass', 600] }); if (!open) this.burst({ t: 0.25, dur: 0.12, f: 180, q: 2, gain: 0.4 }); }
  knock() { if (!this.ok()) return; if (this.play('knock', { gain: 0.6 })) return; for (let i = 0; i < 2; i++) this.burst({ t: i * 0.15, dur: 0.08, f: 250, q: 3, gain: 0.4 }); }
  cash() { if (!this.ok()) return; for (const [f, g] of [[2093, 0.045], [4186, 0.022], [5650, 0.015], [7900, 0.006]]) this.tone({ t: 0.07, f0: f, dur: 0.9, type: 'sine', gain: g, attack: 0.002 }); this.burst({ dur: 0.05, f: 2600, q: 3, gain: 0.2 }); this.burst({ t: 0.16, dur: 0.16, f: 900, f2: 500, q: 1.2, gain: 0.16, attack: 0.03 }); for (let i = 0; i < 4; i++) this.tone({ t: 0.26 + Math.random() * 0.16, f0: 4800 + Math.random() * 3200, dur: 0.07, type: 'sine', gain: 0.018, attack: 0.002 }); }
  deny() { if (!this.ok()) return; this.tone({ f0: 220, dur: 0.18, type: 'square', gain: 0.05, filter: ['lowpass', 1200] }); }
  click() { if (!this.ok()) return; this.burst({ dur: 0.02, f: 3000, q: 2, gain: 0.08 }); }
  cloth() { if (!this.ok()) return; this.burst({ dur: 0.3, f: 2500, q: 0.4, gain: 0.08, attack: 0.08 }); }
  pickup() { if (!this.ok()) return; this.burst({ dur: 0.1, f: 1200, q: 1, gain: 0.12 }); this.tone({ f0: 600, f1: 900, dur: 0.08, gain: 0.04 }); }
  zip() { if (!this.ok()) return; this.burst({ dur: 0.35, f: 3500, f2: 5000, q: 3, gain: 0.08 }); }
  knife(k = 1) { if (!this.ok()) return; this.burst({ dur: 0.18, f: 3500, f2: 2200, q: 6, gain: 0.06 * k, attack: 0.03 }); }
  saw() { if (!this.ok()) return; if (this.play('saw', { gain: 0.6 })) return; this.burst({ dur: 0.22, f: 1800, f2: 2600, q: 3, gain: 0.12, attack: 0.04 }); }
  tear() { if (!this.ok()) return; this.burst({ dur: 0.3, f: 900, f2: 400, q: 1, gain: 0.2 }); }
  splash(pos) { if (!this.ok()) return; if (this.play('splash', { pos, ref: 6, gain: 1.1 })) return; this.burst({ dur: 0.6, f: 1200, f2: 300, q: 0.6, gain: 0.4, dest: this.at(pos, 5) }); }
  crash(k = 1, pos) { if (!this.ok()) return; if (this.play('metalhit', { pos, ref: 12, gain: Math.min(1.6, 0.25 + k), rate: 1.12 - Math.min(1, k) * 0.25 })) return; this.burst({ dur: 0.5, f: 2500, f2: 200, type: 'lowpass', gain: 0.7 * k, dest: this.at(pos, 10) }); this.burst({ dur: 0.3, f: 5000, q: 2, gain: 0.2 * k, dest: this.at(pos, 10) }); }
  hurt() { if (!this.ok()) return; this.tone({ f0: 160, f1: 110, dur: 0.3, type: 'sawtooth', gain: 0.06, filter: ['lowpass', 700] }); }
  whoosh(k = 0.5) { if (this.ok()) this.play('whoosh', { gain: 0.35 + k * 0.6, rate: 0.85 + k * 0.4 }); }
  fireLight() { if (!this.ok()) return; this.burst({ dur: 0.5, f: 2600, f2: 1100, q: 0.7, gain: 0.12, attack: 0.06 }); this.burst({ t: 0.45, dur: 1.4, f: 420, f2: 260, q: 0.6, gain: 0.35, attack: 0.35, buf: this.brown }); }
  fireCrackle() { if (!this.ok()) return; this.burst({ dur: 1.2, f: 5200, q: 0.6, gain: 0.06, attack: 0.1 }); for (let i = 0; i < 9; i++) this.burst({ t: Math.random() * 1.2, dur: 0.03, f: 2000 + Math.random() * 3000, q: 2, gain: 0.14 }); }
  eat() { if (!this.ok()) return; for (let i = 0; i < 4; i++) this.burst({ t: i * 0.22, dur: 0.08, f: 1400, q: 1, gain: 0.12 }); }
  drink() { if (!this.ok()) return; if (this.play('drink', { gain: 0.55 })) { for (let i = 1; i < 4; i++) this.play('drink', { gain: 0.55, t: i * 0.42 }); return; } for (let i = 0; i < 4; i++) this.tone({ t: i * 0.3, f0: 300, f1: 500, dur: 0.12, type: 'sine', gain: 0.08 }); }
  spray() { if (!this.ok()) return; this.burst({ dur: 0.9, f: 4000, q: 0.5, gain: 0.15, attack: 0.03 }); }
  horn(pos) { if (!this.ok()) return; if (this.play('horn', { pos, ref: 18, gain: 1.2, jit: 0.02 })) return; const d = this.at(pos, 15); this.tone({ f0: 330, dur: 0.6, type: 'sawtooth', gain: 0.12, dest: d, filter: ['lowpass', 1500] }); this.tone({ f0: 415, dur: 0.6, type: 'sawtooth', gain: 0.1, dest: d, filter: ['lowpass', 1500] }); }

  // ---------- animal voices
  animal(kind, pos, v = 1) {
    if (!this.ok()) return; const d = this.at(pos, 25, 0.8);
    { const c = CALLS[kind]; if (c && this.play(c[0], { dest: d, gain: c[1] * v, rate: c[2] || 1, jit: 0.06 })) { if (kind === 'bark') this.play('bark', { dest: d, gain: c[1] * v * 0.9, t: rand(0.34, 0.5) }); return; } }
    const T = (o) => this.tone({ dest: d, ...o }); const N = (o) => this.burst({ dest: d, ...o });
    switch (kind) {
      case 'elk': // bugle
        T({ f0: 180, f1: 260, dur: 0.6, type: 'sawtooth', gain: 0.18 * v, filter: ['bandpass', 600, 2] });
        T({ t: 0.5, dur: 1.9, type: 'sine', gain: 0.25 * v, curve: [700, 1200, 1550, 1600, 1580, 1500, 900], vib: 12, vibF: 7 });
        T({ t: 0.5, dur: 1.9, type: 'sine', gain: 0.06 * v, curve: [1400, 2400, 3100, 3200, 3150, 3000, 1800] });
        for (let i = 0; i < 4; i++) T({ t: 2.6 + i * 0.28, f0: 150, f1: 110, dur: 0.18, type: 'sawtooth', gain: 0.15 * v, filter: ['lowpass', 500] });
        break;
      case 'elkcow': T({ dur: 0.7, type: 'sine', gain: 0.18 * v, curve: [900, 1100, 1000, 700], vib: 8 }); break;
      case 'moose': T({ dur: 2.4, type: 'sawtooth', gain: 0.22 * v, curve: [320, 360, 300, 240, 200], filter: ['bandpass', 700, 3], vib: 6, vibF: 4 }); break;
      case 'moosebull': for (let i = 0; i < 3; i++) T({ t: i * 1.1, f0: 110, f1: 80, dur: 0.35, type: 'sawtooth', gain: 0.25 * v, filter: ['lowpass', 400] }); break;
      case 'wolf': T({ dur: 3.6, type: 'sine', gain: 0.22 * v, curve: [380, 560, 720, 700, 690, 640, 500], vib: 9, vibF: 5 }); T({ t: 0.1, dur: 3.4, type: 'sine', gain: 0.04 * v, curve: [760, 1120, 1440, 1400, 1380, 1280, 1000] }); break;
      case 'coyote': for (let i = 0; i < 7; i++) T({ t: i * 0.13 + Math.random() * 0.05, f0: 900 + Math.random() * 500, f1: 700, dur: 0.1, type: 'sine', gain: 0.14 * v }); T({ t: 1.0, dur: 1.4, type: 'sine', gain: 0.15 * v, curve: [700, 1100, 1250, 900], vib: 30, vibF: 9 }); break;
      case 'duck': for (let i = 0; i < 4; i++) T({ t: i * 0.22, f0: 320, f1: 250, dur: 0.16, type: 'sawtooth', gain: 0.18 * v * (1 - i * 0.18), filter: ['bandpass', 1100, 4] }); break;
      case 'goose': for (let i = 0; i < 3; i++) T({ t: i * 0.35, f0: 480, f1: 380, dur: 0.22, type: 'sawtooth', gain: 0.18 * v, filter: ['bandpass', 1300, 3] }); break;
      case 'grouseflush': N({ dur: 0.9, f: 250, q: 0.8, gain: 0.5 * v, attack: 0.01, buf: this.brown }); for (let i = 0; i < 14; i++) N({ t: i * 0.05, dur: 0.04, f: 400, q: 1, gain: 0.25 * v }); break;
      case 'grousedrum': for (let i = 0; i < 18; i++) N({ t: 1.6 * (1 - Math.pow(0.88, i)) * 3, dur: 0.08, f: 70, q: 2, type: 'lowpass', gain: 0.5 * v, buf: this.brown }); break;
      case 'deer': N({ dur: 0.5, f: 1300, q: 1.2, gain: 0.35 * v, attack: 0.01 }); break; // snort-wheeze
      case 'deergrunt': T({ f0: 120, f1: 90, dur: 0.3, type: 'sawtooth', gain: 0.2 * v, filter: ['lowpass', 500] }); break;
      case 'rattle': for (let i = 0; i < 12; i++) N({ t: i * 0.09 + Math.random() * 0.05, dur: 0.05, f: 1800, q: 3, gain: 0.35 * v }); break;
      case 'bear': N({ dur: 0.6, f: 300, q: 0.8, gain: 0.5 * v, buf: this.brown }); T({ t: 0.1, f0: 90, f1: 60, dur: 0.5, type: 'sawtooth', gain: 0.15 * v, filter: ['lowpass', 300] }); break;
      case 'bearroar': T({ dur: 1.4, type: 'sawtooth', gain: 0.35 * v, curve: [120, 180, 160, 90], filter: ['lowpass', 800], vib: 15, vibF: 18 }); N({ dur: 1.3, f: 600, q: 0.7, gain: 0.3 * v, buf: this.brown }); break;
      case 'predator': for (let i = 0; i < 5; i++) T({ t: i * 0.4, dur: 0.32, type: 'sawtooth', gain: 0.12 * v, curve: [1400, 2200, 1800, 1000], filter: ['bandpass', 2000, 2] }); break;
      case 'bark': for (let i = 0; i < (v > 1 ? 3 : 2); i++) { T({ t: i * 0.28, f0: 420, f1: 260, dur: 0.12, type: 'sawtooth', gain: 0.25, filter: ['bandpass', 900, 2] }); N({ t: i * 0.28, dur: 0.1, f: 800, q: 1.5, gain: 0.2 }); } break;
      case 'woof': T({ dur: 0.22, f0: 230, f1: 140, type: 'sawtooth', gain: 0.22, filter: ['bandpass', 520, 2] }); N({ dur: 0.16, f: 450, q: 1.5, gain: 0.14 }); break; // one deep old-dog woof
      case 'groan': T({ dur: 1.1, type: 'sawtooth', gain: 0.07, curve: [190, 230, 170, 130], filter: ['lowpass', 600, 1] }); N({ t: 0.1, dur: 0.9, f: 500, q: 0.7, gain: 0.04, attack: 0.3 }); break;
      case 'whine': T({ dur: 0.6, type: 'sine', gain: 0.08, curve: [900, 1300, 1100, 1250] }); break;
      case 'bay': T({ dur: 1.5, type: 'sawtooth', gain: 0.16 * v, curve: [300, 430, 470, 455, 420, 360], vib: 5, vibF: 5, filter: ['bandpass', 800, 1.6] }); T({ dur: 1.5, type: 'sine', gain: 0.06 * v, curve: [600, 860, 940, 910, 840, 720] }); break; // basset: a long mournful aroooo
      case 'growl': T({ dur: 1.2, type: 'sawtooth', gain: 0.12, curve: [95, 110, 100, 105, 90], vib: 25, vibF: 22, filter: ['lowpass', 420, 1] }); break;
      case 'heartbeat': T({ dur: 0.11, type: 'sine', gain: 0.4 * v, curve: [62, 44] }); T({ t: 0.19, dur: 0.13, type: 'sine', gain: 0.3 * v, curve: [56, 40] }); break;
      case 'stomp': N({ dur: 0.2, f: 110, q: 0.7, type: 'lowpass', gain: 0.55 * v }); T({ dur: 0.16, type: 'sine', gain: 0.3 * v, curve: [72, 38] }); break;
      case 'moo': T({ dur: 1.5, type: 'sawtooth', gain: 0.14 * v, curve: [120, 150, 158, 150, 118, 95], vib: 3, vibF: 5, filter: ['lowpass', 650, 1.2] }); T({ dur: 1.5, type: 'triangle', gain: 0.08 * v, curve: [240, 300, 316, 300, 236, 190], filter: ['lowpass', 900, 1] }); break;
      case 'calf': T({ dur: 0.8, type: 'sawtooth', gain: 0.1 * v, curve: [260, 330, 300, 220], vib: 6, vibF: 7, filter: ['lowpass', 1100, 1.5] }); break;
      case 'dogwhistle': for (const t of [0, 0.3]) T({ t, dur: 0.2, type: 'sine', gain: 0.2, curve: [2900, 3300, 3200] }); T({ t: 0.62, dur: 0.5, type: 'sine', gain: 0.2, curve: [2600, 3400, 3000] }); break; // two short chirps and a rising one: come here!
      case 'whistle': T({ dur: 0.32, type: 'sine', gain: 0.22, curve: [1700, 2300, 2500] }); T({ t: 0.38, dur: 0.55, type: 'sine', gain: 0.22, curve: [2500, 2200, 1800, 1500] }); break; // two-note whistle for your horse
      case 'bigfoot': T({ dur: 3.2, type: 'sawtooth', gain: 0.32 * v, curve: [150, 230, 290, 310, 300, 260, 190, 140], vib: 6, vibF: 4, filter: ['lowpass', 650, 1.2] }); T({ dur: 3.2, type: 'sine', gain: 0.12 * v, curve: [300, 460, 580, 620, 600, 520, 380, 280] }); T({ t: 3.6, dur: 1.4, type: 'sawtooth', gain: 0.22 * v, curve: [200, 280, 300, 220, 160], vib: 5, vibF: 5, filter: ['lowpass', 600, 1] }); break;
      case 'knock': for (const t of [0, 0.75, 1.1]) N({ t, dur: 0.12, f: 260, q: 2.2, type: 'bandpass', gain: 0.9 * v, attack: 0.002 }); break; // wood knocks
      case 'roar': T({ dur: 1.8, type: 'sawtooth', gain: 0.4 * v, curve: [110, 180, 210, 190, 140, 90], vib: 30, vibF: 18, filter: ['lowpass', 900, 1] }); N({ dur: 1.6, f: 500, q: 0.8, type: 'lowpass', gain: 0.35 * v, attack: 0.05 }); break;
      case 'frog': T({ dur: 0.16, type: 'sawtooth', gain: 0.09 * v, curve: [190, 230, 170], vib: 40, vibF: 35, filter: ['bandpass', 700, 2.5] }); if (Math.random() < 0.6) T({ t: 0.22, dur: 0.12, type: 'sawtooth', gain: 0.07 * v, curve: [210, 160], vib: 40, vibF: 35, filter: ['bandpass', 650, 2.5] }); break; // green frog 'gunk'
      case 'peeper': T({ dur: 0.12, type: 'sine', gain: 0.05 * v, curve: [2600, 3100] }); if (Math.random() < 0.5) T({ t: 0.5, dur: 0.12, type: 'sine', gain: 0.04 * v, curve: [2500, 3000] }); break;
      case 'plop': T({ dur: 0.09, type: 'sine', gain: 0.12 * v, curve: [500, 1200, 300] }); N({ t: 0.02, dur: 0.2, f: 1400, q: 0.8, type: 'bandpass', gain: 0.06 * v }); break;
      case 'bittern': for (const t of [0, 1.1, 2.2]) { T({ t, dur: 0.25, type: 'sine', gain: 0.2 * v, curve: [70, 90, 80] }); T({ t: t + 0.32, dur: 0.55, type: 'sine', gain: 0.28 * v, curve: [95, 115, 100, 70] }); } break; // the 'pump-er-lunk' boom
      case 'mosquito': T({ dur: 1.6, type: 'sawtooth', gain: 0.025 * v, curve: [560, 620, 590, 640, 600, 560], vib: 12, vibF: 7, filter: ['bandpass', 1200, 3] }); break;
      case 'meow': T({ dur: 0.55, type: 'sawtooth', gain: 0.09, curve: [520, 780, 900, 700, 480], vib: 6, vibF: 9, filter: ['bandpass', 1500, 1.8] }); break;
      case 'mrrp': T({ dur: 0.22, type: 'sawtooth', gain: 0.07, curve: [380, 560, 620], vib: 30, vibF: 28, filter: ['bandpass', 1100, 1.5] }); break; // little chirp hello
      case 'purr': for (let i = 0; i < 9; i++) N({ t: i * 0.32, dur: 0.28, f: 140, q: 1.2, type: 'lowpass', gain: 0.22, attack: 0.08, buf: this.brown }); break;
      case 'pant': for (let i = 0; i < 6; i++) N({ t: i * 0.22, dur: 0.12, f: 1500, q: 0.8, gain: 0.05, attack: 0.03 }); break;
      case 'horse': T({ dur: 1.2, type: 'sawtooth', gain: 0.15, curve: [600, 900, 700, 500, 300], vib: 40, vibF: 14, filter: ['bandpass', 1200, 1.5] }); break;
      case 'snort': N({ dur: 0.35, f: 900, q: 0.9, gain: 0.3 }); break;
      case 'hoof': N({ dur: 0.06, f: 500, q: 2, gain: 0.25 * v }); break;
      case 'raven': for (let i = 0; i < 3; i++) T({ t: i * 0.4, f0: 480, f1: 380, dur: 0.28, type: 'sawtooth', gain: 0.1, filter: ['bandpass', 900, 4] }); break;
      case 'loon': T({ dur: 2.8, type: 'sine', gain: 0.14, curve: [520, 780, 1040, 1000, 780, 1040, 1020] , vib: 6, vibF: 6 }); break;
      case 'owl': for (let i = 0; i < 4; i++) T({ t: [0, 0.35, 0.6, 1.3][i], f0: 340, f1: 300, dur: [0.3, 0.2, 0.5, 0.6][i], type: 'sine', gain: 0.12 }); break;
      case 'chickadee': T({ f0: 3900, dur: 0.35, type: 'sine', gain: 0.06 }); T({ t: 0.4, f0: 3300, dur: 0.4, type: 'sine', gain: 0.06 }); break;
      case 'sparrow': for (let i = 0; i < 6; i++) T({ t: i * 0.09, f0: 3000 + Math.random() * 2500, f1: 2500 + Math.random() * 2000, dur: 0.07, type: 'sine', gain: 0.035 }); T({ t: 0.6, dur: 0.6, type: 'sine', gain: 0.04, curve: [4200, 3800, 4400, 3600, 4000], vib: 300, vibF: 25 }); break;
      case 'thrush': T({ dur: 1.0, type: 'sine', gain: 0.05, curve: [2200, 2600, 2400, 3000, 2800, 3400, 3200] , vib: 80, vibF: 18 }); break;
      case 'woodpecker': for (let i = 0; i < 16; i++) N({ t: i * 0.045, dur: 0.02, f: 1600, q: 5, gain: 0.12 }); break;
    }
  }

  // ---------- engines
  engineProf(kind) { return { truck: [28, 0.5, 0.18], diesel: [22, 0.4, 0.22], oldDiesel: [19, 0.45, 0.26], atv: [45, 1.1, 0.13], bike: [55, 1.3, 0.12], sled: [50, 1.2, 0.13], sxs: [38, 0.9, 0.15], outboard: [66, 1.5, 0.16], inboard: [34, 0.75, 0.2], plane: [30, 0.8, 0.24], hellcat: [24, 1.7, 0.6], camino: [21, 2.0, 1.15], pontiac: [15.5, 1.35, 0.85], harley: [26, 1.25, 0.55], hemi: [13.5, 1.55, 1.0], vw: [36, 1.0, 0.24], donk: [17, 1.1, 0.75], rail: [44, 1.7, 0.3] }[kind] || [30, 0.6, 0.16]; } // [pitch, brightness, loudness]
  // An engine from recordings at three speeds, blended by the revs and opened up by the throttle, with blower whine, turbo whistle and overrun pops on top
  packEngine(kind) {
    const ctx = this.ctx, [fam, pitch] = MOTORS[kind] || MOTORS.truck, at = ENGINE_RPM[fam], loud = this.engineProf(kind)[2], now = ctx.currentTime;
    const lp = ctx.createBiquadFilter(), out = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.5; out.gain.value = 0; lp.connect(out); out.connect(this.sfx);
    const lay = at.map((rpm, i) => { const s = this.loopSource(`e_${fam}${i}`), g = ctx.createGain(); g.gain.value = 0; s.connect(g); g.connect(lp); s.start(now, s.loopStart + Math.random() * 0.4); return { s, g, rpm }; }); const extra = [];
    const osc = (type, f, q) => { const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = type; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; o.connect(b); b.connect(g); g.connect(out); o.start(); extra.push(o); return { o, g }; };
    const blower = kind === 'hellcat' || kind === 'camino' ? osc('sawtooth', 3200, 1.6) : null, turbo = kind === 'oldDiesel' || kind === 'diesel' ? osc('sine', 3000, 0.5) : null, pops = ['v8', 'v8hot', 'vtwin'].includes(fam); let lastThr = 0, popAt = 0, wob = 0;
    return { kind, lp, out, set: (rpm, throttle, on) => {
      const t = ctx.currentTime, x = clamp((rpm - 0.15) / 0.85, -0.15, 1.35); wob += (Math.random() - 0.5) * 0.02 - wob * 0.12; const R = at[0] + x * (at[2] * 1.12 - at[0]) + at[0] * wob * (1 - clamp(x, 0, 1));
      const lr = Math.log(Math.max(R, 200)); lay.forEach((l, i) => { const a = i ? Math.log(at[i - 1]) : -1e9, m = Math.log(l.rpm), b = i < 2 ? Math.log(at[i + 1]) : 1e9; const w = lr < m ? (i ? clamp((lr - a) / (m - a), 0, 1) : 1) : (i < 2 ? clamp((b - lr) / (b - m), 0, 1) : 1); l.g.gain.setTargetAtTime(Math.sin(w * Math.PI / 2), t, 0.04); l.s.playbackRate.setTargetAtTime(clamp(R / l.rpm, 0.3, 3) * pitch, t, 0.05); });
      lp.frequency.setTargetAtTime(750 + throttle * 6500 + clamp(x, 0, 1) * 2600, t, 0.06); out.gain.setTargetAtTime(on ? loud * 4.2 * (0.55 + throttle * 0.55 + clamp(x, 0, 1) * 0.12) : 0, t, 0.08);
      if (blower) { const k = kind === 'camino' ? 1.7 : 1; blower.o.frequency.setTargetAtTime(700 + clamp(x, 0, 1.3) * 3300, t, 0.1); blower.g.gain.setTargetAtTime(on ? k * (0.004 + clamp(x, 0, 1.3) * (0.02 + throttle * 0.13)) : 0, t, 0.12); }
      if (turbo) { turbo.o.frequency.setTargetAtTime(1500 + clamp(x, 0, 1.2) * 2600 + throttle * 900, t, 0.3); turbo.g.gain.setTargetAtTime(on ? 0.002 + clamp(x, 0, 1) * throttle * 0.035 : 0, t, 0.35); }
      if (pops && on && lastThr > 0.55 && throttle < 0.15 && x > 0.25 && t > popAt) { popAt = t + 0.6; const n = 2 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) this.burst({ t: 0.05 + i * 0.07 + Math.random() * 0.06, dur: 0.06, f: 260 + Math.random() * 500, q: 0.8, gain: Math.min(1, loud) * (0.5 + Math.random() * 0.5) }); } lastThr = throttle;
    }, stop: () => { out.gain.setTargetAtTime(0, ctx.currentTime, 0.1); setTimeout(() => { for (const l of lay) l.s.stop(); for (const o of extra) o.stop(); out.disconnect(); }, 600); } };
  }
  makeEngine(kind) {
    if (!this.ready) return null; if (this.pack) return this.packEngine(kind); const ctx = this.ctx;
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; const o2 = ctx.createOscillator(); o2.type = 'square';
    const nz = ctx.createBufferSource(); nz.buffer = this.brown; nz.loop = true;
    const shaper = ctx.createWaveShaper(); const c = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 2.5); } shaper.curve = c;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
    const g1 = ctx.createGain(); g1.gain.value = 0.35; const g2 = ctx.createGain(); g2.gain.value = 0.2; const gn = ctx.createGain(); gn.gain.value = 0.5;
    o1.connect(g1); o2.connect(g2); nz.connect(gn); g1.connect(shaper); g2.connect(shaper); gn.connect(lp); shaper.connect(lp);
    const out = ctx.createGain(); out.gain.value = 0; lp.connect(out); out.connect(this.sfx);
    o1.start(); o2.start(); nz.start();
    const prof = this.engineProf(kind);
    // old mechanical-injection inline-six: amplitude-modulated "clatter" + turbo spool whistle
    let clat = null, turbo = null, tg = null, cg = null;
    if (kind === 'oldDiesel') {
      clat = ctx.createOscillator(); clat.type = 'square'; cg = ctx.createGain(); cg.gain.value = 0;
      const clatDepth = ctx.createGain(); clatDepth.gain.value = 0.5; clat.connect(clatDepth); clatDepth.connect(cg.gain);
      const tick = ctx.createBufferSource(); tick.buffer = this.brown; tick.loop = true; const hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 1800; hp.Q.value = 1.2;
      tick.connect(hp); hp.connect(cg); cg.connect(out); tick.start(); clat.start(); clat._tick = tick;
      turbo = ctx.createOscillator(); turbo.type = 'sine'; tg = ctx.createGain(); tg.gain.value = 0; turbo.connect(tg); tg.connect(out); turbo.start();
    }
    // 1968 Pontiac 400 V8 with a hot cam and dual exhaust: a lumpy, uneven idle that smooths into a deep roar, crackle and pops off the throttle
    let lope = null, ld = null, bg = null, lastThr = 0, popAt = 0;
    if (kind === 'pontiac' || kind === 'harley' || kind === 'hemi' || kind === 'donk') {
      bg = ctx.createGain(); bg.gain.value = 0.7; lp.disconnect(out); lp.connect(bg); bg.connect(out);
      lope = ctx.createOscillator(); lope.type = 'sine'; ld = ctx.createGain(); ld.gain.value = 0.4; lope.connect(ld); ld.connect(bg.gain); lope.frequency.value = 7; lope.start();
    }
    // supercharged V8 (Hellcat): loud, deep, with an overdriven blower whine on top
    let whine = null, wg = null, rumble = null;
    if (kind === 'hellcat' || kind === 'camino') {
      whine = ctx.createOscillator(); whine.type = 'sawtooth'; wg = ctx.createGain(); wg.gain.value = 0; const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 3200; wf.Q.value = 2; whine.connect(wf); wf.connect(wg); wg.connect(out); whine.start();
      rumble = ctx.createOscillator(); rumble.type = 'square'; const rg = ctx.createGain(); rg.gain.value = kind === 'camino' ? 0.6 : 0.35; rumble.connect(rg); rg.connect(shaper); rumble.start();
    }
    return { o1, o2, lp, out, prof, kind, set: (rpm, throttle, on) => {
      const t = ctx.currentTime; const f = prof[0] * (0.6 + rpm * 2.2);
      o1.frequency.setTargetAtTime(f, t, 0.05); o2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
      lp.frequency.setTargetAtTime(300 + throttle * 1400 * prof[1] + rpm * 700, t, 0.05);
      out.gain.setTargetAtTime(on ? prof[2] * (0.6 + throttle * 0.6) : 0, t, 0.08);
      if (lope) {
        lope.frequency.setTargetAtTime(6.5 + rpm * 30, t, 0.08); ld.gain.setTargetAtTime(0.42 * (1 - Math.min(1, rpm * 0.75)) + 0.08 + (throttle < 0.1 ? 0.1 : 0), t, 0.1);
        if (on && lastThr > 0.55 && throttle < 0.15 && rpm > 0.3 && ctx.currentTime > popAt) { popAt = ctx.currentTime + 0.5; const n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) this.burst({ t: 0.04 + i * (0.05 + Math.random() * 0.09), dur: 0.05 + Math.random() * 0.05, f: 150 + Math.random() * 260, q: 1.2, gain: 0.5 + Math.random() * 0.4, buf: this.brown }); }
        lastThr = throttle;
      }
      if (whine) { whine.frequency.setTargetAtTime(1500 + rpm * 3800 + throttle * 1200, t, 0.12); wg.gain.setTargetAtTime(on ? (kind === 'camino' ? 0.06 + rpm * throttle * 0.5 : 0.03 + rpm * throttle * 0.28) : 0, t, 0.15); rumble.frequency.setTargetAtTime(f * 0.25, t, 0.05); }
      if (clat) {
        clat.frequency.setTargetAtTime(f * 3, t, 0.05); // six cylinders firing per two revs
        cg.gain.setTargetAtTime(0.9 - rpm * 0.4, t, 0.1);
        turbo.frequency.setTargetAtTime(1400 + rpm * 2600 + throttle * 900, t, 0.25); // spool lags behind the pedal
        tg.gain.setTargetAtTime(0.008 + rpm * throttle * 0.05, t, 0.3);
      }
    }, stop: () => { const t = ctx.currentTime; out.gain.setTargetAtTime(0, t, 0.1); setTimeout(() => { try { o1.stop(); o2.stop(); nz.stop(); if (clat) { clat.stop(); clat._tick.stop(); turbo.stop(); } if (whine) { whine.stop(); rumble.stop(); } if (lope) lope.stop(); } catch (e) {} }, 600); } };
  }
  startEngine(kind) { if (!this.ok()) return; if (this.pack) { const L = Math.min(1.1, this.engineProf(kind)[2] * 1.6 + 0.15); this.play('starter', { gain: 0.5 + L * 0.5, rate: kind === 'diesel' || kind === 'oldDiesel' ? 0.8 : kind === 'bike' || kind === 'atv' ? 1.25 : 1 }); for (let i = 0; i < 5; i++) this.burst({ t: 0.72 + i * 0.09, dur: 0.16, f: 150 + i * 25, q: 0.8, gain: L * (0.9 - i * 0.12), buf: this.brown }); return; } if (kind === 'rail') { for (let i = 0; i < 8; i++) this.burst({ t: i * 0.07, dur: 0.08, f: 320, q: 1, gain: 0.35, buf: this.brown }); this.tone({ f0: 80, f1: 300, dur: 0.9, type: 'sawtooth', gain: 0.1, filter: ['lowpass', 1500] }); return; } if (kind === 'pontiac' || kind === 'harley' || kind === 'hemi' || kind === 'donk') { for (let i = 0; i < 9; i++) this.burst({ t: i * 0.1, dur: 0.09, f: 110, q: 2, gain: 0.3, buf: this.brown }); this.tone({ f0: 70, f1: 95, dur: 0.9, type: 'sawtooth', gain: 0.07, filter: ['lowpass', 420] }); for (let i = 0; i < 7; i++) this.burst({ t: 0.95 + i * 0.11, dur: 0.16, f: 130, q: 1, gain: 0.8 - i * 0.07, buf: this.brown }); this.tone({ t: 0.95, f0: 40, f1: 95, dur: 1.5, type: 'sawtooth', gain: 0.34, filter: ['lowpass', 520] }); return; } if (kind === 'hellcat' || kind === 'camino') { const big = kind === 'camino' ? 1.7 : 1; for (let i = 0; i < 12; i++) this.burst({ t: i * 0.09, dur: 0.14, f: 240, q: 1, gain: 0.55 * big, buf: this.brown }); this.tone({ f0: 45, f1: 180, dur: 1.6, type: 'sawtooth', gain: 0.3 * big, filter: ['lowpass', 900] }); this.tone({ f0: 90, f1: 380, dur: 1.2, type: 'square', gain: 0.1, filter: ['lowpass', 1400] }); return; } const d = 0.9; for (let i = 0; i < 6; i++) this.burst({ t: i * 0.11, dur: 0.1, f: 400, q: 1, gain: 0.25, buf: this.brown }); this.tone({ f0: 60, f1: 120, dur: d, type: 'sawtooth', gain: 0.08, filter: ['lowpass', 500] }); }

  // ---------- per-frame ambience
  update(dt) {
    if (!this.ok()) return;
    const g = this.game, ctx = this.ctx, cam = g.camera, L = ctx.listener;
    const p = cam.position; const f = cam.getWorldDirection(this._f || (this._f = cam.position.clone()));
    if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
    const W = g.weather, pl = g.player; const inside = pl.interior && !pl.interior.porch; const inVeh = !!pl.vehicle;
    const hush = g.cryptids?.hush || 0, shelter = (inside ? 0.15 : inVeh ? 0.35 : 1) * (1 - 0.7 * hush); this.setLoop('dread', hush * hush * 0.55, 1.5); // something is near: the wind drops and a low rumble comes up
    const wind = clamp(W.windSpeed / 50, 0.05, 1.3);
    const alt = clamp((p.y - g.terrain.townH) / 300, 0, 1);
    this.setLoop('wind', (0.05 + wind * 0.35 + alt * 0.15) * shelter);
    this.loops.wind.filters.frequency?.setTargetAtTime?.(500 + wind * 900, ctx.currentTime, 0.5);
    this.setLoop('gust', (0.04 + wind * 0.4 * (0.5 + 0.5 * Math.sin(performance.now() * 0.0006))) * shelter);
    this.setLoop('rain', W.cur.rain * 0.35 * (inside || inVeh ? 0.15 : 1));
    this.setLoop('roof', W.cur.rain * (inside || inVeh ? 0.9 : 0));
    // creek proximity
    const r = g.terrain.riverNear(p.x, p.z); const cd = r ? r.d : 1e9;
    this.setLoop('creek', clamp(1 - cd / 70, 0, 1) * 0.35 * (inside ? 0.2 : 1));
    if (this.pack) { // crickets on warm nights, surf on the bay, frogs round the bogs
      const h = g.time.hour, night = h > g.time.sunset + 0.2 || h < g.time.sunrise - 0.3, warm = g.time.season !== 'winter' && W.cur.rain < 0.2 && W.cur.snow < 0.1, home = !g.regions || g.regions.at === 'A';
      this.setLoop('crickets', night && warm ? 0.32 * shelter : 0, 2); const off = (p.x - OCEAN.ax) * OCEAN.nx + (p.z - OCEAN.az) * OCEAN.nz; this.setLoop('sea', home ? clamp(1 + (off + 20) / 130, 0, 1) * 0.9 * shelter : 0, 1);
      if (home && !inside && h > g.time.sunrise - 0.4 && h < g.time.sunrise + 2 && g.property?.upgrades?.has('coop')) { this.crow = (this.crow ?? 4) - dt; const o = g.property.origin; if (this.crow <= 0) { this.crow = rand(14, 40); const S = g.property.spot('coop'); if (Math.hypot(p.x - o.x - S.x, p.z - o.z - S.z) < 260) this.animal(Math.random() < 0.7 ? 'rooster' : 'hen', { x: o.x + S.x, y: o.y + 1, z: o.z + S.z }); } } // the coop's rooster is up before you are
      let bog = 0; if (night && warm && home) for (const S of g.terrain.swamps || []) bog = Math.max(bog, clamp(1 - (Math.hypot(p.x - S.x, p.z - S.z) - (S.r || 60)) / 90, 0, 1)); this.setLoop('frogs', bog * 0.3 * shelter, 1.5);
    }
    // store room tone
    const store = inside && pl.interior.store;
    this.setLoop('room', store ? 0.18 : inside ? 0.08 : 0); this.setLoop('hum', store ? 0.006 : 0);
    // fire crackle
    const fireD = g.camp?.nearestFire(p)?.dist ?? 1e9; const fireV = clamp(1 - fireD / 12, 0, 1);
    this.setLoop('fire', fireV * 0.12);
    this.fireT -= dt; if (fireV > 0 && this.fireT <= 0) { this.fireT = rand(0.05, 0.4); this.burst({ dur: 0.03, f: 2000 + Math.random() * 3000, q: 2, gain: 0.15 * fireV }); }
    // birds & ambient wildlife calls
    this.nextBird -= dt;
    if (hush > 0.2) this.nextBird = Math.max(this.nextBird, 3); // and the birds stop
    if (this.nextBird <= 0 && !inside) {
      const h = g.time.hour, day = h > g.time.sunrise - 0.5 && h < g.time.sunset + 0.3, rainy = W.cur.rain > 0.3 || W.cur.snow > 0.5;
      const ang = Math.random() * 6.28, dist = rand(20, 80); const pos = { x: p.x + Math.cos(ang) * dist, y: p.y + rand(3, 12), z: p.z + Math.sin(ang) * dist };
      const nearLake = Math.hypot(p.x + 540, p.z + 110) < 450;
      const winter = g.time.season === 'winter';
      if (day && !rainy) {
        const dawn = Math.abs(h - g.time.sunrise - 1) < 1.5 ? 1.8 : 1;
        this.animal(pick(winter ? ['chickadee', 'raven', 'chickadee', 'woodpecker'] : ['sparrow', 'chickadee', 'thrush', 'sparrow', 'raven', 'woodpecker', 'thrush']), pos);
        this.nextBird = rand(2.5, 9) / dawn;
      } else if (!day) {
        if (nearLake && !winter && Math.random() < 0.4) this.animal('loon', pos); else if (Math.random() < 0.5) this.animal('owl', pos);
        this.nextBird = rand(12, 35);
      } else this.nextBird = rand(10, 20);
      if (nearLake && day && !winter && Math.random() < 0.08) this.animal('loon', pos);
    }
  }
}
