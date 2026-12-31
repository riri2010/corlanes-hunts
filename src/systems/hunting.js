// Hunting: weapon viewmodels, aiming/scopes/sway/breath, ballistics & hit zones, bows, binoculars & rangefinder,
// calls, reading tracks and blood, headlamp, and hunting regulations (legal light, town, roads, seasons, tags).
import { ScopeView } from './scope.js';
import { launchAngle } from './gunsmith.js';
import * as THREE from 'three';
import { PART_LAYER } from '../core/rig.js';
import { ITEMS } from '../data/items.js';
import { makeItemModel } from '../data/itemModels.js';
import { buildHands, isGun } from '../data/gunModels.js';
import { mergeChildren } from '../world/batch.js';
import { lookFor } from '../entities/playerBody.js';
import { clamp, lerp, damp, rand, fmtMoney, esc } from '../core/utils.js';
import { SPECIES, diff } from '../entities/animals.js';
import { joint } from '../entities/animalModels.js';
import { dirTo } from './huntlog.js';

const CALL_SOUND = { elk: 'elk', elkcow: 'elkcow', moose: 'moose', deer: 'deergrunt', rattle: 'rattle', duck: 'duck', goose: 'goose', predator: 'predator', calm: 'whistle', bigfoot: 'whistle' };
const WEAPONS = ['rifle_3006', 'rifle_308', 'rifle_300wm', 'rifle_243', 'rifle_3030', 'rifle_65cm', 'rifle_7mm', 'rifle_22lr', 'shotgun_12', 'shotgun_ou', 'shotgun_slug', 'pistol_9mm', 'pistol_45', 'pistol_10mm', 'revolver_357', 'revolver_44', 'muzzle_inline', 'muzzle_flint', 'muzzle_capball', 'bow_compound', 'supercharger', 'ray_gun', 'giant_slayer'];
const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const bearing = (yaw) => DIRS[Math.round((((Math.atan2(Math.sin(yaw), -Math.cos(yaw)) * 180 / Math.PI) + 360) % 360) / 45) % 8]; // yaw: model forward (sin,cos)

