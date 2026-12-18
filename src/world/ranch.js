// Ranching: Wade the hired hand, the daily cattle routine, and the extra farm buildings on the projects clipboard.
//  · Hire Wade ($40 a day, $20 with a bunkhouse). While he works, the cows are fed every morning, put on weight
//    (worth more at sale, up to +60%), and the herd has a new calf now and then.
//  · Without Wade, cows only gain on days you fill the hay feeder yourself (or the hay barn feeds them).
//  · Buildings: hay barn, grain bins, windmill, chicken coop, greenhouse, bunkhouse.
import * as THREE from 'three';
import { Builder, Mats, boxGeo } from './buildings.js';
import { buildHuman, animateHuman } from '../entities/npc.js';
import { rand, pick, damp, fmtMoney } from '../core/utils.js';
import { CropField, Beehives, ShootingRange } from './fields.js';

export const RANCH_UPGRADES = {
  haybarn: { name: 'Hay Barn', price: 6000, desc: 'Open pole barn stacked with round bales. Keeps the cow feeder full every day, even without a hired hand.' },
  grainbins: { name: 'Grain Bins', price: 4500, desc: 'Two corrugated steel bins of barley. Your cattle put on weight 50% faster.' },
  windmill: { name: 'Windmill & Stock Tank', price: 1500, desc: 'A classic farm windmill pumping water for the pasture. Happy cows gain a little faster.' },
  coop: { name: 'Chicken Coop', price: 1800, desc: 'A little red coop and six hens. Collect the eggs and sell them for $4 each.' },
  greenhouse: { name: 'Greenhouse', price: 3500, desc: 'Grow your own vegetables. Pick a basket once a day for a good meal.' },
  cropfield: { name: 'Crop Field', price: 5500, desc: 'Six plots to plant potatoes, carrots, barley or pumpkins. They grow over days; harvest for cash and a good meal. Wade will harvest and replant for you.' },
  beehives: { name: 'Beehives', price: 2200, desc: 'Three hives with a busy colony. They fill with honey every day; collect it and sell it at Fireweed Feed.' },
  range: { name: 'Shooting Range', price: 3800, desc: 'A covered firing bench with paper targets and steel gongs at 12, 24 and 36 m, a backstop berm and a scorecard. Sight in rifles, practise with the bow, no game laws.' },
  bunkhouse: { name: 'Bunkhouse', price: 9000, desc: 'A log bunkhouse for a hired hand. Wade only charges half wages if he can live on the place.' },
};
const WAGE = 40;

export class Ranch {
  constructor(game, property) {
    this.game = game; this.prop = property; this.hired = false; this.lastDay = this.day(); this.eggs = 0; this.picked = -1; this.calfT = rand(3, 5);
    this.hens = []; this.blades = null; this.fields = {}; this.pendingFields = {}; this.buildWade();
  }
  day() { return Math.floor(this.game.time.total / 1440); }
  get wage() { return this.prop.upgrades.has('bunkhouse') ? WAGE / 2 : WAGE; }

