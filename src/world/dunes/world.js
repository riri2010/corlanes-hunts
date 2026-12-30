// Everything that stands on the Hollow Dunes besides the ground: the tunnel mouth, Sandpiper Landing (a lakeside resort town)
// and Windhaven (a wind-farm town on the bluffs), their shopkeepers, the dune dealer, a ferris wheel and the turbines.
// All of it is built once, in slices, in WORLD coordinates (dunes-local + OX) while the tunnel fade covers the screen.
import * as THREE from 'three';
import { Builder, Mats } from '../buildings.js';
import { shop, house, lampPost, counter, till, shelfUnit, table, stool, poke, outlet, rowPal } from '../towns.js';
import { buildDock } from '../towns.js';
import { Shopkeeper, Townsperson } from '../../entities/npc.js';
import { Vehicle, VEHICLES } from '../../entities/vehicles.js';
import { fmtMoney, esc, pick, mulberry32 } from '../../core/utils.js';
import { buildTunnel } from './tunnel.js';
import { OX, LAKE, B_PORTAL } from './layout.js';

const PI = Math.PI;
const DUNE_RIDES = ['rail', 'sxs_sport', 'atv_sandhog', 'truck_crawler'];

// a town frame: u runs along the highway, v across it. Shops on +v face -v and vice versa.
function frame(cx, cz, ux, uz) {
  const l = Math.hypot(ux, uz); ux /= l; uz /= l; const vx = -uz, vz = ux;
  return { cx, cz, ux, uz, vx, vz, P: (s, q) => [cx + s * ux + q * vx, cz + s * uz + q * vz], rot: (fx, fz) => Math.atan2(fx, fz) };
}
const faceRot = (F, q) => (q > 0 ? F.rot(-F.vx, -F.vz) : F.rot(F.vx, F.vz));

function dealerPanel(g, site) {
  const rows = DUNE_RIDES.map((k) => { const d = VEHICLES[k]; return `<div class="row"><div><b>${esc(d.name)}</b><small>${esc(d.desc)}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(Math.round(d.price * 1.05))}</span><button data-dune="${k}" class="primary">Buy</button></div></div>`; }).join('');
  g.ui.panel(`<div class="pbox"><div class="phead"><h2>Dune Runner Rentals & Sales</h2><span class="muted">All prices + 5% GST · ${fmtMoney(g.economy.money)} available</span></div><div class="pbody"><p class="muted" style="margin-bottom:8px">Built for sand, rock and mud. Cooper hands you the keys with a full tank.</p><div class="list">${rows}</div></div><div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
    el.querySelectorAll('[data-dune]').forEach((b) => b.onclick = () => {
      const k = b.dataset.dune, d = VEHICLES[k], cost = Math.round(d.price * 1.05); if (!g.economy.spend(cost, d.name)) return;
      const v = new Vehicle(g, k, { owned: true, pos: site.pickup, yaw: site.yaw, fuel: d.fuelCap }); g.vehicles.list.push(v); g.audio?.cash(); g.ui.close();
      g.ui.note(`Purchased ${d.name} for ${fmtMoney(cost)}! It's out front with a full tank.`, 'good'); g.ui.subtitle(`Cooper: ${pick(['Keep the rubber side down. Sand will forgive a lot but not everything.', 'Air down the tyres on the big dunes. She floats better.', 'Stay off the lake ice. And the lake. And the pond that is not a pond.'])}`, 5);
    });
  });
}

