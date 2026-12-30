// The detailed 3D trees the tree pictures are photographed from. The game itself only draws the pictures.
// Trees and brush up close: trunks with bark plus cards cut from the foliage sheet (drawn by tools/foliage/make.py).
// uv.x below zero means "take the bark texture instead": one material, one draw call per kind of tree.
import * as THREE from 'three';
import { srgb, mulberry32 } from '/src/core/utils.js';

const TILE = { bough: [0, 0, 0.5, 0.5], pine: [0.5, 0, 1, 0.5], aspen: [0, 0.5, 0.5, 1], bush: [0.5, 0.5, 0.75, 0.75], grass: [0.75, 0.5, 1, 0.75], dry: [0.5, 0.75, 0.75, 1], fern: [0.75, 0.75, 1, 1] };
export const TILES = TILE;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

class Cards {
  constructor(seed) { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.r = mulberry32(seed); }
  rnd(a, b) { return a + (b - a) * this.r(); }
  vert(p, n, u, v, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  uv(t, a, b) { const [x0, y0, x1, y1] = TILE[t], e = 0.004; return [x0 + e + (x1 - x0 - 2 * e) * a, 1 - (y0 + e + (y1 - y0 - 2 * e) * b)]; }
  // a drooping conifer bough: 3 wide so that it folds along its spine and never disappears edge-on
  bough(y, ang, len, { rise = 0.06, droop = 0.4, fold = 0.85, wide = 1.05, shade = 1, rows = 2, r0 = 0.05 }) {
    const ca = Math.cos(ang), sa = Math.sin(ang), hue = this.rnd(0.9, 1.1), w = len * wide, flip = this.r() < 0.5, ids = [];
    for (let j = 0; j <= rows; j++) { const s = j / rows, d = r0 + len * s * 0.97, h = y + len * (rise * s - droop * s * s);
      for (let k = -1; k <= 1; k++) { const o = k * w * 0.5 * Math.cos(fold), drop = k ? -w * 0.5 * Math.sin(fold) * (0.55 + 0.45 * s) : 0; const b = (0.40 + 0.85 * Math.pow(s, 0.75)) * shade * (k ? 0.94 : 1); const [u, v] = this.uv('bough', s, flip ? 0.5 - k / 2 : 0.5 + k / 2);
        ids.push(this.vert(V(ca * d - sa * o, h + drop, sa * d + ca * o), V(ca * 0.7 - sa * k * 0.35, 0.62 - (k ? 0.12 : 0), sa * 0.7 + ca * k * 0.35).normalize(), u, v, [b * hue, b, b * (2 - hue)])); } }
    for (let j = 0; j < rows; j++) for (let k = 0; k < 2; k++) { const a = ids[j * 3 + k], b = ids[j * 3 + k + 1], c = ids[j * 3 + 3 + k], d = ids[j * 3 + 4 + k]; this.i.push(a, b, c, b, d, c); }
  }
  // crossed square cards: a tuft or a cluster of leaves. Light falls on them as on a ball around `core`
  tuft(t, p, size, core, { n = 2, shade = 1, tilt = 0.5, hue = 0.08, flat = 1 }) {
    const out = p.clone().sub(core).normalize(), a0 = this.r() * 6.28, h1 = this.rnd(1 - hue, 1 + hue), under = 0.62 + 0.38 * (out.y * 0.5 + 0.5);
    for (let k = 0; k < n; k++) { const a = a0 + k * Math.PI / n, e = this.rnd(-tilt, tilt); const R = V(Math.cos(a), 0, Math.sin(a)), U = V(-Math.sin(a) * Math.sin(e), Math.cos(e), Math.cos(a) * Math.sin(e)); const mir = this.r() < 0.5, ids = [];
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = p.clone().addScaledVector(R, x * size / 2).addScaledVector(U, y * size / 2 * flat); const nn = q.clone().sub(core).normalize().multiplyScalar(0.8); nn.y += 0.62; nn.normalize(); const [u, v] = this.uv(t, mir ? 0.5 - x / 2 : 0.5 + x / 2, 0.5 - y / 2); const b = shade * under * (0.9 + 0.14 * y); ids.push(this.vert(q, nn, u, v, [b * h1, b, b * (2 - h1)])); }
      this.i.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]); }
  }
  // a round limb along a list of points [x, y, z, radius]; bark: 0 conifer, 1 aspen
  limb(pts, seg, hex, { bark = 0, vlen = 3, cap = null, jitter = 0 } = {}) {
    const c = srgb(hex); let run = 0; const rows = []; const T = pts.map((p) => V(p[0], p[1], p[2]));
    pts.forEach((p, i) => { const d = T[Math.min(i + 1, T.length - 1)].clone().sub(T[Math.max(i - 1, 0)]).normalize(); const a = Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0); const X = a.clone().addScaledVector(d, -a.dot(d)).normalize(), Z = V().crossVectors(d, X); if (i) run += T[i].distanceTo(T[i - 1]); const row = [];
      for (let k = 0; k <= seg; k++) { const an = k / seg * Math.PI * 2, nn = X.clone().multiplyScalar(Math.cos(an)).addScaledVector(Z, Math.sin(an)), jr = 1 + (jitter ? Math.sin(an * 3 + i) * jitter : 0); const s = 0.86 + 0.28 * (0.5 + 0.5 * nn.y) * (Math.abs(d.y) < 0.7 ? 1 : 0.5); row.push(this.vert(T[i].clone().addScaledVector(nn, p[3] * jr), nn, -(bark * 0.5 + 0.01 + 0.48 * k / seg), run / vlen, [c[0] * s, c[1] * s, c[2] * s])); }
      rows.push(row); });
    for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < seg; k++) { const a = rows[i][k], b = rows[i][k + 1], e = rows[i + 1][k], f = rows[i + 1][k + 1]; this.i.push(a, e, b, b, e, f); }
    if (cap !== null) for (const i of [0, rows.length - 1]) { const cc = srgb(cap), d = T[i].clone().sub(T[i ? i - 1 : 1]).normalize(); const m = this.vert(T[i], d, -0.2, 0.2, cc.map((x) => x * 0.8)); const ring = rows[i].slice(0, seg).map((q) => this.vert(V(this.p[q * 3], this.p[q * 3 + 1], this.p[q * 3 + 2]), d, -0.2, 0.2, cc)); for (let k = 0; k < seg; k++) this.i.push(m, ring[k], ring[(k + 1) % seg]); }
  }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}

