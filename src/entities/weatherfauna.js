// Weather-driven wildlife: small ambient animals that come and go with the conditions around you.
//   warm sunny day          -> butterflies (and, out on the open prairie, soaring hawks riding the thermals)
//   warm night, no rain     -> fireflies, thickest near water and swamps
//   rain / wet ground       -> frogs hopping about (they scatter when you get close), thickest near water
//   snow on the ground      -> snowshoe hares in white winter coats (sit tight, then bound away)
// They are scenery with simple behaviour (not huntable). Spawns are around the player and removed when you move off.
import * as THREE from 'three';
import { rand, pick, clamp } from '../core/utils.js';
import { PLAINS } from '../world/layout.js';

const TMP = new THREE.Vector3();
const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const WING_COLORS = [0xf0a020, 0xf4e04a, 0xf8f8f0, 0x6aa0e8, 0xd8541e];

function butterfly() {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: pick(WING_COLORS), side: THREE.DoubleSide }), geo = new THREE.PlaneGeometry(0.1, 0.08);
  const l = new THREE.Mesh(geo, m), r = new THREE.Mesh(geo, m); l.position.x = -0.05; r.position.x = 0.05; const wl = new THREE.Group(), wr = new THREE.Group(); wl.add(l); wr.add(r); g.add(wl, wr); g.userData = { wl, wr }; return g;
}
function firefly() { const g = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), new THREE.MeshBasicMaterial({ color: 0xe4ff70, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })); return g; }
function frog() {
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(pick([0x4f7a2e, 0x5a6a2a, 0x6a5a30]))); body.scale.set(1, 0.7, 1.3); body.position.y = 0.05; g.add(body);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), mat(0xe8e0a0)); e.position.set(s * 0.035, 0.1, 0.06); g.add(e); const lg = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.09), body.material); lg.position.set(s * 0.06, 0.025, -0.04); g.add(lg); }
  return g;
}
function hare() {
  const g = new THREE.Group(), fur = mat(0xf2f2ee), body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), fur); body.scale.set(0.8, 0.8, 1.4); body.position.y = 0.17; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), fur); head.position.set(0, 0.28, 0.24); g.add(head);
  for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.17, 5), mat(0xd8d4cc)); ear.position.set(s * 0.04, 0.4, 0.22); ear.rotation.x = -0.15; g.add(ear); const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 5, 4), mat(0x0a0a0a)); eye.position.set(s * 0.065, 0.3, 0.29); g.add(eye); }
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), fur); tail.position.set(0, 0.2, -0.26); g.add(tail);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.2), fur); foot.position.set(0, 0.03, -0.1); g.add(foot); g.userData.body = body; return g;
}
function hawk() {
  const g = new THREE.Group(), m = mat(0x4a3a2a), body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), m); body.scale.set(0.8, 0.7, 2); g.add(body);
  const wing = new THREE.BoxGeometry(1.5, 0.03, 0.32), wl = new THREE.Mesh(wing, m), wr = new THREE.Mesh(wing, m); wl.position.x = -0.78; wr.position.x = 0.78; g.add(wl, wr);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.4), mat(0x8a5a30)); tail.position.z = -0.45; g.add(tail); g.scale.setScalar(1.4); g.userData = { wl, wr }; return g;
}
function dragonfly() {
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.005, 0.12, 5), new THREE.MeshBasicMaterial({ color: pick([0x2a8ad8, 0x20b0a0, 0x3a9a40]) })); body.rotation.x = Math.PI / 2; g.add(body);
  const wm = new THREE.MeshBasicMaterial({ color: 0xcfe8f0, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), geo = new THREE.PlaneGeometry(0.09, 0.025);
  const l = new THREE.Mesh(geo, wm), r = new THREE.Mesh(geo, wm); l.position.x = -0.05; r.position.x = 0.05; const wl = new THREE.Group(), wr = new THREE.Group(); wl.add(l); wr.add(r); wl.position.z = wr.position.z = 0.02; g.add(wl, wr); g.userData = { wl, wr }; return g;
}
const MAKE = { butterfly, firefly, frog, hare, hawk, dragonfly };

