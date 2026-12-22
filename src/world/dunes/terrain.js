// Heightfield for the Hollow Dunes: a huge lake, pale beaches, a sea of crescent sand dunes, badland bluffs and boreal hills.
// It is a Terrain (same API as Corlanes' ground), but with its own shape, colours and no ocean, swamps or airfield.
import * as THREE from 'three';
import { Terrain } from '../terrain.js';
import { makeNoise2D, fbm, ridged, smoothstep, clamp, lerp, resample, SpatialHash, srgb } from '../../core/utils.js';
import { Tex } from '../../core/textures.js';
import { addHaze } from '../../core/shaders.js';
import { DUNES, LAKE, DUNEFIELD, PORTAL, TOWNS } from './layout.js';

const C = {
  sand: srgb(0xdcc48e), sandLight: srgb(0xeedcaa), sandDark: srgb(0xb8985c), wet: srgb(0x9a8660), beach: srgb(0xe6d6a8),
  scrub: srgb(0x7e8660), grass: srgb(0x8c8a4a), dryGrass: srgb(0xb0a266), forest: srgb(0x3e4a2a), aspen: srgb(0x6a7a36),
  bad1: srgb(0xb8825a), bad2: srgb(0x8a5a3c), bad3: srgb(0xd8b890), bad4: srgb(0x6a4a38), rock: srgb(0x8a8476),
  gravel: srgb(0x9a8e7a), lot: srgb(0x9a8e7c), lawn: srgb(0x8a9a4e),
};

export class DunesTerrain extends Terrain {
  constructor() {
    super();
    this.size = DUNES.size; this.seg = DUNES.seg; this.n = this.seg + 1; this.cell = this.size / this.seg; this.half = this.size / 2;
    this.noise = []; for (let i = 0; i < 8; i++) this.noise.push(makeNoise2D(DUNES.seed + i * 101));
    this.h = new Float32Array(this.n * this.n);
    this.swamps = []; this.rivers = []; this.bridges = []; this.pads = []; this.roads = []; this.seaLevel = -1e9;
    this.lakeLevel = LAKE.level; this.ponds = [];
    this.cosR = Math.cos(DUNEFIELD.rot); this.sinR = Math.sin(DUNEFIELD.rot);
    // the two town sites. Sandpiper Landing sits just inland of the lake's south-east shore.
    const a = 0.82, rr = this.lakeR(a) + 120; this.landing = { x: LAKE.x + Math.cos(a) * rr, z: LAKE.z + Math.sin(a) * rr, ...TOWNS.landing };
    this.dam = { ...TOWNS.dam };
  }
  lakeR(ang) { return LAKE.r * (1 + 0.17 * this.noise[5](Math.cos(ang) * 1.4 + 5, Math.sin(ang) * 1.4 + 5) + 0.07 * this.noise[6](Math.cos(ang) * 3 + 1, Math.sin(ang) * 3)); }
  lakeD(x, z) { const dx = x - LAKE.x, dz = z - LAKE.z; return Math.hypot(dx, dz) - this.lakeR(Math.atan2(dz, dx)); } // <0 inside the lake

