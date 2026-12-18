// The farm side of your place: a red three-stall horse stable west of the barn (with a tack room and a feed bin),
// and a cow shed with a fenced pasture east of the barn where a few cows graze, moo, and come in to the hay feeder.
import * as THREE from 'three';
import { Builder, Mats, boxGeo } from './buildings.js';
import { Tex } from '../core/textures.js';
import { buildQuadruped, animateRig } from '../entities/quadruped.js';
import { rand, pick, damp, clamp, wrapAngle } from '../core/utils.js';

const COWS = [
  { name: 'Daisy', breed: 'Hereford', color: 0x8a3a1e, belly: 0xefe9de, mane: 0xefe9de, snout: 0xf2e6dc, legColor: 0xd8cfc2, tailColor: 0x8a3a1e },
  { name: 'Bessie', breed: 'Black Angus', color: 0x1c1a18, snout: 0x2a2624 },
  { name: 'Clover', breed: 'Hereford', color: 0x7e3418, belly: 0xefe9de, mane: 0xefe9de, snout: 0xf2e6dc, legColor: 0xd8cfc2, tailColor: 0x7e3418 },
  { name: 'Rosie', breed: 'Red Angus', color: 0x6e2a16, snout: 0x5a2a1e },
  { name: 'Peanut', breed: 'Black Angus calf', color: 0x1e1c1a, snout: 0x2a2624, calf: true, mom: 'Bessie' },
];

// cattle you can buy at Fireweed Fuel & Feed (or by phone, P)
export const CATTLE = {
  hereford: { breed: 'Hereford', price: 2400, color: 0x8a3a1e, belly: 0xefe9de, mane: 0xefe9de, snout: 0xf2e6dc, legColor: 0xd8cfc2, tailColor: 0x8a3a1e, names: ['Maple', 'Ginger', 'Penny', 'Honey', 'Dolly'], blurb: 'Red body, white face. Gentle, hardy, and does great on northern grass.' },
  angus: { breed: 'Black Angus', price: 2600, color: 0x1c1a18, snout: 0x2a2624, names: ['Midnight', 'Licorice', 'Raven', 'Onyx', 'Blackie'], blurb: 'All black and solid as a truck. The classic Alberta beef cow.' },
  redangus: { breed: 'Red Angus', price: 2500, color: 0x6e2a16, snout: 0x5a2a1e, names: ['Rusty', 'Cinnamon', 'Copper', 'Autumn', 'Sienna'], blurb: 'Deep red and easy to handle. Takes the heat and the cold.' },
  highland: { breed: 'Highland', price: 3200, color: 0xa8582a, snout: 0x9a5028, names: ['Shaggy', 'Fergus', 'Heather', 'Bonnie', 'Moxie'], blurb: 'Long shaggy ginger coat and a sweet nature. Laughs at forty below.' },
  calf: { breed: 'Black Angus calf', price: 950, color: 0x1e1c1a, snout: 0x2a2624, calf: true, names: ['Peewee', 'Button', 'Bean', 'Sprout', 'Tiny'], blurb: 'A weaned calf. Bounces around the pasture like it\'s on springs.' },
};
const MAX_HERD = 12;

