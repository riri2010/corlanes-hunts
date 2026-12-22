// People and Hank: Greg (Corlanes), Dale (dealership), townsfolk, and Greg's yellow dog Hank.
import * as THREE from 'three';
import { Tex } from '../core/textures.js';
import { markAnimal } from '../core/post.js';
import { buildQuadruped, animateRig } from './quadruped.js';
import { findPath, nearestNode } from '../world/corlanes.js';
import { mergeRig } from '../core/rig.js';
import { clamp, lerp, rand, pick, angleTo, wrapAngle, damp } from '../core/utils.js';

const mats = new Map();
const M = (k, f) => { if (!mats.has(k)) mats.set(k, f()); return mats.get(k); };
const col = (c, r = 0.8) => M('c' + c + r, () => new THREE.MeshStandardMaterial({ color: c, roughness: r }));

// ---------------------------------------------------------------- humanoid
export function buildHuman(o) {
  const root = new THREE.Group(); const s = o.scale || 1; const wide = o.wide || 1;
  const skin = col(o.skin || 0xe0b090, 0.7);
  const shirt = o.shirtTex === 'plaid' ? M('plaid' + o.shirt, () => new THREE.MeshStandardMaterial({ map: Tex.plaid(o.shirt, o.shirt2 || 0x1d1d1d), roughness: 0.9 })) : o.shirtTex === 'camo' ? M('camo' + o.shirt, () => new THREE.MeshStandardMaterial({ map: Tex.camo(o.shirt), roughness: 0.9 })) : col(o.shirt || 0x3a5a7a, 0.85);
  const pants = o.pantsTex === 'camo' ? M('camop' + o.pants, () => new THREE.MeshStandardMaterial({ map: Tex.camo(o.pants), roughness: 0.9 })) : col(o.pants || 0x2f3f5a, 0.9), boots = col(o.boots || 0x3a2a1a, 0.7);
  const dark = (c, k = 0.62) => new THREE.Color(c).multiplyScalar(k).getHex(); const shirtDark = col(dark(o.shirt || 0x3a5a7a), 0.85), pantsDark = col(dark(o.pants || 0x2f3f5a, 0.75), 0.9), sole = col(0x141210, 0.95), bootTop = col(dark(o.boots ?? 0x3a2a1a, 0.8), 0.75);
  const add = (geo, m, parent, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; parent.add(me); return me; };
  const hips = new THREE.Group(); hips.position.y = 0.95 * s; root.add(hips);
  const legs = [];
  for (const sd of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sd * 0.1 * wide * s, 0, 0); hips.add(hip);
    add(new THREE.CapsuleGeometry(0.075 * s * wide, 0.36 * s, 4, 8), pants, hip, 0, -0.24 * s, 0);
    const knee = new THREE.Group(); knee.position.y = -0.46 * s; hip.add(knee);
    add(new THREE.CapsuleGeometry(0.065 * s, 0.36 * s, 4, 8), pants, knee, 0, -0.22 * s, 0);
    add(new THREE.BoxGeometry(0.12 * s, 0.1 * s, 0.27 * s), boots, knee, 0, -0.44 * s, 0.05 * s);
    add(new THREE.CylinderGeometry(0.068 * s, 0.074 * s, 0.13 * s, 10), boots, knee, 0, -0.39 * s, 0); // boot shaft
    add(new THREE.TorusGeometry(0.069 * s, 0.011 * s, 5, 12), bootTop, knee, 0, -0.325 * s, 0).rotation.x = Math.PI / 2; // boot collar
    add(new THREE.BoxGeometry(0.125 * s, 0.022 * s, 0.285 * s), sole, knee, 0, -0.495 * s, 0.05 * s); // sole
    add(new THREE.CylinderGeometry(0.071 * s, 0.069 * s, 0.05 * s, 10), pantsDark, knee, 0, -0.29 * s, 0); // trouser cuff
    legs.push({ hip, knee, sd });
  }
  const torso = new THREE.Group(); hips.add(torso);
  add(new THREE.CapsuleGeometry(0.17 * s * wide, 0.36 * s, 4, 10), shirt, torso, 0, 0.3 * s, 0).scale.z = 0.72 * (o.belly || 1);
  if (o.vest) { const v = add(new THREE.CapsuleGeometry(0.178 * s * wide, 0.3 * s, 4, 10), col(o.vest, 0.85), torso, 0, 0.32 * s, 0); v.scale.set(1, 1, 0.74 * (o.belly || 1)); }
  if (o.tag) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.09 * s, 0.035 * s), M('tag' + o.tag, () => new THREE.MeshStandardMaterial({ map: Tex.sign(o.tag, { w: 256, h: 96, bg: '#f4ead0', fg: '#1e3a2a', border: '#1e3a2a' }) }))); t.position.set(0.08 * s, 0.46 * s, 0.13 * s * (o.belly || 1)); torso.add(t); }
  { // belt, buckle, zip placket, chest pockets
    const zf = 0.17 * s * 0.72 * (o.belly || 1), xw = 0.17 * s * wide;
    const belt = add(new THREE.CylinderGeometry(xw * 1.02, xw * 1.02, 0.045 * s, 14), col(0x2a1c12, 0.6), torso, 0, 0.1 * s, 0); belt.scale.z = 0.72 * (o.belly || 1);
    add(new THREE.BoxGeometry(0.045 * s, 0.035 * s, 0.01 * s), col(0xc9a24a, 0.3), torso, 0, 0.1 * s, zf * 1.03 + 0.004 * s);
    if (!o.vest) { add(new THREE.BoxGeometry(0.012 * s, 0.34 * s, 0.006 * s), shirtDark, torso, 0, 0.3 * s, zf + 0.003 * s); for (const px of [-0.075, 0.075]) { add(new THREE.BoxGeometry(0.07 * s, 0.065 * s, 0.01 * s), shirtDark, torso, px * s * wide, 0.4 * s, zf * 0.97 + 0.004 * s); add(new THREE.BoxGeometry(0.074 * s, 0.014 * s, 0.012 * s), shirt, torso, px * s * wide, 0.428 * s, zf * 0.97 + 0.005 * s); } }
    else add(new THREE.BoxGeometry(0.012 * s, 0.3 * s, 0.006 * s), col(dark(o.vest, 0.6), 0.8), torso, 0, 0.32 * s, zf * 1.03 + 0.003 * s); // vest zip
  }
  const neck = new THREE.Group(); neck.position.y = 0.62 * s; torso.add(neck);
  add(new THREE.CylinderGeometry(0.055 * s, 0.065 * s, 0.1 * s, 8), skin, neck, 0, 0.03 * s, 0);
  add(new THREE.TorusGeometry(0.078 * s * Math.min(wide, 1.08), 0.02 * s, 6, 14), shirtDark, neck, 0, -0.02 * s, 0).rotation.x = Math.PI / 2; // collar
  const head = new THREE.Group(); head.position.y = 0.17 * s; neck.add(head);
  add(new THREE.SphereGeometry(0.115 * s, 14, 12), skin, head, 0, 0, 0).scale.set(0.92, 1.08, 1);
  add(new THREE.SphereGeometry(0.025 * s, 6, 5), skin, head, 0, -0.01 * s, 0.11 * s);
  for (const sd of [-1, 1]) { add(new THREE.SphereGeometry(0.014 * s, 6, 5), col(0x1a1410, 0.2), head, sd * 0.042 * s, 0.025 * s, 0.1 * s); add(new THREE.SphereGeometry(0.03 * s, 6, 5), skin, head, sd * 0.11 * s, 0, 0); }
  if (o.beard) { const b = add(new THREE.SphereGeometry(0.105 * s, 12, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), col(o.beard, 0.95), head, 0, -0.02 * s, 0.02 * s); b.scale.set(0.98, 1.1, 1.05); }
  if (o.hair) add(new THREE.SphereGeometry(0.12 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), col(o.hair, 0.95), head, 0, 0.012 * s, -0.008 * s);
  if (o.cap) { add(new THREE.SphereGeometry(0.122 * s, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), col(o.cap, 0.8), head, 0, 0.03 * s, 0); add(new THREE.BoxGeometry(0.17 * s, 0.012 * s, 0.11 * s), col(o.cap, 0.8), head, 0, 0.035 * s, 0.13 * s); if (o.capLogo) add(new THREE.BoxGeometry(0.06 * s, 0.035 * s, 0.005 * s), col(o.capLogo, 0.6), head, 0, 0.08 * s, 0.115 * s); }
  if (o.stache) { const m = add(new THREE.CapsuleGeometry(0.014 * s, 0.07 * s, 3, 6), col(o.stache, 0.95), head, 0, -0.045 * s, 0.108 * s); m.rotation.z = Math.PI / 2; m.scale.set(1, 1, 0.8); }
  if (o.hat) { // western hat: wide curled brim, pinched crown, hat band
    const hm = col(o.hat, 0.7), brim = add(new THREE.CylinderGeometry(0.215 * s, 0.215 * s, 0.014 * s, 22), hm, head, 0, 0.075 * s, 0.01 * s); brim.scale.set(1, 1, 1.12);
    add(new THREE.CylinderGeometry(0.085 * s, 0.115 * s, 0.13 * s, 14), hm, head, 0, 0.14 * s, 0);
    add(new THREE.CylinderGeometry(0.117 * s, 0.117 * s, 0.025 * s, 14), col(o.hatBand || 0x3a2a1a, 0.6), head, 0, 0.095 * s, 0);
  }
  if (o.glasses) { for (const sd of [-1, 1]) { const gl = add(new THREE.TorusGeometry(0.024 * s, 0.004 * s, 4, 10), col(0x222222, 0.3), head, sd * 0.043 * s, 0.025 * s, 0.112 * s); } }
  const arms = [];
  for (const sd of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sd * 0.22 * s * wide, 0.53 * s, 0); torso.add(sh);
    add(new THREE.CapsuleGeometry(0.055 * s, 0.24 * s, 4, 8), shirt, sh, 0, -0.16 * s, 0);
    const el = new THREE.Group(); el.position.y = -0.31 * s; sh.add(el);
    add(new THREE.CapsuleGeometry(0.048 * s, 0.22 * s, 4, 8), shirt, el, 0, -0.14 * s, 0);
    add(new THREE.CylinderGeometry(0.052 * s, 0.05 * s, 0.045 * s, 10), shirtDark, el, 0, -0.255 * s, 0); // cuff
    add(new THREE.SphereGeometry(0.05 * s, 8, 6), skin, el, 0, -0.3 * s, 0.01 * s);
    sh.rotation.z = sd * 0.08; arms.push({ sh, el, sd });
  }
  root.userData.h = { hips, torso, head, neck, legs, arms, s };
  return root;
}
export function animateHuman(root, st, dt) {
  const h = root.userData.h; st.t = (st.t || 0) + dt; const sp = st.speed || 0;
  st.phase = (st.phase || 0) + sp * dt * 1.6;
  const a = clamp(sp / 1.4, 0, 1) * 0.55, ph = st.phase * Math.PI;
  for (const l of h.legs) { const sw = Math.sin(ph + (l.sd > 0 ? Math.PI : 0)) * a; l.hip.rotation.x = st.sit ? -1.5 : sw; l.knee.rotation.x = st.sit ? 1.5 : Math.max(0, -Math.sin(ph + (l.sd > 0 ? Math.PI : 0))) * a * 1.4; }
  h.hips.position.y = (st.sit ? 0.52 : 0.95) * h.s + Math.abs(Math.sin(ph)) * a * 0.04;
  const breathe = Math.sin(st.t * 1.6) * 0.012; h.torso.scale.set(1, 1 + breathe, 1);
  for (const ar of h.arms) {
    let x = -Math.sin(ph + (ar.sd > 0 ? 0 : Math.PI)) * a * 0.8, el = -0.15 - a * 0.3, z = ar.sd * 0.08;
    if (st.anim === 'talk') { x = -0.4 + Math.sin(st.t * 3 + ar.sd) * 0.25; el = -0.9 + Math.sin(st.t * 4.3 + ar.sd * 2) * 0.3; }
    if (st.anim === 'wave' && ar.sd > 0) { x = -2.6; z = 0.3 + Math.sin(st.t * 10) * 0.35; el = -0.4; }
    if (st.anim === 'wipe' && ar.sd > 0) { x = -0.9; el = -0.6; z = 0.2 + Math.sin(st.t * 3.5) * 0.25; }
    if (st.anim === 'reach') { x = -1.3 - Math.sin(st.t * 1.5 + ar.sd) * 0.4; el = -0.5; }
    if (st.anim === 'pump' && ar.sd > 0) { x = -0.9; el = -0.4; }
    if (st.anim === 'type') { x = -0.7; el = -1.0 + Math.sin(st.t * 12 + ar.sd * 3) * 0.08; }
    ar.sh.rotation.x = damp(ar.sh.rotation.x, x, 10, dt); ar.sh.rotation.z = damp(ar.sh.rotation.z, z, 10, dt); ar.el.rotation.x = damp(ar.el.rotation.x, el, 10, dt);
  }
  h.neck.rotation.y = damp(h.neck.rotation.y, st.look || 0, 6, dt); h.head.rotation.x = damp(h.head.rotation.x, st.lookDown || 0, 6, dt);
}

// ---------------------------------------------------------------- base NPC
class NPC {
  constructor(game, model, name) { mergeRig(model); this.game = game; this.model = model; this.name = name; this.pos = new THREE.Vector3(); this.yaw = 0; this.path = []; this.st = {}; this.speed = 1.3; this.visible = true; game.scene.add(model); }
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
  sync() { this.model.position.copy(this.pos); this.model.rotation.y = this.yaw; this.model.visible = this.visible && this.pos.distanceToSquared(this.game.camera.position) < 48400; }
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
    if (this.distToPlayer() > 260) { this.model.visible = false; return; }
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
    const d = this.distToPlayer(); if (d > 200 || this.away) { this.model.visible = false; return; }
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
