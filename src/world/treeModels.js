// Low-poly logs, stumps and rocks. (Trees and brush are cards: see vegetation.js)
import * as THREE from 'three';
import { srgb, mulberry32 } from '../core/utils.js';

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

// the few things in the woods that are still models: small, low-poly, coloured per corner
export function propGeometries() {
  const log = new Cards(8); log.limb([[-3, 0.24, 0, 0.3], [1.4, 0.25, -0.03, 0.25], [3.1, 0.2, 0.04, 0.2]], 6, 0x6c5a44, { cap: 0xd8bd8c });
  const stump = new Cards(9); stump.limb([[0, -0.2, 0, 0.5], [0, 0.12, 0, 0.37], [0, 0.62, 0, 0.32]], 7, 0x6e5844, { cap: 0xe0c08a });
  return { log: log.geometry(), stump: stump.geometry(), rock: rock() };
}
function rock() {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), v = V(), r = mulberry32(5), cuts = Array.from({ length: 11 }, () => [V(r() - 0.5, r() * 0.9 - 0.3, r() - 0.5).normalize(), 0.62 + r() * 0.26]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const d0 = v.clone(); let d = 1; for (const [n, k] of cuts) { const q = v.dot(n); if (q > 0.05) d = Math.min(d, k / q); } d *= 1 + 0.03 * Math.sin(v.x * 9 + v.y * 7) * Math.sin(v.z * 8); v.multiplyScalar(d); p.setXYZ(i, v.x * 1.08, v.y * 0.74, v.z * 0.95);
    const s = (0.55 + 0.45 * Math.min(1, (v.y + 0.75) / 1.0)) * (0.95 + 0.1 * Math.sin(v.x * 5 + v.z * 6)), li = Math.max(0, Math.sin(d0.x * 6 + 1) * Math.sin(d0.z * 7) * d0.y) * 0.5; col.set([s * (0.36 - li * 0.06), s * (0.35 + li * 0.03), s * (0.33 - li * 0.12)], i * 3); uv.setXY(i, Math.atan2(d0.z, d0.x) / Math.PI * 1.5, d0.y * 0.9); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
