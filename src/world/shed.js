// Machine shed on the west side of your yard, doors facing the barn. Three big drive-in bays for trucks and cars,
// one bay with wheel chocks and a helmet shelf for dirt bikes, quads and sleds, a workbench where you can fix up
// whatever's parked inside for the price of parts, and a farm fuel tank out the side that's cheaper than town.
import * as THREE from 'three';
import { Builder, Mats, boxGeo } from './buildings.js';
import { Tex } from '../core/textures.js';
import { fmtMoney } from '../core/utils.js';

const SMALL = new Set(['atv', 'bike', 'sled']);
const FUEL_PRICE = 1.4;

export class MachineShed {
  constructor(game, origin, parent) {
    this.game = game; const g = game; const b = new Builder(g, parent); this.b = b;
    b.begin(origin.x - 30, origin.y - 0.25, origin.z + 16, Math.PI / 2, 'machine shed'); // local +z (the doors) faces east, toward the barn
    const H = 4.4, green = Mats.metal(0x4f5f4a), trim = Mats.plain(0xf0ece2, 0.6), roofM = Mats.metal(0x6a6e70), wood = Mats.wood(0x7a5a3a), dark = Mats.plain(0x2a2a2a, 0.5, 0.4);
    // slab and apron
    b.floor(-10.2, -6.2, 10.2, 6.2, 0, Mats.concrete(0x9a9893), { tile: 4 }); b.noGrass(-10.6, -6.6, 10.6, 12.4);
    b.box(20.4, 0.12, 6, Mats.concrete(0x8e8c87), 0, -0.05, 9.2, { collide: false, cast: false, tile: 4 });
    // walls: three big doors and one bike-bay door on the front
    b.wall(-10.1, -6, 10.1, -6, H, green, [{ c: 5, w: 1.2, y0: 1.6, y1: 2.4, glass: true }, { c: 15, w: 1.2, y0: 1.6, y1: 2.4, glass: true }], { thick: 0.2 });
    b.wall(-10, -6, -10, 6, H, green, [{ c: 6, w: 1, y0: 0, y1: 2.2 }], { thick: 0.2 }); // side man-door
    b.wall(10, -6, 10, 6, H, green, [{ c: 3.5, w: 1.4, y0: 1.6, y1: 2.4, glass: true }], { thick: 0.2 });
    const bays = [-7.5, -2.5, 2.5];
    b.wall(-10.1, 6, 10.1, 6, H, green, [...bays.map((x) => ({ c: x + 10, w: 4.2, y0: 0, y1: 3.8 })), { c: 17.5, w: 3.6, y0: 0, y1: 3.2 }], { thick: 0.2 });
    for (const x of [-10.05, 10.05]) for (const z of [-6.05, 6.05]) b.box(0.22, H + 0.1, 0.22, trim, x, H / 2, z, { collide: false, cast: false }); // corner trim
    for (const x of [...bays, 7.5]) { const w = x === 7.5 ? 3.6 : 4.2, top = x === 7.5 ? 3.2 : 3.8; // door trim and rolled-up doors
      for (const s of [-1, 1]) b.box(0.12, top, 0.08, trim, x + s * (w / 2 + 0.03), top / 2, 6.12, { collide: false, cast: false });
      b.box(w + 0.2, 0.12, 0.08, trim, x, top + 0.04, 6.12, { collide: false, cast: false });
      b.cyl(0.24, 0.24, w - 0.1, Mats.plain(0xe8e6e0, 0.5, 0.2), x, top - 0.25, 5.75, { rz: Math.PI / 2, seg: 12 });
    }
    // gable roof, ridge along the shed's length
    const rise = 1.7, half = 6.5;
    for (const s of [-1, 1]) { const L = Math.hypot(half, rise); const m = b.box(20.8, 0.12, L + 0.1, roofM, 0, H + rise / 2 + 0.05, s * half / 2, { collide: false }); m.rotation.x = s * Math.atan2(rise, half); }
    b.box(20.8, 0.12, 0.3, roofM, 0, H + rise + 0.07, 0, { collide: false });
    const gm = new THREE.MeshStandardMaterial({ map: Tex.metalRib(0x4f5f4a), roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide });
    const tg = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rise)]));
    for (const x of [-10.08, 10.08]) b.mesh(tg, gm, x, H, 0, { ry: Math.PI / 2 });
    b.sign('GARAGE & SHOP', 3.4, 0.5, 0, 4.1, 6.13, { w: 768, h: 112, bg: '#f0ece2', fg: '#2a3a28', border: '#2a3a28' });
    // bay stripes and a low wall between the truck bays and the bike bay
    const paint = Mats.plain(0xe8c21a, 0.6);
    for (const x of [-5, 0]) b.box(0.1, 0.02, 10.5, paint, x, 0.012, 0.3, { collide: false, cast: false });
    b.box(0.12, 1.2, 7.5, Mats.wood(0x9a8058), 5, 0.6, -2.25);
    // bike bay: chocks, helmet shelf, tire rack
    this.smallSpots = [[6.3, -3.2], [8.7, -3.2], [6.3, 1.6], [8.7, 1.6]];
    for (const [x, z] of this.smallSpots.slice(0, 2)) { b.box(0.3, 0.32, 0.4, dark, x, 0.16, z - 1.35, { collide: false }); b.box(0.05, 0.3, 0.4, dark, x - 0.09, 0.42, z - 1.35, { collide: false }); b.box(0.05, 0.3, 0.4, dark, x + 0.09, 0.42, z - 1.35, { collide: false }); }
    b.box(3, 0.05, 0.4, wood, 7.5, 1.7, -5.7, { collide: false }); b.box(3, 0.05, 0.4, wood, 7.5, 2.2, -5.7, { collide: false });
    [0xc8302a, 0x1a1a1a, 0xe8e8e2, 0xff6a00].forEach((c, i) => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), Mats.plain(c, 0.25, 0.1)); h.position.set(6.4 + i * 0.7, 1.73, -5.65); b.group.add(h); });
    for (let i = 0; i < 4; i++) b.mesh(new THREE.TorusGeometry(0.33, 0.12, 8, 16), Mats.plain(0x161616, 0.9), 9.55, 0.45, -5 + i * 0.32, { ry: 0 });
    // workbench, pegboard and toolbox along the back wall
    const bench = b.box(3.2, 0.9, 0.8, wood, -2.5, 0.45, -5.5, {}); b.box(3.3, 0.06, 0.85, Mats.plain(0x5a4a3a, 0.7), -2.5, 0.93, -5.5, { collide: false });
    b.box(3.2, 1.3, 0.04, Mats.plain(0xb89a6a, 0.9), -2.5, 1.8, -5.88, { collide: false, cast: false });
    for (let i = 0; i < 9; i++) b.box(0.05, 0.25 + (i % 3) * 0.08, 0.04, Mats.plain(i % 2 ? 0xc8302a : 0x8a8e90, 0.4, 0.6), -3.8 + i * 0.32, 1.8 + (i % 2) * 0.25, -5.83, { collide: false, cast: false });
    b.box(0.25, 0.2, 0.3, Mats.plain(0x2a4a8a, 0.4, 0.5), -1.3, 1.06, -5.45, { collide: false }); // vise
    b.box(0.8, 1.1, 0.5, Mats.plain(0xb8241a, 0.35, 0.4), 0.2, 0.55, -5.55, {}); for (let i = 0; i < 4; i++) b.box(0.7, 0.02, 0.02, Mats.plain(0xd8d8d8, 0.3, 0.8), 0.2, 0.3 + i * 0.22, -5.29, { collide: false, cast: false }); // rolling toolbox
    this.game.interact.add(bench, { prompt: () => 'Workbench: fix up vehicles parked in the shed [E]', action: () => this.openBench(), range: 2.8 });
    const phone = b.box(0.18, 0.28, 0.08, Mats.plain(0xd8c8a0, 0.5), 3.6, 1.5, -5.86, { collide: false }); b.box(0.06, 0.2, 0.06, Mats.plain(0x1a1a1a, 0.5), 3.54, 1.52, -5.8, { collide: false });
    this.game.interact.add(phone, { prompt: () => 'Wall phone: call Dale or the feed store [E]', action: () => this.game.ui.openPhone(), range: 2.4 });
    // oil drums, shelving, a floor jack
    for (const [x, z, c] of [[-9.4, -5.4, 0x1f4a7a], [-8.6, -5.4, 0xb8241a], [-9.4, -4.6, 0x3a5a2a]]) b.cyl(0.29, 0.29, 0.88, Mats.plain(c, 0.4, 0.5), x, 0.44, z, { collide: true, seg: 14 });
    b.box(0.5, 1.8, 2.4, Mats.plain(0x6a6a6a, 0.5, 0.5), -9.65, 0.9, -1.5, {});
    for (let i = 0; i < 6; i++) b.box(0.18, 0.28, 0.12, Mats.plain([0xd8b02a, 0x2a4a8a, 0x1a1a1a][i % 3], 0.4), -9.6, 1.02 + Math.floor(i / 3) * 0.6, -2.3 + (i % 3) * 0.6, { collide: false });
    b.box(0.35, 0.15, 1.1, Mats.plain(0xb8241a, 0.4, 0.5), -6, 0.08, -4.6, { collide: false });
    // lights
    for (const x of [-7.5, -2.5, 2.5, 7.5]) b.box(1.2, 0.06, 0.2, Mats.emissive(0xf4f0e0, 1.2), x, H - 0.05, 0, { collide: false, cast: false });
    g.lightAnchors?.push({ name: 'shed', pts: [b.worldV(-5, 4, 0), b.worldV(5, 4, 0), b.worldV(0, 4.3, 7)], color: 0xf4f0e0, intensity: 10, dist: 16 });
    b.box(0.3, 0.2, 0.25, Mats.emissive(0xffe2a0, 1.5), 0, 4.0, 6.3, { collide: false, cast: false }); // yard light over the doors
    // farm fuel tank on a stand out the north side
    const tank = new THREE.Group(); const tp = b.worldV(12.6, 0, 3.5); tank.position.set(tp.x, tp.y, tp.z); tank.rotation.y = b.o.rot; b.parent.add(tank);
    const red = Mats.plain(0xb8241a, 0.45, 0.35);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.2, 18), red); drum.rotation.z = Math.PI / 2; drum.position.y = 1.75; drum.castShadow = true; tank.add(drum);
    for (const s of [-1, 1]) for (const t of [-1, 1]) { const leg = new THREE.Mesh(boxGeo(0.1, 1.4, 0.1), Mats.plain(0x3a3a3a, 0.5, 0.5)); leg.position.set(s * 0.8, 0.7, t * 0.45); leg.rotation.z = -s * 0.12; leg.castShadow = true; tank.add(leg); }
    const hose = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 14, Math.PI * 1.3), Mats.plain(0x111111, 0.8)); hose.position.set(0.9, 1.0, 0.55); tank.add(hose);
    const lbl = new THREE.Mesh(boxGeo(1.0, 0.32, 0.02, 0), new THREE.MeshStandardMaterial({ map: Tex.sign('FARM FUEL', { w: 512, h: 160, bg: '#f0ece2', fg: '#b8241a', border: '#b8241a' }) })); lbl.position.set(0, 1.75, 0.63); tank.add(lbl);
    g.physics.addCircle(tp.x, tp.z, 1.0, tp.y - 1, tp.y + 2.4);
    this.game.interact.add(drum, { prompt: () => `Farm fuel tank: fill up vehicles by the shed, ${fmtMoney(FUEL_PRICE)}/L [E]`, action: () => this.fuelUp(), range: 3.4, size: 1.6 });
    this.tankPos = tp;
  }

  local(p) { const o = this.b.o, dx = p.x - o.x, dz = p.z - o.z; return [dx * o.cos - dz * o.sin, dx * o.sin + dz * o.cos]; }
  inside(p) { const [x, z] = this.local(p); return Math.abs(x) < 10 && Math.abs(z) < 6.2; }
  parked() { return (this.game.vehicles?.owned() || []).filter((v) => !v.isHorse && this.game.player.vehicle !== v && this.inside(v.pos)); }
  // A free spot for this vehicle: bikes, quads and sleds go in the bike bay first; trucks and side-by-sides in a big bay.
  spotFor(veh) {
    const others = (this.game.vehicles?.owned() || []).filter((v) => v !== veh);
    const big = [-7.5, -2.5, 2.5].map((x) => [x, -0.2]), small = this.smallSpots;
    const order = SMALL.has(veh.def.type) ? [...small, ...big] : big;
    for (const [x, z] of order) { const p = this.b.worldV(x, 0.05, z); if (others.every((v) => v.pos.distanceTo(p) > (SMALL.has(v.def.type) ? 1.3 : 2.4))) { p.yaw = this.b.o.rot; return p; } }
    return null;
  }
  openBench() {
    const g = this.game; const list = this.parked().filter((v) => v.cond < 99.5);
    if (!this.parked().length) { g.ui.note('Nothing parked in the shed. Drive something into a bay to work on it.', 'info'); return; }
    if (!list.length) { g.ui.note('Everything in the shed is running fine. Nothing to fix.', 'info'); return; }
    const cost = Math.round(list.reduce((s, v) => s + (100 - v.cond) * v.def.price * 0.0009 + 15, 0)), mins = list.length * 40;
    if (!g.economy.spend(cost, 'Parts')) return;
    for (const v of list) v.cond = 100;
    g.time.advance?.(mins); g.audio?.cash?.();
    g.ui.note(`You spend ${mins >= 60 ? `${(mins / 60).toFixed(1)} hours` : `${mins} minutes`} with your wrenches and fix up ${list.length === 1 ? `the ${list[0].def.name}` : `${list.length} machines`}. Parts cost ${fmtMoney(cost)} (way cheaper than Dale's shop).`, 'good');
  }
  fuelUp() {
    const g = this.game; const vs = (g.vehicles?.owned() || []).filter((v) => !v.isHorse && v.def.fuelCap > 0 && (this.inside(v.pos) || v.pos.distanceTo(this.tankPos) < 9));
    const need = vs.reduce((s, v) => s + Math.max(0, v.def.fuelCap - v.fuel), 0);
    if (!vs.length) { g.ui.note('Park a vehicle in the shed or beside the tank to fill it.', 'info'); return; }
    if (need < 0.5) { g.ui.note('Everything parked here is already full.', 'info'); return; }
    const cost = need * FUEL_PRICE; if (!g.economy.spend(cost, 'Farm fuel')) return;
    for (const v of vs) v.fuel = v.def.fuelCap;
    g.audio?.cash?.(); g.ui.note(`Topped up ${vs.length === 1 ? `the ${vs[0].def.name}` : `${vs.length} vehicles`}: ${need.toFixed(0)} L for ${fmtMoney(cost)}.`, 'good');
  }
}
