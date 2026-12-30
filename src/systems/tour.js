// Riley's Tours: Riley runs jeep tours from the back office at Corlanes. $350 buys a ride in his lifted Jeep to three
// Bigfoot hot spots (Blackwater boardwalk, the old logging camp, Bunker's Bog). Tracks, howls and knocks at the first two stops;
// at the last one Bigfoot shows himself at a safe distance. (The tour never gets you chased.)
import * as THREE from 'three';
import { buildHuman, animateHuman } from '../entities/npc.js';
import { cutout, photoHead } from '../entities/cutouts.js';
import { Tex } from '../core/textures.js';
import { rand, pick } from '../core/utils.js';
import { mergeRig } from '../core/rig.js';
import { mergeChildren } from '../world/batch.js';

const PRICE = 350;
export const RILEY_LOOK = { skin: 0xd0a07c, shirt: 0x202224, vest: 0x1a1a1a, pants: 0x3a3a32, boots: 0x2a1e14, cap: 0x2f5a3a, capLogo: 0xe8dcb8, beard: 0x6a5040, hair: 0x4a3a2a, tag: 'RILEY', wide: 1.08, belly: 1.12, glasses: true };

const STOPS = [
  { name: 'Blackwater boardwalk', at: [-1060, 628], look: [-880, 850],
    say: ['Riley: Welcome to the Blackwater, folks. Keep your arms inside the Jeep.', 'Riley: See those long prints in the mud? Eighteen inches. A bear\'s got claws and walks on four legs. These don\'t.', 'Riley: Locals say it comes down to the water at night to drink. Keep your voices down.', 'Riley: Hear that? That\'s not a wolf. I\'ve heard that one four times now.'], events: { 1: 'trail', 3: 'howl' } },
  { name: 'Old logging camp', at: [-975, -870], look: [-975, -960],
    say: ['Riley: Camp 4. Abandoned in the eighties. The crews said they heard something moving around the bunkhouses every night.', 'Riley: Rocks on the roofs. Trees snapped like toothpicks. Wasn\'t any wind.', 'Riley: Listen. Hear the knocking? They use trees to talk to each other. It\'s a real thing.', 'Riley: Okay, that one was close. Let\'s not stay too long.'], events: { 0: 'trail', 2: 'knock', 3: 'howl' } },
  { name: "Bunker's Bog", at: [-1052, -250], look: [-1250, -250],
    say: ['Riley: Last stop: Bunker\'s Bog. This is where I had my best sighting. Quiet now. Everybody watch the tree line.', 'Riley: Nobody say a word. If he shows up, don\'t make any sudden moves.', 'Riley: Camera\'s rolling. Batteries are good. Lens cap is... off. Okay.', 'Riley: There! At the edge of the trees. See him? That is a Sasquatch. I\'m getting this! I\'m GETTING this!', 'Riley: Eight feet if he\'s an inch. Just watching us. Best seat in the house, folks.'], events: { 3: 'bigfoot' } },
];

