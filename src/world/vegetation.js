// Forests, brush, rocks and grass.
// Every tree on the map is also a picture in the distance (one tiny upload at load, drawn right out to the horizon). Around the
// player the pictures step aside for real trees: a handful of instanced meshes, refilled as the player moves. Nothing is per tree per frame.
import * as THREE from 'three';
import { mulberry32, hash2, smoothstep } from '../core/utils.js';
import { addSeason, addFoliage, addFarTrees, addGrass, farUniforms, seasonUniforms } from '../core/shaders.js';
import { worldTex } from '../core/textures.js';
import { SWAMP, TOWN, CUTBLOCKS, PLAINS, stripClear, cropFlat } from './layout.js';
import { treeGeometries } from './treeModels.js';

const LADEN = 'mix(0.42, 1.05, smoothstep(0.01, 0.12, diffuseColor.g))'; // snow sits on the lit side of the needles and leaves the gaps dark
const TREE = { spruce: 1, pine: 1, aspenTrunk: 1 }; // these have a far picture
const CELL = 40, FAR = 800; // m: search grid for the near trees, and the patches the far pictures are drawn in
const NEAR0 = 62, NEAR1 = 88; // each tree turns from picture to model somewhere in between, so there's never a visible ring

export class Vegetation {
  constructor(game) {
    this.game = game; this.terrain = game.terrain; this.group = new THREE.Group(); this.group.name = 'vegetation';
    this.trees = []; this.items = {}; this.cells = new Map(); this.geos = treeGeometries(); this.smallDist = 130; this.at = new THREE.Vector3(1e9, 0, 0); this.stamp = 0;
    const leaf = { vertexColors: true, map: worldTex('foliage'), alphaTest: 0.5, side: THREE.DoubleSide }, bark = worldTex('bark');
    const mk = (season, opt) => addFoliage(addSeason(new THREE.MeshLambertMaterial(leaf), season), bark, opt);
    const conifer = mk({ autumn: false, snowMin: 0.3, snowMax: 0.9, snowAmt: 0.85, snowTex: LADEN }), decid = mk({ autumn: true, snowMin: 0.4, snowMax: 0.8 }), wood = mk({ autumn: false, snowMin: 0.6, snowMax: 0.95 });
    const brush = mk({ autumn: true, snowMin: 0.4, snowMax: 0.8 }, { sway: 0.012, flutter: 0.03 });
    const rock = addSeason(new THREE.MeshLambertMaterial({ vertexColors: true, map: worldTex('dirt') }), { autumn: false, snowMin: 0.45, snowMax: 0.8 });
    this.mats = { spruce: conifer, pine: conifer, sapling: brush, aspenTrunk: wood, aspenLeaf: decid, snag: wood, bush: brush, rock, log: wood, stump: wood };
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
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3(), p = new THREE.Vector3(), far = new Map(), T = this.terrain, nrm = new THREE.Vector3();
    for (const [kind, list] of Object.entries(this.items)) {
      const mats = new Float32Array(list.length * 16), tint = new Float32Array(list.length * 3), sw = new Float32Array(list.length);
      list.forEach(([x, y, z, s, rot, sy], i) => {
        q.setFromAxisAngle(up, rot); if (kind === 'log' || kind === 'rock') q.premultiply(new THREE.Quaternion().setFromUnitVectors(up, T.normalAt(x, z, nrm) || nrm)); // lie along the slope
        m4.compose(p.set(x, y, z), q, sc.set(s, sy, s)).toArray(mats, i * 16); const h = hash2(x * 1.7, z * 2.3), v = 0.84 + h * 0.3, w = (hash2(z, x) - 0.5) * 0.14; tint.set([v * (1 + w), v, v * (1 - w)], i * 3); sw[i] = h;
        const ck = Math.floor(x / CELL) * 4096 + Math.floor(z / CELL); let c = this.cells.get(ck); if (!c) this.cells.set(ck, (c = {})); (c[kind] ||= []).push(i);
        if (TREE[kind]) { const fk = Math.floor(x / FAR) + ',' + Math.floor(z / FAR); let f = far.get(fk); if (!f) far.set(fk, (f = { a: [], b: [] })); f.a.push(x, y, z, s); f.b.push(kind === 'spruce' ? (h * 97 % 1 < 0.5 ? 0 : 1) : kind === 'pine' ? 2 : 3, sy, v, h); }
      });
      const kinds = kind === 'aspenTrunk' ? ['aspenTrunk', 'aspenLeaf'] : [kind], cap = Math.min(list.length, 1400);
      const d = this.items[kind] = { n: list.length, mats, tint, sw, pos: list, meshes: kinds.map((k) => { const m = new THREE.InstancedMesh(this.geos[k], this.mats[k], cap); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.count = 0; m.frustumCulled = false; m.userData.kind = k; m.name = k; this.group.add(m); return m; }) };
      if (d.meshes[1]) { d.meshes[1].instanceMatrix = d.meshes[0].instanceMatrix; d.meshes[1].instanceColor = d.meshes[0].instanceColor; } // trunk and leaves share their places
    }
    const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); quad.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); quad.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    const mat = addFarTrees(addSeason(new THREE.MeshLambertMaterial({ map: worldTex('trees_far'), alphaTest: 0.5 }), { autumn: true, snowMin: 0.35, snowMax: 1.0, snowAmt: 0.8, snowTex: LADEN }), NEAR0, NEAR1);
    for (const f of far.values()) {
      const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; for (const k of ['position', 'uv', 'normal']) g.setAttribute(k, quad.attributes[k]); g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(f.a), 4)); g.setAttribute('aTree', new THREE.InstancedBufferAttribute(new Float32Array(f.b), 4)); g.instanceCount = f.a.length / 4;
      const b = new THREE.Box3(); for (let i = 0; i < f.a.length; i += 4) b.expandByPoint(p.set(f.a[i], f.a[i + 1], f.a[i + 2])); b.max.y += 18; b.min.x -= 5; b.min.z -= 5; b.max.x += 5; b.max.z += 5; g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(g, mat); m.name = 'farTrees'; m.matrixAutoUpdate = false; this.group.add(m);
    }
  }
  setSeasonLeaves(month) { this.bare = month >= 11 || month <= 4; farUniforms.uBare.value = this.bare ? 1 : 0; this.stamp = -1; }
  // refill the nearby models when the camera has moved a few steps
  update(cam, drawDist) {
    farUniforms.uFar.value = Math.min(2300, drawDist); const dx = cam.x - this.at.x, dz = cam.z - this.at.z; this.shade.update(cam, this); if (dx * dx + dz * dz < 9 && this.stamp !== -1) return;
    this.at.copy(cam); this.stamp = 1; const small = Math.min(this.smallDist, drawDist * 0.55), R = Math.max(NEAR1, small), n = {}; for (const k in this.items) n[k] = 0; const near = (this.nearTrees = []);
    const x0 = Math.floor((cam.x - R) / CELL), x1 = Math.floor((cam.x + R) / CELL), z0 = Math.floor((cam.z - R) / CELL), z1 = Math.floor((cam.z + R) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const c = this.cells.get(i * 4096 + j); if (!c) continue;
      for (const kind in c) { const d = this.items[kind], M = d.meshes[0].instanceMatrix.array, C = d.meshes[0].instanceColor.array, cap = C.length / 3, tree = TREE[kind];
        for (const id of c[kind]) { const o = id * 16, ex = d.mats[o + 12] - cam.x, ez = d.mats[o + 14] - cam.z, r = Math.sqrt(ex * ex + ez * ez), lim = tree ? NEAR0 + (NEAR1 - NEAR0) * d.sw[id] + 1.5 : kind === 'rock' ? small * (0.6 + d.pos[id][3] * 0.4) : small; if (r > lim || n[kind] >= cap) continue;
          const k = n[kind]++; for (let q = 0; q < 16; q++) M[k * 16 + q] = d.mats[o + q]; C[k * 3] = d.tint[id * 3]; C[k * 3 + 1] = d.tint[id * 3 + 1]; C[k * 3 + 2] = d.tint[id * 3 + 2]; if (r < 55 && (tree || kind === 'snag' || kind === 'bush' || kind === 'rock' || kind === 'sapling')) near.push(kind, d.pos[id]); } } }
    for (const kind in this.items) { const d = this.items[kind]; d.meshes.forEach((m) => { m.count = m.userData.kind === 'aspenLeaf' && this.bare ? 0 : n[kind]; m.visible = m.count > 0; }); const a = d.meshes[0]; a.instanceMatrix.clearUpdateRanges(); a.instanceMatrix.addUpdateRange(0, n[kind] * 16); a.instanceColor.clearUpdateRanges(); a.instanceColor.addUpdateRange(0, n[kind] * 3); a.instanceMatrix.needsUpdate = a.instanceColor.needsUpdate = true; }
    this.shade.dirty = true;
  }
}

