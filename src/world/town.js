// Fireweed Flats: dealership, fuel station, motel, grain elevator, houses, power lines.
import * as THREE from 'three';
import { Builder, Mats, SlidingDoor, HingedDoor, boxGeo } from './buildings.js';
import { Tex } from '../core/textures.js';
import { makeItemModel } from '../data/itemModels.js';
import { mulberry32 } from '../core/utils.js';

export function buildDealership(game, parent) {
  const b = new Builder(game, parent); const T = game.terrain;
  const Y = T.townH + 0.25;
  b.begin(200, Y, 330, Math.PI, 'Northern Ridge Powersports & Auto');
  const H = 7, ext = Mats.metal(0x8a9298), dark = Mats.metal(0x2c3e50);
  b.foundation(-18.3, -12.3, 30.3, 12.3, 3);
  b.floor(-18, -12, 18, 12, 0, Mats.showroom(), { tile: 3 });
  b.floor(18, -12, 30, 4, 0, Mats.concrete(0x8c8a85));
  b.wall(-18, 12, 18, 12, H, dark, [{ c: 8, w: 12, y0: 0.3, y1: 5.6, glass: true }, { c: 18, w: 3.4, y0: 0, y1: 3 }, { c: 28, w: 12, y0: 0.3, y1: 5.6, glass: true }]);
  b.wall(-18, -12, 18, -12, H, ext, [{ c: 30, w: 1.2, y0: 0, y1: 2.2 }]);
  b.wall(-18, -12, -18, 12, H, ext, [{ c: 12, w: 8, y0: 1.2, y1: 4.5, glass: true }]);
  b.wall(18, 4, 18, 12, H, ext);
  b.wall(18, -12, 18, 4, H, ext, [{ c: 8, w: 1.2, y0: 0, y1: 2.2 }]);
  // service bay
  b.wall(18, -12, 30, -12, 5.5, ext); b.wall(30, -12, 30, 4, 5.5, ext); b.wall(18, 4, 30, 4, 5.5, ext, [{ c: 6, w: 5, y0: 0, y1: 4.2 }]);
  const roll = b.box(5, 4.2, 0.1, Mats.metal(0xb8bcc0), 24, 2.1 + 2.0, 4.05, { collide: false }); // rolled up halfway
  b.box(12.6, 0.3, 16.6, Mats.metal(0x5d6b5f), 24, 5.65, -4, { collide: false });
  b.box(36.6, 0.35, 24.6, Mats.metal(0x3a3f44), 0, H + 0.17, 0, { collide: false });
  b.box(36, 0.05, 24, Mats.plain(0xe8e8e4, 0.9), 0, H - 0.03, 0, { collide: false, cast: false });
  b.box(37, 2.2, 0.4, dark, 0, H + 1.1, 12.2, { collide: false });
  b.sign('NORTHERN RIDGE', 18, 1.9, 0, H + 1.1, 12.45, { w: 1024, h: 200, bg: '#22313f', fg: '#ffffff', border: '#e8772e', sub: 'POWERSPORTS & AUTO', subColor: '#e8a050', glow: true });
  b.sign('SALES · SERVICE · PARTS · TACK', 10, 0.6, 0, 6.0, 12.25, { w: 1024, h: 64, bg: '#e8772e', fg: '#1b120b', border: null });
  const door = new SlidingDoor(b, 0, 12, 3.4, 3); (game.slidingDoors ||= []).push(door);
  door.onOpen = () => { if (game.player && Math.hypot(game.player.pos.x - door.pos.x, game.player.pos.z - door.pos.z) < 4) game.audio?.chime(door.pos, 1.3); };
  new HingedDoor(b, 18, -4, 1.2, 2.2, { alongX: false, name: 'Service door' });
  b.interior(-18, -12, 18, 12, -0.5, H, 'Northern Ridge showroom', 'tile', { store: 'dealer', warm: true });
  b.interior(18, -12, 30, 4, -0.5, 5.5, 'Service bay', 'concrete', { warm: true });
  for (const lx of [-12, -4, 4, 12]) for (const lz of [-6, 2, 9]) b.box(1.8, 0.08, 1.8, Mats.emissive(0xffffff, 1.2), lx, H - 0.1, lz, { collide: false, cast: false });
  game.lightAnchors.push({ name: 'dealer', pts: [b.worldV(-9, 5.5, 2), b.worldV(9, 5.5, 2), b.worldV(0, 5.5, -7), b.worldV(24, 4.5, -4)], color: 0xffffff, intensity: 16, dist: 24 });
  // sales desk
  b.box(3, 0.95, 1, Mats.plain(0xe8e8e4, 0.4), 10, 0.475, 1, {}); b.box(3.2, 0.05, 1.2, Mats.plain(0x22313f, 0.3), 10, 0.97, 1, { collide: false });
  b.box(0.5, 0.35, 0.05, Mats.plain(0x111111), 10.5, 1.2, 0.8, { collide: false });
  b.box(0.6, 0.9, 0.6, Mats.plain(0x1a1a1a), 9, 0.45, -0.4, { collide: false }); // chair
  // service counter + parts
  b.box(6, 1.0, 0.9, Mats.plain(0x22313f, 0.5), 11, 0.5, -9, {});
  b.sign('PARTS & SERVICE', 4, 0.6, 11, 3, -11.8, { w: 512, h: 80, bg: '#22313f', fg: '#fff', border: '#e8772e' });
  const bell = b.mesh(new THREE.SphereGeometry(0.07, 10, 6, 0, 6.3, 0, 1.6), Mats.plain(0xc8a84a, 0.3, 0.8), 11, 1.03, -9);
  game.interact?.add(bell, { prompt: () => 'Service desk: repairs & customizing [E]', action: () => game.dealer?.openService(), range: 2.6 });
  for (let i = 0; i < 3; i++) b.box(5, 0.04, 0.5, Mats.plain(0x666666, 0.5, 0.5), -12, 0.5 + i * 0.6, -11.6, { collide: false });
  b.collider(-12, 1, -11.6, 5, 2, 0.6);
  for (let i = 0; i < 9; i++) { const helmet = b.mesh(new THREE.SphereGeometry(0.16, 12, 10), Mats.plain([0xc8302a, 0x2a2a2a, 0xe8772e, 0x2a5aa0, 0xe8e8e8][i % 5], 0.25, 0.1), -14 + (i % 3) * 2, 0.7 + Math.floor(i / 3) * 0.6, -11.6); helmet.scale.set(1, 1.05, 1.2); }
  b.sign('HELMETS & GEAR', 3, 0.5, -12, 2.6, -11.8, { w: 512, h: 80, bg: '#22313f', fg: '#fff', border: '#e8772e' });
  // tack corner
  b.box(1.0, 1.0, 0.4, Mats.wood(0x5a3a22), -15, 0.5, -3, {});
  const saddle = b.mesh(new THREE.SphereGeometry(0.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), Mats.plain(0x6a3a1a, 0.6), -15, 1.0, -3); saddle.scale.set(0.8, 0.5, 1.3);
  game.interact?.add(saddle, { prompt: () => 'Tack & horse supplies [E]', action: () => game.dealer?.openTack(), range: 2.6 });
  for (let i = 0; i < 3; i++) b.box(1.1, 0.5, 0.5, Mats.plain(0xc8b05a, 1), -16.2, 0.25 + Math.floor(i / 2) * 0.5, 1 + (i % 2) * 0.6, { collide: true });
  b.sign('TACK & FEED', 2.6, 0.5, -17.8, 2.6, -1, { w: 512, h: 80, bg: '#5a3a22', fg: '#f4ead0', border: '#c9a24a' }, Math.PI / 2);
  // posters
  b.plane(1.8, 2.5, new THREE.MeshStandardMaterial({ map: Tex.poster('BUILT FOR THE BACKCOUNTRY', 'Side-by-sides\nin stock now\nAsk Dale'), roughness: 0.7 }), -6, 3.2, -11.84);
  b.plane(1.8, 2.5, new THREE.MeshStandardMaterial({ map: Tex.poster('WINTER IS COMING', 'Snowmobiles\nPowder 850\nPre-season deals', { bg: '#22313f' }), roughness: 0.7 }), 3, 3.2, -11.84);
  // outdoor lot
  b.box(80, 0.1, 34, Mats.asphalt(), -12, -0.2, 29, { collide: false, cast: false, walk: true }); b.noGrass(-52.5, 11.5, 28.5, 46.5);
  for (const [lx, lz] of [[-30, 20], [-30, 40], [12, 40], [-8, 44]]) { b.cyl(0.12, 0.15, 8, Mats.plain(0x555555, 0.5, 0.5), lx, 4, lz, { collide: true }); b.box(1.2, 0.2, 0.5, Mats.emissive(0xfff4dd, 1.0), lx, 8, lz, { collide: false }); }
  // pennant flags
  const pts = []; for (let i = 0; i <= 20; i++) pts.push(b.worldV(-44 + i * 3, 4.5 - Math.sin(i / 20 * Math.PI) * 0.8 - 0.4 * (i % 2), 46));
  for (let i = 0; i < 20; i++) { const a = pts[i], c = pts[i + 1]; const f = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 3), Mats.plain([0xe8772e, 0x2a5aa0, 0xe8e8e8, 0xc8302a][i % 4])); f.position.copy(a).lerp(c, 0.5); f.position.y -= 0.45; f.rotation.x = Math.PI; parent.add(f); }
  // corral (horses)
  const fence = Mats.wood(0x7a5a3a);
  const cx0 = -46, cx1 = -24, cz0 = -10, cz1 = 10;
  for (let x = cx0; x <= cx1; x += 2.75) for (const z of [cz0, cz1]) b.box(0.15, 1.5, 0.15, fence, x, 0.75, z, { collide: false });
  for (let z = cz0; z <= cz1; z += 2.5) for (const x of [cx0, cx1]) b.box(0.15, 1.5, 0.15, fence, x, 0.75, z, { collide: false });
  for (const y of [0.6, 1.2]) { b.box(cx1 - cx0, 0.1, 0.06, fence, (cx0 + cx1) / 2, y, cz0); b.box(cx1 - cx0, 0.1, 0.06, fence, (cx0 + cx1) / 2, y, cz1); b.box(0.06, 0.1, cz1 - cz0, fence, cx0, y, 0); b.box(0.06, 0.1, 8, fence, cx1, y, -6); b.box(0.06, 0.1, 8, fence, cx1, y, 6); }
  b.box(2, 0.6, 0.7, Mats.plain(0x6a7078, 0.4, 0.6), -35, 0.3, -8.5, {}); b.box(1.9, 0.05, 0.6, new THREE.MeshStandardMaterial({ color: 0x2b4752, roughness: 0.1 }), -35, 0.55, -8.5, { collide: false });
  b.sign('HORSES FOR SALE', 3.2, 0.7, -24.2, 1.8, 0, { w: 512, h: 110, bg: '#5a3a22', fg: '#f4ead0', border: '#c9a24a' }, Math.PI / 2);
  game.dealerSite = {
    b, door,
    showroom: [b.worldV(-11, 0, 5), b.worldV(-11, 0, -4), b.worldV(-4, 0, 6), b.worldV(1, 0, -3), b.worldV(-5, 0, -6), b.worldV(5, 0, 7)],
    showYaw: [Math.PI * 0.75, Math.PI * 0.75, Math.PI * 0.6, Math.PI * 0.9, Math.PI * 0.4, Math.PI * 1.2].map((a) => a + Math.PI),
    lot: [b.worldV(-36, 0, 20), b.worldV(-30, 0, 30), b.worldV(-36, 0, 38), b.worldV(-20, 0, 40), b.worldV(-6, 0, 38), b.worldV(8, 0, 40)],
    lotYaw: Math.PI / 2,
    pickup: b.worldV(14, 0, 22), pickupYaw: 0,
    corral: [b.worldV(-30, 0, -5), b.worldV(-38, 0, 2), b.worldV(-33, 0, 6), b.worldV(-42, 0, -4)],
    corralCenter: b.worldV(-35, 0, 0),
    desk: b.worldV(10, 0, -0.3), deskFace: b.worldV(10, 0, 3),
    serviceBay: b.worldV(24, 0, -4), returnSpot: b.worldV(0, 0, 18), showroomLook: b.worldV(0, 0, 0),
  };
  return b.group;
}

