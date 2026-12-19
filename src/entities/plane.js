// C-GRLY, the airplane at Windswept Airfield. This file ties together the body (planeModel.js), the systems
// (planeSystems.js) and the flying: a small rigid-body flight model with real light-single numbers, stepped at 120 Hz.
// While you sit in it, it is `player.vehicle`, so it carries the few fields the rest of the game reads from a vehicle.
import * as THREE from 'three';
import { clamp, damp, fmtMoney } from '../core/utils.js';
import { buildPlaneModel, GAUGES, SWITCHES } from './planeModel.js';
import { PlaneSystems, KEY, SEL, FLAPS, TANK, BREAKERS } from './planeSystems.js';
import { PlaneGuide } from '../systems/planeGuide.js';

const KT = 1.94384, FT = 3.28084, G = 9.81, MASS = 1000, S = 16.2, CHORD = 1.49, SPAN = 11, IXX = 1285, IYY = 1825, IZZ = 2667;
const WHEELS = [{ x: 1.27, y: -1.22, z: -0.35, k: 52000, c: 5200 }, { x: -1.27, y: -1.22, z: -0.35, k: 52000, c: 5200 }, { x: 0, y: -1.22, z: 1.3, k: 30000, c: 3200, nose: true }];
const HARD = [[0, 0, 2.2], [5.5, 1.1, 0], [-5.5, 1.1, 0], [0, 0.15, -5], [0, 1.6, -4.8], [0, 1.1, 0], [0, -0.48, 0.4]]; // parts that must never touch the ground
const EASY_ROLL = -0.45; // self-levelling wings (sign checked in flight)
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Plane {
  constructor(game) {
    this.game = game; this.isPlane = true; this.isHorse = false; this.isBoat = false; this.uid = -77; this.acc = {}; this.kind = 'plane'; this.owned = false; this.display = false; this.lights = false; this.radioOn = true;
    this.def = { name: 'C-GRLY', type: 'plane', cab: true, W: 1.2, L: 7.2, style: 'plane', fuelCap: TANK * 2, engine: 'plane' };
    this.m = buildPlaneModel(); this.model = this.m.root; game.scene.add(this.model); game.scene.add(this.m.ring);
    this.sys = new PlaneSystems((ev, d) => this.event(ev, d));
    this.pos = V(); this.vel = V(); this.q = new THREE.Quaternion(); this.w = V(); // w = body rates {x: -pitch, y: -yaw right, z: roll right}
    this.look = { yaw: 0, pitch: -0.12 }; this.ctl = { e: 0, a: 0, r: 0 }; this.yaw = 0; this.pitch = 0; this.roll = 0; this.speed = 0; this.cols = []; this.ray = new THREE.Raycaster(); this.ray.far = 2.2; this.hover = null; this.onGround = true; this.agl = 0; this.ias = 0; this.vs = 0; this.alpha = 0; this.windNow = V(); this.gust = V(); this.engine = null; this.wasAir = false;
    this._a = V(); this._b = V(); this._m = new THREE.Matrix4();
    this.hits = Object.values(this.m.ctl); this.walkabout(); this.goHome();
    this.guide = new PlaneGuide(game, this);
  }
  get cond() { return this.sys.health; } set cond(v) { this.sys.health = clamp(v, 0, 100); }
  get on() { return this.sys.running; }
  get airborne() { return !this.onGround; }
  hudHTML() { // only useful from the outside views: in the cockpit you have gauges
    const s = this.sys; if (!this.game.camView) return '<div class="big">C-GRLY</div><div class="muted">read the gauges</div>';
    return `<div class="big">${Math.round(this.asi)} <small>kt</small></div><div>${Math.round(this.pos.y * FT / 10) * 10} ft · ${Math.round(s.rpm / 10) * 10} rpm</div><div class="muted">${this.vs > 0.3 ? '▲' : this.vs < -0.3 ? '▼' : '·'} ${Math.round(Math.abs(this.vs) * FT * 60 / 50) * 50} fpm · flaps ${Math.round(s.flap)}°</div>`;
  }
  hint() { return '<kbd>Click</kbd>/<kbd>Wheel</kbd> controls · <kbd>Shift</kbd> lean in · <kbd>W</kbd><kbd>S</kbd> nose down/up · <kbd>A</kbd><kbd>D</kbd> roll · <kbd>Z</kbd><kbd>C</kbd> pedals · <kbd>R</kbd><kbd>F</kbd> throttle · <kbd>T</kbd><kbd>G</kbd> trim · <kbd>Space</kbd> brakes · <kbd>V</kbd> view · <kbd>E</kbd> get out'; }

  // ------------------------------------------------------------------ outside: the walk-around
  walkabout() {
    const g = this.game, s = () => this.sys, W = this.m.walk, I = (id, prompt, action, size = 1) => g.interact.add(W[id], { prompt: () => (this.airborne || s().running && id !== 'chocks' ? null : prompt()), action: () => { action(); this.refresh(); }, range: 3.2, size });
    const flip = (id, on, off, snd = 'cloth') => I(id, () => `${s()[id] ? on : off} [E]`, () => { s()[id] = !s()[id]; g.audio?.[snd](); });
    flip('chocks', 'Wheel chocks: pull them out', 'Wheel chocks: kick them back in', 'knock');
    flip('tieL', 'Left wing tie-down: untie', 'Left wing tie-down: tie'); flip('tieR', 'Right wing tie-down: untie', 'Right wing tie-down: tie'); flip('tieT', 'Tail tie-down: untie', 'Tail tie-down: tie');
    flip('pitotCover', 'Pitot tube cover: take off', 'Pitot tube: put the cover on'); flip('plugs', 'Cowl plugs: take out', 'Cowl inlets: put the plugs in');
    const sump = (id, name) => I(id, () => `${name} drain: take a fuel sample [E]`, () => { const n = s()[id]; g.audio?.splash(this.pos); if (n > 0) { s()[id]--; g.ui.note(n > 1 ? 'A fat bead of water rolls around the bottom of the sample cup.' : 'Mostly blue fuel, a few specks of water at the bottom.', 'info'); } else g.ui.note('Clean blue avgas.', 'info'); });
    sump('sumpL', 'Left tank'); sump('sumpR', 'Right tank'); sump('sumpN', 'Fuel strainer');
    I('oil', () => 'Oil door: check the dipstick [E]', () => { s().oilSeen = true; g.audio?.click(); g.ui.note('Seven quarts. Dark, but it is oil.', 'info'); });
    g.interact.add(this.model, { prompt: () => (this.airborne ? null : 'C-GRLY: climb in [E]'), action: () => this.board(), range: 3.4, size: 6 });
  }
  takeKey() { const F = this.game.airfield, s = this.sys; F.keyTaken = !F.keyTaken; s.hasKey = F.keyTaken; if (!F.keyTaken) { s.keyIn = false; s.key = 0; } F.keyMesh.visible = !F.keyTaken; this.game.audio?.pickup(); this.game.ui.note(F.keyTaken ? 'You take the key. The tag says C-GRLY in marker.' : 'You hang the key back on its hook.', 'info'); this.refresh(); }
  near(p, r) { return this.pos.distanceTo(p) < r; }
  fuelPrompt() { const s = this.sys, need = TANK * 2 - s.fuel; if (!this.near(this.game.airfield.pump, 75)) return 'Avgas 100LL: the hose won\'t reach. Bring the airplane to the apron'; return need < 1 ? 'Avgas 100LL: both tanks are full' : `Avgas 100LL: top both tanks, ${need.toFixed(0)} L × $2.10 = ${fmtMoney(need * 2.1)} [E]`; }
  refuel() { const s = this.sys, need = TANK * 2 - s.fuel; if (need < 1 || !this.near(this.game.airfield.pump, 75)) return; if (s.running) { this.game.ui.note('Not with the propeller turning.', 'bad'); return; } if (!this.game.economy.spend(need * 2.1, 'Avgas')) return; s.fuelL = s.fuelR = TANK; this.game.audio?.cash(); this.game.ui.note('Both tanks filled to the caps.', 'good'); }
  gpuPrompt() { return this.near(this.game.airfield.park, 45) ? 'Ground power cart: charge the airplane\'s battery [E]' : 'Ground power cart: the cable won\'t reach the airplane'; }
  gpu() { if (!this.near(this.game.airfield.park, 45)) return; this.sys.charge = 1; this.game.audio?.bolt(); this.game.ui.note('The cart hums for a while. Battery charged.', 'good'); }
  ferryPrompt() { return this.near(this.game.airfield.park, 25) ? 'Ferry & Recovery: the airplane is right there' : 'Ferry & Recovery: have the airplane brought back, $250 [E]'; }
  ferry() { if (this.near(this.game.airfield.park, 25)) return; if (!this.game.economy.spend(250, 'Ferry pilot')) return; this.goHome(); this.game.ui.note('The ferry pilot parks it, ties it down and covers everything up again.', 'good'); }

  // put it back on its spot, cold and dark
  goHome() {
    const F = this.game.airfield, s = this.sys, keep = { fuelL: Math.max(s.fuelL ?? 46, 25), fuelR: Math.max(s.fuelR ?? 41, 25), hobbs: s.hobbs, hasKey: F.keyTaken };
    s.reset(keep); this.place(F.park.x, F.park.z, F.parkYaw); this.park(); this.refresh();
  }
  place(x, z, yaw) { this.pos.set(x, this.game.terrain.heightAt(x, z) + 1.145, z); this.q.setFromAxisAngle(V(0, 1, 0), yaw); this.vel.set(0, 0, 0); this.w.set(0, 0, 0); this.ctl = { e: 0, a: 0, r: 0 }; this.onGround = true; this.wasAir = false; this.agl = 0; this.derive(); this.sync(0); }
  park() { this.unpark(); const p = this.game.physics, at = (z, hx, hz) => this.cols.push(p.addBox({ x: this.pos.x + Math.sin(this.yaw) * z, z: this.pos.z + Math.cos(this.yaw) * z, hx, hz, rot: this.yaw, y0: this.pos.y - 1.2, y1: this.pos.y + 1, tag: 'vehicle' })); at(0.35, 0.55, 1.7); at(-2.6, 0.3, 1.4); }
  unpark() { for (const c of this.cols) this.game.physics.remove(c); this.cols = []; }

  // ------------------------------------------------------------------ getting in and out
  board() { const g = this.game, p = g.player; if (p.vehicle) return; this.unpark(); if (this.sys.easy) this.sys.easyStart(); p.vehicle = this; p.stand = null; this.look.yaw = 0; this.look.pitch = -0.2; this.enterT = performance.now(); g.audio?.door(false); if (g.fishing?.out) g.fishing.putAway(); this.refresh(); }
  leave(force) {
    const g = this.game, p = g.player, s = this.sys;
    if (!force) { if (this.airborne) { g.ui.note('That first step is a long one.', 'bad'); return; } if (this.vel.length() > 1) { g.ui.note('Still rolling.', 'bad'); return; } if (s.running) { if (s.easy) { s.stop('left'); s.park = true; } else { g.ui.note('The propeller is still turning. Not a chance.', 'bad'); return; } } }
    const air = this.airborne; s.belt = false; if (s.key === 4) s.key = 3; p.vehicle = null; this.horn(false); g.camera.fov = 70; g.camera.updateProjectionMatrix();
    const sx = this.pos.x + Math.cos(this.yaw) * 1.7 + Math.sin(this.yaw) * 0.3, sz = this.pos.z - Math.sin(this.yaw) * 1.7 + Math.cos(this.yaw) * 0.3; p.teleport(sx, sz, this.yaw + Math.PI + this.look.yaw); p.pitch = 0; g.vehicles.head.intensity = 0; this.setHover(null);
    if (air || s.running && force) { s.stop('left'); this.goHome(); } else { this.place(this.pos.x, this.pos.z, this.yaw); this.park(); g.audio?.door(true); }
    this.refresh();
  }

  // ------------------------------------------------------------------ the cockpit: what each control is called, reads and does
  describe(id) {
    const s = this.sys, pct = (v) => `${Math.round(v * 100)}%`, onoff = (v) => (v ? 'ON' : 'OFF');
    if (id.startsWith('cb_')) return `Circuit breaker · ${BREAKERS[id.slice(3)]} · ${s.cb[id.slice(3)] ? 'in' : 'POPPED'}`;
    switch (id) {
      case 'bat': return `Master switch, battery · ${onoff(s.bat)}`; case 'alt': return `Master switch, alternator · ${onoff(s.alt)}`;
      case 'beacon': return `Rotating beacon · ${onoff(s.beacon)}`; case 'nav': return `Nav lights · ${onoff(s.nav)}`; case 'strobe': return `Strobes · ${onoff(s.strobe)}`; case 'landing': return `Landing light · ${onoff(s.landing)}`; case 'pitotHeat': return `Pitot heat · ${onoff(s.pitotHeat)}`; case 'avionics': return `Radios · ${onoff(s.avionics)}`;
      case 'key': return s.lock ? 'Ignition · covered by the control lock flag' : !s.keyIn ? (s.hasKey ? 'Ignition · put the key in' : 'Ignition · no key') : `Ignition · ${KEY[s.key]}${s.key === 3 ? ' · hold for START' : ''}`;
      case 'lock': return s.lock ? 'Control lock · pinned through the yoke' : 'Control lock · stowed';
      case 'primer': return `Primer · ${s.primer === 'locked' ? 'locked' : s.primer === 'in' ? 'in, unlocked' : 'out'}`;
      case 'carbHeat': return `Carburettor heat · ${s.carbHeat ? 'HOT (out)' : 'COLD (in)'}`; case 'thr': return `Throttle · ${s.thr < 0.02 ? 'closed' : s.thr > 0.98 ? 'full' : pct(s.thr)}`; case 'mix': return `Mixture · ${s.mix < 0.02 ? 'IDLE CUT-OFF' : s.mix > 0.98 ? 'full rich' : pct(s.mix)}`;
      case 'flaps': return `Flaps · ${FLAPS[s.flapSel]}°`; case 'park': return `Parking brake · ${s.park ? 'SET' : 'off'}`; case 'trim': return `Elevator trim · ${Math.abs(s.trim) < 0.04 ? 'TAKEOFF' : s.trim < 0 ? `nose down ${pct(-s.trim)}` : `nose up ${pct(s.trim)}`}`;
      case 'sel': return `Fuel selector · ${SEL[s.sel]}`; case 'belt': return `Seat belt · ${s.belt ? 'fastened' : 'undone'}`;
    } return id;
  }
  click(id, dir) { // dir +1 left button, -1 right button
    const s = this.sys, a = this.game.audio;
    if (id.startsWith('cb_')) { const k = id.slice(3); s.cb[k] = !s.cb[k]; a?.click(); }
    else if (['beacon', 'nav', 'strobe', 'landing', 'pitotHeat', 'avionics'].includes(id)) { s[id] = !s[id]; a?.click(); }
    else switch (id) {
      case 'bat': s.bat = !s.bat; if (!s.bat) s.alt = false; a?.click(); break; case 'alt': s.alt = !s.alt; if (s.alt) s.bat = true; a?.click(); break; // the split rocker: ALT brings BAT with it
      case 'lock': s.lock = !s.lock; a?.bolt(); break; case 'belt': s.belt = !s.belt; a?.bolt(); break; case 'park': s.park = !s.park; a?.zip(); break; case 'carbHeat': s.carbHeat = !s.carbHeat; a?.cloth(); break;
      case 'key': if (s.lock) { a?.deny(); break; } if (!s.keyIn) { if (s.hasKey) { s.keyIn = true; s.key = 0; a?.bolt(); } else a?.deny(); break; }
        if (dir > 0) { if (s.key < 3) { s.key++; a?.click(); } else { s.key = 4; this.holdKey = true; a?.click(); } } else if (s.key > 0) { s.key--; a?.click(); } else { s.keyIn = false; a?.pickup(); } break;
      case 'primer': if (dir < 0) { if (s.primer === 'in') { s.primer = 'locked'; a?.click(); } else a?.deny(); } else if (s.primer === 'locked') { s.primer = 'in'; a?.click(); } else if (s.primer === 'in') { s.primer = 'out'; s.primeFill = 0; a?.cloth(); } else { s.pushPrimer(); a?.zip(); } break;
      case 'flaps': s.flapSel = clamp(s.flapSel + dir, 0, 3); a?.click(); break; case 'sel': s.sel = (s.sel + dir + 4) % 4; a?.bolt(); break;
      case 'thr': case 'mix': this.wheel(id, -dir, 3); break; case 'trim': s.trim = clamp(s.trim + dir * 0.1, -1, 1); a?.click(); break;
    }
  }
  wheel(id, ticks, k = 1) { // ticks > 0 = scrolled down = pulled out / aft
    const s = this.sys, n = ticks * k;
    if (id === 'thr') s.thr = clamp(s.thr - n * 0.03, 0, 1); else if (id === 'mix') s.mix = clamp(s.mix - n * 0.08, 0, 1); else if (id === 'trim') s.trim = clamp(s.trim + n * 0.04, -1, 1);
    else if (id === 'flaps') s.flapSel = clamp(s.flapSel + Math.sign(ticks), 0, 3); else if (id === 'sel') s.sel = (s.sel + Math.sign(ticks) + 4) % 4; else if (id === 'carbHeat') s.carbHeat = ticks > 0; else return;
    if (id !== 'thr' && id !== 'mix') this.game.audio?.click();
  }
  setHover(id) { this.hover = id; }

  // ------------------------------------------------------------------ what the engine does to your ears (and nose): symptoms, never reasons
  event(ev, d) {
    const g = this.game, a = g.audio, here = g.player.vehicle === this, say = (t, k = 'info') => here && g.ui.note(t, k);
    if (ev === 'cough') { if (a?.ok()) { a.burst({ dur: 0.22, f: 220, f2: 90, q: 0.7, gain: 0.8, buf: a.brown, dest: a.at(this.pos, 14) }); a.burst({ dur: 0.08, f: 900, q: 0.8, gain: 0.25, dest: a.at(this.pos, 14) }); } this.kick = 1; }
    else if (ev === 'started') { this.kick = 1.6; if (a?.ok()) a.burst({ dur: 0.5, f: 300, f2: 120, q: 0.6, gain: 0.9, buf: a.brown, dest: a.at(this.pos, 18) }); }
    else if (ev === 'stopped') { if (d !== 'mixture' && d !== 'mags' && d !== 'left') say('The engine shudders and quits.', 'bad'); this.kick = 1; }
    else if (ev === 'noCrank') { if (d === 'weak') { a?.click(); say('Click. Click. Click.'); } else if (d === 'hot') say('Nothing. The starter smells hot.'); }
    else if (ev === 'hotStarter') say('A hot electrical smell. The starter gives up.', 'bad');
    else if (ev === 'flooded') say('A strong smell of fuel.'); else if (ev === 'cleared') say('The fuel smell fades.');
    else if (ev === 'dryPrimer') say('The primer slides with no resistance.'); else if (ev === 'trip') { a?.click(); say('Something on the panel goes pop.'); }
    else if (ev === 'grind') a?.crash(0.15, this.pos);
  }
  sounds(dt) {
    const a = this.game.audio, s = this.sys; if (!a?.ok()) return; const near = this.pos.distanceToSquared(this.game.camera.position) < 250000, here = this.game.player.vehicle === this;
    if (!this.engine && near && s.rpm > 0) this.engine = a.makeEngine('plane'); const jit = s.rough ? (Math.random() - 0.5) * 0.16 * s.rough : 0;
    this.engine?.set(clamp((s.rpm - 500) / 2100 + jit, 0, 1.15), s.running ? s.thr * (here ? 1 : 0.5) : 0, s.running && near);
    if (s.cranking) { this.crT = (this.crT || 0) - dt; if (this.crT <= 0) { const k = s.rpm / 220; this.crT = clamp(0.24 - k * 0.1, 0.12, 0.3); const at = a.at(this.pos, 14); a.burst({ dur: 0.1, f: 300 + k * 120, q: 1, gain: 0.35, buf: a.brown, dest: at }); a.tone({ f0: 150 + k * 90, f1: 120 + k * 80, dur: 0.13, type: 'sawtooth', gain: 0.06, filter: ['lowpass', 900], dest: at }); } }
    if (here) a.setLoop('wind', clamp(this.ias / 90, 0, 0.5), 0.3);
    this.horn(here && this.stallWarn);
  }
  horn(on) { if (on) { this.hornT = (this.hornT || 0) - 1 / 60; if (this.hornT <= 0) { this.hornT = 0.2; this.game.audio?.tone?.({ f0: 620, f1: 600, dur: 0.26, type: 'sawtooth', gain: 0.07, filter: ['bandpass', 900, 2] }); } } }

  // ------------------------------------------------------------------ per frame
  derive() { const f = this._a.set(0, 0, 1).applyQuaternion(this.q); this.yaw = Math.atan2(f.x, f.z); this.pitch = -Math.asin(clamp(f.y, -1, 1)); this.nose = Math.asin(clamp(f.y, -1, 1)); const l = this._b.set(1, 0, 0).applyQuaternion(this.q), u = V(0, 1, 0).applyQuaternion(this.q); this.roll = Math.atan2(l.y, u.y); this.heading = ((Math.atan2(f.x, -f.z) / Math.PI * 180) % 360 + 360) % 360; this.speed = Math.hypot(this.vel.x, this.vel.z); }
  // called every frame for the parked or flying airplane (Vehicles.update passes control here when you are aboard)
  update(dt, aboard) {
    const g = this.game, s = this.sys, d = this.pos.distanceTo(g.camera.position); this.model.visible = aboard || d < 900; this.m.cabin.visible = d < 45; if (g.paused || dt <= 0) return;
    s.aboard = aboard; if (aboard && !g.modal) this.inputs(dt);
    if (aboard || s.running || s.rpm > 0 || s.bat) { const W = g.weather, damp01 = clamp((W.cur?.rain || 0) * 0.6 + (W.cur?.cloud ?? 0.3) * 0.5 + (W.cur?.fog || 0), 0, 1); if (!g.modal) { s.step(dt, { temp: W.tempAt(this.pos.y), damp: damp01, speed: Math.max(0, this.ias), alt: this.pos.y }); if (aboard) this.fly(dt); } }
    this.sync(dt); this.sounds(dt); if (aboard) { if (this.sys) g.camView = g.camMode || 0; this.camera(dt); this.follow(); this.point(); }
    this.guide.update(dt, aboard);
  }
  inputs(dt) {
    const inp = this.game.input, s = this.sys; const ax = (a, b) => (inp.down(a) ? 1 : 0) - (inp.down(b) ? 1 : 0);
    const e = ax('KeyS', 'KeyW'), a = ax('KeyD', 'KeyA'), r = ax('KeyC', 'KeyZ'); const free = s.lock ? 0 : 1; const stiff = clamp(38 / Math.max(this.ias, 30), 0.35, 1); // air loads stiffen the yoke
    this.ctl.e = damp(this.ctl.e, e * free * stiff, e ? 2.6 : 5, dt); this.ctl.a = damp(this.ctl.a, a * free * stiff, a ? 4 : 7, dt); this.ctl.r = damp(this.ctl.r, r, 5, dt);
    const t = ax('KeyR', 'KeyF'); if (t) s.thr = clamp(s.thr + t * dt * 0.45, 0, 1); const tr = ax('KeyG', 'KeyT'); if (tr) s.trim = clamp(s.trim + tr * dt * 0.22, -1, 1);
    this.brake = inp.down('Space') ? 1 : 0;
    if (inp.hit('KeyE') && performance.now() - (this.enterT || 0) > 400) { this.leave(); return; }
    if (this.hover && !this.game.camView) { if (inp.click(0)) this.click(this.hover, 1); if (inp.click(2)) this.click(this.hover, -1); if (inp.mouse.wheel) this.wheel(this.hover, inp.mouse.wheel); }
    if (this.holdKey && !inp.btn(0)) { this.holdKey = false; if (s.key === 4) { s.key = 3; this.game.audio?.click(); } } // the key springs back by itself
  }
  point() { // what are you looking at?
    const g = this.game; if (g.camView || g.modal || g.player.vehicle !== this) { this.setHover(null); return; }
    if (this.holdKey) { g.ui.setPrompt(this.describe('key')); return; }
    this.ray.setFromCamera({ x: 0, y: 0 }, g.camera); let best = null, bd = 1e9; this.model.updateMatrixWorld();
    for (const h of this.ray.intersectObjects(this.hits, false)) { const c = h.object.getWorldPosition(this._a), miss = this.ray.ray.distanceToPoint(c); if (miss < bd) { bd = miss; best = h.object.userData.id; } }
    this.setHover(best); g.ui.setPrompt(best ? this.describe(best) : null);
  }
  follow() { const p = this.game.player, s = this.sys; if (p.vehicle !== this) return; p.pos.copy(this.pos); p.pos.y -= 1.1; p.interior = null; p.surface = 'paved'; p.speed = 0; p.noise = s.running ? 2.4 : 0.2; }

  // ------------------------------------------------------------------ flight
  fly(dt) {
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, g = this.game; const W = g.weather, wv = W.windVec(), t = performance.now() / 1000, alt = clamp(this.agl / 60, 0.15, 1), ws = W.windSpeed / 3.6 * 0.55 * alt;
    const tb = clamp(W.windSpeed / 45, 0, 1) * alt * 1.6; this.gust.set(Math.sin(t * 0.9) + Math.sin(t * 2.3) * 0.5, (Math.sin(t * 1.3 + 1) + Math.sin(t * 3.1) * 0.4) * 0.7, Math.sin(t * 1.1 + 2)).multiplyScalar(tb); this.windNow.set(wv.x * ws, 0, wv.y * ws).add(this.gust);
    const R = Math.hypot(this.pos.x, this.pos.z), edge = Math.max(Math.abs(this.pos.x), Math.abs(this.pos.z)) - 1850; if (edge > 0) { const k = 3 + clamp(edge / 350, 0, 1) * 60; this.windNow.x -= this.pos.x / R * k; this.windNow.z -= this.pos.z / R * k; if (!this._edge) { this._edge = true; g.ui.note('A wall of wind off the mountains shoves you back. That is the edge of the chart.', 'info'); } } else this._edge = false;
    this.held = this.onGround && (this.sys.chocks || this.sys.tieL || this.sys.tieR || this.sys.tieT);
    for (let i = 0; i < n; i++) if (!this.step(h)) return;
    this.derive(); const gy = this.ground(this.pos.x, this.pos.z); this.agl = this.pos.y - gy - 1.15; this.vs = damp(this.vs, this.vel.y, 2.5, dt);
    const s = this.sys; this.asi = damp(this.asi || 0, s.pitotCover ? 0 : this.ias * KT, 5, dt); if (!this.onGround && this.agl > 3) this.wasAir = true; this.obstacles();
  }
  ground(x, z) { const T = this.game.terrain, w = T.waterLevelAt(x, z); return Math.max(T.heightAt(x, z), w > -1e8 ? w : -1e9); }
  step(h) {
    const s = this.sys, q = this.q, v = this.vel, w = this.w; const qi = q.clone().invert(), va = this._a.copy(v).sub(this.windNow).applyQuaternion(qi); const u = va.z, up = va.y, right = -va.x, Vt = Math.max(va.length(), 0.01); this.ias = Math.max(0, u);
    const alpha = u > 1 ? Math.atan2(-up, u) : 0, beta = u > 1 ? Math.atan2(right, u) : 0; this.alpha = alpha; const rho = 1.225 * (1 - 0.00009 * this.pos.y), qb = 0.5 * rho * Vt * Vt, fl = s.flap / 10; const F = V(), M = { p: 0, q: 0, r: 0 };
    // thrust
    const zero = 98 * s.rpm / 2500, T = s.rpm > 60 ? 2900 * (s.rpm / 2400) ** 2 * clamp(1 - u / Math.max(zero, 1), -0.25, 1) : -qb * 0.35 * (u > 3 ? 1 : 0); F.z += T; const wash = Math.max(0, T) / 2.8 * 0.35;
    if (Vt > 1.5) {
      const as = 0.27 - fl * 0.012, cl0 = 0.32 + fl * 0.2; let CL = cl0 + 4.7 * alpha; const top = cl0 + 4.7 * as; if (alpha > as) CL = Math.max(0.75, top - (alpha - as) * 5.5); else if (alpha < -0.22) CL = Math.min(-0.3, cl0 - 4.7 * 0.22);
      const stall = clamp((alpha - as) * 8, 0, 1); const ge = clamp(0.45 + this.agl / 11, 0.45, 1); const CD = 0.031 + 0.054 * CL * CL * ge + fl * 0.016 + beta * beta * 0.4 + stall * 0.18 + (alpha < -0.22 ? 0.1 : 0);
      const L = CL * qb * S, D = CD * qb * S, ca = Math.cos(alpha), sa = Math.sin(alpha); F.y += L * ca + D * sa; F.z += L * sa - D * ca; F.x += 0.5 * beta * qb * S; // side force pushes back against a slip
      this.stallWarn = alpha > as - 0.07 && u > 14 && !this.onGround; this.stalled = stall > 0.3;
      const vd = Math.max(Vt, 12), P = w.z, Q = -w.x, Rr = -w.y, qS = qb * S, qT = (qb + wash) * S; const el = this.ctl.e * 0.36 + s.trim * 0.13, ai = this.ctl.a * 0.34, ru = this.ctl.r * 0.28 + (this.onGround ? 0 : this.ctl.a * 0.1);
      M.q = qS * CHORD * (0.028 - 0.9 * alpha - fl * 0.012 - stall * 0.25) + qT * CHORD * 1.25 * el - qT * CHORD * 12.4 * Q * CHORD / (2 * vd);
      M.p = qS * SPAN * (0.17 * ai * (1 - stall * 0.6) - 0.08 * beta - 0.47 * P * SPAN / (2 * vd) + 0.1 * Rr * SPAN / (2 * vd)) + (stall > 0.1 ? Math.sin(performance.now() * 0.0021) * stall * qS * 0.35 : 0);
      if (this.sys.easy && !this.onGround) { const lv = this.roll * (1 - Math.min(1, Math.abs(this.ctl.a) * 3)); M.p += EASY_ROLL * qS * SPAN * lv; if (this.agl < 4) M.q -= 6 * qS * CHORD * Math.max(0, this.nose - 0.2); } // no tail strikes on take-off
      M.r = qS * SPAN * (0.062 * beta - 0.1 * Rr * SPAN / (2 * vd)) + qT * SPAN * 0.062 * ru - Math.max(0, T) * 0.07;
    } else { this.stallWarn = false; M.r -= T * 0.07; }
    // wheels
    let touching = 0; const Fw = F.applyQuaternion(q); Fw.y -= MASS * G; const tq = V(); const fwd = V(0, 0, 1).applyQuaternion(q); fwd.y = 0; fwd.normalize();
    const strip = this.game.terrain.onStrip(this.pos.x, this.pos.z, 0), roll = strip ? 0.022 : 0.07, wet = this.game.terrain.groundSnow > 0.3 ? 0.4 : 1; const wW = V(w.x, w.y, w.z).applyQuaternion(q);
    for (const c of WHEELS) {
      const r = V(c.x, c.y, c.z).applyQuaternion(q), px = this.pos.x + r.x, pz = this.pos.z + r.z, pen = this.ground(px, pz) - (this.pos.y + r.y); if (pen <= 0) continue; touching++;
      const pv = V().crossVectors(wW, r).add(v); if (pv.y < -5.2) { this.crash('gear', -pv.y * 3); return false; } if (pv.y < -2.2 && !this._thumpT) { this._thumpT = 1; this.game.audio?.crash(clamp(-pv.y / 8, 0.15, 0.6), this.pos); s.health = Math.max(5, s.health + pv.y * 1.5); }
      const N = Math.max(0, pen * c.k - pv.y * c.c); const f = fwd.clone(); if (c.nose) f.applyAxisAngle(V(0, 1, 0), -this.ctl.r * 0.45 * clamp(14 / Math.max(this.speed, 5), 0.12, 1)); const side = V(f.z, 0, -f.x); const vf = pv.dot(f), vs = pv.dot(side);
      const br = c.nose ? 0 : Math.max(this.brake || 0, s.park ? 1 : 0) * 0.55; const Ff = -clamp(vf * 6000, -1, 1) * N * Math.min(1, Math.abs(vf) * 3) * (roll + br * wet), Fs = -clamp(vs * 5200, -N * 0.75 * wet, N * 0.75 * wet); const Fc = V(0, N, 0).addScaledVector(f, Ff).addScaledVector(side, Fs); Fw.add(Fc); tq.add(V().crossVectors(r, Fc));
    }
    if (!touching) this._thumpT = 0; this.onGround = touching > 0; tq.applyQuaternion(qi);
    // integrate
    v.addScaledVector(Fw, h / MASS); w.x += (-M.q + tq.x) / IYY * h; w.y += (-M.r + tq.y) / IZZ * h; w.z += (M.p + tq.z) / IXX * h;
    if (this.kick) { w.z += (Math.random() - 0.5) * this.kick * 0.02; this.kick = Math.max(0, this.kick - h * 2); } if (s.rough && s.running) w.z += (Math.random() - 0.5) * s.rough * 0.006;
    if (this.held) { v.x = v.z = 0; w.y = 0; w.x *= 0.98; } else if (touching && (this.brake || s.park) && Math.hypot(v.x, v.z) < 0.25 && T < 1500) { v.x = v.z = 0; w.y = 0; }
    const wl = w.length(); if (wl > 4) w.multiplyScalar(4 / wl);
    this.pos.addScaledVector(v, h); const a = wl * h; if (a > 1e-7) { q.multiply(new THREE.Quaternion().setFromAxisAngle(V().copy(w).normalize(), w.length() * h)); q.normalize(); }
    if (!isFinite(this.pos.x + this.pos.y + q.x)) { this.goHome(); this.board(); return false; }
    return true;
  }
  obstacles() { // anything that isn't a wheel touching something
    const g = this.game, sp = this.vel.length(); if (this.agl < 8) for (const p of HARD) { const r = this._b.set(...p).applyQuaternion(this.q).add(this.pos), gy = this.ground(r.x, r.z); if (r.y < gy) { if (sp > 4 && !(this.sys.easy && this.agl < 2.5 && this.nose < 0.6)) { this.crash('ground', sp); return; } this.pos.y += Math.min(0.1, gy - r.y); if (this.vel.y < 0) this.vel.y = 0; } }
    if (g.terrain.rawDepth(this.pos.x, this.pos.z) > 0.6 && this.agl < 0.3 && !g.terrain.bridgeAt(this.pos.x, this.pos.z)) { this.crash('water', sp); return; }
    if (this.agl > 24 || sp < 0.3) return; const buf = [];
    for (const x of [0, 3, -3, 5.4, -5.4]) {
      const r = this._b.set(x, x ? 1.05 : -0.2, x ? 0 : 1.2).applyQuaternion(this.q).add(this.pos); buf.length = 0; g.physics.treeHash.queryFast(r.x, r.z, buf);
      for (const c of buf) { const top = g.terrain.heightAt(c.x, c.z) + (c.kind === 'rock' ? c.r : 13); if (r.y < top && Math.hypot(r.x - c.x, r.z - c.z) < c.r + (x ? 0.45 : 0.7)) { this.hitThing(sp, r, c.x, c.z); return; } }
      const t = r.clone(); t.y -= 0.4; const hit = g.physics.resolve(t, x ? 0.3 : 0.6, 0.6, { noTrees: true }); if (hit) { this.hitThing(sp, r, r.x - hit.nx, r.z - hit.nz); return; }
    }
  }
  hitThing(sp, r, x, z) { if (sp > 5) { this.crash('hit', sp); return; } const n = V(this.pos.x - x, 0, this.pos.z - z).normalize(); this.pos.addScaledVector(n, 0.12); this.vel.multiplyScalar(-0.2); this.game.audio?.crash(0.2, this.pos); this.sys.health = Math.max(5, this.sys.health - 3); }
  crash(how, k) {
    const g = this.game, p = g.player, s = this.sys; if (this._crashing) return; this._crashing = true; const belt = s.belt; g.audio?.crash(1.3, this.pos); if (how === 'water') g.audio?.splash(this.pos); const at = this.pos.clone(); s.stop('left'); const dmg = clamp(k * (belt ? 1.1 : 2), 8, 200);
    g.ui.fade(1); p.vehicle = null; g.camera.fov = 70; g.camera.updateProjectionMatrix(); p.teleport(at.x, at.z, this.yaw + Math.PI); p.pitch = 0; g.vehicles.head.intensity = 0; this.horn(false); s.health = 100; s.fuelL = Math.min(s.fuelL, 40); s.fuelR = Math.min(s.fuelR, 40); this.goHome();
    const bill = Math.min(1500, Math.max(0, g.economy.money)); if (!g.economy.sandbox) g.economy.money -= bill;
    setTimeout(() => { this._crashing = false; g.survival?.damage(dmg, 'crash'); if (!g.survival?.dead) { g.ui.fade(0); g.ui.note(`You climb out of the wreck. A recovery crew hauls what's left back to the airfield and bolts it together again.${g.economy.sandbox ? '' : ` Insurance deductible: ${fmtMoney(bill)}.`}`, 'bad'); } }, 900);
  }

  // ------------------------------------------------------------------ moving parts and needles
  refresh() { const s = this.sys, P = this.m.props; for (const k of ['chocks', 'tieL', 'tieR', 'tieT', 'pitotCover', 'plugs', 'lock', 'belt']) P[k].visible = s[k]; P.beltLoose.visible = !s.belt; this.m.parts.key.visible = s.keyIn; }
  sync(dt) {
    const M = this.m, P = M.parts, N = M.needles, s = this.sys; M.root.position.copy(this.pos); M.root.quaternion.copy(this.q); if (!M.root.visible) return; this.refresh();
    const t = performance.now() / 1000, pow = s.powered;
    P.blades.rotation.z -= s.rpm / 60 * Math.PI * 2 * dt; P.disc.visible = s.rpm > 420; P.blades.visible = s.rpm < 900 || Math.floor(t * 30) % 2 === 0;
    P.elev.rotation.x = this.ctl.e * 0.4 - (s.lock ? 0.12 : 0); P.rudder.rotation.y = -this.ctl.r * 0.35; P.nose.rotation.y = -this.ctl.r * 0.4; for (const a of P.ails) a.rotation.x = a.userData.s * -this.ctl.a * 0.35; for (const f of P.flaps) f.rotation.x = -s.flap * Math.PI / 180;
    const lit = (on) => (pow && s.cb.light && on ? 1 : 0); P.beacon.material.emissiveIntensity = lit(s.beacon) * (t % 1.1 < 0.22 ? 6 : 0); P.navL.material.emissiveIntensity = P.navR.material.emissiveIntensity = lit(s.nav) * 3; P.strobe.material.emissiveIntensity = lit(s.strobe) * (t % 1.3 < 0.06 ? 14 : 0); P.landing.material.emissiveIntensity = lit(s.landing) * 5;
    if (this.game.player.vehicle === this) { const hd = this.game.vehicles.head; if (lit(s.landing)) { hd.position.copy(this._a.set(0, -0.14, 2.2).applyQuaternion(this.q).add(this.pos)); hd.target.position.copy(this._a.set(0, -2.2, 24).applyQuaternion(this.q).add(this.pos)); hd.intensity = 320; hd.distance = 160; } else hd.intensity = 0; }
    if (!M.cabin.visible) return;
    const set = (id, v) => { const g = GAUGES[id], k = clamp((v - g.min) / (g.max - g.min), -0.02, 1.04); N[id].rotation.z = -(g.a0 + (g.a1 - g.a0) * k) * Math.PI / 180; }; const gz = pow && s.cb.gauge;
    set('asi', this.asi || 0); const ft = this.pos.y * FT; N.alt.rotation.z = -(ft % 1000) / 1000 * Math.PI * 2; N.alt1k.rotation.z = -ft / 10000 * Math.PI * 2; set('vsi', clamp(this.vs * FT * 60 / 100, -20, 20)); set('tach', s.rpm / 100 + (s.rough ? (Math.random() - 0.5) * s.rough : 0));
    set('oilT', gz ? s.oilT ?? 0 : 0); set('oilP', s.oilP); set('fuelL', gz ? s.fuelL / TANK : 0); set('fuelR', gz ? s.fuelR / TANK : 0); set('amp', clamp(s.amps - (s.cranking ? 55 : 0), -60, 60)); M.voltLamp.emissiveIntensity = pow && s.volts < 13 ? 2.5 : 0; M.radio.color.setScalar(pow && s.avionics && s.cb.radio ? 1 : 0.06);
    this.gyro = damp(this.gyro || 0, s.running ? 1 : 0, s.running ? 0.5 : 0.04, dt); const gy = this.gyro; N.ai.rotation.z = this.roll * gy + (1 - gy) * 0.7; N.ai.material.map.offset.y = 0.125 + clamp((this.nose || 0) * gy + (1 - gy) * 0.25, -0.5, 0.5) * 0.31; N.hi.rotation.z = (this.heading || 0) * Math.PI / 180; N.tc.rotation.z = clamp(this.w.y * 4, -0.8, 0.8) * gy;
    const sl = this.ias > 8 ? Math.atan2(-this._b.copy(this.vel).sub(this.windNow).applyQuaternion(this.q.clone().invert()).x, this.ias) : this.roll; N.ball.position.x = GAUGES.tc.x + clamp(sl * 0.12, -0.019, 0.019);
    const night = 1 - this.game.weather.daylight, glow = pow ? night * 0.55 : 0; M.face.emissiveIntensity = glow; for (const d of M.dials) d.emissiveIntensity = glow; M.ndl.emissiveIntensity = 0.25 + glow;
    for (const [id] of SWITCHES) P['sw_' + id].rotation.x = s[id] ? -0.35 : 0.35; for (const k in BREAKERS) P['cb_' + k].position.z = s.cb[k] ? 0.004 : 0.014;
    P.key.rotation.z = -[-70, -35, 0, 35, 62][s.key] * Math.PI / 180; P.primer.position.z = 0.012 + (s.primer === 'out' ? 0.05 : 0); P.primer.rotation.z = s.primer === 'locked' ? 0 : 0.7; P.carbHeat.position.z = 0.012 + (s.carbHeat ? 0.045 : 0); P.thr.position.z = 0.012 + (1 - s.thr) * 0.06; P.mix.position.z = 0.012 + (1 - s.mix) * 0.06;
    P.flapLever.position.y = -0.135 + 0.035 - s.flapSel * 0.024; P.park.position.z = 0.03 + (s.park ? 0.05 : 0); P.trimWheel.rotation.x = s.trim * 5; P.trimInd.position.y = -0.04 - s.trim * 0.05; P.selector.rotation.y = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][s.sel];
    for (const y of M.yokes) { y.wh.rotation.z = -this.ctl.a * 1.1; y.g.position.z = this.ctl.e * 0.05; }
  }
  camera(dt) {
    const g = this.game, cam = g.camera, inp = g.input; if (g.player.vehicle !== this) return; const k = 0.0022 * (g.settings.sensitivity || 1) * (g.camView ? 1 : 0.8);
    if (!g.modal) { this.look.yaw = clamp(this.look.yaw - inp.mouse.dx * k, -2.6, 2.6); this.look.pitch = clamp(this.look.pitch - inp.mouse.dy * k, -1.35, 1.0); }
    if (g.camView) {
      const back = g.camView === 2 ? -11 : 13, yaw = this.yaw + this.look.yaw + Math.PI, t = this._a.copy(this.pos); t.y += 0.6; const c = V(t.x + Math.sin(yaw) * back, t.y + 3 - this.look.pitch * 7, t.z + Math.cos(yaw) * back), gh = g.terrain.heightAt(c.x, c.z) + 0.6; if (c.y < gh) c.y = gh; cam.position.copy(c); cam.up.set(0, 1, 0); cam.lookAt(t);
    } else {
      const sh = this.sys.running ? (0.0007 + this.sys.rough * 0.003) : this.sys.cranking ? 0.002 : 0; cam.position.copy(this._a.set(0.28 + (Math.random() - 0.5) * sh, 0.64 + (Math.random() - 0.5) * sh, -0.04).applyQuaternion(this.q).add(this.pos));
      cam.quaternion.copy(this.q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.look.pitch, Math.PI + this.look.yaw, 0, 'YXZ')));
    }
    this.fov = damp(this.fov || 70, !g.camView && inp.down('ShiftLeft') ? 30 : 70, 10, dt); if (cam.fov !== this.fov) { cam.fov = this.fov; cam.updateProjectionMatrix(); } // lean in to read something
    g.player.yaw = this.yaw + Math.PI + this.look.yaw;
  }

  // ------------------------------------------------------------------ saves
  serialize() { const F = this.game.airfield; return { pos: this.pos.toArray(), yaw: this.yaw, air: this.airborne, key: F.keyTaken, sys: this.sys.serialize() }; }
  load(d) {
    const F = this.game.airfield; F.keyTaken = !!d?.key; F.keyMesh.visible = !F.keyTaken; this.guide.hide();
    if (!d || d.air) { this.sys.reset(d ? { fuelL: d.sys.fuelL, fuelR: d.sys.fuelR, hobbs: d.sys.hobbs } : undefined); this.goHome(); return; }
    this.sys.reset(d.sys); this.place(d.pos[0], d.pos[2], d.yaw); this.park(); this.refresh();
  }
}
