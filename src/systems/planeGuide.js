// The hidden walkthrough for C-GRLY. It exists only behind the I key: nothing else in the game mentions it.
// Every step knows how to tell it has been done, so it follows along, points at the right control and, when
// something has gone wrong, says what and how to fix it.
import { esc } from '../core/utils.js';

const PHASES = [
  ['Walk-around (outside)', [
    ['key', 'Take the key off the hook', 'Flight office wall, beside the door: look at the orange tag and press E.', (p) => p.sys.hasKey, () => 'KEY'],
    ['tie', 'Untie all three tie-downs', 'A rope under each wing and one at the tail. E on each.', (p) => !p.sys.tieL && !p.sys.tieR && !p.sys.tieT, (p) => (p.sys.tieL ? 'tieL' : p.sys.tieR ? 'tieR' : 'tieT')],
    ['pitot', 'Take the red cover off the pitot tube', 'Under the left wing. Leave it on and the airspeed stays at zero.', (p) => !p.sys.pitotCover, () => 'pitotCover'],
    ['plugs', 'Pull the cowl plugs', 'Red blocks in the two holes beside the propeller. Left in, the engine cooks itself in about three minutes.', (p) => !p.sys.plugs, () => 'plugs'],
    ['sump', 'Drain the fuel samples until they are clean', 'Under each wing and under the nose. Keep pressing E until it says clean blue avgas, or it starts fine and quits half a minute later.', (p) => p.sys.water === 0, (p) => (p.sys.sumpL ? 'sumpL' : p.sys.sumpR ? 'sumpR' : 'sumpN')],
    ['oil', 'Check the oil', 'Small door on top of the cowling.', (p) => p.sys.oilSeen, () => 'oil'],
    ['chocks', 'Pull the wheel chocks', 'Yellow blocks at the left main wheel. Do this last.', (p) => !p.sys.chocks, () => 'chocks'],
    ['board', 'Climb in', 'Look at the body of the airplane and press E.', (p, a) => a, null]]],
  ['Before start (look at a control, then click or scroll)', [
    ['belt', 'Fasten the seat belt', 'Look down at your lap.', (p) => p.sys.belt, () => 'belt'],
    ['lock', 'Pull the control lock', 'Red flag on your yoke. It also covers the ignition.', (p) => !p.sys.lock, () => 'lock'],
    ['park', 'Set the parking brake', 'T-handle under the left side of the panel.', (p) => p.sys.park, () => 'park', true],
    ['radios', 'Radios OFF', 'Otherwise the starter pops their breaker.', (p) => !p.sys.avionics, () => 'avionics', true],
    ['cbs', 'Push in every popped breaker', 'ALT FLD is out. If it stays out the battery never charges.', (p) => Object.values(p.sys.cb).every(Boolean), (p) => 'cb_' + Object.keys(p.sys.cb).find((k) => !p.sys.cb[k])],
    ['sel', 'Fuel selector on BOTH', 'Red handle on the floor between the seats. Look right down.', (p) => p.sys.sel === 2, () => 'sel'],
    ['heat', 'Carb heat COLD (in)', '', (p) => !p.sys.carbHeat, () => 'carbHeat', true],
    ['mix', 'Mixture full rich (all the way in)', 'Red knob. Scroll up on it.', (p) => p.sys.mix > 0.95, () => 'mix', true],
    ['prime', 'Prime', null, (p) => p.sys.running || p.sys.primer === 'locked' && p.sys.prime >= p.need() - 0.5, () => 'primer', true],
    ['thr', 'Throttle open a quarter inch (about 12%)', 'Scroll on the knob, or R and F.', (p) => p.sys.thr >= 0.06 && p.sys.thr <= 0.3, () => 'thr', true]]],
  ['Start', [
    ['master', 'Master switch ON, both halves', 'BAT and ALT, the red pair.', (p) => p.sys.bat && p.sys.alt, (p) => (p.sys.bat ? 'alt' : 'bat')],
    ['bcn', 'Beacon ON', '', (p) => p.sys.beacon, () => 'beacon', true],
    ['keyin', 'Key in, turn it to BOTH', 'Click to insert it, then click through R and L to BOTH.', (p) => p.sys.keyIn && p.sys.key >= 3, () => 'key', true],
    ['crank', 'Hold the key on START until it catches', 'Click and HOLD the left button on the ignition. Let go as soon as it fires. Ten seconds at most, then let the starter rest.', (p) => p.sys.running, () => 'key', true],
    ['oilp', 'Oil pressure into the green, 1000 RPM', 'Left edge of the panel. If it does not rise within 30 seconds, shut down. Keep at least 10% throttle: a cold engine dies at idle.', (p) => p.sys.running && p.sys.oilP > 35 && p.sys.rpm > 750, () => 'thr', true]]],
  ['Taxi and run-up', [
    ['radon', 'Radios ON', '', (p) => p.sys.avionics && p.sys.cb.radio, () => 'avionics', true],
    ['flaps', 'Flaps UP (0°)', 'They were left down. 10° is fine for a short field.', (p) => p.sys.flapSel <= 1, () => 'flaps', true],
    ['trim', 'Trim to TAKEOFF', 'Wheel under the throttle. T and G also work.', (p) => Math.abs(p.sys.trim) < 0.08, () => 'trim', true],
    ['warm', 'Let the oil warm into the green', 'Around 38 °C. Full power on cold oil makes it stumble.', (p) => p.sys.oilT > 36, null, true],
    ['runup', 'Parking brake set, throttle to 1700 RPM', 'About 58%.', (p) => p.sys.running && p.sys.rpm > 1600 && p.onGround, () => 'thr', true],
    ['magR', 'Magneto check: click the key back to R, watch for a small drop', 'Right-click turns it back two clicks. 50 to 125 RPM is normal.', (p) => p.sys.running && p.sys.key === 1 && p.sys.rpm > 1450, () => 'key', true],
    ['magL', 'Back through L to BOTH', 'Left-click twice. Never go to OFF.', (p) => p.sys.running && p.sys.key === 3, () => 'key', true],
    ['ch', 'Carb heat HOT, see a small drop, then COLD', '', (p) => p.sys.running && p.sys.carbHeat && p.sys.rpm > 1400, () => 'carbHeat', true],
    ['ch2', 'Carb heat back to COLD', '', (p) => !p.sys.carbHeat, () => 'carbHeat', true],
    ['rel', 'Throttle back, parking brake OFF', 'Add a little power to roll. Z and C are the pedals and steer the nose wheel. Space brakes.', (p) => !p.sys.park && p.speed > 1, () => 'park', true],
    ['line', 'Taxi onto the runway and line up', 'Follow the yellow line. Turn right for runway 06, left for 24. The sock shows the wind: take off into it.', (p) => { const [u, s] = p.us(); return Math.abs(s) < 7 && Math.abs(Math.sin(p.yaw - p.game.airfield.rot)) < 0.25; }, null, true]]],
  ['Take-off', [
    ['full', 'Full throttle, hold it straight', 'Small taps of Z and C. It wants to swing left, so expect to need C.', (p) => p.sys.thr > 0.95 && p.sys.rpm > 2000, () => 'thr', true],
    ['rot', 'At 55 knots, hold S gently until it flies', '', (p) => p.airborne && p.agl > 4, null, true],
    ['climb', 'Climb at 70 to 80 knots', 'Nose too high and the horn sounds: push W. Trim with T and G until it holds by itself.', (p) => p.agl > 90, null, true],
    ['cruise', 'Level off, throttle back to about 2300 RPM', 'Carb heat on whenever the throttle is well back.', (p) => p.airborne && p.sys.rpm < 2480 && p.agl > 60 && Math.abs(p.vs) < 2.5, null, true]]],
  ['Landing and shutdown', [
    ['app', 'Line up, throttle near 1500 RPM, slow to 70 knots', 'Start about 1 km out at 400 ft above the ground.', (p) => p.airborne && p.sys.thr < 0.5 && p.agl < 150, () => 'thr', true],
    ['land', 'Flaps 20 to 30°, 65 knots over the fence, throttle closed, raise the nose', 'Let it settle on the main wheels.', (p) => p.onGround && p.wasAir && p.speed < 25, () => 'flaps', true],
    ['stop', 'Brake gently and taxi back to the apron', 'Space.', (p) => p.onGround && p.wasAir && p.speed < 1.5, null, true],
    ['soff', 'Radios OFF', '', (p) => !p.sys.avionics && p.onGround, () => 'avionics', true],
    ['cut', 'Mixture to IDLE CUT-OFF', 'Pull the red knob all the way out. The engine stops by itself.', (p) => !p.sys.running, () => 'mix', true],
    ['off', 'Key OFF, master OFF', 'Leave the master on and the battery will be flat next time.', (p) => p.sys.key === 0 && !p.sys.bat, (p) => (p.sys.key ? 'key' : 'bat'), true]]],
];
const STEPS = PHASES.flatMap(([name, list], phase) => list.map(([id, title, how, done, at, once]) => ({ id, title, how, done, at, once, phase, name })));

