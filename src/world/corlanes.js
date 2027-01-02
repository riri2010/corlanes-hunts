// CORLANES SPORTING GOODS — fully walkable store with physical merchandise.
import { BUCKLES } from '../data/buckles.js';
import * as THREE from 'three';
import { Builder, Mats, SlidingDoor, HingedDoor, boxGeo } from './buildings.js';
import { makeItemModel, loft, RB } from '../data/itemModels.js';
import { storeFit } from './storefit.js';
import { Tex } from '../core/textures.js';
import { buildHead } from '../entities/animalModels.js';
import { buildTrophyWall } from './trophywall.js';

export function buildMount(kind, scale = 1) { // wall trophy mount (head + antlers on a plaque), faces +z
  const g = new THREE.Group();
  const plaque = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.32 * scale, 0.06, 16), Mats.wood(0x5a3a22)); plaque.rotation.x = Math.PI / 2; g.add(plaque);
  const k = { moose: 'moose', elk: 'elk', bear: 'blackbear', deer: 'whitetail' }[kind] || 'whitetail', m = buildHead(k); m.scale.setScalar(scale * { moose: 0.8, elk: 0.82, blackbear: 1.1, whitetail: 1.15 }[k]); g.add(m);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function buildCorlanes(game, parent) {
  const b = new Builder(game, parent); const T = game.terrain;
  const X = 40, Z = 195, Y = T.townH + 0.28;
  b.trim = 0x1f3f2c; b.begin(X, Y, Z, 0, 'Corlanes Sporting Goods');
  game.storeSpot = b.worldV(0, 0, 23.5); game.storeLook = b.worldV(0, 0, 13); // quick-travel spot in the lot, facing the front door
  const H = 6, ext = Mats.siding(0x5b3a26), inner = Mats.siding(0xb48e60), trim = Mats.paint(0x1f3a2a);
  const place = (id, lx, ly, lz, ry = 0, s = 1) => {
    const m = makeItemModel(id); m.position.set(lx, ly, lz); m.rotation.y = ry; m.scale.setScalar(s); b.group.add(m);
    game.shop?.registerShelfItem(m, id); return m;
  };
  const F = storeFit(b, place), V = { collide: false, cast: false }, oak = Mats.wood(0xa87848), dark = Mats.wood(0x4e321c), iron = Mats.plain(0x26282a, 0.55, 0.2), signC = { bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' };

  // ---------- shell
  b.foundation(-20.3, -14.3, 20.3, 14.3, 3);
  b.floor(-20, -14, 20, 14, 0, Mats.planks(0xa47a4e));
  b.wall(-20, 14, 20, 14, H, ext, [{ c: 20, w: 3.4, y0: 0, y1: 2.8 }, { c: 8.5, w: 11, y0: 0.7, y1: 3.3, glass: true }, { c: 31.5, w: 11, y0: 0.7, y1: 3.3, glass: true }]);
  b.wall(-20, -14, 20, -14, H, ext, [{ c: 5, w: 1.1, y0: 0, y1: 2.2 }]);
  b.wall(-20, -14, -20, 14, H, ext, [{ c: 22, w: 3, y0: 1.4, y1: 2.6, glass: true }]);
  b.wall(20, -14, 20, 14, H, ext);
  // interior panelling (lighter wood) on inside faces
  b.box(39.4, H, 0.04, inner, 0, H / 2, -13.85, { collide: false, cast: false }); b.box(0.04, H, 27.6, inner, 19.85, H / 2, 0, { collide: false, cast: false });
  b.wall(-20, -8, 20, -8, 3.4, inner, [{ c: 34.25, w: 1.6, y0: 0, y1: 2.3 }], { thick: 0.15 });
  b.box(40, 2.6, 0.15, inner, 0, 3.4 + 1.3, -8, { collide: false, cast: false });
  // ceiling + roof
  b.box(40, 0.05, 28, Mats.planks(0xc8a878), 0, H - 0.03, 0, V);
  for (let x = -17.5; x <= 17.5; x += 5) b.box(0.24, 0.32, 27.7, Mats.wood(0x6e4628), x, H - 0.2, 0, V);
  for (const z of [-7.7, 3, 13.65]) b.box(39.6, 0.3, 0.3, Mats.wood(0x5e3a20), 0, H - 0.5, z, V);
  // panelling on the insides of the front and west walls (the outsides are the dark siding)
  const lining = (axis, a0, a1, y0, y1, at) => axis === 'x' ? b.box(a1 - a0, y1 - y0, 0.02, inner, (a0 + a1) / 2, (y0 + y1) / 2, at, V) : b.box(0.02, y1 - y0, a1 - a0, inner, at, (y0 + y1) / 2, (a0 + a1) / 2, V);
  for (const [a0, a1, y0, y1] of [[-19.85, -17, 0, H], [-6, -1.7, 0, H], [1.7, 6, 0, H], [17, 19.85, 0, H], [-17, -6, 3.3, H], [6, 17, 3.3, H], [-17, -6, 0, 0.7], [6, 17, 0, 0.7], [-1.7, 1.7, 2.8, H]]) lining('x', a0, a1, y0, y1, 13.866);
  for (const [a0, a1, y0, y1] of [[-7.9, 6.5, 0, H], [9.5, 13.86, 0, H], [6.5, 9.5, 2.6, H], [6.5, 9.5, 0, 1.4]]) lining('z', a0, a1, y0, y1, -19.866);
  F.wainscot('z', -7.9, 13.85, -19.856, 1); F.wainscot('z', -7.9, 13.85, 19.83, -1); F.wainscot('x', -19.85, 13.4, -7.925, 1); F.wainscot('x', 15.1, 19.83, -7.925, 1);
  for (const [a0, a1, h] of [[-19.85, -17.05, 1.05], [-17, -6, 0.6], [-5.95, -1.8, 1.05], [1.8, 5.95, 1.05], [6, 17, 0.6], [17.05, 19.83, 1.05]]) F.wainscot('x', a0, a1, 13.856, -1, h);
  for (const [x, z, w, d] of [[-19.7, 3, 1.3, 23], [19.7, 3, 1.3, 23], [0, 13.75, 42, 1.2], [-3, -7.8, 36, 1.3]]) F.shade(x, z, w, d);
  b.box(41, 0.35, 29, Mats.metal(0x4a4038), 0, H + 0.18, 0, { collide: false });
  // false front facade + sign
  b.box(42, 3.8, 0.35, ext, 0, H + 1.9, 14.18, { collide: false });
  b.box(42.4, 0.3, 0.6, trim, 0, H + 3.85, 14.2, { collide: false });
  b.box(42.4, 0.22, 0.5, trim, 0, H + 0.1, 14.2, { collide: false });
  b.sign('CORLANES', 22, 2.6, 0, H + 1.95, 14.42, { w: 1024, h: 256, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a', sub: 'SPORTING GOODS · SINCE 1962', subColor: '#e8a050', glow: true });
  // a nod to the real store, a short walk from Mile 0 of the Alaska Highway
  b.box(0.5, 0.35, 0.5, Mats.concrete(0x9a968c), -23, 0.17, 18.5); b.box(0.26, 3.1, 0.26, Mats.paint(0xf2efe6), -23, 1.7, 18.5); b.box(0.36, 0.16, 0.36, Mats.paint(0x1e3a2a), -23, 3.32, 18.5, { collide: false });
  b.sign('MILE 0', 1.5, 0.75, -23, 2.55, 18.7, { w: 512, h: 256, bg: '#f4f0e4', fg: '#1b1b1b', border: '#1e3a2a', sub: 'ALASKA HIGHWAY', subColor: '#8a2a1e' });
  b.sign('HUNTING · FISHING · CAMPING · LICENCES', 14, 0.7, 0, 3.75, 14.2, { w: 1024, h: 64, bg: '#2a1f16', fg: '#e8d8b0', border: null });
  // porch / boardwalk + awning
  b.floor(-20.3, 14.15, 20.3, 17.4, 0, Mats.planks(0x6e5236));
  b.box(40.6, 0.6, 3.2, Mats.concrete(0x8c8a85), 0, -0.5, 15.8, { collide: false, cast: false });
  for (let x = -20; x <= 20; x += 5) b.box(0.22, 3.4, 0.22, Mats.wood(0x5a3a22), x, 1.7, 17.2);
  const awn = b.box(41, 0.15, 3.6, Mats.metal(0x2c4a33), 0, 3.5, 15.7, { collide: false }); awn.rotation.x = 0.08;
  // Earl's bench, looking out over the lot
  for (const [w, h, d, y, z] of [[1.6, 0.06, 0.2, 0.42, 16.02], [1.6, 0.06, 0.2, 0.42, 16.25], [1.6, 0.12, 0.05, 0.66, 15.86], [1.6, 0.12, 0.05, 0.84, 15.83]]) b.box(w, h, d, Mats.wood(0x7a5230), -8, y, z, { collide: false });
  for (const x of [-8.65, -7.35]) { b.box(0.07, 0.4, 0.42, Mats.metal(0x26282a), x, 0.2, 16.12, { collide: false }); b.box(0.07, 0.5, 0.05, Mats.metal(0x26282a), x, 0.66, 15.9, { collide: false }); }
  // steps
  b.box(4, 0.14, 0.6, Mats.wood(0x6e5236), 0, -0.07, 17.7, { collide: false });
  // parking lot
  b.box(56, 0.1, 36, Mats.asphalt(), 0, -0.2, 36, { collide: false, cast: false, walk: true }); b.noGrass(-28.5, 17.5, 28.5, 54.5);
  for (let i = -5; i <= 5; i++) { if (i === 0) continue; b.box(0.12, 0.02, 5, Mats.plain(0xe8e8e0), i * 3.6, -0.24, 23, { collide: false, cast: false }); }
  b.box(0.12, 0.02, 5, Mats.plain(0x3a6ad8), -1.8, -0.24, 23, { collide: false, cast: false });
  // sliding doors
  const door = new SlidingDoor(b, 0, 14, 3.4, 2.8); (game.slidingDoors ||= []).push(door);
  door.onOpen = () => { if (game.player && Math.hypot(game.player.pos.x - door.pos.x, game.player.pos.z - door.pos.z) < 4) game.audio?.chime(door.pos); };
  const back = new HingedDoor(b, -15, -14, 1.1, 2.2, { locked: true, name: 'Back door' });
  const stockDoor = new HingedDoor(b, 14.25, -8, 1.5, 2.3, { name: 'Stock room door', flip: true });
  stockDoor.isOpen = true;
  b.sign('EMPLOYEES ONLY', 1.4, 0.3, 14.25, 2.6, -7.9, { w: 512, h: 110, bg: '#a82a1f', fg: '#fff', border: null });
  b.interior(-20, -14, 20, 14, -0.5, H, 'Corlanes Sporting Goods', 'wood', { store: 'corlanes', warm: true });
  b.interior(-20.3, 14.15, 20.3, 17.4, -0.5, 3.5, 'Corlanes porch', 'wood', { porch: true });

  // ---------- lighting fixtures + light anchors
  for (const lx of [-14.5, -5, 1, 8.5, 15.5]) for (const lz of [-4.5, 2, 9]) F.lamp(lx, 4.3, lz, H - 0.05);
  game.lightAnchors ||= [];
  game.lightAnchors.push({ name: 'corlanes', pts: [b.worldV(-11, 4.8, 4), b.worldV(6, 4.8, 5), b.worldV(-6, 4.8, -4), b.worldV(15, 4.6, 5)], color: 0xffe9c8, intensity: 24, dist: 26 });

  // ---------- checkout counter + optics case
  b.box(0.92, 0.9, 5.9, Mats.planks(0x7a5230), 13, 0.55, 7, {}); b.box(0.84, 0.1, 5.8, iron, 13, 0.05, 7, V); F.shade(13, 5, 2.4, 11.2);
  b.box(1.16, 0.07, 6.2, Mats.wood(0x6a3f20), 13, 1.035, 7, { collide: false }); b.box(1.06, 0.05, 6.06, dark, 13, 0.98, 7, V);
  for (let i = 0; i <= 5; i++) b.box(0.05, 0.86, 0.1, dark, 12.52, 0.54, 4.12 + i * 1.152, V); for (const y of [0.16, 0.9]) b.box(0.05, 0.1, 5.9, dark, 12.52, y, 7, V);
  // optics case: oak base, glass box with steel edges, a lit felt floor and a glass shelf
  b.box(1.0, 0.45, 4, Mats.planks(0x7a5230), 13, 0.225, 2, {}); b.box(1.06, 0.05, 4.06, dark, 13, 0.445, 2, V);
  for (const x of [12.51, 13.49]) { for (const z of [0.02, 3.98]) b.box(0.025, 0.56, 0.025, F.chrome, x, 0.73, z, V); b.box(0.025, 0.025, 4, F.chrome, x, 1.0, 2, V); } for (const z of [0.02, 3.98]) b.box(1.0, 0.025, 0.025, F.chrome, 13, 1.0, z, V); b.box(0.02, 0.02, 3.9, Mats.emissive(0xfff2dc, 1.6), 13.46, 0.97, 2, V);
  const glassTop = b.box(1.0, 0.55, 4, Mats.glass(), 13, 0.72, 2, { collide: true, cast: false }); glassTop.renderOrder = 2;
  b.box(0.94, 0.02, 3.92, Mats.plain(0x24503a, 0.95), 13, 0.475, 2, V);
  place('binos_8x42', 12.8, 0.49, 0.8, -Math.PI / 2 - 0.2); place('binos_10x42', 12.8, 0.49, 2.0, -Math.PI / 2 + 0.2); place('rangefinder', 12.8, 0.49, 3.1, -Math.PI / 2);
  for (const [id, z] of [['binos_8x42', 0.4], ['binos_8x42', 1.2], ['binos_10x42', 1.6], ['binos_10x42', 2.4], ['rangefinder', 2.8], ['rangefinder', 3.4]]) F.stock(id, 12.8, 0.49, z, -Math.PI / 2); for (let i = 0; i < 9; i++) F.stock(i % 3 === 2 ? 'camera' : 'knife', 13.18, 0.49, 0.4 + i * 0.4, -Math.PI / 2 + (i % 3 === 2 ? 0 : 0.5));
  // register, radio, coffee + wraps
  b.mesh(RB(0.42, 0.13, 0.44, 0.02), iron, 13.12, 1.07, 7, { cast: false }); b.box(0.3, 0.02, 0.34, Mats.plain(0x3a3d40, 0.5), 12.98, 1.205, 7, { ...V }); b.box(0.05, 0.16, 0.05, iron, 13.2, 1.27, 7, V); // till: drawer, keypad, screen for Greg and a little one for you
  { const scr = b.box(0.03, 0.26, 0.38, iron, 13.2, 1.44, 7, V); scr.rotation.z = -0.15; const g = b.box(0.012, 0.21, 0.33, Mats.emissive(0x7ac8a0, 0.7), 13.219, 1.443, 7, V); g.rotation.z = -0.15; b.box(0.08, 0.1, 0.18, iron, 13.12, 1.27, 7.3, V); b.box(0.012, 0.05, 0.13, Mats.emissive(0x58d878, 0.9), 13.075, 1.285, 7.3, V); }
  b.box(0.16, 0.11, 0.16, Mats.plain(0x33363a, 0.5), 13.1, 1.125, 7.75, V); b.box(0.09, 0.12, 0.004, Mats.plain(0xfaf8f0, 0.9), 13.05, 1.22, 7.72, V); // receipt printer
  b.mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.09, 16, 1, true), Mats.plain(0x3f6b4a, 0.5), 12.75, 1.115, 8.4, { cast: false }); for (let i = 0; i < 5; i++) b.cyl(0.004, 0.004, 0.16, Mats.plain([0x1a4a9a, 0x222222, 0xb02a22][i % 3], 0.4), 12.73 + (i % 3) * 0.02, 1.19, 8.37 + i * 0.015, { seg: 5, cast: false, rx: i * 0.08 - 0.16 }); // pens
  for (let i = 0; i < 3; i++) { b.box(0.34, 0.025, 0.62, oak, 12.72 + i * 0.12, 1.085 + i * 0.12, 5.62, V); F.row(['chocolate', 'trailmix', 'jerky'][i], 'z', 5.33, 5.92, 12.96 + i * 0.12, 1.1 + i * 0.12, -Math.PI / 2, { front: 0.36, depth: 0.12, live: 0, gap: 0.02 }); } // snacks by the till
  const radio = b.box(0.36, 0.2, 0.16, Mats.plain(0x5a3a22, 0.5), 13.2, 1.16, 9.2, { collide: false }); b.cyl(0.004, 0.004, 0.5, Mats.plain(0x999999, 0.3, 0.8), 13.3, 1.5, 9.2, { seg: 4, rz: 0.4 });
  game.storeRadio = { pos: b.worldV(13.2, 1.2, 9.2), mesh: radio };
  place('coffee', 12.8, 1.06, 9.7, -Math.PI / 2); place('coffee', 12.8, 1.06, 9.95, -Math.PI / 2); place('wrap', 12.9, 1.07, 4.45, 1.2); place('wrap', 12.9, 1.07, 4.65, 1.4); place('jerky', 12.62, 1.07, 5.1, -Math.PI / 2);
  b.sign('CHECKOUT · LICENCES', 4, 0.55, 12.6, 3.3, 7, { w: 512, h: 80, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' }, -Math.PI / 2);
  // gun rack wall (behind counter — ask Greg)
  b.box(0.08, 2.5, 8.6, Mats.planks(0x9a6c40), 19.78, 2.75, 4.5, V); for (const z of [0.2, 8.8]) b.box(0.24, 2.6, 0.12, dark, 19.72, 2.75, z, V); for (const y of [1.5, 3.98]) b.box(0.3, 0.1, 8.72, dark, 19.7, y, 4.5, V);
  b.box(0.05, 0.03, 8.3, Mats.emissive(0xffe2b0, 1.8), 19.58, 3.9, 4.5, V); b.box(0.1, 0.07, 8.4, Mats.wood(0x6a3f20), 19.7, 1.75, 4.5, V); b.box(0.1, 0.06, 8.4, Mats.wood(0x6a3f20), 19.7, 2.7, 4.5, V); // lit rack: rest for the butts, rail for the barrels
  ['rifle_3006', 'rifle_308', 'rifle_300wm', 'rifle_243', 'rifle_65cm', 'rifle_7mm', 'rifle_3030', 'rifle_22lr', 'shotgun_12', 'shotgun_ou', 'shotgun_slug', 'muzzle_inline', 'muzzle_flint'].forEach((id, i) => { const m = makeItemModel(id); m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.set(19.55, 2.3, 0.75 + i * 0.6); b.group.add(m); b.box(0.01, 0.045, 0.2, Mats.plain(0xc9a24a, 0.35, 0.4), 19.645, 1.75, 0.75 + i * 0.6, V); });
  b.box(0.36, 0.03, 8.4, oak, 19.6, 3.3, 4.5, V); ['pistol_9mm', 'pistol_45', 'pistol_10mm', 'revolver_357', 'revolver_44', 'muzzle_capball'].forEach((id, i) => { const m = makeItemModel(id), z = 0.95 + i * 1.02; m.rotation.set(0, 0, 0); m.position.set(19.52, 3.42, z); b.group.add(m); b.box(0.06, 0.08, 0.2, Mats.plain(0x24503a, 0.95), 19.58, 3.35, z, V); });
  const bow = makeItemModel('bow_compound'); bow.position.set(19.5, 3.3, 7.9); bow.rotation.y = Math.PI / 2; b.group.add(bow);
  b.box(0.04, 1.42, 8.4, Mats.planks(0x7a5230), 19.8, 0.71, 4.5, V); for (let i = 0; i < 4; i++) b.box(0.44, 0.03, 8.4, oak, 19.58, 0.12 + i * 0.32, 4.5, V); for (let i = 0; i <= 5; i++) b.box(0.44, 1.4, 0.03, oak, 19.58, 0.7, 0.3 + i * 1.68, V); F.shade(19.5, 4.5, 1.8, 9.6);
  ['ammo_3006', 'ammo_308', 'ammo_300wm', 'ammo_243', 'ammo_65cm', 'ammo_7mm', 'ammo_3030', 'ammo_22lr', 'shells_steel', 'shells_upland', 'shells_slug', 'arrows', 'ammo_9mm', 'ammo_45', 'ammo_10mm', 'ammo_357', 'ammo_44mag', 'ammo_muzz', 'ammo_ball', 'ammo_cap'].forEach((id, i) => { const z = 0.36 + Math.floor(i / 4) * 1.68; F.row(id, 'z', z, z + 1.56, 19.8, 0.137 + (3 - i % 4) * 0.32, -Math.PI / 2, { front: 0.42, depth: 0.16, live: 0, stack: id === 'arrows' ? 0.2 : i % 3 ? 0.24 : 0.16, gap: 0.012, jitter: 0.01 }); });
  b.sign('FIREARMS & AMMUNITION · ASK AT COUNTER', 6.5, 0.5, 19.66, 4.32, 4.5, { w: 1024, h: 80, bg: '#2a1f16', fg: '#e8d8b0', border: '#c9a24a' }, -Math.PI / 2);
  const moose = buildMount('moose', 1.3); moose.position.set(19.7, 5.05, 4.5); moose.rotation.y = -Math.PI / 2; b.group.add(moose);

  // ---------- gondola aisles
  F.gondola(-8, 0, 10, ['headlamp', 'knife', 'firstaid', 'game_bags', 'bearspray', 'saw', 'butcher_kit', 'butcher_kit', 'scent_spray', 'cover_scent', 'headlamp', 'firstaid'], ['call_elk_cow', 'call_elk_bugle', 'call_moose', 'decoys_duck', 'call_deer_grunt', 'call_predator', 'call_rattle', 'game_bags', 'call_duck', 'call_goose', 'trail_cam', 'decoys_duck'], 'CALLS & HUNTING GEAR', ['bearspray', 'headlamp']);
  F.gondola(-2, 0, 10, ['firestarter', 'lantern', 'axe', 'bag_sleep', 'headlamp', 'firestarter', 'stove_camp', 'bag_sleep', 'axe', 'lantern', 'headlamp', 'stove_camp'], ['granola', 'jerky', 'chili', 'water', 'chocolate', 'trailmix', 'noodles', 'pop', 'granola', 'jerky', 'energy', 'water'], 'CAMPING & FOOD', ['pop', 'firewood']);
  F.gondola(4, 0, 10, ['lures', 'lure_jig', 'bait_worms', 'tackle', 'flies', 'lures', 'bait_minnows', 'tackle'], ['trail_cam', 'camera', 'decoys_duck', 'game_bags', 'binos_8x42', 'trail_cam', 'decoys_duck', 'ground_blind'], 'FISHING & TRAIL CAMS', ['lures', 'jerrycan']);
  // the first things you see: two dummies dressed for the season on a round stage
  b.mesh(new THREE.CylinderGeometry(0.92, 0.96, 0.16, 30), Mats.planks(0x8a5c34), -1.6, 0.08, 8.3); b.mesh(new THREE.TorusGeometry(0.93, 0.025, 6, 34), dark, -1.6, 0.155, 8.3, { rx: Math.PI / 2, cast: false }); b.collider(-1.6, 0.9, 8.3, 1.5, 1.8, 1.5); F.shade(-1.6, 8.3, 3.1, 3.1);
  F.mannequin(-1.98, 0.16, 8.35, -0.25, { jacket: 'jacket_camo', pants: 'pants_camo', boots: 'boots_pac', hat: 'hat_cap_blaze' }); F.mannequin(-1.2, 0.16, 8.2, 0.35, { jacket: 'jacket_flannel', pants: 'pants_jeans', boots: 'boots_leather', hat: 'hat_cap' }); F.stock('pack_day', -1.6, 0.16, 8.85, 0.2);
  F.rug(0, 11.6, 3.6, 2.2); F.rug(-6, 9.9, 3.4, 2.1, 0.08);

  // ---------- clothing (west wall rail)
  F.rail('z', -7.2, 6.2, -19.8, 1, 1.86, ['jacket_camo', 'pants_camo', 'jacket_wool', 'pants_wool', 'vest_orange', 'jacket_parka', 'pants_bibs', 'jacket_rain']); b.collider(-19.3, 1, -0.5, 0.95, 2, 13.4); F.shade(-19.3, -0.5, 2, 14.4);
  ['hat_orange', 'hat_cap_camo', 'hat_toque', 'hat_cap', 'hat_cap_blaze', 'hat_beanie'].forEach((id, i) => { for (let k = 0; k < 4; k++) F.stock(id, -19.55, 2.13, -6.7 + i * 2.2 + k * 0.3, Math.PI / 2); });
  F.roundRack(-12.9, 3.7, 0.55, 1.42, ['jacket_blaze', 'vest_camo', 'jacket_softshell', 'vest_down'], 16);
  b.sign('HUNTING APPAREL', 4, 0.6, -19.75, 2.95, -0.5, { w: 512, h: 76, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' }, Math.PI / 2);
  // hat & glove table
  b.box(2.3, 0.07, 1.3, oak, -14, 0.765, 8, V); b.box(2.1, 0.1, 1.1, dark, -14, 0.68, 8, V); b.box(2.0, 0.04, 1.0, oak, -14, 0.22, 8, V); for (const x of [-14.98, -13.02]) for (const z of [7.52, 8.48]) b.box(0.09, 0.74, 0.09, dark, x, 0.37, z, V); b.collider(-14, 0.4, 8, 2.2, 0.8, 1.2); F.shade(-14, 8, 3.2, 2.2);
  for (let i = 0; i < 6; i++) F.stock(['gloves_leather', 'gloves', 'gloves_mitts'][i % 3], -14.8 + i * 0.32, 0.24 + (i % 2) * 0.03, 8, 0.1 * (i - 3));
  ['hat_toque', 'hat_orange', 'hat_cap', 'hat_cap', 'gloves', 'gloves'].forEach((id, i) => place(id, -14.7 + (i % 3) * 0.7, 0.8, 7.75 + Math.floor(i / 3) * 0.5, 0));
  // western hat stand: round pine table with cowboy hats
  b.cyl(0.6, 0.6, 0.05, Mats.wood(0x8a6238), -17.3, 0.86, 8.4, { seg: 20 }); b.cyl(0.08, 0.14, 0.84, Mats.wood(0x6a4a2c), -17.3, 0.42, 8.4, { seg: 10 });
  b.collider(-17.3, 0.5, 8.4, 1.1, 1, 1.1);
  [['hat_cowboy_felt', -17.55, 8.15, 0.3], ['hat_cowboy_brown', -17.0, 8.2, -0.4], ['hat_cowboy_black', -17.6, 8.68, 2.6], ['hat_cowboy_straw', -17.05, 8.7, 1.9]].forEach(([id, x, z, r]) => place(id, x, 0.885, z, r));
  b.cyl(0.015, 0.015, 0.62, Mats.plain(0x555555, 0.4, 0.7), -17.3, 1.17, 8.4, { seg: 6 });
  b.sign('WESTERN HATS', 1.4, 0.3, -17.3, 1.6, 8.4, { w: 384, h: 80, bg: '#5a3a22', fg: '#f4ead0', border: '#c9a24a' }, Math.PI / 2);
  // the buckle case: a glass-topped counter with every buckle they sell on green steps, and a mirror to try things on
  { const cx = -12.6, cz = 11.4, felt = Mats.plain(0x1e4a30, 0.95), ids = Object.keys(BUCKLES).filter((id) => !BUCKLES[id].win); b.box(2.6, 0.8, 0.8, oak, cx, 0.4, cz, V); b.box(2.7, 0.06, 0.9, dark, cx, 0.83, cz, V); b.collider(cx, 0.6, cz, 2.6, 1.2, 0.8); F.shade(cx, cz, 3.2, 1.5);
    for (let r = 0; r < 2; r++) { b.box(2.5, 0.08 + r * 0.13, 0.3, felt, cx, 0.86 + (0.08 + r * 0.13) / 2, cz - 0.18 + r * 0.32, V); } ids.forEach((id, i) => { const r = i % 2, m = place(id, cx + 1.12 - i * 2.24 / (ids.length - 1), 0.945 + r * 0.13, cz - 0.2 + r * 0.32, Math.PI, 1.15); m.rotation.x = 0.28; });
    b.sign('BELT BUCKLES', 1.7, 0.3, cx, 0.46, cz - 0.415, { w: 512, h: 90, bg: '#5a3a22', fg: '#f4ead0', border: '#c9a24a' }, Math.PI);
    const mx = -15.6, mz = 11.6; b.box(1.0, 2.0, 0.07, dark, mx, 1.1, mz, V); b.collider(mx, 1, mz, 1, 2, 0.2); for (const s of [-1, 1]) b.box(0.08, 0.1, 0.6, dark, mx + s * 0.4, 0.05, mz, V);
    const spot = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.86, 0.02), Mats.plain(0xc8d8e0, 0.06, 0.95)); spot.position.set(mx, 1.1, mz - 0.045); b.group.add(spot); game.interact.add(spot, { prompt: () => 'Mirror: change your look [E]', action: () => game.wardrobe.open('clothes'), range: 2.8, size: 1.2 }); }
  // wood stove corner
  b.box(2.3, 0.1, 2.3, Mats.brick(0x8a4a38), -18.7, 0.05, 12.72, V); b.box(0.09, 2.3, 2.3, Mats.brick(0x8a4a38), -19.76, 1.2, 12.72, V); b.box(2.3, 2.3, 0.09, Mats.brick(0x8a4a38), -18.7, 1.2, 13.76, V); b.box(0.14, 0.08, 2.36, dark, -19.75, 2.38, 12.72, V); b.box(2.36, 0.08, 0.14, dark, -18.7, 2.38, 13.75, V);
  { const cast = Mats.plain(0x1c1d1e, 0.5, 0.25), sx = -18.6, sz = 12.6; b.collider(sx, 0.5, sz, 0.95, 1, 0.75); F.shade(sx, sz, 1.7, 1.5, 0.108);
    b.mesh(RB(0.86, 0.56, 0.62, 0.04), cast, sx, 0.3, sz); b.mesh(RB(0.96, 0.06, 0.72, 0.02), cast, sx, 0.86, sz); b.mesh(RB(0.92, 0.05, 0.68, 0.02), cast, sx, 0.27, sz); for (const x of [-0.36, 0.36]) for (const z of [-0.24, 0.24]) b.cyl(0.035, 0.02, 0.2, cast, sx + x, 0.2, sz + z, { seg: 8 });
    b.box(0.46, 0.4, 0.03, Mats.plain(0x2c2d2f, 0.45, 0.3), sx, 0.58, sz + 0.32, V); b.box(0.34, 0.24, 0.02, Mats.emissive(0xff7a2a, 2.2), sx, 0.6, sz + 0.333, V); for (const x of [-0.06, 0.06]) b.box(0.015, 0.24, 0.02, cast, sx + x, 0.6, sz + 0.34, V); b.cyl(0.012, 0.012, 0.12, Mats.plain(0xc8ccd0, 0.3, 0.4), sx + 0.27, 0.6, sz + 0.36, { seg: 8, cast: false }); for (const x of [-0.12, 0, 0.12]) b.cyl(0.02, 0.02, 0.02, cast, sx + x, 0.4, sz + 0.34, { seg: 10, rx: Math.PI / 2, cast: false });
    b.cyl(0.095, 0.095, H - 0.9, cast, sx, 0.9 + (H - 0.9) / 2, sz - 0.12, { seg: 16 }); for (const y of [1.0, 2.6, 4.2, 5.85]) b.cyl(0.108, 0.108, 0.05, cast, sx, y, sz - 0.12, { seg: 16, cast: false }); b.mesh(new THREE.SphereGeometry(0.1, 14, 9, 0, 7, 0, 1.7), Mats.plain(0x2f5a7a, 0.4), sx + 0.24, 0.95, sz, { cast: false }); b.cyl(0.02, 0.03, 0.12, Mats.plain(0x2f5a7a, 0.4), sx + 0.34, 0.98, sz, { seg: 8, rz: -0.9, cast: false }); // kettle
    for (const [x, y, z] of [[-17.75, 0.1, 13.35], [-17.75, 0.36, 13.35]]) F.stock('firewood', x, y, z, Math.PI / 2); }
  { const cx = -18.75, cz = 10.55, lea = Mats.plain(0x5a3420, 0.5); F.inGoods(() => { b.mesh(RB(0.8, 0.26, 0.74, 0.06), lea, cx, 0.16, cz); const bk = b.mesh(RB(0.8, 0.66, 0.2, 0.08), lea, cx, 0.36, cz - 0.32); bk.rotation.x = -0.16; for (const s of [-1, 1]) b.mesh(RB(0.17, 0.42, 0.74, 0.06), lea, cx + s * 0.42, 0.16, cz); b.mesh(RB(0.62, 0.13, 0.56, 0.05), Mats.plain(0x6a3e26, 0.55), cx, 0.41, cz + 0.05); for (const x of [-0.4, 0.4]) for (const z of [-0.28, 0.28]) b.cyl(0.03, 0.022, 0.16, dark, cx + x, 0.08, cz + z, { seg: 8 }); }); b.collider(cx, 0.4, cz, 0.95, 0.8, 0.8); F.shade(cx, cz, 1.7, 1.5); }
  game.stoveFire = b.worldV(-18.6, 0.6, 12.6);
  // ---------- boots + packs (back wall)
  for (const y of [0.32, 0.8, 1.28, 1.8]) b.box(9.4, 0.035, 0.44, oak, -14.3, y - 0.018, -7.66, V); for (let i = 0; i <= 4; i++) b.box(0.05, 2.0, 0.42, dark, -19 + i * 2.35, 1.0, -7.67, V); b.collider(-14.3, 1, -7.65, 9.5, 2, 0.5); F.shade(-14.3, -7.4, 10.6, 1.5);
  ['boots_rubber', 'boots_pac', 'boots_cowboy', 'boots_leather', 'boots_work', 'boots_hiking', 'boots_leather', 'boots_pac', 'boots_hiking', 'boots_cowboy', 'boots_work', 'boots_leather'].forEach((id, i) => { const x = -18.96 + (i % 4) * 2.35; F.row(id, 'x', x + 0.06, x + 2.27, -7.88, [0.32, 0.8, 1.28][Math.floor(i / 4)], 0, { front: 0.4, depth: 0.3, max: 6, live: 1 }); });
  for (let i = 0; i < 22; i++) { const c = [0xb0432e, 0x2f5a44, 0xc09a5a, 0x3a4a5a][(i * 7) % 4]; for (let k = 0; k < 2; k++) b.box(0.36, 0.13, 0.32, Mats.plain(c, 0.8), -18.7 + i * 0.418, 0.067 + k * 0.133, -7.68, { ...V, ry: Math.sin(i * 3 + k) * 0.03 }); } // shoe boxes
  ['hat_beanie', 'hat_trapper', 'hat_cap_camo', 'hat_cap_blaze', 'hat_toque', 'hat_cap', 'gloves_leather', 'gloves_mitts'].forEach((id, k) => { const x = -18.9 + k * 1.17; F.row(id, 'x', x, x + 1.1, -7.88, 1.8, 0, { front: 0.38, depth: 0.25, max: 4, live: 1 }); });
  for (const x of [-9.15, -8.6, -8.05]) { b.cyl(0.01, 0.01, 0.14, F.chrome, x, 1.62, -7.84, { seg: 6, rx: Math.PI / 2, cast: false }); (x === -8.6 ? place : F.stock)('waders', x, 0.86, -7.76, 0); }
  F.rail('x', 1.7, 12.9, -7.9, 1, 1.86, ['jacket_denim', 'jacket_flannel', 'jacket_leather', 'jacket_down', 'jacket_blaze', 'jacket_softshell', 'vest_camo', 'vest_leather', 'vest_down', 'pants_jeans', 'pants_canvas', 'pants_rain', 'pants_snow']); b.collider(7.3, 1, -7.4, 11.2, 2, 0.9); F.shade(7.3, -7.3, 12.2, 1.9);
  b.sign('WORK, WESTERN & WINTER WEAR', 5.0, 0.52, 4.6, 2.95, -7.85, { w: 768, h: 76, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' });  b.sign('BOOTS & WADERS', 3.5, 0.5, -14, 2.72, -7.85, { w: 512, h: 76, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' });
  b.box(7.6, 2.3, 0.05, F.pegboard(), -3.2, 1.3, -7.87, { ...V, tile: 0.4 }); for (const y of [0.14, 1.16]) b.box(7.6, 0.035, 0.46, oak, -3.2, y - 0.018, -7.65, V); for (const x of [-7, 0.6]) b.box(0.06, 2.5, 0.12, dark, x, 1.25, -7.86, V); b.collider(-3.2, 1, -7.65, 7.6, 2, 0.5); F.shade(-3.2, -7.4, 8.6, 1.5);
  ['pack_hunt', 'pack_frame', 'pack_day', 'pack_day', 'pack_hunt', 'pack_day'].forEach((id, i) => { const x = -6.9 + (i % 3) * 2.5; F.row(id, 'x', x, x + 2.4, -7.86, i < 3 ? 0.14 : 1.16, 0, { front: 0.42, depth: 0.3, max: 4, live: 1, gap: 0.1 }); });
  b.sign('PACKS', 2, 0.5, -3.2, 2.76, -7.84, { w: 256, h: 64, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' });

  // ---------- camping display: pitched tent, chairs, tree stand pole, coolers, rods
  { const tx = 8.5, tz = -4.75, S = [1.3, 0.85, 1], cl = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, side: THREE.DoubleSide }); b.box(5.4, 0.014, 4.2, Mats.plain(0x4a6a34, 1), 8.6, 0.008, -4.3, V); // turf mat
    F.inGoods(() => { const dome = (geo, c, k = 1) => { const m = b.mesh(geo, cl(c), tx, 0, tz); m.scale.set(S[0] * k, S[1] * k, S[2] * k); return m; };
      dome(new THREE.SphereGeometry(1.5, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), 0x3f7a4e); dome(new THREE.SphereGeometry(1.5, 32, 4, 0, Math.PI * 2, 1.34, Math.PI / 2 - 1.34), 0x2a3a34, 1.006); dome(new THREE.SphereGeometry(1.5, 32, 8, 0, Math.PI * 2, 0, 0.62), 0xe08a34, 1.012); dome(new THREE.SphereGeometry(1.5, 12, 10, Math.PI / 2 - 0.42, 0.84, 0.72, Math.PI / 2 - 0.72), 0x16241c, 1.012); // body, tub floor, fly, open door
      for (const q of [0.785, -0.785]) { const p = b.mesh(new THREE.TorusGeometry(1.52, 0.014, 6, 30, Math.PI), Mats.plain(0xd8dcdf, 0.4), tx, 0, tz, { ry: q }); p.scale.set(1.15, S[1] * 1.01, 1.15); }
      const flap = b.mesh(new THREE.SphereGeometry(0.09, 8, 10), cl(0xe08a34), tx - 0.62, 0.55, tz + 1.36); flap.scale.set(0.7, 3.4, 0.7);
      for (const [cx, cz, r] of [[6.75, -3.0, 0.7], [10.5, -3.1, -0.6]]) { const g = new THREE.Group(), sub = b.group; g.position.set(cx, 0, cz); g.rotation.y = r; sub.add(g); b.group = g; const cv = cl(cx < 8 ? 0x2f5a7a : 0x9a3a2a); const seat = b.mesh(loft([{ y: 0, w: 0.25, d: 0.22, p: 5 }, { y: 0.02, w: 0.26, d: 0.23, p: 5 }]), cv, 0, 0.42, 0.02); seat.rotation.x = -0.08; const bk = b.mesh(loft([{ y: 0, w: 0.26, d: 0.012, p: 5 }, { y: 0.44, w: 0.27, d: 0.012, p: 5 }]), cv, 0, 0.46, -0.2); bk.rotation.x = -0.2; for (const s of [-1, 1]) { b.box(0.06, 0.025, 0.46, cv, s * 0.29, 0.66, 0.02, V); for (const z of [-1, 1]) { b.cyl(0.011, 0.011, 0.68, iron, s * 0.27, 0.33, z * 0.2, { seg: 6, rx: z * -0.1 }); b.cyl(0.009, 0.009, 0.72, iron, 0, 0.23, z * 0.21, { seg: 6, rz: s * 0.86 }); } b.cyl(0.01, 0.01, 0.9, iron, s * 0.27, 0.46, -0.2, { seg: 6, rx: -0.16 }); } b.group = sub; }
      const bag = b.mesh(RB(0.62, 0.1, 1.5, 0.045), Mats.plain(0x2a4a6a, 0.9), tx + 0.1, 0.02, tz + 1.1); bag.rotation.y = 0.05; b.mesh(RB(0.56, 0.05, 0.5, 0.02), Mats.plain(0xc85a2a, 0.9), tx + 0.1, 0.1, tz + 0.75); });
    F.stock('stove_camp', 9.35, 0.02, -2.75, 0.2); F.shade(8.5, -4.7, 5.4, 4.2, 0.018); }
  b.collider(8.5, 0.6, -4.8, 3.6, 1.2, 2.8);
  place('tent_dome', 6.4, 0.02, -2.3, 0.3); place('ground_blind', 7.25, 0.02, -2.25, -0.2); F.stock('tent_dome', 6.85, 0.19, -2.28, 0.05); place('bag_sleep', 10.35, 0.02, -2.25); F.stock('bag_sleep', 10.62, 0.02, -2.4); place('lantern', 9.75, 0.02, -2.9);
  { const t = b.cyl(0.25, 0.3, 5.9, new THREE.MeshStandardMaterial({ map: Tex.bark(0x5a4632), roughness: 0.95 }), 11, 2.95, -1.2, { collide: true, seg: 16 }); const u = t.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2, u.getY(i) * 2.5); F.shade(11, -1.1, 1.6, 1.6); } place('tree_stand', 11, 1.6, -0.82, 0); place('trail_cam', 11, 1.1, -0.92, 0);
  b.sign('CAMP & STANDS', 2.8, 0.5, 9.6, 2.95, -7.84, { w: 512, h: 76, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' });
  place('cooler_50', 5, 0, 12.4); place('cooler_50', 5.9, 0, 12.4, 0.1); place('cooler_110', 7.3, 0, 12.4); place('cooler_110', 8.95, 0, 12.4, -0.05);
  F.stock('cooler_50', 5.45, 0.42, 12.4, -0.05); F.stock('cooler_110', 8.1, 0.53, 12.42, 0.04); b.collider(7, 0.4, 12.4, 5, 0.8, 0.7); F.shade(7, 12.4, 5.8, 1.6);
  b.sign('COOLERS', 2, 0.45, 7, 3.6, 13.75, { w: 256, h: 64, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' }, Math.PI);
  { const rx = 8.2, rz = 6; b.box(1.9, 0.12, 0.62, dark, rx, 0.06, rz, V); for (const s of [-1, 1]) { b.box(0.07, 1.0, 0.5, oak, rx + s * 0.9, 0.55, rz, V); } for (const z of [-0.17, 0.17]) { b.box(1.8, 0.05, 0.1, oak, rx, 0.92, rz + z, V); } b.collider(rx, 1, rz, 1.9, 2, 0.6); F.shade(rx, rz, 2.8, 1.5);
    for (let i = 0; i < 14; i++) { const side = i % 2 ? 1 : -1, id = ['rod_spin', 'rod_fly', 'rod_spin', 'rod_surf', 'rod_fly', 'rod_spin', 'spear_fish'][Math.floor(i / 2)], m = (side > 0 && i < 12 ? place : F.stock)(id, rx - 0.72 + Math.floor(i / 2) * 0.24, 0.125, rz + side * 0.17, side > 0 ? 0 : Math.PI); m.rotation.z = 0.02 * Math.sin(i * 4); } b.sign('RODS', 0.9, 0.24, rx, 1.12, rz + 0.03, { w: 256, h: 68, ...signC }); b.sign('RODS', 0.9, 0.24, rx, 1.12, rz - 0.03, { w: 256, h: 68, ...signC }, Math.PI); }
  // trophy mounts + decor
  const elk = buildMount('elk', 1.2); elk.position.set(-19.8, 4.25, -0.5); elk.rotation.y = Math.PI / 2; b.group.add(elk);
  const deer = buildMount('deer', 1.15); deer.position.set(-3.2, 4.3, -7.88); b.group.add(deer);
  const bear = buildMount('bear', 1.15); bear.position.set(7.2, 4.4, -7.88); b.group.add(bear);
  buildTrophyWall(game, b, -9.5, 2.35, 13.86); // Monster Wall: framed monster photos Greg has bought
  // bulletin board (job contracts)
  const board = b.plane(1.6, 1.2, new THREE.MeshStandardMaterial({ map: Tex.cork(), roughness: 0.9 }), -3.8, 1.7, 13.84, Math.PI);
  game.interact?.add(board, { prompt: () => 'Read the community board [E]', action: () => game.jobs?.openBoard(), range: 2.6 });
  // Hank's bed + bowl
  const bed = (x, z, r, c1, c2) => { b.mesh(new THREE.CylinderGeometry(r * 0.92, r, 0.1, 24), Mats.plain(c2, 1), x, 0.05, z, { cast: false }); const t = b.mesh(new THREE.TorusGeometry(r * 0.88, r * 0.2, 9, 26, Math.PI * 1.72), Mats.plain(c1, 0.95), x, 0.13, z, { rx: -Math.PI / 2, cast: false }); t.rotation.z = Math.PI * 1.64; F.shade(x, z, r * 3.2, r * 3.2); }; bed(10.4, 11.6, 0.6, 0x7a2a22, 0xd8c8a4);
  b.mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.07, 12), Mats.plain(0xb0b4b8, 0.3, 0.8), 11.5, 0.035, 12.6);
  b.sign('HANK', 0.5, 0.14, 10.4, 0.3, 12.25, { w: 256, h: 72, bg: '#c9a24a', fg: '#1e1e1e', border: null });
  // Cash's bed by the woodstove: a big flat orthopedic cushion, old blanket and his own bowl
  b.mesh(RB(1.34, 0.15, 0.98, 0.05), Mats.plain(0x4a5a3a, 0.95), -14.9, 0, 10.3, { cast: false }); F.shade(-14.9, 10.3, 2.1, 1.7);
  b.box(1.0, 0.03, 0.7, Mats.plain(0x8a3a2a, 1), -15.0, 0.155, 10.25, { collide: false, ry: 0.25 }).castShadow = false;
  b.mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.07, 12), Mats.plain(0xb0b4b8, 0.3, 0.8), -13.9, 0.035, 11.3);
  b.sign('CASH', 0.5, 0.14, -14.9, 0.3, 10.83, { w: 256, h: 72, bg: '#2a2a2a', fg: '#e8dcc0', border: null });
  // welcome mat
  b.box(3, 0.02, 0.9, Mats.plain(0x2c3a30, 1), 0, 0.01, 13.25, V);

  // ---------- stock room
  for (let i = 0; i < 3; i++) { const cx = -14 + i * 7, cz = -13.4, rack = Mats.plain(0x3a5a7a, 0.5, 0.2), tape = Mats.plain(0xd8c08a, 0.6); b.collider(cx, 1.2, cz, 5, 2.4, 0.6); F.shade(cx, cz + 0.1, 6, 1.6);
    for (const x of [-2.45, 0, 2.45]) for (const z of [-0.27, 0.27]) b.box(0.05, 2.4, 0.05, rack, cx + x, 1.2, cz + z, V); for (const y of [0.15, 0.95, 1.75]) b.box(5, 0.05, 0.6, Mats.plain(0xb8b4a8, 0.6), cx, y, cz, V);
    for (let k = 0; k < 24; k++) { const r = Math.abs(Math.sin(k * 12.98 + i * 4.1) * 43758.5) % 1, w = 0.4 + r * 0.2, h = 0.3 + ((r * 7) % 1) * 0.32, x = cx - 2.15 + (k % 8) * 0.61, y = 0.175 + Math.floor(k / 8) * 0.8, c = [0xb48a58, 0xa67c4c, 0xc09a68][k % 3]; if (r < 0.1) continue; b.box(w, h, 0.45, Mats.plain(c, 0.9), x, y + h / 2, cz, { ...V, ry: (r - 0.5) * 0.12 }); b.box(0.06, h + 0.004, 0.455, tape, x, y + h / 2, cz, { ...V, ry: (r - 0.5) * 0.12 }); } }
  b.box(1.6, 0.75, 0.8, Mats.wood(0x6a4a2c), 16, 0.375, -11, {}); b.box(0.5, 0.35, 0.05, Mats.plain(0x222222), 16, 0.95, -11.2, { collide: false });
  bed(18.4, -9.6, 0.55, 0x2a4a6a, 0xd8c8a4);
  // Riley's office: Riley's Tours, a desk, a sightings map and a plaster cast. Poster out in the shop by the stock room door.
  {
    const wd = Mats.wood(0x6a4a2c), dk = Mats.plain(0x2a2420, 0.9);
    const desk = b.box(2.3, 0.78, 0.95, wd, 9.2, 0.39, -10.5, {}); b.box(2.4, 0.05, 1.05, Mats.plain(0x8a6a44, 0.7), 9.2, 0.8, -10.5, { collide: false });
    b.box(0.55, 0.45, 0.5, dk, 9.2, 0.23, -11.9, { collide: false }); b.box(0.55, 0.5, 0.08, dk, 9.2, 0.7, -12.15, { collide: false }); // chair
    b.box(0.5, 0.03, 0.35, Mats.plain(0xe8e4d4, 0.9), 8.5, 0.84, -10.45, { collide: false }); // papers
    b.mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.06, 14), Mats.plain(0xd8d2c0, 0.9), 9.8, 0.85, -10.4); // plaster footprint cast
    b.box(0.12, 0.2, 0.26, Mats.plain(0xd8d2c0, 0.9), 9.9, 0.9, -10.4, { collide: false });
    const map = b.sign('BIGFOOT SIGHTINGS', 2.4, 1.3, 9.2, 1.8, -13.78, { w: 640, h: 340, bg: '#d8cfa8', fg: '#2a2418', border: '#5a3a22', sub: 'Blackwater · Camp 4 · The Bog', subColor: '#8a2a1e' });
    for (const [x, y] of [[8.4, 1.6], [9.1, 2.1], [9.8, 1.5], [10.1, 2.0]]) b.box(0.07, 0.07, 0.05, Mats.plain(0xc8241a, 0.5), x, y, -13.73, { collide: false, cast: false });
    b.sign("RILEY'S TOURS", 2.9, 0.84, 17.4, 2.0, -7.86, { w: 768, h: 220, bg: '#2f4a2a', fg: '#f4ead0', border: '#c9a24a', sub: 'jeep tours · ask Riley in the back', subColor: '#e8d8a8' });
    game.tourGuidePos = b.worldV(9.2, 0, -11.85);
    game.lightAnchors ||= []; game.lightAnchors.push({ name: 'corlanes_office', pts: [b.worldV(9, 2.9, -11), b.worldV(14, 2.9, -11)], color: 0xfff0d8, intensity: 7, dist: 9 });
    game.interact?.add(desk, { prompt: () => 'Riley: book a Riley\'s Tours trip [E]', action: () => game.tour?.openMenu(), range: 3, size: 2 });
  }
  // pictures: peaks over a lake, a topo map, a jumping trout; and a clock over the door
  const lake = (sky, far, near, water) => (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h * 0.6); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); const ridge = (c, y, a, k, s) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 4) x.lineTo(i, y * h - a * h * (Math.abs(Math.sin(i * k + s)) * 0.7 + Math.abs(Math.sin(i * k * 2.7 + s * 2)) * 0.3)); x.lineTo(w, h); x.fill(); }; ridge(far, 0.6, 0.36, 0.021, 1.2); ridge(near, 0.66, 0.16, 0.034, 0.4); x.fillStyle = water; x.fillRect(0, h * 0.66, w, h); x.fillStyle = 'rgba(255,255,255,0.18)'; for (let i = 0; i < 26; i++) x.fillRect((i * 67) % w, h * (0.68 + ((i * 0.37) % 1) * 0.3), 14 + (i * 13) % 40, 1.5); x.fillStyle = '#16261c'; for (let i = 0; i < 13; i++) { const tx = (i * 41) % w, th = h * (0.16 + ((i * 0.29) % 1) * 0.2); if (tx > w * 0.32 && tx < w * 0.7) continue; x.beginPath(); x.moveTo(tx - th * 0.2, h); x.lineTo(tx, h - th * 1.5); x.lineTo(tx + th * 0.2, h); x.fill(); } };
  const topo = (x, w, h) => { x.fillStyle = '#e6dcb8'; x.fillRect(0, 0, w, h); x.fillStyle = '#c4d2a0'; x.beginPath(); x.ellipse(w * 0.62, h * 0.4, w * 0.4, h * 0.34, 0.3, 0, 7); x.fill(); x.strokeStyle = 'rgba(138,90,48,0.6)'; for (const [cx, cy, n] of [[0.66, 0.36, 9], [0.24, 0.66, 7], [0.82, 0.8, 5]]) for (let i = 1; i <= n; i++) { x.beginPath(); for (let a = 0; a <= 6.4; a += 0.2) { const r = i * w * 0.034 * (1 + 0.18 * Math.sin(a * 3 + cx * 9) + 0.1 * Math.sin(a * 5 + i * 0.4)); x.lineTo(cx * w + Math.cos(a) * r * 1.2, cy * h + Math.sin(a) * r); } x.stroke(); } x.strokeStyle = '#4a86b8'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, h * 0.2); x.bezierCurveTo(w * 0.3, h * 0.3, w * 0.35, h * 0.6, w * 0.55, h); x.stroke(); x.strokeStyle = '#b8322a'; x.setLineDash([7, 4]); x.lineWidth = 2; x.beginPath(); x.moveTo(0, h * 0.86); x.lineTo(w * 0.5, h * 0.52); x.lineTo(w, h * 0.6); x.stroke(); x.setLineDash([]); };
  F.picture(-19.83, 3.3, 11.9, 1.7, 1.1, Math.PI / 2, lake(['#4a6a9a', '#f0c89a'], '#6a7a98', '#2f4a44', '#3a5a78')); F.picture(19.8, 2.6, 11.2, 1.9, 1.35, -Math.PI / 2, topo); F.picture(19.8, 2.5, -4.2, 2.1, 1.3, -Math.PI / 2, lake(['#2f5a8a', '#cfe0ea'], '#8a94a4', '#3a5a3a', '#4a7a94')); F.picture(3.9, 2.3, 13.83, 1.5, 1.0, Math.PI, lake(['#7a3a4a', '#f4b070'], '#5a4a6a', '#2a2a3a', '#6a4a5a'));
  { const cz = 13.8; b.cyl(0.3, 0.3, 0.05, dark, 0, 3.4, cz, { seg: 28, rx: Math.PI / 2, cast: false }); b.cyl(0.26, 0.26, 0.055, Mats.plain(0xf4eedc, 0.6), 0, 3.4, cz, { seg: 28, rx: Math.PI / 2, cast: false }); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; b.box(0.018, i % 3 ? 0.03 : 0.055, 0.006, iron, Math.sin(a) * 0.215, 3.4 + Math.cos(a) * 0.215, cz - 0.03, V).rotation.z = -a; } b.box(0.02, 0.15, 0.006, iron, 0.05, 3.45, cz - 0.033, V).rotation.z = -0.8; b.box(0.014, 0.2, 0.006, iron, -0.06, 3.47, cz - 0.036, V).rotation.z = 0.7; }
  F.finish();
  game.corlanes = {
    pos: b.worldV(0, 0, 0), door, origin: { x: X, y: Y, z: Z },
    w: (lx, lz) => b.worldV(lx, 0, lz),
    counter: b.worldV(16, 0, 6.5), register: b.worldV(14.6, 0, 7), bed: b.worldV(10.4, 0.1, 11.6), bed2: b.worldV(18.4, 0.1, -9.6),
    stove: b.worldV(-17.2, 0, 11.4), bowl: b.worldV(11.3, 0, 12.3), cashBed: b.worldV(-14.9, 0.1, 10.3), cashBowl: b.worldV(-13.9, 0, 11.3),
  };
  // Waypoint graph for Greg & Hank (local coords)
  const pts = {
    counter: [16, 6.5], ctrN: [16, -0.9], ctrS: [16.5, 11.5], endN: [11, -1.2], frontR: [10, 11], frontC: [1, 11.5], frontL: [-9, 11], stove: [-16.5, 11],
    clothes: [-16, 3], boots: [-14, -6.2], aisleW: [-11, 0], aisleA: [-5, -6.2], aisleAB: [-5, 6.5], aisleB: [1, -6.2], aisleBC: [1, 6.5], aisleC: [6.5, 1],
    tent: [6.3, -2], stockDoor: [14.25, -7], stockIn: [14.25, -9.6], desk: [16, -10], bed2: [18.2, -9.6], bed: [10.4, 11.6], bowl: [11.3, 12.2],
    cashBed: [-14.9, 10.3], cashSide: [-13.4, 9.6], cashBowl: [-13.9, 11.0],
    doorIn: [0, 12.8], doorOut: [0, 16.0], porchL: [-10, 15.8], porchR: [12, 15.8], lot1: [-12, 24], lot2: [10, 27], lot3: [22, 20], lot4: [0, 34],
  };
  const edges = [['counter', 'ctrN'], ['counter', 'ctrS'], ['ctrS', 'frontR'], ['ctrN', 'endN'], ['endN', 'aisleC'], ['endN', 'stockDoor'], ['stockDoor', 'stockIn'], ['stockIn', 'desk'], ['stockIn', 'bed2'],
    ['endN', 'tent'], ['tent', 'aisleC'], ['aisleC', 'aisleBC'], ['aisleC', 'aisleB'], ['aisleBC', 'frontR'], ['aisleBC', 'frontC'], ['aisleB', 'aisleA'], ['aisleB', 'aisleBC'], ['aisleA', 'aisleAB'], ['aisleA', 'boots'],
    ['aisleAB', 'frontC'], ['aisleAB', 'frontL'], ['aisleW', 'aisleA'], ['aisleW', 'aisleAB'], ['aisleW', 'clothes'], ['clothes', 'boots'], ['clothes', 'frontL'], ['frontL', 'stove'], ['frontL', 'frontC'], ['frontC', 'frontR'],
    ['frontR', 'bed'], ['frontR', 'bowl'], ['frontC', 'doorIn'], ['doorIn', 'doorOut'], ['doorOut', 'porchL'], ['doorOut', 'porchR'], ['doorOut', 'lot1'], ['doorOut', 'lot2'], ['lot2', 'lot3'], ['lot1', 'lot4'], ['lot2', 'lot4'], ['aisleB', 'tent'],
    ['stove', 'cashBed'], ['frontL', 'cashBed'], ['frontL', 'cashSide'], ['cashSide', 'cashBed'], ['frontL', 'cashBowl'], ['cashBowl', 'cashBed']];
  const nodes = {}; for (const [k, [lx, lz]] of Object.entries(pts)) nodes[k] = { id: k, p: b.worldV(lx, 0, lz), n: [] };
  for (const [a, c] of edges) { nodes[a].n.push(c); nodes[c].n.push(a); }
  game.corlanes.nodes = nodes;
  return b.group;
}

export function findPath(nodes, from, to) {
  const q = [from], prev = { [from]: null };
  while (q.length) { const c = q.shift(); if (c === to) break; for (const n of nodes[c].n) if (!(n in prev)) { prev[n] = c; q.push(n); } }
  if (!(to in prev)) return [to];
  const path = []; let c = to; while (c) { path.unshift(c); c = prev[c]; } return path;
}
export function nearestNode(nodes, p, filter = null) {
  let best = null, bd = 1e9; for (const n of Object.values(nodes)) { if (filter && !filter(n)) continue; const d = Math.hypot(n.p.x - p.x, n.p.z - p.z); if (d < bd) { bd = d; best = n.id; } } return best;
}
