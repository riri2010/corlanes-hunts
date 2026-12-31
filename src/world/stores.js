// Fireweed Flats south side of the highway: the shop row (diner, general store, clinic, credit union, pawn shop),
// the Lucky Caribou Casino and Cobus's Dirt Ridge Moto. Every building is a small flat-roofed shell with its own interior.
import * as THREE from 'three';
import { Builder, Mats, SlidingDoor, HingedDoor, storefront } from './buildings.js';
import { Shopkeeper } from '../entities/npc.js';
import { mulberry32 } from '../core/utils.js';

const PI = Math.PI;
// face a local direction (a, b) of a building built with rot = PI
const faceLocal = (a, b) => Math.atan2(-a, -b);

function lot(game, parent) {
  const b = new Builder(game, parent); const Y = game.terrain.townH + 0.2;
  // one continuous parking apron so neighbouring lots never z-fight
  b.begin(0, Y, 0, 0, 'town lot');
  b.box(156, 0.1, 24.5, Mats.asphalt(), 46, -0.2, 293.4, { collide: false, cast: false, walk: true }); b.noGrass(-32, 281, 124, 305.6);
  b.box(36.6, 0.1, 33, Mats.asphalt(), 142.3, -0.2, 297, { collide: false, cast: false, walk: true }); b.noGrass(125, 280.5, 160, 313.5);
  // curb stripe + painted bays
  const line = Mats.plain(0xe8e4d0, 0.9);
  for (let x = -30; x <= 124; x += 3.2) b.box(0.12, 0.02, 4.2, line, x, -0.14, 302.6, { collide: false, cast: false });
  // a few lamp posts
  for (const x of [-30, -10, 14, 52, 74, 122, 158]) { b.cyl(0.1, 0.13, 7, Mats.plain(0x444444, 0.5, 0.5), x, 3.5, 298, { collide: true }); b.box(1.1, 0.18, 0.5, Mats.emissive(0xfff0d0, 1.0), x, 7, 298, { collide: false }); game.lightAnchors.push({ name: 'lamp', pts: [new THREE.Vector3(x, Y + 6.8, 298)], color: 0xfff0d0, intensity: 9, dist: 16 }); }
  return b;
}

// ------------------------------------------------------------------ shared pieces
function shell(game, parent, c) {
  const b = new Builder(game, parent); const Y = game.terrain.townH + 0.2; const { w, d } = c; const H = c.H || 3.8;
  b.begin(c.x, Y, c.z, PI, c.name);
  b.foundation(-w / 2 - 0.3, -d / 2 - 0.3, w / 2 + 0.3, d / 2 + 0.3, 3);
  b.floor(-w / 2, -d / 2, w / 2, d / 2, 0, c.floor || Mats.tiles(), { tile: 3 });
  const ext = c.ext; (game.townSpots ||= {})[c.key] = { name: c.name, spot: b.worldV(0, 0, d / 2 + 2.6), look: b.worldV(0, 1.5, 0) };
  const ops = c.ops || [{ c: w * 0.2, w: 3.2, y0: 0.8, y1: 2.7, glass: true }, { c: w / 2, w: 1.5, y0: 0, y1: 2.4 }, { c: w * 0.8, w: 3.2, y0: 0.8, y1: 2.7, glass: true }];
  b.wall(-w / 2, d / 2, w / 2, d / 2, H, ext, ops);
  b.wall(-w / 2, -d / 2, w / 2, -d / 2, H, ext); b.wall(-w / 2, -d / 2, -w / 2, d / 2, H, ext); b.wall(w / 2, -d / 2, w / 2, d / 2, H, ext);
  b.box(w + 0.6, 0.3, d + 0.6, c.roof || Mats.metal(0x4a4e52), 0, H + 0.15, 0, { collide: false });
  b.box(w, 0.05, d, Mats.plain(0xe8e6e0, 0.9), 0, H - 0.03, 0, { collide: false, cast: false });
  b.box(w + 0.6, 1.5, 0.3, c.facade || ext, 0, H + 0.95, d / 2 + 0.15, { collide: false });
  storefront(b, w, d, H); const s = c.sign; b.sign(s.text, w * 0.86, 1.15, 0, H + 0.95, d / 2 + 0.36, { w: 1024, h: Math.round(1024 * 1.15 / (w * 0.86)), ...s });
  if (c.awning) { const n = Math.floor((w - 1) / 0.8); for (let i = 0; i < n; i++) b.box(0.8, 0.1, 1.9, i % 2 ? c.awning[0] : c.awning[1], -w / 2 + 0.5 + 0.4 + i * 0.8, 3.05, d / 2 + 1.0, { collide: false }); b.box(w - 1, 0.32, 0.08, c.awning[0], 0, 2.9, d / 2 + 1.95, { collide: false }); for (const sx of [-1, 1]) b.cyl(0.05, 0.05, 3, Mats.plain(0x2a2a2a, 0.5, 0.5), sx * (w / 2 - 0.5), 1.5, d / 2 + 1.9); }
  if (!c.noDoor) new HingedDoor(b, 0, d / 2, 1.5, 2.4, { name: c.name + ' door', mat: Mats.glass() });
  b.interior(-w / 2, -d / 2, w / 2, d / 2, -0.5, H, c.name, c.floorKind || 'tile', { warm: true });
  const n = Math.max(2, Math.round(w / 4)); for (let i = 0; i < n; i++) for (const lz of [-d / 4, d / 4]) b.box(1.6, 0.06, 0.5, Mats.emissive(0xfff6e0, 1.3), -w / 2 + (i + 0.5) * w / n, H - 0.1, lz, { collide: false, cast: false });
  game.lightAnchors.push({ name: c.name, pts: [b.worldV(-w / 4, H - 0.4, 0), b.worldV(w / 4, H - 0.4, 0), b.worldV(0, H - 0.4, -d / 4)], color: c.light || 0xfff1d6, intensity: 14, dist: Math.max(w, d) * 0.9 });
  return b;
}

