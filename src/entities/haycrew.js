// Greg's afternoon job: from about noon to 4pm (dry weather) he leaves the shop and drives his tractor and round baler
// up and down the hay field south of town. The baler fills up, stops, pops out a round bale and carries on.
// Bales stay in the field (the newest 36). While he is out, Hank rides along in the tractor. Talk to Greg on the tractor [E].
import * as THREE from 'three';
import { buildHuman, animateHuman, HANK_CFG, dogCollar } from './npc.js';
import { buildQuadruped, animateRig } from './quadruped.js';
import { FIELDS } from '../world/layout.js';
import { clamp, wrapAngle } from '../core/utils.js';
import { buildTractor, baleGeometry, BALE } from './tractor.js';

export class HayCrew {
  constructor(game) {
    this.game = game; this.away = false; this.t = 0; this.state = 'drive'; this.prog = 0; this.timer = 0; this.bales = []; this.told = false; this.wp = 0; this.speed = 0; this.wheels = [];
    const F = FIELDS[3]; this.F = F; // the hay field just south of Fireweed Flats
    this.pts = []; const x0 = F.x0 + 25, x1 = F.x1 - 25; let dir = 1;
    for (let z = F.z0 + 25; z <= F.z1 - 25; z += 14) { this.pts.push([dir > 0 ? x0 : x1, z], [dir > 0 ? x1 : x0, z]); dir = -dir; }
    this.park = new THREE.Vector3(F.x0 + 8, 0, F.z0 + 8);
    this.group = new THREE.Group(); game.scene.add(this.group); this.build();
    this.pos = this.park.clone(); this.yaw = 0; this.group.visible = true; this.place();
    game.interact?.add(this.group, { prompt: () => (this.away ? 'Talk to Greg [E]' : null), action: () => game.talk?.greg(), range: 4.5, size: 4 });
  }
  build() {
    const t = this.tractor = new THREE.Group(); this.group.add(t);
    const T = buildTractor(); t.add(T.shell); this.baler = T.baler; this.gate = T.gate; this.wheels = T.wheels;
    this.baleGeo = baleGeometry(); this.core = new THREE.Mesh(this.baleGeo, BALE); this.core.position.set(0, 1.24, 0); this.core.scale.set(1, 0.28, 0.28); this.baler.add(this.core); // the bale forming inside
    // Greg, seated
    this.greg = buildHuman({ skin: 0xe2b394, shirt: 0xa3241f, shirt2: 0x1d1d1d, shirtTex: 'plaid', vest: 0x1f3a2a, pants: 0x34445e, beard: 0x6a5a48, hair: 0x5a4a3a, cap: 0x2c4a33, capLogo: 0xe8dcb8, wide: 1.12, belly: 1.25, glasses: true, face: 2 });
    this.greg.position.set(-0.12, 0.98, -0.5); this.greg.rotation.y = 0; t.add(this.greg); this.gst = { sit: true, speed: 0, anim: 'drive' };
    // Hank rides along on the buddy seat beside Greg
    this.hank = buildQuadruped(HANK_CFG.model); this.hank.position.set(0.4, 1.46, -0.42); t.add(this.hank); this.hst = { lie: 0, sit: 1, speed: 0, tailWag: true, wagSpeed: 14 };
    dogCollar(this.hank.userData.rig, HANK_CFG.collar);
  }
  place() { const T = this.game.terrain; this.pos.y = T.heightAt(this.pos.x, this.pos.z); this.group.position.copy(this.pos); this.group.rotation.y = this.yaw; }
  dropBale() {
    const T = this.game.terrain; this.tractor.updateMatrixWorld(true); const p = this.baler.localToWorld(new THREE.Vector3(0, 0, -1.9));
    const m = new THREE.Mesh(this.baleGeo, BALE); m.castShadow = true; m.receiveShadow = true; m.position.set(p.x, T.heightAt(p.x, p.z) + 0.72, p.z); m.rotation.y = this.group.rotation.y;
    this.game.scene.add(m); this.bales.push(m); if (this.bales.length > 36) { const o = this.bales.shift(); this.game.scene.remove(o); }
    this.game.audio?.cloth?.();
  }
  update(dt) {
    const g = this.game; if (!g.playing) return; const w = g.weather, h = g.time.hour, p = g.player;
    const dry = (w?.cur?.rain || 0) < 0.25 && (w?.cur?.snow || 0) < 0.15 && (w?.groundSnow || 0) < 0.25;
    const inStore = p.interior?.store === 'corlanes';
    const want = h >= 12 && h < 16 && dry && !inStore;
    if (want !== this.away) { // Greg heads out / comes back
      this.away = want; this.told = false;
      if (!want) { this.pos.copy(this.park); this.yaw = 0; this.speed = 0; this.state = 'drive'; this.prog = 0; this.core.scale.set(1, 0.28, 0.28); this.place(); } else { this.wp = 0; this.pos.copy(this.park); this.state = 'drive'; }
    }
    this.greg.visible = this.away; this.hank.visible = this.away;
    const pp = p.vehicle ? p.vehicle.pos : p.pos; const far = Math.hypot(pp.x - this.pos.x, pp.z - this.pos.z) > 700; if (far && !this.away) return;
    if (this.away) {
      if (!this.told && Math.hypot(pp.x - this.pos.x, pp.z - this.pos.z) < 45) { this.told = true; g.ui.subtitle('Greg: Hay doesn\'t bale itself! Hank\'s riding shotgun. Back by four.', 5); }
      if (this.state === 'drive') {
        const [tx, tz] = this.pts[this.wp]; const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz);
        if (d < 3) this.wp = (this.wp + 1) % this.pts.length;
        else { const want = Math.atan2(dx, dz); this.yaw += clamp(wrapAngle(want - this.yaw), -1, 1) * Math.min(1, dt * 2.2); this.speed += (2.8 - this.speed) * Math.min(1, dt * 1.5); this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt; }
        this.prog += dt / 14; const k = 0.28 + Math.min(1, this.prog) * 0.72; this.core.scale.set(1, k, k);
        if (this.prog >= 1) { this.state = 'eject'; this.timer = 0; this.dropped = false; }
      } else { // stopped: gate swings up, bale rolls out, gate closes
        this.speed += (0 - this.speed) * Math.min(1, dt * 3); this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt; this.timer += dt;
        this.gate.rotation.x = clamp(Math.sin(clamp(this.timer / 3, 0, 1) * Math.PI) * 1.2, 0, 1.2);
        if (this.timer > 1.2 && !this.dropped) { this.dropped = true; this.dropBale(); this.core.scale.set(1, 0.28, 0.28); }
        if (this.timer > 3) { this.state = 'drive'; this.prog = 0; this.gate.rotation.x = 0; }
      }
      this.gst.speed = 0; animateHuman(this.greg, this.gst, dt);
      this.hst.look = Math.sin(this.game.time.total * 3 + 1) * 0.5; this.hst.headDown = 0; animateRig(this.hank, this.hst, dt); // Hank sits and watches the field go by
    }
    for (const wg of this.wheels) wg.rotation.x += this.speed * dt / wg.userData.r; this.place();
  }
}
