// Digs caves. You give it tunnels (a line, how wide, how high) and round caverns; it carves them out of noisy rock and makes a mesh of the
// walls, in blocks, so only what you can see is drawn. Nothing here touches the real terrain: the mine hangs in the dark far above the map.
import * as THREE from 'three';
import { clamp, mulberry32 } from '../core/utils.js';

const CELL = 0.5, N = 28; // metres between samples, samples per block
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
function noise(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), L = (a, b, t) => a + (b - a) * t; return L(L(L(hash(X, Y, Z), hash(X + 1, Y, Z), u), L(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v), L(L(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), L(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1; }

// tunnel: { a: [x, floor, z], b, r, r2, h }. cavern: { ball: [x, y, z], r }
export class Cave {
  constructor(tubes) {
    this.tubes = tubes; for (const t of tubes) { if (t.ball) { const [x, y, z] = t.ball, r = t.r + 4; t.box = [x - r, y - r, z - r, x + r, y + r, z + r]; continue; }
      t.r2 ??= t.r; t.h ??= 3; t.dx = t.b[0] - t.a[0]; t.dz = t.b[2] - t.a[2]; t.L2 = t.dx * t.dx + t.dz * t.dz || 1e-6; const r = Math.max(t.r, t.r2) + 1.5, y = [t.a[1], t.b[1]]; t.box = [Math.min(t.a[0], t.b[0]) - r, Math.min(...y) - 1.5, Math.min(t.a[2], t.b[2]) - r, Math.max(t.a[0], t.b[0]) + r, Math.max(...y) + t.h + 1.5, Math.max(t.a[2], t.b[2]) + r]; }
  }
  blocks() { // every block some tunnel passes through
    const S = CELL * N, set = new Map(); for (const t of this.tubes) { const b = t.box; for (let i = Math.floor(b[0] / S); i <= Math.floor(b[3] / S); i++) for (let j = Math.floor(b[1] / S); j <= Math.floor(b[4] / S); j++) for (let k = Math.floor(b[2] / S); k <= Math.floor(b[5] / S); k++) { const key = `${i},${j},${k}`; if (!set.has(key)) set.set(key, [i, j, k]); } } return [...set.values()];
  }
  // how far inside (minus) or outside (plus) the rock face a point is
  field(list, x, y, z) {
    let d = 9, wall = false; for (const t of list) { let v;
      if (t.ball) v = Math.hypot(x - t.ball[0], (y - t.ball[1]) * 1.15, z - t.ball[2]) - t.r;
      else { const q = clamp(((x - t.a[0]) * t.dx + (z - t.a[2]) * t.dz) / t.L2, 0, 1), f = t.a[1] + (t.b[1] - t.a[1]) * q, r = t.r + (t.r2 - t.r) * q, h = Math.hypot(x - t.a[0] - t.dx * q, z - t.a[2] - t.dz * q), k = r / (t.h * 0.6), up = (y - f - t.h * 0.4) * k; v = Math.hypot(h, up) - r; const fl = f - y; if (fl > v) { v = fl; if (v < d) { d = v; wall = false; } continue; } }
      if (v < d) { d = v; wall = t.ball ? 2 : 1; } }
    if (d > 2.4 || d < -3.4) return d; const s = wall === 2 ? 2.8 : wall ? 0.62 : 0.08; return d + noise(x * 0.42, y * 0.42, z * 0.42) * s + noise(x * 1.3, y * 1.3, z * 1.3) * s * 0.42;
  }
  // one block of wall (surface nets), or null when there is no rock face in it
  mesh([bi, bj, bk], mat) {
    const S = CELL * N, x0 = bi * S, y0 = bj * S, z0 = bk * S, list = this.tubes.filter(({ box: b }) => b[0] < x0 + S + 1 && b[3] > x0 - 1 && b[1] < y0 + S + 1 && b[4] > y0 - 1 && b[2] < z0 + S + 1 && b[5] > z0 - 1); if (!list.length) return null;
    const M = N + 3, F = (this.buf ||= new Float32Array(M * M * M)), at = (i, j, k) => (i * M + j) * M + k; let neg = 0; // samples -1 .. N+1
    for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) for (let k = 0; k < M; k++) { const v = this.field(list, x0 + (i - 1) * CELL, y0 + (j - 1) * CELL, z0 + (k - 1) * CELL); F[at(i, j, k)] = v; if (v < 0) neg++; }
    if (!neg || neg === M * M * M) return null; const id = new Int32Array(M * M * M).fill(-1), P = [], NN = [], I = [], g = [0, 0, 0];
    for (let i = 0; i < M - 1; i++) for (let j = 0; j < M - 1; j++) for (let k = 0; k < M - 1; k++) {
      let sx = 0, sy = 0, sz = 0, n = 0, mask = 0; const c = (a, b, d) => F[at(i + a, j + b, k + d)];
      for (let q = 0; q < 8; q++) if (c(q & 1, (q >> 1) & 1, q >> 2) < 0) mask |= 1 << q; if (mask === 0 || mask === 255) continue;
      for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) { if (q & b) continue; const r = q | b; if (((mask >> q) & 1) === ((mask >> r) & 1)) continue; const va = c(q & 1, (q >> 1) & 1, q >> 2), vb = c(r & 1, (r >> 1) & 1, r >> 2), t = va / (va - vb); sx += (q & 1) + (b === 1 ? t : 0); sy += ((q >> 1) & 1) + (b === 2 ? t : 0); sz += (q >> 2) + (b === 4 ? t : 0); n++; }
      sx /= n; sy /= n; sz /= n; id[at(i, j, k)] = P.length / 3; P.push(x0 + (i - 1 + sx) * CELL, y0 + (j - 1 + sy) * CELL, z0 + (k - 1 + sz) * CELL);
      g[0] = g[1] = g[2] = 0; for (let q = 0; q < 8; q++) { const v = c(q & 1, (q >> 1) & 1, q >> 2), wx = q & 1 ? sx : 1 - sx, wy = (q >> 1) & 1 ? sy : 1 - sy, wz = q >> 2 ? sz : 1 - sz; g[0] += (q & 1 ? v : -v) * wy * wz; g[1] += ((q >> 1) & 1 ? v : -v) * wx * wz; g[2] += (q >> 2 ? v : -v) * wx * wy; }
      const l = -Math.hypot(...g) || -1; NN.push(g[0] / l, g[1] / l, g[2] / l); // into the open
    }
    const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
    for (let i = 1; i <= N; i++) for (let j = 1; j <= N; j++) for (let k = 1; k <= N; k++) { const v = F[at(i, j, k)] < 0;
      if (v !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !v);
      if (v !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !v);
      if (v !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !v); }
    if (!I.length) return null; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3)); geo.setIndex(I); geo.computeBoundingSphere(); const m = new THREE.Mesh(geo, mat); m.name = 'rock'; return m;
  }
  // keeps somebody on foot inside the tunnels
  keep(p, rad) {
    for (let n = 0; n < 2; n++) { let d = 1e9, T = null, X = 0, Z = 0; for (const t of this.tubes) { if (t.ball) continue; const q = clamp(((p.x - t.a[0]) * t.dx + (p.z - t.a[2]) * t.dz) / t.L2, 0, 1), x = t.a[0] + t.dx * q, z = t.a[2] + t.dz * q, v = Math.hypot(p.x - x, p.z - z) - (t.r + (t.r2 - t.r) * q) * 0.93 + 0.25; if (v < d) { d = v; T = t; X = x; Z = z; } }
      if (!T || d <= -rad) return; const l = Math.hypot(X - p.x, Z - p.z) || 1, k = d + rad; p.x += (X - p.x) / l * k; p.z += (Z - p.z) / l * k; }
  }
}

