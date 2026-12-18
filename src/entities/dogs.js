// Hunting dogs you can buy from Greg. One comes hunting with you at a time; the rest wait at the kennel by the barn.
//  · Basset Hound (tracker): best nose in the valley. Runs a blood trail to your wounded or downed animal and bays at it.
//  · Labrador Retriever: brings back ducks, geese and grouse you drop, even out of the water.
//  · German Shorthaired Pointer: finds grouse and freezes on point so you can walk up for the flush. Retrieves too.
// Every dog also smells big game before you can see it and growls when a bear is close.
import * as THREE from 'three';
import { buildQuadruped, animateRig } from './quadruped.js';
import { markAnimal } from '../core/post.js';
import { rand, pick, damp, clamp, lerp, wrapAngle, fmtMoney, esc } from '../core/utils.js';

export const BREEDS = {
  basset: {
    name: 'Basset Hound', role: 'Tracker', price: 1200, names: ['Buford', 'Elvis', 'Moose', 'Duke', 'Tater'],
    blurb: 'Low, slow, and the best nose in the valley. Puts his nose down on a blood trail and follows it all the way to your animal from up to 600 m out, then bays so you can find him. Smells big game nearby long before you see it.',
    track: 600, nose: 230, point: 0, retrieve: 0, walk: 1.5, run: 4.6, voice: 'bay', range: 2.5,
    model: { len: 0.98, height: 0.33, girth: 0.23, neck: 0.3, head: 0.44, leg: 0.4, color: 0xa86a32, belly: 0xf4efe6, legColor: 0xf3ede3, snout: 0xf1e9dc, tail: 0.46, tailColor: 0xb27238, ears: 'floppy', earLen: 1.35, paw: true, hoof: 0x2a2018, tuck: 0.04, seed: 13 },
    saddle: 0x1d1915,
  },
  lab: {
    name: 'Labrador Retriever', role: 'Retriever', price: 1800, names: ['Molly', 'Sadie', 'Pepper', 'Luna', 'Maggie'],
    blurb: 'Black Lab with a soft mouth. Brings back every duck, goose and grouse you knock down (out of the lake too), up to 150 m away. Will follow a fresh blood trail for a short way.',
    track: 150, nose: 90, point: 0, retrieve: 150, walk: 1.7, run: 7.5, voice: 'bark', range: 3,
    model: { len: 0.92, height: 0.5, girth: 0.21, neck: 0.31, head: 0.36, leg: 0.31, color: 0x1b1917, belly: 0x1f1c1a, legColor: 0x1c1a18, snout: 0x22201d, tail: 0.46, tailColor: 0x1b1917, ears: 'floppy', earLen: 0.6, paw: true, hoof: 0x141210, seed: 9 },
  },
  gsp: {
    name: 'German Shorthaired Pointer', role: 'Pointer', price: 2400, names: ['Kona', 'Dixie', 'Remi', 'Willow', 'Penny'],
    blurb: 'Fast and keen. Ranges out ahead, finds grouse in the timber and locks up on point so you can walk in for the flush. Retrieves what you drop and handles a short blood trail.',
    track: 220, nose: 130, point: 45, retrieve: 100, walk: 1.9, run: 8, voice: 'bark', range: 9,
    model: { len: 0.96, height: 0.53, girth: 0.19, neck: 0.33, head: 0.37, leg: 0.27, color: 0x7d6e66, belly: 0xc8bfb6, legColor: 0x9a8e86, snout: 0x4a2a1e, tail: 0.24, tailColor: 0x5a3626, ears: 'floppy', earLen: 0.62, paw: true, hoof: 0x1a1410, tuck: 0.38, seed: 3 },
    liver: 0x4e2c1f,
  },
};
const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const dirName = (dx, dz) => DIRS[((Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) % 8) + 8) % 8];
let DUID = 1;

