// Static baking. Buildings, furniture, shop goods and signs are thousands of small meshes with hundreds of materials. bakeStatic() copies them into a few
// big meshes per 128 m square that all share one material: plain colours go in the corners, and every picture is a layer of one of two texture arrays.
// The originals stay in the scene for the game to use (bullets, the look-at ray, "is it still there?") but are no longer drawn. A few of them are looked at
// each frame; one that has been moved, hidden, recoloured or removed is cut out of the big mesh and drawn by itself again from then on.
import * as THREE from 'three';
import { seasonUniforms } from '../core/shaders.js';
import { DRAW, slim } from '../core/rig.js';

const CELL = 128, ROOM = 10, PROPS = 3; // m: goods and props are drawn less far than buildings
export { DRAW } from '../core/rig.js';
const bakes = [], glowU = { value: new Float32Array([1, 0, 0, 0]) };
export const setGlow = (signs, lamps) => { glowU.value[0] = signs; glowU.value[1] = lamps; };

// `visible` as the game sees it, minus what is baked (only while drawing) or too far away
export function gate(o) {
  if (o._gated) return; o._gated = true; let want = o.visible; o._culled ||= false; o._skip ||= false;
  Object.defineProperty(o, 'visible', { configurable: true, get() { return want && !this._culled && !(this._skip && DRAW.on); }, set(v) { want = v; } });
  Object.defineProperty(o, '_want', { configurable: true, get() { return want; } });
}
const wanted = (o) => (o._gated ? o._want : o.visible);

