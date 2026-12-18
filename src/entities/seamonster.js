// The Kraken-Eel of Driftwood Bay: a sixty-foot sea serpent the locals call "Old Gnash".
// It only lives out past the shelf (deep sea, well off the beach). It stalks you as a line of dark humps and a V of wake,
// then surfaces, rears its neck, and lunges at your boat or at you in the water. A miss crashes it back into the sea.
// Shoot it (head shots hurt most) or let the deckhand on the Seahaven yacht work the harpoon gun. Hurt it enough and it
// dives and leaves you alone for a good while; kill it and the harbour pays a bounty and you keep a tooth.
import * as THREE from 'three';
import { rand, clamp, wrapAngle, lerp } from '../core/utils.js';

const N = 24, NECK = 7, SP = 1.25;
const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const dirName = (dx, dz) => DIRS[((Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) % 8) + 8) % 8];

function build() {
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0x2c5a5c, roughness: 0.55, metalness: 0.1 });
  const belly = new THREE.MeshStandardMaterial({ color: 0x9fb8a4, roughness: 0.7 });
  const fin = new THREE.MeshStandardMaterial({ color: 0x7a2a2a, roughness: 0.6, side: THREE.DoubleSide });
  const bone = new THREE.MeshStandardMaterial({ color: 0xe8e4d2, roughness: 0.5 });
  const eyeM = new THREE.MeshStandardMaterial({ color: 0xffd34a, emissive: 0xffa800, emissiveIntensity: 1.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x120a0c, roughness: 0.9 });
  const geo = new THREE.SphereGeometry(1, 14, 10), cone = new THREE.ConeGeometry(0.16, 0.7, 5);
  const segs = [];
  for (let i = 0; i < N; i++) {
    const m = new THREE.Mesh(geo, skin); m.castShadow = true; root.add(m);
    const bl = new THREE.Mesh(geo, belly); bl.position.set(0, -0.35, 0.05); bl.scale.set(0.8, 0.6, 0.9); m.add(bl);
    if (i >= 2) { const sp = new THREE.Mesh(cone, fin); sp.position.set(0, 0.95, 0); sp.scale.set(0.5, 1 + (i % 3) * 0.3, 1.8); m.add(sp); }
    segs.push(m);
  }
  const head = new THREE.Group(); root.add(head);
  const skull = new THREE.Mesh(geo, skin); skull.scale.set(0.8, 0.7, 1.35); skull.castShadow = true; head.add(skull);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.35, 0.1); head.add(jaw);
  const jawM = new THREE.Mesh(geo, belly); jawM.scale.set(0.62, 0.22, 1.2); jawM.position.set(0, 0, 0.8); jaw.add(jawM);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 1.7), dark); mouth.position.set(0, -0.28, 0.9); head.add(mouth);
  const toothG = new THREE.ConeGeometry(0.05, 0.38, 5);
  for (let i = 0; i < 9; i++) { const z = 0.2 + i * 0.17; for (const sd of [-1, 1]) { const up = new THREE.Mesh(toothG, bone); up.position.set(sd * 0.4, -0.26, z); up.rotation.x = Math.PI; head.add(up); const lo = new THREE.Mesh(toothG, bone); lo.position.set(sd * 0.34, 0.02, z + 0.06); jaw.add(lo); } }
  for (const sd of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), eyeM); eye.position.set(sd * 0.62, 0.3, 0.55); head.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.3), skin); brow.position.set(sd * 0.62, 0.5, 0.55); brow.rotation.z = -sd * 0.4; head.add(brow);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 1.1, 6), bone); horn.position.set(sd * 0.55, 0.65, -0.35); horn.rotation.set(-1.1, 0, -sd * 0.5); head.add(horn);
    const frill = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5), fin); frill.position.set(sd * 0.85, 0.15, -0.4); frill.rotation.set(0, sd * 1.2, 0); head.add(frill);
    const nos = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), dark); nos.position.set(sd * 0.14, 0.22, 1.5); head.add(nos);
  }
  const tailFin = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), fin); tailFin.rotation.x = -Math.PI / 2; root.add(tailFin);
  root.userData = { segs, head, jaw, tailFin };
  return root;
}

