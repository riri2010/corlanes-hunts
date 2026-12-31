// People and Hank: Greg (Corlanes), Dale (dealership), townsfolk, and Greg's yellow dog Hank.
import * as THREE from 'three';
import { Tex } from '../core/textures.js';
import { markAnimal } from '../core/post.js';
import { buildQuadruped, animateRig } from './quadruped.js';
import { findPath, nearestNode } from '../world/corlanes.js';
import { buildHuman, animateHuman } from './human.js';
import { clamp, lerp, rand, pick, angleTo, wrapAngle, damp } from '../core/utils.js';

const mats = new Map();
const M = (k, f) => { if (!mats.has(k)) mats.set(k, f()); return mats.get(k); };
const col = (c, r = 0.8) => M('c' + c + r, () => new THREE.MeshStandardMaterial({ color: c, roughness: r }));

export { buildHuman, animateHuman };

// ---------------------------------------------------------------- base NPC
class NPC {
  constructor(game, model, name) { this.game = game; this.model = model; this.name = name; this.pos = new THREE.Vector3(); this.yaw = 0; this.path = []; this.st = {}; this.speed = 1.3; this.visible = true; game.scene.add(model); }
  place(p, yaw = this.yaw) { this.pos.copy(p); this.yaw = yaw; }
  goToNode(nodes, id) { const from = nearestNode(nodes, this.pos); this.path = findPath(nodes, from, id).map((k) => nodes[k].p.clone()); this.target = id; }
  goToPoint(p) { this.path = [p.clone()]; }
  move(dt) {
    let sp = 0;
    if (this.path.length) {
      const t = this.path[0]; const dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.25) this.path.shift(); else { sp = Math.min(this.speed, d * 3); const want = Math.atan2(dx, dz); this.yaw += wrapAngle(want - this.yaw) * Math.min(1, dt * 7); this.pos.x += Math.sin(this.yaw) * sp * dt; this.pos.z += Math.cos(this.yaw) * sp * dt; }
    }
    this.pos.y = this.game.physics.groundHeight(this.pos.x, this.pos.z, this.pos.y + 0.5);
    this.st.speed = sp; return sp;
  }
  face(p, dt) { const want = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); this.yaw += wrapAngle(want - this.yaw) * Math.min(1, dt * 4); }
  lookAtPlayer(dt, range = 5) {
    const pl = this.game.player.pos; const d = Math.hypot(pl.x - this.pos.x, pl.z - this.pos.z);
    if (d < range) { const rel = wrapAngle(Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z) - this.yaw); this.st.look = clamp(rel, -1.1, 1.1); } else this.st.look = 0;
    return d;
  }
  sync() { this.model.position.copy(this.pos); this.model.rotation.y = this.yaw; this.model.visible = this.visible && this.pos.distanceToSquared(this.game.camera.position) < (this.game.player.interior ? 2500 : 25600); }
  distToPlayer() { return this.pos.distanceTo(this.game.player.pos); }
}

