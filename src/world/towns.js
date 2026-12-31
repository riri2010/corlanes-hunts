// New settlements: Whistle Stop (a prairie railhead town on the Windswept Plains), Driftwood Bay (a fishing town on the Pacific with a pier and the sea marina), Bunker's Rest (a trapper's town
// on the road to the bog), the Loon Lake Marina, and the franchise outlets (Fireweed Flats' chain row included).
import * as THREE from 'three';
import { Builder, Mats, HingedDoor, storefront } from './buildings.js';
import { Shopkeeper, Townsperson } from '../entities/npc.js';
import { OCEAN } from './layout.js';
import { CHAINS, OUTLETS } from '../systems/business.js';
import { mulberry32 } from '../core/utils.js';

const PI = Math.PI;
const R0 = Math.atan2(OCEAN.nx, OCEAN.nz); // Driftwood frame: local +z points out to sea, local +x runs along the shore
const DC = { x: 1120, z: 1024 };
const dwp = (s, q) => [DC.x + s * Math.cos(R0) + q * Math.sin(R0), DC.z - s * Math.sin(R0) + q * Math.cos(R0)];
const BR = { x: -1221, z: 150 };
const WS = { x: 1290, z: 130 }; // Whistle Stop on the Windswept Plains

// ------------------------------------------------------------------ props
const rowPal = [0xc8302a, 0x2a62b8, 0xe8c030, 0x3a8a3a, 0xe8e2d0, 0xa8602a, 0x7a3ab8, 0x2a2a2a];
function shelfUnit(b, lx, lz, len, axis, pal = rowPal, rows = 4, seed = 1) {
  const r = mulberry32(seed + Math.floor(lx * 7 + lz * 13)); const wood = Mats.wood(0x6a4a2a);
  if (axis === 'x') b.box(len, 2.1, 0.5, wood, lx, 1.05, lz); else b.box(0.5, 2.1, len, wood, lx, 1.05, lz);
  for (let row = 0; row < rows; row++) { const y = 0.42 + row * 0.5; let t = -len / 2 + 0.2;
    while (t < len / 2 - 0.2) { const iw = 0.16 + r() * 0.22, ih = 0.2 + r() * 0.22; const m = Mats.plain(pal[Math.floor(r() * pal.length)], 0.7); t += iw / 2; if (axis === 'x') b.box(iw, ih, 0.3, m, lx + t, y + ih / 2 - 0.05, lz + 0.22, { collide: false }); else b.box(0.3, ih, iw, m, lx + 0.22, y + ih / 2 - 0.05, lz + t, { collide: false }); t += iw / 2 + 0.05; } }
}
const counter = (b, lx, lz, len, mat, top) => { b.box(len, 1.0, 0.9, mat, lx, 0.5, lz); b.box(len + 0.1, 0.06, 1.0, top, lx, 1.03, lz, { collide: false }); };
const stool = (b, lx, lz, col = 0xb8241a) => { b.cyl(0.04, 0.04, 0.62, Mats.metal(0x8a8a8a), lx, 0.31, lz); b.cyl(0.22, 0.22, 0.1, Mats.plain(col, 0.5), lx, 0.66, lz); };
const till = (b, lx, lz) => { b.box(0.45, 0.3, 0.4, Mats.plain(0x2a2a2a, 0.5), lx, 1.2, lz, { collide: false }); b.box(0.3, 0.2, 0.02, Mats.emissive(0x7affc8, 0.6), lx, 1.3, lz + 0.21, { collide: false, cast: false }); };
const table = (b, lx, lz, col = 0x6a4a2a) => { b.cyl(0.55, 0.55, 0.06, Mats.wood(col), lx, 0.78, lz, { collide: true }); b.cyl(0.06, 0.09, 0.78, Mats.metal(0x7a7a7a), lx, 0.39, lz); for (const dx of [-0.95, 0.95]) stool(b, lx + dx, lz, 0x2a6a6a); };

// a flat-roofed shop with a door in the +z wall, interior volume, sign, awning and lights
function shop(game, parent, c) {
  const b = new Builder(game, parent); const { w, d } = c; const H = c.H || 3.7; const Y = c.y ?? game.terrain.heightAt(c.x, c.z) + 0.2;
  b.begin(c.x, Y, c.z, c.rot, c.name);
  b.foundation(-w / 2 - 0.3, -d / 2 - 0.3, w / 2 + 0.3, d / 2 + 0.3, 4); b.noGrass(-w / 2 - 1.5, -d / 2 - 1.5, w / 2 + 1.5, d / 2 + 4);
  b.floor(-w / 2, -d / 2, w / 2, d / 2, 0, c.floor || Mats.planks(0x8a6a48), { tile: 3 });
  const ext = c.ext; const ops = c.ops || [{ c: w * 0.2, w: 2.6, y0: 0.9, y1: 2.6, glass: true }, { c: w / 2, w: 1.5, y0: 0, y1: 2.4 }, { c: w * 0.8, w: 2.6, y0: 0.9, y1: 2.6, glass: true }];
  b.wall(-w / 2, d / 2, w / 2, d / 2, H, ext, ops);
  b.wall(-w / 2, -d / 2, w / 2, -d / 2, H, ext); b.wall(-w / 2, -d / 2, -w / 2, d / 2, H, ext); b.wall(w / 2, -d / 2, w / 2, d / 2, H, ext);
  b.box(w + 0.6, 0.3, d + 0.6, c.roof || Mats.metal(0x4a4e52), 0, H + 0.15, 0, { collide: false });
  b.box(w, 0.05, d, Mats.plain(0xe8e6e0, 0.9), 0, H - 0.03, 0, { collide: false, cast: false });
  b.box(w + 0.6, 1.5, 0.3, c.facade || ext, 0, H + 0.95, d / 2 + 0.15, { collide: false });
  storefront(b, w, d, H); const s = c.sign; b.sign(s.text, w * 0.86, 1.15, 0, H + 0.95, d / 2 + 0.36, { w: 1024, h: Math.round(1024 * 1.15 / (w * 0.86)), ...s });
  if (c.awning) { const n = Math.floor((w - 1) / 0.8); for (let i = 0; i < n; i++) b.box(0.8, 0.1, 1.9, i % 2 ? c.awning[0] : c.awning[1], -w / 2 + 0.9 + i * 0.8, 3.05, d / 2 + 1.0, { collide: false }); b.box(w - 1, 0.32, 0.08, c.awning[0], 0, 2.9, d / 2 + 1.95, { collide: false }); for (const sx of [-1, 1]) b.cyl(0.05, 0.05, 3, Mats.plain(0x2a2a2a, 0.5, 0.5), sx * (w / 2 - 0.5), 1.5, d / 2 + 1.9); }
  new HingedDoor(b, 0, d / 2, 1.5, 2.4, { name: c.name + ' door', mat: Mats.glass() });
  b.interior(-w / 2, -d / 2, w / 2, d / 2, -0.5, H, c.name, 'wood', { warm: true });
  const n = Math.max(2, Math.round(w / 4)); for (let i = 0; i < n; i++) for (const lz of [-d / 4, d / 4]) b.box(1.6, 0.06, 0.5, Mats.emissive(0xfff6e0, 1.3), -w / 2 + (i + 0.5) * w / n, H - 0.1, lz, { collide: false, cast: false });
  game.lightAnchors.push({ name: c.name, pts: [b.worldV(-w / 4, H - 0.4, 0), b.worldV(w / 4, H - 0.4, 0), b.worldV(0, H - 0.4, -d / 4)], color: c.light || 0xfff1d6, intensity: 14, dist: Math.max(w, d) * 0.9 });
  const spot = b.worldV(0, 0, d / 2 + 2.6), look = b.worldV(0, 1.5, 0); (game.townSpots ||= {})[c.key] = { name: c.name, spot, look, town: c.town };
  (game.travelList ||= []).push({ key: c.key, icon: c.icon || '🏪', name: c.name, desc: c.desc || '', town: c.town });
  b.keeper = b.worldV(c.kx ?? 0, 0, c.kz ?? (-d / 2 + 1.8)); b.rot = c.rot; b.W = w; b.D = d; b.H = H;
  return b;
}
const poke = (game, b, lx, ly, lz, prompt, action, mat = Mats.plain(0x3a2a1a, 0.4)) => game.interact?.add(b.mesh(new THREE.BoxGeometry(1.1, 0.35, 0.5), mat, lx, ly, lz, { cast: false }), { prompt, action, range: 3 });
const wallSign = (b, text, w, lx, ly, lz, ry, o) => b.sign(text, w, w * 0.4, lx, ly, lz, { w: 768, h: Math.round(768 * 0.4), ...o }, ry);

// ------------------------------------------------------------------ houses
function house(game, parent, h) {
  const b = new Builder(game, parent); const w = h.w || 7.2, d = h.d || 6, Y = game.terrain.heightAt(h.x, h.z) + 0.15; b.begin(h.x, Y, h.z, h.rot, 'house');
  b.foundation(-w / 2 - 0.2, -d / 2 - 0.2, w / 2 + 0.2, d / 2 + 0.2, 3); b.noGrass(-w / 2 - 1, -d / 2 - 1, w / 2 + 1, d / 2 + 3); b.box(w, 2.9, d, Mats.siding(h.col), 0, 1.45, 0);
  b.roofGable(-w / 2, -d / 2, w / 2, d / 2, 2.9, 1.5, Mats.shingles(h.roof || 0x4a3f3a), { alongX: true, over: 0.45, gableMat: Mats.siding(h.col) });
  const accent = [0x5a2a1a, 0x24384e, 0x2a4a3a, 0x7a2a22][Math.abs(Math.round(h.x * 3 + h.z)) % 4];
  b.panelDoor(1.0, 2.0, 0, d / 2 + 0.05, accent); b.casing(true, 0, d / 2, 0, d / 2, -0.5, 0.5, 0, 2.0, 0.2, 0xece6d8);
  for (const sx of [-1, 1]) { b.window(1.2, 1.1, sx * 2.45, 1.7, d / 2 + 0.04); b.shutters(sx * 2.45, 1.7, d / 2 + 0.05, 1.44, 1.1, accent); for (const sz of [-1, 1]) b.box(0.16, 2.9, 0.16, Mats.plain(0xece6d8, 0.75), sx * w / 2, 1.45, sz * d / 2, { collide: false, cast: false }); }
  b.porch(0, d / 2, w * 0.5, 1.7, { h: 2.4, roof: Mats.shingles(h.roof || 0x4a3f3a) }); b.chimney(w / 2 - 1.4, 3.4, -1, 5.1);
  b.box(0.3, 0.3, 0.1, Mats.emissive(0xffd890, 1.4), 0.75, 1.95, d / 2 + 0.1, { collide: false, cast: false });
  game.lightAnchors.push({ name: 'porch', pts: [b.worldV(0.9, 2.3, d / 2 + 0.5)], color: 0xffd890, intensity: 5, dist: 9 });
  return b;
}
const lampPost = (game, b, lx, lz, col = 0xfff0d0) => { b.cyl(0.08, 0.11, 5.4, Mats.plain(0x3a3a3a, 0.5, 0.5), lx, 2.7, lz, { collide: true }); b.box(0.9, 0.16, 0.45, Mats.emissive(col, 1.0), lx, 5.4, lz, { collide: false }); game.lightAnchors.push({ name: 'lamp', pts: [b.worldV(lx, 5.2, lz)], color: col, intensity: 9, dist: 15 }); };

