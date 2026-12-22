// Edmonton's ground rules and its block streamer.
//  · CityTerrain answers the terrain questions (height, water, surface…) for the whole city: it is flat.
//  · City builds one merged mesh per block (two draw calls) from a hash of the block's grid cell, keeps only the blocks near
//    you, and frees the rest. Industrial blocks vent smoke stacks into a shared instanced smog plume, which is why the fog
//    is so thick and the draw distance so short.
import * as THREE from 'three';
import { addStreet, streetUniforms } from '../../core/shaders.js';
import { worldTex } from '../../core/textures.js';
import { CX, PITCH, WALK } from './layout.js';

// ------------------------------------------------------------------ deterministic noise on the block grid
function h2(i, j, s = 0) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vn(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); const a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function district(i, j) {
  const r = Math.hypot(i, j), n = vn(i * 0.3 + 11, j * 0.3 - 7, 1);
  if (r < 3.2 || (r < 7 && n > 0.62) || n > 0.8) return 'downtown';
  if (n < 0.27 && r > 3) return 'industrial';
  if (h2(i, j, 9) < 0.07 && r > 2) return 'park';
  if (n < 0.5) return 'residential';
  return 'commercial';
}
export const smogAround = (i, j) => { let s = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (district(i + a, j + b) === 'industrial') s += 1 - Math.hypot(a, b) / 3.2; return Math.min(1, s / 5); };
const mod = (a, n) => ((a % n) + n) % n;

// ------------------------------------------------------------------ flat ground: the terrain interface for the shared systems
export class CityTerrain {
  constructor() { this.groundSnow = 0; this.zoneF = 0; this.half = 1e7; this.size = 2e7; }
  heightAt() { return 0; }
  normalAt(x, z, out = new THREE.Vector3()) { return out.set(0, 1, 0); }
  waterLevelAt() { return -Infinity; }
  rawDepth() { return 0; }
  waterDepth() { return 0; }
  inTown() { return true; }
  nearPad() { return null; }
  roadNear() { return null; }
  riverNear() { return null; }
  inSwamp() { return null; }
  swampEdge() { return 1e9; }
  seaU() { return -1e4; }
  forestDensity() { return 0; }
  inField() { return false; }
  inCutblock() { return false; }
  onStrip() { return false; }
  sandAt() { return false; }
  bridgeAt() { return null; }
  inStill() { return false; }
  // local coordinates (CX subtracted)
  surfaceAt(x, z) {
    const mx = mod(x, PITCH), mz = mod(z, PITCH); if (mx < WALK || mx > PITCH - WALK || mz < WALK || mz > PITCH - WALK) return 'paved';
    return district(Math.floor(x / PITCH), Math.floor(z / PITCH)) === 'park' ? 'grass' : 'gravel';
  }
  // open ground a walker can cross: any street or sidewalk, or a park
  isOpen(x, z) { const mx = mod(x, PITCH), mz = mod(z, PITCH); return mx < WALK || mx > PITCH - WALK || mz < WALK || mz > PITCH - WALK || district(Math.floor(x / PITCH), Math.floor(z / PITCH)) === 'park'; }
}