function buildJeep() {
  const g = new THREE.Group(), M = (c, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const body = M(0xc4c8cc, 0.3, 0.55), blk = M(0x151515, 0.7, 0.2), steel = M(0x77797c, 0.35, 0.8), rubber = M(0x111111, 0.95), seatM = M(0x2a2420, 0.9), glass = M(0xffe8b0, 0.2);
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const cyl = (rt, rb, h, m, x, y, z, rx = 0, rz = 0, seg = 14) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o; };
  // 38-inch tires and lift axles
  for (const x of [-0.95, 0.95]) for (const z of [-1.15, 1.2]) { cyl(0.56, 0.56, 0.42, rubber, x, 0.56, z, 0, Math.PI / 2, 20); cyl(0.3, 0.3, 0.44, steel, x, 0.56, z, 0, Math.PI / 2, 12); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; const lug = box(0.44, 0.06, 0.1, rubber, x, 0.56 + Math.sin(a) * 0.55, z + Math.cos(a) * 0.55); lug.rotation.x = a; } }
  box(1.7, 0.18, 0.2, blk, 0, 0.56, -1.15); box(1.7, 0.18, 0.2, blk, 0, 0.56, 1.2);
  for (const x of [-0.5, 0.5]) { cyl(0.07, 0.07, 0.7, blk, x, 0.8, 1.2, 0, 0, 8); cyl(0.07, 0.07, 0.7, blk, x, 0.8, -1.15, 0, 0, 8); } // lift springs and shocks
  box(1.5, 0.22, 3.5, blk, 0, 0.98, 0); // frame
  box(1.78, 0.1, 2.5, blk, 0, 1.12, -0.25); // tub floor
  // open tub: side panels, tailgate, rear bench
  for (const s of [-1, 1]) { box(0.08, 0.62, 2.5, body, s * 0.86, 1.46, -0.25); box(0.1, 0.1, 2.5, blk, s * 0.88, 1.8, -0.25); }
  box(1.78, 0.62, 0.08, body, 0, 1.46, -1.5); box(1.78, 0.12, 0.1, blk, 0, 1.82, -1.5);
  box(1.6, 0.5, 0.5, seatM, 0, 1.38, -1.0); box(1.6, 0.12, 0.45, seatM, 0, 1.78, -1.22);
  // hood, fenders, grille, headlights
  box(1.5, 0.45, 1.1, body, 0, 1.55, 1.45); box(1.0, 0.06, 0.55, blk, 0, 1.8, 1.4);
  for (const s of [-1, 1]) { const f = box(0.3, 0.1, 1.0, blk, s * 0.98, 1.2, 1.2); f.rotation.z = -s * 0.05; box(0.3, 0.1, 0.9, blk, s * 0.98, 1.2, -1.15); }
  box(1.46, 0.6, 0.08, body, 0, 1.45, 2.0); for (let k = -3; k <= 3; k++) box(0.1, 0.4, 0.1, k % 2 ? steel : blk, k * 0.18, 1.45, 2.06);
  for (const s of [-1, 1]) { cyl(0.14, 0.14, 0.14, steel, s * 0.62, 1.45, 2.05, Math.PI / 2, 0, 16); const lamp = cyl(0.11, 0.11, 0.04, glass, s * 0.62, 1.45, 2.14, Math.PI / 2, 0, 16); lamp.material = new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xfff0b0, emissiveIntensity: 0.0 }); (g.userData.lamps ||= []).push(lamp); }
  box(1.95, 0.24, 0.3, blk, 0, 0.9, 2.1); cyl(0.12, 0.12, 0.3, steel, 0, 0.92, 2.2, 0, Math.PI / 2, 12); // steel bumper with a winch
  box(1.95, 0.24, 0.28, blk, 0, 0.9, -1.78);
  // windshield frame, roll cage, light bar, spare tire
  box(1.78, 0.08, 0.08, blk, 0, 2.12, 0.78); for (const s of [-1, 1]) { const w = box(0.06, 0.62, 0.06, blk, s * 0.88, 2.1, 0.88); w.rotation.x = -0.25; }
  for (const s of [-1, 1]) { for (const z of [0.2, -1.3]) cyl(0.04, 0.04, 1.2, blk, s * 0.82, 2.35, z, 0, 0, 8); cyl(0.04, 0.04, 1.5, blk, s * 0.82, 2.95, -0.55, Math.PI / 2, 0, 8); }
  for (const z of [0.2, -1.3]) cyl(0.04, 0.04, 1.64, blk, 0, 2.95, z, 0, Math.PI / 2, 8);
  box(1.3, 0.09, 0.12, blk, 0, 3.15, 0.9); for (let k = -3; k <= 3; k++) { const l = box(0.13, 0.06, 0.04, new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0b0, emissiveIntensity: 0.0 }), k * 0.17, 3.15, 0.97); (g.userData.lamps ||= []).push(l); }
  cyl(0.5, 0.5, 0.34, rubber, 0, 1.8, -1.72, Math.PI / 2, 0, 20); cyl(0.26, 0.26, 0.36, steel, 0, 1.8, -1.72, Math.PI / 2, 0, 12);
  // door decals and a roof banner
  const decal = (txt, x, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.42), new THREE.MeshStandardMaterial({ map: Tex.sign(txt, { w: 512, h: 150, bg: '#f4ead0', fg: '#2f4a2a', border: '#2f4a2a', sub: 'BIGFOOT JEEP TOURS', subColor: '#8a3a2a' }), roughness: 0.7 })); m.position.set(x, 1.42, 0.2); m.rotation.y = ry; g.add(m); };
  decal("RILEY'S TOURS", 0.91, Math.PI / 2); decal("RILEY'S TOURS", -0.91, -Math.PI / 2);
  mergeChildren(g, g.userData.lamps); return mergeRig(g);
}