export class SeaMonster {
  constructor(game) {
    this.game = game; this.group = build(); this.group.visible = false; game.scene.add(this.group);
    this.hp = 100; this.state = 'away'; this.cool = 110; this.expose = 0; this.exposeNeed = rand(25, 60); this.t = 0;
    this.head = new THREE.Vector3(); this.yaw = 0; this.neckUp = 0; this.swim = 0; this.sink = 0; this.bites = 0; this.stateT = 0;
    this.sp = []; for (let i = 0; i < N + 1; i++) this.sp.push(new THREE.Vector3()); this.rad = []; this.wl = 0; this.hurtT = 0;
    this.target = new THREE.Vector3(); this.commit = new THREE.Vector3(); this.agentPos = null; this.kills = 0; this.grudge = 0; this.hurtThisFight = false; this.awayT = 0; // it holds grudges: hurt it and it returns sooner and bites harder
  }
  reset() { this.hide(); this.state = 'away'; this.cool = 110; this.expose = 0; this.hp = 100; }
  hide() { this.group.visible = false; this.state = 'away'; this.agentPos = null; }
  get active() { return this.state !== 'away'; }
  get surfaced() { return this.group.visible && (this.state === 'strike' || this.state === 'lunge' || this.state === 'recoil' || this.state === 'stalk' && this.swim > 0.5); }

  // the thing it hunts: your boat, or you in the water
  prey() {
    const g = this.game, p = g.player, v = p.vehicle;
    if (v && v.isBoat) return { pos: v.pos, vel: v.vel || { x: 0, z: 0 }, v, r: v.def.L / 2 + 3.2 };
    const T = g.terrain, wl = T.waterLevelAt(p.pos.x, p.pos.z);
    if (!v && wl > -1e8 && T.rawDepth(p.pos.x, p.pos.z) > 1.0 && p.pos.y < wl + 0.6) return { pos: p.pos, vel: { x: 0, z: 0 }, v: null, r: 4.2 };
    return null;
  }
  inDeep(x, z) { const T = this.game.terrain; return T.seaU(x, z) > 100 && T.rawDepth(x, z) > 8; }

