// The animals' bodies. tools/creatures/animals.py sculpts them all into one small file, assets/models/animals.bin. This reads it and turns
// each one into a skinned model: a single draw call for the whole animal, plus layers of real fur when you are close enough to see them.
import * as THREE from 'three';
import { PartSkeleton, PART_LAYER } from '../core/rig.js';

export const furView = { pos: new THREE.Vector3(), on: true }; // where the camera is (main.js keeps it up to date); on: false draws no fur layers
let head = null, bytes = null, base = 0, wait = null; const LAYERS = 11;

// ------------------------------------------------------------------ the file
export function loadAnimals() {
  return wait ||= (async () => {
    for (let go = 0; ; go++) try {
      const r = await fetch(new URL('../../assets/models/animals.bin', import.meta.url)); if (!r.ok) throw new Error('animals.bin ' + r.status);
      bytes = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); const n = new DataView(bytes.buffer).getUint32(0, true);
      const j = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + n))); base = 4 + n; head = { bones: j.bones, models: new Map(j.models.map((m) => [m.name, m])) }; return;
    } catch (e) { if (go > 3) { wait = null; throw e; } await new Promise((r) => setTimeout(r, 400 * 2 ** go)); }
  })();
}
// numbers are stored as steps from the one before, column by column, with the two halves of 16-bit ones apart
function read(at, n, k, wide) {
  const out = wide ? new Uint16Array(n * k) : new Uint8Array(n * k), a = base + at, N = n * k, mask = wide ? 65535 : 255; let i = 0;
  for (let c = 0; c < k; c++) { let v = 0; for (let r = 0; r < n; r++, i++) { const z = wide ? bytes[a + i] | (bytes[a + N + i] << 8) : bytes[a + i]; v = (v + ((z & 1) ? -((z + 1) >> 1) : z >> 1)) & mask; out[r * k + c] = v; } }
  return out;
}
const LIN = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const unpack = (q, n, lo, hi) => { const p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = lo[i % 3] + q[i] / 65535 * (hi[i % 3] - lo[i % 3]); return p; };
const normals = (q) => { const o = new Int8Array(q.length); for (let i = 0; i < q.length; i++) o[i] = q[i] - 128; return new THREE.BufferAttribute(o, 3, true); };
const colours = (q) => { const o = new Uint16Array(q.length); for (let i = 0; i < q.length; i++) o[i] = LIN[q[i]] * 65535; return new THREE.BufferAttribute(o, 3, true); };
const shapes = new Map();
function shape(kind) {
  let s = shapes.get(kind); if (s) return s; const m = head.models.get(kind), { n } = m, idx = new THREE.BufferAttribute(read(m.idx, m.t, 3, true), 1), aux = read(m.aux, n, 2), hide = new Float32Array(n * 3), si = read(m.si, n, 3), sw = read(m.sw, n, 3), I = new Uint8Array(n * 4), W = new Uint8Array(n * 4);
  const grain = 1 / (32 * Math.min(0.005, 0.0009 + m.fur * 0.04)); for (let i = 0; i < n; i++) { hide[i * 3] = aux[i * 2] / 255 * m.fur; hide[i * 3 + 1] = aux[i * 2 + 1] / 255; hide[i * 3 + 2] = grain; for (let k = 0; k < 3; k++) { I[i * 4 + k] = si[i * 3 + k]; W[i * 4 + k] = sw[i * 3 + k]; } }
  const j = {}; for (const b of head.bones) j[b] = new THREE.Vector3(...m.joints[b]);
  s = { m, j, idx, info: m.info, fur: m.fur, attr: { position: new THREE.BufferAttribute(unpack(read(m.pos, n, 3, true), n, m.lo, m.hi), 3), normal: normals(read(m.nor, n, 3)), aHide: new THREE.BufferAttribute(hide, 3), skinIndex: new THREE.BufferAttribute(I, 4), skinWeight: new THREE.BufferAttribute(W, 4, true) }, coats: {}, racks: {} };
  const only = []; for (let i = 0; i < idx.array.length; i += 3) { const [a, b, c] = [idx.array[i], idx.array[i + 1], idx.array[i + 2]]; if (Math.max(hide[a * 3], hide[b * 3], hide[c * 3]) > 0.0015) only.push(a, b, c); } s.furry = new THREE.BufferAttribute(new Uint16Array(only), 1);
  s.sphere = new THREE.Sphere(new THREE.Vector3(0, m.info.H * 0.9, m.info.L * 0.1), m.info.L * 1.05); shapes.set(kind, s); return s;
}
// coats that aren't in the file are painted over the plain one: [grey 0..1, lighten 0..1, red, green, blue]
const TINTS = { ghost: [0.85, 0.72, 1, 0.985, 0.95], dark: [0.55, 0, 0.3, 0.27, 0.26], gold: [0, 0.1, 1.75, 1.2, 0.55], cinnamon: [0.2, 0.02, 4.6, 2.3, 1.1], red: [0.1, 0, 1.2, 0.6, 0.45], brindle: [0.3, 0, 0.75, 0.5, 0.34], cream: [0.4, 0.45, 1, 0.9, 0.72] };
const tint = (attr, T) => { if (T) { const a = attr.array; for (let i = 0; i < a.length; i += 3) { const g = (a[i] + a[i + 1] + a[i + 2]) / 3; for (let k = 0; k < 3; k++) { let v = a[i + k] + (g - a[i + k]) * T[0]; v += (60000 - v) * T[1] * (0.25 + 0.75 * Math.min(1, g / 5000)); a[i + k] = Math.min(65535, v * T[2 + k]); } } } return attr; };
const layerAttr = new THREE.InstancedBufferAttribute(new Float32Array(LAYERS).map((_, i) => (i + 1) / LAYERS), 1);
function coat(kind, name) {
  const s = shape(kind); let c = s.coats[name]; if (c) return c; const col = tint(colours(read(s.m.coats[name] ?? s.m.coats[''], s.m.n, 3)), s.m.coats[name] === undefined ? TINTS[name] : null), g = new THREE.BufferGeometry(), f = new THREE.InstancedBufferGeometry();
  for (const q of [g, f]) { for (const k in s.attr) q.setAttribute(k, s.attr[k]); q.setAttribute('color', col); q.boundingSphere = s.sphere; } g.setIndex(s.idx); f.setIndex(s.furry); f.setAttribute('aLayer', layerAttr); f.instanceCount = LAYERS; return (s.coats[name] = { skin: g, fur: f });
}
function rack(kind, scale) { // antlers or horns, all on the head
  const s = shape(kind), r = s.m.rack; if (!r) return null; if (s.racks[scale]) return s.racks[scale]; const n = r.n, p = unpack(read(r.pos, n, 3, true), n, r.lo, r.hi), g = new THREE.BufferGeometry(), gl = read(r.gloss, n, 1), hide = new Float32Array(n * 3), I = new Uint8Array(n * 4), W = new Uint8Array(n * 4), h = s.j.head, b = head.bones.indexOf('head');
  for (let i = 0; i < n; i++) { p[i * 3] = p[i * 3] * scale + h.x; p[i * 3 + 1] = p[i * 3 + 1] * scale + h.y; p[i * 3 + 2] = p[i * 3 + 2] * scale + h.z; hide[i * 3 + 1] = gl[i] / 255; hide[i * 3 + 2] = 9; I[i * 4] = b; W[i * 4] = 255; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', normals(read(r.nor, n, 3))); g.setAttribute('color', colours(read(r.col, n, 3))); g.setAttribute('aHide', new THREE.BufferAttribute(hide, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); g.setIndex(new THREE.BufferAttribute(read(r.idx, r.t, 3, true), 1)); g.boundingSphere = s.sphere; return (s.racks[scale] = g);
}

// ------------------------------------------------------------------ skin and fur. The hairs come from a small block of 3D noise, looked up where they are rooted, so they stay put as the animal moves
let hair = null, hide = null, pelt = null;
function hairTexture() {
  const n = 32, d = new Uint8Array(n ** 3); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = s >> 16; }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
function materials() {
  if (hide) return; hair = hairTexture(); hide = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }); pelt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  hide.onBeforeCompile = (sh) => {
    sh.uniforms.tHair = { value: hair };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aHide; varying vec3 vHide, vRoot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHide = aHide; vRoot = position * aHide.z;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform mediump sampler3D tHair; varying vec3 vHide, vRoot;')
      .replace('#include <color_fragment>', `#include <color_fragment>
 float furry = smoothstep(0.0, 0.006, vHide.x); diffuseColor.rgb *= mix(1.0, 0.5 + 0.62 * texture(tHair, vRoot * vec3(1.0, 0.45, 0.45)).r + 0.4 * texture(tHair, vRoot * vec3(0.21, 0.09, 0.09)).r, furry * 0.8);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vHide.y;');
  };
  hide.customProgramCacheKey = () => 'hide';
  pelt.onBeforeCompile = (sh) => {
    sh.uniforms.tHair = { value: hair };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aHide; attribute float aLayer; varying vec3 vRoot; varying vec2 vHair;')
      .replace('#include <begin_vertex>', 'float len = aHide.x * aLayer; vec3 transformed = position + normalize(normal + vec3(0.0, -0.75, -0.95) * (0.35 + 0.65 * aLayer)) * len; vRoot = position * aHide.z; vHair = vec2(aLayer, aHide.x);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform mediump sampler3D tHair; varying vec3 vRoot; varying vec2 vHair;')
      .replace('#include <color_fragment>', `float strand = texture(tHair, vRoot).r, clump = texture(tHair, vRoot * 0.19).r; if (vHair.y < 0.0012 || strand * (0.55 + 0.9 * clump) < 0.3 + 0.42 * vHair.x) discard;
#include <color_fragment>
 diffuseColor.rgb *= (0.5 + 0.62 * vHair.x) * (0.72 + 0.56 * strand);`);
  };
  pelt.customProgramCacheKey = () => 'pelt';
}

// ------------------------------------------------------------------ one animal
const ball = new THREE.SphereGeometry(1, 8, 6), unseen = new THREE.MeshBasicMaterial({ visible: false }), I4 = new THREE.Matrix4();
function part(parent, sx, sy, sz, x = 0, y = 0, z = 0, rx = 0) { const m = new THREE.Mesh(ball, unseen); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.x = rx; m.layers.set(PART_LAYER); m.userData.part = true; parent.add(m); return m; } // what bullets and your eyes hit: simple lumps instead of thousands of triangles
export const hasAnimal = (k) => !!head?.models.has(k);

// p: { kind, coat, antlers, antlerScale }
export function buildAnimal(p) {
  materials(); const s = shape(p.kind), { j, info } = s, { L, H, G, W, T } = info, root = new THREE.Group(), B = {}, g = (name, parent, from) => { const o = new THREE.Group(); o.position.copy(j[name]).sub(from ? j[from] : j.zero ||= new THREE.Vector3()); o.name = name; parent.add(o); return (B[name] = o); };
  const body = g('body', root), neck = g('neck', body, 'body'), hd = g('head', neck, 'neck'), jaw = g('jaw', hd, 'head'), tail = g('tail', body, 'body'), tail2 = g('tail2', tail, 'tail'), legs = [], ears = [];
  for (const [k, side] of [['ear.L', 1], ['ear.R', -1]]) { const e = g(k, hd, 'head'); e.userData.side = side; ears.push(e); }
  for (const [f, sd, side] of [['f', 'R', -1], ['f', 'L', 1], ['b', 'R', -1], ['b', 'L', 1]]) {
    const n = (q) => f + q + '.' + sd, hip = g(n('hip'), body, 'body'), knee = g(n('knee'), hip, n('hip')), foot = g(n('foot'), knee, n('knee')), a = knee.position, b = foot.position, l1 = Math.hypot(a.y, a.z), l2 = Math.hypot(b.y, b.z), th = G * 0.2;
    part(hip, th, l1 * 0.62, th * 1.4, 0, a.y / 2, a.z / 2, Math.atan2(-a.z, -a.y)); part(knee, th * 0.6, l2 * 0.6, th * 0.7, 0, b.y / 2, b.z / 2, Math.atan2(-b.z, -b.y)); const y = j[n('foot')].y; part(foot, th * 0.6, y * 0.6, th * 0.9, 0, -y * 0.45, 0);
    legs.push({ hip, knee, foot, front: f === 'f', side, l1, l2, a1: Math.atan2(-a.z, -a.y), a2: Math.atan2(-b.z, -b.y), hy: j[n('hip')].y - H, hz: j[n('hip')].z, fy: y, fz: j[n('foot')].z });
  }
  part(body, W, G, L * 0.3, 0, 0, L * 0.14); part(body, W * 0.9, G * 0.92, L * 0.28, 0, 0.04 * G, -L * 0.24); const up = hd.position, nl = up.length(); part(neck, info.collar[4] * 1.05, nl * 0.62, info.collar[3] * 1.15, 0, up.y / 2, up.z / 2, Math.atan2(up.z, up.y)); part(hd, T * 0.22, T * 0.2, T * 0.26, 0, T * 0.02, 0); part(hd, T * 0.13, T * 0.13, T * 0.32, 0, -Math.sin(info.pitch) * T * 0.35, Math.cos(info.pitch) * T * 0.35, info.pitch);
  const bones = head.bones.map((k) => B[k]), sk = new PartSkeleton(bones, head.bones.map((k) => new THREE.Matrix4().makeTranslation(-j[k].x, -j[k].y, -j[k].z)), root), c = coat(p.kind, p.coat || '');
  const add = (geo, mat, name) => { const m = new THREE.SkinnedMesh(geo, mat); m.bindMode = THREE.DetachedBindMode; m.bind(sk, I4); m.boundingSphere = s.sphere; m.boundingBox = new THREE.Box3(); m.raycast = () => {}; m.name = name; m.castShadow = name !== 'fur'; m.userData.merged = true; root.add(m); return m; };
  add(c.skin, hide, 'skin'); const fur = add(c.fur, pelt, 'fur'); fur.userData.part = true; fur.visible = false; if (p.antlers) { const r = rack(p.kind, p.antlerScale || 1); if (r) add(r, hide, 'rack'); }
  hd.userData.ears = ears; const rig = root.userData.rig = { root, body, neck, head: hd, jaw, legs, tail, tail2, ears, fur, furLen: s.fur, H, L, G, W, T, legLen: H - G * 0.4, baseY: H, info, dog: info.fam === 'dog', paw: !['deer', 'bovine', 'horse'].includes(info.fam), neckY: neck.position.y, neckZ: neck.position.z, headY: hd.position.y, headZ: hd.position.z, p: { ...p, len: L, height: H, girth: G, neck: 0.4, head: T / L } };
  rig.p.neck = nl / L / 0.95; root.userData.mergedRig = true; return root;
}

// the outline from the side, for the shot card: triangles in the pose it was sculpted in (z = forward, y = up)
export function sideView(kind, antlers) { const s = shape(kind), r = antlers ? rack(kind, antlers) : null, tris = [{ p: s.attr.position.array, i: s.idx.array }]; if (r) tris.push({ p: r.attributes.position.array, i: r.index.array }); let z0 = 9, z1 = -9, y0 = 9, y1 = -9; for (const T of tris) for (let i = 0; i < T.p.length; i += 3) { z0 = Math.min(z0, T.p[i + 2]); z1 = Math.max(z1, T.p[i + 2]); y0 = Math.min(y0, T.p[i + 1]); y1 = Math.max(y1, T.p[i + 1]); } return { tris, z0, z1, y0, y1, body: s.j.body, L: s.info.L, G: s.info.G }; }
export const joint = (kind, bone) => shape(kind).j[bone];

// just the head and neck, for hanging on a wall (facing +z, cut off at z = 0)
const heads = new Map(); let still = null;
export function buildHead(kind) {
  materials(); if (!still) { still = hide.clone(); still.onBeforeCompile = hide.onBeforeCompile; still.customProgramCacheKey = hide.customProgramCacheKey; } let geos = heads.get(kind);
  if (!geos) {
    const s = shape(kind), c = coat(kind, '').skin, I = s.attr.skinIndex.array, W = s.attr.skinWeight.array, ok = new Set(['neck', 'head', 'jaw', 'ear.L', 'ear.R'].map((b) => head.bones.indexOf(b))), n = s.m.n, w = new Float32Array(n), idx = []; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) if (ok.has(I[i * 4 + k])) w[i] += W[i * 4 + k] / 255;
    const q = s.idx.array; for (let i = 0; i < q.length; i += 3) if (Math.min(w[q[i]], w[q[i + 1]], w[q[i + 2]]) > 0.35) idx.push(q[i], q[i + 1], q[i + 2]);
    const use = [...new Set(idx)], map = new Map(use.map((v, i) => [v, i])), tilt = new THREE.Matrix4().makeRotationX(kind === 'blackbear' ? 0.05 : 0.45), g = new THREE.BufferGeometry(), pick = (a) => { const N = a.itemSize, o = new a.array.constructor(use.length * N); use.forEach((v, i) => { for (let k = 0; k < N; k++) o[i * N + k] = a.array[v * N + k]; }); return new THREE.BufferAttribute(o, N, a.normalized); };
    for (const [k, a] of [...Object.entries(s.attr).filter(([k]) => !k.startsWith('skin')), ['color', c.attributes.color]]) g.setAttribute(k, pick(a)); g.setIndex(idx.map((v) => map.get(v))); geos = [g]; const r = rack(kind, 1); if (r) { const h = r.clone(); h.deleteAttribute('skinIndex'); h.deleteAttribute('skinWeight'); geos.push(h); }
    const nk = s.j.neck, hd = s.j.head, put = new THREE.Matrix4().makeTranslation(0, -0.1 * s.info.T, 0).multiply(tilt).multiply(new THREE.Matrix4().makeTranslation(0, -(nk.y * 0.35 + hd.y * 0.65), -(nk.z * 0.6 + hd.z * 0.4))); for (const x of geos) { x.applyMatrix4(put); x.computeBoundingSphere(); } heads.set(kind, geos);
  }
  const o = new THREE.Group(); for (const x of geos) o.add(new THREE.Mesh(x, still)); return o;
}

// a band round the neck that really fits. w: how wide the band is
export function fitCollar(rig, mat, { w = 0.02, t = 0.006 } = {}) {
  const [x, y, z, rd, rw, tilt] = rig.info.collar, gap = Math.min(0.012, rig.furLen * 0.45) + t * 0.4, r = (rd + rw) / 2 + gap, m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 28), mat); m.scale.set((rw + gap) / r, (rd + gap) / r, w / t / 2); m.position.set(x, y, z); m.rotation.x = tilt - Math.PI / 2; rig.neck.add(m);
  const at = new THREE.Vector3(0, 0, 0), fwd = new THREE.Vector3(0, -Math.sin(tilt), Math.cos(tilt)); m.userData.front = at.set(x, y, z).addScaledVector(fwd, rd + gap + t); m.userData.fwd = fwd; return m; // front: the spot under the chin where a tag hangs
}