// ------------------------------------------------------------------ docks (+ boats can tie up on both sides)
// o: x,z of a nominal start, rot (local +z points out over the water), wl, deckTop (world y), len, w, tee {len, w}
export function buildDock(game, parent, o) {
  const T = game.terrain, b = new Builder(game, parent), wl = o.wl; const c = Math.cos(o.rot), s = Math.sin(o.rot);
  // walk out from the nominal start until the ground drops below the deck, so the deck begins on dry land
  const w0 = (lz) => [o.x + lz * s, o.z + lz * c]; let z0 = o.scanFrom ?? -6; for (; z0 < 40; z0 += 0.5) { const [x, z] = w0(z0); if (T.heightAt(x, z) < o.deckTop - 0.1) break; }
  const [sx, sz] = w0(z0 - 1.2); b.begin(sx, wl, sz, o.rot, o.name); const top = o.deckTop - wl; const len = o.len;
  const wood = Mats.planks(0x8a7a62), dark = Mats.wood(0x4a3a2a);
  b.floor(-o.w / 2, 0, o.w / 2, len, top, wood, { thick: 0.2, tile: 2 });
  for (let z = 1; z <= len; z += 3.5) for (const sdx of [-1, 1]) b.cyl(0.15, 0.17, top + 3.8, dark, sdx * (o.w / 2 - 0.15), (top + 0.45 - 3.4) / 2, z, { collide: true });
  for (const sdx of [-1, 1]) b.collider(sdx * (o.w / 2 + 0.04), -0.2, len / 2, 0.1, 1.4, len); // hull bumper along each side
  b.box(o.w, 0.2, 0.2, dark, 0, top - 0.05, len, { collide: false });
  if (o.tee) { b.floor(-o.tee.len / 2, len, o.tee.len / 2, len + o.tee.w, top, wood, { thick: 0.2 }); for (const z of [len + 0.3, len + o.tee.w - 0.3]) for (let x = -o.tee.len / 2 + 0.5; x <= o.tee.len / 2; x += 3.5) b.cyl(0.15, 0.17, top + 3.8, dark, x, (top + 0.45 - 3.4) / 2, z, { collide: true });
    b.collider(0, -0.2, len + o.tee.w + 0.05, o.tee.len, 1.4, 0.1); for (const sdx of [-1, 1]) b.collider(sdx * (o.tee.len / 2 + 0.05), -0.2, len + o.tee.w / 2, 0.1, 1.4, o.tee.w); }
  for (let z = 4; z < len; z += 6) for (const sdx of [-1, 1]) b.cyl(0.09, 0.11, 0.5, Mats.metal(0x4a4e52), sdx * (o.w / 2 - 0.2), top + 0.25, z, { collide: false }); // cleats
  lampPost(game, b, o.w / 2 - 0.2, 2, 0xffe6b0); lampPost(game, b, -o.w / 2 + 0.2, len - 1, 0xffe6b0); if (o.tee) lampPost(game, b, o.tee.len / 2 - 0.3, len + 1, 0xffe6b0);
  // fuel pump on the deck
  const pump = b.box(0.7, 1.7, 0.5, Mats.plain(0x1f4a6a, 0.4, 0.2), -o.w / 2 + 0.55, top + 0.85, 3.5, {}); b.box(0.5, 0.35, 0.02, Mats.emissive(0x2a8a4a, 0.5), -o.w / 2 + 0.55, top + 1.35, 3.76, { collide: false, cast: false });
  const p = b.worldV(-o.w / 2 + 0.55, top, 3.5); (game.fuelPumps ||= []).push({ pos: p, mesh: pump });
  game.interact?.add(pump, { prompt: () => game.vehicles?.pumpPrompt(p), action: () => game.vehicles?.refuelAt(p), range: 3 });
  b.sign(o.name.toUpperCase(), 3.6, 1.0, 0, top + 2.6, 0.4, { w: 768, h: 214, bg: '#1f4a6a', fg: '#ffffff', border: '#7ac0e8', sub: 'BOATS · BAIT · FUEL', subColor: '#cfe8f8', glow: true }, PI);
  b.box(0.12, 2.6, 0.12, dark, -1.6, top + 1.3, 0.4, { collide: false }); b.box(0.12, 2.6, 0.12, dark, 1.6, top + 1.3, 0.4, { collide: false });
  // berths: first z where there's enough water beside the dock
  let slot0 = 0; for (; slot0 < len; slot0 += 0.5) { const dd = o.w / 2 + 1.1; const [x1, z1] = b.world(dd, slot0), [x2, z2] = b.world(-dd, slot0); if (T.rawDepth(x1, z1) > 0.65 && T.rawDepth(x2, z2) > 0.65) break; }
  const [dx, dz] = b.world(0, 0);
  return { x: dx, z: dz, rot: o.rot, w: o.w, len: len + (o.tee ? o.tee.w : 0), slot0, wl, top };
}

