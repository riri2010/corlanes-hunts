// CRZY 98.1 "The Northern Howl" — procedurally generated, original industrial hard rock.
// Distorted power-chord riffs, drum machine, bass, and B-movie synth leads. Every song is generated from a seed.
import { mulberry32 } from './utils.js';

const ADJ = ['Gravel Road', 'Black Spruce', 'Chrome', 'Diesel', 'Midnight', 'Muskeg', 'Iron Moose', 'Two-Stroke', 'Wolfpack', 'Bonfire', 'Hellbender', 'Northern', 'Graveyard Shift', 'Rusted', 'Electric', 'Backwoods', 'Thunderhead', 'Frostbite'];
const NOUN = ['Demon', 'Witch', 'Séance', 'Revival', 'Freakshow', 'Machine', 'Hymn', 'Stomp', 'Creature', 'Carnival', 'Overdrive', 'Ritual', 'Boogie', 'Howl', 'Highway', 'Voodoo', 'Monster Truck', 'Phantom'];
const BANDS = ['Rust Prophets', 'Black Fly Revival', 'Two-Stroke Coven', 'The Muskeg Monsters', 'Hellbillies of the North', 'Spruce Goblin', 'Chrome Elk', 'Gravedigger Choir', 'The Diesel Saints', 'Northern Howl Machine'];
const DJ = ['CRZY 98.1, The Northern Howl. Rock for the backroads.', 'Fireweed Flats forecast? Loud. Turn it up.', 'This one goes out to everybody hauling a moose home tonight.', 'CRZY 98.1: brought to you by Corlanes Sporting Goods. Tell Greg we said hi.', 'Northern Ridge Powersports: side-by-sides in stock. Now back to the noise.', "If you hit a deer on 77, that's not hunting, that's insurance.", 'Coming up: more riffs than a logging camp has mosquitoes.'];
const SCALE = [0, 3, 5, 6, 7, 10, 12];