export function buildFuelStation(game, parent) {
  const b = new Builder(game, parent); const Y = game.terrain.townH + 0.2;
  b.begin(330, Y, 212, 0, 'Fireweed Fuel & Feed');
  b.foundation(-6, -5, 6, 5, 2);
  b.floor(-6, -5, 6, 5, 0, Mats.tiles());
  const ext = Mats.siding(0xd8cfb8);
  b.wall(-6, 5, 6, 5, 3.6, ext, [{ c: 6, w: 1.2, y0: 0, y1: 2.3 }, { c: 2.5, w: 3, y0: 0.9, y1: 2.4, glass: true }, { c: 9.5, w: 3, y0: 0.9, y1: 2.4, glass: true }]);
  b.wall(-6, -5, 6, -5, 3.6, ext); b.wall(-6, -5, -6, 5, 3.6, ext); b.wall(6, -5, 6, 5, 3.6, ext);
  b.box(12.6, 0.3, 10.6, Mats.metal(0x8a2a22), 0, 3.75, 0, { collide: false });
  new HingedDoor(b, 0, 5, 1.2, 2.3, { name: 'Door', mat: Mats.glass() });
  b.interior(-6, -5, 6, 5, -0.5, 3.6, 'Fuel station kiosk', 'tile', { warm: true });
  b.box(3, 1, 0.8, Mats.plain(0x8a2a22, 0.5), 2, 0.5, -2, {});
  for (let i = 0; i < 3; i++) b.box(0.5, 1.6, 3, Mats.plain(0x666666, 0.5, 0.5), -4.5, 0.8, -2 + i * 0.1, { collide: i === 0 });
  b.box(1.0, 1.9, 0.7, Mats.emissive(0xd8e8f0, 0.5), -4.8, 0.95, 3.6, {}); // drinks fridge
  const fridge = b.box(0.8, 1.6, 0.05, Mats.glass(), -4.8, 0.95, 3.24, { collide: false });
  game.interact?.add(fridge, { prompt: () => 'Buy a bottled water ($2.50) [E]', action: () => game.shop?.quickBuy('water', 2.5), range: 2.6 });
  // canopy & pumps
  for (const [x, z] of [[-7, 9], [7, 9], [-7, 19], [7, 19]]) b.box(0.4, 5.2, 0.4, Mats.plain(0xe8e8e8, 0.5), x, 2.6, z);
  b.box(17, 0.6, 12.5, Mats.plain(0xe8e8e8, 0.6), 0, 5.4, 14, { collide: false });
  b.box(17.1, 0.35, 12.6, Mats.emissive(0xb8241a, 0.3), 0, 5.3, 14, { collide: false });
  for (let lx = -5; lx <= 5; lx += 5) b.box(1.2, 0.06, 0.4, Mats.emissive(0xffffff, 1.5), lx, 5.06, 14, { collide: false, cast: false });
  b.box(18, 0.1, 30, Mats.concrete(0x9a9893), 0, -0.2, 18, { collide: false, cast: false }); b.noGrass(-9.5, 2.5, 9.5, 33.5);
  game.fuelPumps ||= [];
  for (const x of [-3, 3]) {
    b.box(1.2, 0.25, 4.5, Mats.concrete(0xa8a6a0), x, 0.0, 14, {});
    const pump = b.box(0.7, 1.7, 0.5, Mats.plain(0xb8241a, 0.4, 0.2), x, 0.95, 14, {});
    b.box(0.5, 0.35, 0.02, Mats.emissive(0x2a8a4a, 0.5), x, 1.45, 14.26, { collide: false, cast: false });
    const p = b.worldV(x, 0, 14); game.fuelPumps.push({ pos: p, mesh: pump });
    game.interact?.add(pump, { prompt: () => game.vehicles?.pumpPrompt(p), action: () => game.vehicles?.refuelAt(p), range: 3 });
  }
  b.box(0.5, 7, 0.5, Mats.plain(0x555555), 14, 3.5, 34, {});
  b.sign('FIREWEED FUEL', 5, 1.6, 14, 7.2, 34.3, { w: 512, h: 160, bg: '#b8241a', fg: '#fff', border: '#ffffff', sub: '& FEED · $1.65/L', glow: true });
  for (let i = 0; i < 6; i++) b.box(1.1, 0.5, 0.5, Mats.plain(0xc8b05a, 1), -9 + (i % 3) * 1.15, 0.25 + Math.floor(i / 3) * 0.5, 4.5, {});
  // livestock board out front: buy and sell cattle, delivered to your pasture
  for (const x of [-9.9, -7.7]) b.box(0.12, 2.2, 0.12, Mats.wood(0x5a3a22), x, 1.1, 6.6, {});
  const board = b.sign('LIVESTOCK FOR SALE', 2.4, 1.1, -8.8, 1.6, 6.6, { w: 768, h: 352, bg: '#5a3a22', fg: '#f4ead0', border: '#c9a24a', sub: 'Hereford · Angus · Highland', subColor: '#e8d8a8' });
  game.feedSpot = b.worldV(-8.8, 0, 10.2); game.feedLook = b.worldV(-8.8, 0, 6.6);
  game.interact?.add(board, { prompt: () => 'Livestock for sale: buy or sell cattle [E]', action: () => game.farm?.openDutton(), range: 3.2 });
  // Dutton Cattle & Farm Supply: John Dutton stands by the board. Round bales, feed sacks, a trough and a second sign.
  game.duttonPos = b.worldV(-5.6, 0, 8.2);
  const wd = Mats.wood(0x5a3a22), hayM = Mats.plain(0xcbb060, 1), sack = [Mats.plain(0xd8cfb0, 1), Mats.plain(0x6a8a4a, 1), Mats.plain(0xa8603a, 1)];
  for (const x of [-4.5, -1.9]) b.box(0.12, 2.0, 0.12, wd, x, 1.0, 6.6, {});
  b.sign('DUTTON CATTLE & FARM SUPPLY', 2.9, 0.9, -3.2, 1.55, 6.6, { w: 896, h: 280, bg: '#2a3a2a', fg: '#f4ead0', border: '#c9a24a', sub: 'cows · hay · feed · fertilizer', subColor: '#e8d8a8' });
  for (const [x, z] of [[-11.2, 5.2], [-11.2, 7.2], [-11.0, 6.2]]) { const y = x === -11.0 ? 1.9 : 0.62; b.cyl(0.62, 0.62, 1.2, hayM, x, y, z, { seg: 14, rz: Math.PI / 2, collide: x !== -11.0 }); }
  for (let i = 0; i < 6; i++) b.box(0.55, 0.16, 0.9, sack[i % 3], -7.9 + (i % 3) * 0.6, 0.1 + Math.floor(i / 3) * 0.17, 4.6, { collide: false, ry: (i % 2) * 0.12 });
  b.box(2.4, 0.55, 0.7, Mats.metal(0x6a6e72), -0.2, 0.28, 8.8, {}); b.box(2.2, 0.06, 0.5, Mats.plain(0x2a4a5a, 0.1, 0.2), -0.2, 0.5, 8.8, { collide: false, cast: false });
  return b.group;
}

