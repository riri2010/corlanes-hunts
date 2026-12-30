// More farm & hunting things on your property (bought from the projects clipboard, built by ranch.js):
//  · CropField   – six plots. Plant potatoes, carrots, barley or pumpkins; they grow over game days; harvest for cash + a meal.
//                  A hired Wade harvests and replants for you.
//  · Beehives    – three hives with buzzing bees. Honey builds up every day; collect it and sell it.
//  · ShootingRange – bench, paper targets and steel gongs at 12 / 24 / 36 m, a backstop berm and a scorecard.
//                  Works with every rifle, shotgun and bow (see HuntingSystem.ballistic).
import * as THREE from 'three';
import { YARD } from './layout.js';
import { Mats } from './buildings.js';
import { fmtMoney, rand, pick, clamp } from '../core/utils.js';

const CROPS = {
  potato: { name: 'Potatoes', seed: 25, days: 5, pay: 140, food: 30, leaf: 0x3f7a2e, ripe: 0x7a8a34 },
  carrot: { name: 'Carrots', seed: 12, days: 4, pay: 70, food: 20, leaf: 0x4a8a30, ripe: 0xd8741c },
  barley: { name: 'Barley', seed: 45, days: 6, pay: 230, food: 15, leaf: 0x7a9a3a, ripe: 0xd8b24a },
  pumpkin: { name: 'Pumpkins', seed: 40, days: 7, pay: 300, food: 35, leaf: 0x3a7a2a, ripe: 0xe8761a },
};
const now = (g) => g.time.total / 1440;

