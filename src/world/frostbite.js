// Frostbite Basin: a frozen high valley where it is always winter, and the Yeti's lair. Frostbite Lodge (a warm trapper's cabin
// with a stove, a bunk and a journal), a frozen pond, snowdrifts, ice spires, a snowman, warning signs along Frostbite Road,
// and the lair: a rock mound with a dark cave mouth and a scatter of bones. The climate itself lives in weather.js / terrain.js.
import * as THREE from 'three';
import { Builder, Mats, HingedDoor } from './buildings.js';
import { FROSTBITE } from './layout.js';
import { mulberry32 } from '../core/utils.js';
import { VEHICLES } from '../entities/vehicles.js';

const JOURNAL = [
  'DAY 3. Set my traps along the north ridge. Tracks everywhere that are not wolf, not bear. Four claw marks ahead of every toe. Told myself it is a big grizzly.',
  'DAY 9. Grizzlies sleep in winter. This does not. It walks the basin every night, upright, and it never leaves a trail going the other way. Something is sleeping up in the rocks east of here.',
  'DAY 12. It stands out in the blowing snow at dusk. Never closer. The second I look away it is closer. I have stopped looking away. I have stopped sleeping.',
  'DAY 14. Rule of the basin: do not run until you have to, do not stare when it is far, do not turn your back when it is near. If it comes, get to the door. It does not like the stove. Leaving at first light. If you are reading this, the lodge is yours. Keep the fire going. - E.K.',
];

