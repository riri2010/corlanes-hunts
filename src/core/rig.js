// Fewer draw calls for anything built from many small parts (people, animals, vehicles).
// mergeRig() turns a model's 25-50 separate meshes into one skinned mesh per kind of material. The original parts stay where they are and
// act as the bones, so every animation, hidden hat and spinning wheel keeps working. They just aren't drawn one by one any more.
import * as THREE from 'three';

export const PART_LAYER = 7; // the original parts live on this layer: no camera sees it, but bullets and the interact ray do
const cache = new Map(), _inv = new THREE.Matrix4(), _m = new THREE.Matrix4(), _box = new THREE.Box3(), _b = new THREE.Box3(), _s = new THREE.Vector3();
export const solid = new THREE.MeshStandardMaterial({ vertexColors: true }); // colour and shine per vertex: all plain-coloured parts share this one material
solid.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aShine; varying vec2 vShine;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShine = aShine;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vShine;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vShine.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vShine.y;');
};

export class PartSkeleton extends THREE.Skeleton {
  constructor(parts, inverses, root) { super(parts, inverses); this.root = root; this.t = new Float32Array(parts.length * 16); }
  update() { // part positions relative to the model, sent to the GPU only when something moved
    const { bones, boneInverses, boneMatrices, t, root } = this; _inv.copy(root.matrixWorld).invert(); let moved = false;
    for (let i = 0; i < bones.length; i++) {
      const b = bones[i]; let hid = null; for (let p = b; p && p !== root; p = p.parent) if (!p.visible) hid = p; const on = !hid;
      if (on) _m.multiplyMatrices(_inv, b.matrixWorld); else _m.multiplyMatrices(_inv, hid.parent.matrixWorld).setPosition(_s.copy(hid.position).applyMatrix4(_m)); // whatever is hidden doesn't keep its own place up to date, so go by what it hangs on
      if (on) _m.multiply(boneInverses[i]).toArray(t, i * 16); else { t.fill(0, i * 16, i * 16 + 16); t[i * 16 + 12] = _m.elements[12]; t[i * 16 + 13] = _m.elements[13]; t[i * 16 + 14] = _m.elements[14]; t[i * 16 + 15] = 1; } // hidden parts shrink to a dot at their joint
    }
    for (let i = 0; i < t.length; i++) if (Math.abs(boneMatrices[i] - t[i]) > 1e-5) { moved = true; break; }
    if (moved) { boneMatrices.set(t); if (this.boneTexture) this.boneTexture.needsUpdate = true; }
  }
}
const plain = (m, own) => m.type === 'MeshStandardMaterial' && !own.has(m) && !m.transparent && !m.map && !m.normalMap && !m.vertexColors && !m.flatShading && m.side === THREE.FrontSide && !m.emissive.getHex() && !m.alphaTest && m.opacity === 1 && !m.onBeforeCompile.toString().includes('uSnow');