export function setupDunesWorld(R) {
  R.builders = [landing, windhaven, tunnelB];
  const spin = [];
  R.tickParts = [(dt) => { for (const f of spin) f(dt); }];

  // ---------------------------------------------------------------- tunnel mouth on the dunes side
  async function tunnelB(R, onStep) {
    const g = R.g, B = R.B; const grp = new THREE.Group(); R.world.add(grp);
    buildTunnel(g, grp, { name: 'Hollow Dunes Tunnel', sign: 'CORLANES · HWY 77', sub: 'EAST PORTAL · 14 KM', mouth: { x: B_PORTAL.mouth, z: B_PORTAL.z }, end: { x: B_PORTAL.end, z: B_PORTAL.z }, hAt: (x, z) => B.heightAt(x - OX, z) });
    // a welcome sign on the apron
    const b = new Builder(g, grp); const x = B_PORTAL.mouth + 60, z = B_PORTAL.z - 14; b.begin(x, B.heightAt(x - OX, z) + 0.1, z, -PI / 2 + 0.2, 'welcome');
    for (const sx of [-1, 1]) b.box(0.3, 3.6, 0.3, Mats.wood(0x4a3a22), sx * 3.9, 1.8, 0, {});
    b.sign('THE HOLLOW DUNES', 8, 1.8, 0, 3.0, 0.05, { w: 1024, h: 230, bg: '#5a3a1a', fg: '#ffe8b0', border: '#e8b860', sub: 'Dunes · Great Hollow Lake · Fresh Air', subColor: '#f4d898', glow: true }, 0);
    b.sign('THE HOLLOW DUNES', 8, 1.8, 0, 3.0, -0.2, { w: 1024, h: 230, bg: '#5a3a1a', fg: '#ffe8b0', border: '#e8b860', sub: 'Dunes · Great Hollow Lake · Fresh Air', subColor: '#f4d898', glow: true }, PI);
  }

  // ---------------------------------------------------------------- Sandpiper Landing: a lakeside resort town
  async function landing(R, onStep) {
    const g = R.g, B = R.B, L = B.landing, Y = B.townH; const cx = L.x + OX, cz = L.z;
    (R.pois ||= []).push({ name: 'Sandpiper Landing', x: cx, z: cz, kind: 'town' }, { name: 'Great Hollow Lake', x: LAKE.x + OX, z: LAKE.z, kind: 'poi' }, { name: 'Hollow Dunes Tunnel', x: B_PORTAL.mouth, z: B_PORTAL.z, kind: 'poi' });
    const F = frame(cx, cz, 200, -84); // the highway's direction through the town (see dunes/terrain roads)
    const parent = R.world, T = g.terrain; const town = 'Sandpiper Landing';
    const front = (q) => (q > 0 ? 1 : -1);
    const SH = (key, name, s, q, o) => { const [x, z] = F.P(s, q); return shop(g, parent, { key, name, x, z, y: Y + 0.2, rot: faceRot(F, q), town, ...o }); };
    const keeper = (b, name, look, action, hello, lines) => g.townsfolk.push(new Shopkeeper(g, name, look, b.keeper, b.rot, { action, greetRange: 6, idle: ['wipe', null, 'reach'], hello, lines }));
    // entrance sign
    { const b = new Builder(g, parent); const [x, z] = F.P(-84, 0); b.begin(x, B.heightAt(x - OX, z) + 0.1, z, F.rot(F.ux, F.uz) + PI, 'town sign'); b.box(0.35, 3.8, 0.35, Mats.wood(0x6a4a2a), -4.6, 1.9, 0, {}); b.box(0.35, 3.8, 0.35, Mats.wood(0x6a4a2a), 4.6, 1.9, 0, {});
      const so = { w: 1024, h: 274, bg: '#1f5a6a', fg: '#fff6dc', border: '#f0d890', sub: 'Pop. 212 · Beach · Boardwalk · Sand Rails', subColor: '#d8f0f0', glow: true };
      b.sign('SANDPIPER LANDING', 7.6, 1.6, 0, 3.2, 0.05, so, 0); b.sign('SANDPIPER LANDING', 7.6, 1.6, 0, 3.2, -0.2, so, PI); }
    { const b = new Builder(g, parent); b.begin(cx, Y, cz, 0, 'street'); b.noGrass(-110, -110, 110, 110); }

    // --- the dune dealer (inland row)
    await R.beat(); let b = SH('sl_dealer', 'Dune Runner Rentals & Sales', -30, 20, { w: 16, d: 12, ext: Mats.siding(0xc87a3a), facade: Mats.siding(0x3a2a1a), roof: Mats.metal(0x3a3e42), awning: [Mats.plain(0xe8772e, 0.7), Mats.plain(0xfff0d0, 0.7)], icon: '🏜️', desc: 'Cooper · sand rails, side-by-sides, paddle-tire ATVs and rock crawlers', sign: { text: 'DUNE RUNNER', bg: '#3a2410', fg: '#ffd890', border: '#e8772e', sub: 'RAILS · SXS · QUADS · CRAWLERS', subColor: '#f4c888', glow: true } });
    await R.beat(); counter(b, -2, -3.8, 7, Mats.wood(0x3a2a1a), Mats.wood(0x8a6a3a)); till(b, 0.4, -3.8); shelfUnit(b, 0, -5.4, 14, 'x', [0xe8772e, 0x2a2a2a, 0xd8d0b8, 0x3a6a8a, 0xc8a02a], 4, 71);
    for (let i = 0; i < 4; i++) b.box(0.9, 0.9, 0.9, Mats.plain([0xe8772e, 0x2a2a2a, 0x3a6a8a, 0xc8302a][i], 0.8), -5.5 + i * 1.2, 0.45, 3.2, { collide: false }); // helmets-in-boxes
    const [fx, fz] = F.P(-30, 20 - 12), pick0 = new THREE.Vector3(fx - F.vx * 4, B.heightAt(fx - F.vx * 4 - OX, fz - F.vz * 4) + 0.4, fz - F.vz * 4);
    const site = { pickup: pick0, yaw: Math.atan2(-F.vx, -F.vz) };
    const dAct = () => dealerPanel(g, site); poke(g, b, -0.8, 1.2, -3.8, 'Dune Runner: browse & buy [E]', dAct);
    await R.beat(); keeper(b, 'Cooper', { skin: 0xd8a070, shirt: 0xc8601a, shirt2: 0x2a1a0a, pants: 0x4a3a28, hair: 0x2a1a0a, cap: 0x2a1a0a, tag: 'COOPER' }, dAct, ['Sand rail or crawler? I can tell by your face.', 'Careful on that first dune, it bites.'], ['Air down your tyres and the sand floats you.', 'Crescent dunes slip face downwind. Climb the soft side, come down the steep.', 'Night driving in the dunes? Bold. Bring a friend.', 'Folks hear things out past Windhaven. Coyotes. Probably coyotes.']);
    for (const [i, k] of DUNE_RIDES.entries()) { await R.beat(); const [x, z] = F.P(-52 + i * 7.5, 38); g.vehicles.list.push(new Vehicle(g, k, { display: true, pos: new THREE.Vector3(x, B.heightAt(x - OX, z) + 0.2, z), yaw: faceRot(F, 20) + (i % 2 ? 0.25 : -0.2), paint: [0xe8772e, 0x2c4a6a, 0xd8a02a, 0x5a4a32][i] })); }
    onStep?.('landing', 0.7);

    // --- more of the inland row
    await R.beat(); b = SH('sl_grill', 'Sandbar Grill & Ice Cream', 2, 20, { w: 14, d: 11, ext: Mats.siding(0x4aa0b0), facade: Mats.siding(0xfff0d0), roof: Mats.metal(0x2a6a7a), awning: [Mats.plain(0xe8587a, 0.7), Mats.plain(0xfff6e0, 0.7)], icon: '🍦', desc: 'Marlo · fish tacos, shakes and sunburn remedies', sign: { text: 'SANDBAR GRILL', bg: '#1f6a7a', fg: '#fff6dc', border: '#f0d890', sub: 'FISH TACOS · SHAKES · SOFT SERVE', subColor: '#d8f4f0', glow: true } });
    await R.beat(); counter(b, 0, -3.6, 8, Mats.plain(0x2a6a7a, 0.5), Mats.wood(0xe8d8a8)); for (let i = 0; i < 6; i++) stool(b, -3 + i * 1.2, -2.5, 0xe8587a); till(b, 3.2, -3.6); for (const lx of [-4.2, 0, 4.2]) table(b, lx, 2.6);
    const gAct = () => g.newtowns.eatery('Sandbar Grill & Ice Cream', 'Marlo', [['Perch tacos', 'Fresh from the lake, lime and slaw.', 14, { f: 52, d: 4, b: 0.3 }], ['Dune burger', 'Double patty. Sand optional.', 16, { f: 60, d: 2, b: 0.3 }], ['Soft-serve cone', 'Swirl of vanilla.', 5, { f: 14, d: 8, b: 0 }], ['Huckleberry shake', 'Thick enough to hold a straw upright.', 8, { f: 22, d: 22, b: 0.1 }], ['Iced tea', 'Sweet and cold.', 3, { f: 0, d: 18, b: 0.1 }], ['Walleye basket', 'Crispy, with fries.', 17, { f: 66, d: 3, b: 0.4, r: 2 }]], ['"Waves were big yesterday. Big as a lake gets, anyway."', '"A fella swore a deer was staring at him all night from the dunes. I told him deer don\'t do that."', '"The Ferris wheel only breaks down on Tuesdays."', '"Don\'t go out on the dunes after dark. I\'m not saying why. I\'m just saying."'], [9, 23]);
    await R.beat(); poke(g, b, 3.8, 1.2, -3.6, 'Sandbar Grill: order food [E]', gAct); keeper(b, 'Marlo', { skin: 0xe8c0a0, shirt: 0x2a8a9a, shirt2: 0xfff6dc, pants: 0xe0d8c0, hair: 0xd8a040, tag: 'MARLO', wide: 1.05 }, gAct, ['Hungry? Salty? Sunburned? I fix all three.', 'Pull up a stool, hon.'], ['The perch are running along the east weeds.', 'My shakes are famous. By which I mean three people like them.', 'Windhaven\'s diner won\'t tell you this but my fries are better.']);
    await R.beat(); b = SH('sl_tackle', 'Beachcomber Bait & Tackle', 28, 20, { w: 12, d: 10, ext: Mats.siding(0xe0c890), facade: Mats.siding(0x2a6a8a), roof: Mats.metal(0x4a4e52), awning: [Mats.plain(0x2a6a8a, 0.7), Mats.plain(0xfff6e0, 0.7)], icon: '🎣', desc: 'Ruthie · tackle, lures, bait and beach gear', sign: { text: 'BEACHCOMBER TACKLE', bg: '#1f4a6a', fg: '#fff6dc', border: '#9ad8f0', sub: 'BAIT · LURES · HIDES BOUGHT', subColor: '#d8f0f8', glow: true } });
    await R.beat(); counter(b, -1.5, -3.2, 6, Mats.plain(0x2a5a7a, 0.5), Mats.wood(0xe8d8a8)); till(b, 0.5, -3.2); shelfUnit(b, 0, -4.6, 11, 'x', [0xd8a02a, 0x3a8ad8, 0xe0e0e0, 0xc8302a, 0x3a8a3a], 4, 73);
    const tAct = () => g.newtowns.vendor('Beachcomber Bait & Tackle', 'Ruthie', [['FISHING', ['rod_spin', 'spear_fish', 'bait_worms', 'lures', 'lure_jig']], ['BEACH & TRAIL', ['water', 'firstaid', 'jerrycan', 'headlamp', 'scent_spray']], ['SNACKS', ['jerky', 'trailmix', 'chocolate', 'noodles']]], 'Big pike hang by the east reeds. The deep water by the dunes goes to walleye at dusk. Bring me hides and I\'ll buy them.', [7, 21], true);
    await R.beat(); poke(g, b, -0.8, 1.2, -3.2, 'Beachcomber: tackle & supplies [E]', tAct); keeper(b, 'Ruthie', { skin: 0xd0a078, shirt: 0x3a7a9a, shirt2: 0xfff6dc, pants: 0x4a5a4a, hair: 0x9a9a98, cap: 0xe0c890, tag: 'RUTHIE' }, tAct, ['Morning! Fish are biting.', 'Mind the sand on my floor. I mind the sand on everything.'], ['Pike like it bright, walleye like it dark.', 'The lake is eleven fathoms off the east dunes. Eleven.', 'People swear they\'ve seen a big shadow under the dock. Probably a log.']);
    // franchises on the lakeside row
    await R.beat(); outlet(g, parent, 'biz_sl_pizza', { ...(() => { const [x, z] = F.P(-24, -20); return { x, z }; })(), y: Y + 0.2, rot: faceRot(F, -20), w: 10, d: 8 });
    await R.beat(); outlet(g, parent, 'biz_sl_wash', { ...(() => { const [x, z] = F.P(6, -20); return { x, z }; })(), y: Y + 0.2, rot: faceRot(F, -20), w: 10, d: 8 });
    onStep?.('landing', 0.8); await R.beat();

    // --- beach cabins, umbrellas, boardwalk and the dock
    const cols = [0x6fa8b8, 0xd8a860, 0xc8706a, 0x88a870, 0xe0d098, 0xa890c0, 0x5a9ab0, 0xd88a5a];
    for (let i = 0; i < 8; i++) { await R.beat(); const [x, z] = F.P(-60 + i * 17, -52 - (i % 2) * 5); house(g, parent, { x, z, rot: F.rot(-F.vx, -F.vz), col: cols[i], roof: i % 2 ? 0x2a4a5a : 0x5a3a2a, w: 7 + (i % 3) * 0.4 }); }
    await R.beat(); { const rnd = mulberry32(5); const bb = new Builder(g, parent); for (let i = 0; i < 18; i++) { const s = -62 + rnd() * 130, q = -66 - rnd() * 16, [x, z] = F.P(s, q); bb.begin(x, B.heightAt(x - OX, z), z, rnd() * 6, 'umbrella'); const c = [0xe8587a, 0xf0c030, 0x3a9ad8, 0xffffff, 0x58c878][i % 5];
      bb.cyl(0.03, 0.03, 2.4, Mats.wood(0xdddddd), 0, 1.2, 0, {}); bb.mesh(new THREE.ConeGeometry(1.5, 0.55, 8), Mats.plain(c, 0.8), 0, 2.5, 0, { cast: true }); bb.box(1.9, 0.12, 0.7, Mats.plain(0xf0e8d0, 0.9), 0.4, 0.12, 1.6, { collide: false }); bb.box(0.7, 0.4, 0.1, Mats.plain(c, 0.8), 0.4, 0.4, 1.3, { collide: false, ry: 0 }); } }
    await R.beat(); { const bb = new Builder(g, parent); const [x, z] = F.P(-4, -60); bb.begin(x, Y + 0.05, z, F.rot(F.ux, F.uz), 'boardwalk'); bb.box(140, 0.2, 4, Mats.planks(0x9a7e5a), 0, 0, 0, { collide: false }); for (let sx = -66; sx <= 66; sx += 12) { bb.cyl(0.06, 0.08, 3.4, Mats.plain(0x3a3a3a, 0.5, 0.5), sx, 1.7, -1.9, { collide: true }); bb.box(0.8, 0.14, 0.4, Mats.emissive(0xffe6b0, 1.0), sx, 3.4, -1.9, { collide: false }); g.lightAnchors.push({ name: 'lamp', pts: [bb.worldV(sx, 3.3, -1.9)], color: 0xffe6b0, intensity: 8, dist: 14 }); } }
    await R.beat(); { const [x, z] = F.P(-4, -92); buildDock(g, parent, { name: 'Sandpiper Landing Dock', x, z, rot: F.rot(-F.vx, -F.vz), wl: LAKE.level, deckTop: LAKE.level + 0.9, len: 38, w: 2.8, tee: { len: 12, w: 2.6 }, scanFrom: -6 }); }
    // street lamps
    await R.beat(); { const lb = new Builder(g, parent); for (let s = -80; s <= 80; s += 20) for (const q of [-7, 7]) { const [x, z] = F.P(s, q); lb.begin(x, Y, z, 0, 'lamp'); lampPost(g, lb, 0, 0, 0xffe0a0); } }
    onStep?.('landing', 0.9); await R.beat();

    // --- ferris wheel on the boardwalk
    await R.beat(); { const [x, z] = F.P(46, -70), y = Y; const wg = new THREE.Group(); wg.position.set(x, y + 13.5, z); wg.rotation.y = Math.atan2(-F.uz, F.ux); R.world.add(wg);
      wg.userData.dynamic = true; const wheel = new THREE.Group(); wg.add(wheel); const metal = Mats.plain(0xe8e4d8, 0.5, 0.3), ring = new THREE.Mesh(new THREE.TorusGeometry(11, 0.22, 6, 40), metal); wheel.add(ring); wheel.add(new THREE.Mesh(new THREE.TorusGeometry(6, 0.14, 6, 30), metal));
      const gond = []; for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; const sp = new THREE.Mesh(new THREE.BoxGeometry(11, 0.1, 0.1), metal); sp.rotation.z = a; sp.position.set(Math.cos(a) * 5.5, Math.sin(a) * 5.5, 0); wheel.add(sp);
        const gd = new THREE.Group(); gd.position.set(Math.cos(a) * 11, Math.sin(a) * 11, 0); const car = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.3, 1.5), Mats.plain([0xe8587a, 0xf0c030, 0x3a9ad8, 0x58c878][i % 4], 0.6), 0, -0.8, 0); car.position.y = -1.0; gd.add(car); const roof = new THREE.Mesh(new THREE.BoxGeometry(2, 0.12, 1.8), Mats.plain(0xffffff, 0.6)); roof.position.y = -0.3; gd.add(roof); const lt = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.4), Mats.emissive(0xffe6a0, 1.4)); lt.position.y = -0.2; gd.add(lt); wheel.add(gd); gond.push(gd); }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.6, 12), Mats.plain(0xc8302a, 0.5)); hub.rotation.x = PI / 2; wheel.add(hub);
      const lg = new Builder(g, R.world); lg.begin(x, y, z, Math.atan2(-F.uz, F.ux), 'wheel legs'); for (const sz of [-1.2, 1.2]) for (const sx of [-1, 1]) { const m = lg.mesh(new THREE.BoxGeometry(0.4, 14.5, 0.4), metal, sx * 3.4, 6.6, sz, { rz: -sx * 0.24 }); } lg.collider(0, 7, 0, 9, 14, 3.4);
      lg.box(10, 0.5, 5, Mats.concrete(0x8a8a86), 0, 0.15, 0, { collide: false }); lg.sign('SANDPIPER WHEEL', 6, 1.0, 0, 1.4, 1.9, { w: 768, h: 128, bg: '#c8302a', fg: '#fff6dc', border: '#fff6dc', glow: true }, 0);
      g.lightAnchors.push({ name: 'wheel', pts: [new THREE.Vector3(x, y + 13.5, z + 2)], color: 0xffd8a0, intensity: 14, dist: 40 });
      spin.push((dt) => { wheel.rotation.z += dt * 0.07; for (const gd of gond) gd.rotation.z = -wheel.rotation.z; }); }
    // townsfolk
    const walk = (name, look, pts) => g.townsfolk.push(new Townsperson(g, name, look, pts.map(([x, z]) => new THREE.Vector3(x, Y + 0.1, z)), {}));
    walk('Pip', { fem: 1, skin: 0xd8a888, shirt: 0xe8587a, pants: 0xe0d8c0, hair: 0x5a3a1a }, [F.P(-40, 2), F.P(0, 8), F.P(38, 2), F.P(0, -12)]);
    walk('Greta', { fem: 1, style: 'long', skin: 0xe8c0a0, shirt: 0x3a9ad8, pants: 0x3a3a3a, hair: 0xd8c8a0 }, [F.P(30, -64), F.P(-30, -64), F.P(-5, -76)]);
    walk('Otto', { skin: 0xc89070, shirt: 0xc8a030, pants: 0x4a4a3a, hair: 0x2a2018, cap: 0x4a6a4a }, [F.P(-20, 8), F.P(12, 12), F.P(42, 6)]);
  }

  // ---------------------------------------------------------------- Windhaven: a wind-farm town on the north-east bluffs
  async function windhaven(R, onStep) {
    const g = R.g, B = R.B, D = B.dam, Y = B.damH, cx = D.x + OX, cz = D.z; const parent = R.world, town = 'Windhaven';
    (R.pois ||= []).push({ name: 'Windhaven', x: cx, z: cz, kind: 'town' });
    const F = frame(cx, cz, 0.12, -0.99);
    const SH = (key, name, s, q, o) => { const [x, z] = F.P(s, q); return shop(g, parent, { key, name, x, z, y: Y + 0.2, rot: faceRot(F, q), town, ...o }); };
    const keeper = (b, name, look, action, hello, lines) => g.townsfolk.push(new Shopkeeper(g, name, look, b.keeper, b.rot, { action, greetRange: 6, idle: ['wipe', null, 'reach'], hello, lines }));
    { const b = new Builder(g, parent); const [x, z] = F.P(-84, 0); b.begin(x, B.heightAt(x - OX, z) + 0.1, z, F.rot(F.ux, F.uz) + PI, 'town sign'); b.box(0.35, 3.8, 0.35, Mats.metal(0x6a6e72), -4.6, 1.9, 0, {}); b.box(0.35, 3.8, 0.35, Mats.metal(0x6a6e72), 4.6, 1.9, 0, {});
      const so = { w: 1024, h: 274, bg: '#2a4a6a', fg: '#ffffff', border: '#9ad8f0', sub: 'Pop. 96 · Wind Power · Always Breezy', subColor: '#d8ecf8', glow: true };
      b.sign('WINDHAVEN', 7.6, 1.6, 0, 3.2, 0.05, so, 0); b.sign('WINDHAVEN', 7.6, 1.6, 0, 3.2, -0.2, so, PI); }
    { const b = new Builder(g, parent); b.begin(cx, Y, cz, 0, 'street'); b.noGrass(-110, -110, 110, 110); }
    await R.beat(); let b = SH('wh_coop', 'Windhaven Wind Co-op & Supply', -26, 20, { w: 15, d: 11, ext: Mats.metal(0x8a9298), facade: Mats.plain(0x2a6a9a, 0.7), roof: Mats.metal(0x3a3e42), awning: [Mats.plain(0x2a6a9a, 0.7), Mats.plain(0xe8e8e8, 0.7)], icon: '💨', desc: 'Ingrid · hardware, fuel cans and trail supplies', sign: { text: 'WIND CO-OP', bg: '#1f4a6a', fg: '#ffffff', border: '#9ad8f0', sub: 'HARDWARE · SUPPLY · POWER FOR THE PEOPLE', subColor: '#d8ecf8', glow: true } });
    await R.beat(); counter(b, -2, -3.4, 7, Mats.metal(0x6a6e72), Mats.wood(0x8a6a3a)); till(b, 0.4, -3.4); shelfUnit(b, 0, -5.0, 13, 'x', [0x2a6a9a, 0xe8e8e8, 0xc8a02a, 0x2a2a2a, 0xc8302a], 4, 81); shelfUnit(b, -5.5, 0.5, 6, 'z', rowPal, 4, 83);
    const cAct = () => g.newtowns.vendor('Windhaven Wind Co-op & Supply', 'Ingrid', [['SUPPLY', ['jerrycan', 'headlamp', 'firstaid', 'bearspray', 'game_bags']], ['FOOD & WATER', ['water', 'jerky', 'trailmix', 'chili', 'noodles', 'chocolate']], ['SCENT & CAMO', ['scent_spray', 'cover_scent']]], 'The wind never stops up here. Wear a hat or lose it. Bring me hides and I\'ll buy them.', [7, 21], true);
    await R.beat(); poke(g, b, -0.8, 1.2, -3.4, 'Wind Co-op: shop & sell [E]', cAct); keeper(b, 'Ingrid', { skin: 0xe8c0a0, shirt: 0x2a6a9a, shirt2: 0xe8e8e8, pants: 0x3a3a4a, hair: 0xe0c880, cap: 0x2a6a9a, tag: 'INGRID', wide: 1.04 }, cAct, ['Wind\'s up. Come in before you blow away.', 'Welcome to Windhaven. Hold your hat.'], ['Twenty-two turbines. We powered half the dunes before breakfast.', 'The blades hum at night. You get used to it. Mostly.', 'If the turbines all stop at once, go inside. I mean it.', 'Cooper at Sandpiper sells the toys. I sell the sensible stuff.']);
    await R.beat(); b = SH('wh_diner', 'Sundog Diner', 2, 20, { w: 14, d: 11, ext: Mats.siding(0xd8d0b0), facade: Mats.siding(0xc8302a), roof: Mats.metal(0x4a4e52), awning: [Mats.plain(0xc8302a, 0.7), Mats.plain(0xfff6e0, 0.7)], icon: '🥞', desc: 'Birdie · pancakes, pie and sundog stories', sign: { text: 'SUNDOG DINER', bg: '#8a1a1a', fg: '#fff6dc', border: '#ffd890', sub: 'BREAKFAST ALL DAY · PIE', subColor: '#ffe8c0', glow: true } });
    await R.beat(); counter(b, 0, -3.6, 8, Mats.plain(0x8a1a1a, 0.5), Mats.wood(0xeeeeee)); for (let i = 0; i < 6; i++) stool(b, -3 + i * 1.2, -2.5, 0xc8302a); till(b, 3.2, -3.6); for (const lx of [-4.2, 0, 4.2]) table(b, lx, 2.6);
    const dAct = () => g.newtowns.eatery('Sundog Diner', 'Birdie', [['Lumberjack stack', 'Five pancakes. Real maple.', 13, { f: 64, d: 2, b: 0.3, r: 2 }], ['Turbine burger', 'Tall, with a spinning toothpick.', 15, { f: 58, d: 2, b: 0.3 }], ['Pie slice', 'Saskatoon berry, warm.', 6, { f: 20, d: 0, b: 0.2 }], ['Black coffee', 'Hot and bottomless.', 3, { f: 0, d: 14, b: 0.6, r: 3 }], ['Chicken-fried steak', 'Gravy to the rim.', 18, { f: 72, d: 3, b: 0.4, r: 3 }], ['Chocolate milk', 'Ice cold.', 4, { f: 8, d: 16, b: 0 }]], ['"You see a sundog yet? Two false suns, one real. Means weather."', '"A trapper came through says the dunes hide something that copies the animals. I gave him pie."', '"If you hear your dog calling you from the dunes at night and your dog is next to you, walk the other way."', '"Wind farm folks eat here Tuesdays. Everyone else eats here the rest."'], [6, 22]);
    await R.beat(); poke(g, b, 3.8, 1.2, -3.6, 'Sundog Diner: order food [E]', dAct); keeper(b, 'Birdie', { skin: 0xd8a888, shirt: 0xc8302a, shirt2: 0xfff6dc, pants: 0x2a2a2a, hair: 0xb8b8b0, tag: 'BIRDIE', wide: 1.08 }, dAct, ['Sit anywhere, hon. Coffee?', 'Cold out there, isn\'t it?'], ['Order the pancakes. Trust me.', 'Folks around here talk about a thing in the dunes. I don\'t talk about it. I just lock up early.', 'Sandpiper has ice cream. We have pie. Choose wisely.']);
    await R.beat(); outlet(g, parent, 'biz_wh_gas', { ...(() => { const [x, z] = F.P(-28, -20); return { x, z }; })(), y: Y + 0.2, rot: faceRot(F, -20), w: 10, d: 8 });
    await R.beat(); outlet(g, parent, 'biz_wh_hardware', { ...(() => { const [x, z] = F.P(4, -20); return { x, z }; })(), y: Y + 0.2, rot: faceRot(F, -20), w: 11, d: 8 });
    onStep?.('windhaven', 0.9); await R.beat();
    // houses
    const cols = [0xc8c0a8, 0x8aa0b8, 0xb89a7a, 0x9aa890, 0xd0b898, 0x7a90a0];
    for (let i = 0; i < 8; i++) { await R.beat(); const sx = i % 2 ? 1 : -1, s = -60 + Math.floor(i / 2) * 36, [x, z] = F.P(s, sx * 46); house(g, parent, { x, z, rot: faceRot(F, sx * 46), col: cols[i % 6], roof: i % 2 ? 0x3a3a38 : 0x4a3a2a, w: 7.2 + (i % 3) * 0.4 }); }
    await R.beat(); { const lb = new Builder(g, parent); for (let s = -70; s <= 70; s += 20) for (const q of [-7, 7]) { const [x, z] = F.P(s, q); lb.begin(x, Y, z, 0, 'lamp'); lampPost(g, lb, 0, 0, 0xcfe8ff); } }
    // water tower
    await R.beat(); { const [x, z] = F.P(58, 58), bb = new Builder(g, parent); bb.begin(x, Y, z, 0, 'water tower'); const m = Mats.metal(0x8a8e92); for (const sx of [-1, 1]) for (const sz of [-1, 1]) bb.cyl(0.18, 0.26, 12, m, sx * 2.2, 6, sz * 2.2, { collide: true, rx: sz * 0.04, rz: -sx * 0.04 }); bb.cyl(3.4, 3.4, 4.4, Mats.plain(0x3a7ab0, 0.5, 0.2), 0, 14.2, 0, { seg: 14 }); bb.mesh(new THREE.ConeGeometry(3.6, 1.6, 14), Mats.plain(0x2a5a82, 0.5), 0, 17.2, 0); bb.sign('WINDHAVEN', 5.2, 1.4, 0, 14.4, 3.45, { w: 768, h: 210, bg: '#3a7ab0', fg: '#ffffff', border: '#ffffff', glow: false }, 0); bb.sign('WINDHAVEN', 5.2, 1.4, 0, 14.4, -3.45, { w: 768, h: 210, bg: '#3a7ab0', fg: '#ffffff', border: '#ffffff', glow: false }, PI); }
    // substation: fenced yard, transformers, lattice pylons and blinking red beacons
    await R.beat(); { const [x, z] = F.P(-64, -62), bb = new Builder(g, parent); bb.begin(x, Y, z, F.rot(F.ux, F.uz), 'substation'); bb.box(30, 0.1, 22, Mats.gravel(), 0, 0, 0, { collide: false, cast: false }); const fence = Mats.metal(0x9aa0a4);
      for (const [fx, fz, w, d] of [[0, 11, 30, 0.12], [0, -11, 30, 0.12], [15, 0, 0.12, 22], [-15, 0, 0.12, 22]]) bb.box(w, 2.4, d, fence, fx, 1.2, fz, {});
      for (let i = 0; i < 3; i++) { bb.box(3.2, 3.6, 2.4, Mats.plain(0x6a7a6a, 0.6, 0.3), -8 + i * 8, 1.8, -2, {}); for (let k = -1; k <= 1; k++) bb.cyl(0.18, 0.22, 1.6, Mats.plain(0xd8d0b8, 0.4), -8 + i * 8 + k * 0.9, 4.4, -2, { collide: false }); }
      const bl = bb.box(0.4, 0.4, 0.4, Mats.emissive(0xff2a1a, 2.2), 12, 6.2, 8, { collide: false, cast: false }); bb.cyl(0.08, 0.1, 6, Mats.plain(0x4a4a4a, 0.5, 0.5), 12, 3, 8, {}); bl.userData.dynamic = true; let t = 0; spin.push((dt) => { t += dt; bl.visible = (t % 1.6) < 0.8; });
      for (const sx of [-1, 1]) { bb.mesh(new THREE.BoxGeometry(0.3, 16, 0.3), Mats.metal(0x8a8e92), sx * 7, 8, 20, {}); } bb.box(14, 0.3, 0.3, Mats.metal(0x8a8e92), 0, 15, 20, { collide: false }); bb.sign('DANGER · HIGH VOLTAGE', 7, 0.9, 0, 2.4, 11.2, { w: 768, h: 100, bg: '#e8c030', fg: '#1a1a1a', border: '#1a1a1a' }, 0); }
    // the turbines: a ring on the bluffs around town, blades turning with the wind
    await R.beat(); { const rnd = mulberry32(77), N = 12; let built = 0; for (let k = 0; k < 40 && built < N; k++) {
        const a = rnd() * PI * 2, r = 210 + rnd() * 420, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, lx = x - OX; if (Math.abs(lx) > 1130 || Math.abs(z) > 1130 || B.lakeD(lx, z) < 60 || B.inTown(lx, z, 40) || B.roadNear(lx, z)?.d < 14) continue;
        const y = B.heightAt(lx, z); if (y < LAKE.level + 3 || Math.abs(B.heightAt(lx + 12, z) - y) > 5 || Math.abs(B.heightAt(lx, z + 12) - y) > 5) continue;
        const tg = new THREE.Group(); tg.userData.dynamic = true; tg.position.set(x, y, z); R.world.add(tg); const white = Mats.plain(0xeeeeea, 0.45, 0.1);
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.0, 62, 10), white); tower.position.y = 31; tower.castShadow = true; tg.add(tower);
        const nac = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 3), white); nac.position.set(0, 63, 0); nac.castShadow = true; tg.add(nac);
        tg.rotation.y = 0.6 + (k % 3) * 0.3; const rotor = new THREE.Group(); rotor.position.set(3.4, 63, 0); tg.add(rotor); rotor.add(Object.assign(new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 6), white), {}));
        for (let i = 0; i < 3; i++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 30, 1.6), white); bl.position.y = 15.5; bl.castShadow = true; const pivot = new THREE.Group(); pivot.rotation.x = i * PI * 2 / 3; pivot.add(bl); rotor.add(pivot); }
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.4, 6, 4), Mats.emissive(0xff2a1a, 2)); beacon.position.set(-2.4, 65, 0); tg.add(beacon);
        R.colliders.push(g.physics.addCircle(x, z, 2.2, y, y + 64)); const ph = rnd() * 6, sp = 0.9 + rnd() * 0.5; spin.push((dt, ) => { rotor.rotation.x += dt * sp; beacon.visible = ((performance.now() / 1000 + ph) % 1.8) < 0.9; }); built++; } }
    const walk = (name, look, pts) => g.townsfolk.push(new Townsperson(g, name, look, pts.map(([x, z]) => new THREE.Vector3(x, Y + 0.1, z)), {}));
    walk('Lars W.', { skin: 0xd8a888, shirt: 0x2a6a9a, pants: 0x3a3a2a, hair: 0x5a3a1a, cap: 0x2a6a9a }, [F.P(-30, 3), F.P(0, 12), F.P(34, 3)]);
    walk('Mina', { fem: 1, style: 'bun', skin: 0xe8c0a0, shirt: 0xe8e8e8, pants: 0x3a4a5a, hair: 0x2a2018 }, [F.P(20, -10), F.P(-12, -6), F.P(-40, -12)]);
  }
}
