// The jump scare: when a monster grabs you, its face is suddenly right in front of yours. It stares, head tilting, for half a second,
// then its jaw drops open and it lunges at the screen with its arms out, a scream, a red flash and a shaking picture.
// Then the normal "caught" scene (blackout, damage, waking up elsewhere) plays.
import * as THREE from 'three';
import { Creature, LOOK } from '../entities/creature.js';

const KIND = { cocainebear: 'bearroar' };
const STARE = 0.6, LUNGE = 0.22, HOLD = 0.62;

export class Jumpscare {
  constructor(game) {
    this.g = game; this.busy = false; this.t = 0; this.bodies = {};
    const el = this.el = document.createElement('div'); el.id = 'jumpscare';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:60;opacity:0;background:radial-gradient(ellipse at center,rgba(255,0,0,0) 35%,rgba(140,0,0,.6) 78%,rgba(20,0,0,.95) 100%);mix-blend-mode:normal';
    document.body.appendChild(el); this.canvas = document.getElementById('c');
  }
  // screen-only scare for monsters that are already on top of you
  fx(len = 1.0) { this.fxT = len; this.fxLen = len; this.scream('roar'); }
  scream(kind) { const a = this.g.audio; a?.animal(kind, null, 2); a?.tone?.({ f0: 700, f1: 2200, dur: 0.7, type: 'sawtooth', gain: 0.28, filter: ['bandpass', 1600, 1.5] }); a?.tone?.({ f0: 60, f1: 40, dur: 0.6, type: 'square', gain: 0.3, filter: ['lowpass', 300] }); }
  patchFx(id, method) { const m = this.g[id]; if (!m || m['_fx' + method]) return; m['_fx' + method] = true; const orig = m[method].bind(m); m[method] = (...a) => { this.fx(1.0); return orig(...a); }; }
  patch(id) { const m = this.g[id]; if (!m || !m.caught || m._scarePatched) return; m._scarePatched = true; const orig = m.caught.bind(m); m.caught = () => { if (this.busy) return; this.play(id, m, orig); }; }
  play(id, ent, done) {
    const g = this.g; this.busy = true; this.t = 0; this.id = id; this.done = done; this.ent = ent; this.lunged = false;
    const b = this.body = this.bodies[id] ||= new Creature(id); g.scene.add(b.group); this.onTop(b); b.group.visible = true; b.s.reach = 0; b.s.roar = 0; b.s.jaw = 0; b.roarT = 0;
    g.audio?.animal('heartbeat', null, 1.4);
  }
  // the face is drawn after the world, over anything standing in the way (a boulder or a snowbank must not hide it)
  onTop(b) {
    if (b._top || !b.ready) return; b._top = true; let first = true;
    b.group.traverse((o) => { if (!o.isMesh && !o.isSprite) return; o.renderOrder += 50; if (first && o.isMesh) { first = false; o.renderOrder = 49; const f = o.onBeforeRender; o.onBeforeRender = (r, ...q) => { r.clearDepth(); f.call(o, r, ...q); }; } });
  }
  // puts the monster's head `dist` metres in front of your eyes, looking at you
  place(dt, dist, k, shake) {
    const b = this.body, cam = this.g.camera, L = LOOK[this.id]; if (!b?.ready) return; const f = cam.getWorldDirection(new THREE.Vector3()), G = b.group; f.y *= 0.4; f.normalize();
    G.position.set(0, 0, 0); G.rotation.set(0, Math.atan2(-f.x, -f.z), 0); G.updateMatrixWorld(true);
    const look = b.headPos().addScaledVector(f, -2); b.animate(dt, { speed: 0, look, jaw: k, reach: k, roar: k > 0 ? 0.4 : 0, crouch: k > 0 ? 0 : 0.3, night: 1, camDist: 1, lit: (0.32 - 0.1 * k) * (b.L.scareLit || 1), quad: 0 });
    const h = b.headPos(), j = () => (Math.random() - 0.5) * shake; h.y += (L.faceUp ?? 0.05) * b.H / 3; const d = dist * (L.faceDist || 1);
    G.position.set(cam.position.x + f.x * d - h.x + j(), cam.position.y + f.y * d - h.y + j(), cam.position.z + f.z * d - h.z + j());
    G.rotation.z = Math.sin(this.t * 2.6) * 0.05 * (1 - k); G.updateMatrixWorld(true);
  }
  update(dt) {
    dt = Math.min(dt, 0.1); const T = (v) => { if (this.canvas) this.canvas.style.transform = v; };
    if (!this.busy) {
      if (this.fxT > 0) { this.fxT -= dt; const k = Math.max(0, this.fxT / this.fxLen), j = 18 * k; this.el.style.opacity = String(Math.min(1, 0.25 + k * 0.9)); T(`translate(${(Math.random() - 0.5) * j}px,${(Math.random() - 0.5) * j}px) scale(${1 + k * 0.12})`); if (this.fxT <= 0) { this.el.style.opacity = '0'; T(''); } }
      return;
    }
    this.t += dt || 0.016; const t = this.t; if (this.ent?.model) this.ent.model.visible = false; let dist, k = 0, shake, flash, zoom;
    if (t < STARE) { const q = t / STARE; dist = 2.1 - 0.75 * q; shake = 0.004; flash = 0.25 + q * 0.2; zoom = 1.02; }
    else { if (!this.lunged) { this.lunged = true; this.scream(KIND[this.id] || 'roar'); } const q = Math.min(1, (t - STARE) / LUNGE); k = 1; dist = 1.35 - 0.6 * q * q; shake = 0.03 + 0.02 * q; flash = 0.75 + 0.25 * Math.sin(t * 55); zoom = 1.03 + 0.07 * q; }
    this.place(dt, dist, k, shake);
    this.el.style.opacity = String(Math.min(1, flash)); const j = k * 16; T(`translate(${(Math.random() - 0.5) * j}px,${(Math.random() - 0.5) * j}px) scale(${zoom})`);
    if (t >= STARE + LUNGE + HOLD) this.end();
  }
  end() {
    this.busy = false; this.el.style.opacity = '0'; if (this.canvas) this.canvas.style.transform = ''; if (this.body) { this.g.scene.remove(this.body.group); this.body = null; }
    const d = this.done; this.done = null; this.ent = null; d?.();
  }
}