class HuntingDog {
  constructor(mgr, d) {
    this.mgr = mgr; this.game = mgr.game; this.uid = d.uid || DUID++; DUID = Math.max(DUID, this.uid + 1);
    this.breed = d.breed; this.B = BREEDS[d.breed]; this.name = d.name || this.B.names[0];
    const m = buildQuadruped(this.B.model); const r = m.userData.rig;
    const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 });
    if (this.B.saddle) { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mat(this.B.saddle)); s.scale.set(this.B.model.girth * 0.92, this.B.model.girth * 0.55, this.B.model.len * 0.3); s.position.set(0, this.B.model.girth * 0.42, -this.B.model.len * 0.05); r.body.add(s); }
    if (this.B.liver) { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mat(this.B.liver)); s.scale.set(this.B.model.girth * 0.75, this.B.model.girth * 0.4, this.B.model.len * 0.12); s.position.set(0, this.B.model.girth * 0.48, -this.B.model.len * 0.22); r.body.add(s); }
    // blaze-orange hunting collar with a little GPS box, so you can see them in the bush
    const collar = new THREE.Mesh(new THREE.TorusGeometry(this.B.model.girth * 0.48, 0.016, 6, 16), new THREE.MeshStandardMaterial({ color: 0xff6a00, roughness: 0.5 })); collar.position.set(0, 0.05, 0.05); collar.rotation.x = 1.0; r.neck.add(collar);
    const gps = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.04), mat(0x1a1a1a)); gps.position.set(0, -0.06, 0.12); r.neck.add(gps);
    m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); markAnimal(m); this.game.scene.add(m); this.model = m;
    this.mouth = new THREE.Object3D(); this.mouth.position.set(0, -0.05, this.B.model.head * this.B.model.len * 0.7); r.head.add(this.mouth);
    this.pos = new THREE.Vector3(); this.yaw = 0; this.st = {}; this.sitAmt = 0; this.lieAmt = 0; this.state = 'home'; this.task = null; this.timer = rand(5, 15); this.voiceT = 0; this.noseT = rand(15, 30); this.happy = 0; this.pointAmt = 0;
    this.game.interact.add(m, {
      prompt: () => (!m.visible ? null : this.active ? `${this.name} · pet [E] · commands [G]` : `${this.name} (${this.B.name}) · pet [E] · take hunting [G]`),
      action: () => this.pet(), alt: () => this.mgr.openMenu(this), range: 2.8, size: 1.5,
    });
  }
  get active() { return this.mgr.active === this; }
  serialize() { return { uid: this.uid, breed: this.breed, name: this.name }; }
  remove() { this.game.scene.remove(this.model); this.game.interact.remove(this.model); this.dropBird(); }
  say(t, kind = 'info') { this.game.ui.note(t, kind); }
  voice(k = this.B.voice, loud = 1) {
    const g = this.game; g.audio?.animal(k, this.pos, loud);
    if (k === 'bay' || k === 'bark') for (const a of g.animals?.list || []) if (!a.dead && !a.wound && a.pos.distanceTo(this.pos) < 90) a.alarm(this.pos, 0.8); // dogs carry; game hears them
  }
  pet() {
    const g = this.game; this.happy = 5; g.audio?.animal('pant', this.pos);
    g.ui.subtitle(pick(this.breed === 'basset'
      ? [`${this.name} leans his whole long body against your leg and lets out a happy little grumble.`, `${this.name}'s ears flop everywhere as he shakes his head. His tail goes like a metronome.`, `You rub ${this.name}'s ears. They are unbelievably soft and about a foot long.`]
      : [`${this.name} wiggles from nose to tail and pushes into your hand.`, `${this.name} sits, looks up at you, and thumps the ground with her tail.`, `You scratch ${this.name} behind the ears. She leans in and closes her eyes.`]), 4);
    g.stats.dogPets = (g.stats.dogPets || 0) + 1;
  }
  placeNear(p, yaw = 0) { this.pos.set(p.x - Math.sin(yaw) * 1.6 + rand(-0.5, 0.5), 0, p.z - Math.cos(yaw) * 1.6 + rand(-0.5, 0.5)); this.pos.y = this.game.physics.groundHeight(this.pos.x, this.pos.z, p.y + 1); this.yaw = yaw; }
  dropBird() { if (this.task?.bird) this.task.bird.carried = false; }

  // ---- movement
  moveTo(t, maxSp, dt, stopAt = 0.5) {
    const dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d <= stopAt) return 0;
    const sp = Math.min(maxSp, (d - stopAt) * 2.5 + 0.4) * (this.lieAmt > 0.3 ? 0.2 : 1);
    this.yaw += wrapAngle(Math.atan2(dx, dz) - this.yaw) * Math.min(1, dt * 6);
    this.pos.x += Math.sin(this.yaw) * sp * dt; this.pos.z += Math.cos(this.yaw) * sp * dt;
    return sp;
  }
  face(q, dt) { this.yaw += wrapAngle(Math.atan2(q.x - this.pos.x, q.z - this.pos.z) - this.yaw) * Math.min(1, dt * 5); }

  update(dt) {
    const g = this.game, p = g.player, m = this.model;
    this.timer -= dt; this.voiceT -= dt; this.happy = Math.max(0, this.happy - dt);
    let sp = 0, wantSit = 0, wantLie = 0, point = 0; const st = this.st; st.headDown = 0; st.alert = false;
    if (!this.active) {
      // home at the kennel: nap, sit, sniff around the yard
      const k = this.mgr.kennel(); if (!k) { m.visible = false; return; }
      m.visible = p.pos.distanceTo(k) < 160; if (!m.visible) return;
      if (!this.homeSpot || this.timer <= 0) { this.homeSpot = k.clone().add(new THREE.Vector3(rand(-3, 3), 0, rand(-1, 3))); this.homeMode = pick(['lie', 'lie', 'sit', 'sniff']); this.timer = rand(15, 45); }
      sp = this.moveTo(this.homeSpot, this.B.walk, dt, 0.4);
      if (!sp) { if (this.homeMode === 'lie') { wantLie = 1; st.headDown = 0.7; } else if (this.homeMode === 'sit') wantSit = 1; else st.headDown = 0.9; }
      if (p.pos.distanceTo(this.pos) < 5 && !p.vehicle && this.homeMode !== 'lie') { this.face(p.pos, dt); st.tailWag = true; }
    } else if (p.vehicle) { // riding along
      m.visible = false; this.pos.copy(p.vehicle.pos); this.rode = true; this.dropBird(); this.task = null; return;
    } else {
      m.visible = true;
      if (this.rode) { this.rode = false; this.placeNear(p.pos, p.yaw + Math.PI); this.say(`${this.name} hops down and shakes off.`); }
      const dP = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
      if (dP > 80 && (!this.task || this.task.type === 'point')) { this.placeNear(p.pos, p.yaw + Math.PI); this.task = null; }
      if (this.state === 'stay' && dP > 150) { this.state = 'heel'; }
      if (this.state !== 'come') this.findTask(dP, dt);
      const t = this.task;
      if (this.state === 'come') { // called: flat-out run straight back to you, then sit at your feet
        this.comeT = (this.comeT || 0) + dt;
        sp = this.moveTo(p.pos, this.B.run * 1.1, dt, 1.5);
        if (this.voiceT <= 0 && dP > 25) { this.voice('bark', 0.8); this.voiceT = rand(3, 6); }
        if (!sp || this.comeT > 60) {
          this.state = 'heel'; this.comeT = 0; this.happy = 4; this.idleT = 0; this.sitT = 2.5;
          if (dP < 4) { g.audio?.animal('pant', this.pos); this.say(pick([`${this.name} skids up and sits right at your feet, tail sweeping the ground. Good dog!`, `${this.name} trots in and plunks down beside you, looking up for a scratch.`, `Here comes ${this.name}, ears flying. Sits right at your boots.`]), 'good'); }
        }
      } else if (t?.type === 'fetch') {
        const b = t.bird;
        if (b.taken || !g.animals.birds.includes(b)) { this.dropBird(); this.task = null; }
        else if (!b.carried) { sp = this.moveTo(b.pos, this.B.run, dt, 0.35); if (!sp) { b.carried = true; g.audio?.pickup?.(); } }
        else {
          sp = this.moveTo(p.pos, this.B.run * 0.8, dt, 1.3);
          const mp = this.mouth.getWorldPosition(new THREE.Vector3()); b.pos.copy(mp); b.model.position.copy(mp); b.yaw = this.yaw;
          if (!sp) { b.carried = false; this.task = null; g.animals.retrieveBird(b); this.say(`${this.name} drops the ${b.label()} at your feet. Good dog!`, 'good'); this.happy = 4; }
        }
      } else if (t?.type === 'track') {
        const a = t.animal;
        if (a.harvested || a.tagged || !g.animals.list.includes(a)) { this.task = null; }
        else {
          const dA = Math.hypot(a.pos.x - this.pos.x, a.pos.z - this.pos.z);
          st.headDown = dA > 5 ? 0.85 : 0; // nose to the ground on the trail
          if (dA > 3) {
            if (dP > 30) { wantSit = 1; this.face(p.pos, dt); if (this.voiceT <= 0) { this.voice(); this.voiceT = 5; } } // waits for you to catch up
            else sp = this.moveTo(a.pos, this.B.run * 0.75, dt, 2.5);
          } else {
            this.face(a.pos, dt); wantSit = 1;
            if (this.voiceT <= 0) { this.voice(this.B.voice, 1.3); this.voiceT = 3; }
            if (!a.dead && a.state !== 'charge') { a.state = 'bed'; a.timer = 20; a.speed = 0; } // holds it at bay
            if (!t.found) { t.found = true; this.say(a.dead ? `${this.name} found your ${a.label()}! Follow the baying.` : `${this.name} has your wounded ${a.label()} bayed up. Get there quick!`, 'good'); }
            if (dP < 5 && a.dead) { a.dogDone = true; this.task = null; this.happy = 6; }
          }
        }
      } else if (t?.type === 'point') {
        const b = t.bird;
        if (b.dead || b.state === 'fly' || !g.animals.birds.includes(b)) { this.task = null; }
        else {
          const dB = Math.hypot(b.pos.x - this.pos.x, b.pos.z - this.pos.z);
          if (dB > 8) sp = this.moveTo(b.pos, this.B.walk * 1.4, dt, 7.5);
          else { point = 1; this.face(b.pos, dt); if (!t.said) { t.said = true; this.say(`${this.name} is on point! There's a ${b.label().toLowerCase()} right in front of her nose. Walk in for the flush.`, 'good'); } }
        }
      } else if (t?.type === 'nose') {
        this.face(t.at, dt); st.alert = true; wantSit = 0; if (this.timer <= 0) this.task = null;
      } else if (this.state === 'stay' || p.stand) {
        wantSit = 1; if (dP < 6) this.face(p.pos, dt);
      } else {
        // heel: stay close; pointers and labs range out ahead and quarter back and forth
        const f = p.forward(); const tt = performance.now() * 0.0004 + this.uid;
        const ahead = p.speed > 0.5 ? this.B.range : 1.2, side = p.speed > 0.5 ? Math.sin(tt * 3) * this.B.range * 0.8 : 1.4;
        const want = new THREE.Vector3(p.pos.x + f.x * ahead + Math.cos(p.yaw) * side, 0, p.pos.z + f.z * ahead - Math.sin(p.yaw) * side);
        sp = this.moveTo(want, dP > 12 ? this.B.run : Math.max(this.B.walk, p.speed * 1.15), dt, 0.8);
        if (!sp) { if (p.speed < 0.2) { this.idleT = (this.idleT || 0) + dt; if (this.idleT > 20) wantLie = 1; else if (this.idleT > 4) wantSit = 1; this.face(p.pos, dt); } } else this.idleT = 0;
      }
      if (this.sitT > 0) { this.sitT -= dt; if (!sp) { wantSit = 1; this.face(p.pos, dt); } }
      if (point) { sp = 0; }
    }
    // keep out of walls and trees, follow the ground, swim in water
    g.physics.resolve(this.pos, 0.25, 0.6, {});
    const gh = g.physics.groundHeight(this.pos.x, this.pos.z, this.pos.y + 0.5); const wl = g.terrain.waterLevelAt(this.pos.x, this.pos.z);
    this.swim = wl > gh + 0.35; this.pos.y = this.swim ? wl - this.B.model.height * 0.75 : gh;
    this.lieAmt = damp(this.lieAmt, wantLie, wantLie > this.lieAmt ? 2 : 4, dt); this.sitAmt = damp(this.sitAmt, wantSit, 5, dt); this.pointAmt = damp(this.pointAmt, point, 6, dt);
    st.speed = sp; st.lie = this.lieAmt; st.tailWag = this.happy > 0 || (sp > 0.5 && this.task?.type !== 'track');
    animateRig(m, st, dt);
    const r = m.userData.rig;
    if (this.sitAmt > 0.01) {
      for (const leg of r.legs) if (!leg.front) { leg.hip.rotation.x = lerp(leg.hip.rotation.x, -1.0, this.sitAmt); leg.knee.rotation.x = lerp(leg.knee.rotation.x, 2.2, this.sitAmt); }
      r.body.rotation.x = lerp(r.body.rotation.x, -0.5, this.sitAmt); r.body.position.y = lerp(r.body.position.y, r.baseY * 0.84, this.sitAmt); r.neck.rotation.x -= 0.35 * this.sitAmt;
    }
    if (this.pointAmt > 0.01) { // the classic point: frozen, one front paw up, tail straight back, nose locked on the bird
      const k = this.pointAmt, fl = r.legs.find((l) => l.front && l.side > 0);
      fl.hip.rotation.x = lerp(fl.hip.rotation.x, -0.55, k); fl.knee.rotation.x = lerp(fl.knee.rotation.x, 1.9, k);
      r.tail.rotation.x = lerp(r.tail.rotation.x, -1.35, k); r.tail.rotation.y = 0; r.neck.rotation.x = lerp(r.neck.rotation.x, -0.15, k); r.body.rotation.x = lerp(r.body.rotation.x, 0.06, k);
    }
    m.position.copy(this.pos); m.rotation.y = this.yaw;
  }

  findTask(dP, dt) {
    const g = this.game, p = g.player, B = this.B, A = g.animals; if (!A) return;
    if (this.task && this.task.type !== 'nose') return;
    if (this.state === 'stay' || p.stand) return;
    // downed birds to fetch
    if (B.retrieve) {
      let best = null, bd = B.retrieve;
      for (const b of A.birds) if (b.dead && !b.taken && !b.carried && b.pos.distanceTo(this.pos) < bd) { bd = b.pos.distanceTo(this.pos); best = b; }
      if (best) { this.task = { type: 'fetch', bird: best }; this.voice('bark'); return; }
    }
    // a wounded or downed big-game animal you haven't recovered yet
    let tr = null, td = B.track;
    for (const a of A.list) { if (a.harvested || a.tagged || a.dogDone) continue; if (!(a.wound || a.dead)) continue; const d = a.pos.distanceTo(p.pos); if (d < td) { td = d; tr = a; } }
    if (tr) { this.task = { type: 'track', animal: tr }; this.voice(); this.say(`${this.name} has picked up the blood trail${td > 120 ? `, heading ${dirName(tr.pos.x - this.pos.x, tr.pos.z - this.pos.z)}` : ''}. Follow ${this.breed === 'basset' ? 'him' : 'her'}!`, 'good'); return; }
    // grouse to point
    if (B.point && dP < 60) {
      for (const b of A.birds) if (b.kind === 'grouse' && !b.dead && b.state !== 'fly' && b.pos.distanceTo(this.pos) < B.point) { this.task = { type: 'point', bird: b }; return; }
    }
    // bears close by: growl
    for (const a of A.list) if (!a.dead && a.S?.bear && a.pos.distanceTo(this.pos) < 45 && this.voiceT <= 0) { this.voice('growl'); this.voiceT = 25; this.task = { type: 'nose', at: a.pos.clone() }; this.timer = 4; this.say(`${this.name} is growling low at something to the ${dirName(a.pos.x - this.pos.x, a.pos.z - this.pos.z)}. Bear?`, 'bad'); return; }
    // the nose: scent of big game on the wind
    this.noseT -= dt;
    if (this.noseT <= 0 && !this.task) {
      this.noseT = rand(25, 45);
      let best = null, bd = B.nose; for (const a of A.list) { if (a.dead || a.wound || a.S?.bear) continue; const d = a.pos.distanceTo(this.pos); if (d < bd) { bd = d; best = a; } }
      if (best) { this.task = { type: 'nose', at: best.pos.clone() }; this.timer = 4; this.game.audio?.animal('whine', this.pos); this.say(`${this.name} stops, lifts ${this.breed === 'basset' ? 'his' : 'her'} nose and stares off to the ${dirName(best.pos.x - this.pos.x, best.pos.z - this.pos.z)}. Something's out there.`); }
    }
  }
}