class Cow {
  constructor(farm, def, i) {
    this.farm = farm; this.game = farm.game; this.def = def; this.name = def.name; const s = def.calf ? 0.58 : 1;
    const m = buildQuadruped({ len: 2.15 * s, height: 1.12 * s, girth: 0.5 * s, neck: 0.2, head: 0.3, leg: 0.24, muzzle: 0.3, color: def.color, belly: def.belly ?? def.color, legColor: def.legColor ?? def.color, snout: def.snout, mane: def.mane, tail: 0.42, tailColor: def.tailColor ?? def.color, ears: 'up', earLen: 0.42, hoof: 0x1e1a16, tuck: 0.02, hump: 0.08, seed: 50 + i });
    const r = m.userData.rig, G = r.G, L = r.L;
    if (!def.calf) { const ud = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), Mats.plain(0xd9a39a, 0.8)); ud.scale.set(G * 0.32, G * 0.22, G * 0.38); ud.position.set(0, -G * 0.62, -L * 0.28); r.body.add(ud); }
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), Mats.plain(def.calf || def.breed.includes('Angus') ? 0x141210 : 0xe8e2d6, 0.95)); tuft.scale.set(G * 0.09, G * 0.2, G * 0.09); tuft.position.set(0, -L * 0.42 * 0.95, -L * 0.42 * 0.52); r.tail.add(tuft);
    if (!def.calf && i === 0) { const tag = new THREE.Mesh(boxGeo(0.06, 0.07, 0.01), Mats.plain(0xe8c21a, 0.5)); tag.position.set(G * 0.48, G * 0.36, -r.L * 0.3 * 0.1); r.head.add(tag); } // yellow ear tag
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    this.game.scene.add(m); this.model = m; this.st = { headDown: 0.9 };
    this.lp = new THREE.Vector2(rand(-6, 6), rand(4, 12)); this.pos = new THREE.Vector3(); this.yaw = rand(-3, 3);
    this.state = 'graze'; this.timer = rand(2, 10); this.mooT = rand(10, 80); this.lieAmt = 0; this.target = null; this.happy = 0;
    this.game.interact.add(m, { prompt: () => `${this.name} the ${def.breed} · pet [E]`, action: () => this.pet(), range: 3.2, size: 2 });
  }
  pet() {
    const g = this.game; this.happy = 5; this.mooT = Math.min(this.mooT, 1.2);
    g.ui.subtitle(pick(this.def.calf
      ? [`${this.name} sniffs your hand, then tries to suck on your fingers. Calves.`, `${this.name} bucks and kicks a little circle around you, then comes back for more scratches.`]
      : [`You scratch ${this.name} under the chin. She stretches her neck way out and closes her eyes.`, `${this.name} licks your jacket sleeve with a tongue like sandpaper.`, `${this.name} leans her whole half-tonne into your hand. Easy, girl.`, `You rub the curly hair on ${this.name}'s forehead. She lets out a long, warm breath.`]), 4);
    g.stats.cowPets = (g.stats.cowPets || 0) + 1;
  }
  update(dt, night, wet, near) {
    const F = this.farm, g = this.game, p = g.player; const st = this.st;
    this.timer -= dt; this.happy = Math.max(0, this.happy - dt); this.mooT -= dt;
    let sp = 0, wantLie = 0; st.headDown = 0; st.alert = false; st.look = 0;
    const plp = F.toPasture(p.pos), dP = Math.hypot(plp.x - this.lp.x, plp.y - this.lp.y);
    if (this.timer <= 0) { // choose what to do next
      const shelter = night || wet; const mom = this.def.mom && F.cows.find((c) => c.name === this.def.mom);
      if (mom) { this.state = mom.state === 'lie' ? 'lie' : 'walk'; this.target = mom.lp.clone().add(new THREE.Vector2(rand(-2, 2), rand(1.5, 2.5))); this.timer = rand(4, 9); }
      else if (F.fed > 0 && Math.random() < 0.85) { this.state = 'feeder'; this.target = F.feederSpot(this); this.timer = rand(30, 60); }
      else if (shelter) { this.state = Math.random() < 0.75 ? 'lie' : 'walk'; this.target = new THREE.Vector2(rand(-5, 5), rand(-1.8, 0.8)); this.timer = rand(40, 90); }
      else { const r = Math.random(); this.state = r < 0.55 ? 'graze' : r < 0.8 ? 'walk' : 'lie'; this.target = this.state === 'lie' ? null : new THREE.Vector2(rand(-7.5, 7.5), rand(2, 13)); this.timer = this.state === 'lie' ? rand(40, 120) : rand(8, 25); }
    }
    if (this.state === 'lie' && !this.target) wantLie = 1;
    else if (this.target) {
      const dx = this.target.x - this.lp.x, dz = this.target.y - this.lp.y, d = Math.hypot(dx, dz);
      if (d > 0.4 && this.lieAmt < 0.3) { sp = Math.min(this.state === 'graze' ? 0.35 : 0.9, d * 1.5); this.yaw += wrapAngle(Math.atan2(dx, dz) - this.yaw) * Math.min(1, dt * 2); this.lp.x += Math.sin(this.yaw) * sp * dt; this.lp.y += Math.cos(this.yaw) * sp * dt; if (this.state === 'graze') st.headDown = 0.7; }
      else if (d <= 0.4) {
        if (this.state === 'feeder') { this.yaw += wrapAngle(Math.PI - this.yaw) * Math.min(1, dt * 2); st.headDown = 0.55; }
        else if (this.state === 'lie') wantLie = 1;
        else if (this.state === 'graze') { st.headDown = 0.95; if (Math.random() < dt * 0.15) this.target = this.lp.clone().add(new THREE.Vector2(rand(-1.5, 1.5), rand(-1.5, 1.5))); }
      }
    }
    // curious about you: lift the head and watch when you're close by
    if (near && dP < 9 && !wantLie && sp < 0.1) { st.headDown = 0; st.alert = dP < 4; st.look = clamp(wrapAngle(Math.atan2(plp.x - this.lp.x, plp.y - this.lp.y) - this.yaw), -0.9, 0.9); }
    // keep apart from each other, inside the fence, out of the feeder
    for (const o of F.cows) if (o !== this) { const dx = this.lp.x - o.lp.x, dz = this.lp.y - o.lp.y, d = Math.hypot(dx, dz), min = this.def.calf || o.def.calf ? 1.1 : 1.6; if (d < min && d > 1e-3) { this.lp.x += dx / d * (min - d) * 0.5; this.lp.y += dz / d * (min - d) * 0.5; } }
    this.lp.x = clamp(this.lp.x, -8.2, 8.2); this.lp.y = clamp(this.lp.y, -1.6, 13.3);
    if (Math.hypot(this.lp.x - 6.5, this.lp.y - 5) < 1.4) { const a = Math.atan2(this.lp.x - 6.5, this.lp.y - 5); this.lp.x = 6.5 + Math.sin(a) * 1.4; this.lp.y = 5 + Math.cos(a) * 1.4; } // water trough
    if (this.mooT <= 0) { this.mooT = rand(25, 90); if (near) g.audio?.animal(this.def.calf ? 'calf' : 'moo', this.pos, 1); }
    const w = F.C.worldV(this.lp.x, 0, this.lp.y); this.pos.set(w.x, g.physics.groundHeight(w.x, w.z, w.y + 1), w.z);
    this.lieAmt = damp(this.lieAmt, wantLie, wantLie ? 0.8 : 1.5, dt);
    st.speed = sp; st.lie = this.lieAmt; st.tailWag = this.happy > 0; st.wagSpeed = 5;
    if (wantLie) st.headDown = 0.15 + Math.sin(performance.now() * 0.002 + this.lp.x) * 0.05; // chewing the cud
    animateRig(this.model, st, dt);
    this.model.position.copy(this.pos); this.model.rotation.y = this.yaw;
  }
}