  duneMask(x, z) { // 0..1: how deep into the sand sea
    const dx = x - DUNEFIELD.x, dz = z - DUNEFIELD.z; const u = (dx * this.cosR + dz * this.sinR) / DUNEFIELD.rx, v = (-dx * this.sinR + dz * this.cosR) / DUNEFIELD.rz;
    const d = Math.hypot(u, v) + this.noise[4](x / 300, z / 300) * 0.12;
    return smoothstep(1.0, 0.55, d);
  }
  duneHeight(x, z) {
    const N = this.noise; const m = this.duneMask(x, z); if (m <= 0) return 0;
    // crescent ridges run across the wind (wind from the west-south-west): stretch the noise along the ridge, squash it across
    const u = x * this.cosR + z * this.sinR, v = -x * this.sinR + z * this.cosR;
    const warp = N[3](u / 420, v / 420) * 90;
    let r = ridged(N[2], (u + warp) / 150, v / 330, 3); r = smoothstep(0.18, 0.92, r);
    const big = smoothstep(0.1, 0.9, fbm(N[1], u / 520 + 3, v / 620, 3) * 0.5 + 0.5); // tall dunes in the middle of the field
    let h = (r * (9 + 24 * big)) * m;
    h += (fbm(N[7], x / 38, z / 38, 2) * 1.2 + Math.sin((u + warp * 0.4) / 5.5 + N[6](x / 60, z / 60) * 3) * 0.28) * m; // ripples
    h += Math.pow(smoothstep(380, 0, Math.hypot(x - (DUNEFIELD.x + 40), z - (DUNEFIELD.z - 20))), 2) * 26 * m; // the big star dune
    return h;
  }
  baseHeight(x, z) {
    const N = this.noise;
    let h = 27 + fbm(N[0], x / 800, z / 800, 3) * 6 + fbm(N[1], x / 140, z / 140, 2) * 1.6;
    // badland bluffs: east and north, terraced like banded sandstone
    const t = (v) => { const q = v * 5, f = Math.floor(q); return (f + smoothstep(0.55, 1, q - f)) / 5; };
    const rim = Math.max(smoothstep(560, 1100, x), smoothstep(-420, -1000, z) * 0.95, smoothstep(820, 1150, z) * 0.7);
    h += rim * (46 + t(clamp(ridged(N[2], x / 300, z / 300, 4), 0, 1)) * 105);
    // boreal hills behind the lake (west and north-west): rolling, wooded
    const hill = Math.max(smoothstep(-760, -1180, x), smoothstep(-300, -900, z) * smoothstep(100, -500, x) * 0.7);
    h += hill * (24 + (fbm(N[3], x / 230, z / 230, 4) * 0.5 + 0.5) * 70);
    h += this.duneHeight(x, z);
    return h;
  }

