// Shapes car and truck bodies out of smooth curves instead of boxes: a skin lofted along the car from a handful of outlines
// (how wide, how high, where the wheels are), with real wheel openings, and a glasshouse on top with curved glass.
// +z is forward, +x is the driver's (left) side, y = 0 is the ground. All sizes in metres.
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// a smooth line through [position, value] points that never overshoots them
export function curve(pts) {
  if (typeof pts === 'number') return () => pts;
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (x) => {
    if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (x > pts[i + 1][0]) i++; const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * pts[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

// collects triangles, then turns them into one mesh
class Skin {
  constructor() { this.p = []; this.n = []; this.i = []; }
  // a sheet of f(u, v) points; `out` flips which side faces outwards, `lift` pushes it off the surface
  sheet(f, us, vs, { out = 1, lift = 0, nf = f } = {}) {
    const b = this.p.length / 3, e = 0.004, A = [], B = [];
    us.forEach((u, i) => { const row = Array.isArray(vs[0]) ? vs[i] : vs; for (const v of row) {
      const p = f(u, v), a = nf(u + e, v), c = nf(u - e, v), g = nf(u, v + e), h = nf(u, v - e); for (let k = 0; k < 3; k++) { A[k] = a[k] - c[k]; B[k] = g[k] - h[k]; }
      let x = (A[1] * B[2] - A[2] * B[1]) * out, y = (A[2] * B[0] - A[0] * B[2]) * out, z = (A[0] * B[1] - A[1] * B[0]) * out; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      this.p.push(p[0] + x * lift, p[1] + y * lift, p[2] + z * lift); this.n.push(x, y, z); } });
    const nv = (Array.isArray(vs[0]) ? vs[0] : vs).length;
    for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < nv - 1; j++) { const a = b + i * nv + j, q = a + 1, c = a + nv, d = c + 1; if (out > 0) this.i.push(a, c, q, q, c, d); else this.i.push(a, q, c, q, d, c); }
    return this;
  }
  mirror() { const n = this.p.length / 3, k = this.i.length; for (let a = 0; a < n * 3; a += 3) { this.p.push(-this.p[a], this.p[a + 1], this.p[a + 2]); this.n.push(-this.n[a], this.n[a + 1], this.n[a + 2]); } for (let a = 0; a < k; a += 3) this.i.push(this.i[a] + n, this.i[a + 2] + n, this.i[a + 1] + n); return this; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setIndex(this.i); return g; }
}
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

// a bar bent along a path (bumpers, trim, rails); w = thickness sideways, h = height, both rounded off
export function sweep(path, w, h, round = 0.45) {
  const n = path.length, prof = [], q = round; for (const [a, b] of Math.min(w, h) < 0.021 ? [[1, -1], [1, 1], [-1, 1], [-1, -1]] : [[1 - q, -1], [1, q - 1], [1, 1 - q], [1 - q, 1], [q - 1, 1], [-1, 1 - q], [-1, q - 1], [q - 1, -1]]) prof.push([a * w / 2, b * h / 2]);
  const P = [], I = [], m = prof.length, T = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
  path.forEach((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)]; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); S.crossVectors(T, Math.abs(T.y) > 0.9 ? X : Y).normalize(); U.crossVectors(S, T); for (const [s, u] of prof) P.push(p[0] + S.x * s + U.x * u, p[1] + S.y * s + U.y * u, p[2] + S.z * s + U.z * u); });
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m; I.push(a, b, c, b, d, c); }
  for (const [e, f] of [[0, 1], [(n - 1) * m, 0]]) for (let j = 1; j < m - 1; j++) f ? I.push(e, e + j + 1, e + j) : I.push(e, e + j, e + j + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

// c: { front, rear, wf, wr, r, R, hw, bot, belt, top, sr, tuck, lean, mid, pow, drop, bumps, flare, nose, tail, cab, bed } (see CARS in cars.js)
export class Body {
  constructor(g, paint, c) {
    this.g = g; this.P = paint; this.c = c; for (const k of ['hw', 'bot', 'belt', 'top']) this[k] = curve(c[k]);
    this.R = c.R || c.r + 0.055; this.sr = curve(c.sr ?? 0.08); this.nose = { lean: 0, bow: 0.1, len: 0.45, ...c.nose }; this.tail = { lean: 0, bow: 0.06, len: 0.4, ...c.tail };
    this.dropF = c.drop ? curve(c.drop.d) : null;
  }
  add(geo, m, cast = false) { const me = new THREE.Mesh(geo, m); me.castShadow = cast; me.receiveShadow = true; this.g.add(me); return me; }
  // ---- the outline functions everything else hangs on
  flareAt(y, z) { const c = this.c; if (!c.flare) return 0; let f = 0; for (const wz of [c.wf, c.wr]) { const d = Math.hypot(z - wz, Math.max(0, y - c.r)) - this.R; f = Math.max(f, 1 - clamp(d / (c.flareW || 0.2), 0, 1)); } if (c.flareBox) f = 1 - ss(1 - c.flareBox, 1, 1 - f), f = Math.sqrt(f); return c.flare * f * f; }
  sideX(y, z) { const c = this.c, b = this.bot(z), t = clamp((y - b) / (this.belt(z) - b), 0, 1), m = c.mid ?? 0.6; return this.hw(z) - (t < m ? (c.tuck ?? 0.06) * ((m - t) / m) ** 2 : (c.lean ?? 0.05) * ((t - m) / (1 - m)) ** 2) + this.flareAt(y, z) + (c.crease ? 0.018 * Math.exp(-(((y - this.belt(z) + c.crease) / 0.035) ** 2)) : 0); }
  inX(z) { const s = this.sr(z); return this.sideX(this.belt(z) - s, z) - s; } // where the shoulder ends and the hood begins
  topY(x, z) {
    const c = this.c, xi = this.inX(z), k = clamp(Math.abs(x) / xi, 0, 1), b = this.belt(z); let y = this.top(z) - (this.top(z) - b) * k ** (c.pow ?? 3);
    if (c.drop) y = lerp(this.top(z), b, ss(c.drop.x - 0.07, c.drop.x + 0.07, Math.abs(x)));
    for (const [xc, w, z0, z1, h] of c.bumps || []) y += h * (1 - ss(w - 0.05, w + 0.02, Math.abs(Math.abs(x) - xc))) * ss(z0 - 0.03, z0 + 0.12, z) * (1 - ss(z1 - 0.14, z1 + 0.02, z));
    return y;
  }
  bend(x, y, z) { const c = this.c, N = this.nose, T = this.tail; let k = ss(c.front - N.len, c.front, z); if (k) z += k * (N.lean * (y - this.belt(c.front)) - N.bow * (x / this.hw(c.front)) ** 2); k = 1 - ss(c.rear, c.rear + T.len, z); if (k) z += k * (T.lean * (y - this.belt(c.rear)) + T.bow * (x / this.hw(c.rear)) ** 2); return [x, y, z]; }
  // the skin: v 0..1 up the side, 1..2 round the shoulder, 2..3 in to the middle of the hood
  at(z, v) {
    const b = this.bot(z), t = this.belt(z), s = this.sr(z);
    if (v <= 1) { const y = lerp(b, t - s, v); return this.bend(this.sideX(y, z), y, z); }
    const xs = this.sideX(t - s, z); if (v <= 2) { const a = (v - 1) * Math.PI / 2; return this.bend(xs - s * (1 - Math.cos(a)), t - s + s * Math.sin(a), z); }
    const x = (xs - s) * (3 - v); return this.bend(x, this.topY(x, z), z);
  }
  faceZ(x, y, end) { return this.bend(x, y, end > 0 ? this.c.front : this.c.rear)[2]; }
  arch(z) { for (const wz of [this.c.wf, this.c.wr]) { const d = Math.abs(z - wz); if (d < this.R) return this.c.r + Math.sqrt(this.R * this.R - d * d); } return 0; }
  stations(a, b) { // where to cut the skin along the car, with extra cuts round the wheel openings
    const zs = span(a, b, Math.max(2, Math.ceil((b - a) / 0.16))).map((z) => [z, 0]), R = this.R;
    for (const wz of [this.c.wf, this.c.wr]) { for (let i = 1; i < 12; i++) zs.push([wz - R * Math.cos(i / 12 * Math.PI), 0]); zs.push([wz - R, -1], [wz - R, 1], [wz + R, 2], [wz + R, 3]); }
    for (const [, , z0, z1] of this.c.bumps || []) zs.push([z0, 0], [z0 + 0.1, 0], [z1 - 0.12, 0], [z1, 0]);
    return zs.filter(([z]) => z > a - 1e-6 && z < b + 1e-6).sort((p, q) => p[0] - q[0] || p[1] - q[1]).filter((p, i, l) => !i || p[1] || l[i - 1][1] || p[0] - l[i - 1][0] > 0.012);
  }
  skin(a, b, vEnd, m = this.P, topN = this.c.topN || 6) {
    const st = this.stations(a, b), us = [], vs = [];
    for (const [z, tag] of st) {
      const bot = this.bot(z), h = this.belt(z) - this.sr(z) - bot, y = tag === 1 || tag === 2 ? this.c.r : tag ? 0 : this.arch(z), v0 = clamp((y - bot) / h, 0, 0.985);
      const row = span(v0, 1, 8); row.push(1.25, 1.5, 1.75, 2); if (vEnd > 2) row.push(...(vEnd < 2.5 ? [vEnd] : span(2, 3, topN).slice(1))); us.push(z); vs.push(row);
    }
    return this.add(new Skin().sheet((z, v) => this.at(z, v), us, vs, { out: -1 }).mirror().geo(), m, true);
  }
  // closes the front or back end
  face(end, m = this.P, vTop = 3) { const z = end > 0 ? this.c.front : this.c.rear, vs = [0, 0.2, 0.4, 0.6, 0.8, 1, 1.5, 2, ...(vTop > 2 ? span(2, 3, this.c.drop ? this.c.topN || 6 : 4).slice(1) : [])], s = new Skin(); s.sheet((v, k) => { const p = this.at(z, v), x = p[0] * k; return this.bend(x, p[1], z); }, vs, span(1, 0, 5), { out: end > 0 ? 1 : -1 }); for (let i = 0; i < s.n.length; i += 3) { s.n[i] *= 0.6; s.n[i + 1] = 0; s.n[i + 2] = end * Math.sqrt(1 - s.n[i] ** 2); } return this.add(s.mirror().geo(), m, true); }
  // a patch, grille or lamp laid on the front/back end
  plate(end, x0, x1, y0, y1, m, off = 0.008) { const s = new Skin(); s.sheet((x, y) => [x, y, this.faceZ(x, y, end) + end * off], span(x0, x1, 8), [y0, (y0 + y1) / 2, y1], { out: 1 }); if (end < 0) for (let i = 0; i < s.i.length; i += 3) [s.i[i], s.i[i + 1]] = [s.i[i + 1], s.i[i]]; if (end < 0) s.n = s.n.map((v) => -v); return this.add(s.geo(), m); }
  bar(end, x0, y0, x1, y1, w, d, m, off = 0.01) { return this.add(sweep(span(0, 1, Math.abs(x1 - x0) > 0.5 ? 8 : 1).map((t) => { const x = lerp(x0, x1, t), y = lerp(y0, y1, t); return [x, y, this.faceZ(x, y, end) + end * off]; }), d, w), m); }
  frame(end, x0, x1, y0, y1, w, d, m, off = 0.012) { this.bar(end, x0, y0, x1, y0, w, d, m, off); this.bar(end, x0, y1, x1, y1, w, d, m, off); this.bar(end, x0, y0, x0, y1, w, d, m, off); this.bar(end, x1, y0, x1, y1, w, d, m, off); }
  // dark opening with bars across it
  grille(end, x0, x1, y0, y1, { h = 0, v = 0, m, back, w = 0.018, d = 0.03, rim = 0.028, rimM = m, off = 0.01 }) {
    this.plate(end, x0, x1, y0, y1, back, off); for (let i = 1; i <= h; i++) this.bar(end, x0, lerp(y0, y1, i / (h + 1)), x1, lerp(y0, y1, i / (h + 1)), w, d, m, off + 0.004); for (let i = 1; i <= v; i++) this.bar(end, lerp(x0, x1, i / (v + 1)), y0, lerp(x0, x1, i / (v + 1)), y1, w, d, m, off + 0.004);
    if (rim) this.frame(end, x0, x1, y0, y1, rim, d + 0.015, rimM, off + 0.006);
  }
  // a bumper that follows the car round the corners
  bumper(end, y, h, d, m, { out = 0.05, wrap = 0.35, wide = 0.02, round = 0.4 } = {}) {
    const z = end > 0 ? this.c.front : this.c.rear, w = this.hw(z) + wide, pts = [], N = 10; const side = (s) => [s * (this.sideX(y, z - end * wrap) + wide), y, z - end * wrap];
    pts.push(side(1)); for (let i = 0; i <= N; i++) { const x = w * Math.cos(i / N * Math.PI), a = Math.abs(x) / w; pts.push([x, y, this.faceZ(x, y, end) + end * (out - 0.1 * a ** 6)]); } pts.push(side(-1)); if (end < 0) pts.reverse();
    return this.add(sweep(pts, d, h, round), m, true);
  }
  // paint stripes on the hood/deck and trim along the sides, wrapped onto the skin
  stripe(x0, x1, z0, z1, m, lift = 0.007) { const f = (z, x) => this.bend(typeof x === 'number' ? x : 0, this.topY(x, z), z); const a = typeof x0 === 'function' ? x0 : () => x0, b = typeof x1 === 'function' ? x1 : () => x1; return this.add(new Skin().sheet((z, t) => f(z, lerp(a(z), b(z), t)), span(z0, z1, Math.max(3, Math.ceil(Math.abs(z1 - z0) / 0.12))), span(0, 1, Math.max(2, Math.ceil(Math.abs(b(z0) - a(z0)) / 0.12))), { out: 1, lift }).geo(), m); }
  band(y0, y1, z0, z1, m, lift = 0.007) {
    const a = typeof y0 === 'function' ? y0 : () => y0, b = typeof y1 === 'function' ? y1 : () => y1, us = [], vs = []; for (const [z, tag] of this.stations(z0, z1)) { const ar = tag === 1 || tag === 2 ? this.c.r : tag ? 0 : this.arch(z), lo = Math.max(a(z), ar + (ar ? 0.012 : 0)), hi = Math.max(lo, b(z)); us.push(z); vs.push(span(lo, hi, 4)); }
    return this.add(new Skin().sheet((z, y) => this.bend(this.sideX(y, z), y, z), us, vs, { out: -1, lift }).mirror().geo(), m);
  }
  claw(zc, y0, y1, w, slant, m) { // a ragged scratch down the side
    for (const s of [1, -1]) { const k = new Skin(); k.sheet((y, t) => { const q = clamp((y - y0) / (y1 - y0), 0, 1), z = zc + slant * (q - 0.5) + 0.012 * Math.sin(q * 17) * s + (t - 0.5) * w * Math.min(1, q * 2.2 + 0.05, (1 - q) * 7 + 0.35) * (1 + 0.35 * Math.sin(q * 41)); return this.bend(this.sideX(y, z), y, z); }, span(y0, y1, 14), [0, 1], { out: 1, lift: 0.008, nf: (y, t) => this.bend(this.sideX(y, zc + t * w), y, zc + t * w) }); if (s < 0) { k.p = k.p.map((v, i) => (i % 3 ? v : -v)); k.n = k.n.map((v, i) => (i % 3 ? v : -v)); for (let i = 0; i < k.i.length; i += 3) [k.i[i], k.i[i + 1]] = [k.i[i + 1], k.i[i]]; } this.add(k.geo(), m); }
  }
  line(z, y0, y1, m, w = 0.011) { return this.add(new Skin().sheet((zz, y) => this.bend(this.sideX(y, zz), y, zz), [z - w / 2, z + w / 2], span(y0, y1, 6), { out: -1, lift: 0.004 }).mirror().geo(), m); } // door gap
  hoodLine(z0, z1, x, m) { this.stripe(x - 0.006, x + 0.006, z0, z1, m, 0.004); this.stripe(-x - 0.006, -x + 0.006, z0, z1, m, 0.004); }
  // ---- wheel openings: a dark well behind each tyre, and an optional trim ring round the opening
  wells(m) {
    const c = this.c, R = this.R, s = new Skin(); for (const wz of [c.wf, c.wr]) {
      const deep = Math.min(0.62, this.hw(wz) - 0.18), f = (a, k) => { const y = c.r + R * Math.sin(a), z = wz + R * Math.cos(a); return [lerp(this.sideX(y, z), this.hw(wz) - deep, k), y, z]; };
      const angs = [-0.7, ...span(0, Math.PI, 12), Math.PI + 0.7]; s.sheet((a, k) => { const q = clamp(a, 0, Math.PI), p = f(q, k); if (a !== q) p[1] = this.bot(p[2]) + 0.01; return p; }, angs, [0, 0.12, 1], { out: 1, nf: f });
      s.sheet((a, k) => { const q = clamp(a, 0, Math.PI), p = f(q, 1); if (a !== q) p[1] = this.bot(p[2]) + 0.01; return [p[0], lerp(c.r, p[1], k), lerp(wz, p[2], k)]; }, angs, [0, 1], { out: -1, nf: (a, k) => [0, k, a] });
    }
    return this.add(s.mirror().geo(), m);
  }
  archTrim(m, w = 0.05, out = 0.018, only = null) {
    const c = this.c, R = this.R, s = new Skin(); for (const wz of only ? [only] : [c.wf, c.wr]) { const f = (a, k) => { const q = clamp(a, 0, Math.PI), rr = R + w * k, z = wz + rr * Math.cos(q); let y = c.r + rr * Math.sin(q); if (a !== q) y = lerp(c.r, this.bot(z), Math.abs(a - q) / 0.5); const top = this.belt(z) - 0.02; y = Math.min(y, top); return [this.sideX(y, z) + out * Math.sin(k * Math.PI * 0.8 + 0.35), y, z]; }; s.sheet(f, [-0.5, ...span(0, Math.PI, 16), Math.PI + 0.5], [-0.12, 0, 0.35, 0.7, 1], { out: 1 }); }
    return this.add(s.mirror().geo(), m, true);
  }
  // ---- the glasshouse. a: 0..1 windshield, 1..2 corner, 2..3 side, 3..4 corner, 4..5 back window; h: 0 = belt, 1 = roof edge
  gl(a, h) {
    const k = this.c.cab, zf = lerp(k.zc, k.zrf, h), zr = lerp(k.zrb, k.zrr, h), rf = lerp(k.rf ?? 0.22, 0.12, h), rr = lerp(k.rr ?? 0.2, 0.12, h), W = lerp(this.inX(clamp(zf, k.zrb, k.zc)) - 0.012, k.w, h); let fx, z; const bow = k.bow ?? 0.1, bb = k.bowR ?? 0.07, ef = 1 - rf / W, er = 1 - rr / W;
    if (a <= 1) { fx = a * ef; z = zf - bow * fx * fx; } else if (a <= 2) { const t = (a - 1) * Math.PI / 2; fx = ef + (1 - ef) * Math.sin(t); z = zf - bow * ef * ef - rf * (1 - Math.cos(t)); }
    else if (a <= 3) { fx = 1; z = lerp(zf - bow * ef * ef - rf, zr + bb * er * er + rr, a - 2); } else if (a <= 4) { const t = (a - 3) * Math.PI / 2; fx = er + (1 - er) * Math.cos(t); z = zr + bb * er * er + rr * (1 - Math.sin(t)); } else { fx = (5 - a) * er; z = zr + bb * fx * fx; }
    const zb = clamp(z, this.c.rear + 0.05, this.c.front), X = lerp(this.inX(zb) - 0.012, k.w, Math.max(0, h) ** 1.15), x = fx * X; const y0 = (k.flat ? this.belt(zb) : this.topY(x, zb)) - 0.012;
    return [x, lerp(y0, k.roof - (k.edge ?? 0.05), h), z];
  }
  glasshouse({ glass, liner, roof = this.P, frame = this.P, trim = null }) {
    const k = this.c.cab, hb = k.hb ?? 0.05, ht = k.ht ?? 0.92, panes = [...k.panes].sort((p, q) => p[0] - q[0]), cuts = new Set([0, 1, 2, 3, 4, 5]); for (const [a, b] of panes) { cuts.add(a); cuts.add(b); }
    const cs = [...cuts].sort((a, b) => a - b), G = new Skin(), F = new Skin(), L = new Skin(), f = (a, h) => this.gl(clamp(a, 0, 5), h), mir = (a, h) => { const p = this.gl(Math.abs(a), h); if (a < 0) p[0] *= -1; return p; };
    for (let i = 0; i < cs.length - 1; i++) {
      const a0 = cs[i], a1 = cs[i + 1]; if (a1 - a0 < 1e-4) continue; const us = span(a0, a1, a0 >= 2 && a1 <= 3 ? 2 : Math.max(2, Math.ceil((a1 - a0) * 5))), isG = panes.some(([p, q]) => a0 >= p - 1e-6 && a1 <= q + 1e-6), nf = a0 < 1 ? mir : a1 > 4 ? (a, h) => { if (a <= 5) return this.gl(a, h); const p = this.gl(10 - a, h); p[0] *= -1; return p; } : f;
      for (const [h0, h1] of [[0, hb], [hb, ht], [ht, 1]]) { const hs = span(h0, h1, h1 - h0 > 0.3 ? 4 : 1); if (isG && h0 === hb) G.sheet(nf, us, hs, { lift: -0.006 }); else { F.sheet(nf, us, hs); L.sheet(nf, us, hs, { lift: -0.03 }); } }
    }
    for (let i = L.i.length - 3; i >= 0; i -= 3) [L.i[i], L.i[i + 1]] = [L.i[i + 1], L.i[i]]; L.n = L.n.map((v) => -v);
    const as = span(0, 5, 30), cz = (k.zrf + k.zrr) / 2, ed = k.edge ?? 0.05, cap = (d) => (a, q) => { const p = this.gl(clamp(a, 0, 5), 1), t = clamp(1 - q, -0.01, 1); return [p[0] * t, k.roof - ed * Math.abs(t) ** 5 - (k.crown ?? 0.03) * t * t * 0.6 * (1 - t ** 5) - d, cz + (p[2] - cz) * t]; };
    this.add(G.mirror().geo(), glass); this.add(F.mirror().geo(), frame, true); this.add(L.mirror().geo(), liner);
    const top = new Skin().sheet(cap(0), as, [0, 0.03, 0.08, 0.16, 0.35, 0.65, 0.995]); this.add(top.mirror().geo(), roof, true); const u = new Skin().sheet(cap(0.035), as, [0.02, 0.5, 0.995]); for (let i = 0; i < u.i.length; i += 3) [u.i[i], u.i[i + 1]] = [u.i[i + 1], u.i[i]]; u.n = u.n.map((v) => -v); this.add(u.mirror().geo(), liner);
    if (trim) for (const s of [1, -1]) { // bright trim round the side windows
      for (const [a0, a1] of panes) if (a0 >= 1.5 && a1 <= 3.6) for (const h of [hb, ht]) this.add(sweep(span(a0, a1, 4).map((a) => { const p = this.gl(a, h); return [s * (p[0] + 0.004), p[1], p[2]]; }), 0.014, 0.016), trim);
    }
  }
}