// ------------------------------------------------------------------ chain outlets
const lampMat = () => new THREE.MeshStandardMaterial({ color: 0x6a1a1a, emissive: 0xff3a2a, emissiveIntensity: 1.6 });
function outletProps(b, st, w, d, C) {
  const top = Mats.plain(0xeeeeee, 0.3); const dark = Mats.plain(0x2a2a2a, 0.5);
  if (st === 'coffee') {
    counter(b, 0, -d / 2 + 1.4, w - 2, Mats.plain(0x5a3a24, 0.5), top); till(b, w / 2 - 2.2, -d / 2 + 1.4);
    for (let i = 0; i < 3; i++) { b.box(0.5, 0.5, 0.4, dark, -2 + i * 0.7, 1.3, -d / 2 + 0.9, { collide: false }); b.box(0.06, 0.1, 0.06, Mats.metal(0xc0c0c0), -2 + i * 0.7, 1.0, -d / 2 + 1.12, { collide: false }); }
    b.box(1.8, 0.7, 0.6, Mats.glass(), -w / 2 + 1.8, 1.4, -d / 2 + 1.4, { collide: false }); for (let i = 0; i < 5; i++) b.cyl(0.16, 0.16, 0.05, Mats.plain([0xe8a0b8, 0xc8883a, 0x6a3a24, 0xf0e0b0, 0xe8a0b8][i], 0.8), -w / 2 + 1.1 + (i % 3) * 0.5, 1.2 + Math.floor(i / 3) * 0.3, -d / 2 + 1.4, { collide: false });
    for (const lx of [-w / 4, w / 4]) table(b, lx, d / 4 - 0.3);
  } else if (st === 'burger') {
    counter(b, 0, -d / 2 + 1.4, w - 2, Mats.plain(0xb8241a, 0.5), top); till(b, -w / 2 + 2, -d / 2 + 1.4);
    b.box(1.4, 0.9, 0.7, Mats.metal(0x8a8e92), w / 2 - 2, 0.45, -d / 2 + 0.7); b.box(1.4, 0.06, 0.7, dark, w / 2 - 2, 0.93, -d / 2 + 0.7, { collide: false });
    for (const lx of [-w / 4, w / 4]) { b.box(1.8, 0.45, 0.8, Mats.plain(0xb8241a, 0.6), lx, 0.23, d / 4); b.box(1.8, 0.7, 0.14, Mats.plain(0xb8241a, 0.6), lx, 0.8, d / 4 + 0.45, { collide: false }); b.box(1.0, 0.06, 0.8, Mats.wood(0xe8d8a8), lx, 0.78, d / 4 - 0.9, { collide: false }); }
    b.cyl(0.35, 0.35, 0.3, Mats.plain(0xf2c050, 0.6), -w / 2 + 0.8, 3.0, -d / 2 + 0.5, { collide: false });
  } else if (st === 'gas') {
    counter(b, -w / 4, -d / 2 + 1.4, w / 2, Mats.plain(0x2a8a52, 0.5), top); till(b, -w / 4 + 1.2, -d / 2 + 1.4);
    shelfUnit(b, w / 4, -d / 2 + 0.8, w / 2 - 1, 'x', rowPal, 4, 17); shelfUnit(b, -1, 0.4, 4, 'z', rowPal, 3, 19);
    for (let i = 0; i < 3; i++) { b.box(0.9, 2.0, 0.7, Mats.emissive(0xd8e8f0, 0.5), -w / 2 + 0.8 + i * 1.0, 1.0, d / 2 - 0.9); b.box(0.75, 1.7, 0.04, Mats.glass(), -w / 2 + 0.8 + i * 1.0, 1.0, d / 2 - 1.27, { collide: false }); }
  } else if (st === 'outfit') {
    counter(b, -w / 4, -d / 2 + 1.4, w / 2, Mats.wood(0x4a3a22), Mats.wood(0x8a6a3a)); till(b, -w / 4 + 1.2, -d / 2 + 1.4);
    shelfUnit(b, w / 4, -d / 2 + 0.8, w / 2 - 1, 'x', [0x5a6a44, 0x3a4a2a, 0x8a5a2a, 0xc8a050, 0x2a2a2a], 4, 23);
    for (let i = 0; i < 4; i++) { b.cyl(0.03, 0.03, 1.6, Mats.metal(0x8a8a8a), -w / 2 + 1.1 + i * 1.1, 0.8, 0.6, { collide: false }); b.box(0.5, 0.9, 0.12, Mats.plain([0x5a6a44, 0x3a4a2a, 0x8a5a2a, 0xc86a1a][i], 0.9), -w / 2 + 1.1 + i * 1.1, 1.2, 0.6, { collide: false }); }
    b.box(0.9, 0.5, 0.6, Mats.wood(0x6a4a2a), 0, 0.25, d / 4);
  } else if (st === 'tackle') {
    counter(b, -w / 4, -d / 2 + 1.4, w / 2, Mats.plain(0x2a5a7a, 0.5), top); till(b, -w / 4 + 1.2, -d / 2 + 1.4);
    for (let i = 0; i < 6; i++) { b.cyl(0.015, 0.025, 2.2, Mats.plain(0x2a2a2a, 0.5), w / 2 - 0.5, 1.2, -d / 2 + 0.9 + i * 0.22, { collide: false, rx: 0, rz: 0.08 }); }
    shelfUnit(b, w / 4 - 0.5, -d / 2 + 0.7, w / 2 - 2, 'x', [0xd8a02a, 0x3a8ad8, 0xe0e0e0, 0xc8302a, 0x3a8a3a], 4, 29);
    b.box(1.5, 0.9, 0.7, Mats.glass(), -w / 2 + 1.1, 0.6, d / 4); b.box(1.4, 0.3, 0.6, Mats.emissive(0x3a8ad8, 0.5), -w / 2 + 1.1, 0.2, d / 4, { collide: false });
  } else if (st === 'inn') {
    counter(b, 0, -d / 2 + 1.4, w / 3, Mats.wood(0x5a3a22), Mats.wood(0x8a6a3a)); till(b, 1.1, -d / 2 + 1.4);
    for (let i = 0; i < 6; i++) b.box(0.12, 0.16, 0.04, Mats.metal(0xc9a24a), -1.0 + (i % 3) * 0.25, 1.9 + Math.floor(i / 3) * 0.2, -d / 2 + 0.2, { collide: false });
    b.box(2.4, 0.5, 0.9, Mats.plain(0x6a2a2a, 0.9), -w / 4, 0.25, d / 4); b.box(2.4, 0.5, 0.2, Mats.plain(0x6a2a2a, 0.9), -w / 4, 0.7, d / 4 + 0.5, { collide: false });
    for (const lx of [w / 4, w / 4 + 1.4]) { b.box(0.8, 0.5, 0.8, Mats.plain(0x4a5a3a, 0.9), lx, 0.25, d / 4); }
    b.box(0.2, 1.0, 1.2, Mats.wood(0x3a2a1a), w / 2 - 0.4, 1.2, -1.2); // fireplace mantel
    b.box(1.4, 1.2, 0.5, Mats.concrete(0x7a5a4a), w / 2 - 0.9, 0.6, -1.2); b.box(0.7, 0.5, 0.06, Mats.emissive(0xff8a2a, 1.2), w / 2 - 0.9, 0.5, -0.94, { collide: false, cast: false });
  } else if (st === 'pizza') {
    counter(b, -w / 4, -d / 2 + 1.4, w / 2, Mats.plain(0x8a1f1a, 0.5), Mats.plain(0xf0e8d0, 0.3)); till(b, -w / 4 + 1.2, -d / 2 + 1.4);
    b.box(1.6, 1.4, 1.2, Mats.concrete(0x6a4a3a), w / 4, 0.7, -d / 2 + 1.0); b.box(0.9, 0.5, 0.06, Mats.emissive(0xff7a1a, 1.2), w / 4, 0.7, -d / 2 + 1.62, { collide: false, cast: false }); // wood-fired oven
    for (const tx of [-1.8, 1.8]) { b.box(1.0, 0.75, 1.0, Mats.wood(0x6a4a2a), tx, 0.4, d / 4); }
  } else if (st === 'hardware') {
    counter(b, 0, -d / 2 + 1.4, w / 3, Mats.wood(0x5a3a22), Mats.wood(0x8a6a3a)); till(b, 1.0, -d / 2 + 1.4);
    shelfUnit(b, 0, -d / 2 + 0.7, w - 3, 'x', [0xc8302a, 0x3a6ab8, 0xe8c030, 0x8a8a8a, 0x3a8a3a], 4, 41);
    for (let i = 0; i < 5; i++) b.box(3.0, 0.14, 0.14, Mats.wood(0xc8a468), -w / 2 + 1.2, 0.2 + i * 0.16, d / 4, { collide: false }); // stacked lumber
    b.box(0.8, 0.5, 0.8, Mats.plain(0xc8302a, 0.6), w / 4, 0.25, d / 4); b.box(0.8, 0.5, 0.8, Mats.plain(0x3a6ab8, 0.6), w / 4 + 1.0, 0.25, d / 4); // paint cans
  } else if (st === 'wash') {
    counter(b, 0, -d / 2 + 1.4, w / 3, Mats.plain(0x1a5a8a, 0.5), Mats.plain(0xe8f4fc, 0.3)); till(b, 1.0, -d / 2 + 1.4);
    for (let i = 0; i < 4; i++) b.cyl(0.18, 0.18, 1.0, Mats.plain([0x3a8ad8, 0xe8c030, 0xd8541e, 0x3a9a40][i], 0.5), -w / 2 + 1.2 + i * 0.5, 0.5, d / 4, { collide: false }); // soap bottles
    b.box(2.2, 0.9, 0.6, Mats.glass(), w / 4, 0.6, d / 4);
  } else if (st === 'bank') {
    counter(b, 0, -d / 2 + 1.6, w - 4, Mats.wood(0x2a3a2a), Mats.wood(0x8a6a3a)); till(b, 1.2, -d / 2 + 1.6);
    b.box(0.08, 1.0, w - 4, Mats.glass(), 0, 1.9, -d / 2 + 1.6, { collide: false, cast: false }); // teller glass
    b.cyl(1.0, 1.0, 0.5, Mats.metal(0x8a8e92), -w / 2 + 1.8, 1.2, -d / 2 + 0.9); b.box(0.5, 0.5, 0.06, Mats.metal(0xc9a24a), -w / 2 + 1.8, 1.2, -d / 2 + 1.42, { collide: false, cast: false }); // vault door
    for (const sx of [-1, 1]) b.box(0.6, 0.45, 0.6, Mats.plain(0x2a3a2a, 0.9), sx * 2.2, 0.25, d / 4);
  }
}
// registers the franchise lamp + counter interaction
function registerOutlet(game, b, key, chain, town, C, w, d, at = null) { // at: lamp x, y, z, then the counter's height and z (for the little stands)
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), lampMat()); at ? lamp.position.set(at[0], at[1], at[2]) : lamp.position.set(w / 2 - 0.5, 3.0, d / 2 + 0.3); if (at) lamp.scale.setScalar(0.55); b.group.add(lamp);
  (game.bizSites ||= {})[key] = { key, chain, town, lamp, name: C.name };
  const act = () => game.business?.open(key);
  game.interact?.add(lamp, { prompt: () => `${C.name}: ${game.business?.own(key) ? (C.stand ? 'manage your stand' : 'manage your outlet') : C.stand ? `for sale, $${C.price.toLocaleString('en-US')}` : 'franchise for sale'} [E]`, action: act, range: 3.2 });
  if (at) { const hit = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, 0.9), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(0, 0.95, 0.75); hit.layers.set(7); hit.userData.part = true; b.group.add(hit); game.interact?.add(hit, { prompt: () => `${C.name}: ${game.business?.own(key) ? 'manage your stand' : `for sale, $${C.price.toLocaleString('en-US')}`} [E]`, action: act, range: 3.4 }); } // the whole counter
  else poke(game, b, 0, 1.2, -d / 2 + 1.4, `${C.name}: franchise [E]`, act); // counter
}
const LEMON = 0xf6d020;
// a little roadside stand: counter, striped canopy, a sign, and whatever it sells
function stand(game, parent, key, pos) {
  const o = OUTLETS.find((x) => x.key === key), C = CHAINS[o.chain], b = new Builder(game, parent), Y = pos.y ?? game.terrain.heightAt(pos.x, pos.z) + 0.06, w = 3.4, body = Mats.barn(C.body), trim = Mats.plain(C.trim, 0.7), post = Mats.wood(0xb08a58), nc = { collide: false };
  b.begin(pos.x, Y, pos.z, pos.rot, C.name); b.box(w + 0.8, 0.5, 3.2, Mats.planks(0x9c7a50), 0, -0.21, 0, { collide: false, walk: true }); b.noGrass(-w / 2 - 0.6, -1.9, w / 2 + 0.6, 2.4);
  b.box(w, 0.95, 0.55, body, 0, 0.5, 0.75); b.box(w + 0.2, 0.07, 0.75, Mats.wood(0xc8a068), 0, 1.0, 0.78, nc); b.box(w + 0.02, 0.1, 0.57, trim, 0, 0.1, 0.75, nc); for (const sx of [-1, 1]) { b.box(0.1, 0.95, 1.7, body, sx * (w / 2 - 0.05), 0.5, -0.3); b.box(0.12, 0.98, 0.6, trim, sx * (w / 2 - 0.02), 0.51, 0.76, nc); }
  b.box(w - 0.1, 1.0, 0.45, Mats.wood(0x8a6238), 0, 0.5, -1.1); for (const sx of [-1, 1]) for (const z of [-1.3, 1.0]) b.box(0.11, 2.5 + (z < 0 ? 0.35 : 0), 0.11, post, sx * (w / 2 + 0.02), 1.25 + (z < 0 ? 0.17 : 0), z, nc);
  // striped canopy sloping to the front, with a scalloped edge
  const n = 9, sw = (w + 0.7) / n, m1 = Mats.plain(C.body, 0.85), m2 = Mats.plain(C.trim, 0.85), scallop = new THREE.CylinderGeometry(sw / 2, sw / 2, 0.03, 12, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2);
  for (let i = 0; i < n; i++) { const x = -(w + 0.7) / 2 + (i + 0.5) * sw, m = i % 2 ? m2 : m1; b.mesh(new THREE.BoxGeometry(sw, 0.05, 3.15), m, x, 2.68, 0, { rx: 0.17 }); b.box(sw, 0.14, 0.03, m, x, 2.36, 1.55, nc); b.mesh(scallop, m, x, 2.29, 1.55, { cast: false }); }
  b.sign(C.name.toUpperCase(), w + 0.5, 0.85, 0, 3.0, 1.35, { w: 1024, h: 224, bg: C.bg, fg: C.fg, border: C.border, sub: C.sub, subColor: C.fg, glow: true }); for (const sx of [-1, 1]) b.box(0.08, 0.9, 0.08, post, sx * 1.6, 2.85, 1.28, nc);
  standGoods(b, C.style, w); { const l = Mats.emissive(0xffe2a8, 1.6); for (let i = 0; i < 7; i++) b.mesh(new THREE.SphereGeometry(0.045, 8, 6), l, -w / 2 + 0.2 + i * (w - 0.4) / 6, 2.2 - Math.sin(i / 6 * Math.PI) * 0.12, 1.42, { cast: false }); }
  game.lightAnchors.push({ name: C.name, pts: [b.worldV(0, 2.2, 0.6)], color: 0xffe2b0, intensity: 5, dist: 8 });
  registerOutlet(game, b, key, o.chain, o.town, C, w, 2.4, [w / 2 + 0.02, 2.78, 1.05, 1.12, 0.95]);
  (game.townSpots ||= {})[key] = { name: C.name, spot: b.worldV(0, 0, 3.4), look: b.worldV(0, 1.5, 0), town: o.town }; (game.travelList ||= []).push({ key, icon: C.icon, name: C.name, desc: 'Stand · ' + C.tag.split('.')[0], town: o.town }); return b;
}
function standGoods(b, st, w) {
  const nc = { collide: false }, T = 1.04, F = 0.8, ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1, o = {}) => { const q = b.mesh(new THREE.SphereGeometry(r, 14, 10), m, x, y, z, o); q.scale.set(sx, sy, sz); return q; }, crate = (x, y, z, cw = 0.55, cd = 0.4) => { const m = Mats.wood(0xb8905c); for (const [a, c, d, e] of [[cw, 0.03, 0, cd / 2], [cw, 0.03, 0, -cd / 2], [0.03, cd, cw / 2, 0], [0.03, cd, -cw / 2, 0]]) b.box(a, 0.2, c, m, x + d, y + 0.1, z + e, nc); b.box(cw, 0.02, cd, m, x, y + 0.02, z, nc); };
  if (st === 'lemon') {
    const y = Mats.plain(LEMON, 0.55), leaf = Mats.plain(0x3a8a3a, 0.8); crate(-1.15, T, F); for (let i = 0; i < 11; i++) ball(0.062, y, -1.34 + (i % 4) * 0.125, T + 0.12 + Math.floor(i / 8) * 0.09, F - 0.1 + Math.floor(i / 4) % 2 * 0.17, 1.2, 0.95, 0.95, { ry: i });
    b.cyl(0.17, 0.19, 0.42, Mats.glass(), -0.35, T + 0.27, F, { seg: 18 }); b.cyl(0.155, 0.17, 0.3, Mats.plain(0xf8e880, 0.15), -0.35, T + 0.21, F, { seg: 18 }); b.cyl(0.19, 0.19, 0.04, Mats.metal(0xc8c8c8), -0.35, T + 0.5, F, { seg: 18 }); b.box(0.05, 0.05, 0.1, Mats.metal(0xc8c8c8), -0.35, T + 0.1, F + 0.21, nc);
    for (let i = 0; i < 5; i++) { const x = 0.1 + (i % 3) * 0.16, z = F - 0.08 + Math.floor(i / 3) * 0.17; b.cyl(0.045, 0.036, 0.13, Mats.plain(0xffffff, 0.4), x, T + 0.065, z, { seg: 12 }); b.cyl(0.042, 0.04, 0.02, Mats.plain(0xf8e880, 0.2), x, T + 0.125, z, { seg: 12 }); b.cyl(0.006, 0.006, 0.16, Mats.plain(0xd83a3a, 0.5), x + 0.015, T + 0.14, z, { rz: -0.25 }); }
    ball(0.36, y, 0, 3.72, 1.3, 1.25, 0.95, 0.95); ball(0.09, y, 0.46, 3.72, 1.3); ball(0.13, leaf, -0.46, 3.84, 1.3, 1.5, 0.35, 0.8, { rz: 0.5 });
  } else if (st === 'worms') {
    const pink = Mats.plain(0xd88a86, 0.45), dirt = Mats.plain(0x3a2618, 1), tin = Mats.metal(0xb8bcc0); for (let i = 0; i < 4; i++) { const x = -1.3 + i * 0.36; b.cyl(0.12, 0.11, 0.2, tin, x, T + 0.1, F, { seg: 16 }); b.cyl(0.112, 0.112, 0.02, dirt, x, T + 0.195, F, { seg: 16 }); for (let k = 0; k < 3; k++) b.mesh(new THREE.TorusGeometry(0.04, 0.011, 6, 12, 3.6), pink, x - 0.04 + k * 0.045, T + 0.2, F - 0.03 + k * 0.03, { ry: k * 1.3 + i, rz: k }); }
    b.box(0.9, 0.5, 0.42, Mats.glass(), 0.75, T + 0.27, F - 0.05, nc); b.box(0.86, 0.36, 0.38, Mats.plain(0x3a7a9a, 0.15), 0.75, T + 0.2, F - 0.05, nc); for (let i = 0; i < 6; i++) ball(0.035, tin, 0.42 + (i % 3) * 0.28, T + 0.42 + (i % 2) * 0.02, F + 0.15 - Math.floor(i / 3) * 0.2, 2, 0.7, 0.4, { ry: i });
    for (let i = 0; i < 4; i++) b.cyl(0.008, 0.016, 2.1, Mats.plain([0x2a2a2a, 0x8a2a1a, 0x1a3a6a, 0x2a5a2a][i], 0.4), 0.9 + i * 0.14, 2.0, -1.1, { rx: -0.12 }); const big = new THREE.CatmullRomCurve3([[-0.55, 3.5, 1.3], [-0.35, 3.95, 1.32], [0, 3.62, 1.36], [0.3, 3.98, 1.32], [0.6, 3.75, 1.36]].map((q) => new THREE.Vector3(...q))); b.mesh(new THREE.TubeGeometry(big, 30, 0.105, 10), pink, 0, 0, 0); const [h0, h1] = [big.getPoint(1), big.getPoint(0)]; ball(0.115, pink, h0.x, h0.y, h0.z); ball(0.105, pink, h1.x, h1.y, h1.z); for (const sx of [-1, 1]) { ball(0.04, Mats.plain(0xffffff, 0.2), h0.x + sx * 0.045, h0.y + 0.06, h0.z + 0.09); ball(0.02, Mats.plain(0x101010, 0.1), h0.x + sx * 0.045, h0.y + 0.06, h0.z + 0.125); } // the boss worm up on the roof
  } else if (st === 'wood') {
    const bark = Mats.logs(), pale = Mats.plain(0xe0b878, 0.85), birch = Mats.plain(0xe6e0d2, 0.85), log = (x, y, z, r, l, m) => { b.cyl(r, r, l, m, x, y, z, { rx: Math.PI / 2, seg: 10 }); b.cyl(r * 0.88, r * 0.88, l + 0.012, pale, x, y, z, { rx: Math.PI / 2, seg: 10 }); };
    for (let r = 0; r < 5; r++) for (let i = 0; i < 9 - (r % 2); i++) log(-w / 2 - 2.25 + i * 0.2 + (r % 2) * 0.1, 0.12 + r * 0.172, 0.35, 0.095, 0.5, (i * 7 + r * 3) % 5 === 0 ? birch : bark); b.collider(-w / 2 - 1.45, 0.5, 0.35, 1.9, 1, 0.55); // the woodpile
    for (let i = 0; i < 3; i++) { const x = -1.1 + i * 0.75; for (const [dx, dy] of [[-0.09, 0], [0.09, 0], [0, 0.15], [-0.17, 0.15], [0.17, 0.15], [0, -0.0]]) log(x + dx, T + 0.09 + dy, F, 0.082, 0.42, i === 1 ? birch : bark); b.mesh(new THREE.TorusGeometry(0.21, 0.012, 6, 18), Mats.plain(0xc89a4a, 0.9), x, T + 0.17, F + 0.1); }
    b.cyl(0.3, 0.34, 0.5, bark, w / 2 + 0.75, 0.25, 0.8, { seg: 14, collide: true }); b.cyl(0.29, 0.29, 0.01, pale, w / 2 + 0.75, 0.505, 0.8, { seg: 14 }); b.cyl(0.018, 0.022, 0.8, Mats.wood(0xc89a60), w / 2 + 0.95, 0.85, 0.8, { rz: -0.55 }); b.box(0.22, 0.14, 0.035, Mats.metal(0x9aa0a6), w / 2 + 0.75, 0.55, 0.8, { collide: false, ry: 0 }); // axe in the chopping block
    for (let i = 0; i < 3; i++) log(-0.22 + (i % 2) * 0.44 - (i === 2 ? 0 : 0) + (i === 2 ? 0.22 : 0), 3.55 + (i === 2 ? 0.32 : 0), 1.3, 0.19, 0.7, bark);
  } else if (st === 'hotdog') {
    const bun = Mats.plain(0xd89a4a, 0.75), dog = Mats.plain(0xa8351e, 0.35), mus = Mats.plain(0xf2c21e, 0.4), steel = Mats.metal(0xc4c8cc), hd = (x, y, z, k) => { for (const s of [-1, 1]) b.mesh(new THREE.CapsuleGeometry(0.05 * k, 0.24 * k, 6, 12), bun, x, y, z + s * 0.042 * k, { rz: Math.PI / 2 }); b.mesh(new THREE.CapsuleGeometry(0.04 * k, 0.33 * k, 6, 12), dog, x, y + 0.042 * k, z, { rz: Math.PI / 2 }); const c = new THREE.CatmullRomCurve3([...Array(9)].map((_, i) => new THREE.Vector3(x + (-0.17 + i * 0.0425) * k, y + 0.083 * k, z + (i % 2 ? 0.018 : -0.018) * k))); b.mesh(new THREE.TubeGeometry(c, 32, 0.009 * k, 6), mus, 0, 0, 0); };
    b.box(0.95, 0.16, 0.5, steel, -0.95, T + 0.08, F - 0.02, nc); for (let i = 0; i < 6; i++) b.mesh(new THREE.CapsuleGeometry(0.03, 0.62, 4, 10), dog, -0.95, T + 0.185, F - 0.2 + i * 0.075, { rz: Math.PI / 2 }); for (let i = 0; i < 3; i++) hd(0.05 + i * 0.0, T + 0.06, F - 0.15 + i * 0.17, 0.9);
    for (const [x, c] of [[0.5, 0xc8281e], [0.62, 0xf2c21e], [0.74, 0x4a8a2a]]) { b.cyl(0.04, 0.045, 0.17, Mats.plain(c, 0.35), x, T + 0.085, F, { seg: 12 }); b.cyl(0.006, 0.026, 0.07, Mats.plain(c, 0.35), x, T + 0.2, F, { seg: 10 }); } for (let i = 0; i < 4; i++) { const x = 1.0 + (i % 2) * 0.17; b.cyl(0.055, 0.04, 0.17, Mats.plain(i % 2 ? 0xffffff : 0xc8281e, 0.5), x, T + 0.085, F - 0.1 + Math.floor(i / 2) * 0.17, { seg: 12 }); }
    hd(0, 3.68, 1.3, 3.4);
  } else if (st === 'icecream') {
    const cone = Mats.plain(0xd8a05a, 0.8), fl = [0xf4b8d0, 0xfff4dc, 0x6a3a22, 0xa8e0c0, 0xf08a5a, 0xb088d8].map((c) => Mats.plain(c, 0.55)); b.box(1.7, 0.34, 0.5, Mats.plain(0xffffff, 0.3), -0.5, T + 0.17, F - 0.04, nc); for (let i = 0; i < 6; i++) { const x = -1.2 + i * 0.28; b.box(0.25, 0.02, 0.4, Mats.metal(0xc0c4c8), x, T + 0.35, F - 0.04, nc); ball(0.13, fl[i], x, T + 0.345, F - 0.04, 0.86, 0.5, 1.4); } b.box(1.7, 0.3, 0.02, Mats.glass(), -0.5, T + 0.5, F + 0.2, nc);
    for (let i = 0; i < 3; i++) { const x = 0.65 + i * 0.27; b.cyl(0.055, 0.008, 0.2, cone, x, T + 0.15, F, { seg: 12 }); ball(0.062, fl[i], x, T + 0.28, F); b.cyl(0.075, 0.075, 0.02, Mats.metal(0xc0c4c8), x, T + 0.19, F, { seg: 14 }); }
    b.cyl(0.24, 0.02, 0.75, cone, 0, 3.75, 1.3, { seg: 18 }); ball(0.27, fl[0], 0, 4.22, 1.3); ball(0.24, fl[1], 0, 4.53, 1.3); ball(0.2, fl[3], 0, 4.8, 1.3); ball(0.06, Mats.plain(0xc81a2a, 0.25), 0, 5.02, 1.3);
  } else if (st === 'jerky') {
    const meat = [0x5a1f12, 0x7a2c18, 0x451810].map((c) => Mats.plain(c, 0.55)); for (let i = 0; i < 14; i++) b.box(0.1, 0.34 + (i * 7 % 5) * 0.035, 0.015, meat[i % 3], -1.42 + i * 0.218, 1.83, -0.62 + (i % 2) * 0.03, { collide: false, ry: 0.3 * ((i % 3) - 1) }); b.cyl(0.015, 0.015, w - 0.1, Mats.metal(0x8a8a8a), 0, 2.05, -0.6, { rz: Math.PI / 2 }); // strips hanging on a rail
    for (let i = 0; i < 4; i++) { const x = -1.25 + i * 0.34; b.cyl(0.13, 0.13, 0.27, Mats.glass(), x, T + 0.135, F, { seg: 16 }); for (let k = 0; k < 5; k++) b.box(0.03, 0.2, 0.012, meat[(i + k) % 3], x - 0.06 + k * 0.03, T + 0.12, F + (k % 2 ? 0.04 : -0.04), { collide: false, ry: k }); b.cyl(0.135, 0.135, 0.035, Mats.plain(0xb8402a, 0.5), x, T + 0.285, F, { seg: 16 }); }
    b.box(0.7, 0.05, 0.36, Mats.wood(0xc89a60), 0.75, T + 0.03, F, nc); for (let i = 0; i < 6; i++) b.box(0.3, 0.014, 0.07, meat[i % 3], 0.6 + (i % 2) * 0.28, T + 0.065, F - 0.12 + Math.floor(i / 2) * 0.11, { collide: false, ry: 0.15 * (i % 3) }); // the tasting board
    b.cyl(0.42, 0.42, 1.0, Mats.plain(0x26221f, 0.55, 0.5), w / 2 + 0.95, 0.95, 0.3, { rx: 0, rz: Math.PI / 2, seg: 18, collide: true }); for (const sx of [-1, 1]) b.box(0.06, 0.6, 0.5, Mats.plain(0x26221f, 0.55, 0.5), w / 2 + 0.95 + sx * 0.36, 0.3, 0.3, nc); b.cyl(0.07, 0.07, 0.8, Mats.plain(0x26221f, 0.55, 0.5), w / 2 + 1.3, 1.7, 0.3, { seg: 12 }); b.box(0.42, 0.03, 0.03, Mats.metal(0xc0c0c0), w / 2 + 0.95, 1.12, 0.76, nc); // the smoker
    b.mesh(new THREE.TorusGeometry(0.2, 0.1, 10, 20), meat[1], 0, 3.72, 1.3); b.cyl(0.07, 0.07, 0.8, Mats.plain(0xf0e6d0, 0.5), 0, 3.72, 1.3, { rz: 0.6 }); for (const s of [-1, 1]) for (const k of [-1, 1]) ball(0.09, Mats.plain(0xf0e6d0, 0.5), s * 0.4 * Math.cos(0.6 + Math.PI / 2) + k * 0.06 * Math.cos(0.6), 3.72 + s * 0.4 * Math.sin(0.6 + Math.PI / 2) + k * 0.06 * Math.sin(0.6), 1.3);
  }
}
function outlet(game, parent, key, pos) {
  const o = OUTLETS.find((x) => x.key === key), C = CHAINS[o.chain]; if (C.stand) return stand(game, parent, key, pos); const w = pos.w || 9, d = pos.d || 8;
  const b = shop(game, parent, { key, name: C.name + ' · ' + o.town, x: pos.x, z: pos.z, y: pos.y, rot: pos.rot, w, d, H: 3.4, ext: Mats.siding(C.body), facade: Mats.plain(C.trim, 0.7), roof: Mats.metal(0x3a3e42), floor: Mats.planks(0x8a6a48),
    sign: { text: C.name.toUpperCase(), bg: C.bg, fg: C.fg, border: C.border, sub: C.sub, subColor: C.fg, glow: true }, awning: [Mats.plain(C.trim, 0.7), Mats.plain(C.body, 0.7)], town: o.town, icon: C.icon, desc: 'Franchise · ' + C.tag.split('.')[0] });
  outletProps(b, C.style, w, d, C); registerOutlet(game, b, key, o.chain, o.town, C, w, d); (game.travelList.find((t) => t.key === key) || {}).desc = 'Franchise · ' + C.tag.split('.')[0];
  if (C.style === 'gas') { // two working pumps out front
    game.fuelPumps ||= []; b.box(9, 0.2, 3.4, Mats.concrete(0xa8a6a0), 0, 0.0, d / 2 + 5.4, { collide: false });
    for (const x of [-2.5, 2.5]) { const pump = b.box(0.7, 1.7, 0.5, Mats.plain(0x1f5a3a, 0.4, 0.2), x, 0.95, d / 2 + 5.4, {}); b.box(0.5, 0.35, 0.02, Mats.emissive(0x2a8a4a, 0.5), x, 1.45, d / 2 + 5.66, { collide: false, cast: false }); const p = b.worldV(x, 0, d / 2 + 5.4); game.fuelPumps.push({ pos: p, mesh: pump }); game.interact?.add(pump, { prompt: () => game.vehicles?.pumpPrompt(p), action: () => game.vehicles?.refuelAt(p), range: 3 }); }
    b.box(7.4, 0.4, 4.4, Mats.plain(0xe8e8e8, 0.6), 0, 4.6, d / 2 + 5.4, { collide: false }); b.box(7.5, 0.25, 4.5, Mats.emissive(0x2a8a52, 0.3), 0, 4.4, d / 2 + 5.4, { collide: false }); for (const x of [-3.4, 3.4]) b.box(0.25, 4.4, 0.25, Mats.plain(0xe8e8e8, 0.5), x, 2.2, d / 2 + 7.4);
  }
  return b;
}