  generate() { for (const _ of this.generateSteps()); }
  *generateSteps() { // a few rows at a time, so it can be worked out while you drive toward the tunnel
    const n = this.n, h = this.h, half = this.half, cell = this.cell;
    const forEach = function* (fn) { for (let j = 0; j < n; j++) { if (j % 4 === 0) yield; const z = -half + j * cell; for (let i = 0; i < n; i++) fn(j * n + i, -half + i * cell, z); } };
    yield* forEach((k, x, z) => { h[k] = this.baseHeight(x, z); });
    // soften the bluffs a little so they read as ridgelines at 10 m spacing
    for (let pass = 0; pass < 2; pass++) { yield; const src = h.slice(); for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; const w = smoothstep(60, 140, src[k]); if (w <= 0) continue; const avg = (src[k - 1] + src[k + 1] + src[k - n] + src[k + n] + src[k - n - 1] + src[k - n + 1] + src[k + n - 1] + src[k + n + 1] + src[k] * 2) / 10; h[k] = lerp(src[k], avg, w * 0.8); } }
    // --- town pads (levelled), before the lake and roads
    const pads = [this.landing, this.dam].map((t) => ({ ...t, blend: 55 })); this.pads = pads;
    for (const p of pads) p.h = (p === pads[0] ? LAKE.level + 3.4 : this.gridSample(p.x, p.z) - 0.4);
    this.townH = pads[0].h; this.damH = pads[1].h;
    yield* forEach((k, x, z) => { for (const p of pads) { const d = Math.hypot(x - p.x, z - p.z); if (d > p.r + p.blend) continue; h[k] = lerp(p.h, h[k], smoothstep(p.r, p.r + p.blend, d)); } });
    // --- the lake: a wide shallow bowl, long pale beaches
    yield* forEach((k, x, z) => {
      const d = this.lakeD(x, z); if (d > 150) return;
      if (d < 0) { const t = clamp(-d / (LAKE.r * 0.9), 0, 1); h[k] = LAKE.level - 0.6 - 15 * Math.pow(t, 0.8) * (0.8 + 0.2 * this.noise[6](x / 50, z / 50)); }
      else { const t = smoothstep(0, 150, d); const beach = LAKE.level + 0.35 + d * 0.026; h[k] = lerp(beach, Math.max(h[k], LAKE.level + 1.2), t); }
    });
    // --- ponds in the dune hollows
    const dr = this.noise[5]; for (let i = 0; i < 40 && this.ponds.length < 3; i++) {
      const x = DUNEFIELD.x + (Math.sin(i * 12.9898) * 43758.5 % 1) * 700 - 350 + 60, z = DUNEFIELD.z + (Math.sin(i * 78.233) * 12345.6 % 1) * 560 - 280;
      if (this.duneMask(x, z) < 0.4 || this.lakeD(x, z) < 160 || this.ponds.some((p) => Math.hypot(p.x - x, p.z - z) < 260)) continue;
      let mn = 1e9; for (let a = 0; a < 12; a++) mn = Math.min(mn, this.gridSample(x + Math.cos(a / 12 * 6.283) * 36, z + Math.sin(a / 12 * 6.283) * 36));
      this.ponds.push({ x, z, r: 30 + (i % 3) * 8, level: mn - 0.4 });
    }
    for (const P of this.ponds) yield* forEach((k, x, z) => { const d = Math.hypot(x - P.x, z - P.z); if (d > P.r + 30) return; if (d < P.r) h[k] = P.level - 0.5 - 1.6 * (1 - d / P.r); else { const t = (d - P.r) / 30; h[k] = lerp(P.level + 0.25, Math.max(h[k], P.level + 0.5), smoothstep(0, 1, t)); } });
    // --- roads
    const L = this.landing, Dm = this.dam;
    const main = [[PORTAL.x - 80, PORTAL.z], [PORTAL.x, PORTAL.z], [-880, 585], [-640, 560], [-420, 520], [-250, 470], [L.x - 160, L.z + 60], [L.x - 60, L.z + 24], [L.x, L.z], [L.x + 140, L.z - 60], [260, 190], [480, -30], [640, -300], [Dm.x - 80, Dm.z + 120], [Dm.x, Dm.z + 40], [Dm.x + 10, Dm.z - 40]];
    const dunes = [[L.x + 80, L.z + 40], [160, 330], [330, 400], [520, 380], [700, 300], [860, 160], [900, -80]];
    const shore = [[L.x - 90, L.z - 40], [-300, 40], [-420, 20], [-560, 330], [-760, 380]];
    const defs = [{ ...ROADS_DEF[0], pts: main }, { ...ROADS_DEF[1], pts: dunes }, { ...ROADS_DEF[2], pts: shore }];
    for (const R of defs) {
      const s = resample(R.pts, 4);
      let hh = s.map((p) => this.gridSample(p.x, p.z)); const win = R.type === 'paved' ? 14 : 8;
      for (let pass = 0; pass < 2; pass++) hh = hh.map((_, i) => { let a = 0, c = 0; for (let q = -win; q <= win; q++) { a += hh[clamp(i + q, 0, hh.length - 1)]; c++; } return a / c; });
      hh = hh.map((v) => Math.max(v, LAKE.level + 1.6)); // roads stay out of the water
      const samples = s.map((p, i) => { const nx = s[Math.min(i + 1, s.length - 1)].x - s[Math.max(i - 1, 0)].x, nz = s[Math.min(i + 1, s.length - 1)].z - s[Math.max(i - 1, 0)].z; const l = Math.hypot(nx, nz) || 1; const smp = { x: p.x, z: p.z, h: hh[i], half: R.half, type: R.type, road: R, dx: nx / l, dz: nz / l, i }; this.roadHash.insert(p.x, p.z, smp); return smp; });
      this.roads.push({ def: R, samples });
    }
    yield* forEach((k, x, z) => {
      const near = this.roadHash.queryFast(x, z, []); if (!near.length) return;
      let best = null, bd = Infinity; for (const s of near) { const d = Math.hypot(x - s.x, z - s.z); if (d < bd) { bd = d; best = s; } }
      const flat = best.half + 2.5;
      if (bd < flat) h[k] = best.h - 0.05; else if (bd < flat + 14) h[k] = lerp(best.h - 0.05, h[k], smoothstep(flat, flat + 14, bd));
    });
    // --- tunnel mouth: a level apron in front of the portal so the highway comes out of a cutting
    { const P = PORTAL, ph = this.gridSample(P.x + 40, P.z); this.portalH = ph; yield* forEach((k, x, z) => { const d = Math.hypot(x - (P.x + 30), z - P.z); if (d > 70) return; h[k] = lerp(ph - 0.05, h[k], smoothstep(34, 70, d)); }); }
  }

  // ---------------------------------------------------------------- queries (the base class's ocean / swamp / airfield bits don't apply here)
  seaU() { return -1e4; }
  inStill() { return false; }
  sandAt(x, z) { return this.duneMask(x, z) > 0.25 || this.lakeD(x, z) < 38 && this.heightAt(x, z) < LAKE.level + 5; }
  waterLevelAt(x, z) {
    let lvl = -Infinity; const dx = x - LAKE.x, dz = z - LAKE.z; if (dx * dx + dz * dz < (LAKE.r * 1.3) ** 2 && this.lakeD(x, z) < 6) lvl = LAKE.level;
    for (const P of this.ponds) if (Math.hypot(x - P.x, z - P.z) < P.r + 6) lvl = Math.max(lvl, P.level);
    return lvl;
  }
  inSwamp() { return null; }
  swampEdge() { return 1e9; }
  inField() { return false; }
  onStrip() { return false; }
  inCutblock() { return false; }
  inTown(x, z, pad = 0) { for (const p of this.pads) if (Math.hypot(x - p.x, z - p.z) < p.r + pad) return true; return false; }
  nearPad(x, z, pad = 0) { for (const p of this.pads) if (Math.hypot(x - p.x, z - p.z) < p.r + pad) return p; return null; }
  forestDensity(x, z) {
    if (this.duneMask(x, z) > 0.3 || this.lakeD(x, z) < 60) return 0;
    let f = smoothstep(-0.25, 0.3, fbm(this.noise[6], x / 330, z / 330, 3));
    const h = this.heightAt(x, z); f *= smoothstep(26, 40, h) * (1 - smoothstep(110, 160, h)); // trees on the hills, not on the flats or the bluff tops
    for (const p of this.pads) f *= smoothstep(p.r * 0.7, p.r + 30, Math.hypot(x - p.x, z - p.z));
    const P = PORTAL; f *= smoothstep(40, 110, Math.hypot(x - P.x, z - P.z));
    return f;
  }
  surfaceAt(x, z) {
    if (this.waterDepth(x, z) > 0.08) return 'water';
    const r = this.roadNear(x, z); if (r && r.d < r.s.half + 0.6) return r.s.type === 'paved' ? 'paved' : 'gravel';
    if (this.sandAt(x, z)) return 'sand';
    if (this.inTown(x, z, -50)) return 'gravel';
    if (this.heightAt(x, z) > 95) { const nrm = this.normalAt(x, z); if (nrm.y < 0.8) return 'rock'; }
    return this.forestDensity(x, z) > 0.45 ? 'forest' : 'grass';
  }
  colorAt(x, z, hgt, ny) {
    const N = this.noise; const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    // meadow: dry grass patches and sage scrub
    let c = mix(C.grass, C.dryGrass, smoothstep(-0.2, 0.5, N[5](x / 120, z / 120)));
    c = mix(c, C.scrub, smoothstep(0.3, 0.75, N[3](x / 70 + 4, z / 70)) * 0.55);
    const fd = this.forestDensity(x, z); c = mix(c, mix(C.forest, C.aspen, smoothstep(0.1, 0.5, N[4](x / 140, z / 140)) * 0.6), smoothstep(0.2, 0.7, fd));
    // the sand sea: wind-rippled, lighter on the crests, darker in the lee
    const dm = this.duneMask(x, z);
    if (dm > 0) {
      const lee = clamp(0.5 - ny * 0.5 + (N[7](x / 9, z / 9) * 0.1), 0, 1); const rip = Math.sin((x * this.cosR + z * this.sinR) / 2.4 + N[6](x / 40, z / 40) * 4) * 0.5 + 0.5;
      let s = mix(C.sandLight, C.sand, smoothstep(0.2, 0.6, 1 - ny + rip * 0.12)); s = mix(s, C.sandDark, clamp((0.97 - ny) * 4, 0, 0.8) * 0.8); s = mix(s, C.scrub, smoothstep(0.55, 0.9, N[3](x / 36, z / 36)) * 0.35 * (1 - smoothstep(0.5, 1, dm)));
      c = mix(c, s, smoothstep(0.02, 0.35, dm));
    }
    // lake beach: pale sand, damp at the waterline
    const ld = this.lakeD(x, z);
    if (ld < 110) { let b = mix(C.beach, C.sand, smoothstep(0.3, 0.8, N[4](x / 20, z / 20))); b = mix(C.wet, b, smoothstep(-2, 5, ld)); c = mix(c, b, smoothstep(110, 40, ld) * 0.95); }
    for (const P of this.ponds) { const d = Math.hypot(x - P.x, z - P.z); if (d < P.r + 18) c = mix(C.wet, c, smoothstep(P.r - 2, P.r + 18, d)); }
    // towns: lawns, gravel lots
    const tp = this.nearPad(x, z, -10); if (tp) c = mix(mix(C.lot, C.lawn, smoothstep(0.1, 0.7, N[6](x / 30, z / 30)) * 0.4), c, 0.35);
    // badland bands: horizontal strata that run with height, on the steep stuff
    const steep = smoothstep(0.86, 0.6, ny);
    if (hgt > 55 || steep > 0.2) {
      const band = Math.sin(hgt * 0.55 + N[2](x / 90, z / 90) * 3) * 0.5 + 0.5, band2 = Math.sin(hgt * 1.7 + 2) * 0.5 + 0.5;
      let b = mix(C.bad1, C.bad2, smoothstep(0.35, 0.65, band)); b = mix(b, C.bad3, smoothstep(0.7, 0.95, band2) * 0.5); b = mix(b, C.bad4, smoothstep(0.85, 1.0, band) * 0.6);
      c = mix(c, b, clamp(smoothstep(70, 120, hgt) * (0.35 + steep) + steep * 0.9, 0, 0.97));
    }
    const rn = this.roadNear(x, z); if (rn && rn.d < rn.s.half + 4) c = mix(C.gravel, c, smoothstep(rn.s.half, rn.s.half + 4, rn.d));
    const v = 0.9 + 0.2 * (N[7](x / 16, z / 16) * 0.5 + 0.5); return [c[0] * v, c[1] * v, c[2] * v];
  }

  // ---------------------------------------------------------------- meshes
  buildWater() {
    const group = new THREE.Group(); group.name = 'water';
    const nrm = Tex.water(); nrm.repeat.set(30, 30);
    this.waterMat = new THREE.MeshStandardMaterial({ color: 0x2f6b78, roughness: 0.1, metalness: 0.12, transparent: true, opacity: 0.88, normalMap: nrm, normalScale: new THREE.Vector2(0.3, 0.3), depthWrite: false });
    this.nrm = nrm;
    const lake = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r * 1.3 + 40, 64), this.waterMat); lake.rotation.x = -Math.PI / 2; lake.position.set(LAKE.x, LAKE.level, LAKE.z); group.add(lake);
    for (const P of this.ponds) { const m = new THREE.Mesh(new THREE.CircleGeometry(P.r + 8, 28), this.waterMat); m.rotation.x = -Math.PI / 2; m.position.set(P.x, P.level, P.z); group.add(m); }
    return group;
  }
  update(dt) { if (this.nrm) { this.nrm.offset.y = (this.nrm.offset.y + dt * 0.005) % 1; this.nrm.offset.x = (this.nrm.offset.x + dt * 0.002) % 1; } }
  // a low ring of distant bluffs and hazy blue ridges so the horizon isn't a cliff into nothing
  buildBackdrop() {
    const group = new THREE.Group(); group.name = 'backdrop'; const mat = addHaze(new THREE.MeshLambertMaterial({ vertexColors: true })); const N = this.noise;
    const AS = 200, RS = 6, R0 = 1700, W = 700; const pos = [], col = [], idx = [];
    const c1 = srgb(0x7a6a58), c2 = srgb(0x9a8f80), c3 = srgb(0x6c7a8a);
    for (let r = 0; r <= RS; r++) for (let a = 0; a < AS; a++) {
      const ang = a / AS * Math.PI * 2, rad = R0 + r / RS * W; const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
      const e = Math.min(r / 2, 1) * (1 - Math.max(0, (r - RS + 2) / 2) * 0.2);
      const y = 40 + (ridged(N[2], x / 420, z / 420, 4) * 0.7 + fbm(N[3], x / 800, z / 800, 3) * 0.3 + 0.35) * 170 * e;
      pos.push(x, y, z); const t = clamp((y - 40) / 160, 0, 1); const cc = t < 0.5 ? [c1[0] + (c2[0] - c1[0]) * t * 2, c1[1] + (c2[1] - c1[1]) * t * 2, c1[2] + (c2[2] - c1[2]) * t * 2] : [c2[0] + (c3[0] - c2[0]) * (t - 0.5) * 2, c2[1] + (c3[1] - c2[1]) * (t - 0.5) * 2, c2[2] + (c3[2] - c2[2]) * (t - 0.5) * 2]; col.push(...cc);
    }
    for (let r = 0; r < RS; r++) for (let a = 0; a < AS; a++) { const a2 = (a + 1) % AS, p0 = r * AS + a, p1 = r * AS + a2, p2 = (r + 1) * AS + a, p3 = (r + 1) * AS + a2; idx.push(p0, p1, p2, p1, p3, p2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; group.add(m); return group;
  }
  // The map picture. It takes a moment to work out, so it is done a few rows at a time: paintMap(ms) returns true while there is more to do
  mapCanvas(px = 800) { if (!this._map) { const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.fillStyle = '#7d8a5c'; g.fillRect(0, 0, px, px); this._map = c; this._mapJob = this.mapRows(c, g, px); } return this._map; }
  paintMap(ms) { this.mapCanvas(); const t = performance.now(); while (this._mapJob) { if (this._mapJob.next().done) this._mapJob = null; else if (performance.now() - t > ms) break; } return !!this._mapJob; }
  *mapRows(c, g, px) {
    const n = px >> 1, small = document.createElement('canvas'), sg = small.getContext('2d'), img = sg.createImageData(n, n), tmp = new THREE.Vector3(); small.width = small.height = n; // worked out at half size and smoothed up; the roads go on top at full size
    for (let y = 0; y < n; y++) { for (let x = 0; x < n; x++) {
      const wx = -this.half + (x + 0.5) / n * this.size, wz = -this.half + (y + 0.5) / n * this.size; const hh = this.heightAt(wx, wz); this.normalAt(wx, wz, tmp);
      let col; if (this.waterDepth(wx, wz) > 0.1) col = [70, 120, 140];
      else { const fd = this.forestDensity(wx, wz), dm = this.duneMask(wx, wz); col = dm > 0.3 ? [226, 204, 150] : fd > 0.4 ? [92, 112, 70] : hh > 90 ? [190, 130, 96] : [160, 158, 100]; const sh = clamp(0.55 + (tmp.x * -0.6 + tmp.z * -0.4 + tmp.y * 0.6) * 0.7, 0.45, 1.2); col = col.map((v) => v * sh); }
      const k = (y * n + x) * 4; img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255;
    }
    yield; }
    sg.putImageData(img, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, px, px);
    const toP = (v) => (v + this.half) / this.size * px;
    for (const R of this.roads) { g.strokeStyle = R.def.type === 'paved' ? '#2b2b2b' : R.def.type === 'trail' ? '#7a5a3a' : '#b58a55'; g.lineWidth = R.def.type === 'paved' ? 3 : 2; g.beginPath(); R.samples.forEach((s, i) => (i ? g.lineTo(toP(s.x), toP(s.z)) : g.moveTo(toP(s.x), toP(s.z)))); g.stroke(); }
  }
}
const ROADS_DEF = [
  { name: 'Highway 77 (Hollow Dunes)', type: 'paved', half: 5 },
  { name: 'Dune Run Road', type: 'gravel', half: 3.4 },
  { name: 'Lakeshore Trail', type: 'trail', half: 2.6 },
];
