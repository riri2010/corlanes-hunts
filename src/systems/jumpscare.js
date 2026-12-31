// The catch scene. When a monster grabs you the world drops away into black and every other sound stops. Then one of five things
// happens (never the same one twice running): it stares and tilts its head; it comes closer with every flash of light, and then is
// gone; two eyes open low down in the dark and rise up over you; it leans in from the side, sniffing, and snaps round to look at you;
// or it lets itself down from above, upside down. After that comes silence, and then it is on top of you, screaming and clawing at
// the screen. When that is over the normal "caught" scene (blackout, damage, waking up elsewhere) plays.
// While one is chasing you, `dread` closes the edges of the screen in as it gets nearer, and you can hear it breathing behind you.
// Nothing is built during play: the world is hidden by pointing the camera at a layer that only holds the monster and the lamps.
import * as THREE from 'three';
import { Creature, LOOK } from '../entities/creature.js';

const KIND = { cocainebear: 'bearroar' };
const LAYER = 9;
const BLINK = 0.16, HUSH = 0.2, LUNGE = 0.15, BITE = 1.05, END = 1.32; // LUNGE, BITE and END count from the attack
const SCENES = { stare: 1.35, flicker: 1.5, rise: 1.6, side: 1.55, above: 1.45 }, FLASH = [[0.2, 3.2, -0.6], [0.58, 1.6, 0.4], [0.96, 0.72, 0]]; // flashes: when, how far away, how far to the side
const TIGHT = { wendigo: [0.95, 0.1, 0.3], rougarou: [0.62, 0.13, 0.4], yeti: [0.85, 0.02, 0.4], elilbon: [0.8, 0, 0.3], cocainebear: [1.12, 0.2, 0.4] }; // in the attack: how much nearer, how much higher (to see into the mouth), how much it throws its head
const HANGS = ['skinwalker', 'wendigo', 'elilbon', 'yeti'], HUNTERS = ['bigfoot', 'yeti', 'wendigo', 'skinwalker', 'cocainebear', 'rougarou', 'elilbon'];
const smooth = (v, a, b) => { const q = Math.min(1, Math.max(0, (v - a) / (b - a))); return q * q * (3 - 2 * q); };
// what gets left on the screen, and in what colour
const MARKS = { bigfoot: ['claws', '#7a0a06'], rougarou: ['mud', '#2a1c0c'], yeti: ['frost', '#dff4ff'], wendigo: ['claws', '#300a06'], cocainebear: ['powder', '#f4f0ea'], skinwalker: ['static', '#c8d4ff'], elilbon: ['claws', '#4a3410'] };

