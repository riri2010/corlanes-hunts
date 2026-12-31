// People: Greg, Dale, the townsfolk, other players and your own hunter. Each one is a single smooth skinned model, built from numbers:
// sculpted face with blinking eyes and a talking jaw, hands with fingers, creased clothes, boots, hats, beards and hair.
//   buildHuman(look)             makes one. The joints are plain groups in root.userData.h, so hats and guns can still be hung on them
//   animateHuman(root, st, dt)   walks, runs, idles, talks, sits... st = { speed, sit, anim, look, lookDown }
//   reachTo(root, arm, point)    bends an arm so its hand is at a point (given in the chest's own space): used to hold guns
// The model stands at the origin facing +z. Sizes are in metres for a person 1.83 m tall; h.s scales the lot.
import * as THREE from 'three';
import { Tex } from '../core/textures.js';
import { solid, PartSkeleton, PART_LAYER } from '../core/rig.js';
import { buckleMesh } from '../data/buckles.js';
import { clamp, damp, lerp, rand, smoothstep } from '../core/utils.js';

const PI = Math.PI, HIP = 0.95, THIGH = 0.46, SHIN = 0.40, ANKLE = 0.09, SHY = 1.46, UPPER = 0.27, FORE = 0.265;
const G = (x, w) => Math.exp(-(x * x) / (w * w)), _col = new THREE.Color();
const rgb = (c, k = 1) => { _col.set(c); return [_col.r * k, _col.g * k, _col.b * k]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mats = new Map(), cloth = (key, f) => { if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ map: f(), roughness: 0.9, vertexColors: true })); return mats.get(key); };

// ---------------------------------------------------------------- collecting vertices: `B` is one body part, joined to the rest at the end
class Skin {
  constructor() { this.sets = new Map(); }
  set(k) { let s = this.sets.get(k); if (!s) this.sets.set(k, (s = { p: [], n: [], c: [], q: [], uv: [], si: [], sw: [], ix: [] })); return s; }
  // rows of points -> a surface. at(i, j) returns { p, c, w: [bone, weight, bone2] , q: [roughness, metal] }
  grid(k, rows, cols, at, { wrap = true, caps = 0, out = null, uv = null } = {}) {
    const s = this.set(k), b = s.p.length / 3, W = cols + 1, P = [], N = new Float32Array(rows * W * 3), ix = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j <= cols; j++) {
      const v = at(i, wrap && j === cols ? 0 : j, j); P.push(v.p[0], v.p[1], v.p[2]); s.c.push(...v.c); s.q.push(...(v.q || [0.85, 0])); s.uv.push(...(uv ? uv(v.p, j / cols, i) : [0, 0]));
      const w = v.w, two = w.length > 2 && w[1] < 0.999; s.si.push(w[0], two ? w[2] : 0, 0, 0); s.sw.push(two ? w[1] : 1, two ? 1 - w[1] : 0, 0, 0);
      if (i && j) { const d = i * W + j, a = d - W - 1; ix.push(a, a + 1, d, a, d, d - 1); }
    }
    // which way is out? closed shapes: from the volume they enclose; sheets: from the given direction
    let vol = 0; const cx = [0, 0, 0]; for (let i = 0; i < P.length; i++) cx[i % 3] += P[i] / (P.length / 3);
    for (let t = 0; t < ix.length; t += 3) { const [a, c, d] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[c] - ax, uy = P[c + 1] - ay, uz = P[c + 2] - az, vx = P[d] - ax, vy = P[d + 1] - ay, vz = P[d + 2] - az, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      vol += out ? nx * out[0] + ny * out[1] + nz * out[2] : nx * (ax - cx[0]) + ny * (ay - cx[1]) + nz * (az - cx[2]); for (const e of [a, c, d]) { N[e] += nx; N[e + 1] += ny; N[e + 2] += nz; } }
    const f = vol < 0 ? -1 : 1; if (wrap) for (let i = 0; i < rows; i++) { const a = i * W * 3, c = a + cols * 3; for (let e = 0; e < 3; e++) N[a + e] = N[c + e] = N[a + e] + N[c + e]; }
    if (caps & 1) this.flat(N, 0, cols); if (caps & 2) this.flat(N, (rows - 1) * W, cols);
    for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; s.n.push(N[i] / l * f, N[i + 1] / l * f, N[i + 2] / l * f); }
    s.p.push(...P); for (let t = 0; t < ix.length; t += 3) s.ix.push(b + ix[t], b + ix[t + (f < 0 ? 2 : 1)], b + ix[t + (f < 0 ? 1 : 2)]);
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
    const d = this.sets.get(k), g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', F(s === 1 ? d.p : d.p.map((v) => v * s), 3)); g.setAttribute('normal', F(d.n, 3)); g.setAttribute('color', F(d.c, 3)); if (k === 'solid') g.setAttribute('aShine', F(d.q, 2)); else g.setAttribute('uv', F(d.uv, 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(d.si), 4)); g.setAttribute('skinWeight', F(d.sw, 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(d.ix), 1)); return g;
  }
}

// ---------------------------------------------------------------- the head, in metres from its middle. Rows are bunched up around the eyes, nose and mouth
const ROWS = [0.1199, 0.116, 0.105, 0.09, 0.075, 0.061, 0.05, 0.042, 0.036, 0.03, 0.024, 0.018, 0.012, 0.006, -0.001, -0.008, -0.014, -0.019, -0.024, -0.029, -0.034, -0.04, -0.0465, -0.0525, -0.056, -0.0595, -0.066, -0.074, -0.083, -0.092, -0.101, -0.11, -0.117, -0.1199], COLS = 44;
const EYE = [0.0315, 0.0175, 0.0725];
function face(o) { // returns a function: direction + height -> a point on the skin (off = how far above it)
  const F = o.fem ? 1 : 0, jawW = o.jaw ?? (F ? 0.34 : 0.24), nose = o.nose ?? (F ? 0.8 : 1), full = o.wide > 1.06 ? 1.06 : 1;
  return (a, y, off = 0) => {
    const c = Math.sqrt(Math.max(0, 1 - (y / 0.12) ** 2)) ** 0.86; let x = Math.sin(a) * 0.083 * c * full, z = Math.cos(a) * 0.1 * c; const front = Math.max(0, Math.cos(a)) ** 0.5, ax = Math.abs(x);
    x *= 1 - jawW * smoothstep(-0.03, -0.115, y); if (z < 0) z *= 1 - 0.32 * smoothstep(-0.03, -0.1, y) + 0.08 * smoothstep(0, 0.05, y); else z *= 1 + 0.1 * smoothstep(-0.04, -0.1, y);
    let d = 0; d += (F ? 0.002 : 0.006) * G(y - 0.034, 0.011) * G(ax - 0.028, 0.026); d -= 0.0125 * G(ax - 0.032, 0.0165) * G(y - 0.0165, 0.0135);
    d += nose * (0.013 * G(x, 0.0085) * smoothstep(0.034, 0.004, y) * smoothstep(-0.04, -0.02, y) + 0.0155 * G(x, 0.0115) * G(y + 0.021, 0.0115) + 0.0075 * G(ax - 0.0125, 0.0065) * G(y + 0.0265, 0.007));
    d += (F ? 0.0065 : 0.0045) * G(x, 0.02) * (G(y + 0.0495, 0.005) + G(y + 0.0635, 0.006)) - 0.0035 * G(x, 0.021) * G(y + 0.056, 0.0028); d += 0.0085 * G(x, 0.019) * G(y + 0.093, 0.014); d += 0.0045 * G(ax - 0.05, 0.02) * G(y + 0.006, 0.018) - 0.003 * G(ax - 0.048, 0.016) * G(y + 0.045, 0.018);
    const l = Math.hypot(x, z) || 1, yy = y / 0.12; z += d * front; return [x + x / l * off * (1 - yy * yy * 0.6), y + yy * off * 0.9, z + z / l * off * (1 - yy * yy * 0.6)];
  };
}
const colAngle = (j, n = COLS) => { const u = (j / n) * PI * 2; const s = u > PI ? u - PI * 2 : u; return s - 0.56 * Math.sin(s); }; // columns bunched up at the front