// ---------------------------------------------------------------- Greg
export class Greg extends NPC {
  constructor(game) {
    super(game, buildHuman({ skin: 0xe2b394, shirt: 0xa3241f, shirt2: 0x1d1d1d, shirtTex: 'plaid', vest: 0x1f3a2a, tag: 'GREG', pants: 0x34445e, beard: 0x6a5a48, hair: 0x5a4a3a, cap: 0x2c4a33, capLogo: 0xe8dcb8, wide: 1.12, belly: 1.25, glasses: true }), 'Greg');
    this.C = game.corlanes; this.place(this.C.counter, -Math.PI / 2); this.mode = 'counter'; this.timer = rand(20, 40); this.greeted = false; this.talking = false; this.speed = 1.2;
    game.interact.add(this.model, { prompt: () => (this.visible ? 'Talk to Greg [E]' : null), action: () => game.talk.greg(), range: 3.2, size: 2 });
  }
  get open() { const h = this.game.time.hour; return h >= 6 && h < 21; }
  update(dt) {
    const g = this.game, C = this.C, p = g.player;
    this.visible = (this.open && !g.haycrew?.away) || (p.interior?.store === 'corlanes');
    C.door.locked = !this.open && !(p.interior?.store === 'corlanes');
    if (!this.visible) { this.sync(); return; }
    const inStore = p.interior?.store === 'corlanes';
    if (inStore && !this.greeted) { this.greeted = true; this.st.anim = 'wave'; this.animT = 2; g.talk.gregGreet(); }
    if (!inStore && this.distToPlayer() > 40) this.greeted = false;
    this.chatT = (this.chatT ?? rand(60, 120)) - dt; if (this.chatT <= 0) { this.chatT = rand(70, 150); if (inStore && !this.talking && !g.ui.isOpen()) g.talk.gregChatter(); }
    const nearCounter = Math.hypot(p.pos.x - C.register.x, p.pos.z - C.register.z) < 4;
    if (this.talking) { this.path = []; this.face(p.pos, dt); this.st.anim = 'talk'; }
    else {
      this.timer -= dt;
      if (this.mode === 'counter') {
        if (this.path.length === 0) { this.face(C.w(10, 7), dt); this.st.anim = this.animT > 0 ? this.st.anim : (Math.sin(performance.now() * 0.0003) > 0.6 ? 'wipe' : Math.sin(performance.now() * 0.0002) > 0.5 ? 'type' : null); }
        if (this.timer <= 0 && !nearCounter) { this.mode = 'task'; this.goToNode(C.nodes, pick(['aisleAB', 'aisleA', 'aisleBC', 'tent', 'clothes', 'boots', 'desk', 'aisleC'])); this.timer = rand(8, 14); }
      } else if (this.mode === 'task') {
        if (this.path.length === 0) { this.st.anim = this.target === 'desk' ? 'type' : 'reach'; this.timer -= 0; }
        if (nearCounter || (this.timer <= 0 && this.path.length === 0)) { this.mode = 'return'; this.goToNode(C.nodes, 'counter'); }
      } else if (this.mode === 'return') { if (this.path.length === 0) { this.mode = 'counter'; this.timer = rand(30, 70); } }
      if (this.path.length) this.st.anim = null;
    }
    this.animT = (this.animT || 0) - dt; if (this.animT <= 0 && this.st.anim === 'wave') this.st.anim = null;
    this.move(dt); if (!this.talking) this.lookAtPlayer(dt, 6); else this.st.look = 0;
    animateHuman(this.model, this.st, dt); this.sync();
  }
}

// ---------------------------------------------------------------- Dale (dealership)
export class Dale extends NPC {
  constructor(game) {
    super(game, buildHuman({ skin: 0xd8a888, shirt: 0x22313f, vest: null, tag: 'DALE', pants: 0x8a7a5a, hair: 0x2a2018, cap: 0x22313f, capLogo: 0xe8772e, boots: 0x2a2a2a }), 'Dale');
    const D = game.dealerSite; this.D = D; this.place(D.desk, 0); this.home = D.desk.clone(); this.talking = false; this.timer = 10;
    game.interact.add(this.model, { prompt: () => (this.visible ? 'Talk to Dale [E]' : null), action: () => game.talk.dale(), range: 3.2, size: 2 });
    this.greeted = false;
  }
  update(dt) {
    const g = this.game, p = g.player; const h = g.time.hour; const open = h >= 8 && h < 19;
    const inside = p.interior?.store === 'dealer';
    this.visible = open || inside; this.D.door.locked = !open && !inside;
    if (!this.visible) { this.sync(); return; }
    if (inside && !this.greeted) { this.greeted = true; g.ui.subtitle(pick(['Dale: Hey there! Have a look around, holler if you need anything.', 'Dale: Welcome to Northern Ridge. Lookin\' for something to haul a moose with?', 'Dale: Morning! Coffee\'s fresh, keys are on the board.'])); this.st.anim = 'wave'; this.animT = 2; }
    if (!inside && this.distToPlayer() > 50) this.greeted = false;
    if (this.talking) { this.path = []; this.face(p.pos, dt); this.st.anim = 'talk'; }
    else {
      this.timer -= dt;
      if (inside && this.distToPlayer() > 6 && this.timer <= 0 && !this.path.length) { const t = p.pos.clone(); const dir = this.pos.clone().sub(t).normalize().multiplyScalar(2.2); this.goToPoint(t.add(dir)); this.timer = 12; }
      if (!inside && this.timer <= 0 && !this.path.length) { this.goToPoint(this.home); this.timer = 20; }
      if (!this.path.length) this.st.anim = this.animT > 0 ? this.st.anim : null;
      if (!this.path.length && this.pos.distanceTo(this.home) < 0.5) this.face(this.D.deskFace, dt);
    }
    this.animT = (this.animT || 0) - dt;
    this.move(dt); this.pos.y = Math.max(this.pos.y, this.home.y);
    this.game.physics.resolve(this.pos, 0.3, 1.8, { noTrees: true });
    if (!this.talking) this.lookAtPlayer(dt, 6);
    animateHuman(this.model, this.st, dt); this.sync();
  }
}

