// The Skinwalker of the Hollow Dunes and the forests back home. It borrows a shape: a mule deer, a coyote, a pronghorn, a wolf, Hank, a hunter, a hiker,
// a pale stranger, or somebody very much not Greg or Dale. Nothing on screen warns you. It just turns up behind you and follows you
// around, stopping when it gets near and staring. Walk right up to it, glass it, fire a shot, or catch its eye once it has followed
// long enough, and the skin slides off: a pale, hairless thing on all fours with long limbs, glowing white eyes and a gaping mouth.
// From there it uses the Yeti's stalk-and-chase rules.
import * as THREE from 'three';
import { HANK_CFG } from './npc.js';
import { Yeti } from './yeti.js';
import { buildQuadruped, animateRig } from './quadruped.js';
import { buildHuman, animateHuman } from './human.js';
import { SPECIES } from './animals.js';
import { rand, pick, clamp, damp, wrapAngle } from '../core/utils.js';
import { MONSTERS } from '../data/monsters.js';
import { SPLIT, OX } from '../world/dunes/layout.js';
import { FROSTBITE } from '../world/layout.js';


// the hide it wore, left on the sand like a dropped coat
function hideMesh(color, collar, person) {
  const g = new THREE.Group(); const mat = new THREE.MeshStandardMaterial({ color, roughness: 1 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 1.5), mat); body.position.y = 0.04; g.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.4), mat); head.position.set(0, 0.05, 0.95); g.add(head);
  for (const sx of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.6), mat); leg.position.set(sx * 0.55, 0.04, 0.3 * sx); leg.rotation.y = sx * 0.5; g.add(leg); if (!person) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), mat); ear.position.set(sx * 0.1, 0.1, 1.05); g.add(ear); } }
  if (collar) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 5, 12), new THREE.MeshStandardMaterial({ color: 0xc8302a, roughness: 0.6 })); c.position.set(0, 0.06, 0.75); c.rotation.x = Math.PI / 2; g.add(c); }
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return g;
}

const GUISES = [
  { id: 'muledeer', w: 14, name: 'mule deer', fur: 0x8a7e70, call: 'deergrunt' },
  { id: 'coyote', w: 14, name: 'coyote', fur: 0x9a7a58, call: 'coyote' },
  { id: 'pronghorn', w: 10, name: 'pronghorn', fur: 0xb8864a, call: 'deergrunt' },
  { id: 'wolf', w: 8, name: 'wolf', fur: 0x6e6862, call: 'coyote' },
  { id: 'hank', w: 14, name: 'Hank', fur: 0xc8a050, call: 'bark' },
  { id: 'hunter', w: 14, name: 'hunter', fur: 0x4a5a32, human: { skin: 0xd8a888, shirt: 0x4a5a32, shirtTex: 'camo', pants: 0x4a4a3a, vest: 0xe8641a, cap: 0xe8641a, hair: 0x3a2a1a, boots: 0x3a2a1a } },
  { id: 'hiker', w: 12, name: 'hiker', fur: 0x2f6a6a, human: { skin: 0xe2b394, fem: true, shirt: 0x2f6a6a, pants: 0x5a4a32, hair: 0x6a3a1a, boots: 0x4a2e1a } },
  { id: 'stranger', w: 10, name: 'stranger', fur: 0x3a3a40, human: { skin: 0xb8b0a8, shirt: 0x3a3a40, pants: 0x2a2a30, hair: 0x14120f, boots: 0x1a1a1a, scale: 1.08 } },
  { id: 'greg', w: 10, name: 'Greg', fur: 0xa3241f, human: { skin: 0xe2b394, shirt: 0xa3241f, shirt2: 0x1d1d1d, shirtTex: 'plaid', vest: 0x1f3a2a, tag: 'GREG', pants: 0x34445e, beard: 0x6a5a48, hair: 0x5a4a3a, cap: 0x2c4a33, capLogo: 0xe8dcb8, wide: 1.12, belly: 1.25, glasses: true, face: 2 } },
  { id: 'dale', w: 6, name: 'Dale', fur: 0x22313f, human: { skin: 0xd8a888, shirt: 0x22313f, tag: 'DALE', pants: 0x8a7a5a, hair: 0x2a2018, cap: 0x22313f, capLogo: 0xe8772e, boots: 0x2a2a2a, face: 1, eyes: 0x4a2e18, stubble: 0.6 } },
];