  update(dt) {
    const g = this.game, T = g.terrain, p = g.player; this.t += dt; this.hurtT = Math.max(0, this.hurtT - dt);
    const prey = this.prey();
    if (this.state === 'away') {
      this.cool -= dt; this.awayT += dt; if (this.awayT > 600 && this.grudge > 0) { this.grudge--; this.awayT = 0; }
      if (prey && this.inDeep(prey.pos.x, prey.pos.z)) this.expose += dt; else this.expose = Math.max(0, this.expose - dt * 2);
      if (this.cool <= 0 && this.expose > this.exposeNeed && prey && !g.modal) this.spawn(prey);
      return;
    }
    this.stateT += dt; this.wl = T.waterLevelAt(this.head.x, this.head.z); if (!(this.wl > -1e8)) this.wl = 0;
    if (!prey && this.state !== 'dying' && this.state !== 'flee') { this.dive('The water goes quiet. Whatever it was has lost interest.'); }
    const pv = prey ? prey.pos : this.target;
    const dx = pv.x - this.head.x, dz = pv.z - this.head.z, dist = Math.hypot(dx, dz);
    const want = Math.atan2(dx, dz);
    if (this.state === 'stalk') {
      this.swim = clamp(this.swim + dt * 0.8, 0, 1); this.neckUp = Math.max(0, this.neckUp - dt * 0.7); this.sink = Math.max(0, this.sink - dt * 2);
      // circle at ~34 m, then close in
      const circ = this.stateT < this.stalkFor ? 34 : 6;
      const ang = Math.atan2(this.head.x - pv.x, this.head.z - pv.z) + 0.35 * dt * (this.circDir || 1);
      const tx = pv.x + Math.sin(ang) * circ, tz = pv.z + Math.cos(ang) * circ, ex = tx - this.head.x, ez = tz - this.head.z, el = Math.hypot(ex, ez) || 1;
      const sp = this.stateT < this.stalkFor ? 8.5 : 12; this.yaw += wrapAngle(Math.atan2(ex, ez) - this.yaw) * Math.min(1, dt * 1.6);
      this.head.x += Math.sin(this.yaw) * Math.min(sp, el * 2) * dt; this.head.z += Math.cos(this.yaw) * Math.min(sp, el * 2) * dt;
      if (this.stateT > this.stalkFor && dist < 30) this.beginStrike(prey);
      if (!this.inDeep(this.head.x, this.head.z) && T.seaU(this.head.x, this.head.z) < 40) this.dive('The humps slide back out to deep water.');
    } else if (this.state === 'strike') { // rear up, roar, aim
      this.swim = 1; this.neckUp = clamp(this.neckUp + dt * 1.1, 0, 1); this.yaw += wrapAngle(want - this.yaw) * Math.min(1, dt * 3);
      if (this.neckUp >= 1 && this.stateT > 1.5) { this.state = 'lunge'; this.stateT = 0; const lead = dist / 20; this.commit.set(pv.x + (prey?.vel.x || 0) * lead * 0.9, 0, pv.z + (prey?.vel.z || 0) * lead * 0.9); g.audio?.animal('roar', this.head, 1.6); }
    } else if (this.state === 'lunge') {
      const cx = this.commit.x - this.head.x, cz = this.commit.z - this.head.z, cl = Math.hypot(cx, cz) || 1, sp = 21;
      this.yaw += wrapAngle(Math.atan2(cx, cz) - this.yaw) * Math.min(1, dt * 6);
      this.head.x += cx / cl * Math.min(sp * dt, cl); this.head.z += cz / cl * Math.min(sp * dt, cl);
      this.neckUp = lerp(this.neckUp, clamp(cl / 12, 0.25, 1), dt * 4);
      if (prey && Math.hypot(this.head.x - pv.x, this.head.z - pv.z) < prey.r) this.bite(prey);
      else if (cl < 1.2) { // missed: crash into the sea
        g.audio?.splash(this.head); g.audio?.crash?.(0.35, this.head); this.splash(this.head.x, this.head.z, 7);
        if (prey) g.ui.subtitle('It misses! Jaws snap shut on empty sea and the wave rocks you.', 3.5);
        this.state = 'recoil'; this.stateT = 0;
      }
      if (this.stateT > 4) { this.state = 'recoil'; this.stateT = 0; }
    } else if (this.state === 'recoil') {
      this.neckUp = Math.max(0, this.neckUp - dt * 0.9); this.head.x -= Math.sin(this.yaw) * 4 * dt; this.head.z -= Math.cos(this.yaw) * 4 * dt;
      if (this.stateT > 2.4) { if (this.bites >= 3 || this.hp < 40) this.dive('It sinks away, snarling. You may have a while before it comes back.'); else { this.state = 'stalk'; this.stateT = 0; this.stalkFor = rand(7, 12); this.circDir = Math.random() < 0.5 ? 1 : -1; } }
    } else if (this.state === 'flee') {
      this.neckUp = Math.max(0, this.neckUp - dt * 0.6); this.sink = clamp(this.sink + dt * 2.2, 0, 7);
      this.head.x += Math.sin(this.yaw) * 10 * dt; this.head.z += Math.cos(this.yaw) * 10 * dt;
      if (this.sink >= 6.5) { this.hide(); this.cool = rand(220, 340) * (g.settings?.difficulty === 'easy' ? 1.4 : 1) * (1 - 0.2 * this.grudge); this.awayT = 0; this.expose = 0; this.exposeNeed = rand(30, 80); this.hp = 100; this.bites = 0; }
    } else if (this.state === 'dying') {
      this.neckUp = clamp(0.6 + Math.sin(this.t * 7) * 0.3 - this.stateT * 0.12, 0, 1); this.sink = clamp(this.stateT * 0.9 - 1.5, 0, 8);
      if (Math.random() < dt * 4) this.splash(this.head.x + rand(-4, 4), this.head.z + rand(-4, 4), 4);
      if (this.sink >= 7.5) { this.hide(); this.cool = 700; this.expose = 0; this.hp = 100; this.bites = 0; }
    }
    if (this.state !== 'away') { this.layout(dt); this.agentPos = this.head; }
  }

  spawn(prey) {
    const g = this.game, T = g.terrain;
    for (let k = 0; k < 24; k++) {
      const a = Math.random() * Math.PI * 2, d = rand(85, 125), x = prey.pos.x + Math.sin(a) * d, z = prey.pos.z + Math.cos(a) * d;
      if (!this.inDeep(x, z)) continue;
      this.head.set(x, 0, z); this.yaw = Math.atan2(prey.pos.x - x, prey.pos.z - z); this.state = 'stalk'; this.stateT = 0; this.stalkFor = rand(14, 24) * (1 - 0.18 * this.grudge); this.circDir = Math.random() < 0.5 ? 1 : -1;
      this.swim = 0; this.neckUp = 0; this.sink = 3; this.bites = 0; this.hp = 100; this.hurtThisFight = false; this.group.visible = true; this.layout(0.016);
      g.audio?.animal('roar', this.head, 0.7);
      g.ui.subtitle(`${this.grudge ? 'It remembers you. ' : ''}Something enormous is moving under the water to the ${dirName(x - prey.pos.x, z - prey.pos.z)}... a long line of dark humps and a V of wake.`, 7);
      if (prey.v?.def.style === 'yacht') setTimeout(() => g.yachting?.say('Mack: Skipper! Old Gnash! I\'ve got the harpoon loaded. Keep her steady!', 6), 2500);
      return;
    }
    this.cool = 30; // no deep water around: try later
  }
  beginStrike(prey) { this.state = 'strike'; this.stateT = 0; this.neckUp = Math.max(this.neckUp, 0.05); this.target.copy(prey.pos); this.splash(this.head.x, this.head.z, 6); this.game.audio?.animal('roar', this.head, 1.3); this.game.ui.subtitle('It surfaces ahead of you and rears up out of the sea. Brace!', 4); }

