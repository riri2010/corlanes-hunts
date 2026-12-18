// Forests, brush, rocks and near-player grass using chunked instancing.
import * as THREE from 'three';
import { srgb, mulberry32, hash2, smoothstep } from '../core/utils.js';
import { addSeason } from '../core/shaders.js';
import { SWAMP, TOWN, CUTBLOCKS, PLAINS, stripClear } from './layout.js';

function colored(geo, hex, vary = 0, seed = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo; const c = srgb(hex); const r = mulberry32(seed);
  const n = g.attributes.position.count; const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 3) { const v = 1 + (r() - 0.5) * vary; for (let k = 0; k < 3; k++) { col[(i + k) * 3] = c[0] * v; col[(i + k) * 3 + 1] = c[1] * v; col[(i + k) * 3 + 2] = c[2] * v; } }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv');
  return g;
}
export function mergeGeos(list) {
  let total = 0; for (const g of list) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3); let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.setAttribute('color', new THREE.BufferAttribute(col, 3));
  m.computeBoundingSphere(); return m;
}
const at = (g, x, y, z, rx = 0, rz = 0) => { if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };

// A ragged conifer whorl: cone whose rim is jittered in and out and droops at the branch tips,
// shaded dark in the core and lighter at the needle tips so the crown reads with depth.
function whorl(r, h, y, seg, seed, dark, light, droop = 0.22, ox = 0, oz = 0) {
  const g = new THREE.ConeGeometry(r, h, seg, 1, false).toNonIndexed(); const p = g.attributes.position; const rnd = mulberry32(seed);
  const D = srgb(dark), Lc = srgb(light); const col = new Float32Array(p.count * 3); const jit = new Map();
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), yy = p.getY(i), z = p.getZ(i); const rim = yy < -h / 2 + 1e-4 && Math.hypot(x, z) > r * 0.5; let t = 0.12;
    if (rim) { const key = Math.round(Math.atan2(z, x) * 100); let k = jit.get(key); if (k === undefined) { k = 0.72 + rnd() * 0.56; jit.set(key, k); } x *= k; z *= k; yy -= droop * h * (k - 0.6); t = 0.55 + (k - 0.72) * 0.8; }
    else if (yy < -h / 2 + 1e-4) t = 0.02; // underside / core
    p.setXYZ(i, x + ox, yy + y, z + oz);
    const v = 0.9 + rnd() * 0.2; col[i * 3] = (D[0] + (Lc[0] - D[0]) * t) * v; col[i * 3 + 1] = (D[1] + (Lc[1] - D[1]) * t) * v; col[i * 3 + 2] = (D[2] + (Lc[2] - D[2]) * t) * v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}
// lumpy foliage clump (pine crown, aspen leaves): jittered icosahedron, darker underneath
function clump(r, x, y, z, seed, dark, light) {
  const g = new THREE.IcosahedronGeometry(r, 0); const p = g.attributes.position; const rnd = mulberry32(seed);
  for (let i = 0; i < p.count; i++) { const s = 0.78 + rnd() * 0.44; p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.85, p.getZ(i) * s); }
  const ng = g.toNonIndexed(); const q = ng.attributes.position; const D = srgb(dark), Lc = srgb(light); const col = new Float32Array(q.count * 3);
  for (let i = 0; i < q.count; i++) { const t = Math.min(1, Math.max(0, q.getY(i) / r * 0.6 + 0.45)); const v = 0.9 + rnd() * 0.2; for (let k = 0; k < 3; k++) col[i * 3 + k] = (D[k] + (Lc[k] - D[k]) * t) * v; q.setXYZ(i, q.getX(i) + x, q.getY(i) + y, q.getZ(i) + z); }
  ng.setAttribute('color', new THREE.BufferAttribute(col, 3)); ng.deleteAttribute('uv'); ng.computeVertexNormals(); return ng;
}

