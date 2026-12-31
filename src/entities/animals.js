// Wildlife: big game, predators and birds. Senses (sight, hearing, scent on the wind), daily routines,
// herds, call response, tracks & blood sign, wounding, bear charges, population streaming around the player.
import * as THREE from 'three';
import { SPLIT, OX } from '../world/dunes/layout.js';
import { SPLITC } from '../world/edmonton/layout.js';
import { buildQuadruped, animateRig } from './quadruped.js';
import { Tex } from '../core/textures.js';
import { markAnimal } from '../core/post.js';
import { clamp, lerp, rand, randi, pick, damp, wrapAngle } from '../core/utils.js';
import { SWAMP, LAKE, PLAINS } from '../world/layout.js';
import { LEGENDS } from '../systems/huntlog.js';

// ------------------------------------------------------------------ species
// Hunting difficulty (pause menu). sense = how far animals see/hear/smell you, gain = how fast they get suspicious,
// flee = how long they run, dmg = how hard hits land, sway = rifle wobble.
export const DIFFICULTY = {
  easy: { name: 'Easy', sense: 0.5, gain: 0.5, flee: 0.4, dmg: 1.8, sway: 0.5 },
  normal: { name: 'Normal', sense: 0.75, gain: 0.75, flee: 0.7, dmg: 1.3, sway: 0.8 },
  realistic: { name: 'Realistic', sense: 1, gain: 1, flee: 1, dmg: 1, sway: 1 },
};
export const diff = (g) => DIFFICULTY[g.settings?.difficulty] || DIFFICULTY.easy;
export const SPECIES = {
  whitetail: { name: 'Whitetail deer', male: 'buck', female: 'doe', kg: [55, 120], q: { len: 1.55, height: 0.92, girth: 0.27, whiteTail: true }, antlers: 'deer', walk: 1.2, run: 13, sight: 170, hear: 75, smell: 260, herd: [1, 4], track: 'hoof', meat: 0.42, prey: true, calls: ['deer', 'rattle'], sound: 'deergrunt', alarm: 'deer', tough: 1 },
  muledeer: { name: 'Mule deer', male: 'buck', female: 'doe', kg: [60, 140], q: { len: 1.6, height: 0.98, girth: 0.3 }, antlers: 'mule', walk: 1.1, run: 12, sight: 200, hear: 85, smell: 260, herd: [1, 5], track: 'hoof', meat: 0.42, prey: true, calls: ['deer'], sound: 'deergrunt', alarm: 'deer', tough: 1.05 },
  moose: { name: 'Moose', male: 'bull', female: 'cow', kg: [350, 650], q: { len: 2.7, height: 1.72, girth: 0.52 }, antlers: 'moose', walk: 1.1, run: 14, sight: 110, hear: 140, smell: 380, herd: [1, 2], track: 'hoof', meat: 0.45, prey: true, calls: ['moose'], sound: 'moose', soundM: 'moosebull', alarm: null, tough: 2.2, swim: true },
  elk: { name: 'Elk', male: 'bull', female: 'cow', kg: [220, 380], q: { len: 2.25, height: 1.38, girth: 0.43 }, antlers: 'elk', walk: 1.2, run: 13.5, sight: 180, hear: 110, smell: 330, herd: [3, 8], track: 'hoof', meat: 0.42, prey: true, calls: ['elk', 'elkcow'], sound: 'elkcow', soundM: 'elk', alarm: 'elkcow', tough: 1.7 },
  blackbear: { name: 'Black bear', male: 'boar', female: 'sow', kg: [70, 230], q: { len: 1.45, height: 0.82, girth: 0.46 }, walk: 1.0, run: 11, sight: 70, hear: 90, smell: 600, herd: [1, 1], track: 'bear', meat: 0.38, calls: ['predator'], sound: 'bear', tough: 1.4, bear: true, hibernate: true },
  grizzly: { name: 'Grizzly bear', male: 'boar', female: 'sow', kg: [160, 380], q: { len: 1.9, height: 1.05, girth: 0.6 }, walk: 1.1, run: 13, sight: 80, hear: 110, smell: 700, herd: [1, 1], track: 'bear', meat: 0, calls: ['predator'], sound: 'bearroar', tough: 2.4, bear: true, grizzly: true, hibernate: true },
  wolf: { name: 'Grey wolf', male: 'male', female: 'female', kg: [32, 60], q: { len: 1.15, height: 0.75, girth: 0.21 }, walk: 1.5, run: 15, sight: 150, hear: 160, smell: 500, herd: [3, 6], track: 'paw', meat: 0, calls: ['predator'], sound: 'wolf', tough: 0.8, canine: true },
  coyote: { name: 'Coyote', male: 'male', female: 'female', kg: [10, 18], q: { len: 0.95, height: 0.58, girth: 0.16 }, walk: 1.4, run: 14, sight: 150, hear: 140, smell: 400, herd: [1, 2], track: 'paw', meat: 0, calls: ['predator'], sound: 'coyote', tough: 0.5, canine: true },
  caribou: { name: 'Woodland caribou', male: 'bull', female: 'cow', kg: [110, 210], q: { len: 1.75, height: 1.05, girth: 0.33 }, antlers: 'mule', walk: 1.2, run: 13, sight: 170, hear: 100, smell: 300, herd: [3, 7], track: 'hoof', meat: 0.45, prey: true, calls: ['deer'], sound: 'deergrunt', alarm: 'deer', tough: 1.2 },
  bison: { name: 'Wood bison', male: 'bull', female: 'cow', kg: [450, 900], q: { len: 2.6, height: 1.55, girth: 0.58 }, walk: 1.0, run: 12, sight: 100, hear: 90, smell: 300, herd: [3, 9], track: 'hoof', meat: 0.5, prey: true, calls: ['moose'], sound: 'moose', alarm: null, tough: 2.8 },
  mtngoat: { name: 'Mountain goat', male: 'billy', female: 'nanny', kg: [55, 130], q: { len: 1.3, height: 0.9, girth: 0.3 }, walk: 1.0, run: 11, sight: 220, hear: 110, smell: 260, herd: [1, 3], track: 'hoof', meat: 0.4, prey: true, calls: ['deer'], sound: 'deergrunt', alarm: 'deer', tough: 1 },
  bighorn: { name: 'Bighorn sheep', male: 'ram', female: 'ewe', kg: [55, 125], q: { len: 1.35, height: 0.95, girth: 0.3 }, antlers: 'sheep', walk: 1.1, run: 12, sight: 230, hear: 110, smell: 280, herd: [2, 6], track: 'hoof', meat: 0.42, prey: true, calls: ['deer'], sound: 'deergrunt', alarm: 'deer', tough: 1.1 },
  cougar: { name: 'Cougar', male: 'tom', female: 'female', kg: [45, 90], q: { len: 1.3, height: 0.7, girth: 0.2 }, walk: 1.3, run: 16, sight: 160, hear: 170, smell: 250, herd: [1, 1], track: 'paw', meat: 0, calls: ['predator'], sound: 'bearroar', tough: 0.9, canine: true, cat: true },
  pronghorn: { name: 'Pronghorn', male: 'buck', female: 'doe', kg: [36, 70], q: { len: 1.3, height: 0.9, girth: 0.22 }, walk: 1.3, run: 19, sight: 280, hear: 110, smell: 220, herd: [3, 9], track: 'hoof', meat: 0.4, prey: true, calls: ['deer'], sound: 'deergrunt', alarm: 'deer', tough: 0.8 },
  redfox: { name: 'Red fox', male: 'dog', female: 'vixen', kg: [4, 7], q: { len: 0.7, height: 0.4, girth: 0.12 }, walk: 1.4, run: 14, sight: 150, hear: 170, smell: 400, herd: [1, 1], track: 'paw', meat: 0, calls: ['predator'], sound: 'coyote', tough: 0.3, canine: true },
  lynx: { name: 'Canada lynx', male: 'tom', female: 'female', kg: [8, 14], q: { len: 0.85, height: 0.5, girth: 0.15 }, walk: 1.3, run: 14, sight: 170, hear: 170, smell: 250, herd: [1, 1], track: 'paw', meat: 0, calls: ['predator'], sound: 'coyote', tough: 0.4, canine: true, cat: true },
};
const BIRDS = {
  duck: { name: 'Mallard', kg: [1.0, 1.4], color: 0x6a5a44, head: 0x1a5a2a, size: 0.32, flock: [4, 10], call: 'duck', water: true },
  goose: { name: 'Canada goose', kg: [3.5, 5.5], color: 0x7a6a58, head: 0x111111, size: 0.55, flock: [5, 12], call: 'goose', field: true },
  grouse: { name: 'Ruffed grouse', kg: [0.5, 0.7], color: 0x7a5a3a, head: 0x6a4a2a, size: 0.22, flock: [1, 3], call: null, ground: true },
};

