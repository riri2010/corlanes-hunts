// Forests, brush, rocks and grass.
// Every tree on the map is a picture on a card. Far off: one card each that turns to face you (uploaded once, drawn by the GPU without any per-frame work).
// Close by: the same picture on two crossed cards that stand still. Brush is cards too; rocks, stumps and logs are small low-poly models.
import * as THREE from 'three';
import { mulberry32, hash2, smoothstep } from '../core/utils.js';
import { addSeason, addFarTrees, addNearTrees, addGrass, farUniforms } from '../core/shaders.js';
import { worldTex } from '../core/textures.js';
import { SWAMP, TOWN, CUTBLOCKS, PLAINS, stripClear, cropFlat } from './layout.js';
import { propGeometries } from './treeModels.js';

const LADEN = 'mix(0.42, 1.05, smoothstep(0.01, 0.12, diffuseColor.g))'; // snow sits on the lit side of the needles and leaves the gaps dark
const CARD = { spruce: 1, pine: 1, aspenTrunk: 1, snag: 1, sapling: 1 }; // drawn from the tree pictures. The first three also have a far picture
const FARK = { spruce: 1, pine: 1, aspenTrunk: 1 }, PROP = { rock: 60, stump: 60, log: 80 }; // props: how far off they are drawn, m
const CELL = 40, FAR = 640; // m: search grid for the near things, and the patches the far pictures are drawn in
const NEAR0 = 34, NEAR1 = 52, BRUSH = 75; // each tree turns from far to near card somewhere in between, so there's never a visible ring

// n cards crossed around the middle, 1 wide and 1 high
function cards(n, turn = 0) {
  const g = new THREE.InstancedBufferGeometry(), pos = [], uv = [], ix = []; for (let k = 0; k < n; k++) { const a = turn + k * Math.PI / n, c = Math.cos(a) / 2, s = Math.sin(a) / 2, o = k * 4; pos.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); uv.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(n * 4).fill([0, 1, 0]).flat(), 3)); g.setIndex(ix); return g;
}
function moving(g, names, cap) { return names.map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); }
const send = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; };

export class Vegetation {
  constructor(game) {
    this.game = game; this.terrain = game.terrain; this.group = new THREE.Group(); this.group.name = 'vegetation';
    this.trees = []; this.items = {}; this.cells = new Map(); this.geos = propGeometries(); this.at = new THREE.Vector3(1e9, 0, 0); this.stamp = 0;
    this.shade = new TreeShade(game); this.group.add(this.shade.mesh);
  }

