// Spear fishing: wade in or sit in a boat, ready your spear with the - key, and hunt the fish you can actually see swimming.
// Stand still and they relax; move and they bolt. Tap the left button to jab (short reach), hold it to charge a throw. A line hauls the spear back.
import * as THREE from 'three';
import { FISH } from './fishing.js';
import { clamp, rand, esc } from '../core/utils.js';

const SPEARS = {
  spear_steel: { name: 'barbed steel gigging spear', reach: 3.9, rad: 0.2, speed: 1.12, steel: true },
  spear_fish: { name: 'three-prong fishing spear', reach: 3.1, rad: 0.12, speed: 1.0, steel: false },
};
const COLORS = { perch: 0x7a8a3a, pike: 0x4a6a3a, walleye: 0x9a8a4a, laketrout: 0x6a7a7a, whitefish: 0xc0c4c0, rainbow: 0xb8a8a0, grayling: 0x8a8aa0, bulltrout: 0x6a6a4a, flounder: 0x8a7a5a, cod: 0x8a7a5a, rockfish: 0xd8742a, lingcod: 0x6a6a52, coho: 0xa8b4c0, chinook: 0x8a9aa8, halibut: 0x6a6a5a };
const TARGET = { sea: 12, lake: 9, river: 7, swamp: 6 };

const bodyGeo = new THREE.SphereGeometry(0.5, 12, 9); const tailGeo = new THREE.ConeGeometry(0.5, 1, 4); tailGeo.rotateX(Math.PI / 2); tailGeo.translate(0, 0, -0.5);
const matCache = new Map(); const fishMat = (c) => { let m = matCache.get(c); if (!m) { m = new THREE.MeshStandardMaterial({ color: new THREE.Color(c).lerp(new THREE.Color(0x2a6a7a), 0.12), roughness: 0.55, metalness: 0.15, transparent: true, opacity: 0.95, depthWrite: false }); matCache.set(c, m); } return m; };

function fishMesh(id, len) {
  const g = new THREE.Group(); const flat = id === 'flounder' || id === 'halibut'; const m = fishMat(COLORS[id] || 0x8a8a8a);
  const body = new THREE.Mesh(bodyGeo, m); body.scale.set(len * (flat ? 0.5 : 0.2), len * (flat ? 0.08 : 0.26), len); g.add(body);
  const tail = new THREE.Mesh(tailGeo, m); tail.scale.set(len * (flat ? 0.05 : 0.04), len * (flat ? 0.18 : 0.3), len * 0.35); tail.position.z = -len * 0.46; g.add(tail); g.userData.tail = tail;
  if (!flat) { const dors = new THREE.Mesh(tailGeo, m); dors.scale.set(len * 0.02, len * 0.14, len * 0.3); dors.position.set(0, len * 0.13, -len * 0.05); dors.rotation.x = -0.5; g.add(dors); }
  g.traverse((o) => { o.castShadow = false; o.renderOrder = 4; }); return g;
}

function spearModel(steel) {
  const g = new THREE.Group(); const wood = new THREE.MeshStandardMaterial({ color: steel ? 0x3a2a1a : 0x8a6a3a, roughness: 0.8 }); const metal = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, metalness: 0.85, roughness: 0.25 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 2.1, 7), wood); shaft.rotation.x = Math.PI / 2; shaft.position.z = -0.9; g.add(shaft);
  const prong = (x, len, tiltY) => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.014, len, 6), metal); c.rotation.x = -Math.PI / 2; c.rotation.z = 0; c.position.set(x, 0, -1.95 - len / 2 + 0.03); c.rotation.y = tiltY; g.add(c); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, len * 0.5, 4), metal); r.rotation.x = Math.PI / 2; r.position.set(x, 0, -1.9); g.add(r); };
  prong(0, 0.2, 0); prong(-0.055, 0.15, 0.05); prong(0.055, 0.15, -0.05);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.07, 8), metal); band.rotation.x = Math.PI / 2; band.position.z = -1.93; g.add(band);
  if (steel) for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 4), metal); b.rotation.x = Math.PI / 2; b.position.set(s * 0.02, 0, -2.07); g.add(b); }
  return g;
}