// Fireweed Building Supply: where you buy the buildings for your property. Wes Lindqvist runs the counter; the work crew builds at your place.
export function buildBuildingSupply(game, parent) {
  const b = new Builder(game, parent); const Y = game.terrain.townH + 0.2;
  b.begin(190, Y, 190, 0, 'Fireweed Building Supply');
  b.box(36, 0.1, 26, Mats.gravel(), 7.5, -0.2, 3.5, { collide: false, cast: false }); b.noGrass(-10.5, -9.5, 25.5, 16.5);
  b.foundation(-7, -5, 7, 5, 2); b.floor(-7, -5, 7, 5, 0, Mats.planks(0x8a6a48));
  const ext = Mats.siding(0x6a7e5a), wd = Mats.wood(0x6a4a2c), metal = Mats.metal(0x8a2a22);
  b.wall(-7, 5, 7, 5, 3.4, ext, [{ c: 7, w: 1.5, y0: 0, y1: 2.3 }, { c: 2.6, w: 2.4, y0: 0.9, y1: 2.3, glass: true }, { c: 11.4, w: 2.4, y0: 0.9, y1: 2.3, glass: true }]);
  b.wall(-7, -5, 7, -5, 3.4, ext); b.wall(-7, -5, -7, 5, 3.4, ext, [{ c: 5, w: 2.2, y0: 0.9, y1: 2.3, glass: true }]); b.wall(7, -5, 7, 5, 3.4, ext, [{ c: 5, w: 2.2, y0: 0.9, y1: 2.3, glass: true }]);
  new HingedDoor(b, 0, 5, 1.5, 2.3, { name: 'Door', mat: Mats.wood(0x3a2a1a) });
  b.roofGable(-7, -5, 7, 5, 3.4, 1.7, metal, { alongX: true, gableMat: ext });
  b.interior(-7, -5, 7, 5, -0.5, 3.4, 'Building supply', 'wood', { warm: true });
  b.sign('FIREWEED BUILDING SUPPLY', 7.2, 0.95, 0, 2.9, 5.2, { w: 1024, h: 140, bg: '#2a3a24', fg: '#f4ead0', border: '#c9a24a', sub: 'sheds · barns · ranch buildings · we build on your land', subColor: '#e8d8a8' });
  // counter, till, plan table with little display models
  b.box(4.2, 1.05, 0.9, wd, 0, 0.52, -1.2, {}); const top = b.box(4.4, 0.07, 1.05, Mats.plain(0xd8c8a0, 0.7), 0, 1.08, -1.2, { collide: false });
  b.box(0.5, 0.28, 0.4, Mats.plain(0x222222, 0.5), 1.5, 1.26, -1.2, { collide: false }); b.box(0.35, 0.22, 0.04, Mats.emissive(0x7ad8a0, 0.6), 1.5, 1.42, -1.38, { collide: false, cast: false });
  game.supplyCounter = b.worldV(0, 0, -2.6);
  const tbl = b.box(2.6, 0.95, 1.1, wd, 4.3, 0.47, 0.2, {}); const tt = b.box(2.7, 0.06, 1.2, Mats.plain(0xcdbb8a, 0.7), 4.3, 0.98, 0.2, { collide: false });
  const mini = (w, d, h, wall, roof, x, z) => { b.box(w, h, d, Mats.plain(wall, 0.8), 3.5 + x, 1.01 + h / 2, 0.2 + z, { collide: false, cast: false }); b.mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.6, 4), Mats.plain(roof, 0.8), 3.5 + x, 1.01 + h + h * 0.3, 0.2 + z, { ry: Math.PI / 4, cast: false }); };
  mini(0.45, 0.35, 0.22, 0xa83a2a, 0x555555, 0, 0); mini(0.3, 0.3, 0.16, 0xc8a870, 0x3a3a3a, 0.8, 0.1); mini(0.5, 0.3, 0.18, 0xe8e2d0, 0x8a2a22, 1.6, -0.1);
  const open = () => game.property?.openBoard('supply');
  for (const m of [top, tbl, tt]) game.interact?.add(m, { prompt: () => 'Browse building projects [E]', action: open, range: 3.2 });
  // shelves of paint, hardware and boxes along the back wall; lumber racks on the west wall
  for (const x of [-5, -1.6, 1.6, 5]) {
    for (const x2 of [-0.6, 0.6]) b.box(0.07, 2.3, 0.45, Mats.metal(0x5a5e62), x + x2, 1.15, -4.55, { collide: false });
    for (let k = 0; k < 4; k++) { b.box(1.3, 0.05, 0.45, wd, x, 0.35 + k * 0.62, -4.55, { collide: false }); for (let j = 0; j < 4; j++) { const c = [0xb8241a, 0x2a5a8a, 0xd8c040, 0x3a6a3a, 0xcdbb8a][(k * 4 + j + Math.round(x)) % 5]; if (k % 2) b.cyl(0.1, 0.1, 0.2, Mats.plain(c, 0.5), x - 0.45 + j * 0.3, 0.48 + k * 0.62, -4.55, { seg: 8 }); else b.box(0.22, 0.22, 0.3, Mats.plain(c, 0.8), x - 0.45 + j * 0.3, 0.5 + k * 0.62, -4.55, { collide: false }); } }
  }
  b.box(0.12, 2.1, 0.12, wd, -6.3, 1.05, -3.9, {}); b.box(0.12, 2.1, 0.12, wd, -6.3, 1.05, 3.9, {}); for (let k = 0; k < 4; k++) b.box(0.6, 0.07, 7.9, wd, -6.45, 0.35 + k * 0.5, 0, { collide: false }); for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) b.box(0.45, 0.14, 5.5 + j * 0.3, Mats.planks(0xc9a874), -6.4, 0.46 + k * 0.5, -0.4 + j * 0.1, { collide: false, cast: false });
  b.sign('PROPERTY PROJECTS: ASK WES', 3.2, 0.5, 0, 2.5, -4.88, { w: 768, h: 120, bg: '#f4ead0', fg: '#2a2a2a', border: '#2a2a2a' });
  // lumber yard east of the shop: timber stacks, brick pallets, sand pile, and a display shed
  for (let i = 0; i < 3; i++) { for (let k = 0; k < 5; k++) b.box(5.2, 0.16, 1.5, Mats.planks(k % 2 ? 0xc9a874 : 0xb8955e), 13, 0.3 + k * 0.17, -5 + i * 2.1, { collide: false, cast: false }); b.box(5.0, 0.12, 1.3, wd, 13, 0.1, -5 + i * 2.1, { collide: false }); b.collider(13, 0.55, -5 + i * 2.1, 5.3, 1.1, 1.55); }
  b.mesh(new THREE.ConeGeometry(2.4, 1.6, 14), Mats.plain(0xc8b27a, 1), 21, 0.8, -3, {});
  for (const [x, z] of [[19, 1.8], [20.5, 1.8]]) { b.box(1.2, 0.14, 1.2, wd, x, 0.07, z, {}); b.box(1.1, 0.8, 1.1, Mats.plain(0xa8452e, 0.95), x, 0.55, z, {}); }
  for (let i = 0; i < 3; i++) b.cyl(0.14, 0.14, 4.5, Mats.plain(0x6a6e72, 0.5, 0.6), 8.8 + i * 0.32, 0.2, 7, { seg: 8, rz: Math.PI / 2 });
  // display shed on the lot: a locked little model you could have built at home
  b.box(3.6, 2.4, 0.15, Mats.siding(0x8a6a48), 16, 1.2, 9.4, {}); b.box(0.15, 2.4, 3.2, Mats.siding(0x8a6a48), 14.2, 1.2, 11, {}); b.box(0.15, 2.4, 3.2, Mats.siding(0x8a6a48), 17.8, 1.2, 11, {}); b.box(3.6, 2.4, 0.15, Mats.siding(0x8a6a48), 16, 1.2, 12.6, {});
  b.roofGable(14.1, 9.3, 17.9, 12.7, 2.4, 0.9, Mats.metal(0x4a4e52), { alongX: false, over: 0.25, gableMat: Mats.siding(0x8a6a48) });
  b.sign('DISPLAY MODEL', 1.8, 0.4, 16, 2.2, 9.5, { w: 512, h: 112, bg: '#f4ead0', fg: '#2a2a2a', border: '#2a2a2a' });
  game.lightAnchors ||= []; game.lightAnchors.push({ name: 'supply', pts: [b.worldV(-3.5, 3.0, -1.5), b.worldV(3.5, 3.0, -1.5), b.worldV(0, 3.0, 2.5), b.worldV(14, 4.5, -1)], color: 0xfff0d8, intensity: 12, dist: 14 });
  game.supplySpot = b.worldV(0, 0, 9.5); game.supplyLook = b.worldV(0, 1.4, 5);
  return b.group;
}

