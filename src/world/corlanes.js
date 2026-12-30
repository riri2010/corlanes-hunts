// CORLANES SPORTING GOODS — fully walkable store with physical merchandise.
import * as THREE from 'three';
import { Builder, Mats, SlidingDoor, HingedDoor, boxGeo } from './buildings.js';
import { makeItemModel } from '../data/itemModels.js';
import { Tex } from '../core/textures.js';
import { buildTrophyWall } from './trophywall.js';

export function buildMount(kind, scale = 1) { // wall trophy mount (head + antlers on a plaque), faces +z
  const g = new THREE.Group();
  const plaque = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.32 * scale, 0.06, 16), Mats.wood(0x5a3a22)); plaque.rotation.x = Math.PI / 2; g.add(plaque);
  const furC = kind === 'moose' ? 0x3a2a1e : kind === 'elk' ? 0x7a5a3a : kind === 'bear' ? 0x1a1612 : 0x7a6248;
  const fur = new THREE.MeshStandardMaterial({ map: Tex.fur(furC, 3), roughness: 0.95 });
  const neck = new THREE.Mesh(new THREE.SphereGeometry(0.28 * scale, 12, 10), fur); neck.scale.set(1, 1.1, 1.3); neck.position.z = 0.2 * scale; g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2 * scale, 12, 10), fur); head.scale.set(0.9, 0.9, kind === 'moose' ? 2.1 : 1.6); head.position.set(0, -0.08 * scale, 0.55 * scale); head.rotation.x = 0.35; g.add(head);
  const eyeM = Mats.plain(0x050505, 0.1);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025 * scale, 6, 6), eyeM); eye.position.set(s * 0.15 * scale, 0.0, 0.6 * scale); g.add(eye);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06 * scale, 0.18 * scale, 6), fur); ear.position.set(s * 0.17 * scale, 0.14 * scale, 0.45 * scale); ear.rotation.z = -s * 1.0; g.add(ear);
  }
  const am = Mats.plain(0xcbbd9c, 0.8);
  if (kind === 'moose') for (const s of [-1, 1]) {
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.62 * scale, 0.05 * scale, 0.32 * scale), am); palm.position.set(s * 0.5 * scale, 0.22 * scale, 0.4 * scale); palm.rotation.set(0.1, s * 0.2, s * 0.35); g.add(palm);
    for (let k = 0; k < 5; k++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.025 * scale, 0.16 * scale, 5), am); t.position.set(s * (0.3 + k * 0.1) * scale, 0.34 * scale + k * 0.02, 0.32 * scale); g.add(t); }
  } else if (kind === 'elk' || kind === 'deer') {
    const sz = kind === 'elk' ? 1 : 0.55;
    for (const s of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * scale, 0.035 * scale, 1.0 * scale * sz, 6), am); beam.position.set(s * 0.25 * scale * sz, 0.5 * scale * sz, 0.25 * scale); beam.rotation.set(-0.5, 0, s * 0.45); g.add(beam);
      for (let k = 0; k < (kind === 'elk' ? 6 : 4); k++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.008 * scale, 0.018 * scale, 0.3 * scale * sz, 5), am); t.position.set(s * (0.15 + k * 0.07) * scale * sz, (0.25 + k * 0.13) * scale * sz, (0.35 - k * 0.04) * scale); t.rotation.set(0.6, 0, s * -0.2); g.add(t); }
    }
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function buildCorlanes(game, parent) {
  const b = new Builder(game, parent); const T = game.terrain;
  const X = 40, Z = 195, Y = T.townH + 0.28;
  b.begin(X, Y, Z, 0, 'Corlanes Sporting Goods');
  game.storeSpot = b.worldV(0, 0, 23.5); game.storeLook = b.worldV(0, 0, 13); // quick-travel spot in the lot, facing the front door
  const H = 6, ext = Mats.siding(0x5b3a26), inner = Mats.siding(0xa88a62), trim = Mats.paint(0x1f3a2a);
  const place = (id, lx, ly, lz, ry = 0, s = 1) => {
    const m = makeItemModel(id); m.position.set(lx, ly, lz); m.rotation.y = ry; m.scale.setScalar(s); b.group.add(m);
    game.shop?.registerShelfItem(m, id); return m;
  };

  // ---------- shell
  b.foundation(-20.3, -14.3, 20.3, 14.3, 3);
  b.floor(-20, -14, 20, 14, 0, Mats.planks(0x9c7650));
  b.wall(-20, 14, 20, 14, H, ext, [{ c: 20, w: 3.4, y0: 0, y1: 2.8 }, { c: 8.5, w: 11, y0: 0.7, y1: 3.3, glass: true }, { c: 31.5, w: 11, y0: 0.7, y1: 3.3, glass: true }]);
  b.wall(-20, -14, 20, -14, H, ext, [{ c: 5, w: 1.1, y0: 0, y1: 2.2 }]);
  b.wall(-20, -14, -20, 14, H, ext, [{ c: 22, w: 3, y0: 1.4, y1: 2.6, glass: true }]);
  b.wall(20, -14, 20, 14, H, ext);
  // interior panelling (lighter wood) on inside faces
  b.box(39.4, H, 0.04, inner, 0, H / 2, -13.85, { collide: false, cast: false }); b.box(0.04, H, 27.6, inner, 19.85, H / 2, 0, { collide: false, cast: false });
  b.wall(-20, -8, 20, -8, 3.4, inner, [{ c: 34.25, w: 1.6, y0: 0, y1: 2.3 }], { thick: 0.15 });
  b.box(40, 2.6, 0.15, inner, 0, 3.4 + 1.3, -8, { collide: false, cast: false });
  // ceiling + roof
  b.box(40, 0.05, 28, Mats.plain(0xd8d0bf, 0.9), 0, H - 0.03, 0, { collide: false, cast: false });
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
  for (const lx of [-12, -4, 4, 12]) for (const lz of [-4, 3, 10]) b.box(2.4, 0.08, 0.35, Mats.emissive(0xfff4dd, 1.4), lx, H - 0.1, lz, { collide: false, cast: false });
  game.lightAnchors ||= [];
  game.lightAnchors.push({ name: 'corlanes', pts: [b.worldV(-11, 4.8, 4), b.worldV(6, 4.8, 5), b.worldV(-6, 4.8, -4), b.worldV(15, 4.6, 5)], color: 0xfff0d8, intensity: 14, dist: 22 });

  // ---------- checkout counter + optics case
  b.box(1.0, 1.0, 6, Mats.wood(0x6a4a2c), 13, 0.5, 7, {});
  b.box(1.2, 0.06, 6.2, Mats.wood(0x4a3220), 13, 1.03, 7, { collide: false });
  b.box(1.0, 0.45, 4, Mats.wood(0x4a3220), 13, 0.22, 2, {}); // optics case base
  const glassTop = b.box(1.0, 0.55, 4, Mats.glass(), 13, 0.72, 2, { collide: true, cast: false }); glassTop.renderOrder = 2;
  b.box(0.9, 0.02, 3.8, Mats.plain(0x5a1a1a, 0.9), 13, 0.47, 2, { collide: false, cast: false });
  place('binos_8x42', 13, 0.48, 0.8, -Math.PI / 2); place('binos_10x42', 13, 0.48, 2.0, -Math.PI / 2); place('rangefinder', 13, 0.48, 3.1, -Math.PI / 2);
  // register, radio, coffee + wraps
  b.box(0.45, 0.25, 0.4, Mats.plain(0x2a2a2a, 0.4, 0.3), 13.1, 1.19, 7, { collide: false });
  b.box(0.35, 0.18, 0.05, Mats.emissive(0x2a8a4a, 0.6), 12.9, 1.4, 7, { collide: false, cast: false }).rotation.y = -Math.PI / 2;
  const radio = b.box(0.36, 0.2, 0.16, Mats.plain(0x5a3a22, 0.5), 13.2, 1.16, 9.2, { collide: false }); b.cyl(0.004, 0.004, 0.5, Mats.plain(0x999999, 0.3, 0.8), 13.3, 1.5, 9.2, { seg: 4, rz: 0.4 });
  game.storeRadio = { pos: b.worldV(13.2, 1.2, 9.2), mesh: radio };
  place('coffee', 12.8, 1.06, 9.7, -Math.PI / 2); place('coffee', 12.8, 1.06, 9.95, -Math.PI / 2); place('wrap', 12.9, 1.06, 4.6, 0); place('wrap', 12.9, 1.06, 4.9, 0.3); place('jerky', 12.85, 1.06, 5.4, 0.2);
  b.sign('CHECKOUT · LICENCES', 4, 0.55, 12.6, 3.3, 7, { w: 512, h: 80, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' }, -Math.PI / 2);
  // gun rack wall (behind counter — ask Greg)
  b.box(0.3, 2.6, 8, Mats.wood(0x4a3220), 19.7, 2.3, 4.5, { collide: false });
  ['rifle_3006', 'rifle_308', 'rifle_300wm', 'rifle_243', 'shotgun_12', 'rifle_3030', 'muzzle_flint'].forEach((id, i) => { const m = makeItemModel(id); m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.set(19.45, 2.2, 1.4 + i * 1.0); b.group.add(m); });
  ['pistol_9mm', 'revolver_357', 'revolver_44', 'muzzle_capball'].forEach((id, i) => { const m = makeItemModel(id); m.rotation.set(0, 0, 0); m.position.set(19.35, 3.1, 1.8 + i * 1.3); b.group.add(m); }); b.box(0.35, 0.03, 6, Mats.wood(0x5a3a22), 19.4, 3.0, 4.5, { collide: false });
  const bow = makeItemModel('bow_compound'); bow.position.set(19.45, 3.3, 8.2); bow.rotation.y = Math.PI / 2; b.group.add(bow);
  for (let i = 0; i < 4; i++) b.box(0.45, 0.03, 7, Mats.wood(0x5a3a22), 19.5, 0.4 + i * 0.32, 4.5, { collide: false });
  ['ammo_3006', 'ammo_308', 'ammo_300wm', 'ammo_243', 'shells_steel', 'shells_upland', 'arrows'].forEach((id, i) => { for (let k = 0; k < 3; k++) { const m = makeItemModel(id); m.position.set(19.45, 0.42 + (k % 2) * 0.32, 1.6 + i * 0.95 + k * 0.14); m.rotation.y = -Math.PI / 2; b.group.add(m); } });
  b.sign('FIREARMS & AMMUNITION · ASK AT COUNTER', 6.5, 0.5, 19.5, 4.1, 4.5, { w: 1024, h: 80, bg: '#2a1f16', fg: '#e8d8b0', border: '#c9a24a' }, -Math.PI / 2);
  const moose = buildMount('moose', 1.3); moose.position.set(19.55, 4.6, 4.5); moose.rotation.y = -Math.PI / 2; b.group.add(moose);

  // ---------- gondola aisles
  const gondola = (cx, cz, L, west, east, title) => {
    b.box(1.1, 0.14, L, Mats.plain(0x3a3a3a, 0.6, 0.3), cx, 0.07, cz, { collide: false });
    b.box(0.06, 1.9, L, Mats.plain(0x8a8a82, 0.5, 0.4), cx, 0.95, cz, { collide: false });
    b.collider(cx, 1, cz, 1.15, 2, L);
    const levels = [0.16, 0.62, 1.08, 1.52];
    for (const y of levels) b.box(1.1, 0.03, L, Mats.plain(0x6a6a64, 0.5, 0.4), cx, y, cz, { collide: false, cast: false });
    for (const [list, side] of [[west, -1], [east, 1]]) {
      list.forEach((id, i) => {
        const row = levels[1 + (i % 3)] + 0.016; const n = Math.ceil(list.length / 3); const slot = Math.floor(i / 3);
        const along = cz - L / 2 + (slot + 0.5) * (L / n);
        for (let k = 0; k < 2; k++) place(id, cx + side * 0.3, row, along + (k - 0.5) * Math.min(0.5, L / n * 0.45), side > 0 ? Math.PI / 2 : -Math.PI / 2);
      });
    }
    b.sign(title, 3.4, 0.5, cx, 3.2, cz, { w: 512, h: 76, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' }, Math.PI / 2);
    b.cyl(0.01, 0.01, 2.6, Mats.plain(0x555555), cx, 4.7, cz - 1.5); b.cyl(0.01, 0.01, 2.6, Mats.plain(0x555555), cx, 4.7, cz + 1.5);
  };
  gondola(-8, 0, 10, ['knife', 'saw', 'butcher_kit', 'game_bags', 'scent_spray', 'cover_scent', 'headlamp', 'firstaid', 'bearspray'], ['call_elk_bugle', 'call_elk_cow', 'call_moose', 'call_deer_grunt', 'call_rattle', 'call_duck', 'call_goose', 'call_predator'], 'CALLS & HUNTING GEAR');
  gondola(-2, 0, 10, ['stove_camp', 'lantern', 'axe', 'firestarter', 'bottle', 'filter', 'bag_sleep'], ['jerky', 'granola', 'chili', 'water', 'jerky', 'granola'], 'CAMPING & FOOD');
  gondola(4, 0, 10, ['tackle', 'lures', 'lures', 'tackle'], ['trail_cam', 'decoys_duck', 'trail_cam', 'game_bags'], 'FISHING · TRAIL CAMS');
  // floor items near gondola ends
  place('firewood', -2, 0, -5.8); place('firewood', -1.4, 0, -5.8, 0.4); place('jerrycan', 4.4, 0, -5.8); place('ground_blind', 3.6, 0.1, -5.8);

  // ---------- clothing (west wall rail)
  b.box(0.08, 0.08, 17, Mats.plain(0x777777, 0.3, 0.8), -19.3, 1.95, 3.5, { collide: false });
  b.collider(-19.2, 1, 3.5, 0.9, 2, 17);
  ['jacket_camo', 'jacket_camo', 'jacket_wool', 'jacket_wool', 'jacket_parka', 'jacket_parka', 'jacket_rain', 'jacket_rain', 'vest_orange', 'vest_orange', 'pants_camo', 'pants_camo', 'pants_bibs', 'pants_bibs', 'pants_wool', 'pants_wool']
    .forEach((id, i) => place(id, -19.25, 1.93, -4.5 + i * 1.05, Math.PI / 2));
  b.sign('HUNTING APPAREL', 4, 0.6, -19.6, 3.4, 3.5, { w: 512, h: 76, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' }, Math.PI / 2);
  // hat & glove table
  b.box(2.2, 0.8, 1.2, Mats.wood(0x6a4a2c), -14, 0.4, 8, {});
  ['hat_toque', 'hat_orange', 'hat_cap', 'hat_cap', 'gloves', 'gloves'].forEach((id, i) => place(id, -14.7 + (i % 3) * 0.7, 0.8, 7.75 + Math.floor(i / 3) * 0.5, 0));
  // western hat stand: round pine table with cowboy hats
  b.cyl(0.6, 0.6, 0.05, Mats.wood(0x8a6238), -17.3, 0.86, 8.4, { seg: 20 }); b.cyl(0.08, 0.14, 0.84, Mats.wood(0x6a4a2c), -17.3, 0.42, 8.4, { seg: 10 });
  b.collider(-17.3, 0.5, 8.4, 1.1, 1, 1.1);
  [['hat_cowboy_felt', -17.55, 8.15, 0.3], ['hat_cowboy_brown', -17.0, 8.2, -0.4], ['hat_cowboy_black', -17.6, 8.68, 2.6], ['hat_cowboy_straw', -17.05, 8.7, 1.9]].forEach(([id, x, z, r]) => place(id, x, 0.885, z, r));
  b.cyl(0.015, 0.015, 0.62, Mats.plain(0x555555, 0.4, 0.7), -17.3, 1.17, 8.4, { seg: 6 });
  b.sign('WESTERN HATS', 1.4, 0.3, -17.3, 1.6, 8.4, { w: 384, h: 80, bg: '#5a3a22', fg: '#f4ead0', border: '#c9a24a' }, Math.PI / 2);
  // wood stove corner
  b.box(0.9, 0.8, 0.7, Mats.plain(0x1a1a1a, 0.6, 0.6), -18.6, 0.4, 12.6, {}); b.cyl(0.1, 0.1, 5.2, Mats.plain(0x1a1a1a, 0.5, 0.6), -18.6, 3.4, 12.6);
  b.box(0.3, 0.2, 0.05, Mats.emissive(0xff7a2a, 2), -18.6, 0.45, 12.95, { collide: false, cast: false });
  game.stoveFire = b.worldV(-18.6, 0.6, 12.6);
  // bear rug
  const rug = b.mesh(new THREE.CircleGeometry(1.2, 10), new THREE.MeshStandardMaterial({ map: Tex.fur(0x1c1814, 5), roughness: 1 }), -6, 0.012, 10, { rx: -Math.PI / 2, cast: false }); rug.scale.set(1.3, 1, 1);

  // ---------- boots + packs (back wall)
  for (let i = 0; i < 3; i++) b.box(10, 0.04, 0.45, Mats.wood(0x7a5a3a), -14, 0.35 + i * 0.5, -7.65, { collide: false });
  b.collider(-14, 1, -7.65, 10, 2, 0.5);
  ['boots_leather', 'boots_pac', 'boots_rubber', 'waders', 'boots_leather', 'boots_pac', 'boots_rubber', 'boots_leather', 'waders'].forEach((id, i) => place(id, -18 + (i % 4) * 2.4 + Math.floor(i / 4) * 0.8, 0.37 + Math.floor(i / 4) * 0.5, -7.65, 0));
  // more boots on the top tier, a hat & glove shelf above, and a second apparel rail on the partition wall
  ['boots_cowboy', 'boots_work', 'boots_hiking'].forEach((id, k) => place(id, -14.6 + k * 1.4, 1.37, -7.65, 0));
  b.box(10, 0.04, 0.45, Mats.wood(0x7a5a3a), -14, 1.85, -7.65, { collide: false });
  ['hat_beanie', 'hat_trapper', 'hat_cap_camo', 'hat_cap_blaze', 'hat_toque', 'hat_cap', 'gloves_leather', 'gloves_mitts'].forEach((id, k) => place(id, -18.5 + k * 1.1, 1.87, -7.65, 0));
  b.box(11, 0.08, 0.08, Mats.plain(0x777777, 0.3, 0.8), 7.3, 1.95, -7.2, { collide: false }); b.collider(7.3, 1, -7.2, 11, 2, 0.9);
  ['jacket_denim', 'jacket_flannel', 'jacket_leather', 'jacket_down', 'jacket_blaze', 'jacket_softshell', 'vest_camo', 'vest_leather', 'vest_down', 'pants_jeans', 'pants_canvas', 'pants_rain', 'pants_snow']
    .forEach((id, i) => place(id, 2.4 + i * 0.82, 1.93, -7.2, 0));
  b.sign('WORK, WESTERN & WINTER WEAR', 5.4, 0.55, 7.3, 3.0, -7.85, { w: 768, h: 76, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' });  b.sign('BOOTS & WADERS', 3.5, 0.5, -14, 2.6, -7.85, { w: 512, h: 76, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' });
  b.box(7, 2, 0.06, Mats.plain(0x8a7a60), -3, 1.6, -7.85, { collide: false });
  ['pack_day', 'pack_hunt', 'pack_frame', 'pack_day', 'pack_hunt'].forEach((id, i) => place(id, -6 + i * 1.5, 0.8 + (i % 2) * 0.05, -7.65, 0));
  b.collider(-3, 1, -7.65, 7, 2, 0.5);
  b.sign('PACKS', 2, 0.5, -3, 2.9, -7.8, { w: 256, h: 64, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' });

  // ---------- camping display: pitched tent, chairs, tree stand pole, coolers, rods
  const tent = b.mesh(new THREE.SphereGeometry(1.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3f6b4a, roughness: 0.85, side: THREE.DoubleSide }), 8.5, 0, -4.8); tent.scale.set(1.3, 0.85, 1);
  b.collider(8.5, 0.6, -4.8, 3.6, 1.2, 2.8);
  b.box(0.7, 1.1, 0.04, Mats.plain(0x1f3a2a), 8.5, 0.55, -3.4, { collide: false });
  place('tent_dome', 6.6, 0.1, -2.6, 0.3); place('tent_dome', 7.2, 0.1, -2.5, -0.2); place('bag_sleep', 10.4, 0, -2.6); place('lantern', 9.6, 0, -3);
  b.cyl(0.25, 0.3, 5.9, Mats.plain(0x5a4632), 11, 2.95, -1.2, { collide: true }); place('tree_stand', 11, 1.6, -0.82, 0); place('trail_cam', 11, 1.1, -0.92, 0);
  b.sign('CAMP & STANDS', 3, 0.5, 8.5, 3.0, -7.85, { w: 512, h: 76, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' });
  place('cooler_50', 5, 0, 12.4); place('cooler_50', 5.9, 0, 12.4, 0.1); place('cooler_110', 7.3, 0, 12.4); place('cooler_110', 8.95, 0, 12.4, -0.05);
  b.collider(7, 0.4, 12.4, 5, 0.8, 0.7);
  b.sign('COOLERS', 2, 0.45, 7, 3.6, 13.75, { w: 256, h: 64, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' }, Math.PI);
  b.box(1.2, 0.1, 0.6, Mats.wood(0x5a3a22), 8.2, 0.05, 6, { collide: false }); b.collider(8.2, 1, 6, 1.2, 2, 0.6);
  ['rod_spin', 'rod_spin', 'rod_fly', 'rod_fly'].forEach((id, i) => { const m = place(id, 7.8 + i * 0.27, 0.05, 6, 0); m.rotation.z = 0.04; });
  // trophy mounts + decor
  const elk = buildMount('elk', 1.2); elk.position.set(-19.6, 4.4, 3.5); elk.rotation.y = Math.PI / 2; b.group.add(elk);
  const deer = buildMount('deer', 1.0); deer.position.set(-4, 4.5, -7.85); b.group.add(deer);
  const bear = buildMount('bear', 1.0); bear.position.set(8, 4.5, -7.85); b.group.add(bear);
  buildTrophyWall(game, b, -9.5, 2.35, 13.86); // Monster Wall: framed monster photos Greg has bought
  // bulletin board (job contracts)
  const board = b.plane(1.6, 1.2, new THREE.MeshStandardMaterial({ map: Tex.cork(), roughness: 0.9 }), -3.8, 1.7, 13.84, Math.PI);
  game.interact?.add(board, { prompt: () => 'Read the community board [E]', action: () => game.jobs?.openBoard(), range: 2.6 });
  // Hank's bed + bowl
  const bed = b.mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.16, 16), Mats.plain(0x7a2a22, 0.95), 10.4, 0.08, 11.6); bed.castShadow = false;
  b.mesh(new THREE.TorusGeometry(0.5, 0.1, 6, 16), Mats.plain(0x6a241e, 0.95), 10.4, 0.16, 11.6, { rx: -Math.PI / 2 });
  b.mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.07, 12), Mats.plain(0xb0b4b8, 0.3, 0.8), 11.5, 0.035, 12.6);
  b.sign('HANK', 0.5, 0.14, 10.4, 0.3, 12.25, { w: 256, h: 72, bg: '#c9a24a', fg: '#1e1e1e', border: null });
  // Cash's bed by the woodstove: a big flat orthopedic cushion, old blanket and his own bowl
  b.box(1.3, 0.14, 0.95, Mats.plain(0x4a5a3a, 0.95), -14.9, 0.07, 10.3, { collide: false }).castShadow = false;
  b.box(1.0, 0.03, 0.7, Mats.plain(0x8a3a2a, 1), -15.0, 0.155, 10.25, { collide: false, ry: 0.25 }).castShadow = false;
  b.mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.07, 12), Mats.plain(0xb0b4b8, 0.3, 0.8), -13.9, 0.035, 11.3);
  b.sign('CASH', 0.5, 0.14, -14.9, 0.3, 10.83, { w: 256, h: 72, bg: '#2a2a2a', fg: '#e8dcc0', border: null });
  // welcome mat
  b.mesh(new THREE.PlaneGeometry(3, 1.4), Mats.plain(0x2a3a2a, 1), 0, 0.012, 12.9, { rx: -Math.PI / 2, cast: false });

  // ---------- stock room
  for (let i = 0; i < 3; i++) {
    b.box(5, 2.4, 0.6, Mats.plain(0x5a5a5a, 0.5, 0.5), -14 + i * 7, 1.2, -13.4, {});
    for (let k = 0; k < 8; k++) b.box(0.6, 0.4, 0.45, Mats.plain(0xb08a5a, 0.9), -16 + i * 7 + (k % 4) * 1.2, 0.3 + Math.floor(k / 4) * 1.0, -13.3, { collide: false });
  }
  b.box(1.6, 0.75, 0.8, Mats.wood(0x6a4a2c), 16, 0.375, -11, {}); b.box(0.5, 0.35, 0.05, Mats.plain(0x222222), 16, 0.95, -11.2, { collide: false });
  b.mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.14, 14), Mats.plain(0x2a4a6a, 0.95), 18.4, 0.07, -9.6);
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
    b.sign("RILEY'S TOURS", 2.6, 0.75, 9.5, 1.95, -7.86, { w: 768, h: 220, bg: '#2f4a2a', fg: '#f4ead0', border: '#c9a24a', sub: 'jeep tours · ask Riley in the back', subColor: '#e8d8a8' });
    game.tourGuidePos = b.worldV(9.2, 0, -11.85);
    game.lightAnchors ||= []; game.lightAnchors.push({ name: 'corlanes_office', pts: [b.worldV(9, 2.9, -11), b.worldV(14, 2.9, -11)], color: 0xfff0d8, intensity: 7, dist: 9 });
    game.interact?.add(desk, { prompt: () => 'Riley: book a Riley\'s Tours trip [E]', action: () => game.tour?.openMenu(), range: 3, size: 2 });
  }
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