  bite(prey) {
    const g = this.game, diff = g.settings?.difficulty || 'normal', k = { easy: 0.6, normal: 1, realistic: 1.5 }[diff] ?? 1;
    this.bites++; this.state = 'recoil'; this.stateT = 0; g.audio?.crash?.(0.9, this.head); g.audio?.animal('roar', this.head, 1.4); this.splash(this.head.x, this.head.z, 9);
    const v = prey.v;
    if (v) {
      const big = v.def.mass > 2500, yacht = v.def.style === 'yacht';
      const hullHit = Math.round((big ? 11 : 24) * k * (yacht ? 0.7 : 1) * (1 + 0.2 * this.grudge)); v.cond = Math.max(0, v.cond - hullHit);
      const ax = v.pos.x - this.head.x, az = v.pos.z - this.head.z, al = Math.hypot(ax, az) || 1; if (v.vel) { v.vel.x += ax / al * (big ? 2.5 : 6); v.vel.z += az / al * (big ? 2.5 : 6); }
      const hurt = (big ? 5 : 16) * k; g.survival?.damage(hurt * (1 + (diff === 'realistic' ? 0.5 : 0)), 'seamonster');
      g.ui.subtitle(big ? `WHAM! The jaws crash into the hull. ${v.def.name} condition ${Math.round(v.cond)}%.` : `CRUNCH! It rips a chunk out of your ${v.def.name.split(' ')[0]}! Condition ${Math.round(v.cond)}%.`, 4);
    } else {
      g.survival?.damage({ easy: 14, normal: 24, realistic: 34 }[diff] ?? 24, 'seamonster');
      g.ui.subtitle('The jaws close on you and shake. Then it lets go and you are thrashing in the black water!', 4);
    }
  }

  dive(msg) { if (this.state === 'flee' || this.state === 'dying') return; this.state = 'flee'; this.stateT = 0; if (msg) this.game.ui.subtitle(msg, 5); }
  splash(x, z, s) { const g = this.game, y = this.wl || 0; g.wakes?.spawn(x, y, z, s * 0.4, s * 1.8, 2.4, 0.6); g.wakes?.spawn(x, y, z, s * 0.2, s * 1.1, 1.6, 0.5); }

  // ---- being shot or harpooned
  hit(a, b) { // segment a->b against the visible body spheres; returns {t, point, head}
    if (!this.group.visible || this.state === 'away') return null; const wl = this.wl; let best = null; const d = b.clone().sub(a), L2 = d.lengthSq() || 1;
    for (let i = 0; i <= N; i++) {
      const c = this.sp[i], r = (this.rad[i] || 0.8) * 1.05; if (c.y < wl - 0.3) continue;
      const t = clamp(c.clone().sub(a).dot(d) / L2, 0, 1), q = a.clone().addScaledVector(d, t); if (q.distanceTo(c) < r && (!best || t < best.t)) best = { t, point: q, head: i <= 1 };
    }
    return best;
  }
  shot(h, energy, origin) { this.damage(energy * 30 * (h.head ? 2.2 : 1), h.head, origin); }
  damage(amt, head, origin) {
    const g = this.game; if (this.state === 'dying' || this.state === 'flee') return; this.hp -= amt; this.hurtT = 0.5; if (!this.hurtThisFight) { this.hurtThisFight = true; this.grudge = Math.min(3, this.grudge + 1); this.awayT = 0; }
    g.audio?.animal('roar', this.head, 0.9);
    g.ui.subtitle(head ? 'A solid hit to the head! It screams.' : 'You hit it. The thick hide takes it.', 2.5);
    if (this.hp <= 0) this.kill();
    else if (this.hp < 38 && this.state !== 'recoil') { this.state = 'recoil'; this.stateT = 0; this.bites = 9; }
    else if (this.state === 'stalk' && this.stateT > 3) { this.stateT = this.stalkFor; }
  }
  kill() {
    const g = this.game; this.state = 'dying'; this.stateT = 0; this.kills++; this.grudge = 0; g.stats.seaMonster = (g.stats.seaMonster || 0) + 1;
    g.audio?.animal('roar', this.head, 1.8); g.ui.subtitle('It thrashes, rolls and sinks. Old Gnash is finished. The sea goes flat and quiet.', 7);
    g.economy.earn(2500, 'Driftwood Harbour bounty'); g.shop?.give?.('serpent_tooth'); g.ui.note('Harbour bounty $2,500 paid. A tooth bobs up next to the boat, you scoop it out of the water.', 'good');
  }

