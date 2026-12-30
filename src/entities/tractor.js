// Greg's tractor and round baler: rounded hood, big lugged tyres, a cab with room for Hank, and a drum baler whose back half
// swings up to let the bale out. +z is forward. Used by haycrew.js.
import * as THREE from 'three';
import { mat, glassM, chrome, amber, black, rubber, tailM, box, cyl, tube, pipe } from './carParts.js';
import { sweep } from './carBody.js';
import { roundBox } from './cars.js';
import { mergeChildren } from '../world/batch.js';
import { mergeRig } from '../core/rig.js';

const GREEN = mat(0x2a6b2c, 0.3, 0.1), YELLOW = mat(0xe9bd2a, 0.4), RED = mat(0xa52c20, 0.42, 0.1), CREAM = mat(0xe8dfc8, 0.55), DARK = mat(0x1b1c1d, 0.75), IRON = mat(0x3a3d40, 0.6, 0.4), STEEL = mat(0x9a9ea2, 0.35, 0.8), BELT = mat(0x2a2622, 0.95), HOLE = mat(0x060606, 1), SEAT = mat(0x3a2c20, 0.85), LENS = mat(0xe6eaec, 0.1, 0.3), TREAD = mat(0x161514, 0.95), DIRT = mat(0x4a3a28, 1);
const add = (g, geo, m, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; g.add(me); return me; };
const both = (f) => { for (const s of [1, -1]) f(s); };
// a flat outline drawn from the side as [z, y] points, given thickness across x with soft edges
function slab(pts, w, bevel = 0.02, smooth = true) { const s = new THREE.Shape(); if (smooth) { s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map((p) => new THREE.Vector2(...p))); } else pts.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 5 }); g.translate(0, 0, -w / 2 + bevel); g.rotateY(-Math.PI / 2); return g; }
const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), n).rotateZ(-Math.PI / 2);
const hoop = (r, t, a0, a1, z, y, w, n = 14) => { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([z + r * Math.cos(a), y + r * Math.sin(a)]); } for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; p.push([z + (r - t) * Math.cos(a), y + (r - t) * Math.sin(a)]); } return slab(p, w, 0, false); }; // a curved strip

// farm tyre: fat round sidewalls, chevron lugs, a dished yellow rim with bolts
function farmWheel(parent, x, y, z, r, w, lugs, wheels, { rim = YELLOW, ribs = false } = {}) {
  const wg = new THREE.Group(); wg.position.set(x, y, z); parent.add(wg); wg.userData.r = r; wheels.push(wg); const f = x < 0 ? -1 : 1, h = w / 2, rr = r * 0.6, R = r - (ribs ? 0.012 : r * 0.055);
  add(wg, lathe([[rr, -h * 0.78], [rr + (R - rr) * 0.35, -h * 1.02], [R - (R - rr) * 0.25, -h], [R, -h * 0.72], [R + 0.006, 0], [R, h * 0.72], [R - (R - rr) * 0.25, h], [rr + (R - rr) * 0.35, h * 1.02], [rr, h * 0.78]], 30), TREAD);
  if (ribs) for (const q of [-0.6, 0, 0.6]) { const t = add(wg, new THREE.TorusGeometry(R, 0.02, 6, 30), TREAD, q * h); t.rotation.y = Math.PI / 2; }
  else for (let i = 0; i < lugs; i++) both((s) => { const a = (i + (s > 0 ? 0.5 : 0)) / lugs * Math.PI * 2, g = new THREE.BoxGeometry(h * 1.22, r * 0.085, r * 0.075); g.rotateY(s * 0.62); g.translate(s * h * 0.5, R + r * 0.012, 0); g.rotateX(a); add(wg, g, TREAD); const e = new THREE.BoxGeometry(0.03, r * 0.13, r * 0.07); e.translate(s * h * 0.99, R - r * 0.04, s * -s * h * 0.36); e.rotateX(a); add(wg, e, TREAD); });
  const o = new THREE.Group(); wg.add(o); if (f < 0) o.rotation.y = Math.PI; // dish faces out
  add(o, lathe([[0.001, -h * 0.1], [rr * 0.35, -h * 0.1], [rr * 0.45, -h * 0.02], [rr * 0.72, h * 0.12], [rr * 0.84, h * 0.5], [rr * 0.95, h * 0.72], [rr * 1.03, h * 0.86], [rr * 1.05, h * 0.78]].reverse()), rim); add(o, lathe([[0.001, -h * 0.7], [rr * 1.02, -h * 0.8]]), IRON);
  const hb = cyl(o, rr * 0.2, rr * 0.27, h * 0.5, rim, h * 0.06, 0, 0, 14); hb.rotation.z = -Math.PI / 2; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, b = cyl(o, 0.018, 0.018, 0.03, STEEL, -h * 0.04, Math.cos(a) * rr * 0.36, Math.sin(a) * rr * 0.36, 6); b.rotation.z = Math.PI / 2; }
  mergeChildren(o); mergeChildren(wg); return wg;
}

