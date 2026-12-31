// People: Greg, Dale, the townsfolk, other players and your own hunter. Each one is a single smooth skinned model. The face, hands and
// clothes come from humanBody.js; eyes, hair, beards, hats, collars, belts, buttons and boots are built here to fit whatever shape that is.
//   buildHuman(look)             makes one. The joints are plain groups in root.userData.h, so hats and guns can still be hung on them
//   animateHuman(root, st, dt)   walks, runs, idles, talks, sits... st = { speed, sit, anim, look, lookDown }
//   reachTo(root, arm, point)    bends an arm so its hand is at a point (given in the chest's own space): used to hold guns
// The model stands at the origin facing +z. Sizes are in metres for a person 1.83 m tall; h.s scales the lot.
import * as THREE from 'three';
import { Tex } from '../core/textures.js';
import { PartSkeleton, PART_LAYER } from '../core/rig.js';
import { piece, landmarks, Around, Front, personMaterial } from './humanBody.js';
import { buckleMesh } from '../data/buckles.js';
import { clamp, damp, lerp, rand, smoothstep } from '../core/utils.js';

const PI = Math.PI, HIP = 0.95, THIGH = 0.46, SHIN = 0.40, ANKLE = 0.09, SHY = 1.46, UPPER = 0.27, FORE = 0.265;
const G = (x, w) => Math.exp(-(x * x) / (w * w)), _col = new THREE.Color();
const rgb = (c, k = 1) => { _col.set(c); return [_col.r * k, _col.g * k, _col.b * k]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mats = new Map(), cloth = (key, f) => { if (!mats.has(key)) mats.set(key, personMaterial(f?.())); return mats.get(key); };

// ---------------------------------------------------------------- collecting vertices: `B` is one body part, joined to the rest at the end
class Skin {
  constructor() { this.sets = new Map(); this.fine = 0; } // fine: hair strands and such, left out from far away
  set(k) { let s = this.sets.get(k); if (!s) this.sets.set(k, (s = { p: [], n: [], c: [], q: [], uv: [], at: [], h: [], si: [], sw: [], ix: [], fx: [] })); return s; }
  // rows of points -> a surface. at(i, j) returns { p, c, w: [bone, weight, bone2] , q: [roughness, metal] }
  // a piece from humanBody.js. col(i) -> colour, q = [roughness, metal, is it skin], hair = eyebrow colour and how much stubble
  mesh(k, m, { col, q, hair = [0, 0, 0, 0], skip = null, uvK = 0 }) {
    const s = this.set(k), b = s.p.length / 3, { P, N, uv, si, sw, tile } = m; for (let i = 0; i < m.n; i++) { const c = col(i); s.p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); s.n.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); s.c.push(c[0], c[1], c[2]); s.q.push(q[0], q[1], q[2] || 0); s.at.push(uv[i * 2], uv[i * 2 + 1]); s.h.push(...hair); s.uv.push(tile ? tile[i * 2] * uvK : 0, tile ? tile[i * 2 + 1] * uvK : 0); let W = 0; for (let e = 0; e < 4; e++) W += sw[i * 4 + e]; for (let e = 0; e < 4; e++) { const b = si[i * 4 + e]; s.si.push(b > 2 ? b + 1 : b); s.sw.push(sw[i * 4 + e] / W); } } // (the file has no separate head joint)
    for (let t = 0; t < m.idx.length; t += 3) if (!skip || !skip(m.idx[t], m.idx[t + 1], m.idx[t + 2])) { s.ix.push(b + m.idx[t], b + m.idx[t + 1], b + m.idx[t + 2]); s.fx.push(0); }
  }
  grid(k, rows, cols, at, { wrap = true, caps = 0, out = null, uv = null, soft = null } = {}) {
    const s = this.set(k), b = s.p.length / 3, W = cols + 1, P = [], N = new Float32Array(rows * W * 3), ix = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j <= cols; j++) {
      const v = at(i, wrap && j === cols ? 0 : j, j); P.push(v.p[0], v.p[1], v.p[2]); s.c.push(...v.c); s.q.push(...(v.q || [0.85, 0]), 0); s.at.push(0.4995, 0.001); s.h.push(0, 0, 0, 0); s.uv.push(...(uv ? uv(v.p, j / cols, i) : [0, 0]));
      const w = v.w, two = w.length > 2 && w[1] < 0.999; s.si.push(w[0], two ? w[2] : 0, 0, 0); s.sw.push(two ? w[1] : 1, two ? 1 - w[1] : 0, 0, 0);
      if (i && j) { const d = i * W + j, a = d - W - 1; ix.push(a, a + 1, d, a, d, d - 1); }
    }
    // which way is out? closed shapes: from the volume they enclose; sheets: from the given direction
    let vol = 0; const cx = [0, 0, 0]; for (let i = 0; i < P.length; i++) cx[i % 3] += P[i] / (P.length / 3);
    for (let t = 0; t < ix.length; t += 3) { const [a, c, d] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[c] - ax, uy = P[c + 1] - ay, uz = P[c + 2] - az, vx = P[d] - ax, vy = P[d + 1] - ay, vz = P[d + 2] - az, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      vol += out ? nx * out[0] + ny * out[1] + nz * out[2] : nx * (ax - cx[0]) + ny * (ay - cx[1]) + nz * (az - cx[2]); for (const e of [a, c, d]) { N[e] += nx; N[e + 1] += ny; N[e + 2] += nz; } }
    const f = vol < 0 ? -1 : 1; if (wrap) for (let i = 0; i < rows; i++) { const a = i * W * 3, c = a + cols * 3; for (let e = 0; e < 3; e++) N[a + e] = N[c + e] = N[a + e] + N[c + e]; }
    if (caps & 1) this.flat(N, 0, cols); if (caps & 2) this.flat(N, (rows - 1) * W, cols);
    for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; let a = N[i] / l * f, b = N[i + 1] / l * f, c = N[i + 2] / l * f; if (soft) { a = lerp(a, soft[0], soft[3]); b = lerp(b, soft[1], soft[3]); c = lerp(c, soft[2], soft[3]); const q = Math.hypot(a, b, c) || 1; a /= q; b /= q; c /= q; } s.n.push(a, b, c); }
    s.p.push(...P); for (let t = 0; t < ix.length; t += 3) { s.ix.push(b + ix[t], b + ix[t + (f < 0 ? 2 : 1)], b + ix[t + (f < 0 ? 1 : 2)]); s.fx.push(this.fine); }
  }
  flat(N, at, cols) { const v = [0, 0, 0]; for (let j = 0; j <= cols; j++) for (let e = 0; e < 3; e++) v[e] += N[(at + j) * 3 + e]; for (let j = 0; j <= cols; j++) for (let e = 0; e < 3; e++) N[(at + j) * 3 + e] = v[e]; } // one shared normal where a tube closes to a point
  // stacked outlines: rings = [y, half width, half depth, z centre, roundness (2 = ellipse, more = boxier), shade]
  loft(k, x, rings, n, { c, w, q, fold = null, uv = null, caps = 3 }) {
    this.grid(k, rings.length, n, (i, j) => {
      const [y, rx, rz, zc = 0, e = 2, sh = 1] = rings[i], a = j / n * PI * 2, cs = Math.sin(a), sn = Math.cos(a), p = 2 / e; let ux = Math.sign(cs) * Math.abs(cs) ** p, uz = Math.sign(sn) * Math.abs(sn) ** p; // starts at the front
      const f = fold ? fold(y, a, i) : 0; const pt = [x + ux * (rx + f), y, zc + uz * (rz + f)], cc = typeof c === 'function' ? c(pt, a, i) : c; const g = sh * (1 + f * 22); return { p: pt, c: [cc[0] * g, cc[1] * g, cc[2] * g], w: typeof w === 'function' ? w(pt) : w, q };
    }, { caps, uv });
  }
  // a tube along a line of points
  tube(k, pts, radii, n, { c, w, q, flatX = 1 }) {
    const V = pts.map((p) => new THREE.Vector3(...p)), up = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), X = new THREE.Vector3(), fr = V.map((p, i) => { T.subVectors(V[Math.min(i + 1, V.length - 1)], V[Math.max(i - 1, 0)]).normalize(); up.set(Math.abs(T.x) > 0.8 ? 0 : 1, 0, Math.abs(T.x) > 0.8 ? 1 : 0); U.crossVectors(T, up).normalize(); X.crossVectors(U, T); return [U.clone(), X.clone()]; }), m = V.length;
    this.grid(k, m + 2, n, (i, j) => { const e = clamp(i - 1, 0, m - 1), r = i === 0 || i === m + 1 ? 0.0004 : radii[e] ?? radii[0], a = j / n * PI * 2, [A, B] = fr[e], x = Math.cos(a) * r, y = Math.sin(a) * r * flatX; return { p: [V[e].x + A.x * x + B.x * y, V[e].y + A.y * x + B.y * y, V[e].z + A.z * x + B.z * y], c, w, q }; }, { caps: 3 });
  }
  ball(k, [x, y, z], [rx, ry, rz], n, { c, w, q }) { const m = Math.max(5, Math.round(n * 0.7)); this.grid(k, m, n, (i, j) => { const t = i / (m - 1) * PI, a = j / n * PI * 2, s = Math.sin(t); const u = [Math.sin(a) * s, Math.cos(t), Math.cos(a) * s]; return { p: [x + u[0] * rx, y + u[1] * ry, z + u[2] * rz], c: typeof c === 'function' ? c(u) : c, w, q }; }, { caps: 3 }); }
  geometry(k, s) {
    const d = this.sets.get(k), g = new THREE.BufferGeometry(), n = d.p.length / 3, put = (name, T, from, k, m, f) => { const o = new T(n * m); for (let i = 0; i < n; i++) for (let e = 0; e < k; e++) o[i * m + e] = f ? f(from[i * k + e]) : from[i * k + e]; g.setAttribute(name, new THREE.BufferAttribute(o, m, !!f)); }, byte = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : v * 255 + 0.5);
    put('position', Float32Array, d.p, 3, 3); if (s !== 1) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i++) a[i] *= s; } put('normal', Int16Array, d.n, 3, 4, (v) => Math.round(clamp(v, -1, 1) * 32767)); put('aTint', Uint8Array, d.c, 3, 4, (v) => byte(Math.sqrt(Math.max(0, v) / 1.5))); put('aShine', Uint8Array, d.q, 3, 4, byte); put('uv1', Float32Array, d.at, 2, 2); put('aHair', Uint8Array, d.h, 4, 4, byte); if (k !== 'solid') put('uv', Float32Array, d.uv, 2, 2); put('skinIndex', Uint8Array, d.si, 4, 4); put('skinWeight', Uint16Array, d.sw, 4, 4, (v) => Math.round(v * 65535));
    // plainer versions for further away and for shadows: points close to each other become one. They follow the full one in the same list
    const all = d.ix.slice(), LV = [[0, all.length]], to = new Uint32Array(n); for (const cell of [0.017, 0.036]) {
      const seen = new Map(), at = all.length; for (let i = 0; i < n; i++) { const y = d.p[i * 3 + 1], c = 1 / (y > 1.6 ? cell * 0.75 : cell), key = Math.round(d.p[i * 3] * c) + 128 + 256 * (Math.round(d.p[i * 3 + 2] * c) + 128 + 256 * (Math.round(y * c) + 16 + 256 * (d.si[i * 4] + 20 * ((d.c[i * 3] * 4 | 0) + 8 * ((d.c[i * 3 + 2] * 4 | 0) + 8 * (d.at[i * 2 + 1] === 0.001 ? 1 : 0)))))), o = seen.get(key); if (o === undefined) { seen.set(key, i); to[i] = i; } else to[i] = o; }
      for (let t = 0; t < d.fx.length; t++) if (!d.fx[t]) { const a = to[d.ix[t * 3]], b = to[d.ix[t * 3 + 1]], c = to[d.ix[t * 3 + 2]]; if (a !== b && b !== c && a !== c) all.push(a, b, c); } LV.push([at, all.length - at]); }
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(all) : new Uint16Array(all), 1)); g.userData = { LV }; g.setDrawRange(0, d.ix.length); return g;
  }
}