// Soft shadows of the nearest trees, laid over the ground away from the sun (real shadow maps are off: too heavy for the old laptop)
class TreeShade {
  constructor(game) {
    this.game = game; this.max = 170; this.dirty = false; this.az = 9; this.S = 6; const n = this.max, S = this.S, g = new THREE.BufferGeometry(); // a strip of S steps x 2 per tree, following the ground
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * (S + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * (S + 1) * 4), 2).setUsage(THREE.DynamicDrawUsage)); const ix = [];
    for (let t = 0; t < n; t++) for (let k = 0; k < S; k++) { const a = (t * (S + 1) + k) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    this.mat = new THREE.MeshBasicMaterial({ color: 0x0a0f14, map: worldTex('trees_far'), transparent: true, depthWrite: false, opacity: 0.4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide });
    this.mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a *= smoothstep(0.05, 0.8, texture2D(map, vMapUv, 2.6).a);'); };
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.name = 'treeShade';
  }
  update(cam, veg) {
    const W = this.game.weather, d = W?.sunDir; if (!d) return; const day = W.daylight * (1 - (W.cur.cloud || 0) * 0.8), moon = W.night > 0.5; this.mat.opacity = moon ? 0.22 : 0.5 * Math.max(0, day) * smoothstep(0.02, 0.16, d.y); this.mesh.visible = this.mat.opacity > 0.03;
    const s = moon ? W.skyU.uMoonDir.value : d, az = Math.atan2(-s.x, -s.z); if (!this.mesh.visible || !(this.dirty || Math.abs(az - this.az) > 0.02) || !veg.nearTrees) return; this.dirty = false; this.az = az;
    const T = this.game.terrain, L = veg.nearTrees, P = this.mesh.geometry.attributes.position, U = this.mesh.geometry.attributes.uv, S = this.S, fx = Math.sin(az), fz = Math.cos(az), len = Math.min(2.2, Math.hypot(s.x, s.z) / Math.max(0.12, s.y)); let v = 0, n = 0;
    for (let i = 0; i < L.length && n < this.max; i += 2, n++) { const kind = L[i], [x, , z, sc, , sy] = L[i + 1], blob = kind === 'bush' || kind === 'rock' || kind === 'sapling', H = blob ? (kind === 'rock' ? 1.1 : 1.5) * sc * (0.8 + len) : 16 * sy * len, w = blob ? 1.35 * sc : 3.1 * sc, tile = blob ? 0 : kind === 'pine' ? 2 : kind === 'snag' || (kind === 'aspenTrunk' && veg.bare) ? 4 : kind === 'aspenTrunk' ? 3 : 0;
      for (let k = 0; k <= S; k++) { const f = k / S, along = blob ? (f - 0.35) * H : f * H; for (const e of [-1, 1]) { const px = x + fx * along + fz * w * e, pz = z + fz * along - fx * w * e; P.setXYZ(v, px, T.heightAt(px, pz) + 0.05, pz); U.setXY(v, (tile * 204 + 102 + e * (blob ? 60 : 98)) / 1024, blob ? 0.05 + f * 0.3 : f); v++; } } }
    this.mesh.geometry.setDrawRange(0, n * S * 6); P.needsUpdate = U.needsUpdate = true;
  }
}

// Grass, dry grass and ferns around the player. The patches sit on a wrapping grid: walking only works out the strip that comes into view
export class GrassField {
  constructor(game, count = 0) {
    this.game = game; this.sp = 1.05; this.n = 72; this.R = this.n * this.sp / 2 - 1; const N = this.n * this.n; this.key = new Int32Array(N * 2).fill(1e9); this.at = [1e9, 1e9];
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