function spruce(seed, tall = 15.4, tiers = 17, base = 1.5, wide = 2.6) {
  const c = new Cards(seed), q0 = Math.min(1, tall / 11); c.limb([[0, -0.6, 0, 0.36 * q0], [0, 0.4 * q0, 0, 0.27 * q0], [0, tall * 0.55, 0, 0.15 * q0], [0, tall - 0.4 * q0, 0, 0.03 * q0]], 6, 0xa89a8a, { vlen: 2.4 });
  if (tall > 6) c.limb([[0, base + 1.3, 0, 0.42], [0, tall * 0.55, 0, 0.27], [0, tall - 2.6, 0, 0.04]], 6, 0x4a6a40); // dark heart of the crown
  for (let k = 0; k < tiers; k++) { const t = k / tiers, len = wide * Math.pow(1 - t, 0.85) + 0.3 * Math.min(1, tall / 8), n = tall < 6 ? 4 : t < 0.6 ? 6 : 5; const y = base + Math.pow(t, 0.94) * (tall - base - 1.0 * q0);
    for (let j = 0; j < n; j++) c.bough(y + c.rnd(-0.22, 0.22), k * 2.4 + (j + c.rnd(-0.2, 0.2)) * Math.PI * 2 / n, len * c.rnd(0.74, 1.18), { rise: 0.05 + t * 0.4, droop: 0.42 - t * 0.12, shade: 0.8 + t * 0.32, rows: len > 1.2 ? 2 : 1, wide: 1.05 + t * 0.45 }); }
  for (let j = 0; j < 3; j++) { const top = Math.min(1, tall / 8), a = j * Math.PI / 3, ca = Math.cos(a) * 0.42 * top, sa = Math.sin(a) * 0.42 * top, y0 = tall - 1.9 * top, y1 = tall + 0.35 * top, q = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([x, s]) => { const [u, v] = c.uv('bough', 0.35 + 0.65 * s, 0.5 + x * 0.32); return c.vert(V(ca * x, y0 + (y1 - y0) * s, sa * x), V(ca * x, 0.8, sa * x).normalize(), u, v, [0.85 + s * 0.3, 0.85 + s * 0.3, 0.8 + s * 0.3]); }); c.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  return c;
}
function pine(seed) {
  const c = new Cards(seed); c.limb([[0, -0.6, 0, 0.32], [0, 0.4, 0, 0.27], [0.05, 6, 0.04, 0.2], [0.12, 11, -0.05, 0.12], [0.05, 13.6, 0, 0.03]], 7, 0xcbb09a, { vlen: 2.6 }); const core = V(0, 10.6, 0);
  for (let k = 0; k < 5; k++) { const y = 3.6 + k * 0.95, a = c.r() * 6.28, l = c.rnd(0.5, 1.1); c.limb([[Math.cos(a) * 0.15, y, Math.sin(a) * 0.15, 0.035], [Math.cos(a) * l, y - 0.12, Math.sin(a) * l, 0.008]], 3, 0x7d6c5c); } // dead lower twigs
  for (let k = 0; k < 24; k++) { const t = k / 24, y = 7.6 + t * 5.7, a = k * 2.4 + c.rnd(-0.3, 0.3), l = (1.95 * Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.26)) + 0.15) * c.rnd(0.65, 1.12), ex = Math.cos(a) * l, ez = Math.sin(a) * l, ey = y + l * 0.28;
    if (k % 2 === 0) c.limb([[0, y - 0.1, 0, 0.05], [ex * 0.9, ey - 0.1, ez * 0.9, 0.014]], 3, 0x9a7458);
    c.tuft('pine', V(ex, ey, ez), c.rnd(1.35, 1.9), core, { n: 2, shade: 0.72 + t * 0.4 }); if (l > 1) c.tuft('pine', V(ex * 0.5, ey - 0.02, ez * 0.5), 1.3, core, { n: 1, shade: 0.55 + t * 0.3, tilt: 1.2 }); }
  c.tuft('pine', V(0.05, 13.7, 0), 1.3, core, { n: 3, shade: 1.12 }); return c;
}
function aspen(seed) {
  const t = new Cards(seed), l = new Cards(seed + 1), core = V(0, 10.6, 0); t.limb([[0, -0.6, 0, 0.26], [0, 0.5, 0, 0.2], [0.12, 5, 0.06, 0.155], [0.02, 9, 0.1, 0.1], [0.12, 13.2, 0, 0.025]], 7, 0xffffff, { bark: 1, vlen: 3.2 });
  for (let k = 0; k < 13; k++) { const f = k / 13, y = 6.4 + f * 5.6, a = k * 2.4 + t.rnd(-0.3, 0.3), len = (1.85 * Math.sin(Math.PI * Math.min(1, f * 0.7 + 0.28)) + 0.1) * t.rnd(0.7, 1.1), ex = Math.cos(a) * len, ez = Math.sin(a) * len, ey = y + len * 0.75; t.limb([[0.06, y, 0.06, 0.05], [ex * 0.55, y + len * 0.32, ez * 0.55, 0.03], [ex, ey, ez, 0.008]], 3, 0xcfcabc, { bark: 1, vlen: 3 });
    l.tuft('aspen', V(ex, ey, ez), l.rnd(1.6, 2.1), core, { n: 2, shade: 0.8 + f * 0.3, tilt: 0.7 }); l.tuft('aspen', V(ex * 0.55, y + len * 0.4, ez * 0.55), 1.5, core, { n: 1, shade: 0.66 + f * 0.25, tilt: 1 }); }
  l.tuft('aspen', V(0.1, 13.2, 0), 1.7, core, { n: 3, shade: 1.12 }); return [t, l];
}
export function treeGeometries() {
  const [aspenTrunk, aspenLeaf] = aspen(21);
  const snag = new Cards(5); snag.limb([[0, -0.5, 0, 0.27], [0.05, 3, 0, 0.18], [-0.08, 6, 0.05, 0.11], [0.03, 8.3, 0.1, 0.03]], 6, 0xb5aca0, { jitter: 0.1 }); for (let k = 0; k < 9; k++) { const y = 2.4 + k * 0.62, a = k * 2.4, l = snag.rnd(0.5, 1.5); snag.limb([[0, y, 0, 0.045], [Math.cos(a) * l * 0.6, y + l * 0.1, Math.sin(a) * l * 0.6, 0.026], [Math.cos(a) * l, y - l * 0.12, Math.sin(a) * l, 0.006]], 3, 0xa89f92); }
  const bush = new Cards(31); for (let k = 0; k < 11; k++) { const a = k * 2.4, r = Math.sqrt(k / 11) * 1.05; bush.tuft('bush', V(Math.cos(a) * r, 0.62 + 0.3 * (1 - r) + bush.rnd(-0.1, 0.12), Math.sin(a) * r), bush.rnd(0.95, 1.35), V(0, -0.1, 0), { n: 2, tilt: 0.6, shade: bush.rnd(0.85, 1.05) }); }
  const log = new Cards(8); log.limb([[-3, 0.24, 0, 0.3], [-1, 0.27, 0.05, 0.28], [1.4, 0.25, -0.03, 0.25], [3.1, 0.2, 0.04, 0.2]], 8, 0x9c9276, { cap: 0xd8bd8c, jitter: 0.06 }); log.limb([[-0.4, 0.42, 0, 0.07], [-0.2, 0.85, 0.25, 0.04]], 4, 0x8c8068);
  const stump = new Cards(9); stump.limb([[0, -0.2, 0, 0.5], [0, 0.12, 0, 0.37], [0, 0.62, 0, 0.32]], 9, 0xa08a70, { cap: 0xe0c08a, jitter: 0.08 });
  return { spruce: spruce(3).geometry(), pine: pine(40).geometry(), aspenTrunk: aspenTrunk.geometry(), aspenLeaf: aspenLeaf.geometry(), snag: snag.geometry(), bush: bush.geometry(), log: log.geometry(), stump: stump.geometry(), sapling: spruce(12, 2.7, 6, 0.2, 0.85).geometry(), rock: rock() };
}
function rock() {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), v = V(), r = mulberry32(5), cuts = Array.from({ length: 11 }, () => [V(r() - 0.5, r() * 0.9 - 0.3, r() - 0.5).normalize(), 0.62 + r() * 0.26]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const d0 = v.clone(); let d = 1; for (const [n, k] of cuts) { const q = v.dot(n); if (q > 0.05) d = Math.min(d, k / q); } d *= 1 + 0.03 * Math.sin(v.x * 9 + v.y * 7) * Math.sin(v.z * 8); v.multiplyScalar(d); p.setXYZ(i, v.x * 1.08, v.y * 0.74, v.z * 0.95);
    const s = (0.55 + 0.45 * Math.min(1, (v.y + 0.75) / 1.0)) * (0.95 + 0.1 * Math.sin(v.x * 5 + v.z * 6)), li = Math.max(0, Math.sin(d0.x * 6 + 1) * Math.sin(d0.z * 7) * d0.y) * 0.5; col.set([s * (0.60 - li * 0.1), s * (0.59 + li * 0.05), s * (0.55 - li * 0.2)], i * 3); uv.setXY(i, Math.atan2(d0.z, d0.x) / Math.PI * 1.5, d0.y * 0.9); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
