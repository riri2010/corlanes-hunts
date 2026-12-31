// Chapter 3, "The Midnight Run". A locked crate has to get from Edmonton to Corlanes before the sun comes up. The people it was taken from want it
// back, and something inside it is knocking.
//   part 0 the loading dock · 1 the streets of Edmonton · 2 the highway: a roadblock, and the crate wakes up · 3 hide behind your barn, lights off · 4 home
import * as THREE from 'three';
import { Chapter } from './chapter.js';
import { Vehicle } from '../entities/vehicles.js';
import { buildHuman, animateHuman } from '../entities/human.js';
import { worldTex } from '../core/textures.js';
import { CX } from '../world/regions.js';
import { clamp, damp, lerp, rand, pick, wrapAngle } from '../core/utils.js';

const V3 = THREE.Vector3, V = (x, z, y = 0) => new V3(x, y, z);
const DOCK = [CX + 730, 384], CITY = [[CX + 480, 384], [CX + 480, 0], [CX + 84, 0], [CX + 26, 0]], NIGHT = 360; // seconds from the first turn of the key to sunrise
const TURN = [-300, 278], CABIN = [-385, -330], HIDE = [-418, -368], BLOCK_X = 900, PULSE_X = 330;
export const GREG = { skin: 0xe2b394, shirt: 0xa3241f, shirt2: 0x1d1d1d, shirtTex: 'plaid', vest: 0x1f3a2a, tag: 'GREG', pants: 0x34445e, beard: 0x6a5a48, hair: 0x5a4a3a, cap: 0x2c4a33, capLogo: 0xe8dcb8, wide: 1.12, belly: 1.25, glasses: true, face: 2 };
const VINCE = { skin: 0xd8a888, hair: 0x2a2018, shirt: 0x2a2c30, pants: 0x3a3c40, vest: 0xd8782a, boots: 0x2a2018, cap: 0x1a1a1c, face: 6, eyes: 0x4a3a20, stubble: 0.9, belly: 1.3, scale: 1.02 };

export class Run extends Chapter {
  constructor(story) { super(story, 3, 'The Midnight Run'); this.pack = []; this.crumbs = []; }
  get locked() { return this.step === 'run' && !!this.truck; }

  get goal() {
    if (this.step !== 'run') return null; const S = this.S, p = this.g.player, T = this.truck; if (!T || this.ending) return { text: T ? 'What is in the crate?' : 'The Midnight Run' }; if (p.vehicle !== T && S.part) return { x: T.pos.x, z: T.pos.z, text: 'Get back in the truck!' };
    if (S.part === 0) return this.loaded ? { x: T.pos.x, z: T.pos.z, text: 'GET IN THE TRUCK!' } : { x: DOCK[0] - 9, z: DOCK[1] + 6, text: 'Talk to Vince at the loading dock' };
    if (S.part === 1) { const q = CITY[this.way]; return { x: q[0], z: q[1], text: this.way < 2 ? 'Get to the highway tunnel!' : 'Into the tunnel!' }; }
    if (S.part === 2) return T.pos.x > TURN[0] + 12 && !this.up ? (this.passed || this.pulsed ? { x: TURN[0], z: TURN[1], text: 'Lose them! Turn north at Loon Lake Road' } : { x: 40, z: 258, text: 'Drive west to Corlanes!' }) : { x: CABIN[0], z: CABIN[1], text: 'Get to your barn' };
    if (S.part === 3) return { x: HIDE[0], z: HIDE[1], text: this.hid ? 'Stay quiet...' : 'Park behind your barn. Lights off [H]' }; return { x: 40, z: 224, text: 'Drive home to Corlanes. Nice and easy' };
  }
  offer(end) {
    return { label: '⭐ STORY: You wanted to see me, Greg? (Start chapter 3)', fn: () => this.talk('Chapter 3: The Midnight Run', [
      ['Greg', 'Shut the door, Boss. Okay. So. A guy in Edmonton called me. He drives for people he won\'t talk about, and he has a crate he does not want to have any more. It came off a mountain. OUR mountain. He says it has been warm since the day you came out of that mine.', 'What is in it?'],
      ['Greg', 'He would not say. He said it knocks.', 'It KNOCKS?'],
      ['Greg', 'I want it here, where we can keep an eye on it, and I want it here before the sun comes up. My truck is already down there. There is firewood in the box. If anybody gets too close to you, throw some at them.', 'Why would anybody get close to me?'],
      ['Greg', 'Because the people he won\'t talk about want it back. Straps are old, too. So don\'t let anybody hit you, don\'t stop, and do NOT open it.', 'Let\'s go get a crate. (Start chapter 3)']], () => { end(); this.start(); }) };
  }
  start() { const g = this.g; g.stats.story = { ...(this.S || {}), ch: 3, step: 'run', part: 0, clock: NIGHT, done: Math.max(2, this.S?.done || 0) }; g.ui.fade(1); setTimeout(() => { if (this.step !== 'run') return g.ui.fade(0); this.story.enter(null); this.story.card('CHAPTER 3', 'The Midnight Run'); }, 700); }
  gregSays(end) { return { label: '⭐ STORY: About that crate...', fn: () => { end(); this.place(this.S.part); } }; }