export class Skinwalker extends Yeti {
  static get shapes() { return GUISES; }
  constructor(game) {
    super(game, 'skinwalker');
    this.printMat.color.set(0x9a8a70);
    this.lbl = 'Skinwalker'; this.quiet = true; this.topMul = 1.0; this.stalkSp = 4.2; this.timer = rand(12, 25); this.looks = {}; this.howlT = rand(30, 70); this.chaseCool = 30;
    this.disg = false; this.disguise = null; this.guise = null; this.hideDrop = null; this.callT = 0;
  }
  get stats() { const s = this.game.stats; s.skinwalker ||= { seen: 0, prints: 0, caught: 0, escaped: 0, hair: 0, chased: 0, spots: [] }; return s.skinwalker; }
  get P() { return MONSTERS.skinwalker.p; }
  lair() { return null; }
  inDunes(x, z, pad = 0) { return x > SPLIT && Math.abs(x - OX) < 1200 - Math.min(0, pad) && Math.abs(z) < 1200; }
  inBasin(x, z, pad = 0) { return this.inDunes(x, z, pad) || (Math.abs(x) < 1580 && Math.abs(z) < 1580); } // the whole home map, and the dunes
  // where it can turn up: any open sand on the dunes, or timber back home
  wild(x, z) {
    const T = this.game.terrain; if (!this.inBasin(x, z, -30) || T.waterDepth(x, z) > 0.4 || T.inTown(x, z, 45)) return false;
    return this.inDunes(x, z) || (T.forestDensity(x, z) >= 0.3 && !T.inSwamp(x, z, 20) && Math.hypot(x - FROSTBITE.x, z - FROSTBITE.z) > FROSTBITE.r);
  }
  nearWild() { const p = this.game.player.pos; for (let i = 0; i < 9; i++) { const a = i * 0.7854, d = i < 8 ? 40 : 0; if (this.wild(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d)) return true; } return false; }
  canAppear() {
    const g = this.game; if (!super.canAppear()) return false; if ((g.yeti && g.yeti.state !== 'gone') || (g.wendigo && g.wendigo.state !== 'gone') || (g.rougarou && g.rougarou.state !== 'gone') || (g.bigfoot && g.bigfoot.state !== 'gone')) return false;
    return (g.weather?.night || 0) > 0.2 || Math.random() < 0.5;
  }
  reset() { super.reset(); this.clearDisguise(); this.clearHide(); }
  hide() { super.hide(); this.clearDisguise(); }
  clearDisguise() { if (this.disguise) { this.game.scene.remove(this.disguise); this.disguise = null; } this.disg = false; }
  clearHide() { if (this.hideDrop) { this.game.scene.remove(this.hideDrop); this.hideDrop = null; } }