// ------------------------------------------------------------------ sign: tracks, blood, beds
class SignField {
  constructor(game) {
    this.game = game; this.items = []; this.max = 900; this.hot = 0; this.group = new THREE.Group(); game.scene.add(this.group);
    this.geo = new THREE.PlaneGeometry(1, 1); this.geo.rotateX(-Math.PI / 2);
    this.mats = {}; for (const k of ['hoof', 'paw', 'bear', 'bird']) this.mats[k] = new THREE.MeshBasicMaterial({ map: Tex.track(k), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.mats.blood = new THREE.MeshBasicMaterial({ map: Tex.blood(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    this.mats.bed = new THREE.MeshBasicMaterial({ color: 0x3a3226, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    // the same prints, glowing: for the trail you're following
    /* pulled toward your eyes, so tall grass can't hide them but your rifle still can */ this.lit = {}; for (const k of ['hoof', 'paw', 'bear', 'bird', 'blood']) { const src = this.mats[k].map.image, c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = k === 'blood' ? '#ff3b2a' : '#ffb52e'; x.fillRect(0, 0, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.lit[k] = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -200000 }); }
    this.group.matrixWorldAutoUpdate = false;
    this.mats.scat = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 1 });
  }
  add(kind, x, z, yaw, size, species, t, extra = {}) {
    const T = this.game.terrain; if (T.waterDepth(x, z) > 0.05) return;
    let m;
    if (kind === 'scat') { m = new THREE.Mesh(new THREE.SphereGeometry(size, 5, 4), this.mats.scat); m.position.set(x, T.heightAt(x, z) + size * 0.5, z); m.scale.y = 0.6; }
    else { m = new THREE.Mesh(this.geo, this.mats[kind]); m.position.set(x, T.heightAt(x, z) + 0.03, z); m.rotation.y = yaw; m.scale.set(size, 1, size * (kind === 'bed' ? 1.8 : 1)); }
    const pp = this.game.player?.pos; if (pp) m.visible = Math.hypot(x - pp.x, z - pp.z) < 75;
    this.group.add(m); const it = { kind, species, t, pos: m.position, yaw, mesh: m, ...extra }; this.items.push(it); this.dress(it, m.visible);
    if (this.items.length > this.max) { const o = this.items.shift(); this.group.remove(o.mesh); }
    return it;
  }
  // the prints never move, so their place in the world is worked out once
  dress(it, near) { const m = it.mesh, hot = this.hot && it.aid === this.hot && this.lit[it.kind]; it.k ||= m.scale.clone(); m.material = hot || this.mats[it.kind]; m.scale.copy(it.k).multiplyScalar(hot ? (it.kind === 'blood' ? 1.8 : 2.3) : 1); m.updateMatrix(); m.matrixWorld.copy(m.matrix); m.matrixAutoUpdate = false; m.visible = near; }
  glow(aid) { const old = this.hot; this.hot = aid; const p = this.game.player.pos; for (const it of this.items) if (it.aid && (it.aid === aid || it.aid === old)) this.dress(it, Math.hypot(it.pos.x - p.x, it.pos.z - p.z) < 75); }
  update(game) { // remove very old sign; only draw sign near the player (each one is a draw call)
    const now = game.time.total, pp = game.player.vehicle ? game.player.vehicle.pos : game.player.pos;
    for (let i = this.items.length - 1; i >= 0; i--) { const it = this.items[i]; const age = now - it.t; const d = Math.hypot(it.pos.x - pp.x, it.pos.z - pp.z); if (age > 60 * 30 || d > 1300) { this.group.remove(it.mesh); this.items.splice(i, 1); continue; } it.mesh.visible = d < (it.aid && it.aid === this.hot ? 130 : 75); }
  }
  nearest(p, r = 3) { let best = null, bd = r; for (const it of this.items) { const d = Math.hypot(it.pos.x - p.x, it.pos.z - p.z); if (d < bd) { bd = d; best = it; } } return best; }
}

for (const [k, S] of Object.entries(SPECIES)) S.q.kind = k; // which body in assets/models/animals.bin
const coat = (k) => ({ ...SPECIES[k].q });

// ------------------------------------------------------------------ big game animal
let AID = 1;
class Animal {
  constructor(mgr, species, pos, opts = {}) {
    const S = SPECIES[species]; this.mgr = mgr; this.game = mgr.game; this.species = species; this.S = S; this.id = AID++;
    this.male = opts.male ?? Math.random() < 0.45; this.young = !this.male && Math.random() < 0.15;
    const L = this.legend = opts.legend || null; if (L) { this.male = true; this.young = false; }
    const kgr = opts.q ?? (L ? 1 : rand(0, 1)); this.quality = L ? 150 : Math.round(kgr * 100 * (this.young ? 0.2 : this.male ? 1 : 0.65)); this.kg = Math.round(lerp(S.kg[0], S.kg[1], this.male ? 0.35 + kgr * 0.65 : kgr * 0.6) * (this.young ? 0.55 : 1));
    if (L) this.kg = Math.round(S.kg[1] * 1.4);
    const sc = Math.pow(this.kg / ((S.kg[0] + S.kg[1]) / 2), 1 / 3);
    const q = coat(species);
    if (this.male && S.antlers && this.game.time.month >= 5 && this.game.time.month <= 12) { q.antlers = S.antlers; this.points = S.antlers === 'moose' ? randi(8, 16) : S.antlers === 'elk' ? randi(5, 7) * 2 : randi(3, 6) * 2; q.antlerScale = L ? L.rack || 1.5 : Math.round((0.75 + kgr * 0.5) * 4) / 4; this.antlerScale = q.antlerScale; /* stepped so cached models get reused */ this.score = Math.round((S.antlers === 'moose' ? 140 : S.antlers === 'elk' ? 250 : 110) * q.antlerScale + this.points * 3); }
    if (this.game.time.month >= 10 && (species === 'whitetail' || species === 'muledeer')) q.coat = 'winter'; if (L) { q.coat = L.coat; if (this.points) this.points = 20; }
    this.model = buildQuadruped(q); this.model.scale.setScalar(sc); this.scale = sc; markAnimal(this.model); this.game.scene.add(this.model);
    this.pos = pos.clone(); this.pos.y = this.game.terrain.heightAt(pos.x, pos.z); this.yaw = rand(0, 6.28); this.speed = 0; this.st = {};
    this.state = 'graze'; this.timer = rand(3, 12); this.target = null; this.aware = 0; this.threat = null; this.herd = opts.herd || null; this.leader = opts.leader || null;
    this.health = 100; this.wound = null; this.bleed = 0; this.dead = false; this.harvested = false; this.tagged = false; this.lastTrack = this.pos.clone(); this.senseT = rand(0, 0.5); this.callT = rand(10, 60);
    this.processed = null; // butchering progress
    this.model.traverse((o) => { if (o.isMesh) o.userData.animal = this; });
    if (S.bear || S.grizzly) this.temper = S.grizzly ? 0.55 : 0.08;
    this.game.interact.add(this.model, { prompt: () => this.dead ? (this.harvested ? null : `${this.label()}: ${this.tagged ? 'continue processing' : 'tag & harvest'} [E]`) : null, action: () => this.game.butcher?.openField(this), range: 3.2, size: 3 * sc });
  }
  label() {
    if (this.legend) return this.legend.name;
    const S = this.S; const sex = this.young ? (S.antlers ? (this.species === 'moose' || this.species === 'elk' ? 'calf' : 'fawn') : S.bear ? 'cub' : 'yearling') : this.male ? S.male : S.female;
    let s = `${S.name.replace(' deer', '')} ${sex}`; if (this.points) s += this.species === 'moose' ? ` (${Math.round(this.antlerScale * 110)} cm spread)` : ` (${this.points} pt)`; return s;
  }
  remove() { this.game.scene.remove(this.model); this.game.interact.remove(this.model); }
  get eyePos() { return new THREE.Vector3(this.pos.x, this.pos.y + this.S.q.height * this.scale * 1.25, this.pos.z); }
  // ---------------------------------------------- senses
  sense(dt) {
    if ((this.game.story?.C?.beast || (this.mgr.calm > 0 && this.S.antlers)) && this.S.prey) return { gain: 0, why: null, d: 999 }; // you are one of them, or you have the deer whistle
    const g = this.game, p = g.player, W = g.weather; const pp = p.vehicle ? p.vehicle.pos : p.pos;
    const dx = pp.x - this.pos.x, dz = pp.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
    let gain = 0, why = null;
    // hearing
    const noise = p.noise * (p.vehicle ? (this.mgr.nearRoad(this.pos) ? 0.25 : 1) : 1);
    const D = diff(g); const hearR = D.sense * this.S.hear * (1 - W.cur.rain * 0.45) * (1 - clamp(W.windSpeed / 80, 0, 0.4));
    if (noise > 0.05 && d < hearR * noise * 1.6) { gain += (1 - d / (hearR * noise * 1.6)) * noise * 1.4; why = 'noise'; }
    // sight
    const sightR = D.sense * this.S.sight * (0.25 + W.daylight * 0.75) * (1 - smooth(W.cur.fog * 120)) * (this.state === 'graze' && this.st.headDown > 0.5 ? 0.55 : 1);
    if (d < sightR) {
      const rel = Math.abs(wrapAngle(Math.atan2(dx, dz) - this.yaw)); const fov = this.S.prey ? 2.6 : 1.8;
      if (rel < fov) {
        const inv = g.inventory; let vis = (1 - inv.camo() * 0.55) * ({ stand: 1, crouch: 0.55, prone: 0.28 }[p.stance] || 1);
        vis *= g.stealth?.cover ?? 1; if (p.stand) vis *= p.stand.blind ? 0.12 : 0.35; if (p.vehicle) vis = 0.8;
        const move = p.vehicle ? 1 : clamp(0.15 + p.speed / 3.6 + (g.hunting?.motion || 0), 0.15, 2);
        vis *= move; if (p.interior && !p.interior.porch) vis = 0;
        const v = vis * (1 - d / sightR);
        if (v > 0.03 && this.losCheck(pp, p)) { gain += v * 1.6; why = why || 'sight'; }
      }
    }
    // scent: is this animal downwind of the player?
    const wv = W.windVec(); const ax = -dx / d, az = -dz / d; // direction from player to animal
    const align = ax * wv.x + az * wv.y; const scentR = D.sense * this.S.smell * clamp(0.5 + W.windSpeed / 25, 0.5, 1.6) * g.inventory.scentMult() * (p.stand && !p.stand.blind ? 0.35 : 1) * (p.vehicle ? 0.5 : 1);
    if (align > 0.88 && d < scentR) { gain += (1 - d / scentR) * 3.5; why = 'scent'; }
    else if (d < 18 * D.sense && !p.vehicle) { gain += 0.4; why = why || 'scent'; } // too close, swirling air
    return { gain, why, d };
  }
  losCheck(pp, p) { const a = this.eyePos; const b = new THREE.Vector3(pp.x, pp.y + (p.vehicle ? 1.5 : p.eyeH), pp.z); const t = this.game.physics.segment(a, b, { trees: true, terrain: true }); return t === null || t > 0.97; }
  alarm(from, strength = 1.2) { if (this.dead) return; this.aware = Math.max(this.aware, strength); this.threat = from.clone(); if (this.aware > 1) this.flee(from); }
  flee(from) {
    if (this.dead) return; if (this.state !== 'flee' && this.state !== 'charge') { if (this.S.alarm) this.game.audio?.animal(this.S.alarm, this.pos, 1.2); if (this.S.prey) this.game.audio?.animal('snort', this.pos); }
    this.threat = from.clone(); this.state = 'flee'; this.timer = rand(12, 25) * diff(this.game).flee; const a = Math.atan2(this.pos.x - from.x, this.pos.z - from.z) + rand(-0.5, 0.5); this.target = new THREE.Vector3(this.pos.x + Math.sin(a) * 300, 0, this.pos.z + Math.cos(a) * 300);
    if (this.herd) for (const o of this.herd.members) if (o !== this && !o.dead && o.state !== 'flee') { o.aware = 1.2; setTimeout(() => o.flee(from), rand(150, 900)); }
  }
  // ---------------------------------------------- per-frame
  update(dt, far) {
    const g = this.game, T = g.terrain;
    if (this.dead) { // goes down where it stood, or tumbles on a step or two if it was running
      if (!(this.st.dk >= 1)) { if (this.speed > 0.05) { this.speed = damp(this.speed, 0, 3.2, dt); this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt; this.pos.y = Math.max(T.heightAt(this.pos.x, this.pos.z), T.waterLevelAt(this.pos.x, this.pos.z) - 0.2); this.model.position.copy(this.pos); } this.st.dead = true; this.st.speed = this.speed * 0.4; animateRig(this.model, this.st, dt); return; }
      if (!far) animateRig(this.model, this.st, 0); return;
    }
    const pp = g.player.vehicle ? g.player.vehicle.pos : g.player.pos; const pd = this.pos.distanceTo(pp);
    // senses (throttled)
    this.senseT -= dt;
    if (this.senseT <= 0 && pd < 700) {
      const iv = far ? 1.2 : 0.35; this.senseT = iv; const s = this.sense(iv);
      if (s.gain > 0) { this.aware = Math.min(1.6, this.aware + s.gain * iv * diff(g).gain); this.lastWhy = s.why; } else this.aware = Math.max(0, this.aware - iv * 0.12);
      if (s.why === 'scent' && this.aware > 0.5 && s.d < this.S.smell * diff(g).sense) this.aware = Math.max(this.aware, 1.05);
      if (this.aware > 0.45 && this.state !== 'flee' && this.state !== 'charge') { this.threat = pp.clone(); }
      if (this.S.bear) this.bearLogic(pd, pp);
      else if (this.aware >= 1 && this.state !== 'flee') this.flee(pp);
      else if (this.aware > 0.45 && this.state !== 'flee' && this.state !== 'alert') { this.state = 'alert'; this.timer = rand(4, 10); this.speed = 0; }
    }
    // state machine
    this.timer -= dt; const h = g.time.hour; const S = this.S;
    const active = h < g.time.sunrise + 2.5 || h > g.time.sunset - 2.5 || h < 2;
    let wantSpeed = 0; this.st.headDown = 0; this.st.alert = false; this.st.lie = damp(this.st.lie || 0, this.state === 'bed' ? 1 : 0, 2, dt);
    switch (this.state) {
      case 'graze': this.st.headDown = Math.sin(this.timer * 0.7 + this.id) > -0.3 ? 0.9 : 0; wantSpeed = this.st.headDown ? (Math.sin(this.timer * 1.3) > 0.6 ? S.walk * 0.35 : 0) : 0; if (wantSpeed) this.steerTo(this.target, dt, 0.4); if (this.timer <= 0) this.pickNext(active); break;
      case 'walk': case 'investigate': case 'drink': {
        if (!this.target) { this.pickNext(active); break; }
        const d = Math.hypot(this.target.x - this.pos.x, this.target.z - this.pos.z);
        wantSpeed = this.state === 'investigate' ? S.walk * 1.6 : S.walk;
        if (d < 3) { if (this.state === 'drink') { this.state = 'drinking'; this.timer = rand(8, 18); } else if (this.state === 'investigate') { this.state = 'alert'; this.timer = rand(6, 14); this.callResponse(); } else this.pickNext(active); }
        this.steerTo(this.target, dt); if (this.timer <= 0 && this.state !== 'investigate') this.pickNext(active);
        break;
      }
      case 'drinking': this.st.headDown = 1; if (this.timer <= 0) this.pickNext(active); break;
      case 'bed': if (this.timer <= 0 || active) { this.state = 'graze'; this.timer = rand(10, 30); if (Math.random() < 0.5) this.mgr.signs.add('bed', this.pos.x, this.pos.z, this.yaw, 0.9 * this.scale, this.species, g.time.total, { aid: this.id }); } break;
      case 'alert': this.st.alert = true; this.faceTo(this.threat || pp, dt); if (this.timer <= 0 || this.aware < 0.3) { this.state = 'graze'; this.timer = rand(5, 15); if (this.aware > 0.6) { this.state = 'walk'; this.target = this.awayPoint(this.threat || pp, 80); } } if (Math.random() < dt * 0.3 && S.prey) { this.game.audio?.animal('hoof', this.pos, 0.5); } break;
      case 'flee': wantSpeed = S.run * (this.wound ? 0.7 : 1) * (this.timer > 4 ? 1 : 0.5); this.steerTo(this.target, dt, 2.5, true); if (this.timer <= 0) { this.state = 'walk'; this.target = this.awayPoint(this.threat || pp, 120); this.timer = 20; this.aware = 0.6; } break;
      case 'charge': wantSpeed = S.run; this.steerTo(pp, dt, 4, true); this.chargeLogic(pd, pp, dt); break;
      case 'wounded': wantSpeed = S.walk * 0.6; this.steerTo(this.target, dt); if (this.timer <= 0) { this.state = 'bed'; this.timer = 9999; } break;
    }
    if (this.state === 'bed') wantSpeed = 0;
    // rutting calls & ambient sounds
    this.callT -= dt; if (this.callT <= 0 && pd < 1200) { this.callT = rand(25, 90); this.ambientCall(active); }
    // wounds
    if (this.wound) { this.health -= this.bleed * dt; if (Math.random() < dt * (this.bleed * 0.25 + (this.speed > 2 ? 1.5 : 0.3))) this.mgr.signs.add('blood', this.pos.x + rand(-0.3, 0.3), this.pos.z + rand(-0.3, 0.3), rand(0, 6), rand(0.25, 0.5) * clamp(this.bleed / 2, 0.6, 1.6), this.species, g.time.total, { blood: true, aid: this.id }); if (this.health <= 0) this.die(); }
    // move
    this.speed = damp(this.speed, wantSpeed, wantSpeed > this.speed ? 2.5 : 4, dt);
    if (this.speed > 0.02) {
      const nx = this.pos.x + Math.sin(this.yaw) * this.speed * dt, nz = this.pos.z + Math.cos(this.yaw) * this.speed * dt;
      const depth = T.waterDepth(nx, nz); const slope = (T.heightAt(nx, nz) - T.heightAt(this.pos.x, this.pos.z)) / Math.max(0.01, this.speed * dt);
      if ((depth > 1.0 && !S.swim) || (slope > 1.4 && this.state !== 'flee') || T.inTown(nx, nz, 40)) { this.yaw += Math.PI * rand(0.5, 1); if (this.state !== 'flee') this.target = this.randomPoint(60); else this.target = this.awayPoint(pp, 250); }
      else { this.pos.x = nx; this.pos.z = nz; }
      if (!far) { const hit = g.physics.resolve(this.pos, 0.35 * this.scale * (S.q.girth / 0.3), 1.2, { noTrees: this.speed < 3 }); if (hit && this.state === 'walk') this.yaw += rand(-1, 1); }
      // tracks
      if (this.pos.distanceTo(this.lastTrack) > (this.speed > 5 ? 2.5 : 1.4) * this.scale) { this.lastTrack.copy(this.pos); if (!far || Math.random() < 0.3) this.mgr.signs.add(S.track, this.pos.x + Math.cos(this.yaw) * 0.15 * (Math.random() < 0.5 ? 1 : -1), this.pos.z, this.yaw + Math.PI, (S.track === 'bear' ? 0.34 : S.q.len > 2 ? 0.28 : 0.18) * this.scale, this.species, g.time.total, { dir: this.yaw, aid: this.id }); if (Math.random() < 0.004) this.mgr.signs.add('scat', this.pos.x, this.pos.z, 0, 0.05 * this.scale, this.species, g.time.total, { aid: this.id }); }
    }
    const wl = T.waterLevelAt(this.pos.x, this.pos.z); const gh = T.heightAt(this.pos.x, this.pos.z);
    this.pos.y = wl > gh + S.q.height * this.scale * 0.8 ? wl - S.q.height * this.scale * 0.8 : gh;
    // animate
    this.model.visible = pd < 650;
    if (this.model.visible && (!far || Math.random() < 0.3)) {
      this.st.speed = this.speed / this.scale; this.st.stiff = this.wound === 'leg' || this.wound === 'hind' ? 0.8 : 0; this.st.tailUp = this.state === 'flee' && S.q.whiteTail; this.st.tailWag = S.canine && !S.cat && this.state !== 'flee' && Math.random() < 0.01;
      if (this.state === 'alert' || this.st.alert) { const rel = wrapAngle(Math.atan2(pp.x - this.pos.x, pp.z - this.pos.z) - this.yaw); this.st.look = clamp(rel, -1, 1); } else this.st.look = 0;
      animateRig(this.model, this.st, far ? dt * 3 : dt);
    }
    this.model.position.copy(this.pos); this.model.rotation.y = this.yaw;
    const n = T.normalAt(this.pos.x, this.pos.z); this.model.rotation.x = clamp(-(n.x * Math.sin(this.yaw) + n.z * Math.cos(this.yaw)) * 0.8, -0.35, 0.35);
  }
  steerTo(t, dt, rate = 1.5, fast) { if (!t) return; const want = Math.atan2(t.x - this.pos.x, t.z - this.pos.z); this.yaw += clamp(wrapAngle(want - this.yaw), -rate * dt * 2, rate * dt * 2) * (fast ? 1 : 0.8); }
  faceTo(t, dt) { const want = Math.atan2(t.x - this.pos.x, t.z - this.pos.z); this.yaw += wrapAngle(want - this.yaw) * Math.min(1, dt * 3); }
  randomPoint(r) { const a = rand(0, 6.28), d = rand(r * 0.3, r); return new THREE.Vector3(this.pos.x + Math.sin(a) * d, 0, this.pos.z + Math.cos(a) * d); }
  awayPoint(from, r) { const a = Math.atan2(this.pos.x - from.x, this.pos.z - from.z) + rand(-0.6, 0.6); return new THREE.Vector3(this.pos.x + Math.sin(a) * r, 0, this.pos.z + Math.cos(a) * r); }
  pickNext(active) {
    const T = this.game.terrain; const h = this.game.time.hour;
    if (this.leader && !this.leader.dead && this.leader.state !== 'flee') { // herd members follow the leader loosely
      const off = this.offset ||= new THREE.Vector3(rand(-14, 14), 0, rand(-14, 14)); const tgt = this.leader.pos.clone().add(off);
      if (this.leader.state === 'bed') { this.state = 'bed'; this.timer = rand(60, 200); return; }
      if (this.pos.distanceTo(tgt) > 10) { this.state = 'walk'; this.target = tgt; this.timer = 25; } else { this.state = 'graze'; this.timer = rand(6, 18); this.target = this.randomPoint(10); }
      return;
    }
    const r = Math.random();
    if (!active && h > 9 && h < 16 && r < 0.45) { this.state = 'bed'; this.timer = rand(120, 400); return; }
    if (r < 0.12) { const w = this.mgr.findWater(this.pos); if (w) { this.state = 'drink'; this.target = w; this.timer = 120; return; } }
    if (r < 0.55) { this.state = 'graze'; this.timer = rand(15, 50); this.target = this.randomPoint(15); return; }
    this.state = 'walk'; this.target = this.mgr.habitatPoint(this, 180); this.timer = 90;
  }
  ambientCall(active) {
    const g = this.game, S = this.S, m = g.time.month; const night = g.weather.night > 0.6;
    if (this.species === 'elk' && this.male && (m === 9 || (m === 10 && g.time.date.day < 15)) && (active || night)) g.audio?.animal('elk', this.pos, 1.3);
    else if (this.species === 'moose' && (m === 9 || m === 10)) g.audio?.animal(this.male ? 'moosebull' : 'moose', this.pos, 1);
    else if (this.species === 'wolf' && night && this.leader == null) { g.audio?.animal('wolf', this.pos, 1.5); if (this.herd) this.herd.members.slice(1, 3).forEach((o, i) => setTimeout(() => !o.dead && g.audio?.animal('wolf', o.pos, 1.2), 1500 + i * 1200)); }
    else if (this.species === 'coyote' && night) g.audio?.animal('coyote', this.pos, 1.2);
    else if (this.species === 'elk' && !this.male && Math.random() < 0.3) g.audio?.animal('elkcow', this.pos, 0.8);
    else if ((this.species === 'whitetail' || this.species === 'muledeer') && this.male && m === 11 && Math.random() < 0.4) g.audio?.animal('deergrunt', this.pos, 0.7);
  }
  callResponse() { const S = this.S; if (this.male && S.soundM) this.game.audio?.animal(S.soundM, this.pos, 1.3); else if (S.sound) this.game.audio?.animal(S.sound, this.pos, 1); }
  hearCall(kind, from) {
    if (kind === 'calm') { if (this.dead || !this.S.antlers || this.pos.distanceTo(from) > 450) return false; this.aware = 0; this.state = 'investigate'; const a = rand(0, 6.28), r = rand(3, 7); this.target = from.clone().add(new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r)); this.timer = 240; return true; }
    if (this.dead || this.state === 'flee' || !this.S.calls?.includes(kind)) return false;
    const g = this.game, m = g.time.month; const d = this.pos.distanceTo(from);
    let range = 300, chance = 0.35;
    if (kind === 'elk') { range = 900; chance = this.male && (m === 9 || m === 10) ? 0.85 : 0.2; }
    if (kind === 'elkcow') { range = 500; chance = (m === 9 || m === 10) ? (this.male ? 0.7 : 0.4) : 0.3; }
    if (kind === 'moose') { range = 1000; chance = m === 9 || m === 10 ? (this.male ? 0.85 : 0.35) : 0.1; }
    if (kind === 'deer') { range = 350; chance = m >= 10 && m <= 11 ? (this.male ? 0.7 : 0.3) : 0.2; }
    if (kind === 'rattle') { range = 450; chance = m === 11 && this.male ? 0.85 : m === 10 && this.male ? 0.4 : 0; }
    if (kind === 'predator') { range = this.S.canine ? 800 : 400; chance = this.S.canine ? 0.75 : 0.45; }
    chance *= this.mgr.callFatigue; if (this.aware > 0.6) chance *= 0.2;
    if (d > range || Math.random() > chance) return false;
    this.state = 'investigate'; const a = rand(0, 6.28); this.target = from.clone().add(new THREE.Vector3(Math.sin(a) * rand(15, 40), 0, Math.cos(a) * rand(15, 40))); this.timer = 240;
    setTimeout(() => this.callResponse(), rand(1500, 6000));
    return true;
  }
  // ---------------------------------------------- bears
  bearLogic(pd, pp) {
    const g = this.game; if (this.state === 'charge' || this.state === 'flee') return;
    const near = this.mgr.carcassNear(this.pos, 40); if (near && this.state !== 'alert') { this.state = 'walk'; this.target = near.clone(); this.guarding = true; }
    if (this.aware > 0.7 && pd < (this.S.grizzly ? 45 : 25)) {
      const aggr = this.temper + (this.guarding ? 0.35 : 0) + (pd < 15 ? 0.25 : 0) + (this.wound ? 0.4 : 0);
      if (Math.random() < aggr && !g.player.vehicle && !(g.player.stand && !g.player.stand.blind)) { this.state = 'charge'; this.chargeT = 0; this.bluff = Math.random() < (this.S.grizzly ? 0.45 : 0.7); g.audio?.animal('bearroar', this.pos, 1.6); g.ui.note(this.S.grizzly ? '⚠ GRIZZLY CHARGING!' : '⚠ Bear charging!', 'bad'); }
      else this.flee(pp);
    } else if (this.aware >= 1) this.flee(pp);
  }
  chargeLogic(pd, pp, dt) {
    const g = this.game, inv = g.inventory; this.chargeT += dt;
    if (this.bluff && pd < 9) { this.state = 'alert'; this.timer = 4; this.speed = 0; g.audio?.animal('bear', this.pos, 1.4); setTimeout(() => !this.dead && this.flee(pp), 3500); g.ui.note('The bear stops short and huffs. A bluff charge!', 'info'); return; }
    if (pd < 7 && inv.has('bearspray') && !this.sprayed) { this.sprayed = true; g.survival.useUp('bearspray', 1); g.audio?.spray(); g.ui.note('You blast it with bear spray!', 'good'); this.aware = 2; this.flee(pp); this.timer = 40; return; }
    if (pd < 1.8) { this.attackT = (this.attackT || 0) - dt; if (this.attackT <= 0) { this.attackT = 0.9; g.audio?.animal('bearroar', this.pos, 1.4); g.survival.damage(this.S.grizzly ? 38 : 24, 'bear'); g.player.vel.x += Math.sin(this.yaw) * 4; g.player.vel.z += Math.cos(this.yaw) * 4; } }
    if (this.chargeT > 25 || g.player.vehicle) this.flee(pp);
  }
  // ---------------------------------------------- damage
  hit(zone, power, from) {
    if (this.dead) return 'dead';
    const g = this.game; const D = diff(g);
    const S = this.S; const k = power / S.tough * D.dmg / (this.legend ? 1.25 : 1); this.st.jolt = 1; this.st.fall = Math.sin(Math.atan2(this.pos.x - from.x, this.pos.z - from.z) - this.yaw) > 0 ? -1 : 1; // falls away from the shot
    let res = zone;
    if (zone === 'brain' || zone === 'spine') { if (k > 0.25) { this.die(true); return zone; } this.wound = zone; this.bleed = 3; }
    else if (zone === 'heart') { this.health = Math.min(this.health, 14 + rand(0, 10) / Math.max(0.5, k)); this.wound = 'heart'; this.bleed = 4; }
    else if (zone === 'lungs') { this.health = Math.min(this.health, 30 + rand(0, 15) / Math.max(0.5, k)); this.wound = 'lungs'; this.bleed = 2.5; }
    else if (zone === 'neck') { if (k > 0.5 && Math.random() < 0.6) { this.die(true); return 'neck'; } this.health -= 50 * k; this.wound = 'neck'; this.bleed = 2.2; }
    else if (zone === 'liver' || zone === 'gut') { this.health -= 20 * k; this.wound = zone; this.bleed = zone === 'liver' ? 0.6 : 0.2; }
    else if (zone === 'leg' || zone === 'hind') { this.health -= 25 * k; this.wound = zone; this.bleed = 0.35; }
    else { this.health -= 15 * k; this.wound = 'flesh'; this.bleed = 0.15; }
    this.bleed = (this.bleed || 0) * D.dmg; this.hits = (this.hits || 0) + 1; this.hitZones = [...(this.hitZones || []), zone];
    if (this.health <= 0) { this.die(); return zone; }
    if (S.bear && Math.random() < (S.grizzly ? 0.6 : 0.25) && from.distanceTo(this.pos) < 70) { this.state = 'charge'; this.chargeT = 0; this.bluff = false; g.audio?.animal('bearroar', this.pos, 1.6); g.ui.note('The wounded bear is coming at you!', 'bad'); }
    else { this.flee(from); if (this.bleed < 1 && this.wound !== 'heart' && this.wound !== 'lungs') setTimeout(() => { if (!this.dead && this.state !== 'charge') { this.state = 'wounded'; this.target = this.awayPoint(from, 200); this.timer = 60; } }, 15000); }
    return res;
  }
  die(instant) {
    if (this.dead) return; this.dead = true; this.speed = Math.min(this.speed, 6); this.state = 'dead'; this.diedAt = this.game.time.total;
    this.st.dead = true; this.game.audio?.animal('hoof', this.pos, 0.6);
    if (this.herd) this.herd.members.forEach((o) => { if (o !== this && !o.dead) o.flee(this.pos); });
    this.mgr.onDeath(this);
  }
}

// ------------------------------------------------------------------ birds
class Bird {
  constructor(mgr, kind, pos, flock) {
    this.mgr = mgr; this.game = mgr.game; this.kind = kind; this.B = BIRDS[kind]; this.species = kind; this.bird = true; this.flock = flock;
    this.kg = Math.round(rand(...this.B.kg) * 10) / 10; this.male = Math.random() < 0.5;
    const s = this.B.size; const g = new THREE.Group(); const bm = new THREE.MeshStandardMaterial({ color: this.B.color, roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(s * 0.5, 8, 6), bm); body.scale.set(0.8, 0.7, 1.4); g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(s * 0.2, 7, 5), new THREE.MeshStandardMaterial({ color: kind === 'duck' && this.male ? 0x1a6a3a : this.B.head, roughness: 0.6 })); head.position.set(0, s * 0.35, s * 0.6); g.add(head);
    if (kind === 'goose') { const neck = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.07, s * 0.09, s * 0.6, 5), new THREE.MeshStandardMaterial({ color: 0x111111 })); neck.position.set(0, s * 0.2, s * 0.5); neck.rotation.x = 0.5; g.add(neck); head.position.set(0, s * 0.55, s * 0.72); const chin = new THREE.Mesh(new THREE.SphereGeometry(s * 0.12, 6, 4), new THREE.MeshStandardMaterial({ color: 0xf0ece4 })); chin.position.copy(head.position).add(new THREE.Vector3(0, -0.02, 0.03)); g.add(chin); }
    const bill = new THREE.Mesh(new THREE.ConeGeometry(s * 0.06, s * 0.22, 5), new THREE.MeshStandardMaterial({ color: kind === 'duck' ? 0xd8b02a : 0x222222 })); bill.rotation.x = Math.PI / 2; bill.position.copy(head.position).add(new THREE.Vector3(0, -0.01, s * 0.22)); g.add(bill);
    this.wings = []; for (const sd of [-1, 1]) { const w = new THREE.Group(); w.position.set(sd * s * 0.3, s * 0.15, 0); const wm = new THREE.Mesh(new THREE.BoxGeometry(s * 1.1, s * 0.03, s * 0.55), bm); wm.position.x = sd * s * 0.55; w.add(wm); g.add(w); this.wings.push({ w, sd }); }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.userData.animal = this; } });
    this.model = g; markAnimal(g); this.game.scene.add(g); this.pos = pos.clone(); this.vel = new THREE.Vector3(); this.yaw = rand(0, 6.28); this.state = this.B.water ? 'swim' : 'ground'; this.timer = rand(5, 20); this.dead = false; this.flap = 0; this.home = pos.clone(); this.aware = 0;
    this.game.interact.add(g, { prompt: () => this.dead && !this.taken ? `Retrieve ${this.label()} [E]` : null, action: () => this.mgr.retrieveBird(this), range: 3.5, size: 1 });
  }
  label() { return this.B.name + (this.kind === 'duck' ? (this.male ? ' drake' : ' hen') : ''); }
  remove() { this.game.scene.remove(this.model); this.game.interact.remove(this.model); }
  flush(from) {
    if (this.dead || this.state === 'fly') return; this.state = 'fly'; this.timer = rand(14, 30); const a = Math.atan2(this.pos.x - from.x, this.pos.z - from.z) + rand(-0.7, 0.7);
    this.vel.set(Math.sin(a) * 9, 5, Math.cos(a) * 9); if (this.kind === 'grouse') this.game.audio?.animal('grouseflush', this.pos); else this.game.audio?.animal(this.kind, this.pos, 1);
    for (const o of this.flock.members) if (o !== this && o.state !== 'fly' && !o.dead) setTimeout(() => o.flush(from), rand(50, 500));
  }
  update(dt, far) {
    const g = this.game, T = g.terrain; const pp = g.player.vehicle ? g.player.vehicle.pos : g.player.pos; const pd = this.pos.distanceTo(pp);
    const gh = T.heightAt(this.pos.x, this.pos.z); const wl = T.waterLevelAt(this.pos.x, this.pos.z);
    if (this.dead && this.carried) { this.model.position.copy(this.pos); this.model.rotation.set(0, this.yaw, 1.4); return; }
    if (this.dead) { if (this.pos.y > Math.max(gh, wl) + 0.05) { this.vel.y -= 9.8 * dt; this.pos.addScaledVector(this.vel, dt); } else { this.pos.y = Math.max(gh, wl === -Infinity ? gh : wl); if (wl > gh) { const toShore = this.mgr.shoreDir(this.pos); this.pos.x += toShore.x * dt * 0.15; this.pos.z += toShore.z * dt * 0.15; } } this.model.position.copy(this.pos); this.model.rotation.z = 1.4; return; }
    // flush when the player gets close or is noisy
    const flushR = (this.kind === 'grouse' ? 9 : 45) * (0.5 + g.player.noise) * (g.player.stand?.blind ? 0.2 : 1) * (1 - g.inventory.camo() * 0.4);
    if (this.state !== 'fly' && pd < flushR) this.flush(pp);
    this.timer -= dt; this.flap += dt * (this.state === 'fly' ? 14 : 0);
    if (this.state === 'fly') {
      const decoy = this.mgr.decoyNear(this.pos, 400); const call = this.mgr.recentCall(this.kind);
      const target = decoy || call || this.home; const toT = new THREE.Vector3(target.x - this.pos.x, 0, target.z - this.pos.z); const dT = toT.length();
      const cruise = gh + (this.kind === 'goose' ? 45 : 25);
      if (this.timer <= 0 && dT < 60 && pd > 25) { this.vel.y = damp(this.vel.y, (Math.max(gh, wl) - this.pos.y) * 0.6, 2, dt); if (this.pos.y - Math.max(gh, wl) < 0.4) { this.state = wl > gh + 0.2 ? 'swim' : 'ground'; this.vel.set(0, 0, 0); this.timer = rand(30, 120); this.home.copy(this.pos); } }
      else { this.vel.y = damp(this.vel.y, (cruise - this.pos.y) * 0.4, 1, dt); if (dT > 8) { toT.normalize().multiplyScalar(this.timer > 0 ? 6 : 11); const circle = new THREE.Vector3(-toT.z, 0, toT.x).multiplyScalar(dT < 120 ? 0.8 : 0); this.vel.x = damp(this.vel.x, toT.x + circle.x, 1.2, dt); this.vel.z = damp(this.vel.z, toT.z + circle.z, 1.2, dt); } }
      this.pos.addScaledVector(this.vel, dt); this.yaw = Math.atan2(this.vel.x, this.vel.z);
      for (const w of this.wings) w.w.rotation.z = Math.sin(this.flap) * 0.9 * w.sd;
    } else {
      for (const w of this.wings) w.w.rotation.z = 0;
      if (this.state === 'swim') { this.pos.y = wl > -1e8 ? wl : gh; if (Math.random() < dt * 0.3) this.yaw += rand(-1, 1); const nx = this.pos.x + Math.sin(this.yaw) * 0.25 * dt, nz = this.pos.z + Math.cos(this.yaw) * 0.25 * dt; if (T.waterDepth(nx, nz) > 0.2) { this.pos.x = nx; this.pos.z = nz; } else this.yaw += Math.PI; if (Math.random() < dt * 0.02 && pd < 300) g.audio?.animal('duck', this.pos, 0.6); }
      else { this.pos.y = gh; if (Math.random() < dt * 0.4) this.yaw += rand(-1.5, 1.5); if (Math.random() < 0.5) { this.pos.x += Math.sin(this.yaw) * 0.2 * dt; this.pos.z += Math.cos(this.yaw) * 0.2 * dt; } if (this.kind === 'grouse' && Math.random() < dt * 0.01 && pd < 250 && this.male) g.audio?.animal('grousedrum', this.pos); }
    }
    this.model.visible = pd < 500; this.model.position.copy(this.pos); this.model.rotation.set(0, this.yaw, 0);
  }
  hit(zone, power, from, pellets) {
    if (this.dead) return 'dead'; this.dead = true; this.vel.multiplyScalar(0.4); this.game.audio?.impact(this.pos, true); this.mgr.onDeath(this);
    if (this.state !== 'fly') this.flush(from);
    return 'killed';
  }
}

