// The Rougarou of the bogs. The swamp folk's loup-garou: a man-sized thing with a wolf's head, matted grey-brown fur crusted
// with mud and moss, amber eyes and a smell like rotten eggs. It haunts the bogs and muskegs (mostly after dark, or in fog),
// and it uses the Yeti's stalking rules: it only creeps closer while you look away, and breaks into a run if you stare or let
// it get close. Unlike the snow monsters it wades through knee-deep water without slowing much. Outrun it, get inside a
// building, jump on a truck or boat, or shoot to scare it off. If it catches you it mauls you and drags you into the muck:
// it leaves you alive, and wet. Wolf-pad prints in the mud, howls, and every sighting are saved.
import * as THREE from 'three';
import { buildHuman } from './npc.js';
import { Yeti } from './yeti.js';
import { rand, pick, clamp } from '../core/utils.js';
import { SWAMPS } from '../world/layout.js';
import { MONSTERS } from '../data/monsters.js';

const FUR = 0x4d4236, MUD = 0x2c261c, MOSS = 0x5a6a34, BONE = 0xe4dcc4;

function pawTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = 'rgba(30,24,14,0.78)';
  x.beginPath(); x.ellipse(32, 86, 17, 20, 0, 0, Math.PI * 2); x.fill(); // main pad
  [[15, 52, 7, 10], [27, 40, 7, 10], [39, 40, 7, 10], [51, 52, 7, 10]].forEach(([tx, ty, rx, ry]) => { x.beginPath(); x.ellipse(tx, ty, rx, ry, 0, 0, Math.PI * 2); x.fill(); }); // toes
  x.fillStyle = 'rgba(14,10,6,0.85)'; [[15, 38], [27, 26], [39, 26], [51, 38]].forEach(([tx, ty]) => { x.beginPath(); x.moveTo(tx - 2.5, ty + 5); x.lineTo(tx, ty - 7); x.lineTo(tx + 2.5, ty + 5); x.fill(); }); // claws
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function buildRougarou(self) {
  const m = buildHuman({ scale: 1.32, wide: 1.25, belly: 0.9, skin: FUR, shirt: 0x4a5040, pants: 0x3a3226, boots: MUD, hair: FUR });
  const h = m.userData.h;
  const fur = new THREE.MeshStandardMaterial({ color: FUR, roughness: 1 }), furD = new THREE.MeshStandardMaterial({ color: 0x2f2820, roughness: 1 }), bone = new THREE.MeshStandardMaterial({ color: BONE, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0c0806, roughness: 1 }), moss = new THREE.MeshStandardMaterial({ color: MOSS, roughness: 1 }), mud = new THREE.MeshStandardMaterial({ color: MUD, roughness: 1 });
  // long, wiry, hunched arms and digitigrade-looking legs
  for (const a of h.arms) a.sh.scale.set(1.25, 1.5, 1.25);
  for (const l of h.legs) l.hip.scale.set(1.1, 1.08, 1.1);
  // shaggy fur over the whole body, hanging moss, mud streaks
  const tuft = new THREE.ConeGeometry(0.05, 0.3, 5);
  for (let i = 0; i < 40; i++) { const a = Math.random() * Math.PI * 2, t = new THREE.Mesh(tuft, i % 3 ? fur : furD); t.position.set(Math.sin(a) * (0.26 + Math.random() * 0.08), 0.05 + Math.random() * 0.62, Math.cos(a) * (0.17 + Math.random() * 0.06)); t.rotation.set(Math.PI - 0.15 + Math.random() * 0.4, 0, (Math.random() - 0.5) * 0.7); t.scale.set(1.2, 1.2 + Math.random() * 1.2, 1.2); h.torso.add(t); }
  for (const a of h.arms) for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(tuft, furD); t.position.set(Math.cos(i * 1.6) * 0.05, -0.1 - i * 0.06, Math.sin(i * 1.6) * 0.05); t.rotation.set(Math.PI + 0.3 * Math.sin(i * 2), 0, 0.3 * Math.cos(i)); t.scale.set(1.1, 1.3, 1.1); a.el.add(t); }
  for (let i = 0; i < 14; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.016, 0.35 + Math.random() * 0.4, 4), moss); s.position.set((Math.random() - 0.5) * 0.7, 0.45 + Math.random() * 0.3, 0.14 + Math.random() * 0.05); s.rotation.x = Math.PI * (Math.random() < 0.5 ? 0 : 1) + 0.1; h.torso.add(s); } // Spanish moss strands
  for (let i = 0; i < 8; i++) { const mm = new THREE.Mesh(new THREE.SphereGeometry(0.06 + Math.random() * 0.05, 6, 5), mud); mm.position.set((Math.random() - 0.5) * 0.5, 0.1 + Math.random() * 0.55, 0.17); mm.scale.set(1.4, 0.5, 0.5); h.torso.add(mm); }
  // wolf head: swap the human face for a long snout, pointed ears, a ragged mane, glowing amber eyes
  for (const c of [...h.head.children]) c.visible = false; h.head.scale.set(1.15, 1.1, 1.2); h.neck.position.y += 0.02;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), fur); skull.scale.set(1, 0.95, 1.15); h.head.add(skull);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.075, 0.28, 8), fur); snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.03, 0.2); h.head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), dark); nose.position.set(0, -0.015, 0.345); h.head.add(nose);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.24), furD); jaw.position.set(0, -0.105, 0.17); jaw.rotation.x = 0.18; h.head.add(jaw);
  const maw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.22), new THREE.MeshBasicMaterial({ color: 0x3a0a0a })); maw.position.set(0, -0.075, 0.2); h.head.add(maw);
  const toothG = new THREE.ConeGeometry(0.009, 0.06, 4);
  for (let i = 0; i < 6; i++) { const z = 0.1 + i * 0.04; for (const sd of [-1, 1]) { const u = new THREE.Mesh(toothG, bone); u.position.set(sd * 0.03, -0.08, z); u.rotation.x = Math.PI; if (i === 4) u.scale.set(1.4, 1.8, 1.4); h.head.add(u); const l = new THREE.Mesh(toothG, bone); l.position.set(sd * 0.026, -0.1, z + 0.02); h.head.add(l); } }
  for (const sd of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 5), furD); ear.position.set(sd * 0.085, 0.14, -0.03); ear.rotation.z = -sd * 0.25; ear.rotation.x = -0.15; h.head.add(ear); const brow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.05), furD); brow.position.set(sd * 0.055, 0.075, 0.1); brow.rotation.z = -sd * 0.45; h.head.add(brow); }
  for (let i = 0; i < 9; i++) { const a = (i / 9 - 0.5) * 2.4, t = new THREE.Mesh(tuft, furD); t.position.set(Math.sin(a) * 0.12, -0.02 - Math.abs(a) * 0.03, -0.05 + Math.cos(a) * -0.02); t.rotation.set(Math.PI * 0.5 + 0.4, 0, a * 0.5); t.scale.set(1.1, 0.9, 1.1); h.head.add(t); } // ruff
  // hooked claws on long fingers
  for (const a of h.arms) for (let k = 0; k < 4; k++) { const cl = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.17, 5), bone); cl.position.set((k - 1.5) * 0.032, -0.56, 0.035); cl.rotation.x = Math.PI + 0.4; a.el.add(cl); }
  // glowing amber eyes
  self.eyes = new THREE.MeshBasicMaterial({ color: 0xffb020 }); self.glows = [];
  for (const sd of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), self.eyes); e.position.set(sd * 0.055, 0.04, 0.12); h.head.add(e);
    const g2 = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff8a10, transparent: true, opacity: 0.3, depthWrite: false })); g2.position.copy(e.position); h.head.add(g2); self.glows.push(g2);
  }
  m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return m;
}