  // ---- body: neck rises from the water, body is a line of humps that rise and fall
  layout(dt) {
    const U = this.group.userData, y0 = this.wl || 0, fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const wave = (s, amp) => Math.sin(s * 0.5 - this.t * 2.4) * amp;
    const base = new THREE.Vector3(this.head.x - fwd.x * (NECK * SP * 0.55), y0 - 0.5 - this.sink, this.head.z - fwd.z * (NECK * SP * 0.55));
    const hy = y0 + 0.5 + this.neckUp * 6.2 - this.sink;
    const headPos = new THREE.Vector3(this.head.x, hy, this.head.z);
    // neck: head down to base along an arc that bulges backward when risen
    for (let i = 0; i < NECK; i++) {
      const u = i / (NECK - 1), p = this.sp[i], arch = Math.sin(u * Math.PI) * 1.4 * this.neckUp;
      p.set(lerp(headPos.x, base.x, u) - fwd.x * arch * 0.3, lerp(headPos.y, base.y, Math.pow(u, 0.8)) + arch, lerp(headPos.z, base.z, u) - fwd.z * arch * 0.3);
      this.rad[i] = lerp(0.5, 0.95, u);
    }
    // humped back, tapering to the tail
    for (let i = NECK; i <= N; i++) {
      const s = (i - NECK + 1) * SP, p = this.sp[i], lat = Math.sin(s * 0.45 - this.t * 1.8) * 0.9 * Math.min(1, s / 3);
      const hump = Math.max(0, wave(s, 1.0) + 0.15) * this.swim * 2.2;
      p.set(base.x - fwd.x * s - fwd.z * lat, y0 - 1.0 + hump + 0.7 * this.swim - this.sink, base.z - fwd.z * s + fwd.x * lat);
      this.rad[i] = Math.max(0.35, 1.45 * (1 - Math.pow((i - NECK) / (N - NECK + 3), 1.4)));
    }
    for (let i = 0; i < N; i++) {
      const m = U.segs[i], a = this.sp[i + 1] ?? this.sp[i], b = this.sp[i]; m.position.copy(i < NECK ? this.sp[i + 1] : this.sp[i + 1] ?? this.sp[i]); const r = this.rad[i + 1] ?? this.rad[i]; m.scale.set(r, r * 0.9, r * 1.15);
      m.lookAt(m.position.x + (i > 0 ? this.sp[i].x - this.sp[i + 1].x : fwd.x), m.position.y + (i > 0 ? this.sp[i].y - this.sp[i + 1].y : 0), m.position.z + (i > 0 ? this.sp[i].z - this.sp[i + 1].z : fwd.z));
      m.visible = m.position.y > y0 - r * 1.1 - 0.5;
    }
    const h = U.head; h.position.copy(this.sp[0]); const nk = this.sp[1], nl = new THREE.Vector3().subVectors(this.sp[0], nk);
    h.lookAt(h.position.x + fwd.x * 2 + nl.x * 0.4, h.position.y + nl.y * 0.15 - this.neckUp * (this.state === 'lunge' ? 1.6 : 0.4), h.position.z + fwd.z * 2 + nl.z * 0.4); h.scale.setScalar(1.1);
    U.jaw.rotation.x = (this.state === 'strike' || this.state === 'lunge' ? 0.55 + Math.sin(this.t * 8) * 0.06 : 0.12); h.visible = this.sp[0].y > y0 - 1.1;
    const tail = this.sp[N]; U.tailFin.position.set(tail.x, Math.max(tail.y, y0 - 0.4), tail.z); U.tailFin.rotation.z = this.yaw; U.tailFin.visible = tail.y > y0 - 0.9;
    // wake behind the head and along the humps
    this._wk = (this._wk || 0) - dt; if (this._wk <= 0 && this.swim > 0.2) { this._wk = 0.5; this.game.wakes?.spawn(this.head.x - fwd.x * 2, y0, this.head.z - fwd.z * 2, 1.2, 4.2, 2.4, 0.35); }
  }
}
