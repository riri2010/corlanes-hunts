// The player's property on Loon Lake: red barn (lived-in), storage, trophy wall and purchasable upgrades.
import * as THREE from 'three';
import { YARD } from './layout.js';
import { Builder, Mats, HingedDoor, boxGeo } from './buildings.js';
import { buildMount } from './corlanes.js';
import { fmtMoney, esc } from '../core/utils.js';
import { itemName } from '../data/items.js';
import { Cat } from '../entities/cat.js';
import { Farm } from './farm.js';
import { MachineShed } from './shed.js';
import { Ranch, RANCH_UPGRADES } from './ranch.js';

export const UPGRADES = {
  firepit: { name: 'Stone Fire Pit', price: 350, desc: 'Permanent campfire by the lake. Warmth, cooking, atmosphere.' },
  woodshed: { name: 'Woodshed', price: 2500, desc: 'Covered firewood. The cabin stays warm all winter (cabin stove always lit).' },
  storage: { name: 'Storage Building', price: 4200, desc: 'Adds a 400 kg gear storage container.' },
  garage: { name: 'Two-Bay Garage', price: 18000, desc: 'Covered parking. Vehicles parked inside never lose condition, and you can repair minor damage yourself.' },
  coolshed: { name: 'Meat Processing Shed', price: 11500, desc: 'Walk-in cooler (300 kg, meat stays fresh) and a proper cutting table for +10% yield.' },
  trophyroom: { name: 'Trophy Room Addition', price: 6500, desc: 'Adds 6 more trophy mounting spots in a timber-frame addition.' },
  solar: { name: 'Solar Power & Porch Lights', price: 2200, desc: 'Lights at the cabin after dark and a fridge that keeps drinks cold.' },
  ...RANCH_UPGRADES,
};

export class Property {
  constructor(game) { this.game = game; this.upgrades = new Set(); this.trophies = {}; this.slots = []; this.built = {}; this.origin = null; }