  // ---------------------------------------------------------------- Wade
  buildWade() {
    const g = this.game, F = g.farm; const m = buildHuman({ skin: 0xd8a07a, shirt: 0x8a2a22, shirtTex: 'plaid', shirt2: 0x2a1a14, pants: 0x2f3f5a, boots: 0x4a2e1a, hair: 0x6a5a48, beard: 0x7a6a58 });
    const h = m.userData.h, felt = Mats.plain(0x6a4e32, 0.9);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.015, 18), felt); brim.position.set(0, 0.13, 0.01); h.head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.12, 14), felt); crown.position.set(0, 0.2, 0.01); h.head.add(crown);
    m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); g.scene.add(m); this.wade = m; this.st = {};
    this.spots = [F.C.worldV(-10.2, 0.3, 7.5), F.C.worldV(-2, 0.3, -1.2), F.C.worldV(-10.5, 0.3, 11)]; this.wPos = this.spots[0].clone(); this.wTarget = 0; this.wT = 5;
    g.interact.add(m, { prompt: () => (this.hired ? 'Wade, your ranch hand · talk [E]' : 'Wade, a ranch hand looking for work · talk [E]'), action: () => this.talk(), range: 3, size: 1.8 });
  }
  talk() {
    const g = this.game, F = g.farm; const herd = F.cows.length; const avg = herd ? Math.round(F.cows.reduce((s, c) => s + (c.gain || 1), 0) / herd * 100 - 100) : 0;
    const say = this.hired ? pick([`Herd's looking good, boss. They're carrying ${avg}% more beef than when you got 'em.`, 'Fed and watered. That Highland keeps trying to eat my hat.', 'Fence is tight, water\'s fresh. Quiet morning.']) : 'Name\'s Wade. Grew up on a cow-calf outfit by Fort St. John. You pay me, I\'ll keep your cattle fed every morning, keep \'em fat, and help \'em calve. Cattle that eat every day sell for a lot more.';
    g.ui.panel(`<div class="pbox" style="width:min(560px,94vw)"><div class="phead"><h2>Wade</h2><span class="muted">Ranch hand · ${this.hired ? 'working for you' : 'looking for work'} · ${g.economy.label()}</span></div>
      <div class="pbody"><p style="margin-top:0">"${say}"</p><p class="muted">Wage: ${fmtMoney(this.wage)} a day${this.prop.upgrades.has('bunkhouse') ? ' (half, since he lives in your bunkhouse)' : ' (half if you build a bunkhouse)'}. Herd: ${herd} head, average weight gain +${avg}%.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${this.hired ? '<button data-w="fire">Let him go</button>' : `<button class="primary" data-w="hire">Hire Wade (${fmtMoney(this.wage)}/day)</button>`}<button data-w="cattle">Buy or sell cattle</button></div></div>
      <div class="pfoot"><button data-close>Close</button></div></div>`, (el) => {
      el.querySelectorAll('[data-w]').forEach((b) => b.onclick = () => {
        const c = b.dataset.w; g.ui.close();
        if (c === 'hire') { if (!g.economy.spend(this.wage, 'Wade\'s wages')) return; this.hired = true; this.lastDay = this.day(); F.fed = Math.max(F.fed, 240); g.ui.note('Wade is hired! He\'ll feed the cattle every morning. Wages come out daily.', 'good'); }
        if (c === 'fire') { this.hired = false; g.ui.note('Wade tips his hat. "Call me if you need me."', 'info'); }
        if (c === 'cattle') F.openCattle(() => this.talk());
      });
    });
  }

  // ---------------------------------------------------------------- the daily routine
  dailyTick(n) {
    const g = this.game, F = g.farm, U = this.prop.upgrades;
    for (let i = 0; i < Math.min(n, 30); i++) {
      if (this.hired) { if (g.economy.spend(this.wage, 'Wade\'s wages')) { if (i === n - 1) g.ui.note(`Paid Wade ${fmtMoney(this.wage)}. The cattle are fed.`, 'info'); } else { this.hired = false; g.ui.note('You couldn\'t make payroll, so Wade moved on.', 'bad'); } }
      const fedToday = this.hired || U.has('haybarn') || (i === n - 1 && F.fedDay === this.lastDay);
      if (fedToday) { const rate = 0.03 * (U.has('grainbins') ? 1.5 : 1) * (U.has('windmill') ? 1.15 : 1); for (const c of F.cows) c.gain = Math.min(1.6, (c.gain || 1) + rate); }
      if (this.hired || U.has('haybarn')) F.fed = Math.max(F.fed, 300);
      // calving: Wade helps a cow have a calf every few days if there's room
      if (this.hired && F.cows.filter((c) => !c.def.calf).length >= 2 && F.cows.length < 12) { this.calfT -= 1; if (this.calfT <= 0) { this.calfT = rand(3, 5); const c = F.addCow('calf', pick(['Lucky', 'Pip', 'Junior', 'Dot', 'Biscuit', 'Nugget', 'Rascal'])); if (c) g.ui.note(`Wade: "Boss! ${c.name} was born last night. Healthy little calf." Free calf for the herd!`, 'good'); } }
      if (U.has('coop')) this.eggs = Math.min(60, this.eggs + 5);
      this.fields.beehives?.daily();
      if (this.hired && this.fields.cropfield) { const r = this.fields.cropfield.auto(); if (r) g.ui.note(`Wade brought in ${r.n} plot${r.n > 1 ? 's' : ''} of crops (${fmtMoney(r.sum)} after his cut) and replanted ${r.re}.`, 'good'); }
    }
  }
  collectEggs() { const g = this.game; if (!this.eggs) { g.ui.note('No eggs yet. The hens lay every morning.', 'info'); return; } const v = this.eggs * 4; g.economy.earn(v, 'Eggs'); g.audio?.cash?.(); g.ui.note(`You collect ${this.eggs} eggs and sell them to Fireweed Feed for ${fmtMoney(v)}.`, 'good'); this.eggs = 0; }
  pickVeg() { const g = this.game; if (this.picked === this.day()) { g.ui.note('You already picked today. Come back tomorrow.', 'info'); return; } this.picked = this.day(); g.survival.hunger = Math.min(100, g.survival.hunger + 35); g.survival.thirst = Math.min(100, g.survival.thirst + 10); g.ui.note('You pick a basket of tomatoes, carrots and peas and eat half of it on the spot. Fresh beats jerky.', 'good'); }

  // ---------------------------------------------------------------- buildings
  build(key, b, o) {
    const g = this.game; const red = Mats.barn(0x9a2a1e), wood = Mats.wood(0x6a4a2c), roofM = Mats.metal(0x6a6e70), steel = Mats.metal(0xb8bcbe);
    if (key === 'haybarn') {
      { const S = this.prop.spot('haybarn'); b.begin(o.x + S.x, o.y - 0.3, o.z + S.z, 0, 'hay barn'); };
      for (const x of [-5, -1.7, 1.7, 5]) for (const z of [-2.5, 2.5]) b.box(0.2, 4.2, 0.2, wood, x, 2.1, z);
      const r = b.box(11, 0.12, 6.4, roofM, 0, 4.35, 0, { collide: false }); r.rotation.x = 0.06;
      const bale = new THREE.CylinderGeometry(0.75, 0.75, 1.2, 16), bm = Mats.plain(0xc8a85a, 1);
      for (let i = 0; i < 12; i++) b.mesh(bale, bm, -4 + (i % 6) * 1.6, 0.75 + Math.floor(i / 6) * 1.5, 0, { rz: Math.PI / 2 });
      b.collider(0, 1.5, 0, 9.6, 3, 1.6);
    } else if (key === 'grainbins') {
      { const S = this.prop.spot('grainbins'); b.begin(o.x + S.x, o.y - 0.3, o.z + S.z, 0, 'grain bins'); };
      for (const z of [-2.6, 2.6]) { b.cyl(2.2, 2.2, 5, steel, 0, 2.5, z, { seg: 24, collide: true }); const c = new THREE.Mesh(new THREE.ConeGeometry(2.35, 1.4, 24), steel); c.position.set(0, 5.7, z); c.castShadow = true; b.group.add(c); b.cyl(0.25, 0.25, 0.4, steel, 0, 6.5, z); }
      for (let y = 0.6; y < 6; y += 0.5) b.box(0.05, 0.05, 0.4, Mats.plain(0x5a5a5a, 0.4, 0.6), -2.25, y, 0, { collide: false }); // ladder
    } else if (key === 'windmill') {
      b.begin(o.x + 39, o.y - 0.3, o.z - 1, 0, 'windmill');
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const leg = b.box(0.1, 9.2, 0.1, Mats.plain(0x8a8e90, 0.4, 0.6), x * 0.6, 4.6, z * 0.6, { collide: false }); leg.rotation.set(z * 0.065, 0, -x * 0.065); }
      const hub = new THREE.Group(); hub.position.set(0, 9.3, 0.4); b.group.add(hub);
      for (let i = 0; i < 16; i++) { const bl = new THREE.Mesh(boxGeo(0.28, 1.3, 0.03), Mats.plain(0xd8d8d0, 0.5, 0.4)); bl.position.set(Math.sin(i / 16 * Math.PI * 2) * 0.95, Math.cos(i / 16 * Math.PI * 2) * 0.95, 0); bl.rotation.z = -i / 16 * Math.PI * 2; bl.castShadow = true; hub.add(bl); }
      b.box(0.1, 0.5, 1.8, Mats.plain(0xd8d8d0, 0.5, 0.4), 0, 9.3, -1.1, { collide: false }); // tail vane
      b.cyl(1.4, 1.4, 0.6, steel, 2.6, 0.3, 0, { seg: 20, collide: true }); b.cyl(1.35, 1.35, 0.02, Mats.plain(0x3a5a6a, 0.08, 0.2), 2.6, 0.55, 0, { seg: 20 });
      this.blades = hub;
    } else if (key === 'coop') {
      { const S = this.prop.spot('coop'); b.begin(o.x + S.x, o.y - 0.3, o.z + S.z, 0, 'chicken coop'); };
      b.box(2.4, 1.6, 1.8, red, 0, 1.2, -1.6, {}); for (const s of [-1, 1]) { const rf = b.box(1.5, 0.08, 2.1, roofM, s * 0.62, 2.25, -1.6, { collide: false }); rf.rotation.z = -s * 0.5; }
      for (const [x, z] of [[-1.2, -0.7], [-0.4, -0.7], [0.4, -0.7], [1.2, -0.7]]) b.box(0.08, 0.8, 0.08, wood, x, 0.4, z, { collide: false });
      b.box(0.5, 0.6, 0.04, Mats.plain(0x1a1a1a, 1), 0.6, 0.9, -0.69, { collide: false });
      const run = Mats.plain(0x9a9a9a, 0.6, 0.4); for (const [w, d, x, z] of [[4, 0.03, 0, 2.2], [0.03, 3, -2, 0.7], [0.03, 3, 2, 0.7]]) b.box(w, 1, d, run, x, 0.5, z);
      for (let i = 0; i < 6; i++) { const hen = new THREE.Group(); const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), Mats.plain(i % 3 ? 0xf0ece2 : 0x8a4a22, 0.9)); body.scale.set(0.9, 0.85, 1.2); hen.add(body); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), body.material); hd.position.set(0, 0.11, 0.12); hen.add(hd); const comb = new THREE.Mesh(boxGeo(0.015, 0.04, 0.05), Mats.plain(0xc8241a, 0.6)); comb.position.set(0, 0.17, 0.12); hen.add(comb); hen.position.copy(b.worldV(rand(-1.6, 1.6), 0.45, rand(-0.4, 1.9))); this.prop.parent.add(hen); this.hens.push({ m: hen, home: hen.position.clone(), t: rand(0, 9), b }); }
      const nest = b.box(0.6, 0.35, 0.4, wood, -1.5, 0.5, -0.5, { collide: false });
      g.interact.add(nest, { prompt: () => `Nest box: collect ${this.eggs} eggs [E]`, action: () => this.collectEggs(), range: 2.6 });
    } else if (key === 'greenhouse') {
      { const S = this.prop.spot('greenhouse'); b.begin(o.x + S.x, o.y - 0.3, o.z + S.z, 0, 'greenhouse'); };
      b.floor(-3, -2, 3, 2, 0.05, Mats.planks(0x7a6040));
      const glass = Mats.glass(); for (const [x0, z0, x1, z1] of [[-3, -2, 3, -2], [-3, -2, -3, 2], [3, -2, 3, 2]]) b.wall(x0, z0, x1, z1, 2.2, glass, [], { thick: 0.05 });
      b.wall(-3, 2, 3, 2, 2.2, glass, [{ c: 3, w: 1, y0: 0, y1: 2 }], { thick: 0.05 });
      for (const s of [-1, 1]) { const r = b.box(6.2, 0.04, 2.4, glass, 0, 2.75, s * 1.05, { collide: false }); r.rotation.x = s * 0.5; }
      for (let x = -3; x <= 3; x += 1.5) for (const z of [-2, 2]) b.box(0.06, 2.2, 0.06, Mats.plain(0xe8e8e2, 0.5), x, 1.1, z, { collide: false });
      const bed = b.box(5, 0.4, 0.8, wood, 0, 0.25, -1.2, {}); b.box(5, 0.4, 0.8, wood, 0, 0.25, 0.6, {});
      for (let i = 0; i < 16; i++) b.mesh(new THREE.SphereGeometry(0.16 + (i % 3) * 0.04, 7, 5), Mats.plain(i % 4 ? 0x3f7a2e : 0xc8402a, 0.8), -2.2 + (i % 8) * 0.62, 0.6, i < 8 ? -1.2 : 0.6);
      b.interior(-3, -2, 3, 2, -0.5, 2.4, 'Greenhouse', 'wood', { warm: true });
      g.interact.add(bed, { prompt: () => 'Vegetable beds: pick a basket [E]', action: () => this.pickVeg(), range: 2.6 });
    } else if (key === 'cropfield' || key === 'beehives' || key === 'range') {
      const F = { cropfield: () => new CropField(g, b, o, this), beehives: () => new Beehives(g, b, o), range: () => new ShootingRange(g, b, o) }[key](); this.fields[key] = F; if (key === 'range') g.range = F;
      if (this.pendingFields[key] !== undefined) F.load(this.pendingFields[key]);
    } else if (key === 'bunkhouse') {
      { const S = this.prop.spot('bunkhouse'); b.begin(o.x + S.x, o.y - 0.3, o.z + S.z, 0, 'bunkhouse'); }; const logs = Mats.logs();
      b.floor(-3, -2.5, 3, 2.5, 0.05, Mats.planks(0x8a6440));
      b.wall(-3, 2.5, 3, 2.5, 2.6, logs, [{ c: 1.5, w: 1, y0: 0, y1: 2.1 }, { c: 4.2, w: 1, y0: 1, y1: 1.9, glass: true }]); b.wall(-3, -2.5, 3, -2.5, 2.6, logs); b.wall(-3, -2.5, -3, 2.5, 2.6, logs); b.wall(3, -2.5, 3, 2.5, 2.6, logs);
      b.roofGable(-3, -2.5, 3, 2.5, 2.6, 1.3, Mats.metal(0x3a4a3a), { alongX: true, gableMat: logs });
      b.box(0.9, 0.45, 2, Mats.plain(0x5a3a2a, 0.9), 2.3, 0.3, -1.2, {}); b.cyl(0.12, 0.12, 2.8, Mats.plain(0x2a2a2a, 0.5, 0.5), -2.4, 2.4, -2, { seg: 8 });
      b.interior(-3, -2.5, 3, 2.5, -0.5, 2.6, 'Bunkhouse', 'wood', { warm: true });
    }
  }

  update(dt) {
    const g = this.game, F = g.farm; const d = this.day();
    if (d > this.lastDay) { this.dailyTick(d - this.lastDay); this.lastDay = d; }
    for (const f of Object.values(this.fields)) f.update?.(dt);
    if (this.blades) this.blades.rotation.z -= dt * (1.5 + (g.weather?.wind || 2) * 0.4);
    const t = performance.now() * 0.001;
    for (const h of this.hens) { h.t += dt; const k = Math.floor(h.t / 3); h.m.position.x = h.home.x + Math.sin(k * 1.7) * 0.5; h.m.position.z = h.home.z + Math.cos(k * 2.3) * 0.4; h.m.rotation.y = k * 1.3; h.m.rotation.x = Math.sin(t * 6 + h.t) > 0.6 ? 0.5 : 0; }
    // Wade: around the cow shed during the day; walks to the feeder and back
    const hr = g.time.hour, day = hr > 7 && hr < 19, m = this.wade; const pp = g.player.pos;
    m.visible = day && pp.distanceTo(this.spots[0]) < 300; if (!m.visible) return;
    this.wT -= dt; if (this.wT <= 0) { this.wTarget = this.hired ? (this.wTarget + 1) % this.spots.length : 0; this.wT = rand(15, 30); }
    const tg = this.spots[this.wTarget]; const dx = tg.x - this.wPos.x, dz = tg.z - this.wPos.z, dd = Math.hypot(dx, dz); let sp = 0;
    if (dd > 0.5) { sp = 1.3; this.wYaw = Math.atan2(dx, dz); this.wPos.x += dx / dd * sp * dt; this.wPos.z += dz / dd * sp * dt; }
    else if (pp.distanceTo(this.wPos) < 6) this.wYaw = Math.atan2(pp.x - this.wPos.x, pp.z - this.wPos.z);
    this.wPos.y = g.physics.groundHeight(this.wPos.x, this.wPos.z, this.wPos.y + 1);
    this.st.speed = sp; animateHuman(m, this.st, dt); m.position.copy(this.wPos); m.rotation.y = damp(m.rotation.y, this.wYaw ?? 0, 6, dt);
  }
  serialize() { return { hired: this.hired, lastDay: this.lastDay, eggs: this.eggs, calfT: this.calfT, fields: Object.fromEntries(Object.entries(this.fields).map(([k, f]) => [k, f.serialize()])) }; }
  load(s) { this.hired = !!s.hired; this.lastDay = s.lastDay ?? this.day(); this.eggs = s.eggs || 0; this.calfT = s.calfT ?? rand(3, 5); this.pendingFields = s.fields || {}; for (const [k, f] of Object.entries(this.fields)) f.load(this.pendingFields[k]); }
  reset() { this.load({}); }
}