// ---------------------------------------------------------------- pictures
class Book { // one texture array
  constructor(w, h) { this.w = w; this.h = h; this.pages = []; this.at = new Map(); this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h; this.g = this.c.getContext('2d', { willReadFrequently: true }); this.add(null); }
  add(img) { // page 0 is plain white
    const k = img || 'white'; if (this.at.has(k)) return this.at.get(k); const { g, w, h } = this; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
    if (img) { g.setTransform(1, 0, 0, -1, 0, h); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); } else { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }
    this.pages.push(g.getImageData(0, 0, w, h).data); this.at.set(k, this.pages.length - 1); return this.pages.length - 1;
  }
  texture() {
    const { w, h, pages } = this, d = new Uint8Array(w * h * 4 * pages.length); pages.forEach((p, i) => d.set(p, i * w * h * 4)); const t = new THREE.DataArrayTexture(d, w, h, pages.length);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; this.pages = null; return t;
  }
}
function material(kind, book) {
  const m = new THREE.MeshLambertMaterial(kind === 'glass' ? { transparent: true, depthWrite: false } : kind === 'cut' ? { alphaTest: 0.5 } : {}); if (kind === 'solid') m.defines = { SHEEN: '' };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBook = { value: book }; sh.uniforms.uGlow = glowU; sh.uniforms.uSnow = seasonUniforms.uSnow;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC, aE; attribute vec3 aUv; attribute float aSnow; varying vec3 vUvl, vE; varying vec4 vC; varying float vSnow; uniform vec4 uGlow; uniform float uSnow;')
      .replace('#include <uv_vertex>', 'vUvl = aUv; vSnow = uSnow * aSnow * smoothstep(0.55, 0.85, normal.y); vC = vec4(aC.rgb * aC.rgb, aC.a); vE = aE.rgb * aE.rgb * 4.0 * (aE.a < 0.2 ? 1.0 : aE.a < 0.6 ? uGlow.x : uGlow.y);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2DArray uBook; varying vec3 vUvl, vE; varying vec4 vC; varying float vSnow;')
      .replace('#include <map_fragment>', `vec4 page = texture(uBook, vec3(vUvl.xy, floor(vUvl.z + 0.5))); diffuseColor = vec4(page.rgb * vC.rgb, vC.a${kind === 'solid' ? '' : ' * page.a'}); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.94), vSnow);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vE * page.rgb;');
  };
  m.customProgramCacheKey = () => 'baked' + (kind === 'solid' ? 1 : 2); m.userData.baked = true; return m;
}

// Indoors most things hide behind shelves and counters, and lamps make every pixel dear. So rooms are first drawn as depth only: then each pixel is lit just once
const depthOnly = new THREE.ShaderMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, vertexShader: 'void main() { vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition; }', fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }' });

// ---------------------------------------------------------------- which meshes can be baked
const usable = (m) => m && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshBasicMaterial) && (!Object.hasOwn(m, 'onBeforeCompile') || m.userData.snow !== undefined) && !m.polygonOffset && !m.alphaMap && m.depthTest && m.blending === THREE.NormalBlending && m.fog && !m.wireframe
  && (!m.map || (m.map.image && (m.map.image.width || 0) > 0 && !(m.map.image.width > 400 && m.map.image.height > 300) && m.map.image.height <= 600 && !m.map.isVideoTexture && !m.map.channel));
const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _n3 = new THREE.Matrix3(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _s = new THREE.Sphere(), _box = new THREE.Box3();
const b8 = (x) => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, x)) * 255))), i8 = (x) => Math.max(-127, Math.min(127, Math.round(x * 127)));

class Bucket {
  constructor(key, kind, book) { Object.assign(this, { key, kind, book, p: [], n: [], u: [], c: [], e: [], ix: [], items: [], far: 0, room: null }); }
}
// a number that changes when the object, or anything it hangs on, is moved, hidden or repainted. NaN: it's gone
function sign(o, root) {
  let s = 0, k = 1; for (let p = o; p !== root; p = p.parent) { if (!p) return NaN; if (!wanted(p)) return -1; const a = p.position, q = p.quaternion, z = p.scale; s += k * (a.x + a.y * 1.31 + a.z * 1.73 + q.x * 7.1 + q.y * 11.3 + q.z * 13.7 + q.w * 3.3 + z.x * 0.71 + z.y * 0.57 + z.z * 0.43); k *= 1.37; }
  const M = o.material; if (Array.isArray(M)) return s; s += M.id * 0.013 + M.color.r * 3.1 + M.color.g * 5.3 + M.color.b * 7.7 + (M.map ? M.map.version * 0.37 : 0) + M.opacity; if (M.emissive) s += M.emissive.r * 2.1 + M.emissive.g * 3.7 + M.emissive.b * 4.3; return s;
}

export function batchStatic(root, exclude, opt) { const it = batchSteps(root, exclude, opt); let r; do r = it.next(); while (!r.done); return r.value; }
// opt.game: for the lists of signs and street lamps that glow at night, and the rooms (what is inside one is only drawn when you're near it)
export function* batchSteps(root, exclude = [], opt = {}) { // opt.hot: things that move now and then (doors), checked every frame
  root.updateMatrixWorld(true); const g = opt.game || window.game, skip = new Set(), signs = new Set(g?.glowSigns || []), lamps = new Set((g?.streetLamps || []).map((h) => h.material)), rooms = (g?.physics?.interiors || []).filter((r) => r.y1 !== undefined);
  for (const o of exclude) if (o) o.traverse((c) => skip.add(c)); _inv.copy(root.matrixWorld).invert(); const inv = _inv.clone(), books = [new Book(128, 128), new Book(512, 128)], buckets = new Map(), done = []; let seen = 0;
  const walk = [];
  (function go(o, ok) { for (const c of o.children) { if (skip.has(c) || c.userData.dynamic || c.userData.bakedMesh || !c.visible) continue; if (c.isMesh && !c.isInstancedMesh && !c.isSkinnedMesh && (!c.renderOrder || c.material.transparent) && c.layers.mask & 1 && c.geometry.attributes.position && !c.geometry.morphAttributes.position) walk.push(c); go(c, ok); } })(root);
  for (const o of walk) {
    const G = o.geometry, A = G.attributes, mats = Array.isArray(o.material) ? o.material : [o.material]; if (!A.normal || !mats.every(usable)) continue;
    if (++seen % 12 === 0) yield;
    const M = _m.multiplyMatrices(inv, o.matrixWorld).clone(), flip = M.determinant() < 0; _n3.getNormalMatrix(M); if (!G.boundingSphere) G.computeBoundingSphere(); _s.copy(G.boundingSphere).applyMatrix4(M); const at = _s.center, R = _s.radius; if (!(R < 90)) continue;
    let room = -1; if (R < 5) { if (!G.boundingBox) G.computeBoundingBox(); _box.copy(G.boundingBox).applyMatrix4(o.matrixWorld); const wx = (_box.min.x + _box.max.x) / 2, wz = (_box.min.z + _box.max.z) / 2; room = rooms.findIndex((r) => _box.min.y > r.y0 - 0.3 && _box.max.y < r.y1 + 1 && g.physics.inBox(r, wx, wz, -0.2 - Math.min(1.5, R * 0.5))); }
    const size = R < PROPS ? 'p' : 'b', tiny = room >= 0 && R < 0.3, cell = room >= 0 ? 'r' + room + (tiny ? 't' : '') + Math.floor(at.x / ROOM) + ',' + Math.floor(at.z / ROOM) : size + Math.floor(at.x / CELL) + ',' + Math.floor(at.z / CELL), parts = Array.isArray(o.material) ? G.groups : [{ start: 0, count: Infinity, materialIndex: 0 }], total = G.index ? G.index.count : A.position.count, cuts = [];
    for (const part of parts) {
      const m = mats[part.materialIndex || 0], img = m.map?.image, wide = img ? (img.width / img.height >= 1.5 || img.width > 260 ? 1 : 0) : 0, kind = m.transparent ? 'glass' : m.alphaTest > 0 ? 'cut' : 'solid', key = cell + kind + wide; if (!m) continue;
      let B = buckets.get(key); if (!B) { buckets.set(key, (B = new Bucket(key, kind, wide))); B.far = tiny ? 9 : size === 'p' ? 90 : 1e9; B.room = room >= 0 ? rooms[room] : null; }
      const layer = img ? books[wide].add(img) : 0; let tm = null, clampU = 0, clampV = 0; if (img) { m.map.updateMatrix(); tm = m.map.matrix.elements; if (m.map.wrapS === THREE.ClampToEdgeWrapping || m.map.repeat.x === 1) clampU = 0.5 / books[wide].w; if (m.map.wrapT === THREE.ClampToEdgeWrapping || m.map.repeat.y === 1) clampV = 0.5 / books[wide].h; }
      const basic = m.isMeshBasicMaterial, cls = signs.has(m) ? 102 : lamps.has(m) ? 255 : 0, em = m.emissive, k = cls ? 1 : m.emissiveIntensity ?? 1, col = basic ? [0, 0, 0, 0] : [m.color.r, m.color.g, m.color.b], glow = basic ? [m.color.r, m.color.g, m.color.b].map((v) => b8(v / 4)) : em ? [em.r, em.g, em.b].map((v) => b8(v * k / 4)) : [0, 0, 0], op = Math.round((m.transparent ? m.opacity : 1) * 255);
      const snow = Math.round((m.userData.snow || 0) * 127), from = part.start, to = Math.min(total, part.start + part.count), v0 = B.p.length / 3, i0 = B.ix.length, VC = m.vertexColors ? A.color : null, sides = m.side === THREE.DoubleSide ? [0, 1] : m.side === THREE.BackSide ? [1] : [0];
      const put = (i, back, nn) => {
        _v.fromBufferAttribute(A.position, i).applyMatrix4(M); if (nn) _n.copy(nn); else _n.fromBufferAttribute(A.normal, i).applyMatrix3(_n3).normalize(); if (back) _n.negate(); B.p.push(_v.x, _v.y, _v.z); B.n.push(i8(_n.x), i8(_n.y), i8(_n.z), snow);
        let u = A.uv ? A.uv.getX(i) : 0, w = A.uv ? A.uv.getY(i) : 0; if (tm) { const u2 = tm[0] * u + tm[3] * w + tm[6]; w = tm[1] * u + tm[4] * w + tm[7]; u = u2; if (clampU && u >= -0.001 && u <= 1.001) u = Math.min(1 - clampU, Math.max(clampU, u)); if (clampV && w >= -0.001 && w <= 1.001) w = Math.min(1 - clampV, Math.max(clampV, w)); }
        B.u.push(u, w, layer); if (VC) B.c.push(b8(col[0] * VC.getX(i)), b8(col[1] * VC.getY(i)), b8(col[2] * VC.getZ(i)), op); else B.c.push(b8(col[0]), b8(col[1]), b8(col[2]), op); B.e.push(glow[0], glow[1], glow[2], cls); return B.p.length / 3 - 1;
      };
      for (const back of sides) { const turn = !!back !== flip, map = new Map(), V = (i) => { let q = map.get(i); if (q === undefined) map.set(i, (q = put(i, back))); return q; };
        for (let t = from; t + 2 < to; t += 3) { const I = [0, 1, 2].map((q) => (G.index ? G.index.getX(t + q) : t + q)); let a, b, c;
          if (m.flatShading) { _a.fromBufferAttribute(A.position, I[0]).applyMatrix4(M); _b.fromBufferAttribute(A.position, I[1]).applyMatrix4(M).sub(_a); _c.fromBufferAttribute(A.position, I[2]).applyMatrix4(M).sub(_a); const nn = _b.cross(_c).normalize().clone(); if (flip) nn.negate(); [a, b, c] = I.map((i) => put(i, back, nn)); } else [a, b, c] = I.map(V);
          if (turn) B.ix.push(a, c, b); else B.ix.push(a, b, c); } }
      cuts.push({ B, i0, i1: B.ix.length, v0 });
    }
    if (cuts.length) done.push({ o, root, sig: sign(o, root), cuts, x: o.matrixWorld.elements[12], z: o.matrixWorld.elements[14] });
  }
  yield;
  // the big meshes
  const tex = books.map((b) => (b.pages.length > 1 || b.w === 128 ? b.texture() : null)), mats = {}, list = [];
  for (const B of buckets.values()) {
    if (!B.ix.length) continue; const G = new THREE.BufferGeometry(), nv = B.p.length / 3, mk = B.kind + B.book; G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.p), 3)); { const nb = new THREE.InterleavedBuffer(new Int8Array(B.n), 4); G.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 0, true)); G.setAttribute('aSnow', new THREE.InterleavedBufferAttribute(nb, 1, 3, true)); } G.setAttribute('aUv', new THREE.BufferAttribute(new Float32Array(B.u), 3));
    G.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(B.c), 4, true)); G.setAttribute('aE', new THREE.BufferAttribute(new Uint8Array(B.e), 4, true)); G.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(B.ix) : new Uint16Array(B.ix), 1)); G.computeBoundingSphere(); G.computeBoundingBox();
    const mesh = B.mesh = new THREE.Mesh(G, (mats[mk] ||= material(B.kind, tex[B.book]))); mesh.matrixAutoUpdate = false; mesh.name = 'baked'; mesh.userData.bakedMesh = true; mesh.raycast = () => {}; mesh.renderOrder = B.kind === 'glass' ? 2 : -5; const c = G.boundingSphere.center.clone().applyMatrix4(root.matrixWorld); let pre = null; if (false) { // no longer pays: pixels are cheap now that lamps are worked out per corner
      pre = new THREE.Mesh(G, depthOnly); pre.matrixAutoUpdate = false; pre.name = 'depth'; pre.userData.bakedMesh = true; pre.raycast = () => {}; pre.renderOrder = -10; pre.visible = false; } list.push({ mesh, pre, box: G.boundingBox.clone().applyMatrix4(root.matrixWorld), far: B.far, room: B.room, c });
    B.p = B.n = B.u = B.c = B.e = B.ix = null; yield;
  }
  // something hung on a baked thing later on (a trophy, an upgrade): that branch has to be looked at again
  const mine = new Map(done.map((d) => [d.o, d])), late = function (...a) { for (let p = this; p && p !== root; p = p.parent) { const d = mine.get(p); if (d && !d.out) release(d); else p._skip = false; } root._slimT = 0; return THREE.Object3D.prototype.add.apply(this, a); };
  for (const d of done) { gate(d.o); d.o._skip = true; d.o.add = late; }
  (function tidy(o) { let all = true; for (const c of o.children) { if (!tidy(c)) all = false; } if (o === root) return false; const ok = all && !skip.has(o) && !o.userData.dynamic && (o._skip || !(o.isMesh || o.isSprite || o.isPoints || o.isLine || o.isLight || o.isLight === false || o.isCamera)); if (ok) { gate(o); o._skip = true; o.add = late; } else if (o._gated) o._skip = !!o._skip && all; return ok; })(root); // groups with nothing left to draw are passed over whole
  for (const l of list) { root.add(l.mesh); if (l.pre) root.add(l.pre); } slim(root, (c) => !c._skip, true); const hotSet = new Set(opt.hot || []), hot = done.filter((d) => { for (let p = d.o; p && p !== root; p = p.parent) if (hotSet.has(p)) return true; return false; }), bake = { root, done, list, at: 0, hot }; bakes.push(bake); root.userData.bake = bake;
  return { made: list.length, removed: done.length, pages: books.map((b) => b.at.size) };
}

// ---------------------------------------------------------------- per frame
function release(d) { // cut one object out of its big mesh and let it be drawn by itself
  for (const { B, i0, i1, v0 } of d.cuts) { const ix = B.mesh.geometry.index; d.was ||= []; d.was.push(ix.array.slice(i0, i1)); ix.array.fill(v0, i0, i1); ix.addUpdateRange(i0, i1 - i0); ix.needsUpdate = true; } d.out = true;
  for (let p = d.o; p && p !== d.root; p = p.parent) { p._skip = false; p._late = true; } d.root._slimT = 0;
}
function restore(d) { d.cuts.forEach(({ B, i0, i1 }, k) => { const ix = B.mesh.geometry.index; ix.array.set(d.was[k], i0); ix.addUpdateRange(i0, i1 - i0); ix.needsUpdate = true; }); d.was = null; d.out = false; d.o._skip = true; }
function look(d) { const same = Math.abs(sign(d.o, d.root) - d.sig) < 2e-3; if (same === !d.out) return; if (same) restore(d); else release(d); }
// what's within reach is checked several times a second, the rest every few seconds
let near = [], nearAt = 0, px = 1e9, pz = 1e9;
export function watchBaked(cam, n = 30) {
  if (Math.hypot(cam.x - px, cam.z - pz) > 8) { px = cam.x; pz = cam.z; near = []; for (const b of bakes) if (b.root.visible) for (const d of b.done) if (Math.abs(d.x - px) < 30 && Math.abs(d.z - pz) < 30) near.push(d); }
  for (let k = 0; k < 60 && k < near.length; k++) look(near[nearAt = (nearAt + 1) % near.length]);
  for (const b of bakes) { if (!b.root.visible) continue; const L = b.done; for (const d of b.hot) look(d); for (let k = 0; k < n && k < L.length; k++) look(L[b.at = (b.at + 1) % L.length]); } }
// something was just used: check it and everything around it right away
export function checkBaked(obj) { let top = obj; while (top.parent && !top.parent.userData.bake) top = top.parent; const b = top.parent?.userData.bake; if (b) for (const d of b.done) { let p = d.o; while (p && p !== top) p = p.parent; if (p || !d.o.parent) look(d); } }
export function dropBaked(root) { const i = bakes.findIndex((b) => b.root === root); if (i >= 0) bakes.splice(i, 1); }
// far: how far buildings are drawn. room: the one you're standing in
export function cullBaked(cam, far, room) {
  for (const b of bakes) { if (!b.root.visible) continue; for (const l of b.list) { const B = l.box, d = Math.hypot(Math.max(B.min.x - cam.x, 0, cam.x - B.max.x), Math.max(B.min.z - cam.z, 0, cam.z - B.max.z)); l.mesh.visible = l.room ? d < l.far && (l.room === room || d < 14) : d < Math.min(l.far, far, room ? 120 : 1e9); if (l.pre) l.pre.visible = !!room && d < 1 && l.mesh.visible; } }
}

// ---------------------------------------------------------------- moving models
// Merge the meshes inside one model (a vehicle body, a shop item) per material, in the model's local space.
// Objects in `skip` (and everything under them) are left alone, e.g. spinning wheels.
export function mergeChildren(root, skip = []) {
  root.updateMatrixWorld(true);
  const sk = new Set(); for (const o of skip) o?.traverse((c) => sk.add(c));
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(); const buckets = new Map();
  root.traverse((o) => {
    if (o === root || !o.isMesh || sk.has(o) || o.children.length) return;
    const m = o.material; if (!m || Array.isArray(m) || m.transparent || m.vertexColors || o.renderOrder || !o.geometry.attributes.normal) return;
    let p = o.parent, ok = true; while (p && p !== root) { if (!p.visible) { ok = false; break; } p = p.parent; } if (!ok || !o.visible) return;
    const key = m.uuid; let b = buckets.get(key); if (!b) buckets.set(key, (b = { mat: m, items: [] })); b.items.push(o);
  });
  for (const b of buckets.values()) {
    if (b.items.length < 2) continue;
    const mesh = new THREE.Mesh(mergeGeos(b.items.map((o) => o.geometry), b.items.map((o) => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld))), b.mat);
    root.add(mesh); for (const o of b.items) o.parent.remove(o);
  }
  return root;
}
function mergeGeos(geos, mats) {
  let nv = 0, ni = 0; for (const g of geos) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, q = 0;
  geos.forEach((g, k) => { const A = g.attributes, n = A.position.count, M = mats[k], flip = M.determinant() < 0; _n3.getNormalMatrix(M);
    for (let i = 0; i < n; i++) { _v.fromBufferAttribute(A.position, i).applyMatrix4(M).toArray(pos, (v + i) * 3); _n.fromBufferAttribute(A.normal, i).applyMatrix3(_n3).normalize().toArray(nor, (v + i) * 3); if (A.uv) { uv[(v + i) * 2] = A.uv.getX(i); uv[(v + i) * 2 + 1] = A.uv.getY(i); } }
    const c = g.index ? g.index.count : n; for (let i = 0; i < c; i += 3) for (const e of flip ? [0, 2, 1] : [0, 1, 2]) ix[q++] = v + (g.index ? g.index.getX(i + e) : i + e); v += n; });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(ix, 1));
  geo.computeBoundingSphere(); return geo;
}