export function treeGeometries() {
  // white spruce: narrow spire of drooping whorls
  const spruce = [colored(at(new THREE.CylinderGeometry(0.1, 0.32, 3.2, 6), 0, 1.6, 0), 0x3e2e22, 0.2, 2)];
  for (let k = 0; k < 7; k++) { const t = k / 7; spruce.push(whorl(2.25 * Math.pow(1 - t, 0.95) + 0.3, 2.9, 2.4 + k * 1.75, 8, k * 7 + 3, 0x142a1b, k > 4 ? 0x46664a : 0x3a5c3e, 0.24)); }
  spruce.push(whorl(0.32, 1.9, 14.6, 6, 91, 0x1d3a26, 0x47684b, 0.05));
  // lodgepole pine: tall clean bole, tufted crown up top
  const pine = [colored(at(new THREE.CylinderGeometry(0.12, 0.28, 11.5, 6), 0, 5.75, 0), 0x6b4a32, 0.15, 3)];
  [[1.5, 0.3, 8.8, 0.1], [1.3, -0.6, 10.2, 0.4], [1.25, 0.5, 11.2, -0.5], [0.95, -0.1, 12.5, 0.2], [0.55, 0.1, 13.6, 0]].forEach(([r, x, y, z], i) => pine.push(clump(r, x, y, z, i + 40, 0x22371f, 0x5a7a3e)));
  const aspenTrunk = [colored(at(new THREE.CylinderGeometry(0.09, 0.2, 10, 6, 4, true), 0, 5, 0), 0xd8d6c8, 0.35, 4)]; // mottled white bark
  aspenTrunk.push(colored(at(new THREE.CylinderGeometry(0.04, 0.06, 2.5, 4), 0.6, 8.5, 0, 0, -0.8), 0xb8b6aa));
  const aspenLeaf = [[1.8, 0, 9.2, 0], [1.45, 0.95, 10.5, 0.35], [1.35, -0.8, 11.2, -0.4], [1.15, 0.25, 12.3, 0.55], [0.9, -0.3, 13.1, -0.1]].map(([r, x, y, z], i) => clump(r, x, y, z, i + 20, 0x4a6a26, 0x8fb24c));
  const snag = [colored(at(new THREE.CylinderGeometry(0.07, 0.22, 8, 5), 0, 4, 0), 0x6e665c), colored(at(new THREE.CylinderGeometry(0.03, 0.05, 1.8, 3), 0.5, 5.5, 0, 0, -1.0), 0x6e665c), colored(at(new THREE.CylinderGeometry(0.03, 0.05, 1.4, 3), -0.4, 6.5, 0, 0, 1.1), 0x6e665c)];
  const bush = [colored(at(new THREE.IcosahedronGeometry(1, 0).scale(1.3, 0.75, 1.2), 0, 0.5, 0), 0x56702e, 0.35, 31), colored(at(new THREE.IcosahedronGeometry(0.7, 0), 0.8, 0.45, 0.3), 0x4d6a2a, 0.3, 32)];
  const rock = (() => { const g = new THREE.DodecahedronGeometry(1, 0); const p = g.attributes.position; const r = mulberry32(5); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.8 + r() * 0.4), p.getY(i) * (0.55 + r() * 0.3), p.getZ(i) * (0.8 + r() * 0.4)); g.computeVertexNormals(); return [colored(g, 0x7d7a72, 0.2, 7)]; })();
  const log = [colored(at(new THREE.CylinderGeometry(0.25, 0.32, 6, 6), 0, 0.28, 0, 0, Math.PI / 2), 0x5d4a36, 0.2, 8)];
  const stump = [colored(at(new THREE.CylinderGeometry(0.3, 0.38, 0.6, 7), 0, 0.3, 0), 0x6d5a40, 0.2, 9)];
  const sapling = [colored(at(new THREE.ConeGeometry(0.8, 2.2, 6), 0, 1.3, 0), 0x2f5034, 0.3, 10)];
  return {
    spruce: mergeGeos(spruce), pine: mergeGeos(pine), aspenTrunk: mergeGeos(aspenTrunk), aspenLeaf: mergeGeos(aspenLeaf),
    snag: mergeGeos(snag), bush: mergeGeos(bush), rock: mergeGeos(rock), log: mergeGeos(log), stump: mergeGeos(stump), sapling: mergeGeos(sapling),
  };
}
// Far versions (~10x fewer triangles): same silhouette and colour at a distance.
export function treeLodGeometries() {
  const spruce = [colored(at(new THREE.CylinderGeometry(0.1, 0.3, 2.4, 4, 1, true), 0, 1.2, 0), 0x3e2e22), colored(at(new THREE.ConeGeometry(2.4, 13.5, 6, 1, true), 0, 8.4, 0), 0x22402c, 0.2, 5)];
  const pine = [colored(at(new THREE.CylinderGeometry(0.12, 0.26, 10, 4, 1, true), 0, 5, 0), 0x6b4a32), colored(at(new THREE.IcosahedronGeometry(1.7, 0).scale(1, 1.6, 1), 0, 11, 0), 0x34502a, 0.2, 6)];
  const aspenTrunk = [colored(at(new THREE.CylinderGeometry(0.09, 0.2, 10, 4, 1, true), 0, 5, 0), 0xd8d6c8)];
  const aspenLeaf = [colored(at(new THREE.IcosahedronGeometry(2.1, 0).scale(1, 1.4, 1), 0, 11, 0), 0x6f9a3a, 0.2, 7)];
  return { spruce: mergeGeos(spruce), pine: mergeGeos(pine), aspenTrunk: mergeGeos(aspenTrunk), aspenLeaf: mergeGeos(aspenLeaf) };
}