// own: materials that change colour later (paint, lamps) and so must stay themselves. key: models with the same key share their merged geometry
export function mergeRig(root, { own = [], key = null } = {}) {
  own = new Set(own); root.updateMatrixWorld(true); const parts = [];
  root.traverse((o) => { const g = o.geometry, m = o.material; if (o !== root && o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && m && !Array.isArray(m) && m.type === 'MeshStandardMaterial' && !o.renderOrder && g.attributes.normal && !g.morphAttributes.position) parts.push(o); });
  if (parts.length < 3) return root;
  let c = key && cache.get(key); if (c && c.n !== parts.length) c = null;
  if (!c) {
    const groups = new Map(); parts.forEach((o, i) => { const k = plain(o.material, own) ? 'solid' : o.material.uuid; let g = groups.get(k); if (!g) groups.set(k, (g = [])); g.push(i); });
    _inv.copy(root.matrixWorld).invert(); _box.makeEmpty(); for (const o of parts) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); _box.union(_b.copy(o.geometry.boundingBox).applyMatrix4(_m.multiplyMatrices(_inv, o.matrixWorld))); }
    const sphere = _box.getBoundingSphere(new THREE.Sphere()); sphere.radius *= 1.25; c = { n: parts.length, sphere, groups: [] };
    for (const [k, ids] of groups) if (ids.length > 1 || k === 'solid') c.groups.push({ solid: k === 'solid', ids, geo: join(parts, ids, k === 'solid') });
    if (key) cache.set(key, c);
  }
  const used = new Set(c.groups.flatMap((g) => g.ids)); if (used.size < 2) return root;
  const sk = new PartSkeleton(parts, parts.map((o) => new THREE.Matrix4().makeScale(1 / (o.scale.x || 1), 1 / (o.scale.y || 1), 1 / (o.scale.z || 1))), root), I = new THREE.Matrix4();
  for (const g of c.groups) {
    const m = new THREE.SkinnedMesh(g.geo, g.solid ? solid : parts[g.ids[0]].material); m.bindMode = THREE.DetachedBindMode; m.bind(sk, I); m.boundingSphere = c.sphere; m.boundingBox = new THREE.Box3(); m.raycast = () => {}; m.name = 'merged'; m.userData.merged = true; root.add(m);
  }
  for (const i of used) { const l = parts[i].layers; l.set(PART_LAYER); parts[i].userData.part = true; }
  root.userData.mergedRig = true; return root;
}
function join(parts, ids, isSolid) {
  let nv = 0, ni = 0; for (const i of ids) { const g = parts[i].geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const first = parts[ids[0]].geometry, hasCol = isSolid || !!parts[ids[0]].material.vertexColors, hasUv = !isSolid && !!first.attributes.uv; const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), col = hasCol ? new Float32Array(nv * 3) : null, uv = hasUv ? new Float32Array(nv * 2) : null, shine = isSolid ? new Float32Array(nv * 2) : null; let v = 0, q = 0;
  for (const i of ids) {
    const o = parts[i], g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, m = o.material, n = P.count, s = o.scale;
    for (let k = 0; k < n; k++) {
      const w = v + k; pos[w * 3] = P.getX(k) * s.x; pos[w * 3 + 1] = P.getY(k) * s.y; pos[w * 3 + 2] = P.getZ(k) * s.z; _s.set(N.getX(k) / (s.x || 1), N.getY(k) / (s.y || 1), N.getZ(k) / (s.z || 1)).normalize(); nor[w * 3] = _s.x; nor[w * 3 + 1] = _s.y; nor[w * 3 + 2] = _s.z; si[w * 4] = i; sw[w * 4] = 255;
      if (uv && U) { uv[w * 2] = U.getX(k); uv[w * 2 + 1] = U.getY(k); } if (isSolid) { col[w * 3] = m.color.r; col[w * 3 + 1] = m.color.g; col[w * 3 + 2] = m.color.b; shine[w * 2] = m.roughness; shine[w * 2 + 1] = m.metalness; } else if (col) { if (C) { col[w * 3] = C.getX(k); col[w * 3 + 1] = C.getY(k); col[w * 3 + 2] = C.getZ(k); } else col.fill(1, w * 3, w * 3 + 3); }
    }
    const flip = s.x * s.y * s.z < 0; if (g.index) { const I = g.index.array; for (let k = 0; k < I.length; k += 3) { idx[q++] = v + I[k]; idx[q++] = v + I[k + (flip ? 2 : 1)]; idx[q++] = v + I[k + (flip ? 1 : 2)]; } } else for (let k = 0; k < n; k++) idx[q++] = v + k; v += n;
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); if (uv) G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (col) G.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (shine) G.setAttribute('aShine', new THREE.BufferAttribute(shine, 2));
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
    const ch = this.children; if (this._still && !late) { const p = this.position, k = p.x + p.z * 3 + p.y * 7 + this.quaternion.y * 11 + this.quaternion.x * 13 + this.quaternion.z * 17; if (k === this._stillK) return; this._stillK = k; }
    for (let i = 0; i < ch.length; i++) { const c = ch[i]; if (c.visible) c.updateMatrixWorld(force); else c._late = true; }
  };
  scene.updateMatrixWorld = function (force) { fast = true; try { P.updateMatrixWorld.call(this, force); } finally { fast = false; } };
}
