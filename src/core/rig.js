// Fewer draw calls for anything built from many small parts (people, animals, vehicles).
// mergeRig() turns a model's 25-50 separate meshes into one skinned mesh per kind of material. The original parts stay where they are and
// act as the bones, so every animation, hidden hat and spinning wheel keeps working. They just aren't drawn one by one any more.
import * as THREE from 'three';

export const DRAW = { on: false, proj: false, flat: false }, NONE = []; // on: the picture is being made. proj: positions are done, three.js is collecting what to draw
// three.js looks at every object in the scene each frame. For groups where most children never get drawn, it is handed a short list instead (the real list is there at all other times)
export function slim(root, pick, still = false) {
  let kids = root.children, few = null, n = -1; root._slimT = 0; root._slimStill = still;
  const list = () => { if (n !== kids.length || --root._slimT < 0) { few = kids.filter(pick); n = kids.length; root._slimT = 90 + (root.id % 40); } return few; }; root._short = list;
  Object.defineProperty(root, 'children', { configurable: true, get() { return DRAW.flat ? NONE : (still ? DRAW.on : DRAW.proj) ? list() : kids; }, set(v) { kids = v; n = -1; } });
}
export const hasOwnDraw = (c) => { let y = false; c.traverse((o) => { if ((o.isMesh || o.isSprite || o.isPoints || o.isLine || o.isLight === false) && !(o.userData.part && !o._loose) && o.layers.mask !== 1 << PART_LAYER) y = true; }); return y; };

export const PART_LAYER = 7; // the original parts live on this layer: no camera sees it, but bullets and the interact ray do
const cache = new Map(), _inv = new THREE.Matrix4(), _m = new THREE.Matrix4(), _box = new THREE.Box3(), _b = new THREE.Box3(), _s = new THREE.Vector3(), _w = new THREE.Vector3();

// ---------------------------------------------------------------- pictures used on models: each is one page of a single texture
const PAGES = 40, SIZE = 256, pageOf = new Map(), pc = document.createElement('canvas'); pc.width = pc.height = SIZE; const pg = pc.getContext('2d', { willReadFrequently: true });
const book = new THREE.DataArrayTexture(new Uint8Array(SIZE * SIZE * 4 * PAGES).fill(255), SIZE, SIZE, PAGES);
Object.assign(book, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 2, needsUpdate: true }); book.addLayerUpdate(0);
export function page(tex) { // -1: full, or the picture isn't there yet. Page 0 is plain white
  const img = tex?.image; if (!tex) return 0; if (!img || !(img.width > 0) || tex.isDataTexture) return -1; if (pageOf.has(img)) return pageOf.get(img); const n = pageOf.size + 1; if (n >= PAGES) return -1;
  pg.setTransform(1, 0, 0, -1, 0, SIZE); pg.clearRect(0, 0, SIZE, SIZE); pg.imageSmoothingQuality = 'high'; pg.drawImage(img, 0, 0, SIZE, SIZE); book.image.data.set(pg.getImageData(0, 0, SIZE, SIZE).data, n * SIZE * SIZE * 4); book.addLayerUpdate(n); book.needsUpdate = true; pageOf.set(img, n); return n;
}

// ---------------------------------------------------------------- the one material all models share
// Each bone's matrix has four unused numbers. They carry the part's colour, glow, glow strength and opacity, so paint, lamps and glass can change at any time without a draw call of their own.
const pack = (c) => { const f = (v) => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, v)) * 255))); return f(c.r) * 65536 + f(c.g) * 256 + f(c.b); }, WHITE = 16777215;
function shared(glass) {
  const m = new THREE.MeshLambertMaterial(glass ? { transparent: true, depthWrite: false, side: THREE.DoubleSide } : {});
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPages = { value: book };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCol; attribute vec3 aUvl; varying vec4 vCol; varying vec3 vUvl, vGlow; vec3 unpk(float f) { vec3 c = vec3(floor(f / 65536.0), floor(mod(f, 65536.0) / 256.0), mod(f, 256.0)) / 255.0; return c * c; }')
      .replace('#include <skinbase_vertex>', 'mat4 B0 = getBoneMatrix(skinIndex.x); vCol = vec4(unpk(B0[0].w) * aCol.rgb * aCol.rgb, B0[3].w); vGlow = unpk(B0[1].w) * B0[2].w; vUvl = aUvl; if (skinWeight.y > 0.0) B0 = B0 * skinWeight.x + getBoneMatrix(skinIndex.y) * skinWeight.y;')
      .replace('#include <skinnormal_vertex>', 'objectNormal = mat3(B0) * objectNormal;').replace('#include <skinning_vertex>', 'transformed = (B0 * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2DArray uPages; varying vec4 vCol; varying vec3 vUvl, vGlow;')
      .replace('#include <map_fragment>', `diffuseColor = vCol; vec3 glow = vGlow; if (vUvl.z > 0.5) { vec4 pq = texture(uPages, vec3(vUvl.xy, floor(vUvl.z + 0.5))); diffuseColor${glass ? '' : '.rgb'} *= pq${glass ? '' : '.rgb'}; glow *= pq.rgb; }`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = glow;');
  };
  m.customProgramCacheKey = () => 'rig' + (glass ? 1 : 0); return m;
}
export const solid = shared(false), clear = shared(true);