const HOWLS = ['A howl rolls across the bog from the {d}. It starts like a wolf and ends like a man trying to say a word.', 'Something long and mournful calls from the {d}, out in the reeds. Every frog in the bog goes silent.', 'From the {d}: a wet, coughing bark, then a howl that cracks in the middle like a human voice. Then splashing. Coming this way.', 'A wolf howls to the {d}. Then something answers it in the same voice, from much, much closer.'];
const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const dirName = (dx, dz) => DIRS[((Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) % 8) + 8) % 8];

export class Rougarou extends Yeti {
  constructor(game) {
    super(game); game.scene.remove(this.model); this.model = buildRougarou(this); this.model.visible = false; game.scene.add(this.model);
    this.printMat = new THREE.MeshBasicMaterial({ map: pawTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.printGeo = new THREE.PlaneGeometry(0.28, 0.5); this.printGeo.rotateX(-Math.PI / 2);
    this.lbl = 'Rougarou'; this.topMul = 1.12; this.stalkSp = 3.9; this.timer = rand(20, 40); this.howlT = rand(30, 70); this.chaseCool = 30;
    this.seenLines = ['Something is standing in the reeds. It is shaped like a man, but the head is a wolf\'s, and it is looking straight at you.', 'A grey shape at the edge of the fog... a man\'s shoulders, a wolf\'s head, amber eyes. Mud runs off it like rain.', 'That is not a dog. It is standing on two legs, knee-deep in black water, sniffing the air. Rougarou, the old folks call it. Loup-garou.'];
  }
  get stats() { const s = this.game.stats; s.rougarou ||= { seen: 0, prints: 0, caught: 0, escaped: 0, hair: 0, chased: 0, spots: [] }; return s.rougarou; }
  lair() { return null; }
  get P() { return MONSTERS.rougarou.p; }
  inBasin(x, z, pad = 0) { return SWAMPS.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + pad); }
  wild(x, z) { const T = this.game.terrain; if (!this.inBasin(x, z, -14)) return false; return T.waterDepth(x, z) < 0.9; }
  canAppear() {
    const g = this.game; if (!super.canAppear()) return false; if ((g.yeti && g.yeti.state !== 'gone') || (g.wendigo && g.wendigo.state !== 'gone')) return false;
    const fog = g.weather?.fog ?? 0; return (g.weather?.night || 0) > 0.2 || fog > 0.4 || Math.random() < 0.15;
  }
  appear(spot) { return super.appear(spot || this.findSpot(55, 100)); }
  update(dt) {
    super.update(dt); if (this.state === 'gone') return;
    const g = this.game, p = g.player, h = this.model.userData.h, t = performance.now() / 1000, d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    if (this.state === 'stalk' && d < 17 && d > 6 && this.stare < 0.3 && !g.modal) { this.sniffT = (this.sniffT || 0) + dt; if (this.sniffT > 6.5) { this.sniffT = 0; this.stats.sniffed = (this.stats.sniffed || 0) + 1; g.ui.subtitle('It creeps close enough that you can hear it breathe, sniffs the air around you, huffs like it is satisfied, and slinks back into the reeds. It was only curious. This time.', 8); g.ui.note('The Rougarou lost interest. Standing still and not staring worked.', 'good'); this.state = 'run'; this.timer = 10; this.walkDir = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z) + rand(-0.5, 0.5); } } else this.sniffT = Math.max(0, (this.sniffT || 0) - dt);
    h.torso.rotation.x += 0.18 + Math.sin(t * 2.2) * 0.03; h.head.rotation.x = 0.2 + Math.sin(t * 3.1) * 0.08; // hunched, sniffing the air
    const wading = g.terrain.waterDepth(this.pos.x, this.pos.z) > 0.25; this.model.position.y = this.pos.y - (wading ? 0.35 : 0);
    if (this.state === 'stalk' && d < 70) { this.dreadT = (this.dreadT ?? 0) - dt; if (this.dreadT <= 0) { const k = 1 - d / 70; this.dreadT = 1 - k * 0.5; g.audio?.animal('heartbeat', null, 0.25 + k * 0.6); } }
    this.growlT = (this.growlT ?? rand(10, 18)) - dt; if (this.growlT <= 0) { this.growlT = rand(14, 28); if (!g.modal && d < 90) g.audio?.animal('growl', this.pos, 0.7); }
  }
  bellow() {
    const g = this.game, p = g.player, a = rand(0, Math.PI * 2), d = rand(120, 260), at = new THREE.Vector3(p.pos.x + Math.sin(a) * d, p.pos.y + 4, p.pos.z + Math.cos(a) * d);
    g.audio?.animal('wolf', at, 1.1); const dir = dirName(at.x - p.pos.x, at.z - p.pos.z); setTimeout(() => g.ui.subtitle(pick(HOWLS).replace('{d}', dir), 6), 700);
  }
  inspect(pr) {
    const g = this.game, s = this.stats;
    g.ui.subtitle(pick(['A wolf\'s paw, but the size of a dinner plate, pressed deep into the mud. Four toes, four long claws. And the stride between prints is a man\'s... on two legs.', 'The prints come out of the water, cross the hummock, and go back in. The mud in them is still running. It smells like rotten eggs.', 'Wolf prints that walk upright, one in front of the other, like a man in a hurry. Then a long scrape of claws on a cypress knee. The bark is still wet.']), 6);
    if (!pr.found) { pr.found = true; s.prints++; if (s.prints === 1) g.ui.note('Rougarou tracks. Locals say don\'t go in the bog at night.', 'bad'); this.mark(pr.mesh.position, 'print'); }
  }
  startChase(why) {
    const g = this.game; super.startChase(why);
    g.ui.subtitle(why === 'stare' ? 'You stared too long. It drops onto all fours and comes through the water like a thrown spear, spraying mud. RUN!' : 'It tips back its wolf head and HOWLS, a long human-sounding howl, then charges through the reeds. RUN!', 5);
    g.ui.note('The Rougarou is chasing you! Run, get inside a building, jump on a truck or boat, or shoot to scare it off.', 'bad');
    this.chaseSp = 3.6;
  }
  chaseOver(quiet, how) {
    const g = this.game, p = g.player; if (this.state === 'chase') this.flee(p.vehicle ? p.vehicle.pos : p.pos);
    this.stats.escaped++; if (quiet) return;
    const msg = { lost: 'The splashing fades behind you. You lost it in the reeds... for now.', tired: 'It skids to a stop in the shallows, howls once at the sky and wades back into the black water.', drove: 'You open the throttle. In the mirror, a grey shape stands knee-deep in the bog and watches you go.', inside: 'Heavy panting circles the walls. Claws drag slowly down the boards... then nothing but frogs.' }[how];
    if (how === 'inside') g.audio?.animal('knock', this.pos, 1); else if (how === 'tired') g.audio?.animal('wolf', this.pos, 0.9);
    if (msg) setTimeout(() => g.ui.subtitle(msg, 5), 300); g.ui.note(`You escaped the ${this.lbl}! (Escapes: ${this.stats.escaped})`, 'good');
  }
  caught() {
    const g = this.game, p = g.player, s = this.stats; s.caught++; g.audio?.animal('roar', this.pos, 1.4); g.audio?.animal('wolf', this.pos, 1.2);
    const dmg = { easy: 14, normal: 24, realistic: 34 }[g.settings?.difficulty || 'easy'] || 14; const amt = Math.min(dmg, p.health - 10); if (amt > 0) g.survival?.damage(amt, 'rougarou');
    const dragDir = this.yaw; this.hide(); this.timer = rand(90, 150); this.chaseCool = rand(120, 200); g.ui.fade(1);
    setTimeout(() => {
      if (p.vehicle) g.vehicles.exit(true);
      const T = g.terrain; let x = p.pos.x + Math.sin(dragDir) * 8, z = p.pos.z + Math.cos(dragDir) * 8; if (T.waterDepth(x, z) > 1.2) { x = p.pos.x; z = p.pos.z; }
      p.teleport(x, z, dragDir + Math.PI); p.pitch = -0.3; p.stamina = 0; p.wet = Math.max(p.wet || 0, 1);
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; this.addPrint(x + Math.sin(a) * 2.2, z + Math.cos(a) * 2.2, a + Math.PI / 2, i % 2 ? 1 : -1); }
      this.mark(new THREE.Vector3(x, 0, z), 'seen'); g.advanceTime?.(0.25); g.ui.fade(0);
      g.ui.subtitle('Teeth, claws, then cold black water in your mouth. You come to in the muck, soaked and shaking, with huge wolf prints circling the hollow where you lay. It let you live. Folks say it only ever does that once.', 8);
      g.ui.note(`The ${this.lbl} caught you! (${s.caught} time${s.caught > 1 ? 's' : ''}) Dry off and warm up.`, 'bad');
    }, 800);
  }
  onShot(origin, dir) {
    if (this.state === 'gone') return; const g = this.game; const c = this.pos.clone(); c.y += 1.6; const v = c.clone().sub(origin); const t = v.dot(dir);
    const miss = t > 0 ? v.addScaledVector(dir, -t).length() : 99; const dist = c.distanceTo(origin); const chasing = this.state === 'chase';
    if (miss < 0.85 && dist < 400) {
      g.audio?.animal('roar', this.pos, 1.3); g.audio?.animal('wolf', this.pos, 1.0); this.flee(origin); if (chasing) this.chaseOver(true);
      setTimeout(() => g.ui.subtitle('A hit! It yelps like a kicked dog, rises up on two legs and howls like a man, then crashes off through the reeds. All you find is a tuft of coarse grey fur and a smell like rotten eggs.', 7), 400); this.stats.hair++;
    } else if (chasing) { if (miss < 5 || Math.random() < 0.35) { this.flee(origin); this.chaseOver(true); setTimeout(() => g.ui.subtitle('The shot cracks past its snout. It yelps, spins in the water, and splashes off into the reeds.', 5), 300); } }
    else if (dist < 450) this.flee(origin);
  }
  flee(from) { if (this.state === 'gone') return; this.state = 'run'; this.timer = 14; this.walkDir = Math.atan2(this.pos.x - from.x, this.pos.z - from.z) + rand(-0.4, 0.4); }
}