export function buildTractor() {
  const shell = new THREE.Group(), wheels = [], t = new THREE.Group(); shell.add(t); const RW = 0.86, RZ = -0.55, FW = 0.52, FZ = 1.72;
  // ---- drivetrain, axles, belly
  add(t, roundBox(0.46, 0.5, 2.5, 0.08), IRON, 0, 0.82, 0.45); add(t, roundBox(0.62, 0.56, 0.7, 0.12), IRON, 0, 0.86, RZ); for (const [y, z, w, r] of [[RW, RZ, 1.6, 0.1], [FW + 0.04, FZ, 1.35, 0.06]]) { const a = cyl(t, r, r, w, IRON, 0, y, z, 12); a.rotation.z = Math.PI / 2; } both((s) => { tube(t, 0.028, IRON, s * 0.22, 0.62, FZ - 0.5, s * 0.56, FW, FZ - 0.16, 8); add(t, roundBox(0.13, 0.26, 0.2, 0.04), IRON, s * 0.6, FW, FZ); });
  // ---- hood: rounded nose, black grille with bars, lamps, side vents, yellow stripe
  add(t, slab([[0.42, 1.06], [2.16, 1.0], [2.32, 1.12], [2.3, 1.4], [2.14, 1.56], [1.5, 1.66], [0.42, 1.74]].map((p) => p), 0.7, 0.09, false), GREEN).castShadow = true;
  const nose = (y) => 2.41 - Math.max(0, y - 1.38) * 0.5; add(t, roundBox(0.56, 0.42, 0.06, 0.025), HOLE, 0, 1.2, 2.41); for (let i = 0; i < 6; i++) box(t, 0.5, 0.014, 0.02, IRON, 0, 1.04 + i * 0.062, 2.445, false); both((s) => { box(t, 0.02, 0.4, 0.025, YELLOW, s * 0.275, 1.2, nose(1.2) + 0.03, false); add(t, roundBox(0.17, 0.1, 0.05, 0.02), DARK, s * 0.2, 1.47, 2.31).rotation.x = -0.75; const l = add(t, roundBox(0.14, 0.075, 0.04, 0.015), LENS, s * 0.2, 1.482, 2.328); l.rotation.x = -0.75;
    for (let i = 0; i < 7; i++) box(t, 0.012, 0.2, 0.028, HOLE, s * 0.352, 1.24, 1.5 + i * 0.075, false); const st = slab([[0.5, 1.53], [2.1, 1.41], [2.1, 1.45], [0.5, 1.61]], 0.012, 0, false); add(t, st, YELLOW, s * 0.354, 0, 0).castShadow = false; box(t, 0.008, 0.1, 0.34, CREAM, s * 0.355, 1.32, 0.85, false); });
  add(t, roundBox(0.16, 0.05, 0.02, 0.008), chrome, 0, 1.35, 2.446);
  // front weights, hitch frame
  for (let i = -3; i <= 3; i++) add(t, slab([[2.2, 0.62], [2.58, 0.6], [2.66, 0.72], [2.62, 0.95], [2.2, 0.98]], 0.075, 0.012, false), i % 2 ? DARK : IRON, i * 0.082, 0, 0);
  // exhaust with a perforated heat shield and flapper, air intake
  cyl(t, 0.05, 0.05, 1.25, chrome, 0.24, 2.1, 1.32, 14); cyl(t, 0.078, 0.078, 0.5, IRON, 0.24, 1.98, 1.32, 14); const fl = cyl(t, 0.055, 0.055, 0.012, IRON, 0.24, 2.76, 1.35, 12); fl.rotation.x = 0.6; cyl(t, 0.035, 0.035, 0.4, DARK, -0.24, 1.82, 1.36, 10); cyl(t, 0.085, 0.085, 0.13, DARK, -0.24, 2.06, 1.36, 14);
  // ---- cab
  box(t, 1.3, 0.06, 1.55, DARK, 0, 1.05, -0.33); box(t, 1.24, 0.5, 0.06, GREEN, 0, 1.28, -1.08); both((s) => { box(t, 0.05, 0.34, 0.6, GREEN, s * 0.64, 1.2, -0.76); box(t, 0.3, 0.7, 0.05, GREEN, s * 0.48, 1.38, 0.44); });
  const post = (a, b) => add(t, sweep([a, b], 0.065, 0.065, 0.4), DARK); both((s) => { post([s * 0.62, 1.0, 0.45], [s * 0.6, 2.72, 0.24]); post([s * 0.63, 1.2, -1.06], [s * 0.6, 2.72, -0.98]); tube(t, 0.014, YELLOW, s * 0.67, 1.3, 0.45, s * 0.66, 2.0, 0.38, 8); // grab rail
    box(t, 0.03, 0.03, 1.2, DARK, s * 0.6, 2.69, -0.37); add(t, sweep([[s * 0.66, 2.3, 0.36], [s * 0.86, 2.36, 0.44]], 0.025, 0.025), DARK); add(t, roundBox(0.16, 0.26, 0.04, 0.018), DARK, s * 0.92, 2.32, 0.46); box(t, 0.13, 0.22, 0.008, chrome, s * 0.92, 2.32, 0.437, false); });
  const roof = add(t, roundBox(1.46, 0.17, 1.72, 0.075), GREEN, 0, 2.8, -0.38); roof.castShadow = true; add(t, roundBox(1.2, 0.06, 1.4, 0.028), YELLOW, 0, 2.89, -0.38); box(t, 1.3, 0.02, 1.5, CREAM, 0, 2.71, -0.38, false);
  for (const [z, d] of [[0.5, 1], [-1.26, -1]]) both((s) => { for (const x of [0.36, 0.56]) { add(t, roundBox(0.14, 0.09, 0.05, 0.018), DARK, s * x, 2.79, z); box(t, 0.11, 0.065, 0.01, LENS, s * x, 2.79, z + d * 0.027, false); } }); cyl(t, 0.045, 0.055, 0.1, amber, -0.5, 2.96, -0.95, 12); cyl(t, 0.06, 0.06, 0.02, DARK, -0.5, 2.9, -0.95, 12);
  const pane = (y0, y1, z0, z1) => { const g = new THREE.PlaneGeometry(1.16, Math.hypot(y1 - y0, z1 - z0)); const m = new THREE.Mesh(g, glassM); m.position.set(0, (y0 + y1) / 2, (z0 + z1) / 2); m.rotation.x = -Math.atan2(z0 - z1, y1 - y0); t.add(m); }; pane(1.76, 2.7, 0.38, 0.25); pane(1.55, 2.7, -1.05, -0.985); tube(t, 0.01, black, 0.1, 1.78, 0.41, -0.18, 2.34, 0.33, 6);
  // dash, wheel, seats, levers
  add(t, roundBox(0.62, 0.42, 0.24, 0.06), DARK, 0, 1.56, 0.32); const wx = new THREE.Group(); wx.position.set(-0.12, 1.79, 0.1); wx.rotation.x = -0.95; t.add(wx); wx.add(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.016, 8, 24), black)); for (const a of [0.5, 2.6, 4.7]) { const q = box(wx, 0.17, 0.022, 0.012, black, Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0, false); q.rotation.z = a; } tube(t, 0.024, DARK, -0.12, 1.79, 0.1, -0.12, 1.55, 0.27, 8);
  add(t, roundBox(0.5, 0.14, 0.48, 0.055), SEAT, -0.12, 1.42, -0.52); add(t, roundBox(0.48, 0.6, 0.13, 0.055), SEAT, -0.12, 1.74, -0.8).rotation.x = -0.1; cyl(t, 0.09, 0.13, 0.3, DARK, -0.12, 1.22, -0.52, 12); add(t, roundBox(0.36, 0.1, 0.6, 0.04), SEAT, 0.4, 1.4, -0.45); box(t, 0.3, 0.3, 0.5, DARK, 0.4, 1.2, -0.45); // Hank's buddy seat
  for (const [i, c] of [[0, RED], [1, YELLOW], [2, black]]) { tube(t, 0.01, STEEL, -0.46 - i * 0.05, 1.3, -0.2, -0.46 - i * 0.05, 1.55, -0.12, 6); const k = add(t, new THREE.SphereGeometry(0.024, 8, 6), c, -0.46 - i * 0.05, 1.56, -0.118); void k; }
  // fenders over the back tyres, steps, fuel tank, lamps
  both((s) => { add(t, hoop(RW + 0.11, 0.035, 0.18, Math.PI - 0.32, RZ, RW, 0.52, 16), GREEN, s * 0.9); add(t, hoop(RW + 0.125, 0.06, 0.18, Math.PI - 0.32, RZ, RW, 0.03, 16), GREEN, s * 1.165); const side = []; for (let i = 0; i <= 14; i++) { const a = 0.12 + (Math.PI - 0.4) * i / 14; side.push([RZ + (RW + 0.08) * Math.cos(a), RW + (RW + 0.08) * Math.sin(a)]); } add(t, slab([...side, [RZ - 0.5, 0.95], [RZ + 0.55, 0.95]], 0.03, 0, false), GREEN, s * 0.655, 0, 0);
    box(t, 0.09, 0.06, 0.03, tailM, s * 1.02, RW + 0.4, RZ - 0.9, false); add(t, roundBox(0.09, 0.07, 0.12, 0.02), amber, s * 1.04, RW * 2 + 0.16, RZ + 0.1); add(t, sweep([[s * 0.66, 1.0, 0.42], [s * 0.86, 0.95, 0.42], [s * 0.88, 0.5, 0.42]], 0.03, 0.05), DARK); for (const y of [0.5, 0.76]) box(t, 0.26, 0.035, 0.26, DARK, s * 0.78, y, 0.5); add(t, roundBox(0.24, 0.4, 0.6, 0.07), DARK, s * 0.4, 0.86, 0.95);
    farmWheel(shell, s * 0.93, RW, RZ, RW, 0.46, 17, wheels); farmWheel(shell, s * 0.76, FW, FZ, FW, 0.32, 14, wheels);
    // lift arms at the back
    add(t, sweep([[s * 0.3, 0.72, -0.85], [s * 0.36, 0.56, -1.25], [s * 0.36, 0.52, -1.5]], 0.04, 0.08), IRON); tube(t, 0.02, STEEL, s * 0.34, 0.6, -1.2, s * 0.26, 1.16, -1.12, 8); });
  const sm = add(t, new THREE.BufferGeometry().setFromPoints([[0, 0.2, 0], [-0.19, -0.13, 0], [0.19, -0.13, 0]].map((p) => new THREE.Vector3(...p))), mat(0xff6a1a, 0.6), 0, 1.38, -1.12); sm.geometry.setIndex([0, 2, 1]); sm.geometry.computeVertexNormals(); sm.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2)); // slow-moving sign
  add(t, roundBox(0.12, 0.1, 0.5, 0.03), IRON, 0, 0.5, -1.2); mergeChildren(t);

  // ---- round baler
  const b = new THREE.Group(); b.position.set(0, 0, -3.3); shell.add(b); const fix = new THREE.Group(); b.add(fix); const gate = new THREE.Group(); gate.position.set(0, 2.12, -0.05); b.add(gate); const cy = 1.24, R = 0.96;
  add(fix, sweep([[0, 0.5, 2.05], [0, 0.55, 1.5], [0, 0.72, 0.85]], 0.12, 0.13), RED); both((s) => add(fix, sweep([[s * 0.05, 0.54, 1.75], [s * 0.6, 0.62, 0.95]], 0.08, 0.1), RED)); const jk = cyl(fix, 0.035, 0.035, 0.6, STEEL, 0.16, 0.62, 1.55, 10); void jk; tube(fix, 0.045, YELLOW, 0, 0.84, 2.1, 0, 0.92, 0.95, 12); tube(fix, 0.06, DARK, 0, 0.83, 2.2, 0, 0.845, 2.05, 12); add(fix, roundBox(0.34, 0.34, 0.26, 0.06), DARK, 0, 0.94, 0.95);
  const arc = (a0, a1, r, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [r * Math.cos(a), cy + r * Math.sin(a)]; }), H = Math.PI / 2;
  // front half stays put, back half is the gate
  both((s) => { add(fix, slab([...arc(H, -H * 0.55, R), [0.1, 0.5], [-0.05, 0.52], [-0.05, cy + R]], 0.05, 0.012, false), RED, s * 0.7, 0, 0); add(gate, slab([...arc(H, H * 2.6, R).map(([z, y]) => [z, y]), [-0.08, 0.62], [-0.08, cy + R]], 0.05, 0.012, false), RED, s * 0.7, -2.12, 0.05);
    add(fix, slab(arc(0, Math.PI * 1.94, 0.3, 20), 0.012, 0, false), CREAM, s * 0.732, 0, 0.42); add(fix, sweep([[s * 0.74, 0.62, 0.1], [s * 0.74, 1.24, 0.05], [s * 0.74, 2.16, 0.0]], 0.05, 0.09), DARK); add(fix, roundBox(0.12, 0.72, 0.62, 0.05), YELLOW, s * 0.78, 1.0, 0.5); // chain guard
    for (const [r, a] of [[0.82, 2.2], [0.82, 3.0], [0.82, 3.7], [0.55, 2.7]]) { const q = cyl(gate, 0.045, 0.045, 0.05, STEEL, s * 0.74, cy - 2.12 + r * Math.sin(a), 0.05 + r * Math.cos(a), 12); q.rotation.z = Math.PI / 2; } add(gate, sweep([[s * 0.735, 1.98 - 2.12, -0.2], [s * 0.735, cy - 2.12, -0.75], [s * 0.735, 0.7 - 2.12, -0.55]], 0.03, 0.06), DARK);
    tube(fix, 0.03, STEEL, s * 0.79, 1.05, -0.1, s * 0.79, 1.6, -0.35, 10); tube(fix, 0.045, DARK, s * 0.79, 0.8, 0.0, s * 0.79, 1.2, -0.17, 10); // gate cylinders
    box(gate, 0.1, 0.07, 0.03, tailM, s * 0.6, 0.72 - 2.12, -0.8, false); farmWheel(b, s * 0.98, 0.5, 0.0, 0.5, 0.32, 0, wheels, { ribs: true, rim: CREAM }); });
  const belts = (g, a0, a1, r, y, z, m, w, n) => { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 1.32 / n; add(g, hoop(r, 0.02, a0, a1, z, cy + y, w, 12), m, x); } }; belts(fix, H, -H * 0.25, R - 0.04, 0, 0, BELT, 0.19, 6); belts(gate, H * 1.05, H * 2.55, R - 0.04, -2.12, 0.05, BELT, 0.19, 6);
  add(fix, hoop(R + 0.045, 0.03, H * 0.35, H, 0, cy, 1.4, 8), RED); add(gate, hoop(R + 0.045, 0.03, H * 1.04, H * 1.5, 0.05, cy - 2.12, 1.4, 8), RED); add(gate, sweep([[-0.7, 0.66 - 2.12, -0.72], [0.7, 0.66 - 2.12, -0.72]], 0.08, 0.1), YELLOW); add(gate, roundBox(0.7, 0.2, 0.02, 0.008), CREAM, 0, cy - 2.12, -0.955);
  const ax = cyl(fix, 0.05, 0.05, 1.8, IRON, 0, 0.5, 0, 10); ax.rotation.z = Math.PI / 2;
  const reel = new THREE.Group(); reel.position.set(0, 0.36, 0.98); reel.userData.r = 0.16; wheels.push(reel); b.add(reel); const rc = cyl(reel, 0.1, 0.1, 1.5, IRON, 0, 0, 0, 12); rc.rotation.z = Math.PI / 2; for (let i = 0; i < 4; i++) for (let j = 0; j < 13; j++) { const g = new THREE.BoxGeometry(0.012, 0.2, 0.012); g.translate(0, 0.17, 0); g.rotateX(i * H + (j % 2) * 0.4); add(reel, g, STEEL, -0.7 + j * 0.117).castShadow = false; } mergeChildren(reel); // spinning pickup teeth
  both((s) => { add(fix, slab([[0.72, 0.3], [1.08, 0.2], [1.24, 0.38], [1.1, 0.62], [0.72, 0.68]], 0.03, 0.006), YELLOW, s * 0.79, 0, 0); }); for (let i = -4; i <= 4; i++) tube(fix, 0.008, STEEL, i * 0.15, 0.66, 0.85, i * 0.15, 0.55, 1.24, 5, false); mergeChildren(fix); mergeChildren(gate);
  mergeRig(shell); return { shell, baler: b, gate, wheels };
}