// ---------------------------------------------------------------- the head. Hats, hair and beards are worked out from a point `at` high: y is up from there
const HY = 1.71;
function headParts(S, o, B, bone, skin) {
  const { eye: E, mouth: Mo } = B, HEAD = bone.skull, JAW = bone.jaw, up = (p) => [p[0], p[1] + HY, p[2]], hairC = rgb(o.hair || 0x4a3222), old = o.old ?? 0, F = o.fem ? 1 : 0, m = B.skin, X = m.bind, A = m.aux;
  // the scalp and face as a table of distances, so everything else can lie on top of it
  let zf = -9, zb = 9, wx = 0; for (let i = 0; i < m.n; i++) { const y = m.P[i * 3 + 1]; if (y > HY + 0.035 && m.si[i * 4] < 6) { zf = Math.max(zf, m.P[i * 3 + 2]); zb = Math.min(zb, m.P[i * 3 + 2]); wx = Math.max(wx, Math.abs(m.P[i * 3])); } }
  const zc = (zf + zb) / 2, hx = wx / 0.083, hz = (zf - zb) / 0.2, H = new Around(m, [0, HY + 0.012, zc], (i) => m.si[i * 4] < 6 && A[i * 6 + 3] < 60 && A[i * 6 + 5] < 60 && m.P[i * 3 + 1] > HY - 0.2), f = (a, y, off = 0) => { const p = H.at(a, HY + y, off); return [p[0], p[1] - HY, p[2]]; };
  const lipC = mix(skin, rgb(F ? 0xa8403e : 0x9a4a42), F ? 0.6 : 0.42), stub = F || o.beard ? 0 : o.stubble ?? 0.35, nailC = mix(skin, [0.9, 0.62, 0.56], 0.45), warm = clamp((skin[0] - 0.08) * 1.6, 0.25, 1), ey = E[1], my = Mo[1], glove = o.gloves !== undefined ? rgb(o.gloves) : null;
  S.mesh('solid', m, { q: [0.52, 0, 1], hair: [hairC[0] * 0.55, hairC[1] * 0.55, hairC[2] * 0.55, o.paint > 1 ? 0 : clamp(stub * 1.05, 0, 0.95)], skip: glove || o.noHead ? (a, b, c) => (glove && m.si[a * 4] > 11) || (o.noHead && m.si[a * 4] < 6 && m.P[a * 3 + 1] > 1.6) : null, col: (i) => {
    const x = X[i * 3], y = X[i * 3 + 1], z = X[i * 3 + 2], ax = Math.abs(x), ao = A[i * 6] / 255, lip = A[i * 6 + 1] / 255, inside = A[i * 6 + 2] / 255, ear = A[i * 6 + 3] / 255; if (A[i * 6 + 5] > 60) return [0.66 * ao + 0.05, 0.62 * ao + 0.04, 0.52 * ao + 0.03];
    let c = skin; if (m.si[i * 4] > 11) { c = mix(c, [c[0] * 1.0, c[1] * 0.84, c[2] * 0.8], 0.6); c = mix(c, nailC, A[i * 6 + 4] / 255); const k = 0.45 + 0.55 * ao; return [c[0] * (0.25 + 0.75 * k), c[1] * k, c[2] * k]; }
    const front = z > 0.03 ? 1 : 0, rosy = front * (0.62 * G(ax - 0.047, 0.02) * G(y - ey + 0.036, 0.018) + 0.7 * G(ax, 0.016) * G(y - my - 0.03, 0.013) + 0.25 * G(ax, 0.02) * G(y - my + 0.043, 0.012)) + ear * 0.75; c = mix(c, [c[0] * 1.04, c[1] * 0.74, c[2] * 0.7], clamp(rosy * warm, 0, 1));
    c = mix(c, [c[0] * 0.78, c[1] * 0.64, c[2] * 0.66], front * clamp(0.5 * G(ax - E[0], 0.021) * G(y - ey + 0.002, 0.014) + old * 0.2 * G(ax - E[0], 0.02) * G(y - ey + 0.017, 0.008), 0, 1)); // round the eyes
    if (F) c = mix(c, [c[0] * 0.62, c[1] * 0.42, c[2] * 0.44], front * 0.5 * G(ax - E[0], 0.017) * G(y - ey - 0.0075, 0.0045)); // a little eye shadow
    c = mix(c, lipC, lip * 0.92); if (inside > 0.3) c = mix(c, [0.16, 0.03, 0.03], inside); if (o.paint) c = facePaint(o.paint, c, x, y, z, E, Mo, lip);
    const d = Math.hypot(ax - E[0], y - E[1], z - E[2]); if (d < E[3] * 1.012) c = [c[0] * 0.6, c[1] * 0.42, c[2] * 0.4]; const k = 0.3 + 0.7 * ao; return [c[0] * (0.22 + 0.78 * k), c[1] * k, c[2] * k * 0.98]; } });
  if (glove) { const g = { ...m, P: m.P.map((v, i) => v + m.N[i] * 0.0022) }; S.mesh('solid', g, { q: [0.8, 0, 0], skip: (a) => m.si[a * 4] < 12, col: (i) => { const k = 0.4 + 0.6 * A[i * 6] / 255; return [glove[0] * k, glove[1] * k, glove[2] * k]; } }); }
  if (o.noHead) return;
  // eyes: a wet ball with a real iris: dark rim, streaks, a lighter ring and a pupil. Lids are part of the face and blink
  const iris = rgb(o.eyes || 0x4a6a78), dark = rgb(0x100806);
  for (const sd of [-1, 1]) {
    const C = [E[0] * sd, E[1], E[2]], R = E[3] * 0.985, RA = [0, 0.09, 0.165, 0.185, 0.25, 0.32, 0.385, 0.42, 0.455, 0.6, 0.85, 1.15, 1.5]; S.grid('solid', RA.length, 26, (i, j) => { const t = RA[i], a = j / 26 * PI * 2, bulge = 1 + 0.035 * smoothstep(0.5, 0.2, t), st = 0.82 + 0.3 * Math.sin(j * 5.3) * Math.sin(j * 2.1 + 1); const c = t < 0.17 ? [0.003, 0.003, 0.004] : t < 0.19 ? mix(iris, [0, 0, 0], 0.75) : t < 0.26 ? mix(iris, [0.32, 0.2, 0.08], 0.3).map((v) => v * 1.25 * st) : t < 0.33 ? iris.map((v) => v * 1.2 * st) : t < 0.39 ? iris.map((v) => v * 0.75 * st) : t < 0.43 ? mix(iris, dark, 0.86) : t < 0.46 ? [0.42, 0.4, 0.38] : [0.68 - Math.max(0, t - 0.6) * 0.28, 0.62 - Math.max(0, t - 0.6) * 0.42, 0.57 - Math.max(0, t - 0.6) * 0.42], shade = clamp(1.02 - 0.55 * smoothstep(0.1, 0.45, Math.sin(t) * Math.cos(a)), 0.4, 1);
      return { p: [C[0] + Math.sin(t) * Math.sin(a) * R * bulge, C[1] + Math.sin(t) * Math.cos(a) * R * bulge, C[2] + Math.cos(t) * R * bulge], c: [c[0] * shade, c[1] * shade, c[2] * shade], w: [HEAD, 1], q: [0.05, 0] }; }, { caps: 1, out: [0, 0, 1] });
    if (o.style !== 'none') { // lashes along the upper lid
      const n = 13, L = F ? 0.0068 : 0.0036; S.fine = 1; S.grid('solid', 3, n - 1, (i, j) => { const u = j / (n - 1), t = lerp(-0.98, 0.98, u) * sd, b = 0.235 + 0.12 * Math.cos(t * 1.3) - (F ? 0 : 0.02), k = Math.cos(b) * (R + 0.0014), out = i / 2, len = L * out * (0.55 + 0.6 * smoothstep(0.1, 0.95, u)); return { p: [C[0] + Math.sin(t) * k * (1 + len * 26), C[1] + Math.sin(b) * (R + 0.0014) + len * 0.45 * out, C[2] + Math.cos(t) * k + len * 0.95 - Math.abs(Math.sin(t)) * len * 0.4], c: [hairC[0] * 0.25, hairC[1] * 0.22, hairC[2] * 0.22], w: [bone.lids, 1], q: [0.9, 0] }; }, { wrap: false, out: [0, 0.8, 1] }); S.fine = 0;
    }
  }
  // ---- hair: a cap of it above the hairline, then locks combed over that
  const noise = (a, y) => Math.sin(a * 23 + y * 40) * 0.5 + Math.sin(a * 41 - y * 25) * 0.3 + Math.sin(a * 9) * 0.2, strand = (c, a, y, k = 0.22) => { const n = 1 + noise(a, y) * k; return [c[0] * n, c[1] * n, c[2] * n]; }, lid = o.hat || o.cap || o.toque;
  // one lock: a flattened tapering ribbon through points on the head, [a, b] = round and down from the top, k = how far off the scalp
  const lock = (pts, w, th, col, bn = [HEAD, 1]) => { S.fine = 1; const n = pts.length, V = pts.map(([a, b, k]) => H.dir(a, b, k)), mid = V[n >> 1], nr = [mid[0], mid[1] - HY, mid[2] - zc], nl = Math.hypot(...nr) || 1, shade = [0.55, 0.95, 1.08, 1.0, 0.82, 0.7];
    S.grid('solid', n, 4, (i, j) => { const P = V[i], Q = V[Math.min(n - 1, i + 1)], O = V[Math.max(0, i - 1)], t = [Q[0] - O[0], Q[1] - O[1], Q[2] - O[2]], o2 = [P[0], P[1] - HY - 0.012, P[2] - zc], l2 = Math.hypot(...o2) || 1, u = [o2[0] / l2, o2[1] / l2, o2[2] / l2], sx = t[1] * u[2] - t[2] * u[1], sy = t[2] * u[0] - t[0] * u[2], sz = t[0] * u[1] - t[1] * u[0], sl = Math.hypot(sx, sy, sz) || 1, q = i / (n - 1), W = w * (i === n - 1 ? 0.05 : Math.sin(0.35 + q * 2.1) ** 0.8), T = th * (i === n - 1 ? 0.05 : i === 0 ? 0.3 : 1), e = j / 4 * PI * 2, cx = Math.cos(e) * W, cy = Math.sin(e) * T, c = shade[Math.round(q * 5)] * (0.8 + 0.2 * Math.sin(e)); return { p: [P[0] + sx / sl * cx + u[0] * cy, P[1] + sy / sl * cx + u[1] * cy, P[2] + sz / sl * cx + u[2] * cy], c: [col[0] * c, col[1] * c, col[2] * c], w: bn, q: [0.5, 0] }; }, { caps: 3, soft: [nr[0] / nl, nr[1] / nl, nr[2] / nl, 0.5] }); S.fine = 0; };
  let seed = 1; const rn = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, vary = (c, k = 0.3) => { const v = 1 + (rn() - 0.5) * k; return [c[0] * v, c[1] * v, c[2] * v]; };
  if (o.hair && o.style !== 'bald') {
    const mo = o.style === 'mohawk' && !lid, curly = o.style === 'curly' && !lid, buzz = o.style === 'buzz' || o.style === 'mohawk', mullet = o.style === 'mullet', long = o.style === 'long' || mullet, tail = o.style === 'ponytail', bun = o.style === 'bun', thin = o.style === 'thin', rec = (thin ? 0.03 : 0) + (F ? 0 : old * 0.012), N = 44, R = 15, back = tail || bun, thick = curly ? 0.02 : buzz ? 0.0016 : thin ? 0.0028 : lid ? 0.0045 : F ? 0.0085 : 0.006;
    const line = (a) => { const q = Math.abs(a); return q < 0.95 ? lerp((F ? 0.066 : 0.069) + rec, 0.05 + rec, (q / 0.95) ** 2) : q < 1.3 ? lerp(0.05 + rec, F ? -0.02 : -0.012, (q - 0.95) / 0.35) : q < 1.62 ? lerp(F ? -0.02 : -0.012, 0.036, (q - 1.3) / 0.32) : q < 2.15 ? lerp(0.036, -0.04, (q - 1.62) / 0.53) : lerp(-0.04, -0.062, clamp((q - 2.15) / 0.5, 0, 1)); };
    const ang = (a, y) => { let lo = 0, hi = PI; for (let i = 0; i < 11; i++) { const mm = (lo + hi) / 2; if (H.dir(a, mm)[1] - HY > y) lo = mm; else hi = mm; } return (lo + hi) / 2; }, LB = Array.from({ length: 65 }, (_, i) => { const a = i / 64 * PI * 2 - PI; return ang(a, line(a)); }), low = (a) => { let u = ((a + PI) / (PI * 2)) % 1; if (u < 0) u += 1; u *= 64; const i = Math.floor(u); return lerp(LB[i], LB[Math.min(64, i + 1)], u - i); };
    S.grid('solid', R, N, (i, j) => { const a = j / N * PI * 2, t = i / (R - 1), b = low(a) * t + noise(a, 0) * 0.02 * t, e = thick * smoothstep(1.02, buzz ? 0.93 : 0.7, t) * (1 + (curly ? 0.4 * Math.sin(a * 9 + t * 13) * Math.sin(t * 21) : 0)) - (t > 0.99 ? 0.0012 : 0), c = strand(hairC, a, t, buzz ? 0.12 : 0.25); return { p: H.dir(a, Math.max(0.0001, b), e), c: buzz ? mix(c, skin, 0.3 + 0.5 * smoothstep(0.86, 1, t)) : t > 0.95 ? mix(c, skin, 0.35) : [c[0] * 0.72, c[1] * 0.72, c[2] * 0.72], w: [HEAD, 1], q: [0.62, 0] }; }, { caps: 1 });
    const under = lid ? (o.hat ? 0.044 : 0.032) : 9; // hair above here is inside the hat
    if (!buzz && !curly) {
      const n = thin ? 110 : lid ? 130 : 270, part = F ? 0.35 : -0.5; for (let i = 0; i < n; i++) {
        const a0 = rn() * PI * 2 - PI, q = Math.abs(a0), edge = low(a0); let t = Math.sqrt(rn()) * 0.97; if (thin && t < 0.55) continue; const b0 = edge * t; if (H.dir(a0, b0)[1] - HY > under) continue; const L = (F && !lid ? 0.95 : lid ? 0.5 : 0.72) * (0.75 + rn() * 0.5), P = [], K = thick + 0.0035 + (F ? 0.001 : 0.0045 * smoothstep(1.5, 0.3, q) * smoothstep(0.25, 0.7, t)) * (lid ? 0.2 : 1), W = (F ? 0.0085 : 0.0066) * (0.7 + rn() * 0.6);
        const wild = rn(); for (let k = 0; k < 5; k++) { // which way it is combed: away from the crown, swept to one side in front, drawn back for a tail or bun
          const u = k / 4; let a, b; if (back) { const g = u * 0.55; a = a0 + (Math.sign(a0) || 1) * (PI - q) * g * 0.9; b = lerp(b0, lerp(b0, 1.25, 0.6), g); } else if (!F && q < 1.15) { const w = smoothstep(1.15, 0.8, q); b = lerp(Math.min(b0 + L * u * 0.8, edge), Math.max(0.12, b0 - L * u * 0.55), w); a = a0 + (0.5 * w + (1 - w) * -Math.sign(a0) * 0.2) * u + (rn() - 0.5) * 0.06; } // men: brushed back and to one side
            else { b = Math.min(b0 + L * u * (0.35 + 0.65 * Math.min(1, t * 1.6)), edge + (F ? 0.02 : -0.03) + (F ? 0.11 : 0.09) * wild); a = a0 + (q < 1.25 ? (F ? Math.sign(a0 - part) * 0.55 : 0.62) * u * smoothstep(1.4, 0.6, q) : -Math.sign(a0) * (long || F ? -0.05 : -0.22) * u) + (rn() - 0.5) * 0.05; }
          P.push([a, b, K * Math.sin(0.5 + u * 1.9) * (u > 0.95 ? 0.35 : 1)]);
        } lock(P, W, 0.0021, vary(hairC, 0.36));
      }
    }
    if (curly) for (let i = 0; i < 330; i++) { const a = rn() * PI * 2 - PI, b = low(a) * Math.sqrt(rn()) * 1.0, r0 = 0.0085 + rn() * 0.006, k = 0.016 + rn() * 0.018, P = [], s0 = rn() * 6; for (let j = 0; j < 6; j++) { const u = j / 5 * 5.2 + s0; P.push([a + Math.cos(u) * r0 / 0.095 / Math.max(0.35, Math.sin(b)), b + Math.sin(u) * r0 / 0.1, k + j * 0.0013]); } lock(P, 0.0046, 0.0036, vary(hairC, 0.4)); }
    if (long) { const n = mullet ? 46 : 84, wrap = mullet ? 2.0 : 1.5; for (let i = 0; i < n; i++) { const a = lerp(wrap, PI * 2 - wrap, (i + rn() * 0.8) / n), lay = i % 3, len = (mullet ? 0.2 : 0.27) * (0.85 + rn() * 0.25), top = H.dir(a, ang(a, 0.06), 0.002 + lay * 0.0015), P = []; for (let k = 0; k < 7; k++) { const u = k / 6, y = top[1] - len * u, g = 1 + 0.16 * smoothstep(0, 0.22, u) * (1 - 0.35 * u) + lay * 0.03 * smoothstep(0, 0.3, u), wob = Math.sin(u * 5 + i) * 0.004; P.push([top[0] * g + wob, y, zc + (top[2] - zc) * (g - 0.1 * u) - 0.022 * smoothstep(0.35, 1, u) - lay * 0.002]); }
      const c = vary(hairC, 0.34), W = 0.0135; S.grid('solid', 7, 6, (ii, j) => { const p = P[ii], u = ii / 6, e = j / 6 * PI * 2, tx = Math.cos(a), tz = -Math.sin(a), ww = W * (ii === 6 ? 0.1 : 1 - 0.35 * u * u), h2 = 0.0035 * (ii === 6 ? 0.1 : 1), cs = Math.cos(e) * ww, sn = Math.sin(e) * h2, v = lerp(0.8, 1.05, Math.sin(u * PI)) * (lay ? 1 : 0.75); return { p: [p[0] + tx * cs + Math.sin(a) * sn, p[1], p[2] + tz * cs + Math.cos(a) * sn], c: [c[0] * v, c[1] * v, c[2] * v], w: [bone.neck, 0.6 * smoothstep(0.4, 1, u), HEAD], q: [0.48, 0] }; }, { caps: 3, soft: [Math.sin(a), 0.1, Math.cos(a), 0.45] }); } }
    if (tail) for (let i = 0; i < 16; i++) { const g = i / 16 * PI * 2, rr = i % 2 ? 1 : 0.5, zb2 = f(PI, 0.05)[2]; S.tube('solid', [[0, 0.052, 0.004], [0, 0.058, -0.02], [0, 0.02, -0.045], [0, -0.05, -0.05], [0, -0.12, -0.04], [0, -0.185 - rn() * 0.02, -0.03]].map(([x, y, z], k) => { const w = [0.006, 0.01, 0.019, 0.021, 0.016, 0.004][k] * rr; return up([x + Math.cos(g) * w, y + Math.sin(g) * w * 0.5, zb2 + z + Math.sin(g) * w * 0.8]); }), [0.005, 0.007, 0.0085, 0.0085, 0.007, 0.0015], 6, { c: vary(hairC, 0.35), w: [HEAD, 1], q: [0.5, 0] }); }
    if (tail) { const z = f(PI, 0.05)[2]; S.tube('solid', Array.from({ length: 13 }, (_, i) => up([Math.cos(i / 12 * PI * 2) * 0.012, 0.055 + Math.sin(i / 12 * PI * 2) * 0.012, z - 0.012])), [0.004], 6, { c: [0.05, 0.05, 0.06], w: [HEAD, 1], q: [0.8, 0] }); }
    if (mo) for (let i = 0; i < 120; i++) { const t = rn(), over = t > 0.4, a = over ? PI : 0, b = over ? lerp(0, 1.75, (t - 0.4) / 0.6) : lerp(low(0) * 0.93, 0, t / 0.4), hgt = (0.03 + 0.045 * Math.sin(clamp(t * 1.1 + 0.18, 0, 1) * PI)) * (0.8 + rn() * 0.35), x = (rn() - 0.5) * 0.024, p0 = H.dir(a, b, -0.002), p1 = H.dir(a, b, hgt), lean = (rn() - 0.5) * 0.012 - 0.012; S.tube('solid', [[p0[0] + x, p0[1], p0[2]], [lerp(p0[0], p1[0], 0.5) + x * 0.8, lerp(p0[1], p1[1], 0.5), lerp(p0[2], p1[2], 0.5) + lean * 0.3], [p1[0] + x * 0.35, p1[1], p1[2] + lean]], [0.0062, 0.0055, 0.0008], 4, { c: vary(hairC, 0.4), w: [HEAD, 1], q: [0.55, 0] }); }
    if (bun) { const z = f(PI, 0.06)[2] - 0.022; S.ball('solid', [0, HY + 0.062, z], [0.034, 0.032, 0.03], 14, { c: hairC.map((v) => v * 0.7), w: [HEAD, 1], q: [0.55, 0] }); for (let i = 0; i < 16; i++) { const g = i / 16 * PI, c = vary(hairC, 0.35); S.tube('solid', Array.from({ length: 9 }, (_, k) => { const u = k / 8 * PI * 1.9 + i, w = 0.034 + (i % 3) * 0.002; return [Math.cos(u) * Math.cos(g) * w, HY + 0.062 + Math.sin(u) * w * 0.95, z + Math.cos(u) * Math.sin(g) * w * 0.9]; }), [0.002, 0.0055, 0.0065, 0.0065, 0.0065, 0.0065, 0.0065, 0.0055, 0.002], 5, { c, w: [HEAD, 1], q: [0.5, 0] }); } }
  }
  const my0 = my - HY, ey0 = ey - HY;
  // beard and moustache move with the jaw: a dark base with tufts over it
  const jawAt = (q, y) => smoothstep(1.6, 0.9, q) * smoothstep(my0 + 0.012, my0 - 0.012, y);
  if (o.beard) {
    const bc = rgb(o.beard), N = 34, R = 11, big = o.bigBeard ? 1 : 0, M = o.goatee ? 0.42 : 1.5, chin = -0.128, topY = (q) => (o.goatee ? my0 - 0.013 : q < 0.34 ? my0 - 0.013 : q < 0.95 ? lerp(my0 - 0.013, my0 + 0.022, (q - 0.34) / 0.61) : lerp(my0 + 0.022, 0.012, (q - 0.95) / 0.55));
    S.grid('solid', R, N, (i, j) => { const a = lerp(-M, M, j / N), q = Math.abs(a), t = i / (R - 1), y = lerp(topY(q), chin + 0.02 * smoothstep(0.5, 1.4, q), t), edge = q > M - 0.05 || i === 0 || i === R - 1 ? -0.0015 : 0.004 * Math.min(1, t * 4 + 0.3) * smoothstep(M + 0.02, M - 0.25, q); return { p: up(f(a, y, edge)), c: mix(strand(bc, a, y, 0.2).map((v) => v * 0.7), skin, i === 0 || q > M - 0.05 ? 0.4 : 0), w: [JAW, jawAt(q, y), HEAD], q: [0.8, 0] }; }, { wrap: false, out: [0, -0.3, 1] });
    S.fine = 1; const n = o.goatee ? 120 : 460; for (let i = 0; i < n; i++) { const a = (rn() * 2 - 1) * M * 0.98, q = Math.abs(a), t = rn() * 0.97, y = lerp(topY(q), chin + 0.02 * smoothstep(0.5, 1.4, q), t), len = (0.015 + 0.011 * rn()) * (0.55 + 0.6 * smoothstep(1.4, 0.3, q)) * (1 + 1.5 * big * smoothstep(1.2, 0.3, q)) * (t > 0.6 ? 1.25 : 1), dr = -Math.sign(a) * (0.03 + rn() * 0.08) + (rn() - 0.5) * 0.05, p = f(a, y, 0.002), p1 = f(a + dr * 0.5, y - len * 0.5, 0.0052 + big * 0.007 + rn() * 0.002), p2 = f(a + dr, Math.max(y - len, chin - 0.002), 0.0045 + big * 0.007), hang = Math.max(0, chin - 0.002 - (y - len)), c = vary(bc, 0.55), w = [JAW, jawAt(q, y), HEAD], r0 = 0.0021 + rn() * 0.0009 + big * 0.0006; S.tube('solid', [up(p), up(p1), up([p2[0] * (1 - hang * 6), p2[1] - hang, p2[2] - hang * 0.1])], [r0, r0 * 1.15, 0.0004], 3, { c: c.map((v) => v * (0.72 + 0.4 * t)), w, q: [0.7, 0] }); } S.fine = 0;
  }
  if (o.beard || o.stache) { const c = rgb(o.stache || o.beard), r = o.stache ? 1.25 : 0.9; for (const sd of [-1, 1]) for (let i = 0; i < 26; i++) { const u = (i + rn() * 0.7) / 26, a = u * 0.36 * sd, y = my0 + 0.0125 - 0.003 * u + (rn() - 0.3) * 0.003, p = f(a, y, 0.0012), a1 = a + sd * 0.09, y1 = my0 + 0.0065 - 0.011 * u * r, p1 = f(a1, y1, 0.005), a2 = a + sd * 0.13, y2 = my0 + 0.003 - (0.006 + 0.017 * u * u) * r, p2 = f(a2, Math.max(y2, my0 - 0.022), 0.0035); S.tube('solid', [up(p), up(p1), up(p2)], [0.0021 * r, 0.0027 * r, 0.0005], 4, { c: vary(c, 0.4), w: [HEAD, 1], q: [0.72, 0] }); } }
  if (o.curl) { const c = rgb(o.stache); for (const sd of [-1, 1]) S.tube('solid', [[0.4, -0.006], [0.52, -0.013], [0.66, -0.011], [0.72, 0.0], [0.66, 0.007]].map(([a, y], i) => up(f(a * sd, my0 + y, [0.003, 0.007, 0.011, 0.013, 0.012][i]))), [0.0048, 0.0044, 0.0036, 0.0028, 0.0012], 8, { c, w: [HEAD, 1], q: [0.7, 0] }); } // waxed ends
  // glasses and hats were drawn for a plain head: gl() and hat() move them onto this one
  const nz = f(0, ey0 + 0.004)[2], gl = ([x, y, z]) => up([x * E[0] / 0.0322 * 1.02, y - 0.0155 + ey0, (z - 0.103) * 1.02 + nz + 0.0045]), HR = ([y, rx, rz, z0 = 0, ...e]) => [y + HY, rx * hx + 0.001, rz * hz + 0.001, z0 * hz + zc, ...e], hat = ([x, y, z]) => up([x * hx * 1.01, y, z * hz * 1.01 + zc]);
  if (o.shades || o.patch) { // dark lenses, or a pirate's patch over one eye
    const mir = o.shades === 2, w = [HEAD, 1], fc = o.patch ? [0.012, 0.011, 0.012] : mir ? rgb(0xc8a040) : [0.015, 0.015, 0.017]; for (const sd of o.patch ? [1] : [-1, 1]) {
      const at = (k, a) => { const s = Math.sin(a), X = Math.cos(a) * 0.0265 * k, Y = s * (s < 0 ? 0.0225 : 0.017) * k; return gl([sd * 0.0335 + X, 0.0155 + Y, 0.1035 - Math.max(0, sd * X + 0.0335) ** 2 * 5.5 + (1 - k) * 0.0035]); };
      S.grid('solid', 5, 20, (i, j) => { const k = i / 4, a = j / 20 * PI * 2, y = Math.sin(a) * k; return { p: at(k, a), c: mir ? mix([0.12, 0.3, 0.75], [0.95, 0.45, 0.1], clamp(0.5 - y * 0.6, 0, 1)) : o.patch ? fc : [0.008, 0.009, 0.012], w, q: o.patch ? [0.85, 0] : [0.06, mir ? 0.85 : 0.1] }; }, { caps: 1, out: [0, 0, 1] });
      if (!o.patch) { S.tube('solid', Array.from({ length: 21 }, (_, i) => at(1, i / 20 * PI * 2)), [0.0022], 6, { c: fc, w, q: [0.3, mir ? 0.8 : 0.1] }); S.tube('solid', [[sd * 0.0595, 0.021, 0.084], [sd * 0.08, 0.021, 0.052], [sd * 0.089, 0.018, -0.004], [sd * 0.086, 0.006, -0.02]].map(gl), [0.0022], 6, { c: fc, w, q: [0.3, mir ? 0.8 : 0.1] }); }
    }
    if (o.patch) S.tube('solid', Array.from({ length: 37 }, (_, i) => { const a = i / 36 * PI * 2, h = 0.045 - 0.028 * Math.cos(a - 0.35), p = f(a, h, 0.012 + 0.004 * Math.max(0, -Math.cos(a))); return up(p); }), [0.0026], 5, { c: fc, w, q: [0.85, 0] }); else S.tube('solid', [[-0.009, 0.023, 0.1035], [0, 0.0255, 0.106], [0.009, 0.023, 0.1035]].map(gl), [0.0022], 6, { c: fc, w, q: [0.3, 0.3] });
  }
  if (o.glasses) { // wire frames
    const c = rgb(0x20201f), w = [HEAD, 1], q = [0.3, 0.6]; for (const sd of [-1, 1]) { S.tube('solid', Array.from({ length: 19 }, (_, i) => { const a = i / 18 * PI * 2; return gl([sd * 0.0325 + Math.cos(a) * 0.0215, 0.015 + Math.sin(a) * 0.0165 * (Math.sin(a) < 0 ? 1.05 : 0.9), 0.0995 - Math.abs(Math.cos(a) * 0.0215 + sd * sd * 0.0325 * 0.4) * 0.14]); }), [0.0015], 5, { c, w, q }); S.tube('solid', [[sd * 0.054, 0.02, 0.092], [sd * 0.078, 0.02, 0.06], [sd * 0.086, 0.017, -0.004], [sd * 0.084, 0.006, -0.018]].map(gl), [0.0014], 5, { c, w, q }); } S.tube('solid', [[-0.012, 0.018, 0.0985], [0, 0.0215, 0.102], [0.012, 0.018, 0.0985]].map(gl), [0.0015], 5, { c, w, q });
  }
  if (o.cap) { // trucker cap: panelled crown, curved peak, badge
    const c = rgb(o.cap), w = [HEAD, 1], q = [0.85, 0]; S.loft('solid', 0, [[0.03, 0.09, 0.108, -0.002], [0.036, 0.0955, 0.1135, -0.002], [0.06, 0.0965, 0.114, 0], [0.09, 0.092, 0.109, 0.001], [0.115, 0.076, 0.091, 0.001], [0.132, 0.05, 0.061, 0], [0.14, 0.02, 0.025, 0], [0.141, 0.0005, 0.0005, 0]].map(HR), 32, { c: (p, a, i) => { const s = Math.abs(((a / (PI / 3)) % 1) - 0.5) > 0.47 ? 0.72 : 1, k = i < 2 ? 0.8 : s; return [c[0] * k, c[1] * k, c[2] * k]; }, w, q });
    for (const top of [1, 0]) S.grid('solid', 7, 18, (i, j) => { const u = j / 9 - 1, v = i / 6, a = u * 1.08, b = [Math.sin(a) * 0.0945, 0, Math.cos(a) * 0.112], len = 0.078 * Math.sqrt(Math.max(0, 1 - u ** 4 * 0.9)); return { p: hat([b[0] * (1 + v * 0.04), 0.042 - 0.021 * u * u * (0.4 + v * 0.6) - v * 0.016 + (top ? 0.0028 : 0), b[2] + v * len]), c: [c[0] * (top ? 1 : 0.55), c[1] * (top ? 1 : 0.55), c[2] * (top ? 1 : 0.55)], w, q }; }, { wrap: false, out: [0, top ? 1 : -1, 0] });
    S.ball('solid', hat([0, 0.141, 0]), [0.008, 0.004, 0.008], 8, { c, w, q }); if (o.capLogo) { const l = rgb(o.capLogo); S.grid('solid', 5, 8, (i, j) => { const a = lerp(-0.36, 0.36, j / 8), y = lerp(0.062, 0.1, i / 4), k = y > 0.09 ? lerp(1, 0.94, (y - 0.09) / 0.012) : 1; return { p: hat([Math.sin(a) * 0.0985 * k, y, Math.cos(a) * 0.116 * k + 0.001]), c: Math.abs(j - 4) === 4 || i === 0 || i === 4 ? [l[0] * 0.45, l[1] * 0.45, l[2] * 0.45] : l, w, q: [0.7, 0] }; }, { wrap: false, out: [0, 0, 1] }); }
  }
  if (o.toque) { // knitted hat with a rolled cuff; `flaps` = fur trapper hat
    const c = rgb(o.toque), w = [HEAD, 1], q = [0.97, 0], ff = o.flaps ? 0.012 : 0, rib = (y, a, i) => Math.sin(a * (o.flaps ? 17 : 26)) * (i > 0 && i < 12 ? 0.0011 + ff * 0.12 : 0); S.loft('solid', 0, [[0.02, 0.088, 0.106, -0.002, 2, 0.6], [0.022, 0.098 + ff, 0.116 + ff, -0.002], [0.04, 0.1015 + ff, 0.1195 + ff, -0.001], [0.058, 0.0995 + ff, 0.1175 + ff, 0], [0.063, 0.094, 0.112, 0, 2, 0.65], [0.085, 0.0945, 0.112, 0], [0.11, 0.084, 0.1, -0.002], [0.13, 0.066, 0.08, -0.004], [0.145, 0.043, 0.053, -0.006], [0.153, 0.018, 0.022, -0.008], [0.154, 0.0005, 0.0005, -0.008]].map(HR), 52, { c, w, q, fold: rib, caps: 2 });
    if (o.flaps) for (const sd of [-1, 1]) S.ball('solid', hat([sd * 0.092, -0.035, -0.006]), [0.018, 0.07, 0.042], 12, { c: mix(c, [0.4, 0.32, 0.24], 0.45), w, q });
  }
  if (o.hat) { // western hat: brim rolled up at the sides, creased crown, band
    const c = rgb(o.hat), b = rgb(o.hatBand || 0x3a2a1a), w = [HEAD, 1], q = [0.8, 0]; for (const top of [1, 0]) S.grid('solid', 7, 36, (i, j) => { const a = j / 36 * PI * 2, t = i / 6, s = Math.sin(a), R = lerp(0.09, 0.2, t); return { p: hat([s * R * (1 - 0.08 * t), 0.052 + 0.055 * t * t * s * s - 0.014 * t * Math.cos(a) ** 2 + (top ? 0.004 : 0), Math.cos(a) * R * 1.12]), c: [c[0] * (top ? 1 - 0.12 * (1 - t) : 0.6), c[1] * (top ? 1 - 0.12 * (1 - t) : 0.6), c[2] * (top ? 1 - 0.12 * (1 - t) : 0.6)], w, q }; }, { out: [0, top ? 1 : -1, 0] });
    const pinch = (a) => 1 - 0.13 * Math.exp(-((Math.abs(a > PI ? a - 2 * PI : a) - 0.62) ** 2) / 0.09); S.loft('solid', 0, [[0.045, 0.094, 0.112], [0.056, 0.0945, 0.1125], [0.08, 0.0935, 0.111], [0.081, 0.0915, 0.109], [0.13, 0.086, 0.104], [0.165, 0.078, 0.098], [0.176, 0.066, 0.086], [0.168, 0.03, 0.06], [0.158, 0.0005, 0.02]].map(HR), 32, { c: (p, a, i) => (i > 0 && i < 3 ? b : i > 6 ? [c[0] * 0.75, c[1] * 0.75, c[2] * 0.75] : c), w, q, fold: (y, a, i) => (i > 3 && i < 7 ? (pinch(a) - 1) * 0.09 * (i - 3) / 3 : 0) });
  }
}

