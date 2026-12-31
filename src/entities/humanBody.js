// Real bodies for the people. tools/people/make.py fits public-domain (CC0) MakeHuman shapes to this game's skeleton and saves them in
// assets/models/people.bin: the skin that shows, a shirt, trousers and a vest, each as one man, one woman and what changes for thinner,
// heavier, stronger and older people and for different faces. This file reads them, mixes one person together and measures the result,
// so hair, hats, beards, belts and buttons (built in human.js) sit on whatever shape comes out.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/utils.js';

let head = null, bytes = null, base = 0, wait = null; const parts = new Map();
export function loadPeople() {
  return wait ||= (async () => {
    for (let go = 0; ; go++) try {
      const r = await fetch(new URL('../../assets/models/people.bin', import.meta.url)); if (!r.ok) throw new Error('people.bin ' + r.status);
      bytes = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); const n = new DataView(bytes.buffer).getUint32(0, true);
      head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + n))); base = 4 + n; return;
    } catch (e) { if (go > 3) { wait = null; throw e; } await new Promise((r) => setTimeout(r, 400 * 2 ** go)); }
  })();
}
export const FACES = ['plain', 'square', 'round', 'long', 'sharp', 'rugged', 'soft', 'african', 'asian'];

// numbers are steps from the one before, column by column, low bytes then high bytes
function steps(at, n, k, scale) { const o = new Float32Array(n * k), a = base + at, N = n * k; let i = 0; for (let c = 0; c < k; c++) { let v = 0; for (let r = 0; r < n; r++, i++) { const z = bytes[a + i] | (bytes[a + N + i] << 8); v += (z & 1) ? -((z + 1) >> 1) : z >> 1; o[r * k + c] = v * scale; } } return o; }
function rawBytes(at, n, k) { const o = new Uint8Array(n * k), a = base + at; for (let c = 0; c < k; c++) for (let r = 0; r < n; r++) o[r * k + c] = bytes[a + c * n + r]; return o; }
function part(g) {
  let p = parts.get(g); if (p) return p; const e = head.parts[g], n = e.n; p = { n, idx: steps(e.idx, e.t, 3, 1), weld: steps(e.weld, n, 1, 1), uv: steps(e.uv, n, 2, 1 / 16383), si: rawBytes(e.si, n, 4), sw: rawBytes(e.sw, n, 4), aux: rawBytes(e.aux, n, 6), tile: e.tile ? steps(e.tile, n, 2, 1 / 4000) : null, pos: new Map(), e };
  p.nw = 0; for (const w of p.weld) p.nw = Math.max(p.nw, w + 1); parts.set(g, p); return p;
}
const shape = (p, k) => { let a = p.pos.get(k); if (!a && p.e.pos[k] !== undefined) p.pos.set(k, (a = steps(p.e.pos[k], p.n, 3, 1 / 15000))); return a; };
const G = (x, w) => Math.exp(-(x * x) / (w * w));