// ------------------------------------------------------------------ merged geometry builder
const _c = new THREE.Color(), hexRGB = (h) => { _c.setHex(h); return [_c.r, _c.g, _c.b]; }; // into the colour space the lighting works in
class MB {
  constructor() { this.k = { bldg: [], flat: [], lamp: [] }; }
  push(kind, geo, color) { const g = geo.index ? geo.toNonIndexed() : geo; const n = g.attributes.position.count, c = new Float32Array(n * 3), [r, gg, b] = hexRGB(color); for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = gg; c[i * 3 + 2] = b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.k[kind].push(g); }
  box(kind, w, h, d, x, y, z, color) {
    const g = new THREE.BoxGeometry(w, h, d); if (kind === 'bldg') { const uv = g.attributes.uv, dims = [[d, h], [d, h], [0, 0], [0, 0], [w, h], [w, h]]; for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / 16, uv.getY(i) * dims[f][1] / 13.6); } }
    g.translate(x, y, z); this.push(kind, g, color);
  }
  // a parked car: tapered body and cabin, wheels, lamps. yaw 0 = nose toward +z
  car(x, z, yaw, color, van) {
    const put = (g, y, dz, c, dx = 0) => { g.translate(dx, y, dz); g.rotateY(yaw); g.translate(x, 0, z); this.push('flat', g, c); };
    const tap = (w, h, d, tw, tf, tb) => { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * tw); p.setZ(i, p.getZ(i) > 0 ? d / 2 - tf : -d / 2 + tb); } g.computeVertexNormals(); return g; };
    put(tap(1.84, 0.34, 4.5, 1, 0, 0), 0.46, 0, color); put(tap(1.84, 0.3, 4.44, 0.93, 0.12, 0.1), 0.78, 0, color);
    if (van) { put(tap(1.7, 0.72, 3.4, 0.86, 0.75, 0.12), 1.28, -0.35, 0x141a20); put(tap(1.47, 0.06, 2.5, 0.96, 0.05, 0.05), 1.66, -0.66, color); }
    else { put(tap(1.64, 0.5, 2.5, 0.8, 0.72, 0.6), 1.17, -0.25, 0x141a20); put(tap(1.32, 0.05, 1.2, 0.94, 0.05, 0.05), 1.43, -0.31, color); }
    for (const sx of [-1, 1]) { for (const sz of [-1.42, 1.42]) { const w = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10); w.rotateZ(Math.PI / 2); put(w, 0.34, sz, 0x101010, sx * 0.84); const c = new THREE.CylinderGeometry(0.19, 0.19, 0.26, 8); c.rotateZ(Math.PI / 2); put(c, 0.34, sz, 0x9a9c9e, sx * 0.84); }
      put(new THREE.BoxGeometry(0.42, 0.15, 0.06), 0.72, 2.22, 0xf4f0e0, sx * 0.62); put(new THREE.BoxGeometry(0.4, 0.15, 0.06), 0.74, -2.21, 0xb01810, sx * 0.64); }
    put(new THREE.BoxGeometry(1.8, 0.16, 0.12), 0.36, 2.24, 0x2a2a2c); put(new THREE.BoxGeometry(1.8, 0.16, 0.12), 0.36, -2.24, 0x2a2a2c);
  }
  cyl(kind, rt, rb, h, x, y, z, color, seg = 9) { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(x, y, z); this.push(kind, g, color); }
  cone(kind, r, h, x, y, z, color, seg = 7) { const g = new THREE.ConeGeometry(r, h, seg); g.translate(x, y, z); this.push(kind, g, color); }
  gable(w, d, ph, x, y, z, color) { // ridge along z
    const hw = w / 2, hd = d / 2, P = [[-hw, 0, -hd], [hw, 0, -hd], [0, ph, -hd], [-hw, 0, hd], [hw, 0, hd], [0, ph, hd]]; const T = [[0, 3, 5], [0, 5, 2], [1, 2, 5], [1, 5, 4], [0, 2, 1], [3, 4, 5]];
    const pos = new Float32Array(T.length * 9), uv = new Float32Array(T.length * 6); T.forEach((t, k) => t.forEach((vi, q) => { pos.set([P[vi][0] + x, P[vi][1] + y, P[vi][2] + z], k * 9 + q * 3); }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals(); this.push('flat', g, color);
  }
  build(mats) {
    const grp = new THREE.Group();
    for (const kind of ['bldg', 'flat', 'lamp']) { const list = this.k[kind]; if (!list.length) continue; let total = 0; for (const g of list) total += g.attributes.position.count;
      const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2), col = new Float32Array(total * 3); let o = 0;
      for (const g of list) { const n = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); col.set(g.attributes.color.array, o * 3); o += n; g.dispose(); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mats[kind]); m.matrixAutoUpdate = false; grp.add(m); }
    return grp;
  }
}

