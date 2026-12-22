// The Cocaine Bear of Edmonton. A grizzly that found something it should not have. It trembles constantly, like a chihuahua at the vet,
// its eyes are bloodshot and enormous, and its snout is dusted white. It wanders the streets sniffing, jittering and doing sudden sprints;
// as soon as you come close (or look at it for long) it charges at a ridiculous speed, zig-zagging. It never kills you: it shakes you
// like a chew toy, you wake up a few blocks away, and it has already forgotten. Shots and speed scare it off. Only lives in Edmonton.
import * as THREE from 'three';
import { giveBody, poseMonster } from './monsterBody.js';
import { rand, pick, wrapAngle } from '../core/utils.js';
import { MONSTERS } from '../data/monsters.js';
import { CX } from '../world/edmonton/layout.js';

function puffTexture() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.5, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

export class CocaineBear {
  constructor(game) {
    this.game = game; this.pos = new THREE.Vector3(); this.yaw = 0; this.state = 'gone'; this.timer = rand(30, 55); this.chaseCool = 45; this.st = {}; this.lbl = 'Cocaine Bear'; this.seen = false; this.dir = 0; this.burst = 0;
    giveBody(this, 'cocainebear'); this.flat = true;
    // little clouds of powder it sneezes out
    this.puffs = []; for (let i = 0; i < 6; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false })); m.visible = false; game.scene.add(m); this.puffs.push({ m, t: 99 }); }
  }
  get stats() { const s = this.game.stats; s.cocainebear ||= { seen: 0, caught: 0, escaped: 0, chased: 0, hits: 0 }; return s.cocainebear; }
  get P() { return MONSTERS.cocainebear.p; }
  reset() { this.hide(); this.timer = rand(30, 55); this.chaseCool = 45; }
  hide() { this.state = 'gone'; this.model.visible = false; for (const q of this.puffs) { q.t = 99; q.m.visible = false; } }
  // the shakes: the whole bear vibrates, harder when it runs
  shake(dt, sp, k, opt) {
    const t = performance.now() / 1000, m = this.model; poseMonster(this, dt, sp, opt);
    m.position.x += Math.sin(t * 61) * 0.02 * k; m.position.y += Math.abs(Math.sin(t * 47)) * 0.015 * k; m.position.z += Math.cos(t * 53) * 0.02 * k; m.rotation.set(Math.sin(t * 43) * 0.012 * k, this.yaw + Math.sin(t * 37) * 0.03 * k, Math.sin(t * 57) * 0.02 * k);
  }
  ghost(dt, x, y, z, yaw, sp) { // multiplayer: pose this never-updated copy where the other player's bear is
    this.model.visible = true; this.pos.set(x, y, z); this.yaw = yaw; this.shake(dt, sp, sp > 5 ? 2.2 : 1.2, { state: sp > 7 ? 'chase' : 'wander' });
  }
  open(x, z) { return this.game.regions?.C?.isOpen(x - CX, z); }
  canAppear() { const g = this.game, p = g.player; return this.body.ready && g.playing && !g.modal && g.regions?.inC && !p.interior && !g.tour?.active && !g.vehicles?.testDrive; }
  findSpot() {
    const p = this.game.player, pp = p.vehicle ? p.vehicle.pos : p.pos;
    for (let i = 0; i < 40; i++) { const a = rand(0, 6.28), d = rand(70, 140), x = pp.x + Math.sin(a) * d, z = pp.z + Math.cos(a) * d; if (this.open(x, z)) return new THREE.Vector3(x, 0, z); } return null;
  }
  appear() { const s = this.findSpot(); if (!s) return false; this.pos.copy(s); this.yaw = rand(0, 6.28); this.state = 'wander'; this.timer = rand(60, 100); this.seen = false; this.stare = 0; this.model.visible = true; return true; }
  // walks along streets: tries the heading, then slides along either axis
  step(dir, sp, dt) {
    const dx = Math.sin(dir) * sp * dt, dz = Math.cos(dir) * sp * dt, T = this.game.terrain;
    for (const [ax, az] of [[dx, dz], [dx, 0], [0, dz]]) { if (!ax && !az) continue; const nx = this.pos.x + ax, nz = this.pos.z + az; if (this.open(nx + Math.sign(ax) * 2.2, nz + Math.sign(az) * 2.2) && this.open(nx, nz)) { this.pos.x = nx; this.pos.z = nz; return true; } }
    return false;
  }
  puff() { const f = this.puffs.find((q) => q.t > 1.2); if (f) { f.t = 0; f.m.visible = true; this.body.headPos(f.m.position); f.m.position.x += Math.sin(this.yaw) * 0.5 + rand(-0.15, 0.15); f.m.position.z += Math.cos(this.yaw) * 0.5 + rand(-0.15, 0.15); f.m.position.y -= 0.1; } }
  update(dt) {
    const g = this.game, p = g.player; if (!g.playing) return;
    if (!g.regions?.inC) { if (this.state !== 'gone') this.hide(); return; }
    const pp = p.vehicle ? p.vehicle.pos : p.pos, tp = Math.hypot(pp.x - this.pos.x, pp.z - this.pos.z), S = this.stats;
    this.chaseCool = Math.max(0, this.chaseCool - dt);
    if (this.state === 'gone') { this.timer -= dt; if (this.timer <= 0) { if (!this.canAppear() || !this.appear()) this.timer = 10; } return; }
    if (!this.canAppear() && this.state !== 'chase' && this.state !== 'run') { this.hide(); this.timer = rand(40, 80); return; }
    this.timer -= dt; let sp = 0; const t = performance.now() / 1000;
    const e = p.eye || p.pos, cam = g.camera.getWorldDirection(new THREE.Vector3()); const head = this.pos.clone(); head.y += 1.8; const toY = head.clone().sub(e), dist = toY.length(); toY.normalize();
    const lookedAt = dist < 220 && cam.dot(toY) > 0.92;
    if (!this.seen && lookedAt && tp < 180) { this.seen = true; S.seen++; g.audio?.animal('bearroar', this.pos, 0.5); g.ui.subtitle(pick(['A grizzly is standing in the middle of the street, vibrating. It is not cold. Its eyes are the size of hockey pucks and bright red.', 'A bear is doing laps on the pavement, shaking like a chihuahua in a snowstorm. There is white powder all over its muzzle. That is not snow.', 'Something huge and brown is twitching at the end of the block. It looks at you with bloodshot eyes. It does not blink.']), 6); g.ui.note(S.seen === 1 ? 'You saw the Cocaine Bear! Stay far away... or get a photo.' : `Cocaine Bear sighting #${S.seen}!`, 'bad'); }
    if (this.state === 'wander') {
      // sniffing around: head-down shuffling, sudden sprints, a lot of trembling
      this.burst -= dt; if (this.burst <= 0) { this.burst = rand(0.8, 3); this.dir = this.yaw + rand(-2.4, 2.4); this.fast = Math.random() < 0.35; }
      this.yaw += wrapAngle(this.dir - this.yaw) * Math.min(1, dt * 6); sp = this.fast ? 8 : 1.6; if (!this.step(this.yaw, sp, dt)) this.burst = 0;
      if (Math.random() < dt * 3) this.puff();
      if (lookedAt) this.stare += dt; else this.stare = Math.max(0, this.stare - dt);
      if ((tp < this.P.close || this.stare > 3.5) && this.chaseCool <= 0 && g.settings?.bigfootChase !== false) this.startChase();
      else if (this.timer <= 0 || tp > 320) { this.hide(); this.timer = rand(this.P.away[0], this.P.away[1]); return; }
    } else if (this.state === 'chase') {
      const ang = Math.atan2(pp.x - this.pos.x, pp.z - this.pos.z); this.zig = (this.zig ?? 0) - dt; if (this.zig <= 0) { this.zig = rand(0.25, 0.7); this.off = rand(-0.7, 0.7); }
      this.dir = ang + this.off * Math.min(1, tp / 25); this.yaw += wrapAngle(this.dir - this.yaw) * Math.min(1, dt * 9); sp = this.P.sp; this.step(this.yaw, sp, dt); if (Math.random() < dt * 8) this.puff();
      const vspd = p.vehicle ? Math.abs(p.vehicle.speed) : 0;
      if (tp < 2.6) { this.caught(); return; }
      if (this.timer <= 0 || tp > 160 || vspd > 14) { this.chaseOver(vspd > 14 ? 'drove' : 'tired'); return; }
    } else if (this.state === 'run') {
      this.yaw += wrapAngle(this.dir - this.yaw) * Math.min(1, dt * 5); sp = 9; if (!this.step(this.yaw, sp, dt)) this.dir += 1.2; if (this.timer <= 0 || tp > 240) { this.hide(); this.timer = rand(this.P.away[0], this.P.away[1]); return; }
    }
    // the shakes
    this.st.speed = sp; this.shake(dt, sp, this.state === 'chase' || this.state === 'run' ? 2.2 : 1.2, { roar: this.roarNow, jaw: this.state === 'chase' ? 0.7 : 0.15 + 0.15 * Math.sin(t * 9) }); this.roarNow = 0;
    for (const q of this.puffs) { if (q.t < 1.2) { q.t += dt; q.m.position.y += dt * 0.5; q.m.scale.setScalar(0.25 + q.t * 0.9); q.m.material.opacity = 0.75 * (1 - q.t / 1.2); } else q.m.visible = false; }
    this.roarT = (this.roarT ?? 3) - dt; if (this.roarT <= 0 && tp < 120) { this.roarT = this.state === 'chase' ? rand(1.8, 3) : rand(6, 12); this.roarNow = 0.9; g.audio?.animal('bearroar', this.pos, this.state === 'chase' ? 1.2 : 0.55); }
    if (this.state === 'chase' && tp < 30) g.audio?.animal('heartbeat', null, 0.5 * (1 - tp / 30));
  }
  startChase() {
    const g = this.game; this.state = 'chase'; this.timer = rand(28, 40); this.chaseCool = rand(60, 120); this.stats.chased++;
    g.audio?.animal('bearroar', this.pos, 1.4); g.audio?.animal('heartbeat', null, 0.8);
    g.ui.subtitle(pick(['The bear freezes for exactly one second. Then its jaw drops open, froth flying, and it comes down the street at you, zig-zagging on legs that should not move that fast. RUN!', 'It screams, a sound halfway between a bear and a smoke alarm, and the bloodshot eyes lock onto YOU. Teeth first, it comes straight at you. RUN!']), 5);
    g.ui.note('The Cocaine Bear is chasing you! Sprint, drive off, or shoot to scare it away.', 'bad');
  }
  chaseOver(how) { const g = this.game; this.stats.escaped++; this.state = 'run'; this.timer = 14; this.dir = this.yaw + Math.PI;
    g.ui.subtitle(how === 'drove' ? 'You floor it. In the mirror the bear skids to a stop, shakes violently, and tries to eat a parking meter.' : 'It skids to a halt, loses interest, shakes itself like a wet dog and wanders off sniffing the curb.', 5); g.ui.note(`You escaped the Cocaine Bear! (Escapes: ${this.stats.escaped})`, 'good'); }
  caught() {
    const g = this.game, p = g.player, S = this.stats; S.caught++; g.audio?.animal('bearroar', this.pos, 1.6);
    const dmg = { easy: 12, normal: 22, realistic: 32 }[g.settings?.difficulty || 'easy'] || 12; const amt = Math.min(dmg, p.health - 10); if (amt > 0) g.survival?.damage(amt, 'bear');
    const back = this.yaw; this.state = 'run'; this.timer = 12; this.dir = back + Math.PI; g.ui.fade(1);
    setTimeout(() => {
      if (p.vehicle) g.vehicles.exit(true); const x = p.pos.x + Math.sin(back) * 18, z = p.pos.z + Math.cos(back) * 18; const ok = this.open(x, z); p.teleport(ok ? x : p.pos.x, ok ? z : p.pos.z, back + Math.PI); p.pitch = -0.2; p.stamina = 0; g.ui.fade(0);
      g.ui.subtitle('It hugs you, vibrating at roughly the frequency of a phone on a table, then shakes you like a chew toy and drops you on the curb. You are covered in white powder and bear drool. It already seems to have forgotten you exist.', 8);
      g.ui.note(`The Cocaine Bear got you! (${S.caught} time${S.caught > 1 ? 's' : ''})`, 'bad');
    }, 800);
  }
  onShot(origin, dir) {
    if (this.state === 'gone') return; const g = this.game; const c = this.pos.clone(); c.y += 1.5; const v = c.clone().sub(origin), t = v.dot(dir), miss = t > 0 ? v.addScaledVector(dir, -t).length() : 99, dist = c.distanceTo(origin);
    if (miss < 1.4 && dist < 300) { g.audio?.animal('bearroar', this.pos, 1.3); this.state = 'run'; this.timer = 14; this.dir = Math.atan2(this.pos.x - origin.x, this.pos.z - origin.z); this.stats.hits++; setTimeout(() => g.ui.subtitle('A hit! It sneezes a cloud of white powder, shrieks, and bolts down an alley still vibrating. It seems to barely feel it.', 6), 300); }
    else if (this.state === 'chase' && miss < 6) { this.state = 'run'; this.timer = 10; this.dir = this.yaw + Math.PI; setTimeout(() => g.ui.subtitle('The shot cracks past its ear. It flinches, shakes itself all over and scrambles away.', 5), 300); }
  }
}