function facePaint(k, c, x, y, z, E, Mo, lip) { // 1 stripes under the eyes, 2 camo, 3 a skull, 4 a bandit's mask
  const ax = Math.abs(x), v = y - E[1], front = z > 0.015 && y > 1.58, dark = [0.012, 0.011, 0.012]; if (!front) return k === 2 && y > 1.57 ? mix(c, [0.09, 0.11, 0.04], 0.55) : c;
  if (k === 1) return Math.abs(v + 0.0265 + (ax - 0.036) * 0.12) < 0.0068 && ax > 0.017 && ax < 0.058 ? dark : c;
  if (k === 2) { const n = Math.sin(x * 62 + y * 62) + Math.sin(x * 40 - y * 88 + 1.7); return mix(c, n > 0.55 ? [0.02, 0.022, 0.014] : n > -0.35 ? [0.09, 0.13, 0.04] : [0.24, 0.17, 0.08], 0.92); }
  if (k === 4) return v < 0.021 && v > -0.02 - 0.12 * Math.max(0, ax - 0.03) + 0.1 * Math.max(0, 0.018 - ax) ? dark : c;
  const m = y - Mo[1], eye = Math.hypot((ax - E[0] - 0.001) / 0.023, (v - 0.001) / 0.0205) < 1, nose = ax < 0.0135 - Math.max(0, m - 0.026) * 0.45 && m > 0.017 && m < 0.046, cheek = ax > 0.052 && v < -0.03 && y > Mo[1] - 0.02 && z > 0.03, teeth = Math.abs(m) < 0.0125 && ax < 0.043; return eye || nose || cheek ? dark : teeth && (Math.abs(m) < 0.0022 || Math.abs(Math.sin(ax * 400)) < 0.28) ? [0.05, 0.045, 0.045] : [0.78, 0.76, 0.7];
}
// ---------------------------------------------------------------- body
const cache = new Map();
function model(o, bone) {
  const uvK = o.shirtTex === 'camo' || o.pantsTex === 'camo' ? 0.5 : 1, S = new Skin(), wide = o.wide || 1, belly = o.belly || 1, F = o.fem ? 1 : 0, skin = rgb(o.skin || 0xe0b090), shirt = rgb(o.shirt || 0x3a5a7a), pants = rgb(o.pants || 0x2f3f5a), boots = rgb(o.boots || 0x3a2a1a), k = (c, n) => [c[0] * n, c[1] * n, c[2] * n], one = [1, 1, 1];
  const top = o.shirtTex ? 'shirt' : 'solid', low = o.pantsTex ? 'pants' : 'solid', sc = o.shirtTex ? one : shirt, pc = o.pantsTex ? one : pants, Cq = [0.92, 0], sw = (F ? 0.9 : 1) * wide, hw = (F ? 1.05 : 1) * wide;
  const B = { ...landmarks(o), skin: piece('skin', o) }, pt = piece('pants', o), st = piece('shirt', o), vt = o.vest ? piece('vest', o) : null, dim = (m, c) => (i) => { const a = m.aux[i * 6] / 255; return [c[0] * a, c[1] * a, c[2] * a]; };
  // trousers and shirt. What the vest or the shirt hides is left out
  const hem = (m, y) => (a, b, c) => m.P[a * 3 + 1] > y && m.P[b * 3 + 1] > y && m.P[c * 3 + 1] > y; S.mesh(low, pt, { col: dim(pt, pc), q: [0.88, 0, 0], skip: hem(pt, 0.985), uvK: 4.6 * uvK });
  S.mesh(top, st, { col: dim(st, sc), q: [0.9, 0, 0], uvK: 4.6 * uvK });
  for (const sd of [-1, 1]) {
    const L = bone.legs[sd < 0 ? 0 : 1], x = sd * 0.095 * hw;
    // boots: shaft, foot with a rounded toe, welt, sole and laces
    const fw = [L.foot, 1]; S.loft('solid', x, [[0.17, 0.034, 0.038, -0.002, 2, 0.6], [0.165, 0.042, 0.046, -0.002, 2, 0.85], [0.125, 0.045, 0.051, 0.001], [0.1, 0.049, 0.068, 0.008, 2.1], [0.08, 0.0485, 0.09, 0.026, 2.1], [0.064, 0.0485, 0.11, 0.044, 2.2], [0.046, 0.05, 0.1235, 0.054, 2.3], [0.03, 0.0515, 0.128, 0.057, 2.4, 0.92], [0.022, 0.052, 0.129, 0.057, 2.4, 0.8]], 22, { c: (p) => k(boots, p[2] > 0.115 ? 1.18 : 1), w: fw, q: [0.62, 0.02], caps: 0 });
    S.loft('solid', x, [[0.026, 0.05, 0.127, 0.057, 2.4], [0.0255, 0.0565, 0.1345, 0.057, 2.4], [0.012, 0.0565, 0.1345, 0.057, 2.4], [0.001, 0.055, 0.132, 0.057, 2.4, 0.8], [0.0, 0.001, 0.001, 0.057, 2, 0.8]], 22, { c: (p) => (p[1] > 0.024 ? rgb(0x8a6a42) : rgb(0x1a1613)), w: fw, q: [0.95, 0], caps: 2 }); for (let i = 0; i < 3; i++) { const y = 0.092 + i * 0.022, z = [0.088, 0.066, 0.055, 0.0505][i]; S.tube('solid', [[x - 0.02, y, z - 0.008], [x, y + 0.004, z + 0.004], [x + 0.02, y, z - 0.008]], [0.0028], 5, { c: rgb(0xb8a27a), w: fw, q: [0.9, 0] }); }
  }
  // buttons, pockets and the belt lie on the cloth, wherever it is
  const armOf = (m) => (i) => { let a = 0; for (let e = 0; e < 4; e++) if (m.si[i * 4 + e] > 11) a += m.sw[i * 4 + e]; return a < 50; }, over = vt || st, front = new Front(over, armOf(over)), torsoW = (p) => [bone.torso, smoothstep(0.94, 1.09, p[1]) * 0.75 + 0.25 * smoothstep(1.0, 1.15, p[1]), bone.hips], surf = (y, x, grow = 0) => { const z = front.z(y, x), dy = (front.z(y + 0.012, x) - front.z(y - 0.012, x)) / 0.024, dx = (front.z(y, x + 0.012) - front.z(y, x - 0.012)) / 0.024; return z + grow * Math.min(3.2, Math.hypot(1, dx, dy)); };
  const patch = (y0, y1, x0, x1, up, c, set = 'solid', q = Cq, m = 6, n = 4) => S.grid(set, m, n, (i, j) => { const y = lerp(y0, y1, i / (m - 1)), x = lerp(x0, x1, j / n), e = i === 0 || i === m - 1 || j === 0 || j === n; return { p: [x, y, surf(y, x, up) - (e ? 0.004 : 0)], c: e ? k(c, 0.6) : c, w: torsoW([0, y]), q }; }, { wrap: false, out: [0, 0, 1], uv: (p) => [p[0] * 4.6 * uvK, p[1] * 4.6 * uvK] });
  const dk = k(shirt, 0.62), v = o.vest ? rgb(o.vest) : null;
  if (!v) { patch(0.955, 1.527, -0.0145, 0.0145, 0.0042, dk, 'solid', Cq, 16, 2); for (let i = 0; i < 6; i++) { const y = 1.02 + i * 0.085; S.ball('solid', [0, y, surf(y, 0, 0.0052)], [0.0062, 0.0062, 0.003], 8, { c: rgb(0xd8d0bc, 0.8), w: torsoW([0, y]), q: [0.35, 0.1] }); } for (const s of [-1, 1]) { const x = s * 0.083 * sw, h = 0.036; patch(1.3, 1.385, x - h, x + h, 0.006, k(sc, 0.92), top); patch(1.37, 1.4, x - h - 0.002, x + h + 0.002, 0.009, k(sc, 1.05), top, Cq, 4); } }
  else { S.mesh('solid', vt, { col: dim(vt, v), q: [0.55, 0, 0] }); patch(0.995, 1.522, -0.0065, 0.0065, 0.0035, rgb(0x9a9a94), 'solid', [0.35, 0.7], 20, 2); for (const s of [-1, 1]) patch(1.065, 1.15, s * 0.1 * sw - 0.034, s * 0.1 * sw + 0.034, 0.0045, k(v, 0.72), 'solid', [0.6, 0], 7, 4); }
  // belt: over the shirt, with loops. The buckle itself is hung on in buildHuman
  const BY = v ? 0.968 : 0.99, ringAt = (y) => { const R = new Float32Array(48), ok = armOf(over), P = over.P; for (let i = 0; i < over.n; i++) if (Math.abs(P[i * 3 + 1] - y) < 0.03 && ok(i)) { const j = Math.round((Math.atan2(P[i * 3], P[i * 3 + 2]) / (PI * 2) + 1) * 48) % 48; R[j] = Math.max(R[j], Math.hypot(P[i * 3], P[i * 3 + 2])); } for (let q = 0; q < 6; q++) { const Z = R.slice(); for (let j = 0; j < 48; j++) { const l = Z[(j + 47) % 48], r = Z[(j + 1) % 48]; R[j] = Z[j] ? (q > 2 && l && r ? Math.max(Z[j], (l + r) / 2) : Z[j]) : l && r ? (l + r) / 2 : l || r; } } return R; };
  let beltZ = surf(BY, 0, 0.008); if (o.belt !== undefined) { // a band round the waist, over the shirt. The buckle itself is hung on in buildHuman
    const bc = rgb(o.belt), R = ringAt(BY), rows = [[-0.02, -0.002, 0.5], [-0.02, 0.0045, 0.75], [-0.017, 0.0062, 0.8], [-0.0145, 0.0058, 1.1], [0.0145, 0.0058, 1.1], [0.017, 0.0062, 0.8], [0.02, 0.0045, 0.75], [0.02, -0.002, 0.5]]; beltZ = R[0] + 0.0065;
    S.grid('solid', 8, 48, (i, j) => { const a = j / 48 * PI * 2, [dy, g, sh] = rows[i], rr = R[j % 48] + g, y = BY + dy; return { p: [Math.sin(a) * rr, y, Math.cos(a) * rr], c: k(bc, sh), w: torsoW([0, y]), q: [0.42, 0] }; });
  }
  // collar: a stand round the neck that folds over and lies on the shoulders in two points. H(a, r) is how high the cloth is at r from the neck
  const NZ = -0.012, NK = new Around(B.skin, [0, 1.555, NZ], (i) => B.skin.si[i * 4] < 6, 36, 40), cc = sc === one ? k(shirt, o.shirtTex === 'plaid' ? 0.5 : 0.85) : v ? sc : k(sc, 0.92), HA = 48, HR = 20, HM = new Float32Array(HA * HR); {
    for (const m of vt ? [st, vt] : [st]) for (let t = 0; t < m.idx.length; t += 3) { const [a, b, c] = [m.idx[t] * 3, m.idx[t + 1] * 3, m.idx[t + 2] * 3], P = m.P; if (P[a + 1] < 1.34 || Math.abs(P[a]) > 0.2) continue; for (let u = 0; u <= 4; u++) for (let w = 0; w <= 4 - u; w++) { const e = 4 - u - w, x = (P[a] * u + P[b] * w + P[c] * e) / 4, y = (P[a + 1] * u + P[b + 1] * w + P[c + 1] * e) / 4, z = (P[a + 2] * u + P[b + 2] * w + P[c + 2] * e) / 4 - NZ, i = Math.round((Math.atan2(x, z) / (PI * 2) + 1) * HA) % HA, j = Math.round((Math.hypot(x, z) - 0.05) / 0.006); if (j >= 0 && j < HR) HM[i * HR + j] = Math.max(HM[i * HR + j], y); } }
    for (let i = 0; i < HA; i++) { const h = i * HR; for (let j = 1; j < HR; j++) HM[h + j] ||= HM[h + j - 1]; for (let j = HR - 2; j >= 0; j--) HM[h + j] ||= HM[h + j + 1]; } for (let q = 0; q < 5; q++) { const Z = HM.slice(); for (let i = 0; i < HA; i++) for (let j = 0; j < HR; j++) { const at = (a, b) => Z[((a + HA) % HA) * HR + clamp(b, 0, HR - 1)]; HM[i * HR + j] = Math.max(Z[i * HR + j] - 0.002, (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1) + 2 * Z[i * HR + j]) / 6); } } const H = (a, r) => { const u = ((a / (PI * 2) + 1) * HA) % HA, i = Math.floor(u), w = clamp((r - 0.05) / 0.006, 0, HR - 1.001), j = Math.floor(w), R = (e) => lerp(HM[(e % HA) * HR + j], HM[(e % HA) * HR + j + 1], w - j); return lerp(R(i), R(i + 1), u - i); };
    const n = 44, gap = 0.26; S.grid('solid', 9, n, (i, j) => { const a = lerp(gap, PI * 2 - gap, j / n), q = Math.min(a, PI * 2 - a), p = NK.at(a > PI ? a - PI * 2 : a, 1.545 - 0.022 * Math.cos(a)), r = Math.hypot(p[0], p[2] - NZ) + 0.003, e = Math.max(H(a, r + 0.008), H(a, r + 0.014)), tip = 0.016 * Math.exp(-(((q - gap) / 0.4) ** 2)), op = Math.max(0, 0.55 - q) * 0.012;
      const [rr, y, g] = [[r, e - 0.012, 0.4], [r + 0.0015, e + 0.016, 0.6], [r + 0.004, e + 0.0225, 0.95], [r + 0.0085, e + 0.022, 1.1], [r + 0.0135, e + 0.014, 1.08], [r + 0.018 + tip * 0.3, lerp(e + 0.006, H(a, r + 0.024 + tip) + 0.0065, 0.45), 1.04], [r + 0.024 + tip, H(a, r + 0.024 + tip) + 0.0065, 1.0], [r + 0.0265 + tip, H(a, r + 0.0265 + tip) + 0.0045, 0.85], [r + 0.0255 + tip, H(a, r + 0.0255 + tip) + 0.0002, 0.4]][i]; return { p: [Math.sin(a) * rr + Math.sign(Math.sin(a)) * op, y, NZ + Math.cos(a) * rr], c: k(cc, g), w: [bone.torso, 1], q: Cq }; }, { wrap: false, out: [0, 1, 0] });
  }
  for (const sd of [-1, 1]) { const A = bone.arms[sd < 0 ? 0 : 1], x = sd * 0.191 * sw, g = (1 + (wide - 1) * 0.5) * (F ? 0.92 : 1); S.loft('solid', x, [[0.985, 0.0455 * g, 0.0475 * g, 0.004], [0.981, 0.0482 * g, 0.0502 * g, 0.004], [0.945, 0.0474 * g, 0.0494 * g, 0.004], [0.941, 0.0445 * g, 0.0465 * g, 0.004, 2, 0.7], [0.95, 0.036, 0.039, 0.004, 2, 0.3]], 18, { c: dk, w: [A.el, 1], q: Cq, caps: 0 }); S.ball('solid', [x + sd * 0.049 * g, 0.963, 0.012], [0.0025, 0.0052, 0.0052], 8, { c: rgb(0xd8d0bc, 0.8), w: [A.el, 1], q: [0.35, 0.1] }); } // cuffs
  headParts(S, o, B, bone, skin);
  const g = {}; for (const q of S.sets.keys()) g[q] = S.geometry(q, o.scale || 1); return { g, eye: B.eye, beltY: BY, beltZ, tagZ: Math.max(surf(1.42, 0.05 * sw), surf(1.42, 0.085 * sw), surf(1.408, 0.085 * sw)) + 0.006 };
}