export class WeatherFauna {
  constructor(game) { this.game = game; this.list = []; this.scan = 0; this.told = {}; this.group = new THREE.Group(); game.scene.add(this.group); }
  reset() { for (const e of this.list) this.group.remove(e.mesh); this.list = []; this.told = {}; }
  want() { // how many of each kind the current weather calls for
    const g = this.game, w = g.weather; if (!w) return {};
    const rain = w.cur?.rain || 0, snow = w.cur?.snow || 0, gs = w.groundSnow || 0, temp = w.temp ?? 10, day = w.daylight ?? 1, night = w.night ?? 0, wind = w.windSpeed ?? 0, cloud = w.cur?.cloud ?? 0, fog = w.cur?.fog ?? 0;
    const p = g.player, inPlains = Math.hypot(p.pos.x - PLAINS.x, p.pos.z - PLAINS.z) < PLAINS.r + 120;
    const sun = day > 0.6 && rain < 0.05 && snow < 0.05 && gs < 0.2;
    return {
      butterfly: sun && temp > 13 && wind < 9 ? Math.round(12 * clamp((temp - 12) / 8, 0, 1) * (1 - cloud * 0.6)) : 0,
      dragonfly: sun && temp > 15 && wind < 8 ? Math.round(8 * clamp((temp - 14) / 8, 0, 1)) : 0,
      firefly: night > 0.6 && rain < 0.05 && snow < 0.05 && temp > 7 && gs < 0.1 ? Math.round(22 * clamp((temp - 6) / 8, 0.3, 1)) : 0,
      frog: (rain > 0.2 || (fog > 0.5 && temp > 3)) && snow < 0.05 && gs < 0.2 && temp > 3 ? Math.round(5 + 9 * clamp(rain, 0, 1)) : 0,
      hare: gs > 0.3 || snow > 0.2 ? 5 : 0,
      hawk: sun && temp > 10 && wind < 14 && !p.interior ? (inPlains ? 3 : 1) : 0,
    };
  }
  valid(kind, x, z) {
    const T = this.game.terrain; if (T.waterDepth(x, z) > 0.04 && kind !== 'hawk') return false; if (T.inTown(x, z, -10) && kind !== 'hawk') return false;
    if (kind !== 'hare' && (T.zoneF > 0.3 || T.groundSnow > 0.4)) return false;
    const rn = T.roadNear(x, z); if (rn && rn.d < rn.s.half + 1.5 && kind !== 'hawk') return false;
    return true;
  }
  spawn(kind) {
    const g = this.game, p = g.player, T = g.terrain; let best = null, bs = -1;
    for (let i = 0; i < 8; i++) {
      const a = rand(0, 6.28), d = kind === 'hawk' ? rand(30, 80) : rand(9, 46), x = p.pos.x + Math.sin(a) * d, z = p.pos.z + Math.cos(a) * d; if (!this.valid(kind, x, z)) continue;
      let s = 1 + Math.random(); if (kind === 'firefly' || kind === 'frog' || kind === 'dragonfly') s += (T.swampEdge(x, z) < 70 ? 2 : 0) + (T.rawDepth?.(x + 12, z) > 0.04 ? 1.5 : 0); if (s > bs) { bs = s; best = { x, z }; }
    }
    if (!best) return; const m = MAKE[kind](); const y = T.heightAt(best.x, best.z);
    const e = { kind, mesh: m, pos: new THREE.Vector3(best.x, y + (kind === 'butterfly' || kind === 'dragonfly' ? rand(0.6, 1.8) : kind === 'firefly' ? rand(0.5, 2.2) : kind === 'hawk' ? rand(55, 80) : 0), best.z), t: rand(0, 10), st: 'idle', timer: rand(1, 4), dir: rand(0, 6.28), c: new THREE.Vector3(p.pos.x, 0, p.pos.z), r: rand(26, 44), ph: rand(0, 6.28) };
    m.position.copy(e.pos); this.group.add(m); this.list.push(e);
    if (!this.told[kind]) { this.told[kind] = true; const msg = { dragonfly: 'Warm and calm: dragonflies are darting over the water.', butterfly: 'A warm, still day: butterflies are out in the meadow.', firefly: 'Warm, dry night. Fireflies drift over the water and the long grass.', frog: 'The rain has the frogs out. Watch where you step.', hare: 'Snowshoe hares in their white winter coats. They sit tight until you get close.', hawk: 'A hawk rides the thermals high overhead. Good light for it.' }[kind]; if (msg && g.ui) g.ui.note(msg, 'info'); }
  }
  remove(e) { this.group.remove(e.mesh); e.mesh.traverse?.((o) => { if (o.geometry) o.geometry.dispose?.(); }); this.list.splice(this.list.indexOf(e), 1); }
  update(dt) {
    const g = this.game; if (!g.playing || g.player.interior?.set) return; const p = g.player, T = g.terrain, pp = p.vehicle ? p.vehicle.pos : p.pos;
    this.scan -= dt;
    if (this.scan <= 0) {
      this.scan = 0.8; const want = this.want(); const counts = {}; for (const e of this.list) counts[e.kind] = (counts[e.kind] || 0) + 1;
      for (const k of Object.keys(MAKE)) { const n = counts[k] || 0, w = want[k] || 0; if (n < w) this.spawn(k); else if (n > w) { const e = this.list.find((q) => q.kind === k && TMP.copy(q.pos).sub(pp).length() > 14); if (e) e.leave = true; } }
    }
    for (const e of [...this.list]) {
      const d = Math.hypot(e.pos.x - pp.x, e.pos.z - pp.z); e.t += dt;
      if (d > (e.kind === 'hawk' ? 200 : 75) || (e.leave && e.kind !== 'hawk' && d > 12)) { this.remove(e); continue; }
      this['do_' + e.kind](e, dt, d, pp, T);
      if (e.leave && e.kind !== 'hawk') e.mesh.scale.setScalar(Math.max(0.01, e.mesh.scale.x - dt * 0.3));
    }
  }
  do_butterfly(e, dt, d, pp, T) {
    e.timer -= dt; if (e.timer <= 0) { e.timer = rand(1, 3); e.dir += rand(-1.4, 1.4); } const sp = 0.9 + Math.sin(e.t * 2) * 0.3;
    e.pos.x += Math.sin(e.dir) * sp * dt; e.pos.z += Math.cos(e.dir) * sp * dt; const gy = T.heightAt(e.pos.x, e.pos.z); e.pos.y = clamp(e.pos.y + Math.sin(e.t * 3.1 + e.ph) * 0.4 * dt, gy + 0.5, gy + 2.2);
    e.mesh.position.copy(e.pos); e.mesh.rotation.y = e.dir; const f = Math.sin(e.t * 22) * 0.9; e.mesh.userData.wl.rotation.z = f; e.mesh.userData.wr.rotation.z = -f;
  }
  do_dragonfly(e, dt, d, pp, T) {
    e.timer -= dt; if (e.timer <= 0) { e.timer = rand(0.5, 1.6); e.dir += rand(-1.8, 1.8); } const sp = 2.2;
    e.pos.x += Math.sin(e.dir) * sp * dt; e.pos.z += Math.cos(e.dir) * sp * dt; const gy = T.heightAt(e.pos.x, e.pos.z); e.pos.y = clamp(e.pos.y + Math.sin(e.t * 2.3 + e.ph) * 0.5 * dt, gy + 0.6, gy + 2);
    e.mesh.position.copy(e.pos); e.mesh.rotation.y = e.dir; const f = Math.sin(e.t * 40) * 0.5; e.mesh.userData.wl.rotation.z = f; e.mesh.userData.wr.rotation.z = -f;
  }
  do_firefly(e, dt, d, pp, T) {
    e.timer -= dt; if (e.timer <= 0) { e.timer = rand(1.5, 4); e.dir += rand(-1.5, 1.5); } e.pos.x += Math.sin(e.dir) * 0.45 * dt; e.pos.z += Math.cos(e.dir) * 0.45 * dt;
    const gy = T.heightAt(e.pos.x, e.pos.z); e.pos.y = clamp(e.pos.y + Math.sin(e.t * 1.7 + e.ph) * 0.25 * dt, gy + 0.4, gy + 2.6); e.mesh.position.copy(e.pos);
    const pulse = Math.max(0, Math.sin(e.t * 2.4 + e.ph)); e.mesh.material.opacity = 0.05 + 0.95 * pulse * pulse; e.mesh.scale.setScalar(0.6 + pulse * 0.8);
  }
  do_frog(e, dt, d, pp, T) {
    if (e.st === 'hop') { e.timer -= dt; const k = 1 - Math.max(0, e.timer) / e.dur; e.pos.x += Math.sin(e.dir) * e.hs * dt; e.pos.z += Math.cos(e.dir) * e.hs * dt; const gy = T.heightAt(e.pos.x, e.pos.z); e.pos.y = gy + Math.sin(k * Math.PI) * 0.22; if (T.waterDepth(e.pos.x, e.pos.z) > 0.04) { e.pos.x -= Math.sin(e.dir) * e.hs * dt; e.pos.z -= Math.cos(e.dir) * e.hs * dt; } if (e.timer <= 0) { e.st = 'idle'; e.timer = rand(0.8, 3.5); e.pos.y = gy; } }
    else { e.timer -= dt; e.pos.y = T.heightAt(e.pos.x, e.pos.z); if (d < 4.5 || e.timer <= 0) { const flee = d < 4.5; e.st = 'hop'; e.dur = flee ? 0.4 : 0.55; e.timer = e.dur; e.hs = flee ? 2.6 : 1.1; e.dir = flee ? Math.atan2(e.pos.x - pp.x, e.pos.z - pp.z) + rand(-0.6, 0.6) : rand(0, 6.28); } }
    e.mesh.position.copy(e.pos); e.mesh.rotation.y = e.dir;
  }
  do_hare(e, dt, d, pp, T) {
    const sp = e.st === 'run' ? 8.5 : 0;
    if (e.st === 'idle') { e.timer -= dt; e.mesh.position.y = 0; if (d < 11 || (p_noise(this.game) > 1.6 && d < 20)) { e.st = 'run'; e.timer = rand(2, 4); e.dir = Math.atan2(e.pos.x - pp.x, e.pos.z - pp.z) + rand(-0.7, 0.7); } else if (e.timer <= 0) { e.timer = rand(2, 6); e.dir += rand(-1, 1); e.mesh.userData.body.rotation.x = 0.1; } }
    else { e.timer -= dt; const nx = e.pos.x + Math.sin(e.dir) * sp * dt, nz = e.pos.z + Math.cos(e.dir) * sp * dt; if (T.waterDepth(nx, nz) < 0.04) { e.pos.x = nx; e.pos.z = nz; } else e.dir += 1.6 * dt; if (e.timer <= 0) { e.st = 'idle'; e.timer = rand(3, 8); } }
    const gy = T.heightAt(e.pos.x, e.pos.z); e.pos.y = gy + (e.st === 'run' ? Math.abs(Math.sin(e.t * 9)) * 0.35 : 0); e.mesh.position.copy(e.pos); e.mesh.rotation.y = e.dir;
  }
  do_hawk(e, dt, d, pp, T) {
    const w = this.game.weather; if ((w?.cur?.rain || 0) > 0.1 || (w?.daylight ?? 1) < 0.35) e.leave = true;
    e.ph += dt * (0.2 + 8 / e.r); const wd = w?.windDir ?? 0; e.c.x += Math.sin(wd) * 1.2 * dt; e.c.z += Math.cos(wd) * 1.2 * dt;
    const nx = e.c.x + Math.cos(e.ph) * e.r, nz = e.c.z + Math.sin(e.ph) * e.r; e.mesh.rotation.y = -e.ph; e.mesh.rotation.z = -0.35; e.mesh.position.set(nx, e.pos.y + Math.sin(e.t * 0.4) * 2, nz); e.pos.x = nx; e.pos.z = nz;
    const f = Math.sin(e.t * 1.5) * 0.06; e.mesh.userData.wl.rotation.z = f; e.mesh.userData.wr.rotation.z = -f;
    if (e.leave) e.pos.y += 8 * dt; if (e.leave && e.pos.y > 140) this.remove(e);
  }
}
function p_noise(g) { return g.player.noise || 0; }
