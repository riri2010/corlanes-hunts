// Life aboard the Seahaven 46 houseboat: the cabin (press I while aboard and slowed down: bed, wood stove, hold), and Mack,
// the deckhand who comes with the boat. Mack stands at the stern, works the harpoon gun when Old Gnash shows up, and will
// fish the day away for you. Mack is part of each yacht's model, so every Seahaven you own has its own Mack.
import * as THREE from 'three';
import { animateHuman } from '../entities/npc.js';
import { FISH } from './fishing.js';
import { rand, pick, clamp, wrapAngle, esc } from '../core/utils.js';

const CHAT = [
  'Mack: Salt, diesel and coffee. That\'s all a man needs, skipper.',
  'Mack: Forty years on this coast and I still don\'t trust anything that doesn\'t float.',
  'Mack: The old-timers say Old Gnash only comes for boats that smell like fresh fish. So, uh, yours.',
  'Mack: Keep her out past the shelf and the halibut get big. So does everything else.',
  'Mack: I call the harpoon gun Betty. She doesn\'t miss. Much.',
  'Mack: That stove runs on driftwood and spite. Best chili on the bay.',
  'Mack: Never whistle on the water, skipper. Wakes the thing in the deep.',
];

export class Yachting {
  constructor(game) { this.game = game; this.harpoon = true; this.cool = 0; this.bolts = []; this.last = null; this.welcomed = false; this.chatT = rand(40, 90); }
  yachts() { return this.game.vehicles.list.filter((v) => v.def.style === 'yacht' && v.model); }
  say(t, s = 5) { this.game.ui.subtitle(t, s); }
  mackOf(v) {
    if (v._mack === undefined) { v._mack = null; v.model.traverse((o) => { if (o.userData?.deckhand) { v._mack = { node: o.userData.deckhand, gun: o.userData.gun, st: {}, base: o.userData.deckhand.rotation.y }; } }); }
    return v._mack;
  }
  update(dt) {
    const g = this.game, p = g.player, cur = p.vehicle?.def?.style === 'yacht' ? p.vehicle : null, M = g.seamonster; this.cool -= dt;
    for (const v of this.yachts()) {
      if (v.pos.distanceTo(p.pos) > 140) continue; const m = this.mackOf(v); if (!m) continue; m.animT = (m.animT || 0) - dt; if (m.animT <= 0 && !m.st.fixed) m.st.anim = null;
      let yawWant = m.base, sweep = 0;
      if (v === cur && M?.active && M.group.visible) { // face the monster
        const hp = M.sp[0], dx = hp.x - v.pos.x, dz = hp.z - v.pos.z; yawWant = wrapAngle(Math.atan2(dx, dz) - v.yaw);
        if (m.gun && M.surfaced) { m.gun.lookAt(hp.x, hp.y, hp.z); m.aimed = true; }
      } else { sweep = Math.sin(this.chatT * 0.6) * 0.25; if (m.gun && m.aimed) { m.gun.rotation.set(0, 0, 0); m.aimed = false; } }
      m.node.rotation.y += wrapAngle(yawWant + sweep - m.node.rotation.y) * Math.min(1, dt * 4);
      animateHuman(m.node, m.st, dt);
    }
    this.chatT += dt;
    if (cur !== this.last) { this.last = cur; if (cur) this.boarded(cur); }
    if (cur) {
      const spd = Math.abs(cur.speed || Math.hypot(cur.vel?.x || 0, cur.vel?.z || 0));
      if (g.input.hit('KeyI') && !g.modal) { if (spd > 3) g.ui.note('Ease off the throttle first. Mack says the stove won\'t stay lit at speed.', 'info'); else this.openCabin(cur); }
      // harpoon duty
      if (this.harpoon && M?.surfaced && this.cool <= 0 && !g.modal) {
        const hp = M.sp[0].y > (M.wl || 0) - 0.2 ? M.sp[0] : M.sp[8], d = hp.distanceTo(cur.pos);
        if (d < 62 && d > 6) this.fire(cur, hp);
      }
    }
    this.flyBolts(dt);
  }
  boarded(v) {
    const m = this.mackOf(v); if (m) { m.st.anim = 'wave'; m.animT = 3; }
    if (!this.welcomed) { this.welcomed = true; this.say('Mack: Welcome aboard, skipper! Slow her down and press I to go below: bed, stove, hold. And keep an eye on the deep water.', 8); }
    else this.say('Mack: Ahoy, skipper!', 3);
  }
  // ---- harpoon gun
  fire(v, target) {
    const g = this.game, m = this.mackOf(v); const from = new THREE.Vector3(); if (m?.gun) m.gun.getWorldPosition(from); else from.copy(v.pos).y += 3;
    const dir = target.clone().sub(from), dist = dir.length(); this.cool = 5.5; if (m) { m.st.anim = 'reach'; m.animT = 1.2; }
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 6), new THREE.MeshStandardMaterial({ color: 0xd8d4c8, metalness: 0.8, roughness: 0.3 })); mesh.position.copy(from); g.scene.add(mesh);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 6), new THREE.MeshStandardMaterial({ color: 0x555a60, metalness: 0.8, roughness: 0.3 })); tip.position.y = 0.75; mesh.add(tip);
    const lg = new THREE.BufferGeometry().setFromPoints([from.clone(), from.clone()]); const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xcfc6a8 })); line.frustumCulled = false; g.scene.add(line);
    this.bolts.push({ mesh, line, from, to: target.clone(), t: 0, T: dist / 70, mon: g.seamonster });
    g.audio?.crash?.(0.25, from); g.ui.subtitle('Mack: FIRE IN THE HOLE!', 2);
  }
  flyBolts(dt) {
    const g = this.game;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i]; b.t += dt; const k = clamp(b.t / b.T, 0, 1), pos = b.from.clone().lerp(b.to, k);
      b.mesh.position.copy(pos); b.mesh.lookAt(b.to); b.mesh.rotateX(Math.PI / 2); b.mesh.rotateX(Math.PI);
      const a = b.line.geometry.attributes.position; a.setXYZ(0, b.from.x, b.from.y, b.from.z); a.setXYZ(1, pos.x, pos.y, pos.z); a.needsUpdate = true;
      if (k >= 1) {
        const M = b.mon; const hitSp = M?.sp[0] && M.state !== 'away' && M.group.visible && b.to.distanceTo(M.sp[0]) < 7;
        if (hitSp && Math.random() < 0.72) { M.damage(rand(14, 24), Math.random() < 0.3); g.ui.subtitle('The harpoon thuds home! Mack whoops. The line sings.', 3); }
        else { g.audio?.splash(b.to); M?.splash(b.to.x, b.to.z, 3); }
        g.scene.remove(b.mesh); g.scene.remove(b.line); b.line.geometry.dispose(); this.bolts.splice(i, 1);
      }
    }
  }
  // ---- cabin
  openCabin(v) {
    const g = this.game, d = v.def, M = g.seamonster, m = this.mackOf(v), hold = v.cargo;
    const fuel = d.fuelCap ? `${Math.round(v.fuel)} / ${d.fuelCap} L` : 'n/a';
    g.ui.panel(`<div class="pbox" style="width:min(560px,94vw)"><div class="phead"><h2>${esc(d.name)}</h2><span class="muted">${g.time.clock()} · master cabin</span></div><div class="pbody">
      <div class="kv"><span>Hull</span><b>${Math.round(v.cond)}%</b></div><div class="kv"><span>Fuel</span><b>${fuel}</b></div><div class="kv"><span>Hold</span><b>${Math.round(hold.weight())} / ${d.cargo} kg</b></div>
      <div class="list" style="margin-top:10px">
        <button data-a="sleep"><b>Sleep in the bed</b><small>Real mattress, cabin lamp, the hull creaking. Saves your game.</small></button>
        <button data-a="cook"><b>Cook at the wood stove</b><small>Fish, meat and chili.</small></button>
        <button data-a="fish"><b>Ask Mack to fish for a couple of hours</b><small>He brings his own herring. Needs your tidal licence and open sea.</small></button>
        <button data-a="chat"><b>Talk to Mack</b></button>
        <button data-a="harp"><b>Harpoon gun: ${this.harpoon ? 'MANNED' : 'stowed'}</b><small>Mack fires at Old Gnash while you drive. Tap to ${this.harpoon ? 'stand him down' : 'put him on duty'}.</small></button>
      </div></div><div class="pfoot"><button data-close>Back on deck</button></div></div>`, (el) => {
      const on = (a, fn) => { const b = el.querySelector(`[data-a="${a}"]`); if (b) b.onclick = fn; };
      on('sleep', () => { if (M?.active) { g.ui.note('Not with that thing circling the boat.', 'bad'); return; } g.ui.close(); g.survival.openSleep('yacht'); });
      on('cook', () => { g.ui.close(); g.survival.openCook('stove'); });
      on('fish', () => this.mackFish(v));
      on('chat', () => { g.ui.close(); if (m) { m.st.anim = 'talk'; m.animT = 4; } this.say(pick(CHAT), 6); });
      on('harp', () => { this.harpoon = !this.harpoon; g.ui.close(); this.say(this.harpoon ? 'Mack: Betty\'s loaded and I\'m on her.' : 'Mack: Harpoon\'s stowed. Your funeral, skipper.', 4); });
    });
  }
  mackFish(v) {
    const g = this.game, T = g.terrain;
    if (g.seamonster?.active) { g.ui.note('Mack: Not with Old Gnash about, skipper.', 'bad'); return; }
    if (T.seaU(v.pos.x, v.pos.z) < 15) { g.ui.note('Mack: Nothing worth hooking in here. Take her out into the bay.', 'info'); return; }
    if (!g.fishing.licenseOk('sea')) return;
    const depth = T.rawDepth(v.pos.x, v.pos.z), pool = Object.entries(FISH).filter(([, s]) => s.zones.includes('sea') && (s.minD ?? 0) <= depth), tot = pool.reduce((a, [, s]) => a + (s.w || 1), 0);
    const n = 2 + Math.floor(Math.random() * 3), got = [];
    for (let i = 0; i < n; i++) {
      let r = Math.random() * tot, pk = pool[0]; for (const e of pool) { r -= e[1].w || 1; if (r <= 0) { pk = e; break; } }
      const [id, sp] = pk, kg = Math.round((sp.kg[0] + Math.random() * Math.random() * (sp.kg[1] - sp.kg[0])) * 100) / 100;
      const stack = { id: 'fish', qty: 1, data: { name: sp.name, species: id, kg, fresh: 100, cut: 'whole', detail: `Mack's catch, ${g.time.dateStr()}` } };
      if (v.cargo.canFit(stack)) { v.cargo.add(stack); got.push(`${sp.name} (${kg.toFixed(1)} kg)`); }
    }
    g.ui.close(); g.advanceTime(2);
    this.say(got.length ? `Mack hauls in: ${got.join(', ')}. All in the hold.` : 'Mack: Hold\'s full, skipper. Nothing to put them in.', 8);
    g.audio?.splash(v.pos, 0.5);
  }
}