// ------------------------------------------------------------------ rock: one tiling picture of bumps and cracks, laid on from three sides so it never stretches
let TEX = null;
function rockTex() { // red, green: which way the surface leans. blue: how high it is
  if (TEX) return TEX; const n = 256, H = new Float32Array(n * n), r = mulberry32(41), oct = (f, amp, ridge) => { const g = Array.from({ length: f * f }, () => r()), L = (a, b, t) => a + (b - a) * t, s = (t) => t * t * (3 - 2 * t); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * f, v = y / n * f, i = Math.floor(u), j = Math.floor(v), a = s(u - i), b = s(v - j), q = (p, o) => g[((o % f) * f) + (p % f)], h = L(L(q(i, j), q(i + 1, j), a), L(q(i, j + 1), q(i + 1, j + 1), a), b); H[y * n + x] += amp * (ridge ? 1 - Math.abs(h * 2 - 1) : h); } };
  oct(3, 0.5); oct(5, 0.55, true); oct(9, 0.4, true); oct(16, 0.24, true); oct(32, 0.12); oct(64, 0.07); oct(128, 0.04);
  { const c = Array.from({ length: 13 }, () => [r() * n, r() * n]); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 1e9, b = 1e9; for (const [cx, cy] of c) { let dx = Math.abs(cx - x), dy = Math.abs(cy - y); dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy); const d = Math.hypot(dx, dy * 2.1); if (d < a) { b = a; a = d; } else if (d < b) b = d; } const e = Math.min(1, (b - a) / 5); H[y * n + x] += 0.16 * e; } } // broken faces with cracks between
  let lo = 9, hi = -9; for (const v of H) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const D = new Uint8Array(n * n * 4), h = (x, y) => (H[((y + n) % n) * n + (x + n) % n] - lo) / (hi - lo); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; D[o] = clamp(128 + (h(x + 1, y) - h(x - 1, y)) * 620, 0, 255); D[o + 1] = clamp(128 + (h(x, y + 1) - h(x, y - 1)) * 620, 0, 255); D[o + 2] = h(x, y) * 255; D[o + 3] = 255; }
  const t = (TEX = new THREE.DataTexture(D, n, n)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export function rockMat(color = 0x8a7a68, wet = 0.25) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.86 - wet * 0.3 });
  m.onBeforeCompile = (sh) => { sh.uniforms.uRock = { value: rockTex() };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRp; varying vec3 vRn;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRp = position; vRn = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uRock; varying vec3 vRp; varying vec3 vRn; vec3 rkG; float rkH;')
      .replace('#include <map_fragment>', `{ vec3 w = pow(abs(normalize(vRn)), vec3(4.0)); w /= w.x + w.y + w.z; vec3 p = vRp * 0.34; vec3 a = texture2D(uRock, p.zy).rgb, b = texture2D(uRock, p.xz).rgb, c = texture2D(uRock, p.xy).rgb;
        vec3 q = vRp * 1.7; vec3 a2 = texture2D(uRock, q.zy).rgb, b2 = texture2D(uRock, q.xz).rgb, c2 = texture2D(uRock, q.xy).rgb; vec2 ga = a.rg + a2.rg * 0.5 - 0.753, gb = b.rg + b2.rg * 0.5 - 0.753, gc = c.rg + c2.rg * 0.5 - 0.753;
        rkG = vec3(0.0, ga.y, ga.x) * w.x + vec3(gb.x, 0.0, gb.y) * w.y + vec3(gc.x, gc.y, 0.0) * w.z; rkH = a.b * w.x + b.b * w.y + c.b * w.z; float f = a2.b * w.x + b2.b * w.y + c2.b * w.z, big = texture2D(uRock, vRp.xz * 0.045 + vRp.y * 0.03).b;
        diffuseColor.rgb *= mix(0.22, 1.25, rkH) * mix(0.75, 1.2, f) * mix(vec3(0.72, 0.8, 0.92), vec3(1.2, 0.98, 0.78), big); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor *= mix(0.62, 1.1, rkH);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal - (viewMatrix * vec4(rkG, 0.0)).xyz * 2.6 * faceDirection);'); };
  m.customProgramCacheKey = () => 'rock'; return m;
}