export class Vegetation {
  constructor(game) {
    this.game = game; this.terrain = game.terrain; this.group = new THREE.Group(); this.group.name = 'vegetation';
    this.chunkSize = 250; this.chunks = new Map(); this.trees = []; // trees for collisions / bullets
    this.geos = treeGeometries(); this.lodGeos = treeLodGeometries(); this.lodDist = 150;
    const conifer = addSeason(new THREE.MeshLambertMaterial({ vertexColors: true }), { autumn: false, snowMin: 0.25, snowMax: 0.6, snowAmt: 0.9 });
    const decid = addSeason(new THREE.MeshLambertMaterial({ vertexColors: true }), { autumn: true, snowMin: 0.4, snowMax: 0.8 });
    const bark = addSeason(new THREE.MeshLambertMaterial({ vertexColors: true }), { autumn: false, snowMin: 0.7, snowMax: 0.95 });
    const rockM = addSeason(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), { autumn: false, snowMin: 0.5, snowMax: 0.8 });
    this.mats = { spruce: conifer, pine: conifer, sapling: conifer, aspenTrunk: bark, aspenLeaf: decid, snag: bark, bush: decid, rock: rockM, log: bark, stump: bark };
    this.leafMeshes = [];
  }

  chunkOf(x, z) { const cs = this.chunkSize, half = this.terrain.half; return Math.floor((x + half) / cs) + ',' + Math.floor((z + half) / cs); }
  add(kind, x, y, z, s, rot, sy = s) {
    const key = this.chunkOf(x, z); let ch = this.chunks.get(key);
    if (!ch) { const [cx, cz] = key.split(',').map(Number); ch = { key, cx: -this.terrain.half + (cx + 0.5) * this.chunkSize, cz: -this.terrain.half + (cz + 0.5) * this.chunkSize, items: {}, meshes: [] }; this.chunks.set(key, ch); }
    (ch.items[kind] ||= []).push([x, y, z, s, rot, sy]);
  }

  generate(physics) {
    const T = this.terrain, r = mulberry32(777), half = T.half, sp = 12, nrm = new THREE.Vector3();
    const N = T.noise;
    for (let gz = -half + 6; gz < half - 6; gz += sp) for (let gx = -half + 6; gx < half - 6; gx += sp) {
      const x = gx + (r() - 0.5) * sp * 0.95, z = gz + (r() - 0.5) * sp * 0.95;
      const se = T.swampEdge(x, z), swS = se < 30 ? T.inSwamp(x, z, 30) : null;
      const fd = swS ? (swS.deep ? 0.7 : 0.5) : T.forestDensity(x, z), roll = r(); // swamps always have their snags and scraggly spruce
      const inCut = T.inCutblock(x, z);
      if (inCut) { if (roll < 0.22) this.add('stump', x, T.heightAt(x, z) - 0.05, z, 0.8 + r() * 0.5, r() * 6); else if (roll < 0.36) this.add('sapling', x, T.heightAt(x, z), z, 0.6 + r() * 0.8, r() * 6); continue; }
      const scatter = 0.035;
      if (roll > fd * 0.88 + scatter) { if (roll > 0.985 && !T.inTown(x, z, 30)) { const h = T.heightAt(x, z); if (T.waterDepth(x, z) <= 0 && !this.blocked(x, z)) this.add('bush', x, h, z, 0.7 + r() * 0.8, r() * 6); } continue; }
      const h = T.heightAt(x, z); T.normalAt(x, z, nrm);
      if (nrm.y < 0.7 || h > 390 || (h > 300 && r() > 0.45)) continue;
      const wl = T.waterLevelAt(x, z); if (wl > -Infinity && h < wl + (swS ? 0.2 : 0.7)) continue;
      if (this.blocked(x, z)) continue;
      let kind;
      if (swS) kind = r() < (swS.deep ? 0.55 : 0.35) ? 'snag' : 'spruce';
      else {
        const aspenN = N[4](x / 160, z / 160);
        const wet = wl > -Infinity ? 1 : 0;
        if (aspenN > 0.28 && h < 240 && !wet) kind = 'aspen';
        else if (h > 170 || N[5](x / 300, z / 300) > 0.2) kind = r() < 0.6 ? 'pine' : 'spruce';
        else kind = r() < 0.7 ? 'spruce' : 'pine';
      }
      let s = 0.65 + r() * 0.65; if (h > 280) s *= 0.7; if (se < 0) s *= swS?.deep && kind === 'snag' ? 0.9 : 0.6;
      const rot = r() * Math.PI * 2;
      if (kind === 'aspen') { this.add('aspenTrunk', x, h - 0.1, z, s * 0.9, rot); this.add('aspenLeaf', x, h - 0.1, z, s * 0.9, rot); }
      else this.add(kind, x, h - 0.15, z, s, rot, s * (0.9 + r() * 0.25));
      physics.addTree(x, z, (kind === 'aspen' ? 0.22 : 0.3) * s + 0.08, kind);
      this.trees.push({ x, z, r: 0.3 * s, h: 12 * s });
      if (r() < 0.05) this.add('log', x + 3, T.heightAt(x + 3, z + 2), z + 2, 0.8 + r() * 0.4, r() * 6);
      if (r() < 0.08) this.add('bush', x + 4, T.heightAt(x + 4, z - 3), z - 3, 0.7 + r() * 0.6, r() * 6);
    }
    // rocks: more on slopes & mountains
    for (let i = 0; i < 2600; i++) {
      const x = (r() - 0.5) * 3100, z = (r() - 0.5) * 3100; const h = T.heightAt(x, z); T.normalAt(x, z, nrm);
      if (T.inTown(x, z, 40) || this.blocked(x, z) || T.waterDepth(x, z) > 0) continue;
      const likely = h > 200 || nrm.y < 0.85 ? 1 : 0.25; if (r() > likely) continue;
      const s = 0.4 + r() * r() * 3.2; this.add('rock', x, h - s * 0.25, z, s, r() * 6);
      if (s > 1.2) physics.addTree(x, z, s * 0.8, 'rock');
    }
    this.buildMeshes();
  }
  blocked(x, z) {
    const T = this.terrain; const rn = T.roadNear(x, z); if (rn && rn.d < rn.s.half + 4.5) return true;
    if (T.nearPad(x, z, 6) || T.onStrip(x, z, 8) || stripClear(x, z) < 24) return true; if (T.inTown(x, z, 10)) return true; if (T.inField(x, z)) return true;
    return false;
  }
  buildMeshes() {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    for (const ch of this.chunks.values()) {
      ch.near = []; ch.far = []; ch.lod = null;
      for (const [kind, list] of Object.entries(ch.items)) {
        const make = (geo, lod) => {
          const mesh = new THREE.InstancedMesh(geo, this.mats[kind], list.length);
          list.forEach(([x, y, z, s, rot, sy], i) => { e.set(0, rot, 0); q.setFromEuler(e); m4.compose(p.set(x, y, z), q, sc.set(s, sy, s)); mesh.setMatrixAt(i, m4); });
          mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere();
          mesh.castShadow = !lod && kind !== 'rock' && kind !== 'stump' && kind !== 'bush' && kind !== 'log'; mesh.receiveShadow = kind === 'rock' || kind === 'log';
          mesh.userData.kind = kind;
          if (kind === 'aspenLeaf' || kind === 'bush') this.leafMeshes.push({ mesh, kind });
          ch.meshes.push(mesh); this.group.add(mesh); return mesh;
        };
        ch.near.push(make(this.geos[kind], false));
        if (this.lodGeos[kind]) { const f = make(this.lodGeos[kind], true); f.visible = false; ch.far.push(f); }
        else ch.far.push(ch.near[ch.near.length - 1]); // small props: same mesh, just hidden when far
      }
    }
  }
  setSeasonLeaves(month) { this.bare = month >= 11 || month <= 4; } // applied by update()
  // Per chunk: full-detail trees (with shadows) up close, low-poly trees further out, small props
  // (bushes, rocks, logs, stumps, saplings) only near, nothing past the draw distance.
  update(camPos, drawDist) {
    const smallDist = Math.min(drawDist, this.smallDist || 260);
    for (const ch of this.chunks.values()) {
      const d = Math.hypot(ch.cx - camPos.x, ch.cz - camPos.z) - this.chunkSize * 0.71;
      const state = d >= drawDist ? 0 : d < this.lodDist ? 2 : 1; const key = state * 2 + (d < smallDist ? 1 : 0);
      if (key === ch.lod && this.bare === ch.bare) continue; ch.lod = key; ch.bare = this.bare;
      for (let i = 0; i < ch.near.length; i++) {
        const n = ch.near[i], f = ch.far[i], kind = n.userData.kind; const hideLeaf = kind === 'aspenLeaf' && this.bare;
        if (n === f) { n.visible = !hideLeaf && (state === 2 || (state === 1 && d < smallDist && kind !== 'stump' && kind !== 'sapling')); continue; }
        n.visible = state === 2 && !hideLeaf; f.visible = state === 1 && !hideLeaf;
      }
    }
  }
}

