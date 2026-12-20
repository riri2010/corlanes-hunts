// The Skinwalker of the Hollow Dunes. It wears the hide of whatever animal belongs on the dune you are looking at: a mule deer,
// a coyote, a pronghorn, a wolf and, now and then, Hank, golden and red-collared and very much not Hank. Disguised, it behaves almost
// right: it faces you and does not flee, it glides closer whenever you look away, and it calls in animal voices at the wrong
// moments. Get close, stare through binoculars, or fire a shot and the skin slides off: a pale, hairless thing on all fours with
// long limbs, glowing white eyes and a gaping mouth. From there it uses the Yeti's stalk-and-chase rules.
import * as THREE from 'three';
import { buildHuman } from './npc.js';
import { HANK_CFG } from './npc.js';
import { Yeti } from './yeti.js';
import { buildQuadruped } from './quadruped.js';
import { SPECIES } from './animals.js';
import { rand, pick, wrapAngle } from '../core/utils.js';
import { MONSTERS } from '../data/monsters.js';
import { SPLIT, OX } from '../world/dunes/layout.js';

const PALE = 0xd8d2c6, BONE = 0xece6d8, DARK = 0x080606;

function buildSkinwalker(self) {
  const m = buildHuman({ scale: 1.1, wide: 0.7, belly: 0, skin: PALE, shirt: PALE, pants: PALE, boots: PALE, hair: PALE, beard: PALE });
  const h = m.userData.h;
  const skin = new THREE.MeshStandardMaterial({ color: PALE, roughness: 0.85 }), bone = new THREE.MeshStandardMaterial({ color: BONE, roughness: 0.5 }), dark = new THREE.MeshBasicMaterial({ color: DARK });
  for (const a of h.arms) a.sh.scale.set(0.8, 1.75, 0.8);
  for (const l of h.legs) l.hip.scale.set(0.9, 0.95, 0.9);
  // ribs and a knobbly spine
  for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.4 - i * 0.02, 0.022, 0.05), bone); r.position.set(0, 0.7 - i * 0.1, 0.17); h.torso.add(r); }
  for (let i = 0; i < 7; i++) { const v = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), bone); v.position.set(0, 0.8 - i * 0.1, -0.17); h.torso.add(v); }
  // the head: bald, too big, a mouth that hinges open way past where it should
  h.head.scale.set(1.05, 1.2, 1.05); for (const c of [...h.head.children]) c.visible = false;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), skin); skull.scale.set(0.95, 1.12, 1.0); h.head.add(skull);
  const maw = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.17, 0.05), dark); maw.position.set(0, -0.06, 0.125); h.head.add(maw);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.1), skin); jaw.position.set(0, -0.22, 0.1); jaw.rotation.x = 0.35; h.head.add(jaw);
  const tooth = new THREE.ConeGeometry(0.009, 0.05, 4);
  for (let i = -3; i <= 3; i++) { const u = new THREE.Mesh(tooth, bone); u.position.set(i * 0.02, -0.0, 0.155); u.rotation.x = Math.PI; h.head.add(u); const l = new THREE.Mesh(tooth, bone); l.position.set(i * 0.02, -0.15, 0.15); h.head.add(l); }
  // eyes: flat, white and lit from inside
  self.eyes = new THREE.MeshBasicMaterial({ color: 0xffffff }); self.glows = [];
  for (const sd of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), self.eyes); e.position.set(sd * 0.07, 0.06, 0.12); e.scale.set(1.1, 1.3, 0.6); h.head.add(e);
    const g2 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.3, depthWrite: false })); g2.position.copy(e.position); h.head.add(g2); self.glows.push(g2);
  }
  // long clawed fingers
  for (const a of h.arms) for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.28, 4), skin); f.position.set((k - 1.5) * 0.03, -0.62, 0.04); f.rotation.x = 0.2; a.el.add(f); }
  m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return m;
}

// the hide it wore, left on the sand like a dropped coat
function hideMesh(color, collar) {
  const g = new THREE.Group(); const mat = new THREE.MeshStandardMaterial({ color, roughness: 1 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 1.5), mat); body.position.y = 0.04; g.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.4), mat); head.position.set(0, 0.05, 0.95); g.add(head);
  for (const sx of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.6), mat); leg.position.set(sx * 0.55, 0.04, 0.3 * sx); leg.rotation.y = sx * 0.5; g.add(leg); const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), mat); ear.position.set(sx * 0.1, 0.1, 1.05); g.add(ear); }
  if (collar) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 5, 12), new THREE.MeshStandardMaterial({ color: 0xc8302a, roughness: 0.6 })); c.position.set(0, 0.06, 0.75); c.rotation.x = Math.PI / 2; g.add(c); }
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return g;
}