// ---------------------------------------------------------------- townsfolk
const TOWN_LINES = {
  Earl: ['Eighty-one years in Fireweed Flats. Seen a lot of moose come through that muskeg.', 'Greg\'s dog Hank? Best dog in the Peace. Don\'t tell my wife I said that.', 'Wind\'s comin\' outta the north. Hunt into it, son.', 'Used to work Camp 4 up the logging main. Place is falling down now. Watch for grizz up there.'],
  Marcy: ['Morning! Beautiful out, eh?', 'If you\'re heading up the oil road, the lease gate\'s always open.', 'The motel\'s got cheap rooms if you don\'t want to drive home in the dark.', 'Saw a big whitetail buck in the hay fields last night. Right at dusk.'],
  Wes: ['I do contract work. Garages, sheds, you name it. Leave a note on your property clipboard.', 'Ducks have been piling into Loon Lake all week.', 'Don\'t park on the highway shoulder at night, the logging trucks don\'t stop for nobody.'],
  Tyler: ['Fill \'er up? Pumps are self-serve, just hit the button.', 'Diesel\'s cheaper in Dawson Creek but who\'s driving that far.', 'Hank comes over here sometimes and I give him a jerky stick. Don\'t tell Greg.', 'Old Cash used to ride shotgun in Greg\'s truck everywhere. Now he just supervises the woodstove.'],
};
export class Townsperson extends NPC {
  constructor(game, name, look, points, opts = {}) {
    super(game, buildHuman(look), name); this.points = points; this.i = 0; this.wait = rand(2, 8); this.sitting = opts.sit; this.pump = opts.pump; this.speed = 1.1;
    this.place(points[0], opts.yaw || 0);
    game.interact.add(this.model, { prompt: () => `Talk to ${name} [E]`, action: () => { this.st.anim = 'talk'; this.animT = 3; game.ui.subtitle(`${name}: ${pick(TOWN_LINES[name] || ['Howdy.'])}`, 5); }, range: 3, size: 2 });
  }
  update(dt) {
    const far = this.distToPlayer(); if (far > 170) { this.model.visible = false; return; } if (far > 50) { this._w = (this._w || 0) + dt; if ((this._f = (this._f || 0) + 1) % 4) return; dt = this._w; this._w = 0; }
    if (this.sitting) { this.st.sit = true; this.st.speed = 0; }
    else if (!this.path.length) { this.wait -= dt; if (this.wait <= 0) { this.i = (this.i + 1) % this.points.length; this.goToPoint(this.points[this.i]); this.wait = rand(5, 18); } this.st.anim = this.pump ? 'pump' : this.st.anim; }
    this.animT = (this.animT || 0) - dt; if (this.animT <= 0 && this.st.anim === 'talk') this.st.anim = null;
    if (!this.sitting) this.move(dt); else this.pos.y = this.game.physics.groundHeight(this.pos.x, this.pos.z, this.pos.y + 0.5);
    const d = this.lookAtPlayer(dt, 5); if (d < 3 && !this.path.length && !this.sitting) this.face(this.game.player.pos, dt);
    animateHuman(this.model, this.st, dt); this.visible = true; this.sync();
  }
}