export function buildMotel(game, parent) {
  const b = new Builder(game, parent); const Y = game.terrain.townH + 0.2;
  b.begin(-70, Y, 315, Math.PI, 'Spruce Motel');
  b.foundation(-16, -4.5, 16, 4.5, 2);
  b.floor(-16, -4.5, 16, 4.5, 0, Mats.planks(0x7a5a3a));
  const ext = Mats.siding(0x2f5a4a);
  const ops = []; for (let i = 0; i < 6; i++) ops.push({ c: 3 + i * 4.5, w: 1.0, y0: 0, y1: 2.2 }, { c: 4.6 + i * 4.5, w: 1.2, y0: 1.0, y1: 2.0, glass: true });
  b.wall(-16, 4.5, 16, 4.5, 3.2, ext, ops); b.wall(-16, -4.5, 16, -4.5, 3.2, ext); b.wall(-16, -4.5, -16, 4.5, 3.2, ext); b.wall(16, -4.5, 16, 4.5, 3.2, ext);
  for (let i = 0; i < 6; i++) b.box(1.0, 2.2, 0.08, Mats.paint([0x8a2a22, 0x2a4a6a][i % 2]), -16 + 3 + i * 4.5, 1.1, 4.56, { collide: false });
  b.roofGable(-16, -4.5, 16, 4.5, 3.2, 2.0, Mats.shingles(0x3b3633), { alongX: true, gableMat: ext });
  b.box(32, 0.12, 2.4, Mats.plain(0x5a4a3a), 0, 2.9, 5.8, { collide: false });
  b.box(40, 0.1, 18, Mats.asphalt(), 0, -0.2, 13, { collide: false, cast: false, walk: true }); b.noGrass(-20.5, 3.5, 20.5, 22.5);
  const office = b.box(0.08, 2.2, 1.0, Mats.paint(0xc8a84a), 16.05, 1.1, 2, { collide: false });
  game.interact?.add(office, { prompt: () => 'Spruce Motel office: rent a room ($89/night) [E]', action: () => game.survival?.rentMotel(), range: 2.6 });
  b.box(0.4, 6, 0.4, Mats.plain(0x444444), 18, 3, 12, {});
  b.sign('SPRUCE MOTEL', 6, 1.5, 18, 6.3, 12.25, { w: 512, h: 128, bg: '#1e3a2a', fg: '#ff9a5a', border: '#ff9a5a', sub: 'VACANCY · CABLE TV', subColor: '#ff5a5a', glow: true });
  game.motelBed = b.worldV(0, 0, 9);
  return b.group;
}