const GUISES = [
  { id: 'muledeer', w: 24, name: 'mule deer', fur: 0x8a7e70, call: 'deergrunt', lines: ['A mule deer is standing out on the sand, perfectly still, ears forward. It has not flinched once since you saw it.', 'A doe stands on a dune crest. She is staring at you. Deer do not stare like that.'] },
  { id: 'coyote', w: 22, name: 'coyote', fur: 0x9a7a58, call: 'coyote', lines: ['A coyote sits on the next dune, watching you, head tilted a little too far to one side.', 'A coyote has been trotting beside you for a while, always exactly the same distance away.'] },
  { id: 'pronghorn', w: 18, name: 'pronghorn', fur: 0xb8864a, call: 'deergrunt', lines: ['A lone pronghorn stands in the open and does not run. Pronghorn always run.', 'A pronghorn is watching you from the dunes. Its head follows you without the rest of it moving.'] },
  { id: 'wolf', w: 10, name: 'wolf', fur: 0x6e6862, call: 'coyote', lines: ['A grey wolf stands alone on the ridge, head low, looking right at you.'] },
  { id: 'hank', w: 26, name: 'Hank', fur: 0xc8a050, call: 'bark', lines: ['That looks like Hank, out on the dunes. Golden coat, red collar. Hank is back at the ranch.', 'A golden dog stands in the sand, wagging a tail that is a little too slow. Hank doesn\'t wag like that.'] },
];
const MIMIC = {
  deergrunt: ['A deer grunts out in the dunes. It sounds like it is breathing through something wet.', 'Somewhere past the crest a doe bleats, again and again, in exactly the same voice each time.'],
  coyote: ['A coyote yips from the next dune. Three notes. Then the same three notes, in the same order.', 'Coyotes answer each other across the sand, a bit off. Like someone learning how.'],
  bark: ['Hank barks from out in the dunes. That is exactly how he sounds. Hank is not here.', 'Your dog\'s bark, from behind you. Then from in front. Then from both.'],
  human: ['"Hey! Over here!" A voice you almost know calls from the dunes. There is nobody there.', 'Someone is calling your name in a perfectly friendly voice from out on the sand. It is the wrong direction for any road.'],
};

export class Skinwalker extends Yeti {
  constructor(game) {
    super(game); game.scene.remove(this.model); this.model = buildSkinwalker(this); this.model.visible = false; game.scene.add(this.model);
    this.printMat.color.set(0x9a8a70);
    this.lbl = 'Skinwalker'; this.topMul = 1.0; this.stalkSp = 4.2; this.timer = rand(25, 50); this.howlT = rand(30, 70); this.chaseCool = 30;
    this.seenLines = ['The deer\'s skin hangs open like a coat. Underneath, something pale and hairless is crouched on all fours, and it is looking right at you.', 'It is not an animal. It never was. White eyes, a mouth that is far too wide, and arms that reach the ground.', 'It steps out of the hide like a man stepping out of a puddle, and it folds down onto all fours and starts to crawl.'];
    this.disg = false; this.disguise = null; this.guise = null; this.hideDrop = null; this.callT = 0;
  }
  get stats() { const s = this.game.stats; s.skinwalker ||= { seen: 0, prints: 0, caught: 0, escaped: 0, hair: 0, chased: 0, spots: [] }; return s.skinwalker; }
  get P() { return MONSTERS.skinwalker.p; }
  lair() { return null; }
  inBasin(x, z, pad = 0) { return x > SPLIT && Math.abs(x - OX) < 1200 - Math.min(0, pad) && Math.abs(z) < 1200; }
  wild(x, z) { const T = this.game.terrain; if (!this.inBasin(x, z, -30)) return false; if (T.waterDepth(x, z) > 0.4 || T.inTown(x, z, 45)) return false; return true; }
  canAppear() {
    const g = this.game; if (!super.canAppear()) return false; if ((g.yeti && g.yeti.state !== 'gone') || (g.wendigo && g.wendigo.state !== 'gone') || (g.rougarou && g.rougarou.state !== 'gone')) return false;
    return (g.weather?.night || 0) > 0.2 || Math.random() < 0.18;
  }
  reset() { super.reset(); this.clearDisguise(); this.clearHide(); }
  hide() { super.hide(); this.clearDisguise(); }
  clearDisguise() { if (this.disguise) { this.game.scene.remove(this.disguise); this.disguise = null; } this.disg = false; }
  clearHide() { if (this.hideDrop) { this.game.scene.remove(this.hideDrop); this.hideDrop = null; } }

