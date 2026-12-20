// Bigfoot. The legend of the northern timber. Rare, mostly shy, and impossible to catch.
// Every so often he shows himself at the edge of the trees, watches you for a while, then walks off and is gone.
// And sometimes he doesn't walk off: he roars and CHARGES. Outrun him, jump in a vehicle, get inside, or shoot to
// scare him off. If he catches you he throws you into the brush and you wake up sore (it never kills you).
// He leaves huge bare footprints you can find and inspect, and some nights you'll hear him howl or knock on trees.
// Sightings and finds are saved and marked on your map.
import * as THREE from 'three';
import { buildHuman, animateHuman } from './npc.js';
import { rand, pick, damp, clamp, wrapAngle } from '../core/utils.js';
import { POIS } from '../world/layout.js';

const FUR = 0x3a2a1f, FACE = 0x241912;
const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const dirName = (dx, dz) => DIRS[((Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) % 8) + 8) % 8];

function footTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = 'rgba(30,22,14,0.75)';
  x.beginPath(); x.ellipse(32, 78, 19, 40, 0, 0, Math.PI * 2); x.fill(); // sole
  x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.ellipse(50, 74, 7, 18, 0, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'source-over'; // arch
  [[16, 26, 7], [27, 20, 6.5], [37, 19, 6], [46, 22, 5.5], [53, 28, 5]].forEach(([tx, ty, r]) => { x.beginPath(); x.arc(tx, ty, r, 0, Math.PI * 2); x.fill(); }); // five toes
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function furTexture() { // long dark streaky hair
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#3a2a1f'; x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 900; i++) { const px = Math.random() * 128, py = Math.random() * 256, l = 10 + Math.random() * 30, s = Math.random(); x.strokeStyle = s < 0.45 ? 'rgba(20,13,9,.55)' : s < 0.8 ? 'rgba(92,66,45,.45)' : 'rgba(130,98,70,.35)'; x.lineWidth = 1 + Math.random() * 1.5; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + (Math.random() - 0.5) * 6, py + l / 2, px + (Math.random() - 0.5) * 8, py + l); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
}

export class Bigfoot {
  constructor(game) {
    this.game = game; this.pos = new THREE.Vector3(); this.yaw = 0; this.st = {}; this.state = 'gone';
    this.timer = rand(120, 240); this.howlT = rand(50, 120); this.trailT = rand(150, 300); this.prints = []; this.chaseCool = 180;
    const m = buildHuman({ scale: 1.72, wide: 1.5, belly: 1.35, skin: FACE, shirt: FUR, pants: FUR, boots: FACE, hair: FUR, beard: FUR });
    const h = m.userData.h, fur = new THREE.MeshStandardMaterial({ color: 0xffffff, map: furTexture(), roughness: 1 });
    // ape-like build: long thick arms, massive chest and hunched shoulders, heavy legs, brow and crest
    for (const a of h.arms) { a.sh.scale.set(2.0, 1.75, 2.0); a.sh.position.x *= 1.12; }
    for (const l of h.legs) { l.hip.scale.set(2.0, 0.95, 1.9); l.hip.position.x *= 1.25; }
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), fur); hump.position.set(0, 0.8, -0.06); hump.scale.set(1.55, 0.8, 1.05); h.torso.add(hump);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), fur); chest.position.set(0, 0.56, 0.02); chest.scale.set(1.35, 1.2, 0.95); h.torso.add(chest);
    const gut = new THREE.Mesh(new THREE.SphereGeometry(0.33, 14, 10), fur); gut.position.set(0, 0.16, 0.02); gut.scale.set(1.15, 1.05, 0.95); h.torso.add(gut);
    // shaggy tufts hanging off the forearms and around the hips
    const tuftG = new THREE.ConeGeometry(0.05, 0.22, 5);
    for (const a of h.arms) for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(tuftG, fur); t.position.set(Math.cos(i * 1.6) * 0.05, -0.12 - i * 0.05, Math.sin(i * 1.6) * 0.05); t.rotation.set(Math.PI + 0.3 * Math.sin(i * 2), 0, 0.3 * Math.cos(i)); a.el.add(t); }
    for (let i = 0; i < 12; i++) { const ang = i / 12 * Math.PI * 2; const t = new THREE.Mesh(tuftG, fur); t.scale.set(1.6, 1.3, 1.6); t.position.set(Math.sin(ang) * 0.4, -0.02, Math.cos(ang) * 0.3); t.rotation.set(Math.PI - Math.cos(ang) * 0.25, 0, Math.sin(ang) * 0.25); h.torso.add(t); }
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.05, 0.08), new THREE.MeshStandardMaterial({ color: FACE, roughness: 1 })); brow.position.set(0, 0.06, 0.14); h.head.add(brow);
    const crest = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), fur); crest.position.set(0, 0.16, -0.03); crest.scale.set(0.7, 1.2, 1.3); h.head.add(crest);
    h.head.scale.set(1.05, 1, 1.05); h.neck.position.y -= 0.12; // head sunk into the shoulders
    // eyeshine: you only notice it at night
    this.eyes = new THREE.MeshBasicMaterial({ color: 0xff5a1e, transparent: true, opacity: 0 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0c0806, roughness: 1 }), bone = new THREE.MeshStandardMaterial({ color: 0xd8d0b8, roughness: 0.6 });
    for (const sd of [-1, 1]) {
      const sock = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), dark); sock.position.set(sd * 0.062, 0.03, 0.152); sock.scale.set(1.15, 0.8, 0.8); h.head.add(sock); // deep-set eye sockets under the brow
    }
    // heavy muzzle, flared nostrils, a wide dark mouth full of yellowed teeth, and a thick jaw
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), dark); muzzle.position.set(0, -0.045, 0.125); muzzle.scale.set(1.25, 0.85, 0.95); h.head.add(muzzle);
    for (const sd of [-1, 1]) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.014, 5, 4), new THREE.MeshBasicMaterial({ color: 0x000000 })); n.position.set(sd * 0.025, -0.032, 0.185); h.head.add(n); }
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.05), new THREE.MeshBasicMaterial({ color: 0x120404 })); mouth.position.set(0, -0.088, 0.14); h.head.add(mouth);
    const fangG = new THREE.ConeGeometry(0.008, 0.045, 5);
    for (let i = 0; i < 8; i++) { const x = -0.06 + i * 0.017, big = i === 1 || i === 6; const up = new THREE.Mesh(fangG, bone); up.position.set(x, -0.082, 0.17); up.rotation.x = Math.PI; if (big) up.scale.set(1.3, 1.5, 1.3); h.head.add(up); const lo = new THREE.Mesh(fangG, bone); lo.position.set(x + 0.008, -0.098, 0.168); if (big) lo.scale.set(1.2, 1.3, 1.2); h.head.add(lo); }
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), fur); jaw.position.set(0, -0.085, 0.07); jaw.scale.set(1.15, 0.7, 1.0); h.head.add(jaw);
    // matted hair hanging off the skull and shoulders like a mane, plus long ragged strands
    const matG = new THREE.ConeGeometry(0.03, 0.4, 5);
    for (let i = 0; i < 18; i++) { const ang = i / 18 * Math.PI * 2; if (Math.cos(ang) > 0.55) continue; const t = new THREE.Mesh(matG, fur); t.position.set(Math.sin(ang) * 0.11, 0.0, -Math.cos(ang) * 0.08 - 0.02); t.rotation.set(Math.PI - 0.15 - Math.random() * 0.2, 0, Math.sin(ang) * 0.3); t.scale.set(1, 0.8 + Math.random() * 0.8, 1); h.head.add(t); }
    for (let i = 0; i < 30; i++) { const ang = Math.random() * Math.PI * 2, t = new THREE.Mesh(tuftG, fur); t.scale.set(1.8, 1.8 + Math.random(), 1.8); t.position.set(Math.sin(ang) * (0.3 + Math.random() * 0.2), 0.45 + Math.random() * 0.45, Math.cos(ang) * (0.2 + Math.random() * 0.12) - 0.05); t.rotation.set(Math.PI - 0.2 + Math.random() * 0.4, 0, (Math.random() - 0.5) * 0.7); h.torso.add(t); }
    // curved black claws on the ends of the long arms
    for (const a of h.arms) for (let k = 0; k < 4; k++) { const cl = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.13, 5), dark); cl.position.set((k - 1.5) * 0.028, -0.54, 0.03); cl.rotation.x = Math.PI + 0.35; a.el.add(cl); }
    for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), this.eyes); e.position.set(sd * 0.062, 0.03, 0.172); h.head.add(e); const g2 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3a10, transparent: true, opacity: 0.12, depthWrite: false })); g2.position.copy(e.position); h.head.add(g2); (this.glows ||= []).push(g2); }
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; if (o.material !== this.eyes && !o.material.isMeshBasicMaterial && o.material !== dark && o.material !== bone) o.material = o.material.color && o.material.color.getHex() === FACE ? o.material : fur; } });
    m.visible = false; game.scene.add(m); this.model = m;
    this.printGeo = new THREE.PlaneGeometry(0.2, 0.44); this.printGeo.rotateX(-Math.PI / 2);
    this.printMat = new THREE.MeshBasicMaterial({ map: footTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  }
  get stats() { const s = this.game.stats; s.bigfoot ||= { seen: 0, prints: 0, spots: [] }; return s.bigfoot; }
  reset() { for (const pr of this.prints) this.removePrint(pr); this.prints = []; this.hide(); this.timer = rand(120, 240); this.chaseCool = 180; }

  // ---- where can he be? deep in the trees, away from town and buildings
  wild(x, z) {
    const T = this.game.terrain; if (Math.abs(x) > T.half - 60 || Math.abs(z) > T.half - 60) return false;
    if (T.waterDepth(x, z) > 0.05) return false;
    if (T.forestDensity(x, z) < 0.3 && !T.inSwamp(x, z, 20)?.deep) return false; // deep timber, or the Blackwater
    for (const poi of POIS) if (Math.hypot(poi.x - x, poi.z - z) < (poi.kind === 'town' ? 450 : 160)) return false;
    return true;
  }
  findSpot(minD, maxD, cone = Math.PI / 2.5) {
    const p = this.game.player, T = this.game.terrain, eye = p.eye || p.pos; let fallback = null;
    for (let i = 0; i < 60; i++) {
      const a = p.yaw + Math.PI + rand(-cone, cone); const d = rand(minD, maxD); // p.yaw + PI points where you're looking (forward is -sin, -cos)
      const x = p.pos.x + Math.sin(a) * d, z = p.pos.z + Math.cos(a) * d;
      if (!this.wild(x, z)) continue;
      const s = new THREE.Vector3(x, T.heightAt(x, z), z);
      if (this.clearView(eye, s.clone().setY(s.y + 1.8))) return s; // somewhere you could actually spot him
      fallback ||= s;
    }
    return fallback;
  }
  canAppear() { const g = this.game, p = g.player; return g.playing && !g.modal && !p.interior && !(p.vehicle && !p.vehicle.isHorse) && !g.vehicles?.testDrive; }

  appear(spot) {
    const g = this.game, p = g.player;
    spot ||= this.findSpot(85, 170); if (!spot) return false;
    this.pos.copy(spot); this.yaw = Math.atan2(p.pos.x - spot.x, p.pos.z - spot.z);
    this.state = 'watch'; this.timer = rand(7, 14); this.seenNow = false; this.lastPrint = this.pos.clone(); this.model.visible = true;
    this.walkDir = this.yaw + Math.PI + rand(-0.9, 0.9);
    return true;
  }
  hide() { this.state = 'gone'; this.model.visible = false; }

  // ---- footprints
  addPrint(x, z, yaw, side) {
    const g = this.game; const ox = Math.cos(yaw) * side * 0.22, oz = -Math.sin(yaw) * side * 0.22;
    const px = x + ox, pz = z + oz; if (g.terrain.waterDepth(px, pz) > 0.02) return;
    const m = new THREE.Mesh(this.printGeo, this.printMat); m.position.set(px, g.terrain.heightAt(px, pz) + 0.03, pz); m.rotation.y = yaw; m.renderOrder = 2;
    g.scene.add(m); const pr = { mesh: m, found: false };
    g.interact.add(m, { prompt: () => 'Huge bare footprint · inspect [E]', action: () => this.inspect(pr), range: 3, size: 0.6 });
    this.prints.push(pr); if (this.prints.length > 90) this.removePrint(this.prints.shift());
  }
  removePrint(pr) { this.game.scene.remove(pr.mesh); this.game.interact.remove(pr.mesh); }
  inspect(pr) {
    const g = this.game, s = this.stats;
    g.ui.subtitle(pick([
      'A bare footprint 43 cm long, pressed deep into the dirt. Five toes. Whatever made it walks on two legs and weighs a lot more than you.',
      'Another giant print. The stride between them is almost two metres. No bear walks like that.',
      'You put your boot beside it. The print is nearly twice as long. The hair on your neck stands up.',
    ]), 6);
    if (!pr.found) { pr.found = true; s.prints++; if (s.prints === 1) g.ui.note('You found a Bigfoot footprint! Your finds are marked on the map (M).', 'good'); this.mark(pr.mesh.position, 'print'); }
  }
  layTrail() { // a line of prints crossing ahead of you, for you to stumble on
    const g = this.game, p = g.player; const f = p.forward();
    const c = { x: p.pos.x + f.x * rand(25, 45), z: p.pos.z + f.z * rand(25, 45) }; if (!this.wild(c.x, c.z)) return false;
    const yaw = p.yaw + Math.PI / 2 + rand(-0.5, 0.5); const n = 18;
    for (let i = 0; i < n; i++) { const t = (i - n / 2) * 0.95; this.addPrint(c.x + Math.sin(yaw) * t, c.z + Math.cos(yaw) * t, yaw, i % 2 ? 1 : -1); }
    return true;
  }
  mark(pos, kind) { const sp = this.stats.spots; if (sp.some((q) => Math.hypot(q.x - pos.x, q.z - pos.z) < 60)) return; sp.push({ x: Math.round(pos.x), z: Math.round(pos.z), kind, day: this.game.time.dateStr?.() || '' }); if (sp.length > 40) sp.shift(); }

  // ---- night sounds far off in the timber
  howl() {
    const g = this.game, p = g.player; const a = rand(0, Math.PI * 2), d = rand(350, 800);
    const at = new THREE.Vector3(p.pos.x + Math.sin(a) * d, p.pos.y + 20, p.pos.z + Math.cos(a) * d);
    const knock = Math.random() < 0.4; g.audio?.animal(knock ? 'knock' : 'bigfoot', at, 1);
    const dir = dirName(at.x - p.pos.x, at.z - p.pos.z);
    setTimeout(() => g.ui.subtitle(knock ? `Knock... knock. Something big is hitting a tree with a log, way off to the ${dir}.` : `A long, deep howl rolls across the valley from the ${dir}. That was no wolf.`, 5), 900);
  }

  onShot(origin, dir) {
    if (this.state === 'gone') return;
    const g = this.game; const c = this.pos.clone(); c.y += 1.5; const v = c.clone().sub(origin); const t = v.dot(dir);
    const miss = t > 0 ? v.addScaledVector(dir, -t).length() : 99; const dist = c.distanceTo(origin);
    const chasing = this.state === 'chase';
    if (miss < 0.6 && dist < 400) {
      g.audio?.animal('roar', this.pos, 1.4); this.flee(origin); if (chasing) this.chaseOver(true);
      setTimeout(() => g.ui.subtitle(chasing ? 'You hit it! A deafening roar, and it wheels away mid-stride and crashes off into the timber. Your hands are shaking. All that\'s left is a clump of long, dark hair.' : 'A deafening roar! It spins and crashes off into the timber faster than anything that size should move. When you get there, all you find is a clump of long, dark hair.', 7), 400);
      this.stats.hair = (this.stats.hair || 0) + 1;
    } else if (chasing) { // a miss only turns him if it's close or he loses his nerve
      if (miss < 4 || Math.random() < 0.35) { this.flee(origin); this.chaseOver(true); setTimeout(() => g.ui.subtitle('The shot cracks past it. It flinches, bellows, and veers off into the trees.', 5), 300); }
    } else if (dist < 450) this.flee(origin);
  }

  // ---- the chase
  chaseOK() { return this.game.settings?.bigfootChase !== false && this.chaseCool <= 0; }
  startChase(fromWatch) {
    const g = this.game, p = g.player, T = g.terrain;
    if (!fromWatch) { // he comes out of the trees behind you
      let spot = null;
      for (let i = 0; i < 40 && !spot; i++) { const a = p.yaw + rand(-0.8, 0.8), d = rand(45, 62); const x = p.pos.x + Math.sin(a) * d, z = p.pos.z + Math.cos(a) * d; if (T.waterDepth(x, z) < 0.3 && (this.wild(x, z) || i > 25)) spot = new THREE.Vector3(x, T.heightAt(x, z), z); }
      if (!spot) return false;
      this.pos.copy(spot); this.lastPrint = this.pos.clone(); this.model.visible = true; this.seenNow = false;
    }
    this.state = 'chase'; this.timer = rand(26, 36); this.chaseSp = fromWatch ? 2 : 4; this.beatT = 0; this.stompT = 0; this.gruntT = rand(3, 6); this.slammed = false; this.giveUp = 0;
    this.chaseCool = rand(420, 720);
    g.audio?.animal('roar', this.pos, 1.3); for (const a of g.animals?.list || []) if (!a.dead && a.pos.distanceTo(this.pos) < 160) a.alarm(this.pos, 1);
    const dir = dirName(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
    g.ui.subtitle(fromWatch ? 'It drops into a crouch... and CHARGES straight at you. RUN!' : `A roar tears through the timber to the ${dir}. Branches snap. Something HUGE is coming straight at you. RUN!`, 5);
    g.ui.note('Bigfoot is chasing you! Sprint (hold Shift), jump in a truck, get inside a building, or shoot to scare him off.', 'bad');
    this.stats.chased = (this.stats.chased || 0) + 1;
    return true;
  }
  chaseOver(quiet, how) {
    const g = this.game, p = g.player; if (this.state === 'chase') this.flee(p.vehicle ? p.vehicle.pos : p.pos);
    this.stats.escaped = (this.stats.escaped || 0) + 1;
    if (quiet) return;
    const msg = {
      lost: 'The crashing fades behind you. You lost it... for now.',
      tired: 'It skids to a stop, lets out a furious howl, and melts back into the timber.',
      drove: 'You floor it. In the mirror, a huge dark shape stops at the edge of the trees and watches you go.',
      inside: 'Heavy footsteps circle the building. Three slow knocks on the wall... then nothing.',
      car: null,
    }[how];
    if (how === 'inside') g.audio?.animal('knock', this.pos, 1); else if (how === 'tired') g.audio?.animal('bigfoot', this.pos, 0.8);
    if (msg) setTimeout(() => g.ui.subtitle(msg, 5), 300);
    g.ui.note(`You got away from Bigfoot! (Escapes: ${this.stats.escaped})`, 'good');
  }
  caught() {
    const g = this.game, p = g.player, s = this.stats; s.caught = (s.caught || 0) + 1;
    g.audio?.animal('roar', this.pos, 1.6);
    const dmg = { easy: 12, normal: 22, realistic: 32 }[g.settings?.difficulty || 'easy'] || 12; const amt = Math.min(dmg, p.health - 10); // never lethal
    if (amt > 0) g.survival?.damage(amt, 'bigfoot');
    const throwDir = this.yaw; this.hide(); this.timer = rand(400, 700); this.chaseCool = rand(600, 900);
    g.ui.fade(1);
    setTimeout(() => {
      if (p.vehicle) g.vehicles.exit(true);
      const T = g.terrain; let x = p.pos.x + Math.sin(throwDir) * 7, z = p.pos.z + Math.cos(throwDir) * 7; if (T.waterDepth(x, z) > 0.3) { x = p.pos.x; z = p.pos.z; }
      p.teleport(x, z, throwDir + Math.PI); p.pitch = -0.3; p.stamina = 0;
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; this.addPrint(x + Math.sin(a) * 2.2, z + Math.cos(a) * 2.2, a + Math.PI / 2, i % 2 ? 1 : -1); } // he circled you
      this.mark(new THREE.Vector3(x, 0, z), 'seen');
      g.advanceTime?.(0.33);
      g.ui.fade(0);
      g.ui.subtitle('WHUMP. Everything goes black... You come to face-down in the moss, ears ringing. Huge footprints circle the spot where you lay. It let you live.', 8);
      g.ui.note(`Bigfoot caught you! (${s.caught} time${s.caught > 1 ? 's' : ''}) You're banged up but alive.`, 'bad');
    }, 800);
  }
  updateChase(dt) { // returns the speed he moved at
    const g = this.game, p = g.player, T = g.terrain; if (g.modal) return 0;
    const top = { easy: 5.6, normal: 6.4, realistic: 7.1 }[g.settings?.difficulty || 'easy'] || 5.6; // you sprint at 7.6
    this.chaseSp = Math.min(top, this.chaseSp + dt * 3);
    const tgt = p.vehicle ? p.vehicle.pos : p.pos; const dx = tgt.x - this.pos.x, dz = tgt.z - this.pos.z, d = Math.hypot(dx, dz);
    this.yaw += wrapAngle(Math.atan2(dx, dz) - this.yaw) * Math.min(1, dt * 5);
    const inCar = p.vehicle && !p.vehicle.isHorse;
    let s = this.chaseSp; if (T.waterDepth(this.pos.x, this.pos.z) > 0.6) s *= 0.6;
    if ((inCar || p.interior) && d < 8) s = 0;
    if (s > 0) { this.pos.x += Math.sin(this.yaw) * s * dt; this.pos.z += Math.cos(this.yaw) * s * dt; }
    this.pos.y = T.heightAt(this.pos.x, this.pos.z);
    if (this.lastPrint.distanceTo(this.pos) > 2.4) { this.side = -(this.side || 1); this.addPrint(this.pos.x, this.pos.z, this.yaw, this.side); this.lastPrint.copy(this.pos); }
    // your heart pounding, his feet thudding, grunts
    const k = clamp(1 - d / 70, 0, 1);
    this.beatT -= dt; if (this.beatT <= 0) { this.beatT = 0.9 - k * 0.48; g.audio?.animal('heartbeat', null, 0.45 + k * 0.7); if (d < 22) { const h = document.getElementById('hurt'); if (h) { h.style.opacity = 0.12 + k * 0.12; setTimeout(() => (h.style.opacity = 0), 140); } } }
    this.stompT -= dt; if (s > 1 && this.stompT <= 0) { this.stompT = 0.42; if (d < 80) g.audio?.animal('stomp', this.pos, 0.5 + k); }
    this.gruntT -= dt; if (this.gruntT <= 0) { this.gruntT = rand(3, 6); g.audio?.animal('roar', this.pos, 0.55); }
    // ways out
    if (inCar && d < 8) {
      if (!this.slammed) { this.slammed = true; g.audio?.animal('roar', this.pos, 1.4); g.audio?.crash?.(0.5, this.pos); p.vehicle.cond = Math.max(0, p.vehicle.cond - 4); g.ui.subtitle('WHAM! It slams both fists down on the hood and glares at you through the windshield...', 4); }
      this.giveUp += dt; if (this.giveUp > 2) { this.chaseOver(false, 'car'); setTimeout(() => g.ui.subtitle('...then it turns and lopes off into the trees. Your knuckles are white on the wheel.', 5), 200); }
      return s;
    }
    if (inCar && Math.abs(p.vehicle.speed) > 7 && d > 14) { this.chaseOver(false, 'drove'); return s; }
    if (p.interior && d < 10) { this.chaseOver(false, 'inside'); return s; }
    if (d > 110) { this.chaseOver(false, 'lost'); return s; }
    if (this.timer <= 0) { this.chaseOver(false, 'tired'); return s; }
    if (d < 1.7 && !inCar && !p.interior) { this.caught(); return 0; }
    return s;
  }
  ghost(dt, x, y, z, yaw, stSp) { // multiplayer: pose this never-updated copy where the other player's Bigfoot is
    this.pos.set(x, y, z); this.yaw = yaw; this.model.visible = true; this.st.speed = stSp; this.st.look = 0; animateHuman(this.model, this.st, dt);
    const h = this.model.userData.h, sp = stSp / 0.75; h.torso.rotation.x = 0.22 + (sp > 5 ? 0.25 : 0); for (const a of h.arms) a.sh.rotation.x *= 1.4;
    this.model.position.copy(this.pos); this.model.rotation.y = this.yaw;
  }
  flee(from) { if (this.state === 'gone') return; this.state = 'run'; this.timer = 14; this.walkDir = Math.atan2(this.pos.x - from.x, this.pos.z - from.z) + rand(-0.4, 0.4); }

  update(dt) {
    const g = this.game, p = g.player;
    if (!g.playing) return;
    const night = g.weather?.night || 0;
    const bw = g.terrain.inSwamp(p.pos.x, p.pos.z, 300)?.deep; // he shows up far more around Blackwater Swamp
    this.timer -= dt * (bw ? 3 : 1);
    // distant howls and knocks, mostly at night
    this.howlT -= dt * (night > 0.5 ? 1 : 0.25);
    if (this.howlT <= 0) { this.howlT = rand(120, 260); if (this.canAppear() && !p.interior) this.howl(); }
    // fresh tracks crossing your path
    this.trailT -= dt;
    if (this.trailT <= 0) { this.trailT = rand(200, 400); if (this.canAppear() && !this.layTrail()) this.trailT = 30; }
    this.chaseCool = Math.max(0, this.chaseCool - dt);
    const touring = !!g.tour?.active; // on a Riley's Tours trip: no random appearances or chases, Riley scripts the sightings
    if (this.state === 'gone') {
      if (touring) { this.timer = 25; return; }
      if (this.timer <= 0) {
        // most times he just shows himself; some times (more at night, and around the Blackwater) he comes for you
        const chance = (night > 0.5 ? 0.45 : 0.25) * (bw ? 1.5 : 1);
        if (!this.canAppear()) this.timer = 25;
        else if (this.chaseOK() && Math.random() < chance && this.startChase()) {}
        else if (!this.appear()) this.timer = 25;
      }
      return;
    }
    // he's out there
    if (!this.canAppear() && !touring && this.state !== 'run' && this.state !== 'chase') { this.hide(); this.timer = rand(200, 400); return; }
    const toP = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    let sp = 0;
    if (this.state === 'chase') {
      sp = this.updateChase(dt); if (this.state === 'gone') return;
    } else if (this.state === 'watch') {
      this.yaw += wrapAngle(Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.yaw) * Math.min(1, dt * 2);
      if (toP < 55 || this.timer <= 0) { if (toP < 55 && !touring && this.chaseOK() && Math.random() < 0.35) this.startChase(true); else { this.state = 'walk'; this.timer = rand(22, 30); this.lookBack = rand(4, 8); } }
      if (this.state === 'watch' && p.noise > 1.2 && toP < 90) this.flee(p.pos);
    } else if (this.state === 'walk' || this.state === 'run') {
      const run = this.state === 'run'; sp = run ? 9 : 2.1;
      this.yaw += wrapAngle(this.walkDir - this.yaw) * Math.min(1, dt * 3);
      const nx = this.pos.x + Math.sin(this.yaw) * sp * dt, nz = this.pos.z + Math.cos(this.yaw) * sp * dt;
      if (g.terrain.waterDepth(nx, nz) > 0.6) this.walkDir += 1.2 * dt; else { this.pos.x = nx; this.pos.z = nz; }
      this.pos.y = g.terrain.heightAt(this.pos.x, this.pos.z);
      if (!run && toP < 35) this.flee(p.pos);
      if (this.lastPrint.distanceTo(this.pos) > (run ? 2.6 : 1.0)) { this.side = -(this.side || 1); this.addPrint(this.pos.x, this.pos.z, this.yaw, this.side); this.lastPrint.copy(this.pos); }
      if (this.timer <= 0 || toP > 280) { this.hide(); this.timer = rand(300, 600) * (night > 0.5 ? 0.6 : 1); return; }
    }
    // looking back over his shoulder at you as he walks off
    let look = 0; if (this.state === 'walk') { this.lookBack -= dt; if (this.lookBack < 0 && this.lookBack > -2.5) look = clamp(wrapAngle(Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.yaw), -1.4, 1.4); }
    // did you see him? (in front of you, in range, not behind a hill)
    if (!this.seenNow) {
      const c = this.pos.clone(); c.y += 1.8; const e = p.eye || p.pos; const v = c.clone().sub(e); const dist = v.length(); v.normalize();
      const f = g.camera.getWorldDirection(new THREE.Vector3()); const fov = g.hunting?.binos || (g.hunting?.aiming && g.hunting?.scoped) ? 0.995 : 0.93;
      if (dist < 230 && f.dot(v) > fov && this.clearView(e, c)) {
        this.seenNow = true; const s = this.stats; s.seen++; this.mark(this.pos, 'seen'); g.audio?.animal('bigfoot', this.pos, 0.35);
        if (this.state === 'chase') g.ui.subtitle(pick(['You look back. It is RIGHT THERE, running upright on two legs, arms pumping. RUN!', 'Eight feet of dark hair, closing fast. Don\'t look back. RUN!']), 4); else
        g.ui.subtitle(pick(['Wait... what is THAT? Something huge and hairy is standing at the edge of the trees, watching you.', 'You freeze. A massive dark shape stands upright between the spruce. It is looking right at you.', 'That is not a bear. It is standing on two legs. It is BIG.']), 6);
        g.ui.note(s.seen === 1 ? 'You saw Bigfoot! Nobody at Corlanes is going to believe this. (Sighting marked on your map.)' : `Bigfoot sighting #${s.seen}! Marked on your map.`, 'good');
      }
    }
    this.eyes.opacity = night > 0.3 ? 1 : 0.45; for (const gl of this.glows || []) gl.material.opacity = night > 0.3 ? 0.3 : 0.06;
    this.st.speed = sp * 0.75; this.st.look = look; animateHuman(this.model, this.st, dt);
    const h = this.model.userData.h; h.torso.rotation.x = 0.22 + (sp > 5 ? 0.25 : 0); // hunched, leaning in when running
    for (const a of h.arms) a.sh.rotation.x *= 1.4;
    this.model.position.copy(this.pos); this.model.rotation.y = this.yaw;
  }
  clearView(a, b) {
    const T = this.game.terrain; for (let i = 1; i < 12; i++) { const t = i / 12; const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t; if (T.heightAt(x, z) > y + 0.3) return false; } return true;
  }
  get agentPos() { return this.state === 'gone' ? null : this.pos; }
}