  add(kind, x, y, z, s, rot, sy = s) { (this.items[kind] ||= []).push([x, y, z, s, rot, sy]); }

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
      if (kind === 'aspen') { this.add('aspenTrunk', x, h - 0.1, z, s * 0.9, rot); }
      else this.add(kind, x, h - 0.15, z, s, rot, s * (0.9 + r() * 0.25));
      physics.addTree(x, z, (kind === 'aspen' ? 0.22 : 0.3) * s + 0.08, kind);
      this.trees.push({ x, z, r: 0.3 * s, h: 12 * s, kind, s });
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
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3(), p = new THREE.Vector3(), far = new Map(), T = this.terrain, nrm = new THREE.Vector3();
    const tree = { map: worldTex('trees_far'), alphaTest: 0.5 }, snowy = { autumn: true, snowMin: 0.35, snowMax: 1.0, snowAmt: 0.8, snowTex: LADEN };
    const farMat = addFarTrees(addSeason(new THREE.MeshLambertMaterial(tree), snowy), NEAR0, NEAR1);
    this.props = {}; const propMat = addSeason(new THREE.MeshLambertMaterial({ vertexColors: true }), { autumn: false, snowMin: 0.45, snowMax: 0.8 });
    for (const [kind, list] of Object.entries(this.items)) {
      const prop = PROP[kind], n = list.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), mats = prop ? new Float32Array(n * 16) : null;
      list.forEach(([x, y, z, s, rot, sy], i) => {
        const h = hash2(x * 1.7, z * 2.3), v = 0.84 + h * 0.3; const ck = Math.floor(x / CELL) * 4096 + Math.floor(z / CELL); let c = this.cells.get(ck); if (!c) this.cells.set(ck, (c = {})); (c[kind] ||= []).push(i);
        if (prop) { q.setFromAxisAngle(up, rot); if (kind !== 'stump') q.premultiply(q2.setFromUnitVectors(up, T.normalAt(x, z, nrm) || nrm)); m4.compose(p.set(x, y, z), q, sc.set(s, sy, s)).toArray(mats, i * 16); a.set([x, y, z, s], i * 4); return; } // lie along the slope
        if (kind === 'bush') { const w = (hash2(z, x) - 0.5) * 0.2; a.set([x, y - 0.12, z, s * 1.9], i * 4); b.set([v * (1.05 + w), v * 1.05, v * (1.05 - w), 3 + h * 0.89], i * 4); return; }
        const tile = kind === 'spruce' ? (h * 97 % 1 < 0.5 ? 0 : 1) : kind === 'pine' ? 2 : kind === 'aspenTrunk' ? 3 : kind === 'snag' ? 4 : h < 0.5 ? 0 : 1, small = kind === 'sapling' ? 0.19 : kind === 'snag' ? 0.62 : 1;
        a.set([x, y, z, s * small * (kind === 'sapling' ? 1.35 : 1)], i * 4); b.set([tile, sy * small, kind === 'snag' ? v * 0.72 : v, h], i * 4);
        if (FARK[kind]) { const fk = Math.floor(x / FAR) + ',' + Math.floor(z / FAR); let f = far.get(fk); if (!f) far.set(fk, (f = { a: [], b: [] })); f.a.push(x, y, z, s); f.b.push(tile, sy, v, h); }
      });
      const d = this.items[kind] = { n, a, b, mats, pos: list };
      if (prop) { const m = d.mesh = new THREE.InstancedMesh(this.geos[kind], propMat, Math.min(n, 260)); m.count = 0; m.frustumCulled = false; m.name = kind; m.visible = false; this.group.add(m); }
    }
    { const cap = 900, g = cards(2); this.nearA = moving(g, ['aPos', 'aTree'], cap); g.instanceCount = 0; this.near = new THREE.Mesh(g, addNearTrees(addSeason(new THREE.MeshLambertMaterial({ ...tree, side: THREE.DoubleSide }), snowy))); this.near.frustumCulled = false; this.near.name = 'nearTrees'; this.near.renderOrder = -1; this.group.add(this.near); }
    { const cap = 500, g = cards(2, 0.4); this.brushA = moving(g, ['aPos', 'aTint'], cap); g.instanceCount = 0; this.brush = new THREE.Mesh(g, addGrass(addSeason(new THREE.MeshLambertMaterial({ map: worldTex('foliage'), alphaTest: 0.5, side: THREE.DoubleSide }), { autumn: true, snowMin: 0.4, snowMax: 0.8, snowAmt: 0.7 }), BRUSH)); this.brush.frustumCulled = false; this.brush.name = 'brush'; this.group.add(this.brush); }
    const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); quad.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); quad.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    this.far = [];
    for (const f of far.values()) {
      const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; for (const k of ['position', 'uv', 'normal']) g.setAttribute(k, quad.attributes[k]); g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(f.a), 4)); g.setAttribute('aTree', new THREE.InstancedBufferAttribute(new Float32Array(f.b), 4)); g.instanceCount = f.a.length / 4;
      const b = new THREE.Box3(); for (let i = 0; i < f.a.length; i += 4) b.expandByPoint(p.set(f.a[i], f.a[i + 1], f.a[i + 2])); b.max.y += 18; b.min.x -= 5; b.min.z -= 5; b.max.x += 5; b.max.z += 5; g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(g, farMat); m.name = 'farTrees'; m.matrixAutoUpdate = false; this.group.add(m); this.far.push({ m, b });
    }
  }
  // a few trees standing by themselves somewhere else (Edmonton): list = [x, y, z, size, tile], placed inside the returned mesh's parent
  grove(list) {
    const g = cards(2), n = list.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), box = new THREE.Box3(), v = new THREE.Vector3(); list.forEach(([x, y, z, s, tile], i) => { const h = hash2(x * 1.7, z * 2.3); a.set([x, y, z, s], i * 4); b.set([tile, s, 0.84 + h * 0.3, h * 6.28], i * 4); box.expandByPoint(v.set(x, y, z)); }); box.min.x -= 5; box.min.z -= 5; box.max.x += 5; box.max.z += 5; box.max.y += 18;
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aTree', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n; g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(g, this.near.material); m.name = 'grove'; m.matrixAutoUpdate = false; return m;
  }
  setSeasonLeaves(month) { this.bare = month >= 11 || month <= 4; farUniforms.uBare.value = this.bare ? 1 : 0; this.stamp = -1; }
  // refill the nearby cards when the camera has moved a few steps
  update(cam, drawDist) {
    const see = farUniforms.uFar.value = Math.min(TREES, drawDist), dx = cam.x - this.at.x, dz = cam.z - this.at.z; this.shade.update(cam, this); if (dx * dx + dz * dz < 16 && this.stamp !== -1) return;
    for (const { m, b } of this.far) m.visible = Math.hypot(Math.max(b.min.x - cam.x, 0, cam.x - b.max.x), Math.max(b.min.z - cam.z, 0, cam.z - b.max.z)) < see + 4;
    this.at.copy(cam); this.stamp = 1; const R = 84, n = { t: 0, b: 0 }, near = (this.nearTrees = []), [tA, tB] = this.nearA, [bA, bB] = this.brushA; for (const k in PROP) n[k] = 0;
    const x0 = Math.floor((cam.x - R) / CELL), x1 = Math.floor((cam.x + R) / CELL), z0 = Math.floor((cam.z - R) / CELL), z1 = Math.floor((cam.z + R) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const c = this.cells.get(i * 4096 + j); if (!c) continue;
      for (const kind in c) { const d = this.items[kind], card = CARD[kind], farK = FARK[kind], prop = PROP[kind];
        for (const id of c[kind]) { const o = id * 4, ex = d.a[o] - cam.x, ez = d.a[o + 2] - cam.z, r = Math.sqrt(ex * ex + ez * ez);
          if (card) { if (r > (farK ? NEAR0 + (NEAR1 - NEAR0) * d.b[o + 3] + 4.5 : 80) || n.t >= 900) continue; const k = n.t++ * 4; for (let q = 0; q < 4; q++) { tA.array[k + q] = d.a[o + q]; tB.array[k + q] = d.b[o + q]; } if (farK) tB.array[k + 3] = d.pos[id][4]; if (r < 40 && farK) near.push(kind, d.pos[id]); }
          else if (prop) { if (r > prop * (0.6 + d.a[o + 3] * 0.4) || n[kind] >= d.mesh.instanceMatrix.count) continue; const k = n[kind]++ * 16, M = d.mesh.instanceMatrix.array; for (let q = 0; q < 16; q++) M[k + q] = d.mats[id * 16 + q]; }
          else { if (r > BRUSH || n.b >= 500) continue; const k = n.b++ * 4; for (let q = 0; q < 4; q++) { bA.array[k + q] = d.a[o + q]; bB.array[k + q] = d.b[o + q]; } } } } }
    send(tA, n.t); send(tB, n.t); send(bA, n.b); send(bB, n.b); this.near.geometry.instanceCount = n.t; this.near.visible = n.t > 0; this.brush.geometry.instanceCount = n.b; this.brush.visible = n.b > 0;
    for (const kind in PROP) { const m = this.items[kind]?.mesh; if (!m) continue; m.count = n[kind]; m.visible = m.count > 0; const a = m.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, m.count * 16); a.needsUpdate = true; }
    this.shade.dirty = true;
  }
}
export const TREES = 1100; // m: how far off trees are drawn

