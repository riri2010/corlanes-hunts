// Fishing: lakes, creeks, bogs and the Pacific. Press 0 for your rod, hold the left button to charge a cast and release to throw.
// Watch the float. When it dives, click to set the hook, then hold the left button to reel in the lulls and let go when the fish runs.
import * as THREE from 'three';
import { ITEMS } from '../data/items.js';
import { LAKE } from '../world/layout.js';
import { clamp, rand, pick, esc, fmtMoney, smoothstep } from '../core/utils.js';

// zones: lake, river, swamp, sea (shore or deep). minD/maxD are water depths in metres at the float.
export const FISH = {
  perch: { name: 'Yellow Perch', kg: [0.15, 0.9], price: 2.4, fight: 0.25, zones: ['lake', 'swamp'], baits: ['worms', 'minnows', 'jig'], w: 4 },
  pike: { name: 'Northern Pike', kg: [1.5, 11], price: 3.4, fight: 0.8, zones: ['lake', 'swamp', 'river'], baits: ['lures', 'minnows', 'jig'], w: 2.2, minD: 1 },
  walleye: { name: 'Walleye', kg: [0.8, 5], price: 5.8, fight: 0.55, zones: ['lake', 'river'], baits: ['jig', 'worms', 'minnows'], w: 2, dusk: true, minD: 1.5 },
  laketrout: { name: 'Lake Trout', kg: [1.5, 14], price: 4.6, fight: 0.75, zones: ['lake'], baits: ['lures', 'minnows', 'jig'], w: 1.1, minD: 4 },
  whitefish: { name: 'Lake Whitefish', kg: [0.6, 3], price: 3, fight: 0.4, zones: ['lake'], baits: ['worms', 'flies'], w: 1.6, minD: 2 },
  rainbow: { name: 'Rainbow Trout', kg: [0.4, 3.2], price: 4.8, fight: 0.6, zones: ['river', 'lake'], baits: ['flies', 'worms', 'lures'], w: 3 },
  grayling: { name: 'Arctic Grayling', kg: [0.3, 1.3], price: 5.2, fight: 0.45, zones: ['river'], baits: ['flies'], w: 2.4 },
  bulltrout: { name: 'Bull Trout', kg: [1, 7], price: 6.4, fight: 0.75, zones: ['river'], baits: ['lures', 'minnows'], w: 0.9, minD: 1 },
  flounder: { name: 'Starry Flounder', kg: [0.5, 3.2], price: 3.2, fight: 0.3, zones: ['sea'], baits: ['herring', 'worms'], w: 3.4, maxD: 3 },
  cod: { name: 'Pacific Cod', kg: [1.5, 9], price: 3.8, fight: 0.5, zones: ['sea'], baits: ['herring', 'jig'], w: 2.6, minD: 2 },
  rockfish: { name: 'Yelloweye Rockfish', kg: [1, 7], price: 7.4, fight: 0.5, zones: ['sea'], baits: ['herring', 'jig', 'lures'], w: 1.6, minD: 3 },
  lingcod: { name: 'Lingcod', kg: [3, 22], price: 6.2, fight: 0.8, zones: ['sea'], baits: ['herring', 'jig', 'lures'], w: 1.3, minD: 4 },
  coho: { name: 'Coho Salmon', kg: [2, 8], price: 6.8, fight: 0.8, zones: ['sea'], baits: ['herring', 'lures', 'flies'], w: 1.7, minD: 2.5 },
  chinook: { name: 'Chinook Salmon', kg: [5, 26], price: 9.4, fight: 0.95, zones: ['sea'], baits: ['herring', 'lures'], w: 0.9, minD: 6 },
  halibut: { name: 'Pacific Halibut', kg: [6, 70], price: 8.2, fight: 1.1, zones: ['sea'], baits: ['herring', 'squid', 'jig'], w: 0.7, minD: 12 },
};
export const BAITS = { worms: 'bait_worms', minnows: 'bait_minnows', herring: 'bait_herring', squid: 'bait_squid', lures: 'lures', jig: 'lure_jig', flies: 'flies' };
export const RODS = { rod_spin: { name: 'spinning rod', max: 14, reel: 1.0, len: 1.9 }, rod_fly: { name: 'fly rod', max: 5, reel: 0.8, len: 2.2 }, rod_surf: { name: 'heavy surf & boat rod', max: 90, reel: 1.35, len: 2.1 } };
const LIVE = new Set(['worms', 'minnows', 'herring', 'squid']); // eaten each cast; lures and flies are reusable

