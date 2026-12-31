// Chapter 7, "Deer Season". The night before opening day Old Amos tells you the woods want one back. You go to sleep by the creek, and you wake
// up as a whitetail buck, on opening day. A hunt the wrong way round: you smell and hear the hunters, they look for you.
//   step night: the fire and Old Amos · step deer: part 1 dawn, 2 midday, 3 dusk (the best hunter in the woods is you), 4 look him in the eye · step wake
import * as THREE from 'three';
import { Chapter } from './chapter.js';
import { buildHuman, animateHuman, reachTo } from '../entities/human.js';
import { lookFor } from '../entities/playerBody.js';
import { buildQuadruped, animateRig } from '../entities/quadruped.js';
import { SPECIES } from '../entities/animals.js';
import { makeItemModel } from '../data/itemModels.js';
import { worldTex } from '../core/textures.js';
import { clamp, damp, lerp, rand, pick, wrapAngle } from '../core/utils.js';

const V3 = THREE.Vector3, CAMP = [-900, -572], HOURS = { 1: 6.7, 2: 12.4, 3: 19.3, 4: 19.7 }, NAMES = { 1: 'DAWN', 2: 'MIDDAY', 3: 'DUSK', 4: 'DUSK' }, NEED = { 1: 3, 2: 4 };
const START = { 1: [-1018, -668, 2.2], 2: [-842, -638, 1.7], 3: [-644, -520, -1.6], 4: [-892.5, -565.5, 0] };
const FOOD = { 1: [['clover', -988, -648], ['clover', -955, -612], ['clover', -928, -648]], 2: [['acorn', -812, -664], ['acorn', -778, -612], ['acorn', -738, -652], ['acorn', -716, -590], ['apple', -766, -562]] };
const DOE = { 1: [[-904, -668], [-872, -654], [-846, -642]], 2: [[-648, -524]] };
const CAMO = { shirtTex: 'camo', pantsTex: 'camo', shirt: 0x5a5a3a, pants: 0x4a4a32, boots: 0x2e2418, vest: 0xf0641a };
const MEN = { // who is out there in each part. walk: goes round and round · stand: up a tree over the apples · call: sits still and calls
  1: [{ mode: 'walk', path: [[-905, -640], [-948, -588], [-1000, -612], [-960, -660]], look: { skin: 0xd8a888, hair: 0x5a3a20, stubble: 0.8, cap: 0xf0641a, face: 3, belly: 1.2 } }],
  2: [{ mode: 'stand', at: [-748, -545], look: { skin: 0xc89070, hair: 0x2a2018, cap: 0xf0641a, face: 5 } }, { mode: 'walk', path: [[-795, -640], [-752, -668], [-705, -636], [-748, -604]], look: { skin: 0xe0b494, hair: 0x8a6a3a, beard: 0x8a6a3a, toque: 0xf0641a, face: 2, belly: 1.35 } }, { mode: 'call', at: [-686, -566], look: { skin: 0xd2a084, hair: 0x9a9a92, beard: 0xb0aca0, cap: 0xf0641a, face: 6 } }],
  3: [{ mode: 'walk', path: [[-742, -575], [-790, -520], [-820, -585]], look: { skin: 0xd8a888, hair: 0x5a3a20, stubble: 0.8, cap: 0xf0641a, face: 3, belly: 1.2 } }],
};
const POPS = [[215, 'That jacket. That walk. You know that walk.'], [160, 'He did not follow you. He was already here, waiting.'], [108, 'He knew which way you would go. Because it is the way YOU would go.'], [64, 'He is the best hunter in these woods. You should know.']];
const AMOS = { old: 1, skin: 0xd2a084, shirt: 0x6a5a48, shirt2: 0x2c3a4a, pants: 0x39424e, hair: 0xe4e2dc, beard: 0xe8e6e0, hat: 0x6a4a2c, face: 4, wide: 0.98 };
const EYES = [[0.12, 'Do not run. Do not even blink.'], [0.34, 'He is breathing when you breathe.'], [0.56, 'You remember this. You remember standing right there, with your finger on the trigger.'], [0.78, 'And you remember the buck that would not look away.']];
const _g = new V3(), _f = new V3(), _a = new V3(), _b = new V3(), P1 = new V3(-0.8, -0.6, -0.4), P2 = new V3(0.7, -0.7, -0.3);
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, ...o });

export class Deer extends Chapter {
  constructor(story) { super(story, 7, 'Deer Season'); this.men = []; this.food = []; }
  get locked() { return !!this.step; }
  get beast() { return this.step === 'deer'; } // you are an animal: nothing mauls you and the other deer do not mind you
  get safe() { return this.step === 'deer'; }

  get goal() {
    const s = this.step, S = this.S; if (!s) return null; const at = (x, z, text) => ({ x, z, text });
    if (s === 'night') return this.amosDone ? at(CAMP[0] - 3.4, CAMP[1] - 2.6, 'Go to sleep in the tent') : at(CAMP[0] + 1.9, CAMP[1] + 1.2, 'Sit down with Old Amos'); if (s === 'wake') return at(CAMP[0] + 1.9, CAMP[1] + 1.2, 'What is that on the log?');
    if (this.failing) return null; if (S.part === 4) return at(CAMP[0], CAMP[1], 'Look him in the eye. Do not move'); if (S.part === 3) return at(CAMP[0], CAMP[1], 'Go home. Your camp is by the creek');
    if (this.ph === 'drink') return at(this.drinkAt.x, this.drinkAt.z, 'You are SO thirsty. Drink from the creek [E]');
    if (this.ph === 'eat') { const f = this.nearest(); return at(f?.pos.x ?? this.pos.x, f?.pos.z ?? this.pos.z, `Eat before they find you (${this.ate} of ${NEED[S.part]})`); }
    const d = this.doe; return at(d.pos.x, d.pos.z, d.there && d.pos.distanceTo(this.pos) < 9 ? 'Lie down with her [C]' : S.part === 1 ? 'Follow the doe. She knows a safe place' : 'Get across to the doe without being seen');
  }
  offer(end) {
    return { label: '⭐ STORY: Deer season opens tomorrow! (Start chapter 7)', fn: () => this.talk('Chapter 7: Deer Season', [
      ['Greg', 'Opening day tomorrow, Boss! And guess what. Old Amos set up your camp for you, down by the creek. He never does that. He never does ANYTHING.', 'That is nice of him.'],
      ['Greg', 'He told me to tell you something, too. He said, "The Boss has had a good long look at the woods. Now the woods want a good long look at the Boss." Then he bought a thermos and left.', 'What does that mean?'],
      ['Greg', 'I sell tents, Boss. I don\'t know. He is waiting for you at the fire.', 'I guess I am going camping. (Start chapter 7)']], () => { end(); this.start(); }) };
  }
  start() { const g = this.g; g.stats.story = { ...(this.S || {}), ch: 7, step: 'night', part: 0 }; g.ui.fade(1); setTimeout(() => { if (this.step !== 'night') return g.ui.fade(0); this.story.enter(null); this.story.card('CHAPTER 7', 'Deer Season'); setTimeout(() => g.ui.fade(0), 500); }, 800); }
  gregSays(end) { return { label: '⭐ STORY: I had the strangest dream...', fn: () => { end(); this.build(); } }; }