// Soft shadows of the nearest trees, laid over the ground away from the sun (there are no real shadow maps)
class TreeShade {
  constructor(game) {
    this.game = game; this.max = 60; this.dirty = false; this.az = 9; this.S = 2; const n = this.max, S = this.S, g = new THREE.BufferGeometry(); // a strip of S steps x 2 per tree, following the ground
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * (S + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * (S + 1) * 4), 2).setUsage(THREE.DynamicDrawUsage)); const ix = [];
    for (let t = 0; t < n; t++) for (let k = 0; k < S; k++) { const a = (t * (S + 1) + k) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    this.mat = new THREE.MeshBasicMaterial({ color: 0x0a0f14, map: worldTex('trees_far'), transparent: true, depthWrite: false, opacity: 0.4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide, forceSinglePass: true });
    this.mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a *= smoothstep(0.05, 0.8, texture2D(map, vMapUv, 2.6).a);'); };
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.name = 'treeShade';
  }
  update(cam, veg) {
    const W = this.game.weather, d = W?.sunDir; if (!d) return; const day = W.daylight * (1 - (W.cur.cloud || 0) * 0.8); this.mat.opacity = 0.5 * Math.max(0, day) * smoothstep(0.02, 0.16, d.y); this.mesh.visible = this.mat.opacity > 0.05 && !this.game.player?.interior && !!veg.nearTrees?.length;
    const az = Math.atan2(-d.x, -d.z); if (!this.mesh.visible || !(this.dirty || Math.abs(az - this.az) > 0.05)) return; this.dirty = false; this.az = az;
    const T = this.game.terrain, L = veg.nearTrees, P = this.mesh.geometry.attributes.position, U = this.mesh.geometry.attributes.uv, S = this.S, fx = Math.sin(az), fz = Math.cos(az), len = Math.min(1.6, Math.hypot(d.x, d.z) / Math.max(0.12, d.y)); let v = 0, n = 0;
    for (let i = 0; i < L.length && n < this.max; i += 2, n++) { const kind = L[i], [x, , z, sc, , sy] = L[i + 1], H = 16 * sy * len, w = 3.1 * sc, tile = kind === 'pine' ? 2 : kind === 'aspenTrunk' ? (veg.bare ? 4 : 3) : 0;
      for (let k = 0; k <= S; k++) { const f = k / S; for (const e of [-1, 1]) { const px = x + fx * f * H + fz * w * e, pz = z + fz * f * H - fx * w * e; P.setXYZ(v, px, T.heightAt(px, pz) + 0.05, pz); U.setXY(v, (tile * 204 + 102 + e * 98) / 1024, f); v++; } } }
    this.mesh.geometry.setDrawRange(0, n * S * 6); P.needsUpdate = U.needsUpdate = true;
  }
}