function winTex(kind) { // a 4x4 window tile: 16 m by 13.6 m. 'day': the wall and its glass, 'lit': which windows glow at night, 'shine': how smooth and mirror-like each part is
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), r = rng(kind === 'lit' ? 77 : 5), F = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  F(kind === 'day' ? '#c9c8c0' : kind === 'lit' ? '#000' : 'rgb(0,225,0)', 0, 0, 512, 512);
  if (kind === 'day') { for (let i = 0; i < 2600; i++) F(`rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + r() * 0.05})`, r() * 512, r() * 512, 2 + r() * 14, 1 + r() * 3); for (let b = 0; b < 4; b++) { F('rgba(0,0,0,.16)', 0, b * 128 + 124, 512, 3); F('rgba(255,255,255,.12)', 0, b * 128 + 127, 512, 1); } }
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
    const X = a * 128 + 18, Y = b * 128 + 22, W = 92, H = 84;
    if (kind === 'lit') { if (r() < 0.55) { const k = r(), g = x.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, k < 0.8 ? '#ffe0a0' : '#d8e8ff'); g.addColorStop(1, k < 0.8 ? '#c88a40' : '#7a98c0'); F(g, X, Y, W, H); F('rgba(0,0,0,.75)', X + W / 2 - 2, Y, 4, H); if (r() < 0.4) F('rgba(0,0,0,.55)', X, Y, W, H * (0.2 + r() * 0.4)); } continue; }
    if (kind === 'shine') { F('rgb(0,26,170)', X, Y, W, H); continue; }
    F('#5c5e60', X - 5, Y - 5, W + 10, H + 10); const g = x.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, '#6d8294'); g.addColorStop(0.45, '#36454f'); g.addColorStop(1, '#1c262d'); F(g, X, Y, W, H);
    if (r() < 0.4) F('rgba(214,206,186,.55)', X, Y, W / 2 - 2, H * (0.25 + r() * 0.6)); if (r() < 0.4) F('rgba(214,206,186,.5)', X + W / 2 + 2, Y, W / 2 - 2, H * (0.25 + r() * 0.6)); // blinds
    x.fillStyle = 'rgba(255,255,255,.1)'; x.beginPath(); x.moveTo(X + 8, Y + H); x.lineTo(X + 44, Y); x.lineTo(X + 62, Y); x.lineTo(X + 26, Y + H); x.fill();
    F('#4a4c4e', X + W / 2 - 2, Y, 4, H); F('rgba(0,0,0,.45)', X, Y, W, 6); F('rgba(0,0,0,.25)', X, Y, 5, H); F('#e4e2da', X - 8, Y + H + 5, W + 16, 6); F('rgba(0,0,0,.28)', X - 6, Y + H + 11, W + 12, 5);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (kind !== 'shine') t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const GLASS = [0x7e93a8, 0x9aa6b0, 0x5e6e80, 0xb8a890, 0x8a9a96, 0x6a7a8c, 0xa8b4bc], BRICK = [0xa8553a, 0xb8946a, 0x8a8a86, 0xc4b496, 0x9a4a3a, 0x7a8896], HOUSE = [0xe8dcc0, 0xc88a6a, 0x8aa0b8, 0xb0c4a0, 0xd8c8a0, 0xc0b0a8, 0x9aa8a0, 0xe0c890], CARS = [0xc8302a, 0x2a4a8a, 0xe8e8e8, 0x1a1a1a, 0x8a8a8a, 0x3a6a4a, 0xd8a02a, 0x5a2a6a];