export const eye = new THREE.Vector3(); // where the camera is
const addPlain = THREE.Object3D.prototype.add;
export class PartSkeleton extends THREE.Skeleton {
  // Works out where the parts are relative to the model by itself, and only for parts that moved, so three.js can leave them alone (root._lazy, see fastScene)
  constructor(parts, inverses, root) {
    super(parts, inverses); this.root = root; this.mats = null; this.n = root.id; this.lod = null; this.nodes = null; root._lazy = true;
    for (const p of parts) for (let q = p; q && q !== root; q = q.parent) if (!Object.hasOwn(q, 'add')) q.add = function (...o) { root._slimT = 0; for (let g = this; g && g !== root; g = g.parent) g._slimT = 0; return addPlain.apply(this, o); }; // something was hung on it: that does need drawing
  }
  build() { // every joint and part between the model and its parts, parents first
    const { root, bones } = this, at = new Map(), N = (this.nodes = []); const visit = (o) => { if (o === root) return -1; if (!o) return -2; if (at.has(o)) return at.get(o); const up = visit(o.parent); at.set(o, N.length); N.push({ o, p: o.parent, up, m: new THREE.Matrix4(), v: new Float64Array(10).fill(NaN), on: up !== -2, was: null, moved: false }); return N.length - 1; };
    this.of = bones.map((b) => { let q = b; while (q && q !== root) q = q.parent; return q ? visit(b) : -1; }); this.look = bones.map(() => new Float64Array(8).fill(NaN));
  }
  update() {
    const { bones, boneInverses, boneMatrices: t, root, mats } = this; this.n++; const e = root.matrixWorld.elements, far = Math.hypot(e[12] - eye.x, e[13] - eye.y, e[14] - eye.z); root._far = far; if (this.nodes && (root._still ? this.n % 10 : far > 50 && this.n % (far > 120 ? 4 : 2))) return;
    if (this.lod) { const g = far > 22 ? this.lod.far : this.lod.near; if (this.lod.mesh.geometry !== g) this.lod.mesh.geometry = g; }
    if (!this.nodes) this.build(); const N = this.nodes; let moved = false;
    for (let i = 0; i < N.length; i++) {
      const n = N[i], o = n.o, v = n.v, a = o.position, q = o.quaternion, s = o.scale; if (o.parent !== n.p) { this.nodes = null; return this.update(); }
      const u = n.up >= 0 ? N[n.up] : null, on = o.visible && (!u || u.on); n.moved = on !== n.was || !!(u && u.moved); n.on = on; n.was = on; if (!on) continue;
      if (v[0] !== a.x || v[1] !== a.y || v[2] !== a.z || v[3] !== q.x || v[4] !== q.y || v[5] !== q.z || v[6] !== q.w || v[7] !== s.x || v[8] !== s.y || v[9] !== s.z) { v[0] = a.x; v[1] = a.y; v[2] = a.z; v[3] = q.x; v[4] = q.y; v[5] = q.z; v[6] = q.w; v[7] = s.x; v[8] = s.y; v[9] = s.z; o.updateMatrix(); n.moved = true; }
      if (n.moved) { if (u) n.m.multiplyMatrices(u.m, o.matrix); else n.m.copy(o.matrix); }
    }
    const paint = mats && (this.n % 4 === 0 || this.first !== false); this.first = false;
    for (let i = 0; i < bones.length; i++) {
      const b = bones[i], n = N[this.of[i]], k = i * 16, L = this.look[i], move = n && n.moved, m = mats && mats[i].material;
      if (m && paint && b._map !== undefined && (m.map !== b._map || (m.map && m.map.version !== b._ver)) && !b._loose) { b._loose = true; for (let g = b; g; g = g === root ? null : g.parent) g._slimT = 0; b.layers.enable(0); L[0] = NaN; t.fill(0, k, k + 16); moved = true; } // its picture changed: draw it by itself
      if (b._loose) continue; if (!n || !n.on) { if (move || !n) { if (t[k] || t[k + 5] || t[k + 10] || t[k + 15]) moved = true; t.fill(0, k, k + 16); L[0] = NaN; } continue; }
      if (move) { const c = t[k + 3], g = t[k + 7], j = t[k + 11], y = t[k + 15]; _m.multiplyMatrices(n.m, boneInverses[i]).toArray(t, k); t[k + 3] = c; t[k + 7] = g; t[k + 11] = j; t[k + 15] = y; moved = true; }
      if (!m) { if (move) { t[k + 3] = WHITE; t[k + 7] = t[k + 11] = 0; t[k + 15] = 1; } continue; } if (!paint && L[0] === L[0]) continue;
      const c = m.color, g = m.emissive, I = g ? m.emissiveIntensity : 0, op = m.transparent ? m.opacity : 1; if (L[0] === c.r && L[1] === c.g && L[2] === c.b && L[3] === I && L[4] === op && (!g || (L[5] === g.r && L[6] === g.g && L[7] === g.b))) continue;
      L[0] = c.r; L[1] = c.g; L[2] = c.b; L[3] = I; L[4] = op; if (g) { L[5] = g.r; L[6] = g.g; L[7] = g.b; } moved = true;
      if (m.isMeshBasicMaterial) { t[k + 3] = 0; t[k + 7] = pack(c); t[k + 11] = 1; } else { t[k + 3] = pack(c); t[k + 7] = g ? pack(g) : 0; t[k + 11] = I; } t[k + 15] = op;
    }
    if (moved && this.boneTexture) this.boneTexture.needsUpdate = true;
  }
}
// rays need the real positions of the parts
{ const R = THREE.Raycaster.prototype, all = R.intersectObjects; R.intersectObjects = function (list, deep, out) { for (const o of list) if (o._lazy || o.children.some((c) => c._lazy)) o.updateWorldMatrix(true, true); return all.call(this, list, deep, out); }; }
const kindOf = (o) => { const m = o.material; if (Object.hasOwn(m, 'onBeforeCompile') || m.normalMap || m.flatShading || m.alphaTest || m.polygonOffset || m.blending !== THREE.NormalBlending || !m.depthTest || page(m.map) < 0) return m.uuid; return m.transparent ? 'clear' : 'solid'; };