// Grass, dry grass and ferns around the player. The patches sit on a wrapping grid: walking only works out the strip that comes into view
export class GrassField {
  constructor(game, count = 0) {
    this.game = game; this.sp = 1.15; this.n = 46; this.R = this.n * this.sp / 2 - 1; const N = this.n * this.n; this.key = new Int32Array(N * 2).fill(1e9); this.at = [1e9, 1e9];
    const g = new THREE.InstancedBufferGeometry(), pos = [], uv = [], idx = []; for (let k = 0; k < 2; k++) { const a = k * Math.PI / 2 + 0.4, c = Math.cos(a) / 2, s = Math.sin(a) / 2, o = k * 4; pos.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(8).fill([0, 1, 0]).flat(), 3)); g.setIndex(idx);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPos', this.a); g.setAttribute('aTint', this.b); g.instanceCount = N;
    const mat = addGrass(addSeason(new THREE.MeshLambertMaterial({ map: worldTex('foliage'), alphaTest: 0.42, side: THREE.DoubleSide }), { autumn: true, snow: false }), this.R);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.name = 'grass'; this.center = { set: () => { this.key.fill(1e9); this.at = [1e9, 1e9]; } };
  }
  cell(k, i, j) {
    const T = this.game.terrain, sp = this.sp, A = this.a.array, B = this.b.array, o = k * 4, hx = hash2(i, j), hz = hash2(j + 7, i - 3), x = (i + hx) * sp, z = (j + hz) * sp; A[o + 3] = 0;
    const field = T.inField(x, z), fd = T.forestDensity(x, z), pl = smoothstep(PLAINS.r + 50, PLAINS.r * 0.6, Math.hypot(x - PLAINS.x, z - PLAINS.z)), roll = hash2(i * 3, j * 5); if (roll > (field ? 0.97 : fd > 0.6 ? 0.62 : 0.88)) return;
    if (T.inTown(x, z, -40)) return; const rn = T.roadNear(x, z); if (rn && rn.d < rn.s.half + 1) return; if (T.rawDepth(x, z) > 0.02 || T.sandAt(x, z) || (x > 540 && x < 610 && cropFlat(x, z))) return;
    const G = this.game; if (G.physics && G.physics.insideInterior(x, z)) return; if (G.noGrass && G.noGrass.some((r) => { const dx = x - r.x, dz = z - r.z; return Math.abs(dx * r.c - dz * r.s) < r.hx && Math.abs(dx * r.s + dz * r.c) < r.hz; })) return; // building slabs
    const y = T.heightAt(x, z), nr = T.normalAt(x, z, _n) || _n; if (nr.y < 0.72) return; const c = T.colorAt(x, z, y, nr.y), g = c[1] - Math.max(c[0], c[2]); if (y > 300 && g < 0.01) return;
    const kind = field || (pl > 0.2 && hz < 0.75) || hash2(i >> 3, j >> 3) < 0.16 ? 1 : fd > 0.5 && hash2(i >> 2, j >> 2) < 0.4 ? 2 : 0, s = (field ? 1.25 : 0.56 + pl * 0.4 + (kind === 2 ? 0.25 : 0)) * (0.7 + hash2(i, j * 9) * 0.65);
    // take on the colour of the ground it grows from, so a meadow reads as one thing instead of a lawn with dots on it
    const M = MEAN[kind], own = kind === 2 ? 0.7 : 0.35, v = (0.95 + hx * 0.4) * 1.25; A[o] = x; A[o + 1] = y - 0.04; A[o + 2] = z; A[o + 3] = s; for (let q = 0; q < 3; q++) B[o + q] = v * (own + (1 - own) * Math.min(3, c[q] / M[q])) * (q === 0 ? 0.94 + hz * 0.12 : 1); B[o + 3] = kind + hx * 0.9;
  }
  update(pos) {
    const T = this.game.terrain; this.mesh.visible = !(T.groundSnow > 0.5 || T.zoneF > 0.5) && Math.abs(pos.x) < T.half && Math.abs(pos.z) < T.half; if (!this.mesh.visible) return;
    const sp = this.sp, n = this.n, ci = Math.floor(pos.x / sp), cj = Math.floor(pos.z / sp); if (Math.abs(ci - this.at[0]) < 2 && Math.abs(cj - this.at[1]) < 2) return; // at most a few milliseconds a frame: a long jump or a fast truck fills in over the next few frames instead of stopping the game
    const t0 = performance.now();
    const h = n / 2, K = this.key; let done = 0, late = false;
    for (let q = 0; q < n && !late; q++) { const i = ci + (q & 1 ? -(q + 1) / 2 : q / 2); if (done && performance.now() - t0 > 2.5) { late = true; break; } for (let j = cj - h; j < cj + h; j++) { const k = ((i % n + n) % n) * n + ((j % n + n) % n); if (K[k * 2] === i && K[k * 2 + 1] === j) continue; K[k * 2] = i; K[k * 2 + 1] = j; this.cell(k, i, j); done++; } }
    if (!late) this.at = [ci, cj];
    if (done) { this.a.needsUpdate = true; this.b.needsUpdate = true; }
  }
}
const _n = new THREE.Vector3(), MEAN = [[0.125, 0.19, 0.045], [0.32, 0.25, 0.085], [0.12, 0.2, 0.04]]; // average colour of the green, dry and fern pictures