  build(parent) {
    const g = this.game, T = g.terrain; const pad = T.pads.find((p) => p.name === 'Your Cabin');
    const b = new Builder(g, parent); this.b = b; this.parent = parent;
    const Y = pad.h + 0.35; this.origin = new THREE.Vector3(pad.x, Y, pad.z);
    b.trim = null; b.begin(pad.x, Y, pad.z, 0, 'Your Cabin');
    // ---- the home: a classic red gambrel-roof barn (converted, so it's still lived in)
    const red = Mats.barn(0x9a2a1e), white = Mats.plain(0xf0ece2, 0.6), roofM = Mats.metal(0x5a5e62);
    const H = 3.4; // wall height
    b.foundation(-4.2, -5.2, 4.2, 7.6, 3);
    b.floor(-4, -5, 4, 5, 0, Mats.planks(0x8a6440));
    b.wall(-4, 5, 4, 5, H, red, [{ c: 3, w: 1.6, y0: 0, y1: 2.4 }, { c: 6, w: 1.2, y0: 1.0, y1: 2.1, glass: true }], { thick: 0.3 });
    b.wall(-4, -5, 4, -5, H, red, [{ c: 4, w: 1.2, y0: 1.0, y1: 2.0, glass: true }], { thick: 0.3 });
    b.wall(-4, -5, -4, 5, H, red, [{ c: 3, w: 1.0, y0: 1.0, y1: 2.0, glass: true }], { thick: 0.3 });
    b.wall(4, -5, 4, 5, H, red, [{ c: 6.5, w: 1.2, y0: 1.0, y1: 2.0, glass: true }], { thick: 0.3 });
    // gambrel roof: steep lower slopes, shallow upper slopes, ridge along the barn's length
    const hw = 4.35, kx = 2.5, ky = 1.7, ry = 2.55, rl = 10 + 1.2;
    const seg = (x0, y0, x1, y1, side) => { const L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, Math.abs(x1 - x0)); const m = b.box(L + 0.06, 0.16, rl, roofM, side * (x0 + x1) / 2, H + (y0 + y1) / 2, 0, { collide: false }); m.rotation.z = -side * a; };
    for (const s of [-1, 1]) { seg(hw, -0.05, kx, ky, s); seg(kx, ky, 0, ry, s); }
    b.box(0.3, 0.12, rl, roofM, 0, H + ry + 0.04, 0, { collide: false }); // ridge cap
    // gable ends (red boards) following the gambrel profile, trimmed in white
    const prof = [[-4, 0], [4, 0], [4, 0.28], [kx, ky - 0.04], [0, ry - 0.05], [-kx, ky - 0.04], [-4, 0.28]];
    const sh = new THREE.Shape(); prof.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); sh.closePath();
    const gg = new THREE.ShapeGeometry(sh); const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2);
    for (const z of [5, -5]) { const m = b.mesh(gg, red, 0, H, z * 1.0 + Math.sign(z) * 0.15, {}); m.material.side = THREE.DoubleSide; }
    const trimSeg = (x0, y0, x1, y1, z) => { const L = Math.hypot(x1 - x0, y1 - y0); const m = b.box(L + 0.1, 0.18, 0.08, white, (x0 + x1) / 2, H + (y0 + y1) / 2, z, { collide: false, cast: false }); m.rotation.z = Math.atan2(y1 - y0, x1 - x0); };
    for (const z of [5.2, -5.2]) for (const i of [2, 3, 4, 5]) { const [x0, y0] = prof[i], [x1, y1] = prof[i + 1]; trimSeg(x0, y0, x1, y1, z); } // roofline trim
    for (const x of [-4.02, 4.02]) for (const z of [-5.17, 5.17]) b.box(0.2, H + 0.3, 0.2, white, x, (H + 0.3) / 2, z, { collide: false, cast: false }); // corner boards
    for (const z of [5.18, -5.18]) b.box(8.2, 0.16, 0.06, white, 0, H, z, { collide: false, cast: false }); // belt line
    // hayloft door on the front gable: white frame and X brace
    const hy = H + 0.95; b.box(1.4, 1.3, 0.05, red, 0, hy, 5.22, { collide: false });
    for (const [w, h2, x, y] of [[1.6, 0.12, 0, hy + 0.7], [1.6, 0.12, 0, hy - 0.7], [0.12, 1.5, -0.74, hy], [0.12, 1.5, 0.74, hy]]) b.box(w, h2, 0.08, white, x, y, 5.25, { collide: false, cast: false });
    for (const s of [-1, 1]) { const x = b.box(1.75, 0.1, 0.06, white, 0, hy, 5.27, { collide: false, cast: false }); x.rotation.z = s * Math.atan2(1.3, 1.4); }
    b.box(0.1, 0.1, 1.0, Mats.plain(0x2a2a2a, 0.5, 0.6), 0, H + 1.85, 5.6, { collide: false }); // hay hoist beam
    // ceiling inside
    b.box(8.2, 0.05, 10.2, Mats.planks(0x7a5a3a), 0, H - 0.02, 0, { collide: false, cast: false });
    // big barn door: red with a white frame and X brace that swing with it
    const door = new HingedDoor(b, -1, 5, 1.6, 2.4, { name: 'Barn door', mat: red }); this.barnDoor = door;
    const doorZ = 0.05;
    for (const [w, h2, x, y] of [[1.6, 0.12, 0.8, 2.34], [1.6, 0.12, 0.8, 0.06], [0.12, 2.4, 0.06, 1.2], [0.12, 2.4, 1.54, 1.2]]) { const t = new THREE.Mesh(new THREE.BoxGeometry(w, h2, 0.04), white); t.position.set(x, y, doorZ); door.pivot.add(t); }
    for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(1.4, 2.2), 0.1, 0.04), white); t.position.set(0.8, 1.2, doorZ); t.rotation.z = s * Math.atan2(2.2, 1.4); door.pivot.add(t); }
    for (const [w, h2, x, y] of [[2.0, 0.16, -1, 2.5], [0.16, 2.5, -1.88, 1.25], [0.16, 2.5, -0.12, 1.25]]) b.box(w, h2, 0.08, white, x, y, 5.18, { collide: false, cast: false }); // door surround
    // sliding-door track over the doorway and a lamp
    b.box(3.4, 0.08, 0.08, Mats.plain(0x2a2a2a, 0.5, 0.6), -1, 2.7, 5.24, { collide: false, cast: false });
    // concrete apron where the porch was
    b.floor(-4.2, 5.2, 4.2, 7.6, 0, Mats.concrete(0x8e8a82));
    b.interior(-4, -5, 4, 5, -0.5, H + 0.2, 'Your barn', 'wood', { home: true, warm: true });
    b.interior(-4.2, 5.2, 4.2, 7.6, -0.5, 2.7, 'Barn apron', 'concrete', { porch: true });
    // interior furnishing
    b.box(1.5, 0.45, 2.1, Mats.wood(0x5a3a22), -3.1, 0.225, -3.8, {}); b.box(1.4, 0.18, 2.0, Mats.plain(0x6a2a22, 0.95), -3.1, 0.54, -3.8, { collide: false });
    b.box(1.4, 0.15, 0.4, Mats.plain(0xe8e2d0, 0.95), -3.1, 0.66, -4.6, { collide: false });
    const bed = b.box(1.4, 0.2, 1.2, Mats.plain(0x3a5a3a, 0.95), -3.1, 0.66, -3.4, { collide: false });
    g.interact.add(bed, { prompt: () => 'Sleep [E]', action: () => g.survival?.openSleep('cabin'), range: 2.6 });
    const stove = b.box(0.8, 0.8, 0.6, Mats.plain(0x1a1a1a, 0.6, 0.6), 2.9, 0.4, -4.2, {});
    b.cyl(0.09, 0.09, 4.4, Mats.plain(0x1a1a1a, 0.5, 0.6), 2.9, 3, -4.2);
    b.box(0.3, 0.18, 0.04, Mats.emissive(0xff7a2a, 2), 2.9, 0.42, -3.88, { collide: false, cast: false });
    g.interact.add(stove, { prompt: () => 'Wood stove: cook food [E]', action: () => g.survival?.openCook('stove'), range: 2.4 });
    this.stovePos = b.worldV(2.9, 0.6, -4.2);
    b.box(1.6, 0.75, 1.0, Mats.wood(0x7a5a3a), 1.2, 0.375, 0.5, {});
    for (const [x, z] of [[0.1, 0.5], [2.3, 0.5]]) b.box(0.45, 0.45, 0.45, Mats.wood(0x6a4a2c), x, 0.225, z, { collide: false });
    b.box(0.6, 0.9, 3, Mats.wood(0x7a5a3a), 3.6, 0.45, 2.6, {}); b.box(0.65, 0.05, 3.05, Mats.plain(0x5a5a52, 0.4), 3.6, 0.92, 2.6, { collide: false });
    const freezer = b.box(1.3, 0.9, 0.75, Mats.plain(0xe8e8e2, 0.4), -3.2, 0.45, 3.9, {});
    g.interact.add(freezer, { prompt: () => `Chest freezer (${g.storage?.get('freezer').weight().toFixed(0)}/${g.storage?.get('freezer').cap} kg) [E]`, action: () => g.ui?.openContainer('freezer'), range: 2.6 });
    const locker = b.box(1.0, 2.0, 0.6, Mats.plain(0x4a5a3a, 0.5, 0.4), -3.5, 1.0, 1.2, {});
    g.interact.add(locker, { prompt: () => 'Gear locker [E]', action: () => g.ui?.openContainer('locker'), range: 2.6 });
    b.mesh(new THREE.PlaneGeometry(2.2, 1.6), Mats.plain(0x6a2a1e, 1), 0.5, 0.012, -1.5, { rx: -Math.PI / 2, cast: false });
    const lamp = b.box(0.15, 0.3, 0.15, Mats.emissive(0xffd08a, 0.8), 1.2, 0.9, 0.5, { collide: false });
    g.lightAnchors.push({ name: 'cabin', pts: [b.worldV(0, 2.4, -1), b.worldV(0, 2.4, 3), b.worldV(-4.5, 2.4, 6.5), b.worldV(2.9, 0.8, -3.6)], color: 0xffc98a, intensity: 6, dist: 12, homeOnly: true });
    // trophy wall (west wall interior) + north wall
    this.slots = [];
    for (let i = 0; i < 4; i++) this.slots.push({ p: b.worldV(-3.75, 2.05, -1.8 + i * 1.6), ry: Math.PI / 2, local: [-3.75, 2.05, -1.8 + i * 1.6] });
    for (let i = 0; i < 2; i++) this.slots.push({ p: b.worldV(-1.5 + i * 3, 2.1, -4.75), ry: 0, local: [-1.5 + i * 3, 2.1, -4.75] });
    this.slots.forEach((s, i) => {
      const plaque = b.box(0.05, 0.5, 0.4, Mats.wood(0x4a3220), s.local[0], s.local[1], s.local[2], { collide: false }); if (s.ry === 0) plaque.rotation.y = Math.PI / 2;
      g.interact.add(plaque, { prompt: () => this.trophies[i] ? `${this.trophies[i].name} (remove [E])` : 'Empty trophy mount [E]', action: () => this.mountMenu(i), range: 2.8 });
      s.plaque = plaque;
    });
    // outside: firewood, outhouse, parking pad, processing station, clipboard
    for (let i = 0; i < 14; i++) b.cyl(0.13, 0.13, 0.6, Mats.wood(0x6a4a2a), 5.2 + (i % 5) * 0.27, 0.13 + Math.floor(i / 5) * 0.24, -3, { seg: 6, rx: Math.PI / 2 });
    b.collider(5.8, 0.4, -3, 1.6, 0.8, 0.7);
    const oh = new Builder(g, parent); oh.begin(pad.x + 20, Y, pad.z - 24, 0, 'outhouse');
    oh.box(1.4, 2.3, 0.1, Mats.wood(0x7a5a3a), 0, 1.15, -0.7); oh.box(0.1, 2.3, 1.4, Mats.wood(0x7a5a3a), -0.7, 1.15, 0); oh.box(0.1, 2.3, 1.4, Mats.wood(0x7a5a3a), 0.7, 1.15, 0);
    oh.box(1.4, 2.2, 0.08, Mats.wood(0x6a4a30), 0, 1.1, 0.7); oh.box(1.6, 0.1, 1.7, Mats.metal(0x5a5a5a), 0, 2.35, 0, { collide: false });
    b.box(17, 0.1, 12, Mats.gravel(), 21, -0.3, 18, { collide: false, cast: false }); b.noGrass(12.3, 11.8, 29.7, 24.2);
    this.parking = [b.worldV(16, 0, 15), b.worldV(21, 0, 15), b.worldV(26, 0, 15), b.worldV(16, 0, 21), b.worldV(21, 0, 21), b.worldV(26, 0, 21)];
    // gravel footpaths from the barn door out to the stable, the cows, the machine shed and the parking lot
    const path = (x0, z0, x1, z1, k) => { const L = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ry = Math.atan2(x1 - x0, z1 - z0); b.box(2, 0.1, L + 1.6, Mats.gravel(), cx, -0.315 - k * 0.008, cz, { ry, collide: false, cast: false }); const [wx, wz] = b.world(cx, cz); g.noGrass.push({ x: wx, z: wz, hx: 1.3, hz: L / 2 + 0.8, c: Math.cos(ry), s: Math.sin(ry) }); };
    path(-1, 9, -1, 16, 0); path(-1, 16, -33, 30, 1); path(-1, 16, 13, 17, 2); path(-1, 11, -20, 2, 3); path(-20, 2, -47, -10, 4); path(13, 17, 37, -16.5, 5);
    // gambrel processing station
    const wood = Mats.wood(0x5a3a22);
    const PX = 18.5; b.box(0.2, 3.2, 0.2, wood, PX - 1.5, 1.6, -4); b.box(0.2, 3.2, 0.2, wood, PX + 1.5, 1.6, -4); b.box(3.4, 0.2, 0.2, wood, PX, 3.1, -4);
    b.box(2, 0.85, 0.9, Mats.wood(0x7a5a3a), PX, 0.42, -2, {}); b.box(2.05, 0.05, 0.95, Mats.plain(0xd8d8d0, 0.4), PX, 0.87, -2, { collide: false });
    const table = b.box(2, 0.06, 0.9, Mats.plain(0xd8d8d0, 0.4), PX, 0.9, -2, { collide: false });
    g.interact.add(table, { prompt: () => 'Processing table: butcher quarters into cuts [E]', action: () => g.butcher?.openProcessing('home'), range: 2.6 });
    this.processPos = b.worldV(PX, 0, -4);
    const clip = b.box(0.3, 0.4, 0.04, Mats.plain(0xd8c8a0, 0.9), 0.6, 1.5, 5.2, { collide: false }); // on the barn wall by the door
    g.interact.add(clip, { prompt: () => 'Property projects clipboard [E]', action: () => this.openBoard(), range: 2.4 });
    // mailbox by the road
    b.box(0.1, 1.1, 0.1, wood, 31, 0.55, 26); b.box(0.5, 0.3, 0.25, Mats.plain(0x2a2a2a, 0.4, 0.5), 31, 1.2, 26, { collide: false });
    // dock on the lake
    const dock = new Builder(g, parent); const dx = pad.x - 40, dz = pad.z + 92; const lake = T.lakeLevel;
    dock.begin(dx, lake + 0.6, dz, -0.75, 'dock');
    dock.floor(-1.2, -1, 1.2, 14, 0, Mats.planks(0x7a6a5a)); dock.box(2.4, 0.15, 15, Mats.planks(0x7a6a5a), 0, -0.07, 6.5, { collide: false });
    for (let z = 0; z <= 14; z += 3.5) for (const x of [-1.1, 1.1]) dock.cyl(0.1, 0.1, 3, Mats.wood(0x4a3a2a), x, -1.2, z);
    this.dockEnd = dock.worldV(0, 0, 13);
    for (const k of this.upgrades) this.buildUpgrade(k);
    // Rocket's corner: a round cushion by the stove and her food & water dishes
    b.cyl(0.32, 0.34, 0.1, Mats.plain(0x6a3a5a, 0.95), 1.75, 0.05, -4.3, { seg: 14 }); b.cyl(0.24, 0.24, 0.04, Mats.plain(0x8a5a7a, 0.95), 1.75, 0.11, -4.3, { seg: 14 });
    for (const [x, c] of [[-1.75, 0x2a6ab8], [-1.45, 0xd8d8d0]]) b.cyl(0.08, 0.07, 0.05, Mats.plain(c, 0.4), x, 0.025, -4.55, { seg: 12 });
    g.rockit = new Cat(g, b, door);
    // dog kennel beside the barn: a little red doghouse with a white roof trim
    b.box(1.0, 0.8, 1.2, Mats.barn(0x9a2a1e), 9, 0.4, 5.6, {}); for (const s of [-1, 1]) { const rf = b.box(0.7, 0.06, 1.35, Mats.metal(0x5a5e62), 9 + s * 0.28, 0.98, 5.6, { collide: false }); rf.rotation.z = -s * 0.65; }
    b.box(0.42, 0.5, 0.05, Mats.plain(0x111111, 1), 9, 0.25, 6.21, { collide: false, cast: false }); b.cyl(0.14, 0.12, 0.08, Mats.plain(0xb8241a, 0.4), 9.8, 0.04, 6.4, { seg: 12 });
    this.kennel = b.worldV(9, 0, 7.2);
    g.homePos = b.worldV(-1, 0, 9); this.homeLook = b.worldV(-1, 0, 0);
    g.farm = new Farm(g, this.origin, parent); // horse stable (west) and cow shed with pasture (east)
    g.shed = new MachineShed(g, this.origin, parent); // garage & shop for trucks, cars, bikes, quads and sleds
    g.ranch = new Ranch(g, this); for (const k of this.upgrades) if (RANCH_UPGRADES[k]) { this.built[k] = false; this.buildUpgrade(k); }
  }

  // Quick travel: fade out, drop the player on the cabin porch facing the door, fade back in.
  goHome() { this.travel(this.game.homePos, this.homeLook, 'Home sweet home: you\'re at your barn.'); }
  goToCorlanes() {
    const g = this.game;
    this.travel(g.storeSpot, g.storeLook, 'You\'re at Corlanes Sporting Goods. Greg and Hank are inside.');
  }
  goToFeedStore() {
    const g = this.game; if (!g.feedSpot) return;
    this.travel(g.feedSpot, g.feedLook, "You're at Dutton Cattle & Farm Supply, outside Fireweed Fuel & Feed. Talk to John Dutton for cattle, hay and feed.");
  }
  goToSupply() {
    const g = this.game; if (!g.supplySpot) return;
    this.travel(g.supplySpot, g.supplyLook, "You're at Fireweed Building Supply. Talk to Wes at the counter to buy buildings for your property.");
  }
  goToFrostbite() {
    const g = this.game; if (!g.frostSpot) return;
    this.travel(g.frostSpot, g.frostLook, "You're at Frostbite Lodge in Frostbite Basin. It's freezing out here. Stay near the fire, and keep an eye out for the Yeti.");
  }
  goToShop(key) {
    const s = this.game.townSpots?.[key]; if (!s) return;
    this.travel(s.spot, s.look, `You're outside ${s.name} in ${s.town || 'Fireweed Flats'}.`);
  }
  goToDealer() {
    const d = this.game.dealerSite; if (!d) return;
    const open = this.game.vehicles?.dealerOpen?.() !== false;
    this.travel(d.returnSpot, d.showroomLook, open ? 'You\'re at Northern Ridge Powersports & Auto. Dale\'s at the desk.' : 'You\'re at Northern Ridge Powersports & Auto. They\'re closed right now (open 8 AM to 7 PM).');
  }
  travel(dest, look, msg) {
    const g = this.game, p = g.player, ui = g.ui;
    if (!g.playing || !dest) return; if (g.story?.C?.locked) { ui.note('Not now, Boss. You are in the middle of the story.', 'bad'); return; }
    if (this._going) return; this._going = true;
    if (ui.isOpen()) ui.close();
    ui.fade(1);
    setTimeout(() => {
      try {
        if (g.vehicles?.testDrive) { g.vehicles.endTest(true); ui.note('Test drive ended: Dale\'s got the truck back.', 'info'); }
        if (p.vehicle) g.vehicles.exit(true);
        p.stand = null; p.blind = null;
        const h = dest, t = look || dest;
        p.teleport(h.x, h.z, Math.atan2(-(t.x - h.x), -(t.z - h.z))); p.pitch = 0;
        p.updateCamera?.(0);
        ui.note(msg, 'good');
      } finally { this._going = false; setTimeout(() => ui.fade(0), 150); }
    }, 450);
  }

  // Where each optional farm building goes. Every spot is searched once, in a fixed order (so saves always rebuild in the same place):
  // the flattest ground near a roomy target, kept well clear of the barn, the other buildings and the pastures.
  spot(key) {
    const T = this.game.terrain, o = this.origin; if (!this.spots) {
      const at = (k) => ({ x: YARD[k][0], z: YARD[k][1] }); this.spots = { _barn: { x: 0, z: 0 }, _stable: at('stable'), _cow: at('cow'), _pasture: { x: YARD.cow[0], z: YARD.cow[1] + 10 }, _machine: at('machine'), _out: { x: 20, z: -24 }, _trophy: { x: 0, z: -9 }, _range: at('range'), _range2: { x: YARD.range[0], z: YARD.range[1] + 26 }, _windmill: at('windmill'), _parking: { x: 21, z: 18 }, _process: { x: 18.5, z: -4 } };
      const WANT = [['garage', 14, 52, 7], ['haybarn', 40, -62, 9], ['bunkhouse', 0, -58, 6], ['coop', -36, -52, 5], ['grainbins', 74, -44, 6], ['coolshed', 62, 20, 4], ['storage', 40, 50, 4], ['firepit', -20, 56, 3], ['woodshed', -22, -30, 3], ['solar', -22, 12, 2]];
      for (const [k, dx, dz, r] of WANT) {
        let best = { x: dx, z: dz }, bs = 1e9;
        for (let ox = -24; ox <= 24; ox += 3) for (let oz = -24; oz <= 24; oz += 3) {
          const x = dx + ox, z = dz + oz; let mn = 1e9, mx = -1e9, wet = false;
          for (let a = -r; a <= r; a += r / 2) for (let c = -r; c <= r; c += r / 2) { const px = o.x + x + a, pz = o.z + z + c; const h = T.heightAt(px, pz) - o.y; if (T.waterDepth(px, pz) > 0.05) wet = true; mn = Math.min(mn, h); mx = Math.max(mx, h); }
          let crowd = 0; for (const t of Object.values(this.spots)) { const d = Math.hypot(t.x - x, t.z - z); if (d < 30) crowd += (30 - d) * 3.2; }
          const rd = T.roadNear(o.x + x, o.z + z); if (rd && rd.d < rd.s.half + r + 4) crowd += 250; // not on the driveway
          const sc = (mx - mn) * 12 + Math.abs((mx + mn) / 2) * 4 + Math.hypot(ox, oz) * 0.25 + crowd + (wet ? 500 : 0) + (Math.hypot(x, z) > 100 ? 200 : 0);
          if (sc < bs) { bs = sc; best = { x, z }; }
        }
        this.spots[k] = best;
      }
    }
    return this.spots[key] || { x: 0, z: 0 };
  }
  buildUpgrade(key) {
    if (this.built[key]) return; const g = this.game; const o = this.origin;
    if (RANCH_UPGRADES[key]) { if (!g.ranch) return; this.built[key] = true; g.ranch.build(key, new Builder(g, this.parent), o); return; }
    const b = new Builder(g, this.parent); this.built[key] = true;
    if (key === 'garage') {
      { const S = this.spot('garage'); b.begin(o.x + S.x, o.y, o.z + S.z, 0, 'garage'); }; const s = Mats.metal(0x6a5a4a);
      b.foundation(-5, -6, 5, 6, 2); b.floor(-5, -6, 5, 6, 0, Mats.concrete());
      b.wall(-5, 6, 5, 6, 3.6, s, [{ c: 5, w: 8.4, y0: 0, y1: 3.2 }]); b.wall(-5, -6, 5, -6, 3.6, s); b.wall(-5, -6, -5, 6, 3.6, s); b.wall(5, -6, 5, 6, 3.6, s);
      b.roofGable(-5, -6, 5, 6, 3.6, 1.6, Mats.metal(0x3a4a3a), { alongX: false, gableMat: s });
      b.interior(-5, -6, 5, 6, -0.5, 3.6, 'Garage', 'concrete', { garage: true });
      for (let i = 0; i < 3; i++) b.box(2.4, 0.04, 0.5, Mats.plain(0x666666, 0.5, 0.5), -2, 0.6 + i * 0.6, -5.6, { collide: false });
      this.garageSpots = [b.worldV(-2.2, 0, 0), b.worldV(2.2, 0, 0)];
    } else if (key === 'woodshed') {
      { const S = this.spot('woodshed'); b.begin(o.x + S.x, o.y, o.z + S.z, 0, 'woodshed'); };
      for (const [x, z] of [[-2, -1], [2, -1], [-2, 1], [2, 1]]) b.box(0.15, 2.2, 0.15, Mats.wood(0x5a3a22), x, 1.1, z);
      b.box(4.6, 0.1, 2.8, Mats.metal(0x3a4a3a), 0, 2.25, 0, { collide: false });
      for (let i = 0; i < 40; i++) b.cyl(0.13, 0.13, 0.6, Mats.wood(0x6a4a2a), -1.8 + (i % 12) * 0.31, 0.13 + Math.floor(i / 12) * 0.25, -0.4, { seg: 6, rx: Math.PI / 2 });
      b.collider(0, 0.6, -0.4, 4, 1.2, 0.8);
    } else if (key === 'storage') {
      { const S = this.spot('storage'); b.begin(o.x + S.x, o.y, o.z + S.z, 0, 'storage'); }; const s = Mats.siding(0x8a6a48);
      b.foundation(-2.5, -2, 2.5, 2, 2); b.floor(-2.5, -2, 2.5, 2, 0, Mats.planks(0x8a6a48));
      b.wall(-2.5, 2, 2.5, 2, 2.6, s, [{ c: 2.5, w: 1.2, y0: 0, y1: 2.1 }]); b.wall(-2.5, -2, 2.5, -2, 2.6, s); b.wall(-2.5, -2, -2.5, 2, 2.6, s); b.wall(2.5, -2, 2.5, 2, 2.6, s);
      b.roofGable(-2.5, -2, 2.5, 2, 2.6, 1.2, Mats.shingles(), { alongX: true, gableMat: s });
      b.interior(-2.5, -2, 2.5, 2, -0.5, 2.6, 'Storage building', 'wood');
      const shelf = b.box(4, 1.8, 0.6, Mats.plain(0x5a5a5a, 0.5, 0.5), 0, 0.9, -1.6, {});
      g.interact.add(shelf, { prompt: () => 'Storage shelves [E]', action: () => g.ui?.openContainer('storage'), range: 2.6 });
    } else if (key === 'coolshed') {
      { const S = this.spot('coolshed'); b.begin(o.x + S.x, o.y, o.z + S.z, 0, 'coolshed'); }; const s = Mats.metal(0xd8d8d0);
      b.foundation(-3, -2.5, 3, 2.5, 2); b.floor(-3, -2.5, 3, 2.5, 0, Mats.concrete());
      b.wall(-3, 2.5, 3, 2.5, 2.8, s, [{ c: 3, w: 1.2, y0: 0, y1: 2.1 }]); b.wall(-3, -2.5, 3, -2.5, 2.8, s); b.wall(-3, -2.5, -3, 2.5, 2.8, s); b.wall(3, -2.5, 3, 2.5, 2.8, s);
      b.box(6.4, 0.2, 5.4, Mats.metal(0x8a8a82), 0, 2.9, 0, { collide: false });
      b.interior(-3, -2.5, 3, 2.5, -0.5, 2.8, 'Walk-in cooler', 'concrete', { cold: true });
      const rail = b.box(5, 0.1, 0.1, Mats.plain(0x999999, 0.3, 0.8), 0, 2.5, -1.5, { collide: false });
      g.interact.add(rail, { prompt: () => 'Walk-in cooler [E]', action: () => g.ui?.openContainer('coolshed'), range: 3 });
      const t = b.box(2, 0.9, 0.8, Mats.plain(0xe8e8e2, 0.3, 0.3), 0, 0.45, 1.2, {});
      g.interact.add(t, { prompt: () => 'Stainless cutting table [E]', action: () => g.butcher?.openProcessing('coolshed'), range: 2.6 });
    } else if (key === 'firepit') {
      { const S = this.spot('firepit'); b.begin(o.x + S.x, o.y - 0.3, o.z + S.z, 0, 'firepit'); };
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.mesh(new THREE.DodecahedronGeometry(0.22, 0), Mats.plain(0x6a6a64, 0.9), Math.cos(a) * 0.8, 0.12, Math.sin(a) * 0.8); }
      for (const [x, z, r] of [[2, 0, 0], [-2, 0, 0], [0, 2, Math.PI / 2]]) b.box(1.6, 0.4, 0.35, Mats.wood(0x6a4a2a), x, 0.2, z, { ry: r });
      const p = b.worldV(0, 0.3, 0); g.camp?.addFire(p, true);
    } else if (key === 'trophyroom') {
      b.begin(o.x + 0, o.y, o.z - 8.5, 0, 'trophyroom'); const logs = Mats.logs();
      b.foundation(-4, -3.5, 4, 3.5, 2); b.floor(-4, -3.5, 4, 3.5, 0, Mats.planks(0x8a6440));
      b.wall(-4, -3.5, 4, -3.5, 3, logs, [], { thick: 0.35 }); b.wall(-4, -3.5, -4, 3.5, 3, logs, [{ c: 3.5, w: 1.2, y0: 1, y1: 2, glass: true }], { thick: 0.35 }); b.wall(4, -3.5, 4, 3.5, 3, logs, [], { thick: 0.35 });
      b.wall(-4, 3.5, 4, 3.5, 3, logs, [{ c: 4, w: 1.2, y0: 0, y1: 2.1 }], { thick: 0.35 });
      b.roofGable(-4, -3.5, 4, 3.5, 3, 1.8, Mats.metal(0x3a4a3a), { alongX: true, gableMat: logs });
      b.interior(-4, -3.5, 4, 3.5, -0.5, 3, 'Trophy room', 'wood', { home: true, warm: true });
      const base = this.slots.length;
      for (let i = 0; i < 3; i++) this.slots.push({ p: b.worldV(-2.5 + i * 2.5, 2.0, -3.25), ry: 0, local: [-2.5 + i * 2.5, 2.0, -3.25], b });
      for (let i = 0; i < 3; i++) this.slots.push({ p: b.worldV(3.75, 2.0, -2 + i * 2), ry: -Math.PI / 2, local: [3.75, 2.0, -2 + i * 2], b });
      this.slots.slice(base).forEach((s, k) => {
        const i = base + k; const plaque = b.box(0.4, 0.5, 0.05, Mats.wood(0x4a3220), s.local[0], s.local[1], s.local[2], { collide: false }); if (s.ry !== 0) plaque.rotation.y = Math.PI / 2;
        g.interact.add(plaque, { prompt: () => this.trophies[i] ? `${this.trophies[i].name} (remove [E])` : 'Empty trophy mount [E]', action: () => this.mountMenu(i), range: 2.8 });
        s.plaque = plaque;
      });
      for (const i of Object.keys(this.trophies)) this.showTrophy(+i);
    } else if (key === 'solar') {
      { const S = this.spot('solar'); b.begin(o.x + S.x, o.y, o.z + S.z, 0, 'solar'); };
      const panel = b.box(3, 0.08, 1.8, Mats.plain(0x1a2a4a, 0.2, 0.6), 0, 1.6, 0, { collide: false }); panel.rotation.x = -0.6;
      b.box(0.1, 1.4, 0.1, Mats.plain(0x777777), -1.3, 0.7, 0.3); b.box(0.1, 1.4, 0.1, Mats.plain(0x777777), 1.3, 0.7, 0.3);
    }
  }

  openBoard(from) {
    const g = this.game; const shop = from === 'supply'; const rows = Object.entries(UPGRADES).map(([k, u]) => {
      const owned = this.upgrades.has(k);
      return `<div class="row ${owned ? '' : ''}" data-k="${k}"><div><b>${esc(u.name)}</b><small>${esc(u.desc)}</small></div><div>${owned ? '<span class="tag on">Built</span>' : `<button data-buy="${k}">${fmtMoney(u.price)}</button>`}</div></div>`;
    }).join('');
    g.ui.panel(`<div class="pbox"><div class="phead"><h2>${shop ? 'Fireweed Building Supply' : 'Property projects'}</h2><span class="muted">Wes Lindqvist, contractor · Balance ${fmtMoney(g.economy.money)}</span></div><div class="pbody"><p class="muted">${shop ? 'Pick a project and my crew builds it at your property right away. You can look it over when you get home.' : 'Upgrades are finished by the next morning (they appear right away).'}</p><div class="list">${rows}</div></div><div class="pfoot">${shop ? '<button data-biz class="primary" style="margin-right:auto">🏪 Buy a business</button>' : ''}<button data-close>Close</button></div></div>`, (el) => {
      const bz = el.querySelector('[data-biz]'); if (bz) bz.onclick = () => g.business.openBrokerage(() => this.openBoard(from));
      el.querySelectorAll('[data-buy]').forEach((btn) => btn.onclick = () => {
        const k = btn.dataset.buy; const u = UPGRADES[k];
        if (!g.economy.spend(u.price, u.name)) return;
        this.upgrades.add(k); this.buildUpgrade(k); g.ui.note(shop ? `${u.name} bought. Wes's crew is building it at your place now.` : `${u.name} built at your property.`, 'good'); g.audio?.cash(); this.openBoard(from);
        if (k === 'storage') g.storage.ensure('storage', 400); if (k === 'coolshed') g.storage.ensure('coolshed', 300);
      });
    });
  }
  mountMenu(i) {
    const g = this.game;
    if (this.trophies[i]) { const t = this.trophies[i]; g.inventory.add(t.stack); delete this.trophies[i]; this.hideTrophy(i); g.ui.note(`Took down ${t.name}.`, 'info'); return; }
    const list = g.inventory.items.filter((s) => s.id === 'antlers' || s.id === 'skull' || s.id === 'hide' || s.id === 'pelt' || s.id === 'shed');
    if (!list.length) { g.ui.note('You have no trophies to mount. Antlers, skulls and hides go here.', 'info'); return; }
    g.ui.panel(`<div class="pbox" style="width:min(520px,94vw)"><div class="phead"><h2>Mount a trophy</h2></div><div class="pbody"><div class="list">${list.map((s, k) => `<div class="row" data-k="${k}"><div><b>${esc(itemName(s))}</b><small>${esc(s.data?.detail || '')}</small></div><button>Mount</button></div>`).join('')}</div></div><div class="pfoot"><button data-close>Cancel</button></div></div>`, (el) => {
      el.querySelectorAll('[data-k]').forEach((r) => r.onclick = () => { const s = list[+r.dataset.k]; g.inventory.removeStack(s); this.trophies[i] = { name: itemName(s), stack: s }; this.showTrophy(i); g.ui.close(); g.ui.note(`Mounted: ${itemName(s)}`, 'good'); g.audio?.knock(); });
    });
  }
  showTrophy(i) {
    const s = this.slots[i]; const t = this.trophies[i]; if (!s || !t) return; this.hideTrophy(i);
    const sp = t.stack.data?.species || 'deer'; const kind = sp === 'moose' ? 'moose' : sp === 'elk' ? 'elk' : sp.includes('bear') ? 'bear' : 'deer';
    let m;
    if (t.stack.id === 'hide' || t.stack.id === 'pelt') { m = new THREE.Mesh(boxGeo(1.2, 1.0, 0.03, 0), new THREE.MeshStandardMaterial({ color: t.stack.data?.color || 0x6a4a2a, roughness: 1 })); }
    else m = buildMount(t.stack.id === 'skull' ? 'bear' : kind, 0.8 * (t.stack.data?.size || 1));
    m.position.copy(s.p); m.rotation.y = s.ry; this.parent.add(m); s.mesh = m;
  }
  hideTrophy(i) { const s = this.slots[i]; if (s?.mesh) { s.mesh.parent?.remove(s.mesh); s.mesh = null; } }
  parkingSpot(veh) {
    if (veh?.isHorse) { const s = this.game.farm?.freeStall(veh); if (s) return s.p; } // horses go in the stable
    else if (veh) { const s = this.game.shed?.spotFor(veh); if (s) return s; } // machines go in the garage & shop
    const spots = [...(this.garageSpots || []), ...(this.parking || [])]; const others = (this.game.vehicles?.owned() || []).filter((v) => v !== veh);
    return spots.find((s) => others.every((v) => v.pos.distanceTo(s) > 3)) || spots[0] || this.game.homePos;
  }
  serialize() { return { upgrades: [...this.upgrades], trophies: this.trophies, yard: 2 }; }
  // saves from before the yard was spread out: anything parked at home is put back in its place
  repark(d) { if (d?.yard === 2) return; for (const v of this.game.vehicles.owned()) { if (v.isBoat || Math.hypot(v.pos.x - this.origin.x, v.pos.z - this.origin.z) > 80) continue; v.pos.set(1e5, 0, 1e5); const s = this.parkingSpot(v); v.place(s, s.yaw ?? 0); } }
  load(d) {
    for (const k of d.upgrades || []) if (!this.upgrades.has(k)) { this.upgrades.add(k); this.buildUpgrade(k); }
    for (const i of Object.keys(this.trophies)) this.hideTrophy(+i);
    this.trophies = d.trophies || {}; for (const i of Object.keys(this.trophies)) this.showTrophy(+i);
  }
}