// key: models with the same key share their merged geometry
export function mergeRig(root, { key = null, least = 2 } = {}) {
  pending.delete(root); root.updateMatrixWorld(true); const parts = [];
  (function each(o, f) { f(o); for (const c of o.children) if (!c.userData.noMerge && !c._skip && !c.userData.bake) each(c, f); })(root, (o) => { const g = o.geometry, m = o.material; if (o !== root && o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && m && !Array.isArray(m) && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshBasicMaterial) && (!o.renderOrder || m.transparent) && g.attributes.normal && !g.morphAttributes.position && g.attributes.position.usage === THREE.StaticDrawUsage && !o.userData.dynamic && !o.userData.part) parts.push(o); });
  if (parts.length < least) return root;
  if (key) { let h = parts.length; parts.forEach((o, i) => { const s = o.scale; h += (i + 1) * (o.geometry.attributes.position.count + s.x * 1.3 + s.y * 1.7 + s.z * 1.9 + (o.material.transparent ? 0.5 : 0) + o.material.side * 0.21); }); let K = cache.get(key); if (!K) cache.set(key, (K = new Map())); key = { K, h: Math.round(h * 100) }; }
  let c = key && key.K.get(key.h);
  if (!c) {
    const groups = new Map(); parts.forEach((o, i) => { const k = kindOf(o); let g = groups.get(k); if (!g) groups.set(k, (g = [])); g.push(i); });
    _inv.copy(root.matrixWorld).invert(); _box.makeEmpty(); for (const o of parts) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); _box.union(_b.copy(o.geometry.boundingBox).applyMatrix4(_m.multiplyMatrices(_inv, o.matrixWorld))); }
    const sphere = _box.getBoundingSphere(new THREE.Sphere()); sphere.radius *= 1.25; c = { n: parts.length, sphere, groups: [] };
    for (const [k, ids] of groups) { const all = k === 'solid' || k === 'clear'; if (ids.length > 1 || all) c.groups.push({ kind: k, ids, geo: all ? pool(parts, ids) : join(parts, ids) }); }
    if (key) key.K.set(key.h, c);
  }
  const used = new Set(c.groups.flatMap((g) => g.ids)); if (used.size < 2) return root;
  const sk = new PartSkeleton(parts, parts.map((o) => new THREE.Matrix4().makeScale(1 / (o.scale.x || 1), 1 / (o.scale.y || 1), 1 / (o.scale.z || 1))), root), I = new THREE.Matrix4(); sk.mats = parts;
  const made = [], all = new Set(c.groups.filter((g) => g.kind === 'solid' || g.kind === 'clear').flatMap((g) => g.ids)); let mask = 0;
  for (const g of c.groups) {
    const m = new THREE.SkinnedMesh(g.geo, g.kind === 'solid' ? solid : g.kind === 'clear' ? clear : parts[g.ids[0]].material); m.bindMode = THREE.DetachedBindMode; m.bind(sk, I); m.boundingSphere = c.sphere; m.boundingBox = new THREE.Box3(); m.raycast = () => {}; m.name = 'merged'; m.userData.merged = true; if (g.kind === 'clear') m.renderOrder = 3; made.push(m); root.add(m);
  }
  for (const i of used) { const o = parts[i]; mask |= o.layers.mask; o.layers.set(PART_LAYER); o.userData.part = true; if (all.has(i)) { o._map = o.material.map; o._ver = o._map ? o._map.version : 0; } }
  for (const m of made) m.layers.mask = mask & ~(1 << PART_LAYER);
  if (!root.userData.mergedRig) (function thin(o) { if (o.isMesh && o !== root || o._short) return; if (o === root || o.children.length > 3) slim(o, hasOwnDraw); for (const c of o.children) thin(c); })(root);
  root.userData.mergedRig = true; return root;
}

