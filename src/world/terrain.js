// Heightfield terrain with carved lake, muskeg, creeks and graded roads.
import * as THREE from 'three';
import { WORLD, TOWN, LAKE, SWAMP, SWAMPS, swampR, RIVERS, ROADS, PADS, FIELDS, CUTBLOCKS, FROSTBITE, OCEAN, PLAINS, AIRSTRIP, stripDist, stripClear } from './layout.js';
import { makeNoise2D, fbm, ridged, smoothstep, clamp, lerp, resample, SpatialHash, srgb, mulberry32 } from '../core/utils.js';
import { Tex, worldTex } from '../core/textures.js';
import { addSeason, addHaze, addGround } from '../core/shaders.js';

const C = {
  grass: srgb(0x6a7a3c), forest: srgb(0x4a4e2e), hay: srgb(0xa89c55), rock: srgb(0x7a766d), alpine: srgb(0x8d8779),
  snow: srgb(0xeef1f5), shore: srgb(0x7a6c50), gravel: srgb(0x8b8172), lot: srgb(0x8a8070), muskeg: srgb(0x55502f), cut: srgb(0x75683f),
  dry: srgb(0x9a8f5a), lush: srgb(0x56702e), lawn: srgb(0x6f8540), dirt: srgb(0x6e5a40), forestDark: srgb(0x2c3822), rockDark: srgb(0x55555a),
  sand: srgb(0xcdbd94), wetSand: srgb(0x8f8366), seabed: srgb(0x3d5560), pebble: srgb(0x8a8578),
};

export class Terrain {
  constructor() {
    this.size = WORLD.size; this.seg = WORLD.seg; this.n = this.seg + 1; this.cell = this.size / this.seg; this.half = this.size / 2;
    this.noise = [];
    for (let i = 0; i < 8; i++) this.noise.push(makeNoise2D(WORLD.seed + i * 101));
    this.h = new Float32Array(this.n * this.n);
    this.roadHash = new SpatialHash(32); this.riverHash = new SpatialHash(32);
    this.roads = []; this.rivers = []; this.bridges = []; this.seaLevel = OCEAN.sea; this.gradeHash = new SpatialHash(128);
    this.groundSnow = 0; this.zoneF = 0; // zoneF: 0..1, how deep into Frostbite Basin the camera is (always winter in there)
  }

  baseHeight(x, z) {
    const N = this.noise;
    let h = 30 + fbm(N[0], x / 900, z / 900, 4) * 42 + fbm(N[1], x / 230, z / 230, 3) * 10;
    h -= smoothstep(-200, 1300, x * 0.4 + z * 0.9) * 22;
    const mN = smoothstep(-620, -1500, z);
    // broad massifs with sharp crests (ridged^1.3 at a large scale), not a forest of needles
    const massif = (nz, s, ox) => 0.62 * ridged(nz, x / s + ox, z / s, 4) + 0.38 * (fbm(nz, x / (s * 1.7) - ox, z / (s * 1.7), 3) * 0.5 + 0.5);
    h += mN * (60 + Math.pow(massif(N[2], 820, 0), 1.25) * 470);
    const mW = smoothstep(-900, -1620, x);
    h += mW * (40 + Math.pow(massif(N[3], 700, 7), 1.25) * 340);
    const mE = smoothstep(1100, 1650, x) * smoothstep(400, -600, z);
    h += mE * ridged(N[4], x / 400, z / 400, 4) * 180;
    return h;
  }
  lakeR(ang) { return LAKE.r * (1 + 0.16 * this.noise[5](Math.cos(ang) * 1.3 + 5, Math.sin(ang) * 1.3 + 5)); }