// ------------------------------------------------------------------ the towns
const KEEPERS = []; // filled while building: {name, look, pos, yaw, action, hello, lines}
const keep = (name, look, b, action, hello, lines, o = {}) => KEEPERS.push({ name, look, pos: o.pos || b.keeper, yaw: b.rot, action, hello, lines, o });
const WALK = []; // wandering townsfolk

function driftwood(game, parent) {
  const T = game.terrain, g = game; const S = (s, q) => dwp(s, q);
  // lamp-lit shore road signs + town sign
  { const [x, z] = S(-60, -4); const b = new Builder(game, parent); b.begin(x, T.heightAt(x, z) + 0.1, z, R0, 'town sign'); b.box(0.3, 3.2, 0.3, Mats.wood(0x4a3a22), -2.4, 1.6, 0, {}); b.box(0.3, 3.2, 0.3, Mats.wood(0x4a3a22), 2.4, 1.6, 0, {});
    b.sign('DRIFTWOOD BAY', 5.4, 1.5, 0, 3.0, 0, { w: 1024, h: 284, bg: '#1f4a6a', fg: '#ffffff', border: '#7ac0e8', sub: 'Pop. 212 · Fish · Boats · Beach', subColor: '#cfe8f8', glow: true }, PI); b.sign('DRIFTWOOD BAY', 5.4, 1.5, 0, 3.0, 0.14, { w: 1024, h: 284, bg: '#1f4a6a', fg: '#ffffff', border: '#7ac0e8', sub: 'Pop. 212 · Fish · Boats · Beach', subColor: '#cfe8f8', glow: true }, 0); }
  { const bg = new Builder(game, parent); bg.begin(DC.x, T.heightAt(DC.x, DC.z), DC.z, R0, 'street'); bg.noGrass(-72, -30, 72, 46); }
  // inland row (door faces the sea)
  const q1 = -20; let [x, z] = S(-44, q1);
  let b = shop(game, parent, { key: 'dw_cafe', name: "Salty's Fish & Chips", x, z, rot: R0, w: 12, d: 10, ext: Mats.siding(0x2a6a8a), facade: Mats.siding(0xe8e2d0), roof: Mats.metal(0x1f3a52), awning: [Mats.plain(0x2a6a8a, 0.7), Mats.plain(0xe8e4d8, 0.7)], sign: { text: "SALTY'S FISH & CHIPS", bg: '#1f4a6a', fg: '#ffffff', border: '#ffffff', sub: 'FRESH OFF THE BOAT · 11AM–9PM', subColor: '#ffe9a0', glow: true }, town: 'Driftwood Bay', icon: '🍟', desc: 'Marnie\'s cousin Lou · fish & chips, chowder' });
  counter(b, 0, -2.4, 7, Mats.plain(0x2a5a7a, 0.5), Mats.plain(0xf0ece0, 0.3)); for (let i = 0; i < 5; i++) stool(b, -2 + i, -1.3, 0x2a6a8a); till(b, 2.4, -2.4); for (const sx of [-1, 1]) table(b, sx * 4, 2.2);
  b.box(2.6, 1.0, 0.04, Mats.plain(0x1d1d1d, 0.6), 0, 2.9, -4.8, { collide: false }); b.sign("TODAY'S CATCH", 2.6, 1.0, 0, 2.9, -4.7, { w: 768, h: 300, bg: '#1d1d1d', fg: '#f4ead0', border: '#7ac0e8', sub: 'Halibut · Cod · Chowder', subColor: '#e8d8a8' });
  const cafeAct = () => game.newtowns.eatery("Salty's Fish & Chips", 'Lou', [['Halibut & chips', 'Beer-battered halibut, thick fries and slaw.', 18, { f: 62, d: 5, b: 0.3 }], ['Clam chowder bread bowl', 'Thick, creamy and hot enough to fog your glasses.', 13, { f: 44, d: 10, b: 0.7, r: 3 }], ['Fish tacos (3)', 'Grilled rockfish with lime crema.', 14, { f: 40, d: 4, b: 0.2 }], ['Salmon burger', 'Wild coho patty on a toasted bun.', 16, { f: 52, d: 4, b: 0.2 }], ['Hot chocolate', 'With a marshmallow lifeboat.', 4, { f: 0, d: 12, b: 0.6, r: 4 }], ['Fresh lemonade', 'Cold, sour and honest.', 4, { f: 0, d: 20, b: -0.1 }]], ['"Folks catch a thirty-pound chinook off the pier and think they invented fishing. Good for them."', '"Halibut wants a heavy rod and herring. And patience. Mostly patience."', '"Gulls steal the chips. I stopped caring in 2011."', '"There\'s a Moose Burger on the corner now. I don\'t talk about it."'], [11, 21]);
  poke(game, b, 2.6, 1.2, -2.2, "Salty's Fish & Chips: order [E]", cafeAct);
  keep('Lou', { old: 1, skin: 0xd8a888, shirt: 0xe8e4d8, shirt2: 0x2a6a8a, pants: 0x2a2a2a, hair: 0xc8c8c0, stache: 0xb8b0a0, cap: 0xe8e4d8, tag: 'LOU', wide: 1.06 }, b, cafeAct, ['Welcome to Salty\'s! Sit anywhere.', 'Fish and chips? Best on the coast.'], ['The cod came in an hour ago.', 'Mind the gulls. They know no fear.'], {});
  [x, z] = S(-26, q1);
  b = shop(game, parent, { key: 'dw_general', name: 'Bay General Store', x, z, rot: R0, w: 12, d: 10, ext: Mats.siding(0xd8c890), facade: Mats.siding(0x5a3a22), roof: Mats.metal(0x5a3a2a), awning: [Mats.plain(0x2a6a3a, 0.7), Mats.plain(0xe8e4d0, 0.7)], sign: { text: 'BAY GENERAL STORE', bg: '#2a3a2a', fg: '#f4ead0', border: '#c9a24a', sub: 'groceries · hardware · beach gear', subColor: '#e8d8a8', glow: false }, town: 'Driftwood Bay', icon: '🛒', desc: 'Pearl · groceries & supplies' });
  counter(b, -2, -2.6, 6, Mats.wood(0x5a3a22), Mats.wood(0x8a6a3a)); till(b, 0, -2.6); shelfUnit(b, 0, -4.7, 11, 'x', rowPal, 4, 31); shelfUnit(b, -5.4, 0.2, 7, 'z', rowPal, 4, 33); shelfUnit(b, 5.4, 0.2, 7, 'z', [0x3a8a3a, 0xe8c030, 0xc8302a, 0xe8e2d0, 0x2a62b8], 4, 35);
  const generalAct = () => game.newtowns.vendor('Bay General Store', 'Pearl', [['GROCERIES & SNACKS', ['sandwich', 'apple', 'trailmix', 'pop', 'energy', 'noodles', 'chocolate', 'granola', 'jerky', 'water']], ['SUPPLIES', ['headlamp', 'jerrycan', 'bearspray', 'firstaid', 'game_bags', 'bait_worms']]], 'Rain gear, snacks and bait. The ocean wants a licence, the marina has them. And don\'t swim past the buoys, hon.');
  poke(game, b, -0.8, 1.2, -2.6, 'Bay General Store: shop [E]', generalAct); keep('Pearl', { fem: 1, style: 'bun', old: 0.7, skin: 0xe8c0a0, shirt: 0x4a8a8a, shirt2: 0x2a3a3a, pants: 0x4a3a2a, hair: 0xb8b8b0, glasses: true, tag: 'PEARL' }, b, generalAct, ['Morning, love. Anything I can find you?', 'Mind the sand on the floor, it gets everywhere.'], ['Forty years on this coast and I still check the tide table every morning.', 'We get the best sunsets in the province.']);
  b.noGrass(-8, -7, 8, 9);
  // franchise outlets
  [x, z] = S(-8, q1); outlet(game, parent, 'biz_dw_brew', { x, z, rot: R0 });
  [x, z] = S(8, q1); outlet(game, parent, 'biz_dw_burger', { x, z, rot: R0 });
  [x, z] = S(29, -22); outlet(game, parent, 'biz_dw_inn', { x, z, rot: R0, w: 14, d: 11 });
  [x, z] = S(47, -19); outlet(game, parent, 'biz_dw_gas', { x, z, rot: R0, w: 10, d: 8 });
  // seaward row (door faces inland)
  [x, z] = S(-24, 30);
  b = shop(game, parent, { key: 'dw_marine', name: 'Driftwood Marine & Tackle', x, z, rot: R0 + PI, w: 14, d: 11, ext: Mats.siding(0x3a5a7a), facade: Mats.siding(0xe8e2d0), roof: Mats.metal(0x2a3a4a), awning: [Mats.plain(0x1f4a6a, 0.7), Mats.plain(0xe8e4d8, 0.7)], sign: { text: 'DRIFTWOOD MARINE & TACKLE', bg: '#1f4a6a', fg: '#ffffff', border: '#7ac0e8', sub: 'BOATS · LICENCES · BAIT · FUEL', subColor: '#cfe8f8', glow: true }, town: 'Driftwood Bay', icon: '⚓', desc: 'Captain Marnie · boats, tackle, licences, buy your catch' });
  counter(b, -2, -3.0, 7, Mats.plain(0x1f4a6a, 0.5), Mats.wood(0x8a6a3a)); till(b, 0.4, -3.0); shelfUnit(b, 0, -5.0, 13, 'x', [0xd8a02a, 0x3a8ad8, 0xe0e0e0, 0xc8302a, 0x3a8a3a], 4, 41);
  for (let i = 0; i < 5; i++) b.box(0.5, 1.0, 0.3, Mats.plain(0xe85a1a, 0.8), -6 + i * 0.7, 1.2, 4.8, { collide: false }); // life jackets
  for (let i = 0; i < 5; i++) b.cyl(0.015, 0.025, 2.3, Mats.plain(0x2a2a2a, 0.5), 5.2, 1.2, 1.2 + i * 0.28, { collide: false, rz: 0.08 });
  b.box(2.2, 0.5, 0.5, Mats.wood(0x6a4a2a), -5, 2.7, -5.1, { collide: false }); b.mesh(new THREE.SphereGeometry(0.28, 10, 8), Mats.plain(0x9ab0b8, 0.5), -5, 2.7, -4.8).scale.set(2.2, 0.7, 0.7); // mounted fish
  const marineAct = () => game.marina?.open('sea'); poke(game, b, 0, 1.2, -3.0, 'Driftwood Marine: boats, tackle, licences [E]', marineAct, Mats.plain(0x1f4a6a, 0.4));
  keep('Captain Marnie', { old: 0.8, bigBeard: 1, skin: 0xc89870, shirt: 0xf4f4f0, shirt2: 0x1f3a5a, pants: 0x1f3a5a, hair: 0xe0e0e0, cap: 0xf4f4f0, beard: 0xd0d0d0, tag: 'MARNIE', wide: 1.08 }, b, marineAct, ['Ahoy! Looking for a boat, or a fish?', 'Tide\'s coming in. Perfect for salmon.'], ['A good boat is the only honest thing on this coast.', 'Fish the tide change. Dawn and dusk.', 'Sixty horses and a deep-V will take you anywhere in the bay. Mind the swell past the point.'], {});
  KEEPERS[KEEPERS.length - 1].o.marine = true;
  [x, z] = S(-10, 13); outlet(game, parent, 'biz_dw_lemon', { x, z, rot: R0 + PI }); [x, z] = S(14, 13); outlet(game, parent, 'biz_dw_icecream', { x, z, rot: R0 + PI });
  [x, z] = S(22, 28); outlet(game, parent, 'biz_dw_tackle', { x, z, rot: R0 + PI });
  // houses
  const cols = [0xd8c8a0, 0x9ab0b8, 0xc89a7a, 0xe8e0d0, 0x7a9aa8, 0xd8b8a8, 0xb8c8a0]; const rf = [0x4a3f3a, 0x3a4a52, 0x5a3a32];
  for (let i = 0; i < 7; i++) { const [hx, hz] = S(-42 + i * 14, -50 - (i % 2) * 4); house(game, parent, { x: hx, z: hz, rot: R0 + (i % 3 === 0 ? 0.08 : -0.05), col: cols[i], roof: rf[i % 3] }); }
  // lamp posts along Main Street and the pier road
  { const b2 = new Builder(game, parent); for (const s of [-50, -30, -10, 10, 30, 50]) { const [lx, lz] = S(s, 6); b2.begin(lx, T.heightAt(lx, lz), lz, R0, 'lamp'); lampPost(game, b2, 0, 0); } }
  // lighthouse on the point
  { const [lx, lz] = S(70, 96); const b2 = new Builder(game, parent), Y = T.heightAt(lx, lz); b2.begin(lx, Y - 0.4, lz, 0, 'lighthouse'); b2.foundation(-3, -3, 3, 3, 3, 0); for (let i = 0; i < 5; i++) b2.cyl(2.3 - i * 0.22, 2.5 - i * 0.22, 3.2, i % 2 ? Mats.plain(0xd8d4c8, 0.8) : Mats.plain(0xb8241a, 0.8), 0, 1.6 + i * 3.2, 0, { seg: 16, collide: i === 0 });
    b2.cyl(1.5, 1.5, 0.3, Mats.plain(0x2a2a2a, 0.5, 0.4), 0, 16.2, 0, { seg: 16 }); b2.cyl(0.9, 0.9, 1.6, Mats.emissive(0xfff0b0, 1.6), 0, 17.1, 0, { seg: 10 }); b2.cyl(0.05, 1.3, 1.0, Mats.plain(0xb8241a, 0.6), 0, 18.4, 0, { seg: 10 });
    game.lightAnchors.push({ name: 'lighthouse', pts: [b2.worldV(0, 17.2, 0)], color: 0xfff0b0, intensity: 40, dist: 70 }); }
  // beach: driftwood logs and rocks
  { const r = mulberry32(77); const b2 = new Builder(game, parent); b2.begin(0, 0, 0, 0, 'beach props');
    for (let i = 0; i < 26; i++) { const [px, pz] = S(-110 + r() * 230, 90 + r() * 26); if (T.heightAt(px, pz) < 0.15 || T.heightAt(px, pz) > 3) continue; const L = 1.6 + r() * 3.4; const m = b2.mesh(new THREE.CylinderGeometry(0.12 + r() * 0.12, 0.16 + r() * 0.12, L, 7), Mats.plain(0x9a8a7a, 1), px, T.heightAt(px, pz) + 0.12, pz, { rz: PI / 2, ry: r() * 6.28 }); }
    for (let i = 0; i < 14; i++) { const [px, pz] = S(-110 + r() * 230, 96 + r() * 20); if (T.heightAt(px, pz) < -0.2) continue; const m = b2.mesh(new THREE.DodecahedronGeometry(0.4 + r() * 0.9, 0), Mats.plain(0x6a6a68, 0.95), px, T.heightAt(px, pz) + 0.1, pz); m.scale.set(1, 0.6 + r() * 0.3, 1); m.rotation.y = r() * 6; } }
  // Driftwood Landing: the pier and its berths
  const [px, pz] = S(0, 84); const dock = buildDock(game, parent, { name: 'Driftwood Landing', x: px, z: pz, rot: R0, wl: OCEAN.sea, deckTop: 1.5, len: 100, w: 3.6, tee: { len: 14, w: 3 }, scanFrom: -14 });
  (game.marinas ||= {}).sea = { name: 'Driftwood Landing', keeper: 'Captain Marnie', dock };
  // Marnie's sea-side hut by the pier for boat sales is the shop above; the town's travel point for the pier:
  (game.townSpots ||= {}).dw_pier = { name: 'Driftwood Landing pier', spot: new THREE.Vector3(px, T.heightAt(px, pz) + 0.1, pz), look: new THREE.Vector3(px + Math.sin(R0) * 30, 2, pz + Math.cos(R0) * 30), town: 'Driftwood Bay' };
  game.travelList.push({ key: 'dw_pier', icon: '🌊', name: 'Driftwood Landing pier', desc: 'Berths, fuel and the open Pacific', town: 'Driftwood Bay' });
  WALK.push(['Sven', { skin: 0xe0b898, shirt: 0xe8a020, pants: 0x3a3a3a, hair: 0xc8b070, cap: 0x2a3a5a }, [S(-30, 5), S(-6, 8), S(18, 6), S(40, 4)]], ['Anika', { skin: 0xf0c8a8, shirt: 0x3a7a9a, pants: 0x2a2a3a, hair: 0x3a2a1a }, [S(10, 60), S(5, 95), S(-30, 40), S(-25, 5)]], ['Old Pete', { skin: 0xd0a080, shirt: 0x6a5a3a, pants: 0x3a3a3a, hair: 0xd8d8d0, beard: 0xd0d0c8, cap: 0x2a3a5a }, [S(4, 90), S(3, 125)]]);
}