const rowPal = [0xc8302a, 0x2a62b8, 0xe8c030, 0x3a8a3a, 0xe8e2d0, 0xa8602a, 0x7a3ab8, 0x2a2a2a];
function shelfUnit(b, lx, lz, len, axis, pal = rowPal, rows = 4, seed = 1) {
  const r = mulberry32(seed + Math.floor(lx * 7 + lz * 13)); const wood = Mats.wood(0x6a4a2a);
  if (axis === 'x') b.box(len, 2.1, 0.5, wood, lx, 1.05, lz); else b.box(0.5, 2.1, len, wood, lx, 1.05, lz);
  for (let row = 0; row < rows; row++) {
    const y = 0.42 + row * 0.5; let t = -len / 2 + 0.2;
    while (t < len / 2 - 0.2) { const iw = 0.16 + r() * 0.22, ih = 0.2 + r() * 0.22; const m = Mats.plain(pal[Math.floor(r() * pal.length)], 0.7); t += iw / 2; if (axis === 'x') b.box(iw, ih, 0.3, m, lx + t, y + ih / 2 - 0.05, lz + 0.22, { collide: false }); else b.box(0.3, ih, iw, m, lx + 0.22, y + ih / 2 - 0.05, lz + t, { collide: false }); t += iw / 2 + 0.05; }
  }
}
const counter = (b, lx, lz, len, mat, top, axis = 'x') => { if (axis === 'x') { b.box(len, 1.0, 0.9, mat, lx, 0.5, lz); b.box(len + 0.1, 0.06, 1.0, top, lx, 1.03, lz, { collide: false }); } else { b.box(0.9, 1.0, len, mat, lx, 0.5, lz); b.box(1.0, 0.06, len + 0.1, top, lx, 1.03, lz, { collide: false }); } };
const stool = (b, lx, lz, col = 0xb8241a) => { b.cyl(0.04, 0.04, 0.62, Mats.metal(0x8a8a8a), lx, 0.31, lz); b.cyl(0.22, 0.22, 0.1, Mats.plain(col, 0.5), lx, 0.66, lz); };
const till = (b, lx, lz) => { b.box(0.45, 0.3, 0.4, Mats.plain(0x2a2a2a, 0.5), lx, 1.2, lz, { collide: false }); b.box(0.3, 0.2, 0.02, Mats.emissive(0x7affc8, 0.6), lx, 1.3, lz + 0.21, { collide: false, cast: false }); };

// ------------------------------------------------------------------ the shops
function diner(game, parent, S) {
  const b = shell(game, parent, { key: 'diner', name: 'Fireweed Diner', x: -22, z: 312, w: 14, d: 12, ext: Mats.siding(0xc84a3a), facade: Mats.siding(0xe8e2d0), roof: Mats.metal(0x6a2a22), floor: Mats.tiles(), awning: [Mats.plain(0xb8241a, 0.7), Mats.plain(0xe8e4d8, 0.7)], sign: { text: "FIREWEED DINER", bg: '#b8241a', fg: '#ffffff', border: '#ffffff', sub: 'HOME COOKIN · OPEN 6AM–10PM', subColor: '#ffe9a0', glow: true }, light: 0xffe6c0 });
  const top = Mats.plain(0xf0ece0, 0.3);
  counter(b, 0, -2.4, 7, Mats.plain(0x2a6a6a, 0.5), top);
  for (let i = 0; i < 6; i++) stool(b, -2.5 + i, -1.3);
  till(b, 2.4, -2.4);
  b.box(2.2, 1.1, 0.7, Mats.glass(), -2.2, 1.65, -2.4, { collide: false }); // pie case
  for (let i = 0; i < 4; i++) b.cyl(0.2, 0.2, 0.08, Mats.plain(0xc8883a, 0.8), -2.8 + (i % 2) * 0.6, 1.25 + Math.floor(i / 2) * 0.45, -2.4);
  b.box(7, 0.06, 0.45, Mats.wood(0x6a4a2a), 0, 1.55, -5.6, { collide: false }); b.box(7.2, 2.2, 0.4, Mats.plain(0x3a4a52, 0.6), 0, 1.1, -5.8);
  b.box(1.3, 1.9, 0.9, Mats.emissive(0xffb84a, 0.45), 6.0, 0.95, -4.4); b.box(1.1, 0.4, 0.02, Mats.emissive(0xff4a6a, 1.2), 6.0, 1.6, -3.92, { collide: false, cast: false }); // jukebox
  for (const sx of [-1, 1]) for (const lz of [0.5, 3.5]) {
    const tx = sx * 4.6; b.cyl(0.55, 0.55, 0.06, top, tx, 0.78, lz); b.cyl(0.06, 0.09, 0.78, Mats.metal(0x7a7a7a), tx, 0.39, lz);
    for (const dx of [-0.95, 0.95]) stool(b, tx + dx, lz, 0x2a6a6a);
  }
  b.sign('OPEN', 1.4, 0.55, -4.2, 2.15, 5.85, { w: 256, h: 100, bg: '#101010', fg: '#ff4a3a', border: '#ff4a3a', glow: true }, PI);
  const menu = b.sign("TODAY'S SPECIAL", 2.6, 1.0, 0, 3.0, -5.55, { w: 768, h: 300, bg: '#1d1d1d', fg: '#f4ead0', border: '#c9a24a', sub: 'Pie · Burgers · Breakfast all day', subColor: '#e8d8a8' });
  S.diner = { cook: b.worldV(0, 0, -3.8), yaw: PI, b };
  game.interact?.add(b.mesh(new THREE.BoxGeometry(1.1, 0.35, 0.5), Mats.plain(0xf0ece0, 0.4), 2.6, 1.2, -2.2, { cast: false }), { prompt: () => 'Fireweed Diner: order food [E]', action: () => game.townshops?.openDiner(), range: 3 });
}

function general(game, parent, S) {
  const b = shell(game, parent, { key: 'general', name: "Hazel's General Store", x: 0, z: 312, w: 14, d: 12, ext: Mats.siding(0xd8b860), facade: Mats.siding(0x6a4a2a), roof: Mats.metal(0x5a3a2a), floor: Mats.planks(0x8a6a48), floorKind: 'wood', awning: [Mats.plain(0x2a6a3a, 0.7), Mats.plain(0xe8e4d0, 0.7)], sign: { text: "HAZEL'S GENERAL STORE", bg: '#2a3a2a', fg: '#f4ead0', border: '#c9a24a', sub: 'groceries · hardware · everything else', subColor: '#e8d8a8', glow: false }, light: 0xffe9c8 });
  const top = Mats.wood(0x8a6a3a);
  counter(b, -2.2, -2.8, 6, Mats.wood(0x5a3a22), top); till(b, 0.0, -2.8);
  shelfUnit(b, 0, -5.5, 13, 'x', rowPal, 4, 3);
  shelfUnit(b, -6.6, -0.3, 8, 'z', rowPal, 4, 5); shelfUnit(b, 6.6, 0, 9, 'z', [0x3a8a3a, 0xe8c030, 0xc8302a, 0xe8e2d0, 0x2a62b8], 4, 7);
  shelfUnit(b, -3, 2.0, 4, 'z', [0xe8c030, 0xe8e2d0, 0xa8602a, 0xc8302a], 3, 11); shelfUnit(b, 3, 2.0, 4, 'z', [0x7a3ab8, 0xe8e2d0, 0x3a8a3a, 0x2a62b8], 3, 13);
  b.box(1.0, 1.9, 0.7, Mats.emissive(0xd8e8f0, 0.5), 5.8, 0.95, 5.5); b.box(0.8, 1.6, 0.05, Mats.glass(), 5.8, 0.95, 5.12, { collide: false });
  for (const [x, z] of [[-6, 5.4], [-4.9, 5.5]]) { b.cyl(0.35, 0.35, 0.9, Mats.wood(0x6a4a2a), x, 0.45, z, { seg: 12, collide: true }); } // pickle barrels
  for (let i = 0; i < 5; i++) b.box(0.6, 0.35, 0.5, Mats.plain(0xc8b05a, 1), 3.6 + (i % 2) * 0.65, 0.18 + Math.floor(i / 2) * 0.36, 5.4, { collide: true }); // crates
  S.general = { keeper: b.worldV(-2.2, 0, -4.1), yaw: PI, b };
  game.interact?.add(b.mesh(new THREE.BoxGeometry(1.1, 0.35, 0.5), Mats.plain(0x3a2a1a, 0.4), -0.8, 1.2, -2.8, { cast: false }), { prompt: () => "Hazel's General Store: shop [E]", action: () => game.townshops?.openGeneral(), range: 3 });
  // porch: barrels, a bench and a stack of firewood
  for (const x of [-6.4, -5.7]) b.cyl(0.32, 0.32, 0.85, Mats.wood(0x5a3a22), x, 0.43, 7.4, { seg: 12, collide: true });
  b.box(2.2, 0.08, 0.5, Mats.wood(0x7a5a3a), 5.2, 0.5, 6.9); b.box(0.08, 0.5, 0.45, Mats.wood(0x5a3a22), 4.3, 0.25, 6.9, { collide: false }); b.box(0.08, 0.5, 0.45, Mats.wood(0x5a3a22), 6.1, 0.25, 6.9, { collide: false });
}