  // bilinear sample of current grid (used during generation)
  gridSample(x, z) {
    const fx = clamp((x + this.half) / this.cell, 0, this.seg - 0.001), fz = clamp((z + this.half) / this.cell, 0, this.seg - 0.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, n = this.n, h = this.h;
    return lerp(lerp(h[j * n + i], h[j * n + i + 1], u), lerp(h[(j + 1) * n + i], h[(j + 1) * n + i + 1], u), v);
  }

  generate() {
    const n = this.n, h = this.h, half = this.half, cell = this.cell;
    const forEach = (fn) => { for (let j = 0; j < n; j++) { const z = -half + j * cell; for (let i = 0; i < n; i++) fn(j * n + i, -half + i * cell, z); } };
    forEach((k, x, z) => { h[k] = this.baseHeight(x, z); });
    // erode needle peaks: blur the high country so crests read as ridgelines at 8 m grid spacing
    for (let pass = 0; pass < 3; pass++) {
      const src = h.slice();
      for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
        const k = j * n + i; const w = smoothstep(110, 220, src[k]); if (w <= 0) continue;
        const avg = (src[k - 1] + src[k + 1] + src[k - n] + src[k + n] + src[k - n - 1] + src[k - n + 1] + src[k + n - 1] + src[k + n + 1] + src[k] * 2) / 10;
        h[k] = lerp(src[k], avg, w * 0.85);
      }
    }

    // --- Windswept Plains: the land is pressed flat and rolls in long, low swells (carved before the swamps, lakes and roads so they cut through it)
    { const PL = PLAINS; let tg = 0; for (let a = 0; a < 8; a++) tg += this.gridSample(PL.x + Math.cos(a) * 160, PL.z + Math.sin(a) * 160); tg = tg / 8 + 1.5; this.plainsH = tg;
      forEach((k, x, z) => { const d = Math.hypot(x - PL.x, z - PL.z); if (d > PL.r + PL.blend) return; const w = smoothstep(PL.r + PL.blend, PL.r * 0.6, d) * 0.94; const roll = this.noise[7](x / 170, z / 170) * 2.6 + this.noise[6](x / 55, z / 55) * 0.7; h[k] = lerp(h[k], tg + roll, w); }); }
    // --- the airstrip: a long level rectangle (done again after the roads, so nothing leaves a bump in it)
    { let a = 0, c = 0; for (let u = -300; u <= 300; u += 30) { a += this.gridSample(AIRSTRIP.x + AIRSTRIP.dx * u, AIRSTRIP.z + AIRSTRIP.dz * u); c++; } this.stripH = a / c; }
    const levelStrip = (blend) => forEach((k, x, z) => { const d = stripDist(x, z); if (d < blend) h[k] = lerp(this.stripH, h[k], smoothstep(0, blend, d)); });
    levelStrip(AIRSTRIP.blend);
    // --- pads (town + sites)
    const pads = [{ ...TOWN }, ...PADS];
    for (const p of pads) if (!p.late) p.h = this.gridSample(p.x, p.z) - (p === pads[0] ? 0 : 0.5);
    this.townH = pads[0].h;
    forEach((k, x, z) => {
      for (const p of pads) {
        if (p.late) continue; const d = Math.hypot(x - p.x, z - p.z); if (d > p.r + p.blend) continue;
        h[k] = lerp(p.h, h[k], smoothstep(p.r, p.r + p.blend, d));
      }
    });
    this.pads = pads;

    // --- lake
    let minRim = Infinity;
    for (let a = 0; a < 48; a++) { const ang = a / 48 * Math.PI * 2, rr = this.lakeR(ang) + 60; minRim = Math.min(minRim, this.gridSample(LAKE.x + Math.cos(ang) * rr, LAKE.z + Math.sin(ang) * rr)); }
    this.lakeLevel = minRim - 1.5;
    forEach((k, x, z) => {
      const dx = x - LAKE.x, dz = z - LAKE.z, d = Math.hypot(dx, dz); if (d > LAKE.r * 1.3 + 70) return;
      const rr = this.lakeR(Math.atan2(dz, dx));
      if (d < rr) { const t = d / rr; h[k] = this.lakeLevel - 0.4 - LAKE.depth * (1 - t * t) * (0.7 + 0.3 * this.noise[6](x / 40, z / 40)); }
      else if (d < rr + 60) { const t = (d - rr) / 60; const shore = this.lakeLevel + 0.3 + t * 3; h[k] = lerp(shore, Math.max(h[k], this.lakeLevel + 0.5), smoothstep(0, 1, t)); }
    });
    // --- swamps (Beaver Muskeg, Blackwater Swamp): one water level each, hummocks poking out, a soft wet rim
    this.swamps = SWAMPS.map((s) => ({ ...s }));
    for (const S of this.swamps) {
      let minS = Infinity;
      for (let a = 0; a < 48; a++) { const ang = a / 48 * Math.PI * 2, rr = swampR(S, ang) + 40; minS = Math.min(minS, this.gridSample(S.x + Math.cos(ang) * rr, S.z + Math.sin(ang) * rr)); }
      S.level = minS - (S.deep ? 0.9 : 0.6); S.maxR = S.r * (S.wobble ? 1.35 : 1);
      forEach((k, x, z) => {
        const dx = x - S.x, dz = z - S.z, d = Math.hypot(dx, dz); if (d > S.maxR + 80) return;
        const rr = swampR(S, Math.atan2(dz, dx));
        let mound = this.noise[7](x / 35, z / 35) * 0.9 + this.noise[6](x / 12, z / 12) * 0.3;
        if (S.deep) { const ch = Math.abs(this.noise[5](x / 70 + 9, z / 70 - 3)); mound = mound * 0.8 + 0.15 - smoothstep(0.12, 0.0, ch) * 1.1; } // winding black channels
        const inner = S.level - 0.35 + mound;
        if (d < rr) h[k] = inner; else if (d < rr + 80) { const t = (d - rr) / 80; h[k] = lerp(Math.max(inner, S.level + 0.3), Math.max(h[k], S.level + 0.4), smoothstep(0, 1, t)); }
      });
    }
    this.swampLevel = this.swamps[0].level;

    // --- ocean: a sand beach rising from the waterline, a gently shelving seabed, then deep water
    const SEA = OCEAN.sea; this.seaLevel = SEA;
    forEach((k, x, z) => {
      const lin = (x - OCEAN.ax) * OCEAN.nx + (z - OCEAN.az) * OCEAN.nz; if (lin < -360) return;
      const u = this.seaU(x, z);
      if (u >= 0) h[k] = SEA - (0.3 + 0.062 * u + 40 * smoothstep(70, 650, u));
      else if (u > -320) {
        const dune = (this.noise[4](x / 22, z / 22) * 0.4 + this.noise[7](x / 60, z / 60) * 0.55) * smoothstep(-6, -40, u) * (1 - smoothstep(-130, -70, u));
        const beach = SEA - 0.3 - u * 0.045 + dune;
        h[k] = lerp(h[k], beach, smoothstep(-320, -120, u));
      }
    });

    // --- late pads (marina lot, coastal town): levelled to a fixed height after the lake and sea are carved
    forEach((k, x, z) => { for (const p of pads) { if (!p.late) continue; const d = Math.hypot(x - p.x, z - p.z); if (d > p.r + p.blend) continue; h[k] = lerp(p.h, h[k], smoothstep(p.r, p.r + p.blend, d)); } });

    // --- rivers: levels, then a graded valley (so the water has a bed to run in), then the carved channel
    const rsamp = (R, s) => { const o = [0]; for (let i = 1; i < s.length; i++) o.push(o[i - 1] + Math.hypot(s[i].x - s[i - 1].x, s[i].z - s[i - 1].z)); return o; };
    for (const R of RIVERS) {
      const s = resample(R.pts, 6); const len = rsamp(R, s), total = len[len.length - 1];
      let lvl = [];
      if (R.follow) { // mountain creek: follows the land down to Loon Lake
        const raw = s.map((p) => this.gridSample(p.x, p.z));
        const sm = raw.map((_, i) => { let a = 0, c = 0; for (let k = -10; k <= 10; k++) { const q = raw[clamp(i + k, 0, raw.length - 1)]; a += q; c++; } return a / c; });
        for (let i = 0; i < s.length; i++) lvl.push(i === 0 ? sm[0] - 1.6 : Math.min(lvl[i - 1] - 0.012, sm[i] - 1.6));
        for (let i = 0; i < lvl.length; i++) lvl[i] = Math.max(lvl[i], this.lakeLevel);
      } else if (R.toSea) { lvl = s.map((_, i) => lerp(this.lakeLevel, SEA + 0.1, len[i] / total)); }
      else if (R.fromSwamp !== undefined) {
        const S = this.swamps[R.fromSwamp], end = s[s.length - 1]; let jl = S.level;
        for (const smp of this.rivers[R.joins].samples) if (Math.hypot(smp.x - end.x, smp.z - end.z) < 8) { jl = smp.level; break; }
        lvl = s.map((_, i) => lerp(S.level, jl, len[i] / total));
      }
      const samples = [];
      s.forEach((p, i) => {
        const inLake = Math.hypot(p.x - LAKE.x, p.z - LAKE.z) < this.lakeR(Math.atan2(p.z - LAKE.z, p.x - LAKE.x)) - 8;
        const inSwampW = R.fromSwamp !== undefined && !!this.inSwamp(p.x, p.z, -10);
        const inSea = this.seaU(p.x, p.z) > 6;
        const smp = { x: p.x, z: p.z, level: lvl[i], half: R.half, inLake: inLake || inSwampW, inSea, river: R };
        samples.push(smp);
        if (!smp.inLake && !inSea) { this.riverHash.insert(p.x, p.z, smp); if (i % 2 === 0) this.gradeHash.insert(p.x, p.z, smp); }
      });
      this.rivers.push({ def: R, samples });
    }
    const GRADE = 110;
    forEach((k, x, z) => {
      const near = this.gradeHash.queryFast(x, z, []); if (!near.length) return;
      let best = null, bd = Infinity; for (const s of near) { const d = Math.hypot(x - s.x, z - s.z); if (d < bd) { bd = d; best = s; } }
      if (bd > best.half + GRADE || this.inStill(x, z)) return;
      const floor = best.level + 0.4 + Math.max(0, bd - best.half) * 0.03;
      h[k] = lerp(h[k], floor, 1 - smoothstep(best.half + 28, best.half + GRADE, bd));
    });
    forEach((k, x, z) => {
      const near = this.riverHash.queryFast(x, z, []); if (!near.length) return;
      let best = null, bd = Infinity; for (const s of near) { const d = Math.hypot(x - s.x, z - s.z); if (d < bd) { bd = d; best = s; } }
      if (bd < best.half && !this.inStill(x, z)) { const bed = best.level - 0.9 - 1.7 * (1 - (bd / best.half) ** 2); h[k] = Math.min(h[k], bed); }
    });

    // --- roads
    for (const R of ROADS) {
      const s = resample(R.pts, 4);
      let hh = s.map((p) => this.gridSample(p.x, p.z));
      const win = R.type === 'paved' ? 14 : 8;
      for (let pass = 0; pass < 2; pass++) hh = hh.map((_, i) => { let a = 0, c = 0; for (let k = -win; k <= win; k++) { a += hh[clamp(i + k, 0, hh.length - 1)]; c++; } return a / c; });
      // keep roads above water
      const samples = s.map((p, i) => {
        const nx = s[Math.min(i + 1, s.length - 1)].x - s[Math.max(i - 1, 0)].x, nz = s[Math.min(i + 1, s.length - 1)].z - s[Math.max(i - 1, 0)].z; const l = Math.hypot(nx, nz) || 1;
        const smp = { x: p.x, z: p.z, h: hh[i], half: R.half, type: R.type, road: R, dx: nx / l, dz: nz / l, i };
        this.roadHash.insert(p.x, p.z, smp); return smp;
      });
      // creek crossings: the road climbs onto a bridge deck 2.5 m above the water and the channel stays open beneath it
      for (const smp of samples) { const w = this.riverNear(smp.x, smp.z); if (w && w.d < w.s.half + 4) smp.bridge = w.s; }
      for (let i = 0; i < samples.length; i++) {
        if (!samples[i].bridge) continue; let j = i; while (j + 1 < samples.length && samples[j + 1].bridge) j++;
        let lv = -Infinity; for (let q = i; q <= j; q++) lv = Math.max(lv, samples[q].bridge.level);
        const top = Math.max(lv + 3.4, ...samples.slice(i, j + 1).map((q) => q.h - 0.5));
        for (let q = Math.max(0, i - 16); q <= Math.min(samples.length - 1, j + 16); q++) { const dist = (q < i ? i - q : q > j ? q - j : 0) * 4; samples[q].h = Math.max(samples[q].h, top - dist * 0.07); }
        const a = samples[Math.max(0, i - 1)], b = samples[Math.min(samples.length - 1, j + 1)]; const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
        const br = { road: R, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, rot: Math.atan2(dx, dz), len: len + 4, half: R.half + 0.6, top, type: R.type }; br.cos = Math.cos(br.rot); br.sin = Math.sin(br.rot);
        this.bridges.push(br); i = j;
      }
      for (let pass = 0; pass < 2; pass++) for (let i = 1; i < samples.length - 1; i++) if (!samples[i].bridge) samples[i].h = Math.max(samples[i].h, (samples[i - 1].h + samples[i + 1].h) / 2 - 0.05);
      this.roads.push({ def: R, samples });
    }
    forEach((k, x, z) => {
      const near = this.roadHash.queryFast(x, z, []); if (!near.length) return;
      let best = null, bd = Infinity; for (const s of near) { const d = Math.hypot(x - s.x, z - s.z); if (d < bd) { bd = d; best = s; } }
      const flat = best.half + 2.5;
      if (bd < flat + 14) { const rv = this.riverNear(x, z); if (rv && rv.d < rv.s.half + 1) return; } // leave the channel open under bridges
      if (bd < flat) h[k] = best.h - 0.05;
      else if (bd < flat + 14) h[k] = lerp(best.h - 0.05, h[k], smoothstep(flat, flat + 14, bd));
    });
    levelStrip(16);
    forEach((k, x, z) => { const c = stripClear(x, z); if (c < 200) h[k] = Math.min(h[k], this.stripH + c); });
  }