// which mix of shapes a look is made of
function recipe(o) {
  const s = o.fem ? 'f' : 'm', wide = o.wide || 1, belly = o.belly || 1, m = [], heavy = clamp((belly - 1) * 1.7 + Math.max(0, wide - 1.08) * 2.2, 0, 1.7), strong = clamp((wide - 1) * 9, 0, 1.1) * clamp(1.4 - belly, 0.25, 0.4) / 0.4, thin = clamp((1 - wide) * 12, 0, 1.2);
  if (heavy > 0.01) m.push([s + 'heavy', heavy]); if (strong > 0.01) m.push([s + 'strong', strong]); if (thin > 0.01) m.push([s + 'thin', thin]); if (o.old) m.push([s + 'old', clamp(o.old, 0, 1.1)]);
  const f = typeof o.face === 'number' ? FACES[o.face] : o.face; if (f && f !== 'plain') m.push(['face_' + f, o.fem ? 0.62 : 0.95]); if (o.face2) m.push(['face_' + FACES[o.face2], 0.5]); return { s, m };
}
// one piece of one person: positions, normals and the numbers that go with each point
export function piece(g, o) {
  const p = part(g), { s, m } = recipe(o), n = p.n, P = Float32Array.from(shape(p, s)), wide = o.wide || 1, belly = o.belly || 1, k = o.fem ? 0.9 : 1, hk = o.fem ? 1.05 : 1, big = 1 + (wide - 1) * 0.5, tum = Math.max(0, belly - 1);
  for (const [key, w] of m) { const d = shape(p, key); if (d) for (let i = 0; i < P.length; i++) P[i] += d[i] * w; }
  for (let i = 0; i < n; i++) { // broader people: the trunk widens, the arms and legs move out with it and thicken
    let arm = 0, leg = 0, top = 0; for (let j = 0; j < 4; j++) { const b = p.si[i * 4 + j], w = p.sw[i * 4 + j] / 127; if (b > 11) arm += w; else if (b > 5) leg += w; else if (b > 1) top += w; }
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], sd = Math.sign(x), body = Math.max(0, 1 - arm - leg - top), ax = sd * 0.191 * k, lx = sd * 0.095 * hk; if (wide !== 1) P[i * 3] = body * x * wide + arm * (ax * wide + (x - ax) * big) + leg * (lx * wide + (x - lx) * (1 + (wide - 1) * 0.8)) + top * x * (1 + (wide - 1) * 0.2);
    if (tum && y > 0.8 && body > 0.02) { const b = tum * G(y - 1.09, 0.17) * body; P[i * 3 + 2] += b * 0.17 * smoothstep(-0.05, 0.13, z); P[i * 3] *= 1 + b * 0.22; }
  }
  const N = normalsOf(p, P); return { ...p, P, N, bind: shape(p, s) };
}
function normalsOf(p, P) {
  const { idx, weld, n } = p, A = new Float32Array(p.nw * 3), N = new Float32Array(n * 3); for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const e of [idx[t], idx[t + 1], idx[t + 2]]) { const w = weld[e] * 3; A[w] += x; A[w + 1] += y; A[w + 2] += z; } }
  for (let i = 0; i < n; i++) { const w = weld[i] * 3, l = Math.hypot(A[w], A[w + 1], A[w + 2]) || 1; N[i * 3] = A[w] / l; N[i * 3 + 1] = A[w + 1] / l; N[i * 3 + 2] = A[w + 2] / l; } return N;
}
export function landmarks(o) { const { s, m } = recipe(o), eye = [...head.eyes[s]], mouth = [...head.mouth[s]]; for (const [k, w] of m) { const b = k.startsWith('face') ? 'm' : s; if (head.eyes[k]) for (let i = 0; i < 4; i++) { eye[i] += (head.eyes[k][i] - head.eyes[b][i]) * w; if (i < 3) mouth[i] += (head.mouth[k][i] - head.mouth[b][i]) * w; } } eye[0] *= 1 + ((o.wide || 1) - 1) * 0.2; return { eye, mouth }; }