function clinic(game, parent, S) {
  const b = shell(game, parent, { key: 'clinic', name: 'Fireweed Health Clinic', x: 22, z: 312, w: 12, d: 12, ext: Mats.siding(0xe4e8ea), facade: Mats.siding(0x2a8a8a), roof: Mats.metal(0x8a8e92), floor: Mats.tiles(), sign: { text: 'HEALTH CLINIC', bg: '#2a8a8a', fg: '#ffffff', border: '#ffffff', sub: 'WALK-INS WELCOME · PHARMACY', subColor: '#e8f8f8', glow: true }, light: 0xe8f4ff });
  b.box(0.3, 0.9, 0.1, Mats.emissive(0xc8302a, 0.9), -5.65, 4.75, 6.4, { collide: false }); b.box(0.9, 0.3, 0.1, Mats.emissive(0xc8302a, 0.9), -5.65, 4.75, 6.4, { collide: false }); // red cross
  counter(b, 0, -2.0, 5.5, Mats.plain(0xdfe4e6, 0.4), Mats.plain(0x2a8a8a, 0.3)); till(b, 1.6, -2.0);
  shelfUnit(b, 0, -5.5, 8, 'x', [0xe8e8e8, 0x2a8a8a, 0xc8302a, 0xe8c030, 0xe8e8e8], 4, 21); // pharmacy wall
  b.box(3.8, 2.4, 0.04, Mats.glass(), -3.8, 1.2, -5.0, { collide: false });
  for (let i = 0; i < 4; i++) { b.box(0.55, 0.5, 0.55, Mats.plain(0x3a5a7a, 0.7), -4.6 + i * 0.7, 0.25, 4.7); } // waiting chairs
  b.box(0.6, 0.7, 0.4, Mats.wood(0x7a5a3a), -3.2, 0.35, 5.5); // magazines
  for (const lz of [1.5, -2.6]) { b.box(1.0, 0.55, 2.0, Mats.plain(0xf0f0f0, 0.7), 4.4, 0.3, lz); b.box(1.0, 0.2, 0.5, Mats.plain(0xe0e8f0, 0.7), 4.4, 0.65, lz - 0.7, { collide: false }); b.box(0.04, 1.8, 2.0, Mats.plain(0x6aa8b8, 0.8), 3.4, 1.7, lz, { collide: false }); }
  b.box(0.7, 1.9, 0.6, Mats.plain(0xdfe4e6, 0.4), 5.4, 0.95, 4.8); b.box(0.5, 0.9, 0.02, Mats.glass(), 5.4, 1.3, 4.49, { collide: false });
  S.clinic = { keeper: b.worldV(0, 0, -3.4), yaw: PI, b };
  game.interact?.add(b.mesh(new THREE.BoxGeometry(1.1, 0.35, 0.5), Mats.plain(0xdfe4e6, 0.4), 0.9, 1.2, -1.8, { cast: false }), { prompt: () => 'Health Clinic: treatment & pharmacy [E]', action: () => game.townshops?.openClinic(), range: 3 });
}

function bank(game, parent, S) {
  const b = shell(game, parent, { key: 'bank', name: 'Fireweed Credit Union', x: 42, z: 312, w: 12, d: 12, ext: Mats.siding(0xb8aa94), facade: Mats.plain(0x3a4a5a, 0.6), roof: Mats.metal(0x4a4e52), floor: Mats.plain(0xcfc9bc, 0.3), sign: { text: 'FIREWEED CREDIT UNION', bg: '#1e3a5a', fg: '#f4e8c0', border: '#c9a24a', sub: 'SAVINGS · LOANS · YOUR NEIGHBOURS', subColor: '#e8d8a8', glow: false }, light: 0xfff6e6, noDoor: false });
  for (const sx of [-1, 1]) b.cyl(0.22, 0.26, 3.2, Mats.plain(0xe4dccb, 0.5), sx * 3.2, 1.6, 6.5, { collide: true, seg: 16 }); b.box(8.4, 0.25, 1.5, Mats.plain(0xd4ccbb, 0.5), 0, 3.3, 6.55, { collide: false });
  counter(b, 0, -2.4, 8, Mats.wood(0x3a2a1a), Mats.plain(0x2a2a2a, 0.3)); b.box(8, 0.9, 0.05, Mats.glass(), 0, 1.5, -2.0, { collide: false });
  till(b, -2.4, -2.5); till(b, 2.4, -2.5);
  b.cyl(1.2, 1.2, 0.4, Mats.metal(0x6a7078), 3.2, 1.3, -5.7, { rx: PI / 2, seg: 24, collide: true }); b.cyl(0.55, 0.55, 0.15, Mats.metal(0x9aa0a6), 3.2, 1.3, -5.45, { rx: PI / 2, seg: 20, collide: false }); // vault door
  b.box(3.4, 2.7, 0.3, Mats.plain(0x3a3e44, 0.5), 3.2, 1.35, -5.85); b.sign('VAULT', 1.2, 0.35, 3.2, 2.85, -5.68, { w: 256, h: 80, bg: '#1a1a1a', fg: '#c9a24a', border: null });
  for (let i = 0; i < 4; i++) { b.cyl(0.05, 0.05, 1.0, Mats.metal(0xc9a24a), -4.6 + i * 1.6, 0.5, 2.6, { collide: false }); if (i) b.box(1.6, 0.04, 0.04, Mats.plain(0x8a1a1a, 0.6), -4.6 + (i - 0.5) * 1.6, 0.9, 2.6, { collide: false }); }
  b.cyl(0.3, 0.2, 0.5, Mats.plain(0x8a4a2a, 0.8), -5.2, 0.25, -5.0, { collide: false }); b.mesh(new THREE.SphereGeometry(0.5, 10, 8), Mats.plain(0x2a6a2a, 0.9), -5.2, 1.0, -5.0, { cast: false });
  for (const [x, z] of [[-4.6, 4.8], [-3.6, 4.8]]) b.box(0.5, 0.5, 0.5, Mats.plain(0x3a4a5a, 0.7), x, 0.25, z, { collide: true });
  b.box(0.7, 1.2, 0.5, Mats.plain(0x2a2a2a, 0.4), -5.5, 0.6, 0.5); b.box(0.45, 0.35, 0.03, Mats.emissive(0x7affc8, 0.7), -5.5, 1.05, 0.76, { collide: false, cast: false }); // ATM
  S.bank = { keeper: b.worldV(0, 0, -3.7), yaw: PI, b };
  game.interact?.add(b.mesh(new THREE.BoxGeometry(1.1, 0.3, 0.5), Mats.plain(0x2a2a2a, 0.4), 0.4, 1.2, -2.3, { cast: false }), { prompt: () => 'Credit Union: savings & loans [E]', action: () => game.townshops?.openBank(), range: 3 });
  const atm = b.mesh(new THREE.BoxGeometry(0.5, 0.25, 0.1), Mats.emissive(0x7affc8, 0.4), -5.5, 1.35, 0.78, { cast: false });
  game.interact?.add(atm, { prompt: () => 'ATM: savings account [E]', action: () => game.townshops?.openBank(true), range: 2.4 });
}

