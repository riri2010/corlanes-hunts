// The bullet cam: on a good shot the camera flies along behind the bullet (or the arrow), then watches the animal go down.
// The animals hold still while it flies, so the shot lands where you aimed. Click or Space skips it; the pause menu turns it off.
import * as THREE from 'three';
import { clamp, lerp } from '../core/utils.js';

const V = () => new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);
const FATAL = new Set(['brain', 'spine', 'neck', 'heart', 'lungs']);

export class KillCam {
  constructor(game) {
    this.game = game; this.busy = false; this.slow = 1; this.focus = null;
    const std = (color, roughness, metalness) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const copper = std(0xc8703a, 0.28, 0.9), lead = std(0x8a8c90, 0.4, 0.8), black = std(0x1c1c1e, 0.5, 0.3), vane = std(0xff6a1a, 0.6, 0);
    const add = (g, geo, mat, z) => { geo.rotateX(Math.PI / 2); const m = new THREE.Mesh(geo, mat); m.position.z = z; g.add(m); return m; };
    const bullet = this.bullet = new THREE.Group(); // points along +z; drawn a good deal bigger than life so you can see it
    add(bullet, new THREE.CylinderGeometry(0.02, 0.02, 0.05, 20), copper, 0); add(bullet, new THREE.LatheGeometry([[0.02, 0], [0.0188, 0.014], [0.0155, 0.028], [0.0105, 0.041], [0.005, 0.05]].map(([x, y]) => new THREE.Vector2(x, y)), 20), copper, 0.025);
    add(bullet, new THREE.SphereGeometry(0.0052, 10, 8), lead, 0.0745); add(bullet, new THREE.CylinderGeometry(0.0206, 0.0206, 0.004, 20), lead, -0.012); add(bullet, new THREE.CylinderGeometry(0.0206, 0.0206, 0.004, 20), lead, -0.004);
    const arrow = this.arrow = new THREE.Group(); add(arrow, new THREE.CylinderGeometry(0.0045, 0.0045, 0.72, 10), black, 0); add(arrow, new THREE.ConeGeometry(0.013, 0.05, 4), lead, 0.385);
    for (let i = 0; i < 3; i++) { const g = new THREE.BoxGeometry(0.002, 0.028, 0.09); g.translate(0, 0.016, 0); g.rotateZ(i * Math.PI * 2 / 3); const m = new THREE.Mesh(g, vane); m.position.z = -0.29; arrow.add(m); }
    // the wake it leaves in the air
    const c = document.createElement('canvas'); c.width = 8; c.height = 128; const x = c.getContext('2d'), G = x.createLinearGradient(0, 0, 0, 128); G.addColorStop(0, 'rgba(255,255,255,.09)'); G.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = G; x.fillRect(0, 0, 8, 128);
    const wm = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true });
    this.wake = new THREE.Group(); for (const r of [0.009, 0.02]) { const q = new THREE.CylinderGeometry(r, r * 1.5, 0.3, 16, 1, true); q.rotateX(Math.PI / 2); const m = new THREE.Mesh(q, wm); m.position.z = -0.17; this.wake.add(m); }
    for (const o of [bullet, arrow, this.wake]) { o.visible = false; game.scene.add(o); }
    this.bars = document.createElement('div'); this.bars.id = 'killbars'; this.bars.innerHTML = '<i></i><i></i><span></span>'; document.body.appendChild(this.bars);
  }
  wants(hit, d) {
    const g = this.game; if (this.busy || !hit?.animal || hit.animal.bird || hit.animal.dead || g.settings.bulletCam === false || g.jumpscare?.busy) return false;
    if (g.animals.list.some((a) => a.state === 'charge')) return false; // not while a bear is coming at you
    return FATAL.has(hit.zone) && hit.dist > (d.wtype === 'bow' ? 14 : 30) && hit.path?.length > 1;
  }
  start(hit, d, land) {
    const g = this.game; this.busy = true; this.t = 0; this.hit = hit; this.a = hit.animal; this.land = land; this.landed = false; this.slow = 0.02; this.hp = g.player.health;
    const P = [...hit.path, hit.point.clone()], D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + P[i].distanceTo(P[i - 1])); this.P = P; this.D = D; this.len = D[D.length - 1];
    this.fly = clamp(1.0 + this.len / 260, 1.15, 2.3); this.o = d.wtype === 'bow' ? this.arrow : this.bullet; this.o.visible = true; this.wake.visible = d.wtype !== 'bow'; this.side = Math.random() < 0.5 ? 1 : -1; this.spin = 0;
    const h = g.hunting; if (h.vm) h.vm.visible = false; for (const id of ['scope', 'binos']) document.getElementById(id).classList.add('hidden');
    document.body.classList.add('killcam'); this.bars.lastElementChild.textContent = `${Math.round(hit.dist)} m`; g.audio?.tone?.({ f0: 900, f1: 240, dur: this.fly, type: 'sine', gain: 0.05 });
  }
  at(s, out) { const { P, D } = this; let i = 1; while (i < D.length - 1 && D[i] < s) i++; return out.lerpVectors(P[i - 1], P[i], clamp((s - D[i - 1]) / Math.max(1e-6, D[i] - D[i - 1]), 0, 1)); }
  impact() {
    const g = this.game, a = this.a; this.landed = true; this.o.visible = this.wake.visible = false; this.land(); this.slow = 0.3; this.t2 = 0;
    // stand off to one side of the animal, wherever nothing is in the way
    const dir = this.at(this.len, V()).sub(this.at(this.len - 1, V())); dir.y = 0; dir.normalize(); const c = this.mid = this.centre(V()), R = Math.max(3, a.S.q.len * a.scale * 2.1); let best = null, bs = -1;
    for (const ang of [1.2, -1.2, 0.8, -0.8, 1.7, -1.7, 2.4, -2.4]) { const q = dir.clone().multiplyScalar(-1).applyAxisAngle(UP, ang).multiplyScalar(R).add(c); q.y = Math.max(c.y + 0.35 * a.scale, g.terrain.heightAt(q.x, q.z) + 0.6); const t = g.physics.segment(c, q, { trees: true, terrain: true }), s = t === null ? 1 : t; if (s > bs + 0.05) { bs = s; best = q; this.turn = -Math.sign(ang); } if (s === 1) break; }
    if (bs < 1) best.lerpVectors(c, best, Math.max(0.35, bs * 0.85)); this.from = best;
  }
  centre(out) { const a = this.a; return out.copy(a.model.position).setY(a.model.position.y + a.S.q.height * a.scale * (a.dead ? 0.45 : 0.85)); }
  end() { const g = this.game; if (!this.busy) return; if (!this.landed) { this.o.visible = this.wake.visible = false; this.landed = true; this.land(); } this.busy = false; this.slow = 1; this.focus = null; this.a = null; document.body.classList.remove('killcam'); g.hunting.setFov(1); }
  update(dt) {
    if (!this.busy) return; const g = this.game, cam = g.camera, inp = g.input; this.t += dt;
    if (g.modal || !g.playing || g.jumpscare?.busy || g.player.vehicle || g.player.health < this.hp - 0.5 || (this.t > 0.35 && (inp.click(0) || inp.hit('Space') || inp.hit('Escape')))) { this.end(); return; }
    if (!this.landed) {
      const u = Math.min(1, this.t / this.fly), s = this.len * (1 - (1 - u) ** 1.7 * (1 - 0.25 * u)), p = this.at(s, V()), q = this.at(Math.min(this.len, s + 0.6), V()), dir = q.sub(p); if (dir.lengthSq() < 1e-6) dir.copy(this.at(this.len, V())).sub(this.at(this.len - 0.6, V())); dir.normalize();
      this.spin += dt * 38; for (const o of [this.o, this.wake]) { o.position.copy(p); o.quaternion.setFromUnitVectors(FWD, dir); } this.o.rotateZ(this.spin);
      const right = V().crossVectors(dir, UP).normalize(), bow = this.o === this.arrow, back = bow ? 0.95 : lerp(0.36, 0.26, u), k = bow ? 2.4 : 1; cam.position.copy(p).addScaledVector(dir, -back).addScaledVector(right, this.side * lerp(0.15, 0.2, u) * k).addScaledVector(UP, 0.06 * k);
      cam.up.copy(UP); cam.lookAt(p.clone().addScaledVector(dir, bow ? 1.3 : 0.75)); cam.fov = lerp(62, 46, u); this.focus = p; if (u >= 1) this.impact();
    }
    if (this.landed) {
      this.t2 += dt; const t = this.t2; this.slow = t < 0.9 ? 0.32 : lerp(0.32, 1, clamp((t - 0.9) / 0.6, 0, 1)); this.mid.lerp(this.centre(V()), Math.min(1, dt * 7));
      const q = this.from.clone().sub(this.mid).applyAxisAngle(UP, this.turn * t * 0.16).multiplyScalar(1 - Math.min(0.14, t * 0.06)).add(this.mid); q.y = Math.max(q.y, g.terrain.heightAt(q.x, q.z) + 0.35); cam.position.copy(q); cam.lookAt(this.mid); cam.fov = 52; this.focus = this.mid;
      if (t > (this.a.dead ? 2.7 : 2.0)) { this.end(); return; }
    }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
}
