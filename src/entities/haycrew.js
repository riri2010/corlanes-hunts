// Greg's afternoon job: from about noon to 4pm (dry weather) he leaves the shop and drives his tractor and round baler
// up and down the hay field south of town. The baler fills up, stops, pops out a round bale and carries on.
// Bales stay in the field (the newest 36). While he is out, Hank rides along in the tractor. Talk to Greg on the tractor [E].
import * as THREE from 'three';
import { buildHuman, animateHuman, HANK_CFG } from './npc.js';
import { buildQuadruped, animateRig } from './quadruped.js';
import { FIELDS } from '../world/layout.js';
import { clamp, wrapAngle } from '../core/utils.js';

const mat = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const HAY = mat(0xc9a850, 1), HAY_DARK = mat(0xa88a38, 1), GREEN = mat(0x2f6a2f, 0.55), YELLOW = mat(0xe8c030, 0.6), BLACK = mat(0x1c1c1c, 0.9), STEEL = mat(0x8a8e92, 0.4, 0.6), RED = mat(0x9a2a1f, 0.6);
const bx = (g, w, h, d, m, x, y, z) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = true; g.add(me); return me; };
const cy = (g, rt, rb, h, m, x, y, z, rx = 0, rz = 0, seg = 14) => { const me = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); me.position.set(x, y, z); me.rotation.set(rx, 0, rz); me.castShadow = true; g.add(me); return me; };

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
    bx(t, 1.3, 0.8, 2.2, GREEN, 0, 0.95, 0.6); bx(t, 1.0, 0.55, 1.2, GREEN, 0, 1.15, 1.45); bx(t, 0.2, 0.5, 0.2, STEEL, 0.35, 1.8, 1.6); // body, hood, exhaust
    cy(t, 0.06, 0.06, 0.7, STEEL, 0.35, 1.85, 1.6);
    bx(t, 1.35, 0.1, 1.45, YELLOW, 0, 2.95, -0.2); for (const [x, z] of [[-0.6, 0.45], [0.6, 0.45], [-0.6, -0.85], [0.6, -0.85]]) bx(t, 0.08, 1.4, 0.08, YELLOW, x, 2.2, z); // cab roof + posts
    bx(t, 1.0, 0.1, 0.8, BLACK, 0, 1.4, -0.2); // seat
    for (const sx of [-1, 1]) { this.wheel(t, sx * 0.85, 0.75, -0.2, 0.75, 0.45); this.wheel(t, sx * 0.7, 0.45, 1.55, 0.45, 0.3); }
    bx(t, 0.5, 0.08, 0.5, BLACK, 0, 1.78, 0.5); // steering wheel
    // Greg, seated
    this.greg = buildHuman({ skin: 0xe2b394, shirt: 0xa3241f, shirt2: 0x1d1d1d, shirtTex: 'plaid', vest: 0x1f3a2a, pants: 0x34445e, beard: 0x6a5a48, hair: 0x5a4a3a, cap: 0x2c4a33, capLogo: 0xe8dcb8, wide: 1.12, belly: 1.25, glasses: true });
    this.greg.position.set(0, 0.8, -0.25); this.greg.rotation.y = 0; t.add(this.greg); this.gst = { sit: true, speed: 0, anim: 'drive' };
    // Hank rides along, sitting on the tractor deck beside Greg
    this.hank = buildQuadruped(HANK_CFG.model); this.hank.position.set(0.32, 1.35, 0.55); t.add(this.hank); this.hst = { lie: 0, speed: 0, tailWag: true, wagSpeed: 14 };
    const hr = this.hank.userData.rig, collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 6, 16), mat(HANK_CFG.collar, 0.5)); collar.position.set(0, 0.06, 0.06); collar.rotation.x = 1.0; hr.neck.add(collar);
    // round baler on a hitch
    const b = this.baler = new THREE.Group(); b.position.set(0, 0, -3.3); t.add(b);
    bx(b, 0.12, 0.12, 1.9, STEEL, 0, 0.6, 1.5); // hitch bar
    bx(b, 2.0, 1.5, 2.2, RED, 0, 1.2, 0);
    for (const sx of [-1, 1]) this.wheel(b, sx * 1.15, 0.5, -0.1, 0.5, 0.35);
    bx(b, 1.6, 0.1, 0.3, STEEL, 0, 0.45, 1.1); // pickup reel
    this.core = cy(b, 0.2, 0.2, 1.7, HAY, 0, 1.3, 0, 0, Math.PI / 2, 14); // the bale forming inside
    this.gate = new THREE.Group(); this.gate.position.set(0, 2.0, -1.1); b.add(this.gate); bx(this.gate, 1.9, 1.3, 0.1, RED, 0, -0.65, -0.05);
    this.baleGeo = new THREE.CylinderGeometry(0.72, 0.72, 1.2, 16); this.baleGeo.rotateZ(Math.PI / 2);
  }
  wheel(g, x, y, z, r, w) { const wg = new THREE.Group(); wg.position.set(x, y, z); g.add(wg); const t = cy(wg, r, r, w, BLACK, 0, 0, 0, 0, Math.PI / 2, 16); cy(wg, r * 0.55, r * 0.55, w + 0.02, GREEN, 0, 0, 0, 0, Math.PI / 2, 10); wg.userData.r = r; this.wheels.push(wg); return t; }
  place() { const T = this.game.terrain; this.pos.y = T.heightAt(this.pos.x, this.pos.z); this.group.position.copy(this.pos); this.group.rotation.y = this.yaw; }
  dropBale() {
    const T = this.game.terrain; this.tractor.updateMatrixWorld(true); const p = this.baler.localToWorld(new THREE.Vector3(0, 0, -1.9));
    const m = new THREE.Mesh(this.baleGeo, HAY); m.castShadow = true; m.receiveShadow = true; m.position.set(p.x, T.heightAt(p.x, p.z) + 0.72, p.z); m.rotation.y = this.group.rotation.y;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.735, 0.735, 0.08, 16), HAY_DARK); ring.rotation.z = Math.PI / 2; m.add(ring); ring.position.x = 0.3; const ring2 = ring.clone(); ring2.position.x = -0.3; m.add(ring2);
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
      if (!want) { this.pos.copy(this.park); this.yaw = 0; this.speed = 0; this.state = 'drive'; this.prog = 0; this.core.scale.set(1, 1, 1); this.place(); } else { this.wp = 0; this.pos.copy(this.park); this.state = 'drive'; }
    }
    this.greg.visible = this.away; this.hank.visible = this.away;
    const pp = p.vehicle ? p.vehicle.pos : p.pos; const far = Math.hypot(pp.x - this.pos.x, pp.z - this.pos.z) > 700; if (far && !this.away) return;
    if (this.away) {
      if (!this.told && Math.hypot(pp.x - this.pos.x, pp.z - this.pos.z) < 45) { this.told = true; g.ui.subtitle('Greg: Hay doesn\'t bale itself! Hank\'s riding shotgun. Back by four.', 5); }
      if (this.state === 'drive') {
        const [tx, tz] = this.pts[this.wp]; const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz);
        if (d < 3) this.wp = (this.wp + 1) % this.pts.length;
        else { const want = Math.atan2(dx, dz); this.yaw += clamp(wrapAngle(want - this.yaw), -1, 1) * Math.min(1, dt * 2.2); this.speed += (2.8 - this.speed) * Math.min(1, dt * 1.5); this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt; }
        this.prog += dt / 14; this.core.scale.setScalar(0.2 + this.prog * 3.4); this.core.scale.y = 1;
        if (this.prog >= 1) { this.state = 'eject'; this.timer = 0; this.dropped = false; }
      } else { // stopped: gate swings up, bale rolls out, gate closes
        this.speed += (0 - this.speed) * Math.min(1, dt * 3); this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt; this.timer += dt;
        this.gate.rotation.x = -clamp(Math.sin(clamp(this.timer / 3, 0, 1) * Math.PI) * 1.2, 0, 1.2);
        if (this.timer > 1.2 && !this.dropped) { this.dropped = true; this.dropBale(); this.core.scale.setScalar(0.2); this.core.scale.y = 1; }
        if (this.timer > 3) { this.state = 'drive'; this.prog = 0; this.gate.rotation.x = 0; }
      }
      this.gst.speed = 0; animateHuman(this.greg, this.gst, dt);
      this.hst.look = Math.sin(this.game.time.total * 3 + 1) * 0.5; this.hst.headDown = 0; animateRig(this.hank, this.hst, dt); // Hank sits and watches the field go by
      const r = this.hank.userData.rig; for (const leg of r.legs) if (!leg.front) { leg.hip.rotation.x = -1.0; leg.knee.rotation.x = 2.2; }
      r.body.rotation.x = -0.55; r.body.position.y = r.baseY * 0.82; r.neck.rotation.x -= 0.4;
    }
    for (const wg of this.wheels) wg.rotation.x += this.speed * dt / wg.userData.r; this.place();
  }
}