export class CropField {
  constructor(game, b, o, ranch) {
    this.game = game; this.ranch = ranch; this.plots = []; this.t = 0;
    const ox = o.x - 17, oz = o.z + 37, base = o.y - 0.3; b.begin(ox, base, oz, 0, 'crop field'); const gy = (lx, lz) => game.terrain.heightAt(ox + lx, oz + lz) - base;
    const soil = Mats.plain(0x4a3220, 1), board = Mats.wood(0x6a4a2c); b.noGrass(-9.4, -6.2, 9.4, 6.2);
    const geo = new THREE.IcosahedronGeometry(0.2, 0), pm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
    let n = 0;
    for (const lz of [-3.1, 3.1]) for (const lx of [-6, 0, 6]) {
      const idx = n++, y0 = gy(lx, lz); const m = b.box(5.2, 0.9, 5.2, soil, lx, y0 - 0.3, lz, { collide: false, cast: false });
      for (const [w, d, x, z] of [[5.4, 0.12, 0, -2.66], [5.4, 0.12, 0, 2.66], [0.12, 5.2, -2.66, 0], [0.12, 5.2, 2.66, 0]]) b.box(w, 0.3, d, board, lx + x, y0 + 0.1, lz + z, { collide: false });
      const im = new THREE.InstancedMesh(geo, pm, 30); im.castShadow = true; b.parent.add(im);
      const spots = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { const p = b.worldV(lx - 2 + c * 0.8 + rand(-0.06, 0.06), y0 + 0.15, lz - 1.8 + r * 0.9 + rand(-0.06, 0.06)); spots.push({ p, j: rand(0.85, 1.15) }); }
      for (let i = 0; i < 30; i++) im.setColorAt(i, new THREE.Color(0xffffff));
      const pl = { idx, mesh: m, im, spots, crop: null, planted: 0, last: -1 }; this.plots.push(pl);
      this.paint(pl);
      this.game.interact.add(m, { prompt: () => this.prompt(pl), action: () => this.use(pl), range: 3.6, size: 5 });
    }
    // scarecrow, sign
    const wood = Mats.wood(0x5a3a22), sy = gy(10.2, 0); b.cyl(0.04, 0.04, 2.0, wood, 10.2, sy + 1.0, 0); b.box(1.5, 0.07, 0.07, wood, 10.2, sy + 1.5, 0, { collide: false });
    b.box(0.55, 0.65, 0.22, Mats.plain(0x9a2a22, 0.9), 10.2, sy + 1.3, 0, { collide: false }); b.mesh(new THREE.SphereGeometry(0.17, 10, 8), Mats.plain(0xd8c080, 0.9), 10.2, sy + 1.85, 0);
    b.cyl(0.3, 0.3, 0.03, Mats.plain(0x5a4a2a, 0.9), 10.2, sy + 2.0, 0, { seg: 14 }); b.cyl(0.14, 0.16, 0.2, Mats.plain(0x5a4a2a, 0.9), 10.2, sy + 2.1, 0, { seg: 12 });
    const fy = gy(0, -7.6); for (const x of [-1.2, 1.2]) b.box(0.1, 1.5, 0.1, wood, x, fy + 0.75, -7.6, {});
    b.sign('CORLANE FARMS', 2.8, 0.7, 0, fy + 1.3, -7.6, { w: 640, h: 160, bg: '#5a3a22', fg: '#f4ead0', border: '#c9a24a', sub: 'potatoes · carrots · barley · pumpkins', subColor: '#e8d8a8' }, Math.PI);
  }  growth(pl) { return pl.crop ? clamp((now(this.game) - pl.planted) / CROPS[pl.crop].days, 0, 1) : 0; }
  paint(pl) {
    const gr = this.growth(pl), c = pl.crop ? CROPS[pl.crop] : null, m = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), leaf = new THREE.Color(), ripe = new THREE.Color();
    if (c) { leaf.setHex(c.leaf); ripe.setHex(c.ripe); }
    pl.spots.forEach((s, i) => {
      const sc = c ? (0.22 + 0.78 * gr) * s.j : 0.0001, tall = pl.crop === 'barley' ? 1.6 : pl.crop === 'pumpkin' ? 0.8 : 1;
      m.compose(new THREE.Vector3(s.p.x, s.p.y + 0.2 * sc * tall * (pl.crop === 'pumpkin' ? 0.9 : 1), s.p.z), q, new THREE.Vector3(sc * (pl.crop === 'pumpkin' ? 1.2 : 0.85), sc * tall, sc * (pl.crop === 'pumpkin' ? 1.2 : 0.85)));
      pl.im.setMatrixAt(i, m); col.copy(leaf).lerp(ripe, clamp((gr - 0.55) / 0.45, 0, 1)); pl.im.setColorAt(i, col);
    });
    pl.im.instanceMatrix.needsUpdate = true; if (pl.im.instanceColor) pl.im.instanceColor.needsUpdate = true; pl.last = Math.round(gr * 20);
  }
  prompt(pl) {
    if (!pl.crop) return `Plot ${pl.idx + 1}: plant a crop [E]`;
    const c = CROPS[pl.crop], gr = this.growth(pl);
    return gr >= 1 ? `Harvest the ${c.name.toLowerCase()} (+${fmtMoney(c.pay)} and a meal) [E]` : `${c.name}: ${Math.round(gr * 100)}% grown · ${Math.max(1, Math.ceil((1 - gr) * c.days))} day(s) to go`;
  }
  use(pl) {
    const g = this.game;
    if (!pl.crop) return this.menu(pl);
    const c = CROPS[pl.crop], gr = this.growth(pl);
    if (gr < 1) { g.ui.note(`${c.name} are ${Math.round(gr * 100)}% grown. About ${Math.max(1, Math.ceil((1 - gr) * c.days))} more day(s).`, 'info'); return; }
    this.harvest(pl, false);
  }
  harvest(pl, auto) {
    const g = this.game, c = CROPS[pl.crop]; const pay = Math.round(c.pay * (auto ? 0.85 : 1)); g.economy.earn(pay, 'Harvest: ' + c.name);
    if (!auto) { g.survival.hunger = Math.min(100, g.survival.hunger + c.food); g.audio?.cash?.(); g.ui.note(`Harvested the ${c.name.toLowerCase()}: sold for ${fmtMoney(pay)}, and you ate well.`, 'good'); }
    pl.crop = null; this.paint(pl); return pay;
  }
  plant(pl, k) { const c = CROPS[k]; if (!this.game.economy.spend(c.seed, 'Seed: ' + c.name)) return false; pl.crop = k; pl.planted = now(this.game); pl.lastCrop = k; this.paint(pl); return true; }
  menu(pl) {
    const g = this.game, empty = this.plots.filter((p) => !p.crop);
    const rows = Object.entries(CROPS).map(([k, c]) => `<div class="row"><div><b>${c.name}</b><small>${c.days} days to grow · seed ${fmtMoney(c.seed)} a plot · harvest ${fmtMoney(c.pay)}</small></div><div style="display:flex;gap:6px"><button data-one="${k}">Plant here</button><button data-all="${k}">All ${empty.length} empty (${fmtMoney(c.seed * empty.length)})</button></div></div>`).join('');
    g.ui.panel(`<div class="pbox" style="width:min(680px,94vw)"><div class="phead"><h2>Plant a crop</h2><span class="muted">Corlane Farms · ${g.economy.label()}</span></div><div class="pbody"><div class="list">${rows}</div><p class="muted">Crops grow over game days. A hired Wade harvests and replants for you.</p></div><div class="pfoot"><button data-close>Close</button></div></div>`, (el) => {
      el.querySelectorAll('[data-one]').forEach((b) => b.onclick = () => { if (this.plant(pl, b.dataset.one)) { g.ui.close(); g.ui.note(`Planted ${CROPS[b.dataset.one].name.toLowerCase()}.`, 'good'); } });
      el.querySelectorAll('[data-all]').forEach((b) => b.onclick = () => { let n = 0; for (const p of empty) { if (this.plant(p, b.dataset.all)) n++; else break; } g.ui.close(); if (n) g.ui.note(`Planted ${n} plot${n > 1 ? 's' : ''} of ${CROPS[b.dataset.all].name.toLowerCase()}.`, 'good'); });
    });
  }
  // a hired hand harvests what's ripe and replants the same crop
  auto() { let n = 0, sum = 0, re = 0; for (const pl of this.plots) if (pl.crop && this.growth(pl) >= 1) { const k = pl.crop; sum += this.harvest(pl, true); n++; if (this.plant(pl, k)) re++; } return n ? { n, sum, re } : null; }
  update(dt) { this.t += dt; if (this.t < 3) return; this.t = 0; for (const pl of this.plots) if (pl.crop && Math.round(this.growth(pl) * 20) !== pl.last) this.paint(pl); }
  serialize() { return this.plots.map((p) => ({ crop: p.crop, planted: p.planted })); }
  load(s) { const a = Array.isArray(s) ? s : []; this.plots.forEach((p, i) => { p.crop = a[i]?.crop || null; p.planted = a[i]?.planted || 0; this.paint(p); }); }
}