// ------------------------------------------------------------------ manager
export class Animals {
  constructor(game) {
    this.game = game; this.list = []; this.birds = []; this.herds = []; this.signs = new SignField(game); this.maxAwareness = 0; this.spawnT = 0; this.callFatigue = 1; this.calls = []; this.carcasses = [];
  }
  get all() { return [...this.list, ...this.birds]; }
  nearRoad(p) { const r = this.game.terrain.roadNear(p.x, p.z); return r && r.d < 60; }
  findWater(p) { const T = this.game.terrain; for (let i = 0; i < 14; i++) { const a = rand(0, 6.28), d = rand(30, 400); const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (T.waterDepth(x, z) > 0.05) { for (let k = 0; k < 10; k++) { const t = 1 - k * 0.04; const xx = p.x + (x - p.x) * t, zz = p.z + (z - p.z) * t; if (T.waterDepth(xx, zz) < 0.25) return new THREE.Vector3(xx, 0, zz); } return new THREE.Vector3(x, 0, z); } } return null; }
  // The Hollow Dunes: sand sea, lake shore, badland rim, boreal hills
  dunesHabitat(sp, x, z) {
    const g = this.game, T = g.terrain, B = g.regions?.B; if (!B) return 0; const lx = x - OX;
    if (T.inTown(x, z, 90) || T.waterDepth(x, z) > 0.1 || Math.abs(lx) > 1180 || Math.abs(z) > 1180) return 0;
    const dm = B.duneMask(lx, z), forest = T.forestDensity(x, z), h = T.heightAt(x, z), shore = B.lakeD(lx, z) < 160 ? 1 : 0, rim = h > 85, m = g.time.month, winter = m === 12 || m <= 3;
    const pond = B.ponds?.some((p) => Math.hypot(p.x - lx, p.z - z) < p.r + 90) ? 1 : 0, edge = dm > 0.1 && dm < 0.6;
    switch (sp) {
      case 'pronghorn': return (edge ? 3 : 0) + (dm > 0.6 ? 0.8 : 0) + (forest < 0.2 && dm < 0.1 ? 1.2 : 0);
      case 'coyote': return (dm > 0.2 ? 2.2 : 0.4) + (edge ? 1 : 0);
      case 'redfox': return (edge ? 1.6 : 0.3) + (forest > 0.2 ? 0.6 : 0);
      case 'muledeer': return (rim ? 2 : 0.3) + (edge ? 1 : 0) + (forest < 0.5 ? 0.4 : 0);
      case 'bighorn': return rim ? 3 : 0;
      case 'mtngoat': return h > 130 ? 2.5 : 0;
      case 'whitetail': return shore * 2.2 + forest * 1.2 + pond;
      case 'moose': return shore * 1.6 + forest * 0.7 + pond * 2.5;
      case 'elk': return forest * 1.4 + (rim ? 0.6 : 0);
      case 'bison': return edge ? 1.8 : 0;
      case 'blackbear': return winter ? 0 : forest * 1.2 + shore * 0.3;
      case 'wolf': return forest > 0.3 ? 0.5 : 0.1;
      case 'cougar': return winter ? 0.1 : (rim ? 0.8 : 0.1);
      case 'lynx': return forest > 0.4 ? 0.7 : 0;
    }
    return 0;
  }
  habitatScore(sp, x, z) {
    if (x > SPLITC) return 0; // the city: no wildlife
    if (x > SPLIT) return this.dunesHabitat(sp, x, z);
    const T = this.game.terrain; if (T.inTown(x, z, 90) || T.waterDepth(x, z) > 0.1 || Math.abs(x) > 1550 || Math.abs(z) > 1550) return 0;
    const h = T.heightAt(x, z) - T.townH; const field = T.inField(x, z), cut = T.inCutblock(x, z), forest = T.forestDensity(x, z); const sw = T.swampEdge(x, z) < 120; const riv = T.riverNear(x, z); const river = riv && riv.d < 120;
    const prairie = Math.hypot(x - PLAINS.x, z - PLAINS.z) < PLAINS.r + 40; // open range: deer and coyotes graze it
    const remote = Math.hypot(x - 120, z - 250) > 900; const m = this.game.time.month; const winter = m === 12 || m <= 3;
    switch (sp) {
      case 'whitetail': return (prairie ? 2 : 0) + (field ? 3 : 0) + (cut ? 1.5 : 0) + forest * 0.8 + (river ? 0.6 : 0) + (h < 60 ? 0.5 : 0);
      case 'muledeer': return (prairie ? 2.2 : 0) + (h > 70 ? 2 : 0.2) + (cut ? 1 : 0) + (forest < 0.5 ? 0.6 : 0);
      case 'moose': return (sw ? 4 : 0) + (river ? 2 : 0) + forest * 0.6 + (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 200 ? 1.5 : 0);
      case 'elk': return (cut ? 3 : 0) + (field && remote ? 1 : 0) + (h > 50 ? 1 : 0.2) + forest * 0.3;
      case 'blackbear': return winter ? 0 : forest * 1.2 + (cut ? 1.2 : 0) + (river ? 0.8 : 0);
      case 'grizzly': return winter ? 0 : (remote ? 0.6 : 0) + (h > 120 ? 0.6 : 0) + (river && remote ? 0.4 : 0);
      case 'wolf': return remote ? 0.45 + (sw ? 0.3 : 0) : 0.05;
      case 'coyote': return (prairie ? 2.5 : 0) + (field ? 1.5 : 0.2) + (h < 40 ? 0.3 : 0);
      case 'caribou': return (remote ? 1.5 : 0.1) + (sw ? 1.5 : 0) + (forest > 0.5 ? 0.8 : 0) + (h > 90 ? 0.8 : 0);
      case 'bison': return (prairie ? 3 : 0) + (field ? 1.5 : 0) + (remote ? 0.4 : 0);
      case 'bighorn': return (h > 70 ? 2.5 : 0) + (remote ? 1 : 0) + (forest < 0.4 ? 0.8 : 0);
      case 'mtngoat': return h > 110 ? 3 + (remote ? 1 : 0) : 0;
      case 'cougar': return winter ? 0.1 : (remote ? 0.8 : 0.05) + (h > 70 ? 0.4 : 0) + forest * 0.3;
      case 'redfox': return (field ? 2 : 0.2) + (prairie ? 1.5 : 0) + (cut ? 1 : 0) + forest * 0.4;
      case 'lynx': return (remote ? 0.9 : 0.05) + (forest > 0.5 ? 0.8 : 0) + (sw ? 0.5 : 0);
    }
    return 0;
  }
  // one of each kind for the loading screen to get ready, and then every size of antlers (a new model costs 10 ms or so, which you'd feel mid-hunt)
  samples() { return Object.keys(SPECIES).map((k) => { const m = buildQuadruped(coat(k)); markAnimal(m); return m; }).concat([...Object.values(this.signs.mats), ...Object.values(this.signs.lit)].map((m) => new THREE.Mesh(this.signs.geo, m))); }
  *variants() { for (const L of LEGENDS) { buildQuadruped({ ...coat(L.species), coat: L.coat, antlers: SPECIES[L.species].antlers, antlerScale: L.rack || 1.5 }); yield; } for (const [k, S] of Object.entries(SPECIES)) if (S.antlers) for (const antlerScale of [1, 0.75, 1.25]) { buildQuadruped({ ...coat(k), antlers: S.antlers, antlerScale }); yield; } for (const kind of ['whitetail', 'muledeer']) { buildQuadruped({ kind, coat: 'winter' }); yield; } }
  habitatPoint(a, r) { let best = null, bs = -1; for (let i = 0; i < 6; i++) { const p = a.randomPoint(r); const s = this.habitatScore(a.species, p.x, p.z) + Math.random(); if (s > bs) { bs = s; best = p; } } return best; }
  spawnAround() {
    const g = this.game, p = g.player.vehicle ? g.player.vehicle.pos : g.player.pos; const big = this.list.filter((a) => !a.dead).length;
    const cap = 26;
    if (big < cap) {
      for (let tries = 0; tries < 10; tries++) {
        const a = rand(0, 6.28), d = rand(180, 650); const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
        const weights = Object.keys(SPECIES).map((sp) => [sp, this.habitatScore(sp, x, z) * ({ whitetail: 1.4, muledeer: 0.8, moose: 1, elk: 0.9, blackbear: 0.45, grizzly: 0.2, wolf: 0.25, coyote: 0.6, caribou: 0.7, bison: 0.5, mtngoat: 0.5, bighorn: 0.6, cougar: 0.1, redfox: 0.5, lynx: 0.15, pronghorn: 1.2 }[sp] ?? 0.3)]);
        const tot = weights.reduce((s, w) => s + w[1], 0); if (tot < 0.3) continue;
        let r = Math.random() * tot, sp = weights[0][0]; for (const [k, w] of weights) { r -= w; if (r <= 0) { sp = k; break; } }
        this.spawnGroup(sp, new THREE.Vector3(x, 0, z)); break;
      }
    }
    // bird flocks
    if (this.birds.filter((b) => !b.dead).length < 30) {
      const a = rand(0, 6.28), d = rand(120, 500); let x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; const T = g.terrain; const m = g.time.month;
      const migr = m >= 4 && m <= 11;
      const nearSw = T.inSwamp(p.x, p.z, 500); // swamps are duck magnets: try to drop the flock on open water in one
      if (migr && nearSw && Math.random() < 0.6) for (let k = 0; k < 14; k++) { const ang = rand(0, 6.28), rr = rand(0, nearSw.r); const xx = nearSw.x + Math.cos(ang) * rr, zz = nearSw.z + Math.sin(ang) * rr; if (T.waterDepth(xx, zz) > 0.4 && Math.hypot(xx - p.x, zz - p.z) > 70) { x = xx; z = zz; break; } }
      if (migr && T.waterDepth(x, z) > 0.4) this.spawnFlock('duck', new THREE.Vector3(x, T.waterLevelAt(x, z), z));
      else if (migr && T.inField(x, z) && (g.time.hour < 11 || g.time.hour > 16)) this.spawnFlock('goose', new THREE.Vector3(x, T.heightAt(x, z), z));
      else if (T.forestDensity(x, z) > 0.4 && !T.inTown(x, z, 80)) this.spawnFlock('grouse', new THREE.Vector3(x, T.heightAt(x, z), z));
    }
  }
  // Herds arrive one animal per frame (see update) so a big spawn never freezes a frame.
  spawnGroup(sp, at, n, now = false) {
    const S = SPECIES[sp]; n ||= randi(S.herd[0], S.herd[1]); const herd = n > 1 ? { members: [] } : null; let leader = null;
    if (herd) this.herds.push(herd);
    for (let i = 0; i < n; i++) {
      const job = () => {
      const pos = at.clone().add(new THREE.Vector3(rand(-15, 15), 0, rand(-15, 15)));
      const male = sp === 'elk' ? i === 0 && Math.random() < 0.8 : sp === 'moose' && n === 2 ? i === 0 : undefined;
      const a = new Animal(this, sp, pos, { herd, leader, male }); if (!leader) leader = a; if (herd) herd.members.push(a); this.list.push(a);
      // lay an older back-trail so the player can find them
      if (i === 0) { const back = a.yaw + Math.PI; this.backTrail(a, back, 46); }
      };
      if (now) job(); else (this.spawnQueue ||= []).push(job);
    }
  }
  // the tracks it left on its way here, wandering a little: the oldest are the farthest from it
  backTrail(a, dir, n, big = 1) { const S = a.S; let x = a.pos.x, z = a.pos.z, y = dir; for (let k = 1; k < n; k++) { y += rand(-0.09, 0.09); const st = k < 12 ? 1.6 : 3.4; x += Math.sin(y) * st; z += Math.cos(y) * st; this.signs.add(S.track, x + rand(-0.2, 0.2), z + rand(-0.2, 0.2), y, (S.track === 'bear' ? 0.34 : S.q.len > 2 ? 0.28 : 0.18) * big, a.species, this.game.time.total - 10 - k * 4, { dir: y + Math.PI, aid: a.id }); } }
  spawnLegend(L, at, p) { const a = new Animal(this, L.species, at, { legend: L }); this.list.push(a); const to = Math.atan2(p.x - at.x, p.z - at.z); this.backTrail(a, to + 0.25, 70, 1.5); this.backTrail(a, to + 2.4, 40, 1.5); return a; }
  spawnFlock(kind, at) { const B = BIRDS[kind]; const n = randi(B.flock[0], B.flock[1]); const flock = { members: [] }; for (let i = 0; i < n; i++) { const b = new Bird(this, kind, at.clone().add(new THREE.Vector3(rand(-8, 8), 0, rand(-8, 8))), flock); flock.members.push(b); this.birds.push(b); } }
  decoyNear(p, r) { for (const d of this.game.camp?.decoys || []) if (d.pos.distanceTo(p) < r) return d.pos; return null; }
  recentCall(kind) { const c = this.calls.find((c) => c.kind === kind && this.game.time.total - c.t < 8); return c ? c.pos : null; }
  shoreDir(p) { const T = this.game.terrain; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; if (T.waterDepth(p.x + Math.sin(a) * 15, p.z + Math.cos(a) * 15) < 0.05) return new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); } return new THREE.Vector3(); }
  carcassNear(p, r) { for (const a of this.list) if (a.dead && !a.harvested && a.pos.distanceTo(p) < r) return a.pos; for (const d of this.game.camp?.drops || []) if (d.meat && d.pos.distanceTo(p) < r) return d.pos; return null; }
  // events
  onShot(pos, loud = 1) {
    for (const a of this.list) { if (a.dead) continue; const d = a.pos.distanceTo(pos); if (d < 350 * loud) a.alarm(pos, 1.3); else if (d < 900 * loud) { a.aware = Math.max(a.aware, 0.7); a.threat = pos.clone(); if (a.state !== 'flee') { a.state = 'alert'; a.timer = rand(6, 15); } } }
    for (const b of this.birds) if (!b.dead && b.pos.distanceTo(pos) < 300 * loud) b.flush(pos);
  }
  onCall(kind, pos) {
    if (kind === 'calm') this.calm = 180; // three minutes
    this.answered = null;
    this.calls.unshift({ kind, pos: pos.clone(), t: this.game.time.total }); this.calls.length = Math.min(this.calls.length, 6);
    let n = 0; for (const a of this.list) if (a.hearCall(kind, pos)) { n++; if (!this.answered || a.pos.distanceTo(pos) < this.answered.pos.distanceTo(pos)) this.answered = a; }
    this.callFatigue = Math.max(0.15, this.callFatigue - 0.25);
    if (kind === 'duck' || kind === 'goose') for (const b of this.birds) if (b.kind === kind && b.state === 'fly' && b.pos.distanceTo(pos) < 500) { b.home.copy(pos); b.timer = Math.min(b.timer, 4); n++; }
    return n;
  }
  onDeath(a) { this.game.hunting?.onKill(a); this.game.huntlog?.down(a); }
  retrieveBird(b) {
    const g = this.game; if (b.taken) return; const st = g.licenses.status(b.kind);
    if (!st.ok) g.ui.note(`Warning: ${st.why} Retrieving an illegally taken bird is still on you.`, 'bad');
    b.taken = true; b.remove(); this.birds.splice(this.birds.indexOf(b), 1);
    g.inventory.add({ id: 'bird', qty: 1, data: { name: `${b.label()} (unplucked)`, species: b.kind, kg: b.kg, fresh: 100, detail: `${b.kg} kg` } });
    g.audio?.pickup(); g.ui.note(`Retrieved ${b.label()}. Clean it at a processing table or cook it whole.`, 'good');
    g.licenses.harvests.push({ name: b.label(), detail: `${b.kg} kg`, date: g.time.dateStr() });
  }
  // ---------------------------------------------- per frame
  update(dt) {
    if (this.calm > 0) this.calm -= dt;
    const g = this.game; const p = g.player.vehicle ? g.player.vehicle.pos : g.player.pos;
    if (this.spawnQueue?.length) this.spawnQueue.shift()();
    this.spawnT -= dt; if (this.spawnT <= 0) { this.spawnT = 2.5; if (!this.spawnQueue?.length) this.spawnAround(); this.signs.update(g); }
    this.callFatigue = Math.min(1, this.callFatigue + dt * 0.004);
    let maxA = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i]; const d = a.pos.distanceTo(p);
      if (d > 1000 && !(a.dead && a.tagged)) { a.remove(); this.list.splice(i, 1); continue; }
      if (a.dead && !a.tagged && g.time.total - a.diedAt > 60 * 36) { a.remove(); this.list.splice(i, 1); continue; }
      if (a.harvested) { a.remove(); this.list.splice(i, 1); continue; }
      a.update(dt, d > 220 && this.game.killcam?.a !== a);
      if (!a.dead && d < 300) maxA = Math.max(maxA, a.state === 'flee' ? 1 : a.aware);
    }
    for (let i = this.birds.length - 1; i >= 0; i--) { const b = this.birds[i]; const d = b.pos.distanceTo(p); if (d > 800) { b.remove(); this.birds.splice(i, 1); continue; } b.update(dt, d > 200); }
    this.herds = this.herds.filter((h) => h.members.some((m) => this.list.includes(m)));
    this.maxAwareness = maxA;
  }
  // used by hunting for shot resolution
  raycastTargets() { const out = []; for (const a of this.list) if (a.model.visible) out.push(a.model); for (const b of this.birds) if (b.model.visible) out.push(b.model); return out; }
  serialize() { return { tagged: this.list.filter((a) => a.dead && a.tagged && !a.harvested).map((a) => ({ sp: a.species, pos: a.pos.toArray(), yaw: a.yaw, kg: a.kg, male: a.male, points: a.points, score: a.score, as: a.antlerScale, proc: a.processed, zones: a.hitZones, diedAt: a.diedAt, q: a.quality, lg: a.legend?.id })) }; }
  load(d) {
    for (const a of this.list) a.remove(); for (const b of this.birds) b.remove(); this.list = []; this.birds = []; this.herds = [];
    for (const s of d?.tagged || []) { const a = new Animal(this, s.sp, new THREE.Vector3().fromArray(s.pos), { male: s.male, legend: LEGENDS.find((L) => L.id === s.lg) }); a.kg = s.kg; a.quality = s.q ?? 40; a.st.dk = 1; a.st.dead = true; a.points = s.points; a.score = s.score; a.yaw = s.yaw; a.processed = s.proc; a.hitZones = s.zones; a.dead = true; a.tagged = true; a.state = 'dead'; a.diedAt = s.diedAt; this.list.push(a); }
  }
}
const smooth = (x) => clamp(x, 0, 1);