export class BigfootTour {
  constructor(game) {
    this.game = game; this.active = false; this.i = -1; this.timers = []; this.done = 0; this.floor = null;
    this.jeep = buildJeep(); game.scene.add(this.jeep);
    this.driver = photoHead(buildHuman(RILEY_LOOK), 'riley_head', 542 / 665, 0.5); this.driver.visible = false; game.scene.add(this.driver); this.dst = { sit: true, anim: 'drive' };
    this.spot = game.lights.jeep; this.spot.position.set(0, 2.5, 1.0); this.spot.target.position.set(0, 1.4, 45); // headlights that actually light the way
    // Riley's pictures: in the camp chair beside the parked Jeep, and behind the big camera while a tour is out
    this.chair = cutout('riley_chair', 443 / 787, 1.42); game.scene.add(this.chair);
    this.film = cutout('riley_camera', 774 / 874, 0.95); this.film.visible = false; game.scene.add(this.film);
    this.flash = game.lights.flash; this.flashT = 0; this.flashN = 0;
    this.heading = 0; this.parkJeep();
    game.interact.add(this.chair, { prompt: () => (this.active ? null : "Riley: ask about Riley's Tours [E]"), action: () => this.openMenu(), range: 4, size: 2 });
    game.interact.add(this.film, { prompt: () => (this.active ? 'Talk to Riley [E]' : null), action: () => this.driverMenu(), range: 4, size: 2 });
    game.interact.add(this.jeep, { prompt: () => (this.active ? null : 'The silver Jeep: Riley\'s Tours, ask Riley in the back of Corlanes'), action: () => game.ui.note('Riley runs the tours out of the back office at Corlanes.', 'info'), range: 3.5, size: 3 });
    game.interact.add(this.driver, { prompt: () => (this.active ? 'Talk to Riley [E]' : null), action: () => this.driverMenu(), range: 4, size: 3 });
  }
  get guide() { return this.game.tourGuide; }
  groundY(x, z) { return this.game.terrain.heightAt(x, z); }
  parkJeep() {
    const g = this.game, C = g.corlanes; if (!C) return; const w = C.w(24, 30);
    this.placeJeep(w.x, w.z, Math.PI * 0.85, 0.12);
    if (!this.col) { const phys = g.physics; this.col = phys.addBox({ x: w.x, z: w.z, hx: 1.1, hz: 2.1, rot: Math.PI * 0.85, y0: w.y - 1, y1: w.y + 3.2 }); }
    this.col.enabled = true; this.driver.visible = false; this.film.visible = false;
    const c = this.local(0.15, 3.3); this.chair.position.set(c.x, g.physics.groundHeight(c.x, c.z, w.y + 1), c.z); this.chair.rotation.y = this.heading; this.chair.visible = true;
  }
  placeJeep(x, z, ry, lift = 0) { this.jeep.position.set(x, this.groundY(x, z) + lift, z); this.jeep.rotation.y = ry; this.heading = ry; const s = Math.sin(ry), c = Math.cos(ry), p = this.jeep.position; this.spot.position.set(p.x + s, p.y + 2.5, p.z + c); this.spot.target.position.set(p.x + s * 45, p.y + 1.4, p.z + c * 45); }
  local(lx, lz) { const p = this.jeep.position, c = Math.cos(this.heading), s = Math.sin(this.heading); return { x: p.x + lx * c + lz * s, z: p.z - lx * s + lz * c }; }
  seatDriver() { const d = this.local(-0.45, 0.25), y = this.jeep.position.y + 1.12; this.driver.position.set(d.x, y, d.z); this.driver.rotation.y = this.heading; this.driver.visible = !this.film.material.visible; // Riley is up on the seat filming (the picture stands in for the driver)
    const f = this.local(-0.42, 0.55); this.film.position.set(f.x, this.jeep.position.y + 1.62, f.z); this.film.visible = true; this.chair.visible = false; }
  faceCamera(o) { const c = this.game.camera.position; o.rotation.y = Math.atan2(c.x - o.position.x, c.z - o.position.z); }
  lamps(on) { this.spot.intensity = on ? 1800 : 0; for (const l of this.jeep.userData.lamps || []) l.material.emissiveIntensity = on ? 2.2 : 0; }

