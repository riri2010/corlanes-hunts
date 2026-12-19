// The jump scare: when a monster grabs you, it stands in your face for a moment, then lunges straight at the screen with
// a scream, red flash and a shaking picture. Then the normal "caught" scene (blackout, damage, waking up elsewhere) plays.
import * as THREE from 'three';

const KIND = { bigfoot: 'roar', yeti: 'roar', wendigo: 'roar', skinwalker: 'roar', rougarou: 'roar', elilbon: 'roar', cocainebear: 'bearroar' };
const OFF = { cocainebear: 3.9 }; // long four-legged body: its middle is much further back than its face
const EYE = { cocainebear: 3.25, yeti: 3.25 }; // eye height above the feet for models whose bounding box is misleading

export class Jumpscare {
  constructor(game) {
    this.g = game; this.busy = false; this.t = 0;
    const el = this.el = document.createElement('div'); el.id = 'jumpscare';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:60;opacity:0;background:radial-gradient(ellipse at center,rgba(255,0,0,0) 25%,rgba(160,0,0,.75) 70%,rgba(30,0,0,.95) 100%);mix-blend-mode:normal';
    document.body.appendChild(el); this.canvas = document.getElementById('c');
  }
  // screen-only scare for monsters that are already on top of you (the sea monster's bite)
  fx(len = 1.0) { this.fxT = len; this.fxLen = len; this.g.audio?.animal('roar', null, 1.8); this.g.audio?.tone?.({ f0: 700, f1: 2200, dur: 0.7, type: 'sawtooth', gain: 0.25, filter: ['bandpass', 1600, 1.5] }); this.g.audio?.tone?.({ f0: 60, f1: 40, dur: 0.6, type: 'square', gain: 0.3, filter: ['lowpass', 300] }); }
  patchFx(id, method) { const m = this.g[id]; if (!m || m['_fx' + method]) return; m['_fx' + method] = true; const orig = m[method].bind(m); m[method] = (...a) => { this.fx(1.0); return orig(...a); }; }
  patch(id) { const m = this.g[id]; if (!m || !m.caught || m._scarePatched) return; m._scarePatched = true; const orig = m.caught.bind(m); m.caught = () => { if (this.busy) return; this.play(id, m, orig); }; }
  play(id, ent, done) {
    const g = this.g, cam = g.camera; this.busy = true; this.t = 0; this.id = id; this.done = done; this.ent = ent; this.shown = ent.model?.visible;
    let c = null; try { c = ent.model.clone(true); c.visible = true; c.traverse((o) => { o.frustumCulled = false; o.visible = o.visible !== false || o === c; }); g.scene.add(c); const b = new THREE.Box3().setFromObject(c); this.H = Math.max(1, b.max.y - b.min.y); } catch (e) { c = null; }
    this.clone = c; if (ent.model) ent.model.visible = false; this.base = c ? c.scale.x : 1; this.lunged = false; this.cd = 0;
    g.audio?.animal('heartbeat', null, 1.2);
  }
  place(dist, shake) {
    const g = this.g, cam = g.camera, c = this.clone; if (!c) return; const f = cam.getWorldDirection(new THREE.Vector3()); f.y = 0; f.normalize(); dist += OFF[this.id] || 0;
    c.position.set(cam.position.x + f.x * dist, cam.position.y - (EYE[this.id] ?? this.H * 0.94), cam.position.z + f.z * dist);
    c.position.x += (Math.random() - 0.5) * shake; c.position.y += (Math.random() - 0.5) * shake * 0.6; c.position.z += (Math.random() - 0.5) * shake;
    c.rotation.set((Math.random() - 0.5) * shake * 0.5, Math.atan2(cam.position.x - c.position.x, cam.position.z - c.position.z), (Math.random() - 0.5) * shake * 0.4);
  }
  near() { return this.id === 'cocainebear' ? 0.5 : Math.max(1.4, (this.H || 2) * 0.62); }
  update(dt) {
    if (!this.busy) { if (this.fxT > 0) { this.fxT -= Math.min(dt, 0.1); const k = Math.max(0, this.fxT / this.fxLen), j = 18 * k; this.el.style.opacity = String(Math.min(1, 0.25 + k * 0.9)); if (this.canvas) this.canvas.style.transform = `translate(${(Math.random() - 0.5) * j}px,${(Math.random() - 0.5) * j}px) scale(${1 + k * 0.12})`; if (this.fxT <= 0) { this.el.style.opacity = '0'; if (this.canvas) this.canvas.style.transform = ''; } } return; } this.t += Math.min(dt, 0.1) || 0.016; const t = this.t, g = this.g;
    const stare = 0.55, lunge = 0.35, total = stare + lunge + 0.3; let dist, shake, flash, zoom = 1;
    if (t < stare) { const k = t / stare; dist = 5.5 - 2.2 * k; shake = 0.015 + k * 0.02; flash = 0.15 + k * 0.2; zoom = 1 + k * 0.02; }
    else if (t < stare + lunge) { if (!this.lunged) { this.lunged = true; g.audio?.animal(KIND[this.id] || 'roar', null, 2); g.audio?.tone?.({ f0: 700, f1: 2200, dur: 0.7, type: 'sawtooth', gain: 0.28, filter: ['bandpass', 1600, 1.5] }); g.audio?.tone?.({ f0: 60, f1: 40, dur: 0.6, type: 'square', gain: 0.3, filter: ['lowpass', 300] }); } const k = (t - stare) / lunge, e = k * k * k; dist = 3.6 - (3.6 - this.near()) * e; shake = 0.05 + 0.1 * e; flash = 0.5 + 0.5 * Math.sin(t * 60) * 0.3 + e * 0.3; zoom = 1.04 + e * 0.14; }
    else { dist = this.near(); shake = 0.18; flash = 1; zoom = 1.18; }
    this.place(dist, shake); if (this.clone) this.clone.scale.setScalar(this.base * (1 + (t > stare ? 0.25 : 0)));
    this.el.style.opacity = String(Math.min(1, flash)); const j = shake * 60; if (this.canvas) this.canvas.style.transform = `translate(${(Math.random() - 0.5) * j}px,${(Math.random() - 0.5) * j}px) scale(${zoom})`;
    if (t >= total) this.end();
  }
  end() {
    this.busy = false; this.el.style.opacity = '0'; if (this.canvas) this.canvas.style.transform = ''; if (this.clone) { this.g.scene.remove(this.clone); this.clone = null; }
    if (this.ent?.model && this.shown) this.ent.model.visible = true; const d = this.done; this.done = null; this.ent = null; this.busy = false; this._fin = true; try { d?.(); } finally { this._fin = false; }
  }
}