function pawn(game, parent, S) {
  const b = shell(game, parent, { key: 'pawn', name: "Sal's Pawn & Loan", x: 62, z: 312, w: 12, d: 12, ext: Mats.siding(0x5a4232), facade: Mats.plain(0x1e1a16, 0.6), roof: Mats.metal(0x3a3a3a), floor: Mats.planks(0x6a5038), floorKind: 'wood', awning: [Mats.plain(0xe8c030, 0.7), Mats.plain(0x2a2a2a, 0.7)], sign: { text: "SAL'S PAWN & LOAN", bg: '#1e1a16', fg: '#ffd24a', border: '#ffd24a', sub: 'WE BUY · WE SELL · CASH FOR GEAR', subColor: '#ffffff', glow: true }, light: 0xffe0a8 });
  counter(b, -0.5, -2.2, 6.5, Mats.plain(0x3a2a1a, 0.5), Mats.glass()); b.box(6.5, 0.9, 0.9, Mats.plain(0x5a4a32, 0.5, 0.2), -0.5, 0.5, -2.2, { collide: false, cast: false }); till(b, -3.0, -2.5);
  shelfUnit(b, 0, -5.5, 11, 'x', [0x2a2a2a, 0x6a4a2a, 0xa8602a, 0x3a5a7a, 0xc8b05a, 0x8a8a84], 4, 31);
  shelfUnit(b, -5.6, -0.5, 7, 'z', [0x2a2a2a, 0x8a8a84, 0xc8302a, 0xc8b05a], 4, 33);
  for (let i = 0; i < 5; i++) { // guitars on the wall
    const gx = 5.7, gz = -4 + i * 1.7; const col = [0xa8602a, 0xc8302a, 0x2a2a2a, 0xe8c030, 0x3a5a7a][i]; b.box(0.08, 0.7, 0.5, Mats.plain(col, 0.4), gx, 1.9, gz, { collide: false }); b.box(0.06, 0.9, 0.12, Mats.wood(0x3a2a1a), gx, 2.7, gz, { collide: false });
  }
  for (let i = 0; i < 3; i++) b.box(0.9, 0.65, 0.5, Mats.plain(0x2a2a2a, 0.4, 0.5), 5.2, 0.33 + i * 0.66, 3.6 + (i === 0 ? 0 : 0), { collide: i === 0 }); // tool chests
  b.box(1.2, 0.9, 0.6, Mats.plain(0x222222, 0.4), 3.0, 0.45, 5.4); b.box(1.0, 0.7, 0.04, Mats.emissive(0x6aa8ff, 0.5), 3.0, 0.5, 5.11, { collide: false, cast: false }); // old TV
  b.sign('PAWN', 1.6, 0.6, 3.4, 3.0, -5.7, { w: 384, h: 140, bg: '#101010', fg: '#ffd24a', border: '#ffd24a', glow: true });
  S.pawn = { keeper: b.worldV(-0.5, 0, -3.5), yaw: PI, b };
  game.interact?.add(b.mesh(new THREE.BoxGeometry(1.1, 0.3, 0.5), Mats.plain(0x2a2a2a, 0.4), 1.6, 1.15, -2.2, { cast: false }), { prompt: () => "Sal's Pawn & Loan: buy & sell [E]", action: () => game.townshops?.openPawn(), range: 3 });
}