export class Hunting {
  constructor(game) {
    this.game = game; this.aiming = false; this.aimT = 0; this.scoped = false; this.zoomLevel = this.zoomNow = 1; this.view = new ScopeView(game); this.binos = false; this.binoZoom = 8; this.breath = 1; this.holding = false;
    this.cycleT = 0; this.reloadT = 0; this.draw = 0; this.motion = 0; this.vm = null; this.vmId = null; this.activeCall = null; this.lastShot = null; this.headlamp = false;
    this.ray = new THREE.Raycaster(); this.ray.layers.enable(PART_LAYER); this.swayT = 0; this.flash = null;
    this.lamp = game.lights.head; this.lamp.position.set(0, 0.1, 0); this.lamp.target.position.set(0, 0, -5); 
    const fm = new THREE.SpriteMaterial({ color: 0xffd08a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); this.flash = new THREE.Sprite(fm); this.flash.scale.set(0.25, 0.25, 1);
    const pc = document.createElement('canvas'); pc.width = pc.height = 64; const px = pc.getContext('2d'), pg = px.createRadialGradient(32, 32, 2, 32, 32, 31); pg.addColorStop(0, 'rgba(255,255,255,1)'); pg.addColorStop(0.5, 'rgba(255,255,255,.55)'); pg.addColorStop(1, 'rgba(255,255,255,0)'); px.fillStyle = pg; px.fillRect(0, 0, 64, 64);
    this.puffs = []; const pm = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(pc), color: 0x9a8a70, transparent: true, opacity: 0.6, depthWrite: false }); for (let i = 0; i < 8; i++) { const s = new THREE.Sprite(pm.clone()); s.visible = false; game.scene.add(s); this.puffs.push({ s, t: 0 }); }
  }
  get def() { const id = this.game.inventory.weapon; return id ? ITEMS[id] : null; }
  ownedWeapons() { const l = [...WEAPONS, ...(this.game.gunsmith?.ids() || [])].filter((id) => this.game.inventory.has(id)); if (this.game.inventory.has('camera')) l.push('camera'); if (this.game.fishing?.rodId()) l.push('rod'); return l; } // the camera sits in the next free slot after the guns
  inHands() { return this.game.fishing?.out ? 'rod' : this.game.photos?.on ? 'camera' : this.game.inventory.weapon; }
  // pick a slot item (null = hands empty); the camera raises the viewfinder instead of being a gun
  pick(id) { const g = this.game, inv = g.inventory; if (id === 'rod') { if (g.photos?.on) g.photos.toggle(false); inv.weapon = null; this.onEquip(); if (!g.fishing.out) g.fishing.toggle(); return; } if (g.fishing?.out) g.fishing.putAway(); if (id === 'camera') { inv.weapon = null; this.onEquip(); g.photos?.toggle(true); return; } if (g.photos?.on) g.photos.toggle(false); inv.weapon = id; if (id && inv.loaded[id] === undefined) inv.loaded[id] = 0; this.onEquip(); }
  onEquip() {
    const g = this.game; if (this.vm) { g.camera.remove(this.vm); this.vm = null; } this.vmId = null; this.aiming = false;
    g.gunsmith?.close(); const id = g.inventory.weapon; if (!id) return;
    const m = makeItemModel(id); const grp = new THREE.Group(); grp.add(m); if (isGun(ITEMS[id].model)) { const k = lookFor(g.inventory.slots, g.stats?.look), hands = buildHands(ITEMS[id], { skin: k.skin, gloves: k.gloves, sleeve: k.shirt }); mergeChildren(hands); m.add(hands); } m.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 3; } });
    if (ITEMS[id].wtype === 'bow') { m.rotation.set(0, 0, -0.25); }
    grp.add(this.flash); this.flash.position.set(0, 0.05, ITEMS[id].flashZ ?? (ITEMS[id].wtype === 'shotgun' ? -0.85 : -0.82));
    g.camera.add(grp); this.vm = grp; this.vmId = id; g.audio?.cloth(); g.ui.note(`${ITEMS[id].name.split(',')[0]} ready · ${g.inventory.loaded[id] || 0} loaded${(g.inventory.loaded[id] || 0) === 0 ? ' (R to load)' : ''}`, 'info');
  }
  slotKeys() {
    const g = this.game, inp = g.input, inv = g.inventory;
    if (inp.hit('BracketRight') || inp.hit('BracketLeft')) { const ws = this.ownedWeapons(); if (ws.length) { const i = ws.indexOf(this.inHands()); const n = inp.hit('BracketRight') ? (i + 1) % ws.length : (i <= 0 ? ws.length - 1 : i - 1); this.pick(ws[n]); } }
    for (let k = 1; k <= 9; k++) if (inp.hit('Digit' + k)) { const ws = this.ownedWeapons(); const id = ws[k - 1]; if (!id) { if (this.inHands()) this.pick(null); else g.ui.note(ws.length ? `No weapon in slot ${k}.` : 'You don\'t own a weapon yet. Greg sells them at Corlanes.', 'info'); } else this.pick(this.inHands() === id ? null : id); }
  }
  // ---------------------------------------------- per frame
  update(dt) {
    const g = this.game, inp = g.input, p = g.player, inv = g.inventory;
    this.cycleT = Math.max(0, this.cycleT - dt); this.reloadT = Math.max(0, this.reloadT - dt);
    for (const pf of this.puffs) if (pf.t > 0) { pf.t -= dt; pf.s.material.opacity = pf.t * 0.6; pf.s.scale.multiplyScalar(1 + dt * 1.5); pf.s.position.y += dt * 0.3; if (pf.t <= 0) pf.s.visible = false; }
    if (this.zapT > 0) { this.zapT -= dt; this.zapG.children.forEach((q, i) => (q.material.opacity = [0.95, 0.55, 0.3][i] * Math.max(0, this.zapT / 0.13))); if (this.zapT <= 0) this.zapG.visible = false; }
    this.flash.material.opacity = Math.max(0, this.flash.material.opacity - dt * 20);
    // headlamp
    if (g.story?.lamp(inp)) this.headlamp = true; // down the mine it has a mind of its own
    else if (inp.hit('KeyL') && !g.modal && !inp.down('ShiftLeft') && inv.has('headlamp')) { this.headlamp = !this.headlamp; g.audio?.click(); }
    this.lamp.intensity = this.headlamp && !p.vehicle ? 60 * (g.story?.lampK ?? 1) : 0;
    const busy = g.modal || p.vehicle || g.fishing?.out || g.spearfish?.out || g.photos?.on;
    if (this.vm) this.vm.visible = !busy && !this.binos && !(this.scoped && this.aimT > 0.85) && !g.camView;
    if ((g.photos?.on || g.fishing?.out) && !g.modal && !p.vehicle && !g.spearfish?.out) this.slotKeys(); // slot keys still work with the camera up or the rod out
    if (busy) { this.aiming = false; this.binos = false; this.setFov(dt); this.overlays(dt); return; }
    // weapon select
    this.slotKeys();

    if (inv.weapon && this.vmId !== inv.weapon) this.onEquip();
    if (inv.weapon && !inv.has(inv.weapon)) { inv.weapon = null; this.onEquip(); }
    // binoculars
    if (inp.hit('KeyB')) { const o = inv.bestOptic(); if (!o) g.ui.note('You need binoculars. Corlanes has them in the glass case.', 'bad'); else { this.binos = !this.binos; this.binoZoom = ITEMS[o].zoom; this.aiming = false; g.audio?.cloth(); } }
    // calls
    const calls = inv.items.filter((s) => ITEMS[s.id]?.call).map((s) => s.id);
    if (!calls.includes(this.activeCall)) this.activeCall = calls[0] || null;
    if (inp.hit('KeyQ') && calls.length) { this.activeCall = calls[(calls.indexOf(this.activeCall) + 1) % calls.length]; g.ui.note(`Call selected: ${ITEMS[this.activeCall].name} (F to use)`, 'info'); }
    if (inp.hit('KeyF')) { if (!this.inspectSign()) this.useCall(); }
    const d = this.def;
    // aiming
    this.aiming = !!d && inp.btn(2) && !this.binos && this.reloadT <= 0;
    this.aimT = damp(this.aimT, this.aiming ? 1 : 0, 9, dt);
    this.scoped = !!d && d.zoom[1] > 1;
    // turrets: T looks at the elevation turret, T again windage, T again back to the scope; scroll dials
    const gs = g.gunsmith;
    if (gs && inp.hit('KeyT') && !g.player.vehicle && inv.weapon) gs.toggle(inv.weapon);
    if (gs && gs.mode && (!inv.weapon || g.player.vehicle || this.binos)) gs.close();
    if (gs && gs.mode && inp.mouse.wheel) gs.scroll(inv.weapon, inp.mouse.wheel);
    else if (this.aiming && this.scoped && inp.mouse.wheel) { const z = this.zoomLevel; this.zoomLevel = clamp(z - Math.sign(inp.mouse.wheel) * Math.max(1, Math.round(z * 0.15)), d.zoom[0], d.zoom[1]); if (this.zoomLevel !== z) g.audio?.click(); }
    if (d) { this.zoomLevel = clamp(this.zoomLevel, d.zoom[0], d.zoom[1]); this.zoomNow = this.aiming && this.aimT > 0.85 ? damp(this.zoomNow, this.zoomLevel, 14, dt) : Math.max(1, this.zoomLevel * 0.75); if (Math.abs(this.zoomNow - this.zoomLevel) < 0.01) this.zoomNow = this.zoomLevel; } // the zoom ring turns smoothly
    if (gs) { gs.draw(inv.weapon); gs.hud(inv.weapon, this.aiming && this.scoped && this.aimT > 0.85 && !this.binos); }
    if (this.binos && inp.mouse.wheel) this.binoZoom = clamp(this.binoZoom - Math.sign(inp.mouse.wheel), 4, ITEMS[inv.bestOptic()]?.zoom || 8);
    // breath hold
    const wantHold = this.aiming && inp.down('ShiftLeft');
    if (wantHold && this.breath > 0) { this.breath = Math.max(0, this.breath - dt / 6); this.holding = true; } else { this.holding = false; this.breath = Math.min(1, this.breath + dt / (this.breath <= 0 ? 8 : 4)); }
    if (wantHold && this.breath <= 0 && !this._gasp) { this._gasp = true; g.ui.note('Out of breath!', 'bad'); } if (!wantHold) this._gasp = false;
    this.sway(dt);
    // reload
    if (inp.hit('KeyR') && d && !this.binos && this.reloadT <= 0) this.reload();
    if (inp.hit('KeyR') && this.binos) this.range();
    // fire
    if (d && !this.binos && this.reloadT <= 0) {
      if (d.wtype === 'bow') {
        if (inp.btn(0) && (inv.loaded[inv.weapon] || 0) > 0) { this.draw = Math.min(1.2 + 5, this.draw + dt); if (this.draw > 0.2 && !this._drawSnd) { this._drawSnd = true; g.audio?.cloth(); } }
        if (inp.release(0)) { if (this.draw >= 0.9) this.fire(); else if (this.draw > 0) g.ui.note('Draw fully before releasing (hold the mouse button).', 'info'); this.draw = 0; this._drawSnd = false; }
        if (inp.click(0) && (inv.loaded[inv.weapon] || 0) === 0) { g.audio?.dryFire(); g.ui.note('Nock an arrow first (R).', 'info'); }
      } else if (inp.click(0) || (this.def.auto && inp.btn(0) && inv.loaded[inv.weapon] > 0)) { if (this.cycleT > 0) {} else if ((inv.loaded[inv.weapon] || 0) <= 0) { g.audio?.dryFire(); g.ui.note('Empty. Press R to reload.', 'bad'); } else this.fire(); }
    }
    this.motion = damp(this.motion, Math.abs(inp.mouse.dx) + Math.abs(inp.mouse.dy) > 4 ? 0.5 : 0, 4, dt);
    this.viewmodel(dt);
    this.setFov(dt); this.overlays(dt);
    if (this.binos) this.binoInfo(dt);
  }
  sway(dt) {
    const g = this.game, p = g.player, S = g.survival; this.swayT += dt;
    let amp = 0.0022 + (p.heart - 70) * 0.00006 + (S ? Math.max(0, S.fatigue - 50) * 0.00004 : 0) + (S && S.body < 35.8 ? 0.003 : 0);
    amp *= { stand: 1, crouch: 0.65, prone: 0.3 }[p.stance] || 1; amp *= diff(g).sway * (g.huntlog?.steady() ?? 1); if (p.stand) amp *= 0.5; if (g.inventory.has('shooting_sticks') && p.stance !== 'prone' && !p.stand) amp *= 0.6;
    if (g.inventory.isWearing('gloves') && g.weather.temp < 0) amp *= 0.85;
    if (this.holding) amp *= 0.15; else if (this.breath <= 0) amp *= 2.2;
    if (this.def?.wtype === 'bow' && this.draw > 4) amp *= 1 + (this.draw - 4) * 1.5;
    const k = this.aiming ? 1 : this.binos ? 0.6 : 0.15;
    const tx = (Math.sin(this.swayT * 0.9) * 0.6 + Math.sin(this.swayT * 2.3) * 0.3 + Math.sin(this.swayT * 5.1) * 0.1) * amp * k;
    const ty = (Math.sin(this.swayT * 1.3 + 1) * 0.6 + Math.sin(this.swayT * 3.1) * 0.25 + Math.sin(this.swayT * 0.5) * 0.4) * amp * k + (this.breath > 0 && !this.holding ? Math.sin(this.swayT * 1.6) * amp * 0.5 * k : 0);
    p.sway.x = damp(p.sway.x, tx, 6, dt); p.sway.y = damp(p.sway.y, ty, 6, dt);
  }
  viewmodel(dt) {
    if (!this.vm) return; const d = this.def; const a = this.aimT; const p = this.game.player;
    const bob = Math.sin(p.bob * 2) * 0.01 * clamp(p.speed / 3.6, 0, 1.5);
    const pis = d.model === 'pistol' || d.model === 'revolver'; const hip = d.wtype === 'bow' ? new THREE.Vector3(0.18, -0.2, -0.45) : pis ? new THREE.Vector3(0.15, -0.135, -0.4) : new THREE.Vector3(0.2, -0.22, -0.4);
    const ads = d.wtype === 'bow' ? new THREE.Vector3(0.012, -0.091, -0.5 + this.draw * 0.02) : pis ? new THREE.Vector3(0, d.model === 'revolver' ? -0.056 : -0.046, -0.39) : new THREE.Vector3(0, d.adsY ?? -0.12, -0.3);
    this.vm.position.lerpVectors(hip, ads, a); this.vm.position.y += bob - (this.reloadT > 0 ? 0.15 : 0);
    const lo = (this.lowT = damp(this.lowT || 0, p.stance === 'crouch' ? 1 : 0, 7, dt)) * (1 - a); this.vm.position.y -= 0.035 * lo; this.vm.position.x += 0.02 * lo; // carried low while you sneak, so it's out of the way
    const kick = p.recoil * 2.5;
    this.vm.rotation.set(kick + (this.reloadT > 0 ? -0.5 : 0) + (1 - a) * 0.04, (1 - a) * 0.08 + lo * 0.1, (1 - a) * 0.05 + lo * 0.12);
    if (this.cycleT > 0 && d.wtype !== 'bow') this.vm.position.z += Math.sin((1 - this.cycleT) * Math.PI) * 0.03;
    const cw = (p.crawlW || 0) * (1 - a); if (cw > 0.01) { this.vm.position.y -= 0.2 * cw; this.vm.position.x += 0.1 * cw; this.vm.rotation.z += 0.7 * cw; this.vm.rotation.x -= 0.2 * cw; } // rifle slung aside while crawling
  }
  setFov(dt) {
    const g = this.game, cam = g.camera; let fov = 70 + (g.player.vehicle ? g.vehicles.fovUp || 0 : 0);
    if (this.binos) fov = 70 / this.binoZoom; else if (this.aiming && this.scoped && this.aimT > 0.85) fov = 56 / this.zoomNow; else if (this.aiming) fov = 70 / 1.25;
    cam.fov = this.binos || (this.aiming && this.scoped && this.aimT > 0.85) ? fov : damp(cam.fov, fov, 10, dt);
    g.player.zoom = 70 / cam.fov; cam.updateProjectionMatrix();
  }
  overlays(dt = 0) {
    const showScope = this.aiming && this.scoped && this.aimT > 0.85 && !this.game.player.vehicle;
    this.view.update(dt, showScope, this);
    document.getElementById('binos').classList.toggle('hidden', !this.binos || !!this.game.player.vehicle);
  }
  // ---------------------------------------------- reload / fire
  reload() {
    const g = this.game, inv = g.inventory, id = inv.weapon, d = ITEMS[id]; const cur = inv.loaded[id] || 0; if (cur >= d.mag) return; if (d.free) { inv.loaded[id] = d.mag; this.reloadT = d.reloadT; if (g.audio?.ok?.()) g.audio.tone({ dur: 1.4, type: 'triangle', gain: 0.12, curve: [180, 260, 420, 700, 1200, 1900] }); return; }
    let ammo = d.ammo; if (d.ammoAlt && inv.count(d.ammo) === 0 && inv.count(d.ammoAlt) > 0) ammo = d.ammoAlt;
    if (d.ammoAlt && this.shellType && inv.count(this.shellType) > 0) ammo = this.shellType;
    const have = inv.count(ammo); if (!have) { g.ui.note(`No ${ITEMS[d.ammo].name.split('(')[0].trim()} left. Greg has more.`, 'bad'); g.audio?.deny(); return; }
    const n = Math.min(d.mag - cur, have); inv.remove(ammo, n); inv.loaded[id] = cur + n; this.loadedType = ammo; this.reloadT = d.wtype === 'bow' ? 0.8 : d.reloadT ?? (0.6 + n * 0.45); g.audio?.reload();
    if (d.steps) { const T = this.reloadT * 1000 / d.steps.length; d.steps.forEach((s, i) => setTimeout(() => { if (inv.weapon === id) g.ui.subtitle(s, Math.max(1.2, T / 1000)); }, i * T)); }
    if (d.ammoAlt) g.ui.note(`Loaded ${ammo === 'shells_steel' ? 'steel waterfowl' : '#6 upland'} shells.`, 'info');
  }
  zap(from, dir) { // the ray gun: a green beam and a silly noise
    const g = this.game, A = g.audio; if (A?.ok?.()) { A.tone({ dur: 0.34, type: 'sawtooth', gain: 0.16, curve: [2600, 1500, 820, 420, 190], filter: ['lowpass', 3200] }); A.tone({ dur: 0.3, type: 'sine', gain: 0.24, curve: [3200, 1200, 500, 260], vib: 60, vibF: 38 }); }
    if (!this.zapG) { const geo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true); geo.translate(0, 0.5, 0); geo.rotateX(-Math.PI / 2); const m = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); this.zapG = new THREE.Group(); for (const [c, o, r] of [[0xffffff, 0.95, 0.012], [0x5dff86, 0.55, 0.035], [0x1f9a48, 0.3, 0.09]]) { const q = new THREE.Mesh(geo, m(c, o)); q.scale.set(r, r, 1); q.frustumCulled = false; q.layers.enable(10); this.zapG.add(q); } g.scene.add(this.zapG); }
    const R = this.zapG, muz = this.vm && g.camView !== 1 ? new THREE.Vector3(0, 0.004, -0.25).applyMatrix4(this.vm.matrixWorld) : from.clone().addScaledVector(dir, 0.6), end = from.clone().addScaledVector(dir, 160); R.position.copy(muz); R.lookAt(end); R.rotateY(Math.PI); R.children.forEach((q) => (q.scale.z = 160)); R.visible = true; this.zapT = 0.13;
  }
  fire(late) {
    const g = this.game, inv = g.inventory, id = inv.weapon, d = ITEMS[id], p = g.player, cam = g.camera;
    if (d.hang && !late) { this.cycleT = 3; g.audio?.dryFire(); this.puff(cam.getWorldPosition(new THREE.Vector3()).addScaledVector(new THREE.Vector3(0.1, -0.1, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion())), 0.4), false, 0.3); setTimeout(() => { if (inv.weapon === id && (inv.loaded[id] || 0) > 0 && !g.modal) this.fire(true); else this.cycleT = 0; }, 260 + Math.random() * 240); return; } // flintlock: spark, hang-fire, boom
    if (d.misfire && Math.random() < d.misfire) { this.cycleT = 1.4; g.ui.note('Misfire! The powder didn\'t catch. Keep it pointed downrange and try again.', 'bad'); g.audio?.dryFire(); return; }
    inv.loaded[id]--; this.cycleT = d.wtype === 'bow' ? 0 : d.cycle ?? (id === 'rifle_308' ? 0.7 : d.wtype === 'shotgun' ? 0.8 : 1.15);
    let origin = cam.getWorldPosition(new THREE.Vector3()); let dir = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion())).normalize();
    if (g.camView === 2) { origin = p.eye; dir = p.forward(); } // 2nd person: straight out the way you face
    else if (g.camView === 1) { const aimPt = origin.clone().addScaledVector(dir, 250); origin = p.eye; dir = aimPt.sub(origin).normalize(); } // 3rd person: toward the crosshair
    if (g.gunsmith && (d.custom || d.zoom[1] > 1)) { const o = d.custom ? g.gunsmith.aimOffsets(id) : { up: launchAngle(g, id), right: 0 }; const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(); const up = new THREE.Vector3().crossVectors(right, dir).normalize(); dir.addScaledVector(up, Math.tan(o.up)).addScaledVector(right, Math.tan(o.right)).normalize(); }
    if (!this.aiming) { dir.x += rand(-0.03, 0.03); dir.y += rand(-0.03, 0.03); dir.normalize(); }
    const kickMul = { stand: 1, crouch: 0.8, prone: 0.45 }[p.stance] || 1; const through = this.scoped && this.aiming ? 1 / (1 + this.zoomNow * 0.35) : 1; p.recoil += d.recoil * kickMul * through; p.pitch += d.recoil * kickMul * 0.6 * through ** 2; // through a scope the picture jumps, but you don't lose the animal
    g.story?.shot(); if (d.wtype === 'bow') g.audio?.animal('hoof', p.pos, 0.2); else if (d.ray) this.zap(origin, dir); else { g.audio?.gunshot(origin, d.snd || d.wtype); this.flash.material.opacity = 1; }
    for (let i = 0; i < (d.smoke || 0); i++) this.puff(origin.clone().addScaledVector(dir, 0.9 + i * 0.7).add(new THREE.Vector3(0, 0.05 * i, 0)), false, 1.6 + i * 0.5);
    const after = d.after ?? (d.wtype === 'shotgun' ? 'pump' : 'bolt'); if (d.wtype !== 'bow' && after !== 'none') setTimeout(() => after === 'pump' ? g.audio?.reload() : g.audio?.bolt(), 350);
    // legality warnings at the moment of the shot
    const viol = this.shotViolations(); this.shotViol = viol;
    const pellets = d.pellets ?? (d.wtype === 'shotgun' ? 9 : 1); const results = [];
    for (let i = 0; i < pellets; i++) { const dd = dir.clone(); if (pellets > 1) { dd.x += rand(-0.022, 0.022); dd.y += rand(-0.022, 0.022); dd.z += rand(-0.022, 0.022); dd.normalize(); } results.push(this.ballistic(origin, dd, d, pellets > 1)); }
    const kill = pellets === 1 && results[0]?.animal && !results[0].done; const boom = () => g.animals?.onShot(origin, d.noise ?? (d.wtype === 'bow' ? 0.08 : d.wtype === 'shotgun' ? 0.7 : 1)); if (!kill) boom(); g.bigfoot?.onShot(origin, dir); g.yeti?.onShot(origin, dir); g.skinwalker?.onShot(origin, dir); g.cocainebear?.onShot(origin, dir); g.wendigo?.onShot(origin, dir); g.rougarou?.onShot(origin, dir); g.elilbon?.onShot(origin, dir); g.ufo?.onShot(origin, dir);
    const th = results.find((r) => r && r.target); if (th) g.range.onHit(th.target, th.dist); else if (g.range && g.range.at(p.pos)) g.range.stats.shots++;
    const hit = results.find((r) => r && r.animal);
    if (hit) {
      const a = hit.animal; const dist = Math.round(hit.dist);
      const land = () => {
      if (kill) { this.lastShot = { zone: hit.zone, dist, weapon: id, species: a.species }; hit.strike(); boom(); } g.huntlog?.shot(hit, id);
      const react = a.bird ? 'It folds and falls.' : { brain: 'It dropped on the spot.', spine: 'It collapsed instantly.', neck: 'It went down hard.', heart: 'It mule-kicked and bolted, running flat out.', lungs: 'It hunched up and ran hard.', liver: 'It hunched and walked off slowly.', gut: 'It hunched up and trotted away, tail tucked.', leg: 'It stumbled and limped off.', hind: 'It spun and ran, favouring a hind leg.', flesh: 'It flinched and bounded away.' }[hit.zone] || 'You hear the bullet hit.';
      g.ui.subtitle(`Hit · ${dist} m. ${react}`, 5); this.lastShot = { zone: hit.zone, dist, weapon: id, species: a.species };
      if (!a.bird && (hit.zone === 'liver' || hit.zone === 'gut' || hit.zone === 'leg' || hit.zone === 'hind' || hit.zone === 'flesh')) setTimeout(() => g.ui.note('Wounded animal. Mark where it was standing, give it time, then follow the glowing trail.', 'info'), 2500);
      };
      if (kill) g.killcam.start(hit, d, land); else land();
    } else if (!th && results.some((r) => r && r.point)) { const r = results.find((r) => r && r.point); this.puff(r.point); g.audio?.impact(r.point, false); }
    for (const v of viol) g.ui.note(`⚠ ${v}`, 'bad');
  }
  // step a projectile through the world; returns {animal, zone, dist, point}
  ballistic(origin, dir, d, pellet) {
    const g = this.game; const pos = origin.clone(), path = [origin.clone()]; const vel = dir.clone().multiplyScalar(d.vel); const stepT = d.wtype === 'bow' ? 1 / 120 : 1 / 400; const maxRange = pellet ? 70 : d.range ?? (d.wtype === 'bow' ? 120 : 900);
    const targets = g.animals ? [...g.animals.list.filter((a) => !a.harvested), ...g.animals.birds] : [];
    let travelled = 0;
    const drag = 1 - (d.wtype === 'bow' ? 0.004 : 0.0009 * (d.drag ?? 1)); const W = g.weather; const wv = W ? W.windVec() : null; const ws = W ? W.windSpeed / 3.6 : 0; const wx = wv ? wv.x * ws : 0, wz = wv ? wv.y * ws : 0;
    for (let i = 0; i < 4000 && travelled < maxRange; i++) {
      const prev = pos.clone(); vel.y -= 9.8 * stepT; vel.x -= wx; vel.z -= wz; vel.multiplyScalar(drag); vel.x += wx; vel.z += wz; pos.addScaledVector(vel, stepT); if (!pellet) path.push(pos.clone());
      const seg = pos.clone().sub(prev); const len = seg.length(); travelled += len;
      // animals near this segment
      const mid = prev.clone().addScaledVector(seg, 0.5); const cand = [];
      for (const a of targets) { if (a.model.position.distanceTo(mid) < len / 2 + 4 * (a.scale || 1)) cand.push(a.model); }
      let animalHit = null;
      if (cand.length) { this.ray.set(prev, seg.clone().normalize()); this.ray.far = len; const hits = this.ray.intersectObjects(cand, true); if (hits.length) animalHit = hits[0]; }
      const wt = g.physics.segment(prev, pos, { trees: true, terrain: true });
      const sm = g.seamonster?.hit(prev, pos); if (sm && (wt === null || sm.t < wt) && (!animalHit || sm.t * len < animalHit.distance)) { g.seamonster.shot(sm, d.energy * (pellet ? 0.08 : 1), origin); this.puff(sm.point, true); return { point: sm.point, dist: origin.distanceTo(sm.point), monster: true }; }
      const rh = g.range?.hit(prev, pos); if (rh && (wt === null || rh.t < wt) && (!animalHit || rh.t * len < animalHit.distance)) return { target: rh, point: rh.point, dist: origin.distanceTo(rh.point) };
      if (wt !== null && (!animalHit || wt * len < animalHit.distance)) { return { point: prev.clone().addScaledVector(seg, wt), dist: origin.distanceTo(pos) }; }
      if (animalHit) {
        const a = animalHit.object.userData.animal; if (!a) continue; const dist = origin.distanceTo(animalHit.point);
        const energy = d.energy * (pellet ? (a.bird ? 1 : 0.06) : 1) * clamp(1 - dist / (d.wtype === 'bow' ? 160 : d.fall ?? 1400), 0.3, 1);
        const zone = a.bird ? 'body' : this.zoneFor(a, animalHit);
        const rest = a.bird ? null : this.restPoint(a, animalHit), hit = { animal: a, zone, dist, point: animalHit.point, path: path.slice(0, -1), rest }; hit.strike = () => { a.hit(zone, energy, origin); this.puff(animalHit.point, true); };
        if (pellet || !g.killcam?.wants(hit, d)) { this.lastShot = { zone, dist: Math.round(dist), weapon: g.inventory.weapon, species: a.species }; hit.strike(); hit.done = true; } // otherwise it lands when the bullet cam gets there
        return hit;
      }
    }
    return null;
  }
  // where on the animal it hit, in the pose the model was made in (for the shot card)
  restPoint(a, hit) { const b = hit.object.parent, j = joint(a.S.q.kind, b.name); return j ? b.worldToLocal(hit.point.clone()).add(j) : null; }
  zoneFor(a, hit) {
    const r = a.model.userData.rig; let o = hit.object; let part = 'body';
    while (o && o !== a.model) { if (o === r.head) { part = 'head'; break; } if (o === r.neck) { part = 'neck'; break; } if (r.legs.some((l) => l.hip === o)) { part = 'leg'; break; } o = o.parent; }
    if (part === 'head') { const lp = r.head.worldToLocal(hit.point.clone()); return lp.length() < r.G * 0.32 ? 'brain' : 'flesh'; }
    if (part === 'neck') { const lp = r.neck.worldToLocal(hit.point.clone()); return lp.z < r.G * 0.1 && lp.y > r.L * r.p.neck * 0.3 ? 'spine' : 'neck'; }
    if (part === 'leg') { const lp = r.body.worldToLocal(hit.point.clone()); return lp.y > -r.G * 0.7 && lp.z > r.L * 0.15 ? 'heart' : 'leg'; }
    const lp = r.body.worldToLocal(hit.point.clone()); const z = lp.z / r.L, y = lp.y / r.G;
    if (y > 0.72) return 'spine';
    if (z > 0.16) return y < -0.28 ? 'heart' : 'lungs';
    if (z > -0.04) return y > -0.2 ? 'liver' : 'gut';
    if (z > -0.24) return 'gut';
    return 'hind';
  }
  puff(p, blood, size = 1) { const pf = this.puffs.find((x) => x.t <= 0) || this.puffs[0]; pf.s.position.copy(p); pf.s.scale.setScalar((blood ? 0.4 : 0.55) * size); pf.s.material.color.setHex(blood ? 0x8a6048 : 0x9a8a70); pf.s.visible = true; pf.t = 1; }
  // ---------------------------------------------- regulations
  shotViolations() {
    const g = this.game, p = g.player, T = g.terrain; const v = [];
    if (g.range?.at(p.pos) || p.interior?.set || g.story?.C?.locked) return v; // your own range: no hunting-law warnings
    if (!g.time.isLegalLight()) v.push('Shooting outside legal hunting hours (½ hour before sunrise to ½ hour after sunset).');
    if (T.inTown(p.pos.x, p.pos.z, 60)) v.push('Discharging a firearm inside the Fireweed Flats town limits!');
    const r = T.roadNear(p.pos.x, p.pos.z); if (r && r.d < r.s.half + 1 && this.def.wtype !== 'bow') v.push('Shooting from a road is illegal.');
    if (!g.licenses.has('hunter')) v.push('You don\'t have a hunting licence.');
    return v;
  }
  onKill(a) {
    const g = this.game; a.killInfo = { ...(this.lastShot || {}), date: g.time.dateStr(), time: g.time.clock(), viol: [...(this.shotViol || [])] };
    if (a.bird) {
      const st = g.licenses.status(a.kind); if (!st.ok) a.killInfo.viol.push(st.why);
      if (a.kind !== 'grouse' && this.loadedType === 'shells_upland') a.killInfo.viol.push('Lead shot used on migratory birds. Steel shot only!');
      if (a.killInfo.viol.length) this.coCheck(a, 0.35);
      return;
    }
    const st = g.licenses.status(a.species, a.legend); if (!st.ok) a.killInfo.viol.push(st.why);
    if (a.species === 'grizzly') a.killInfo.viol.push('You killed a protected grizzly bear.');
    setTimeout(() => g.ui.note(`${a.label()} is down. Walk up to it carefully and press E to tag and harvest.`, 'good'), 1200);
    if (a.killInfo.viol.length) this.coCheck(a, a.species === 'grizzly' ? 0.9 : 0.5);
  }
  coCheck(a, chance) {
    const g = this.game; if (Math.random() > chance) return;
    setTimeout(() => {
      const fine = a.species === 'grizzly' ? 10000 : a.bird ? 400 : 2500; const v = a.killInfo.viol;
      g.ui.panel(`<div class="pbox" style="width:min(560px,94vw)"><div class="phead"><h2>BC Conservation Officer Service</h2></div><div class="pbody"><p>Officer Delorme pulls up in a green pickup. "Got a report of a shot fired. Mind if I take a look?"</p><div class="list">${v.map((x) => `<div class="row"><div>${esc(x)}</div></div>`).join('')}</div><p>Fine: <b>${fmtMoney(fine)}</b>. ${a.bird ? 'The bird is seized.' : 'The animal is seized and your gear gets a hard look.'}</p></div><div class="pfoot"><button class="primary" data-close>Pay the fine</button></div></div>`);
      g.economy.money -= Math.min(g.economy.money, fine); a.harvested = true; if (a.bird) { a.taken = true; a.remove(); g.animals.birds.splice(g.animals.birds.indexOf(a), 1); }
      g.stats.fines = (g.stats.fines || 0) + fine;
    }, rand(5000, 12000));
  }
  // ---------------------------------------------- calls, sign, optics
  useCall() {
    const g = this.game; if (!this.activeCall) { return; } const d = ITEMS[this.activeCall]; if (this._callCd > performance.now()) return; this._callCd = performance.now() + 2500;
    if (d.call === 'bigfoot') { g.audio?.animal('whistle', g.player.eye, 1.4); g.bigfoot?.help(); return; }
    g.audio?.animal(CALL_SOUND[d.call], g.player.eye, 1.4); const n = g.animals?.onCall(d.call, g.player.pos.clone()) || 0;
    g.player.noise = Math.max(g.player.noise, 0.6);
    const fat = g.animals?.callFatigue ?? 1;
    g.ui.note(`You use the ${d.name.toLowerCase()}.${fat < 0.4 ? ' Easy, you\'re overcalling. Animals get suspicious.' : ''}${n ? '' : ''}`, 'info');
    const ans = n && g.animals.answered; if (ans) setTimeout(() => { if (ans.dead) return; const d2 = ans.pos.distanceTo(g.player.pos); g.ui.note(`Something answers from the ${dirTo(g.player.pos, ans.pos)}, about ${Math.round(d2 / 50) * 50 || 50} m. It's coming to look. Sit still!`, 'good'); }, 2500); else if (!n && fat >= 0.4) setTimeout(() => g.ui.note('No answer. Try again in a bit, or somewhere else.', 'info'), 4000);
    if (d.call === 'calm') g.animals.callFatigue = Math.max(fat, 0.5); this.callsMade = (this.callsMade || 0) + 1;
  }
  inspectSign() {
    const g = this.game, p = g.player; if (!g.animals) return false;
    const f = new THREE.Vector3(p.pos.x - Math.sin(p.yaw) * 1.2, 0, p.pos.z - Math.cos(p.yaw) * 1.2);
    const s = g.animals.signs.nearest(f, 2.2); if (!s) return false;
    const ageMin = g.time.total - s.t; const age = ageMin < 30 ? 'very fresh, minutes old' : ageMin < 120 ? `fresh, about ${Math.round(ageMin / 30) * 0.5 || 1} hour${ageMin > 60 ? 's' : ''} old` : ageMin < 600 ? `several hours old` : 'old, maybe a day';
    const name = SPECIES[s.species]?.name.toLowerCase() || s.species;
    let text;
    if (s.blood) { const w = g.animals.list.find((a) => a.id === s.aid) || g.animals.list.find((a) => a.species === s.species && a.wound && !a.dead) || g.animals.list.find((a) => a.species === s.species && a.dead && a.wound); const z = w?.wound; text = `Blood: ${z === 'lungs' ? 'bright pink and frothy. A lung hit. It won\'t go far.' : z === 'heart' ? 'heavy spray of bright red. Heart shot. Follow it, it\'s close.' : z === 'liver' ? 'dark red. Liver. Give it a few hours before you push it.' : z === 'gut' ? 'thin, with stomach matter. Gut shot. Back off and wait several hours.' : 'small drops. Muscle or leg hit. It may keep going a long way.'} (${age})`; }
    else if (s.kind === 'bed') text = `A flattened ${name} bed in the grass. ${age}. They bed here during the day.`;
    else if (s.kind === 'scat') text = `${cap(name)} droppings, ${age}. This area is being used.`;
    else { const big = s.species === 'moose' ? (Math.random() < 0.5 ? ' Big, deep prints. Could be a bull.' : '') : ''; text = `${cap(name)} tracks, ${age}, heading ${bearing(s.dir ?? s.yaw)}.${big}`; }
    g.ui.subtitle(text, 6); g.audio?.cloth(); if (s.aid && g.animals.list.some((a) => a.id === s.aid)) g.huntlog?.follow(s.aid, 'You\'re on the trail! Follow the glowing tracks.'); else g.ui.note('These tracks are old. Whatever made them is long gone.', 'info'); return true;
  }
  range() {
    const g = this.game; if (!g.inventory.has('rangefinder')) { g.ui.note('You need a rangefinder for exact distances.', 'info'); return; }
    const cam = g.camera; const o = cam.getWorldPosition(new THREE.Vector3()); const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion()));
    const far = o.clone().addScaledVector(dir, 1200); const t = g.physics.segment(o, far, { trees: true, terrain: true });
    let dist = t === null ? null : t * 1200;
    if (g.animals) { this.ray.set(o, dir); this.ray.far = 1200; const h = this.ray.intersectObjects(g.animals.raycastTargets(), true)[0]; if (h && (dist === null || h.distance < dist)) dist = h.distance; }
    this.rangeTxt = dist === null ? '- - -' : `${Math.round(dist)} m`; this.rangeT = performance.now(); g.audio?.click();
  }
  binoInfo(dt) {
    const g = this.game; const el = document.getElementById('binoInfo'); const cam = g.camera;
    let txt = `${this.binoZoom}x`; if (this.rangeTxt && performance.now() - this.rangeT < 6000) txt += ` · RANGE ${this.rangeTxt}`; else if (g.inventory.has('rangefinder')) txt += ' · R: range';
    if (g.animals && g.huntlog) { const o = cam.getWorldPosition(new THREE.Vector3()), a = g.huntlog.look(dt, o, cam.getWorldDirection(new THREE.Vector3()), this.binoZoom); this._idTxt = a ? g.huntlog.describe(a) : ''; }
    if (this._idTxt) txt = `${this._idTxt}<br>${txt}`; el.innerHTML = txt;
  }
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
