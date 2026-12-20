// The Yeti of Frostbite Basin. A ten-foot white-furred horror that never leaves the snow.
// He only lives inside the basin. He stalks you out of the whiteout and he is smart about it: he only closes the distance
// while you are NOT looking at him. Stare him down for too long, or let him get close, and he charges. Outrun him, get
// inside the lodge, jump on a sled or truck, or shoot to scare him off. If he catches you he throws you into a drift and
// you wake up half-frozen (it never kills you). Fresh tracks, bellows echoing across the valley and every sighting are saved.
import * as THREE from 'three';
import { buildHuman, animateHuman } from './npc.js';
import { rand, pick, clamp, wrapAngle } from '../core/utils.js';
import { FROSTBITE } from '../world/layout.js';
import { MONSTERS } from '../data/monsters.js';

const FUR = 0xe4ebf0, FACE = 0x4f6378, ICE = 0xbfe6ff;
const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const dirName = (dx, dz) => DIRS[((Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) % 8) + 8) % 8];

function footTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = 'rgba(70,92,118,0.7)';
  x.beginPath(); x.ellipse(32, 80, 20, 40, 0, 0, Math.PI * 2); x.fill();
  [[14, 28, 7], [26, 21, 7], [38, 20, 6.5], [48, 24, 6], [55, 31, 5]].forEach(([tx, ty, r]) => { x.beginPath(); x.arc(tx, ty, r, 0, Math.PI * 2); x.fill(); });
  x.fillStyle = 'rgba(40,60,86,0.75)'; [[14, 15], [26, 8], [38, 8], [48, 12], [55, 20]].forEach(([tx, ty]) => { x.beginPath(); x.moveTo(tx - 3, ty + 4); x.lineTo(tx, ty - 5); x.lineTo(tx + 3, ty + 4); x.fill(); }); // claw marks
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function furTexture() { // long, matted white-and-grey hair with a cold blue cast
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#e4ebf0'; x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 900; i++) { const px = Math.random() * 128, py = Math.random() * 256, l = 10 + Math.random() * 30, s = Math.random(); x.strokeStyle = s < 0.4 ? 'rgba(150,170,195,.5)' : s < 0.75 ? 'rgba(255,255,255,.55)' : 'rgba(110,130,160,.35)'; x.lineWidth = 1 + Math.random() * 1.6; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + (Math.random() - 0.5) * 6, py + l / 2, px + (Math.random() - 0.5) * 8, py + l); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
}