// ------------------------------------------------------------------ Dirt Ridge Moto (Cobus)
function cobusShop(game, parent, S) {
  const w = 22, d = 16, H = 4.8; const ops = [{ c: 5, w: 6, y0: 0.3, y1: 3.8, glass: true }, { c: 11, w: 3.4, y0: 0, y1: 3 }, { c: 17, w: 6, y0: 0.3, y1: 3.8, glass: true }];
  const b = shell(game, parent, { key: 'cobus', name: 'Dirt Ridge Moto', x: 146, z: 322, w, d, H, ops, noDoor: true, ext: Mats.metal(0x2a2e32), facade: Mats.metal(0x1c1f22), roof: Mats.metal(0x3a3f44), floor: Mats.showroom(), sign: { text: 'DIRT RIDGE MOTO', bg: '#15181b', fg: '#ff8a2a', border: '#ff8a2a', sub: 'MX · ENDURO · TRAIL · ADVENTURE', subColor: '#ffffff', glow: true }, light: 0xffffff });
  const door = new SlidingDoor(b, 0, d / 2, 3.4, 3); (game.slidingDoors ||= []).push(door); door.onOpen = () => { if (game.player && Math.hypot(game.player.pos.x - door.pos.x, game.player.pos.z - door.pos.z) < 4) game.audio?.chime(door.pos, 1.3); };
  b.box(w + 0.6, 0.5, 0.35, Mats.plain(0xff8a2a, 0.4), 0, H - 0.5, d / 2 + 0.12, { collide: false }); // orange stripe
  b.box(w, 0.05, 0.4, Mats.emissive(0xff8a2a, 1.4), 0, 3.95, d / 2 + 0.05, { collide: false, cast: false });
  // display bikes stand on little black rubber mats
  const spots = [[-6.5, 0.5], [-2.2, 1.6], [2.2, 0.4], [6.5, 1.4], [-4.4, -3.2], [4.4, -3.2], [0, -3.8], [-9.0, -2.4], [-9.2, 3.2], [9.2, 3.6]];
  const kinds = ['bike_mini', 'bike_trail', 'bike_mx250', 'bike_enduro', 'bike_mx450', 'bike_adv', 'bike_supermoto', 'bike_trials', 'bike_pit', 'bike_factory', 'bike_freeride', 'atv_race', 'atv_youth'];
  const yaws = [PI - 0.6, PI + 0.5, PI - 0.4, PI + 0.6, PI + 0.25, PI - 0.3, PI, PI - 0.7, PI - 0.5, PI + 0.5];
  for (const [x, z] of spots) { b.cyl(1.35, 1.35, 0.06, Mats.plain(0x1a1a1a, 0.9), x, 0.03, z, { seg: 24, collide: false, cast: false }); b.cyl(1.4, 1.4, 0.03, Mats.emissive(0xff8a2a, 0.6), x, 0.015, z, { seg: 24, collide: false, cast: false }); }
  // back wall: helmets, jerseys, tires
  b.box(w - 1, 0.08, 0.5, Mats.plain(0x2a2a2a, 0.5), 0, 1.0, -d / 2 + 0.4, { collide: false }); b.box(w - 1, 0.08, 0.5, Mats.plain(0x2a2a2a, 0.5), 0, 1.9, -d / 2 + 0.4, { collide: false });
  for (let i = 0; i < 16; i++) { const h = b.mesh(new THREE.SphereGeometry(0.17, 12, 10), Mats.plain([0xff8a2a, 0x1a1a1a, 0xe8e8e8, 0x2a62b8, 0xc8302a, 0x3a8a3a][i % 6], 0.25, 0.1), -9 + i * 1.15, 1.2 + (i % 2) * 0.9, -d / 2 + 0.45); h.scale.set(1, 1.05, 1.2); }
  for (let i = 0; i < 6; i++) b.cyl(0.42, 0.42, 0.22, Mats.plain(0x181818, 0.95), -9.6 + (i % 3) * 0.55, 0.12 + Math.floor(i / 3) * 0.24 + 0.0, -d / 2 + 0.9, { rx: 0, seg: 16, collide: false });
  for (let i = 0; i < 5; i++) b.box(0.9, 1.1, 0.05, Mats.plain([0xff8a2a, 0x2a62b8, 0x1a1a1a, 0xc8302a, 0xe8e8e8][i], 0.7), -8 + i * 1.3, 2.9, -d / 2 + 0.2, { collide: false }); // jerseys
  b.sign('RACE-READY GEAR', 4, 0.6, -6, 4.2, -d / 2 + 0.2, { w: 768, h: 110, bg: '#15181b', fg: '#ff8a2a', border: '#ff8a2a' });
  b.plane(2.2, 3.0, new THREE.MeshStandardMaterial({ color: 0xff8a2a, roughness: 0.7 }), 7.5, 3.1, -d / 2 + 0.15); b.sign('GET DIRTY', 2.0, 0.5, 7.5, 3.1, -d / 2 + 0.2, { w: 384, h: 100, bg: '#ff8a2a', fg: '#101010', border: null });
  // counter and Cobus
  counter(b, 7.5, -4.2, 4.5, Mats.plain(0x1c1f22, 0.4), Mats.plain(0xff8a2a, 0.3)); till(b, 6.4, -4.2);
  b.box(0.9, 0.5, 0.5, Mats.plain(0x2a2a2a, 0.5), 8.5, 1.25, -4.2, { collide: false });
  b.box(1.3, 0.04, 0.6, Mats.plain(0xff8a2a, 0.5), 4.5, 0.72, -6.5, { collide: false });
  // workbench in the corner
  b.box(3.5, 0.9, 0.9, Mats.wood(0x6a4a2a), -7.5, 0.45, -6.8); b.box(1.4, 0.7, 0.7, Mats.plain(0xc8302a, 0.4, 0.4), -9.5, 0.35, -6.5);
  for (let i = 0; i < 4; i++) b.cyl(0.2, 0.2, 0.55, Mats.plain(i % 2 ? 0x2a62b8 : 0xc8302a, 0.5), -10 + i * 0.5, 0.28, -7.4, { collide: false });
  // ceiling light bars
  for (const lx of [-8, -3, 3, 8]) b.box(1.6, 0.06, 0.4, Mats.emissive(0xffffff, 1.5), lx, H - 0.1, 0, { collide: false, cast: false });
  game.lightAnchors.push({ name: 'cobus', pts: [b.worldV(-6, 4.3, 0), b.worldV(6, 4.3, 0), b.worldV(0, 4.3, -5)], color: 0xffffff, intensity: 16, dist: 20 });
  // front lot: sign pole, painted ramp and a few cones
  b.cyl(0.14, 0.18, 8, Mats.plain(0x444444, 0.5, 0.5), 15, 4, d / 2 + 6, { collide: true }); b.sign('DIRT RIDGE', 3.6, 1.8, 15, 8.4, d / 2 + 6.25, { w: 512, h: 256, bg: '#15181b', fg: '#ff8a2a', border: '#ff8a2a', sub: 'MOTO', subColor: '#ffffff', glow: true });
  for (let i = 0; i < 4; i++) b.mesh(new THREE.ConeGeometry(0.22, 0.55, 8), Mats.plain(0xff6a1a, 0.6), -6 + i * 2.4, 0.28, d / 2 + 8, { cast: false });
  // outdoor display deck out front: a raised platform with the big-air bike and the quads
  b.box(11.2, 0.04, 3.6, Mats.plain(0xff8a2a, 0.5), -12, 0.02, d / 2 + 7.4, { collide: false, cast: false }); b.box(11, 0.06, 3.4, Mats.plain(0x1a1a1a, 0.9), -12, 0.05, d / 2 + 7.4, { collide: false, cast: false });
  b.sign('ON DISPLAY', 3, 0.7, -12, 2.4, d / 2 + 9.2, { w: 512, h: 120, bg: '#15181b', fg: '#ff8a2a', border: '#ff8a2a', glow: true });
  (game.extraDisplay ||= []).push(...[['bike_freeride', -15.2, 0.5], ['atv_race', -12, -0.4], ['atv_youth', -9.2, 0.5], ['bike_mx450', -13.6, -0.9], ['bike_dirt', -10.6, -1.0]].map(([kind, x, z], i) => ({ kind, pos: b.worldV(x, 0.07, d / 2 + 7.4 + z), yaw: PI - 0.5 + i * 0.45 })));
  const bikes = spots.map(([x, z]) => b.worldV(x, 0, z));
  game.cobusSite = { kinds, bikes, bikeYaw: yaws, pickup: b.worldV(5, 0, d / 2 + 4.5), pickupYaw: PI, returnSpot: b.worldV(0, 0, d / 2 + 4), cobus: true, door };
  S.cobus = { keeper: b.worldV(7.5, 0, -5.4), yaw: PI, b };
  game.interact?.add(b.mesh(new THREE.BoxGeometry(1.0, 0.3, 0.5), Mats.plain(0xff8a2a, 0.4), 8.6, 1.15, -4.2, { cast: false }), { prompt: () => 'Cobus: Dirt Ridge Moto [E]', action: () => game.townshops?.openCobus(), range: 3 });
}