// ------------------------------------------------------------------ the streamer
export class City {
  constructor(game) {
    this.g = game; this.chunks = new Map(); this.root = new THREE.Group(); this.root.name = 'edmonton'; game.scene.add(this.root); this.t = 0; this.stacks = []; this.smogK = 0;
    const win = winTex('day'), lit = winTex('lit'), shine = winTex('shine');
    this.mats = {
      bldg: new THREE.MeshStandardMaterial({ map: win, emissiveMap: lit, emissive: 0xffe0b0, emissiveIntensity: 0, vertexColors: true, roughnessMap: shine, metalnessMap: shine, roughness: 1, metalness: 1 }),
      flat: addStreet(new THREE.MeshLambertMaterial({ vertexColors: true }), worldTex('turf'), worldTex('dirt')),
      lamp: new THREE.MeshBasicMaterial({ vertexColors: true }),
    };
    // one instanced mesh for every smoke plume in range
    this.N = 24 * 26; this.puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0x6a645c, transparent: true, opacity: 0.5, depthWrite: false }), this.N); this.puffs.frustumCulled = false; this.puffs.count = 0; this.root.add(this.puffs); this.dummy = new THREE.Object3D();
    this.queue = []; this.cell = [1e9, 1e9];
  }
  dispose() { for (const k of [...this.chunks.keys()]) this.drop(k); this.g.scene.remove(this.root); this.puffs.geometry.dispose(); }
  key(i, j) { return i + ',' + j; }
  drop(k) { const c = this.chunks.get(k); if (!c) return; this.root.remove(c.grp); c.grp.traverse((o) => { if (o.userData.shared) o.dispose(); else if (o.geometry) o.geometry.dispose(); }); for (const col of c.cols) this.g.physics.remove(col); this.chunks.delete(k); this.stacksDirty = true; }

  // everything in one block, in the block's local frame (group sits at the block's world corner)
  buildChunk(i, j) {
    const g = this.g, P = g.physics, r = rng(Math.floor(h2(i, j, 3) * 4294967296)), d = district(i, j), x0 = CX + i * PITCH, z0 = j * PITCH, mb = new MB(), cols = [], stacks = [];
    const W = (lx) => x0 + lx, Z = (lz) => z0 + lz;
    const solid = (w, h, dd, lx, lz, y = 0) => cols.push(P.addBox({ x: W(lx), z: Z(lz), hx: w / 2, hz: dd / 2, rot: 0, y0: y, y1: y + h }));
    const post = (rad, h, lx, lz) => cols.push(P.addCircle(W(lx), Z(lz), rad, 0, h));
    const lot = d === 'park' ? 0x4e7a3e : d === 'residential' ? 0x5a8044 : d === 'industrial' ? 0x6a6862 : 0x8a8982;
    // streets, sidewalks, the lot
    mb.box('flat', PITCH, 0.2, PITCH, PITCH / 2, -0.1, PITCH / 2, 0x55565a);
    mb.box('flat', PITCH - 16, 0.12, PITCH - 16, PITCH / 2, 0.06, PITCH / 2, 0xa8a6a0);
    mb.box('flat', PITCH - 24, 0.16, PITCH - 24, PITCH / 2, 0.08, PITCH / 2, lot);
    for (let t = 4; t < PITCH; t += 8) { mb.box('flat', 0.25, 0.03, 3, 0, 0.01, t, 0xe8c030); mb.box('flat', 3, 0.03, 0.25, t, 0.01, 0, 0xe8e4d0); }
    for (let k = 0; k < 6; k++) { mb.box('flat', 0.6, 0.03, 5, 0.0 + 4.2, 0.01, 12 + k * 1.2, 0xe8e4d0); mb.box('flat', 5, 0.03, 0.6, 12 + k * 1.2, 0.01, 4.2, 0xe8e4d0); } // zebras
    for (const t of [26, 58, 90]) for (const [a, b] of [[9.5, t], [t, 9.5]]) { mb.cyl('flat', 0.09, 0.12, 6.2, a, 3.1, b, 0x3a3a3e, 6); mb.box('lamp', 0.9, 0.18, 0.5, a, 6.3, b, 0xffe8b0); }
    // parked cars along the kerbs
    for (let k = 0; k < 6; k++) { const along = r() < 0.5, t = 18 + r() * 70, c = CARS[Math.floor(r() * CARS.length)], off = 6.1; const lx = along ? t : off, lz = along ? off : t;
      const w = along ? 4.4 : 1.9, dd = along ? 1.9 : 4.4; mb.car(lx, lz, (along ? Math.PI / 2 : 0) + ((k * 7 + i + j) % 3 ? Math.PI : 0), c, (k + i) % 4 === 0); solid(w, 1.6, dd, lx, lz); }
    const woods = [], tree = (lx, lz, s = 1) => { woods.push([lx, lz, s]); post(0.4 * s, 8, lx, lz); };
    const sub = (n) => { const out = []; const per = 72 / n; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) out.push([12 + per * (a + 0.5), 12 + per * (b + 0.5), per]); return out; };

    if (d === 'downtown') {
      const rr = Math.hypot(i, j), tall = Math.max(0.15, 1 - Math.min(rr, 9) / 10), n = r() < 0.55 ? 1 : 2, cells = n === 1 ? [[48, 48, 56]] : sub(2).slice(0, 3 + (r() < 0.4 ? 1 : 0));
      for (const [cx, cz, sz] of cells) { const fw = Math.min(sz - 4, 30 + r() * 26), fd = Math.min(sz - 4, 30 + r() * 26), h = 28 + (140 * tall) * (0.4 + r() * 0.8) + r() * 24, col = GLASS[Math.floor(r() * GLASS.length)];
        const h1 = Math.max(10, h * 0.62); mb.box('bldg', fw, h1, fd, cx, h1 / 2, cz, col); solid(fw, h1, fd, cx, cz);
        const h2b = h - h1; mb.box('bldg', fw * 0.72, h2b, fd * 0.72, cx, h1 + h2b / 2, cz, col); mb.box('flat', fw * 0.74, 0.5, fd * 0.74, cx, h + 0.25, cz, 0x4a4a4c);
        if (r() < 0.55) mb.cyl('flat', 0.18, 0.3, 14 + r() * 14, cx, h + 8, cz, 0xb8b8b8, 5);
        if (r() < 0.5) { mb.box('flat', 4, 2, 4, cx + fw * 0.15, h + 1.5, cz, 0x6a6a6c); }
        mb.box('flat', fw + 2, 3.2, fd + 2, cx, 1.6, cz, 0x5a5a5e); }
    } else if (d === 'commercial') {
      for (const [cx, cz, sz] of sub(2)) { if (r() < 0.12) { tree(cx, cz, 0.9); continue; } const fw = sz - 6 - r() * 6, fd = sz - 6 - r() * 6, h = 9 + r() * 22, col = BRICK[Math.floor(r() * BRICK.length)];
        mb.box('bldg', fw, h, fd, cx, h / 2, cz, col); solid(fw, h, fd, cx, cz); mb.box('flat', fw + 0.6, 0.6, fd + 0.6, cx, h + 0.3, cz, 0x5a5654); if (r() < 0.7) mb.box('flat', 3, 1.8, 3, cx - fw * 0.2, h + 1.5, cz + fd * 0.1, 0x7a7a7c);
        const sign = [0xd8302a, 0x2a62b8, 0xe8c030, 0x2a8a4a][Math.floor(r() * 4)]; mb.box('lamp', fw * 0.6, 1.3, 0.3, cx, 4.4, cz + fd / 2 + 0.2, sign); }
    } else if (d === 'residential') {
      mb.box('flat', 72, 0.04, 6, 48, 0.19, 48, 0x56565a);
      for (let a = 0; a < 4; a++) for (const side of [-1, 1]) { if (r() < 0.1) { tree(20 + a * 17, 48 + side * 28, 1); continue; } const hx = 20 + a * 17 + (r() - 0.5) * 3, hz = 48 + side * 25, w = 10 + r() * 3, dd = 8 + r() * 3, col = HOUSE[Math.floor(r() * HOUSE.length)];
        mb.box('bldg', w, 5.2, dd, hx, 2.6, hz, col); mb.gable(w + 1, dd + 1, 2.6, hx, 5.2, hz, [0x4a3a34, 0x3a3a3e, 0x5a4a3a, 0x6a3a30][Math.floor(r() * 4)]); solid(w, 5, dd, hx, hz);
        mb.box('flat', 3.4, 1.6, 6, hx + w * 0.2, 0.9, hz + side * (dd / 2 + 3.5), 0x6a6a6a); // driveway
        if (r() < 0.6) tree(hx + (r() - 0.5) * 8, hz + side * (dd / 2 + 6), 0.8 + r() * 0.4); }
    } else if (d === 'industrial') {
      const nw = 1 + Math.floor(r() * 2); for (let a = 0; a < nw; a++) { const w = 38 + r() * 20, dd = 18 + r() * 10, cz = 26 + a * 30, h = 9 + r() * 5, col = [0x7a8896, 0x8a7a68, 0x6a7a6a, 0x9a9a98][Math.floor(r() * 4)]; mb.box('flat', w, h, dd, 34, h / 2, cz, col); mb.box('flat', w + 0.6, 0.5, dd + 0.6, 34, h + 0.25, cz, 0x4a4a4e); solid(w, h, dd, 34, cz); for (let v = 0; v < 3; v++) mb.box('flat', 2.2, 1.6, 2.2, 22 + v * 11, h + 1.2, cz, 0x8a8a8c); }
      for (let t = 0; t < 2 + Math.floor(r() * 2); t++) { const tx = 60 + (t % 2) * 12, tz = 22 + Math.floor(t / 2) * 16 + r() * 6, th = 8 + r() * 5; mb.cyl('flat', 5, 5, th, tx, th / 2, tz, [0xd8d8d0, 0xb0b4b8, 0xc8a070][t % 3], 12); mb.cone('flat', 5.2, 1.6, tx, th + 0.8, tz, 0x8a8a8a, 12); post(5, th, tx, tz); }
      for (let c = 0; c < 8; c++) { const cx = 16 + (c % 4) * 14, cz = 70 + Math.floor(c / 4) * 5, lvl = Math.floor(r() * 3); const col = [0xc8302a, 0x2a62b8, 0xd8a02a, 0x3a8a4a, 0x8a4a2a][Math.floor(r() * 5)]; mb.box('flat', 12, 2.6, 2.4, cx, 1.3, cz, col); if (lvl) mb.box('flat', 12, 2.6, 2.4, cx, 3.9, cz, [0x6a8aa8, 0xc8c0a8][c % 2]); }
      solid(56, 3, 12, 40, 72.5);
      const ns = 1 + Math.floor(r() * 3); for (let s = 0; s < ns; s++) { const sx = 66 + s * 7 - (ns - 1) * 3, sz = 62 - s * 6, H = 48 + r() * 24; mb.cyl('flat', 1.9, 2.8, H, sx, H / 2, sz, 0xc8c4bc, 10); mb.cyl('flat', 2.0, 2.2, 6, sx, H * 0.6, sz, 0xc8302a, 10); mb.cyl('flat', 2.0, 2.2, 6, sx, H * 0.85, sz, 0xc8302a, 10); mb.cyl('flat', 2.1, 1.9, 1.2, sx, H + 0.6, sz, 0x2a2a2a, 10); post(2.8, H, sx, sz); stacks.push([W(sx), H + 1.2, Z(sz), 0.8 + r() * 0.6]); }
    } else { // park
      for (let t = 0; t < 14; t++) tree(16 + r() * 64, 16 + r() * 64, 0.8 + r() * 0.7);
      mb.box('flat', 72, 0.05, 4, 48, 0.2, 48, 0xc4b896); mb.box('flat', 4, 0.05, 72, 48, 0.2, 48, 0xc4b896);
      if (r() < 0.45) { mb.cyl('flat', 11, 11, 0.3, 30, 0.15, 30, 0x4a7a9a, 18); }
      for (let b = 0; b < 4; b++) mb.box('flat', 2, 0.5, 0.6, 26 + b * 6, 0.5, 44.4, 0x6a4a2a);
    }
    // a few landmarks: the cell next to the tunnel gets a plaza and city arch so you know where home is
    const grp = mb.build(this.mats); this.plant(grp, woods, i + j * 7); grp.position.set(x0, 0, z0); grp.updateMatrix(); grp.matrixAutoUpdate = false;
    this.root.add(grp); this.chunks.set(this.key(i, j), { grp, cols, stacks }); this.stacksDirty = true;
  }

  // the same spruce and aspen that grow around Corlanes
  plant(grp, list, seed) {
    const V = this.g.vegetation; if (!list.length || !V?.geos) return; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
    const by = { spruce: [], aspenTrunk: [] }; list.forEach((t, k) => by[(k * 5 + seed) % 3 ? 'aspenTrunk' : 'spruce'].push(t));
    for (const [k, l] of Object.entries(by)) for (const part of k === 'spruce' ? ['spruce'] : ['aspenTrunk', 'aspenLeaf']) { if (!l.length) continue; const m = new THREE.InstancedMesh(V.geos[part], V.mats[part], l.length); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(l.length * 3).fill(1), 3); /* like the trees in the forest, so they share a shader */ l.forEach(([x, z, s], n) => m.setMatrixAt(n, M.compose(p.set(x, 0.1, z), q.setFromAxisAngle(up, x * 3 + z), sc.setScalar(s * 0.62)))); m.computeBoundingSphere(); m.userData.shared = true; m.matrixAutoUpdate = false; grp.add(m); }
  }

  update(dt, pp, night) {
    this.t += dt; const ci = Math.floor((pp.x - CX) / PITCH), cj = Math.floor(pp.z / PITCH), R = 3;
    if (ci !== this.cell[0] || cj !== this.cell[1]) { this.cell = [ci, cj]; this.queue = []; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) if (!this.chunks.has(this.key(ci + a, cj + b))) this.queue.push([ci + a, cj + b, a * a + b * b]); this.queue.sort((p, q) => q[2] - p[2]);
      for (const k of [...this.chunks.keys()]) { const [i, j] = k.split(',').map(Number); if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) > R + 1) this.drop(k); } this.smogK = smogAround(ci, cj); }
    for (let n = 0, budget = this.chunks.size < 9 ? 9 : 1; n < budget && this.queue.length; n++) { const [i, j] = this.queue.pop(); if (!this.chunks.has(this.key(i, j))) this.buildChunk(i, j); }
    // windows glow at night, lamps warm up
    streetUniforms.uLamps.value = Math.min(1, night * 1.6); this.mats.bldg.emissiveIntensity = Math.min(1, night * 1.4) * 0.95; this.mats.lamp.color.setRGB(0.75 + night * 1.6, 0.74 + night * 1.2, 0.7 + night * 0.5);
    if (this.stacksDirty) { this.stacksDirty = false; this.stacks = []; for (const c of this.chunks.values()) for (const s of c.stacks) this.stacks.push(s); }
    // smog plumes
    const near = this.stacks.filter((s) => Math.abs(s[0] - pp.x) < 420 && Math.abs(s[2] - pp.z) < 420).slice(0, 24); let n = 0; const D = this.dummy, wx = 0.8, wz = 0.35;
    near.forEach((s, k) => { for (let p = 0; p < 26 && n < this.N; p++) { const t = (this.t * 0.05 + p / 26 + k * 0.37) % 1; D.position.set(s[0] + wx * t * 90 + Math.sin(p * 2.1 + k) * 2, s[1] + t * 55, s[2] + wz * t * 90 + Math.cos(p * 1.7 + k) * 2); const sc = (2.2 + t * 15) * s[3] * (t > 0.9 ? (1 - t) * 10 : 1); D.scale.setScalar(sc); D.rotation.set(p, p * 0.7, 0); D.updateMatrix(); this.puffs.setMatrixAt(n++, D.matrix); } });
    this.puffs.count = n; this.puffs.instanceMatrix.needsUpdate = true;
  }
}