// up close everything is drawn, further off the plainer versions
const _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), use = (g, n) => g.setDrawRange(...g.userData.LV[n]);
function detail(R, S, cam) { const d = _pa.setFromMatrixPosition(this.matrixWorld).distanceTo(_pb.setFromMatrixPosition(cam.matrixWorld)) * 1.3 / cam.projectionMatrix.elements[5]; use(this.geometry, d < 5.5 ? 0 : d < 16 ? 1 : 2); }
function plainly() { use(this.geometry, 2); }
export const forgetHuman = (o) => cache.delete(JSON.stringify(o)); // a look that was only tried on
export function buildHuman(o) {
  const s = o.scale || 1, wide = o.wide || 1, sw = (o.fem ? 0.9 : 1) * wide, hw = (o.fem ? 1.05 : 1) * wide, root = new THREE.Group(), parts = [], J = (p, x, y, z = 0) => { const g = new THREE.Group(); g.position.set(x * s, y * s, z * s); p.add(g); parts.push(g); g.bi = parts.length - 1; return g; };
  const hips = J(root, 0, HIP), torso = J(hips, 0, 0), neck = J(torso, 0, 0.585), head = J(neck, 0, 0.175), skull = J(head, 0, 0), jaw = J(skull, 0, -0.03, 0.005), E = landmarks(o).eye, lids = J(skull, 0, E[1] - HY, E[2]);
  const legs = [-1, 1].map((sd) => { const hip = J(hips, sd * 0.095 * hw, 0), knee = J(hip, 0, -THIGH), foot = J(knee, 0, -SHIN); return { hip, knee, foot, sd }; });
  const arms = [-1, 1].map((sd) => { const sh = J(torso, sd * 0.191 * sw, SHY - HIP), el = J(sh, 0, -UPPER), hand = J(el, 0, -FORE); return { sh, el, hand, sd }; });
  const bone = { hips: hips.bi, torso: torso.bi, neck: neck.bi, head: head.bi, skull: skull.bi, jaw: jaw.bi, lids: lids.bi, legs: legs.map((l) => ({ hip: l.hip.bi, knee: l.knee.bi, foot: l.foot.bi })), arms: arms.map((a) => ({ sh: a.sh.bi, el: a.el.bi, hand: a.hand.bi })) };
  const key = JSON.stringify(o); let M = cache.get(key); if (!M) cache.set(key, (M = model(o, bone)));
  root.updateMatrixWorld(true); const sk = new PartSkeleton(parts, parts.map((p) => p.matrixWorld.clone().invert()), root), I = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(0, 0.95 * s, 0), 1.7 * s);
  for (const [k, g] of Object.entries(M.g)) {
    const mat = k === 'solid' ? cloth('plain') : k === 'shirt' ? (o.shirtTex === 'plaid' ? cloth(`plaid${o.shirt}|${o.shirt2}`, () => Tex.plaid(o.shirt, o.shirt2 || 0x1d1d1d)) : cloth('camo' + o.shirt, () => Tex.camo(o.shirt))) : cloth('camo' + o.pants, () => Tex.camo(o.pants));
    const m = new THREE.SkinnedMesh(g, mat); m.bindMode = THREE.DetachedBindMode; m.bind(sk, I); m.boundingSphere = ball; m.boundingBox = new THREE.Box3(); m.raycast = () => {}; m.name = 'person'; m.onBeforeRender = detail; m.onBeforeShadow = plainly; m.userData.shared = true; root.add(m);
  }
  if (o.tag) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.075 * s, 0.028 * s), tagMat(o.tag)); t.position.set(0.085 * sw * s, (1.42 - HIP) * s, M.tagZ * s); t.rotation.y = 0.3; torso.add(t); }
  if (o.buckle) { const q = buckleMesh(o.buckle); q.scale.setScalar(s); q.position.set(0, (M.beltY - HIP) * s, M.beltZ * s); q.castShadow = true; hips.add(q); }
  const hit = new THREE.Mesh(HIT, HITM); hit.layers.set(PART_LAYER); hit.scale.setScalar(s); hips.add(hit); // what the "talk to" ray hits; no camera sees it
  for (const a of arms) a.sh.rotation.z = a.sd * 0.09; root.userData.h = { hips, torso, head, neck, skull, jaw, lids, legs, arms, s, sw, seed: rand(0, 50), blink: rand(1, 4) }; return root;
}
const HIT = new THREE.BoxGeometry(0.62, 1.85, 0.42), HITM = new THREE.MeshBasicMaterial(), tags = new Map(), tagMat = (t) => { if (!tags.has(t)) tags.set(t, new THREE.MeshStandardMaterial({ map: Tex.sign(t, { w: 256, h: 96, bg: '#f4ead0', fg: '#1e3a2a', border: '#1e3a2a' }) })); return tags.get(t); };