  // the animal it puts on
  appear(spot) {
    const g = this.game, p = g.player; spot ||= this.findSpot(70, 140); if (!spot) return false;
    let r = Math.random() * GUISES.reduce((s, q) => s + q.w, 0), guise = GUISES[0]; for (const q of GUISES) { r -= q.w; if (r <= 0) { guise = q; break; } }
    const cfg = guise.id === 'hank' ? HANK_CFG.model : SPECIES[guise.id]?.q; if (!cfg) return false;
    this.clearDisguise(); this.disguise = buildQuadruped(cfg); this.disguise.traverse((o) => { if (o.isMesh) o.castShadow = true; }); g.scene.add(this.disguise); this.guise = guise; this.disg = true;
    this.pos.copy(spot); this.yaw = Math.atan2(p.pos.x - spot.x, p.pos.z - spot.z); this.state = 'stalk'; this.timer = rand(70, 110); this.stare = 0; this.seenNow = false; this.lastPrint.copy(this.pos); this.model.visible = false;
    this.callT = rand(10, 22); this.revealAt = guise.id === 'hank' ? 16 : 24; this.spotted = false;
    this.disguise.position.copy(this.pos); this.disguise.rotation.y = this.yaw; return true;
  }

  // slides out of the hide
  reveal(why) {
    const g = this.game, p = g.player, s = this.stats; if (!this.disg) return; const gu = this.guise;
    this.clearHide(); this.hideDrop = hideMesh(gu.fur, gu.id === 'hank'); this.hideDrop.position.copy(this.pos); this.hideDrop.rotation.y = this.yaw + 0.4; g.scene.add(this.hideDrop); this.hideT = 110;
    this.clearDisguise(); this.model.visible = true; this.model.position.copy(this.pos); this.stare = 0; this.seenNow = true; s.seen++; this.mark(this.pos, 'seen');
    g.audio?.animal('roar', this.pos, 1.0); g.audio?.animal('heartbeat', null, 0.8);
    g.ui.subtitle(pick(this.seenLines), 6); g.ui.note(gu.id === 'hank' ? `That was not Hank. It was a Skinwalker! (sighting #${s.seen})` : `The ${gu.name} was a Skinwalker! (sighting #${s.seen})`, 'bad');
    if (why === 'shot') { this.flee(p.pos); return; }
    if (this.chaseOK()) this.startChase(why === 'stare' ? 'stare' : 'close'); else this.flee(p.pos);
  }

  mimic() {
    const g = this.game, p = g.player, gu = this.guise; const kind = gu && Math.random() < 0.8 ? gu.call : pick(['human', 'coyote', 'deergrunt']);
    const a = rand(0, 6.28), d = rand(60, 220), at = new THREE.Vector3(p.pos.x + Math.sin(a) * d, p.pos.y + 1.5, p.pos.z + Math.cos(a) * d);
    if (kind !== 'human') g.audio?.animal(kind, this.disg ? this.pos : at, 0.9); else g.audio?.animal('bark', at, 0.6);
    g.ui.subtitle(pick(MIMIC[kind] || MIMIC.human), 5);
  }
  bellow() { this.mimic(); }