// ------------------------------------------------------------------ Lucky Caribou Casino
function plinkoTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 576; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 576); g.addColorStop(0, '#1a2a4a'); g.addColorStop(1, '#0a101a'); x.fillStyle = g; x.fillRect(0, 0, 512, 576);
  x.fillStyle = '#ffd24a'; x.font = '800 54px Impact, sans-serif'; x.textAlign = 'center'; x.fillText('PLINKO', 256, 58);
  x.fillStyle = '#9fb8d8'; for (let k = 1; k <= 10; k++) for (let j = 0; j < k; j++) { x.beginPath(); x.arc(256 + (j - (k - 1) / 2) * 38, 80 + k * 38, 5, 0, 7); x.fill(); }
  const cols = ['#e8302a', '#e8772e', '#d8b830', '#4a9a4a', '#3a5a8a', '#3a5a8a', '#3a5a8a', '#4a9a4a', '#d8b830', '#e8772e', '#e8302a'];
  for (let b = 0; b < 11; b++) { x.fillStyle = cols[b]; x.fillRect(256 + (b - 5) * 38 - 17, 520, 34, 36); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function casino(game, parent, S) {
  const w = 34, d = 22, H = 6.2;
  const b = shell(game, parent, { key: 'casino', name: 'Lucky Caribou Casino', x: 100, z: 318, w, d, H, ops: [{ c: w / 2, w: 3.6, y0: 0, y1: 3.2 }], noDoor: true, ext: Mats.plain(0x241418, 0.6), facade: Mats.plain(0x2a1018, 0.5), roof: Mats.metal(0x2a2a2e), floor: Mats.plain(0x5a1626, 1.0), floorKind: 'wood', sign: { text: 'LUCKY CARIBOU', bg: '#1a0a10', fg: '#ffd24a', border: '#ffd24a', sub: 'CASINO · OPEN 24 HOURS', subColor: '#ff8aa8', glow: true }, light: 0xffd8a8 });
  const door = new SlidingDoor(b, 0, d / 2, 3.6, 3.2); (game.slidingDoors ||= []).push(door); door.onOpen = () => { if (game.player && Math.hypot(game.player.pos.x - door.pos.x, game.player.pos.z - door.pos.z) < 5) game.audio?.chime(door.pos, 1.2); };
  const gold = Mats.plain(0xc9a24a, 0.3, 0.7), neonR = Mats.emissive(0xff2a6a, 1.6), neonB = Mats.emissive(0x2ac8ff, 1.5);
  // exterior: columns, canopy, marquee bulbs, neon trim, red carpet
  for (const sx of [-1, 1]) b.cyl(0.25, 0.25, 3.6, gold, sx * 3, 1.8, d / 2 + 3.2, { collide: true, seg: 14 });
  b.box(7.2, 0.35, 3.6, Mats.plain(0x3a1020, 0.5), 0, 3.75, d / 2 + 1.7, { collide: false }); b.box(7.2, 0.1, 0.1, neonR, 0, 3.55, d / 2 + 3.5, { collide: false, cast: false });
  b.box(3.4, 0.04, 7, Mats.plain(0xb8142a, 1), 0, -0.1, d / 2 + 3.5, { collide: false, cast: false });
  for (let i = 0; i < 24; i++) { const x = -w * 0.43 + i * (w * 0.86 / 23); b.box(0.2, 0.2, 0.12, Mats.emissive(i % 2 ? 0xffe9a0 : 0xff7a3a, 1.8), x, H + 1.78, d / 2 + 0.4, { collide: false, cast: false }); b.box(0.2, 0.2, 0.12, Mats.emissive(i % 2 ? 0xff7a3a : 0xffe9a0, 1.8), x, H + 0.12, d / 2 + 0.4, { collide: false, cast: false }); }
  for (const sx of [-1, 1]) { b.box(0.14, H - 1, 0.14, neonB, sx * (w / 2 - 0.1), H / 2, d / 2 + 0.1, { collide: false, cast: false }); b.box(0.14, H - 1, 0.14, neonR, sx * (w / 2 - 0.6), H / 2, d / 2 + 0.1, { collide: false, cast: false }); }
  b.sign('DEAL IN · SPIN · WIN', 8, 0.7, -9.5, 4.2, d / 2 + 0.1, { w: 1024, h: 90, bg: '#1a0a10', fg: '#2ac8ff', border: '#2ac8ff', glow: true }); b.sign('BLACKJACK · POKER · SLOTS · PLINKO · ROULETTE', 12, 0.7, 9.5, 4.2, d / 2 + 0.1, { w: 1536, h: 90, bg: '#1a0a10', fg: '#ff8aa8', border: '#ff2a6a', glow: true });
  // interior neon ceiling coves + chandeliers
  b.box(w - 1, 0.12, 0.14, neonR, 0, H - 0.3, -d / 2 + 0.3, { collide: false, cast: false }); b.box(w - 1, 0.12, 0.14, neonB, 0, H - 0.3, d / 2 - 0.3, { collide: false, cast: false });
  for (const [x, z] of [[-9, 1], [0, 1], [9, 2.5], [-9, -6], [4, -6]]) { b.cyl(0.02, 0.02, 1.2, gold, x, H - 0.6, z, { collide: false }); b.cyl(0.8, 0.55, 0.3, gold, x, H - 1.3, z, { seg: 14, collide: false }); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; b.mesh(new THREE.SphereGeometry(0.1, 8, 6), Mats.emissive(0xffe6a8, 2.0), x + Math.cos(a) * 0.75, H - 1.25, z + Math.sin(a) * 0.75, { cast: false }); } game.lightAnchors.push({ name: 'chandelier', pts: [b.worldV(x, H - 1.5, z)], color: 0xffd8a0, intensity: 18, dist: 14 }); }
  // back wall: slot machines
  const interactSlot = (m) => game.interact?.add(m, { prompt: () => 'Lucky Caribou Slots: play [E]', action: () => game.casino?.open('slots'), range: 2.2 });
  for (let i = 0; i < 8; i++) {
    const x = -15.2 + i * 1.7; const cab = [0xc8302a, 0x2a62b8, 0x7a3ab8, 0x3a8a3a][i % 4];
    b.box(0.95, 1.95, 0.85, Mats.plain(cab, 0.4, 0.3), x, 0.98, -d / 2 + 0.7);
    b.box(0.95, 0.25, 0.8, Mats.emissive(0xffd24a, 1.4), x, 2.05, -d / 2 + 0.7, { collide: false, cast: false });
    const scr = b.mesh(new THREE.BoxGeometry(0.72, 0.55, 0.06), Mats.emissive([0x7affc8, 0xff9a3a, 0x7ab8ff, 0xff7aa8][i % 4], 0.9), x, 1.45, -d / 2 + 1.14, { cast: false }); interactSlot(scr);
    b.box(0.8, 0.12, 0.35, Mats.plain(0x1a1a1a, 0.4), x, 1.0, -d / 2 + 1.25, { collide: false }); b.cyl(0.08, 0.08, 0.1, Mats.emissive(0xff2a2a, 1.2), x, 1.08, -d / 2 + 1.3, { collide: false, cast: false });
    stool(b, x, -d / 2 + 2.0, 0x7a1a2a);
  }
  b.sign('SLOTS', 3, 0.7, -9.5, 3.7, -d / 2 + 0.2, { w: 512, h: 120, bg: '#1a0a10', fg: '#ffd24a', border: '#ffd24a', glow: true });
  // plinko board
  const pt = plinkoTexture(); const pm = [Mats.plain(0x2a2a2a), Mats.plain(0x2a2a2a), Mats.plain(0x2a2a2a), Mats.plain(0x2a2a2a), new THREE.MeshStandardMaterial({ map: pt, emissive: 0xffffff, emissiveMap: pt, emissiveIntensity: 0.55 }), Mats.plain(0x2a2a2a)];
  b.box(3.4, 3.8, 0.35, Mats.plain(0x2a2a2a, 0.5), 11.2, 1.9, -d / 2 + 0.3, { collide: true });
  const plk = b.mesh(new THREE.BoxGeometry(3.2, 3.6, 0.1), pm, 11.2, 2.0, -d / 2 + 0.52, { cast: false }); game.interact?.add(plk, { prompt: () => 'Plinko: drop a ball [E]', action: () => game.casino?.open('plinko'), range: 2.8 });
  // roulette table + wheel
  const felt = Mats.plain(0x14653a, 1), wood = Mats.wood(0x4a2a14);
  const table = (x, z, lw, ld) => { b.box(lw + 0.3, 0.95, ld + 0.3, wood, x, 0.475, z); return b.mesh(new THREE.BoxGeometry(lw, 0.06, ld), felt, x, 0.98, z, { cast: false }); };
  const rt = table(-9, 2.5, 5.4, 2.2); b.cyl(0.55, 0.62, 0.14, Mats.plain(0x2a1a10, 0.4), -11.1, 1.1, 2.5, { seg: 24 }); b.cyl(0.3, 0.3, 0.12, Mats.plain(0xc9a24a, 0.3, 0.7), -11.1, 1.2, 2.5, { seg: 18, collide: false });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) b.box(0.4, 0.02, 0.32, Mats.plain((i + j) % 2 ? 0xa8201a : 0x1a1a1a, 0.7), -8.2 + j * 0.45, 1.02, 2.0 + i * 0.4, { collide: false, cast: false });
  game.interact?.add(rt, { prompt: () => 'Roulette table [E]', action: () => game.casino?.open('roulette'), range: 3 });
  // blackjack tables
  const bj1 = table(-1.2, 2.5, 4.0, 1.7), bj2 = table(4.6, 2.5, 4.0, 1.7);
  for (const bx of [-1.2, 4.6]) { for (let i = 0; i < 4; i++) { b.cyl(0.2, 0.2, 0.04, Mats.plain(0xe8e4d0, 0.5), bx - 1.2 + i * 0.8, 1.03, 3.0, { collide: false, cast: false }); stool(b, bx - 1.2 + i * 0.8, 4.4, 0x7a1a2a); } b.box(3.0, 0.02, 0.4, Mats.plain(0xc9a24a, 0.4), bx, 1.015, 2.0, { collide: false, cast: false }); }
  game.interact?.add(bj1, { prompt: () => 'Blackjack table [E]', action: () => game.casino?.open('blackjack'), range: 3 }); game.interact?.add(bj2, { prompt: () => 'Blackjack table [E]', action: () => game.casino?.open('blackjack'), range: 3 });
  // poker table (round)
  const pk = b.mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.06, 28), felt, 12, 0.98, 3.2, { cast: false }); pk.scale.set(1.2, 1, 1); b.cyl(1.55, 1.2, 0.92, wood, 12, 0.46, 3.2, { seg: 20, collide: true }); b.cyl(0.8, 0.8, 0.02, Mats.plain(0x0f4e2c, 1), 12, 1.015, 3.2, { collide: false, cast: false });
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + 0.5; if (Math.sin(a) < -0.7) continue; stool(b, 12 + Math.cos(a) * 3.0, 3.2 + Math.sin(a) * 2.5, 0x2a2a2a); }
  game.interact?.add(pk, { prompt: () => "Texas Hold'em table [E]", action: () => game.casino?.open('poker'), range: 3.2 });
  b.sign("HOLD'EM", 2, 0.5, 12, 3.4, 5.4, { w: 384, h: 100, bg: '#1a0a10', fg: '#ff8aa8', border: '#ff2a6a', glow: true });
  // cashier cage, right wall
  b.box(0.5, 2.6, 6.2, Mats.plain(0x2a1018, 0.6), w / 2 - 1.4, 1.3, -3.0); b.box(0.06, 0.9, 6.2, Mats.glass(), w / 2 - 1.7, 1.9, -3.0, { collide: false }); counter(b, w / 2 - 2.2, -3.0, 6.2, Mats.plain(0x3a1020, 0.5), gold, 'z'); till(b, w / 2 - 2.2, -2.0);
  b.sign('CASHIER · CASINO FLOOR', 3.6, 0.6, w / 2 - 1.1, 3.4, -3.0, { w: 768, h: 120, bg: '#1a0a10', fg: '#ffd24a', border: '#ffd24a', glow: true }, -PI / 2);
  game.interact?.add(b.mesh(new THREE.BoxGeometry(0.5, 0.3, 1.0), Mats.plain(0xc9a24a, 0.4), w / 2 - 2.2, 1.2, -1.6, { cast: false }), { prompt: () => 'Casino cashier: the casino floor [E]', action: () => game.casino?.lobby(), range: 3 });
  // lobby decor: potted palms, a bar
  for (const [x, z] of [[-15.5, 8.5], [15.5, 8.5], [-15.5, -1.5]]) { b.cyl(0.4, 0.3, 0.6, Mats.plain(0x6a3a2a, 0.8), x, 0.3, z, { collide: true }); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; b.box(0.08, 1.4, 0.4, Mats.plain(0x2a6a2a, 0.9), x + Math.cos(a) * 0.3, 1.4, z + Math.sin(a) * 0.3, { collide: false, ry: a }); } }
  counter(b, -11.5, 8.5, 6, Mats.plain(0x3a1020, 0.5), Mats.plain(0x1a1a1a, 0.2)); for (let i = 0; i < 5; i++) stool(b, -13.3 + i * 1.0, 7.4, 0x7a1a2a);
  for (let i = 0; i < 4; i++) b.cyl(0.07, 0.07, 0.3, Mats.plain([0x2a8a3a, 0xc8302a, 0xe8c030, 0x2a62b8][i], 0.2), -13.2 + i * 0.7, 1.25, 8.5, { collide: false });
  S.casino = { cashier: b.worldV(w / 2 - 3.5, 0, -3.0), cashierYaw: faceLocal(-1, 0), rosa: b.worldV(-1.2, 0, 0.9), marco: b.worldV(-9, 0, 0.9), vera: b.worldV(12, 0, 0.3), vera2: b.worldV(-11.5, 0, 9.6), b };
  S.casinoDoor = door;
}