// Instanced grass tufts that follow the player
export class GrassField {
  constructor(game, count = 4200) {
    this.game = game; this.count = count; this.center = new THREE.Vector2(1e9, 1e9);
    const blades = [];
    for (let i = 0; i < 5; i++) {
      const g = new THREE.BufferGeometry(); const a = i / 5 * Math.PI * 2, w = 0.05, h = 0.35 + (i % 3) * 0.12, lean = 0.12;
      const cx = Math.cos(a) * 0.06, cz = Math.sin(a) * 0.06, tx = Math.cos(a) * lean, tz = Math.sin(a) * lean;
      g.setAttribute('position', new THREE.Float32BufferAttribute([cx - Math.sin(a) * w, 0, cz + Math.cos(a) * w, cx + Math.sin(a) * w, 0, cz - Math.cos(a) * w, cx + tx, h, cz + tz], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
      const b = srgb(0x3e4f22), t = srgb(0x8ea24f); g.setAttribute('color', new THREE.Float32BufferAttribute([...b, ...b, ...t], 3));
      blades.push(g);
    }
    const geo = mergeGeos(blades);
    const mat = addSeason(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { autumn: true, snow: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, count); this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  }
  update(pos) {
    if (Math.hypot(pos.x - this.center.x, pos.z - this.center.y) < 6) return;
    this.center.set(pos.x, pos.z);
    const T = this.game.terrain, sp = 1.15, R = 42; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    let n = 0;
    if (T.groundSnow > 0.5 || T.zoneF > 0.5) { this.mesh.count = 0; return; }
    const x0 = Math.floor((pos.x - R) / sp), x1 = Math.floor((pos.x + R) / sp), z0 = Math.floor((pos.z - R) / sp), z1 = Math.floor((pos.z + R) / sp);
    for (let i = x0; i <= x1 && n < this.count; i++) for (let j = z0; j <= z1 && n < this.count; j++) {
      const hx = hash2(i, j), hz = hash2(j + 7, i - 3);
      const x = (i + hx) * sp, z = (j + hz) * sp; if (Math.hypot(x - pos.x, z - pos.z) > R) continue;
      const field = T.inField(x, z); const fd = T.forestDensity(x, z);
      const pl = smoothstep(PLAINS.r + 50, PLAINS.r * 0.6, Math.hypot(x - PLAINS.x, z - PLAINS.z)); const dens = field ? 0.95 : fd > 0.6 ? 0.25 : 0.7 + pl * 0.28; if (hash2(i * 3, j * 5) > dens) continue;
      if (T.inTown(x, z, -40)) continue;
      const rn = T.roadNear(x, z); if (rn && rn.d < rn.s.half + 1) continue;
      if (T.rawDepth(x, z) > 0.02 || T.sandAt(x, z)) continue;
      if (this.game.physics && this.game.physics.insideInterior(x, z)) continue;
      if (this.game.noGrass && this.game.noGrass.some((r) => { const dx = x - r.x, dz = z - r.z; return Math.abs(dx * r.c - dz * r.s) < r.hx && Math.abs(dx * r.s + dz * r.c) < r.hz; })) continue; // building slabs
      const y = T.heightAt(x, z); const sc = (field ? 1.6 : 1 + pl * 0.35) * (0.7 + hash2(i, j * 9) * 0.8);
      e.set(0, hx * 6.28, 0); q.setFromEuler(e); m4.compose(p.set(x, y - 0.03, z), q, s.set(sc, sc * (field ? 1.3 : 1), sc));
      this.mesh.setMatrixAt(n, m4);
      if (field) c.setRGB(1.25, 1.1, 0.7); else if (pl > 0.05) c.setRGB(0.85 + pl * 0.45 + hz * 0.25, 0.9 + pl * 0.2 + hx * 0.15, 0.8 - pl * 0.2); else c.setRGB(0.85 + hz * 0.3, 0.9 + hx * 0.2, 0.8);
      this.mesh.setColorAt(n, c); n++;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}