function bunkers(game, parent) {
  const T = game.terrain; const X = BR.x, Z = BR.z, Y0 = T.heightAt(X, Z);
  { const b = new Builder(game, parent); const zz = Z + 78; b.begin(X, T.heightAt(X, zz) + 0.1, zz, 0, 'town sign'); b.box(0.35, 3.4, 0.35, Mats.wood(0x4a3a22), -4.6, 1.7, 0, {}); b.box(0.35, 3.4, 0.35, Mats.wood(0x4a3a22), 4.6, 1.7, 0, {});
    b.sign("BUNKER'S REST", 7.4, 1.5, 0, 3.0, 0, { w: 1024, h: 274, bg: '#3a2a1a', fg: '#f4e4c0', border: '#c9a24a', sub: 'Pop. 41 · Trading Post · Bog Tours', subColor: '#e8d8a8', glow: true }, 0); b.sign("BUNKER'S REST", 5.6, 1.5, 0, 3.0, -0.14, { w: 1024, h: 274, bg: '#3a2a1a', fg: '#f4e4c0', border: '#c9a24a', sub: 'Pop. 41 · Trading Post · Bog Tours', subColor: '#e8d8a8', glow: true }, PI);
    for (const sx of [-1, 1]) { b.box(0.12, 1.2, 0.12, Mats.wood(0x4a3a22), sx * 2.6, 3.9, 0, { collide: false }); } }
  { const bg = new Builder(game, parent); bg.begin(X, Y0, Z, 0, 'street'); bg.noGrass(-24, -62, 24, 66); }
  // west row faces east (rot PI/2), east row faces west (rot -PI/2)
  const W = (z, o) => ({ x: X - 15, z, rot: PI / 2, ...o }), E = (z, o) => ({ x: X + 15, z, rot: -PI / 2, ...o });
  let b = shop(game, parent, { key: 'br_post', name: 'Bog Rat Trading Post', ...W(Z - 36), w: 14, d: 11, ext: Mats.siding(0x6a4a2a), facade: Mats.siding(0x3a2a1a), roof: Mats.metal(0x3a3a38), awning: [Mats.plain(0x5a3a22, 0.7), Mats.plain(0xe8d8a8, 0.7)], sign: { text: 'BOG RAT TRADING POST', bg: '#3a2a1a', fg: '#f4e4c0', border: '#c9a24a', sub: 'TRAPS · TRAIL GEAR · PELTS BOUGHT', subColor: '#e8d8a8', glow: false }, town: "Bunker's Rest", icon: '🦫', desc: 'Old Hank Bunker · trail goods, pelts & hides bought' });
  counter(b, -2, -3.0, 7, Mats.wood(0x4a3a22), Mats.wood(0x8a6a3a)); till(b, 0.4, -3.0); shelfUnit(b, 0, -5.0, 13, 'x', [0x8a5a2a, 0x5a6a44, 0x2a2a2a, 0xc8a050, 0x6a3a22], 4, 51); shelfUnit(b, -6, 0.5, 6, 'z', rowPal, 4, 53);
  for (let i = 0; i < 4; i++) b.box(0.9, 1.3, 0.1, Mats.plain([0x6a4a2a, 0x8a7a6a, 0x4a3a2a, 0xa88a5a][i], 1), 6.3, 1.6, -3 + i * 1.8, { collide: false }); // pelts on the wall
  b.box(0.8, 1.2, 0.8, Mats.wood(0x6a4a2a), 3, 0.6, 3); b.box(0.8, 1.2, 0.8, Mats.wood(0x6a4a2a), 4.1, 0.6, 3.3);
  const postAct = () => game.newtowns.vendor('Bog Rat Trading Post', 'Old Hank', [['TRAIL GEAR', ['headlamp', 'jerrycan', 'bearspray', 'firstaid', 'game_bags', 'scent_spray', 'cover_scent']], ['FOOD', ['jerky', 'trailmix', 'noodles', 'chili', 'water', 'chocolate']], ['FISHING', ['rod_spin', 'spear_fish', 'bait_worms', 'lures', 'lure_jig']]], 'Bring me hides, pelts and antlers and I\'ll pay better than town. Bog moose are big and the fog is thick. Stay on the trail past the bog.', [7, 21], true);
  poke(game, b, -0.8, 1.2, -3.0, 'Bog Rat Trading Post: shop & sell [E]', postAct); keep('Old Hank', { old: 1, bigBeard: 1, skin: 0xc8946c, shirt: 0x6a4a3a, shirt2: 0x3a2a1a, pants: 0x3a3a2a, hair: 0xb0b0a8, beard: 0xa8a8a0, cap: 0x3a2a1a, wide: 1.1, tag: 'HANK B.' }, b, postAct, ['Well, look what the bog coughed up.', 'Come in. Mind the dog. He minds you.'], ['Bunker is my grandpa. He found the bog. Then it found him.', 'I\'ve seen moose in that fog the size of this building.', 'Folks hear things out there at night. I just turn the radio up.', 'Pelts, hides, antlers. Cash on the counter.'], {});
  b.noGrass(-8, -7, 8, 9);
  b = shop(game, parent, { key: 'br_saloon', name: 'The Peat Pit Saloon & Grill', ...E(Z - 34), w: 15, d: 11, ext: Mats.siding(0x4a3426), facade: Mats.siding(0x2a1a12), roof: Mats.metal(0x2a2a28), awning: [Mats.plain(0x6a2a1a, 0.7), Mats.plain(0xe0d0a8, 0.7)], sign: { text: 'THE PEAT PIT SALOON', bg: '#2a1a12', fg: '#f8d890', border: '#c9a24a', sub: 'GRILL · COLD DRINKS · LIVE FIDDLE FRIDAY', subColor: '#e8c888', glow: true }, town: "Bunker's Rest", icon: '🍻', desc: 'Dot · grill, soda & stories' });
  counter(b, 0, -3.6, 9, Mats.wood(0x3a2418), Mats.wood(0x8a6a3a)); for (let i = 0; i < 7; i++) stool(b, -3.6 + i * 1.2, -2.5, 0x6a2a1a); till(b, 3.4, -3.6); for (let i = 0; i < 4; i++) b.box(0.3, 0.9, 0.3, Mats.plain([0x2a6a2a, 0x8a5a2a, 0xc8a02a, 0x6a2a2a][i], 0.5), -3 + i * 1.1, 1.5, -4.6, { collide: false });
  for (const lx of [-4.5, 0, 4.5]) for (const lz of [2.6]) table(b, lx, lz); b.box(2.6, 0.2, 1.4, Mats.plain(0x2a5a3a, 0.9), 5.0, 0.85, -1.0); for (const dx of [-1.1, 1.1]) for (const dz of [-0.5, 0.5]) b.cyl(0.07, 0.07, 0.85, Mats.wood(0x3a2418), 5.0 + dx, 0.42, -1.0 + dz, { collide: false });
  b.mesh(new THREE.SphereGeometry(0.5, 8, 6), Mats.plain(0x6a4a2a, 0.9), -6.9, 2.6, 0.5).scale.set(0.3, 1, 1.5); for (let i = 0; i < 5; i++) b.box(0.3, 0.05, 0.05, Mats.plain(0xd8c8a0, 0.9), -6.9, 2.6 + (i - 2) * 0.12, 0.2 + i * 0.1, { collide: false, ry: 0.3 * (i - 2) }); // antler rack
  const saloonAct = () => game.newtowns.eatery('The Peat Pit Saloon & Grill', 'Dot', [['Bog burger', 'Elk-beef patty, cheddar and onion rings.', 16, { f: 58, d: 4, b: 0.3 }], ['Trapper\'s chili', 'Smoky, thick and mildly dangerous.', 11, { f: 42, d: 8, b: 0.8, r: 2 }], ['Bannock & jam', 'Fried bread, wild berry jam.', 6, { f: 20, d: 0, b: 0.1 }], ['Pot of tea', 'Black and strong.', 3, { f: 0, d: 14, b: 0.6, r: 3 }], ['Root beer float', 'Fizzy and kids-and-adults happy.', 6, { f: 12, d: 18, b: -0.1 }], ['Steak & eggs', 'The hunter\'s breakfast. All day.', 19, { f: 70, d: 4, b: 0.4, r: 4 }]], ['"Bog moose came through at dawn. Took a fence with it. Didn\'t even slow down."', '"Hank says Bunker\'s Bog is haunted. Hank says a lot of things."', '"A fella swore he saw something tall in the fog by the old boardwalk. Left his hat. Never came back for it."', '"Fiddle night Friday. Bring earplugs."', '"The Timberline Inn has the only hot shower for forty kilometres."'], [8, 23]);
  poke(game, b, 3.8, 1.2, -3.6, 'The Peat Pit: order food [E]', saloonAct); keep('Dot', { fem: 1, style: 'bun', skin: 0xe8c0a0, shirt: 0x8a3a2a, shirt2: 0x2a1a12, pants: 0x2a2a2a, hair: 0xa84a2a, tag: 'DOT', wide: 1.06 }, b, saloonAct, ['Pull up a stool, hon.', 'Hungry or thirsty? Both, probably.'], ['Order the chili. You can\'t cook that at home.', 'The jukebox only plays two songs. Both about trucks.'], {});
  // outlets
  outlet(game, parent, 'biz_br_worms', W(Z - 24, { x: X - 11 })); outlet(game, parent, 'biz_br_jerky', E(Z - 22, { x: X + 11 })); outlet(game, parent, 'biz_br_wood', W(Z + 30, { x: X - 12 }));
  outlet(game, parent, 'biz_br_outfit', W(Z - 10, { w: 10, d: 8 })); outlet(game, parent, 'biz_br_gas', W(Z + 18, { w: 10, d: 8 }));
  outlet(game, parent, 'biz_br_brew', E(Z - 8, { w: 9, d: 8 })); outlet(game, parent, 'biz_br_inn', E(Z + 22, { w: 14, d: 11 }));
  outlet(game, parent, 'biz_br_pizza', W(Z + 42, { w: 10, d: 8 })); outlet(game, parent, 'biz_br_hardware', E(Z + 46, { w: 11, d: 8 }));
  // houses behind the rows
  const cols = [0x8a6a48, 0x6a7a5a, 0x9a8a6a, 0x7a5a42, 0x5a6a62, 0xa89a7a, 0x8a7a62];
  [[-44, -42], [-44, -16], [-44, 12], [-44, 40], [44, -40], [44, -12], [44, 14], [44, 42]].forEach(([dx, dz], i) => house(game, parent, { x: X + dx - (i % 2) * 3, z: Z + dz, rot: dx < 0 ? PI / 2 : -PI / 2, col: cols[i % 7], roof: i % 2 ? 0x3a3a38 : 0x4a3a2a, w: 7.4 + (i % 3) * 0.4 }));
  { const b2 = new Builder(game, parent); for (const dz of [-52, -26, 0, 26, 52]) for (const sx of [-1, 1]) { b2.begin(X + sx * 7, T.heightAt(X + sx * 7, Z + dz), Z + dz, 0, 'lamp'); lampPost(game, b2, 0, 0, 0xffd890); } }
  // a trapper's drying rack, wood stacks and a big old fire barrel in the square
  { const b2 = new Builder(game, parent), y = T.heightAt(X, Z + 52); b2.begin(X - 20, y, Z + 52, 0, 'trapper props'); for (const lx of [-1.5, 1.5]) b2.box(0.14, 2.4, 0.14, Mats.wood(0x4a3a22), lx, 1.2, 0, {}); b2.box(3.2, 0.12, 0.12, Mats.wood(0x4a3a22), 0, 2.3, 0, { collide: false }); for (let i = 0; i < 5; i++) b2.box(0.4, 0.8, 0.06, Mats.plain([0x6a4a2a, 0x8a7a6a, 0x4a3a2a][i % 3], 1), -1.1 + i * 0.55, 1.85, 0, { collide: false });
    b2.begin(X + 2, T.heightAt(X + 2, Z + 8), Z + 8, 0, 'fire barrel'); b2.cyl(0.5, 0.5, 0.9, Mats.metal(0x4a3a3a), 0, 0.45, 0, { seg: 12, collide: true }); b2.cyl(0.42, 0.42, 0.06, Mats.emissive(0xff7a1a, 1.6), 0, 0.88, 0, { seg: 10 }); game.lightAnchors.push({ name: 'barrel fire', pts: [b2.worldV(0, 1.3, 0)], color: 0xff8a3a, intensity: 8, dist: 14 }); }
  WALK.push(['Lars', { skin: 0xd8a888, shirt: 0x6a3a2a, pants: 0x3a3a2a, hair: 0x5a3a1a, beard: 0x4a3a2a, cap: 0x3a4a2a }, [[X - 5, Z - 40], [X + 4, Z - 10], [X - 3, Z + 30], [X + 5, Z + 55]]], ['Ruth', { skin: 0xe8c0a0, shirt: 0x5a7a4a, pants: 0x3a3a3a, hair: 0x7a5a3a }, [[X + 4, Z + 50], [X - 4, Z + 6], [X + 3, Z - 44]]]);
}