export function buildTownStores(game, parent) {
  const S = (game.storeSites = {});
  lot(game, parent);
  diner(game, parent, S); general(game, parent, S); clinic(game, parent, S); bank(game, parent, S); pawn(game, parent, S);
  casino(game, parent, S); cobusShop(game, parent, S);
}

// ------------------------------------------------------------------ the people
export function makeStoreNpcs(g) {
  const S = g.storeSites; const open = (fn) => () => fn();
  const mk = (name, look, pos, yaw, opts) => new Shopkeeper(g, name, look, pos, yaw, { greetRange: 5.5, idle: ['wipe', null, 'reach'], ...opts });
  const out = [];
  out.push(mk('Doris', { skin: 0xe8c0a0, shirt: 0xe8e4d8, shirt2: 0xb8241a, pants: 0x3a3a3a, hair: 0xc8c8c0, tag: 'DORIS', wide: 1.08 }, S.diner.cook, S.diner.yaw, { action: open(() => g.townshops.openDiner()), hello: ['Sit anywhere, hon. Coffee?', 'Well look what the moose dragged in. Hungry?', 'Pie is fresh. Don\'t tell Gerald I said so.'], lines: ['The special never changes. Neither do I.', 'You look like you need a burger.', 'Elk hunters tip better than the hockey crowd.'] }));
  out.push(mk('Hazel', { skin: 0xd8a888, shirt: 0x4a6a3a, shirt2: 0x2a3a2a, pants: 0x4a3a2a, hair: 0x8a8a88, glasses: true, tag: 'HAZEL' }, S.general.keeper, S.general.yaw, { action: open(() => g.townshops.openGeneral()), hello: ['Afternoon! Anything I can find for you?', 'If I don\'t have it, you don\'t need it.', 'Welcome to Hazel\'s. Mind the pickle barrel.'], lines: ['Eggs came in this morning. They go fast.', 'Corlanes has the fancy gear. I\'ve got everything else.', 'Forty years behind this counter and I still love it.'] }));
  out.push(mk('Nurse Pam', { skin: 0xe8c0a0, shirt: 0x2a8a8a, pants: 0x2a8a8a, hair: 0x5a3a1a, tag: 'PAM' }, S.clinic.keeper, S.clinic.yaw, { action: open(() => g.townshops.openClinic()), hello: ['Hi there. Are you hurt?', 'Come on in. You look a little worn down.', 'Walk-ins are fine. We see a lot of hunters.'], lines: ['Drink water. I mean it.', 'Hypothermia is no joke up here.', 'You\'d be amazed what people do with a skinning knife.'] }));
  out.push(mk('Marlene', { skin: 0xc89870, shirt: 0xf4f4f0, shirt2: 0x1e3a5a, pants: 0x1e3a5a, hair: 0x2a2a2a, glasses: true, tag: 'MARLENE' }, S.bank.keeper, S.bank.yaw, { action: open(() => g.townshops.openBank()), hello: ['Welcome to the credit union. How can I help?', 'Savings or a loan today?', 'Good to see you. Banking is boring, which is the point.'], lines: ['Four percent on savings. Better than a sock drawer.', 'The vault is mostly paperwork, honestly.', 'We know all our members by name. Even you.'] }));
  out.push(mk('Sal', { skin: 0xc89870, shirt: 0x1e1a16, shirt2: 0x5a4a32, pants: 0x2a2a2a, hair: 0x2a2a2a, stache: 0x2a2a2a, cap: 0x1e1a16, belly: 0.3, tag: 'SAL', wide: 1.12 }, S.pawn.keeper, S.pawn.yaw, { action: open(() => g.townshops.openPawn()), hello: ['What have you got for me?', 'Everything in here has a story. Some are even true.', 'Cash for gear. Fair price. Mostly.'], lines: ['I don\'t haggle. Okay, I haggle a little.', 'That guitar belonged to a roadie. Allegedly.', 'Someone always needs what someone else is done with.'] }));
  const C = S.cobus; out.push(mk('Cobus', { skin: 0xdcae88, shirt: 0xff8a2a, shirt2: 0x1c1f22, pants: 0x1c1f22, boots: 0x2a1e14, hair: 0xc8a060, beard: 0xb89868, cap: 0x15181b, tag: 'COBUS', wide: 1.04, face: 1, eyes: 0x3a7ab8 }, C.keeper, C.yaw, { action: open(() => g.townshops.openCobus()), greetRange: 7, hello: ['Howzit! Come in, come in. Welcome to Dirt Ridge Moto!', 'Ja, boet, you look like a man who needs a dirt bike.', 'Lekker to see you! Go on, sit on one. Nobody ever buys one without sitting on it first.'], lines: ['This one? Two-fifty two-stroke. Wakes up the whole valley, hey.', 'Back home we ride through the bush on these. Here it is the muskeg. Same idea.', 'Take one for a test ride. No stress. I trust you. Mostly.', 'Four-fifty. Crazy fast. Eish, hold on tight.', 'You hunt? Take the Wanderer. Panniers for the meat.'] }));
  const K = S.casino;
  out.push(mk('Lucille', { skin: 0xe8c0a0, shirt: 0xf4f4f0, shirt2: 0x8a1a2a, pants: 0x1a1a1a, hair: 0x2a1a1a, tag: 'LUCILLE' }, K.cashier, K.cashierYaw, { action: open(() => g.casino.lobby()), hello: ['Welcome to the Lucky Caribou! Tables are open.', 'Good luck out there. Play smart.', 'Slots, cards, wheel. Pick your poison.'], lines: ['The house wins in the long run. We all know it.', 'Set a limit before you sit down. That is just good advice.', 'Winners walk. Losers wonder.'] }));
  out.push(mk('Rosa', { skin: 0xc89870, shirt: 0xf4f4f0, shirt2: 0x1a1a1a, pants: 0x1a1a1a, hair: 0x1a1a1a, tag: 'ROSA' }, K.rosa, PI, { action: open(() => g.casino.open('blackjack')), idle: ['wipe', null], hello: ['Blackjack? Have a seat.', 'Place your bets.', 'Feeling lucky?'], lines: ['Dealer stands on seventeen.', 'Never take insurance. Okay, I would say that, I work here.', 'Double on eleven. Trust me.'] }));
  out.push(mk('Marco', { skin: 0xd8a888, shirt: 0xf4f4f0, shirt2: 0x1a1a1a, pants: 0x1a1a1a, hair: 0x2a1a1a, stache: 0x2a1a1a, tag: 'MARCO' }, K.marco, PI, { action: open(() => g.casino.open('roulette')), idle: ['wipe', null], hello: ['Roulette! Red or black?', 'Place your bets. The wheel is ready.', 'Round and round she goes.'], lines: ['One zero, not two. That is the good wheel.', 'Everybody has a lucky number. Mine is not on the table.', 'Rien ne va plus.'] }));
  out.push(mk('Vera', { skin: 0xe8c0a0, shirt: 0xf4f4f0, shirt2: 0x4a1a5a, pants: 0x1a1a1a, hair: 0xb88a4a, tag: 'VERA' }, K.vera, PI, { action: open(() => g.casino.open('poker')), idle: ['wipe', null], hello: ['Hold\'em? Dusty and Maple are waiting on a third.', 'Take a seat at the table.', 'Limit hold\'em. Nice and friendly.'], lines: ['Dusty bluffs less than he thinks.', 'Maple folds more than she should.', 'Position matters. It always does.'] }));
  out.push(mk('Gerald', { skin: 0xcf9f7f, shirt: 0x2a1018, shirt2: 0xc9a24a, pants: 0x1a1a1a, hair: 0x4a4a48, stache: 0x4a4a48, tag: 'GERALD' }, K.vera2, PI, { greetRange: 4, idle: ['wipe', 'wipe', null], hello: ['What can I get you? No, the drinks are not free. Neither is the coffee.', 'Soda, juice, water. Boring, I know.'], lines: ['I just pour. I do not gamble.', 'The coffee machine stopped working in 2019. I have been politely ignoring it.'] }));
  return out;
}