function headParts(S, o, at, bone, skin) {
  const f = face(o), Y = at, HEAD = bone.skull, JAW = bone.jaw, up = (p) => [p[0], p[1] + Y, p[2]], hairC = rgb(o.hair || 0x4a3222), lip = mix(rgb(o.skin || 0xe0b090), rgb(o.fem ? 0xb04a48 : 0x9a5248), o.fem ? 0.65 : 0.45), stub = !o.fem && !o.beard ? (o.stubble ?? 0.35) : 0, old = o.old ?? 0;
  const jawW = (a, y) => smoothstep(1.75, 0.95, Math.abs(a)) * (y <= -0.059 ? 1 : y < -0.055 ? 0.5 : 0);
  S.grid('solid', ROWS.length, COLS, (i, j) => {
    const a = colAngle(j), y = ROWS[i], p = f(a, y), ax = Math.abs(p[0]), fr = Math.max(0, Math.cos(a)); let c = skin;
    c = mix(c, [c[0] * 1.02, c[1] * 0.72, c[2] * 0.68], clamp(fr * (0.5 * G(ax - 0.045, 0.018) * G(y + 0.018, 0.018) + 0.55 * G(ax, 0.014) * G(y + 0.022, 0.012)) + 0.35 * smoothstep(1.2, 1.5, Math.abs(a)) * smoothstep(2, 1.7, Math.abs(a)) * G(y, 0.03), 0, 1)); // rosy cheeks, nose and ears
    c = mix(c, [c[0] * 0.62, c[1] * 0.52, c[2] * 0.5], clamp(fr * (0.75 * G(ax - 0.031, 0.017) * G(y - 0.017, 0.012) + 0.4 * G(ax - 0.013, 0.005) * G(y + 0.033, 0.005) + 0.35 * G(ax, 0.02) * G(y + 0.074, 0.005)) + 0.28 * smoothstep(-0.085, -0.115, y), 0, 0.8)); // shading: sockets, nostrils, under the lip and chin
    if (old) c = mix(c, [c[0] * 0.75, c[1] * 0.68, c[2] * 0.66], old * fr * (0.5 * G(((ax - 0.04) - (y + 0.03) * -0.35), 0.004) * G(y + 0.04, 0.022) + 0.45 * G(y - 0.058, 0.002) + 0.45 * G(y - 0.07, 0.002)));
    c = mix(c, [c[0] * 0.6, c[1] * 0.58, c[2] * 0.6], stub * smoothstep(-0.026, -0.05, y) * smoothstep(2.0, 1.4, Math.abs(a)) * (1 - G(ax, 0.012) * G(y + 0.036, 0.01)));
    c = mix(c, lip, clamp(fr * G(p[0], 0.0215) * (G(y + 0.0495, 0.0045) + G(y + 0.063, 0.0055)) * 1.25, 0, 1)); if (Math.abs(y + 0.056) < 0.002 && ax < 0.024 && fr > 0.5) c = [0.05, 0.012, 0.012];
    if (o.paint) c = facePaint(o.paint, c, a, y, ax, fr);
    return { p: up(p), c, w: [JAW, jawW(a, y), HEAD], q: [0.56 + 0.12 * (1 - fr), 0] };
  }, { caps: 3 });
  // eyes: a white ball with coloured rings facing forward, a lid that blinks and a lower lid
  const iris = rgb(o.eyes || 0x4a6a78), white = [0.72, 0.69, 0.66];
  for (const sd of [-1, 1]) {
    const E = [EYE[0] * sd, EYE[1] + Y, EYE[2]], r = 0.0128; const RA = [0, 0.2, 0.24, 0.42, 0.5, 0.56, 0.9, 1.5]; S.grid('solid', RA.length, 14, (i, j) => { const t = RA[i], a = j / 14 * PI * 2; return { p: [E[0] + Math.sin(t) * Math.sin(a) * r, E[1] + Math.sin(t) * Math.cos(a) * r, E[2] + Math.cos(t) * r], c: t < 0.22 ? [0.004, 0.004, 0.005] : t < 0.45 ? iris : t < 0.53 ? [iris[0] * 0.3, iris[1] * 0.3, iris[2] * 0.3] : white, w: [HEAD, 1], q: [0.12, 0] }; }, { caps: 1, out: [0, 0, 1] });
    const lidC = o.paint > 2 ? [0.012, 0.011, 0.012] : o.paint === 2 ? [0.07, 0.09, 0.03] : [skin[0] * 0.78, skin[1] * 0.68, skin[2] * 0.66], cap = (lo, hi, R, b, c) => S.grid('solid', 6, 12, (i, j) => { const e = lerp(lo, hi, i / 5), a = lerp(-1.35, 1.35, j / 12), k = Math.cos(e) * R; return { p: [E[0] + Math.sin(a) * k, E[1] + Math.sin(e) * R, E[2] + Math.cos(a) * k], c: i === 0 ? [c[0] * 0.35, c[1] * 0.3, c[2] * 0.3] : c, w: [b, 1], q: [0.6, 0] }; }, { wrap: false, out: [0, 0.3, 1] });
    cap(o.fem ? 0.42 : 0.3, 1.75, 0.0141, bone.lids, lidC); cap(-0.5, -1.6, 0.0137, HEAD, lidC);
    const bl = o.fem ? 0.0022 : 0.0038, br = [[0.012, 0.0335], [0.022, 0.0385], [0.034, 0.0405], [0.045, 0.0375], [0.052, 0.032]].map(([x, y]) => { const a0 = Math.asin(clamp(x / 0.08, -1, 1)) * sd; const p = f(a0, y, 0.0012); return up([x * sd, p[1], p[2]]); }); S.tube('solid', br, [bl * 0.8, bl, bl, bl * 0.8, bl * 0.35], 6, { c: [hairC[0] * 0.75, hairC[1] * 0.75, hairC[2] * 0.75], w: [HEAD, 1], q: [0.95, 0] });
    // ear: a cupped shell
    S.grid('solid', 7, 12, (i, j) => { const k = i / 6, a = j / 12 * PI * 2, R = [0, 0.45, 0.72, 0.9, 1, 0.94, 0.5][i], z = Math.cos(a) * 0.0165 * R, y = Math.sin(a) * 0.0295 * R * (Math.sin(a) < 0 ? 0.92 : 1), out = [0.006, 0.005, 0.0055, 0.0115, 0.0105, 0.005, -0.004][i], inn = k < 0.4 ? 0.6 : 1; return { p: up([sd * ((o.wide > 1.06 ? 0.0845 : 0.08) + out - z * 0.35), y - 0.002 + z * -0.15, z - 0.008]), c: [skin[0] * inn, skin[1] * 0.86 * inn, skin[2] * 0.84 * inn], w: [HEAD, 1], q: [0.6, 0] }; }, { caps: 3, out: [sd, 0, 0] });
  }
  // hair: a second skin above the hairline
  const noise = (a, y) => Math.sin(a * 23 + y * 40) * 0.5 + Math.sin(a * 41 - y * 25) * 0.3 + Math.sin(a * 9) * 0.2, strand = (c, a, y, k = 0.22) => { const n = 1 + noise(a, y) * k; return [c[0] * n, c[1] * n, c[2] * n]; };
  if (o.hair && o.style !== 'bald') {
    const lid = o.hat || o.cap || o.toque, mo = o.style === 'mohawk' && !lid, curly = o.style === 'curly' && !lid, buzz = o.style === 'buzz' || o.style === 'mohawk', N = curly ? 64 : 40, R = curly ? 22 : 14, mullet = o.style === 'mullet', long = o.style === 'long' || mullet, tail = o.style === 'ponytail', bun = o.style === 'bun', wrapA = mullet ? 1.95 : 1.45, rec = o.style === 'thin' ? 0.03 : 0, thick = curly ? 0.03 : buzz ? 0.0022 : o.style === 'thin' ? 0.004 : o.fem ? 0.013 : 0.0095, line = (a) => { const q = Math.abs(a); return q < 0.95 ? lerp((o.fem ? 0.074 : 0.077) + rec, 0.056 + rec, (q / 0.95) ** 2) : q < 1.32 ? lerp(0.056 + rec, o.fem ? -0.03 : -0.012, (q - 0.95) / 0.37) : q < 1.72 ? lerp(o.fem ? -0.03 : -0.012, 0.024, (q - 1.32) / 0.4) : q < 2.1 ? lerp(0.024, long ? -0.1 : -0.052, (q - 1.72) / 0.38) : long ? -0.112 : -0.066; };
    S.grid('solid', R, N, (i, j) => { const u = j / N * PI * 2, a = u > PI ? u - 2 * PI : u, t = i / (R - 1), q = Math.abs(a), y = lerp(0.1198, line(a) + noise(a, 0) * 0.0035, t ** 1.05), part = o.fem ? -0.007 * G(a - 0.35, 0.09) * smoothstep(0.05, 0.3, t) : 0.007 * smoothstep(1.0, 0.3, q) * Math.sin(clamp(t * 1.25, 0, 1) * PI), e = (thick * (0.8 + 0.45 * Math.sin(t * PI)) + (buzz ? 0 : part) + noise(a, y) * (curly ? 0.005 : buzz ? 0.0003 : 0.0014) + (curly ? 0.004 * Math.sin(a * 13 + y * 90) * Math.sin(y * 130 - a * 7) : 0)) * smoothstep(1.0, q > 1.7 ? 0.9 : 0.72, t) - (t > 0.99 ? 0.002 : 0); return { p: up(f(a, y, e)), c: buzz ? mix(strand(hairC, a, y, 0.1), skin, 0.28) : strand(hairC, a, y, curly ? 0.4 : 0.22), w: [HEAD, 1], q: [0.72, 0] }; }, { caps: 1 });
    if (long) for (const inner of [0, 0.022]) S.grid('solid', 9, 22, (i, j) => { const t = i / 8, a = lerp(wrapA, PI * 2 - wrapA, j / 22), w = 0.093 + 0.012 * Math.sin(t * PI) - t * 0.012 - inner, y = lerp(0.05, -0.185 - 0.012 * noise(a * 2, 0), t); return { p: up([Math.sin(a) * w, y, Math.cos(a) * (0.1 + 0.004 * t - inner) * (1 - t * 0.18) - 0.012 * t]), c: strand(hairC, a, y, 0.3), w: [bone.neck, 0.55 * smoothstep(0.45, 1, t), HEAD], q: [0.65, 0] }; }, { wrap: false, out: [0, 0, inner ? 1 : -1] });
    if (tail) S.tube('solid', [[0, 0.05, -0.1], [0, 0.058, -0.125], [0, 0.03, -0.152], [0, -0.04, -0.158], [0, -0.11, -0.146], [0, -0.17, -0.138]].map(up), [0.014, 0.017, 0.025, 0.027, 0.021, 0.006], 12, { c: hairC, w: [HEAD, 1], q: [0.7, 0] });
    if (mo) { // a tall fin from the forehead over the top and down the back
      const n = 26, m = 10; S.grid('solid', n, m, (i, j) => { const t = i / (n - 1), back = t > 0.42, y = back ? lerp(0.1185, -0.02, ((t - 0.42) / 0.58) ** 1.6) : lerp(0.082, 0.1185, Math.sqrt(t / 0.42)), p = f(back ? PI : 0, y), l = Math.hypot(p[1] - 0.01, p[2]) || 1, ny = (p[1] - 0.01) / l, nz = p[2] / l, h = (0.06 * Math.sin(clamp(t * 1.15 + 0.12, 0, 1) * PI) ** 0.7 + 0.004) * (1 + 0.16 * Math.sin(i * 2.4)), q = j / m * PI * 2, u = 0.5 - 0.5 * Math.cos(q), side = Math.sin(q) * lerp(0.015, 0.006, u); return { p: up([side, p[1] + ny * (h * u - 0.004), p[2] + nz * (h * u - 0.004)]), c: strand(hairC, i * 0.9, u * 0.05, 0.3), w: [HEAD, 1], q: [0.7, 0] }; }, { caps: 3 });
    }
    if (bun) S.ball('solid', [0, Y + 0.07, -0.118], [0.042, 0.04, 0.036], 14, { c: (u) => strand(hairC, u[0] * 3, u[1] * 0.1, 0.35), w: [HEAD, 1], q: [0.7, 0] });
  }
  // beard and moustache move with the jaw
  if (o.beard) {
    const bc = rgb(o.beard), N = 34, R = 12, big = o.bigBeard ? 1 : 0, M = o.goatee ? 0.5 : 1.72; S.grid('solid', R, N, (i, j) => { const a = lerp(-M, M, j / N), q = Math.abs(a), t = i / (R - 1), top = q < 0.36 ? -0.071 : q < 0.95 ? lerp(-0.071, -0.03, (q - 0.36) / 0.59) : lerp(-0.03, 0.012, (q - 0.95) / 0.77), y = lerp(top, -0.1175, t), edge = q > M - 0.06 || i === 0 ? -0.003 : (0.0085 + big * 0.008) * Math.min(1, t * 4 + 0.35) * smoothstep(M + 0.04, M - (o.goatee ? 0.16 : 0.42), q) + 0.002, p = f(a, y, edge + noise(a * 1.5, y) * 0.0014); p[1] -= smoothstep(0.55, 1, t) * smoothstep(1.3, 0.2, q) * (0.018 + big * 0.045); p[2] += smoothstep(0.6, 1, t) * 0.012 * smoothstep(1, 0, q); return { p: up(p), c: strand(bc, a, y, 0.28), w: [JAW, smoothstep(1.75, 0.95, q) * smoothstep(-0.03, -0.06, y), HEAD], q: [0.95, 0] }; }, { wrap: false, out: [0, -0.3, 1] });
  }
  if (o.beard || o.stache) { const c = rgb(o.stache || o.beard), r = o.stache ? 0.0068 : 0.0052; for (const sd of [-1, 1]) S.tube('solid', [[0.001, -0.0425], [0.01, -0.042], [0.02, -0.045], [0.029, -0.052], [0.034, o.stache ? -0.066 : -0.06]].map(([x, y]) => { const p = f(Math.asin(x / 0.075) * sd, y, r * 0.35); return up([x * sd, y, p[2]]); }), [r, r * 1.1, r, r * 0.75, r * 0.3], 8, { c: strand(c, sd, 0.1, 0.1), w: [HEAD, 1], q: [0.95, 0] }); }
  if (o.curl) { const c = rgb(o.stache); for (const sd of [-1, 1]) S.tube('solid', [[0.031, -0.061], [0.041, -0.069], [0.053, -0.066], [0.058, -0.055], [0.052, -0.048]].map(([x, y], i) => up([x * sd, y, f(Math.asin(x / 0.083) * sd, y, 0.004)[2] + [0.002, 0.008, 0.013, 0.015, 0.014][i]])), [0.0055, 0.005, 0.004, 0.003, 0.0014], 8, { c, w: [HEAD, 1], q: [0.8, 0] }); } // waxed ends
  if (o.shades || o.patch) { // dark lenses, or a pirate's patch over one eye
    const mir = o.shades === 2, w = [HEAD, 1], fc = o.patch ? [0.012, 0.011, 0.012] : mir ? rgb(0xc8a040) : [0.015, 0.015, 0.017]; for (const sd of o.patch ? [1] : [-1, 1]) {
      const at = (k, a) => { const s = Math.sin(a), X = Math.cos(a) * 0.0265 * k, Y = s * (s < 0 ? 0.0225 : 0.017) * k; return up([sd * 0.0335 + X, 0.0155 + Y, 0.1035 - Math.max(0, sd * X + 0.0335) ** 2 * 5.5 + (1 - k) * 0.0035]); };
      S.grid('solid', 5, 20, (i, j) => { const k = i / 4, a = j / 20 * PI * 2, y = Math.sin(a) * k; return { p: at(k, a), c: mir ? mix([0.12, 0.3, 0.75], [0.95, 0.45, 0.1], clamp(0.5 - y * 0.6, 0, 1)) : o.patch ? fc : [0.008, 0.009, 0.012], w, q: o.patch ? [0.85, 0] : [0.06, mir ? 0.85 : 0.1] }; }, { caps: 1, out: [0, 0, 1] });
      if (!o.patch) { S.tube('solid', Array.from({ length: 21 }, (_, i) => at(1, i / 20 * PI * 2)), [0.0022], 6, { c: fc, w, q: [0.3, mir ? 0.8 : 0.1] }); S.tube('solid', [[sd * 0.0595, 0.021, 0.084], [sd * 0.08, 0.021, 0.052], [sd * 0.089, 0.018, -0.004], [sd * 0.086, 0.006, -0.02]].map(up), [0.0022], 6, { c: fc, w, q: [0.3, mir ? 0.8 : 0.1] }); }
    }
    if (o.patch) S.tube('solid', Array.from({ length: 37 }, (_, i) => { const a = i / 36 * PI * 2, h = 0.045 - 0.028 * Math.cos(a - 0.35), p = f(a, h, 0.013 + 0.004 * Math.max(0, -Math.cos(a))); return up(p); }), [0.0026], 5, { c: fc, w, q: [0.85, 0] }); else S.tube('solid', [[-0.009, 0.023, 0.1035], [0, 0.0255, 0.106], [0.009, 0.023, 0.1035]].map(up), [0.0022], 6, { c: fc, w, q: [0.3, 0.3] });
  }
  if (o.glasses) { // wire frames
    const c = rgb(0x20201f), w = [HEAD, 1], q = [0.3, 0.6]; for (const sd of [-1, 1]) { S.tube('solid', Array.from({ length: 19 }, (_, i) => { const a = i / 18 * PI * 2; return up([sd * 0.0325 + Math.cos(a) * 0.0215, 0.015 + Math.sin(a) * 0.0165 * (Math.sin(a) < 0 ? 1.05 : 0.9), 0.0995 - Math.abs(Math.cos(a) * 0.0215 + sd * sd * 0.0325 * 0.4) * 0.14]); }), [0.0015], 5, { c, w, q }); S.tube('solid', [[sd * 0.054, 0.02, 0.092], [sd * 0.078, 0.02, 0.06], [sd * 0.086, 0.017, -0.004], [sd * 0.084, 0.006, -0.018]].map(up), [0.0014], 5, { c, w, q }); } S.tube('solid', [[-0.012, 0.018, 0.0985], [0, 0.0215, 0.102], [0.012, 0.018, 0.0985]].map(up), [0.0015], 5, { c, w, q });
  }
  if (o.cap) { // trucker cap: panelled crown, curved peak, badge
    const c = rgb(o.cap), w = [HEAD, 1], q = [0.85, 0]; S.loft('solid', 0, [[0.03, 0.09, 0.108, -0.002], [0.036, 0.0955, 0.1135, -0.002], [0.06, 0.0965, 0.114, 0], [0.09, 0.092, 0.109, 0.001], [0.115, 0.076, 0.091, 0.001], [0.132, 0.05, 0.061, 0], [0.14, 0.02, 0.025, 0], [0.141, 0.0005, 0.0005, 0]].map(([y, ...r]) => [y + Y, ...r]), 32, { c: (p, a, i) => { const s = Math.abs(((a / (PI / 3)) % 1) - 0.5) > 0.47 ? 0.72 : 1, k = i < 2 ? 0.8 : s; return [c[0] * k, c[1] * k, c[2] * k]; }, w, q });
    for (const top of [1, 0]) S.grid('solid', 7, 18, (i, j) => { const u = j / 9 - 1, v = i / 6, a = u * 1.08, b = [Math.sin(a) * 0.0945, 0, Math.cos(a) * 0.112], len = 0.078 * Math.sqrt(Math.max(0, 1 - u ** 4 * 0.9)); return { p: up([b[0] * (1 + v * 0.04), 0.042 - 0.021 * u * u * (0.4 + v * 0.6) - v * 0.016 + (top ? 0.0028 : 0), b[2] + v * len]), c: [c[0] * (top ? 1 : 0.55), c[1] * (top ? 1 : 0.55), c[2] * (top ? 1 : 0.55)], w, q }; }, { wrap: false, out: [0, top ? 1 : -1, 0] });
    S.ball('solid', [0, Y + 0.141, 0], [0.008, 0.004, 0.008], 8, { c, w, q }); if (o.capLogo) { const l = rgb(o.capLogo); S.grid('solid', 5, 8, (i, j) => { const a = lerp(-0.36, 0.36, j / 8), y = lerp(0.062, 0.1, i / 4), k = y > 0.09 ? lerp(1, 0.94, (y - 0.09) / 0.012) : 1; return { p: up([Math.sin(a) * 0.0985 * k, y, Math.cos(a) * 0.116 * k + 0.001]), c: Math.abs(j - 4) === 4 || i === 0 || i === 4 ? [l[0] * 0.45, l[1] * 0.45, l[2] * 0.45] : l, w, q: [0.7, 0] }; }, { wrap: false, out: [0, 0, 1] }); }
  }
  if (o.toque) { // knitted hat with a rolled cuff; `flaps` = fur trapper hat
    const c = rgb(o.toque), w = [HEAD, 1], q = [0.97, 0], ff = o.flaps ? 0.012 : 0, rib = (y, a, i) => Math.sin(a * (o.flaps ? 17 : 26)) * (i > 0 && i < 12 ? 0.0011 + ff * 0.12 : 0); S.loft('solid', 0, [[0.02, 0.088, 0.106, -0.002, 2, 0.6], [0.022, 0.098 + ff, 0.116 + ff, -0.002], [0.04, 0.1015 + ff, 0.1195 + ff, -0.001], [0.058, 0.0995 + ff, 0.1175 + ff, 0], [0.063, 0.094, 0.112, 0, 2, 0.65], [0.085, 0.0945, 0.112, 0], [0.11, 0.084, 0.1, -0.002], [0.13, 0.066, 0.08, -0.004], [0.145, 0.043, 0.053, -0.006], [0.153, 0.018, 0.022, -0.008], [0.154, 0.0005, 0.0005, -0.008]].map(([y, ...r]) => [y + Y, ...r]), 52, { c, w, q, fold: rib, caps: 2 });
    if (o.flaps) for (const sd of [-1, 1]) S.ball('solid', [sd * 0.092, Y - 0.035, -0.006], [0.018, 0.07, 0.042], 12, { c: mix(c, [0.4, 0.32, 0.24], 0.45), w, q });
  }
  if (o.hat) { // western hat: brim rolled up at the sides, creased crown, band
    const c = rgb(o.hat), b = rgb(o.hatBand || 0x3a2a1a), w = [HEAD, 1], q = [0.8, 0]; for (const top of [1, 0]) S.grid('solid', 7, 36, (i, j) => { const a = j / 36 * PI * 2, t = i / 6, s = Math.sin(a), R = lerp(0.09, 0.2, t); return { p: up([s * R * (1 - 0.08 * t), 0.052 + 0.055 * t * t * s * s - 0.014 * t * Math.cos(a) ** 2 + (top ? 0.004 : 0), Math.cos(a) * R * 1.12]), c: [c[0] * (top ? 1 - 0.12 * (1 - t) : 0.6), c[1] * (top ? 1 - 0.12 * (1 - t) : 0.6), c[2] * (top ? 1 - 0.12 * (1 - t) : 0.6)], w, q }; }, { out: [0, top ? 1 : -1, 0] });
    const pinch = (a) => 1 - 0.13 * Math.exp(-((Math.abs(a > PI ? a - 2 * PI : a) - 0.62) ** 2) / 0.09); S.loft('solid', 0, [[0.045, 0.094, 0.112], [0.056, 0.0945, 0.1125], [0.08, 0.0935, 0.111], [0.081, 0.0915, 0.109], [0.13, 0.086, 0.104], [0.165, 0.078, 0.098], [0.176, 0.066, 0.086], [0.168, 0.03, 0.06], [0.158, 0.0005, 0.02]].map(([y, ...r]) => [y + Y, ...r]), 32, { c: (p, a, i) => (i > 0 && i < 3 ? b : i > 6 ? [c[0] * 0.75, c[1] * 0.75, c[2] * 0.75] : c), w, q, fold: (y, a, i) => (i > 3 && i < 7 ? (pinch(a) - 1) * 0.09 * (i - 3) / 3 : 0) });
  }
}

