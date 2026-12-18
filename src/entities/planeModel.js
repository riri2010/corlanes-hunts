// The airplane's body and cockpit, built from simple shapes. Model space: origin at the centre of gravity, +z = nose,
// +y = up, +x = the pilot's LEFT. The wheels touch the ground at y = -1.15.
// Everything a hand can reach registers itself in `ctl` (cockpit) or `walk` (outside) under an id.
import * as THREE from 'three';
import { mergeChildren } from '../world/batch.js';
import { texQ } from '../core/textures.js';
import { BREAKERS } from './planeSystems.js';

const mat = (c, r = 0.6, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });

// skin a body through cross-sections {z, w, yb, yt, c}: half width, bottom, top edge, crown height. open = no top face
function loft(secs) {
  const ring = (s) => { const { z, w, yb, yt, c } = s, h = yt - yb; return [[-w, yt], [-w, yb + h * 0.4], [-w * 0.86, yb + h * 0.12], [-w * 0.5, yb], [w * 0.5, yb], [w * 0.86, yb + h * 0.12], [w, yb + h * 0.4], [w, yt], [w * 0.6, yt + c], [-w * 0.6, yt + c]].map(([x, y]) => [x, y, z]); };
  const pos = [], idx = [], N = 10; for (const s of secs) for (const p of ring(s)) pos.push(...p);
  for (let i = 0; i < secs.length - 1; i++) for (let k = 0; k < N; k++) {
    if (secs[i].open && k >= 7 && k <= 9) continue; // cabin: leave the roof off
    const a = i * N + k, b = i * N + (k + 1) % N, c = a + N, d = b + N; idx.push(a, c, b, b, c, d);
  }
  const cap = (i, flip) => { for (let k = 1; k < N - 1; k++) { const a = i * N, b = a + k, c = a + k + 1; flip ? idx.push(a, c, b) : idx.push(a, b, c); } }; cap(0, false); cap(secs.length - 1, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
// wing panel from x0 to x1 (metres out), leading edge z / chord / height at each end
function wing(a, b, side) {
  const prof = [[0, 0], [0.04, 0.045], [0.18, 0.095], [0.38, 0.108], [0.7, 0.07], [1, 0.02], [1, -0.005], [0.6, -0.02], [0.3, -0.032], [0.06, -0.025]]; const pos = [], idx = [], N = prof.length;
  for (const e of [a, b]) for (const [z, y] of prof) pos.push(e.x * side, e.y + y * e.ch * 1.1, e.z - z * e.ch);
  for (let k = 0; k < N; k++) { const p = k, q = (k + 1) % N, r = p + N, s = q + N; side > 0 ? idx.push(p, q, r, q, s, r) : idx.push(p, r, q, q, r, s); }
  for (let k = 1; k < N - 1; k++) side > 0 ? idx.push(N, N + k, N + k + 1) : idx.push(N, N + k + 1, N + k);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}

// ------------------------------------------------------------------ instrument panel layout (metres; X right, Y up, from panel centre)
export const PANEL = { w: 1.14, h: 0.44, y: 0.25, z: 0.72 };
const deg = Math.PI / 180;
export const GAUGES = {
  asi: { x: -0.42, y: 0.125, r: 0.054, t: 'KNOTS', min: 0, max: 160, a0: 0, a1: 325, step: 10, lab: 20, arcs: [[41, 85, '#e8e8e8', 0.8], [47, 127, '#3fae4a', 0.9], [127, 155, '#e0c030', 0.9], [155, 158, '#d8302a', 0.9]] },
  ai: { x: -0.3, y: 0.125, r: 0.054 },
  alt: { x: -0.18, y: 0.125, r: 0.054, t: 'ALT', min: 0, max: 10, a0: 0, a1: 360, step: 1, lab: 1, wrap: true, sub: '100 FT' },
  tc: { x: -0.42, y: 0.005, r: 0.054, t: 'TURN', sub: '2 MIN' },
  hi: { x: -0.3, y: 0.005, r: 0.054 },
  vsi: { x: -0.18, y: 0.005, r: 0.054, t: 'VERT SPEED', min: -20, max: 20, a0: -260, a1: 80, step: 5, lab: 5, sub: '100 FPM' },
  tach: { x: -0.055, y: 0.005, r: 0.05, t: 'RPM x100', min: 0, max: 35, a0: -125, a1: 125, step: 1, lab: 5, arcs: [[22, 27, '#3fae4a', 0.9], [27, 27.5, '#d8302a', 0.9]] },
  oilT: { x: -0.525, y: 0.17, r: 0.032, t: 'OIL °C', min: 0, max: 120, a0: -120, a1: 120, step: 20, arcs: [[38, 118, '#3fae4a', 0.85]] },
  oilP: { x: -0.525, y: 0.095, r: 0.032, t: 'OIL PSI', min: 0, max: 115, a0: -120, a1: 120, step: 20, arcs: [[0, 25, '#d8302a', 0.85], [25, 60, '#e0c030', 0.85], [60, 90, '#3fae4a', 0.85]] },
  fuelL: { x: -0.525, y: 0.02, r: 0.032, t: 'FUEL L', min: 0, max: 1, a0: -90, a1: 90, step: 0.25, ends: ['E', 'F'] },
  fuelR: { x: -0.525, y: -0.055, r: 0.032, t: 'FUEL R', min: 0, max: 1, a0: -90, a1: 90, step: 0.25, ends: ['E', 'F'] },
  amp: { x: -0.075, y: 0.135, r: 0.032, t: 'AMPS', min: -60, max: 60, a0: -90, a1: 90, step: 20, ends: ['-', '+'] },
};
// switches along the bottom of the panel: [id, x, label, red?]
export const SWITCHES = [['bat', -0.395, 'BAT', 1], ['alt', -0.362, 'ALT', 1], ['beacon', -0.31, 'BCN'], ['landing', -0.275, 'LAND'], ['nav', -0.24, 'NAV'], ['strobe', -0.205, 'STROBE'], ['pitotHeat', -0.17, 'PITOT'], ['avionics', 0.055, 'RADIOS']];
const SWY = -0.155, KNY = -0.135;
const cbKeys = Object.keys(BREAKERS); const cbPos = (i) => [0.36 + (i % 4) * 0.052, -0.1 - Math.floor(i / 4) * 0.062];

function panelTexture() {
  const S = texQ.scale < 1 ? 1250 : 1800, c = document.createElement('canvas'); c.width = Math.round(PANEL.w * S); c.height = Math.round(PANEL.h * S); const g = c.getContext('2d');
  const X = (x) => (x + PANEL.w / 2) * S, Y = (y) => (PANEL.h / 2 - y) * S; const font = (px, w = 700) => { g.font = `${w} ${px * S}px "Barlow Condensed", Arial, sans-serif`; };
  g.fillStyle = '#26282a'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#313437'; g.fillRect(X(-0.475), Y(0.2), 0.36 * S, 0.27 * S); g.fillRect(X(0.09), Y(0.2), 0.2 * S, 0.22 * S);
  for (let i = 0; i < 2500; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.06)'; g.fillRect((i * 7919) % c.width, (i * 104729) % c.height, 2, 2); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [id, G] of Object.entries(GAUGES)) {
    const cx = X(G.x), cy = Y(G.y), R = G.r * S; g.fillStyle = '#0c0d0e'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.strokeStyle = '#55595d'; g.lineWidth = 0.003 * S; g.stroke();
    const A = (v) => (G.a0 + (G.a1 - G.a0) * (v - G.min) / (G.max - G.min) - 90) * deg;
    for (const [a, b, col, k] of G.arcs || []) { g.strokeStyle = col; g.lineWidth = R * 0.09; g.beginPath(); g.arc(cx, cy, R * k, A(a), A(b)); g.stroke(); }
    if (G.step) { g.strokeStyle = '#f0ede2'; g.fillStyle = '#f0ede2'; const n = Math.round((G.max - G.min) / G.step);
      for (let i = 0; i <= (G.wrap ? n - 1 : n); i++) { const v = G.min + i * G.step, a = A(v), big = G.lab ? Math.abs(v % G.lab) < 1e-6 : true; g.lineWidth = (big ? 0.0016 : 0.0009) * S; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 0.95, cy + Math.sin(a) * R * 0.95); g.lineTo(cx + Math.cos(a) * R * (big ? 0.8 : 0.86), cy + Math.sin(a) * R * (big ? 0.8 : 0.86)); g.stroke();
        if (G.lab && big) { font(G.r * 0.23); g.fillText(String(Math.abs(v)), cx + Math.cos(a) * R * 0.64, cy + Math.sin(a) * R * 0.64); } } }
    if (G.ends) { font(0.011); g.fillStyle = '#f0ede2'; G.ends.forEach((t, i) => g.fillText(t, cx + (i ? 1 : -1) * R * 0.62, cy + R * 0.22)); }
    if (G.t) { font(G.r > 0.04 ? 0.0085 : 0.0095); g.fillStyle = '#c8c4b8'; g.fillText(G.t, cx, cy + R * (G.r > 0.04 ? 0.3 : 0.55)); } if (G.sub) { font(0.007); g.fillText(G.sub, cx, cy + R * 0.46); }
    if (id === 'tc') { g.strokeStyle = '#f0ede2'; g.lineWidth = 0.002 * S; for (const s of [-1, 1]) for (const a of [0, 20]) { const t = (90 + s * 90 + s * a) * deg; g.beginPath(); g.moveTo(cx - Math.cos(t) * -R * 0.95, cy + Math.sin(a * deg) * R * 0.95); g.lineTo(cx - Math.cos(t) * -R * 0.8, cy + Math.sin(a * deg) * R * 0.8); g.stroke(); } g.fillStyle = '#e8e4d4'; g.fillRect(cx - R * 0.42, cy + R * 0.54, R * 0.84, R * 0.2); g.fillStyle = '#111'; g.fillRect(cx - R * 0.13, cy + R * 0.54, R * 0.02, R * 0.2); g.fillRect(cx + R * 0.11, cy + R * 0.54, R * 0.02, R * 0.2); }
  }
  const lab = (t, x, y, s = 0.0095, col = '#e6e2d4') => { font(s); g.fillStyle = col; g.fillText(t, X(x), Y(y)); };
  for (const [, x, t] of SWITCHES) lab(t, x, SWY + 0.03, 0.0085); lab('MASTER', -0.378, SWY + 0.041, 0.0085, '#ff8a70');
  { const x = -0.495, y = -0.145; [['OFF', -0.034, 0.004], ['R', -0.02, 0.03], ['L', 0.004, 0.036], ['BOTH', 0.032, 0.022], ['START', 0.041, -0.006]].forEach(([t, dx, dy]) => lab(t, x + dx, y + dy, 0.0085)); lab('IGNITION', x, y - 0.034, 0.0085); }
  lab('PRIMER', -0.1, KNY - 0.03); lab('CARB HEAT', 0.125, KNY - 0.03); lab('THROTTLE', 0.19, KNY - 0.03); lab('MIXTURE', 0.255, KNY - 0.03, 0.0095, '#ff8a70'); lab('FLAPS', 0.31, KNY + 0.055);
  ['0', '10', '20', '30'].forEach((t, i) => lab(t, 0.29, KNY + 0.035 - i * 0.024, 0.0085)); lab('VOLTS', -0.075, 0.187, 0.0085, '#ff8a70');
  cbKeys.forEach((k, i) => { const [x, y] = cbPos(i); lab(BREAKERS[k], x, y - 0.021, 0.0075); }); lab('PULL TO RESET IS NOT A THING. PUSH.', 0.435, -0.2, 0.0065, '#8a8f94');
  g.fillStyle = '#101214'; g.fillRect(X(0.33), Y(0.16), 0.2 * S, 0.2 * S); lab('GLOVE BOX', 0.43, 0.06, 0.011, '#6a6f74'); lab('C-GRLY', 0.19, 0.208, 0.016); lab('INTENTIONAL SPINS PROHIBITED WITH FLAPS EXTENDED', 0.435, 0.185, 0.0065);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function discTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  if (kind === 'ai') { g.fillStyle = '#3a82c4'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#6a4a28'; g.fillRect(0, 128, 256, 128); g.fillStyle = '#fff'; g.fillRect(0, 126, 256, 4); for (let i = 1; i <= 4; i++) for (const s of [-1, 1]) { const w = i % 2 ? 24 : 48; g.fillRect(128 - w / 2, 128 + s * i * 14 - 1, w, 2); } }
  else if (kind === 'hi') { g.fillStyle = '#0c0d0e'; g.fillRect(0, 0, 256, 256); g.translate(128, 128); g.fillStyle = '#f0ede2'; for (let d = 0; d < 360; d += 5) { g.save(); g.rotate(d * deg); g.fillRect(-1, -122, 2, d % 10 ? 8 : 14); if (d % 30 === 0) { g.font = '700 26px "Barlow Condensed", Arial'; g.fillText({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[d] || String(d / 10), 0, -92); } g.restore(); } }
  else if (kind === 'fuel') { g.fillStyle = '#b8bcc0'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#1a1a1a'; g.font = '700 34px "Barlow Condensed", Arial'; g.fillText('BOTH', 128, 26); g.fillText('LEFT', 40, 128); g.fillText('RIGHT', 214, 128); g.fillStyle = '#b01810'; g.fillText('OFF', 128, 232); g.fillStyle = '#1a1a1a'; g.font = '600 17px "Barlow Condensed", Arial'; g.fillText('FUEL SELECTOR', 128, 58); g.fillText('BOTH TANKS ON FOR TAKEOFF & LANDING', 128, 200); }
  else if (kind === 'radio') { g.fillStyle = '#0b0c0d'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#ff8a2a'; g.font = '700 46px "Courier New", monospace'; g.fillText('126.70', 128, 44); g.fillText('122.80', 128, 128); g.fillText('1200', 128, 214); g.fillStyle = '#b86a2a'; g.font = '600 16px Arial'; g.fillText('COM', 24, 44); g.fillText('NAV', 24, 128); g.fillText('XPDR', 28, 214); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function regTexture() { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#1d3a52'; g.font = '800 120px "Barlow Condensed", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('C-GRLY', 256, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

export function buildPlaneModel() {
  const root = new THREE.Group(); root.name = 'plane'; const out = { root, ctl: {}, walk: {}, needles: {}, parts: {} };
  const white = mat(0xf2f0e8, 0.35, 0.05), orange = mat(0xe8672a, 0.4, 0.05), navy = mat(0x1d3a52, 0.4, 0.05), dark = mat(0x1c1e20, 0.8), rubber = mat(0x18181a, 0.95), steel = mat(0x9aa0a4, 0.35, 0.7), grey = mat(0x4a4d50, 0.8), tan = mat(0x8a7558, 0.95), red = mat(0xc8201a, 0.6), yellow = mat(0xe8b820, 0.7);
  const glass = new THREE.MeshStandardMaterial({ color: 0xa8c4d0, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  const hull = white.clone(); hull.side = THREE.DoubleSide;
  const ext = new THREE.Group(); root.add(ext); const moving = [];
  const add = (geo, m, x, y, z, p = ext, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = p === ext; p.add(o); return o; };
  const box = (w, h, d, m, x, y, z, p, rx, ry, rz) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, p, rx, ry, rz);
  const cyl = (a, b, h, m, x, y, z, p, rx, ry, rz, seg = 10) => add(new THREE.CylinderGeometry(a, b, h, seg), m, x, y, z, p, rx, ry, rz);
  const rod = (a, b, r, m, p = ext, flat = 1) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 7), m); o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); o.scale.z = flat; o.castShadow = p === ext; p.add(o); return o; };
  // ---- fuselage
  add(loft([{ z: 2.02, w: 0.3, yb: -0.22, yt: 0.14, c: 0.05 }, { z: 1.8, w: 0.43, yb: -0.38, yt: 0.22, c: 0.06 }, { z: 1.0, w: 0.53, yb: -0.46, yt: 0.34, c: 0.06 }, { z: 0.95, w: 0.54, yb: -0.48, yt: 0.4, c: 0.01, open: 1 }, { z: 0.4, w: 0.565, yb: -0.5, yt: 0.4, c: 0.01, open: 1 }, { z: -1.2, w: 0.55, yb: -0.46, yt: 0.4, c: 0.01, open: 1 }, { z: -1.95, w: 0.46, yb: -0.36, yt: 0.46, c: 0.1 }, { z: -3.3, w: 0.28, yb: -0.12, yt: 0.4, c: 0.07 }, { z: -5.0, w: 0.07, yb: 0.12, yt: 0.36, c: 0.03 }]), hull, 0, 0, 0);
  for (const s of [-1, 1]) { // stripes, registration, cowl inlets and exhaust
    for (const [y, h, m] of [[0.08, 0.1, orange], [-0.01, 0.045, navy]]) { box(0.012, h, 2.15, m, s * 0.558, y, -0.12); rod([s * 0.553, y, -1.2], [s * 0.462, y + 0.02, -1.95], h / 2, m, ext, 0.15).scale.set(0.12, 1, 1); box(0.01, h, 0.78, m, s * 0.492, y, 1.39, ext, 0, s * -0.12); }
    const reg = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.29), new THREE.MeshStandardMaterial({ map: regTex, transparent: true, roughness: 0.5 })); reg.position.set(s * 0.385, 0.2, -2.62); reg.rotation.y = s * (Math.PI / 2 + 0.133); ext.add(reg);
    box(0.2, 0.13, 0.02, dark, s * 0.17, 0.05, 2.025);
  }
  cyl(0.04, 0.04, 0.3, steel, -0.2, -0.5, 1.5, ext, 0.5);
  // cabin roof posts and glass
  for (const s of [-1, 1]) { rod([s * 0.53, 0.4, 0.95], [s * 0.5, 0.98, 0.47], 0.028, white); rod([s * 0.56, 0.4, -0.42], [s * 0.53, 0.98, -0.42], 0.03, white); rod([s * 0.55, 0.4, -1.2], [s * 0.52, 0.98, -1.05], 0.04, white); rod([s * 0.4, 0.5, -1.95], [s * 0.45, 0.98, -1.05], 0.035, white); }
  const quad = (a, b, c, d) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, glass); m.renderOrder = 3; ext.add(m); };
  quad([0.53, 0.41, 0.95], [-0.53, 0.41, 0.95], [-0.5, 0.99, 0.47], [0.5, 0.99, 0.47]); quad([0.4, 0.54, -1.95], [-0.4, 0.54, -1.95], [-0.45, 0.99, -1.05], [0.45, 0.99, -1.05]);
  for (const s of [-1, 1]) { quad([s * 0.55, 0.41, 0.93], [s * 0.56, 0.41, -1.2], [s * 0.53, 0.99, -1.05], [s * 0.51, 0.99, 0.47]); quad([s * 0.55, 0.41, -1.2], [s * 0.42, 0.52, -1.95], [s * 0.45, 0.99, -1.05], [s * 0.53, 0.99, -1.05]); }
  box(1.08, 0.04, 1.62, hull, 0, 1.0, -0.3);
  // ---- wings
  const dy = (x) => 1.0 + (x - 0.5) * 0.03; const flaps = [], ails = [];
  for (const s of [-1, 1]) {
    add(wing({ x: 0, y: 1.0, z: 0.52, ch: 1.24 }, { x: 2.7, y: dy(2.7), z: 0.52, ch: 1.24 }, s), white, 0, 0, 0); add(wing({ x: 2.7, y: dy(2.7), z: 0.52, ch: 1.24 }, { x: 5.45, y: dy(5.45), z: 0.4, ch: 0.88 }, s), white, 0, 0, 0);
    box(0.5, 0.035, 0.02, orange, s * 5.2, dy(5.2) + 0.02, 0.42, ext, 0, s * 0.04); box(0.06, 0.08, 0.8, orange, s * 5.47, dy(5.47) + 0.02, 0, ext);
    const surf = (x0, x1, z0, z1, ch, m) => { const p = new THREE.Group(); const len = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2; p.position.set(s * cx, dy(cx) + 0.02, (z0 + z1) / 2); p.rotation.order = 'YZX'; p.rotation.y = s * Math.atan2(z0 - z1, x1 - x0) * -1; p.rotation.z = s * 0.03; ext.add(p); const o = box(len, 0.05, ch, m, 0, 0, -ch / 2, p); o.castShadow = true; moving.push(p); return p; };
    flaps.push(surf(0.58, 2.66, -0.72, -0.72, 0.4, white)); const al = surf(2.74, 5.35, -0.72, -0.5, 0.28, white); al.userData.s = s; ails.push(al);
    rod([s * 0.54, -0.36, 0.02], [s * 2.55, dy(2.55) - 0.03, -0.05], 0.05, white, ext, 1.9);
    // main gear
    rod([s * 0.4, -0.44, -0.35], [s * 1.2, -0.95, -0.35], 0.035, white, ext, 2.2); cyl(0.2, 0.2, 0.15, rubber, s * 1.27, -0.95, -0.35, ext, 0, 0, Math.PI / 2, 16); cyl(0.09, 0.09, 0.16, steel, s * 1.27, -0.95, -0.35, ext, 0, 0, Math.PI / 2);
    box(0.19, 0.15, 0.5, white, s * 1.27, -0.82, -0.38); box(0.195, 0.05, 0.51, orange, s * 1.27, -0.85, -0.38);
    // tip lights
    out.parts[s > 0 ? 'navL' : 'navR'] = add(new THREE.SphereGeometry(0.045, 8, 6), mat(s > 0 ? 0x801010 : 0x108030, 0.3, 0, { emissive: s > 0 ? 0xff2010 : 0x10ff50, emissiveIntensity: 0 }), s * 5.52, dy(5.5), 0.28);
  }
  const strobe = add(new THREE.SphereGeometry(0.04, 8, 6), mat(0xe0e0e0, 0.3, 0, { emissive: 0xffffff, emissiveIntensity: 0 }), 5.52, dy(5.5) + 0.05, 0.1); const strobe2 = add(strobe.geometry, strobe.material, -5.52, dy(5.5) + 0.05, 0.1); out.parts.strobe = strobe;
  const land = add(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 12), mat(0xd8d8d0, 0.2, 0.3, { emissive: 0xfff4d0, emissiveIntensity: 0 }), 0, -0.14, 2.03, ext, Math.PI / 2); out.parts.landing = land;
  // nose gear
  const nose = new THREE.Group(); nose.position.set(0, -0.4, 1.3); ext.add(nose); cyl(0.035, 0.035, 0.5, steel, 0, -0.2, 0, nose); cyl(0.17, 0.17, 0.13, rubber, 0, -0.58, 0, nose, 0, 0, Math.PI / 2, 14); box(0.2, 0.14, 0.46, white, 0, -0.46, -0.04, nose); out.parts.nose = nose; moving.push(nose);
  // ---- tail
  for (const s of [-1, 1]) add(wing({ x: 0.04, y: 0.3, z: -4.0, ch: 0.72 }, { x: 1.7, y: 0.3, z: -4.25, ch: 0.46 }, s), white, 0, 0, 0);
  const elev = new THREE.Group(); elev.position.set(0, 0.31, -4.7); ext.add(elev); for (const s of [-1, 1]) box(1.62, 0.04, 0.38, white, s * 0.89, 0, -0.19, elev); out.parts.elev = elev; moving.push(elev);
  { const sh = new THREE.Shape(); sh.moveTo(3.1, 0.42); sh.lineTo(4.0, 0.58); sh.lineTo(4.65, 1.62); sh.lineTo(4.98, 1.62); sh.lineTo(4.86, 0.3); sh.lineTo(3.1, 0.3); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false }); const f = add(g, white, 0.035, 0, 0, ext, 0, Math.PI / 2); f.position.x = -0.035; f.rotation.y = Math.PI / 2; out.parts.fin = f; } // shape x runs aft: +90° about y sends +x to -z
  const rud = new THREE.Group(); rud.position.set(0, 0.96, -4.93); ext.add(rud); box(0.05, 1.32, 0.42, orange, 0, 0, -0.2, rud); box(0.055, 0.1, 0.425, navy, 0, 0.35, -0.2, rud); out.parts.rudder = rud; moving.push(rud);
  const bcn = add(new THREE.SphereGeometry(0.05, 8, 6), mat(0x701008, 0.3, 0, { emissive: 0xff2008, emissiveIntensity: 0 }), 0, 1.67, -4.82); out.parts.beacon = bcn;
  // ---- propeller
  const prop = new THREE.Group(); prop.position.set(0, 0.0, 2.1); ext.add(prop); add(new THREE.ConeGeometry(0.16, 0.34, 16), orange, 0, 0, 0.16, prop, Math.PI / 2); const blades = new THREE.Group(); prop.add(blades);
  for (const s of [-1, 1]) { box(0.13, 0.8, 0.03, dark, 0, s * 0.5, 0, blades, 0, s * 0.45); box(0.115, 0.1, 0.032, yellow, 0, s * 0.9, 0, blades, 0, s * 0.3); }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 28), new THREE.MeshBasicMaterial({ color: 0x9a9a90, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide })); disc.visible = false; disc.renderOrder = 4; prop.add(disc); Object.assign(out.parts, { prop, blades, disc, flaps, ails }); moving.push(prop);

  // ---- walk-around items: what you see, plus an unseen (easier to point at) touch box
  const hitMat = new THREE.MeshBasicMaterial(); const touch = (id, w, h, d, x, y, z, p = root, map = out.walk) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hitMat); m.visible = false; m.position.set(x, y, z); p.add(m); map[id] = m; m.userData.id = id; return m; };
  const props = out.props = {}; const prp = (id) => { const g = new THREE.Group(); root.add(g); props[id] = g; return g; };
  { const g = prp('chocks'); for (const z of [-0.09, -0.61]) box(0.3, 0.14, 0.12, yellow, 1.27, -1.08, z, g, z > -0.3 ? 0.4 : -0.4); rod([1.43, -1.1, -0.6], [1.43, -1.1, -0.1], 0.01, yellow, g); touch('chocks', 0.5, 0.45, 1.0, 1.3, -1.0, -0.35); }
  for (const [id, x, y0, z] of [['tieL', 3.0, 0.98, -0.1], ['tieR', -3.0, 0.98, -0.1], ['tieT', 0, 0.1, -4.9]]) { const g = prp(id); rod([x, y0, z], [x + (x ? Math.sign(x) * 0.25 : 0), -1.14, z - (x ? 0 : 0.35)], 0.014, tan, g); cyl(0.09, 0.09, 0.03, steel, x + (x ? Math.sign(x) * 0.25 : 0), -1.13, z - (x ? 0 : 0.35), root); touch(id, 0.45, y0 + 1.15, 0.5, x + (x ? Math.sign(x) * 0.12 : 0), (y0 - 1.15) / 2, z - (x ? 0 : 0.2)); }
  { rod([1.9, 0.98, 0.1], [1.9, 0.86, 0.14], 0.012, steel); rod([1.9, 0.86, 0.14], [1.9, 0.86, 0.5], 0.01, steel); const g = prp('pitotCover'); cyl(0.028, 0.028, 0.26, red, 1.9, 0.86, 0.4, g, Math.PI / 2); box(0.09, 0.3, 0.01, red, 1.9, 0.7, 0.34, g); touch('pitotCover', 0.35, 0.6, 0.6, 1.9, 0.75, 0.35); }
  { const g = prp('plugs'); for (const s of [-1, 1]) box(0.2, 0.13, 0.05, red, s * 0.17, 0.05, 2.05, g); box(0.06, 0.2, 0.01, red, 0.1, -0.1, 2.09, g); touch('plugs', 0.62, 0.34, 0.2, 0, 0.03, 2.03); }
  for (const [id, x, y, z] of [['sumpL', 0.95, 0.96, -0.45], ['sumpR', -0.95, 0.96, -0.45], ['sumpN', 0.32, -0.42, 1.2]]) { cyl(0.018, 0.018, 0.04, steel, x, y, z); touch(id, 0.3, 0.26, 0.3, x, y - 0.06, z); }
  { box(0.2, 0.008, 0.16, grey, -0.2, 0.4, 1.35, ext, 0.0, 0, 0.12); touch('oil', 0.3, 0.2, 0.26, -0.2, 0.38, 1.35); }

  // ---------------------------------------------------------------- cockpit
  const cab = new THREE.Group(); root.add(cab); out.cabin = cab; const fixed = new THREE.Group(); cab.add(fixed); const cmv = [];
  box(1.02, 0.02, 2.2, grey, 0, -0.43, -0.1, fixed); box(1.04, 0.86, 0.03, grey, 0, 0.0, 0.94, fixed); // floor, firewall
  for (const s of [-1, 1]) { box(0.015, 0.62, 2.0, tan, s * 0.52, 0.09, -0.16, fixed); box(0.46, 0.14, 0.5, tan, s * 0.28, -0.16, -0.12, fixed); box(0.44, 0.62, 0.1, tan, s * 0.28, 0.16, -0.42, fixed, -0.15); box(0.1, 0.02, 0.14, steel, s * 0.28 - 0.09, -0.3, 0.72, fixed, -0.7); box(0.1, 0.02, 0.14, steel, s * 0.28 + 0.09, -0.3, 0.72, fixed, -0.7); }
  box(1.0, 0.5, 0.1, tan, 0, 0.05, -1.15, fixed, -0.15); box(1.0, 0.14, 0.45, tan, 0, -0.18, -0.9, fixed); box(1.16, 0.025, 0.28, dark, 0, 0.48, 0.82, fixed); box(0.17, 0.42, 0.2, dark, 0, -0.2, 0.78, fixed); box(1.0, 0.02, 1.5, mat(0xd8d2c4, 0.95), 0, 0.965, -0.3, fixed);
  // panel group: local +x = pilot's right, +z = toward the pilot
  const P = new THREE.Group(); P.position.set(0, PANEL.y, PANEL.z); P.rotation.y = Math.PI; P.scale.set(0.9, 0.92, 1); cab.add(P); out.panel = P;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(PANEL.w, PANEL.h), new THREE.MeshStandardMaterial({ map: panelTexture(), roughness: 0.85, emissive: 0xffffff, emissiveIntensity: 0 })); face.material.emissiveMap = face.material.map; P.add(face); out.face = face.material;
  const ndl = mat(0xf5f2e6, 0.6, 0, { emissive: 0xf5f2e6, emissiveIntensity: 0.25 }); out.ndl = ndl;
  const needle = (id, G, L = 0.78, w = 0.0045) => { const p = new THREE.Group(); p.position.set(G.x, G.y, 0.004); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, G.r * L), ndl); m.position.y = G.r * L * 0.4; p.add(m); P.add(p); out.needles[id] = p; return p; };
  for (const [id, G] of Object.entries(GAUGES)) if (G.max !== undefined) needle(id, G, G.r < 0.04 ? 0.8 : 0.78, G.r < 0.04 ? 0.003 : 0.0045); const k2 = needle('alt1k', GAUGES.alt, 0.5, 0.008); k2.position.z = 0.003;
  const dial = (id, kind, r) => { const G = GAUGES[id], t = discTexture(kind), m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0 })); m.position.set(G.x, G.y, 0.002); P.add(m); out.needles[id] = m; return m; };
  const ai = dial('ai', 'ai', GAUGES.ai.r * 0.95); ai.material.map.repeat.set(0.75, 0.75); ai.material.map.offset.set(0.125, 0.125); dial('hi', 'hi', GAUGES.hi.r * 0.95); out.dials = [ai.material, out.needles.hi.material];
  const amber = mat(0xff9a20, 0.5, 0, { emissive: 0xff9a20, emissiveIntensity: 0.5 }); const pbox = (w, h, d, m, x, y, z, rz = 0, p = P) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.z = rz; p.add(o); return o; };
  { const G = GAUGES.ai; pbox(0.03, 0.003, 0.002, amber, G.x - 0.025, G.y, 0.005); pbox(0.03, 0.003, 0.002, amber, G.x + 0.025, G.y, 0.005); pbox(0.005, 0.005, 0.002, amber, G.x, G.y, 0.005); const H = GAUGES.hi; pbox(0.003, 0.04, 0.002, amber, H.x, H.y, 0.005); pbox(0.026, 0.003, 0.002, amber, H.x, H.y + 0.004, 0.005);
    const T = GAUGES.tc, tg = new THREE.Group(); tg.position.set(T.x, T.y, 0.004); P.add(tg); pbox(0.084, 0.003, 0.001, ndl, 0, 0, 0, 0, tg); pbox(0.007, 0.007, 0.001, ndl, 0, 0, 0, 0, tg); pbox(0.003, 0.014, 0.001, ndl, 0, 0.007, 0, 0, tg); out.needles.tc = tg; const ball = new THREE.Mesh(new THREE.CircleGeometry(0.0047, 12), mat(0x111111)); ball.position.set(T.x, T.y - 0.035, 0.005); P.add(ball); out.needles.ball = ball; }
  const ph = (id, w, h, x, y, z = 0.02, d = 0.05) => touch(id, w, h, d, x, y, z, P, out.ctl);
  // radios
  { const t = discTexture('radio'), m = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.19), new THREE.MeshBasicMaterial({ map: t })); m.position.set(0.19, 0.09, 0.003); P.add(m); out.radio = m.material; }
  const volt = pbox(0.014, 0.008, 0.004, mat(0x401010, 0.4, 0, { emissive: 0xff2010, emissiveIntensity: 0 }), -0.075, 0.2, 0.003); out.voltLamp = volt.material;
  // switches and breakers
  for (const [id, x, , r] of SWITCHES) { const s = pbox(0.018, 0.026, 0.014, r ? red : dark, x, SWY, 0.006); s.userData.sw = 1; out.parts['sw_' + id] = s; ph(id, 0.03, 0.05, x, SWY); }
  cbKeys.forEach((k, i) => { const [x, y] = cbPos(i); const o = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.016, 10), dark); o.rotation.x = Math.PI / 2; o.position.set(x, y, 0.004); P.add(o); const w = new THREE.Mesh(new THREE.CylinderGeometry(0.0086, 0.0086, 0.005, 10), ndl); w.rotation.x = Math.PI / 2; w.position.y = -0.0; o.add(w); w.rotation.x = 0; w.position.set(0, -0.004, 0); out.parts['cb_' + k] = o; ph('cb_' + k, 0.044, 0.045, x, y); });
  // ignition
  { const kg = new THREE.Group(); kg.position.set(-0.495, -0.145, 0.004); P.add(kg); const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.01, 14), steel); ring.rotation.x = Math.PI / 2; kg.add(ring); const key = new THREE.Group(); kg.add(key); pbox(0.004, 0.028, 0.03, mat(0xd0b050, 0.3, 0.8), 0, 0, 0.02, 0, key); pbox(0.003, 0.02, 0.05, red, 0, -0.03, 0.03, 0, key); out.parts.key = key; out.parts.keyRing = kg; ph('key', 0.1, 0.085, -0.495, -0.14); }
  // plungers: knob on a shaft; pulled out = toward the pilot
  const plunger = (id, x, y, col, r, shape) => { const g = new THREE.Group(); g.position.set(x, y, 0.012); P.add(g); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.11, 6), steel); sh.rotation.x = Math.PI / 2; sh.position.z = -0.05; g.add(sh); const k = new THREE.Mesh(shape === 'box' ? new THREE.BoxGeometry(r * 2.4, 0.016, r * 1.2) : new THREE.CylinderGeometry(r, r * 0.8, 0.02, shape === 'hex' ? 8 : 16), col); k.rotation.x = Math.PI / 2; g.add(k); out.parts[id] = g; const h = touch(id, 0.058, 0.075, 0.09, 0, 0, 0.02, g, out.ctl); return h; };
  plunger('primer', -0.1, KNY, steel, 0.012); plunger('carbHeat', 0.125, KNY, dark, 0.011, 'box'); plunger('thr', 0.19, KNY, dark, 0.019); plunger('mix', 0.255, KNY, red, 0.016, 'hex');
  { const f = pbox(0.026, 0.014, 0.03, white, 0.315, KNY + 0.035, 0.015); out.parts.flapLever = f; ph('flaps', 0.06, 0.12, 0.31, KNY); }
  // yokes
  out.yokes = []; for (const x of [-0.28, 0.28]) { const y = new THREE.Group(); y.position.set(x, -0.1, 0); P.add(y); const col = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 8), steel); col.rotation.x = Math.PI / 2; col.position.z = 0.05; y.add(col); const wh = new THREE.Group(); wh.position.z = 0.18; y.add(wh); pbox(0.2, 0.03, 0.025, dark, 0, 0, 0, 0, wh); for (const s of [-1, 1]) pbox(0.026, 0.1, 0.026, dark, s * 0.11, 0.035, 0, -s * 0.2, wh); out.yokes.push({ g: y, wh }); }
  { const g = new THREE.Group(); g.position.set(-0.28, -0.1, 0.03); P.add(g); pbox(0.007, 0.07, 0.007, steel, 0, 0, 0, 0, g); pbox(0.075, 0.055, 0.004, red, 0, 0.055, 0.01, 0, g); pbox(0.2, 0.012, 0.004, red, -0.1, 0.0, 0.01, -0.12, g); props.lock = g; ph('lock', 0.1, 0.12, -0.28, -0.065, 0.05, 0.06); }
  { const g = new THREE.Group(); g.position.set(-0.43, -0.245, 0.03); P.add(g); pbox(0.07, 0.016, 0.02, dark, 0, 0, 0, 0, g); pbox(0.01, 0.01, 0.12, steel, 0, 0, -0.06, 0, g); out.parts.park = g; const h = touch('park', 0.12, 0.06, 0.08, 0, 0, 0.02, g, out.ctl); void h; }
  // pedestal: trim wheel and fuel selector (you have to look down for these)
  { const t = new THREE.Group(); t.position.set(0.03, -0.04, 0.665); cab.add(t); const w = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 18), dark); w.rotation.z = Math.PI / 2; t.add(w); for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.012), grey); b.position.set(0, Math.cos(i * 0.785) * 0.075, Math.sin(i * 0.785) * 0.075); t.add(b); } out.parts.trimWheel = t; touch('trim', 0.09, 0.2, 0.14, 0.03, -0.04, 0.62, cab, out.ctl); const ind = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.006, 0.006), amber); ind.position.set(-0.025, -0.04, 0.66); cab.add(ind); out.parts.trimInd = ind; }
  { const t = discTexture('fuel'), pl = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); const g = new THREE.Group(); g.position.set(0, -0.33, 0.5); g.rotation.set(-Math.PI / 2 + 0.55, 0, Math.PI, 'ZXY'); g.rotation.set(0, 0, 0); cab.add(g); box(0.2, 0.18, 0.2, dark, 0, -0.095, 0, g); pl.rotation.x = -Math.PI / 2; pl.rotation.z = Math.PI; pl.position.y = 0.002; g.add(pl); const h = new THREE.Group(); h.position.y = 0.014; g.add(h); const bar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.07), red); bar.position.z = 0.012; h.add(bar); out.parts.selector = h; touch('sel', 0.2, 0.1, 0.2, 0, 0.03, 0, g, out.ctl); }
  { const b = new THREE.Group(); cab.add(b); box(0.46, 0.045, 0.012, grey, 0.28, 0.02, 0.2, b, -0.5); box(0.06, 0.06, 0.02, steel, 0.28, 0.025, 0.21, b, -0.5); props.belt = b; const l = new THREE.Group(); cab.add(l); box(0.045, 0.02, 0.2, grey, 0.49, -0.07, 0.02, l); box(0.06, 0.03, 0.06, steel, 0.49, -0.06, 0.14, l); props.beltLoose = l; touch('belt', 0.5, 0.2, 0.26, 0.28, -0.02, 0.16, cab, out.ctl); }

  mergeChildren(ext, moving); mergeChildren(fixed); for (const m of ext.children) m.castShadow = !(m.material?.transparent);
  // a ring used to point at things (walkthrough only)
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 28), new THREE.MeshBasicMaterial({ color: 0x7dff6a, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide, fog: false })); ring.renderOrder = 99; ring.visible = false; out.ring = ring;
  return out;
}
const regTex = typeof document !== 'undefined' ? regTexture() : null;