// how far out the surface is in every direction from a point: `use(i)` says which corners count
export class Around {
  constructor(q, [cx, cy, cz], use, NA = 72, NB = 48) {
    this.c = [cx, cy, cz]; this.NA = NA; this.NB = NB; const R = (this.R = new Float32Array(NA * (NB + 1))), { P, idx } = q, two = Math.PI * 2;
    for (let t = 0; t < idx.length; t += 3) {
      const v = [idx[t], idx[t + 1], idx[t + 2]]; if (!use(v[0]) || !use(v[1]) || !use(v[2])) continue; const s = v.map((i) => { const x = P[i * 3] - cx, y = P[i * 3 + 1] - cy, z = P[i * 3 + 2] - cz, r = Math.hypot(x, y, z); return [(Math.atan2(x, z) / two + 0.5) * NA, Math.acos(clamp(y / r, -1, 1)) / Math.PI * NB, r]; });
      if (Math.max(s[0][0], s[1][0], s[2][0]) - Math.min(s[0][0], s[1][0], s[2][0]) > NA / 2) for (const e of s) if (e[0] < NA / 2) e[0] += NA;
      const x0 = Math.floor(Math.min(s[0][0], s[1][0], s[2][0])), x1 = Math.ceil(Math.max(s[0][0], s[1][0], s[2][0])), y0 = Math.max(0, Math.floor(Math.min(s[0][1], s[1][1], s[2][1]))), y1 = Math.min(NB, Math.ceil(Math.max(s[0][1], s[1][1], s[2][1]))), d = (s[1][1] - s[2][1]) * (s[0][0] - s[2][0]) + (s[2][0] - s[1][0]) * (s[0][1] - s[2][1]); if (Math.abs(d) < 1e-9) continue;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const a = ((s[1][1] - s[2][1]) * (x - s[2][0]) + (s[2][0] - s[1][0]) * (y - s[2][1])) / d, b = ((s[2][1] - s[0][1]) * (x - s[2][0]) + (s[0][0] - s[2][0]) * (y - s[2][1])) / d, c = 1 - a - b; if (a < -0.02 || b < -0.02 || c < -0.02) continue; const k = y * NA + ((x % NA) + NA) % NA, r = a * s[0][2] + b * s[1][2] + c * s[2][2]; if (r > R[k]) R[k] = r; }
    }
    for (let pass = 0; pass < 24; pass++) { let holes = 0; const S = R.slice(); for (let y = 0; y <= NB; y++) for (let x = 0; x < NA; x++) if (!R[y * NA + x]) { let sum = 0, m = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const yy = y + dy; if (yy < 0 || yy > NB) continue; const r = R[yy * NA + (x + dx + NA) % NA]; if (r) { sum += r; m++; } } if (m) S[y * NA + x] = sum / m; else holes++; } this.R = S; R.set(S); if (!holes) break; }
    for (const y of [0, NB]) { let m = 0; for (let x = 0; x < NA; x++) m += R[y * NA + x] / NA; for (let x = 0; x < NA; x++) R[y * NA + x] = m; } this.R = R;
  }
  r(a, b) { const { NA, NB, R } = this, u = ((a / (Math.PI * 2) + 0.5) * NA % NA + NA) % NA, v = clamp(b / Math.PI * NB, 0, NB - 1e-4), x = Math.floor(u), y = Math.floor(v), fx = u - x, fy = v - y, x1 = (x + 1) % NA; return lerp(lerp(R[y * NA + x], R[y * NA + x1], fx), lerp(R[(y + 1) * NA + x], R[(y + 1) * NA + x1], fx), fy); }
  dir(a, b, off = 0) { const r = this.r(a, b) + off, s = Math.sin(b); return [this.c[0] + Math.sin(a) * s * r, this.c[1] + Math.cos(b) * r, this.c[2] + Math.cos(a) * s * r]; } // a: round, b: down from the top
  at(a, y, off = 0) { let lo = 0, hi = Math.PI; for (let i = 0; i < 13; i++) { const m = (lo + hi) / 2; if (this.c[1] + Math.cos(m) * this.r(a, m) > y) lo = m; else hi = m; } const r = this.r(a, (lo + hi) / 2), b = Math.acos(clamp((y - this.c[1]) / r, -1, 1)); return this.dir(a, b, off); }
}
// the front of the clothes: how far forward they are at (x, y). Buttons, pockets and the belt go on this
export class Front {
  constructor(q, use) {
    const nx = (this.nx = 41), ny = (this.ny = 61), Z = (this.Z = new Float32Array(nx * ny).fill(-9)), { P, idx } = q; const X = (x) => (x + 0.25) / 0.5 * (nx - 1), Y = (y) => (y - 0.92) / 0.66 * (ny - 1);
    for (let t = 0; t < idx.length; t += 3) { const v = [idx[t], idx[t + 1], idx[t + 2]]; if (!use(v[0]) || !use(v[1]) || !use(v[2])) continue; const s = v.map((i) => [X(P[i * 3]), Y(P[i * 3 + 1]), P[i * 3 + 2]]); if (s[0][2] + s[1][2] + s[2][2] < 0.03) continue; const d = (s[1][1] - s[2][1]) * (s[0][0] - s[2][0]) + (s[2][0] - s[1][0]) * (s[0][1] - s[2][1]); if (Math.abs(d) < 1e-9) continue;
      for (let y = Math.max(0, Math.floor(Math.min(s[0][1], s[1][1], s[2][1]))); y <= Math.min(ny - 1, Math.ceil(Math.max(s[0][1], s[1][1], s[2][1]))); y++) for (let x = Math.max(0, Math.floor(Math.min(s[0][0], s[1][0], s[2][0]))); x <= Math.min(nx - 1, Math.ceil(Math.max(s[0][0], s[1][0], s[2][0]))); x++) { const a = ((s[1][1] - s[2][1]) * (x - s[2][0]) + (s[2][0] - s[1][0]) * (y - s[2][1])) / d, b = ((s[2][1] - s[0][1]) * (x - s[2][0]) + (s[0][0] - s[2][0]) * (y - s[2][1])) / d, c = 1 - a - b; if (a < -0.02 || b < -0.02 || c < -0.02) continue; const k = y * nx + x, z = a * s[0][2] + b * s[1][2] + c * s[2][2]; if (z > Z[k]) Z[k] = z; } }
    for (let pass = 0; pass < 30; pass++) { let left = 0; const S = Z.slice(); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (Z[y * nx + x] < -1) { let sum = 0, m = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = x + dx, j = y + dy; if (i < 0 || j < 0 || i >= nx || j >= ny) continue; const z = Z[j * nx + i]; if (z > -1) { sum += z; m++; } } if (m) S[y * nx + x] = sum / m; else left++; } Z.set(S); if (!left) break; }
  }
  z(y, x) { const { nx, ny, Z } = this, u = clamp((x + 0.25) / 0.5 * (nx - 1), 0, nx - 1.001), v = clamp((y - 0.92) / 0.66 * (ny - 1), 0, ny - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return lerp(lerp(Z[j * nx + i], Z[j * nx + i + 1], a), lerp(Z[(j + 1) * nx + i], Z[(j + 1) * nx + i + 1], a), b); }
}