// ------------------------------------------------------------------ Whistle Stop: a prairie railhead town on the Windswept Plains
function whistleStop(game, parent) {
  const T = game.terrain; const X = WS.x, Z = WS.z, Y0 = T.heightAt(X, Z);
  { const b = new Builder(game, parent); const zz = Z + 78; b.begin(X, T.heightAt(X, zz) + 0.1, zz, 0, 'town sign'); b.box(0.35, 3.4, 0.35, Mats.wood(0x5a4a32), -4.6, 1.7, 0, {}); b.box(0.35, 3.4, 0.35, Mats.wood(0x5a4a32), 4.6, 1.7, 0, {});
    const o = { w: 1024, h: 274, bg: '#6a4a1e', fg: '#f8ecc8', border: '#e8c860', sub: 'Pop. 63 · Grain · Rail · Cold Pie · Keep a Dog', subColor: '#f0d890', glow: true };
    b.sign('WHISTLE STOP', 7.4, 1.5, 0, 3.0, 0, o, 0); b.sign('WHISTLE STOP', 5.6, 1.5, 0, 3.0, -0.14, o, PI); }
  { const bg = new Builder(game, parent); bg.begin(X, Y0, Z, 0, 'street'); bg.noGrass(-24, -62, 24, 66); }
  const W = (z, o) => ({ x: X - 15, z, rot: PI / 2, ...o }), E = (z, o) => ({ x: X + 15, z, rot: -PI / 2, ...o });
  let b = shop(game, parent, { key: 'ws_store', name: 'Whistle Stop General Store', ...W(Z - 34), w: 14, d: 11, ext: Mats.siding(0x9a3a2a), facade: Mats.siding(0xe8dcc0), roof: Mats.metal(0x4a4e52), awning: [Mats.plain(0x9a3a2a, 0.7), Mats.plain(0xf0e8d0, 0.7)], sign: { text: 'WHISTLE STOP GENERAL', bg: '#3a1a14', fg: '#f8e8c0', border: '#e8c860', sub: 'FEED · TOOLS · GROCERIES · CAMERAS · HIDES BOUGHT', subColor: '#f0d890', glow: false }, town: 'Whistle Stop', icon: '🌾', desc: 'Walt · feed, tools, cameras, groceries; hides and pelts bought' });
  counter(b, -2, -3.0, 7, Mats.wood(0x4a3a22), Mats.wood(0x9a7a4a)); till(b, 0.4, -3.0); shelfUnit(b, 0, -5.0, 13, 'x', [0xc8a050, 0x8a5a2a, 0x5a6a44, 0xd8d0b0, 0x9a3a2a], 4, 71); shelfUnit(b, -6, 0.5, 6, 'z', rowPal, 4, 73);
  for (let i = 0; i < 5; i++) b.box(0.7, 0.9, 0.4, Mats.plain([0xc8b078, 0xb89a60, 0xd8c890][i % 3], 1), 4 + (i % 3) * 0.8, 0.45 + Math.floor(i / 3) * 0.9, 3.4, {}); // feed sacks
  const waltShop = () => game.newtowns.vendor('Whistle Stop General Store', 'Walt', [['GEAR', ['headlamp', 'jerrycan', 'bearspray', 'firstaid', 'game_bags', 'camera', 'trail_cam']], ['FOOD', ['jerky', 'trailmix', 'noodles', 'chili', 'water', 'chocolate']], ['FISHING', ['rod_spin', 'bait_worms', 'lures']]], 'Hides, pelts and antlers bought at fair prices. Cameras too: folks keep asking me about the whistling out on the flats. Take a dog with you, I always say.', [7, 21], true), storeAct = () => game.story?.walt(waltShop) || waltShop();
  poke(game, b, -0.8, 1.2, -3.0, 'Whistle Stop General: shop & sell [E]', storeAct); keep('Walt', { skin: 0xd8a888, shirt: 0x5a6a8a, shirt2: 0x2a3a4a, pants: 0x3a3a2a, hair: 0x8a7a6a, cap: 0x6a4a2a, tag: 'WALT', wide: 1.08 }, b, storeAct, ['Morning. Wind is up again.', 'Come on in, shut the door, the dust gets in.'], ['Nine generations of dust in this place. Still the best feed prices for sixty kilometres.', 'You hear a whistle out on the flats, you do not whistle back.', 'Dogs know. A good dog will not go near the windmill after dark.', 'Old Amos sits out front of the gas station all day. Says he owns a big store over in Fireweed. Nobody believes him.', 'Greg over in Fireweed pays well for photos of the thing out there. I would sooner not look.'], {});
  b.noGrass(-8, -7, 8, 9);
  b = shop(game, parent, { key: 'ws_diner', name: 'The Rail Spike Diner', ...E(Z - 32), w: 15, d: 11, ext: Mats.siding(0xd8d4c4), facade: Mats.siding(0x2a5a6a), roof: Mats.metal(0x2a3a44), awning: [Mats.plain(0x2a5a6a, 0.7), Mats.plain(0xf0e8d0, 0.7)], sign: { text: 'THE RAIL SPIKE DINER', bg: '#1a3a44', fg: '#f8f0d0', border: '#e8c860', sub: 'PIE · CHICKEN FRIED STEAK · COWBOY COFFEE', subColor: '#f0d890', glow: true }, town: 'Whistle Stop', icon: '🥧', desc: 'Rosalie · pie, steak and the best coffee on the plains' });
  counter(b, 0, -3.6, 9, Mats.plain(0x2a5a6a, 0.5), Mats.wood(0xe8e0c8)); for (let i = 0; i < 7; i++) stool(b, -3.6 + i * 1.2, -2.5, 0xb8241a); till(b, 3.4, -3.6);
  for (let i = 0; i < 4; i++) b.box(0.5, 0.3, 0.5, Mats.plain([0xe8d8a0, 0xc88a4a, 0xf0e0c0, 0x9a5a3a][i], 0.8), -3 + i * 1.1, 1.2, -3.5, { collide: false }); // pies under glass
  for (const lx of [-4.5, 0, 4.5]) table(b, lx, 2.6); b.box(14, 0.05, 0.05, Mats.metal(0xc0c0c0), 0, 2.6, -4.8, { collide: false });
  const dinerAct = () => game.newtowns.eatery('The Rail Spike Diner', 'Rosalie', [['Chicken-fried steak', 'Gravy, mash, and a pickle on the side.', 17, { f: 68, d: 5, b: 0.4 }], ['Rail Spike burger', 'Bison patty, bacon, fried egg.', 15, { f: 58, d: 4, b: 0.3 }], ['Peach pie', 'Warm, with a scoop of ice cream.', 7, { f: 22, d: 2, b: 0.2, r: 1 }], ['Cowboy coffee', 'Boiled, strong enough to stand a spoon in.', 3, { f: 0, d: 12, b: 0.6, r: 4 }], ['Bison chili', 'Smoked, with cornbread.', 12, { f: 44, d: 8, b: 0.7, r: 2 }], ['Ranch breakfast', 'Eggs, hash browns, steak, toast.', 18, { f: 74, d: 4, b: 0.4, r: 3 }]], ['"My granddad drove cattle up from the border. Said the ghost of the trail boss walks the plains still. Whistling, they say."', '"If you hear the whistle LOUD, relax, he is far away. If you hear it soft... well. Eat your pie, hon."', '"Keep a dog with you out there. Dogs make him run. Nobody knows why."', '"Stand still, look him in the hat, do not blink. That is what the old drovers said. I have never tried it."', '"Walt says the windmill squeaks different at night."'], [6, 22]);
  poke(game, b, 3.8, 1.2, -3.6, 'The Rail Spike Diner: order food [E]', dinerAct); keep('Rosalie', { fem: 1, style: 'long', skin: 0xe8c0a0, shirt: 0x2a5a6a, shirt2: 0xf0e8d0, pants: 0x2a2a2a, hair: 0xb89a6a, tag: 'ROSALIE', wide: 1.05 }, b, dinerAct, ['Sit anywhere, hon.', 'Coffee? Of course coffee.'], ['Pie is the answer. I do not care what the question was.', 'The trains stopped coming in the eighties. The whistle did not.', 'If you have a spare twenty, go and say hello to Old Amos down at the gas pumps.'], {});
  outlet(game, parent, 'biz_ws_hotdog', W(Z - 8, { x: X - 11 })); outlet(game, parent, 'biz_ws_lemon', E(Z - 14, { x: X + 11 })); outlet(game, parent, 'biz_ws_wood', E(Z + 2, { x: X + 11 }));
  { const gas = outlet(game, parent, 'biz_ws_gas', W(Z + 14, { w: 10, d: 8 })), cx = 3.5, cz = 5.2, wd = Mats.wood(0x7a5230), no = { collide: false }; // Old Amos in his rocking chair beside the door. Nobody tells you about him outright: see systems/oldman.js
    for (const sx of [-1, 1]) { gas.box(0.06, 0.05, 0.95, wd, cx + sx * 0.29, 0.05, cz, no); gas.box(0.05, 0.62, 0.05, wd, cx + sx * 0.27, 0.36, cz + 0.24, no); gas.box(0.05, 1.12, 0.05, wd, cx + sx * 0.27, 0.62, cz - 0.27, no); gas.box(0.08, 0.04, 0.6, wd, cx + sx * 0.29, 0.68, cz, no); }
    gas.box(0.56, 0.05, 0.54, wd, cx, 0.43, cz, no); for (let i = 0; i < 5; i++) gas.box(0.05, 0.7, 0.025, wd, cx - 0.2 + i * 0.1, 0.82, cz - 0.27, no); gas.box(0.62, 0.1, 0.05, wd, cx, 1.18, cz - 0.27, no);
    gas.box(0.4, 0.42, 0.4, Mats.wood(0x5a3a22), cx + 0.75, 0.21, cz, no); gas.cyl(0.045, 0.04, 0.1, Mats.plain(0xd8d0c0, 0.5), cx + 0.7, 0.47, cz + 0.05, no);
    keep('Old Amos', { old: 1, skin: 0xd2a084, shirt: 0x6a5a48, shirt2: 0x2c3a4a, pants: 0x39424e, hair: 0xe4e2dc, beard: 0xe8e6e0, hat: 0x6a4a2c, face: 4, wide: 0.98 }, gas, () => game.oldman?.talk(), ['Psst. You. Yeah, you. Got twenty bucks?'], [], { pos: gas.worldV(cx, 0, cz), sit: true }); } outlet(game, parent, 'biz_ws_inn', E(Z + 22, { w: 14, d: 11 }));
  outlet(game, parent, 'biz_ws_wash', W(Z + 40, { w: 10, d: 8 })); outlet(game, parent, 'biz_ws_bank', E(Z + 48, { w: 12, d: 9 }));
  const cols = [0xb8a888, 0x8a9a7a, 0xc8b898, 0x9a7a5a, 0x7a8a82, 0xd0c4a0, 0xa89a7a];
  [[-44, -42], [-44, -16], [-44, 12], [-44, 40], [44, -40], [44, -12], [44, 14], [44, 42]].forEach(([dx, dz], i) => house(game, parent, { x: X + dx - (i % 2) * 3, z: Z + dz, rot: dx < 0 ? PI / 2 : -PI / 2, col: cols[i % 7], roof: i % 2 ? 0x5a3a2a : 0x3a3a38, w: 7.4 + (i % 3) * 0.4 }));
  { const b2 = new Builder(game, parent); for (const dz of [-52, -26, 0, 26, 52]) for (const sx of [-1, 1]) { b2.begin(X + sx * 7, T.heightAt(X + sx * 7, Z + dz), Z + dz, 0, 'lamp'); lampPost(game, b2, 0, 0, 0xffd890); } }
  // white prairie church at the south end of the west side
  { const cx = X - 32, cz = Z + 62; const c = new Builder(game, parent); c.begin(cx, T.heightAt(cx, cz) + 0.15, cz, PI / 2, 'church'); const w = 7, d = 10;
    c.foundation(-w / 2 - 0.2, -d / 2 - 0.2, w / 2 + 0.2, d / 2 + 0.2, 3); c.noGrass(-w / 2 - 2, -d / 2 - 2, w / 2 + 2, d / 2 + 4); c.box(w, 4.2, d, Mats.siding(0xf0ece0), 0, 2.1, 0);
    c.roofGable(-w / 2, -d / 2, w / 2, d / 2, 4.2, 2.6, Mats.shingles(0x4a3a30), { alongX: false, over: 0.4, gableMat: Mats.siding(0xf0ece0) });
    c.box(2.4, 7, 2.4, Mats.siding(0xf0ece0), 0, 3.5 + 1.2, d / 2 + 1.0, {}); c.box(2.7, 0.3, 2.7, Mats.shingles(0x4a3a30), 0, 8.0, d / 2 + 1.0, { collide: false }); c.box(0.18, 1.6, 0.18, Mats.wood(0x4a3a22), 0, 9.0, d / 2 + 1.0, { collide: false }); c.box(0.8, 0.14, 0.14, Mats.wood(0x4a3a22), 0, 9.3, d / 2 + 1.0, { collide: false });
    c.box(1.2, 2.2, 0.1, Mats.wood(0x5a3a22), 0, 1.1, d / 2 + 2.25, { collide: false }); for (const sx of [-1, 1]) for (const lz of [-2, 1]) c.box(0.08, 1.2, 0.9, Mats.glass(), sx * (w / 2 + 0.03), 2.2, lz, { collide: false }); }
  // water tower and the grain elevator, then the rail siding
  { const wx = X + 34, wz = Z + 56; const t2 = new Builder(game, parent); t2.begin(wx, T.heightAt(wx, wz), wz, 0, 'water tower'); for (const [sx, sz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) t2.cyl(0.12, 0.16, 9.6, Mats.plain(0x4a4a48, 0.6, 0.4), sx, 4.8, sz, { collide: true }); t2.cyl(2.7, 2.7, 3.4, Mats.plain(0x8a8e92, 0.5, 0.5), 0, 11.1, 0, { seg: 16 }); t2.cyl(0.1, 2.9, 1.2, Mats.plain(0x6a6e72, 0.6, 0.4), 0, 13.4, 0, { seg: 16 }); t2.sign('WHISTLE STOP', 4.6, 1.3, -2.74, 11.1, 0, { w: 768, h: 217, bg: '#8a8e92', fg: '#2a2a2a', border: null }, -PI / 2); }
  { const ex = X + 62, ez = Z - 44; const e = new Builder(game, parent); e.begin(ex, T.heightAt(ex, ez), ez, 0, 'grain elevator'); const wood = Mats.siding(0xc8bca0), tin = Mats.metal(0x9a9ea2);
    e.box(7, 22, 7, wood, 0, 11, 0, {}); e.box(7.6, 0.5, 7.6, tin, 0, 22.2, 0, { collide: false }); e.roofGable(-3.8, -3.8, 3.8, 3.8, 22.4, 3.4, tin, { alongX: true, over: 0.3, gableMat: wood });
    for (let i = 0; i < 3; i++) { e.cyl(2.3, 2.3, 14, tin, -6 - 0.2, 7, -4.6 + i * 4.6, { seg: 16, collide: true }); e.cyl(0.1, 2.3, 1.2, tin, -6.2, 14.6, -4.6 + i * 4.6, { seg: 16, collide: false }); }
    e.box(5, 3, 3, Mats.siding(0xb8a888), 0, 1.5, 5.4, {}); e.sign('WHISTLE STOP · GRAIN CO-OP', 6.4, 1.7, -3.55, 16, 0, { w: 1024, h: 272, bg: '#f0e8d0', fg: '#2a2a2a', border: '#9a3a2a', sub: 'EST. 1921', subColor: '#9a3a2a' }, -PI / 2); e.noGrass(-9, -9, 6, 9); }
  { const tx = X + 80, tz = Z; const tr = new Builder(game, parent); tr.begin(tx, T.heightAt(tx, tz), tz, 0, 'rail siding'); const steel = Mats.plain(0x5a5e62, 0.5, 0.6), tie = Mats.wood(0x3a2a1a);
    for (let k = -8; k <= 8; k++) { const zz = k * 6, y = T.heightAt(tx, tz + zz) - T.heightAt(tx, tz); for (const sx of [-0.72, 0.72]) tr.box(0.12, 0.16, 6.2, steel, sx, y + 0.28, zz, { collide: false }); for (let j = 0; j < 5; j++) tr.box(2.2, 0.14, 0.3, tie, 0, y + 0.1, zz - 2.4 + j * 1.2, { collide: false, cast: false }); }
    const box = tr.box(3.0, 3.4, 12.5, Mats.siding(0x8a3a24), 0, 2.4, 6, {}); tr.box(0.2, 2.4, 3.2, Mats.plain(0x3a2a1a, 0.9), 1.55, 2.2, 6, { collide: false }); for (const zz of [1.5, 10.5]) for (const sx of [-0.72, 0.72]) tr.cyl(0.46, 0.46, 0.2, Mats.plain(0x1a1a1a, 0.6), sx * 1.0, 0.5, zz, { rz: Math.PI / 2, seg: 10, collide: false });
    tr.sign('WHISTLE STOP & WESTERN', 6, 0.9, 1.52, 3.1, 6, { w: 768, h: 115, bg: '#8a3a24', fg: '#f4e8c0', border: null }, PI / 2); tr.noGrass(-4, -52, 4, 52); }
  { const dx = X + 58, dz = Z + 4; house(game, parent, { x: dx, z: dz, rot: PI / 2, col: 0x9a3a2a, roof: 0x3a3a38, w: 10, d: 5.2 }); }
  { const b2 = new Builder(game, parent); b2.begin(X + 2, T.heightAt(X + 2, Z + 8), Z + 8, 0, 'fire barrel'); b2.cyl(0.5, 0.5, 0.9, Mats.metal(0x4a3a3a), 0, 0.45, 0, { seg: 12, collide: true }); b2.cyl(0.42, 0.42, 0.06, Mats.emissive(0xff7a1a, 1.6), 0, 0.88, 0, { seg: 10 }); game.lightAnchors.push({ name: 'barrel fire', pts: [b2.worldV(0, 1.3, 0)], color: 0xff8a3a, intensity: 8, dist: 14 });
    const hx = X - 22, hz = Z + 50; b2.begin(hx, T.heightAt(hx, hz), hz, 0, 'trough'); b2.box(3.4, 0.7, 0.8, Mats.wood(0x5a4630), 0, 0.35, 0, {}); b2.box(3.0, 0.05, 0.5, new THREE.MeshStandardMaterial({ color: 0x4a7a8a, roughness: 0.15 }), 0, 0.68, 0, { collide: false }); }
  WALK.push(['Tomás', { skin: 0xc8946c, shirt: 0x8a3a2a, pants: 0x3a3a3a, hair: 0x2a1a0a, cap: 0xc9b072 }, [[X - 5, Z - 40], [X + 4, Z - 10], [X - 3, Z + 30], [X + 5, Z + 55]]], ['Hattie', { skin: 0xe8c0a0, shirt: 0x5a7a9a, pants: 0x3a3a3a, hair: 0xa8a8a0 }, [[X + 4, Z + 50], [X - 4, Z + 6], [X + 3, Z - 44]]]);
}
function loonMarina(game, parent) {
  const T = game.terrain; const wl = T.lakeLevel; const X = -508, Z = 56;
  const b = shop(game, parent, { key: 'loon_marina', name: 'Loon Lake Marina', x: X + 4, z: Z + 28, y: T.heightAt(X + 4, Z + 28) + 0.2, rot: PI, w: 12, d: 9, ext: Mats.siding(0x7a5a3a), facade: Mats.siding(0xe8e2d0), roof: Mats.metal(0x2a4a3a), awning: [Mats.plain(0x2a6a4a, 0.7), Mats.plain(0xe8e4d8, 0.7)], sign: { text: 'LOON LAKE MARINA', bg: '#1f4a3a', fg: '#ffffff', border: '#9ae0c0', sub: 'CANOES · KAYAKS · BOATS · BAIT', subColor: '#d8f4e4', glow: true }, town: 'Loon Lake Marina', icon: '🛶', desc: 'Dutch · boats, bait, licences and fuel on Loon Lake' });
  counter(b, -1.5, -2.4, 6, Mats.plain(0x2a5a3a, 0.5), Mats.wood(0x8a6a3a)); till(b, 0.6, -2.4); shelfUnit(b, 0, -4.0, 10, 'x', [0xd8a02a, 0x3a8ad8, 0xe0e0e0, 0xc8302a, 0x3a8a3a], 4, 61);
  for (let i = 0; i < 4; i++) b.box(0.5, 1.0, 0.3, Mats.plain(0xe85a1a, 0.8), -4.6 + i * 0.7, 1.2, 3.9, { collide: false }); for (let i = 0; i < 5; i++) b.cyl(0.015, 0.025, 2.3, Mats.plain(0x2a2a2a, 0.5), 4.4, 1.2, -1.5 + i * 0.28, { collide: false, rz: 0.08 });
  const act = () => game.marina?.open('lake'); poke(game, b, 0, 1.2, -2.4, 'Loon Lake Marina: boats, tackle, licences [E]', act, Mats.plain(0x1f4a3a, 0.4));
  keep('Dutch', { skin: 0xd0a07a, shirt: 0x3a6a4a, shirt2: 0x1f3a2a, pants: 0x3a4a3a, hair: 0xa88858, beard: 0x987848, cap: 0x2a4a3a, tag: 'DUTCH', wide: 1.05 }, b, act, ['Morning! Boats, bait, whatever floats.', 'Calm water today. Perfect for pike.'], ['The east shore drops off fast. Fish the edge of the drop.', 'Walleye bite at dusk. Pike like it hot and bright.', 'Keep an eye on your fuel. The creek goes all the way to the ocean if you let it.', 'A canoe will never run out of gas. Think about that.'], {});
  // gravel lot, a rack of canoes and a flagpole
  { const b2 = new Builder(game, parent); b2.begin(X - 10, T.heightAt(X - 10, Z + 44), Z + 44, 0, 'marina lot'); b2.box(20, 0.1, 22, Mats.gravel(), 0, -0.08, 0, { collide: false, cast: false }); b2.noGrass(-10, -11, 10, 11);
    for (let i = 0; i < 3; i++) b2.box(3.4, 0.08, 0.7, Mats.plain([0xc8302a, 0x2a62b8, 0x3a8a3a][i], 0.6), -5, 0.7 + i * 0.5, -6, { collide: false }); for (const sx of [-1, 1]) b2.box(0.1, 1.9, 0.1, Mats.wood(0x4a3a22), -5 + sx * 1.4, 0.95, -6, { collide: false }); }
  const dock = buildDock(game, parent, { name: 'Loon Lake Marina', x: X, z: Z + 4, rot: PI, wl, deckTop: wl + 0.9, len: 30, w: 2.6, tee: { len: 10, w: 2.4 }, scanFrom: -4 });
  (game.marinas ||= {}).lake = { name: 'Loon Lake Marina', keeper: 'Dutch', dock };
  WALK.push(['Gordie', { skin: 0xd8a888, shirt: 0x8a2a1a, pants: 0x3a3a3a, hair: 0xb8b8b0, cap: 0xc8a030 }, [[X + 8, Z + 22], [X - 2, Z + 8], [X + 6, Z - 6]], { pump: true }]);
}

// Fireweed Flats: a row of franchise outlets south of the shop row
function chainRow(game, parent) {
  const Y = game.terrain.townH + 0.2; const rot = 0; const b = new Builder(game, parent); b.begin(0, Y, 0, 0, 'chain row lot');
  b.box(96, 0.1, 22, Mats.asphalt(), 12, -0.2, 369, { collide: false, cast: false, walk: true }); b.noGrass(-36, 358, 60, 380);
  const line = Mats.plain(0xe8e4d0, 0.9); for (let x = -34; x <= 58; x += 3.2) b.box(0.12, 0.02, 4.2, line, x, -0.14, 375.6, { collide: false, cast: false });
  for (const x of [-30, -6, 20, 46, 58]) { b.cyl(0.1, 0.13, 7, Mats.plain(0x444444, 0.5, 0.5), x, 3.5, 374, { collide: true }); b.box(1.1, 0.18, 0.5, Mats.emissive(0xfff0d0, 1.0), x, 7, 374, { collide: false }); game.lightAnchors.push({ name: 'lamp', pts: [new THREE.Vector3(x, Y + 6.8, 374)], color: 0xfff0d0, intensity: 9, dist: 16 }); }
  const Z = 350; outlet(game, parent, 'biz_ff_brew', { x: -24, z: Z, y: Y, rot }); outlet(game, parent, 'biz_ff_burger', { x: -2, z: Z, y: Y, rot }); outlet(game, parent, 'biz_ff_outfit', { x: 22, z: Z, y: Y, rot, w: 10 }); outlet(game, parent, 'biz_ff_gas', { x: 48, z: Z, y: Y, rot, w: 10 });
  ['lemon', 'worms', 'wood', 'hotdog', 'icecream', 'jerky'].forEach((k, i) => outlet(game, parent, 'biz_ff_' + k, { x: -30 + i * 13, z: 384, y: Y - 0.14, rot: PI })); // the market: six little stands across the lot
  { // Carman's Tax & Bookkeeping, squeezed between the outfitter and the gas station
  const b = shop(game, parent, { key: 'ff_tax', name: "Carman's Tax & Bookkeeping", x: 35, z: Z, y: Y, rot, w: 9, d: 8, ext: Mats.siding(0xc8c0a8), facade: Mats.siding(0x3a2a4a), roof: Mats.metal(0x3a3e42), awning: [Mats.plain(0x5a2a5a, 0.7), Mats.plain(0xe8e4d8, 0.7)], sign: { text: "CARMAN'S TAX & BOOKS", bg: '#3a2a4a', fg: '#ffffff', border: '#d8b8e8', sub: 'RETURNS · RECEIPTS · REFUNDS', subColor: '#ecd8f4', glow: true }, town: 'Fireweed Flats', icon: '🧾', desc: 'Carman · file your taxes, claim your deductions' });
  counter(b, 0, -1.4, 5, Mats.wood(0x3a2a22), Mats.wood(0x8a6a3a)); b.box(0.5, 0.35, 0.05, Mats.plain(0x1a1a1a, 0.4), 1.4, 1.35, -1.6, { collide: false }); b.box(0.3, 0.05, 0.22, Mats.plain(0x2a2a2a, 0.4), -1.2, 1.12, -1.4, { collide: false }); // monitor + calculator on the desk
  for (let i = 0; i < 4; i++) b.box(0.7, 1.4, 0.55, Mats.plain(0x8a9098, 0.5, 0.4), -3.2 + i * 0.8, 0.7, -3.6); // filing cabinets
  for (const sx of [-1, 1]) b.box(0.6, 0.45, 0.6, Mats.plain(0x4a2a5a, 0.9), sx * 2.6, 0.25, 1.6); // waiting chairs
  b.box(0.9, 0.04, 0.9, Mats.wood(0x5a3a22), 0, 0.5, 1.6); b.cyl(0.1, 0.12, 0.5, Mats.plain(0x3a7a3a, 0.9), 0, 0.82, 1.6, { collide: false }); // coffee table with a plant
  b.sign('TAX DAY IS EVERY DAY', 2.4, 0.9, 2.4, 2.4, -3.85, { w: 768, h: 288, bg: '#f4ead0', fg: '#3a2a4a', border: '#3a2a4a', sub: 'Keep your receipts', subColor: '#6a4a7a' }, 0);
  const taxAct = () => game.taxes?.open(); poke(game, b, 0, 1.2, -1.4, "Carman's Tax & Bookkeeping: see Carman [E]", taxAct, Mats.plain(0x3a2a4a, 0.4));
  keep('Carman', { fem: 1, style: 'long', skin: 0xe8c0a0, shirt: 0x6a2a4a, shirt2: 0x2a1a2a, pants: 0x2a2a3a, hair: 0x5a2a1a, glasses: true, tag: 'CARMAN' }, b, taxAct, ['Good day, hon. Here for the taxes? Everyone is, eventually.', 'Come in, come in. Mind the paper stacks.'], ['Death and taxes, sweetheart. I only do the second one.', 'A receipt in the hand is worth two in the glovebox.', 'I once found a forgotten refund in a shoebox. I still think about that day fondly.'], {}); }
}

export function buildNewTowns(game, parent) {
  KEEPERS.length = 0; WALK.length = 0; game.travelList = [];
  chainRow(game, parent); driftwood(game, parent); bunkers(game, parent); whistleStop(game, parent); loonMarina(game, parent);
  game.newKeepers = KEEPERS.slice(); game.newWalkers = WALK.slice();
  game.business?.refreshLamps();
}

export function makeNewTownNpcs(g) {
  const out = []; const V = (a) => new THREE.Vector3(a[0], g.terrain.heightAt(a[0], a[1]), a[1]);
  for (const k of g.newKeepers) out.push(new Shopkeeper(g, k.name, k.look, k.pos, k.yaw, { action: k.action, greetRange: 6, idle: ['wipe', null, 'reach'], hello: k.hello, lines: k.lines, ...(k.o.sit ? { sit: true, idle: [null] } : {}) }));
  for (const [name, look, pts, opts] of g.newWalkers) out.push(new Townsperson(g, name, look, pts.map(V), opts || {}));
  return out;
}

// shared with the Hollow Dunes towns
export { shop, house, lampPost, counter, till, shelfUnit, table, stool, poke, outlet, rowPal, wallSign };
