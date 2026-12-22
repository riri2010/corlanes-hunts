// Procedural four-legged animal rig (deer, elk, moose, bears, canines, horses, Hank & Cash).
// Bodies are lofted: smooth cross-sections swept along a spine, with counter-shaded vertex
// colours (darker back, paler belly, muzzle/rump/leg blends) over a fur-streak texture.
import * as THREE from 'three';
import { Tex } from '../core/textures.js';
import { clamp, lerp } from '../core/utils.js';
import { mergeRig } from '../core/rig.js';

const matCache = new Map();
function furMat(seed = 1) {
  const k = 'vfur' + (seed % 4); if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ map: Tex.fur(0xf2f2f2, 1 + (seed % 4), true), vertexColors: true, roughness: 0.88 }));
  return matCache.get(k);
}
const plain = (c, r = 0.6, extra = {}) => { const k = 'p' + c + '_' + r + JSON.stringify(extra); if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra })); return matCache.get(k); };
const sph = (r, ws = 12, hs = 9) => new THREE.SphereGeometry(r, ws, hs);
function mesh(geo, mat, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m; }

// ------------------------------------------------------------------ loft
// secs: [{ c: Vector3 centre, w: half-width, t: radius toward 'up', b: radius toward 'down', k: blend 0..1 }]
// colorFn(sec, cosA, sinA, u) → THREE.Color. Sections are Catmull-Rom smoothed.
const cr = (a, b, c, d, t) => { const t2 = t * t, t3 = t2 * t; return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); };
function smooth(secs, sub) {
  const out = []; const n = secs.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = secs[Math.max(0, i - 1)], p1 = secs[i], p2 = secs[i + 1], p3 = secs[Math.min(n - 1, i + 2)];
    for (let s = 0; s < sub; s++) {
      const t = s / sub; const f = (k) => cr(p0[k] ?? 0, p1[k] ?? 0, p2[k] ?? 0, p3[k] ?? 0, t);
      out.push({ c: new THREE.Vector3(cr(p0.c.x, p1.c.x, p2.c.x, p3.c.x, t), cr(p0.c.y, p1.c.y, p2.c.y, p3.c.y, t), cr(p0.c.z, p1.c.z, p2.c.z, p3.c.z, t)), w: Math.max(0.002, f('w')), t: Math.max(0.002, f('t')), b: Math.max(0.002, f('b')), k: clamp(lerp(p1.k ?? 0, p2.k ?? 0, t), 0, 1) });
    }
  }
  out.push({ ...secs[n - 1], k: secs[n - 1].k ?? 0 }); return out;
}
function loft(secsIn, colorFn, { seg = 16, sub = 3, upRef = null } = {}) {
  const secs = smooth(secsIn, sub); const R = secs.length;
  const pos = [], col = [], uv = [], idx = [];
  const T = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), up = new THREE.Vector3(); let vAcc = 0;
  for (let i = 0; i < R; i++) {
    const s = secs[i]; const a = secs[Math.max(0, i - 1)].c, b = secs[Math.min(R - 1, i + 1)].c; T.subVectors(b, a).normalize();
    up.copy(upRef || new THREE.Vector3(0, 1, 0)); if (Math.abs(T.dot(up)) > 0.95) up.set(0, 0, 1);
    S.crossVectors(up, T).normalize(); U.crossVectors(T, S).normalize();
    if (i > 0) vAcc += s.c.distanceTo(secs[i - 1].c);
    for (let j = 0; j <= seg; j++) {
      const ang = (j / seg) * Math.PI * 2; const ca = Math.cos(ang), sa = Math.sin(ang);
      const r = ca >= 0 ? s.t : s.b; const P = s.c.clone().addScaledVector(S, sa * s.w).addScaledVector(U, ca * r);
      pos.push(P.x, P.y, P.z); uv.push(j / seg * 2, vAcc * 3);
      const c = colorFn ? colorFn(s, ca, sa, i / (R - 1)) : WHITE; col.push(c.r, c.g, c.b);
    }
  }
  const W = seg + 1;
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < seg; j++) { const a = i * W + j, b = (i + 1) * W + j, c = i * W + j + 1, d = (i + 1) * W + j + 1; idx.push(a, b, c, c, b, d); }
  // end caps
  for (const [ri, flip] of [[0, false], [R - 1, true]]) {
    const s = secs[ri]; const ci = pos.length / 3; pos.push(s.c.x, s.c.y, s.c.z); uv.push(0.5, 0.5); const c0 = colorFn ? colorFn(s, 0, 0, ri / (R - 1)) : WHITE; col.push(c0.r, c0.g, c0.b);
    for (let j = 0; j < seg; j++) { const a = ri * W + j, b = ri * W + j + 1; if (flip) idx.push(ci, b, a); else idx.push(ci, a, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  const n = g.attributes.normal; // weld the seam normals
  for (let i = 0; i < R; i++) { const a = i * W, b = i * W + seg; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b); const l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
const WHITE = new THREE.Color(1, 1, 1);
const C = (hex) => new THREE.Color().setHex(hex);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Building a lofted body costs 8–16 ms, so wild animals reuse a cached model per parameter set:
// the clone shares geometry and materials, and every rig reference is re-pointed at the clone's parts.
const modelCache = new Map();
export function buildQuadrupedCached(p) {
  const key = JSON.stringify(p);
  let src = modelCache.get(key);
  if (!src) { src = makeQuadruped(p); modelCache.set(key, src); }
  return mergeRig(cloneQuadruped(src), { key: 'q' + key });
}
export function cloneQuadruped(src) {
  const saved = new Map(); src.traverse((o) => { saved.set(o, o.userData); o.userData = {}; });
  const dst = src.clone(true);
  src.traverse((o) => { o.userData = saved.get(o); });
  const a = [], b = []; src.traverse((o) => a.push(o)); dst.traverse((o) => b.push(o));
  const map = new Map(); a.forEach((o, i) => map.set(o, b[i]));
  const remap = (v) => {
    if (v === null || typeof v !== 'object') return v;
    if (v.isObject3D) return map.get(v) || v;
    if (Array.isArray(v)) return v.map(remap);
    if (v.isMaterial || v.isBufferGeometry || v.isTexture) return v;
    if (typeof v.clone === 'function') return v.clone(); // vectors, colours, quaternions: per-instance copies
    const o = {}; for (const k in v) o[k] = remap(v[k]); return o;
  };
  a.forEach((o, i) => { b[i].userData = remap(saved.get(o)); });
  return dst;
}

// p: { len, height, girth, neck, head, leg, color, belly, legColor, tail, antlers, ears, hump, snout, mane, rump, seed, earLen, paw, bushy, whiteTail, bell, muzzle, tuck, grey }
export const buildQuadruped = (p) => mergeRig(makeQuadruped(p), { key: 'q' + JSON.stringify(p) });
function makeQuadruped(p) {
  const root = new THREE.Group();
  const H = p.height, L = p.len, G = p.girth; const seed = p.seed || 1; const fm = furMat(seed);
  if (p.bear === undefined) p = { ...p, bear: p.ears === 'round' };
  const base = C(p.color), belly = C(p.belly ?? p.color), legC = C(p.legColor ?? p.color), snoutC = C(p.snout ?? p.color), rumpC = p.rump ? C(p.rump) : null, maneC = p.mane ? C(p.mane) : null;
  const back = base.clone().multiplyScalar(0.78); const tmp = new THREE.Color();
  const shade = (cos, top = back, side = base, bot = belly) => { tmp.copy(side); if (cos > 0.35) tmp.lerp(top, ss(0.35, 1, cos)); else tmp.lerp(bot, ss(0.1, -0.6, cos)); return tmp; };

  const body = new THREE.Group(); body.position.y = H; root.add(body);
  const hump = p.hump || 0, tuck = p.tuck ?? (p.paw && !p.bear ? 0.3 : 0.1);
  const bs = [
    [-0.535, 0.16, 0.16, 0.16, 0.16, 1], [-0.49, 0.07, 0.6, 0.7, 0.66, 1], [-0.38, 0.03, 0.9, 0.94, 0.92, 1], [-0.22, 0.05, 0.84, 0.88, 0.86 * (1 - tuck), 0.3],
    [-0.02, 0.03, 0.9, 0.92, 0.98 * (1 - tuck * 0.45), 0], [0.18, 0.02 + hump * 0.15, 1.0, 1.0 + hump * 0.45, 1.08, 0], [0.33, 0.08 + hump * 0.35, 0.92, 1.0 + hump * 0.95, 1.06, 0],
    [0.45, 0.22 + hump * 0.3, 0.66, 0.76 + hump * 0.4, 0.82, 0], [0.53, 0.42, 0.4, 0.4, 0.46, 0],
  ].map(([z, y, w, t, b, k]) => ({ c: V(0, y * G, z * L), w: w * G, t: t * G, b: b * G, k }));
  const torso = new THREE.Mesh(loft(bs, (s, ca) => { const c = shade(ca); if (rumpC && s.k > 0.5 && ca > -0.2) c.lerp(rumpC, ss(0.5, 1, s.k) * 0.9); return c; }, { seg: 20, sub: 4 }), fm);
  torso.castShadow = true; body.add(torso);

  // neck
  const neck = new THREE.Group(); neck.position.set(0, G * 0.45, L * 0.42); body.add(neck);
  const nl = p.neck * L; const hp = V(0, nl * 0.82, nl * 0.48);
  const ns = [{ c: V(0, -G * 0.25, -G * 0.3), w: G * 0.62, t: G * 0.62, b: G * 0.78 }, { c: V(0, nl * 0.3, nl * 0.12), w: G * 0.48, t: G * 0.45, b: G * 0.56 }, { c: V(0, nl * 0.62, nl * 0.32), w: G * 0.4, t: G * 0.38, b: G * 0.44 }, { c: hp.clone().add(V(0, -G * 0.06, -p.head * L * 0.1)), w: G * 0.36, t: G * 0.36, b: G * 0.38 }];
  const nm = new THREE.Mesh(loft(ns, (s, ca, sa, u) => { const c = shade(ca); if (maneC) c.lerp(maneC, 0.85 * ss(0, 0.3, u)); return c; }, { seg: 14 }), fm); nm.castShadow = true; neck.add(nm);
  if (p.mane && p.bushy && !p.paw) { const mn = mesh(new THREE.BoxGeometry(G * 0.12, nl * 0.95, G * 0.34), plain(p.mane, 0.95), neck, 0, nl * 0.5 + G * 0.3, nl * 0.1); mn.rotation.x = 0.55; }

  // head
  const head = new THREE.Group(); head.position.copy(hp); neck.add(head);
  const hl = p.head * L; const mz = p.muzzle ?? (p.bear ? 0.27 : p.paw ? 0.24 : p.bell ? 0.3 : 0.21); const dog = !!p.paw;
  const hs = (dog && !p.bear
    ? [[-0.42, 0.08, 0.22, 0.24, 0.22, 0], [-0.26, 0.08, 0.48, 0.5, 0.44, 0], [-0.02, 0.04, 0.48, 0.46, 0.46, 0.05], [0.16, -0.04, 0.34, 0.3, 0.36, 0.5], [0.4, -0.1, 0.31, 0.24, 0.3, 1], [0.6, -0.12, 0.29, 0.22, 0.26, 1], [0.69, -0.13, 0.2, 0.16, 0.18, 1]]
    : [[-0.44, 0.06, 0.2, 0.22, 0.22, 0], [-0.28, 0.07, 0.44, 0.46, 0.42, 0], [-0.04, 0.03, 0.42, 0.4, 0.42, 0.05], [0.16, 0.0, mz * 1.1, 0.3, 0.3, 0.55],
      [0.42, -0.07, mz, p.bell ? 0.3 : 0.22, p.bell ? 0.32 : 0.24, 1], [0.66, -0.08, mz * 0.86, p.bell ? 0.28 : 0.18, 0.21, 1], [0.75, -0.1, mz * 0.55, 0.12, 0.13, 1]]
  ).map(([z, y, w, t, b, k]) => ({ c: V(0, y * G, z * hl), w: w * G, t: t * G, b: b * G, k }));
  const greyC = p.grey ? C(p.greyColor ?? 0x8e8a84) : null;
  const hm = new THREE.Mesh(loft(hs, (s, ca) => { const c = shade(ca, maneC || back, maneC || base, maneC ? maneC.clone().multiplyScalar(0.9) : belly); c.lerp(snoutC, s.k); if (greyC && s.k > 0.2) c.lerp(greyC, p.grey * ss(0.2, 0.9, s.k)); return c; }, { seg: 16 }), fm);
  hm.castShadow = true; head.add(hm);
  const lab = dog && !p.bear;
  if (lab) mesh(sph(1, 10, 8), plain(0x121010, 0.3), head, 0, G * 0.0, hl * 0.69, G * 0.13, G * 0.1, G * 0.08); // nose
  else mesh(sph(1, 10, 8), plain(0x121010, 0.3), head, 0, -G * 0.05, hl * 0.75, G * 0.12, G * 0.085, G * 0.07);
  if (dog) { const mouth = mesh(new THREE.BoxGeometry(mz * G * 2.1, G * 0.014, hl * 0.4), plain(0x1a1210, 0.8), head, 0, -G * 0.26, hl * 0.42); mouth.castShadow = false; }
  const eyeM = plain(0x1a0f08, 0.06, { metalness: 0.1 }); const eyeX = lab ? 0.4 : 0.35, eyeY = lab ? 0.18 : 0.12, eyeZ = lab ? 0.02 : 0.0, er = lab ? 0.072 : 0.064;
  for (const s of [-1, 1]) {
    const eye = mesh(sph(1, 10, 8), eyeM, head, s * G * eyeX, G * eyeY, hl * eyeZ, G * er, G * er, G * er * 0.9); eye.castShadow = false;
    if (greyC) { const brow = mesh(sph(1, 8, 6), plain(p.greyColor ?? 0x8a857e, 0.95), head, s * G * (eyeX - 0.02), G * (eyeY + 0.08), hl * (eyeZ - 0.01), G * 0.075, G * 0.035, G * 0.05); brow.castShadow = false; }
    const earL = (p.earLen || 0.5) * G;
    const ear = new THREE.Group(); head.add(ear); ear.userData.side = s; (head.userData.ears ||= []).push(ear);
    if (p.ears === 'floppy') {
      ear.position.set(s * G * 0.44, G * 0.34, -hl * 0.1); ear.rotation.z = s * 0.18;
      const flap = new THREE.Mesh(loft([{ c: V(0, 0, 0), w: earL * 0.08, t: earL * 0.3, b: earL * 0.3 }, { c: V(0, -earL * 0.5, 0.02 * G), w: earL * 0.06, t: earL * 0.38, b: earL * 0.32 }, { c: V(0, -earL * 0.85, 0.02 * G), w: earL * 0.04, t: earL * 0.22, b: earL * 0.2 }, { c: V(0, -earL * 0.95, 0.02 * G), w: earL * 0.02, t: earL * 0.06, b: earL * 0.06 }], () => base.clone().multiplyScalar(0.8), { seg: 10, upRef: V(0, 0, 1) }), fm);
      flap.castShadow = true; ear.add(flap);
    } else if (p.ears === 'round') {
      ear.position.set(s * G * 0.27, G * 0.32, -hl * 0.18);
      mesh(sph(1, 8, 6), plain(p.color, 0.95), ear, 0, earL * 0.25, 0, earL * 0.4, earL * 0.38, earL * 0.18);
    } else {
      ear.position.set(s * G * 0.27, G * 0.3, -hl * 0.12); ear.rotation.z = -s * 0.9;
      const em = mesh(new THREE.ConeGeometry(earL * 0.33, earL, 8, 1, true), plain(p.color, 0.92, { side: THREE.DoubleSide }), ear, 0, earL * 0.45, 0); em.scale.z = 0.42; em.rotation.y = s * 0.2;
      const inner = mesh(new THREE.ConeGeometry(earL * 0.26, earL * 0.85, 8), plain(0xd8c8b4, 0.95), ear, 0, earL * 0.42, earL * 0.03); inner.scale.z = 0.18; inner.castShadow = false;
    }
  }
  if (p.bell) mesh(new THREE.CylinderGeometry(G * 0.06, G * 0.1, G * 0.8, 6), plain(p.color, 0.95), head, 0, -G * 0.62, -hl * 0.12);
  if (p.antlers) addAntlers(head, p.antlers, G, hl, p.antlerScale || 1);

  // legs
  const legs = [];
  const legLen = H - G * 0.4; const lt = p.leg * G; const up = legLen * 0.5, lo = legLen * 0.52;
  const legCol = (u0, u1) => (s, ca, sa, u) => { const c = base.clone().lerp(legC, ss(0, 1, lerp(u0, u1, u))); if (ca < -0.4 && u0 === 0) c.lerp(belly, 0.25); return c; };
  const footM = plain(p.hoof ?? 0x1a1612, p.paw ? 0.85 : 0.45);
  for (const [sx, sz, front] of [[-1, 1, true], [1, 1, true], [-1, -1, false], [1, -1, false]]) {
    const hip = new THREE.Group(); hip.position.set(sx * G * 0.55, -G * 0.25, sz * L * 0.34); body.add(hip);
    const us = front
      ? [[G * 0.55, 1.6, 1.7, 2.0], [0, 1.3, 1.35, 1.55], [-up * 0.55, 0.85, 0.92, 0.95], [-up, 0.6, 0.64, 0.68]]
      : [[G * 0.55, 1.7, 1.9, 2.4], [-up * 0.15, 1.5, 1.6, 2.1], [-up * 0.65, 0.88, 0.8, 1.2], [-up, 0.56, 0.58, 0.7]];
    const um = new THREE.Mesh(loft(us.map(([y, w, t, b]) => ({ c: V(0, y, 0), w: w * lt, t: t * lt, b: b * lt })), legCol(0, 0.45), { seg: 10, sub: 2 }), fm); um.castShadow = true; hip.add(um);
    const knee = new THREE.Group(); knee.position.y = -up; hip.add(knee);
    const ls = [[lt * 0.3, 0.6, 0.64, 0.7], [-lo * 0.45, 0.44, 0.44, 0.5], [-lo * 0.84, 0.42, 0.44, 0.5], [-lo, 0.38, 0.4, 0.4]];
    const lm = new THREE.Mesh(loft(ls.map(([y, w, t, b]) => ({ c: V(0, y, 0), w: w * lt, t: t * lt, b: b * lt })), legCol(0.45, 1), { seg: 8, sub: 2 }), fm); lm.castShadow = true; knee.add(lm);
    if (p.paw) mesh(sph(1, 10, 7), p.bear ? footM : plain(p.legColor ?? p.color, 0.95), knee, 0, -lo + lt * 0.1, lt * 0.3, lt * 0.6, lt * 0.36, lt * 0.82);
    else { const hf = mesh(new THREE.CylinderGeometry(lt * 0.42, lt * 0.6, lt * 0.95, 8), footM, knee, 0, -lo + lt * 0.1, lt * 0.08); hf.rotation.x = 0.18; }
    legs.push({ hip, knee, front, side: sx, phase: (front ? 0 : 0.5) + (sx > 0 ? 0.5 : 0) });
  }
  // tail
  const tail = new THREE.Group(); tail.position.set(0, G * 0.3, -L * 0.52); body.add(tail);
  const tl = (p.tail || 0.2) * L; const tb = p.bushy ? 0.13 : dog ? 0.1 : 0.07; const tailC = p.tailColor ? C(p.tailColor) : base;
  const ts = [{ c: V(0, 0, 0.02 * L), w: G * tb, t: G * tb, b: G * tb }, { c: V(0, -tl * 0.28, -tl * 0.32), w: G * tb * (p.bushy ? 1.6 : 0.85), t: G * tb * (p.bushy ? 1.6 : 0.85), b: G * tb * (p.bushy ? 1.7 : 0.85) },
    { c: V(0, -tl * 0.68, -tl * 0.48), w: G * tb * (p.bushy ? 1.4 : 0.55), t: G * tb * (p.bushy ? 1.4 : 0.55), b: G * tb * (p.bushy ? 1.4 : 0.55) }, { c: V(0, -tl, -tl * 0.52), w: G * 0.015, t: G * 0.015, b: G * 0.015 }];
  const tm = new THREE.Mesh(loft(ts, (s, ca, sa, u) => { const c = tailC.clone(); if (p.whiteTail && ca < 0.2) c.set(0xf2eee6); if (p.bushy && u > 0.8) c.multiplyScalar(0.45); return c; }, { seg: 8, sub: 2, upRef: V(0, 0, -1) }), fm);
  tm.castShadow = true; tail.add(tm);
  root.userData.rig = { body, neck, head, legs, tail, H, L, G, legLen, torso, baseY: H, p };
  return root;
}

function addAntlers(head, type, G, hl, s) {
  const am = plain(0xb8a67e, 0.7); const tip = plain(0xe8e0cc, 0.5); const g = new THREE.Group(); g.position.set(0, G * 0.35, -hl * 0.1); head.add(g);
  if (type === 'sheep') { // big curled horns
    const hm = plain(0x8a7450, 0.8);
    for (const sd of [-1, 1]) {
      const r = G * 0.42 * s; const horn = new THREE.Mesh(new THREE.TorusGeometry(r, G * 0.07 * s, 6, 14, Math.PI * 1.45), hm); horn.position.set(sd * G * 0.22, G * 0.05, -G * 0.1); horn.rotation.set(0, sd * Math.PI / 2, sd > 0 ? Math.PI * 0.62 : Math.PI * 0.38); horn.castShadow = true; g.add(horn);
    }
  } else if (type === 'moose') {
    for (const sd of [-1, 1]) {
      const base = mesh(new THREE.CylinderGeometry(G * 0.05 * s, G * 0.07 * s, G * 0.5 * s, 7), am, g, sd * G * 0.25 * s, G * 0.1, 0); base.rotation.z = sd * 1.2;
      const palm = mesh(sph(1, 12, 6), am, g, sd * G * 0.95 * s, G * 0.32 * s, -G * 0.05, G * 0.7 * s, G * 0.05, G * 0.36 * s); palm.rotation.set(0.15, sd * 0.25, sd * 0.4);
      for (let k = 0; k < 6; k++) { const t = mesh(new THREE.ConeGeometry(G * 0.04 * s, G * 0.3 * s, 6), k % 2 ? tip : am, g, sd * G * (0.5 + k * 0.16) * s, G * (0.5 + k * 0.06) * s, G * (0.2 - k * 0.04)); t.rotation.z = sd * -0.3; }
    }
  } else { // branched (elk, deer)
    const big = type === 'elk' ? 1.6 : type === 'mule' ? 0.95 : 0.8; const tines = type === 'elk' ? 6 : 4;
    for (const sd of [-1, 1]) {
      const beamL = G * 1.6 * big * s; const beam = new THREE.Group(); beam.position.set(sd * G * 0.15, 0, 0); beam.rotation.set(-0.7, 0, sd * 0.45); g.add(beam);
      const bm = mesh(new THREE.CylinderGeometry(G * 0.03 * s, G * 0.062 * s, beamL, 7), am, beam, 0, beamL / 2, 0); bm.rotation.x = -0.12;
      mesh(sph(G * 0.07 * s, 8, 6), am, beam, 0, 0, 0, 1, 0.6, 1); // burr
      for (let k = 0; k < tines; k++) { const y = beamL * (0.18 + k / tines * 0.8); const tl = G * (type === 'elk' ? 0.55 : 0.4) * big * s * (1 - k * 0.08); const t = mesh(new THREE.ConeGeometry(G * 0.026 * s, tl, 6), tip, beam, 0, y, tl * 0.38); t.rotation.x = 1.0; }
    }
  }
  head.userData.antlers = g;
}

// Animate the rig. state: { speed (m/s), gait, phase, headDown (0..1), lie (0..1), look (yaw offset), tailWag, earTwitch, dead, stiff (0..1 old age) }
export function animateRig(root, st, dt) {
  const r = root.userData.rig; if (!r) return;
  const sp = st.speed || 0; const stride = r.legLen * 1.25;
  st.phase = (st.phase || 0) + (sp / Math.max(0.3, stride)) * dt;
  const gallop = sp > r.legLen * 4.5;
  const amp = clamp(sp / (r.legLen * 2.5), 0, 1) * (gallop ? 0.85 : 0.55) * (1 - (st.stiff || 0) * 0.35);
  const lie = st.lie || 0;
  for (const leg of r.legs) {
    let ph = st.phase * Math.PI * 2 + leg.phase * Math.PI * 2; if (gallop) ph = st.phase * Math.PI * 2 + (leg.front ? 0 : Math.PI * 0.8) + (leg.side > 0 ? 0.35 : 0);
    const swing = Math.sin(ph) * amp, lift = Math.max(0, Math.cos(ph)) * amp * 1.3;
    // resting angulation: hind thigh slopes forward to the stifle, shank back to the hock
    const hipRest = leg.front ? 0.04 : -0.3, kneeRest = leg.front ? -0.06 : 0.52;
    leg.hip.rotation.x = lerp(swing + hipRest, leg.front ? -1.35 : 1.45, lie);
    leg.knee.rotation.x = lerp((leg.front ? lift : -lift) * 0.9 + kneeRest, leg.front ? 2.6 : -2.5, lie);
    leg.hip.rotation.z = st.dead ? leg.side * 0.2 : 0;
  }
  const bob = gallop ? Math.abs(Math.sin(st.phase * Math.PI * 2)) * r.legLen * 0.12 : Math.abs(Math.sin(st.phase * Math.PI * 4)) * amp * r.legLen * 0.04;
  r.body.position.y = lerp(r.baseY + bob, r.G * 0.95, lie);
  r.body.rotation.x = gallop ? Math.sin(st.phase * Math.PI * 2) * 0.08 : 0;
  // old dogs favour a hind leg: a little hitch in the hips when walking
  const limp = (st.stiff || 0) * (sp > 0.1 ? Math.sin(st.phase * Math.PI * 2) * 0.05 : 0);
  r.body.rotation.z = st.dead ? 1.45 : lerp(limp, 0.06, lie);
  if (st.dead) { r.body.position.y = r.G * 0.9; }
  // head
  const hd = st.headDown || 0;
  r.neck.rotation.x = lerp(st.alert ? -0.35 : 0, 1.2, hd) + (gallop ? -0.15 : 0) + (st.stiff || 0) * 0.12 * (1 - lie);
  r.neck.rotation.y = lerp(r.neck.rotation.y, st.look || 0, Math.min(1, dt * 4));
  r.head.rotation.x = lerp(0, 0.4, hd);
  if (st.dead) { r.neck.rotation.x = 0.4; r.neck.rotation.y = 0.3; }
  st.t = (st.t || 0) + dt;
  const wagF = st.tailWag ? (st.wagSpeed || 14) : 2;
  r.tail.rotation.z = Math.sin(st.t * wagF) * (st.tailWag ? 0.7 : 0.08);
  r.tail.rotation.x = st.tailUp ? -1.2 : 0;
  const ears = r.head.userData.ears || [];
  for (const e of ears) e.rotation.x = (st.alert ? -0.3 : 0) + (Math.sin(st.t * 0.7 + e.userData.side * 2) > 0.97 ? 0.4 : 0);
}