export class SpearFishing {
  constructor(game) {
    this.game = game; this.out = false; this.state = 'idle'; this.t = 0; this.charge = 0; this.def = null; this.fishes = []; this.spawnT = 0; this.licT = 0;
    this.O = new THREE.Vector3(); this.D = new THREE.Vector3(); this.tip = new THREE.Vector3(); this.last = new THREE.Vector3(); this.pspeed = 0;
    this.held = spearModel(false); this.held.position.set(0.28, -0.24, -0.55); this.held.rotation.set(0.1, 0.07, 0); this.held.visible = false; game.camera.add(this.held); if (!game.camera.parent) game.scene.add(game.camera);
    this.thrown = spearModel(false); this.thrown.visible = false; game.scene.add(this.thrown); this.vel = new THREE.Vector3(); this.sp = new THREE.Vector3(); this.attached = null; this.inWater = false;
    this.lineGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 10 }, () => new THREE.Vector3())); this.line = new THREE.Line(this.lineGeo, new THREE.LineBasicMaterial({ color: 0xe8e0c8, transparent: true, opacity: 0.85 })); this.line.frustumCulled = false; this.line.visible = false; game.scene.add(this.line);
    this.group = new THREE.Group(); this.group.name = 'spearfish'; game.scene.add(this.group);
    const el = document.createElement('div'); el.id = 'spearUI'; el.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:20;pointer-events:none;text-align:center;font-family:Barlow Condensed,sans-serif;color:#fff;text-shadow:0 1px 3px #000;display:none;min-width:300px';
    el.innerHTML = '<div class="suMsg" style="font-size:22px;font-weight:700;letter-spacing:.5px"></div><div class="suBar" style="margin-top:4px"></div><div class="suSub" style="font-size:15px;opacity:.85;margin-top:2px"></div>'; document.body.appendChild(el); this.el = el; this.msg = el.querySelector('.suMsg'); this.bar = el.querySelector('.suBar'); this.sub = el.querySelector('.suSub');
  }
  get g() { return this.game; }
  spearId() { const inv = this.g.inventory; return ['spear_steel', 'spear_fish'].find((id) => inv.has(id)) || null; }
  toggle() {
    const g = this.g, p = g.player;
    if (this.out) { this.putAway(); return; }
    const id = this.spearId(); if (!id) { g.ui.note('You need a fishing spear. Marinas and the Bog Rat Trading Post sell them.', 'bad'); return; }
    if (p.interior) { g.ui.note('Take the spear outside.', 'info'); return; }
    g.fishing?.putAway(); this.def = SPEARS[id]; this.out = true; this.state = 'idle'; this.charge = 0; g.inventory.weapon = null; g.hunting?.onEquip?.();
    this.held.parent.remove(this.held); this.held = this.rebuildHeld(this.def.steel); this.held.visible = true; this.thrown.parent.remove(this.thrown); this.thrown = spearModel(this.def.steel); this.thrown.visible = false; g.scene.add(this.thrown);
    g.audio?.click(); g.ui.note('Spear ready. Stand still and let the fish settle. Tap the left button to jab, hold to throw. - puts it away.', 'info');
  }
  rebuildHeld(steel) { const h = spearModel(steel); h.position.set(0.28, -0.24, -0.55); h.rotation.set(0.1, 0.07, 0); this.g.camera.add(h); return h; }
  putAway() { this.out = false; this.state = 'idle'; this.held.visible = false; this.thrown.visible = false; this.line.visible = false; this.el.style.display = 'none'; this.attached = null; this.clearFish(); }
  clearFish() { for (const f of this.fishes) this.group.remove(f.mesh); this.fishes.length = 0; }
  // eye and aim direction (works in first or third person, on foot or in a boat)
  aim() {
    const g = this.g, cam = g.camera; cam.getWorldDirection(this.D); const v = g.player.vehicle;
    if (g.camMode === 0 && !g.camView) cam.getWorldPosition(this.O); else { this.O.copy(v ? v.pos : g.player.pos); this.O.y += v ? 1.7 : 1.5; }
    const first = this.held.visible && g.camMode === 0 && !g.camView;
    if (first) { this.tip.set(0.3, -0.12, -1.3); cam.localToWorld(this.tip); } else { this.tip.copy(this.O).addScaledVector(this.D, 0.9); this.tip.y -= 0.35; }
  }
  waterAt(x, z) { const T = this.g.terrain; const d = T.rawDepth(x, z); if (d < 0.05) return null; const wl = T.waterLevelAt(x, z); return wl > -1e8 ? { wl, d } : null; }
  // ---- fish
  spawnFish() {
    const g = this.g, T = g.terrain, O = this.O; const base = Math.atan2(this.D.x, this.D.z);
    for (let tries = 0; tries < 8; tries++) {
      const a = base + rand(-1.75, 1.75), r = rand(4, 22), x = O.x + Math.sin(a) * r, z = O.z + Math.cos(a) * r; const w = this.waterAt(x, z); if (!w || w.d < 0.45 || w.d > 7) continue;
      const zone = g.fishing.zoneAt(x, z); const L = []; for (const [id, s] of Object.entries(FISH)) { if (!s.zones.includes(zone) || w.d < Math.min(s.minD || 0, 1.1) || w.d > (s.maxD || 99)) continue; L.push([id, s.w]); }
      if (!L.length) continue; let tot = L.reduce((q, b) => q + b[1], 0), rr = Math.random() * tot, id = L[0][0]; for (const [i, wt] of L) { rr -= wt; if (rr <= 0) { id = i; break; } }
      const s = FISH[id]; const kg = Math.round((s.kg[0] + (s.kg[1] - s.kg[0]) * Math.pow(Math.random(), 2.6)) * 100) / 100; const len = clamp(0.2 * Math.cbrt(kg) * 2.5, 0.3, 1.8);
      const mesh = fishMesh(id, len); const flat = id === 'flounder' || id === 'halibut'; const f = { id, kg, sp: s, len, zone, mesh, x, z, h: rand(0, 6.28), spd: rand(0.25, 0.7), flee: 0, flat, dy: Math.random(), sk: 3.4 + s.fight * 3 + (kg > 12 ? 1.5 : 0), t: rand(0, 9), dead: false };
      mesh.position.set(x, this.fishY(f, w), z); mesh.rotation.y = f.h; this.group.add(mesh); this.fishes.push(f); return;
    }
  }
  fishY(f, w) { const bed = w.wl - w.d; return f.flat ? bed + 0.07 : bed + clamp(w.d * (0.25 + 0.5 * f.dy), 0.18, Math.max(0.2, w.d - 0.15)) ; }
  scare(x, z, r) { for (const f of this.fishes) { if (Math.hypot(f.x - x, f.z - z) < r) this.bolt(f, x, z); } }
  bolt(f, x, z) { f.flee = rand(1.2, 2.2); f.h = Math.atan2(f.x - x, f.z - z) + rand(-0.5, 0.5); }
  updateFish(dt) {
    const g = this.g, O = this.O; const stealth = this.pspeed < 0.6 ? 0.45 : this.pspeed > 3.5 ? 1.4 : 1;
    for (let i = this.fishes.length - 1; i >= 0; i--) {
      const f = this.fishes[i]; f.t += dt; const d = Math.hypot(f.x - O.x, f.z - O.z);
      if (d > 38 || f.dead) { this.group.remove(f.mesh); this.fishes.splice(i, 1); continue; }
      if (f.flee <= 0 && d < f.sk * stealth && (this.pspeed > 0.6 || d < 1.6)) this.bolt(f, O.x, O.z);
      let spd = f.flee > 0 ? 3.4 + f.sp.fight * 2.5 : f.spd; if (f.flee > 0) f.flee -= dt; else f.h += Math.sin(f.t * 0.7 + f.dy * 9) * dt * 0.5;
      const nx = f.x + Math.sin(f.h) * spd * dt, nz = f.z + Math.cos(f.h) * spd * dt; const w = this.waterAt(nx, nz);
      if (!w || w.d < (f.flat ? 0.3 : 0.4)) { f.h += Math.PI * 0.6 + rand(-0.4, 0.4); if (f.flee > 0) f.flee = 0; } else { f.x = nx; f.z = nz; f.mesh.position.set(nx, THREE.MathUtils.lerp(f.mesh.position.y, this.fishY(f, w), Math.min(1, dt * 3)), nz); }
      f.mesh.rotation.y = f.h; const tail = f.mesh.userData.tail; if (tail) tail.rotation.y = Math.sin(f.t * (4 + spd * 3)) * (0.35 + spd * 0.08);
    }
    this.spawnT -= dt; const cur = this.fishes.length; const zone = this.fishes[0]?.zone || g.fishing.zoneAt(O.x + this.D.x * 8, O.z + this.D.z * 8); const want = TARGET[zone] || 8;
    if (cur < want && this.spawnT <= 0) { this.spawnFish(); this.spawnT = 0.35; }
  }
  // closest fish to the ray: returns {f, t}
  rayFish(o, d, maxLen, rad) { let best = null; for (const f of this.fishes) { const m = f.mesh.position; const vx = m.x - o.x, vy = m.y - o.y, vz = m.z - o.z; const t = vx * d.x + vy * d.y + vz * d.z; if (t < 0.2 || t > maxLen) continue; const cx = vx - d.x * t, cy = vy - d.y * t, cz = vz - d.z * t; if (Math.hypot(cx, cy, cz) < rad + f.len * 0.42 && (!best || t < best.t)) best = { f, t }; } return best; }
  zoneForAim() { const g = this.g; const nf = this.rayFish(this.O, this.D, 30, 1.4); if (nf) return nf.f.zone; return g.fishing.zoneAt(this.O.x + this.D.x * 8, this.O.z + this.D.z * 8); }
  allowed() { const z = this.zoneForAim(); const L = this.g.licenses; if (z === 'sea' ? L.has('tidal') : L.has('fishing')) return true; if (this.licT <= 0) { this.licT = 2.5; this.g.fishing.licenseOk(z); } return false; }
  catchFish(f) {
    const g = this.g; f.dead = true; const S = (g.stats.fish ||= { total: 0, kg: 0, best: null, species: {} }); S.speared = (S.speared || 0) + 1;
    g.fishing.present({ id: f.id, kg: f.kg, sp: f.sp, how: 'speared' });
  }
  splash(x, z, big) { const g = this.g, w = this.waterAt(x, z); if (!w) return; g.audio?.splash(new THREE.Vector3(x, w.wl, z), big ? 0.55 : 0.3); g.wakes?.spawn(x, w.wl, z, 0.2, big ? 1.8 : 1.2, 1.5, 0.4); }
  // ---- per frame
  update(dt) {
    const g = this.g, inp = g.input, p = g.player; this.licT -= dt;
    const pp = p.vehicle ? p.vehicle.pos : p.pos; this.pspeed = THREE.MathUtils.lerp(this.pspeed, pp.distanceTo(this.last) / Math.max(dt, 1e-3), Math.min(1, dt * 6)); this.last.copy(pp);
    if (inp.hit('Minus') && !g.modal) this.toggle();
    if (!this.out) return;
    if (p.interior || g.modal) { if (p.interior) this.putAway(); return; }
    if (g.inventory.weapon || g.fishing?.out) { this.putAway(); return; }
    this.t += dt; this.aim(); this.updateFish(dt); const d = this.def; this.el.style.display = '';
    this.held.visible = g.camMode === 0 && !g.camView && (this.state === 'idle' || this.state === 'jab');
    switch (this.state) {
      case 'idle': {
        if (inp.btn(0)) this.charge = Math.min(1, this.charge + dt / 0.9);
        else if (this.charge > 0) { const c = this.charge; this.charge = 0; if (inp.release(0) || c > 0) { if (c < 0.2) this.startJab(); else this.throwSpear(c); } }
        const k = this.charge; this.held.position.set(0.28, -0.24 + k * 0.05, -0.55 + k * 0.32); this.held.rotation.set(0.1 + k * 0.35, 0.07, 0);
        const near = this.rayFish(this.O, this.D, d.reach, d.rad + 0.1);
        this.msg.innerHTML = this.charge > 0.2 ? 'Throwing…' : near ? '<span style="color:#ffd24a">In reach</span>' : this.fishes.length ? 'Fish in the water. Stay still.' : 'Looking for fish…';
        this.bar.innerHTML = this.charge > 0.05 ? `<div style="width:240px;margin:2px auto;height:12px;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.5);border-radius:3px;overflow:hidden"><div style="height:100%;width:${this.charge * 100}%;background:#e8c05a"></div></div>` : '';
        this.sub.innerHTML = `${esc(d.name)} · tap to jab (${d.reach} m) · hold to throw · ${this.pspeed < 0.6 ? 'sneaking: fish are calm' : 'moving: fish are spooked'}`;
        break;
      }
      case 'jab': {
        this.t0 += dt; const k = Math.min(1, this.t0 / 0.34); this.held.position.set(0.22, -0.2, -0.5 - Math.sin(k * Math.PI) * 0.75); this.held.rotation.set(0.02, 0.03, 0);
        if (!this.jabbed && k > 0.33) { this.jabbed = true; this.resolveJab(); }
        if (k >= 1) { this.state = 'idle'; }
        break;
      }
      case 'flying': this.flyUpdate(dt); break;
      case 'return': this.returnUpdate(dt); break;
    }
  }
  startJab() { if (!this.allowed()) return; this.state = 'jab'; this.t0 = 0; this.jabbed = false; this.g.audio?.whoosh?.(0.3); }
  resolveJab() {
    const g = this.g, d = this.def; const hit = this.rayFish(this.O, this.D, d.reach, d.rad);
    // where the spear crosses the water
    const D = this.D, O = this.O; let ex = O.x + D.x * d.reach * 0.8, ez = O.z + D.z * d.reach * 0.8; const wl0 = g.terrain.waterLevelAt(ex, ez);
    if (hit) { const f = hit.f; this.splash(f.x, f.z, false); this.scare(f.x, f.z, 5); this.catchFish(f); g.audio?.click(); }
    else { if (wl0 > -1e8 && D.y < -0.05) { const t = (wl0 - O.y) / D.y; if (t > 0 && t < d.reach + 2) { const sx = O.x + D.x * t, sz = O.z + D.z * t; this.splash(sx, sz, false); this.scare(sx, sz, 4.5); } } g.ui.note('Missed. Fish don\'t sit where they look to be. Try aiming just below.', 'info'); }
  }
  throwSpear(c) {
    if (!this.allowed()) return; const d = this.def;
    this.sp.copy(this.tip); this.vel.copy(this.D).multiplyScalar((11 + 17 * c) * d.speed); this.state = 'flying'; this.t0 = 0; this.inWater = false; this.waterT = 0; this.attached = null;
    this.thrown.visible = true; this.thrown.position.copy(this.sp); this.orient(); this.held.visible = false; this.g.audio?.whoosh?.(0.6);
  }
  orient() { const T = this.tmp || (this.tmp = new THREE.Vector3()); T.copy(this.sp).sub(this.vel); this.thrown.position.copy(this.sp); this.thrown.lookAt(T); }
  flyUpdate(dt) {
    const g = this.g, d = this.def; this.t0 += dt; const steps = Math.max(1, Math.ceil(dt / 0.008)), h = dt / steps; let done = false;
    for (let i = 0; i < steps && !done; i++) {
      const w = this.waterAt(this.sp.x, this.sp.z); const under = w && this.sp.y < w.wl;
      if (under) {
        if (!this.inWater) { this.inWater = true; this.splash(this.sp.x, this.sp.z, true); this.scare(this.sp.x, this.sp.z, 5.5); }
        this.vel.multiplyScalar(Math.exp(-4.2 * h)); this.vel.y -= 1.5 * h; this.waterT += h;
        for (const f of this.fishes) { if (f.dead) continue; const m = f.mesh.position; if (Math.hypot(m.x - this.sp.x, m.y - this.sp.y, m.z - this.sp.z) < 0.3 + f.len * 0.45 + d.rad) { this.attached = f; done = true; break; } }
        if (this.sp.y < w.wl - w.d + 0.05 || this.vel.length() < 1.3 || this.waterT > 1.1) done = true;
      } else {
        this.vel.y -= 9.8 * h; if (this.inWater) done = true;
        const gh = g.terrain.heightAt(this.sp.x, this.sp.z); if (this.sp.y < gh + 0.05 && !w) done = true;
      }
      this.sp.addScaledVector(this.vel, h);
      if (this.t0 > 5) done = true;
    }
    this.orient(); this.tether(0.15);
    if (done) { this.state = 'return'; this.t0 = 0; if (this.attached) { this.attached.flee = 0; } else if (!this.inWater) this.g.ui.note('The spear landed dry. Throw into the water.', 'info'); }
  }
  returnUpdate(dt) {
    this.t0 += dt; const to = this.tip; const dir = new THREE.Vector3().subVectors(to, this.sp); const dist = dir.length(); const sp = 16 + this.t0 * 10;
    if (dist < 0.7 || this.t0 > 6) {
      const f = this.attached; this.attached = null; this.thrown.visible = false; this.line.visible = false; this.state = 'idle';
      if (f && !f.dead) this.catchFish(f); return;
    }
    dir.normalize(); this.vel.copy(dir).multiplyScalar(sp); this.sp.addScaledVector(dir, Math.min(dist, sp * dt)); this.sp.y = Math.max(this.sp.y, (this.waterAt(this.sp.x, this.sp.z)?.wl ?? -1e9) - 0.15 + Math.min(1, this.t0) * 0.6);
    this.orient(); this.vel.negate(); this.orient(); this.vel.negate();
    if (this.attached) { const f = this.attached; f.mesh.position.copy(this.sp); f.mesh.position.z -= 0; f.mesh.rotation.y += dt * 9; f.x = this.sp.x; f.z = this.sp.z; }
    this.tether(0.05);
  }
  tether(sag) {
    const a = this.tip, b = this.sp, pts = this.lineGeo.attributes.position, n = pts.count;
    for (let i = 0; i < n; i++) { const k = i / (n - 1); pts.setXYZ(i, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * sag * (1 + a.distanceTo(b) * 0.1), a.z + (b.z - a.z) * k); }
    pts.needsUpdate = true; this.line.visible = true;
  }
}