  updateDisguise(dt) {
    const g = this.game, p = g.player, T = g.terrain; this.timer -= dt;
    if (!this.canAppear()) { this.hide(); this.timer = rand(30, 60); return; }
    const toP = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z); const e = p.eye || p.pos, cam = g.camera.getWorldDirection(new THREE.Vector3());
    const head = this.pos.clone(); head.y += 1.0; const toY = head.clone().sub(e); const dist = toY.length(); toY.normalize();
    const binos = !!g.hunting?.binos, lookedAt = dist < 260 && cam.dot(toY) > (binos ? 0.995 : 0.92) && this.clearView(e, head);
    // it always faces you: slowly, and never quite the way an animal would
    this.yaw += wrapAngle(Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.yaw) * Math.min(1, dt * 1.5);
    if (lookedAt) {
      if (!this.spotted && toP < 210) { this.spotted = true; g.ui.subtitle(pick(this.guise.lines), 6); }
      this.stare += dt; if (binos && this.stare > 3.5) { g.ui.subtitle('Through the binoculars its eyes are wrong. They are white, and they do not blink.', 4); this.reveal('stare'); return; }
    } else {
      this.stare = Math.max(0, this.stare - dt * 0.5);
      const sp = toP > this.revealAt + 3 ? 1.9 : 0; if (sp) { this.pos.x += Math.sin(this.yaw) * sp * dt; this.pos.z += Math.cos(this.yaw) * sp * dt; this.pos.y = T.heightAt(this.pos.x, this.pos.z); }
    }
    if (toP < this.revealAt) { this.reveal('close'); return; }
    if (p.noise > this.P.noise && toP < this.P.hear && Math.random() < dt * 0.6) { this.reveal('close'); return; }
    this.callT -= dt; if (this.callT <= 0) { this.callT = rand(28, 60); if (!g.modal) this.mimic(); }
    if (this.timer <= 0) { this.hide(); this.timer = rand(this.P.away[0], this.P.away[1]); return; } // loses interest, walks off over the dune
    // glides, not walks: no stepping, a little sway
    const t = performance.now() / 1000; this.disguise.position.set(this.pos.x, this.pos.y + Math.sin(t * 2.1) * 0.012, this.pos.z); this.disguise.rotation.y = this.yaw + Math.sin(t * 0.7) * 0.05; this.disguise.rotation.z = Math.sin(t * 1.3) * 0.015;
  }

  update(dt) {
    const g = this.game, p = g.player; if (!g.playing) return;
    if (this.hideDrop) { this.hideT -= dt; if (this.hideT <= 0 || !this.inBasin(p.pos.x, p.pos.z, 80)) this.clearHide(); }
    if (this.disg && this.state !== 'gone') {
      if (!this.inBasin(p.pos.x, p.pos.z, 25)) { this.hide(); this.timer = rand(14, 24); return; }
      this.updateDisguise(dt); return;
    }
    super.update(dt); if (this.state === 'gone' || this.disg) return;
    // revealed: all fours, jerky and long-limbed
    const h = this.model.userData.h, t = performance.now() / 1000, chase = this.state === 'chase' || this.state === 'run';
    h.torso.rotation.x = (chase ? 1.25 : 1.05) + Math.sin(t * 9) * 0.03; h.head.rotation.x = -0.9 + Math.sin(t * 3.1) * 0.2; h.head.rotation.z = Math.sin(t * 1.7) * 0.35;
    for (const [i, a] of h.arms.entries()) a.sh.rotation.x = -1.0 + (chase ? Math.sin(t * 13 + i * 3.1) * 0.8 : Math.sin(t * 2 + i) * 0.08);
    this.model.position.y -= 0.22;
  }

  ghostPose(sp) { // all fours, jerky and long-limbed
    const h = this.model.userData.h, t = performance.now() / 1000, chase = sp > 5; this.ghostLow = 0.22;
    h.torso.rotation.x = (chase ? 1.25 : 1.05) + Math.sin(t * 9) * 0.03; h.head.rotation.x = -0.9 + Math.sin(t * 3.1) * 0.2; h.head.rotation.z = Math.sin(t * 1.7) * 0.35;
    for (const [i, a] of h.arms.entries()) a.sh.rotation.x = -1.0 + (chase ? Math.sin(t * 13 + i * 3.1) * 0.8 : Math.sin(t * 2 + i) * 0.08);
  }
  startChase(why) {
    const g = this.game; super.startChase(why);
    g.ui.subtitle(why === 'stare' ? 'It lowers itself to the sand and comes at you on all fours, fast, joints clicking like someone cracking knuckles. RUN!' : 'It opens its mouth far wider than a mouth should open and the voice that comes out is YOURS. RUN!', 5); this.chaseSp = 4.3;
  }
  caught() {
    const g = this.game; super.caught();
    setTimeout(() => g.ui.subtitle('Cold hands. Then sand in your mouth. You come to on the back of a dune with a wide circle of long, thin prints pressed all around you, and a hide folded neatly beside your head. It let you live. This time.', 8), 1200);
  }
  onShot(origin, dir) {
    if (this.state === 'gone') return; const g = this.game;
    if (this.disg) { const c = this.pos.clone(); c.y += 0.9; const v = c.clone().sub(origin), t = v.dot(dir); const miss = t > 0 ? v.addScaledVector(dir, -t).length() : 99; if (Math.hypot(this.pos.x - origin.x, this.pos.z - origin.z) < 260 || miss < 3) this.reveal(miss < 1.2 ? 'shot' : 'close'); return; }
    const c = this.pos.clone(); c.y += 0.9; const v = c.clone().sub(origin), t = v.dot(dir), miss = t > 0 ? v.addScaledVector(dir, -t).length() : 99, dist = c.distanceTo(origin);
    if (miss < 0.9 && dist < 400) { g.audio?.animal('roar', this.pos, 1.5); this.flee(origin); if (this.state === 'chase') this.chaseOver(true); setTimeout(() => g.ui.subtitle('A hit! It screams in a voice that cycles through a deer, a dog and a woman, then scrambles over the dune and is gone. All that\'s left is a smear of something cold and pale.', 7), 400); this.stats.hair++; }
    else super.onShot(origin, dir);
  }
}