export class Dogs {
  constructor(game) { this.game = game; this.list = []; this.active = null; }
  kennel() { return this.game.property?.kennel || this.game.homePos || null; }
  reset() { for (const d of this.list) d.remove(); this.list = []; this.active = null; }
  add(breed, name) {
    const d = new HuntingDog(this, { breed, name }); this.list.push(d);
    const p = this.game.player; d.placeNear(p.pos, p.yaw + Math.PI); this.setActive(d, true); return d;
  }
  setActive(d, silent) {
    const old = this.active; if (old && old !== d) { old.dropBird(); old.task = null; old.state = 'home'; const k = this.kennel(); if (k) old.placeNear(k, 0); }
    this.active = d; if (!d) return;
    d.state = 'heel'; d.task = null;
    if (d.pos.distanceTo(this.game.player.pos) > 30) d.placeNear(this.game.player.pos, this.game.player.yaw + Math.PI);
    if (!silent) this.game.ui.note(`${d.name} is coming hunting with you. Y = heel / stay, O = call.`, 'good');
  }
  command() {
    const d = this.active, g = this.game; if (!d) { g.ui.note(this.list.length ? 'No dog with you. Look at one at the kennel and press G to take it hunting.' : 'You don\'t have a hunting dog. Greg at Corlanes can find you one.', 'info'); return; }
    if (d.state === 'stay') { d.state = 'heel'; g.ui.note(`"${d.name}, here!" ${d.name} comes trotting back.`, 'info'); }
    else { d.state = 'stay'; d.task?.bird && d.dropBird(); d.task = null; g.ui.note(`"${d.name}, stay." ${d.name} sits and waits.`, 'info'); }
    g.audio?.click();
  }
  // O: whistle and call your dog. The dog with you drops what it's doing and comes running;
  // if your dog is home at the kennel, the first one comes running from home and joins you.
  call() {
    const g = this.game, p = g.player;
    if (!this.list.length) { g.ui.note('You don\'t have a hunting dog. Greg at Corlanes can find you one.', 'info'); return; }
    let d = this.active; const fromHome = !d; if (!d) d = this.list[0];
    g.audio?.animal('dogwhistle', p.pos, 1); g.ui.subtitle(`You: "${d.name}! Here, ${d.name}!"`, 2.5);
    g.player.noise = Math.max(g.player.noise || 0, 0.7);
    for (const a of g.animals?.list || []) if (!a.dead && a.pos.distanceTo(p.pos) < 120) a.alarm(p.pos, 0.6); // the game hears you too
    if (p.vehicle) {
      if (fromHome) this.setActive(d, true);
      g.ui.note(fromHome ? `${d.name} hears you from across the yard and comes running. ${p.vehicle.isHorse ? 'Trots along beside your horse.' : 'Jumps right up into the truck.'}` : `${d.name} is already riding along with you.`, 'info'); return;
    }
    if (fromHome) { this.active = d; }
    if (d.state === 'come') { g.ui.note(`${d.name} is on the way.`, 'info'); return; }
    if (d.task?.type === 'fetch' && d.task.bird?.carried) { g.ui.note(`${d.name} is already bringing your bird back.`, 'info'); return; } // keep the retrieve going
    d.dropBird(); d.task = null;
    const dist = Math.hypot(p.pos.x - d.pos.x, p.pos.z - d.pos.z);
    if (dist > 70 || !d.model.visible) { // too far to see: they come busting out of the bush ~55 m away, from the direction they were
      let ang = Math.atan2(d.pos.x - p.pos.x, d.pos.z - p.pos.z); if (fromHome && this.kennel()) { const k = this.kennel(); ang = Math.atan2(k.x - p.pos.x, k.z - p.pos.z); }
      let spot = null; for (let i = 0; i < 12 && !spot; i++) { const a = ang + (i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4 : 0); const x = p.pos.x + Math.sin(a) * 55, z = p.pos.z + Math.cos(a) * 55; if (g.terrain.waterDepth(x, z) < 0.4) spot = new THREE.Vector3(x, 0, z); }
      spot ||= p.pos.clone(); d.pos.set(spot.x, g.physics.groundHeight(spot.x, spot.z), spot.z); d.yaw = Math.atan2(p.pos.x - d.pos.x, p.pos.z - d.pos.z); d.model.visible = true;
    }
    d.state = 'come'; d.comeT = 0; d.lieAmt = 0; d.sitAmt = 0; d.voiceT = 0.6;
    g.ui.note(fromHome ? `${d.name} heard you all the way from the kennel and is coming to hunt with you!` : dist > 40 ? `You hear ${d.name} crashing through the brush toward you.` : `${d.name} spins around and comes running.`, 'info');
  }
  update(dt) { for (const d of this.list) d.update(dt); }
  get agents() { return this.list.filter((d) => d.model.visible).map((d) => d.pos); }
  serialize() { return { list: this.list.map((d) => d.serialize()), active: this.active?.uid ?? null }; }
  load(s) {
    this.reset(); for (const o of s.list || []) { if (!BREEDS[o.breed]) continue; const d = new HuntingDog(this, o); this.list.push(d); const k = this.kennel(); if (k) d.placeNear(k, 0); }
    const a = this.list.find((d) => d.uid === s.active); if (a) this.setActive(a, true);
  }
  // ---- Greg's dog panel
  openShop(back) {
    const g = this.game;
    const cards = Object.entries(BREEDS).map(([k, b]) => {
      const owned = this.list.filter((d) => d.breed === k).length;
      return `<div class="card" style="display:flex;flex-direction:column;gap:6px;padding:12px;border:1px solid var(--line);border-radius:8px;background:rgba(255,255,255,.04)">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><h3>${b.name}</h3><b style="color:var(--gold)">${fmtMoney(b.price)}</b></div>
        <div class="muted">${b.role}${owned ? ` · you have ${owned}` : ''}</div><p style="margin:0">${b.blurb}</p>
        <div style="display:flex;gap:6px;align-items:center;margin-top:auto"><input data-name="${k}" value="${esc(pick(b.names))}" maxlength="16" style="flex:1;font:600 14px Barlow,sans-serif;color:var(--ink);background:#1d231d;border:1px solid var(--line);border-radius:6px;padding:8px"><button class="primary" data-buy="${k}">Buy</button></div></div>`;
    }).join('');
    const mine = this.list.length ? `<p class="muted" style="margin-top:12px">Your dogs: ${this.list.map((d) => `${esc(d.name)} (${d.B.name}${d.active ? ', with you' : ', at the kennel'})`).join(', ')}</p>` : '';
    g.ui.panel(`<div class="pbox" style="width:min(980px,96vw)"><div class="phead"><h2>Hunting Dogs</h2><span class="muted">Greg knows every breeder from here to Grande Prairie · ${g.economy.label()}</span></div>
      <div class="pbody"><p style="margin-top:0">Pick a pup and give it a name. Your dog comes hunting with you, rides along in the truck, and waits at the kennel by your barn when it's not with you. Press <kbd>Y</kbd> to tell your dog to heel or stay, and <kbd>O</kbd> to whistle and call it back to you from anywhere.</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px">${cards}</div>${mine}</div>
      <div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-buy]').forEach((btn) => btn.onclick = () => {
        const k = btn.dataset.buy, b = BREEDS[k]; const name = (el.querySelector(`[data-name="${k}"]`).value || '').trim().slice(0, 16) || b.names[0];
        if (!g.economy.spend(b.price, b.name)) return;
        g.audio?.cash(); const d = this.add(k, name); g.ui.close(); back && back();
        g.ui.subtitle(`Greg: ${k === 'basset' ? `Here's ${esc(name)}. Don't let the ears fool ya, that nose is the real deal. He'll find anything you wound.` : k === 'lab' ? `This is ${esc(name)}. Best water dog I've seen in years. Drop a duck and she'll have it back before it stops kicking.` : `Meet ${esc(name)}. Takes her a minute to settle, but put her in the grouse cover and she'll lock up like a statue.`}`, 7);
        g.ui.note(`${d.name} the ${b.name} is yours! Press Y for heel / stay, O to call. Look at ${d.name} and press G for commands.`, 'good');
      });
      el.querySelectorAll('input[data-name]').forEach((i) => i.addEventListener('keydown', (e) => e.stopPropagation()));
    });
  }
  openMenu(d) {
    const g = this.game;
    const btns = d.active
      ? `<button data-c="heel">${d.state === 'stay' ? 'Heel (come with me)' : 'Heel ✓'}</button><button data-c="stay">${d.state === 'stay' ? 'Stay ✓' : 'Stay here'}</button><button data-c="home">Go home to the kennel</button>`
      : `<button class="primary" data-c="take">Take ${esc(d.name)} hunting</button>`;
    g.ui.panel(`<div class="pbox" style="width:min(520px,94vw)"><div class="phead"><h2>${esc(d.name)}</h2><span class="muted">${d.B.name} · ${d.B.role}</span></div>
      <div class="pbody"><p style="margin-top:0">${d.B.blurb}</p><div style="display:flex;flex-wrap:wrap;gap:8px">${btns}</div></div><div class="pfoot"><button data-close>Close</button></div></div>`, (el) => {
      el.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => {
        const c = b.dataset.c;
        if (c === 'take') this.setActive(d);
        if (c === 'heel') { d.state = 'heel'; g.ui.note(`${d.name} falls in beside you.`, 'info'); }
        if (c === 'stay') { d.state = 'stay'; d.dropBird(); d.task = null; g.ui.note(`${d.name} sits and waits.`, 'info'); }
        if (c === 'home') { this.active = null; d.dropBird(); d.task = null; d.state = 'home'; const k = this.kennel(); if (k) d.placeNear(k, 0); g.ui.note(`${d.name} heads home to the kennel.`, 'info'); }
        g.ui.close();
      });
    });
  }
}