export class Beehives {
  constructor(game, b, o) {
    this.game = game; this.honey = 0; this.bees = []; this.hives = [];
    const ox = o.x - 3, oz = o.z + 37, base = o.y - 0.3; b.begin(ox, base, oz, 0, 'beehives'); const gy = (lx, lz) => game.terrain.heightAt(ox + lx, oz + lz) - base;
    const white = Mats.plain(0xeee8d8, 0.8), wood = Mats.wood(0x7a5a38), roof = Mats.metal(0x8a8e90); b.noGrass(-1.6, -1.6, 5.2, 1.6);
    for (let i = 0; i < 3; i++) {
      const lx = i * 1.8, lz = (i % 2) * 0.4, y = gy(lx, lz); b.box(0.5, 0.28, 0.5, wood, lx, y + 0.14, lz, { collide: false });
      const body = b.box(0.46, 0.26, 0.42, white, lx, y + 0.41, lz, {}); b.box(0.46, 0.26, 0.42, white, lx, y + 0.67, lz, { collide: false }); b.box(0.46, 0.26, 0.42, white, lx, y + 0.93, lz, { collide: false });
      b.box(0.56, 0.06, 0.5, roof, lx, y + 1.09, lz, { collide: false }); b.box(0.3, 0.025, 0.02, Mats.plain(0x1a1a1a, 1), lx, y + 0.3, lz + 0.215, { collide: false });
      this.hives.push({ m: body, p: b.worldV(lx, y + 0.5, lz + 0.2) });
      this.game.interact.add(body, { prompt: () => (this.honey ? `Beehive: collect ${this.honey} jar${this.honey > 1 ? 's' : ''} of honey [E]` : 'Beehive: no honey ready yet (they make more every day)'), action: () => this.collect(), range: 2.8, size: 1.2 });
    }
    b.sign('HONEY', 1.2, 0.4, 2.0, gy(2, 1.7) + 1.2, 1.7, { w: 384, h: 128, bg: '#c8901a', fg: '#2a1a08', border: '#5a3a08' });
    const n = 36, pos = new Float32Array(n * 3); this.pos = pos;
    for (let i = 0; i < n; i++) this.bees.push({ h: this.hives[i % 3].p, a: rand(0, 6.28), r: rand(0.3, 1.1), y: rand(0.2, 1.3), s: rand(1.5, 3.5) });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x2a1c08, size: 0.06, sizeAttenuation: true })); this.pts.frustumCulled = false; b.parent.add(this.pts);
  }
  daily() { this.honey = Math.min(18, this.honey + 3); }
  collect() {
    const g = this.game; if (!this.honey) { g.ui.note('The bees need a day or so to make more honey.', 'info'); return; }
    const v = this.honey * 22; g.economy.earn(v, 'Honey'); g.survival.hunger = Math.min(100, g.survival.hunger + 6); g.audio?.cash?.();
    g.ui.note(`You smoke the hives and pull ${this.honey} jars of honey. Fireweed Feed pays ${fmtMoney(v)}. (Only a few stings.)`, 'good'); this.honey = 0;
  }
  update(dt) {
    const near = this.game.player.pos.distanceTo(this.hives[1].p) < 45; this.pts.visible = near; if (!near) return;
    for (let i = 0; i < this.bees.length; i++) { const b = this.bees[i]; b.a += b.s * dt; this.pos[i * 3] = b.h.x + Math.cos(b.a) * b.r; this.pos[i * 3 + 1] = b.h.y + b.y * 0.6 + Math.sin(b.a * 2.3) * 0.12; this.pos[i * 3 + 2] = b.h.z + Math.sin(b.a * 1.3) * b.r; }
    this.pts.geometry.attributes.position.needsUpdate = true;
  }
  serialize() { return { honey: this.honey }; }
  load(s) { this.honey = s?.honey || 0; }
}

