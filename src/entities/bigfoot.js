// Bigfoot. The legend of the northern timber. Rare, mostly shy, and impossible to catch.
// Every so often he shows himself at the edge of the trees, watches you for a while, then walks off and is gone.
// And sometimes he doesn't walk off: he roars and CHARGES. Outrun him, jump in a vehicle, get inside, or shoot to
// scare him off. If he catches you he throws you into the brush and you wake up sore (it never kills you).
// He leaves huge bare footprints you can find and inspect, and some nights you'll hear him howl or knock on trees.
// Sightings and finds are saved and marked on your map.
import * as THREE from 'three';
import { giveBody, poseMonster } from './monsterBody.js';
import { rand, pick, damp, clamp, wrapAngle } from '../core/utils.js';
import { POIS } from '../world/layout.js';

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

const _v = new THREE.Vector3(), _f = new THREE.Vector3();

export class Bigfoot {
  constructor(game) {
    this.game = game; this.pos = new THREE.Vector3(); this.yaw = 0; this.st = {}; this.state = 'gone';
    this.timer = rand(120, 240); this.howlT = rand(50, 120); this.trailT = rand(150, 300); this.prints = []; this.chaseCool = 180;
    giveBody(this, 'bigfoot');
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
  canAppear() { const g = this.game, p = g.player; return this.body.ready && g.playing && !g.modal && !p.interior && !(p.vehicle && !p.vehicle.isHorse) && !g.vehicles?.testDrive; }

  // a big spruce ahead of you to hide behind
  findTree() {
    const p = this.game.player, T = this.game.terrain, eye = p.eye || p.pos, best = [];
    for (const t of this.game.vegetation?.trees || []) {
      if (t.kind !== 'spruce' || t.s < 0.85) continue; const dx = t.x - p.pos.x, dz = t.z - p.pos.z, d = Math.hypot(dx, dz); if (d < 20 || d > 46) continue;
      if (Math.abs(wrapAngle(Math.atan2(dx, dz) - p.yaw - Math.PI)) > 1.1 || !this.wild(t.x, t.z)) continue; const s = new THREE.Vector3(t.x, T.heightAt(t.x, t.z), t.z); if (this.clearView(eye, s.clone().setY(s.y + 1.8))) best.push({ t, d });
    }
    return best.length ? pick(best).t : null;
  }
  // Peeking: half of him leans out past the branches. Look straight at him and he slips back behind the tree, then tries the other side.
  peek(dt, toP) {
    const g = this.game, p = g.player, t = this.tree, ax = (t.x - p.pos.x) / (Math.hypot(t.x - p.pos.x, t.z - p.pos.z) || 1), az = (t.z - p.pos.z) / (Math.hypot(t.x - p.pos.x, t.z - p.pos.z) || 1);
    _v.set(this.pos.x, this.pos.y + 1.9, this.pos.z).sub(g.camera.position).normalize(); const looking = g.camera.getWorldDirection(_f).dot(_v) > 0.988;
    this.duck -= dt; if (this.duck <= 0) { this.stareT = looking && this.out > 0.7 ? this.stareT + dt : Math.max(0, this.stareT - dt * 0.5); if (this.stareT > 1.7) { this.stareT = 0; this.duck = rand(2.2, 4.5); this.ducks++; this.swap = true; } }
    if (this.duck > 0 && this.out < 0.05 && this.swap) { this.swap = false; if (Math.random() < 0.65) this.sideOut *= -1; }
    this.out = damp(this.out, this.duck > 0 ? 0 : 1, this.duck > 0 ? 5 : 1.6, dt); const off = this.sideOut * this.out * (1.5 + t.s * 1.55), back = 0.7 + t.s * 0.35;
    this.pos.set(t.x + ax * back - az * off, 0, t.z + az * back + ax * off); this.pos.y = g.terrain.heightAt(this.pos.x, this.pos.z);
    return this.ducks >= 3 && this.out < 0.05; // lost his nerve
  }
  appear(spot) {
    const g = this.game, p = g.player; this.tree = null;
    if (!spot && Math.random() < 0.7 && (this.tree = this.findTree())) { spot = new THREE.Vector3(this.tree.x, g.terrain.heightAt(this.tree.x, this.tree.z), this.tree.z); this.out = 0; this.duck = 1; this.stareT = 0; this.ducks = 0; this.sideOut = Math.random() < 0.5 ? 1 : -1; this.swap = false; }
    spot ||= this.findSpot(85, 170); if (!spot) return false;
    this.pos.copy(spot); this.yaw = Math.atan2(p.pos.x - spot.x, p.pos.z - spot.z);
    this.state = 'watch'; this.timer = this.tree ? rand(35, 55) : rand(7, 14); this.seenNow = false; this.lastPrint = this.pos.clone(); this.model.visible = true;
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
    this.roarNow = 1.1; g.audio?.animal('roar', this.pos, 1.3); for (const a of g.animals?.list || []) if (!a.dead && a.pos.distanceTo(this.pos) < 160) a.alarm(this.pos, 1);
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
    this.gruntT -= dt; if (this.gruntT <= 0) { this.gruntT = rand(3, 6); this.roarNow = 0.6; g.audio?.animal('roar', this.pos, 0.55); }
    // ways out
    if (inCar && d < 8) {
      if (!this.slammed) { this.slammed = true; g.audio?.animal('roar', this.pos, 1.4); g.audio?.crash?.(0.5, this.pos); p.vehicle.cond = Math.max(Math.min(12, p.vehicle.cond), p.vehicle.cond - 4); g.ui.subtitle('WHAM! It slams both fists down on the hood and glares at you through the windshield...', 4); }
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
    this.pos.set(x, y, z); this.yaw = yaw; this.model.visible = true; const sp = stSp / 0.75; poseMonster(this, dt, sp, { state: sp > 4 ? 'run' : 'watch' });
  }
  flee(from) { if (this.state === 'gone') return; this.state = 'run'; this.timer = 14; this.walkDir = Math.atan2(this.pos.x - from.x, this.pos.z - from.z) + rand(-0.4, 0.4); }

  // you blew his whistle: he comes running, stays with you a while, and anything that is after you is sorry
  help() {
    const g = this.game, p = g.player, T = g.terrain; if (g.story?.C?.locked) return g.ui.note('You blow the whistle. Nobody comes. Not here.', 'info'); if (this.state === 'help') { this.helpT = Math.max(this.helpT, 60); return g.ui.note('He is already here!', 'info'); } if (p.interior || !this.body.ready || g.regions?.at !== 'A') return g.ui.note('You blow the whistle. He can not hear you in here.', 'info'); if (this.helpCool > performance.now()) return g.ui.note('You blow the whistle. He is still catching his breath.', 'info');
    const at = p.vehicle ? p.vehicle.pos : p.pos; let s = null; for (let i = 0; i < 40 && !s; i++) { const a = p.yaw + Math.PI + rand(-1.2, 1.2), d = rand(38, 55), x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d; if (T.waterDepth(x, z) < 0.3) s = new THREE.Vector3(x, T.heightAt(x, z), z); } if (!s) return; this.pos.copy(s); this.lastPrint = s.clone(); this.state = 'help'; this.helpT = 120; this.model.visible = true; g.audio?.animal('bigfoot', s, 1.6); g.ui.subtitle('A long way off, something howls back. Then the bushes start to move. Fast.', 5);
  }
  helping(dt) {
    const g = this.game, p = g.player, T = g.terrain, at = p.vehicle ? p.vehicle.pos : p.pos; if (g.modal) return; this.helpT -= dt; let foe = null, fd = 70; for (const id of ['yeti', 'wendigo', 'skinwalker', 'cocainebear', 'rougarou', 'elilbon']) { const m = g[id]; if (!m?.pos || !m.model?.visible || m.state === 'gone') continue; const d = Math.hypot(m.pos.x - at.x, m.pos.z - at.z); if (d < fd) { fd = d; foe = m; } }
    const to = foe ? foe.pos : at, dx = to.x - this.pos.x, dz = to.z - this.pos.z, d = Math.hypot(dx, dz), stop = foe ? 2 : 4.5; if (this.helpT < 0) { this.state = 'run'; this.timer = 14; this.walkDir = Math.atan2(this.pos.x - at.x, this.pos.z - at.z); this.helpCool = performance.now() + 120000; g.ui.subtitle('Bigfoot gives you a nod, and walks back into the trees.', 4); return; }
    if (d > 180) { this.hide(); this.timer = 300; return; } let sp = d > stop ? (foe ? 10 : d > 14 ? 9 : 3) : 0; if (d > 0.5) this.yaw += wrapAngle(Math.atan2(dx, dz) - this.yaw) * Math.min(1, dt * 6); this.pos.x += Math.sin(this.yaw) * sp * dt; this.pos.z += Math.cos(this.yaw) * sp * dt; g.physics?.resolve?.(this.pos, 0.5, 2, { noTrees: true }); this.pos.y = T.heightAt(this.pos.x, this.pos.z); if (sp > 2 && this.lastPrint.distanceTo(this.pos) > 2.4) { this.side = -(this.side || 1); this.addPrint(this.pos.x, this.pos.z, this.yaw, this.side); this.lastPrint.copy(this.pos); }
    if (foe && d < 3) { g.audio?.animal('roar', this.pos, 1.5); g.audio?.crash?.(0.7, this.pos); (foe.hide || foe.reset).call(foe); foe.timer = Math.max(foe.timer || 0, 150); g.ui.subtitle(pick(['Bigfoot picks it up and throws it over the trees. Problem solved.', 'Bigfoot roars in its face. It remembers that it has to be somewhere else.']), 4); } poseMonster(this, dt, sp, { state: foe ? 'chase' : 'watch', reach: foe && d < 6 ? 1 : 0 });
  }
  update(dt) {
    const g = this.game, p = g.player;
    if (!g.playing) return; if (this.state === 'help') return this.helping(dt);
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
      const spooked = this.tree && this.peek(dt, toP); if (spooked) this.timer = 0;
      this.yaw += wrapAngle(Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.yaw) * Math.min(1, dt * 2);
      const close = this.tree ? 13 : 55; if (toP < close || this.timer <= 0) { if (toP < close && !touring && this.chaseOK() && Math.random() < 0.35) this.startChase(true); else { this.state = 'walk'; this.timer = rand(22, 30); this.lookBack = rand(4, 8); } }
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
    if (!this.seenNow && !this.hiding) {
      const c = this.pos.clone(); c.y += 1.8; const e = p.eye || p.pos; const v = c.clone().sub(e); const dist = v.length(); v.normalize();
      const f = g.camera.getWorldDirection(new THREE.Vector3()); const fov = g.hunting?.binos || (g.hunting?.aiming && g.hunting?.scoped) ? 0.995 : 0.93;
      if (dist < 230 && f.dot(v) > fov && this.clearView(e, c)) {
        this.seenNow = true; const s = this.stats; s.seen++; this.mark(this.pos, 'seen'); g.audio?.animal('bigfoot', this.pos, 0.35);
        if (this.state === 'chase') g.ui.subtitle(pick(['You look back. It is RIGHT THERE, running upright on two legs, arms pumping. RUN!', 'Eight feet of dark hair, closing fast. Don\'t look back. RUN!']), 4); else
        g.ui.subtitle(pick(['Wait... what is THAT? Something huge and hairy is standing at the edge of the trees, watching you.', 'You freeze. A massive dark shape stands upright between the spruce. It is looking right at you.', 'That is not a bear. It is standing on two legs. It is BIG.']), 6);
        g.ui.note(s.seen === 1 ? 'You saw Bigfoot! Nobody at Corlanes is going to believe this. (Sighting marked on your map.)' : `Bigfoot sighting #${s.seen}! Marked on your map.`, 'good');
      }
    }
    this.st.speed = sp * 0.75; // what other players' games are told
    const looks = this.state === 'watch' || look !== 0 || this.state === 'chase';
    poseMonster(this, dt, sp, { noLook: !looks, crouch: this.state === 'watch' && toP < 75 ? 0.35 : 0, roar: this.roarNow }); this.roarNow = 0;
    this.model.rotation.z = this.state !== 'watch' || !this.tree ? 0 : -this.sideOut * this.out * 0.16; // leaning out
  }
  clearView(a, b) {
    const T = this.game.terrain; for (let i = 1; i < 12; i++) { const t = i / 12; const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t; if (T.heightAt(x, z) > y + 0.3) return false; } return true;
  }
  get hiding() { return !!this.tree && this.state === 'watch' && this.out < 0.5; } // tucked in behind the branches
  get agentPos() { return this.state === 'gone' ? null : this.pos; }
}