  // ================================================================ setting each part up
  build() { this.clear(); const s = this.step; if (s === 'night') this.camp(); else if (s === 'deer') this.place(this.S.part || 1); else if (s === 'wake') this.morning(); }
  reset() { super.reset(); this.clear(); this.white(0); }
  clear() {
    const g = this.g, p = g.player; this.end(); this.timers = []; this.men = []; this.food = []; this.doe = this.me = this.buck = null; this.failing = this.calm = false; this.big('');
    if (this.hold) { if (p.held === this.hold) p.held = null; this.hold = null; if (this.cam !== undefined) g.camMode = this.cam; this.cam = undefined; if (this.gun) { g.inventory.weapon = this.gun; g.hunting.onEquip?.(); this.gun = null; } }
    if (this.fire) { const L = g.lightAnchors, i = L.indexOf(this.fire); if (i >= 0) L.splice(i, 1); this.fire = null; } document.body.classList.remove('deer', 'eyes'); this.bar(null); if (this.ring) this.ring.style.display = 'none';
  }
  to(h, pad = 1.6) { const g = this.g, off = ((h - g.time.hour) % 24 + 24) % 24; if (off < 24 - pad && off > 0.02) g.advanceTime(off, { sleeping: true }); this.t1 = g.time.total + 40; } // move the clock on to this hour
  white(v, sec = 0.5) { let e = this.wh; if (!e) { e = this.wh = document.createElement('div'); e.id = 'whiteOut'; document.body.append(e); } e.style.transition = `opacity ${sec}s`; e.style.opacity = v; }
  free(x, z, r = 1.1) { // the nearest bit of open, dry ground
    const T = this.g.terrain, H = this.g.physics; for (let k = 0; k < 60; k++) { const a = k * 2.4, d = Math.sqrt(k) * 0.9, u = x + Math.sin(a) * d, v = z + Math.cos(a) * d; if (T.waterDepth(u, v) > 0.02) continue; _a.set(u, T.heightAt(u, v), v); H.resolve(_a, r, 1.6); if (Math.hypot(_a.x - u, _a.z - v) < 0.02) return new V3(u, T.heightAt(u, v), v); }
    return new V3(x, T.heightAt(x, z), z);
  }
  put(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, to = this.group) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; to.add(m); return m; }
  mats() {
    if (this.M) return this.M; const dot = (f) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 1, 32, 32, 32); f(r); x.fillStyle = r; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const puff = dot((r) => { r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.5, 'rgba(255,255,255,.3)'); r.addColorStop(1, 'rgba(255,255,255,0)'); });
    return (this.M = { puff, bark: std(0x7a5638, { map: worldTex('wood') }), stone: std(0x6a6a66), leaf: std(0x3f8a34), white: std(0xf4f0e4), acorn: std(0x8a5a26, { roughness: 0.5 }), apple: std(0xc4201c, { roughness: 0.4 }), steel: std(0x3a3c3e, { metalness: 0.4, roughness: 0.6 }), cam: std(0x3c4030), led: new THREE.MeshBasicMaterial({ color: 0xff2010 }), flame: new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
      smell: new THREE.PointsMaterial({ map: puff, size: 1.5, transparent: true, depthWrite: false, vertexColors: true, blending: THREE.AdditiveBlending }), flash: new THREE.SpriteMaterial({ map: puff, color: 0xffd890, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), dirt: new THREE.SpriteMaterial({ map: puff, color: 0x8a7456, transparent: true, depthWrite: false }), line: new THREE.LineBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.6 }) });
  }
  site(lit) { // your camp by the creek: a tent, a fire, two logs, your rifle
    const G = this.group, T = this.g.terrain, M = this.mats(), [X, Z] = CAMP, y = (x, z) => T.heightAt(x, z), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const tent = this.g.camp.tentMesh(); tent.position.set(X - 3.4, y(X - 3.4, Z - 2.6), Z - 2.6); tent.rotation.y = 0.9; G.add(tent); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; this.put(new THREE.DodecahedronGeometry(0.17), M.stone, X + Math.sin(a) * 0.62, y(X, Z) + 0.07, Z + Math.cos(a) * 0.62, a, a, 0); }
    for (let i = 0; i < 4; i++) this.put(new THREE.CylinderGeometry(0.06, 0.07, 0.8, 8), M.bark, X, y(X, Z) + 0.14, Z, 1.25, i * 0.8, 0); for (const [a, b, r] of [[1.9, 1.2, 0.95], [-0.4, 2.3, -0.2]]) this.put(new THREE.CylinderGeometry(0.22, 0.24, 1.9, 12), M.bark, X + a, y(X + a, Z + b) + 0.2, Z + b, Math.PI / 2, 0, r);
    const gun = makeItemModel('rifle_308'); gun.position.set(X - 0.4, y(X, Z + 2.3) + 0.62, Z + 2.62); gun.rotation.set(1.15, 0.1, 0); if (lit) G.add(gun); this.flames = []; if (!lit) return; for (let i = 0; i < 5; i++) this.flames.push(this.put(new THREE.ConeGeometry(0.16, 0.75, 8), M.flame, X + Math.sin(i * 1.3) * 0.13, y(X, Z) + 0.45, Z + Math.cos(i * 1.3) * 0.13));
    this.fire = { name: 'story', pts: [new V3(X, y(X, Z) + 0.9, Z)], color: 0xff8a3a, intensity: 14, dist: 16 }; this.g.lightAnchors.push(this.fire); this.g._lightT = 0;
  }
  // ---- the night before
  camp() {
    const g = this.g, T = g.terrain, [X, Z] = CAMP; if (g.player.vehicle) g.vehicles.exit(true); g.regions?.setAt('A'); this.begin(); this.to(21.8); g.weather.setType('clear', true); this.site(true); g.player.teleport(X + 3.2, Z + 5.5, 0.55); g.player.pitch = -0.05; this.amosDone = false;
    const a = (this.amos = buildHuman(AMOS)); a.position.set(X + 1.9, T.heightAt(X + 1.9, Z + 1.2) - 0.1, Z + 1.2); a.rotation.y = -2.1; this.group.add(a); this.ast = { sit: true }; setTimeout(() => g.ui.fade(0), 300);
    const q = this.spot(a.position.clone().setY(a.position.y + 0.8), () => (this.amosDone ? null : 'Sit down with Old Amos [E]'), () => this.talk('Your camp, by the creek', [
      ['Old Amos', 'Sit down, Boss. The fire is good. You hear that? ...No. Me neither. The night before opening day is the quietest night of the year. They all know.', 'Who knows?'],
      ['Old Amos', 'You have taken a lot out of these woods. Nothing wrong with that. A person has got to eat. But the woods keep count, Boss. And every so often, they want one back.', 'They want one WHAT back?'],
      ['Old Amos', 'My granddad had a night like this. He never told me what he saw. But ever after he was the most careful hunter I ever knew. One good clean shot, or no shot at all.', 'Good story, Amos.'],
      ['Old Amos', 'It is not a story. Go to sleep, Boss. If you wake up thirsty, drink. And keep your nose in the wind.', 'Good night, Amos.']], () => { this.amosDone = true; this.unspot(q); g.ui.note('📖 Go to sleep in the tent.', 'good'); }), 3);
    this.spot(new V3(X - 2.6, T.heightAt(X - 3, Z - 2) + 0.7, Z - 1.9), () => (this.amosDone ? 'Go to sleep [E]' : null), () => { if (this.gone) return; this.gone = true; this.white(1, 2.4); this.snd('heartbeat', null, 1.2); this.tone({ f0: 60, f1: 190, dur: 3, type: 'sine', gain: 0.2, attack: 1 }); this.sub('You are asleep before you lie down.', 3); this.after(3, () => { this.gone = false; this.S.step = 'deer'; this.S.part = 1; this.seen = null; this.story.enter(null); }); }, 2.8);
  }
  // ---- the deer
  place(part) {
    const g = this.g, p = g.player, S = this.S; this.clear(); S.part = part; if (g.story.C !== this) return; if (p.vehicle) g.vehicles.exit(true); g.regions?.setAt('A'); this.begin(); this.to(HOURS[part]); g.weather.setType(part === 1 ? 'partly' : 'clear', true); this.white(0, 1.8);
    const [sx, sz, yaw] = START[part], at = this.free(sx, sz); this.pos = at.clone(); this.vel = new V3(); this.face = yaw; this.speed = 0; this.wind = 100; this.lie = 0; this.down = false; this.eatT = 0; this.air = false; this.stride = 0; this.t = 0; this.fired = 0;
    this.hold = p.held = { pos: at.clone(), home: new V3(CAMP[0] + 3, g.terrain.heightAt(CAMP[0] + 3, CAMP[1] + 5), CAMP[1] + 5) }; p.pos.copy(at); p.interior = null; p.stance = 'stand'; p.yaw = yaw + Math.PI; p.pitch = -0.1; this.cam = g.camMode; g.camMode = 0; g.hunting.aiming = g.hunting.binos = g.hunting.headlamp = false; this.gun = g.inventory.weapon; if (this.gun) { g.inventory.weapon = null; g.hunting.onEquip?.(); }
    this.model = buildQuadruped({ ...SPECIES.whitetail.q, coat: 'winter', antlers: 'deer', antlerScale: 1.25 }); this.model.scale.setScalar(1.1); this.group.add(this.model); this.st = {}; document.body.classList.add('deer'); this.cdist = 4.4;
    this.windA = { 1: 1.9, 2: -1.2, 3: 1.7, 4: 1.7 }[part]; this.smoke(); for (const m of MEN[part] || []) this.man(m); this.ate = 0; for (const [kind, x, z] of FOOD[part] || []) this.patch(kind, x, z); this.ph = part === 1 ? 'drink' : part === 2 ? 'eat' : 'home'; this.pop = 0; this.drinkAt = this.water(at);
    if (part === 2) this.bait(); if (DOE[part] && part === 2) this.addDoe(part); if (part > 2) this.site(true); if (part === 4) this.stare(); this.flash1 = new THREE.Sprite(this.mats().flash); this.flash1.visible = false; this.dirt = new THREE.Sprite(this.mats().dirt); this.dirt.visible = false; this.tr = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(), new V3()]), this.mats().line); this.tr.visible = false; this.tr.frustumCulled = false; this.group.add(this.flash1, this.dirt, this.tr);
    if (this.seen === part) return; this.seen = part; this.hits = 0; const say = (t, x, n = 5) => this.after(t, () => { if (S.part === part && !this.failing) this.sub(x, n); }), tip = (t, x) => this.after(t, () => { if (S.part === part) this.note(x, 'info'); });
    if (part === 1) { say(1.5, 'You wake up by the creek. The tent is gone. The fire is gone. You are so thirsty.'); say(8, 'You look down. Those are not your hands.'); say(14, 'You have hooves.'); tip(5, 'W A S D walk · Shift run · Space jump · E eat and drink · C lie down'); }
    if (part === 2) { say(1.5, 'You slept until noon. There are more of them now.'); tip(4, 'Still hungry. Look for acorns under the trees, and stay out of sight.'); }
    if (part === 3) { say(1.5, 'The sun is going down. The doe is gone. You want to go home.'); say(8, 'There is one more hunter. The others are loud. This one is not.'); tip(4, 'Your camp is by the creek. Run ACROSS in front of him, never straight, and jump!'); }
  }
  water(from) { const T = this.g.terrain; for (let r = 1; r < 60; r += 1.5) for (let a = 0; a < 6.28; a += 0.4) { const x = from.x + Math.sin(a) * r, z = from.z + Math.cos(a) * r; if (T.waterDepth(x, z) > 0.05) return new V3(x, T.heightAt(x, z), z); } return from.clone(); }
  addDoe(part) { const L = DOE[part], m = buildQuadruped({ ...SPECIES.whitetail.q, coat: 'winter' }), at = this.free(...L[0]); m.scale.setScalar(0.95); this.group.add(m); this.doe = { m, st: { alert: true }, pos: at, yaw: 2, path: L, i: 0, v: 0, there: L.length === 1 }; }
  patch(kind, x, z) {
    const M = this.mats(), at = this.free(x, z, 0.8), G = new THREE.Group(), n = kind === 'apple' ? 26 : kind === 'acorn' ? 34 : 46, geo = kind === 'clover' ? new THREE.SphereGeometry(0.09, 7, 5) : new THREE.SphereGeometry(kind === 'apple' ? 0.075 : 0.045, 8, 6), im = new THREE.InstancedMesh(geo, M[kind] || M.leaf, n), m4 = new THREE.Matrix4(), T = this.g.terrain;
    const R = kind === 'apple' ? 0.55 : 1.3; for (let i = 0; i < n; i++) { const a = i * 2.4, r = Math.sqrt(i / n) * R, u = Math.sin(a) * r, v = Math.cos(a) * r; m4.makeScale(1, kind === 'clover' ? 0.75 : 1, 1); m4.setPosition(u, T.heightAt(at.x + u, at.z + v) - at.y + (kind === 'apple' ? 0.09 + (1 - r / R) * 0.2 : kind === 'clover' ? 0.1 : 0.05), v); im.setMatrixAt(i, m4); } im.frustumCulled = false; G.add(im);
    if (kind === 'clover') { const w = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 6, 5), M.white, 16); for (let i = 0; i < 16; i++) { const a = i * 2.4 + 1, r = Math.sqrt(i / 16) * 1.25; m4.makeTranslation(Math.sin(a) * r, T.heightAt(at.x + Math.sin(a) * r, at.z + Math.cos(a) * r) - at.y + 0.23, Math.cos(a) * r); w.setMatrixAt(i, m4); } w.frustumCulled = false; G.add(w); }
    G.position.copy(at); this.group.add(G); const f = { kind, pos: at, G, left: 1 }; this.food.push(f); return f;
  }
  nearest(r = 1e9) { let b = null, bd = r; for (const f of this.food) { if (!f.left || (f.kind === 'apple' && r > 100)) continue; const d = f.pos.distanceTo(this.pos); if (d < bd) { bd = d; b = f; } } return b; }
  bait() { const a = this.food.find((f) => f.kind === 'apple'), M = this.mats(), x = a.pos.x + 2.6, z = a.pos.z + 1.2, y = this.g.terrain.heightAt(x, z); this.put(new THREE.CylinderGeometry(0.06, 0.07, 1.5, 8), M.bark, x, y + 0.75, z); const c = this.put(new THREE.BoxGeometry(0.2, 0.28, 0.14), M.cam, x, y + 1.3, z); c.lookAt(a.pos.x, y + 1, a.pos.z); this.trap = { pos: a.pos, led: this.put(new THREE.SphereGeometry(0.02, 6, 6), M.led, x - 0.1, y + 1.4, z - 0.02), done: false, warned: false }; }

  // ================================================================ the hunters
  man(o, look) {
    const g = this.g, h = buildHuman(look || { ...CAMO, ...o.look }), at = this.free(...(o.at || o.path[0])), m = { o, h, st: {}, pos: at, yaw: rand(0, 6), mode: o.mode, i: 1 % (o.path?.length || 1), wait: 0, aware: 0, seen: null, a: 0, t: 0, up: 0, los: false, losT: rand(0, 0.2), y0: 0, call: rand(6, 12) }; h.traverse((q) => { if (q.isMesh) q.castShadow = true; }); this.group.add(h);
    const wrap = (m.gun = new THREE.Group()), it = makeItemModel(o.you ? this.gun0() : pick(['rifle_3006', 'rifle_308', 'rifle_243'])); wrap.add(it); h.userData.h.torso.add(wrap); const b = new THREE.Box3().setFromObject(it); m.fore = Math.max(b.min.z * 0.52, -0.42); m.tip = b.min.z;
    if (o.mode === 'stand') { const M = this.mats(), x = at.x, z = at.z, y = at.y; m.y0 = 4.1; this.put(new THREE.CylinderGeometry(0.16, 0.22, 8, 10), M.bark, x, y + 4, z + 0.62); this.put(new THREE.BoxGeometry(1.1, 0.08, 1.1), M.steel, x, y + 4.05, z); for (const s of [-0.5, 0.5]) this.put(new THREE.BoxGeometry(0.05, 0.05, 1.1), M.steel, x + s, y + 4.9, z); this.put(new THREE.BoxGeometry(1.1, 0.05, 0.05), M.steel, x, y + 4.9, z - 0.55); for (const s of [-0.2, 0.2]) this.put(new THREE.BoxGeometry(0.05, 4.1, 0.05), M.steel, x + s, y + 2.05, z - 0.5); for (let i = 1; i < 12; i++) this.put(new THREE.BoxGeometry(0.42, 0.04, 0.04), M.steel, x, y + i * 0.34, z - 0.5); }
    if (o.mode === 'call') m.st.crouch = 1; this.men.push(m); return m;
  }
  gun0() { const own = this.gun || this.g.inventory?.slots?.weapon; return own && makeItemModel(own) && this.long(own) ? own : 'rifle_308'; }
  long(id) { const b = new THREE.Box3().setFromObject(makeItemModel(id)); return b.max.z - b.min.z > 0.7; }
  hold2(m) { // both hands on the rifle: across the body, or up at the shoulder
    const R = m.h, h = R.userData.h, a = m.a, s = h.s, G = m.gun, L = (x, y) => x + (y - x) * a, up = clamp(m.up, -0.9, 0.9) * a; h.torso.rotation.y = h.torso.rotation.y * (1 - a) - 0.34 * a; h.neck.rotation.y -= h.torso.rotation.y * a * 0.8; G.position.set(L(-0.1, -0.05) * s, L(0.2, 0.655) * s + Math.max(0, up) * 0.05, L(0.24, 0.27) * s); G.rotation.set(L(0.38, 0) - up, Math.PI + L(0.62, 0) - h.torso.rotation.y * a, L(-0.25, 0), 'YXZ'); if (a > 0.3) h.head.rotation.z = -0.14 * a;
    G.updateMatrix(); reachTo(R, h.arms[0], _g.set(0, -0.035, 0.035).applyMatrix4(G.matrix), P1); reachTo(R, h.arms[1], _f.set(0, -0.02, m.fore).applyMatrix4(G.matrix), P2); h.arms[0].hand.rotation.set(-0.25 * a, 0, 0); h.arms[1].hand.rotation.set(-0.3, 0, 0);
  }
  chest(o) { return o.set(this.pos.x, this.pos.y + (this.down ? 0.45 : 0.95), this.pos.z); }
  sees(m) { const t = this.g.physics.segment(_a.set(m.pos.x, m.pos.y + m.y0 + 1.6, m.pos.z), this.chest(_b), { trees: true, terrain: true }); return t === null || t > 0.96; }
  hush() { // how easy you are to see: 0.1 lying still .. 1.6 at a run
    const v = this.speed, T = this.g.terrain, still = v < 0.3; return (this.down ? 0.1 : still ? 0.24 : v < 4 ? 0.6 : 1.6) * (1 - 0.35 * clamp(T.forestDensity(this.pos.x, this.pos.z), 0, 1)) * (this.air ? 1.3 : 1);
  }
  think(m, dt) {
    const dx = this.pos.x - m.pos.x, dz = this.pos.z - m.pos.z, d = Math.hypot(dx, dz) || 0.1, to = Math.atan2(dx, dz), o = m.o, range = o.mode === 'stand' ? 115 : 92; m.d = d; m.losT -= dt; if (m.losT <= 0) { m.losT = 0.18; m.los = d < 150 && this.sees(m); }
    if (this.failing) { m.speed = 0; return; } if (o.you) return this.you(m, dt, d, to);
    const off = Math.abs(wrapAngle(to - m.yaw - (m.st.look || 0) * 0.8)), hear = this.speed > 7 ? 55 : this.speed > 2 ? 16 : 5, k = m.los && d < range && off < 1.15 ? this.hush() * (1 - d / range) * (off < 0.5 ? 1.5 : 1) : 0; if (k > 0.02 || (m.los && d < 7)) { m.aware = Math.min(1.2, m.aware + (k * 1.5 + (d < 7 ? 1.5 : 0)) * dt); if (m.aware > 0.3) m.seen = this.pos.clone(); } else m.aware = Math.max(0, m.aware - dt * 0.13);
    if (d < hear && m.aware < 0.5 && m.mode !== 'aim') { m.aware = Math.max(m.aware, 0.42); m.seen = this.pos.clone(); }
    let v = 0, want = null, aim = 0; const see = m.los && d < range * 1.25; m.t -= dt;
    if (m.aware >= 1 && m.mode !== 'aim' && m.mode !== 'reload') { m.mode = 'aim'; m.t = (this.S.part === 1 ? 2.7 : 2.3) + this.mercy; this.tone({ f0: 1900, f1: 1500, dur: 0.06, type: 'square', gain: 0.05 }); this.snd('heartbeat', null, 1.3); if (!this.told) { this.told = true; this.sub('HE SEES YOU! Get behind a tree, or run ACROSS in front of him!', 4); } }
    if (m.mode === 'aim') { want = to; aim = 1; m.seen = see ? this.pos.clone() : m.seen; m.blind = see ? 0 : (m.blind || 0) + dt; if (m.blind > 1.3) { m.mode = 'search'; m.t = 9; m.aware = 0.6; } else if (m.t <= 0 && see) this.bang(m); }
    else if (m.mode === 'reload') { want = to; aim = 0.55; if (m.t <= 0) { m.mode = see ? 'aim' : 'search'; m.t = see ? 1.7 + this.mercy : 9; } }
    else if (m.mode === 'search' && m.seen) { const a = Math.atan2(m.seen.x - m.pos.x, m.seen.z - m.pos.z), e = Math.hypot(m.seen.x - m.pos.x, m.seen.z - m.pos.z); aim = 0.3; if (o.path && e > 3 && m.t > 3) { want = a; v = 2.6; } else m.st.look = Math.sin(m.t * 1.4) * 1.1; if (m.t <= 0) { m.mode = o.mode; m.aware = 0; m.seen = null; m.st.look = 0; } }
    else if (m.aware > 0.32 && m.seen) { want = Math.atan2(m.seen.x - m.pos.x, m.seen.z - m.pos.z); aim = 0.25; m.st.look = 0; }
    else if (o.path) { const q = o.path[m.i], e = Math.hypot(q[0] - m.pos.x, q[1] - m.pos.z); if (m.wait > 0) { m.wait -= dt; m.st.look = Math.sin(m.wait * 1.1) * 1.1; if (m.wait <= 0) m.i = (m.i + 1) % o.path.length; } else if (e < 2.2) m.wait = rand(3, 6); else { want = Math.atan2(q[0] - m.pos.x, q[1] - m.pos.z); v = 1.25; m.st.look = Math.sin(this.t * 0.6 + m.pos.x) * 0.4; } }
    else { m.st.look = Math.sin(this.t * 0.35 + (o.mode === 'call' ? 2 : 0)) * 1.1; if (o.mode === 'stand') want = m.yaw + dt * 0.4 * Math.sin(this.t * 0.11) / Math.max(0.01, dt * 4); if (o.mode === 'call') { m.call -= dt; if (m.call <= 0) { m.call = rand(13, 20); this.snd('deergrunt', new V3(m.pos.x, m.pos.y + 1, m.pos.z), 2.4); m.heard = 3; if (!this.grunt && d < 120) { this.grunt = true; this.sub('Another buck? ...No. You know that sound. You have blown that call yourself.', 6); } } } }
    this.walk(m, dt, v, want, aim);
  }
  walk(m, dt, v, want, aim) {
    if (want !== null) m.yaw += clamp(wrapAngle(want - m.yaw), -3.2 * dt, 3.2 * dt); m.speed = v; if (v) { m.pos.x += Math.sin(m.yaw) * v * dt; m.pos.z += Math.cos(m.yaw) * v * dt; this.g.physics.resolve(m.pos, 0.4, 1.7); m.step = (m.step || 0) + v * dt; if (m.step > 0.85) { m.step = 0; if (m.d < 55) { this.g.audio?.at && this.snd('hoof', m.pos, 0.35 * (1 - m.d / 60)); m.heard = 0.7; } } }
    m.pos.y = this.g.terrain.heightAt(m.pos.x, m.pos.z); m.a = damp(m.a, aim, 7, dt); m.up = damp(m.up, Math.atan2(this.pos.y + 0.9 - m.pos.y - m.y0 - 1.5, m.d || 10), 8, dt); if (m.heard > 0) m.heard -= dt;
    m.h.position.set(m.pos.x, m.pos.y + m.y0 + (m.y0 ? 0.04 : 0), m.pos.z); m.h.rotation.y = m.yaw; m.st.speed = v; const near = m.d < 130; if (near) { animateHuman(m.h, m.st, dt); this.hold2(m); }
  }
  // a shot. It misses if you are running across in front of him, are up in the air, or have got something between you
  bang(m) {
    const d = m.d, sp = this.speed, cross = Math.abs(Math.sin(this.face - Math.atan2(this.pos.x - m.pos.x, this.pos.z - m.pos.z))), miss = this.air || (sp > 7 && (cross > 0.35 || d > 60)); m.mode = 'reload'; m.t = m.o.you ? 1.6 : 2.4; this.fired++;
    const from = new V3(0, 0, m.tip).applyMatrix4(m.gun.matrixWorld), end = this.chest(new V3()); if (miss) { end.x += rand(-2, 2) - Math.sin(this.face) * 2.2; end.z += rand(-2, 2) - Math.cos(this.face) * 2.2; end.y = this.g.terrain.heightAt(end.x, end.z) + 0.1; }
    this.g.audio?.gunshot(from, 'rifle'); this.jolt(0.35); this.flash1.position.copy(from); this.flash1.scale.setScalar(1.7); this.flash1.visible = true; this.tr.geometry.setFromPoints([from, end]); this.tr.visible = true; this.ft = 0.09; for (const q of this.men) if (q !== m && !q.o.you) { q.aware = Math.max(q.aware, 0.5); q.seen = this.pos.clone(); }
    if (!miss) return this.hit(); this.dirt.position.copy(end).y += 0.3; this.dirt.scale.setScalar(0.6); this.dirt.visible = true; this.dt = 0.6; this.burst({ dur: 0.12, f: 2600, q: 1, gain: 0.3 }); if (this.fired === 1) this.after(0.5, () => this.sub('Missed! RUN!', 2));
  }
  get mercy() { return Math.min(1.5, (this.hits || 0) * 0.3); } // every time they get you, they get a little slower
  hit() { // the screen goes white and you are back where you woke up
    if (this.failing) return; this.failing = true; this.hits = (this.hits || 0) + 1; this.white(1, 0.08); this.tone({ f0: 2800, f1: 2500, dur: 2.6, type: 'sine', gain: 0.09, attack: 0.01 }); this.snd('heartbeat', null, 1.4); this.big(''); const part = this.S.part;
    this.after(2.2, () => { const n = this.ate, f = this.food.map((q) => q.left), ph = this.ph; this.place(part); if (part < 3 && ph !== 'drink') { this.ph = part === 1 && ph !== 'eat' ? 'eat' : ph === 'eat' ? 'eat' : this.ph; this.ate = 0; this.food.forEach((q, i) => { if (!f[i]) { q.left = 0; q.G.visible = false; this.ate += q.kind === 'apple' ? 2 : 1; } }); this.ate = Math.min(this.ate, n); if (this.ate >= NEED[part]) this.fed(); } this.sub(part === 4 ? 'No. Not like that. Again.' : pick(['You wake up. You are still a deer.', 'You wake up thirsty. It is still opening day.', 'White. Then the wind. Then you are on your feet again.']), 4); });
  }
  // the best hunter in the woods. He does not chase you. He is already where you are going
  you(m, dt, d, to) {
    if (this.S.part === 4) { m.d = d; this.walk(m, dt, 0, to, this.low ? 0 : 1); return; } m.t -= dt; m.life += dt; let aim = 1; m.aware = m.los ? 1 : 0.5; if (m.mode === 'reload' && m.t <= 0) { m.mode = 'aim'; m.t = 1.7 + this.mercy; } if (m.mode === 'aim' && m.t <= 0 && m.los && d < 95) { this.bang(m); if (this.failing) return; } if (m.mode === 'reload') aim = 0.6;
    this.walk(m, dt, 0, to, aim); const p = this.g.player, away = Math.abs(wrapAngle(Math.atan2(m.pos.x - this.pos.x, m.pos.z - this.pos.z) - p.yaw - Math.PI)) > 1.1; if (m.life > 3 && (!m.los || (away && m.life > 5)) && m.mode !== 'aim') { this.group.remove(m.h); this.men = this.men.filter((q) => q !== m); this.me = null; }
  }
  appear() {
    const left = Math.hypot(CAMP[0] - this.pos.x, CAMP[1] - this.pos.z), q = POPS[this.pop]; if (!q || this.me || left > q[0]) return; const a = Math.atan2(CAMP[0] - this.pos.x, CAMP[1] - this.pos.z); let at = null; for (const s of [0.25, -0.25, 0.45, -0.45, 0.1]) { const D = Math.min(46, left - 8), c = this.free(this.pos.x + Math.sin(a + s) * D, this.pos.z + Math.cos(a + s) * D); this.g.physics.segment(_a.copy(c).setY(c.y + 1.6), this.chest(_b), { trees: true, terrain: true }) === null && (at ||= c); at ||= s === 0.1 ? c : null; }
    const g = this.g; this.pop++; const m = (this.me = this.man({ mode: 'aim', at: [at.x, at.z], you: true }, lookFor(g.inventory?.slots || {}, g.stats?.look))); m.t = 2.6 + this.mercy; m.life = 0; m.a = 0; m.yaw = Math.atan2(this.pos.x - at.x, this.pos.z - at.z); this.sub(q[1], 5); this.snd('heartbeat', null, 1.5); this.tone({ f0: 70, f1: 48, dur: 2.4, type: 'sine', gain: 0.25, attack: 0.05 });
  }

  // ================================================================ every frame
  update(dt, live) {
    const s = this.step; if (!s) return; if (this.fire) { this.fire.intensity = 13 + Math.sin(this.story.t * 9) * 1.4 + Math.sin(this.story.t * 23); this.flames.forEach((f, i) => { const k = 0.8 + 0.35 * Math.sin(this.story.t * (7 + i) + i * 2); f.scale.set(1, k, 1); }); }
    if (s === 'night' && this.amos) { this.ast.look = this.near(this.amos.position, 6) ? clamp(wrapAngle(Math.atan2(this.g.player.pos.x - this.amos.position.x, this.g.player.pos.z - this.amos.position.z) - this.amos.rotation.y), -1.2, 1.2) : 0; this.ast.anim = this.g.modal ? 'talk' : null; animateHuman(this.amos, this.ast, dt); }
    if (s === 'wake') return this.leave(dt); if (s !== 'deer' || !this.pos || !this.hold) return; const g = this.g, p = g.player; if (p.held !== this.hold) { if (p.held || !g.playing) return; p.held = this.hold; }
    if (live) { this.t += dt; if (g.time.total > this.t1) g.time.total = this.t1; g.weather.windDir = this.windA + Math.sin(this.t * 0.05) * 0.25; g.weather.windSpeed = 14; this.move(dt); for (const m of [...this.men]) this.think(m, dt); this.nose(dt); this.run(dt); this.fx(dt); } else for (const m of this.men) m.h.position.y = m.pos.y + m.y0;
    this.view(dt); this.hud();
  }
  near(at, r) { return at.distanceTo(this.g.player.pos) < r; }
  move(dt) {
    const g = this.g, inp = g.input, p = g.player, T = g.terrain, still = this.failing || this.S.part === 4, dn = (k) => !still && inp.down(k); let mx = 0, mz = 0; if (dn('KeyW')) mz++; if (dn('KeyS')) mz--; if (dn('KeyA')) mx--; if (dn('KeyD')) mx++; const go = mx || mz, fast = go && (dn('ShiftLeft') || dn('ShiftRight')) && this.wind > 1 && !this.tired; if (this.wind <= 1) this.tired = true; else if (this.wind > 25) this.tired = false;
    if (!still && inp.hit('KeyC')) { this.down = !this.down; this.eatT = 0; } if (go && this.down) this.down = false; if (go) this.eatT = 0; const depth = T.waterDepth(this.pos.x, this.pos.z);
    const want = go && this.lie < 0.35 ? (fast ? 12.5 : 3) * (depth > 0.4 ? 0.55 : 1) : 0; this.speed = damp(this.speed, want, fast ? 2.6 : 5, dt); if (this.speed < 0.05) this.speed = 0; this.wind = clamp(this.wind + (fast ? -8.5 : 13) * dt, 0, 100);
    if (go) { const a = Math.atan2(-Math.sin(p.yaw) * mz + Math.cos(p.yaw) * mx, -Math.cos(p.yaw) * mz - Math.sin(p.yaw) * mx); this.face += clamp(wrapAngle(a - this.face), -1, 1) * Math.min(1, dt * (fast ? 4.5 : 6)); }
    if (!still && inp.hit('Space') && !this.air && this.lie < 0.3 && this.wind > 8) { this.down = false; this.vel.y = 6.6; this.air = true; this.wind -= 7; if (this.speed > 4) this.speed = Math.max(this.speed, 11); this.snd('hoof', null, 0.7); }
    this.pos.x += Math.sin(this.face) * this.speed * dt; this.pos.z += Math.cos(this.face) * this.speed * dt; const bx = this.pos.x, bz = this.pos.z; g.physics.resolve(this.pos, 0.42, 1.3); if (Math.hypot(this.pos.x - bx, this.pos.z - bz) > this.speed * dt * 0.8 && this.speed > 5) this.speed *= 0.75;
    const wl = T.waterLevelAt(this.pos.x, this.pos.z), gy = Math.max(g.physics.groundHeight(this.pos.x, this.pos.z, this.pos.y + 1), wl - 0.75); if (this.air) { this.vel.y -= 17 * dt; this.pos.y += this.vel.y * dt; if (this.pos.y <= gy && this.vel.y < 0) { this.air = false; this.vel.y = 0; this.pos.y = gy; this.snd('hoof', null, 0.8); } } else this.pos.y = damp(this.pos.y, gy, 22, dt);
    this.stride += this.speed * dt; const sl = fast ? 1.7 : 0.8; if (this.stride > sl && !this.air) { this.stride = 0; g.audio?.footstep(depth > 0.05 ? 'water' : T.surfaceAt(this.pos.x, this.pos.z), fast ? 0.8 : 0.22); if (fast) this.snd('hoof', null, 0.5); }
    // eat and drink
    if (this.eatT > 0) { this.eatT -= dt; if (Math.random() < dt * 2.4) this.burst({ dur: 0.06, f: 1700, q: 2, gain: 0.1 }); if (this.eatT <= 0) this.ph === 'drink' ? this.drank() : this.eaten(); } const f = this.ph === 'eat' ? this.nearest(2.4) : null, w = this.ph === 'drink' && (depth > 0.02 || this.drinkAt.distanceTo(this.pos) < 2.4), can = (f || w) && !this.eatT && this.speed < 5 && !this.failing; g.ui.setPrompt(can ? (w ? 'Drink [E]' : f.kind === 'apple' ? 'Eat the apples [E]' : f.kind === 'acorn' ? 'Eat the acorns [E]' : 'Eat the clover [E]') : null);
    if (can && inp.hit('KeyE')) { this.eatT = w ? 3.4 : 2.8; this.meal = f; this.down = false; if (w) g.audio?.footstep('water', 0.5); } if (this.eatT < 0) this.eatT = 0;
    this.lie = damp(this.lie, this.down ? 1 : 0, 4, dt); const st = this.st, danger = this.men.some((m) => m.aware > 0.4); st.speed = this.air ? 9 : this.speed; st.headDown = this.eatT > 0 ? 1 : 0; st.lie = this.lie; st.alert = this.speed < 0.3 && !this.eatT; st.tailUp = danger && this.speed > 5; st.rear = damp(st.rear || 0, this.air ? clamp(-this.vel.y * 0.05, -0.3, 0.3) : 0, 10, dt); st.look = clamp(wrapAngle(p.yaw + Math.PI - this.face), -1, 1) * (this.speed < 4 ? 0.8 : 0.2);
    this.model.position.copy(this.pos); const sl2 = this.air ? 0 : clamp((T.heightAt(this.pos.x + Math.sin(this.face) * 0.7, this.pos.z + Math.cos(this.face) * 0.7) - T.heightAt(this.pos.x - Math.sin(this.face) * 0.7, this.pos.z - Math.cos(this.face) * 0.7)) / 1.4, -0.5, 0.5); this.tilt = damp(this.tilt || 0, sl2, 8, dt); this.model.rotation.set(-this.tilt * 0.8, this.face, 0, 'YXZ'); animateRig(this.model, st, dt);
    this.hold.pos.copy(this.pos); p.pos.copy(this.pos); p.health = Math.max(p.health, 60);
  }
  drank() { this.ph = 'eat'; this.note('🌿 Now you are hungry. Find the clover.', 'good'); this.sub('Cold and sweet. In the water there is a deer looking up at you. It does everything you do.', 6); this.after(8, () => this.note('ORANGE smoke is the smell of a hunter, blowing on the wind. WHITE on the ring is something you hear. RED means he is looking at you.', 'info')); this.after(17, () => { if (this.S.part === 1) this.note('Stand still or lie down [C] and they can hardly see you.', 'info'); }); }
  eaten() { const f = this.meal; if (!f?.left) return; f.left = 0; f.G.visible = false; this.ate += f.kind === 'apple' ? 2 : 1; this.g.audio?.pickup(); if (this.ate >= NEED[this.S.part]) this.fed(); else this.note(`🌿 ${this.ate} of ${NEED[this.S.part]}`, 'good'); }
  fed() { this.ate = NEED[this.S.part]; if (this.ph === 'doe') return; this.ph = 'doe'; if (this.S.part === 1) { this.addDoe(1); this.sub('A doe is standing in the trees. She looks at you, and then she walks. She wants you to follow.', 6); this.snd('deer', this.doe.pos, 0.6); } else { this.sub('She is waiting for you on the far side. All you have to do is get there.', 5); } }
  run(dt) { // what each part is about
    const g = this.g, S = this.S, D = this.doe;
    if (this.trap && S.part === 2) { const t = this.trap, d = t.pos.distanceTo(this.pos); t.led.visible = Math.sin(this.t * 5) > 0.6; if (!t.warned && d < 22) { t.warned = true; this.sub('Apples. In a neat pile. In the middle of the woods. You know exactly what this is. You have made one just like it.', 7); } if (!t.done && d < 3.2) { t.done = true; g.audio?.click?.(); this.flash1.position.set(t.led.position.x, t.led.position.y, t.led.position.z); this.flash1.scale.setScalar(2.4); this.flash1.visible = true; this.ft = 0.14; this.sub('*CLICK* The trail camera. They know!', 3); for (const m of this.men) { m.aware = 0.75; m.seen = this.pos.clone(); m.mode = 'search'; m.t = 14; } } }
    if (D) { const d = D.pos.distanceTo(this.pos); if (!D.there && this.ph === 'doe') { const q = D.path[D.i]; const e = Math.hypot(q[0] - D.pos.x, q[1] - D.pos.z); if (e < 2) { D.i++; D.best = 1e9; if (D.i >= D.path.length) { D.there = true; D.i--; } } else { const v = d < 9 ? 6 : d < 26 ? 3 : 0; D.v = damp(D.v, v, 3, dt); if (v) D.yaw += clamp(wrapAngle(Math.atan2(q[0] - D.pos.x, q[1] - D.pos.z) - D.yaw), -3 * dt, 3 * dt); else D.yaw += wrapAngle(Math.atan2(this.pos.x - D.pos.x, this.pos.z - D.pos.z) - D.yaw) * dt; D.pos.x += Math.sin(D.yaw) * D.v * dt; D.pos.z += Math.cos(D.yaw) * D.v * dt; D.slow = v && e > (D.best ?? 1e9) - 0.02 ? (D.slow || 0) + dt : 0; D.best = Math.min(D.best ?? 1e9, e); if (D.slow < 0.8) g.physics.resolve(D.pos, 0.4, 1.2); } } else D.v = damp(D.v, 0, 4, dt);
      D.pos.y = g.terrain.heightAt(D.pos.x, D.pos.z); D.st.speed = D.v; D.st.alert = D.v < 0.5; const bed = D.there && d < 10 && this.ph === 'doe'; D.st.lie = damp(D.st.lie || 0, bed ? 1 : 0, 2, dt); D.m.position.copy(D.pos); D.m.rotation.y = D.yaw; animateRig(D.m, D.st, dt);
      if (bed && this.down && !this.resting && !this.men.some((m) => m.mode === 'aim')) { this.resting = true; this.sub(S.part === 1 ? 'She smells like rain. For a little while nobody is hunting anybody.' : 'You close your eyes. When you open them the light has gone orange, and she is not there.', 5); this.after(2.6, () => this.white(1, 1.4)); this.after(4.4, () => { this.resting = false; this.S.part++; this.story.enter(null); }); } }
    if (S.part === 3 && !this.failing) { this.appear(); const left = Math.hypot(CAMP[0] - this.pos.x, CAMP[1] - this.pos.z); if (left < 26 && !this.arrived) { this.arrived = true; this.white(1, 0.5); this.after(0.9, () => { this.arrived = false; this.S.part = 4; this.story.enter(null); }); } }
    if (S.part === 4) this.eyes(dt);
  }
  // ---- the end: you, looking at you
  stare() {
    const g = this.g, m = (this.me = this.man({ mode: 'aim', at: [CAMP[0] - 1.2, CAMP[1] - 1.6], you: true }, lookFor(g.inventory?.slots || {}, g.stats?.look))); this.pos.set(START[4][0], g.terrain.heightAt(START[4][0], START[4][1]), START[4][1]); this.pos.copy(this.free(this.pos.x, this.pos.z)); m.d = 10; m.a = 1; m.aware = 1; m.los = true; this.eye = 0; this.risk = 0; this.told4 = 0; this.low = false; document.body.classList.add('eyes');
    this.face = Math.atan2(m.pos.x - this.pos.x, m.pos.z - this.pos.z); g.player.yaw = this.face + Math.PI + 0.5; g.player.pitch = -0.05; m.yaw = this.face + Math.PI; this.big('LOOK HIM IN THE EYE'); this.after(3.6, () => this.big('')); this.after(0.6, () => this.sub('Your camp. Your fire. And you, standing beside it.', 4));
  }
  eyes(dt) {
    const g = this.g, p = g.player, inp = g.input, m = this.me; if (this.low || this.failing || !m) return; const at = _a.set(m.pos.x, m.pos.y + 1.55, m.pos.z), c = g.camera.position, yaw = Math.atan2(c.x - at.x, c.z - at.z), pitch = Math.atan2(at.y - c.y, Math.hypot(at.x - c.x, at.z - c.z)), k = 0.5 + this.eye;
    p.yaw += (Math.sin(this.t * 0.9) * 0.17 + Math.sin(this.t * 2.3 + 1) * 0.12) * k * dt; p.pitch = clamp(p.pitch + Math.sin(this.t * 1.4 + 2) * 0.07 * k * dt, -0.6, 0.6); const off = Math.hypot(wrapAngle(p.yaw - yaw), p.pitch - pitch), on = off < 0.085, moved = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].some((q) => inp.down(q)); this.on4 = on;
    this.eye = clamp(this.eye + (on ? dt / 13 : -dt / 11), 0, 1); this.risk = clamp(this.risk + (moved ? dt * 0.9 : this.t > 5 && off > 0.3 ? dt * 0.35 : -dt * 0.3), 0, 1); if (moved && !this.warned4) { this.warned4 = true; this.sub('His finger moves. DO NOT MOVE.', 3); } if (!moved) this.warned4 = false; this.beat = (this.beat || 0) - dt; if (this.beat <= 0) { this.beat = lerp(1.15, 0.62, this.risk); this.snd('heartbeat', null, 0.7 + this.risk); }
    const q = EYES[this.told4]; if (q && this.eye > q[0]) { this.told4++; this.sub(q[1], 5); } if (this.risk >= 1) { this.fired++; this.g.audio?.gunshot(m.pos, 'rifle'); return this.hit(); }
    if (this.eye >= 1) { this.low = true; m.aware = 0; this.big(''); this.after(1.4, () => this.sub('He lowers the rifle.', 3)); this.after(4.6, () => this.sub('And he says it out loud, in your voice. "Go on. Get out of here."', 5)); this.after(8.4, () => this.white(1, 2.2)); this.after(11, () => { this.S.step = 'wake'; this.S.part = 0; this.story.enter(null); }); }
  }
  // ---- your nose and your ears
  smoke() { const n = 150, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-999), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); this.sm = new THREE.Points(geo, this.mats().smell); this.sm.frustumCulled = false; this.group.add(this.sm); this.puffs = Array.from({ length: n }, () => ({ t: 0, p: new V3(0, -999, 0), s: 0 })); this.pi = 0; this.pt = 0; }
  nose(dt) {
    const T = this.g.terrain, wx = Math.sin(this.g.weather.windDir), wz = Math.cos(this.g.weather.windDir), P = this.puffs, A = this.sm.geometry.attributes, men = this.S.part === 4 ? [] : this.men.filter((m) => m.d < 140); this.pt -= dt;
    if (this.pt <= 0 && men.length) { this.pt = 0.11 / Math.min(2, men.length); const m = pick(men), q = P[(this.pi = (this.pi + 1) % P.length)]; q.t = 15; q.p.set(m.pos.x + rand(-0.6, 0.6), m.pos.y + m.y0 + 1, m.pos.z + rand(-0.6, 0.6)); q.s = rand(0, 6); }
    P.forEach((q, i) => { if (q.t > 0) { q.t -= dt; const w = Math.sin(this.t * 0.8 + q.s) * 0.5; q.p.x += (wx * 4.4 + wz * w) * dt; q.p.z += (wz * 4.4 - wx * w) * dt; q.p.y = damp(q.p.y, T.heightAt(q.p.x, q.p.z) + 1 + Math.sin(q.s) * 0.4, 2, dt); const d = q.p.distanceTo(this.pos), k = clamp(q.t / 4, 0, 1) * clamp((15 - q.t) / 1, 0, 1) * clamp(1.25 - d / 48, 0, 1) * 0.42; A.position.setXYZ(i, q.p.x, q.p.y, q.p.z); A.color.setXYZ(i, k, k * 0.42, k * 0.08); } else A.color.setXYZ(i, 0, 0, 0); }); A.position.needsUpdate = A.color.needsUpdate = true;
  }
  fx(dt) { if (this.ft > 0) { this.ft -= dt; if (this.ft <= 0) this.flash1.visible = this.tr.visible = false; } if (this.dt > 0) { this.dt -= dt; this.dirt.scale.addScalar(dt * 3); this.dirt.position.y += dt; if (this.dt <= 0) this.dirt.visible = false; } }
  view(dt) { // over the deer's shoulder
    const g = this.g, p = g.player, cam = g.camera, four = this.S.part === 4, D = (this.cdist = damp(this.cdist, four ? lerp(3.1, 1.9, this.eye || 0) : this.lie > 0.5 ? 3.4 : this.speed > 7 ? 5.4 : 4.3, 3, dt)), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw), side = four ? 0.8 : 0.5, cp = Math.cos(p.pitch), y = this.pos.y + lerp(1.55, 0.95, this.lie);
    const t = _a.set(this.pos.x + rx * side, y, this.pos.z + rz * side), w = _b.set(t.x + Math.sin(p.yaw) * cp * D, t.y - Math.sin(p.pitch) * D, t.z + Math.cos(p.yaw) * cp * D), h = g.physics.segment(t, w, { trees: true, terrain: false }); if (h !== null) w.lerpVectors(t, w, Math.max(0.25, h - 0.06)); const gy = g.terrain.heightAt(w.x, w.z) + 0.3; if (w.y < gy) w.y = gy; cam.position.copy(w); cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ'); if (four && !this.failing) { cam.fov = lerp(62, 30, this.eye || 0); cam.updateProjectionMatrix(); } g.camView = 1;
  }
  hud() {
    const g = this.g, S = this.S, p = g.player, show = g.playing && !g.modal; let R = this.ring; if (!R) { R = this.ring = document.createElement('div'); R.id = 'senses'; for (let i = 0; i < 5; i++) R.append(document.createElement('i')); document.body.append(R); } R.style.display = show && !this.failing && S.part !== 4 ? 'block' : 'none'; const wx = Math.sin(g.weather.windDir), wz = Math.cos(g.weather.windDir);
    [...R.children].forEach((e, i) => { const m = this.men[i]; if (!m || !(m.d < 150)) { e.style.opacity = 0; return; } const dx = m.pos.x - this.pos.x, dz = m.pos.z - this.pos.z, a = Math.atan2(dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw), -dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw)), smell = m.d < 75 && (-dx * wx - dz * wz) / m.d > 0.72, red = m.aware > 0.34 && m.los, heard = m.heard > 0 && m.d < (this.speed < 0.4 ? 110 : 40); e.style.transform = `rotate(${a}rad)`; e.style.opacity = red ? 1 : smell ? clamp(1.1 - m.d / 90, 0.3, 0.9) : heard ? 0.75 : 0; e.className = red ? (m.mode === 'aim' ? 'red aim' : 'red') : smell ? 'smell' : 'hear'; e.style.setProperty('--w', `${red ? 12 + m.aware * 14 : 13}deg`); });
    if (!show) return this.bar(null); if (S.part === 4) return this.bar(this.failing || this.low ? null : `<span class="${this.on4 ? '' : 'hot'}">👁 ${this.on4 ? 'HOLD IT' : 'LOOK AT HIS EYES'}<b><i style="width:${this.eye * 100}%;background:#ffd76a"></i></b></span><span>TRIGGER<b><i style="width:${this.risk * 100}%;background:#ff5a3a"></i></b></span>`);
    const seen = Math.max(0, ...this.men.filter((m) => m.los || m.mode === 'aim').map((m) => m.aware)), word = seen >= 1 ? 'RUN!' : seen > 0.34 ? 'HE SEES SOMETHING' : this.down ? 'HIDDEN' : this.speed > 7 ? 'LOUD' : this.speed < 0.3 ? 'STILL' : 'QUIET'; this.bar(`<span>${NAMES[S.part]}</span>${NEED[S.part] && this.ph !== 'drink' ? `<span>🌿 ${this.ate}/${NEED[S.part]}</span>` : ''}<span class="${seen > 0.34 ? 'hot' : ''}">${word}</span><span>LEGS<b><i style="width:${this.wind}%;background:${this.tired ? '#ff7a4a' : '#8fd07a'}"></i></b></span>`);
  }
  // ================================================================ morning
  morning() {
    const g = this.g, T = g.terrain, [X, Z] = CAMP; if (g.player.vehicle) g.vehicles.exit(true); g.regions?.setAt('A'); this.begin(); this.to(7.2); g.weather.setType('clear', true); this.site(false); g.player.teleport(X - 1.6, Z - 0.6, -2.35); g.player.pitch = -0.12; this.white(0, 3); const M = this.mats();
    const b = buildQuadruped({ ...SPECIES.whitetail.q, coat: 'winter', antlers: 'deer', antlerScale: 1.25 }), at = this.free(X + 7.5, Z + 6.5); b.scale.setScalar(1.1); this.group.add(b); this.buck = { m: b, st: { alert: true }, pos: at, yaw: Math.atan2(X - 1.6 - at.x, Z - 0.6 - at.z), v: 0 }; b.position.copy(at); b.rotation.y = this.buck.yaw;
    const w = this.put(new THREE.CylinderGeometry(0.018, 0.024, 0.13, 10), M.bark, X + 1.9, T.heightAt(X + 1.9, Z + 1.2) + 0.45, Z + 1.2, Math.PI / 2, 0, 0.6); w.castShadow = true; this.sub('Morning. The fire is cold, and Amos is gone.', 4); this.after(5, () => this.sub('There is mud on your hands.', 4)); this.after(10, () => this.sub('He is still looking at you.', 4));
    this.spot(new V3(X + 1.9, T.heightAt(X + 1.9, Z + 1.2) + 0.6, Z + 1.2), 'Pick up the little wooden whistle [E]', () => this.talk('A note, under the whistle', [
      ['Old Amos', '"You slept clean through opening day, Boss. Some people do. This was my granddad\'s whistle. Blow it, and stand still. They will know you now. - Amos"', 'Keep the whistle.']], () => this.finish()), 2.8);
  }
  leave(dt) { const b = this.buck; if (!b) return; const T = this.g.terrain, near = this.near(b.pos, 5.2) || this.story.t > 70; if (near) b.go = true; b.v = damp(b.v, b.go ? 8 : 0, 2, dt); if (b.go) b.yaw += clamp(wrapAngle(1.2 - b.yaw), -3 * dt, 3 * dt); b.pos.x += Math.sin(b.yaw) * b.v * dt; b.pos.z += Math.cos(b.yaw) * b.v * dt; if (b.v > 0.2) this.g.physics.resolve(b.pos, 0.4, 1.2); b.pos.y = T.heightAt(b.pos.x, b.pos.z); b.st.speed = b.v; b.st.alert = !b.go; b.st.tailUp = b.go; b.m.position.copy(b.pos); b.m.rotation.y = b.yaw; b.m.visible = b.pos.distanceTo(this.g.player.pos) < 160; animateRig(b.m, b.st, dt); }
  finish() {
    this.win({ pay: 50000, buckle: 'buckle_spared', items: [['deer_whistle', 1]], text: ['You looked him in the eye until he let you go. Or you let yourself go. You are still not sure which.', 'The woods wanted one back. They only wanted to borrow you.'], more: 'Blow the deer whistle like any other call (F). For a few minutes every deer around will let you walk right up to it.' });
  }
}