export class ShootingRange {
  constructor(game, b, o) {
    this.game = game; this.targets = []; this.holes = []; this.stats = { shots: 0, hits: 0, best: 0, rings: 0 };
    const T = game.terrain, ox = o.x + YARD.range[0], oz = o.z + YARD.range[1], base = T.heightAt(ox, oz) + 0.02; this.ox = ox; this.oz = oz;
    b.begin(ox, base, oz, 0, 'shooting range'); this.bench = b.worldV(0, 0, 0); b.noGrass(-10, -3.4, 10, 46);
    const gy = (lx, lz) => T.heightAt(ox + lx, oz + lz) - base;
    const wood = Mats.wood(0x6a4a2c), dirt = Mats.plain(0x5a4630, 1), steel = Mats.metal(0x6a6e72);
    // firing line: bench, sandbag rests, shed roof, flag, sign. The shooter stands north of the bench and fires south (+z).
    const top = b.box(2.6, 0.08, 0.8, wood, 0, 0.86, 0, {}); for (const x of [-1.2, 1.2]) for (const z of [-0.3, 0.3]) b.box(0.08, 0.84, 0.08, wood, x, 0.42, z, { collide: false });
    b.box(0.5, 0.14, 0.26, Mats.plain(0x7a6a4a, 1), -0.5, 0.97, 0, { collide: false }); b.box(0.4, 0.1, 0.24, Mats.plain(0x6a5a3a, 1), 0.5, 0.95, 0, { collide: false });
    b.box(3.4, 0.03, 2.4, Mats.plain(0x3a4a2a, 1), 0, 0.02, -1.3, { collide: false, cast: false }); // firing mat
    for (const [x, z] of [[-1.9, -2.3], [1.9, -2.3], [-1.9, 0.7], [1.9, 0.7]]) b.box(0.12, 2.6, 0.12, wood, x, 1.3, z, {});
    b.box(4.2, 0.1, 3.4, Mats.metal(0x7a2a1a), 0, 2.65, -0.8, { collide: false });
    b.cyl(0.03, 0.03, 4, Mats.plain(0xdddddd, 0.5), 3.4, 2.0, -2.4); b.box(0.7, 0.45, 0.02, Mats.plain(0xc8241a, 0.7), 3.75, 3.7, -2.4, { collide: false });
    b.sign('RANGE', 2.4, 0.6, 0, 2.2, -2.38, { w: 512, h: 128, bg: '#2a3a2a', fg: '#f4ead0', border: '#c9a24a', sub: 'paper 12 · 24 · 36 m   gongs 12 · 24 · 36 m', subColor: '#e8d8a8' }, Math.PI);
    this.game.interact.add(top, { prompt: () => 'Scorecard & reset targets [E]', action: () => this.card(), range: 3.2, size: 3 });
    // targets: paper on the west lane, steel gongs on the east lane; all face the shooter (north)
    const rings = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#efe8d4'; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 10; i++) { const rad = 124 - i * 12.4; x.beginPath(); x.arc(128, 128, rad, 0, 7); x.fillStyle = i >= 7 ? '#1a1a1a' : '#efe8d4'; x.fill(); x.lineWidth = 2; x.strokeStyle = i >= 7 ? '#d8d0b8' : '#2a2a2a'; x.stroke(); }
      x.beginPath(); x.arc(128, 128, 5, 0, 7); x.fillStyle = '#c8241a'; x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const faceM = new THREE.MeshStandardMaterial({ map: rings, roughness: 0.9 }), frameM = Mats.metal(0x3a3a3c);
    for (const d of [12, 24, 36]) {
      const py = gy(-2.2, d), gyy = gy(2.2, d);
      for (const x of [-0.4, 0.4]) b.box(0.08, 1.7, 0.08, wood, -2.2 + x, py + 0.85, d, {}); b.box(1.1, 0.06, 0.06, wood, -2.2, py + 1.62, d, { collide: false });
      const face = b.mesh(new THREE.CircleGeometry(0.45, 32), faceM, -2.2, py + 1.2, d - 0.05, { ry: Math.PI, cast: false });
      this.targets.push({ kind: 'paper', d, R: 0.45, c: b.worldV(-2.2, py + 1.2, d - 0.05), face, swing: 0 });
      for (const x of [-0.5, 0.5]) b.box(0.1, 1.9, 0.1, frameM, 2.2 + x, gyy + 0.95, d, {}); b.box(1.3, 0.1, 0.1, frameM, 2.2, gyy + 1.9, d, { collide: false });
      const pivot = new THREE.Group(); pivot.position.copy(b.worldV(2.2, gyy + 1.9, d)); b.parent.add(pivot);
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 24), Mats.plain(0xb8281a, 0.45, 0.7)); plate.rotation.x = Math.PI / 2; plate.position.set(0, -0.6, -0.04); plate.castShadow = true; pivot.add(plate);
      for (const x of [-0.12, 0.12]) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 5), steel); ch.position.set(x, -0.18, 0); pivot.add(ch); }
      this.targets.push({ kind: 'gong', d, R: 0.28, c: b.worldV(2.2, gyy + 1.3, d - 0.04), face: plate, pivot, swing: 0 });
    }
    b.box(16, 3.4, 3.2, dirt, 0, gy(0, 44) + 1.6, 44, {}); b.box(14, 3.5, 0.2, wood, 0, gy(0, 44) + 1.7, 42.3, { collide: false }); // backstop berm
  }
  // does the bullet segment prev->pos cross a target's face (a vertical disc facing north)? returns {t, point, rr, target}
  hit(prev, pos) {
    const sz = pos.z - prev.z; if (Math.abs(sz) < 1e-6) return null; let best = null;
    for (const tg of this.targets) {
      const t = (tg.c.z - prev.z) / sz; if (t < 0 || t > 1) continue;
      const px = prev.x + (pos.x - prev.x) * t, py = prev.y + (pos.y - prev.y) * t, rr = Math.hypot(px - tg.c.x, py - tg.c.y);
      if (rr < tg.R && (!best || t < best.t)) best = { t, rr, target: tg, point: new THREE.Vector3(px, py, tg.c.z) };
    }
    return best;
  }
  onHit(h, dist) {
    const g = this.game, tg = h.target, S = this.stats; S.shots++; S.hits++;
    if (tg.kind === 'gong') { tg.swing = 1; g.audio?.impact?.(h.point, false); g.ui.subtitle(`PING! Steel gong at ${tg.d} m. Steel just rings, there's no scoring.`, 3); S.rings += 10; return; }
    const ring = clamp(10 - Math.floor(h.rr / (tg.R / 10)), 1, 10); S.rings += ring; S.best = Math.max(S.best, ring);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.014, 6), new THREE.MeshBasicMaterial({ color: 0x050505 })); hole.rotation.y = Math.PI; hole.position.set(h.point.x, h.point.y, tg.c.z - 0.004); this.game.scene.add(hole);
    this.holes.push(hole); if (this.holes.length > 60) { const o = this.holes.shift(); this.game.scene.remove(o); }
    g.audio?.impact?.(h.point, false); g.ui.subtitle(`Paper at ${tg.d} m: ring ${ring}${ring === 10 ? ' (bullseye!)' : ''}`, 3);
  }
  at(p) { return Math.abs(p.x - this.bench.x) < 9 && p.z > this.bench.z - 6 && p.z < this.bench.z + 46; } // a private range: no hunting-law warnings here
  card() {
    const g = this.game, S = this.stats, avg = S.hits ? (S.rings / S.hits).toFixed(1) : '0';
    g.ui.panel(`<div class="pbox" style="width:min(520px,92vw)"><div class="phead"><h2>Range scorecard</h2><span class="muted">Corlane private range</span></div><div class="pbody"><div class="list"><div class="row"><div><b>Hits on target</b></div><div>${S.hits}</div></div><div class="row"><div><b>Average ring (of 10)</b></div><div>${avg}</div></div><div class="row"><div><b>Best paper ring</b></div><div>${S.best || '-'}</div></div></div><p class="muted">Shoot from the bench. Paper at 12, 24 and 36 m on the left, steel gongs on the right. Bows work too.</p></div><div class="pfoot"><button data-reset>Patch up the targets</button><button data-close>Done</button></div></div>`, (el) => {
      el.querySelector('[data-reset]').onclick = () => { for (const h of this.holes) g.scene.remove(h); this.holes = []; S.shots = S.hits = S.best = S.rings = 0; g.ui.close(); g.ui.note('New paper up. Scorecard cleared.', 'info'); };
    });
  }
  update(dt) { for (const tg of this.targets) if (tg.pivot && tg.swing > 0.001) { tg.swing *= Math.exp(-dt * 1.6); tg.pivot.rotation.x = Math.sin(performance.now() * 0.012) * tg.swing * 0.55; } }
  serialize() { return this.stats; }
  load(s) { if (s) Object.assign(this.stats, s); }
}