// Static batching: merge non-interactive building meshes that share a material into one mesh per
// material per 96 m cell. Cuts thousands of draw calls down to a few hundred while keeping frustum culling.
import * as THREE from 'three';

const CELL = 96;

// Merge the meshes inside one model (a vehicle body, a shop item) per material, in the model's local space.
// Objects in `skip` (and everything under them) are left alone, e.g. spinning wheels.
export function mergeChildren(root, skip = []) {
  root.updateMatrixWorld(true);
  const sk = new Set(); for (const o of skip) o?.traverse((c) => sk.add(c));
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(); const buckets = new Map();
  root.traverse((o) => {
    if (o === root || !o.isMesh || sk.has(o) || o.children.length) return;
    const m = o.material; if (!m || Array.isArray(m) || m.transparent || o.renderOrder || !o.geometry.attributes.normal) return;
    let p = o.parent, ok = true; while (p && p !== root) { if (!p.visible) { ok = false; break; } p = p.parent; } if (!ok || !o.visible) return;
    const key = m.uuid + (o.castShadow ? 'c' : 'n'); let b = buckets.get(key); if (!b) buckets.set(key, (b = { mat: m, cast: o.castShadow, items: [] })); b.items.push(o);
  });
  for (const b of buckets.values()) {
    if (b.items.length < 2) continue;
    const mats = b.items.map((o) => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const mesh = new THREE.Mesh(mergeGeos(b.items.map((o) => o.geometry), mats), b.mat); mesh.castShadow = b.cast; mesh.receiveShadow = true;
    root.add(mesh); for (const o of b.items) o.parent.remove(o);
  }
  return root;
}
function mergeGeos(geos, mats) {
  const parts = geos.map((g, i) => { const c = g.index ? g.toNonIndexed() : g.clone(); c.applyMatrix4(mats[i]); return c; });
  const total = parts.reduce((a, g) => a + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2), col = parts.some((g) => g.attributes.color) ? new Float32Array(total * 3).fill(1) : null; let off = 0;
  for (const g of parts) { if (col && g.attributes.color) col.set(g.attributes.color.array, off * 3); const n = g.attributes.position.count; pos.set(g.attributes.position.array, off * 3); nor.set(g.attributes.normal.array, off * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array.subarray(0, n * 2), off * 2); off += n; g.dispose(); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeBoundingSphere(); return geo;
}

export function batchStatic(root, exclude) { const it = batchSteps(root, exclude); let r; do r = it.next(); while (!r.done); return r.value; }
export function* batchSteps(root, exclude) {
  root.updateMatrixWorld(true);
  const skip = new Set();
  for (const o of exclude) if (o) o.traverse((c) => skip.add(c));
  const buckets = new Map(); const victims = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || skip.has(o) || o.children.length) return;
    const m = o.material; if (!m || Array.isArray(m) || m.transparent || m.vertexColors || o.renderOrder) return;
    const geo = o.geometry; if (!geo.attributes.position || !geo.attributes.normal || geo.morphAttributes.position) return;
    // anything under a hidden or explicitly dynamic parent stays as-is
    let p = o, ok = true; while (p && p !== root) { if (!p.visible || p.userData.dynamic) { ok = false; break; } p = p.parent; } if (!ok) return;
    const wp = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
    const key = `${m.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}|${Math.floor(wp.x / CELL)},${Math.floor(wp.z / CELL)}`;
    let b = buckets.get(key); if (!b) { b = { mat: m, cast: o.castShadow, recv: o.receiveShadow, items: [] }; buckets.set(key, b); }
    b.items.push(o); victims.push(o);
  });
  let made = 0, removed = 0;
  for (const b of buckets.values()) {
    if (b.items.length < 2) continue; yield;
    let total = 0; const parts = [];
    for (const o of b.items) { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld); parts.push(g); total += g.attributes.position.count; }
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2); let off = 0;
    for (const g of parts) {
      const n = g.attributes.position.count; pos.set(g.attributes.position.array, off * 3); nor.set(g.attributes.normal.array, off * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array.subarray(0, n * 2), off * 2);
      off += n; g.dispose();
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, b.mat); mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    root.add(mesh); made++;
    for (const o of b.items) { o.parent.remove(o); removed++; }
  }
  return { made, removed };
}