function buildYeti(self) {
  const m = buildHuman({ scale: 2.0, wide: 1.55, belly: 1.3, skin: FACE, shirt: FUR, pants: FUR, boots: 0x9fb2c4, hair: FUR, beard: FUR });
  const h = m.userData.h, fur = new THREE.MeshStandardMaterial({ color: 0xffffff, map: furTexture(), roughness: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a2431, roughness: 0.9 }), bone = new THREE.MeshStandardMaterial({ color: 0xe8e4d2, roughness: 0.5 });
  const ice = new THREE.MeshStandardMaterial({ color: ICE, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.8 });
  for (const a of h.arms) { a.sh.scale.set(2.1, 1.85, 2.1); a.sh.position.x *= 1.15; }
  for (const l of h.legs) { l.hip.scale.set(2.05, 1.0, 1.95); l.hip.position.x *= 1.25; }
  const lump = (r, x, y, z, sx, sy, sz) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), fur); s.position.set(x, y, z); s.scale.set(sx, sy, sz); h.torso.add(s); };
  lump(0.32, 0, 0.82, -0.06, 1.7, 0.85, 1.1); lump(0.36, 0, 0.56, 0.02, 1.4, 1.25, 0.98); lump(0.34, 0, 0.16, 0.02, 1.2, 1.05, 0.98);
  // shaggy hair hanging off the whole body
  const tuftG = new THREE.ConeGeometry(0.055, 0.3, 5);
  for (const a of h.arms) for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(tuftG, fur); t.position.set(Math.cos(i * 1.6) * 0.05, -0.1 - i * 0.05, Math.sin(i * 1.6) * 0.05); t.rotation.set(Math.PI + 0.3 * Math.sin(i * 2), 0, 0.3 * Math.cos(i)); t.scale.set(1.2, 1.3, 1.2); a.el.add(t); }
  for (let i = 0; i < 16; i++) { const ang = i / 16 * Math.PI * 2; const t = new THREE.Mesh(tuftG, fur); t.scale.set(1.9, 1.7, 1.9); t.position.set(Math.sin(ang) * 0.42, -0.02, Math.cos(ang) * 0.32); t.rotation.set(Math.PI - Math.cos(ang) * 0.25, 0, Math.sin(ang) * 0.25); h.torso.add(t); }
  for (let i = 0; i < 34; i++) { const ang = Math.random() * Math.PI * 2, t = new THREE.Mesh(tuftG, fur); t.scale.set(2, 2 + Math.random() * 1.2, 2); t.position.set(Math.sin(ang) * (0.3 + Math.random() * 0.2), 0.4 + Math.random() * 0.55, Math.cos(ang) * (0.2 + Math.random() * 0.14) - 0.05); t.rotation.set(Math.PI - 0.2 + Math.random() * 0.4, 0, (Math.random() - 0.5) * 0.7); h.torso.add(t); }
  // icicles frozen into the fur, snow crusted on the shoulders
  for (let i = 0; i < 12; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.14 + Math.random() * 0.12, 5), ice); t.position.set((Math.random() - 0.5) * 0.9, 0.2 + Math.random() * 0.5, 0.3 + Math.random() * 0.06); t.rotation.x = Math.PI; h.torso.add(t); }
  for (const a of h.arms) for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.12, 5), ice); t.position.set((i - 1) * 0.05, -0.28 - i * 0.04, 0.06); t.rotation.x = Math.PI; a.el.add(t); }
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })); cap.position.set(0, 0.85, -0.02); cap.scale.set(1.9, 0.6, 1.2); h.torso.add(cap);
  // head: heavy brow, swept-back horns, a snarling dark muzzle full of long fangs, glowing ice-blue eyes
  h.head.scale.set(1.1, 1.05, 1.1); h.neck.position.y -= 0.1;
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.1), dark); brow.position.set(0, 0.07, 0.14); h.head.add(brow);
  const mane = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), fur); mane.position.set(0, 0.05, -0.05); mane.scale.set(1.35, 1.2, 1.3); h.head.add(mane);
  for (const sd of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.34, 6), bone); horn.position.set(sd * 0.12, 0.2, 0.0); horn.rotation.set(-0.5, 0, -sd * 0.7); h.head.add(horn);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.2, 6), bone); tip.position.set(sd * 0.27, 0.38, -0.08); tip.rotation.set(-0.9, 0, -sd * 0.2); h.head.add(tip);
    const sock = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), dark); sock.position.set(sd * 0.065, 0.03, 0.152); sock.scale.set(1.2, 0.8, 0.8); h.head.add(sock);
  }
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), dark); muzzle.position.set(0, -0.05, 0.125); muzzle.scale.set(1.3, 0.9, 1.0); h.head.add(muzzle);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.035, 0.05), new THREE.MeshBasicMaterial({ color: 0x0a0408 })); mouth.position.set(0, -0.092, 0.14); h.head.add(mouth);
  const fangG = new THREE.ConeGeometry(0.009, 0.06, 5);
  for (let i = 0; i < 8; i++) { const x = -0.065 + i * 0.019, big = i === 1 || i === 6; const up = new THREE.Mesh(fangG, bone); up.position.set(x, -0.083, 0.172); up.rotation.x = Math.PI; if (big) up.scale.set(1.4, 1.9, 1.4); h.head.add(up); const lo = new THREE.Mesh(fangG, bone); lo.position.set(x + 0.009, -0.102, 0.17); if (big) lo.scale.set(1.3, 1.5, 1.3); h.head.add(lo); }
  for (const a of h.arms) for (let k = 0; k < 4; k++) { const cl = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.16, 5), dark); cl.position.set((k - 1.5) * 0.03, -0.55, 0.03); cl.rotation.x = Math.PI + 0.35; a.el.add(cl); }
  self.eyes = new THREE.MeshBasicMaterial({ color: 0x7fe0ff });
  self.glows = [];
  for (const sd of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), self.eyes); e.position.set(sd * 0.065, 0.03, 0.172); h.head.add(e);
    const g2 = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0x4fc4ff, transparent: true, opacity: 0.3, depthWrite: false })); g2.position.copy(e.position); h.head.add(g2); self.glows.push(g2);
  }
  m.traverse((o) => { if (o.isMesh) { o.castShadow = true; if (!o.material.isMeshBasicMaterial && o.material !== dark && o.material !== bone && o.material !== ice) o.material = o.material.color && o.material.color.getHex() === FACE ? o.material : fur; } });
  return m;
}