function house(game, parent, x, z, rot, color, r) {
  const b = new Builder(game, parent); const Y = game.terrain.townH + 0.2; b.begin(x, Y, z, rot, 'house');
  const w = 7 + r() * 3, d = 6 + r() * 2.5, ext = Mats.siding(color);
  b.foundation(-w / 2, -d / 2, w / 2, d / 2, 2); b.floor(-w / 2, -d / 2, w / 2, d / 2, 0, Mats.planks(0x8a6a48));
  b.wall(-w / 2, d / 2, w / 2, d / 2, 2.8, ext, [{ c: w * 0.3, w: 1, y0: 0, y1: 2.1 }, { c: w * 0.7, w: 1.6, y0: 0.9, y1: 2.1, glass: true }]);
  const accent = [0x5a2a1a, 0x2a4a3a, 0x24384e, 0x7a2a22][Math.floor(r() * 4)]; b.panelDoor(1, 2.1, -w / 2 + w * 0.3, d / 2 + 0.02, accent, true); b.shutters(-w / 2 + w * 0.7, 1.5, d / 2 + 0.16, 1.8, 1.2, accent);
  b.porch(-w / 2 + w * 0.3, d / 2 + 0.12, Math.min(3.2, w * 0.4), 1.6, { h: 2.35 });
  b.wall(-w / 2, -d / 2, w / 2, -d / 2, 2.8, ext, [{ c: w * 0.5, w: 1.4, y0: 0.9, y1: 2.1, glass: true }]);
  b.wall(-w / 2, -d / 2, -w / 2, d / 2, 2.8, ext); b.wall(w / 2, -d / 2, w / 2, d / 2, 2.8, ext, [{ c: d * 0.5, w: 1.2, y0: 0.9, y1: 2.1, glass: true }]);
  b.box(w - 0.3, 2.7, d - 0.3, Mats.plain(0x2a2620, 1), 0, 1.4, 0, { collide: false, cast: false }); // dark interior volume
  b.roofGable(-w / 2, -d / 2, w / 2, d / 2, 2.8, 1.8 + r(), Mats.shingles([0x3b3633, 0x4a2a22, 0x2a3a4a][Math.floor(r() * 3)]), { alongX: true, gableMat: ext });
  b.chimney(w / 4, 3.4, 0, 5.4);
  game.chimneys ||= []; game.chimneys.push(b.worldV(w / 4, 5.4, 0));
  // pickup in the driveway is added by vehicles module (static traffic)
  return b.group;
}