  riverNear(x, z) {
    const near = this.riverHash.queryFast(x, z, []); if (!near.length) return null;
    let best = null, bd = Infinity; for (const s of near) { const d = Math.hypot(x - s.x, z - s.z); if (d < bd) { bd = d; best = s; } }
    return { s: best, d: bd };
  }
  roadNear(x, z) {
    const near = this.roadHash.queryFast(x, z, []); if (!near.length) return null;
    let best = null, bd = Infinity; for (const s of near) { const d = Math.hypot(x - s.x, z - s.z); if (d < bd) { bd = d; best = s; } }
    return { s: best, d: bd };
  }

  heightAt(x, z) {
    const fx = clamp((x + this.half) / this.cell, 0, this.seg - 0.0001), fz = clamp((z + this.half) / this.cell, 0, this.seg - 0.0001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, n = this.n, h = this.h;
    const ha = h[j * n + i], hb = h[j * n + i + 1], hc = h[(j + 1) * n + i], hd = h[(j + 1) * n + i + 1];
    if (u + v <= 1) return ha + (hb - ha) * u + (hc - ha) * v;
    return hd + (hc - hd) * (1 - u) + (hb - hd) * (1 - v);
  }
  normalAt(x, z, out = new THREE.Vector3()) {
    const e = 1.5; const hl = this.heightAt(x - e, z), hr = this.heightAt(x + e, z), hd = this.heightAt(x, z - e), hu = this.heightAt(x, z + e);
    return out.set(hl - hr, 2 * e, hd - hu).normalize();
  }
  // signed distance to the shoreline of Driftwood Bay (metres, positive = out in the water); wobbly so the coast isn't a ruler line
  seaU(x, z) {
    const lin = (x - OCEAN.ax) * OCEAN.nx + (z - OCEAN.az) * OCEAN.nz; if (lin < -420) return lin;
    return lin + 26 * this.noise[5](x / 260 + 3, z / 260) + 7 * this.noise[6](x / 55, z / 55);
  }
  inStill(x, z) { // lake, swamp or sea basin: river grading leaves these alone
    const dx = x - LAKE.x, dz = z - LAKE.z; if (Math.hypot(dx, dz) < this.lakeR(Math.atan2(dz, dx)) + 4) return true;
    if (this.inSwamp(x, z, -4)) return true;
    return this.seaU(x, z) > -2;
  }
  sandAt(x, z) { const u = this.seaU(x, z); return u > -48 && u < 30 && this.heightAt(x, z) < OCEAN.sea + 4.5; }
  // the bridge deck under (x, z), if any
  bridgeAt(x, z, pad = 0) {
    for (const b of this.bridges) { const dx = x - b.x, dz = z - b.z; const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos; if (Math.abs(lz) <= b.len / 2 + pad && Math.abs(lx) <= b.half + pad) return b; }
    return null;
  }
  waterLevelAt(x, z) {
    let lvl = -Infinity;
    if ((x - OCEAN.ax) * OCEAN.nx + (z - OCEAN.az) * OCEAN.nz > -70 && this.seaU(x, z) > -10) lvl = this.seaLevel;
    const dl = Math.hypot(x - LAKE.x, z - LAKE.z); if (dl < LAKE.r * 1.3 + 60) lvl = this.lakeLevel;
    for (const S of this.swamps) { const dx = x - S.x, dz = z - S.z, ds = Math.hypot(dx, dz); if (ds < S.maxR + 40 && ds < swampR(S, Math.atan2(dz, dx)) + 40) lvl = Math.max(lvl, S.level); }
    const r = this.riverNear(x, z); if (r && r.d < r.s.half + 5) lvl = Math.max(lvl, r.s.level);
    return lvl;
  }
  // depth for things that walk or drive: zero on a bridge deck.  rawDepth is what a boat sees (under the bridge too).
  rawDepth(x, z) { const l = this.waterLevelAt(x, z); return l === -Infinity ? 0 : Math.max(0, l - this.heightAt(x, z)); }
  waterDepth(x, z) { if (this.bridges.length && this.bridgeAt(x, z)) return 0; return this.rawDepth(x, z); }
  // the swamp you're in (or within pad metres of), or null
  inSwamp(x, z, pad = 0) { for (const S of this.swamps) { const dx = x - S.x, dz = z - S.z, d = Math.hypot(dx, dz); if (d < S.maxR + pad && d < swampR(S, Math.atan2(dz, dx)) + pad) return S; } return null; }
  swampEdge(x, z) { let best = 1e9; for (const S of this.swamps) { const dx = x - S.x, dz = z - S.z; best = Math.min(best, Math.hypot(dx, dz) - swampR(S, Math.atan2(dz, dx))); } return best; } // <0 inside
  inField(x, z) { for (const f of FIELDS) if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) return true; return false; }
  onStrip(x, z, pad = 0) { return stripDist(x, z) <= pad; }
  inCutblock(x, z) { for (const f of CUTBLOCKS) if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) return true; return false; }
  inTown(x, z, pad = 0) { return Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r + pad; }
  nearPad(x, z, pad = 0) { for (const p of this.pads) if (Math.hypot(x - p.x, z - p.z) < p.r + pad) return p; return null; }
  forestDensity(x, z) {
    let f = smoothstep(-0.3, 0.25, fbm(this.noise[6], x / 380, z / 380, 3));
    if (this.inField(x, z) || this.inCutblock(x, z) || this.onStrip(x, z, 30) || stripClear(x, z) < 24) return 0;
    const dt = Math.hypot(x - TOWN.x, z - TOWN.z); f *= smoothstep(TOWN.r - 20, TOWN.r + 90, dt); f *= smoothstep(PLAINS.r * 0.75, PLAINS.r + 70, Math.hypot(x - PLAINS.x, z - PLAINS.z));
    for (const p of PADS) f *= smoothstep(p.r * 0.7, p.r + 25, Math.hypot(x - p.x, z - p.z));
    if ((x - OCEAN.ax) * OCEAN.nx + (z - OCEAN.az) * OCEAN.nz > -260) f *= smoothstep(-30, -110, this.seaU(x, z)); // no timber on the beach
    return f;
  }
  surfaceAt(x, z) {
    if (this.waterDepth(x, z) > 0.08) return 'water';
    const r = this.roadNear(x, z); if (r && r.d < r.s.half + 0.6) return r.s.type === 'paved' ? 'paved' : 'gravel';
    const hgt = this.heightAt(x, z);
    if (this.groundSnow > 0.45 || Math.hypot(x - FROSTBITE.x, z - FROSTBITE.z) < FROSTBITE.r + 40) return 'snow';
    if (this.inSwamp(x, z)) return 'mud';
    if (this.sandAt(x, z)) return 'sand';
    if (hgt > 330) return 'rock';
    if (this.inTown(x, z, -60)) return 'gravel';
    if (this.inField(x, z)) return 'grass';
    return this.forestDensity(x, z) > 0.45 ? 'forest' : 'grass';
  }
  colorAt(x, z, hgt, ny) {
    let c = C.grass;
    const fd = this.forestDensity(x, z); const N = this.noise;
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    // meadow variety: cured September grass, greener swales, darker moss under timber
    const dry = smoothstep(-0.25, 0.45, N[5](x / 140 + 3, z / 140 - 7) + N[4](x / 40, z / 40) * 0.25);
    const meadow = mix(mix(C.grass, C.dry, dry * 0.75), C.lush, smoothstep(0.35, 0.8, N[3](x / 90, z / 90)) * 0.5);
    c = mix(meadow, C.forest, smoothstep(0.2, 0.7, fd));
    const pw = smoothstep(PLAINS.r + 90, PLAINS.r * 0.55, Math.hypot(x - PLAINS.x, z - PLAINS.z)); // prairie: wheat-gold grass, patches of grey-green sage
    if (pw > 0) { const prairie = mix([0.52, 0.47, 0.2], [0.42, 0.45, 0.19], smoothstep(-0.3, 0.5, N[3](x / 70, z / 70))); c = mix(c, mix(prairie, [0.42, 0.46, 0.3], smoothstep(0.35, 0.7, N[2](x / 45 + 8, z / 45)) * 0.5), pw * 0.9); }
    if (this.inField(x, z)) c = mix(C.hay, C.dry, N[2](x / 25, z / 25) * 0.3 + 0.2);
    if (this.inCutblock(x, z)) c = mix(C.cut, C.dry, smoothstep(0, 0.6, N[1](x / 30, z / 30)) * 0.5);
    // town: mowed lawns, gravel yards and worn dirt, not one big slab
    const dt = Math.hypot(x - TOWN.x, z - TOWN.z);
    if (dt < TOWN.r) {
      const lawn = mix(C.lawn, C.dry, smoothstep(0.1, 0.7, N[6](x / 35, z / 35)) * 0.45);
      const yard = smoothstep(-0.15, -0.4, N[7](x / 55 + 11, z / 55 - 4)) * (1 - smoothstep(TOWN.r * 0.35, TOWN.r * 0.85, dt));
      const town = mix(lawn, mix(C.lot, C.dirt, smoothstep(0.2, 0.7, N[4](x / 9, z / 9)) * 0.5), yard);
      c = mix(town, c, smoothstep(TOWN.r * 0.6, TOWN.r, dt));
    }
    const p = this.nearPad(x, z, -10); if (p && p !== this.pads[0]) c = mix(mix(C.lot, C.dirt, 0.35), c, 0.45);
    const se = this.swampEdge(x, z); if (se < 40) { const S = this.inSwamp(x, z, 40); const bog = S?.deep ? mix(C.muskeg, [0.16, 0.19, 0.1], smoothstep(-0.3, 0.4, N[4](x / 20, z / 20))) : C.muskeg; c = mix(bog, c, smoothstep(-30, 40, se)); }
    const wl = this.waterLevelAt(x, z); if (wl > -Infinity && hgt < wl + 1.4) c = mix(C.shore, c, smoothstep(wl, wl + 1.4, hgt));
    if ((x - OCEAN.ax) * OCEAN.nx + (z - OCEAN.az) * OCEAN.nz > -160) { // beach: dry sand, damp sand at the tide line, pebbles, then a sandy seabed that deepens to teal
      const u = this.seaU(x, z); const peb = smoothstep(0.1, 0.5, N[4](x / 14, z / 14));
      const dry = mix(C.sand, C.pebble, peb * 0.35 * smoothstep(-70, -20, u)); const wet = mix(C.wetSand, C.sand, smoothstep(-14, -2, u));
      let sc = mix(dry, wet, smoothstep(-16, -3, u)); sc = u > 0 ? mix(C.wetSand, C.seabed, smoothstep(2, 60, u)) : sc;
      c = mix(c, sc, smoothstep(-95, -45, u));
    }
    const rn = this.roadNear(x, z); if (rn && rn.d < rn.s.half + 4) c = mix(C.gravel, c, smoothstep(rn.s.half, rn.s.half + 4, rn.d));
    // mountain zonation: dark spruce/fir timber up the flanks → alpine meadow & scree → rock on cliffs → snow on gentler high ground
    const tj = N[2](x / 160, z / 160) * 30; // ragged treeline
    const timber = smoothstep(95, 150, hgt) * smoothstep(330 + tj, 270 + tj, hgt) * smoothstep(0.55, 0.72, ny);
    c = mix(c, mix(C.forestDark, C.forest, N[4](x / 60, z / 60) * 0.5 + 0.3), timber * 0.9);
    if (hgt > 280) c = mix(c, C.alpine, smoothstep(290 + tj, 380 + tj, hgt));
    c = mix(c, mix(C.rock, C.rockDark, N[3](x / 50, z / 50) * 0.5 + 0.5), smoothstep(0.74, 0.56, ny));
    if (hgt > 360) c = mix(c, C.snow, smoothstep(370 + tj, 440 + tj, hgt) * smoothstep(0.5, 0.72, ny));
    // Frostbite Basin: deep snow on everything that isn't a sheer cliff, wind-packed drifts in blue-white
    const fz = smoothstep(FROSTBITE.r + 70, FROSTBITE.r * 0.6, Math.hypot(x - FROSTBITE.x, z - FROSTBITE.z));
    if (fz > 0) { const drift = mix(C.snow, [0.8, 0.87, 0.95], smoothstep(-0.2, 0.6, N[4](x / 24, z / 24)) * 0.55); c = mix(c, drift, fz * smoothstep(0.38, 0.66, ny) * 0.97); if (rn && rn.d < rn.s.half) c = mix(c, [0.72, 0.76, 0.8], fz * 0.55); }
    const v = 0.88 + 0.24 * (this.noise[7](x / 18, z / 18) * 0.5 + 0.5);
    return [c[0] * v, c[1] * v, c[2] * v];
  }

  // The ground is split into tiles (TILE x TILE cells each) so the GPU only draws the tiles in view.
  // Each tile has three detail levels: every vertex up close, every 2nd mid-range, every 5th far away.
  // A short skirt hangs off each tile edge to hide hairline gaps where two detail levels meet.
  buildMesh() { const it = this.meshSteps(); let r; do r = it.next(); while (!r.done); return r.value; }
  *meshSteps() { // the same, a row or a tile at a time (the Dunes are built while you drive toward them)
    const n = this.n, half = this.half, cell = this.cell;
    const col = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3);
    const tmp = new THREE.Vector3();
    for (let j = 0; j < n; j++) { yield; for (let i = 0; i < n; i++) {
      const k = j * n + i, x = -half + i * cell, z = -half + j * cell, y = this.h[k];
      this.normalAt(x, z, tmp); nor[k * 3] = tmp.x; nor[k * 3 + 1] = tmp.y; nor[k * 3 + 2] = tmp.z;
      const c = this.colorAt(x, z, y, tmp.y); col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
    } }
    const mat = addGround(addSeason(new THREE.MeshLambertMaterial({ vertexColors: true }), { snowTex: 'mix(vec3(0.74, 0.83, 1.0), vec3(1.06, 1.05, 1.03), smoothstep(0.25, 0.95, texture2D(uDirt, vGw.xz * 0.023).g * 0.9 + texture2D(uDirt, vGw.zx * 0.19).g * 0.45))' }), 'land', worldTex('turf'), worldTex('dirt'));
    const TILE = 50, STEPS = [1, 2, 5], SKIRT = 18;
    const group = new THREE.Group(); group.name = 'terrain'; this.tiles = [];
    const tileGeo = (ti, tj, step) => {
      const i0 = ti * TILE, j0 = tj * TILE, m = TILE / step + 1;
      const vCount = m * m + 4 * m; // grid + one skirt row per edge
      const pos = new Float32Array(vCount * 3), cl = new Float32Array(vCount * 3), nr = new Float32Array(vCount * 3), uv = new Float32Array(vCount * 2);
      let v = 0;
      const put = (gi, gj, drop) => {
        const k = gj * n + gi, x = -half + gi * cell, z = -half + gj * cell;
        pos[v * 3] = x; pos[v * 3 + 1] = this.h[k] - drop; pos[v * 3 + 2] = z; uv[v * 2] = x / 6; uv[v * 2 + 1] = z / 6;
        for (let c = 0; c < 3; c++) { cl[v * 3 + c] = col[k * 3 + c]; nr[v * 3 + c] = nor[k * 3 + c]; }
        return v++;
      };
      for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) put(i0 + a * step, j0 + b * step, 0);
      const idx = []; const G = (a, b) => b * m + a;
      for (let b = 0; b < m - 1; b++) for (let a = 0; a < m - 1; a++) { const p0 = G(a, b), p1 = p0 + 1, p2 = p0 + m, p3 = p2 + 1; idx.push(p0, p2, p1, p1, p2, p3); }
      // skirts: [edge vertex list in winding order]
      const edges = [
        Array.from({ length: m }, (_, a) => G(a, 0)),
        Array.from({ length: m }, (_, b) => G(m - 1, b)),
        Array.from({ length: m }, (_, a) => G(m - 1 - a, m - 1)),
        Array.from({ length: m }, (_, b) => G(0, m - 1 - b)),
      ];
      for (const e of edges) {
        const low = e.map((top) => { const x = pos[top * 3], z = pos[top * 3 + 2]; return put(Math.round((x + half) / cell), Math.round((z + half) / cell), SKIRT); });
        for (let q = 0; q < m - 1; q++) { const t0 = e[q], t1 = e[q + 1], l0 = low[q], l1 = low[q + 1]; idx.push(t0, t1, l0, t1, l1, l0); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
      g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox();
      return g;
    };
    const tilesPer = this.seg / TILE;
    for (let tj = 0; tj < tilesPer; tj++) for (let ti = 0; ti < tilesPer; ti++) { yield;
      const lods = STEPS.map((s, li) => { const m = new THREE.Mesh(tileGeo(ti, tj, s), mat); m.receiveShadow = li === 0; m.visible = false; m.name = 'terrainTile'; group.add(m); return m; });
      const cx = -half + (ti + 0.5) * TILE * cell, cz = -half + (tj + 0.5) * TILE * cell;
      this.tiles.push({ cx, cz, r: TILE * cell * 0.71, lods, cur: -1 });
    }
    this.mesh = group; this.material = mat;
    this.updateTiles(new THREE.Vector3(0, 0, 0), 1e9);
    return group;
  }
  // Pick each tile's detail level from its distance to the camera (called every frame; cheap).
  updateTiles(camPos, viewDist, nearDist = 450, cap = 1e9) {
    if (!this.tiles) return;
    for (const t of this.tiles) {
      const d = Math.max(0, Math.hypot(t.cx - camPos.x, t.cz - camPos.z) - t.r);
      const lvl = d > cap ? -1 : d < nearDist ? 0 : d < nearDist * 2.2 ? 1 : 2; // far tiles stay drawn (the backdrop needs a horizon), unless fog hides them (cap)
      if (lvl === t.cur) continue;
      if (t.cur >= 0) t.lods[t.cur].visible = false; if (lvl >= 0) t.lods[lvl].visible = true; t.cur = lvl;
    }
  }

  buildRoads() {
    const group = new THREE.Group(); group.name = 'roads';
    const dirt = worldTex('dirt'), gravelMat = addGround(addSeason(new THREE.MeshLambertMaterial({ map: dirt, color: 0x9d9486, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { autumn: false, snowAmt: 0.6 }), 'gravel', dirt, dirt);
    const pavedMat = addGround(addSeason(new THREE.MeshLambertMaterial({ map: worldTex('road'), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), { autumn: false, snowAmt: 0.25 }), 'paved', dirt, dirt);
    const trailMat = addGround(addSeason(new THREE.MeshLambertMaterial({ map: dirt, color: 0x82745c, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { autumn: false }), 'gravel', dirt, dirt);
    for (const R of this.roads) {
      const ss = R.samples; const paved = R.def.type === 'paved';
      const layers = paved ? [{ w: R.def.half + 1.4, mat: gravelMat, lift: 0.08, tile: 6 }, { w: R.def.half, mat: pavedMat, lift: 0.13, tile: 10 }] : [{ w: R.def.half, mat: R.def.type === 'trail' ? trailMat : gravelMat, lift: 0.1, tile: 6 }];
      for (const L of layers) {
        const pos = [], uv = [], idx = [], A = [-1, -0.5, 0, 0.5, 1], N = A.length; let vlen = 0;
        for (let i = 0; i < ss.length; i++) {
          const s = ss[i]; const px = -s.dz, pz = s.dx;
          if (i > 0) vlen += Math.hypot(s.x - ss[i - 1].x, s.z - ss[i - 1].z);
          for (const a of A) { // five points across, so the road follows the ground and is a touch higher in the middle
            const x = s.x + px * L.w * a, z = s.z + pz * L.w * a;
            const y = Math.max(s.h - 0.05, this.heightAt(x, z)) + L.lift + (1 - a * a) * (paved ? 0.05 : 0.02);
            pos.push(x, y, z); uv.push((a + 1) / 2, vlen / L.tile);
          }
          if (i > 0) for (let k = 0; k < N - 1; k++) { const b = (i - 1) * N + k; idx.push(b, b + 1, b + N, b + 1, b + N + 1, b + N); } // wound to face the sky
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
        const m = new THREE.Mesh(g, L.mat); m.receiveShadow = true; group.add(m);
      }
    }
    return group;
  }

  buildWater() {
    const group = new THREE.Group(); group.name = 'water';
    const nrm = Tex.water(); nrm.repeat.set(30, 30);
    this.waterMat = new THREE.MeshStandardMaterial({ color: 0x2b4752, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.9, normalMap: nrm, normalScale: new THREE.Vector2(0.25, 0.25), depthWrite: false });
    this.swampMat = new THREE.MeshStandardMaterial({ color: 0x2b2a1b, roughness: 0.2, metalness: 0.05, transparent: true, opacity: 0.92, normalMap: nrm, normalScale: new THREE.Vector2(0.1, 0.1), depthWrite: false });
    const lake = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r * 1.3 + 60, 72), this.waterMat);
    lake.rotation.x = -Math.PI / 2; lake.position.set(LAKE.x, this.lakeLevel, LAKE.z); group.add(lake);
    this.nrm = nrm;
    // Driftwood Bay: one big sheet clipped to the shoreline's far side, with a slow rolling normal map
    const onrm = nrm.clone(); onrm.needsUpdate = true; onrm.repeat.set(0.07, 0.07);
    this.seaMat = new THREE.MeshStandardMaterial({ color: 0x1d4a60, roughness: 0.07, metalness: 0.2, transparent: true, opacity: 0.9, normalMap: onrm, normalScale: new THREE.Vector2(0.55, 0.55), depthWrite: false });
    { const O = OCEAN, tx = O.nz, tz = -O.nx; const P = (t, d) => [O.ax + tx * t + O.nx * d, O.az + tz * t + O.nz * d];
      const poly = [P(-5200, -70), P(5200, -70), P(5200, 7000), P(-5200, 7000)]; const shape = new THREE.Shape(); poly.forEach(([px, pz], i) => (i ? shape.lineTo(px, -pz) : shape.moveTo(px, -pz)));
      const sea = new THREE.Mesh(new THREE.ShapeGeometry(shape), this.seaMat); sea.rotation.x = -Math.PI / 2; sea.position.y = this.seaLevel; sea.frustumCulled = false; sea.name = 'sea'; group.add(sea); }
    this.blackMat = new THREE.MeshStandardMaterial({ color: 0x1a2114, roughness: 0.3, metalness: 0.05, transparent: true, opacity: 0.95, normalMap: nrm, normalScale: new THREE.Vector2(0.06, 0.06), depthWrite: false }); // still, tea-black water with a green scum
    for (const S of this.swamps) { // water sheet that follows each swamp's own shoreline, so it never spills past the rim
      const shape = new THREE.Shape(); for (let a = 0; a <= 96; a++) { const ang = a / 96 * Math.PI * 2, rr = swampR(S, ang) + 45; const px = Math.cos(ang) * rr, py = -Math.sin(ang) * rr; a ? shape.lineTo(px, py) : shape.moveTo(px, py); }
      const sw = new THREE.Mesh(new THREE.ShapeGeometry(shape, 1), S.deep ? this.blackMat : this.swampMat); sw.rotation.x = -Math.PI / 2; sw.position.set(S.x, S.level, S.z); group.add(sw);
    }
    for (const R of this.rivers) {
      const ss = R.samples; const pos = [], uv = [], idx = []; let v = 0, vi = 0, last = null;
      for (let i = 0; i < ss.length; i++) {
        const s = ss[i]; const a = ss[Math.max(0, i - 1)], b = ss[Math.min(ss.length - 1, i + 1)];
        if (s.inSea && a.inSea) break; // the sea sheet takes over at the river mouth
        let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        if (last) v += Math.hypot(s.x - last.x, s.z - last.z) / 8; last = s;
        const w = s.half + 4;
        pos.push(s.x - dz * w, s.level, s.z + dx * w, s.x + dz * w, s.level, s.z - dx * w); uv.push(0, v, 1, v);
        if (i > 0) { const q = (i - 1) * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
        vi++;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, this.waterMat); group.add(m);
    }
    return group;
  }

  update(dt) { // slow drift of the water ripples (creeks and lake barely, the open sea a little more)
    if (this.nrm) { this.nrm.offset.y = (this.nrm.offset.y + dt * 0.004) % 1; this.nrm.offset.x = (this.nrm.offset.x + dt * 0.0015) % 1; }
    if (this.seaMat) { const n = this.seaMat.normalMap; n.offset.x = (n.offset.x + dt * 0.006) % 1; n.offset.y = (n.offset.y + dt * 0.0035) % 1; }
  }

  // Distant ranges: three rings of continuous ridged terrain (forested foothills → rock → snowfields)
  // so the horizon reads like the northern Rockies instead of separate cones.
  buildBackdrop() {
    const group = new THREE.Group(); group.name = 'backdrop';
    const mat = addHaze(new THREE.MeshLambertMaterial({ vertexColors: true }));
    const N = this.noise;
    const forest = srgb(0x26301f), forest2 = srgb(0x34402a), rock = srgb(0x5d5f63), rock2 = srgb(0x7a756c), snow = srgb(0xeef2f7), shade = srgb(0xb8c4d6);
    const rings = [{ R: 2150, w: 520, amp: 0.55, base: 60 }, { R: 2700, w: 650, amp: 0.85, base: 90 }, { R: 3350, w: 800, amp: 1.15, base: 140 }];
    const AS = 420, RS = 10;
    for (const ring of rings) {
      const pos = [], col = [], idx = [];
      for (let j = 0; j <= RS; j++) {
        const rt = j / RS; const rad = ring.R - ring.w * 0.5 + rt * ring.w; const bell = Math.sin(rt * Math.PI) ** 0.7;
        for (let i = 0; i <= AS; i++) {
          const ang = (i / AS) * Math.PI * 2; const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
          const north = Math.max(0, -Math.sin(ang)), west = Math.max(0, -Math.cos(ang)), east = Math.max(0, Math.cos(ang));
          const big = 0.4 + Math.max(north, west * 0.9, east * 0.45);
          const rg = ridged(N[2], x / 1250 + ring.R, z / 1250, 5); const fine = ridged(N[3], x / 420, z / 420, 3);
          let hgt = ring.base + (Math.pow(rg, 1.35) * 620 + fine * 55) * ring.amp * big * bell - 40; hgt = lerp(hgt, -8, smoothstep(-260, 20, this.seaU(x, z))); // open ocean: no mountains in the bay
          pos.push(x, hgt, z);
          col.push(0, 0, 0);
        }
      }
      for (let j = 0; j < RS; j++) for (let i = 0; i < AS; i++) { const a = j * (AS + 1) + i, b = a + 1, c = a + AS + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      // colour by altitude + slope: timber on the lower slopes, scree and cliffs, snow that only sticks to gentler ground
      const P = geo.attributes.position, Nn = geo.attributes.normal, Cc = geo.attributes.color; const top = 560 * ring.amp;
      for (let k = 0; k < P.count; k++) {
        const x = P.getX(k), y = P.getY(k), z = P.getZ(k), ny = Nn.getY(k); const jitter = N[4](x / 90, z / 90) * 0.5 + 0.5;
        const tl = top * (0.28 + jitter * 0.08), sl = top * (0.5 + jitter * 0.12);
        let c = y < tl ? (jitter > 0.5 ? forest : forest2) : (jitter > 0.45 ? rock : rock2);
        const tree = smoothstep(tl + 40, tl - 40, y); c = [lerp(rock[0], c[0], tree), lerp(rock[1], c[1], tree), lerp(rock[2], c[2], tree)];
        const s = smoothstep(sl - 60, sl + 80, y) * smoothstep(0.45, 0.75, ny); const sc = ny > 0.8 ? snow : shade;
        c = [lerp(c[0], sc[0], s), lerp(c[1], sc[1], s), lerp(c[2], sc[2], s)];
        Cc.setXYZ(k, c[0], c[1], c[2]);
      }
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; group.add(m);
    }
    { // foothills from the edge of the playable square out under the first range, so there is land to see from the air
      const H = this.half, P = 320, ROWS = [0, 40, 130, 280, 520, 900], pos = [], col = [], idx = [];
      ROWS.forEach((out, j) => { for (let i = 0; i <= P; i++) {
        const q = (i % P) / P * 4, sd = Math.floor(q), t = (q - sd) * 2 - 1, ex = [t, 1, -t, -1][sd], ez = [-1, t, 1, -t][sd], k = (H + out) / H, x = ex * H * k, z = ez * H * k;
        const e = this.heightAt(ex * (H - 1), ez * (H - 1)), hill = 30 + fbm(N[6], x / 260, z / 260, 3) * 45; let y = lerp(e, hill, smoothstep(0, 520, out)) - (j ? 0 : 1.5); y = lerp(y, Math.min(y, -8), smoothstep(-160, 10, this.seaU(x, z)));
        const c0 = this.colorAt(ex * (H - 1), ez * (H - 1), e, 0.95), w = smoothstep(0, 280, out) * 0.8, f = i % 7 < 3 ? forest : forest2; pos.push(x, y, z); col.push(lerp(c0[0], f[0], w), lerp(c0[1], f[1], w), lerp(c0[2], f[2], w));
      } });
      for (let j = 0; j < ROWS.length - 1; j++) for (let i = 0; i < P; i++) { const a = j * (P + 1) + i, b = a + 1, c = a + P + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      if (geo.attributes.normal.getY(2) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; geo.setIndex(idx); geo.computeVertexNormals(); }
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.name = 'foothills'; group.add(m);
    }
    return group;
  }

  // Top-down map image (hillshade + features)
  // The map picture. It takes a moment to work out, so it is done a few rows at a time: paintMap(ms) returns true while there is more to do
  mapCanvas(px = 800) { if (!this._map) { const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.fillStyle = '#7d8a5c'; g.fillRect(0, 0, px, px); this._map = c; this._mapJob = this.mapRows(c, g, px); } return this._map; }
  paintMap(ms) { this.mapCanvas(); const t = performance.now(); while (this._mapJob) { if (this._mapJob.next().done) this._mapJob = null; else if (performance.now() - t > ms) break; } return !!this._mapJob; }
  *mapRows(c, g, px) {
    const n = px >> 1, small = document.createElement('canvas'), sg = small.getContext('2d'), img = sg.createImageData(n, n), tmp = new THREE.Vector3(); small.width = small.height = n; // worked out at half size and smoothed up; the roads go on top at full size
    for (let y = 0; y < n; y++) { for (let x = 0; x < n; x++) {
      const wx = -this.half + (x + 0.5) / n * this.size, wz = -this.half + (y + 0.5) / n * this.size;
      const hh = this.heightAt(wx, wz); this.normalAt(wx, wz, tmp);
      let col;
      const wd = this.waterDepth(wx, wz);
      if (wd > 0.1) col = [70, 110, 130];
      else {
        const fd = this.forestDensity(wx, wz);
        col = this.inField(wx, wz) ? [196, 186, 120] : fd > 0.4 ? [92, 112, 70] : [150, 162, 104];
        if (hh > 300) col = [150, 146, 136]; if (hh > 420) col = [235, 238, 240];
        const shadeF = clamp(0.55 + (tmp.x * -0.6 + tmp.z * -0.4 + tmp.y * 0.6) * 0.7, 0.4, 1.25);
        col = col.map((v) => v * shadeF);
        if (Math.floor(hh) % 25 === 0) col = col.map((v) => v * 0.85); // contours
      }
      const k = (y * n + x) * 4; img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255;
    }
    yield; }
    sg.putImageData(img, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, px, px);
    const toP = (v) => (v + this.half) / this.size * px;
    for (const R of this.roads) {
      g.strokeStyle = R.def.type === 'paved' ? '#2b2b2b' : R.def.type === 'trail' ? '#7a5a3a' : '#b58a55'; g.lineWidth = R.def.type === 'paved' ? 3 : 2; g.setLineDash(R.def.type === 'trail' ? [4, 3] : []);
      g.beginPath(); R.samples.forEach((s, i) => (i ? g.lineTo(toP(s.x), toP(s.z)) : g.moveTo(toP(s.x), toP(s.z)))); g.stroke();
    }
    g.setLineDash([]);
  }
}