export const fishValue = (s) => { const d = s.data || {}; const sp = FISH[d.species]; return Math.round((sp ? sp.price : 3) * (d.kg || 1) * (0.25 + 0.75 * clamp((d.fresh ?? 100) / 100, 0, 1)) * 100) / 100; };

export class Fishing {
  constructor(game) {
    this.game = game; this.out = false; this.state = 'idle'; this.t = 0; this.charge = 0; this.bait = null; this.rod = null;
    this.tip = new THREE.Vector3(); this.pos = new THREE.Vector3(); this.start = new THREE.Vector3(); this.land = new THREE.Vector3(); this.fish = null; this.tension = 0; this.dist = 0; this.zone = 'lake'; this.nib = 0; this._tick = 0;
    // rod model, carried on the camera
    const rod = new THREE.Group(); const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.014, 1.9, 6), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.5 }));
    cane.rotation.x = Math.PI / 2; cane.position.z = -0.95; rod.add(cane);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 8), new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.9 })); grip.rotation.x = Math.PI / 2; grip.position.z = -0.1; rod.add(grip);
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 12), new THREE.MeshStandardMaterial({ color: 0xb0b4b8, metalness: 0.8, roughness: 0.3 })); reel.position.set(0, -0.045, -0.22); rod.add(reel); this.reel = reel;
    rod.position.set(0.3, -0.34, -0.5); rod.rotation.x = 0.55; rod.rotation.y = 0.12; rod.visible = false; this.rodModel = rod; game.camera.add(rod); if (!game.camera.parent) game.scene.add(game.camera);
    // float and line
    const fl = new THREE.Group(); const top = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe02a1a, roughness: 0.5 })); top.scale.y = 1.25; top.position.y = 0.05; fl.add(top);
    const bot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5 })); bot.position.y = -0.02; fl.add(bot); fl.visible = false; this.float = fl; game.scene.add(fl);
    this.lineGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 14 }, () => new THREE.Vector3())); this.line = new THREE.Line(this.lineGeo, new THREE.LineBasicMaterial({ color: 0xe8e8d8, transparent: true, opacity: 0.8 })); this.line.frustumCulled = false; this.line.visible = false; game.scene.add(this.line);
    // on-screen meters
    const el = document.createElement('div'); el.id = 'fishUI'; el.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:20;pointer-events:none;text-align:center;font-family:Barlow Condensed,sans-serif;color:#fff;text-shadow:0 1px 3px #000;display:none;min-width:300px';
    el.innerHTML = '<div id="fuMsg" style="font-size:22px;font-weight:700;letter-spacing:.5px"></div><div id="fuBars" style="margin-top:4px"></div><div id="fuSub" style="font-size:15px;opacity:.85;margin-top:2px"></div>'; document.body.appendChild(el); this.el = el; this.msg = el.querySelector('#fuMsg'); this.bars = el.querySelector('#fuBars'); this.sub = el.querySelector('#fuSub');
  }
  get g() { return this.game; }
  rodId() { const inv = this.g.inventory; return ['rod_surf', 'rod_spin', 'rod_fly'].find((id) => inv.has(id)) || null; }
  baitList() { const inv = this.g.inventory; return Object.entries(BAITS).filter(([, id]) => inv.has(id)).map(([k]) => k); }
  toggle() {
    const g = this.g, p = g.player;
    if (this.out) { this.putAway(); return; }
    g.spearfish?.putAway();
    const rod = this.rodId(); if (!rod) { g.ui.note('You need a rod. Marinas, Corlanes and the tackle shops sell them.', 'bad'); return; }
    if (p.interior) { g.ui.note('Take the rod outside.', 'info'); return; }
    this.rod = rod; this.out = true; this.state = 'idle'; this.charge = 0; const bl = this.baitList(); if (!bl.includes(this.bait)) this.bait = bl[0] || null;
    g.inventory.weapon = null; g.hunting?.onEquip?.(); this.rodModel.visible = true; g.audio?.click(); this.refresh();
    g.ui.note('Rod out. Hold left button to charge a cast, release to throw. Mouse wheel changes bait. 0 or any slot key puts it away.', 'info');
  }
  putAway() { this.out = false; this.state = 'idle'; this.rodModel.visible = false; this.float.visible = false; this.line.visible = false; this.el.style.display = 'none'; this.fish = null; }
  // which kind of water is at x,z
  zoneAt(x, z) {
    const T = this.g.terrain; if (T.seaU(x, z) > -3) return 'sea';
    for (const s of T.swamps) if (Math.hypot(x - s.x, z - s.z) < s.maxR + 10) return 'swamp';
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < T.lakeR(Math.atan2(z - LAKE.z, x - LAKE.x)) + 14) return 'lake';
    const rn = T.riverNear(x, z); if (rn && rn.d < 60) return 'river';
    return 'lake';
  }
  licenseOk(zone) {
    const L = this.g.licenses;
    if (zone === 'sea') { if (L.has('tidal')) return true; this.g.ui.note('Ocean fishing needs a Tidal Waters Sport Fishing Licence. The marina sells them.', 'bad'); return false; }
    if (L.has('fishing')) return true; this.g.ui.note('You need a Freshwater Fishing Licence. The marinas, Corlanes and the tackle shops sell them.', 'bad'); return false;
  }
  tipPos(out) {
    const g = this.g, cam = g.camera; const first = this.rodModel.visible && g.camMode === 0 && !g.camView;
    if (first) { out.set(0.34, 0.12, -1.95); cam.localToWorld(out); return out; }
    const f = cam.getWorldDirection(new THREE.Vector3()); out.copy(g.player.vehicle ? g.player.vehicle.pos : g.player.pos); out.y += g.player.vehicle ? 1.7 : 1.5; out.x += f.x * 0.9; out.z += f.z * 0.9; return out;
  }
  update(dt) {
    const g = this.g, inp = g.input, p = g.player, T = g.terrain;
    if (inp.hit('Digit0') && !g.modal) this.toggle();
    if (!this.out) return;
    if (p.interior || g.modal) { if (p.interior) this.putAway(); return; }
    this.t += dt; this.tipPos(this.tip);
    this.rodModel.visible = g.camMode === 0 && !g.camView; this.reel.rotation.z += this.state === 'fight' && inp.btn(0) ? dt * 18 : 0;
    const el = this.el; el.style.display = '';
    switch (this.state) {
      case 'idle': {
        const bl = this.baitList(); if (inp.mouse.wheel && bl.length) { const i = bl.indexOf(this.bait); this.bait = bl[(i + (inp.mouse.wheel > 0 ? 1 : bl.length - 1) + (i < 0 ? 1 : 0)) % bl.length]; g.audio?.click(); }
        if (this.bait && !g.inventory.has(BAITS[this.bait])) this.bait = bl[0] || null;
        if (inp.btn(0)) this.charge = Math.min(1, this.charge + dt / 1.0); else if (this.charge > 0.06 && inp.release(0)) { this.cast(); break; } else this.charge = 0;
        this.msg.textContent = this.charge > 0 ? 'Casting…' : 'Rod ready'; this.bars.innerHTML = this.bar(this.charge, '#e8c05a', 'Cast power', 260);
        this.sub.innerHTML = `${esc(RODS[this.rod].name)} · bait: <b>${this.bait ? this.baitName(this.bait) : 'bare hook'}</b>${this.baitList().length > 1 ? ' (wheel)' : ''}`; this.line.visible = false; this.float.visible = false; break;
      }
      case 'fly': {
        const k = Math.min(1, (this.t) / 0.65); this.pos.lerpVectors(this.start, this.land, k); this.pos.y += Math.sin(k * Math.PI) * (2 + this.castD * 0.14); this.float.position.copy(this.pos); this.float.visible = true; this.drawLine(k < 1 ? 0.2 : 0.08);
        if (k >= 1) { this.state = 'wait'; this.t = 0; this.pos.copy(this.land); this.zone = this.zoneAt(this.land.x, this.land.z); this.depth = T.rawDepth(this.land.x, this.land.z); g.audio?.splash(this.land, 0.55); g.wakes?.spawn(this.land.x, this.land.y, this.land.z, 0.2, 1.4, 1.6, 0.4); this.nextBite(); }
        break;
      }
      case 'wait': case 'bite': {
        const wl = T.waterLevelAt(this.land.x, this.land.z); const bobY = wl + 0.03 + Math.sin(this.t * 2.1) * 0.012 - (this.nib > 0 ? 0.05 * Math.sin(this.t * 18) * this.nib : 0) - (this.state === 'bite' ? 0.09 : 0);
        this.float.position.set(this.land.x, bobY, this.land.z); this.float.visible = true; this.drawLine(0.12);
        if (inp.click(2) || inp.hit('KeyR')) { this.reelIn('You reel in.'); break; }
        if (this.nib > 0) this.nib = Math.max(0, this.nib - dt * 1.4);
        if (this.state === 'wait') {
          this.bait && !g.inventory.has(BAITS[this.bait]) && (this.bait = null);
          this.msg.textContent = 'Waiting for a bite…'; this.bars.innerHTML = ''; this.sub.innerHTML = `${esc(this.zone === 'sea' ? 'Pacific Ocean' : this.zone === 'river' ? 'Creek' : this.zone === 'swamp' ? 'Bog water' : 'Loon Lake')} · ${this.depth.toFixed(1)} m deep · right click to reel in`;
          this.biteT -= dt; if (this.biteT > 0 && this.biteT < 2.5 && Math.random() < dt * 1.3) { this.nib = 1; g.wakes?.spawn(this.land.x, wl, this.land.z, 0.1, 0.7, 1, 0.3); }
          if (this.biteT <= 0) { this.state = 'bite'; this.t = 0; this.window = 1.15; this.hooked = this.pickFish(); g.audio?.splash(this.land, 0.3); g.wakes?.spawn(this.land.x, wl, this.land.z, 0.2, 1.8, 1.4, 0.5); if (!this.hooked) this.nextBite(true); else this.state = 'bite'; }
        } else {
          this.window -= dt; this.msg.innerHTML = '<span style="color:#ffd24a">BITE! Click!</span>'; this.bars.innerHTML = '';
          if (inp.click(0)) { this.startFight(); break; }
          if (this.window <= 0) { this.state = 'wait'; this.hooked = null; g.ui.note('It got away with the bait.', 'info'); this.useBait(true); this.nextBite(); }
        }
        break;
      }
      case 'fight': this.fight(dt); break;
    }
    // float falls out of the picture if you wander off
    if ((this.state === 'wait' || this.state === 'bite') && (p.vehicle ? p.vehicle.pos : p.pos).distanceTo(this.land) > 60) { g.ui.note('Too far from the float. You reel in.', 'info'); this.reelIn(); }
  }
  bar(v, col, label, w = 240, zone = null) {
    return `<div style="width:${w}px;margin:2px auto;height:14px;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.5);border-radius:3px;position:relative;overflow:hidden">${zone ? `<div style="position:absolute;left:${zone[0] * 100}%;width:${(zone[1] - zone[0]) * 100}%;top:0;bottom:0;background:rgba(120,200,110,.3)"></div><div style="position:absolute;left:85%;right:0;top:0;bottom:0;background:rgba(220,70,50,.35)"></div>` : ''}<div style="height:100%;width:${clamp(v, 0, 1) * 100}%;background:${col};opacity:.95"></div></div><div style="font-size:13px;opacity:.8;margin-top:-2px">${label}</div>`;
  }
  baitName(k) { return { worms: 'worms', minnows: 'live minnows', herring: 'herring', squid: 'squid', lures: 'spoon lure', jig: 'jig', flies: 'flies' }[k] || k; }
  refresh() { this.el.style.display = ''; }
  cast() {
    const g = this.g, T = g.terrain; const rod = RODS[this.rod]; const f = g.camera.getWorldDirection(new THREE.Vector3()); const hx = f.x, hz = f.z, hl = Math.hypot(hx, hz) || 1;
    let d = 5 + 28 * this.charge * (0.85 + 0.15 * rod.len / 2); const org = g.player.vehicle ? g.player.vehicle.pos : g.player.pos; let ok = false, tx = 0, tz = 0;
    for (; d >= 3; d -= 2) { tx = org.x + hx / hl * d; tz = org.z + hz / hl * d; if (T.rawDepth(tx, tz) > 0.5) { ok = true; break; } }
    this.charge = 0; if (!ok) { g.ui.note('Cast out over open water.', 'info'); return; }
    const zone = this.zoneAt(tx, tz); if (!this.licenseOk(zone)) return;
    this.castD = d; this.start.copy(this.tip); const wl = T.waterLevelAt(tx, tz); this.land.set(tx, wl, tz); this.state = 'fly'; this.t = 0; g.audio?.click(); g.audio?.whoosh?.(0.4);
  }
  drawLine(sag) {
    const a = this.tip, b = this.float.position, pts = this.lineGeo.attributes.position; const n = pts.count;
    for (let i = 0; i < n; i++) { const k = i / (n - 1); pts.setXYZ(i, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * sag * (1 + a.distanceTo(b) * 0.08), a.z + (b.z - a.z) * k); }
    pts.needsUpdate = true; this.line.visible = true;
  }
  reelIn(note) { this.state = 'idle'; this.float.visible = false; this.line.visible = false; this.hooked = null; if (note) this.g.ui.note(note, 'info'); }
  useBait(force) { const id = this.bait && BAITS[this.bait]; if (!id || !LIVE.has(this.bait)) return; if (force || Math.random() < 0.7) { this.g.inventory.remove(id, 1); if (!this.g.inventory.has(id)) this.bait = this.baitList()[0] || null; } }
  nextBite(quick) {
    const g = this.g, h = g.time.hour; const dawn = Math.max(0, 1 - Math.min(Math.abs(h - 6.2), Math.abs(h - 19.6)) / 2.6); const cold = g.weather.temp < -8 ? 0.55 : g.weather.temp < 0 ? 0.8 : 1;
    const act = (0.75 + 0.7 * dawn) * cold * (this.bait ? 1 : 0.4) * (this.zone === 'sea' ? 1.15 : 1);
    this.biteT = quick ? rand(3, 6) : (6 + Math.random() * 15) / act; this.nib = 0;
  }
  pickFish() {
    const h = this.g.time.hour; const dusk = h < 8 || h > 17.5; const depth = this.depth ?? 3; const L = [];
    for (const [id, s] of Object.entries(FISH)) {
      if (!s.zones.includes(this.zone) || depth < (s.minD || 0) || depth > (s.maxD || 99)) continue;
      let w = s.w * (this.bait ? (s.baits.includes(this.bait) ? 1 : 0.3) : 0.25); if (s.dusk) w *= dusk ? 1.6 : 0.6;
      if (this.rod === 'rod_fly' && (id === 'grayling' || id === 'rainbow')) w *= 1.8; L.push([id, w]);
    }
    if (!L.length) return null; let tot = L.reduce((a, b) => a + b[1], 0), r = Math.random() * tot; for (const [id, w] of L) { r -= w; if (r <= 0) return id; } return L[0][0];
  }
  startFight() {
    const g = this.g, s = FISH[this.hooked]; const kg = Math.round((s.kg[0] + (s.kg[1] - s.kg[0]) * Math.pow(Math.random(), 2.1)) * 100) / 100;
    const rod = RODS[this.rod]; const m = clamp(0.62 + 0.55 * kg / rod.max * 3, 0.55, 1.6);
    this.fish = { id: this.hooked, kg, sp: s, stamina: 5 + kg * 0.9 + s.fight * 4, run: 0, runT: rand(0.8, 1.8), m, flat: 0 };
    this.useBait(); this.state = 'fight'; this.t = 0; this.tension = 0.25; this.dist = clamp(this.land.distanceTo(g.player.vehicle ? g.player.vehicle.pos : g.player.pos), 7, 30); g.audio?.splash(this.land, 0.5);
  }
  fight(dt) {
    const g = this.g, inp = g.input, f = this.fish, rod = RODS[this.rod]; const reeling = inp.btn(0);
    f.runT -= dt; if (f.runT <= 0) { if (f.run > 0) { f.run = 0; f.runT = rand(1.1, 2.6) / (0.6 + f.sp.fight * 0.6); } else if (f.stamina > 0) { f.run = rand(0.9, 1.9); f.runT = f.run; f.runDir = Math.random() * 6.28; } else f.runT = 1; }
    const running = f.run > 0 && f.stamina > 0;
    const target = reeling ? (running ? 0.78 + 0.26 * f.m : 0.38 + 0.2 * f.m) : (running ? 0.5 : 0.1);
    this.tension += (target - this.tension) * Math.min(1, dt * 2.6); this.tension = clamp(this.tension + (Math.random() - 0.5) * dt * 0.25, 0, 1.2);
    if (reeling) this.dist -= rod.reel * (running ? 0.28 : 1.25) * dt * (1.4 - 0.5 * this.tension) * (f.stamina < 3 ? 1.35 : 1);
    if (running) { this.dist += dt * (1.5 + f.sp.fight * 2.5) * (reeling ? 0.4 : 1); f.stamina -= dt * (0.9 + this.tension); } else f.stamina -= dt * 0.35 * (0.4 + this.tension);
    this.dist = clamp(this.dist, 0, 38);
    // the float thrashes along the line toward you
    const org = g.player.vehicle ? g.player.vehicle.pos : g.player.pos; const k = this.dist / Math.max(1, this.castD || 15); const wl = g.terrain.waterLevelAt(this.land.x, this.land.z);
    const px = org.x + (this.land.x - org.x) * Math.min(1.2, k), pz = org.z + (this.land.z - org.z) * Math.min(1.2, k); const sw = running ? Math.sin(this.t * 14) * 0.5 : Math.sin(this.t * 4) * 0.12;
    this.float.position.set(px + sw * Math.cos(f.runDir || 0), wl + 0.02, pz + sw * Math.sin(f.runDir || 0)); this.float.visible = true; this.drawLine(0.02 + this.tension * -0.1 + 0.1);
    if (running && Math.random() < dt * 6) g.wakes?.spawn(this.float.position.x, wl, this.float.position.z, 0.15, 1.1, 0.9, 0.35);
    if (reeling && (this._tick -= dt) <= 0) { this._tick = 0.22; g.audio?.click(); }
    const danger = this.tension > 0.86;
    this.msg.innerHTML = running ? `<span style="color:#ff8a6a">${this.fish.kg > 15 ? 'HE\'S TAKING LINE!' : 'FISH IS RUNNING!'} Ease off!</span>` : '<span style="color:#9ae08a">Reel!</span>';
    this.bars.innerHTML = this.bar(this.tension / 1.0, danger ? '#e0503a' : '#8ac06a', 'Line tension (don\'t let it snap)', 280, [0.25, 0.85]) + this.bar(1 - this.dist / 30, '#6ab0e8', `Distance ${this.dist.toFixed(0)} m`, 280);
    this.sub.textContent = running ? 'Let go of the button until it stops pulling' : 'Hold the left button to reel';
    if (this.tension >= 1) { this.lose(true); return; }
    if (this.tension < 0.09) { f.flat += dt; if (f.flat > 2.8) { this.lose(false); return; } } else f.flat = Math.max(0, f.flat - dt);
    if (this.dist <= 1.8) this.landed();
  }
  lose(snap) {
    const g = this.g, id = this.bait && BAITS[this.bait]; this.state = 'idle'; this.float.visible = false; this.line.visible = false; this.fish = null;
    if (snap) { g.ui.note('SNAP! The line broke and the fish is gone.', 'bad'); g.audio?.crash?.(0.12, g.player.pos); if (id && !LIVE.has(this.bait) && Math.random() < 0.6) { g.inventory.remove(id, 1); if (!g.inventory.has(id)) this.bait = this.baitList()[0] || null; } }
    else g.ui.note('The fish threw the hook.', 'bad');
  }
  landed() { const f = this.fish; this.state = 'idle'; this.float.visible = false; this.line.visible = false; this.fish = null; this.present(f); }
  present(f) {
    const g = this.g, sp = f.sp;
    const S = (g.stats.fish ||= { total: 0, kg: 0, best: null, species: {} }); S.total++; S.kg = Math.round((S.kg + f.kg) * 100) / 100; const e = (S.species[f.id] ||= { n: 0, best: 0 }); e.n++; const rec = f.kg > e.best; e.best = Math.max(e.best, f.kg);
    if (!S.best || f.kg > S.best.kg) S.best = { id: f.id, kg: f.kg }; g.audio?.splash(g.player.pos, 0.6); g.audio?.cash?.();
    const val = fishValue({ data: { species: f.id, kg: f.kg, fresh: 100 } });
    const stack = { id: 'fish', qty: 1, data: { name: sp.name, species: f.id, kg: f.kg, fresh: 100, cut: 'whole', detail: `Caught ${g.time.dateStr()}` } };
    g.ui.panel(`<div class="pbox" style="width:min(460px,94vw)"><div class="phead"><h2>${rec ? 'New personal best! ' : ''}${esc(sp.name)}</h2><span class="muted">${f.kg.toFixed(2)} kg</span></div><div class="pbody"><p style="font-size:20px;margin:4px 0">You ${f.how || 'landed'} a <b>${f.kg.toFixed(2)} kg ${esc(sp.name)}</b>.</p><p class="muted">Worth about ${fmtMoney(val)} at the marina. Caught ${S.total} fish so far; biggest ${S.best ? FISH[S.best.id].name + ' ' + S.best.kg.toFixed(1) + ' kg' : ''}.</p></div><div class="pfoot"><button data-rel>Release it</button><button class="primary" data-keep>Keep it</button></div></div>`, (el) => {
      el.querySelector('[data-keep]').onclick = () => { this.keep(stack); g.ui.close(); };
      el.querySelector('[data-rel]').onclick = () => { g.ui.note(`Released the ${sp.name}. Good luck, buddy.`, 'info'); g.ui.close(); };
    });
  }
  keep(stack) {
    const g = this.g, inv = g.inventory, v = g.player.vehicle; const kg = stack.data.kg;
    if (v && v.cargo.canFit(stack)) { v.cargo.add(stack); g.ui.note(`${stack.data.name} (${kg.toFixed(1)} kg) is in the boat's cargo.`, 'good'); return; }
    if (inv.weight() + kg <= inv.capacity) { inv.add(stack); g.ui.note(`Kept the ${stack.data.name} (${kg.toFixed(1)} kg).`, 'good'); return; }
    const st = g.storage.get('locker'); if (st) { st.add(stack); g.ui.note('Too heavy to carry: it went to your cabin locker.', 'info'); return; }
    g.ui.note('Too heavy to carry. You let it go.', 'info');
  }
  // sell every fish in the pack and boats at a marina
  sellAll(containers) {
    let total = 0, n = 0; for (const c of containers) for (const s of [...c.items]) if (s.id === 'fish') { total += fishValue(s); n++; c.removeStack(s); }
    return { total, n };
  }
}