// ---------------------------------------------------------------- movement
// how high the hips must be for the lowest foot to stand on the ground, from the bend of the legs
export function plant(h) {
  let y = 0; for (const l of h.legs) { const a = l.hip.rotation.x, b = a + l.knee.rotation.x, p = b + l.foot.rotation.x; y = Math.max(y, (THIGH * Math.cos(a) * Math.cos(l.hip.rotation.z) + SHIN * Math.cos(b)) + ANKLE * Math.cos(p) + Math.max(0.19 * Math.sin(p), -0.075 * Math.sin(p))); } return y * h.s;
}
const frac = (x) => x - Math.floor(x);
export function animateHuman(root, st, dt) {
  const h = root.userData.h, t = (st.t = (st.t ?? h.seed) + dt), sp = st.sit ? 0 : Math.abs(st.speed || 0), D = (o, k, v, r = 10) => { o[k] = damp(o[k], v, r, dt); }, sit = !!st.sit, A = st.anim;
  const v = (st.mv = damp(st.mv ?? sp, sp, 9, dt)), run = smoothstep(3.3, 6, v), w = clamp(v / 0.55, 0, 1), stride = lerp(0.6 + 0.52 * v, 1.55 + 0.27 * v, run); st.ph = frac((st.ph || 0) + (st.back ? -1 : 1) * sp * dt / stride);
  const amp = Math.asin(clamp(stride * 0.25 / 0.86, 0, 0.62 + 0.1 * run)) * w, duty = lerp(0.6, 0.36, run), c = Math.cos(st.ph * PI * 2), s = Math.sin(st.ph * PI * 2), sway = Math.sin(t * 0.42) * (1 - w), T = h.torso.rotation, H = h.hips;
  for (const l of h.legs) {
    let a = 0, k = 0.03, f = 0;
    if (sit) { a = 1.5; k = 1.5; f = 0; }
    else if (w > 0.01) {
      const u = frac(st.ph + (l.sd > 0 ? 0.5 : 0)); // 0 = this heel touches down
      if (u < duty) { const q = u / duty; a = amp * (1 - 2 * q); k = (0.1 + 0.32 * run) * Math.sin(PI * Math.min(1, q * 1.4)) * w + 0.04; f = q < 0.18 ? -(0.34 - 0.24 * run) * (1 - q / 0.18) : q > 0.62 ? 0.72 * ((q - 0.62) / 0.38) ** 1.4 : 0; if (q > 0.7) k += (q - 0.7) * 1.3 * w; }
      else { const q = (u - duty) / (1 - duty), e = q * q * (3 - 2 * q); a = -amp + 2 * amp * e + Math.sin(PI * q) * (0.12 + 0.35 * run) * w; k = 0.04 + Math.sin(PI * q ** 0.75) * lerp(0.78, 1.9, run) * Math.min(1, amp / 0.3) + 0.39 * w * (1 - q) ** 4; f = lerp(0.72, -(0.34 - 0.24 * run), e); }
      f *= w;
    } else { k = 0.03 + Math.max(0, sway * l.sd) * 0.16; a = k * 0.5; } // resting: weight on one leg, the other knee loose
    l.hip.rotation.x = sit ? damp(l.hip.rotation.x, -a, 14, dt) : -a; l.knee.rotation.x = sit ? damp(l.knee.rotation.x, k, 14, dt) : k; l.foot.rotation.x = clamp(f - l.hip.rotation.x - l.knee.rotation.x, -0.8, 1); l.hip.rotation.z = l.sd * (sit ? 0.13 : 0.035 + 0.02 * (1 - w)); l.knee.rotation.z = 0; l.foot.rotation.z = -l.hip.rotation.z;
  }
  const cr = sit ? 0 : st.crouch || 0, mv = clamp(sp / 0.6, 0, 1); if (cr > 0.01) for (const l of h.legs) { // down on one knee when still, a low creep when moving
    const fr = l.sd > 0, hx = lerp(fr ? -1.62 : -0.42, -1.12, mv) + l.hip.rotation.x * mv * 0.75, kx = lerp(fr ? 1.72 : 1.9, 1.55, mv) + l.knee.rotation.x * mv * 0.35;
    l.hip.rotation.x = lerp(l.hip.rotation.x, hx, cr); l.knee.rotation.x = lerp(l.knee.rotation.x, kx, cr); l.foot.rotation.x = lerp(l.foot.rotation.x, clamp((fr || mv > 0.5 ? 0.05 : 1.15) - hx - kx, -0.9, 0.9), cr);
  }
  H.position.y = sit ? 0.52 * h.s : plant(h) + run * w * 0.035 * Math.abs(s) * h.s; H.position.x = (-s * 0.018 * w + sway * 0.018) * h.s; H.rotation.y = 0.1 * c * w; H.rotation.z = (sit ? 0 : 0.03 * s * w + sway * 0.025); H.rotation.x = 0;
  const breath = Math.sin(t * (1.5 + run)), talk = A === 'talk'; T.x = (sit ? 0.02 : 0.035 * w + 0.17 * run) + (A === 'reach' ? 0.06 : A === 'type' || A === 'wipe' ? 0.14 : 0) + breath * 0.006 + lerp(0.16, 0.42, mv) * cr; T.y = -0.24 * c * w * (1 - 0.3 * run) + (talk ? Math.sin(t * 1.3) * 0.07 : 0); T.z = -H.rotation.z * 1.3; h.torso.scale.set(1, 1, 1 + breath * 0.012);
  const pockets = !A && !sit && w < 0.05 && Math.sin(t * 0.13 + h.seed) > 0.35, swing = lerp(0.42, 0.75, run) * Math.min(1, v / 1.2);
  for (const a of h.arms) {
    const fwd = a.sd * c; let x = -fwd * swing - 0.02 + breath * 0.01, e = -(0.2 + 0.12 * w + 1.15 * run + Math.max(0, fwd) * 0.3 * w), z = a.sd * (0.1 + 0.05 * run), hd = 0.05, r = 10;
    if (w > 0.3) r = 22; if (pockets) { x = 0.12; e = -0.5; z = a.sd * 0.13; } if (sit) { x = -0.55; e = -0.62; z = a.sd * 0.06; }
    if (talk) { const lead = Math.sin(t * 0.7) * a.sd > 0 ? 1 : 0.35; x = -0.32 - lead * (0.32 + 0.22 * Math.sin(t * 3.1 + a.sd)); e = -0.75 - lead * (0.45 + 0.3 * Math.sin(t * 4.3 + a.sd * 2)); z = a.sd * (0.12 + 0.16 * lead); hd = Math.sin(t * 3.7) * 0.3; }
    else if (A === 'wave' && a.sd > 0) { x = -2.55; z = 0.3 + Math.sin(t * 9) * 0.28; e = -0.5 - Math.sin(t * 9 + 0.6) * 0.15; hd = 0; } else if (A === 'wipe' && a.sd > 0) { x = -0.85; e = -0.65; z = 0.1 + Math.sin(t * 3.6) * 0.28; hd = -0.4; } else if (A === 'reach') { const q = Math.sin(t * 1.5 + a.sd); x = -1.25 - q * 0.4; e = -0.55 + q * 0.2; z = a.sd * 0.05; }
    else if (A === 'pump' && a.sd > 0) { x = -0.9; e = -0.45; } else if (A === 'type') { x = -0.62; e = -1.0 + Math.sin(t * 12 + a.sd * 3) * 0.05; z = -a.sd * 0.04; hd = -0.25 + Math.sin(t * 15 + a.sd * 2) * 0.12; } else if (A === 'drive') { x = -0.92; e = -0.5; z = -a.sd * 0.02; hd = -0.2; }
    D(a.sh.rotation, 'x', x, r); D(a.sh.rotation, 'y', 0); D(a.sh.rotation, 'z', z, r); D(a.el.rotation, 'x', e, r); D(a.hand.rotation, 'x', hd);
  }
  // head: looks where it is told, glances about when idle, and stays level while the body moves
  const idle = !st.look && w < 0.1 ? Math.sin(t * 0.37) * Math.sin(t * 0.23 + 1) * 0.5 : 0; D(h.neck.rotation, 'y', (st.look || 0) * 0.55 + idle - T.y * 0.6, 6); D(h.head.rotation, 'y', (st.look || 0) * 0.45, 6); D(h.neck.rotation, 'x', -T.x * 0.5, 6); D(h.head.rotation, 'x', (st.lookDown || 0) - T.x * 0.4 + (talk ? Math.sin(t * 4.1) * 0.05 : 0) + (A === 'type' || A === 'wipe' ? 0.28 : 0), 6); D(h.head.rotation, 'z', talk ? Math.sin(t * 1.9) * 0.05 : sway * 0.03, 5);
  h.blink -= dt; if (h.blink < 0) h.blink = rand(1.8, 5.5); D(h.lids.rotation, 'x', h.blink < 0.13 ? 0.62 : 0, 45); D(h.jaw.rotation, 'x', talk ? 0.03 + 0.2 * Math.abs(Math.sin(t * 9.5) * Math.sin(t * 3.3 + 0.7)) : 0, 26);
}

// two-bone arm: elbow towards `pole`
const _t = new THREE.Vector3(), _n = new THREE.Vector3(), _x = new THREE.Vector3(), _l = new THREE.Vector3(), _nl = new THREE.Vector3(), _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), X1 = new THREE.Vector3(1, 0, 0);
export function reachTo(root, arm, p, pole, k = 1) {
  const s = root.userData.h.s, a = UPPER * s, b = (FORE + 0.075) * s; _t.copy(p).sub(arm.sh.position); const d = clamp(_t.length(), 0.12 * s, (a + b) * 0.995); _t.normalize(); const f = Math.acos(clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1)); // bend of the elbow
  _l.set(0, -a - b * Math.cos(f), b * Math.sin(f)).normalize(); _nl.crossVectors(X1, _l); _n.copy(pole).addScaledVector(_t, -pole.dot(_t)).normalize(); _x.crossVectors(_t, _n); _m1.makeBasis(_x, _t, _n); _m2.makeBasis(X1, _l, _nl).transpose(); _q.setFromRotationMatrix(_m1.multiply(_m2)); arm.sh.quaternion.slerp(_q, k); arm.el.rotation.x = lerp(arm.el.rotation.x, -f, k);
}