// Whatever is put into the scene gets merged just before it is first drawn, once everything has been hung on it
const pending = new Map(), KEEP = new Set(['terrain', 'roads', 'water', 'vegetation', 'backdrop', 'swampLife']);
export const mergeSoon = (root, key) => { pending.set(root, key); return root; };
export function watchAdds(holder) { const add = holder.add; for (const c of holder.children) if (!pending.has(c)) pending.set(c, null); holder.add = function (...o) { for (const c of o) if (!pending.has(c)) pending.set(c, null); return add.apply(this, o); }; }
export function mergeNew() {
  if (!pending.size) return; for (const [root, key] of [...pending]) { pending.delete(root); if (root.isLight || root.isLight === false || root.isCamera || KEEP.has(root.name) || root.userData.noMerge || root.userData.bake || root.userData.h) continue; let ok = true; if (!key) root.traverse((o) => { if (o.isInstancedMesh || o.userData.bake) ok = false; }); if (ok) mergeRig(root, { key, least: key ? 2 : 3 }); }
}
// packed geometry for the shared material. v: arrays of numbers per corner
export function packGeometry({ p, n, c, uv, si, sw, ix }) {
  const G = new THREE.BufferGeometry(), nv = p.length / 3, N = new Int8Array(nv * 4), C = new Uint8Array(nv * 4), W = new Uint8Array(nv * 4), S = new Uint8Array(nv * 4);
  for (let i = 0; i < nv; i++) { for (let e = 0; e < 3; e++) { N[i * 4 + e] = Math.round(n[i * 3 + e] * 127); C[i * 4 + e] = Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, c[i * 3 + e])) * 255))); } C[i * 4 + 3] = 255; const a = Math.round(sw[i * 2] * 255); W[i * 4] = a; W[i * 4 + 1] = sw[i * 2 + 1] > 0 ? 255 - a : 0; S[i * 4] = si[i * 2]; S[i * 4 + 1] = si[i * 2 + 1]; }
  G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); G.setAttribute('aCol', new THREE.BufferAttribute(C, 4, true)); G.setAttribute('aUvl', new THREE.BufferAttribute(new Float32Array(uv), 3)); G.setAttribute('skinIndex', new THREE.BufferAttribute(S, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true));
  G.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), 1)); return G;
}
function pool(parts, ids) {
  const d = { p: [], n: [], c: [], uv: [], si: [], sw: [], ix: [] };
  for (const i of ids) {
    const o = parts[i], g = o.geometry, A = g.attributes, m = o.material, s = o.scale, L = page(m.map), VC = m.vertexColors ? A.color : null, tm = m.map ? (m.map.updateMatrix(), m.map.matrix) : null, cnt = A.position.count, flip = s.x * s.y * s.z < 0, two = !m.transparent && m.side === THREE.DoubleSide, back = m.side === THREE.BackSide && !m.transparent;
    for (const side of two ? [1, -1] : [back ? -1 : 1]) { const v = d.p.length / 3, turn = (side < 0) !== flip;
      for (let k = 0; k < cnt; k++) {
        d.p.push(A.position.getX(k) * s.x, A.position.getY(k) * s.y, A.position.getZ(k) * s.z); _s.set(A.normal.getX(k) / (s.x || 1), A.normal.getY(k) / (s.y || 1), A.normal.getZ(k) / (s.z || 1)).normalize().multiplyScalar(side); d.n.push(_s.x, _s.y, _s.z);
        if (VC) d.c.push(VC.getX(k), VC.getY(k), VC.getZ(k)); else d.c.push(1, 1, 1); if (tm && A.uv) { _w.set(A.uv.getX(k), A.uv.getY(k), 1).applyMatrix3(tm); d.uv.push(_w.x, _w.y, L); } else d.uv.push(0, 0, L); d.si.push(i, 0); d.sw.push(1, 0);
      }
      const I = g.index, ni = I ? I.count : cnt; for (let k = 0; k + 2 < ni; k += 3) { const a = I ? I.getX(k) : k, b = I ? I.getX(k + 1) : k + 1, e = I ? I.getX(k + 2) : k + 2; d.ix.push(v + a, v + (turn ? e : b), v + (turn ? b : e)); } }
  }
  return packGeometry(d);
}
function join(parts, ids) { // parts with a material of their own (fur)
  let nv = 0, ni = 0; for (const i of ids) { const g = parts[i].geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const first = parts[ids[0]].geometry, hasCol = !!parts[ids[0]].material.vertexColors, hasUv = !!first.attributes.uv; const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), col = hasCol ? new Float32Array(nv * 3) : null, uv = hasUv ? new Float32Array(nv * 2) : null; let v = 0, q = 0;
  for (const i of ids) {
    const o = parts[i], g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, n = P.count, s = o.scale;
    for (let k = 0; k < n; k++) {
      const w = v + k; pos[w * 3] = P.getX(k) * s.x; pos[w * 3 + 1] = P.getY(k) * s.y; pos[w * 3 + 2] = P.getZ(k) * s.z; _s.set(N.getX(k) / (s.x || 1), N.getY(k) / (s.y || 1), N.getZ(k) / (s.z || 1)).normalize(); nor[w * 3] = _s.x; nor[w * 3 + 1] = _s.y; nor[w * 3 + 2] = _s.z; si[w * 4] = i; sw[w * 4] = 255;
      if (uv && U) { uv[w * 2] = U.getX(k); uv[w * 2 + 1] = U.getY(k); } if (col) { if (C) { col[w * 3] = C.getX(k); col[w * 3 + 1] = C.getY(k); col[w * 3 + 2] = C.getZ(k); } else col.fill(1, w * 3, w * 3 + 3); }
    }
    const flip = s.x * s.y * s.z < 0; if (g.index) { const I = g.index.array; for (let k = 0; k < I.length; k += 3) { idx[q++] = v + I[k]; idx[q++] = v + I[k + (flip ? 2 : 1)]; idx[q++] = v + I[k + (flip ? 1 : 2)]; } } else for (let k = 0; k < n; k++) idx[q++] = v + k; v += n;
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); if (uv) G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (col) G.setAttribute('color', new THREE.BufferAttribute(col, 3));
  G.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); G.setIndex(new THREE.BufferAttribute(idx, 1)); return G;
}

// Every frame three.js works out where every object is, even hidden ones. This skips whatever is hidden (it catches up when shown again)
// and, for models flagged `still` (parked vehicles), everything below them as long as the model itself hasn't moved.
export function fastScene(scene) {
  const P = THREE.Object3D.prototype, full = P.updateMatrixWorld; let fast = false;
  P.updateMatrixWorld = function (force) {
    if (!fast) return full.call(this, force);
    const late = this._late; if (late) { this._late = false; force = true; }
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate || force) { if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); this.matrixWorldNeedsUpdate = false; force = true; }
    const ch = this._lazy && this._short ? this._short() : this.children; if (this._still && !late) { const p = this.position, k = p.x + p.z * 3 + p.y * 7 + this.quaternion.y * 11 + this.quaternion.x * 13 + this.quaternion.z * 17; if (k === this._stillK) return; this._stillK = k; }
    for (let i = 0; i < ch.length; i++) { const c = ch[i]; if (c.visible) c.updateMatrixWorld(force); else c._late = true; }
  };
  scene.updateMatrixWorld = function (force) { fast = true; try { P.updateMatrixWorld.call(this, force); } finally { fast = false; DRAW.proj = DRAW.on; } };
}