  // ---------------------------------------------------------------- the booking desk (Riley in the office)
  openMenu() {
    const g = this.game; if (this.active) return;
    const who = 'Riley', sub = "Riley's Tours";
    const intro = this.done ? pick(['Back for another run? The woods change every night.', 'You again! Same tour, same Jeep, different luck.']) : 'Riley here, Riley\'s Tours. Twelve years, four sightings, one very patient Jeep. Want to see the real Fireweed Flats? Three stops, one night, and a real chance at a Bigfoot. $350.';
    g.ui.dialogue(who, sub, intro, [
      { label: `Book the tour ($${PRICE})`, fn: () => this.book() },
      { label: 'Tell me about the stops.', fn: () => g.ui.dialogue(who, sub, 'First the Blackwater boardwalk, where the prints are. Then the old logging camp, where the crews heard the knocking. Last stop is Bunker\'s Bog, where I\'ve had my best sighting. Tours run after dark, so I\'ll fast-forward you to dusk if it\'s still daytime.', [{ label: 'Sounds good.', fn: () => this.openMenu() }]) },
      { label: 'Have you actually seen it?', fn: () => g.ui.dialogue(who, sub, pick(['Four times. Never closer than eighty yards, and I\'m in no hurry to get closer. Nobody believes me until they see it themselves.', 'Saw one cross the highway at the elevator in 2011. Stood eight feet if he stood an inch. Took three strides to clear the ditch.', 'Folks laugh. Then they stand out there at midnight, and the laughing stops.']), [{ label: 'Wow.', fn: () => this.openMenu() }]) },
      { label: 'Not tonight.', fn: () => g.ui.subtitle(`Riley: ${pick(['Think it over. He\'s not going anywhere.', 'Bring a camera next time.', 'Door\'s always open, friend.'])}`, 4) },
    ]);
  }
  book() {
    const g = this.game; if (!g.economy.spend(PRICE, "Riley's Tours")) return; g.audio?.cash?.();
    this.begin();
  }