export class RockRadio {
  constructor(audio) { this.audio = audio; this.on = false; this.route = 'off'; this.song = null; this.vol = 1; this.songIndex = 0; this.seed = (Math.random() * 1e9) | 0; this.listeners = []; this.timer = null; }
  init() {
    const a = this.audio; if (!a.ready || this.out) return; const ctx = this.ctx = a.ctx;
    this.out = ctx.createGain(); this.out.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 5; comp.attack.value = 0.005; comp.release.value = 0.12;
    this.mix = ctx.createGain(); this.mix.gain.value = 1; this.mix.connect(comp); comp.connect(this.out);
    this.carG = ctx.createGain(); this.carG.gain.value = 0; this.out.connect(this.carG); this.carG.connect(a.musicBus);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.45;
    this.storeG = ctx.createGain(); this.storeG.gain.value = 0; this.out.connect(bp); bp.connect(this.storeG);
    this.storePan = ctx.createPanner(); this.storePan.panningModel = 'equalpower'; this.storePan.refDistance = 3; this.storePan.rolloffFactor = 1.6; this.storeG.connect(this.storePan); this.storePan.connect(a.musicBus);
    // guitar amp chains (L/R)
    const curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 18) * 0.9 + Math.tanh(x * 4) * 0.1; }
    this.amps = [-0.7, 0.7].map((pan) => {
      const inp = ctx.createGain(); inp.gain.value = 1.4;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110;
      const ws = ctx.createWaveShaper(); ws.curve = curve; ws.oversample = '4x';
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200; lp.Q.value = 0.8;
      const scoop = ctx.createBiquadFilter(); scoop.type = 'peaking'; scoop.frequency.value = 650; scoop.Q.value = 1; scoop.gain.value = -6;
      const pres = ctx.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 2200; pres.Q.value = 1.2; pres.gain.value = 4;
      const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 6000;
      const g = ctx.createGain(); g.gain.value = 0.16; const p = ctx.createStereoPanner(); p.pan.value = pan;
      inp.connect(hp); hp.connect(ws); ws.connect(lp); lp.connect(scoop); scoop.connect(pres); pres.connect(lp2); lp2.connect(g); g.connect(p); p.connect(this.mix);
      return { inp, lp };
    });
    this.noise = a.noise;
  }
  setRoute(route, pos) {
    this.init(); if (!this.out) return; const t = this.ctx.currentTime;
    this.route = route;
    this.carG.gain.setTargetAtTime(route === 'car' || route === 'menu' ? (route === 'menu' ? 0.8 : 1) : 0, t, 0.15);
    this.storeG.gain.setTargetAtTime(route === 'store' ? 0.5 : 0, t, 0.3);
    if (pos) { this.storePan.positionX.value = pos.x; this.storePan.positionY.value = pos.y; this.storePan.positionZ.value = pos.z; }
    const want = route !== 'off';
    if (want && !this.on) this.start(); else if (!want && this.on) this.stop();
  }
  start() { if (!this.out) return; this.on = true; if (!this.song) this.newSong(); this.nextTime = this.ctx.currentTime + 0.1; this.timer = setInterval(() => this.schedule(), 30); }
  stop() { this.on = false; clearInterval(this.timer); this.timer = null; }
  skip() { if (!this.out) return; this.newSong(); this.nextTime = this.ctx.currentTime + 0.3; }
  onSong(fn) { this.listeners.push(fn); }

  newSong() {
    const r = mulberry32(this.seed + this.songIndex++ * 7919);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const bpm = 98 + Math.floor(r() * 32); const tune = pick([0, -2, -3, -1]);
    const root = 82.41 * Math.pow(2, tune / 12) / 2 * 2; // low E-ish
    const mkRiff = (density, mutedBias) => {
      const steps = []; for (let i = 0; i < 32; i++) steps.push(null);
      for (let i = 0; i < 32; i++) {
        if (i % 16 === 0) { steps[i] = { n: 0, len: 2, mute: false }; continue; }
        if (r() < density) {
          if (r() < mutedBias) steps[i] = { n: 0, len: 1, mute: true };
          else { const n = pick(SCALE); const len = 1 + Math.floor(r() * 3); steps[i] = { n, len, mute: false }; i += len - 1; }
        }
      }
      return steps;
    };
    const prog = pick([[0, 0, 3, 5], [0, 10, 8, 7], [0, 5, 3, 6], [0, 3, 10, 7], [0, 7, 5, 3]]);
    const lead = []; for (let i = 0; i < 16; i++) lead.push(r() < 0.5 ? null : pick([12, 15, 17, 18, 19, 22, 24]));
    const song = {
      title: `${pick(ADJ)} ${pick(NOUN)}`, band: pick(BANDS), bpm, root,
      riffA: mkRiff(0.75, 0.65), riffB: mkRiff(0.6, 0.4), prog, lead, swing: r() < 0.3 ? 0.08 : 0,
      drumStyle: pick(['rock', 'industrial', 'gallop']), dj: pick(DJ),
      sections: [['intro', 4], ['verse', 8], ['chorus', 8], ['verse', 8], ['chorus', 8], ['break', 4], ['chorus', 8], ['outro', 2]],
    };
    song.totalBars = song.sections.reduce((a, s) => a + s[1], 0); song.bar = 0; song.step = 0;
    this.song = song; for (const fn of this.listeners) fn(song);
  }
  section(bar) { let b = bar; for (const [name, n] of this.song.sections) { if (b < n) return { name, barIn: b, len: n }; b -= n; } return { name: 'end', barIn: 0, len: 1 }; }
  schedule() {
    if (!this.on || !this.song) return; const ctx = this.ctx; const s = this.song; const spb = 60 / s.bpm / 4; // seconds per 16th
    while (this.nextTime < ctx.currentTime + 0.18) {
      const sec = this.section(s.bar);
      if (sec.name === 'end') { this.newSong(); this.nextTime += 1.2; return; }
      const t = this.nextTime + (s.step % 2 ? s.swing * spb : 0);
      this.playStep(t, sec, s.step, spb);
      s.step++; if (s.step >= 16) { s.step = 0; s.bar++; }
      this.nextTime += spb;
    }
  }
  playStep(t, sec, step, spb) {
    const s = this.song; const name = sec.name; const barIn = sec.barIn; const st32 = (barIn % 2) * 16 + step;
    // ---- drums
    const style = s.drumStyle; const half = name === 'break';
    const kick = name === 'intro' && barIn < 2 ? false : style === 'industrial' ? step % 4 === 0 : style === 'gallop' ? [0, 3, 4, 8, 11, 12].includes(step) : [0, 6, 8, 10].includes(step) || (step === 14 && barIn % 2);
    const snare = half ? step === 8 : (step === 4 || step === 12);
    if (kick && !(half && step % 8)) this.kick(t);
    if (snare && !(name === 'intro' && barIn < 2)) this.snare(t);
    if (name !== 'break' || step % 4 === 2) { if (style === 'industrial' || name === 'chorus') this.hat(t, step % 4 === 2 ? 0.12 : 0.06, false); else if (step % 2 === 0) this.hat(t, 0.08, step % 4 === 2 && name === 'chorus'); }
    if (step === 0 && (barIn === 0 && name !== 'verse' || name === 'chorus' && barIn % 4 === 0)) this.crash(t);
    if (barIn === sec.len - 1 && step >= 12 && name !== 'outro') this.tom(t, 160 - (step - 12) * 25);
    // ---- guitars + bass
    if (name === 'verse' || name === 'intro' || name === 'outro') {
      const n = s.riffA[st32]; if (n) { const muted = n.mute; this.guitar(t, n.n, muted ? spb * 0.9 : spb * n.len * 0.95, muted, name === 'intro' ? 900 : null); this.bass(t, n.n, spb * (muted ? 1 : n.len)); }
      if (name === 'outro' && barIn === 1 && step === 0) this.guitar(t, 0, spb * 14, false);
    } else if (name === 'chorus') {
      const chord = s.prog[Math.floor(barIn) % 4];
      if (step % 2 === 0) { const ring = step === 0 || step === 8; this.guitar(t, chord, ring ? spb * 7.5 : spb * 1.6, !ring && step % 4 === 2); this.bass(t, chord, spb * 2); }
      if (s.lead[step] && barIn % 2 === 1) this.lead(t, s.lead[step] + chord, spb * 2);
    } else if (name === 'break') {
      const n = s.riffB[st32]; if (n && st32 % 2 === 0) this.bass(t, n.n, spb * 2);
      if (step === 0) this.theremin(t, s.lead.filter(Boolean)[barIn % 4] || 12, spb * 15);
      if (barIn >= 2) { const m = s.riffB[st32]; if (m) this.guitar(t, m.n, spb * (m.mute ? 0.9 : m.len), m.mute, 1600); }
    }
  }
  env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  kick(t) { const c = this.ctx; const o = c.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); const g = c.createGain(); this.env(g, t, 0.002, 1.0, 0.38); o.connect(g); g.connect(this.mix); o.start(t); o.stop(t + 0.4); this.nz(t, 0.02, 3000, 0.25, 'bandpass'); }
  snare(t) { this.nz(t, 0.22, 1900, 0.55, 'bandpass', 0.7); this.nz(t, 0.12, 5000, 0.2, 'highpass'); const c = this.ctx; const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.08); const g = c.createGain(); this.env(g, t, 0.001, 0.35, 0.12); o.connect(g); g.connect(this.mix); o.start(t); o.stop(t + 0.15); }
  hat(t, v, open) { this.nz(t, open ? 0.25 : 0.04, 8000, v, 'highpass'); }
  crash(t) { this.nz(t, 1.6, 5500, 0.22, 'highpass'); }
  tom(t, f) { const c = this.ctx; const o = c.createOscillator(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.2); const g = c.createGain(); this.env(g, t, 0.002, 0.5, 0.25); o.connect(g); g.connect(this.mix); o.start(t); o.stop(t + 0.3); }
  nz(t, dur, f, v, type, q = 1) { const c = this.ctx; const s = c.createBufferSource(); s.buffer = this.noise; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); this.env(g, t, 0.001, v, dur); s.connect(b); b.connect(g); g.connect(this.mix); s.start(t, Math.random()); s.stop(t + dur + 0.02); }
  guitar(t, semi, dur, muted, filt = null) {
    const c = this.ctx; const f = this.song.root * Math.pow(2, semi / 12);
    this.amps.forEach((amp, side) => {
      const g = c.createGain(); const peak = muted ? 0.5 : 0.42; const d = muted ? Math.min(dur, 0.13) : dur;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004); g.gain.setTargetAtTime(peak * 0.6, t + 0.02, 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.05);
      let node = g;
      if (muted || filt) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = filt || 700; g.connect(lp); node = lp; }
      node.connect(amp.inp);
      for (const [mult, det] of [[1, 0], [1.4983, 3], [2, -4]]) { if (muted && mult === 2) continue; const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * mult; o.detune.value = det + (side ? 7 : -7); o.connect(g); o.start(t); o.stop(t + d + 0.08); }
    });
  }
  bass(t, semi, dur) { const c = this.ctx; const f = this.song.root / 2 * Math.pow(2, semi / 12); const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const o2 = c.createOscillator(); o2.type = 'square'; o2.frequency.value = f / 2; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; const g = c.createGain(); this.env(g, t, 0.005, 0.42, dur + 0.05); o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.mix); o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1); }
  lead(t, semi, dur) { const c = this.ctx; const f = this.song.root * 2 * Math.pow(2, semi / 12); const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; const g = c.createGain(); this.env(g, t, 0.01, 0.06, dur); o.connect(lp); lp.connect(g); g.connect(this.mix); o.start(t); o.stop(t + dur + 0.05); }
  theremin(t, semi, dur) { const c = this.ctx; const f = this.song.root * 4 * Math.pow(2, semi / 12); const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f * 0.7, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.4); const l = c.createOscillator(); l.frequency.value = 6; const lg = c.createGain(); lg.gain.value = f * 0.025; l.connect(lg); lg.connect(o.frequency); const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.3); g.gain.setValueAtTime(0.12, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(this.mix); o.start(t); l.start(t); o.stop(t + dur + 0.05); l.stop(t + dur + 0.05); }
}