// ---------------------------------------------------------------- shopkeepers: stand at their post, greet you, press E to trade
export class Shopkeeper extends NPC {
  constructor(game, name, look, pos, yaw, { action, hello = [], lines = [], idle = [null], greetRange = 6, sit = false } = {}) {
    super(game, buildHuman(look), name); this.place(pos, yaw); this.home = pos.clone(); this.homeYaw = yaw; this.hello = hello; this.lines = lines; this.idle = idle; this.greetRange = greetRange; this.greeted = false; this.idleT = rand(4, 9); this.sit = sit; this.away = false;
    game.interact.add(this.model, { prompt: () => (this.away ? null : `Talk to ${name} [E]`), action: () => { if (this.away) return; this.st.anim = 'talk'; this.animT = 4; this.talkT = 6; if (lines.length) game.ui.subtitle(`${name}: ${pick(lines)}`, 4); action?.(this); }, range: 3.4, size: 2 });
  }
  update(dt) {
    const d = this.distToPlayer(); if (d > 170 || this.away) { this.model.visible = false; return; } if (d > 50) { this._w = (this._w || 0) + dt; if ((this._f = (this._f || 0) + 1) % 4) return; dt = this._w; this._w = 0; }
    if (this.sit) this.st.sit = true;
    if (d < this.greetRange && !this.greeted && this.hello.length) { this.greeted = true; this.st.anim = 'wave'; this.animT = 2; this.game.ui.subtitle(`${this.name}: ${pick(this.hello)}`, 5); }
    if (d > this.greetRange + 30) this.greeted = false;
    this.talkT = (this.talkT || 0) - dt; this.idleT -= dt;
    if (this.idleT <= 0 && this.talkT <= 0 && this.animT <= 0) { this.st.anim = pick(this.idle); this.animT = rand(2, 4); this.idleT = rand(6, 14); }
    this.animT = (this.animT || 0) - dt; if (this.animT <= 0 && this.talkT <= 0 && this.st.anim) this.st.anim = null;
    const near = this.lookAtPlayer(dt, 5); if (near < 4.5) this.face(this.game.player.pos, dt); else this.yaw += wrapAngle(this.homeYaw - this.yaw) * Math.min(1, dt * 2);
    this.pos.y = this.game.physics.groundHeight(this.pos.x, this.pos.z, this.home.y + 0.5);
    animateHuman(this.model, this.st, dt); this.visible = true; this.sync();
  }
}

// ---------------------------------------------------------------- Hank the yellow dog
export const HANK_CFG = {
  name: 'Hank', bedNode: 'bed', bedKey: 'bed', bowlNode: 'bowl', bowlKey: 'bowl', speed: 1.6, hurry: 2.6, stiff: 0, getUp: 3, bark: 'bark', statKey: 'hankPets',
  model: { len: 0.9, height: 0.46, girth: 0.21, neck: 0.3, head: 0.36, leg: 0.32, color: 0xd9a54e, belly: 0xecd09a, legColor: 0xd8a85a, snout: 0xc89448, tail: 0.46, ears: 'floppy', earLen: 0.62, paw: true, hoof: 0x2a2018, seed: 7, tailColor: 0xd4a04c },
  collar: 0xb8241a,
  pets: ['Hank leans into your hand, tail thumping against the floor.', 'Hank rolls his eyes up at you and sighs happily.', 'Hank sniffs your jacket for jerky. Finds none. Forgives you anyway.', 'Hank presses his big yellow head into your knee.', 'Hank wags so hard his whole back end wiggles.'],
  sleepPet: 'Hank thumps his tail twice without opening his eyes.',
};
// Cash: Greg's old yellow Lab. Paler, creamier coat than Hank, white-grey face, stiff hips, sleeps by the woodstove, still the boss.
const CASH_CFG = {
  name: 'Cash', bedNode: 'cashBed', bedKey: 'cashBed', bowlNode: 'cashBowl', bowlKey: 'cashBowl', speed: 0.75, hurry: 1.0, stiff: 1, getUp: 0.9, bark: 'woof', statKey: 'cashPets',
  model: { len: 0.95, height: 0.45, girth: 0.23, neck: 0.29, head: 0.37, leg: 0.32, color: 0xe2c690, belly: 0xf0e2c2, legColor: 0xe6cfa0, snout: 0xd8c8a8, grey: 0.85, greyColor: 0xece6da, tuck: 0.1, tail: 0.44, ears: 'floppy', earLen: 0.64, paw: true, hoof: 0x2a2018, seed: 11, tailColor: 0xdcc088 },
  collar: 0x2f5a3a,
  pets: ['Cash rests his white chin on your boot and lets out a long, happy groan.', 'Cash leans his whole weight against your leg. He\'s not getting up for this.', 'Cash\'s tail sweeps the floor, slow and steady.', 'Cash sniffs your hand, approves, and closes his cloudy eyes.', 'You scratch the grey patch behind Cash\'s ears. His back leg kicks once, very slowly.'],
  sleepPet: 'Cash opens one eye, sighs, and goes right back to sleep. He\'s earned it.',
};