// a round bale: spiral ends, string wraps and loose straw, all in one mesh coloured per point
export function baleGeometry() {
  const P = [], C = [], I = [], c = new THREE.Color(), A = 32, face = Array.from({ length: 11 }, (_, i) => 0.02 + i * 0.062), prof = [...face.map((r, i) => [r, -0.6 + (i % 2) * 0.012]), [0.7, -0.54], [0.72, -0.34], [0.728, -0.31], [0.715, -0.28], [0.725, -0.03], [0.73, 0], [0.718, 0.03], [0.72, 0.28], [0.728, 0.31], [0.71, 0.34], [0.7, 0.54], ...face.map((r, i) => [r, 0.6 - (i % 2) * 0.012]).reverse()];
  let sd = 77; const rnd = () => { sd = (sd + 0x6D2B79F5) | 0; let q = Math.imul(sd ^ (sd >>> 15), 1 | sd); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
  prof.forEach(([r, x], j) => { const end = Math.abs(x) > 0.58, tw = [13, 16, 19].includes(j); for (let i = 0; i <= A; i++) { if (i === A) { const k = P.length - A * 3; P.push(P[k], P[k + 1], P[k + 2]); C.push(C[k], C[k + 1], C[k + 2]); continue; } const a = i / A * Math.PI * 2, rr = r + (end || tw ? 0 : (rnd() - 0.5) * 0.022); P.push(x + (end ? (rnd() - 0.5) * 0.02 : 0), rr * Math.sin(a), rr * Math.cos(a)); const v = tw ? 1.2 : end ? 0.8 + 0.26 * Math.sin(r / 0.124 * 6.283 + a) + rnd() * 0.12 : 0.72 + rnd() * 0.42; c.setHex(tw ? 0xe6dcb8 : 0xc4a24e).multiplyScalar(v); C.push(c.r, c.g, c.b); } });
  const n = A + 1; for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < A; i++) { const a = j * n + i, q = a + 1, d = a + n, e = d + 1; I.push(a, q, d, q, e, d); }
  for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, x = (rnd() - 0.5) * 1.1, r = 0.71, l = 0.05 + rnd() * 0.09, b = P.length / 3, u = [0, Math.sin(a), Math.cos(a)], t = [rnd() - 0.5, Math.cos(a) * (rnd() - 0.5), -Math.sin(a) * (rnd() - 0.5)]; P.push(x - 0.006, u[1] * r, u[2] * r, x + 0.006, u[1] * r, u[2] * r, x + t[0] * l, (r + l * 0.7) * u[1] + t[1] * l, (r + l * 0.7) * u[2] + t[2] * l); c.setHex(0xdcc070); for (let k = 0; k < 3; k++) C.push(c.r, c.g, c.b); I.push(b, b + 1, b + 2, b, b + 2, b + 1); } // straw sticking out
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = prof.length * n; i < N.count; i++) { const l = Math.hypot(P[i * 3 + 1], P[i * 3 + 2]) || 1; N.setXYZ(i, 0, P[i * 3 + 1] / l, P[i * 3 + 2] / l); } return g;
}
export const BALE = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1 });