export class Jumpscare {
  constructor(game) {
    this.g = game; this.busy = false; this.t = 0; this.bodies = {};
    const make = (tag, css) => { const e = document.createElement(tag); e.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;opacity:0;' + css; document.body.appendChild(e); return e; };
    this.el = make('div', 'z-index:61;background:radial-gradient(ellipse at center,rgba(255,0,0,0) 38%,rgba(120,0,0,.55) 76%,rgba(10,0,0,.95) 100%)'); this.el.id = 'jumpscare';
    this.marks = make('canvas', 'z-index:60'); this.black = make('div', 'z-index:62;background:#000'); this.fog = make('div', 'z-index:60;background:radial-gradient(ellipse 30% 26% at 44% 88%,rgba(214,226,232,.2),rgba(200,214,222,0) 100%),radial-gradient(ellipse 36% 30% at 60% 92%,rgba(214,226,232,.22),rgba(200,214,222,0) 100%),radial-gradient(ellipse 70% 34% at 50% 100%,rgba(200,214,222,.24),rgba(200,214,222,0) 100%)');
    this.dread = make('div', 'z-index:5;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 34%,rgba(24,0,0,.62) 74%,rgba(0,0,0,.96) 100%)'); this.dk = 0; this.pantT = 0; this.canvas = document.getElementById('c');
  }
  // screen-only scare for monsters that are already on top of you
  fx(len = 1.0) { this.fxT = len; this.fxLen = len; this.scream('roar'); }
  scream(kind) { const a = this.g.audio; a?.animal(kind, null, 2); a?.tone?.({ f0: 700, f1: 2200, dur: 0.7, type: 'sawtooth', gain: 0.28, filter: ['bandpass', 1600, 1.5] }); a?.tone?.({ f0: 60, f1: 40, dur: 0.6, type: 'square', gain: 0.3, filter: ['lowpass', 300] }); }
  // the attack: two or three real animals at once, one of them slowed right down
  shriek(kind) { const a = this.g.audio; if (!a?.play) return this.scream(kind); const bear = kind === 'bearroar'; if (!a.play(kind, { gain: 1.9, rate: bear ? 0.9 : 1.05 })) return this.scream(kind); a.play('yowl', { gain: 1.1, rate: { skinwalker: 1.25, wendigo: 0.8, elilbon: 0.9 }[this.id] || 0.55 }); if (!bear) a.play('bearroar', { gain: 0.9, rate: 0.7 }); a.burst?.({ dur: 0.5, f: 3200, f2: 700, q: 0.5, gain: 0.45 }); a.tone?.({ f0: 70, f1: 32, dur: 0.9, type: 'sine', gain: 0.6 }); }
  breath(v = 1, pos = null) { const a = this.g.audio; if (!a?.burst) return; const dest = pos ? a.at?.(pos, 5) : undefined, low = { cocainebear: 0.8, bigfoot: 0.75, yeti: 0.7 }[this.id] || 1; a.burst({ dur: 0.42, f: 620 * low, f2: 900 * low, q: 1.1, gain: 0.32 * v, attack: 0.16, dest }); a.burst({ t: 0.5, dur: 0.6, f: 520 * low, f2: 230 * low, q: 0.9, gain: 0.5 * v, attack: 0.08, dest }); }
  hush(on) { const a = this.g.audio; if (!a?.amb) return; if (on) a.amb.gain.setTargetAtTime(0.02, a.ctx.currentTime, 0.05); else a.applyVolumes?.(); }
  thud(f = 90, gain = 0.4) { this.g.audio?.tone?.({ f0: f, f1: 30, dur: 0.22, type: 'sine', gain }); }
  patchFx(id, method) { const m = this.g[id]; if (!m || m['_fx' + method]) return; m['_fx' + method] = true; const orig = m[method].bind(m); m[method] = (...a) => { this.fx(1.0); return orig(...a); }; }
  patch(id) { const m = this.g[id]; if (!m || !m.caught || m._scarePatched) return; m._scarePatched = true; const orig = m.caught.bind(m); m.caught = () => { if (this.busy) return; this.play(id, m, orig); }; }
  play(id, ent, done) {
    const g = this.g; this.busy = true; this.t = 0; this.id = id; this.done = done; this.ent = ent; this.beat = 0; this.hit = 0; const all = Object.keys(SCENES).filter((k) => k !== this.last && (k !== 'above' || HANGS.includes(id))); this.scene = this.force || all[Math.floor(Math.random() * all.length)]; this.last = this.scene; this.t1 = BLINK + SCENES[this.scene]; this.hush(true); this.dread.style.opacity = '0'; this.dk = 0;
    const b = this.body = this.bodies[id] ||= new Creature(id); g.scene.add(b.group); b.group.visible = true; b.s.reach = 0; b.s.roar = 0; b.s.jaw = 0; b.roarT = 0;
    g.scene.traverse((o) => { if (o.isLight) o.layers.enable(LAYER); }); // the same lamps as ever, so no shader has to be rebuilt
    this.mask = g.camera.layers.mask; this.black.style.opacity = '1'; this.marks.style.opacity = '0'; this.markT = 0; document.body.classList.add('caught');
    g.audio?.animal('heartbeat', null, 1.6); this.thud(70, 0.6); g.audio?.play?.('growl', { gain: 1.1, rate: 0.62, t: 0.25 });
  }
  // puts the monster's head `dist` metres in front of your eyes, looking at you
  place(dt, dist, pose, offX = 0, offY = 0, roll = 0) {
    const b = this.body, cam = this.g.camera, L = LOOK[this.id]; if (!b?.ready) return false; const f = cam.getWorldDirection(new THREE.Vector3()), G = b.group; f.y *= 0.4; f.normalize(); const side = new THREE.Vector3(-f.z, 0, f.x).normalize();
    b.group.traverse((o) => o.layers.enable(LAYER)); cam.layers.set(LAYER);
    G.position.set(0, 0, 0); G.rotation.set(0, Math.atan2(-f.x, -f.z), 0); G.updateMatrixWorld(true);
    const look = b.headPos().addScaledVector(f, -2).addScaledVector(side, pose.aside || 0); if (pose.snap) b.s.lookY *= 0.55; b.animate(dt, { speed: 0, look, night: 1, camDist: 1, quad: 0, ...pose });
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
      if (!(this.fxT > 0)) this.stalk(dt);
      if (!(this.fxT > 0) && this.markT > 0) { this.markT -= dt; this.marks.style.opacity = String(Math.max(0, this.markT / 1.6)); }
      return;
    }
    this.t += dt || 0.016; const t = this.t, R = () => Math.random() - 0.5; if (this.ent?.model) this.ent.model.visible = false;
    let black = 0, red = 0, shake = 0, zoom = 1.02, seen = false, fog = 0; const t1 = this.t1, a = t - t1 - HUSH, cue = (n, at, fn) => { if (this.beat < n && t >= at) { this.beat = n; fn(); } };
    if (t < BLINK) { black = 1; this.place(dt, 2.6, { jaw: 0, reach: 0, crouch: 0.3, lit: 0, rim: 0, under: 0 }); }
    else if (t < t1) { const u = t - BLINK, q = u / SCENES[this.scene]; red = 0.22 + 0.2 * q; shake = 0.002;
      if (this.scene === 'flicker') { // every flash it is nearer. Then a flash with nothing there at all
        const F = FLASH.findIndex(([at]) => u >= at && u < at + 0.17), f = FLASH[Math.max(0, F)]; black = F < 0 ? 1 : smooth(u - f[0], 0.1, 0.17); red = 0.1;
        seen = this.place(dt, f[1], { jaw: F === 2 ? 0.7 : 0.1 * F, reach: F === 2 ? 0.7 : 0, crouch: 0.3 - 0.1 * F, lit: 0.12, rim: 0.9, under: 0.5 }, f[2], 0, [0.12, -0.2, 0.34][Math.max(0, F)]); if (u > 1.3) { black = 0; this.body.group.position.y -= 60; }
        FLASH.forEach(([at], k) => cue(k + 1, BLINK + at, () => { this.g.audio?.burst?.({ dur: 0.05, f: 4200, q: 3, gain: 0.35 }); this.thud(70 + k * 18, 0.5 + k * 0.12); }));
      } else if (this.scene === 'rise') { // only the eyes, low down. Then they come up, and up, and there is a face round them
        const up = smooth(q, 0.38, 0.9), see = smooth(q, 0.5, 0.95); black = 1 - smooth(q, 0, 0.12); red = 0.3 * see;
        seen = this.place(dt, 1.35 - 0.72 * up, { jaw: 0.35 * see, reach: 0.25 * see, crouch: 0.6 * (1 - up), lit: 0.05 * see, rim: 0.75 * see, under: 0.42 * see }, Math.sin(u * 2.4) * 0.03, -0.46 + 0.48 * up, 0.16 * Math.sin(q * 5)); fog = 0.6 * smooth(q, 0.7, 1);
        cue(1, BLINK + 0.45, () => this.breath(1.1)); cue(2, BLINK + 1.0, () => this.thud(58, 0.7));
      } else if (this.scene === 'side') { // leans in from the edge, sniffing at you, not looking. Then its head snaps round
        const inn = smooth(q, 0, 0.42), snap = q > 0.74, sn = snap ? 0 : Math.sin(u * 15) * 0.012 * inn; black = 1 - smooth(q, 0, 0.1);
        seen = this.place(dt, 0.68 - (snap ? 0.14 : 0), { aside: snap ? 0 : -2.6, snap, jaw: snap ? 0.3 : 0.04, reach: 0, crouch: 0.2, lit: 0.05, rim: 0.85, under: 0.42 }, 1.05 - 0.86 * inn - (snap ? 0.15 : 0), 0.05 + sn, snap ? -0.1 : 0.3 - 0.18 * inn); fog = snap ? 0.7 : 0.35 * inn * Math.abs(Math.sin(u * 4));
        for (const [n, at] of [[1, 0.35], [2, 0.52], [3, 0.72], [4, 0.9]]) cue(n, BLINK + at, () => this.g.audio?.burst?.({ dur: 0.13, f: 1500, f2: 2300, q: 1.6, gain: 0.3, attack: 0.03 })); cue(5, BLINK + 0.74 * SCENES.side, () => { this.thud(140, 0.7); this.g.audio?.burst?.({ dur: 0.07, f: 900, q: 5, gain: 0.6 }); });
      } else if (this.scene === 'above') { // comes down head first
        const dn = smooth(q, 0.12, 0.8); black = 1 - smooth(q, 0, 0.12); seen = this.place(dt, 0.85 - 0.25 * dn, { jaw: 0.5 * smooth(q, 0.7, 1), reach: 0, crouch: 0, lit: 0.05, rim: 0.85, under: 0.45 }, Math.sin(u * 3) * 0.04, 1.05 - 1.06 * dn, Math.PI + Math.sin(u * 3) * 0.08); fog = 0.6 * smooth(q, 0.8, 1);
        cue(1, BLINK + 0.3, () => this.g.audio?.play?.('treeknock', { gain: 0.5, rate: 1.5 })); cue(2, BLINK + 0.75, () => this.breath(1));
      } else { // out of the dark: the light creeps up its face, and its head slowly tips over, then jerks
        const e = smooth(q, 0, 1), jerk = q > 0.7 && q < 0.78 ? 1 : 0; black = Math.max(0, 1 - q * 3); fog = 0.6 * smooth(q, 0.6, 0.9);
        seen = this.place(dt, 1.5 - 0.92 * e, { jaw: 0.12 * e, reach: 0, crouch: 0.3, lit: 0.02 + 0.07 * e, rim: 0.2 + 0.55 * e, under: 0.08 + 0.4 * e }, jerk * 0.05, -0.02 * e, -0.3 * e + jerk * 0.6); cue(1, BLINK + 0.55, () => this.breath(1.1)); cue(2, BLINK + 0.95, () => this.thud(60, 0.7));
      }
    } else if (a < 0) { black = 1; this.beat = 9; this.place(dt, 1.3, { jaw: 1, reach: 1, roar: 0.4, lit: 0, rim: 0, under: 0 }); } // lights out, and not a sound
    else { // on top of you
      const kind = KIND[this.id] || 'roar', hits = (n, at, fn) => { if (this.hit < n && a >= at) { this.hit = n; fn(); } }; hits(1, 0, () => { this.shriek(kind); this.thud(120, 0.8); });
      const q = Math.min(1, a / LUNGE), bite = Math.max(0, (a - BITE) / (END - BITE)), th = Math.max(0, a - LUNGE), thrash = th > 0 && !bite ? 1 : 0, gone = a > 0.5 && a < 0.6; // a blink of dark half way, and it is closer still
      const jaw = bite ? 1 - bite * bite : thrash ? 0.72 + 0.28 * Math.abs(Math.cos(th * 17)) : 1, near = a > 0.55 ? 0.1 : 0;
      const [tk, ty, tr] = TIGHT[this.id] || [1, 0, 0.4], dist = (1.5 - 1.0 * q * q - near - thrash * 0.05 * Math.sin(th * 13) - bite * 0.2) * tk;
      red = bite ? 1 : 0.3 + 0.5 * Math.exp(-th * 4); shake = 0.022 + 0.02 * q + near * 0.1; zoom = 1.03 + 0.05 * q + near * 0.4 + 0.12 * bite; fog = 0.5 * Math.max(0, 1 - th * 2);
      seen = this.place(dt, dist, { jaw, reach: 1, roar: tr, lit: 0.1, rim: 0.8, under: 0.42 }, thrash * Math.sin(th * 21) * 0.05 + R() * shake * 0.7, thrash * Math.sin(th * 34) * 0.02 + ty * q + R() * shake * 0.7, thrash * Math.sin(th * 21 + 0.8) * 0.26); if (gone) black = 1;
      hits(2, 0.34, () => { this.mark(0); this.thud(150, 0.6); }); hits(3, 0.62, () => { this.mark(1); this.thud(130, 0.7); this.g.audio?.play?.(kind, { gain: 1.3, rate: 0.75 }); }); hits(4, BITE, () => { this.thud(80, 1); this.g.audio?.burst?.({ dur: 0.12, f: 500, q: 1.2, gain: 0.9 }); });
      if (bite > 0.6) black = (bite - 0.6) / 0.4; if (this.hit >= 2) this.marks.style.opacity = String(Math.max(0.6, 1 - (a - (this.hit >= 3 ? 0.62 : 0.34)) * 1.6));
    }
    if (!seen && t >= BLINK && !this.body?.ready) black = 1;
    this.black.style.opacity = String(black); this.el.style.opacity = String(red); this.fog.style.opacity = String(fog); const j = shake * 420; T(`translate(${R() * j}px,${R() * j}px) scale(${zoom})`);
    if (a >= END) this.end();
  }
  // being chased: the edges of the screen close in with your heartbeat, and it pants behind you
  stalk(dt) {
    const g = this.g, p = g.player, at = p.vehicle ? p.vehicle.pos : p.pos; let near = 99, who = null; if (g.playing && !g.modal) for (const id of HUNTERS) { const m = g[id]; if (m?.state !== 'chase' || !m.pos) continue; const d = Math.hypot(m.pos.x - at.x, m.pos.z - at.z); if (d < near) { near = d; who = m; this.id = id; } }
    const want = who ? smooth(34 - near, 0, 30) * (p.vehicle ? 0.5 : 1) : 0; this.dk += (want - this.dk) * Math.min(1, dt * (want > this.dk ? 3 : 1.2)); if (this.dk < 0.01) { if (this.dkOn) { this.dread.style.opacity = '0'; this.dkOn = false; } return; }
    this.dkOn = true; this.beatP = ((this.beatP || 0) + dt * (1.1 + this.dk)) % 1; const pulse = Math.exp(-this.beatP * 5); this.dread.style.opacity = (this.dk * (0.72 + 0.28 * pulse)).toFixed(3);
    this.pantT -= dt; if (who && near < 16 && !p.vehicle && this.pantT <= 0) { this.pantT = 1.25 - 0.45 * this.dk; this.breath(0.9, who.pos); }
  }
  end() {
    this.busy = false; this.hush(false); this.fog.style.opacity = '0'; this.g.audio?.tone?.({ f0: 4300, dur: 3.2, type: 'sine', gain: 0.025, attack: 0.05 }); for (const w of [500, 1500, 2700]) setTimeout(() => this.g.audio?.animal('heartbeat', null, 1.2), w); document.body.classList.remove('caught'); this.el.style.opacity = '0'; this.black.style.opacity = '0'; this.markT = 1.6; if (this.canvas) this.canvas.style.transform = ''; this.g.camera.layers.mask = this.mask; if (this.body) { this.g.scene.remove(this.body.group); this.body = null; }
    const d = this.done; this.done = null; this.ent = null; d?.();
  }
}