export function buildTownFiller(game, parent) {
  const r = mulberry32(42); const T = game.terrain;
  const colors = [0xd8cfb8, 0x8a6a48, 0x6a8a9a, 0xa8b89a, 0xc8a87a, 0x9a4a3a, 0xe8e2d0];
  const houses = [[-20, 120, 0], [10, 115, Math.PI * 0.02], [100, 130, 0], [140, 120, 0.05], [180, 128, 0], [230, 135, -0.04], [270, 150, 0], [120, 380, Math.PI], [80, 385, Math.PI], [300, 380, Math.PI], [260, 395, Math.PI], [-20, 395, Math.PI], [330, 120, 0]];
  for (const [x, z, rot] of houses) house(game, parent, x, z, rot, colors[Math.floor(r() * colors.length)], r);
  // church
  const b = new Builder(game, parent); const Y = T.townH + 0.2;
  b.begin(-100, Y, 140, 0, 'church'); const wh = Mats.siding(0xeeeae0);
  b.foundation(-5, -9, 5, 9, 2); b.floor(-5, -9, 5, 9, 0, Mats.planks(0x8a6a48));
  b.wall(-5, 9, 5, 9, 4, wh, [{ c: 5, w: 1.6, y0: 0, y1: 2.6 }]); b.wall(-5, -9, 5, -9, 4, wh); b.wall(-5, -9, -5, 9, 4, wh, [{ c: 5, w: 1, y0: 1.2, y1: 3, glass: true }, { c: 13, w: 1, y0: 1.2, y1: 3, glass: true }]); b.wall(5, -9, 5, 9, 4, wh, [{ c: 5, w: 1, y0: 1.2, y1: 3, glass: true }, { c: 13, w: 1, y0: 1.2, y1: 3, glass: true }]);
  b.box(1.6, 2.6, 0.08, Mats.paint(0x8a2a22), 0, 1.3, 9.03);
  b.roofGable(-5, -9, 5, 9, 4, 3.2, Mats.shingles(0x2a2a2a), { alongX: false, gableMat: wh });
  b.box(2.4, 5, 2.4, wh, 0, 6.5, 8, { collide: false }); b.mesh(new THREE.ConeGeometry(1.8, 4.5, 4), Mats.shingles(0x2a2a2a), 0, 11.2, 8, { ry: Math.PI / 4 });
  b.box(0.12, 1.4, 0.12, Mats.plain(0xd8c88a, 0.4, 0.6), 0, 14.1, 8, { collide: false }); b.box(0.7, 0.12, 0.12, Mats.plain(0xd8c88a, 0.4, 0.6), 0, 14.3, 8, { collide: false });
  // grain elevator
  const e = new Builder(game, parent); e.begin(-62, Y, 222, 0, 'grain elevator'); const red = Mats.siding(0x8a2a1e);
  e.box(9, 20, 9, red, 0, 10, 0); e.mesh(new THREE.ConeGeometry(6.6, 3, 4), Mats.metal(0x6a6a6a), 0, 21.5, 0, { ry: Math.PI / 4 });
  e.box(4, 4, 4, red, 0, 24.5, 0, { collide: false }); e.mesh(new THREE.ConeGeometry(3, 1.8, 4), Mats.metal(0x6a6a6a), 0, 27.4, 0, { ry: Math.PI / 4 });
  e.box(6, 9, 8, red, 7.5, 4.5, 0); e.box(3, 3, 6, Mats.siding(0x7a2a1e), -6, 1.5, 0);
  e.sign('FIREWEED FLATS', 8.6, 1.8, 0, 15, 4.56, { w: 1024, h: 210, bg: '#8a2a1e', fg: '#f4ead0', border: null });
  e.sign('POOL ELEVATOR No. 3', 6, 0.8, 0, 12.6, 4.56, { w: 1024, h: 140, bg: '#8a2a1e', fg: '#f4ead0', border: null });
  // community hall
  const h = new Builder(game, parent); h.begin(250, Y, 160, 0, 'hall'); const hs = Mats.metal(0x6a7a5a);
  h.foundation(-10, -7, 10, 7, 2); h.floor(-10, -7, 10, 7, 0, Mats.planks(0x8a6a48));
  h.wall(-10, 7, 10, 7, 4.5, hs, [{ c: 10, w: 2.4, y0: 0, y1: 2.6 }]); h.wall(-10, -7, 10, -7, 4.5, hs); h.wall(-10, -7, -10, 7, 4.5, hs); h.wall(10, -7, 10, 7, 4.5, hs);
  h.box(2.4, 2.6, 0.08, Mats.paint(0x3a3a3a), 0, 1.3, 7.03); h.roofGable(-10, -7, 10, 7, 4.5, 2.5, Mats.metal(0x5a5a5a), { alongX: true, gableMat: hs });
  h.sign('FIREWEED FLATS COMMUNITY HALL', 9, 0.9, 0, 3.4, 7.15, { w: 1024, h: 100, bg: '#f4ead0', fg: '#2a2a2a', border: '#2a2a2a' });
  // welcome signs
  for (const [x, z, rot] of [[-180, 272, Math.PI / 2 + 0.15], [430, 266, -Math.PI / 2]]) {
    const s = new Builder(game, parent); s.begin(x, T.heightAt(x, z), z, rot, 'welcome');
    s.box(0.25, 3, 0.25, Mats.wood(0x5a3a22), -2.2, 1.5, 0); s.box(0.25, 3, 0.25, Mats.wood(0x5a3a22), 2.2, 1.5, 0);
    s.sign('WELCOME TO FIREWEED FLATS', 5.2, 1.5, 0, 2.4, 0.14, { w: 1024, h: 300, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a', sub: 'POP. 412 · HOME OF CORLANES', subColor: '#e8a050' });
  }
  // power poles + streetlights along the highway
  const road = T.roads[0].samples; const lineMat = new THREE.LineBasicMaterial({ color: 0x111111 }); const wirePts = [];
  const poleMat = Mats.wood(0x4a3a2a); let prevTop = null;
  for (let i = 0; i < road.length; i += 14) {
    const s = road[i]; if (s.x < -700 || s.x > 1000) { prevTop = null; continue; }
    const px = s.x - s.dz * 11, pz = s.z + s.dx * 11; const y = T.heightAt(px, pz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 10, 6), poleMat); pole.position.set(px, y + 5, pz); pole.castShadow = true; parent.add(pole);
    const arm = new THREE.Mesh(boxGeo(2.2, 0.12, 0.12, 0), poleMat); arm.position.set(px, y + 9.4, pz); arm.rotation.y = Math.atan2(s.dx, s.dz) + Math.PI / 2; parent.add(arm);
    game.physics.addCircle(px, pz, 0.2);
    const top = new THREE.Vector3(px, y + 9.5, pz);
    if (prevTop) { for (const off of [-0.9, 0.9]) { const ox = -s.dz * 0, oz = 0; wirePts.push(prevTop.x + Math.cos(arm.rotation.y) * off, prevTop.y, prevTop.z - Math.sin(arm.rotation.y) * off, top.x + Math.cos(arm.rotation.y) * off, top.y, top.z - Math.sin(arm.rotation.y) * off); } }
    prevTop = top;
    if (T.inTown(s.x, s.z, -30)) { // streetlight head
      const head = new THREE.Mesh(boxGeo(0.7, 0.15, 0.35, 0), Mats.emissive(0xffd9a0, 0.0)); head.position.set(px + s.dz * 1.6, y + 8.4, pz - s.dx * 1.6); parent.add(head);
      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 4), Mats.plain(0x555555)); armL.position.set(px + s.dz * 0.8, y + 8.5, pz - s.dx * 0.8); armL.rotation.z = Math.PI / 2; armL.rotation.y = Math.atan2(s.dx, s.dz); parent.add(armL);
      (game.streetLamps ||= []).push(head);
    }
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wirePts, 3)); parent.add(new THREE.LineSegments(wg, lineMat));
  // town street gravel lanes
  for (const [x, z, w, d] of [[120, 140, 340, 8], [120, 370, 340, 8], [-110, 250, 8, 240], [350, 250, 8, 260]]) {
    const m = new THREE.Mesh(boxGeo(w, 0.1, d, 6), Mats.gravel()); m.position.set(x, T.townH + 0.02, z); m.receiveShadow = true; parent.add(m);
  }
}