export class Yeti {
  constructor(game) {
    this.game = game; this.pos = new THREE.Vector3(); this.yaw = 0; this.st = {}; this.state = 'gone';
    this.timer = rand(14, 26); this.howlT = rand(25, 60); this.prints = []; this.chaseCool = 25; this.stare = 0; this.lastPrint = new THREE.Vector3(); this.side = 1;
    this.lbl = 'Yeti'; this.seenLines = ['Something is standing in the whiteout. Something TALL. It is pale, hairy, and it has horns.', 'A shape in the blowing snow... ten feet tall, white as the drifts, and it is looking right at you.', 'That is not a snowbank. The snowbank just turned its head.'];
    this.model = buildYeti(this); this.model.visible = false; game.scene.add(this.model);
    this.printGeo = new THREE.PlaneGeometry(0.22, 0.48); this.printGeo.rotateX(-Math.PI / 2);
    this.printMat = new THREE.MeshBasicMaterial({ map: footTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  }
  get stats() { const s = this.game.stats; s.yeti ||= { seen: 0, prints: 0, caught: 0, escaped: 0, hair: 0, chased: 0, spots: [] }; return s.yeti; }
  reset() { for (const pr of this.prints) this.removePrint(pr); this.prints = []; this.hide(); this.timer = rand(14, 26); this.chaseCool = 25; }
  lair() { return this.game.frostbite?.lair; }
  get P() { return MONSTERS.yeti.p; } // personality numbers (see data/monsters.js)
  inBasin(x, z, pad = 0) { return Math.hypot(x - FROSTBITE.x, z - FROSTBITE.z) < FROSTBITE.r + pad; }
  wild(x, z) {
    const T = this.game.terrain; if (!this.inBasin(x, z, -10) || T.waterDepth(x, z) > 0.05) return false;
    const lodge = this.game.frostbite?.lodge; if (lodge && Math.hypot(x - lodge.x, z - lodge.z) < 28) return false; // never right on the porch
    return true;
  }
  canAppear() { const g = this.game, p = g.player; if (g.wendigo && g.wendigo !== this && g.wendigo.state !== 'gone') return false; return g.playing && !g.modal && !p.interior && !(p.vehicle && !p.vehicle.isHorse && !p.vehicle.def?.snow && Math.abs(p.vehicle.speed) > 12) && !g.vehicles?.testDrive && !g.tour?.active; }
  findSpot(minD, maxD, cone = Math.PI / 2.2) {
    const p = this.game.player, T = this.game.terrain, eye = p.eye || p.pos; let fallback = null;
    for (let i = 0; i < 60; i++) {
      const a = p.yaw + Math.PI + rand(-cone, cone), d = rand(minD, maxD), x = p.pos.x + Math.sin(a) * d, z = p.pos.z + Math.cos(a) * d;
      if (!this.wild(x, z)) continue;
      const s = new THREE.Vector3(x, T.heightAt(x, z), z);
      if (this.clearView(eye, s.clone().setY(s.y + 2.2))) return s; fallback ||= s;
    }
    return fallback;
  }
  appear(spot) {
    const p = this.game.player; spot ||= this.findSpot(75, 125); if (!spot) return false;
    this.pos.copy(spot); this.yaw = Math.atan2(p.pos.x - spot.x, p.pos.z - spot.z); this.state = 'stalk'; this.timer = rand(50, 75); this.stare = 0; this.seenNow = false;
    this.lastPrint.copy(this.pos); this.model.visible = true; return true;
  }
  hide() { this.state = 'gone'; this.model.visible = false; }

  addPrint(x, z, yaw, side) {
    const g = this.game; const px = x + Math.cos(yaw) * side * 0.24, pz = z - Math.sin(yaw) * side * 0.24; if (g.terrain.waterDepth(px, pz) > 0.02) return;
    const m = new THREE.Mesh(this.printGeo, this.printMat); m.position.set(px, g.terrain.heightAt(px, pz) + 0.04, pz); m.rotation.y = yaw; m.renderOrder = 2;
    g.scene.add(m); const pr = { mesh: m, found: false };
    g.interact.add(m, { prompt: () => 'Huge clawed footprint · inspect [E]', action: () => this.inspect(pr), range: 3, size: 0.6 });
    this.prints.push(pr); if (this.prints.length > 80) this.removePrint(this.prints.shift());
  }
  removePrint(pr) { this.game.scene.remove(pr.mesh); this.game.interact.remove(pr.mesh); }
  inspect(pr) {
    const g = this.game, s = this.stats;
    g.ui.subtitle(pick(['A clawed print half a metre long, pressed through the crust into the powder underneath. The stride is nearly three metres. It is fresh.', 'Four long claw marks ahead of each toe. Whatever this is walks on two legs and it is heavier than a moose.', 'You put your boot next to the print. It is twice as long. The snow in it has not even started to drift in.']), 6);
    if (!pr.found) { pr.found = true; s.prints++; if (s.prints === 1) g.ui.note('Yeti tracks! Leave the basin if you are not ready for this.', 'bad'); this.mark(pr.mesh.position, 'print'); }
  }
  mark(pos, kind) { const sp = this.stats.spots; if (sp.some((q) => Math.hypot(q.x - pos.x, q.z - pos.z) < 50)) return; sp.push({ x: Math.round(pos.x), z: Math.round(pos.z), kind }); if (sp.length > 30) sp.shift(); }

  bellow() { // far-off roar rolling around the basin
    const g = this.game, p = g.player, a = rand(0, Math.PI * 2), d = rand(150, 300);
    const at = new THREE.Vector3(p.pos.x + Math.sin(a) * d, p.pos.y + 15, p.pos.z + Math.cos(a) * d); g.audio?.animal('roar', at, 0.9);
    const dir = dirName(at.x - p.pos.x, at.z - p.pos.z); setTimeout(() => g.ui.subtitle(pick([`A bellow rolls across the basin from the ${dir}, so deep you feel it in your ribs.`, `Something huge roars to the ${dir}. The snow on the nearest spruce slides off in sheets.`, `A long, tearing howl from the ${dir}. Then, much closer than it should be, a heavy crunch of snow.`]), 5), 800);
  }

  onShot(origin, dir) {
    if (this.state === 'gone') return;
    const g = this.game; const c = this.pos.clone(); c.y += 1.8; const v = c.clone().sub(origin); const t = v.dot(dir);
    const miss = t > 0 ? v.addScaledVector(dir, -t).length() : 99; const dist = c.distanceTo(origin); const chasing = this.state === 'chase';
    if (miss < 0.8 && dist < 400) {
      g.audio?.animal('roar', this.pos, 1.5); this.flee(origin); if (chasing) this.chaseOver(true);
      setTimeout(() => g.ui.subtitle(chasing ? 'A direct hit! It screams, wheels around and tears off into the whiteout. All that\'s left is a clump of long white hair, stiff with ice.' : 'It howls and vanishes into the blowing snow faster than anything that size should move. Where it stood there is only a tuft of long white hair.', 7), 400);
      this.stats.hair++;
    } else if (chasing) { if (miss < 5 || Math.random() < 0.35) { this.flee(origin); this.chaseOver(true); setTimeout(() => g.ui.subtitle('The shot cracks past its head. It flinches, bellows, and swerves off into the snow.', 5), 300); } }
    else if (dist < 450) this.flee(origin);
  }
  flee(from) { if (this.state === 'gone') return; this.state = 'run'; this.timer = 14; const l = this.lair(); this.walkDir = l && Math.random() < 0.6 ? Math.atan2(l.x - this.pos.x, l.z - this.pos.z) : Math.atan2(this.pos.x - from.x, this.pos.z - from.z) + rand(-0.4, 0.4); }

  chaseOK() { return this.game.settings?.bigfootChase !== false && this.chaseCool <= 0; }
  startChase(why) {
    const g = this.game, p = g.player; this.state = 'chase'; this.timer = rand(26, 36); this.chaseSp = 3; this.beatT = 0; this.stompT = 0; this.gruntT = rand(3, 5); this.slammed = false; this.giveUp = 0; this.chaseCool = rand(70, 140);
    g.audio?.animal('roar', this.pos, 1.5); for (const a of g.animals?.list || []) if (!a.dead && a.pos.distanceTo(this.pos) < 160) a.alarm(this.pos, 1);
    g.ui.subtitle(why === 'stare' ? 'You blink... and it is not where it was. It drops to all fours and EXPLODES across the snow. RUN!' : 'It lifts its head, roars until the trees shake, and CHARGES. RUN!', 5);
    g.ui.note(`The ${this.lbl} is chasing you! Sprint (hold Shift), get inside the lodge, jump on a sled or truck, or shoot to scare it off.`, 'bad');
    this.stats.chased++;
  }
  chaseOver(quiet, how) {
    const g = this.game, p = g.player; if (this.state === 'chase') this.flee(p.vehicle ? p.vehicle.pos : p.pos);
    this.stats.escaped++; if (quiet) return;
    const msg = { lost: 'The crashing fades behind you. You lost it in the whiteout... for now.', tired: 'It skids to a stop, bellows once at the sky and lopes back into the storm.', drove: 'You open the throttle. In the mirror, a huge white shape stops at the edge of the swirling snow and watches you go.', inside: 'Heavy footsteps circle the lodge. Claws drag slowly down the logs... then nothing.' }[how];
    if (how === 'inside') g.audio?.animal('knock', this.pos, 1); else if (how === 'tired') g.audio?.animal('roar', this.pos, 0.8);
    if (msg) setTimeout(() => g.ui.subtitle(msg, 5), 300); g.ui.note(`You escaped the ${this.lbl}! (Escapes: ${this.stats.escaped})`, 'good');
  }
  caught() {
    const g = this.game, p = g.player, s = this.stats; s.caught++; g.audio?.animal('roar', this.pos, 1.6);
    const dmg = { easy: 14, normal: 24, realistic: 34 }[g.settings?.difficulty || 'easy'] || 14; const amt = Math.min(dmg, p.health - 10); if (amt > 0) g.survival?.damage(amt, 'yeti');
    const throwDir = this.yaw; this.hide(); this.timer = rand(90, 150); this.chaseCool = rand(120, 200); g.ui.fade(1);
    setTimeout(() => {
      if (p.vehicle) g.vehicles.exit(true);
      const T = g.terrain; let x = p.pos.x + Math.sin(throwDir) * 9, z = p.pos.z + Math.cos(throwDir) * 9; if (T.waterDepth(x, z) > 0.3) { x = p.pos.x; z = p.pos.z; }
      p.teleport(x, z, throwDir + Math.PI); p.pitch = -0.3; p.stamina = 0;
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; this.addPrint(x + Math.sin(a) * 2.4, z + Math.cos(a) * 2.4, a + Math.PI / 2, i % 2 ? 1 : -1); }
      this.mark(new THREE.Vector3(x, 0, z), 'seen'); g.advanceTime?.(0.25); g.ui.fade(0);
      g.ui.subtitle('WHUMP. You hit a drift and the world goes white... You come to face-down in the snow, ears ringing, fingers numb. Giant clawed prints circle the hollow where you lay. It let you live.', 8);
      g.ui.note(`The ${this.lbl} caught you! (${s.caught} time${s.caught > 1 ? 's' : ''}) Get warm: the lodge is nearby.`, 'bad');
    }, 800);
  }
  updateChase(dt) {
    const g = this.game, p = g.player, T = g.terrain; if (g.modal) return 0;
    const top = { easy: 5.9, normal: 6.7, realistic: 7.4 }[g.settings?.difficulty || 'easy'] * (this.topMul || 1) || 5.9;
    this.chaseSp = Math.min(top, this.chaseSp + dt * 3);
    const tgt = p.vehicle ? p.vehicle.pos : p.pos; const dx = tgt.x - this.pos.x, dz = tgt.z - this.pos.z, d = Math.hypot(dx, dz);
    this.yaw += wrapAngle(Math.atan2(dx, dz) - this.yaw) * Math.min(1, dt * 5);
    const inCar = p.vehicle && !p.vehicle.isHorse; let s = this.chaseSp; if (T.waterDepth(this.pos.x, this.pos.z) > 0.6) s *= 0.6;
    if ((inCar || p.interior) && d < 8) s = 0;
    if (s > 0) { this.pos.x += Math.sin(this.yaw) * s * dt; this.pos.z += Math.cos(this.yaw) * s * dt; }
    this.pos.y = T.heightAt(this.pos.x, this.pos.z);
    if (this.lastPrint.distanceTo(this.pos) > 2.6) { this.side = -this.side; this.addPrint(this.pos.x, this.pos.z, this.yaw, this.side); this.lastPrint.copy(this.pos); }
    const k = clamp(1 - d / 70, 0, 1);
    this.beatT -= dt; if (this.beatT <= 0) { this.beatT = 0.9 - k * 0.48; g.audio?.animal('heartbeat', null, 0.45 + k * 0.7); if (d < 22) { const hh = document.getElementById('hurt'); if (hh) { hh.style.opacity = 0.12 + k * 0.12; setTimeout(() => (hh.style.opacity = 0), 140); } } }
    this.stompT -= dt; if (s > 1 && this.stompT <= 0) { this.stompT = 0.42; if (d < 80) g.audio?.animal('stomp', this.pos, 0.5 + k); }
    this.gruntT -= dt; if (this.gruntT <= 0) { this.gruntT = rand(3, 5); g.audio?.animal('roar', this.pos, 0.55); }
    if (inCar && d < 8) {
      if (!this.slammed) { this.slammed = true; g.audio?.animal('roar', this.pos, 1.4); g.audio?.crash?.(0.5, this.pos); p.vehicle.cond = Math.max(0, p.vehicle.cond - 5); g.ui.subtitle('WHAM! Two fists the size of tires come down on the hood. Ice-blue eyes glare at you through the windshield...', 4); }
      this.giveUp += dt; if (this.giveUp > 2) { this.chaseOver(false, 'drove'); setTimeout(() => g.ui.subtitle('...then it turns and lopes off into the storm. Your knuckles are white on the wheel.', 5), 200); }
      return s;
    }
    if (inCar && Math.abs(p.vehicle.speed) > 7 && d > 14) { this.chaseOver(false, 'drove'); return s; }
    if (p.interior && d < 10) { this.chaseOver(false, 'inside'); return s; }
    if (d > 110) { this.chaseOver(false, 'lost'); return s; }
    if (this.timer <= 0) { this.chaseOver(false, 'tired'); return s; }
    if (d < 1.9 && !inCar && !p.interior) { this.caught(); return 0; }
    return s;
  }
  clearView(a, b) { const T = this.game.terrain; for (let i = 1; i < 12; i++) { const t = i / 12, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t; if (T.heightAt(x, z) > y + 0.3) return false; } return true; }

  update(dt) {
    const g = this.game, p = g.player; if (!g.playing) return;
    const inside = this.inBasin(p.pos.x, p.pos.z, 25);
    if (!inside) { if (this.state !== 'gone') { this.hide(); this.timer = rand(14, 24); } return; } // he never leaves the snow
    this.chaseCool = Math.max(0, this.chaseCool - dt);
    this.howlT -= dt; if (this.howlT <= 0) { this.howlT = rand(50, 110); if (this.canAppear() && !p.interior) this.bellow(); }
    this.trailT = (this.trailT ?? rand(40, 80)) - dt;
    if (this.trailT <= 0) { this.trailT = rand(80, 160); if (this.canAppear() && this.state === 'gone') this.layTrail(); }
    const touring = !!g.tour?.active;
    if (this.state === 'gone') {
      this.timer -= dt; if (touring) { this.timer = 20; return; }
      if (this.timer <= 0) { if (!this.canAppear() || !this.appear()) this.timer = 12; }
      return;
    }
    if (!this.canAppear() && this.state !== 'run' && this.state !== 'chase') { this.hide(); this.timer = rand(30, 60); return; }
    this.timer -= dt;
    const toP = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z); let sp = 0; const T = g.terrain;
    const e = p.eye || p.pos; const cam = g.camera.getWorldDirection(new THREE.Vector3());
    const head = this.pos.clone(); head.y += 2.4; const toY = head.clone().sub(e); const dist = toY.length(); toY.normalize();
    const lookedAt = dist < 260 && cam.dot(toY) > (g.hunting?.binos ? 0.995 : 0.9) && this.clearView(e, head);
    if (this.state === 'chase') { sp = this.updateChase(dt); if (this.state === 'gone') return; }
    else if (this.state === 'stalk') {
      this.yaw += wrapAngle(Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.yaw) * Math.min(1, dt * 2);
      if (lookedAt) { // the moment you look at him he freezes. Keep staring and he loses patience.
        this.stare += dt; if (this.stare > this.P.stare && toP > Math.min(24, this.P.close + 4) && this.chaseOK()) this.startChase('stare');
      } else {
        this.stare = Math.max(0, this.stare - dt * 0.5);
        sp = toP > this.P.hold ? (this.stalkSp || this.P.sp) : 0; if (sp) { this.pos.x += Math.sin(this.yaw) * sp * dt; this.pos.z += Math.cos(this.yaw) * sp * dt; this.pos.y = T.heightAt(this.pos.x, this.pos.z); }
        if (this.lastPrint.distanceTo(this.pos) > 1.5) { this.side = -this.side; this.addPrint(this.pos.x, this.pos.z, this.yaw, this.side); this.lastPrint.copy(this.pos); }
      }
      if (this.state === 'stalk' && toP < this.P.close) { if (this.chaseOK()) this.startChase('close'); else this.flee(p.pos); }
      if (this.state === 'stalk' && p.noise > this.P.noise && toP < this.P.hear && this.chaseOK() && Math.random() < dt * 0.5) this.startChase('close'); // loud and close: he comes
      if (this.state === 'stalk' && this.timer <= 0) { this.state = 'run'; this.timer = 10; const l = this.lair(); this.walkDir = l ? Math.atan2(l.x - this.pos.x, l.z - this.pos.z) : this.yaw + Math.PI; }
    } else if (this.state === 'run') {
      sp = 9; this.yaw += wrapAngle(this.walkDir - this.yaw) * Math.min(1, dt * 3);
      const nx = this.pos.x + Math.sin(this.yaw) * sp * dt, nz = this.pos.z + Math.cos(this.yaw) * sp * dt;
      if (T.waterDepth(nx, nz) > 0.6) this.walkDir += 1.2 * dt; else { this.pos.x = nx; this.pos.z = nz; }
      this.pos.y = T.heightAt(this.pos.x, this.pos.z);
      if (this.lastPrint.distanceTo(this.pos) > 2.6) { this.side = -this.side; this.addPrint(this.pos.x, this.pos.z, this.yaw, this.side); this.lastPrint.copy(this.pos); }
      if (this.timer <= 0 || toP > 280) { this.hide(); this.timer = rand(this.P.away[0], this.P.away[1]); return; }
    }
    if (this.P.display && this.state === 'stalk' && toP < 70 && !g.modal) { this.dispT = (this.dispT ?? rand(10, 18)) - dt; if (this.dispT <= 0) { this.dispT = rand(16, 28); g.audio?.animal('roar', this.pos, 0.8); g.audio?.animal('stomp', this.pos, 0.9); g.ui.subtitle(pick(['The Yeti rears up, beats its chest with both fists and bellows. A challenge: this is its basin, and you are in it.', 'It stomps a drift flat and roars at you across the snow, daring you to come closer. It is not hiding. It wants you to see it.', 'The Yeti hammers the ground, tosses its head and bellows. Territorial display. Turn around and it will relax.']), 5); } }
    if (!this.seenNow && lookedAt && toP < 200) { this.seenNow = true; const s = this.stats; s.seen++; this.mark(this.pos, 'seen'); g.audio?.animal('roar', this.pos, 0.3);
      g.ui.subtitle(pick(this.seenLines), 6);
      g.ui.note(s.seen === 1 ? `You saw the ${this.lbl}! Don't take your eyes off it... but don't stare too long.` : `${this.lbl} sighting #${s.seen}!`, 'bad'); }
    const pulse = 0.65 + 0.35 * Math.sin(performance.now() * 0.004); for (const gl of this.glows) gl.material.opacity = 0.18 + 0.2 * pulse;
    this.st.speed = sp * 0.75; this.st.look = 0; animateHuman(this.model, this.st, dt);
    const h = this.model.userData.h; h.torso.rotation.x = 0.25 + (sp > 5 ? 0.3 : 0); for (const a of h.arms) a.sh.rotation.x *= 1.4;
    this.model.position.copy(this.pos); this.model.rotation.y = this.yaw;
  }
  // multiplayer: pose this (never-updated) copy where the other player's monster is
  ghost(dt, x, y, z, yaw, stSp) {
    this.pos.set(x, y, z); this.yaw = yaw; this.model.visible = true; this.st.speed = stSp; this.st.look = 0; animateHuman(this.model, this.st, dt);
    const h = this.model.userData.h, sp = stSp / 0.75; if (h) { h.torso.rotation.x = 0.25 + (sp > 5 ? 0.3 : 0); for (const a of h.arms) a.sh.rotation.x *= 1.4; this.ghostPose?.(sp); }
    this.model.position.copy(this.pos); this.model.rotation.y = this.yaw; if (this.ghostLow) this.model.position.y -= this.ghostLow;
  }
  layTrail() { // a line of fresh prints crossing ahead of you
    const g = this.game, p = g.player, f = p.forward(); const c = { x: p.pos.x + f.x * rand(25, 45), z: p.pos.z + f.z * rand(25, 45) }; if (!this.wild(c.x, c.z)) return false;
    const yaw = p.yaw + Math.PI / 2 + rand(-0.5, 0.5); for (let i = 0; i < 16; i++) { const t = (i - 8) * 1.05; this.addPrint(c.x + Math.sin(yaw) * t, c.z + Math.cos(yaw) * t, yaw, i % 2 ? 1 : -1); } return true;
  }
  get agentPos() { return this.state === 'gone' ? null : this.pos; }
}