  // ---------------------------------------------------------------- the tour
  begin() {
    const g = this.game, ui = g.ui; this.active = true; this.i = -1; if (ui.isOpen()) ui.close(); ui.fade(1); this.guide && (this.guide.away = true);
    this.after(600, () => {
      const T = g.time, h = T.hour; if (h > T.sunrise - 0.3 && h < T.sunset + 0.4) T.total = Math.floor(T.total / 1440) * 1440 + (T.sunset + 0.6) * 60;
      this.col && (this.col.enabled = false); this.seatDriver(); this.lamps(true);
      ui.note('Riley: Hop in! Seats are first come, first served. Hold on to something.', 'info'); this.goTo(0, true);
    });
  }
  after(ms, fn) { this.timers.push(setTimeout(() => { if (this.active || fn.keep) fn(); }, ms)); }
  clear() { for (const t of this.timers) clearTimeout(t); this.timers = []; }
  landSpot(x, z) { // nearest dry ground to the intended stop
    const T = this.game.terrain;
    for (let r = 0; r < 60; r += 6) for (let a = 0; a < 12; a++) { const px = x + Math.cos(a * 0.52) * r, pz = z + Math.sin(a * 0.52) * r; if (T.waterDepth(px, pz) < 0.05 && !T.inSwamp(px, pz, 2)) return [px, pz]; }
    return [x, z];
  }
  goTo(i, first) {
    const g = this.game, ui = g.ui, p = g.player, S = STOPS[i]; this.i = i; this.clear(); this.stopT = 0;
    if (!first) { ui.fade(1); }
    this.after(first ? 100 : 700, () => {
      const [sx, sz] = this.landSpot(S.at[0], S.at[1]); const ry = Math.atan2(S.look[0] - sx, S.look[1] - sz);
      if (this.floor) { g.physics.removeFloor(this.floor); this.floor = null; }
      this.placeJeep(sx, sz, ry); this.seatDriver();
      const base = this.jeep.position.y; const c = this.local(0, -0.1);
      this.floor = g.physics.addFloor({ x: c.x, z: c.z, hx: 0.8, hz: 1.2, rot: ry, top: base + 1.17, tag: 'jeep' });
      g.bigfoot?.hide?.();
      p.vehicle && g.vehicles?.exit(true); p.stand = null;
      p.teleport(this.local(0.15, -0.75).x, this.local(0.15, -0.75).z, ry + Math.PI); p.pitch = -0.04; p.updateCamera?.(0);
      this.lamps(true);
      g.ui.note(`Stop ${i + 1} of ${STOPS.length}: ${S.name}`, 'good');
      this.after(700, () => ui.fade(0));
      S.say.forEach((line, k) => this.after(2500 + k * 6500, () => { ui.subtitle(line, 6); const ev = S.events[k]; if (ev) this.event(ev); }));
      this.after(2500 + S.say.length * 6500 + 1500, () => ui.note(i < STOPS.length - 1 ? 'Press E on Riley when you are ready for the next stop.' : 'Press E on Riley when you are ready to head back.', 'info'));
    });
  }
  event(ev) {
    const g = this.game, B = g.bigfoot, p = g.player; if (!B) return;
    if (ev === 'trail') B.layTrail?.() || this.ownTrail();
    else if (ev === 'howl') B.howl?.();
    else if (ev === 'knock') { const at = new THREE.Vector3(p.pos.x + rand(-80, 80), p.pos.y + 4, p.pos.z + rand(-80, 80)); g.audio?.animal('knock', at, 1); }
    else if (ev === 'bigfoot') this.sighting();
  }
  ownTrail() { // fallback if the normal trail-layer picks a spot that isn't wild enough
    const B = this.game.bigfoot, S = STOPS[this.i], f = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading)); const c = this.jeep.position;
    const yaw = this.heading + Math.PI / 2; for (let k = 0; k < 14; k++) { const t = (k - 7) * 0.95; B.addPrint(c.x + f.x * 14 + Math.sin(yaw) * t, c.z + f.z * 14 + Math.cos(yaw) * t, yaw, k % 2 ? 1 : -1); }
  }
  sighting() {
    const g = this.game, B = g.bigfoot, T = g.terrain, c = this.jeep.position; let spot = null;
    let best = 1e9; // the dry spot in front of the Jeep that sits closest to eye level, so you actually look at him instead of down a slope
    for (const d of [60, 70, 80, 92, 105]) for (const da of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2]) {
      const a = this.heading + da, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d; if (T.waterDepth(x, z) > 0.05) continue;
      const y = T.heightAt(x, z), score = Math.abs(y - (c.y + 1)) + Math.abs(da) * 4 + Math.abs(d - 80) * 0.05; if (score < best) { best = score; spot = new THREE.Vector3(x, y, z); }
    }
    if (!spot) return; B.appear(spot); B.state = 'watch'; B.timer = 40; B.tourSighting = true; B.mark?.(spot, 'sighting');
    g.audio?.animal('bigfoot', spot, 0.6); this.flashN = 5; this.flashT = 1.2; // the camera flash goes off again and again
  }
  driverMenu() {
    const g = this.game, who = 'Riley', sub = "Riley's Tours"; if (!this.active) return; const last = this.i >= STOPS.length - 1; const opts = [];
    if (!last) opts.push({ label: 'Take us to the next stop.', fn: () => this.goTo(this.i + 1) });
    opts.push({ label: 'Take me back to Corlanes.', fn: () => this.end() });
    opts.push({ label: 'Let us look around a bit longer.', fn: () => g.ui.subtitle('Riley: Take your time. Just stay close to the Jeep.', 4) });
    g.ui.dialogue(who, sub, last ? pick(['That\'s the tour, folks. Best sighting I\'ve had in years. Ready to head home?', 'Well, you saw him. Not many can say that. Should we head back?']) : pick(['Ready to move on? There\'s more to see.', 'Want to keep going, or stay a minute?']), opts);
  }
  end() {
    const g = this.game, ui = g.ui, p = g.player; this.clear(); ui.fade(1);
    setTimeout(() => {
      this.active = false; if (this.floor) { g.physics.removeFloor(this.floor); this.floor = null; }
      g.bigfoot?.hide?.(); this.parkJeep(); this.lamps(false); if (this.guide) this.guide.away = false; this.done++;
      p.teleport(g.storeSpot.x, g.storeSpot.z, Math.atan2(-(g.storeLook.x - g.storeSpot.x), -(g.storeLook.z - g.storeSpot.z))); p.pitch = 0; p.updateCamera?.(0);
      ui.note('Back at Corlanes. Thanks for riding with Riley\'s Tours!', 'good'); ui.subtitle('Riley: Tell your friends. Or don\'t. They won\'t believe you either.', 5);
      setTimeout(() => ui.fade(0), 150);
    }, 600);
  }
  update(dt) {
    if (!this.active) { if (this.chair.position.distanceToSquared(this.game.camera.position) < 3600) this.faceCamera(this.chair); this.flash.intensity = 0; return; }
    this.faceCamera(this.film); this.film.position.y = this.jeep.position.y + 1.62 + Math.sin(performance.now() * 0.0016) * 0.015;
    this.flash.intensity = Math.max(0, this.flash.intensity - dt * 900); this.flashT -= dt; if (this.flashN > 0 && this.flashT <= 0) { this.flashN--; this.flashT = rand(0.7, 1.8); this.flash.position.copy(this.film.position); this.flash.position.y += 0.8; this.flash.intensity = 160; this.game.audio?.click(); } this.dst.speed = 0; this.dst.anim = this.game.player.pos.distanceTo(this.driver.position) < 6 ? 'talk' : null; animateHuman(this.driver, this.dst, dt);
    this.driver.rotation.y = this.heading;
  }
  reset() { if (this.active) { this.clear(); this.active = false; if (this.floor) { this.game.physics.removeFloor(this.floor); this.floor = null; } if (this.guide) this.guide.away = false; } this.parkJeep(); this.lamps(false); }
}