export class PlaneGuide {
  constructor(game, plane) {
    this.game = game; this.plane = plane; this.open = false; this.seen = new Set(); this.t = 0; this.html = '';
    const el = this.el = document.createElement('div'); el.id = 'planeGuide'; el.className = 'hidden'; document.getElementById('hud').appendChild(el);
    plane.need = () => plane.sys.primeNeed(game.weather.tempAt(plane.pos.y)); plane.us = () => { const X = plane.pos.x, Z = plane.pos.z, F = game.airfield; const dx = X - F.center.x, dz = Z - F.center.z, s = Math.sin(F.rot), c = Math.cos(F.rot); return [dx * s + dz * c, -dx * c + dz * s]; };
  }
  hide() { this.open = false; document.body.classList.remove('pgOn'); this.el.classList.add('hidden'); this.plane.m.ring.visible = false; this.seen.clear(); }
  // what has gone wrong, if anything: the fix goes above the step list
  trouble(aboard) {
    const p = this.plane, s = p.sys, need = p.need(); if (!aboard) return null;
    if (p.airborne) { if (!s.running) return s.line < 0.3 ? 'Engine out: no fuel. Selector to BOTH, mixture rich; above 65 knots the propeller keeps turning and it relights.' : 'Engine out. Hold 65 knots, mixture rich, key on BOTH, carb heat on. If it does not catch, pick a field and land straight ahead.'; if (p.stallWarn) return 'Stall horn: push W now and add full throttle.'; if (s.ice > 0.12) return 'Rough engine in damp air: carburettor ice. Pull carb heat HOT and leave it there for 20 seconds.'; return null; }
    if (s.running) {
      if (s.plugs) return 'The cowl plugs are still in and it is overheating. Shut down and pull them.'; if (s.water > 0) return 'There is still water in the fuel. It will quit in seconds. Shut down and drain the sumps until they are clean.'; if (s.line < 0.8 && s.sel === 0) return 'The fuel selector is OFF and it is running on what is left in the line. Selector to BOTH.'; if (s.primer !== 'locked') return 'The primer is not locked, so the engine runs rough. Push it in (left-click), then right-click to lock.'; if (s.mix < 0.5) return 'Mixture is too lean. Push the red knob in.'; if (s.thr < 0.05 && s.oilT < 22) return 'Too cold to idle. Add a little throttle before it dies.';
      if (s.ice > 0.12) return 'Carburettor ice. Carb heat HOT until it smooths out.'; if (s.volts < 13 && s.rpm > 1000) return 'The battery is not charging. ALT switch on, and push in the ALT FLD breaker.'; if (p.held && s.rpm > 1500) return 'It will not move: chocks or a tie-down are still on.'; return null;
    }
    if (s.charge < 0.14) return 'Battery is flat. Master off, get out, and use the yellow ground power cart by the apron.'; if (s.starterHot) return 'The starter overheated. Let go of the key and wait about 45 seconds.';
    if (s.flooded) return 'Flooded: too much primer. Mixture fully OUT, throttle fully IN, crank until the fuel smell fades (about 8 seconds). Then mixture rich, throttle 12%, prime once or twice and start normally.';
    if (s.key >= 3 && s.bat && !s.cb.start) return 'The STARTER breaker is out. Push it in.'; if (s.health < 40) return 'This engine has been abused and is down on power. The Ferry & Recovery crew can bring in a fresh start after a wreck, but be gentle.'; if (s.prime > 0.1 && s.prime < need - 0.6 && s.primer === 'locked' && s.catchT === 0 && s.strokes > 0) return `Not enough prime: the cylinders want ${Math.ceil(need - s.prime)} more stroke${need - s.prime > 1 ? 's' : ''}.`;
    return null;
  }
  current(aboard) { for (const st of STEPS) { if (st.once && this.seen.has(st.id)) continue; if (st.done(this.plane, aboard)) { if (st.once) this.seen.add(st.id); continue; } return st; } return null; }
  track(aboard) { // steps count only in order, so a check done early (or by luck) still has to be shown once
    const p = this.plane; if (aboard && this.wasRunning && !p.sys.running && !p.wasAir) for (const id of ['prime', 'thr', 'mix', 'crank', 'oilp', 'keyin']) this.seen.delete(id); // it died: go back to the start
    this.wasRunning = p.sys.running; return this.current(aboard);
  }
  update(dt, aboard) {
    const g = this.game, p = this.plane; const near = aboard || !g.player.vehicle && g.player.pos.distanceTo(p.pos) < 60 || !g.player.vehicle && g.player.pos.distanceTo(g.airfield.spot) < 60;
    if (g.playing && !g.modal && near && g.input.hit('KeyI')) { this.open = !this.open; this.el.classList.toggle('hidden', !this.open); document.body.classList.toggle('pgOn', this.open); g.audio?.click(); this.html = ''; if (this.open && !p.sys.running && !aboard) this.seen.clear(); }
    if (p.sys.easy) { // easy flight: no checklist, just how to get airborne
      if (!this.open || !near) { this.el.classList.add('hidden'); p.m.ring.visible = false; if (this.open && !near) { this.open = false; document.body.classList.remove('pgOn'); } return; }
      p.m.ring.visible = false; const h = '<h3>C-GRLY: easy flight</h3><p>The engine is already running. Nothing to set up.</p><ol><li>Hold <b>R</b> for full power. It gets going fast.</li><li>At about 50 knots, ease <b>S</b> to lift the nose.</li><li>Climb out, then <b>F</b> to ease the power back.</li><li>The wings level themselves if you let go of <b>A</b>/<b>D</b>.</li><li>To land: idle with <b>F</b>, keep the nose level, touch down on the runway and tap <b>Space</b> to brake. Then <b>E</b> to hop out.</li></ol>';
      if (h !== this.html) { this.html = h; this.el.innerHTML = h; } return; }
    const st = near ? this.track(aboard) : null; const ring = p.m.ring; if (!this.open || !near) { ring.visible = false; if (this.open && !near) { this.open = false; document.body.classList.remove('pgOn'); this.el.classList.add('hidden'); } return; }
    // the pointer
    const id = st?.at?.(p); const node = id === 'KEY' ? g.airfield.keyHit : p.m.ctl[id] || p.m.walk[id]; const inCab = !!p.m.ctl[id]; ring.visible = !!node && !(inCab && (!aboard || g.camView)) && !(aboard && !inCab);
    if (ring.visible) { node.getWorldPosition(ring.position); const k = (inCab ? 0.045 : 0.3) * (1 + Math.sin(performance.now() * 0.006) * 0.15); ring.scale.setScalar(k); ring.quaternion.copy(g.camera.quaternion); }
    this.t -= dt; if (this.t > 0) return; this.t = 0.2; const tr = this.trouble(aboard);
    let h = '<h3>C-GRLY checklist</h3>'; if (tr) h += `<p class="pgT">${esc(tr)}</p>`;
    if (st) {
      const list = STEPS.filter((x) => x.phase === st.phase), i = list.indexOf(st); let how = st.how; if (st.id === 'prime') { const n = p.need(), left = Math.max(0, Math.ceil(n - p.sys.prime - 0.5)); how = `${Math.round(g.weather.tempAt(p.pos.y))} °C needs ${n} full strokes. Left-click to unlock, left-click to pull it out, wait a second for it to fill, left-click to push it in. Then right-click to lock it. ${left ? `${left} to go.` : 'Enough: lock it now.'}`; }
      h += `<div class="pgP">${esc(st.name)}</div><ol>${list.map((x, k) => `<li class="${k < i ? 'd' : k === i ? 'n' : ''}">${esc(x.title)}${k === i && how ? `<small>${esc(how)}</small>` : ''}</li>`).join('')}</ol>`;
    } else h += '<p>All done. Tie it down and put the covers back on.</p>';
    if (h !== this.html) { this.html = h; this.el.innerHTML = h; }
  }
}
