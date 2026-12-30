// The catch scene. When a monster grabs you the world drops away into black. Its face hangs there in the dark, barely lit, and
// tilts its head at you. Then the light goes out, and it is on top of you: screaming, thrashing, clawing at the screen, and a last
// bite straight into your eyes. After that the normal "caught" scene (blackout, damage, waking up elsewhere) plays.
// Nothing is built during play: the world is hidden by pointing the camera at a layer that only holds the monster and the lamps.
import * as THREE from 'three';
import { Creature, LOOK } from '../entities/creature.js';

const KIND = { cocainebear: 'bearroar' };
const LAYER = 9;
const BLINK = 0.16, STARE = 1.0, DARK = 1.14, LUNGE = 1.32, BITE = 2.12, END = 2.34;
// what gets left on the screen, and in what colour
const MARKS = { bigfoot: ['claws', '#7a0a06'], rougarou: ['mud', '#2a1c0c'], yeti: ['frost', '#dff4ff'], wendigo: ['claws', '#300a06'], cocainebear: ['powder', '#f4f0ea'], skinwalker: ['static', '#c8d4ff'], elilbon: ['claws', '#4a3410'] };

export class Jumpscare {
  constructor(game) {
    this.g = game; this.busy = false; this.t = 0; this.bodies = {};
    const make = (tag, css) => { const e = document.createElement(tag); e.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;opacity:0;' + css; document.body.appendChild(e); return e; };
    this.el = make('div', 'z-index:61;background:radial-gradient(ellipse at center,rgba(255,0,0,0) 38%,rgba(120,0,0,.55) 76%,rgba(10,0,0,.95) 100%)'); this.el.id = 'jumpscare';
    this.marks = make('canvas', 'z-index:60'); this.black = make('div', 'z-index:62;background:#000'); this.canvas = document.getElementById('c');
  }
  // screen-only scare for monsters that are already on top of you
  fx(len = 1.0) { this.fxT = len; this.fxLen = len; this.scream('roar'); }
  scream(kind) { const a = this.g.audio; a?.animal(kind, null, 2); a?.tone?.({ f0: 700, f1: 2200, dur: 0.7, type: 'sawtooth', gain: 0.28, filter: ['bandpass', 1600, 1.5] }); a?.tone?.({ f0: 60, f1: 40, dur: 0.6, type: 'square', gain: 0.3, filter: ['lowpass', 300] }); }
  thud(f = 90, gain = 0.4) { this.g.audio?.tone?.({ f0: f, f1: 30, dur: 0.22, type: 'sine', gain }); }
  patchFx(id, method) { const m = this.g[id]; if (!m || m['_fx' + method]) return; m['_fx' + method] = true; const orig = m[method].bind(m); m[method] = (...a) => { this.fx(1.0); return orig(...a); }; }
  patch(id) { const m = this.g[id]; if (!m || !m.caught || m._scarePatched) return; m._scarePatched = true; const orig = m.caught.bind(m); m.caught = () => { if (this.busy) return; this.play(id, m, orig); }; }
  play(id, ent, done) {
    const g = this.g; this.busy = true; this.t = 0; this.id = id; this.done = done; this.ent = ent; this.beat = 0;
    const b = this.body = this.bodies[id] ||= new Creature(id); g.scene.add(b.group); b.group.visible = true; b.s.reach = 0; b.s.roar = 0; b.s.jaw = 0; b.roarT = 0;
    g.scene.traverse((o) => { if (o.isLight) o.layers.enable(LAYER); }); // the same lamps as ever, so no shader has to be rebuilt
    this.mask = g.camera.layers.mask; this.black.style.opacity = '1'; this.marks.style.opacity = '0'; this.markT = 0; document.body.classList.add('caught');
    g.audio?.animal('heartbeat', null, 1.6); this.thud(70, 0.5);
  }
  // puts the monster's head `dist` metres in front of your eyes, looking at you
  place(dt, dist, pose, offX = 0, offY = 0, roll = 0) {
    const b = this.body, cam = this.g.camera, L = LOOK[this.id]; if (!b?.ready) return false; const f = cam.getWorldDirection(new THREE.Vector3()), G = b.group; f.y *= 0.4; f.normalize(); const side = new THREE.Vector3(-f.z, 0, f.x).normalize();
    b.group.traverse((o) => o.layers.enable(LAYER)); cam.layers.set(LAYER);
    G.position.set(0, 0, 0); G.rotation.set(0, Math.atan2(-f.x, -f.z), 0); G.updateMatrixWorld(true);
    const look = b.headPos().addScaledVector(f, -2); b.animate(dt, { speed: 0, look, night: 1, camDist: 1, quad: 0, ...pose });
    const h = b.headPos(); h.y += (L.scareUp ?? L.faceUp ?? 0.05) * b.H / 3; const d = dist * (L.faceDist || 1) + (L.muzzle || 0); // long snouts stick out in front of the head
    const rel = h.sub(G.position).applyAxisAngle(f, roll); G.rotateOnWorldAxis(f, roll); // tilt about the face, not the feet
    G.position.set(cam.position.x + f.x * d - rel.x + side.x * offX, cam.position.y + f.y * d - rel.y + offY, cam.position.z + f.z * d - rel.z + side.z * offX); G.updateMatrixWorld(true); return true;
  }
  // claw slashes, mud, frost, powder or static, left on the "lens"
  mark(n) {
    const c = this.marks; if (!n) { c.width = Math.round(innerWidth / 2); c.height = Math.round(innerHeight / 2); } // (setting the size wipes it)
    const W = c.width, H = c.height, x = c.getContext('2d'), [kind, col] = MARKS[this.id] || MARKS.bigfoot, R = Math.random; c.style.opacity = '1';
    x.fillStyle = x.strokeStyle = col; x.lineCap = 'round';
    // three torn gashes: a dark ragged wound with a pale split down the middle
    const slash = (x0, y0, x1, y1) => { for (let i = 0; i < 3; i++) { const o = (i - 1) * W * 0.075, ax = x0 + o, ay = y0 - o * 0.35, bx = x1 + o, by = y1 - o * 0.35, len = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / len, ny = (bx - ax) / len, w = W * (i === 1 ? 0.017 : 0.012);
      const gash = (wide, fill, rough) => { const side = (s) => { const pts = []; for (let k = 0; k <= 14; k++) { const t = k / 14, q = Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.8 * (1 - 0.35 * t), bend = Math.sin(Math.PI * t) * W * 0.035, e = s * wide * q * (1 + (R() - 0.5) * rough); pts.push([ax + (bx - ax) * t + nx * (bend + e), ay + (by - ay) * t + ny * (bend + e)]); } return pts; }; x.fillStyle = fill; x.beginPath(); [...side(1), ...side(-1).reverse()].forEach(([px, py], k) => x[k ? 'lineTo' : 'moveTo'](px, py)); x.fill(); };
      gash(w * 1.7, 'rgba(120,8,4,0.55)', 0.9); gash(w, col, 0.6); gash(w * 0.22, 'rgba(255,215,200,0.75)', 0.5); x.fillStyle = col; for (let k = 0; k < 9; k++) { const t = R(); x.beginPath(); x.arc(ax + (bx - ax) * t + (R() - 0.5) * w * 7, ay + (by - ay) * t + (R() - 0.5) * w * 7, 1 + R() * w * 0.28, 0, 6.283); x.fill(); } } };
    const blob = (px, py, r) => { x.fillStyle = col; const p = []; for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, q = r * (0.55 + R() * 0.8); p.push([px + Math.cos(a) * q, py + Math.sin(a) * q]); } x.beginPath(); x.moveTo((p[10][0] + p[0][0]) / 2, (p[10][1] + p[0][1]) / 2); p.forEach(([ax, ay], i) => { const [bx, by] = p[(i + 1) % 11]; x.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2); }); x.fill(); for (let i = 0; i < 12; i++) { x.beginPath(); x.arc(px + (R() - 0.5) * r * 5, py + (R() - 0.5) * r * 5, r * 0.16 * R() + 0.8, 0, 6.283); x.fill(); } };
    const edge = () => { const a = R() * 6.283; return [W / 2 + Math.cos(a) * W * (0.36 + R() * 0.14), H / 2 + Math.sin(a) * H * (0.34 + R() * 0.16)]; };
    if (kind === 'claws' || kind === 'static') { if (n) slash(W * 0.99, H * 0.12, W * 0.68, H * 0.95); else slash(W * 0.02, H * 0.08, W * 0.34, H * 0.9); }
    if (kind === 'mud' || kind === 'powder') { x.globalAlpha = kind === 'powder' ? 0.6 : 0.9; for (let i = 0; i < 12; i++) { const [px, py] = edge(); blob(px, py, W * (0.01 + R() * 0.035)); } x.globalAlpha = 1; if (n) slash(W * 0.99, H * 0.1, W * 0.68, H * 0.95); }
    if (kind === 'frost') { x.globalAlpha = 0.55; const fern = (px, py, a, len, d) => { x.lineWidth = d * 0.9; x.beginPath(); x.moveTo(px, py); const ex = px + Math.cos(a) * len, ey = py + Math.sin(a) * len; x.lineTo(ex, ey); x.stroke(); if (d > 1) for (const t of [0.35, 0.65, 0.95]) for (const s of [-0.8, 0.8]) fern(px + (ex - px) * t, py + (ey - py) * t, a + s + (R() - 0.5) * 0.3, len * 0.42, d - 1); };
      for (let i = 0; i < 54; i++) { const t = R() * 2 * (W + H), px = t < W ? t : t < W + H ? W : t < 2 * W + H ? t - W - H : 0, py = t < W ? 0 : t < W + H ? t - W : t < 2 * W + H ? H : t - 2 * W - H; fern(px, py, Math.atan2(H / 2 - py, W / 2 - px) + (R() - 0.5) * 0.8, W * (0.025 + R() * 0.06), 3); } x.globalAlpha = 1; if (n) slash(W * 0.99, H * 0.1, W * 0.68, H * 0.95); }
    if (kind === 'static') { x.globalAlpha = 0.22; for (let i = 0; i < 45; i++) x.fillRect(R() < 0.5 ? 0 : R() * W * 0.7, R() * H, W * (0.1 + R() * 0.6), 1 + R() * 3); x.globalAlpha = 1; }
  }
  update(dt) {
    dt = Math.min(dt, 0.1); const T = (v) => { if (this.canvas) this.canvas.style.transform = v; };
    if (!this.busy) {
      if (this.fxT > 0) { this.fxT -= dt; const k = Math.max(0, this.fxT / this.fxLen), j = 18 * k; this.el.style.opacity = String(Math.min(1, 0.25 + k * 0.9)); T(`translate(${(Math.random() - 0.5) * j}px,${(Math.random() - 0.5) * j}px) scale(${1 + k * 0.12})`); if (this.fxT <= 0) { this.el.style.opacity = '0'; T(''); } }
      else if (this.markT > 0) { this.markT -= dt; this.marks.style.opacity = String(Math.max(0, this.markT / 1.6)); }
      return;
    }
    this.t += dt || 0.016; const t = this.t, R = () => Math.random() - 0.5; if (this.ent?.model) this.ent.model.visible = false;
    let black = 0, red = 0, shake = 0, zoom = 1.02, seen = false;
    if (t < BLINK) { black = 1; this.place(dt, 2.6, { jaw: 0, reach: 0, crouch: 0.3, lit: 0, rim: 0, under: 0 }); }
    else if (t < STARE) { // out of the dark: the light creeps up its face, and its head slowly tips over, then jerks
      const q = (t - BLINK) / (STARE - BLINK), e = q * q * (3 - 2 * q), jerk = t > 0.72 && t < 0.8 ? 1 : 0;
      black = Math.max(0, 1 - q * 3); red = 0.25 + 0.2 * e; shake = 0.002;
      seen = this.place(dt, 2.3 - 0.9 * e, { jaw: 0.08 * e, reach: 0, crouch: 0.3, lit: 0.02 + 0.07 * e, rim: 0.2 + 0.55 * e, under: 0.08 + 0.5 * e }, jerk * 0.05, -0.02 * e, -0.22 * e + jerk * 0.5);
      if (t > 0.6 && !this.beat) { this.beat = 1; this.g.audio?.animal('heartbeat', null, 2); this.thud(60, 0.5); }
    } else if (t < DARK) { black = 1; this.place(dt, 1.3, { jaw: 1, reach: 1, roar: 0.4, lit: 0, rim: 0, under: 0 }); } // lights out
    else { // on top of you
      if (this.beat < 2) { this.beat = 2; this.scream(KIND[this.id] || 'roar'); this.thud(120, 0.6); }
      const q = Math.min(1, (t - DARK) / (LUNGE - DARK)), bite = Math.max(0, (t - BITE) / (END - BITE)), th = Math.max(0, t - LUNGE), thrash = t > LUNGE && !bite ? 1 : 0;
      const jaw = bite ? 1 - bite * bite : thrash ? 0.72 + 0.28 * Math.abs(Math.cos(th * 17)) : 1;
      const dist = 1.7 - 1.05 * q * q - thrash * 0.07 * Math.sin(th * 13) - bite * 0.42;
      red = bite ? 1 : 0.3 + 0.5 * Math.exp(-th * 4); shake = 0.02 + 0.02 * q; zoom = 1.03 + 0.05 * q + 0.1 * bite;
      seen = this.place(dt, dist, { jaw, reach: 1, roar: 0.4, lit: 0.1, rim: 0.8, under: 0.42 }, thrash * Math.sin(th * 21) * 0.085 + R() * shake, thrash * Math.sin(th * 34) * 0.03 + R() * shake, thrash * Math.sin(th * 21 + 0.8) * 0.3);
      if (t > 1.5 && this.beat < 3) { this.beat = 3; this.mark(0); this.thud(150, 0.55); }
      if (t > 1.76 && this.beat < 4) { this.beat = 4; this.mark(1); this.thud(130, 0.6); }
      if (bite && this.beat < 5) { this.beat = 5; this.scream(KIND[this.id] || 'roar'); this.thud(80, 0.8); }
      if (bite > 0.7) black = (bite - 0.7) / 0.3;
    }
    if (!seen && t >= BLINK && !this.body?.ready) black = 1;
    if (this.beat >= 3) this.marks.style.opacity = String(Math.max(0.6, 1 - (t - (this.beat >= 4 ? 1.76 : 1.5)) * 1.6));
    this.black.style.opacity = String(black); this.el.style.opacity = String(red); const j = shake * 420; T(`translate(${R() * j}px,${R() * j}px) scale(${zoom})`);
    if (t >= END) this.end();
  }
  end() {
    this.busy = false; document.body.classList.remove('caught'); this.el.style.opacity = '0'; this.black.style.opacity = '0'; this.markT = 1.6; if (this.canvas) this.canvas.style.transform = ''; this.g.camera.layers.mask = this.mask; if (this.body) { this.g.scene.remove(this.body.group); this.body = null; }
    const d = this.done; this.done = null; this.ent = null; d?.();
  }
}