export function buildFrostbite(game, parent) {
  const T = game.terrain; const p = T.pads.find((q) => q.name === 'Frostbite Lodge'); if (!p) return;
  const rnd = mulberry32(8841);
  const snowW = Mats.plain(0xf1f5f9, 0.95), iceM = new THREE.MeshStandardMaterial({ color: 0xbfe3f5, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.82 });
  const FB = game.frostbite = { name: FROSTBITE.name };

  // ---------------- Frostbite Lodge ----------------
  { const b = new Builder(game, parent); const rot = 0.5; b.begin(p.x, p.h + 0.3, p.z, rot, 'frostbite lodge');
    const logs = Mats.logs();
    b.foundation(-5, -3.8, 5, 3.8, 2); b.floor(-5, -3.8, 5, 3.8, 0, Mats.planks(0x6a4a30));
    b.wall(-5, 3.8, 5, 3.8, 2.8, logs, [{ c: 3, w: 1, y0: 0, y1: 2.05 }, { c: 7.6, w: 1.3, y0: 1, y1: 1.9, glass: true }], { thick: 0.32 });
    b.wall(-5, -3.8, 5, -3.8, 2.8, logs, [{ c: 5, w: 1.3, y0: 1, y1: 1.9, glass: true }], { thick: 0.32 });
    b.wall(-5, -3.8, -5, 3.8, 2.8, logs, [{ c: 3.8, w: 1.2, y0: 1, y1: 1.9, glass: true }], { thick: 0.32 });
    b.wall(5, -3.8, 5, 3.8, 2.8, logs, [], { thick: 0.32 });
    b.roofGable(-5, -3.8, 5, 3.8, 2.8, 1.9, snowW, { alongX: true, gableMat: logs, over: 0.7 });
    new HingedDoor(b, -2, 3.8, 1.0, 2.05, { name: 'Lodge door' });
    b.interior(-5, -3.8, 5, 3.8, -0.5, 2.8, 'Frostbite Lodge', 'wood', { warm: true, shelter: true });
    b.noGrass(-8, -7, 8, 7);
    // stone chimney + barrel stove (cook), bunks (sleep), table with the journal, firewood, rugs
    b.box(1.2, 3.6, 1.2, Mats.plain(0x6a6660, 1), 4.1, 1.8, -2.8, {}); b.box(0.95, 0.9, 0.5, Mats.plain(0x14100e, 1), 3.55, 0.45, -2.8, { collide: false });
    const st = b.box(0.6, 0.7, 0.5, Mats.plain(0x1a1a1a, 0.6, 0.6), 3.2, 0.35, 0.8, {}); b.cyl(0.07, 0.07, 2.6, Mats.plain(0x1a1a1a), 3.2, 1.9, 0.8);
    game.interact.add(st, { prompt: () => 'Wood stove: cook food [E]', action: () => game.survival?.openCook('stove'), range: 2.6 });
    for (const [x, z] of [[-4.1, -2.9], [-4.1, -1.7]]) { b.box(1.8, 0.45, 0.95, Mats.wood(0x5a3a22), x + 0.4, 0.22, z, {}); const m = b.box(1.7, 0.14, 0.88, Mats.plain(0x6a3a3a, 1), x + 0.4, 0.52, z, { collide: false }); game.interact.add(m, { prompt: () => 'Sleep in the bunk [E]', action: () => game.survival?.openSleep('remote'), range: 2.6 }); }
    b.box(1.8, 0.08, 1.0, Mats.wood(0x6a4a2c), 0, 0.78, -2.8, {}); for (const [x, z] of [[-0.8, -3.2], [0.8, -3.2], [-0.8, -2.4], [0.8, -2.4]]) b.box(0.08, 0.78, 0.08, Mats.wood(0x5a3a22), x, 0.39, z, { collide: false });
    const book = b.box(0.34, 0.05, 0.25, Mats.plain(0x5a2a1e, 0.9), -0.2, 0.84, -2.8, { collide: false });
    let entry = 0; game.interact.add(book, { prompt: () => "Read the trapper's journal [E]", action: () => { game.ui.subtitle(JOURNAL[entry % JOURNAL.length], 11); entry++; }, range: 2.6 });
    b.box(1.6, 0.9, 0.7, Mats.wood(0x5a3a22), -3.6, 0.45, 3.2, {}); for (let i = 0; i < 6; i++) b.cyl(0.12, 0.12, 0.7, Mats.plain(0x8a6a44), -3.6 + (i % 3 - 1) * 0.3, 1.05 + Math.floor(i / 3) * 0.24, 3.2, { rz: Math.PI / 2, seg: 7 });
    b.box(2.2, 0.02, 1.3, Mats.plain(0x7a2a24, 1), 0.4, 0.02, 0.6, { collide: false, cast: false });
    b.sign('FROSTBITE LODGE', 2.2, 0.4, 3, 2.35, 3.95, { w: 512, h: 90, bg: '#4a2f1a', fg: '#e8dcc0', border: null });
    game.lightAnchors ||= []; game.lightAnchors.push({ name: 'frostbite', pts: [b.worldV(0, 2.2, 0), b.worldV(-3, 2.2, -1), b.worldV(3, 1.6, 0.8)], color: 0xffa860, intensity: 6, dist: 9 });
    // porch campfire, woodpile, snowman, a sled, the frozen pond and a few ice spires
    game.camp?.addFire(b.worldV(7.5, 0.1, 6.5), false, true);
    b.cyl(0.14, 0.14, 1.5, Mats.plain(0x6a4a2a), 6.4, 0.2, 8.2, { rz: Math.PI / 2, seg: 7 }); b.cyl(0.14, 0.14, 1.5, Mats.plain(0x6a4a2a), 8.8, 0.2, 5.4, { rz: Math.PI / 2, ry: 0.9, seg: 7 });
    const sn = (r, y, x, z) => { const s = b.mesh(new THREE.SphereGeometry(r, 14, 10), snowW, x, y, z); return s; }; // snowman
    sn(0.55, 0.45, -8.8, 7.2); sn(0.4, 1.2, -8.8, 7.2); sn(0.28, 1.74, -8.8, 7.2); b.cyl(0.04, 0.0, 0.3, Mats.plain(0xe8742a), -8.8, 1.74, 7.5, { rx: Math.PI / 2, seg: 6 });
    b.box(0.5, 0.06, 0.5, Mats.plain(0x1a1a1a), -8.8, 2.05, 7.2, { collide: false }); b.cyl(0.18, 0.18, 0.3, Mats.plain(0x1a1a1a), -8.8, 2.2, 7.2, { seg: 10 });
    b.mesh(new THREE.CircleGeometry(21, 40), new THREE.MeshStandardMaterial({ color: 0x9cc7dd, roughness: 0.08, metalness: 0.15 }), -22, -0.24, 16, { rx: -Math.PI / 2, cast: false });
    b.mesh(new THREE.TorusGeometry(21, 1.1, 6, 40), snowW, -22, -0.35, 16, { rx: Math.PI / 2, cast: false });
    for (let i = 0; i < 14; i++) { const a = rnd() * 6.28, d = 28 + rnd() * 90, h = 1.8 + rnd() * 3.4; const [x, z] = [Math.cos(a) * d + 4, Math.sin(a) * d + 6]; b.mesh(new THREE.ConeGeometry(0.4 + rnd() * 0.5, h, 5), iceM, x, h / 2 - 0.2, z, { rz: (rnd() - 0.5) * 0.25 }); }
    const door = b.worldV(-2, 0, 4.2); FB.lodge = b.worldV(0, 0, 0); FB.porch = b.worldV(-2, 0, 6.6); FB.look = b.worldV(-2, 1.4, 3.8);
    game.frostSpot = FB.porch; game.frostLook = FB.look;
  }

  // ---------------- Frostbite Sled Shop: a snowmobile garage next to the lodge (park, refuel, repair, buy a mountain sled) ----------------
  { const b = new Builder(game, parent); const rot = 0.5, lx = 21, lz = -7;
    b.begin(p.x + lx * Math.cos(rot) + lz * Math.sin(rot), p.h + 0.3, p.z - lx * Math.sin(rot) + lz * Math.cos(rot), rot, 'sled shop');
    const logs = Mats.logs(), tin = Mats.metal(0x4a5a66), dark = Mats.plain(0x2a2a2a, 0.6, 0.4), wood = Mats.wood(0x5a3a22);
    b.foundation(-6, -5, 6, 5, 2); b.floor(-6, -5, 6, 5, 0, Mats.concrete(0x8a8a86));
    b.wall(-6, 5, 6, 5, 3.9, logs, [{ c: 6, w: 7.2, y0: 0, y1: 3.4 }], { thick: 0.3 }); // wide open front so sleds can ride straight in
    b.wall(-6, -5, 6, -5, 3.9, logs, [{ c: 9, w: 1.4, y0: 1.1, y1: 2.2, glass: true }], { thick: 0.3 });
    b.wall(-6, -5, -6, 5, 3.9, logs, [{ c: 5, w: 1.4, y0: 1.1, y1: 2.2, glass: true }], { thick: 0.3 }); b.wall(6, -5, 6, 5, 3.9, logs, [], { thick: 0.3 });
    b.roofGable(-6, -5, 6, 5, 3.9, 2.0, snowW, { alongX: true, gableMat: logs, over: 0.7 });
    b.interior(-6, -5, 6, 5, -0.5, 3.9, 'Frostbite Sled Shop', 'concrete', { shelter: true, garage: true });
    b.noGrass(-9, -8, 9, 12);
    b.box(11, 0.08, 6, Mats.plain(0xeef3f7, 0.95), 0, -0.18, 9, { collide: false, cast: false }); // trodden snow apron out front
    b.sign('FROSTBITE SLED SHOP', 7, 0.9, 0, 3.7, 5.2, { w: 1024, h: 130, bg: '#1b2c3a', fg: '#e8f4ff', border: '#e8772e', sub: 'snowmobile storage · fuel · repairs · sales', subColor: '#9ac8e8', glow: true });
    // workbench with a vise, tool wall, drums, tires, a rack of helmets, and the counter you trade at
    b.box(4.2, 0.9, 0.9, wood, -2.2, 0.45, -4.1, {}); b.box(4.4, 0.07, 1.05, Mats.plain(0x8a6a44, 0.7), -2.2, 0.93, -4.1, { collide: false }); b.box(0.18, 0.3, 0.2, dark, -3.8, 1.12, -4.1, { collide: false });
    b.box(4.2, 1.6, 0.06, Mats.plain(0xb8a888, 0.9), -2.2, 1.9, -4.9, { collide: false, cast: false });
    for (let i = 0; i < 9; i++) b.box(0.05 + (i % 3) * 0.03, 0.4 + (i % 4) * 0.08, 0.04, Mats.plain([0xc8c8c8, 0xe8a820, 0xd83a2a][i % 3], 0.5, 0.5), -3.9 + i * 0.4, 1.9, -4.82, { collide: false, cast: false });
    for (const [x, z, c] of [[4.6, -3.8, 0xc83a2a], [5.2, -3.4, 0x2a5a9a], [4.4, -2.9, 0x3a8a4a]]) b.cyl(0.32, 0.32, 0.9, Mats.plain(c, 0.55, 0.3), x, 0.45, z, { seg: 12 });
    for (let k = 0; k < 4; k++) b.cyl(0.38, 0.38, 0.22, Mats.plain(0x141414, 0.9), 4.9, 0.11 + k * 0.23, 2.6, { seg: 12 });
    for (const x of [-0.5, 0.5, 1.5]) { b.mesh(new THREE.SphereGeometry(0.17, 12, 8), Mats.plain([0xe8742a, 0x2a2a2a, 0xe8e8e8][Math.round(x + 0.5)], 0.4), x + 2.6, 1.6, -4.7, { cast: false }); }
    const counter = b.box(2.2, 1.0, 0.8, wood, 4.3, 0.5, -0.8, {}); const ctop = b.box(2.3, 0.07, 0.9, Mats.plain(0xd8c8a0, 0.7), 4.3, 1.03, -0.8, { collide: false });
    b.box(0.4, 0.26, 0.35, dark, 4.9, 1.2, -0.8, { collide: false }); b.box(0.3, 0.18, 0.04, Mats.emissive(0x7ad8a0, 0.6), 4.9, 1.36, -0.98, { collide: false, cast: false });
    b.sign('SLEDS · PARTS · REPAIRS', 2.2, 0.4, 4.3, 1.9, -1.25, { w: 512, h: 90, bg: '#1b2c3a', fg: '#e8f4ff', border: null }, Math.PI);
    game.lightAnchors ||= []; game.lightAnchors.push({ name: 'sledshop', pts: [b.worldV(-3, 3.2, 0), b.worldV(3, 3.2, 0), b.worldV(0, 3, -3), b.worldV(0, 3.2, 8)], color: 0xcfe6ff, intensity: 9, dist: 12 });
    game.interact.add(counter, { prompt: () => 'Sled shop: buy, refuel or repair [E]', action: () => game.sledShop.open(), range: 3.2 });
    game.interact.add(ctop, { prompt: () => 'Sled shop: buy, refuel or repair [E]', action: () => game.sledShop.open(), range: 3.2 });
    game.sledShop = {
      bay: b.worldV(-2.2, 0.35, 0.8), bay2: b.worldV(1.5, 0.35, 0.8), sale: b.worldV(0.2, 0.35, 2.8), yaw: rot + Math.PI, center: b.worldV(0, 0, 0), rot,
      open: () => {
        const g = game, V = g.vehicles; if (!V) return;
        const near = V.owned().filter((v) => v.def.type === 'sled' && v.pos.distanceTo(g.sledShop.center) < 40);
        const sleds = Object.entries(VEHICLES).filter(([, d]) => d.type === 'sled'), price = (d) => Math.round(d.price * 1.05);
        g.ui.panel(`<div class="pbox" style="width:min(560px,94vw)"><div class="phead"><h2>Frostbite Sled Shop</h2><span class="muted">${g.economy.label()}</span></div><div class="pbody"><div class="list">
          ${sleds.map(([k, d]) => `<div class="row"><div><b>${d.name}</b><small>${d.desc} +5% GST. Parked right here inside, out of the snow.</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">$${price(d).toLocaleString()}</span><button class="primary" data-buy="${k}">Buy</button></div></div>`).join('')}
          ${near.map((v, i) => `<div class="row"><div><b>${v.def.name}</b><small>Fuel ${v.fuel.toFixed(0)} / ${v.def.fuelCap} L · condition ${Math.round(v.cond)}%</small></div><div style="display:flex;gap:6px;align-items:center"><button data-fuel="${i}">Fill up</button><button data-fix="${i}">Repair</button></div></div>`).join('') || '<p class="muted">Ride a sled you own up to the shop to refuel or repair it. You can park it inside any time.</p>'}
          </div></div><div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
          el.querySelectorAll('[data-buy]').forEach((bt) => bt.onclick = () => { const k = bt.dataset.buy; if (!g.economy.spend(price(VEHICLES[k]), VEHICLES[k].name)) return; V.buySledAt(g.sledShop, k); g.ui.close(); });
          el.querySelectorAll('[data-fuel]').forEach((bt) => bt.onclick = () => { const v = near[+bt.dataset.fuel]; const need = v.def.fuelCap - v.fuel; if (need < 0.5) { g.ui.note('Already full.', 'info'); return; } if (!g.economy.spend(need * 1.9, 'Sled fuel')) return; v.fuel = v.def.fuelCap; g.audio?.cash(); g.ui.note(`Filled ${need.toFixed(0)} L.`, 'good'); g.sledShop.open(); });
          el.querySelectorAll('[data-fix]').forEach((bt) => bt.onclick = () => { const v = near[+bt.dataset.fix]; const cost = Math.round((100 - v.cond) * 6); if (cost < 1) { g.ui.note('She\'s in perfect shape.', 'info'); return; } if (!g.economy.spend(cost, 'Sled repair')) return; v.cond = 100; g.audio?.cash(); g.ui.note('Repaired.', 'good'); g.sledShop.open(); });
        });
      },
    };
  }

  // ---------------- warning signs along Frostbite Road ----------------
  { const pts = [[1000, -850, 'FROSTBITE BASIN', 'YETI COUNTRY · ENTER AT YOUR OWN RISK', '#8a1f1a'], [880, -790, 'WINTER CONDITIONS AHEAD', 'Snow tires · warm clothes · no hunting alone', '#2a4a6a']];
    for (const [x, z, t, s, col] of pts) { const tx = 0.89, tz = -0.45; const sx = x - tz * 6, sz = z + tx * 6; const b = new Builder(game, parent); b.begin(sx, T.heightAt(sx, sz), sz, Math.atan2(-tx, -tz), 'frostbite sign'); // beside the road, facing oncoming traffic
      b.cyl(0.07, 0.07, 2.6, Mats.wood(0x5a3a22), -1.1, 1.3, 0, { seg: 6 }); b.cyl(0.07, 0.07, 2.6, Mats.wood(0x5a3a22), 1.1, 1.3, 0, { seg: 6 });
      b.sign(t, 2.6, 0.7, 0, 2.2, 0.08, { w: 768, h: 210, bg: '#f4ead0', fg: col, border: col, sub: s, subColor: '#2a2a2a' }); }
  }

  // ---------------- the Yeti's lair: the steepest rocky shoulder on the east rim ----------------
  { let best = null, bs = -1;
    for (let a = -1.0; a <= 1.0; a += 0.05) for (let d = 120; d <= 170; d += 10) { const x = FROSTBITE.x + Math.cos(a) * d, z = FROSTBITE.z + Math.sin(a) * d - 20; if (T.waterDepth(x, z) > 0.05) continue; const hh = T.heightAt(x, z); const sl = Math.abs(T.heightAt(x + 6, z) - T.heightAt(x - 6, z)) + Math.abs(T.heightAt(x, z + 6) - T.heightAt(x, z - 6)); const s = sl + (hh - T.heightAt(FROSTBITE.x, FROSTBITE.z)) * 0.1; if (s > bs) { bs = s; best = { x, z }; } }
    const lx = best.x, lz = best.z, ly = T.heightAt(lx, lz); const face = Math.atan2(FROSTBITE.x - lx, FROSTBITE.z - lz); // cave mouth faces the basin centre
    const b = new Builder(game, parent); b.begin(lx, ly, lz, face, 'yeti lair'); const rock = Mats.plain(0x59616b, 1), dk = Mats.plain(0x14181e, 1);
    b.mesh(new THREE.DodecahedronGeometry(9, 1), rock, 0, 3.5, -5, { rx: 0.3 }); b.mesh(new THREE.DodecahedronGeometry(6, 1), rock, -8, 2, -1, { ry: 0.5 }); b.mesh(new THREE.DodecahedronGeometry(6.5, 1), rock, 8.5, 2.2, -1.5, { ry: 1.2 });
    b.mesh(new THREE.DodecahedronGeometry(4, 0), rock, -3.2, 5, 1.5); b.mesh(new THREE.DodecahedronGeometry(3.6, 0), rock, 3.6, 5.2, 1.2);
    b.mesh(new THREE.SphereGeometry(8, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.6), snowW, 0, 8.2, -5, { cast: false }); b.mesh(new THREE.SphereGeometry(5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.8), snowW, -8, 6.6, -1, { cast: false }); b.mesh(new THREE.SphereGeometry(5.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.8), snowW, 8.5, 6.8, -1.5, { cast: false });
    b.mesh(new THREE.CircleGeometry(2.6, 20), dk, 0, 2.4, 3.3, { cast: false }).scale.set(1, 1.15, 1); // cave mouth
    b.mesh(new THREE.TorusGeometry(2.7, 0.25, 6, 20, Math.PI), rock, 0, 2.4, 3.25, {});
    for (let i = 0; i < 14; i++) { const a = rnd() * 6.28, d = 4 + rnd() * 9; const bx = Math.sin(a) * d * 0.9, bz = 4 + Math.abs(Math.cos(a)) * d; b.cyl(0.05 + rnd() * 0.05, 0.05, 0.5 + rnd() * 0.6, Mats.plain(0xe8e4d2), bx, 0.12, bz, { rz: Math.PI / 2, ry: rnd() * 3, seg: 5 }); }
    for (const [x, z] of [[-1.8, 6.5], [2.2, 8], [0.4, 10.5]]) b.mesh(new THREE.SphereGeometry(0.28, 8, 6), Mats.plain(0xe8e4d2), x, 0.2, z, {});
    b.sign('TURN BACK', 1.4, 0.5, -4.5, 1.6, 7, { w: 384, h: 140, bg: '#e8dcc0', fg: '#7a1a14', border: '#7a1a14' });
    FB.lair = b.worldV(0, 0, 9); FB.cave = b.worldV(0, 0, 3.5);
  }

  // ---------------- snowdrifts and big rocks scattered over the basin ----------------
  { const N = 150, geo = new THREE.SphereGeometry(1, 10, 7), im = new THREE.InstancedMesh(geo, snowW, N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), pos = new THREE.Vector3(); let n = 0;
    for (let i = 0; i < 400 && n < N; i++) { const a = rnd() * 6.28, d = 18 + rnd() * (FROSTBITE.r - 18); const x = FROSTBITE.x + Math.cos(a) * d, z = FROSTBITE.z + Math.sin(a) * d;
      if (T.waterDepth(x, z) > 0.05 || Math.hypot(x - p.x, z - p.z) < 36) continue; const rd = T.roadNear(x, z); if (rd && rd.d < rd.s.half + 4) continue;
      const w = 2.5 + rnd() * 5; s.set(w, 0.5 + rnd() * 0.9, w * (0.6 + rnd() * 0.6)); e.set(0, rnd() * 3.14, 0); q.setFromEuler(e); pos.set(x, T.heightAt(x, z) - 0.1, z); m4.compose(pos, q, s); im.setMatrixAt(n++, m4); }
    im.count = n; im.instanceMatrix.needsUpdate = true; im.receiveShadow = true; parent.add(im); im.name = 'frostbite drifts'; }
  // the tracks of something that walks the basin every night: a few old prints near the lodge to hint at what is out there
  game.interact && (game.frostbite.ready = true);
}