function facePaint(k, c, a, y, ax, fr) { // 1 stripes under the eyes, 2 camo, 3 a skull, 4 a bandit's mask
  const front = Math.abs(a) < 1.45, dark = [0.012, 0.011, 0.012]; if (!front) return k === 2 && Math.abs(a) < 1.75 ? mix(c, [0.09, 0.11, 0.04], 0.5) : c;
  if (k === 1) return Math.abs(y + 0.0115) < 0.0075 && ax > 0.017 && ax < 0.058 && fr > 0.4 ? dark : c;
  if (k === 2) { const n = Math.sin(a * 5.1 + y * 62) + Math.sin(a * 3.3 - y * 88 + 1.7); return mix(c, n > 0.55 ? [0.02, 0.022, 0.014] : n > -0.35 ? [0.09, 0.13, 0.04] : [0.24, 0.17, 0.08], 0.92); }
  if (k === 4) return y < 0.034 && y > -0.004 - 0.1 * Math.max(0, ax - 0.02) ? dark : c;
  const eye = Math.hypot((ax - 0.032) / 0.021, (y - 0.0165) / 0.019) < 1, nose = ax < 0.013 && y < -0.004 && y > -0.031, cheek = ax > 0.052 && y < -0.014 && y > -0.075, teeth = Math.abs(y + 0.056) < 0.011 && ax < 0.045; return eye || nose || cheek ? dark : teeth && (Math.abs(y + 0.056) < 0.0035 || Math.abs(Math.sin(ax * 420)) < 0.3) ? [0.05, 0.045, 0.045] : [0.78, 0.76, 0.7];
}
// ---------------------------------------------------------------- body
const cache = new Map();
function model(o, bone) {
  const uvK = o.shirtTex === 'camo' || o.pantsTex === 'camo' ? 0.5 : 1, S = new Skin(), wide = o.wide || 1, belly = o.belly || 1, F = o.fem ? 1 : 0, skin = rgb(o.skin || 0xe0b090), shirt = rgb(o.shirt || 0x3a5a7a), pants = rgb(o.pants || 0x2f3f5a), boots = rgb(o.boots || 0x3a2a1a), k = (c, n) => [c[0] * n, c[1] * n, c[2] * n], one = [1, 1, 1];
  const top = o.shirtTex ? 'shirt' : 'solid', low = o.pantsTex ? 'pants' : 'solid', sc = o.shirtTex ? one : shirt, pc = o.pantsTex ? one : pants, around = (r, n) => (p, u) => [u * 2 * PI * r * n * uvK, p[1] * n * uvK], Cq = [0.92, 0], sw = (F ? 0.9 : 1) * wide, hw = (F ? 1.05 : 1) * wide;
  const wr = (f, d) => (y, a) => (Math.sin(y * f + Math.sin(a * 2 + y * 9) * 1.8) + 0.5 * Math.sin(y * f * 1.7 - a * 3)) * d; // cloth creases
  // trousers
  const band = (y) => [bone.hips, 1]; S.loft(low, 0, [[0.838, 0.01, 0.02, 0, 2, 0.85], [0.848, 0.05 * hw, 0.06, -0.006, 2, 0.88], [0.875, 0.115 * hw, 0.095, -0.01, 2.1, 0.94], [0.92, 0.156 * hw, 0.124 * (belly * 0.3 + 0.7), -0.008, 2.3], [1.0, 0.152 * hw, 0.119 * (belly * 0.6 + 0.4), -0.002, 2.3], [1.05, 0.14 * wide, 0.11 * belly, 0.002, 2.2, 0.8]], 28, { c: pc, w: band, q: Cq, uv: around(0.15, 4.6) });
  for (const sd of [-1, 1]) {
    const L = bone.legs[sd < 0 ? 0 : 1], x = sd * 0.095 * hw, wide1 = 1 + (wide - 1) * 1.2; const legW = (p) => { const t = smoothstep(0.555, 0.43, p[1]); return [L.knee, t, L.hip]; };
    S.loft(low, x, [[0.965, 0.035, 0.05, -0.006, 2, 0.8], [0.945, 0.072, 0.088, -0.006, 2.1, 0.85], [0.9, 0.0865 * wide1, 0.1, -0.006, 2.2], [0.83, 0.085 * wide1, 0.097, -0.003, 2.2, 0.96], [0.74, 0.0785 * wide1, 0.089, 0.002], [0.65, 0.0715, 0.081, 0.005], [0.58, 0.0655, 0.0735, 0.006], [0.535, 0.063, 0.0715, 0.007, 2, 0.94], [0.49, 0.0615, 0.071, 0.007, 2, 1.04], [0.445, 0.0605, 0.0675, 0.003, 2, 0.92], [0.39, 0.0605, 0.069, -0.005], [0.32, 0.0595, 0.069, -0.008], [0.24, 0.0565, 0.063, -0.005], [0.175, 0.0565, 0.062, -0.001, 2, 0.94], [0.125, 0.061, 0.068, 0.003, 2, 0.9], [0.098, 0.063, 0.071, 0.005, 2, 0.8], [0.097, 0.05, 0.056, 0.004, 2, 0.35]], 18, { c: pc, w: legW, q: Cq, uv: around(0.075, 4.6), caps: 1, fold: (y, a) => { const f = wr(64, 1)(y, a); return f * (0.0009 + 0.0024 * G(y - 0.49, 0.06) + 0.0032 * G(y - 0.13, 0.055) + 0.002 * G(y - 0.88, 0.05)); } });
    // boots: shaft, foot with a rounded toe, welt, sole and laces
    const fw = [L.foot, 1]; S.loft('solid', x, [[0.17, 0.034, 0.038, -0.002, 2, 0.6], [0.165, 0.042, 0.046, -0.002, 2, 0.85], [0.125, 0.045, 0.051, 0.001], [0.1, 0.049, 0.068, 0.008, 2.1], [0.08, 0.0485, 0.09, 0.026, 2.1], [0.064, 0.0485, 0.11, 0.044, 2.2], [0.046, 0.05, 0.1235, 0.054, 2.3], [0.03, 0.0515, 0.128, 0.057, 2.4, 0.92], [0.022, 0.052, 0.129, 0.057, 2.4, 0.8]], 22, { c: (p) => k(boots, p[2] > 0.115 ? 1.18 : 1), w: fw, q: [0.62, 0.02], caps: 0 });
    S.loft('solid', x, [[0.026, 0.05, 0.127, 0.057, 2.4], [0.0255, 0.0565, 0.1345, 0.057, 2.4], [0.012, 0.0565, 0.1345, 0.057, 2.4], [0.001, 0.055, 0.132, 0.057, 2.4, 0.8], [0.0, 0.001, 0.001, 0.057, 2, 0.8]], 22, { c: (p) => (p[1] > 0.024 ? rgb(0x8a6a42) : rgb(0x1a1613)), w: fw, q: [0.95, 0], caps: 2 }); for (let i = 0; i < 3; i++) { const y = 0.092 + i * 0.022, z = [0.088, 0.066, 0.055, 0.0505][i]; S.tube('solid', [[x - 0.02, y, z - 0.008], [x, y + 0.004, z + 0.004], [x + 0.02, y, z - 0.008]], [0.0028], 5, { c: rgb(0xb8a27a), w: fw, q: [0.9, 0] }); }
  }
  // jacket or shirt: hem, waist, chest, sloping shoulders
  const bf = (y) => 1 + (belly - 1) * G(y - 1.1, 0.14), chest = (y) => F * 0.026 * G(y - 1.335, 0.055), T = [[0.952, 0.172, 0.126], [0.99, 0.174, 0.127], [1.05, 0.163, 0.122], [1.11, 0.157, 0.119], [1.18, 0.16, 0.121], [1.25, 0.171, 0.127], [1.32, 0.184, 0.132], [1.385, 0.189, 0.13], [1.43, 0.188, 0.122], [1.47, 0.178, 0.107], [1.5, 0.148, 0.094], [1.525, 0.108, 0.082], [1.55, 0.07, 0.07]];
  const ring = ([y, rx, rz], grow = 0) => { const g = bf(y), w = y < 1.2 ? (F ? lerp(1.05, 0.94, smoothstep(0.96, 1.1, y)) : 1) * wide : lerp(F ? 0.94 * wide : wide, sw, smoothstep(1.2, 1.4, y)); const R = rz * g + chest(y) * 0.5; return [y, rx * w * (1 + (g - 1) * 0.35) + grow, R + grow, 0.002 + (g - 1) * rz * 0.45 + chest(y) * 0.5, 2.35]; };
  const torsoW = (p) => [bone.torso, smoothstep(0.94, 1.09, p[1]) * 0.75 + 0.25 * smoothstep(1.0, 1.15, p[1]), bone.hips], fold = (y, a) => (1 - 0.95 * Math.exp(-(Math.min(a, 2 * PI - a) ** 2) / 0.16)) * wr(46, 1)(y, a) * (0.0008 + 0.0022 * G(y - 1.08, 0.07) + 0.0018 * G(y - 1.4, 0.05) * Math.abs(Math.sin(a)));
  const under = (p, a) => k(sc, 1 - 0.28 * G(Math.abs(Math.sin(a)) - 1, 0.25) * smoothstep(1.46, 1.36, p[1]) * smoothstep(1.05, 1.3, p[1])); // darker under the arms
  S.loft(top, 0, [[0.975, 0.13, 0.095, 0, 2.3, 0.3], [0.953, 0.166 * wide, 0.12 * bf(0.95), 0.002, 2.35, 0.55], ...T.map((r) => ring(r))], 34, { c: under, w: torsoW, q: Cq, uv: around(0.16, 4.6), fold, caps: 2 });
  const surf = (y, x, grow = 0) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < y) i++; const t = clamp((y - T[i][0]) / (T[i + 1][0] - T[i][0]), 0, 1), [, rx, rz, zc] = ring([y, lerp(T[i][1], T[i + 1][1], t), lerp(T[i][2], T[i + 1][2], t)], grow); return zc + rz * Math.max(0, 1 - Math.abs(x / rx) ** 2.35) ** (1 / 2.35); };
  const patch = (y0, y1, x0, x1, up, c, set = 'solid', q = Cq, m = 6, n = 4) => S.grid(set, m, n, (i, j) => { const y = lerp(y0, y1, i / (m - 1)), x = lerp(x0, x1, j / n), e = i === 0 || i === m - 1 || j === 0 || j === n; return { p: [x, y, surf(y, x, up) - (e ? 0.004 : 0)], c: e ? k(c, 0.6) : c, w: torsoW([0, y]), q }; }, { wrap: false, out: [0, 0, 1], uv: around(0.16, 4.6) });
  const dk = k(shirt, 0.62), v = o.vest ? rgb(o.vest) : null;
  if (!v) { patch(0.96, 1.5, -0.014, 0.014, F ? 0.011 : 0.006, dk, 'solid', Cq, 12, 2); for (let i = 0; i < 6; i++) { const y = 1.02 + i * 0.085; S.ball('solid', [0, y, surf(y, 0, F ? 0.0125 : 0.0075)], [0.0062, 0.0062, 0.003], 8, { c: rgb(0xd8d0bc, 0.8), w: torsoW([0, y]), q: [0.35, 0.1] }); } for (const s of [-1, 1]) { const x = s * 0.083 * sw, h = 0.036; patch(1.3, 1.385, x - h, x + h, 0.006, k(sc, 0.92), top); patch(1.37, 1.4, x - h - 0.002, x + h + 0.002, 0.009, k(sc, 1.05), top, Cq, 4); } }
  else { // quilted vest over the shirt
    const VT = []; for (let i = 0; i <= 30; i++) { const y = lerp(0.985, 1.512, i / 30); let q = 0; while (q < T.length - 2 && T[q + 1][0] < y) q++; const t = (y - T[q][0]) / (T[q + 1][0] - T[q][0]), r = ring([y, lerp(T[q][1], T[q + 1][1], t), lerp(T[q][2], T[q + 1][2], t)], 0.008 + 0.005 * Math.abs(Math.sin(i / 30 * PI * 6.5))); r[5] = 0.72 + 0.34 * Math.abs(Math.sin(i / 30 * PI * 6.5)); VT.push(r); }
    S.loft('solid', 0, [[0.99, 0.16, 0.115, 0, 2.35, 0.3], ...VT, [1.516, 0.1 * sw, 0.07, 0, 2.3, 0.4]], 34, { c: v, w: torsoW, q: [0.55, 0], caps: 0 }); patch(0.99, 1.5, -0.008, 0.008, 0.0165, rgb(0x9a9a94), 'solid', [0.35, 0.7], 14, 2); for (const s of [-1, 1]) patch(1.06, 1.15, s * 0.1 * sw - 0.03, s * 0.1 * sw + 0.03, 0.017, k(v, 0.7), 'solid', [0.6, 0], 6, 3);
  }
  // belt: over the shirt, with loops. The buckle itself is hung on in buildHuman
  const BY = 0.992, BG = v ? 0.019 : 0.0085; if (o.belt !== undefined) {
    const bc = rgb(o.belt), at = (y, g, sh = 1) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < y) i++; const t = clamp((y - T[i][0]) / (T[i + 1][0] - T[i][0]), 0, 1), r = ring([y, lerp(T[i][1], T[i + 1][1], t), lerp(T[i][2], T[i + 1][2], t)], g); r[5] = sh; return r; };
    S.loft('solid', 0, [at(BY - 0.021, -0.004, 0.5), at(BY - 0.021, BG, 0.75), at(BY - 0.017, BG + 0.0015, 0.8), at(BY - 0.015, BG + 0.0012, 1.1), at(BY + 0.015, BG + 0.0012, 1.1), at(BY + 0.017, BG + 0.0015, 0.8), at(BY + 0.021, BG, 0.75), at(BY + 0.021, -0.004, 0.5)], 40, { c: bc, w: torsoW, q: [0.42, 0], caps: 0 });
  }
  const cc = v ? k(v, 0.85) : dk; S.loft('solid', 0, [[1.497, 0.092, 0.086, -0.002], [1.52, 0.084, 0.081, -0.004], [1.562, 0.0735, 0.0745, -0.009], [1.57, 0.0685, 0.0695, -0.009], [1.562, 0.062, 0.063, -0.009, 2, 0.55], [1.51, 0.055, 0.056, -0.004, 2, 0.35]].map((r) => [r[0], r[1] * (0.5 + 0.5 * wide), ...r.slice(2)]), 24, { c: cc, w: [bone.torso, 1], q: Cq, caps: 0, fold: (y, a, i) => (i > 0 && i < 5 ? -0.009 * Math.exp(-(Math.min(a, 2 * PI - a) ** 2) / 0.05) : 0) }); // collar, open a little at the throat
  // neck
  const nk = F ? 0.86 : 0.6 + 0.4 * wide; S.loft('solid', 0, [[1.49, 0.062 * nk, 0.06, -0.004, 2, 0.6], [1.545, 0.0545 * nk, 0.0565, -0.01, 2, 0.75], [1.59, 0.0525 * nk, 0.056, -0.014, 2, 0.8], [1.63, 0.053 * nk, 0.058, -0.016, 2, 0.7], [1.67, 0.052 * nk, 0.055, -0.018, 2, 0.6]], 18, { c: skin, w: (p) => [bone.neck, smoothstep(1.5, 1.58, p[1]), bone.torso], q: [0.6, 0], caps: 0 });
  // arms and hands
  for (const sd of [-1, 1]) {
    const A = bone.arms[sd < 0 ? 0 : 1], x = sd * 0.191 * sw, big = 1 + (wide - 1) * 1.3 - F * 0.1, armW = (p) => (p[1] > 1.42 ? [A.sh, 1 - 0.4 * smoothstep(1.43, 1.51, p[1]), bone.torso] : [A.el, smoothstep(1.245, 1.13, p[1]), A.sh]);
    S.loft(top, x, [[1.503, 0.002, 0.004, 0], [1.5, 0.022, 0.03, 0], [1.488, 0.041, 0.05, 0], [1.462, 0.057 * big, 0.064, 0], [1.43, 0.0635 * big, 0.069, 0], [1.38, 0.061 * big, 0.066, 0], [1.31, 0.056 * big, 0.06, 0], [1.24, 0.0525 * big, 0.056, 0], [1.19, 0.051 * big, 0.055, -0.001, 2, 0.92], [1.14, 0.05 * big, 0.053, 0, 2, 1.04], [1.07, 0.0475 * big, 0.05, 0.002], [1.0, 0.043, 0.0455, 0.003], [0.962, 0.041, 0.0435, 0.003, 2, 0.85]], 16, { c: sc, w: armW, q: Cq, uv: around(0.06, 4.6), caps: 1, fold: (y, a) => wr(70, 1)(y, a) * (0.0008 + 0.0026 * G(y - 1.18, 0.06) + 0.0022 * G(y - 0.99, 0.04) + 0.0018 * G(y - 1.43, 0.04)) });
    S.loft('solid', x, [[0.972, 0.0425, 0.0455, 0.003], [0.966, 0.0455, 0.048, 0.003], [0.932, 0.044, 0.0465, 0.003], [0.928, 0.041, 0.0435, 0.003, 2, 0.7], [0.94, 0.03, 0.033, 0.003, 2, 0.3]], 16, { c: dk, w: [A.el, 1], q: Cq, caps: 0 }); // cuff
    const hc = o.gloves ? rgb(o.gloves) : skin, hq = [o.gloves ? 0.85 : 0.6, 0], hb = [A.hand, 1], red = [hc[0] * 0.98, hc[1] * 0.84, hc[2] * 0.82]; S.loft('solid', x, [[0.95, 0.019, 0.025, 0.003, 2, 0.8], [0.915, 0.0185, 0.027, 0.004], [0.885, 0.0185, 0.036, 0.006, 2.3], [0.855, 0.0185, 0.0415, 0.006, 2.4], [0.835, 0.0165, 0.041, 0.005, 2.4], [0.822, 0.011, 0.036, 0.005, 2.3]], 14, { c: hc, w: (p) => [A.hand, smoothstep(0.94, 0.9, p[1]), A.el], q: hq });
    for (let i = 0; i < 4; i++) { const z = 0.034 - i * 0.0193, l = [0.9, 1.02, 0.96, 0.78][i], r = [0.0088, 0.0092, 0.0088, 0.0078][i] * (o.gloves ? 1.2 : 1), b = -sd; S.tube('solid', [[x, 0.837, z], [x + b * 0.004, 0.815, z], [x + b * 0.011, 0.815 - 0.026 * l, z * 0.98], [x + b * 0.022, 0.815 - 0.046 * l, z * 0.95], [x + b * 0.034, 0.815 - 0.058 * l, z * 0.92]], [r * 1.05, r, r * 0.95, r * 0.88, r * 0.7], 7, { c: red, w: hb, q: hq }); }
    S.tube('solid', [[x - sd * 0.004, 0.9, 0.026], [x - sd * 0.012, 0.878, 0.046], [x - sd * 0.018, 0.853, 0.056], [x - sd * 0.024, 0.83, 0.058]], [0.013, 0.0125, 0.0105, 0.008].map((r) => r * (o.gloves ? 1.15 : 1)), 8, { c: red, w: hb, q: hq });
  }
  if (!o.noHead) headParts(S, o, 1.71, bone, skin);
  const g = {}; for (const q of S.sets.keys()) g[q] = S.geometry(q, o.scale || 1); return { g, beltY: BY, beltZ: surf(BY, 0, BG + 0.001), tagZ: surf(1.42, 0.085 * sw, v ? 0.0175 : 0.01) };
}