// ---------------------------------------------------------------- the material everybody wears: folds, seams, pores, eyebrows and stubble come from two pictures
const tex = (n, srgb) => { const t = new THREE.TextureLoader().load(new URL(`../../assets/textures/${n}.webp`, import.meta.url).href); t.anisotropy = 4; t.channel = 1; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
let pics = null; const pic = () => (pics ||= { n: tex('people_n'), m: tex('people_m') });
const LIT = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );\n\tvec3 irradiance = dotNL * directLight.color;';
function patch(sh) {
  sh.uniforms.uMarks = { value: pic().m }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTint; attribute vec4 aShine; attribute vec4 aHair; varying vec3 vTint; varying vec3 vShine; varying vec4 vHair;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShine = aShine.xyz; vHair = aHair; vTint = aTint.rgb * aTint.rgb * 1.5;');
  let lights = THREE.ShaderChunk.lights_physical_pars_fragment; if (lights.includes(LIT)) lights = lights.replace(LIT, 'float rawNL = dot( geometryNormal, directLight.direction ), dotNL = saturate( rawNL );\n\tvec3 irradiance = mix( vec3( dotNL ), saturate( ( vec3( rawNL ) + vec3( 0.32, 0.13, 0.08 ) ) / vec3( 1.32, 1.13, 1.08 ) ), vShine.z ) * directLight.color;'); // light bleeds a little into skin, red first
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint; varying vec3 vShine; varying vec4 vHair; uniform sampler2D uMarks;').replace('#include <lights_physical_pars_fragment>', lights)
    .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 marks = texture2D( uMarks, vNormalMapUv ).rgb; diffuseColor.rgb *= vTint * marks.b * 1.163; diffuseColor.rgb = mix( diffuseColor.rgb, vHair.rgb, vShine.z * max( marks.r, marks.g * vHair.a ) );')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vShine.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vShine.y;');
}
export function personMaterial(map = null) { const m = new THREE.MeshStandardMaterial({ map, normalMap: pic().n }); m.normalScale.set(1, 1); m.onBeforeCompile = patch; m.customProgramCacheKey = () => 'person'; return m; }
