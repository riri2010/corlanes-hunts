// The Wendigo of Frostbite Basin. Where the Yeti is raw bulk, the Wendigo is something starved and wrong: twelve feet of grey, skin-wrapped
// bone with a deer skull for a face, antlers like dead branches and two embers for eyes. It haunts the basin after dark (and now and then
// in the middle of a grey afternoon). It uses the Yeti's stalking rules: it only creeps closer while you look away, and it breaks into a
// terrifying run when you stare, or when it gets close. It also calls to you from the trees. Never answer it.
import * as THREE from 'three';
import { buildHuman } from './npc.js';
import { Yeti } from './yeti.js';
import { rand, pick } from '../core/utils.js';
import { MONSTERS } from '../data/monsters.js';

const SKIN = 0x6a6660, BONE = 0xd8d0b8, DARK = 0x0e0c0a;

function buildWendigo(self) {
  const m = buildHuman({ scale: 2.25, wide: 0.72, belly: 0.1, skin: 0x9a948a, shirt: 0x8c867c, pants: 0x6e685e, boots: 0x8c867c, hair: 0x2a2622, beard: 0x2a2622 });
  const h = m.userData.h;
  const skin = new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 1 }), bone = new THREE.MeshStandardMaterial({ color: BONE, roughness: 0.55 }), dark = new THREE.MeshStandardMaterial({ color: DARK, roughness: 1 });
  const fur = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 1 });
  // long, thin limbs
  for (const a of h.arms) { a.sh.scale.set(0.8, 1.95, 0.8); }
  for (const l of h.legs) { l.hip.scale.set(0.85, 1.25, 0.85); }
  // ribs and spine showing through a sunken chest
  for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.46 - i * 0.02, 0.025, 0.05), bone); r.position.set(0, 0.7 - i * 0.1, 0.17); r.rotation.z = (i % 2 ? 1 : -1) * 0.04; h.torso.add(r); }
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.05), bone); spine.position.set(0, 0.45, -0.17); h.torso.add(spine);
  // tattered fur on the shoulders and hips
  const tuft = new THREE.ConeGeometry(0.05, 0.34, 5);
  for (let i = 0; i < 22; i++) { const a = Math.random() * 6.28, t = new THREE.Mesh(tuft, fur); t.position.set(Math.sin(a) * 0.3, 0.7 + Math.random() * 0.15 - (i % 4) * 0.45 * Math.random(), Math.cos(a) * 0.2); t.rotation.set(Math.PI - 0.3 + Math.random() * 0.5, 0, (Math.random() - 0.5) * 0.7); t.scale.set(1.2, 1.3 + Math.random(), 1.2); h.torso.add(t); }
  // the deer skull: long bone muzzle, hollow black sockets, a wide jaw hanging open full of teeth
  h.head.scale.set(0.9, 1.15, 1.0); h.neck.position.y += 0.06; for (const c of [...h.head.children]) c.visible = false; // swap the human face for a bare skull
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 9), bone); skull.position.set(0, 0.02, 0.0); skull.scale.set(1, 1.05, 1.1); h.head.add(skull);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.3), bone); snout.position.set(0, -0.05, 0.2); snout.rotation.x = 0.12; h.head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), dark); nose.position.set(0, -0.055, 0.36); h.head.add(nose);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.035, 0.27), bone); jaw.position.set(0, -0.15, 0.17); jaw.rotation.x = 0.28; h.head.add(jaw);
  const maw = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 0.22), new THREE.MeshBasicMaterial({ color: 0x050202 })); maw.position.set(0, -0.098, 0.2); h.head.add(maw);
  const toothG = new THREE.ConeGeometry(0.008, 0.06, 4);
  for (let i = 0; i < 8; i++) { const z = 0.1 + i * 0.03; for (const sd of [-1, 1]) { const u = new THREE.Mesh(toothG, bone); u.position.set(sd * 0.036, -0.1, z); u.rotation.x = Math.PI; h.head.add(u); const l = new THREE.Mesh(toothG, bone); l.position.set(sd * 0.032, -0.137, z + 0.02); h.head.add(l); } }
  for (const sd of [-1, 1]) { const sock = new THREE.Mesh(new THREE.SphereGeometry(0.043, 8, 6), dark); sock.position.set(sd * 0.075, 0.045, 0.11); sock.scale.set(1, 1.2, 0.8); h.head.add(sock); }
  // antlers: two main beams with tines, wider than the shoulders
  const beam = (sd, x, y, z, len, rx, rz, th = 0.022) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(th * 0.55, th, len, 5), bone); c.position.set(sd * x, y, z); c.rotation.set(rx, 0, sd * rz); h.head.add(c); return c; };
  for (const sd of [-1, 1]) {
    beam(sd, 0.11, 0.28, -0.02, 0.5, -0.25, 0.45, 0.03);
    beam(sd, 0.26, 0.5, -0.06, 0.36, -0.5, 0.15, 0.024);
    beam(sd, 0.33, 0.67, -0.12, 0.3, -0.7, -0.35, 0.02);
    beam(sd, 0.2, 0.42, 0.06, 0.26, 0.25, 0.9, 0.016);
    beam(sd, 0.3, 0.6, 0.06, 0.24, 0.35, 0.25, 0.014);
    beam(sd, 0.38, 0.4, -0.04, 0.28, -0.2, 1.2, 0.014);
  }
  // long, hooked claws on spindly fingers
  for (const a of h.arms) for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.3, 4), skin); f.position.set((k - 1.5) * 0.03, -0.62, 0.04); f.rotation.x = 0.25; a.el.add(f); const c = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.12, 4), bone); c.position.set((k - 1.5) * 0.03, -0.8, 0.09); c.rotation.x = Math.PI + 0.55; a.el.add(c); }
  // cold ember eyes
  self.eyes = new THREE.MeshBasicMaterial({ color: 0xff3010 }); self.glows = [];
  for (const sd of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), self.eyes); e.position.set(sd * 0.075, 0.045, 0.13); h.head.add(e);
    const g2 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a08, transparent: true, opacity: 0.3, depthWrite: false })); g2.position.copy(e.position); h.head.add(g2); self.glows.push(g2);
  }
  m.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return m;
}