export const forgetHuman = (o) => cache.delete(JSON.stringify(o)); // a look that was only tried on
export function buildHuman(o) {
  const s = o.scale || 1, wide = o.wide || 1, sw = (o.fem ? 0.9 : 1) * wide, hw = (o.fem ? 1.05 : 1) * wide, root = new THREE.Group(), parts = [], J = (p, x, y, z = 0) => { const g = new THREE.Group(); g.position.set(x * s, y * s, z * s); p.add(g); parts.push(g); g.bi = parts.length - 1; return g; };
  const hips = J(root, 0, HIP), torso = J(hips, 0, 0), neck = J(torso, 0, 0.585), head = J(neck, 0, 0.175), skull = J(head, 0, 0), jaw = J(skull, 0, -0.03, 0.005), lids = J(skull, 0, EYE[1], EYE[2]);
  const legs = [-1, 1].map((sd) => { const hip = J(hips, sd * 0.095 * hw, 0), knee = J(hip, 0, -THIGH), foot = J(knee, 0, -SHIN); return { hip, knee, foot, sd }; });
  const arms = [-1, 1].map((sd) => { const sh = J(torso, sd * 0.191 * sw, SHY - HIP), el = J(sh, 0, -UPPER), hand = J(el, 0, -FORE); return { sh, el, hand, sd }; });
  const bone = { hips: hips.bi, torso: torso.bi, neck: neck.bi, head: head.bi, skull: skull.bi, jaw: jaw.bi, lids: lids.bi, legs: legs.map((l) => ({ hip: l.hip.bi, knee: l.knee.bi, foot: l.foot.bi })), arms: arms.map((a) => ({ sh: a.sh.bi, el: a.el.bi, hand: a.hand.bi })) };
  const key = JSON.stringify(o); let M = cache.get(key); if (!M) cache.set(key, (M = model(o, bone)));
  root.updateMatrixWorld(true); const sk = new PartSkeleton(parts, parts.map((p) => p.matrixWorld.clone().invert()), root), I = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(0, 0.95 * s, 0), 1.7 * s);
  for (const [k, g] of Object.entries(M.g)) {
    const mat = k === 'solid' ? solid : k === 'shirt' ? (o.shirtTex === 'plaid' ? cloth(`plaid${o.shirt}|${o.shirt2}`, () => Tex.plaid(o.shirt, o.shirt2 || 0x1d1d1d)) : cloth('camo' + o.shirt, () => Tex.camo(o.shirt))) : cloth('camo' + o.pants, () => Tex.camo(o.pants));
    const m = new THREE.SkinnedMesh(g, mat); m.bindMode = THREE.DetachedBindMode; m.bind(sk, I); m.boundingSphere = ball; m.boundingBox = new THREE.Box3(); m.raycast = () => {}; m.name = 'person'; m.userData.shared = true; root.add(m);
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
  h.blink -= dt; if (h.blink < 0) h.blink = rand(1.8, 5.5); D(h.lids.rotation, 'x', h.blink < 0.13 ? 0.95 : 0, 45); D(h.jaw.rotation, 'x', talk ? 0.03 + 0.2 * Math.abs(Math.sin(t * 9.5) * Math.sin(t * 3.3 + 0.7)) : 0, 26);
}

// two-bone arm: elbow towards `pole`
const _t = new THREE.Vector3(), _n = new THREE.Vector3(), _x = new THREE.Vector3(), _l = new THREE.Vector3(), _nl = new THREE.Vector3(), _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), X1 = new THREE.Vector3(1, 0, 0);
export function reachTo(root, arm, p, pole, k = 1) {
  const s = root.userData.h.s, a = UPPER * s, b = (FORE + 0.075) * s; _t.copy(p).sub(arm.sh.position); const d = clamp(_t.length(), 0.12 * s, (a + b) * 0.995); _t.normalize(); const f = Math.acos(clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1)); // bend of the elbow
  _l.set(0, -a - b * Math.cos(f), b * Math.sin(f)).normalize(); _nl.crossVectors(X1, _l); _n.copy(pole).addScaledVector(_t, -pole.dot(_t)).normalize(); _x.crossVectors(_t, _n); _m1.makeBasis(_x, _t, _n); _m2.makeBasis(X1, _l, _nl).transpose(); _q.setFromRotationMatrix(_m1.multiply(_m2)); arm.sh.quaternion.slerp(_q, k); arm.el.rotation.x = lerp(arm.el.rotation.x, -f, k);
}