export class Hank {
  constructor(game, greg, cfg = HANK_CFG) {
    this.game = game; this.greg = greg; this.C = game.corlanes; this.cfg = cfg; this.name = cfg.name;
    this.model = buildQuadruped(cfg.model); markAnimal(this.model);
    // collar + tag
    const r = this.model.userData.rig; const collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 6, 16), col(cfg.collar, 0.5)); collar.position.set(0, 0.06, 0.06); collar.rotation.x = 1.0; r.neck.add(collar);
    const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.004, 10), col(0xd8c050, 0.3)); tag.position.set(0, -0.03, 0.13); tag.rotation.x = 1.4; r.neck.add(tag);
    game.scene.add(this.model);
    this.home = this.C[cfg.bedKey];
    this.pos = this.home.clone(); this.yaw = cfg.stiff ? 2.2 : 0; this.path = []; this.st = { lie: 1, headDown: 0.6, stiff: cfg.stiff, wagSpeed: cfg.stiff ? 6 : 14 }; this.state = 'sleep'; this.timer = rand(20, 60); this.speed = cfg.speed;
    this.happy = 0; this.followT = 0; this.sitAmt = 0; this.lieAmt = 1; this.barkT = 0; this.lastPlayerNear = false;
    game.interact.add(this.model, { prompt: () => (this.model.visible ? (this.state === 'sleep' ? `Pet ${this.name} (he's snoozing) [E]` : `Pet ${this.name} [E]`) : null), action: () => this.pet(), range: 2.6, size: 1.5 });
  }
  set(state, t = rand(10, 30)) { this.state = state; this.timer = t; this.path = []; }
  goNode(id) { const from = nearestNode(this.C.nodes, this.pos); this.path = findPath(this.C.nodes, from, id).map((k) => this.C.nodes[k].p.clone()); }
  pet() {
    const g = this.game, c = this.cfg; this.happy = 6; this.st.tailWag = true; g.audio?.animal(c.stiff ? 'groan' : 'pant', this.pos);
    g.ui.subtitle(pick(c.pets), 4);
    if (this.state === 'sleep') { if (Math.random() < (c.stiff ? 0.25 : 0.6)) this.set('idle', 6); else g.ui.subtitle(c.sleepPet, 4); }
    else if (Math.random() < (c.stiff ? 0.2 : 0.5)) { this.set('followPlayer', c.stiff ? 15 : 30); }
    g.stats[c.statKey] = (g.stats[c.statKey] || 0) + 1;
  }
  update(dt) {
    const g = this.game, p = g.player, C = this.C;
    const cfg = this.cfg;
    const visible = this.greg.visible; this.model.visible = visible; if (!visible) { this.pos.copy(this.home); this.state = 'sleep'; return; }
    const dP = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    const playerNear = dP < 7 && !p.vehicle;
    this.timer -= dt; this.happy = Math.max(0, this.happy - dt); this.barkT -= dt;
    let wantLie = 0, wantSit = 0; this.st.alert = false; this.st.tailWag = this.happy > 0; this.st.headDown = 0; this.st.tailUp = false;
    switch (this.state) {
      case 'sleep':
        wantLie = 1; this.st.headDown = 0.75;
        if (dP < 2.5 && Math.random() < dt * 0.3) { this.st.headDown = 0; this.st.alert = true; }
        if (this.timer <= 0) this.pickNext();
        break;
      case 'idle': case 'sit':
        wantSit = this.state === 'sit' ? 1 : 0;
        if (playerNear) { this.face(p.pos, dt); this.st.tailWag = true; }
        if (this.timer <= 0) this.pickNext();
        break;
      case 'greet':
        this.st.tailWag = true;
        if (dP > 1.4) { this.path = [p.pos.clone()]; } else { this.path = []; wantSit = 1; this.face(p.pos, dt); if (!this.greetedBark && Math.random() < (cfg.stiff ? 0.25 : 0.5)) { g.audio?.animal(cfg.bark, this.pos); this.greetedBark = true; } }
        if (this.timer <= 0 || dP > 12) this.set('idle', rand(4, 10));
        break;
      case 'followGreg': {
        const gp = this.greg.pos; const d = Math.hypot(gp.x - this.pos.x, gp.z - this.pos.z);
        if (d > 2) this.path = [gp.clone()]; else { this.path = []; wantSit = this.greg.st.speed > 0 ? 0 : 1; this.face(gp, dt); }
        if (this.timer <= 0) this.pickNext();
        break;
      }
      case 'followPlayer': {
        this.st.tailWag = true; if (dP > 2.2 && dP < 25) this.path = [p.pos.clone()]; else { this.path = []; if (dP <= 2.2) { this.face(p.pos, dt); wantSit = 0.0; } }
        if (this.timer <= 0 || dP > 25 || !(p.interior?.store === 'corlanes' || p.interior?.porch || Math.hypot(p.pos.x - C.pos.x, p.pos.z - C.pos.z) < 45)) this.set('wander', 1);
        break;
      }
      case 'drink': if (!this.path.length) { const bw = C[cfg.bowlKey]; this.st.headDown = 1; this.face(bw.clone().setX(bw.x + 0.1), dt); if (this.timer <= 0) this.pickNext(); } break;
      case 'sniff': this.st.headDown = 0.9; if (!this.path.length && this.timer <= 0) this.pickNext(); break;
      case 'outside': this.st.tailUp = true; if (!this.path.length) { this.st.headDown = Math.random() < 0.3 ? 0.9 : 0; if (this.timer <= 0) { if (Math.random() < (cfg.stiff ? 0.2 : 0.5)) { this.goNode(pick(cfg.stiff ? ['porchL', 'porchR'] : ['lot1', 'lot2', 'lot3', 'lot4', 'porchL', 'porchR'])); this.timer = rand(6, 14); } else { this.set('toBed', 90); this.goNode(cfg.bedNode); } } } break;
      case 'toBed': if (!this.path.length) this.set('sleep', rand(60, 160)); break;
      case 'wander': if (!this.path.length && this.timer <= 0) this.pickNext(); else if (!this.path.length) { this.st.headDown = 0.5; } break;
    }
    // react to player arriving
    if (playerNear && !this.lastPlayerNear && this.state !== 'sleep' && this.state !== 'followPlayer' && Math.random() < (cfg.stiff ? 0.45 : 0.7)) { this.set('greet', cfg.stiff ? 14 : 8); this.greetedBark = false; }
    if (playerNear && !this.lastPlayerNear && this.state === 'sleep' && dP < 4 && Math.random() < (cfg.stiff ? 0.15 : 0.4)) { this.set('greet', cfg.stiff ? 14 : 8); }
    this.lastPlayerNear = playerNear;
    // bark at vehicles pulling into the lot (Cash just lifts his head and lets out one woof, sometimes)
    if (p.vehicle && p.vehicle.speed > 2 && Math.hypot(p.vehicle.pos.x - C.pos.x, p.vehicle.pos.z - (C.pos.z + 30)) < 25 && this.barkT <= 0) { if (!cfg.stiff || Math.random() < 0.3) g.audio?.animal(cfg.bark, this.pos, 2); this.barkT = cfg.stiff ? 60 : 25; }
    // move
    let sp = 0;
    if (this.path.length) {
      const t = this.path[0]; const dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.3) this.path.shift(); else { sp = Math.min(this.state === 'greet' || this.state === 'followPlayer' ? cfg.hurry : this.speed, d * 2.5);
        if (this.lieAmt > 0.3) sp *= 0.15; /* still getting up */ const want = Math.atan2(dx, dz); this.yaw += wrapAngle(want - this.yaw) * Math.min(1, dt * 6); this.pos.x += Math.sin(this.yaw) * sp * dt; this.pos.z += Math.cos(this.yaw) * sp * dt; }
      wantLie = 0; wantSit = 0;
    }
    g.physics.resolve(this.pos, 0.25, 0.6, { noTrees: true });
    this.pos.y = g.physics.groundHeight(this.pos.x, this.pos.z, this.pos.y + 0.4);
    this.lieAmt = damp(this.lieAmt, wantLie, wantLie > this.lieAmt ? 2.2 : cfg.getUp, dt); this.sitAmt = damp(this.sitAmt, wantSit, cfg.stiff ? 1.6 : 5, dt);
    this.st.speed = sp; this.st.lie = this.lieAmt;
    if (playerNear && this.state !== 'sleep') { const rel = wrapAngle(Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.yaw); this.st.look = clamp(rel, -0.9, 0.9); } else this.st.look = 0;
    animateRig(this.model, this.st, dt);
    // sitting pose overrides
    const r = this.model.userData.rig;
    if (this.sitAmt > 0.01) {
      for (const leg of r.legs) if (!leg.front) { leg.hip.rotation.x = lerp(leg.hip.rotation.x, -1.0, this.sitAmt); leg.knee.rotation.x = lerp(leg.knee.rotation.x, 2.2, this.sitAmt); }
      r.body.rotation.x = lerp(r.body.rotation.x, -0.55, this.sitAmt); r.body.position.y = lerp(r.body.position.y, r.baseY * 0.82, this.sitAmt);
      r.neck.rotation.x -= 0.4 * this.sitAmt;
    }
    if (this.state === 'sleep') { r.body.scale.y = 1 + Math.sin(performance.now() * 0.002) * 0.03; } else r.body.scale.y = 1;
    this.model.position.copy(this.pos); this.model.rotation.y = this.yaw;
  }
  face(p, dt) { const want = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); this.yaw += wrapAngle(want - this.yaw) * Math.min(1, dt * 4); }
  pickNext() {
    const r = Math.random(); const h = this.game.time.hour;
    if (this.cfg.stiff) { // Cash: mostly naps by the stove
      if (r < 0.58) { this.set('toBed', 90); this.goNode('cashBed'); }
      else if (r < 0.68) { this.set('drink', 8); this.goNode('cashBowl'); }
      else if (r < 0.78) { this.set('followGreg', rand(12, 25)); }
      else if (r < 0.86) { this.set('wander', rand(6, 12)); this.goNode(pick(['stove', 'frontL', 'clothes', 'frontC'])); }
      else if (r < 0.92 && h > 9 && h < 18) { this.set('outside', rand(20, 40)); this.goNode(pick(['porchL', 'porchR'])); }
      else this.set('sit', rand(8, 18));
      return;
    }
    if (r < 0.22) { this.set('sleep', rand(40, 140)); this.goNode(Math.random() < 0.15 ? 'cashSide' : Math.random() < 0.8 ? 'bed' : 'bed2'); this.state = 'toBed'; }
    else if (r < 0.36) { this.set('followGreg', rand(20, 45)); }
    else if (r < 0.5) { this.set('wander', rand(4, 9)); this.goNode(pick(['aisleAB', 'aisleBC', 'clothes', 'boots', 'frontL', 'stove', 'tent', 'aisleA'])); }
    else if (r < 0.6) { this.set('sniff', rand(4, 8)); this.goNode(pick(['aisleW', 'aisleB', 'frontC', 'doorIn'])); }
    else if (r < 0.7) { this.set('drink', 6); this.goNode('bowl'); }
    else if (r < 0.82 && h > 7 && h < 20) { this.set('outside', rand(5, 10)); this.goNode(pick(['lot1', 'lot2', 'porchL', 'porchR', 'lot3'])); }
    else if (r < 0.92) { this.set('sit', rand(6, 15)); }
    else this.set('idle', rand(5, 12));
  }
  get agentPos() { return this.model.visible ? this.pos : null; }
}
export class Cash extends Hank { constructor(game, greg) { super(game, greg, CASH_CFG); } }
