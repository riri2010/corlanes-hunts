// First-person player controller: walking, stances, stamina, footsteps, noise footprint.
import * as THREE from 'three';
import { clamp, lerp, damp } from '../core/utils.js';

export class Player {
  constructor(game) {
    this.game = game;
    this.pos = new THREE.Vector3(40, 0, 238);
    this.vel = new THREE.Vector3();
    this.yaw = Math.PI; this.pitch = 0; // facing north (-z) toward Corlanes
    this.stance = 'stand'; this.eyeH = 1.68; this.onGround = true; this.stalk = false;
    this.stamina = 100; this.health = 100; this.noise = 0; this.speed = 0; this.bob = 0; this.stepAcc = 0;
    this.held = null; this.vehicle = null; this.stand = null; this.blind = null; this.interior = null; this.surface = 'grass';
    this.sway = new THREE.Vector2(); this.recoil = 0; this.zoom = 1; this.heart = 70; this.wet = 0; this.drag = null;
    this.radius = 0.33;
  }
  get eye() { return new THREE.Vector3(this.pos.x, this.pos.y + this.eyeH, this.pos.z); }
  forward() { return new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  teleport(x, z, yaw) { this.pos.set(x, this.game.physics.groundHeight(x, z, 1e5) + 0.05, z); this.vel.set(0, 0, 0); if (yaw !== undefined) this.yaw = yaw; this.stand = null; }

  look(dt) {
    const inp = this.game.input; const s = 0.0022 * (this.game.settings.sensitivity || 1) / Math.max(1, this.zoom * 0.8);
    this.yaw -= inp.mouse.dx * s; this.pitch -= inp.mouse.dy * s;
    this.pitch = clamp(this.pitch, -1.5, 1.5);
  }

  update(dt) {
    const g = this.game, inp = g.input, phys = g.physics, T = g.terrain;
    if (this.vehicle) return;
    this.look(dt);
    if (this.held) { this.pos.copy(this.held.pos); this.vel.set(0, 0, 0); this.speed = this.noise = 0; this.onGround = true; this.eyeH = damp(this.eyeH, 1.6, 6, dt); this.updateCamera(dt); return; } // the aliens have you
    if (this.stand) { // seated in a tree stand / blind: limited movement
      this.pos.copy(this.stand.seat); this.stance = 'crouch'; this.eyeH = damp(this.eyeH, this.stand.eye || 1.15, 8, dt);
      this.noise = damp(this.noise, 0.02, 4, dt); this.speed = 0;
      if (inp.hit('KeyE') && !g.interact?.target) { this.leaveStand(); }
      this.updateCamera(dt); return;
    }
    // stance
    if (inp.hit('KeyC')) this.stance = this.stance === 'crouch' ? 'stand' : 'crouch';
    if (inp.hit('KeyZ')) this.stance = this.stance === 'prone' ? 'stand' : 'prone';
    if (inp.hit('KeyX')) { this.stalk = !this.stalk; g.ui?.note(this.stalk ? 'Stalking pace (quiet)' : 'Normal pace', 'info'); }
    const targetEye = this.stance === 'stand' ? 1.68 : this.stance === 'crouch' ? 1.08 : 0.38;
    this.eyeH = damp(this.eyeH, targetEye, this.stance === 'prone' ? 3.5 : this.eyeH < 0.7 ? 4.5 : 10, dt); // getting down on your belly takes a moment

    // movement input
    let mx = 0, mz = 0;
    if (inp.down('KeyW')) mz -= 1; if (inp.down('KeyS')) mz += 1; if (inp.down('KeyA')) mx -= 1; if (inp.down('KeyD')) mx += 1;
    const len = Math.hypot(mx, mz); if (len > 0) { mx /= len; mz /= len; }
    const enc = g.inventory ? g.inventory.encumbrance() : 0; // 0..
    let sp = this.stance === 'stand' ? (this.stalk ? 1.7 : 3.6) : this.stance === 'crouch' ? (this.stalk ? 1.1 : 2.1) : 0.75;
    const wantSprint = inp.down('ShiftLeft') && this.stance === 'stand' && mz < 0 && this.stamina > 1 && enc < 1 && !(g.hunting && g.hunting.aiming);
    if (wantSprint) sp = 7.6;
    const crawling = this.stance === 'prone' && len > 0; const sneak = this.stance === 'crouch' && len > 0; this.hurry = (crawling || sneak) && inp.down('ShiftLeft') && this.stamina > 5 && !g.hunting?.aiming; if (sneak && this.hurry) sp = 3.4; // crouched: X creeps, Shift scoots
    if (this.stance === 'prone') { if (this.hurry) sp = 1.25; sp *= 0.45 + 1.1 * Math.sin(this.crawlPh || 0) ** 2; if (this.eyeH > 0.7) sp *= 0.25; }
    if (this.drag) sp = Math.min(sp, 1.5);
    if (enc > 1) sp *= enc > 1.5 ? 0.35 : 0.65;
    if (g.hunting && g.hunting.aiming) sp *= 0.5;
    const set = this.interior?.set ? this.interior : null, depth = set ? 0 : T.waterDepth(this.pos.x, this.pos.z); // set: a story place far above the map
    const hasWaders = g.inventory?.isWearing('waders');
    if (depth > 0.35) sp *= hasWaders ? 0.75 : 0.5;
    // slope
    const fwdX = -Math.sin(this.yaw), fwdZ = -Math.cos(this.yaw);
    const wx = (fwdX * -mz) + (Math.cos(this.yaw) * mx), wz = (fwdZ * -mz) + (-Math.sin(this.yaw) * mx);
    if (len > 0 && !set) {
      const ahead = T.heightAt(this.pos.x + wx * 1.5, this.pos.z + wz * 1.5) - T.heightAt(this.pos.x, this.pos.z);
      const slope = ahead / 1.5; if (slope > 0.25) sp *= clamp(1 - (slope - 0.25) * 1.2, 0.2, 1);
      if (slope > 1.1 && !this.interior) sp *= 0.1; // cliffs
    }
    const accel = this.onGround ? 12 : 2;
    this.vel.x = damp(this.vel.x, wx * sp, accel, dt); this.vel.z = damp(this.vel.z, wz * sp, accel, dt);
    // stamina
    if (crawling && this.speed > 0.1) { this.stamina = Math.max(0, this.stamina - (this.hurry ? 7 : 1.2) * dt); this.heart = Math.min(130, this.heart + (this.hurry ? 10 : 2) * dt); }
    else if (sneak && this.hurry) { this.stamina = Math.max(0, this.stamina - 5 * dt); this.heart = Math.min(120, this.heart + 8 * dt); }
    else if (wantSprint && len > 0) { this.stamina = Math.max(0, this.stamina - 11 * dt); this.heart = Math.min(160, this.heart + 22 * dt); }
    else { this.stamina = Math.min(100 * (g.survival ? g.survival.staminaCap() : 1), this.stamina + 9 * dt); this.heart = damp(this.heart, len > 0 ? 85 : 68, 0.25, dt); }
    // jump
    if (inp.hit('Space') && this.onGround && this.stance === 'stand' && this.stamina > 8 && depth < 0.8) { this.vel.y = 4.4; this.onGround = false; this.stamina -= 6; }
    else if (inp.hit('Space') && this.stance !== 'stand') this.stance = 'stand';
    this.vel.y -= 20 * dt;
    const prevY = this.pos.y;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; this.pos.y += this.vel.y * dt;
    // collisions
    const h = this.stance === 'stand' ? 1.75 : this.stance === 'crouch' ? 1.2 : 0.5;
    if (set) set.keep(this.pos, this.radius); else phys.resolve(this.pos, this.radius, h);
    if (!this.game.regions?.clampPos(this.pos, 12)) { const half = T.half - 12; this.pos.x = clamp(this.pos.x, -half, half); this.pos.z = clamp(this.pos.z, -half, half); }
    // ground
    let ground = set ? set.y : phys.groundHeight(this.pos.x, this.pos.z, Math.max(this.pos.y, prevY));
    const wl = set ? -Infinity : T.waterLevelAt(this.pos.x, this.pos.z);
    const swimFloor = wl - 1.35;
    if (wl > -Infinity && ground < swimFloor) ground = swimFloor; // wading/swimming at surface
    if (this.pos.y <= ground || (this.onGround && this.pos.y - ground < 0.45 && this.vel.y <= 0)) {
      if (!this.onGround && this.vel.y < -11) { g.survival?.damage((-this.vel.y - 11) * 9, 'fall'); }
      this.pos.y = ground; this.vel.y = 0; this.onGround = true;
    } else this.onGround = false;
    this.wet = depth > 0.6 && !hasWaders ? Math.min(1, this.wet + dt * 0.5) : this.wet;

    // environment state
    this.interior = phys.insideInterior(this.pos.x, this.pos.z, this.pos.y);
    this.surface = this.interior ? this.interior.floor : depth > 0.08 ? 'water' : T.surfaceAt(this.pos.x, this.pos.z);
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    // footsteps
    if (this.stance === 'prone' && this.speed > 0.05) { // hand over hand: one pull per half cycle, each with a drag and rustle
      const before = Math.floor((this.crawlPh || 0) / Math.PI); this.crawlPh = (this.crawlPh || 0) + this.speed * dt * Math.PI * 2 / 1.0;
      if (Math.floor(this.crawlPh / Math.PI) !== before) { g.audio?.footstep(this.surface, this.hurry ? 0.55 : 0.3); g.audio?.cloth?.(); }
    } else if (this.onGround && this.speed > 0.3) {
      this.stepAcc += this.speed * dt; const stride = this.speed > 5.5 ? 1.6 : this.stance === 'stand' ? 0.95 : 0.7;
      if (this.stepAcc > stride) { this.stepAcc = 0; g.audio?.footstep(this.surface, clamp(this.speed / 5.5, 0.15, 1.2) * (this.stance === 'stand' ? 1 : this.stalk ? 0.3 : 0.5)); }
      this.bob += this.speed * dt * (this.speed > 5.5 ? 1.3 : 1.7);
    }
    // noise footprint (0..1+), used by animal hearing
    const surfLoud = { gravel: 1.5, paved: 1.1, forest: 1.2, grass: 0.8, snow: 1.3, mud: 1.0, water: 1.6, rock: 1.2, wood: 1.0, tile: 0.9, concrete: 0.9 }[this.surface] || 1;
    const gear = g.inventory ? g.inventory.gearNoise() : 1;
    const target = (this.speed / 3.6) * surfLoud * gear * (this.stance === 'stand' ? 1 : this.stance === 'crouch' ? 0.5 : 0.3) * (this.stalk ? 0.6 : 1) * (this.hurry ? 1.8 : 1);
    this.noise = damp(this.noise, target, 6, dt);
    this.updateCamera(dt);
  }

  enterStand(st) {
    st.blind = st.kind === 'blind'; this.stand = st; this.vel.set(0, 0, 0); this.pos.copy(st.seat);
    this.game.ui?.note(st.kind === 'blind' ? 'Inside the ground blind. Animals have a much harder time seeing you.' : 'Climbed into the tree stand. Your scent carries over their heads.', 'info');
    this.game.audio?.footstep('wood', 1);
  }
  leaveStand() { const st = this.stand; this.stand = null; if (st) { this.teleport(st.exit.x, st.exit.z); } }

  updateCamera(dt) {
    if (this.game.wardrobe?.on) { this.game.wardrobe.camera(dt); return; } // changing your look: ui/wardrobe.js has it
    if (this.game.rodeo?.on) { this.game.camView = 1; return; } // on a bull, systems/rodeo.js has the camera
    const cam = this.game.camera;
    const bobY = Math.sin(this.bob * 2) * 0.03 * clamp(this.speed / 3.6, 0, 1.5);
    const bobX = Math.cos(this.bob) * 0.02 * clamp(this.speed / 3.6, 0, 1.5);
    cam.position.set(this.pos.x + Math.cos(this.yaw) * bobX, this.pos.y + this.eyeH + bobY, this.pos.z - Math.sin(this.yaw) * bobX);
    this.recoil = damp(this.recoil, 0, 9, dt);
    const cw = this.crawlW = damp(this.crawlW || 0, this.stance === 'prone' && this.speed > 0.1 ? 1 : 0, 5, dt), cph = this.crawlPh || 0;
    if (cw > 0.01) { const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw), side = Math.sin(cph) * 0.06 * cw; cam.position.x += rx * side; cam.position.z += rz * side; cam.position.y += (Math.abs(Math.sin(cph)) * 0.05 - 0.02) * cw; }
    cam.rotation.set(this.pitch + this.sway.y + this.recoil + Math.sin(cph * 2) * 0.015 * cw, this.yaw + this.sway.x + Math.sin(cph) * 0.03 * cw, -Math.sin(cph) * 0.05 * cw, 'YXZ');
    const low = this.lowW = damp(this.lowW || 0, this.stance === 'crouch' ? clamp(this.speed / 2, 0, 1) : 0, 6, dt); if (low > 0.01) { cam.rotation.z += Math.cos(this.bob) * 0.012 * low; cam.position.y -= Math.abs(Math.cos(this.bob)) * 0.03 * low; } // a sneaking step rolls from foot to foot
    // 2nd / 3rd person: scopes and binoculars always snap back to your own eyes
    const g = this.game, hunt = g.hunting; const mode = g.camMode || 0;
    const view = mode && !(hunt && ((hunt.aiming && hunt.scoped && hunt.aimT > 0.5) || hunt.binos)) ? mode : 0;
    g.camView = view;
    if (view) {
      const eye = new THREE.Vector3(this.pos.x, this.pos.y + Math.max(0.5, this.eyeH), this.pos.z);
      const hx = -Math.sin(this.yaw), hz = -Math.cos(this.yaw);
      let target, want;
      if (view === 1) { // behind and over the right shoulder, looking the same way you do
        const aim = hunt?.aiming ? 1 : 0; this._dist = damp(this._dist ?? 3.4, aim ? 1.9 : this.stance === 'prone' ? 2.6 : 3.4, 8, dt);
        const f = this.forward(); const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
        target = eye.clone().add(new THREE.Vector3(rx * 0.55, 0.25, rz * 0.55));
        want = target.clone().addScaledVector(f, -this._dist);
      } else { // out in front, looking back at you
        target = eye.clone(); target.y -= 0.1;
        want = eye.clone().add(new THREE.Vector3(hx * 2.8, 0.15 - this.pitch * 1.6, hz * 2.8));
      }
      // don't put the camera through walls, trees or the ground
      const t = g.physics.segment(target, want, { trees: true, terrain: false });
      if (t !== null && t !== undefined) want.lerpVectors(target, want, Math.max(0.12, t - 0.06));
      const gh = g.physics.groundHeight(want.x, want.z, want.y + 0.5) + 0.25; if (want.y < gh) want.y = gh;
      if (this.interior && this.interior.y1 !== undefined) want.y = Math.min(want.y, this.interior.y1 - 0.25);
      cam.position.copy(want);
      if (view === 2) cam.lookAt(target);
    }
    g.playerBody?.update(dt, view);
  }
  serialize() { return { pos: (this.held?.home || (this.interior?.set?.on && this.interior.set.home) || this.pos).toArray(), yaw: this.yaw, health: this.health, stamina: this.stamina }; }
  load(d) { this.pos.fromArray(d.pos); this.yaw = d.yaw; this.health = d.health ?? 100; this.vel.set(0, 0, 0); this.vehicle = null; this.stand = null; this.held = null; }
}