  // the shape it puts on. Each one is made the first time it is needed, then kept.
  wear(guise) {
    const q = guise.id === 'hank' ? HANK_CFG.model : SPECIES[guise.id]?.q; if (!guise.human && !q) return false;
    let m = this.looks[guise.id];
    if (!m) { m = this.looks[guise.id] = guise.human ? buildHuman(guise.human) : buildQuadruped(q); m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
    if (this.disguise !== m) { this.clearDisguise(); this.disguise = m; this.game.scene.add(m); }
    this.guise = guise; this.disg = true; return true;
  }
  appear(spot) {
    const p = this.game.player; if (!spot && this.game.terrain.inTown(p.pos.x, p.pos.z, 20)) return false; spot ||= this.findSpot(28, 55); if (!spot) return false;
    let r = Math.random() * GUISES.reduce((s, q) => s + q.w, 0), guise = GUISES[0]; for (const q of GUISES) { r -= q.w; if (r <= 0) { guise = q; break; } }
    this.clearDisguise(); if (!this.wear(guise)) return false;
    this.pos.copy(spot); this.yaw = Math.atan2(p.pos.x - spot.x, p.pos.z - spot.z); this.state = 'stalk'; this.timer = rand(60, 120); this.stare = 0; this.seenNow = false; this.lastPrint.copy(this.pos); this.model.visible = false;
    this.callT = rand(10, 22); this.st = { speed: 0 }; this.anim = {}; this.moveT = 0; this.pose3d(0, 0); return true;
  }
  // stand the borrowed shape where it is and move its legs
  pose3d(dt, sp) {
    const m = this.disguise, gu = this.guise; if (!m) return; m.position.copy(this.pos); m.rotation.y = this.yaw; this.anim.speed = sp;
    if (!gu.human) { animateRig(m, this.anim, dt); return; }
    animateHuman(m, this.anim, dt); if (sp < 0.3) m.userData.h.head.rotation.z = Math.max(0, Math.sin(performance.now() / 2600)) ** 6 * 0.45; // now and then its head tips much too far over
  }

  // slides out of the borrowed skin
  reveal(why) {
    const g = this.game, p = g.player, s = this.stats; if (!this.disg) return; const gu = this.guise;
    this.clearHide(); this.hideDrop = hideMesh(gu.fur, gu.id === 'hank', !!gu.human); this.hideDrop.position.copy(this.pos); this.hideDrop.rotation.y = this.yaw + 0.4; g.scene.add(this.hideDrop); this.hideT = 110;
    this.clearDisguise(); this.model.visible = true; this.model.position.copy(this.pos); this.stare = 0; this.seenNow = true; s.seen++; this.mark(this.pos, 'seen');
    g.audio?.animal('roar', this.pos, 1.3); g.audio?.animal('heartbeat', null, 1.0); // no words: you find out by looking
    if (why === 'shot') { this.flee(p.pos); return; }
    if (this.chaseOK()) this.startChase(why === 'stare' ? 'stare' : 'close'); else this.flee(p.pos);
  }

  // the wrong noise from the wrong mouth
  mimic() {
    const g = this.game, gu = this.guise, p = g.player; const kind = (this.disg && gu?.call) || pick(['bark', 'coyote', 'deergrunt']);
    const a = rand(0, 6.28), d = rand(60, 220), at = this.disg ? this.pos : new THREE.Vector3(p.pos.x + Math.sin(a) * d, p.pos.y + 1.5, p.pos.z + Math.cos(a) * d);
    g.audio?.animal(kind, at, 0.9);
  }
  bellow() { if (this.nearWild()) this.mimic(); }

  updateDisguise(dt) {
    const g = this.game, p = g.player, T = g.terrain, v = p.vehicle; this.timer -= dt; this.chaseCool = Math.max(0, this.chaseCool - dt);
    if (p.interior || g.tour?.active || g.vehicles?.testDrive) { this.hide(); this.timer = rand(12, 25); return; }
    if (g.modal) return;
    const toP = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z); const e = p.eye || p.pos, cam = g.camera.getWorldDirection(new THREE.Vector3());
    const head = this.pos.clone(); head.y += this.guise.human ? 1.6 : 1.0; const toY = head.clone().sub(e); const dist = toY.length(); toY.normalize();
    const binos = !!g.hunting?.binos, lookedAt = dist < 260 && cam.dot(toY) > (binos ? 0.995 : 0.92) && this.clearView(e, head);
    // left behind (you drove off): it turns up again behind you, where you are not looking
    this.moveT -= dt; if (toP > 70 && !lookedAt && this.moveT <= 0 && !(v && Math.abs(v.speed || 0) > 8)) { this.moveT = 6; const s = this.findSpot(24, 40); if (s) { this.pos.copy(s); this.st.speed = 0; } return; }
    // follows you: stops a few paces off while you watch, edges closer while you don't
    const keep = lookedAt ? 9 : 6, want = toP > keep ? clamp((toP - keep) * 0.7 + 1, 0, 6.5) : 0; this.st.speed = damp(this.st.speed, want, 4, dt); let sp = this.st.speed < 0.15 ? 0 : this.st.speed;
    this.yaw += wrapAngle(Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.yaw) * Math.min(1, dt * (sp ? 4 : 1.5));
    if (sp) { const nx = this.pos.x + Math.sin(this.yaw) * sp * dt, nz = this.pos.z + Math.cos(this.yaw) * sp * dt; if (T.waterDepth(nx, nz) < 0.6 && !T.inTown(nx, nz, 8)) {
        const ox = this.pos.x, oz = this.pos.z; this.pos.x = nx; this.pos.z = nz; g.physics.resolve(this.pos, 0.35, 1.8);
        if (Math.hypot(this.pos.x - ox, this.pos.z - oz) < sp * dt * 0.5) { this.pos.x += Math.cos(this.yaw) * sp * dt; this.pos.z -= Math.sin(this.yaw) * sp * dt; g.physics.resolve(this.pos, 0.35, 1.8); } // a trunk dead ahead: step round it
      } else sp = 0; }
    this.pos.y = g.physics.groundHeight(this.pos.x, this.pos.z, this.pos.y + 1.2); this.pose3d(dt, sp);
    if (toP < 3.5 && !(v && Math.abs(v.speed || 0) > 6)) { this.reveal('close'); return; } // you walked right up to it
    this.stare = lookedAt ? this.stare + dt : Math.max(0, this.stare - dt * 0.5);
    if (binos && this.stare > 3.5) { this.reveal('stare'); return; }
    if (this.timer <= 0 && lookedAt && toP < 30) { this.reveal('close'); return; } // it has followed long enough, and you caught its eye
    this.callT -= dt; if (this.callT <= 0) { this.callT = rand(28, 60); this.mimic(); }
    if (this.timer <= -45) { this.hide(); this.timer = rand(this.P.away[0], this.P.away[1]); } // you never looked: it loses interest
  }
  // multiplayer: show a friend's Skinwalker, in whatever shape it has borrowed
  ghost(dt, x, y, z, yaw, sp, n) {
    if (!n || !GUISES[n - 1]) { this.hideGhost(); return super.ghost(dt, x, y, z, yaw, sp); }
    if (!this.wear(GUISES[n - 1])) return; this.anim ||= {}; this.pos.set(x, y, z); this.yaw = yaw; this.model.visible = false; this.pose3d(dt, sp);
  }
  hideGhost() { if (this.disg) this.clearDisguise(); }
  get guiseN() { return GUISES.indexOf(this.guise) + 1; }