const CALLS = ['"Come out... it\'s cold... come out..." A voice you almost recognize is calling from the trees.', 'Somebody is whispering your name from the whiteout, over and over, a little closer each time.', 'A woman\'s voice, thin and sweet, calls "help me" from far out on the ice. There is nobody out there.', 'A long, rising shriek that starts as a human scream and ends as something else.'];

export class Wendigo extends Yeti {
  constructor(game) {
    super(game); game.scene.remove(this.model); this.model = buildWendigo(this); this.model.visible = false; game.scene.add(this.model);
    this.lbl = 'Wendigo'; this.seenLines = ['Something is standing out on the ice. It is too tall. It is too thin. It has antlers, and it is not an animal.', 'A pale, skeletal shape stands very still at the edge of the trees. The antlers are the last thing you notice. Then the eyes.', 'You see it only because it moves: a long grey arm, unfolding. It is twice as tall as a man and it is looking at you.'];
    this.timer = rand(25, 50); this.howlT = rand(35, 70); this.chaseCool = 30; this.stalkSp = 4.4;
  }
  get P() { return MONSTERS.wendigo.p; }
  get stats() { const s = this.game.stats; s.wendigo ||= { seen: 0, prints: 0, caught: 0, escaped: 0, hair: 0, chased: 0, spots: [] }; return s.wendigo; }
  canAppear() { const g = this.game; if (!super.canAppear()) return false; if (g.yeti && g.yeti.state !== 'gone') return false; return (g.weather?.night || 0) > 0.25 || Math.random() < 0.12; }
  appear(spot) { return super.appear(spot || this.findSpot(48, 90)); } // it shows up uncomfortably close
  update(dt) { // inhuman twitching, a rising heartbeat as it closes in, and the voice from the trees
    super.update(dt); if (this.state === 'gone') return;
    const g = this.game, p = g.player, h = this.model.userData.h, t = performance.now() / 1000, d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    this.twT = (this.twT ?? 0) - dt; if (this.twT <= 0) { this.twT = rand(0.2, 1.1); this.tw = { x: rand(-0.35, 0.45), y: rand(-0.7, 0.7), z: rand(-0.6, 0.6) }; }
    if (this.tw) { h.head.rotation.x = this.tw.x; h.head.rotation.y = this.tw.y; h.head.rotation.z = this.tw.z; }
    h.torso.rotation.x += Math.sin(t * 11) * 0.03; for (const [i, a] of h.arms.entries()) a.el.rotation.x += Math.sin(t * 7 + i * 2) * 0.12;
    this.model.scale.y = 1 + Math.max(0, Math.sin(t * 1.3)) * 0.06; // slow, wrong-looking stretch
    if (this.state === 'stalk' && d < 80) { this.dreadT = (this.dreadT ?? 0) - dt; if (this.dreadT <= 0) { const k = 1 - d / 80; this.dreadT = 0.9 - k * 0.5; g.audio?.animal('heartbeat', null, 0.3 + k * 0.7); if (d < 30) { const hh = document.getElementById('hurt'); if (hh) { hh.style.opacity = 0.1 + k * 0.15; setTimeout(() => (hh.style.opacity = 0), 160); } } } }
    this.whisperT = (this.whisperT ?? rand(8, 14)) - dt; if (this.whisperT <= 0) { this.whisperT = rand(14, 26); if (!g.modal) { g.ui.subtitle(pick(CALLS), 5); g.audio?.animal('bigfoot', this.pos, 0.45); } }
  }
  bellow() { const g = this.game, p = g.player, a = rand(0, Math.PI * 2), d = rand(80, 200); g.audio?.animal('bigfoot', new THREE.Vector3(p.pos.x + Math.sin(a) * d, p.pos.y + 6, p.pos.z + Math.cos(a) * d), 0.8); setTimeout(() => g.ui.subtitle(pick(CALLS), 6), 600); }
  inspect(pr) {
    const g = this.game, s = this.stats;
    g.ui.subtitle(pick(['A long, narrow print, barefoot, with toes that are far too long. It sank barely a centimetre into the snow. Whatever made it is enormously tall and weighs almost nothing.', 'Tall, thin prints, so far apart a person would have to leap. They come from the trees and stop next to your own boot prints.', 'The prints circle your campsite twice, then walk straight up to the window.']), 6);
    if (!pr.found) { pr.found = true; s.prints++; if (s.prints === 1) g.ui.note('Wendigo tracks. Do not follow them.', 'bad'); this.mark(pr.mesh.position, 'print'); }
  }
  startChase(why) {
    const g = this.game; super.startChase(why);
    g.ui.subtitle(why === 'stare' ? 'You looked too long. It folds onto all fours and comes across the snow like a spider. RUN!' : 'The thing in the whiteout throws its antlered head back and SCREAMS, then comes straight for you on all fours. RUN!', 5);
    this.chaseSp = 4.5;
  }
  caught() {
    const g = this.game; super.caught();
    setTimeout(() => g.ui.subtitle('The world goes grey and cold. You wake in the snow with ice in your hair, a long way from where you fell. Antler-shaped scratches circle the hollow where you lay. It let you live. This time.', 8), 1200);
  }
  onShot(origin, dir) {
    if (this.state === 'gone') return; const g = this.game; const c = this.pos.clone(); c.y += 2.2; const v = c.clone().sub(origin); const t = v.dot(dir);
    const miss = t > 0 ? v.addScaledVector(dir, -t).length() : 99; const dist = c.distanceTo(origin);
    if (miss < 0.9 && dist < 400) { g.audio?.animal('roar', this.pos, 1.5); this.flee(origin); if (this.state === 'chase') this.chaseOver(true); setTimeout(() => g.ui.subtitle('A hit! It shrieks like a hundred rusted hinges and vanishes into the snow. All you find is a splintered tine of antler, cold as a stone.', 7), 400); this.stats.hair++; }
    else super.onShot(origin, dir);
  }
}