  // ================================================================ the trucks and the crate
  build() { this.end(); if (this.step === 'run' && !this.truck) this.place(this.S.part || 0); }
  reset() { super.reset(); this.clear(); this.hud(); this.up = this.passed = this.pulsed = this.hid = this.failing = this.ending = false; }
  clear() { const g = this.g; if (this.truck && g.player.vehicle === this.truck) g.vehicles.exit(true); for (const c of this.pack) this.drop(c); this.pack = []; this.blocks?.forEach((v) => this.scrap(v)); this.blocks = null; if (this.truck) this.scrap(this.truck); this.truck = null; for (const e of this.motors || []) e.stop(); this.motors = null; if (this.things) { g.scene.remove(this.things); this.things = null; } g.lightAnchors = g.lightAnchors.filter((a) => a !== this.blue && a !== this.glare); }
  scrap(v) { v.remove(); const L = this.g.vehicles.list, i = L.indexOf(v); if (i >= 0) L.splice(i, 1); }
  drop(c) { this.g.scene.remove(c.glow); this.scrap(c.v); }
  car(kind, x, z, yaw) { const g = this.g, v = new Vehicle(g, kind, { pos: V(x, z, 400), yaw, fuel: 100 }); g.interact.remove(v.model); g.vehicles.list.push(v); return v; }
  haul(x, z, yaw) { // Greg's truck with the crate and the firewood in the box
    const g = this.g, M = this.mats(), v = (this.truck = this.car('greg_truck', x, z, yaw)); v.paintMat.color.setHex(0x1f4a34); g.interact.add(v.model, { prompt: () => (this.S?.part || this.loaded ? 'Greg\'s truck: drive [E]' : null), action: () => { if (this.S?.part || this.loaded) g.vehicles.enter(v); }, range: 3.6, size: 3.8 });
    const c = (this.crate = new THREE.Group()), put = (w, h, d, m, a, b, e, to = c) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(a, b, e); o.castShadow = true; to.add(o); return o; };
    put(1.16, 0.96, 1.16, M.glow, 0, 0.52, 0); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { put(0.05, 0.225, 1.26, M.wood, s * 0.62, 0.15 + i * 0.245, 0); put(1.26, 0.225, 0.05, M.wood, 0, 0.15 + i * 0.245, s * 0.62); } this.lid = new THREE.Group(); this.lid.position.set(-0.64, 1.05, 0); c.add(this.lid); for (let i = 0; i < 5; i++) put(0.25, 0.05, 1.32, M.wood, 0.13 + i * 0.257, 0, 0, this.lid);
    for (const a of [-1, 1]) for (const b of [-1, 1]) put(0.1, 1.1, 0.1, M.steel, a * 0.63, 0.55, b * 0.63); for (const e of [-0.32, 0.32]) { put(1.36, 0.02, 0.09, M.strap, 0, 1.085, e); for (const s of [-1, 1]) put(0.02, 1.08, 0.09, M.strap, s * 0.665, 0.55, e); } const mark = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.72), M.mark); mark.position.set(0, 0.56, -0.655); mark.rotation.y = Math.PI; c.add(mark);
    c.position.set(0, 1.0, -v.def.L / 2 + 0.95); v.model.add(c); this.wood = new THREE.Group(); for (let i = 0; i < 9; i++) { const o = new THREE.Mesh(M.logGeo, M.log); o.rotation.z = Math.PI / 2; o.position.set(0, 1.12 + Math.floor(i / 4) * 0.2, -v.def.L / 2 + 1.78 + (i % 4) * 0.2 + (i > 3 ? 0.09 : 0)); this.wood.add(o); } v.model.add(this.wood);
    this.blue = { name: 'story', pts: [new V3()], color: 0x3aa8ff, intensity: 3, dist: 9 }; this.glare = { name: 'story', pts: [V(0, 0, -500)], color: 0xfff2dc, intensity: 0, dist: 18 }; g.lightAnchors.push(this.blue, this.glare);
    const T = (this.things = new THREE.Group()); g.scene.add(T); this.rolls = Array.from({ length: 18 }, () => { const m = new THREE.Mesh(M.logGeo, M.log); m.visible = false; m.castShadow = true; T.add(m); return { m, t: 0, v: new V3() }; }); this.nl = 0; this.ring = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 18), new THREE.MeshBasicMaterial({ color: 0x4ab8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.ring.visible = false; T.add(this.ring); return v;
  }
  mats() {
    if (this.M) return this.M; const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o }), cv = document.createElement('canvas'); cv.width = 256; cv.height = 184; const q = cv.getContext('2d'); q.fillStyle = 'rgba(30,14,8,.88)'; q.textAlign = 'center'; q.font = '900 44px "Barlow Condensed",sans-serif'; q.fillText('DO NOT OPEN', 128, 56); q.font = '900 30px "Barlow Condensed",sans-serif'; q.fillText('DO NOT SHAKE', 128, 96); q.fillText('DO NOT ANSWER IT', 128, 132); q.font = '700 20px "Barlow Condensed",sans-serif'; q.fillText('LOT 77 · 1 OF 1', 128, 166); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const g2 = document.createElement('canvas'); g2.width = g2.height = 64; const h = g2.getContext('2d'), r = h.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.2, 'rgba(255,246,226,.75)'); r.addColorStop(0.5, 'rgba(255,238,205,.2)'); r.addColorStop(1, 'rgba(255,235,200,0)'); h.fillStyle = r; h.fillRect(0, 0, 64, 64);
    return (this.M = { wood: std(0xa8875c, { map: worldTex('wood') }), steel: std(0x4a4c50, { metalness: 0.5, roughness: 0.5 }), strap: std(0xd8701a), mark: std(0xffffff, { map: t, transparent: true }), glow: new THREE.MeshStandardMaterial({ color: 0x06202e, emissive: 0x3ab4ff, emissiveIntensity: 0.6 }), log: std(0x6a4a30, { map: worldTex('bark') }), logGeo: new THREE.CylinderGeometry(0.1, 0.1, 1.5, 9), spark: new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(g2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }) });
  }
  hunter(x, z, yaw, speed = 0) { // one black truck
    const g = this.g, M = this.mats(), v = this.car('truck_chase', x, z, yaw); v.unpark(); v.on = true; v.lights = true; v.speed = speed; const glow = new THREE.Group(); for (const s of [-1, 1]) { const o = new THREE.Sprite(M.spark); o.scale.setScalar(2.6); o.position.set(s * 0.74, 1.02, v.def.L / 2 + 0.12); glow.add(o); } g.scene.add(glow);
    const c = { v, glow, i: this.crumbs.length, hit: 0, stun: 0, out: 0, slot: this.pack.length, dead: false, side: rand(-1.4, 1.4), stuck: 0, steer: 0 }; this.pack.push(c); return c;
  }
  // logs roll out of the back
  toss() {
    const g = this.g, v = this.truck; if (!v || this.logs <= 0 || g.player.vehicle !== v) return; this.logs--; g.audio?.play?.('woodhit', { gain: 0.9 }) || g.audio?.crash(0.2, v.pos); this.burst({ dur: 0.2, f: 300, q: 1, gain: 0.35 }); if (!this.logs) this.note('That was the last of the firewood!', 'bad'); this.wood.children.forEach((o, i) => { o.visible = i < Math.ceil(this.logs * 1.5); });
    for (let k = -1; k <= 1; k++) { const L = this.rolls[this.nl = (this.nl + 1) % this.rolls.length], b = v.def.L / 2 + 0.6; L.m.visible = true; L.t = 7; L.m.position.set(v.pos.x - Math.sin(v.yaw) * b + Math.cos(v.yaw) * k * 1.3, v.pos.y + 1, v.pos.z - Math.cos(v.yaw) * b - Math.sin(v.yaw) * k * 1.3); L.v.set(Math.sin(v.yaw) * v.speed * 0.5, 1.5, Math.cos(v.yaw) * v.speed * 0.5); L.m.rotation.set(0, v.yaw + k * 0.3, Math.PI / 2, 'YXZ'); }
  }
  // ================================================================ putting everything where a part begins
  place(part) {
    const g = this.g, p = g.player, S = this.S; this.clear(); this.timers = []; this.end(); this.failing = this.ending = false; this.straps = 100; this.logs = 6; this.way = 0; this.crumbs = []; this.t = 0; this.next = 5; this.noise = 0; this.hid = false; this.hideT = 0; this.knock = 0; this.up = false; this.passed = false; this.pulsed = part > 2; this.loaded = part > 0; this.said = {}; S.part = part; S.clock = Math.max(S.clock || 0, [NIGHT, NIGHT - 10, 235, 170, 95][part]); if (p.vehicle) g.vehicles.exit(true); if (p.held) p.held = null; p.health = Math.max(p.health, 80); g.camMode ||= 0;
    if (part < 2) { g.regions.loadC(); this.setTo(DOCK[0], DOCK[1] - 5, Math.PI / 2, 'C'); } else this.setTo(1390, 256, Math.PI / 2, 'A'); g.weather.setType?.('partly', true); this.clock();
    if (part === 0) { this.haul(DOCK[0], DOCK[1] + 5, -Math.PI / 2); p.teleport(DOCK[0] - 6, DOCK[1] - 3, Math.PI); this.dock(); }
    if (part === 1) { this.haul(DOCK[0], DOCK[1] + 5, -Math.PI / 2); g.vehicles.enter(this.truck); this.pack2(); }
    if (part === 2) { const R = this.road('Highway 77', 1385); this.haul(R.x, R.z, R.yaw); g.vehicles.enter(this.truck); this.truck.speed = 16; this.highway(); }
    if (part === 3) { const R = this.road('Loon Lake Road', null, -205); this.haul(R.x, R.z, Math.PI); g.vehicles.enter(this.truck); this.truck.speed = 6; this.cabin(); }
    if (part === 4) { this.haul(HIDE[0], HIDE[1], 0.9); g.vehicles.enter(this.truck); this.quiet(); }
    if (part) this.truck.lights = true; g.ui.fade(0);
  }
  setTo(x, z, yaw, at) { const g = this.g; g.regions.setAt(at); g.player.teleport(x, z, yaw); g.regions.update(0.016); g.regions.cool = 3; }
  road(name, x, z) { const L = this.g.terrain.roads.find((r) => r.def.name === name).samples; let b = L[0]; for (const s of L) if (x !== null ? Math.abs(s.x - x) < Math.abs(b.x - x) : Math.abs(s.z - z) < Math.abs(b.z - z)) b = s; const w = b.dx > 0 ? -1 : 1; return { x: b.x, z: b.z, yaw: Math.atan2(b.dx * w, b.dz * w), dx: b.dx, dz: b.dz }; }
  clock() { const T = this.g.time, S = this.S, want = (T.sunrise - 0.35 - 3.1 * S.clock / NIGHT) * 60; let d = want - T.minuteOfDay; if (d < -720) d += 1440; T.total += d; }

  dock() { // Vince does not want to stand here one minute longer
    const g = this.g, G = this.begin(), m = (this.vince = { m: buildHuman(VINCE), st: { speed: 0 } }); m.m.position.set(DOCK[0] - 9, g.physics.groundHeight(DOCK[0] - 9, DOCK[1] + 5.6, 3), DOCK[1] + 5.6); m.m.rotation.y = Math.PI; G.add(m.m); const wall = new THREE.Group(); wall.position.set(DOCK[0] - 9, m.m.position.y, DOCK[1] + 5.6);
    this.sub('Edmonton. Three in the morning.', 5); this.spot(m.m.position, () => (this.loaded ? null : 'Talk to Vince [E]'), () => this.vinceTalk(), 3.2); this.after(3, () => this.knocks(3));
  }
  vinceTalk() {
    this.talk('The loading dock', [['Vince', 'You Greg\'s guy? Good. It\'s in the box, it\'s strapped, it\'s yours. I never saw it, I never saw you.', 'What is in there?'], ['Vince', 'Four guys carried it off that mountain. Know how many still work here? Me. Listen. If it knocks, you do NOT knock back. I knocked back once, for a joke. It has been doing MY knock ever since.', '*knock knock knock*'], ['Vince', '...Do you hear that? Not the crate. Engines. Oh, no. No no no. They followed me. GET IN THE TRUCK!', 'GO GO GO!']], () => {
      this.loaded = true; this.big('GET IN THE TRUCK!'); this.jolt(1); this.vince.run = true; this.g.audio?.horn?.(V(DOCK[0] + 70, DOCK[1], 1)); this.lateT = 9; });
  }
  pack2() { this.S.part = 1; this.end(); const z = DOCK[1]; for (let i = 0; i < 2; i++) this.hunter(DOCK[0] + 62 + i * 13, z - 3 + i * 5, -Math.PI / 2, 13); this.next = 7; this.big('DRIVE!'); this.after(2.5, () => { this.big(''); this.note('Don\'t let them hit you. Press X to throw firewood at them!', 'good'); }); this.sub('Vince: "West to the highway tunnel! DON\'T STOP!"', 4); }
  highway() {
    this.S.part = 2; for (const c of this.pack) this.drop(c); this.pack = []; this.crumbs = []; this.straps = Math.min(100, this.straps + 25); this.logs = Math.max(this.logs, 5); this.next = 8; this.story.keep(); this.sub('Greg, on the radio: "I can see your lights from the roof, Boss! ...Why can I see so many lights?"', 5);
    const R = this.road('Highway 77', BLOCK_X); this.blocks = [-3.4, 3.4].map((k, i) => { const v = this.car('truck_chase', R.x - R.dz * k + (i ? 1.5 : -1.5), R.z + R.dx * k, R.yaw + Math.PI / 2 + (i ? 0.25 : Math.PI - 0.2)); v.lights = true; v.syncModel(0); return v; });
    this.after(2.5, () => { const s = this.road('Highway 77', Math.min(1440, this.truck.pos.x + 75)); for (let i = 0; i < 3; i++) this.hunter(s.x + i * 11, s.z + (i % 2 ? 2.4 : -2.4), s.yaw, this.truck.speed + 4); });
  }
  cabin() { this.S.part = 3; this.story.keep(); this.t = 0; this.sub('Greg, on the radio: "Go round the BACK of your barn and turn your lights off! They can\'t find what they can\'t see!"', 6); this.up = true; }
  quiet() { this.S.part = 4; this.hid = false; this.big(''); for (const c of this.pack) this.drop(c); this.pack = []; this.story.keep(); this.sub('They are gone. Greg, on the radio: "Okay. Okay. Bring it home, Boss. Nice and easy."', 6); this.after(16, () => this.knocks(3)); this.after(20, () => this.sub('It is knocking the same tune you honk your horn with.', 5)); this.after(30, () => { this.knocks(2); this.sub('You did not knock back. ...You did not knock back, right?', 5); }); }

  // ================================================================ every frame
  hud() { if (!this.box) { this.box = document.createElement('div'); this.box.id = 'runHud'; document.body.append(this.box); } const on = this.step === 'run' && this.truck && this.S.part > 0 && !this.ending; this.box.classList.toggle('on', !!on); if (!on) { this.boxT = ''; return; } const s = Math.max(0, Math.ceil(this.S.clock)), k = Math.ceil(this.straps), h = `<span class="${s < 45 ? 'hot' : ''}">🌅 SUNRISE ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</span>${this.S.part < 4 ? `<span>📦 STRAPS <b><i style="width:${k}%;background:${k < 35 ? '#e8432e' : '#ffb52e'}"></i></b></span>` : ''}${this.S.part < 3 ? `<span>🪵 × ${this.logs} <small>[X]</small></span>` : ''}`; if (h !== this.boxT) this.box.innerHTML = this.boxT = h; }
  knocks(n = 3) { for (let i = 0; i < n; i++) setTimeout(() => { if (this.step !== 'run' || !this.truck) return; this.shake = 1; this.snd('knock', this.truck.pos, 1.5); }, i * 330); this.knockG = 1; }
  fail(text) { const g = this.g; if (this.failing) return; this.failing = true; this.big(''); this.sub(text, 4); g.audio?.crash(0.8); g.ui.fade(1); setTimeout(() => { this.failing = false; if (this.step === 'run') this.place(this.S.part); else g.ui.fade(0); }, 2300); }
  update(dt, live) {
    if (this.step !== 'run' || !this.truck) return; const g = this.g, p = g.player, v = this.truck, S = this.S, on = p.vehicle === v; if (this.vince && this.group) { const m = this.vince; if (m.run) { m.m.rotation.y += wrapAngle(Math.PI / 2 - m.m.rotation.y) * Math.min(1, dt * 6); m.m.position.x += 5 * dt; m.st.speed = 5; m.st.anim = null; } else m.st.anim = 'talk'; animateHuman(m.m, m.st, dt); }
    this.glowing(dt); this.hud(); if (!live || this.failing || this.ending || g.regions.busy) return; this.t += dt; v.fuel = Math.max(v.fuel, 40); v.cond = Math.max(v.cond, 70);
    if (S.part > 0) { S.clock -= dt * (this.hid ? 0.3 : 1); this.clock(); if (S.clock <= 0) { S.clock = 0; return this.fail('The sun comes up. Everybody on the highway can see you, and what you are carrying.'); } }
    if (S.part === 0) { if (this.loaded) { if (on) { this.pack2(); } else if ((this.lateT -= dt) < 0) { this.lateT = 1e9; this.fail('The black trucks got there first.'); } } return; }
    if (on && g.input.hit('KeyX')) this.toss(); if (on) { const L = this.crumbs[this.crumbs.length - 1]; if (!L || Math.hypot(L.x - v.pos.x, L.z - v.pos.z) > 4) { this.crumbs.push({ x: v.pos.x, z: v.pos.z }); if (this.crumbs.length > 500) { this.crumbs.splice(0, 100); for (const c of this.pack) c.i = Math.max(0, c.i - 100); } } }
    this.rolling(dt); if (S.part < 3) { this.chasing(dt, on); if (this.straps <= 0) return this.fail('The straps snap. The crate slides out of the back, and the trucks stop following you. They got what they came for.'); }
    if (S.part === 1) { const q = CITY[this.way]; if (this.way < CITY.length - 1 && Math.hypot(q[0] - v.pos.x, q[1] - v.pos.z) < 26) { this.way++; if (this.way === 1) this.sub('Turn right! North to the big avenue!', 3); if (this.way === 2) { this.sub('There is the tunnel! Straight ahead!', 3); if (this.pack.length < 3) this.hunter(CX + 480, -70, 0, 12).i = this.crumbs.length - 1; } } if (g.regions.at === 'A') this.highway(); }
    else if (S.part === 2) this.onHighway(v); else if (S.part === 3) this.hiding(dt, v, on); else if (S.part === 4) { if (Math.hypot(v.pos.x - 40, v.pos.z - 222) < 30 && Math.abs(v.speed) < 14) this.arrive(); }
  }
  once(k, f) { if (!this.said[k]) { this.said[k] = 1; f(); } }
  onHighway(v) {
    const x = v.pos.x; if (x < BLOCK_X + 190) this.once('block', () => { this.sub('Greg: "ROADBLOCK! Take the DITCH, Boss! GO AROUND!"', 4); this.big('ROADBLOCK! GO AROUND!'); this.after(3, () => this.big('')); });
    if (!this.pulsed && (x < PULSE_X || (this.straps < 22 && x < BLOCK_X - 60))) this.pulse(); if (x < 120) this.once('pass', () => { this.passed = true; this.sub('Greg: "Do NOT stop here! There are more of them behind you! Loon Lake Road, up to your barn, and hide!"', 6); const s = this.road('Highway 77', x + 190); for (let i = 0; i < 2; i++) { const c = this.hunter(s.x + i * 14, s.z + (i ? 2 : -2), s.yaw, 24); c.i = Math.max(0, this.crumbs.length - 40); c.far = true; } });
    if (v.pos.z < 180 && x < -240) this.up = true; if (Math.hypot(x - CABIN[0], v.pos.z - CABIN[1]) < 105) this.cabin();
  }
  pulse() { // the crate has had enough
    const g = this.g, v = this.truck; this.pulsed = true; this.big(''); this.ring.visible = true; this.ring.position.copy(v.pos); this.ringT = 0.001; this.jolt(4); this.knockG = 4; g.audio?.play?.('thunder', { gain: 1.2, rate: 0.6 }); this.tone({ f0: 60, f1: 900, dur: 1.2, type: 'sawtooth', gain: 0.12, filter: ['lowpass', 1600, 2] }); this.tone({ t: 1.1, f0: 1200, f1: 40, dur: 1.6, type: 'sine', gain: 0.22 });
    for (const c of this.pack) { c.dead = true; c.v.on = false; c.v.lights = false; c.glow.visible = false; } v.lights = false; v.on = false; this.after(1.4, () => { v.on = true; v.lights = true; g.audio?.startEngine?.(v.def.engine); }); this.after(0.8, () => this.sub('Blue light comes out of the crate, and every engine on the highway dies.', 5)); this.after(6, () => this.sub('Greg: "Boss... what did you just DO?"', 4));
  }
  // ---------------------------------------------------------------- them
  chasing(dt, on) {
    const g = this.g, v = this.truck, P = this.pack; this.next -= dt; const stopped = !on || Math.abs(v.speed) < 2; if (this.next <= 0 && !this.att) { const ok = P.filter((c) => !c.dead && !c.stun && !c.far && c.gap < 60); if (ok.length) { this.att = ok.sort((a, b) => a.gap - b.gap)[0]; this.attT = 7; } else this.next = 1; } if (this.att && ((this.attT -= dt) < 0 || this.att.stun || this.att.dead)) { this.att = null; this.next = rand(2.5, 5); }
    let close = 1e9, near = null; P.forEach((c, k) => { this.steer(c, k, dt, v); if (!c.dead && c.gap < close) { close = c.gap; near = c; } });
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i].v.pos, b = P[j].v.pos, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1; if (d < 4.6) { const q = (4.6 - d) / 2 / d; a.x -= dx * q; a.z -= dz * q; b.x += dx * q; b.z += dz * q; } }
    if (stopped && close < 9 && this.t > 4) { this.stop = (this.stop || 0) + dt; if (this.stop > 1 && this.stop - dt <= 1) this.big('KEEP MOVING!'); if (this.stop > 4) { this.stop = 0; this.fail('They box you in. A man in a black coat lifts the crate out of your truck like it weighs nothing.'); } } else if (this.stop) { this.stop = 0; this.big(''); }
    if (near) { const q = near.v; this.glare.pts[0].set(q.pos.x + Math.sin(q.yaw) * 4.5, q.pos.y + 1.5, q.pos.z + Math.cos(q.yaw) * 4.5); this.glare.intensity = close < 45 ? 16 : 0; } else this.glare.intensity = 0; this.noiseOf(near, close);
  }
  steer(c, k, dt, v) {
    const g = this.g, q = c.v, d = q.def; c.gap = Math.hypot(v.pos.x - q.pos.x, v.pos.z - q.pos.z); c.hit -= dt; let want = 0, tx = v.pos.x, tz = v.pos.z; const C = this.crumbs, mine = this.att === c;
    if (c.dead) want = 0; else if (c.stun > 0) { c.stun -= dt; want = 0; q.yaw += c.spin * dt; c.spin = damp(c.spin, 0, 1.2, dt); if (c.stun <= 0) { c.i = Math.max(0, C.length - 22); } }
    else {
      const ahead = Math.sin(q.yaw) * (v.pos.x - q.pos.x) + Math.cos(q.yaw) * (v.pos.z - q.pos.z); while (c.i < C.length - 1 && Math.hypot(C[c.i].x - q.pos.x, C[c.i].z - q.pos.z) < 9) c.i++; const n = C[Math.min(c.i + 1, C.length - 1)], rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
      if (n && c.gap > 15) { const off = c.side; tx = n.x + rx * off; tz = n.z + rz * off; } else if (!mine) { const off = (k % 2 ? 1 : -1) * 2.6; tx = v.pos.x + rx * off - Math.sin(v.yaw) * 7; tz = v.pos.z + rz * off - Math.cos(v.yaw) * 7; } else if (this.attT < 3.5) { tx += rx * c.side * 1.6; tz += rz * c.side * 1.6; }
      const keep = c.far ? 85 : mine ? -3 : 12 + k * 8; want = clamp(v.speed + (c.gap - keep) * (mine ? 0.8 : 0.5), 5, d.top); if (ahead < -4) want = Math.min(want, Math.max(3, v.speed - 7)); if (c.gap > 170) { c.i = Math.max(0, C.length - 26); const m = C[c.i]; if (m) { q.pos.set(m.x, q.pos.y, m.z); const e = C[Math.min(c.i + 1, C.length - 1)]; if (e !== m) q.yaw = Math.atan2(e.x - m.x, e.z - m.z); q.speed = v.speed; } }
    }
    if (!c.dead && c.stun <= 0) { const ang = wrapAngle(Math.atan2(tx - q.pos.x, tz - q.pos.z) - q.yaw); c.steer = damp(c.steer, clamp(ang * 1.8, -1, 1), 7, dt); const rate = Math.min(1.7, 13 / Math.max(6, Math.abs(q.speed))) * clamp(q.speed / 5, 0, 1); q.yaw += c.steer * rate * dt * 1.25; q.steerA = c.steer * 0.35; if (Math.abs(ang) > 1.2) want = Math.min(want, 9); }
    q.speed = c.stun > 0 || c.dead ? damp(q.speed, 0, c.dead ? 0.6 : 0.9, dt) : q.speed + clamp(want - q.speed, -16 * dt, 13 * dt); q.pos.x += Math.sin(q.yaw) * q.speed * dt; q.pos.z += Math.cos(q.yaw) * q.speed * dt;
    const before = q.pos.x + q.pos.z * 3, body = this.probe || (this.probe = new V3()); body.set(q.pos.x + Math.sin(q.yaw) * 1.6, q.pos.y, q.pos.z + Math.cos(q.yaw) * 1.6); const bx = body.x, bz = body.z; if (g.physics.resolve(body, 1.05, 1.6, { ignore: v.col })) { q.pos.x += body.x - bx; q.pos.z += body.z - bz; const sq = Math.abs(Math.sin(q.yaw) * (body.x - bx) + Math.cos(q.yaw) * (body.z - bz)); if (sq > 0.05 && q.speed > 11 && c.stun <= 0 && !c.dead) { this.wreck(c); } else q.speed *= 1 - Math.min(0.8, sq * 3) * Math.min(1, dt * 20); }
    c.stuck = q.speed < 2 && want > 6 && !c.dead ? c.stuck + dt : 0; if (c.stuck > 2.5) { c.stuck = 0; c.i = Math.max(0, C.length - 24); const m = C[c.i]; if (m) q.pos.set(m.x, q.pos.y, m.z); }
    q.pos.y = damp(q.pos.y, g.physics.groundHeight(q.pos.x, q.pos.z, q.pos.y + 2.5), 14, dt); q.roll = damp(q.roll, -c.steer * q.speed * 0.002, 6, dt); q.syncModel(dt); c.glow.position.copy(q.pos); c.glow.rotation.y = q.yaw; if (!c.dead) this.touch(c, v, dt);
  }
  touch(c, v, dt) { // metal on metal
    const q = c.v, dx = q.pos.x - v.pos.x, dz = q.pos.z - v.pos.z, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), lx = dx * fz - dz * fx, lz = dx * fx + dz * fz, W = 2.12, L = 6.1; if (Math.abs(lx) > W || Math.abs(lz) > L) return; const px = W - Math.abs(lx), pz = L - Math.abs(lz), g = this.g, rel = q.speed - v.speed;
    if (pz < px * 1.6) { const s = Math.sign(lz); q.pos.x += fx * s * pz; q.pos.z += fz * s * pz; if (c.hit <= 0 && s < 0 && rel > 1) { c.hit = 1.4; v.speed += Math.min(6, rel * 0.7); v.yaw += rand(-0.09, 0.09); v.dv = null; q.speed = v.speed - 5; this.hurt(clamp(5 + rel * 0.5, 6, 12)); if (this.att === c) { this.att = null; this.next = rand(3, 5.5); } } else if (s > 0) v.speed = Math.min(v.speed, q.speed + 1); else q.speed = Math.min(q.speed, v.speed); return; }
    const s = Math.sign(lx) || 1; q.pos.x += fz * s * px * 0.7; q.pos.z -= fx * s * px * 0.7; v.pos.x -= fz * s * px * 0.3; v.pos.z += fx * s * px * 0.3; if (c.hit > 0) return; c.hit = 1.3;
    if (v.steerA * s > 0.008 && v.speed > 8) { this.wreck(c, pick(['SLAM! Off the road he goes!', 'You put him in the ditch!', 'GET OFF MY ROAD!'])); q.yaw += s * 0.5; } else { v.yaw -= s * 0.07; this.hurt(5); }
  }
  hurt(n) { const g = this.g; this.straps = Math.max(0, this.straps - n); this.jolt(2.6); this.shake = 1; g.audio?.crash(0.7, this.truck.pos); if (this.straps < 35) this.once('low', () => this.sub('The straps are coming loose!', 3)); else if (Math.random() < 0.35) this.knocks(2); }
  wreck(c, text) { c.stun = rand(4, 6); c.spin = (Math.random() < 0.5 ? -1 : 1) * rand(2.5, 4); if (this.att === c) this.att = null; this.next = Math.max(this.next, 2.5); this.g.audio?.crash(1, c.v.pos); if (text) this.note(text, 'good'); this.downs = (this.downs || 0) + 1; }
  rolling(dt) { for (const L of this.rolls) { if (L.t <= 0) continue; L.t -= dt; if (L.t <= 0) { L.m.visible = false; continue; } const m = L.m.position; L.v.y -= 16 * dt; m.addScaledVector(L.v, dt); const y = this.g.physics.groundHeight(m.x, m.z, m.y + 1.5) + 0.1; if (m.y < y) { m.y = y; L.v.y = Math.abs(L.v.y) > 2 ? -L.v.y * 0.35 : 0; L.v.x *= 1 - 1.6 * dt; L.v.z *= 1 - 1.6 * dt; } L.m.rotation.x += dt * 9; for (const c of this.pack) if (c.stun <= 0 && !c.dead && Math.hypot(c.v.pos.x + Math.sin(c.v.yaw) * 2 - m.x, c.v.pos.z + Math.cos(c.v.yaw) * 2 - m.z) < 2.3) { L.v.y = 5; this.wreck(c, pick(['TIMBER!', 'Right through the grille!', 'He did not see that log coming!'])); } } }
  noiseOf(near, d) { const A = this.g.audio; if (!A?.ready) return; if (!this.motors) this.motors = ['diesel'].map((k) => { const e = A.makeEngine(k); if (!e) return null; try { const n = A.ctx.createGain(); n.gain.value = 0; e.out.disconnect(); e.out.connect(n); n.connect(A.sfx); e.vol = n; } catch (x) { e.stop(); return null; } return e; }).filter(Boolean); const e = this.motors[0]; if (!e) return; e.vol.gain.value = near ? clamp(1 - d / 60, 0, 1) ** 1.5 * 0.9 : 0; e.set(near ? clamp(Math.abs(near.v.speed) / 34, 0.2, 1) : 0, 1, !!near); }
  // ---------------------------------------------------------------- behind the barn with the lights off
  hiding(dt, v, on) {
    const g = this.g, inp = g.input, d = Math.hypot(v.pos.x - HIDE[0], v.pos.z - HIDE[1]), P = this.pack; if (!this.hid) {
      if (d < 14 && Math.abs(v.speed) < 1.5) { this.big(v.lights ? 'LIGHTS OFF!  <b>H</b>' : ''); if (!v.lights) { this.hid = true; this.hideT = 0; this.kn = 7; this.noise = 0; this.sub('You kill the lights. It is very dark, and very quiet.', 4); for (const c of P) this.drop(c); this.pack = []; const R = this.road('Loon Lake Road', null, -150); for (let i = 0; i < 2; i++) { const c = this.hunter(R.x + i * 3, R.z + 16 * i, Math.PI, 8); c.a = i * 2.6; } } } else this.big('');
      if (this.t > 48) this.fail('Their lights come up the road, and you are sitting right in the middle of them.'); this.glare.intensity = 0; this.noiseOf(null, 99); return;
    }
    this.hideT += dt; const T = this.hideT; let close = 1e9, near = null; P.forEach((c, i) => { // they drive in, go slowly around the yard, stop, look, and leave
      const q = c.v, a = -0.6 + i * 1.5 + Math.max(0, T - 9) * 0.085 * (i ? -1 : 1), r = 47 + i * 9; let tx = CABIN[0] + Math.cos(a) * r, tz = CABIN[1] + Math.sin(a) * r, sp = 6; if (T < 9) { tx = CABIN[0] + 38 + i * 10; tz = CABIN[1] + 34; sp = 15; } if (T > 17 && T < 21) sp = 0; if (T > 29) { tx = -305; tz = -60; sp = 15; } const ang = wrapAngle(Math.atan2(tx - q.pos.x, tz - q.pos.z) - q.yaw); q.yaw += clamp(ang * 1.6, -1.1, 1.1) * clamp(q.speed / 4, 0, 1) * dt; q.speed = damp(q.speed, sp, 1.6, dt); q.pos.x += Math.sin(q.yaw) * q.speed * dt; q.pos.z += Math.cos(q.yaw) * q.speed * dt; const m = this.probe ||= new V3(); m.copy(q.pos); if (g.physics.resolve(m, 1.2, 1.6, {})) { q.pos.x = m.x; q.pos.z = m.z; } q.pos.y = damp(q.pos.y, g.physics.groundHeight(q.pos.x, q.pos.z, q.pos.y + 2.5), 12, dt); q.syncModel(dt); c.glow.position.copy(q.pos); c.glow.rotation.y = q.yaw; const e = q.pos.distanceTo(v.pos); if (e < close) { close = e; near = c; } });
    this.noiseOf(near, close); if (near) { const q = near.v; this.glare.pts[0].set(q.pos.x + Math.sin(q.yaw) * 7, q.pos.y + 1.6, q.pos.z + Math.cos(q.yaw) * 7); this.glare.intensity = 22; }
    if (T > 10) this.once('m1', () => this.sub('A man\'s voice: "It was right here. Spread out."', 4)); if (T > 18) this.once('m2', () => this.sub('A flat voice, right by the barn: "I can feel it. It is close."', 4)); if (T > 28) this.once('m3', () => this.sub('"...Nothing. It must have gone home."', 4));
    if (T < 28) { this.kn -= dt; if (this.kn <= 0 && this.knock <= 0) { this.knock = 2.6; this.kn = rand(3.5, 5.5); this.knocks(6); } if (this.knock > 0) { this.knock -= dt; const hush = inp.down('Space'); this.big(hush ? 'Shhh...' : 'IT IS KNOCKING!  HOLD  <b>SPACE</b>'); if (!hush) this.noise += dt; else this.noise = Math.max(0, this.noise - dt * 0.25); if (this.knock <= 0) this.big(''); } }
    if (v.lights || this.noise > 1.9 || !on && this.noise > 0.5 || d > 19) { this.hid = false; return this.fail(v.lights ? 'Your lights come on. So do theirs.' : d > 19 ? 'They see you move.' : 'It knocks, and knocks, and they hear it.'); } if (T > 36) this.quiet();
  }
  glowing(dt) { // the crate has a light in it, and it is alive
    const v = this.truck, c = this.crate; this.knockG = damp(this.knockG || 0, 0, 1.4, dt); this.shake = damp(this.shake || 0, 0, 5, dt); const breathe = 0.5 + 0.5 * Math.sin(performance.now() * 0.0021), e = (this.ending ? 5 : 0.35 + breathe * 0.7) + this.knockG * 3; this.M.glow.emissiveIntensity = e; this.blue.intensity = 2 + e * 3; this.blue.pts[0].set(v.pos.x - Math.sin(v.yaw) * 2.2, v.pos.y + 2.7, v.pos.z - Math.cos(v.yaw) * 2.2); const loose = (100 - this.straps) / 100, a = performance.now() * 0.001; c.rotation.set(Math.sin(a * 9) * loose * 0.03 + rand(-1, 1) * this.shake * 0.05, loose * 0.16 * Math.sin(a * 2.2), Math.sin(a * 7) * loose * 0.05 + rand(-1, 1) * this.shake * 0.05);
    if (this.ringT) { this.ringT += dt; const k = this.ringT / 1.3; this.ring.scale.setScalar(2 + k * 110); this.ring.material.opacity = 0.5 * Math.max(0, 1 - k); if (k > 1) { this.ringT = 0; this.ring.visible = false; } }
    if (this.beam) { this.beam.material.opacity = 0.13 + 0.05 * Math.sin(a * 13); this.lid.rotation.z = damp(this.lid.rotation.z, 1.9, 3, dt); if (this.gr) { animateHuman(this.gr.m, this.gr.st, dt); } }
  }
  // ================================================================ home
  arrive() {
    const g = this.g, p = g.player, v = this.truck; this.ending = true; this.big(''); this.hud(); g.ui.fade(1); setTimeout(() => {
      if (this.step !== 'run') return g.ui.fade(0); g.vehicles.exit(true); const a = g.storeSpot, b = g.storeLook; v.place(V(a.x + 1, a.z + 4, a.y + 3), Math.PI / 2 * 0.9); const s = Math.sin(v.yaw), c = Math.cos(v.yaw), at = V(v.pos.x - s * 6.8 + c * 1.4, v.pos.z - c * 6.8 - s * 1.4); p.teleport(at.x, at.z, Math.atan2(at.x - v.pos.x, at.z - v.pos.z)); p.pitch = 0.02; p.updateCamera(0);
      const G = this.begin(), m = buildHuman(GREG), gx = v.pos.x - s * 3.9 - c * 2.1, gz = v.pos.z - c * 3.9 + s * 2.1; m.position.set(gx, g.physics.groundHeight(gx, gz, a.y + 2), gz); m.rotation.y = Math.atan2(at.x - gx, at.z - gz); G.add(m); this.gr = { m, st: { speed: 0, anim: 'talk' } }; this.straps = 100; g.ui.fade(0);
      this.talk('The Corlanes parking lot', [['Greg', 'You did it. Ten minutes to sunrise. You actually did it. Is that... is it warm? Why is it WARM?', 'It knocked the whole way here.'], ['Greg', 'I know I said do not open it. But Boss, I have to know. Hold my coffee.', 'Greg. Do not.']], () => {
        this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.3, 90, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x5ac0ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.beam.rotation.x = Math.PI; this.beam.position.set(v.pos.x - s * 2.2, v.pos.y + 46, v.pos.z - c * 2.2); for (const k of [2, 3.4, 5.6]) { const o = new THREE.Mesh(this.beam.geometry, this.beam.material); o.scale.set(k, 1, k); this.beam.add(o); } G.add(this.beam); this.jolt(5); this.knockG = 6; g.audio?.play?.('thunder', { gain: 1.4, rate: 0.55 }); this.tone({ f0: 90, f1: 660, dur: 2.4, type: 'sine', gain: 0.2 }); this.gr.st.anim = 'reach'; p.pitch = 0.35;
        setTimeout(() => { if (this.step !== 'run') return; this.talk('The Corlanes parking lot', [['Greg', 'It is not a thing. It is a LIGHT. It is a... Boss, it is a beacon. It is calling somebody.', 'Calling who?'], ['Greg', 'Look south. Over the dunes. Do you see that? Those are not stars. Stars do not turn around.', 'Greg... shut the lid.'], ['Greg', 'It won\'t SHUT! ...Okay. Okay. One thing at a time. You earned this. And those fellows left one of their trucks in the ditch with the keys in it. I say it is yours.', 'Finders keepers.']], () => this.finish()); }, 3200);
      });
    }, 900);
  }
  finish() { const g = this.g, V0 = g.vehicles, a = g.storeSpot; this.beam = this.gr = null; this.clear(); if (!V0.owned().some((v) => v.kind === 'truck_chase')) { const v = new Vehicle(g, 'truck_chase', { owned: true, pos: V(a.x + 8, a.z + 3, a.y + 3), yaw: 0 }); V0.list.push(v); } this.win({ pay: 20000, buckle: 'buckle_run', text: ['The crate is at Corlanes, and it is not a crate. It is a light, and it is calling somebody.', 'Out over the dunes, the stars are moving.'], extra: 'and the <b>Blackout chase truck</b>, parked right behind you', more: this.story.more(4) }); }
}