  update(dt) {
    const g = this.game, p = g.player; if (!g.playing) return;
    if (this.hideDrop) { this.hideT -= dt; if (this.hideT <= 0 || !this.inBasin(p.pos.x, p.pos.z, 80)) this.clearHide(); }
    if (this.disg && this.state !== 'gone') {
      if (!this.inBasin(p.pos.x, p.pos.z, 25)) { this.hide(); this.timer = rand(14, 24); return; }
      this.updateDisguise(dt); return;
    }
    super.update(dt);
  }
  // revealed: always on all fours, until it is close enough to stand up over you
  pose(sp, d) { const near = this.state === 'chase' && d < 7; return near ? null : { quad: 1, crouch: 0 }; }
  startChase(why) { super.startChase(why); this.chaseSp = 4.3; }
  caught() {
    const g = this.game, dunes = this.inDunes(g.player.pos.x, g.player.pos.z); super.caught();
    setTimeout(() => g.ui.subtitle(`Cold hands. Then ${dunes ? 'sand' : 'pine needles'} in your mouth. You come to ${dunes ? 'on the back of a dune' : 'at the foot of a spruce'} with a wide circle of long, thin prints pressed all around you, and a hide folded neatly beside your head. It let you live. This time.`, 8), 1200);
  }
  chaseOver(quiet, how) { super.chaseOver(true, how); if (!quiet) this.game.ui.note('You got away from the Skinwalker.', 'good'); }
  inspect(pr) { const g = this.game; g.ui.subtitle('A long, thin print with too many joints in the toes. Halfway along the trail it stops looking like a foot and starts looking like a hoof.', 6); if (!pr.found) { pr.found = true; this.stats.prints++; this.mark(pr.mesh.position, 'print'); } }
  onShot(origin, dir) {
    if (this.state === 'gone') return; const g = this.game;
    if (this.disg) { const c = this.pos.clone(); c.y += 0.9; const v = c.clone().sub(origin), t = v.dot(dir); const miss = t > 0 ? v.addScaledVector(dir, -t).length() : 99; if (Math.hypot(this.pos.x - origin.x, this.pos.z - origin.z) < 260 || miss < 3) this.reveal(miss < 1.2 ? 'shot' : 'close'); return; }
    const c = this.pos.clone(); c.y += 0.9; const v = c.clone().sub(origin), t = v.dot(dir), miss = t > 0 ? v.addScaledVector(dir, -t).length() : 99, dist = c.distanceTo(origin);
    if (miss < 0.9 && dist < 400) { g.audio?.animal('roar', this.pos, 1.5); this.flee(origin); if (this.state === 'chase') this.chaseOver(true); setTimeout(() => g.ui.subtitle('A hit! It screams in a voice that cycles through a deer, a dog and a woman, then scrambles over the dune and is gone. All that\'s left is a smear of something cold and pale.', 7), 400); this.stats.hair++; }
    else super.onShot(origin, dir);
  }
}