export class Farm {
  constructor(game, origin, parent) {
    this.game = game; this.origin = origin; this.parent = parent; this.stalls = []; this.cows = []; this.fed = 0; this.feedT = 0;
    this.buildStable(); this.buildCowShed();
    this.reset();
  }
  // ---- the herd: the five you start with, plus any you buy; saved with your game
  removeCow(c) { this.game.scene.remove(c.model); this.game.interact.remove(c.model); this.cows.splice(this.cows.indexOf(c), 1); }
  reset() {
    for (const c of [...this.cows]) this.removeCow(c);
    COWS.forEach((d, i) => this.cows.push(new Cow(this, d, i)));
    const mom = this.cows.find((c) => c.name === 'Bessie'), calf = this.cows.find((c) => c.def.calf); if (mom && calf) calf.lp.set(mom.lp.x + 1, mom.lp.y + 2);
    for (const c of this.cows) c.update(0.016, false, false, false);
    this.sold = [];
  }
  addCow(kind, name) { const B = CATTLE[kind]; if (!B) return null; const c = new Cow(this, { ...B, kind, name, bought: true }, this.cows.length + 7); c.lp.set(-7.5 + Math.random(), 7.5 + Math.random() * 1.5); c.update(0.016, false, false, false); this.cows.push(c); return c; }
  value(c) { return Math.round((CATTLE[c.def.kind]?.price || (c.def.calf ? 950 : 2400)) * 0.8 * (c.gain || 1)); }
  serialize() { return { sold: this.sold, bought: this.cows.filter((c) => c.def.bought).map((c) => ({ kind: c.def.kind, name: c.name })), gain: Object.fromEntries(this.cows.map((c) => [c.name, c.gain || 1])) }; }
  load(s) { this.reset(); for (const n of s.sold || []) { const c = this.cows.find((q) => q.name === n && !q.def.bought); if (c) { this.removeCow(c); this.sold.push(n); } } for (const b of s.bought || []) this.addCow(b.kind, b.name); for (const c of this.cows) c.gain = s.gain?.[c.name] || 1; }
  openCattle(back) {
    const g = this.game, esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    const full = this.cows.length >= MAX_HERD;
    const cards = Object.entries(CATTLE).map(([k, b]) => `<div style="display:flex;flex-direction:column;gap:6px;padding:12px;border:1px solid var(--line);border-radius:8px;background:rgba(255,255,255,.04)">
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><h3 style="margin:0">${b.breed}</h3><b style="color:var(--gold)">$${b.price.toLocaleString()}</b></div><p style="margin:0">${b.blurb}</p>
      <div style="display:flex;gap:6px;align-items:center;margin-top:auto"><input data-name="${k}" value="${esc(pick(b.names))}" maxlength="14" style="flex:1;font:600 14px Barlow,sans-serif;color:var(--ink);background:#1d231d;border:1px solid var(--line);border-radius:6px;padding:8px"><button class="primary" data-buy="${k}" ${full ? 'disabled' : ''}>Buy</button></div></div>`).join('');
    const herd = this.cows.map((c, i) => { const val = this.value(c); return `<div class="row"><div><b>${esc(c.name)}</b><small>${c.def.breed} · ${(c.gain || 1) > 1.005 ? '+' + Math.round((c.gain - 1) * 100) + '% weight, ' : ''}${(c.gain || 1) >= 1.55 ? 'top market weight' : 'feed daily to fatten'}</small></div><button data-sell="${i}">Sell ($${val.toLocaleString()})</button></div>`; }).join('');
    g.ui.panel(`<div class="pbox" style="width:min(980px,96vw)"><div class="phead"><h2>Livestock for Sale</h2><span class="muted">Fireweed Fuel & Feed · delivered to your pasture by cattle trailer · ${g.economy.label()}</span></div>
      <div class="pbody"><p style="margin-top:0">Your herd: <b>${this.cows.length}</b> of ${MAX_HERD} head. ${full ? 'Your pasture is full. Sell one to make room.' : 'Pick a breed, name her, and she\'ll be in your pasture by the time you get home.'}</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">${cards}</div>
      <h3 style="margin:16px 0 6px">Your herd: sell for cash</h3><p class="muted" style="margin:0 0 6px">Cows fed every day put on weight and sell for up to 60% more. Hire Wade (he's by your cow shed) to feed them for you.</p><div class="list">${herd}</div></div>
      <div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('input[data-name]').forEach((i) => i.addEventListener('keydown', (e) => e.stopPropagation()));
      el.querySelectorAll('[data-buy]').forEach((btn) => btn.onclick = () => {
        const k = btn.dataset.buy, b = CATTLE[k]; if (this.cows.length >= MAX_HERD) return;
        const name = (el.querySelector(`[data-name="${k}"]`).value || '').trim().slice(0, 14) || b.names[0];
        if (!g.economy.spend(b.price, b.breed)) return;
        g.audio?.cash?.(); this.addCow(k, name); g.ui.note(`${name} the ${b.breed} is yours! She's been trailered out to your pasture.`, 'good'); this.openCattle(back);
      });
      el.querySelectorAll('[data-sell]').forEach((btn) => btn.onclick = () => {
        const c = this.cows[+btn.dataset.sell]; if (!c) return; const val = this.value(c);
        g.economy.earn ? g.economy.earn(val, 'Sold ' + c.name) : (g.economy.money += val); g.audio?.cash?.();
        if (!c.def.bought) this.sold.push(c.name); this.removeCow(c); g.ui.note(`Sold ${c.name} for $${val.toLocaleString()}.`, 'info'); this.openCattle(back);
      });
    }, back);
  }

  // John Dutton's counter at the livestock board: cattle plus farm supplies that act on your place right away
  openDutton(back) {
    const g = this.game, R = g.ranch, CF = R?.fields?.cropfield, BH = R?.fields?.beehives, U = g.property.upgrades;
    const day = Math.floor(g.time.total / 1440), planted = CF ? CF.plots.filter((p) => p.crop && CF.growth(p) < 1) : [];
    const SUP = [
      { id: 'bale', name: 'Round bale delivery', price: 85, desc: 'A fresh bale forked into your cow feeder right now. Fed cows put on weight every day.', why: this.fed > 0 ? 'Your feeder is already full.' : null, run: () => { this.feedCows(); } },
      { id: 'oats', name: 'Horse oats and hay', price: 25, desc: 'Fills your horses up and cheers them up. Horses need to be in their stalls.', why: this.stalls.some((s) => this.horseIn(s)) ? null : 'No horses in your stalls right now.', run: () => this.feedHorses() },
      { id: 'mineral', name: 'Mineral lick blocks', price: 120, desc: 'Every cow in your herd puts on 3% more weight. Sell weight caps at +60%.', why: this.cows.length ? (this.cows.every((c) => (c.gain || 1) >= 1.6) ? 'Your herd is already at top market weight.' : null) : 'You have no cattle.', run: () => { for (const c of this.cows) c.gain = Math.min(1.6, (c.gain || 1) + 0.03); g.ui.note('You set out mineral blocks. The herd goes straight to them.', 'good'); } },
      { id: 'fert', name: 'Fertilizer (bag)', price: 150, desc: 'Spreads over your crop field and brings every growing crop a full day closer to harvest.', why: !CF ? 'You need the Crop Field built first.' : planted.length ? null : 'Nothing is growing in your field right now.', run: () => { for (const p of planted) { p.planted -= 1; CF.paint(p); } g.ui.note('You spread fertilizer. The field greens up fast.', 'good'); } },
      { id: 'mash', name: 'Layer mash for the hens', price: 20, desc: 'Ten extra eggs from the coop, ready to collect (they sell for $4 each).', why: !U.has('coop') ? 'You need the Chicken Coop built first.' : (R.eggs >= 60 ? 'The nest boxes are full.' : null), run: () => { R.eggs = Math.min(60, R.eggs + 10); g.ui.note('The hens are going to be busy. Check the nest boxes.', 'good'); } },
      { id: 'syrup', name: 'Sugar syrup for the bees', price: 30, desc: 'Three more jars of honey ready at your hives (they pay $22 a jar).', why: !BH ? 'You need the Beehives built first.' : (BH.honey >= 18 ? 'The hives are already full.' : null), run: () => { BH.honey = Math.min(18, BH.honey + 3); g.ui.note('The bees get right to work.', 'good'); } },
    ];
    const rows = SUP.map((s) => `<div class="row"><div><b>${s.name}</b><small>${s.desc}${s.why ? ` <span style="color:#e8a050">${s.why}</span>` : ''}</small></div><button data-sup="${s.id}" ${s.why ? 'disabled' : ''}>$${s.price}</button></div>`).join('');
    g.ui.panel(`<div class="pbox" style="width:min(720px,94vw)"><div class="phead"><h2>Dutton Cattle & Farm Supply</h2><span class="muted">John Dutton · ${g.economy.label()}</span></div>
      <div class="pbody"><p style="margin-top:0">"Cattle, feed, whatever the place needs. Buy it here and it's delivered to your ranch."</p>
      <button class="primary" data-cattle style="width:100%;padding:12px;font-size:16px">🐄 Buy and sell cattle (${this.cows.length} head in your herd)</button>
      <h3 style="margin:16px 0 6px">Farm supplies</h3><div class="list">${rows}</div></div>
      <div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
      el.querySelector('[data-cattle]').onclick = () => this.openCattle(() => this.openDutton(back));
      el.querySelectorAll('[data-sup]').forEach((btn) => btn.onclick = () => {
        const s = SUP.find((q) => q.id === btn.dataset.sup); if (!s || s.why) return;
        if (!g.economy.spend(s.price, s.name)) return; g.audio?.cash?.(); s.run(); this.openDutton(back);
      });
    }, back);
  }

  // ---------------------------------------------------------------- horse stable
  buildStable() {
    const g = this.game, o = this.origin; const b = new Builder(g, this.parent); this.S = b;
    b.begin(o.x - 28, o.y - 0.3, o.z - 7, 0, 'stable');
    const red = Mats.barn(0x9a2a1e), white = Mats.plain(0xf0ece2, 0.6), wood = Mats.wood(0x6a4a2c), roofM = Mats.metal(0x5a5e62), straw = Mats.plain(0xc9a95a, 1);
    const H = 3.0;
    b.floor(-6.1, -4.1, 8.1, 0.65, 0, Mats.planks(0x7a6040)); b.noGrass(-6.3, -4.3, 8.3, 0.8);
    b.wall(-6.1, -4, 8.1, -4, H, red, [{ c: 2.1, w: 0.9, y0: 1.7, y1: 2.4, glass: true }, { c: 6.1, w: 0.9, y0: 1.7, y1: 2.4, glass: true }, { c: 10.1, w: 0.9, y0: 1.7, y1: 2.4, glass: true }], { thick: 0.25 });
    b.wall(-6, -4, -6, 0.6, H, red, [], { thick: 0.25 }); b.wall(8, -4, 8, 0.6, H, red, [], { thick: 0.25 });
    b.wall(6, -4, 6, 0.6, H, wood, [], { thick: 0.15 }); // tack room wall
    b.wall(6, 0.6, 8, 0.6, H, red, [{ c: 1, w: 1.1, y0: 0, y1: 2.2 }], { thick: 0.2 }); // tack room front with a doorway
    b.box(12.2, H - 2.4, 0.25, red, 0, 2.4 + (H - 2.4) / 2, 0.6, { collide: false }); // header over the stall openings
    b.box(14.3, 0.12, 0.08, white, 1, 2.4, 0.74, { collide: false, cast: false });
    // stall dividers: solid planks below, bars above
    const bar = Mats.plain(0x2a2a2a, 0.4, 0.6);
    for (const x of [-2, 2]) { b.box(0.12, 1.5, 4.5, wood, x, 0.75, -1.75); b.box(0.14, 0.1, 4.5, wood, x, 2.1, -1.75, { collide: false }); for (let z = -3.8; z < 0.5; z += 0.35) b.cyl(0.015, 0.015, 0.6, bar, x, 1.8, z); }
    // stall fronts: a short panel each side, a wide opening in the middle so a horse can walk in and out
    for (let i = 0; i < 3; i++) {
      const x0 = -6 + i * 4, cx = x0 + 2;
      for (const px of [x0 + 0.4, x0 + 3.6]) { b.box(0.7, 1.3, 0.12, wood, px, 0.65, 0.6); b.box(0.12, 2.4, 0.18, white, px + (px < cx ? -0.35 : 0.35), 1.2, 0.62, { collide: false }); }
      b.box(3.7, 0.03, 4.3, straw, cx, 0.02, -1.75, { collide: false, cast: false }); // bedding straw
      b.box(1.2, 0.45, 0.35, wood, cx - 0.6, 1.45, -3.75, {}); const hay = b.box(1.1, 0.35, 0.3, Mats.plain(0xcbb060, 1), cx - 0.6, 1.8, -3.75, { collide: false });
      b.cyl(0.2, 0.17, 0.32, Mats.plain(0x1a1a1a, 0.5), cx + 1.2, 0.9, -3.72); b.cyl(0.18, 0.18, 0.02, Mats.plain(0x4a6a7a, 0.1, 0.2), cx + 1.2, 1.05, -3.72);
      const plate = b.mesh(boxGeo(1.1, 0.3, 0.04, 0), Mats.plain(0x3a2a1e), cx, 2.7, 0.75, { cast: false });
      const stall = { i, p: b.worldV(cx, 0.1, -1.4), cx, plate, horse: null, shown: undefined };
      g.interact.add(hay, { prompt: () => { const v = this.horseIn(stall); return v ? `${v.horseName}'s stall · feed & brush [E]` : `Empty stall ${i + 1}`; }, action: () => this.tendStall(stall), range: 3.5 });
      this.stalls.push(stall); this.setPlate(stall, null);
    }
    // posts and gable roof with an overhang out front
    for (const x of [-6, -2, 2, 6, 8]) b.box(0.18, H, 0.18, white, x, H / 2, 2.3);
    const rise = 1.4, ridgeZ = -1.05, fz = 2.45, bz = -4.5;
    for (const [z0, z1] of [[ridgeZ, fz], [ridgeZ, bz]]) { const run = Math.abs(z1 - z0), L = Math.hypot(run, rise); const m = b.box(14.8, 0.12, L + 0.1, roofM, 1, H + rise / 2 + 0.05, (z0 + z1) / 2, { collide: false }); m.rotation.x = (z1 > z0 ? 1 : -1) * Math.atan2(rise, run); }
    b.box(0.3, 0.12, 14.8, roofM, 1, H + rise + 0.07, ridgeZ, { collide: false, ry: Math.PI / 2 });
    const gm = new THREE.MeshStandardMaterial({ map: Tex.barnBoards(0x9a2a1e), roughness: 0.82, side: THREE.DoubleSide });
    const tri = new THREE.Shape([new THREE.Vector2(-fz, 0), new THREE.Vector2(-bz, 0), new THREE.Vector2(-ridgeZ, rise)]); const tg = new THREE.ShapeGeometry(tri);
    for (const x of [-6.05, 8.05]) { const m = b.mesh(tg, gm, x, H, 0, { ry: Math.PI / 2 }); m.castShadow = true; }
    b.sign('STABLE', 2.2, 0.5, 1, H + 0.45, 2.42, { w: 512, h: 120, bg: '#9a2a1e', fg: '#f4efe1', border: '#f0ece2' });
    // horseshoe over the middle stall, open end up for luck
    const shoe = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 6, 14, Math.PI * 1.4), Mats.plain(0x5a5a58, 0.4, 0.7)); shoe.position.set(0, 3.05, 0.76); shoe.rotation.z = -Math.PI * 0.2 - Math.PI; b.group.add(shoe);
    // tack room: saddle on a rack, bridles, feed bin
    b.box(0.08, 1.0, 0.08, wood, 7.6, 0.5, -2.2, { collide: false }); b.box(0.9, 0.08, 0.12, wood, 7.2, 1.0, -2.2, { collide: false });
    const saddle = b.box(0.55, 0.22, 0.7, Mats.plain(0x5a3218, 0.6), 7.2, 1.15, -2.2, { collide: false }); saddle.rotation.x = 0.1; b.box(0.04, 0.5, 0.25, Mats.plain(0x5a3218, 0.6), 7.48, 0.85, -2.2, { collide: false });
    for (const z of [-3.2, -2.9]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.015, 5, 14), Mats.plain(0x3a2414, 0.7)); t.position.set(7.88, 1.6, z); t.rotation.y = Math.PI / 2; b.group.add(t); }
    const bin = b.box(1.0, 0.7, 0.6, Mats.plain(0x3a5a3a, 0.5, 0.3), 7, 0.35, -0.2, {}); b.box(1.04, 0.05, 0.64, Mats.plain(0x2a4a2a, 0.5, 0.3), 7, 0.72, -0.2, { collide: false });
    g.interact.add(bin, { prompt: () => 'Feed bin: hay & oats for your horses [E]', action: () => this.feedHorses(), range: 2.6 });
    this.stableFront = b.worldV(0, 0, 3);
  }
  setPlate(stall, name) {
    if (stall.shown === name) return; stall.shown = name;
    stall.plate.material = new THREE.MeshStandardMaterial({ map: Tex.sign(name ? name.toUpperCase() : `STALL ${stall.i + 1}`, { w: 512, h: 140, bg: '#3a2a1e', fg: name ? '#f4e2b0' : '#a89878', border: '#c9a24a' }), roughness: 0.7 });
  }
  horseIn(stall) {
    return (this.game.vehicles?.owned() || []).find((v) => v.isHorse && this.game.player.vehicle !== v && !v.called && Math.hypot(v.pos.x - stall.p.x, v.pos.z - stall.p.z) < 1.8) || null;
  }
  freeStall(veh) { return this.stalls.find((s) => { const h = this.horseIn(s); return !h || h === veh; }) || null; }
  // Called when a horse gets delivered or you get off one close to the stable: it walks into its stall.
  leadIn(v, quiet) {
    const s = this.freeStall(v); if (!s) return false;
    if (!quiet && Math.hypot(v.pos.x - this.stableFront.x, v.pos.z - this.stableFront.z) > 14) return false;
    v.place(s.p, 0); s.horse = v; this.setPlate(s, v.horseName);
    if (!quiet) this.game.ui.note(`You lead ${v.horseName} into stall ${s.i + 1}. Horses in their stalls eat hay and stay fed.`, 'good');
    return true;
  }
  tendStall(stall) {
    const g = this.game, v = this.horseIn(stall); if (!v) { g.ui.note('An empty stall with fresh straw. Ride a horse up to the stable and get off to put it away.', 'info'); return; }
    v.hunger = 100; v.happy = Math.min(100, v.happy + 30); g.audio?.animal('snort', v.pos); g.audio?.cloth();
    g.ui.subtitle(pick([`You fork fresh hay into ${v.horseName}'s rack and brush the dust out of his coat. He nickers and shoves you with his nose.`, `${v.horseName} buries his face in the hay while you curry his back. Good boy.`, `You top up the water and brush out ${v.horseName}'s mane. He stamps a hoof, happy.`]), 4.5);
  }
  feedHorses() {
    const g = this.game; let n = 0; for (const s of this.stalls) { const v = this.horseIn(s); if (v) { v.hunger = 100; v.happy = Math.min(100, v.happy + 15); n++; } }
    g.audio?.animal('snort', this.stableFront); g.ui.note(n ? `You scoop oats and toss hay to ${n === 1 ? 'your horse' : `all ${n} horses`}. Full bellies all around.` : 'The bin is full of hay and oats, but no horses are in their stalls right now.', n ? 'good' : 'info');
  }

  // ---------------------------------------------------------------- cow shed & pasture
  buildCowShed() {
    const g = this.game, o = this.origin; const b = new Builder(g, this.parent); this.C = b;
    b.begin(o.x + 27, o.y - 0.3, o.z - 16, 0, 'cow shed');
    const red = Mats.barn(0x8a2a1e), wood = Mats.wood(0x6a4a2c), rail = Mats.wood(0x8a7050), roofM = Mats.metal(0x6a6e70);
    b.floor(-6, -3, 6, 1.6, 0, Mats.plain(0x7a6646, 1)); b.noGrass(-6.2, -3.2, 6.2, 1.7);
    b.box(11.6, 0.03, 4.4, Mats.plain(0xb89a52, 1), 0, 0.02, -0.7, { collide: false, cast: false }); // straw
    b.wall(-6.1, -3, 6.1, -3, 2.6, red, [], { thick: 0.2 }); b.wall(-6, -3, -6, 1.6, 2.6, red, [], { thick: 0.2 }); b.wall(6, -3, 6, 1.6, 2.6, red, [], { thick: 0.2 });
    for (const x of [-6, -2, 2, 6]) b.box(0.16, 3.1, 0.16, wood, x, 1.55, 1.8);
    const roof = b.box(12.8, 0.1, 5.6, roofM, 0, 2.95, -0.65, { collide: false }); roof.rotation.x = -Math.atan2(0.55, 5.3);
    // hay feeder along the back wall
    b.box(9, 0.55, 0.7, wood, 0, 0.45, -2.45, {}); const hay = b.box(8.8, 0.25, 0.55, Mats.plain(0xcbb060, 1), 0, 0.8, -2.45, { collide: false }); this.hayMesh = hay;
    for (let x = -4.2; x <= 4.2; x += 0.6) b.cyl(0.02, 0.02, 0.7, Mats.plain(0x3a3a3a, 0.4, 0.6), x, 1.1, -2.12);
    g.interact.add(hay, { prompt: () => (this.fed > 0 ? 'Hay feeder (full)' : 'Hay feeder: fork in some hay for the cows [E]'), action: () => this.feedCows(), range: 3.2 });
    // water trough
    b.cyl(0.85, 0.8, 0.6, Mats.plain(0x9aa0a2, 0.35, 0.7), 6.5, 0.3, 5, { seg: 18, collide: true }); b.cyl(0.8, 0.8, 0.02, Mats.plain(0x3a5a6a, 0.08, 0.2), 6.5, 0.55, 5, { seg: 18 });
    // salt lick on a post
    b.box(0.12, 0.8, 0.12, wood, -4.5, 0.4, 9); b.box(0.25, 0.18, 0.25, Mats.plain(0xb8504a, 0.7), -4.5, 0.88, 9, { collide: false });
    // pasture fence: posts and three rails, solid to you, with a gate on the yard side
    const fence = (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2.8));
      for (let i = 0; i <= n; i++) b.box(0.14, 1.4, 0.14, wood, x0 + (x1 - x0) * i / n, 0.7, z0 + (z1 - z0) * i / n, { collide: false });
      for (const y of [0.45, 0.85, 1.25]) b.box(0.05, 0.12, L, rail, (x0 + x1) / 2, y, (z0 + z1) / 2, { ry, collide: false });
      b.collider((x0 + x1) / 2, 0.75, (z0 + z1) / 2, 0.2, 1.5, L, ry);
    };
    fence(-9, -3, -6.1, -3); fence(6.1, -3, 9, -3); fence(9, -3, 9, 14); fence(-9, 14, 9, 14); fence(-9, -3, -9, 6); fence(-9, 9, -9, 14);
    // swinging gate
    const pivot = new THREE.Group(); pivot.position.set(-9, 0, 6); b.group.add(pivot);
    for (const y of [0.35, 0.7, 1.05]) { const r = new THREE.Mesh(boxGeo(0.06, 0.1, 3, 1), Mats.plain(0x8a8e90, 0.35, 0.7)); r.position.set(0, y, 1.5); r.castShadow = true; pivot.add(r); }
    for (const z of [0.1, 1.5, 2.9]) { const r = new THREE.Mesh(boxGeo(0.06, 1.0, 0.06, 1), Mats.plain(0x8a8e90, 0.35, 0.7)); r.position.set(0, 0.7, z); pivot.add(r); }
    const gateCol = b.collider(-9, 0.75, 7.5, 0.2, 1.5, 3);
    this.gate = { pivot, col: gateCol, open: false, ang: 0 };
    g.interact.add(pivot, { prompt: () => (this.gate.open ? 'Close the gate [E]' : 'Open the pasture gate [E]'), action: () => { this.gate.open = !this.gate.open; gateCol.enabled = !this.gate.open; g.audio?.click(); }, range: 3, size: 2 });
    b.sign('CORLANE CATTLE CO.', 2.6, 0.45, 0, 2.3, -3.12, { w: 640, h: 110, bg: '#f0ece2', fg: '#8a2a1e', border: '#8a2a1e' }, Math.PI);
    this.shedPos = b.worldV(0, 0, 4);
  }
  toPasture(p) { const o = this.C.o; return new THREE.Vector2(p.x - o.x, p.z - o.z); } // rot is 0
  feederSpot(cow) { const i = this.cows.indexOf(cow); return new THREE.Vector2(-3.4 + (i % 5) * 1.7, -1.55); }
  feedCows() {
    const g = this.game; if (this.fed > 0) { g.ui.note('The feeder is already full. The cows are working on it.', 'info'); return; }
    this.fed = 240; this.fedDay = Math.floor(g.time.total / 1440); this.hayMesh.visible = true; g.audio?.cloth();
    for (const c of this.cows) { c.timer = rand(0, 2); }
    g.ui.note('You fork a pile of hay into the feeder. Here they come!', 'good'); setTimeout(() => g.audio?.animal('moo', this.shedPos, 1), 700);
  }
  update(dt) {
    const g = this.game, p = g.player; const pp = p.vehicle ? p.vehicle.pos : p.pos;
    const near = Math.hypot(pp.x - this.shedPos.x, pp.z - this.shedPos.z) < 140;
    const vis = Math.hypot(pp.x - this.shedPos.x, pp.z - this.shedPos.z) < 320;
    for (const c of this.cows) c.model.visible = vis;
    if (this.fed > 0) { this.fed -= dt; if (this.fed <= 0) this.hayMesh.scale.y = 0.3; } else this.hayMesh.scale.y = 0.3;
    if (this.fed > 0) this.hayMesh.scale.y = 1;
    if (vis) { const h = g.time.hour, night = h < 6 || h > 21.5, wet = (g.weather?.cur?.rain || 0) > 0.35 || (g.weather?.cur?.snow || 0) > 0.5; for (const c of this.cows) c.update(dt, night, wet, near); }
    // gate swings
    const G = this.gate; G.ang = damp(G.ang, G.open ? -1.6 : 0, 4, dt); G.pivot.rotation.y = G.ang;
    // stabled horses munch hay and stay fed; name plates follow who's in which stall
    for (const s of this.stalls) { const v = this.horseIn(s); this.setPlate(s, v ? v.horseName : null); if (v) { v.hunger = Math.min(100, v.hunger + dt * 0.04); v.happy = Math.min(100, v.happy + dt * 0.01); } }
  }
}
