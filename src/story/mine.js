// Chapter 2, "The Voice in the Mine". Danny calls for help on a radio that has been dead for a week. You go down the old mine after him, with a
// headlamp that keeps dying and something that only moves in the dark. There are two Dannys down there; you pick one, and you ride out in a mine cart
// through what turns out not to be a mine at all. Then Greg tells you where Danny has been all day.
//   on foot: `main` is the way in, metres from the entrance. A the office, B the crossing, C where the two Dannys are, D the cart
//   the ride: one long line of track with three forks. Each fork has a short wrong way with a wall at the end
import * as THREE from 'three';
import { Chapter } from './chapter.js';
import { Place } from './place.js';
import { Cave, rockMat } from './cave.js';
import { warmCreatures } from '../entities/monsterBody.js';
import { Creature } from '../entities/creature.js';
import { buildHuman, animateHuman } from '../entities/human.js';
import { Tex, worldTex } from '../core/textures.js';
import { clamp, damp, lerp, rand, pick, smoothstep, wrapAngle } from '../core/utils.js';

const V3 = THREE.Vector3, PORTAL = [-1000, -966], CAR = [-1006, -930];
const MAIN = [[0, 0], [0, -24], [7, -42], [10, -58], [-4, -78], [-24, -90], [-48, -86], [-40, -106], [-30, -126], [-28, -146]], RUN = [[-28, -146], [-44, -162], [-66, -168], [-84, -160], [-94, -150]], LOST = [[-48, -86], [-62, -100], [-78, -104]];
const A = MAIN[3], B = MAIN[6], C = MAIN[9], D = RUN[4];
export const DANNY = { skin: 0xe2b394, hair: 0x8a4a1e, shirt: 0xb8862a, shirt2: 0x3a2a14, shirtTex: 'plaid', pants: 0x3c4a5e, boots: 0xd8d2c4, face: 3, eyes: 0x3a7ab8, stubble: 0.1, scale: 0.98 };
const ASK = [
  ['What is your uncle\'s name?', ['Walt. He runs the general store in Whistle Stop.', 'Uncle Walt. Everybody knows Uncle Walt.'], ['Walt! Uncle Walt. With the store.', 'Walt. He has a store. He misses me.']],
  ['What did you hide in your boot?', ['The memory card! From the smashed camera. It had GREG written on it.', 'Greg\'s memory card. I shoved it down in the toe.'], ['My... money. So nobody could take it.', 'My foot. That is where feet go.']],
  ['What did you write in your notebook on night 3?', ['That something walked around my tent and said my name. In Uncle Walt\'s voice.', 'That it used Uncle Walt\'s voice. Boss, that thing over there uses voices!'], ['That I was happy. That I wanted everybody to come up here and see me.', 'That the woods are nice. That you should come. Alone.']],
  ['Where are your shoes?', ['I ran out of my tent in my socks. My feet are freezing, Boss.', 'I lost them up at the camp. I have been in my socks this whole time.'], ['Shoes. Yes. I should have those.', 'Do you need shoes? I can have shoes.']],
];
const LEN = (P) => { const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return s; };
const along = (P, S, s) => { let i = 1; while (i < P.length - 1 && S[i] < s) i++; const t = clamp((s - S[i - 1]) / (S[i] - S[i - 1]), 0, 1); return [lerp(P[i - 1][0], P[i][0], t), lerp(P[i - 1][1], P[i][1], t)]; };
const nearest = (P, S, x, z) => { let best = 1e9, at = 0; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) { best = d; at = lerp(S[i - 1], S[i], t); } } return [at, best]; };
const MS = LEN(MAIN), RS = LEN(RUN), sA = MS[3], sB = MS[6], sC = MS[9];

// ------------------------------------------------------------------ the track of the ride: length, turn (degrees, left is plus), climb
const LEGS = [[34, 0, -1], [30, -40, -2], [36, 10, -3], /* fork 1: left */ [20, 28, 0], [40, 20, -2], [34, -46, -2], [30, 0, -2], /* fork 2: right */ [20, -28, 0], [34, -24, -2], [26, 14, 0], [78, 0, 0] /* the bedroom */, [26, 16, 1], [30, 26, 4], /* fork 3: right */ [20, -28, 1], [44, -10, 9], [46, 0, 8]];
const FORKS = [{ leg: 3, way: 1 }, { leg: 7, way: -1 }, { leg: 13, way: -1 }], BED = 10, BEAMS = [[1, 0.55], [5, 0.5], [6, 0.7], [8, 0.6], [12, 0.45]]; // beams: leg, how far along
export function layTrack() {
  const step = 1, T = { p: [], h: [], forks: [], legs: [] }; let x = D[0], y = 0, z = D[1], a = Math.PI / 2 + 0.25; // heading: 0 looks to -z, plus turns left (to -x)
  const run = (out, st, [len, deg, up]) => { const n = Math.round(len / step), da = deg * Math.PI / 180; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, w = 6 * u * (1 - u); st.a += da / n * w; st.x -= Math.sin(st.a) * step; st.z -= Math.cos(st.a) * step; st.y += up / n * w; out.p.push([st.x, st.y, st.z]); out.h.push(st.a); } };
  const st = { x, y, z, a }; T.p.push([x, y, z]); T.h.push(a);
  LEGS.forEach((L, i) => { const f = FORKS.find((q) => q.leg === i); T.legs.push(T.p.length); if (f) { const w = { p: [], h: [] }, s2 = { ...st }; run(w, s2, [L[0], -L[1], 0]); run(w, s2, [20, -L[1] * 0.3, 0]); T.forks.push({ at: T.p.length, way: f.way, wrong: w }); } run(T, st, L); });
  T.legs.push(T.p.length); const i = T.legs[BED] + 39; T.bed = T.p[i]; T.bedH = T.h[i]; T.n = T.p.length; return T;
}

export class Mine extends Chapter {
  constructor(story) { super(story, 2, 'The Voice in the Mine'); this.lampK = 1; this.taps = 0; }

  // ================================================================ out in the world
  get goal() {
    const s = this.step; if (this.place?.on) return { text: this.task || 'Find Danny' };
    if (s === 'mine') return { x: PORTAL[0], z: PORTAL[1] + 4, text: this.S.part ? 'Go back into the old mine' : 'Find Danny in the old mine (behind the logging camp)' };
    if (s === 'home') return { x: 40, z: 200, text: 'Go inside Corlanes and talk to Greg' }; return null;
  }
  offer(end) {
    const g = this.g; return { label: '⭐ STORY: Greg, what is that noise? (Start chapter 2)', fn: () => { this.burst({ dur: 1.4, f: 1800, q: 0.6, gain: 0.12, attack: 0.05 }); this.talk('Chapter 2: The Voice in the Mine', [
      ['The radio', '*crackle* ...hello? Hello? Can anybody hear me? This is Danny. I am in the old mine. Behind the logging camp. My light is... my light is going out. Please.', 'Danny?!'],
      ['Greg', 'That is Danny\'s voice. But Boss... that radio on the shelf there is the one he talks to me on. His batteries died a week ago. I know, because I sold him the wrong ones.'],
      ['The radio', '*crackle* It is so dark in here. Is somebody coming? Come and get me. Come by yourself.', 'I am on my way, Danny.'],
      ['Greg', 'I do not like this one bit. Here, take my good headlamp. If it flickers, give it a smack. And Boss? The old boys who dug that mine had one rule. Never let your light go out.', 'I will bring him home. (Start chapter 2)']], () => { end(); this.start(); }); } };
  }
  start() { const g = this.g; g.stats.story = { ...(this.S || {}), ch: 2, step: 'mine', part: 0, done: Math.max(1, this.S?.done || 0) }; if (!g.inventory.has('headlamp')) g.inventory.add('headlamp'); this.snd('heartbeat'); this.story.card('CHAPTER 2', 'The Voice in the Mine'); this.go('mine', 'Drive up to the old logging camp and find the mine behind it'); }
  gregSays(end) {
    if (this.step === 'home') return { label: '⭐ STORY: I got Danny out of the mine!', fn: () => { end(); this.twist(); } };
    return { label: '⭐ STORY: Any word from Danny?', fn: () => this.greg('He called again. He just keeps saying it is dark. The mine is up behind the old logging camp, on the Trapline. Same place you found the tent. Hurry, Boss.', [{ label: 'I am on it.', fn: () => { this.S.hold = false; end(); } }, this.S.hold ? null : { label: 'Later. (Hide the yellow !)', fn: () => { this.S.hold = true; end(); } }]) };
  }
  greet() { return this.step === 'home' ? 'Greg: Boss! You are white as a sheet. What happened up there?' : null; }

  // the old portal in the hillside behind the camp
  build() {
    this.end(); if (this.step === 'home') return this.atStore(); if (this.step !== 'mine') return; const g = this.g, T = g.terrain, G = this.begin(), M = this.mats(), y = T.heightAt(PORTAL[0], PORTAL[1] + 3), q = new THREE.Group(); q.position.set(PORTAL[0], y, PORTAL[1]); G.add(q); this.door = q;
    const put = (geo, m, x, yy, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, yy, z); o.rotation.set(rx, ry, rz); o.castShadow = true; o.receiveShadow = true; q.add(o); return o; }, box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    put(box(5.6, 5.2, 7), M.stone, 0, 1.5, -4.2); // the face it is dug into
    for (let i = 0; i < 26; i++) { const a = i * 2.4, s = 0.5 + (i * 7 % 10) * 0.1, side = i % 2 ? 1 : -1; put(new THREE.DodecahedronGeometry(s), M.stone, side * (2.1 + (i % 5) * 0.42), (i % 7) * 0.62 - 0.1, -0.9 + Math.sin(a) * 0.7, a, a * 2, a * 3); } for (let i = 0; i < 12; i++) put(new THREE.DodecahedronGeometry(0.6 + (i % 4) * 0.16), M.stone, -3 + i * 0.55, 3.75 + Math.sin(i * 1.7) * 0.35, -1.1 - (i % 3) * 0.3, i, i * 2, i);
    const hole = put(new THREE.PlaneGeometry(2.7, 2.95), new THREE.MeshBasicMaterial({ color: 0x010101 }), 0, 1.45, -0.62); hole.castShadow = false;
    for (const s of [-1, 1]) { put(box(0.34, 3.2, 0.34), M.beam, s * 1.5, 1.5, -0.35, 0, 0, s * 0.04); put(box(0.2, 1.5, 0.2), M.beam, s * 1.12, 2.55, -0.36, 0, 0, s * 0.78); } put(box(3.9, 0.4, 0.42), M.beam, 0, 3.2, -0.35, 0, 0, 0.02);
    for (const [x, yy, r] of [[-0.75, 2.1, 0.5], [0.95, 0.5, -0.3]]) put(box(1.9, 0.2, 0.05), M.plank, x, yy, -0.14, 0, 0, r); put(box(1.5, 0.2, 0.05), M.plank, -0.5, 0.05, 1.1, 0.1, 0.5, 0.05); put(box(1.2, 0.2, 0.05), M.plank, 0.9, 0.05, 1.7, 0, -0.8, 0.05); // the boards somebody pulled off. From the inside
    const sign = put(new THREE.PlaneGeometry(1.7, 0.56), new THREE.MeshStandardMaterial({ map: Tex.sign('DANGER', { sub: 'OLD MINE · KEEP OUT', bg: '#d8c49a', fg: '#8a1a10', border: '#8a1a10' }), roughness: 0.9 }), 0.1, 3.72, -0.05, 0, 0, -0.05); sign.castShadow = false;
    for (const s of [-1, 1]) put(box(0.07, 0.09, 9), M.rail, s * 0.36, 0.1, 3.7); for (let i = 0; i < 11; i++) put(box(1.15, 0.08, 0.17), M.plank, 0, 0.03, -0.4 + i * 0.8, 0, (i % 3 - 1) * 0.04); q.add(this.cart(M, 2.7, 4.6, 0.5)); q.scale.setScalar(1.3); this.lantern(M, q, 1.05, 2.5, 0.05); this.portalLamp = { name: 'story', pts: [new V3(PORTAL[0] + 1.3, y + 3.1, PORTAL[1] + 0.5)], color: 0xffa040, intensity: 9, dist: 14 };
    this.spot(new V3(PORTAL[0], y, PORTAL[1] + 1.2), () => `${this.S.part ? 'Go back into' : 'Go into'} the mine [E]`, () => this.enter(), 3);
    warmCreatures(g, ['skinwalker', 'giant']); // the first tunnels are dug while you walk up
  }
  mats() {
    if (this.M) return this.M; const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, ...o }), wood = (c, u = 1, v = 1) => { const t = worldTex('wood').clone(), n = worldTex('wood_n').clone(); for (const q of [t, n]) { q.repeat.set(u, v); q.needsUpdate = true; } return std(c, { map: t, normalMap: n }); };
    return (this.M = { beam: wood(0x8a7058, 0.4, 1), plank: wood(0x9a8468, 1, 0.25), rail: std(0x7a6658, { roughness: 0.5, metalness: 0.25 }), iron: std(0x5a4a40, { roughness: 0.7, metalness: 0.2 }), rust: std(0x7a4426, { roughness: 0.85, metalness: 0.25 }), stone: rockMat(0x5c564e), dark: std(0x14110e), paper: std(0xe0d6ba), red: std(0xa02a1c), green: std(0x4a5a3c), glass: std(0xffb050, { emissive: 0xff9a30, emissiveIntensity: 2.2, roughness: 0.3 }), rock: rockMat(0x857a6e, 0.4), bone: std(0xcfc3a4) });
  }
  cart(M, x, z, yaw, y = 0.1) { // an ore cart, open at the top
    const c = new THREE.Group(), put = (geo, m, a, b, d, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(a, b, d); o.rotation.set(rx, ry, rz); o.castShadow = true; c.add(o); return o; }, box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    put(box(1.02, 0.06, 1.7), M.iron, 0, 0.42, 0); for (const s of [-1, 1]) { put(box(0.045, 0.62, 1.75), M.rust, s * 0.56, 0.75, 0, 0, 0, -s * 0.12); put(box(0.07, 0.07, 1.82), M.iron, s * 0.605, 1.07, 0); put(box(1.14, 0.62, 0.045), M.rust, 0, 0.75, s * 0.88, s * 0.1); put(box(1.28, 0.07, 0.07), M.iron, 0, 1.07, s * 0.92); for (const e of [-0.5, 0, 0.5]) put(box(0.02, 0.6, 0.05), M.iron, s * 0.59, 0.76, e * 1.4, 0, 0, -s * 0.12); for (const e of [-1, 1]) { const w = put(new THREE.CylinderGeometry(0.19, 0.19, 0.07, 18), M.rail, s * 0.36, 0.24, e * 0.52); w.rotation.z = Math.PI / 2; put(new THREE.CylinderGeometry(0.23, 0.23, 0.02, 18), M.rail, s * 0.315, 0.24, e * 0.52, 0, 0, Math.PI / 2); } }
    put(box(0.12, 0.12, 2.1), M.iron, 0, 0.33, 0); c.position.set(x, y, z); c.rotation.y = yaw; return c;
  }
  lantern(M, to, x, y, z) { const l = new THREE.Group(), cyl = (a, b, h, m, yy) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 12), m); o.position.y = yy; l.add(o); }; cyl(0.07, 0.085, 0.05, M.iron, -0.11); cyl(0.05, 0.06, 0.15, M.glass, 0); cyl(0.03, 0.075, 0.06, M.iron, 0.1); const h = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.006, 6, 18), M.iron); h.position.y = 0.16; l.add(h); l.position.set(x, y, z); to.add(l); return l; }

  // ================================================================ digging. part 0: the tunnels you walk in. part 1: the ride
  dig(part, all) {
    const g = this.g, M = this.mats(); if (!this.place) {
      const tube = (P, r, h, y = 0) => P.slice(1).map((b, i) => ({ a: [P[i][0], y, P[i][1]], b: [b[0], y, b[1]], r, h })), room = ([x, z], r, h) => ({ a: [x - 0.6, 0, z], b: [x + 0.6, 0, z], r, h }); this.walk = [...tube(MAIN, 1.95, 3.1), ...tube(RUN, 2.1, 3.3), ...tube(LOST, 1.8, 2.9), room(A, 5.4, 4.2), room(B, 5, 4.4), room(C, 8.2, 6.4), room(D, 5, 4.6), room(LOST[2], 3, 3)];
      const T = (this.track = layTrack()), t2 = [], every = (P, n, r, h) => { for (let i = 0; i < P.length - 1; i += n) { const a = P[i], b = P[Math.min(i + n, P.length - 1)]; t2.push({ a: [...a], b: [...b], r, h }); } };
      every(T.p, 6, 2.15, 3.5); for (const f of T.forks) every([T.p[f.at - 1], ...f.wrong.p], 6, 2.15, 3.5); t2.push({ ball: [T.bed[0], T.bed[1] - 2, T.bed[2]], r: 34 }); const feet = new Cave(this.walk), all = new Cave([...this.walk, ...t2]); // one cave, so the tunnels open into each other
      this.block = null; this.place = new Place(g, { x: -900, y: 760, z: -850, look: { fog: 0x060504, density: 0.05, sky: 0.05, env: 0.03, exposure: 1.5 }, keep: (p, r) => { feet.keep(p, r); if (this.block) { const [x, z, R] = this.block, d = Math.hypot(p.x - x, p.z - z); if (d < R) { p.x = x + (p.x - x) / (d || 1) * R; p.z = z + (p.z - z) / (d || 1) * R; } } } });
      this.rock = [new THREE.Group(), new THREE.Group()]; for (const q of this.rock) this.place.group.add(q); const near = new Set(feet.blocks().map(String)); this.todo = [[], []]; for (const b of all.blocks()) this.todo[near.has(String(b)) ? 0 : 1].push([all, b]); this.furnish(M);
    }
    const Q = this.todo[part], t0 = performance.now(); while (Q.length && (all || performance.now() - t0 < 5)) { const [c, b] = Q.pop(), m = c.mesh(b, M.rock); if (m) this.place.add(m, this.rock[part]); } return !Q.length;
  }
  sweep(P, off, up, r, mat) { // a rail
    const pts = P.map(([x, y, z], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return new V3(x - (b[2] - a[2]) / l * off, y + up, z + (b[0] - a[0]) / l * off); }), n = pts.length, pos = [], ix = [], nor = [];
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, sx = -(b.z - a.z) / l, sz = (b.x - a.x) / l; for (const [s, h, q] of [[-1, -1, -1], [-1, 1, -1], [-1, 1, 0], [1, 1, 0], [1, 1, 1], [1, -1, 1]]) { pos.push(p.x + sx * s * r, p.y + h * r * 1.4, p.z + sz * s * r); nor.push(sx * q, q ? 0.1 : 1, sz * q); } if (i) for (const k of [0, 2, 4]) { const o = i * 6 + k, u = o - 6; ix.push(u, u + 1, o, u + 1, o + 1, o); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m;
  }
  many(geo, mat, list) { const im = new THREE.InstancedMesh(geo, mat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new V3(), p = new V3(); list.forEach(([x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1], i) => im.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), s.set(sx, sy, sz)))); im.frustumCulled = false; return im; }
  furnish(M) {
    const P = this.place, T = this.track, foot = (this.foot = new THREE.Group()), ride = (this.ride = new THREE.Group()), box = (w, h, d) => new THREE.BoxGeometry(w, h, d); const put = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, to = foot) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); to.add(o); return o; };
    // timbers: two posts and a beam, every few metres, some of them leaning
    const posts = [], tops = [], frame = (x, y, z, yaw, w, h, n) => { for (const s of [-1, 1]) posts.push([x + Math.cos(yaw) * s * w, y + h / 2, z - Math.sin(yaw) * s * w, yaw, 0, s * 0.05 + ((n * 7) % 5 - 2) * 0.012, 1, h, 1]); tops.push([x, y + h, z, yaw, 0, ((n * 3) % 5 - 2) * 0.012, w * 2.3, 1, 1]); }; let n = 0;
    for (const [L, S, w, h] of [[MAIN, MS, 1.42, 2.45], [RUN, RS, 1.5, 2.6], [LOST, LEN(LOST), 1.3, 2.3]]) for (let s = 4; s < S[S.length - 1] - 3; s += 5.5) { const [x, z] = along(L, S, s), [x2, z2] = along(L, S, s + 0.5); if ([A, B, C, D, LOST[2]].some(([a, b], i) => Math.hypot(a - x, b - z) < [6.5, 6, 9.5, 6, 3.5][i])) continue; frame(x, 0, z, Math.atan2(-(x2 - x), -(z2 - z)), w, h, n++); }
    foot.add(this.many(box(0.22, 1, 0.22), M.beam, posts), this.many(box(1, 0.24, 0.26), M.beam, tops)); posts.length = tops.length = 0;
    // rails and sleepers down the main tunnel
    const line = (Q, S, a, b) => { const o = []; for (let s = a; s <= b; s += 1) { const [x, z] = along(Q, S, s); o.push([x, 0, z]); } return o; }, ties = []; const rails = (Q, to) => { to.add(this.sweep(Q, 0.36, 0.13, 0.035, M.rail), this.sweep(Q, -0.36, 0.13, 0.035, M.rail)); }; const w1 = line(MAIN, MS, 0, sC - 10), w2 = line(RUN, RS, 14, RS[4]); rails(w1, foot); rails(w2, foot);
    for (const L of [w1, w2]) for (let i = 1; i < L.length; i++) ties.push([L[i][0], 0.05, L[i][2], Math.atan2(-(L[i][0] - L[i - 1][0]), -(L[i][2] - L[i - 1][2])) + ((i * 5) % 7 - 3) * 0.02]); foot.add(this.many(box(1.12, 0.08, 0.16), M.plank, ties)); ties.length = 0;
    const stones = []; for (let s = 2; s < sC; s += 0.7) { const [x, z] = along(MAIN, MS, s), a = s * 9.7, r = 1.1 + (s * 13 % 5) * 0.12; stones.push([x + Math.cos(a) * r, 0.02, z + Math.sin(a) * r, a, a, a, 0.05 + (s * 3.3 % 1) * 0.16, 0.05 + (s * 1.7 % 1) * 0.12, 0.05 + (s * 2.9 % 1) * 0.16]); } foot.add(this.many(new THREE.DodecahedronGeometry(1), M.rock, stones));
    // A: the old office. A table, a lunch box, and Danny's radio
    { const [x, z] = A; put(box(1.5, 0.06, 0.8), M.plank, x + 1.8, 0.8, z - 1.6, 0, 0.3); for (const [a, b] of [[-0.6, -0.3], [0.6, -0.3], [-0.6, 0.3], [0.6, 0.3]]) put(box(0.07, 0.8, 0.07), M.beam, x + 1.8 + a, 0.4, z - 1.6 + b - a * 0.3); put(box(0.28, 0.16, 0.2), M.green, x + 1.35, 0.91, z - 1.5, 0, 0.5); const r = put(box(0.075, 0.2, 0.045), M.dark, x + 2.0, 0.856, z - 1.6, Math.PI / 2, 0, 0.6); put(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), M.dark, x + 2.12, 0.856, z - 1.7, Math.PI / 2, 0, 0.6); put(box(0.21, 0.005, 0.29), M.paper, x + 1.7, 0.835, z - 1.75, 0, 0.2); this.lantern(M, foot, x + 1.8, 2.3, z - 1.6); put(new THREE.CylinderGeometry(0.004, 0.004, 1.8, 4), M.dark, x + 1.8, 3.3, z - 1.6); this.lampA = P.lamp(x + 1.8, 2.15, z - 1.6, 0xffa040, 13, 14); this.radioAt = r; put(box(0.6, 0.5, 0.6), M.plank, x - 2.6, 0.25, z - 1.8, 0, 0.4); put(box(0.5, 0.45, 0.5), M.plank, x - 2.3, 0.72, z - 1.8, 0, 0.9); for (const [a, b] of [[-3, 1.6], [-2.4, 2.1]]) put(new THREE.CylinderGeometry(0.28, 0.28, 0.8, 16), M.rust, x + a, 0.4, z + b); for (let i = 0; i < 3; i++) { put(new THREE.CylinderGeometry(0.018, 0.018, 1.1, 7), M.plank, x + 3.7, 0.55, z + 0.4 + i * 0.35, 0.1 * i, 0, 0.28); const h = put(box(0.05, 0.05, 0.6), M.iron, x + 3.55, 1.08, z + 0.4 + i * 0.35, 0.3); h.rotation.y = 0.4 * i; } }
    // what somebody scratched on the wall
    const scratch = (lines, x, y, z, yaw, w) => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const q = c.getContext('2d'); q.textAlign = 'center'; q.lineCap = 'round'; lines.forEach((t, i) => { q.font = 'italic 900 58px "Comic Sans MS","Segoe Script",cursive'; for (const [dx, dy, col] of [[3, 3, 'rgba(0,0,0,.8)'], [0, 0, 'rgba(226,214,190,.92)']]) { q.fillStyle = col; q.save(); q.translate(256 + dx, 78 + i * 74 + dy); q.rotate((i % 2 ? 1 : -1) * 0.03); q.fillText(t, 0, 0); q.restore(); } }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = put(new THREE.PlaneGeometry(w, w / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 1, depthWrite: false }), x, y, z, 0, yaw); m.renderOrder = 2; };
    const board = (lines, s, side, L = MAIN, S = MS) => { const [x, z] = along(L, S, s), [x2, z2] = along(L, S, s + 1), a = Math.atan2(-(x2 - x), -(z2 - z)), px = x + Math.cos(a) * side * 1.25, pz = z - Math.sin(a) * side * 1.25, yaw = a - side * 0.75; put(box(1.5, 0.75, 0.05), M.plank, px, 1.55, pz, 0, yaw, side * 0.04); scratch(lines, px + Math.sin(yaw) * 0.04, 1.55, pz + Math.cos(yaw) * 0.04, yaw, 1.45); for (const e of [-0.6, 0.6]) put(box(0.07, 1.6, 0.05), M.beam, px + Math.cos(yaw) * e - Math.sin(yaw) * 0.05, 0.8, pz - Math.sin(yaw) * e - Math.cos(yaw) * 0.05, 0, yaw); };
    board(['IT ONLY MOVES', 'IN THE DARK'], sA + 9, 1); board(['IT SOUNDS LIKE', 'YOUR FRIENDS'], 27, 1, LOST, LEN(LOST)); board(['ASK IT ABOUT', 'THE BOOT'], sC - 14, -1);
    // the lost end of the side tunnel: bones and a row of old hats
    { const [x, z] = LOST[2]; for (let i = 0; i < 14; i++) put(new THREE.CapsuleGeometry(0.03, 0.3 + (i % 3) * 0.1, 3, 6), M.bone, x - 1.2 + Math.cos(i * 2.3) * 0.8, 0.06 + (i % 3) * 0.05, z + Math.sin(i * 2.3) * 0.8, 1.57, i, i * 0.7); for (let i = 0; i < 5; i++) { put(new THREE.SphereGeometry(0.14, 14, 8, 0, 7, 0, 1.6), i === 4 ? M.red : M.rust, x - 0.8 + i * 0.36, 0.05, z - 1.9, 0, i); } }
    // C: one lamp still burning, over the two of them
    { const [x, z] = C; put(new THREE.CylinderGeometry(0.004, 0.004, 3, 4), M.dark, x, 4.9, z - 3); this.lantC = this.lantern(M, foot, x, 3.3, z - 3); this.lampC = P.lamp(x, 3.1, z - 2.6, 0xffb060, 26, 20); for (let i = 0; i < 9; i++) { const a = 2 + i * 0.6; put(new THREE.DodecahedronGeometry(0.4 + (i % 3) * 0.25), M.rock, x + Math.cos(a) * 6.6, 0.15, z + Math.sin(a) * 6.6, i, i, i); } }
    { const [x, z] = D; this.lantern(M, foot, x + 1.6, 2.6, z - 1.6); this.lampD = P.lamp(x + 1.4, 2.5, z - 1.4, 0xffa040, 16, 16); put(box(0.14, 2.9, 0.14), M.beam, x + 1.6, 1.4, z - 1.75); const s = put(new THREE.PlaneGeometry(1.5, 0.5), new THREE.MeshStandardMaterial({ map: Tex.sign('WAY OUT', { bg: '#d8c49a', fg: '#2a2a20', border: '#2a2a20' }), roughness: 1 }), x + 1.5, 1.9, z - 1.6, 0, 0.3); s.material.side = THREE.DoubleSide; }
    this.fall = new THREE.Group(); { const [x, z] = MAIN[2]; for (let i = 0; i < 34; i++) { const a = i * 2.4, r = Math.sqrt(i / 34) * 2; put(new THREE.DodecahedronGeometry(0.5 + (i % 4) * 0.17), M.rock, x + Math.cos(a) * r, 0.2 + (i % 6) * 0.48 * (1 - r / 3.2), z + Math.sin(a) * r, i, i * 2, i * 3, this.fall); } } this.fall.visible = false; foot.add(this.fall);
    // ---- the ride
    const inBed = (p) => Math.hypot(p[0] - T.bed[0], p[2] - T.bed[2]) < 33; rails(T.p, ride); for (const f of T.forks) rails([T.p[f.at - 1], ...f.wrong.p.slice(0, -4)], ride); const legs = [];
    const tieUp = (P, H, from, to) => { for (let i = from; i < to; i++) { const p = P[i]; ties.push([p[0], p[1] + 0.05, p[2], H[i]]); if (inBed(p)) { if (i % 6 === 0) for (const s of [-1, 1]) legs.push([p[0] + Math.cos(H[i]) * s * 0.75, p[1] - 9, p[2] - Math.sin(H[i]) * s * 0.75, H[i], 0, s * 0.06, 1, 18, 1]); if (i % 3 === 0) tops.push([p[0], p[1] - 0.12, p[2], H[i], 0, 0, 1.9, 1, 1]); } else if (i % 7 === 3 && T.forks.every((f) => Math.abs(i - f.at - 6) > 13 || P !== T.p)) frame(p[0], p[1], p[2], H[i], 1.72, 2.95, n++); } }; tieUp(T.p, T.h, 2, T.n); for (const f of T.forks) tieUp(f.wrong.p, f.wrong.h, 12, f.wrong.p.length - 4);
    ride.add(this.many(box(1.12, 0.08, 0.18), M.plank, ties), this.many(box(0.22, 1, 0.22), M.beam, [...posts, ...legs]), this.many(box(1, 0.24, 0.26), M.beam, tops));
    for (const f of T.forks) { const w = f.wrong, e = w.p[w.p.length - 3], h = w.h[w.h.length - 1]; for (let i = 0; i < 24; i++) put(new THREE.DodecahedronGeometry(0.5 + (i % 4) * 0.2), M.rock, e[0] + Math.cos(h) * ((i % 6) - 2.5) * 0.7, e[1] + Math.floor(i / 6) * 0.75, e[2] - Math.sin(h) * ((i % 6) - 2.5) * 0.7, i, i * 2, i, ride); for (const r of [-0.5, 0.45]) { const p = w.p[w.p.length - 8]; put(box(3.2, 0.24, 0.06), M.plank, p[0], p[1] + 1.4, p[2], 0, h, r, ride).rotation.order = 'YXZ'; } }
    // signs before the forks, and a lantern hung in the right one
    const post = (i, side, text, ok) => { const p = T.p[i], h = T.h[i], x = p[0] + Math.cos(h) * side * 1.35, z = p[2] - Math.sin(h) * side * 1.35, s = put(new THREE.PlaneGeometry(1.5, 0.5), new THREE.MeshStandardMaterial({ map: Tex.sign(text, ok ? { bg: '#d8c49a', fg: '#1a5a2a', border: '#1a5a2a' } : { bg: '#d8c49a', fg: '#8a1a10', border: '#8a1a10' }), roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.12 }), x, p[1] + 1.95, z, 0, h, 0, ride); s.material.emissiveMap = s.material.map; put(box(0.1, 2.2, 0.1), M.beam, x - Math.sin(h) * 0.07, p[1] + 1.1, z - Math.cos(h) * 0.07, 0, h, 0, ride); };
    T.forks.forEach((f, k) => { const i = f.at - 2, W = f.way > 0; post(i, W ? -1 : 1, W ? '◀ OUT' : 'OUT ▶', true); const q = T.p[f.at + 13]; this.lantern(M, ride, q[0], q[1] + 2.6, q[2]); P.lamp(q[0], q[1] + 2.4, q[2], 0xffa040, 18, 18); });
    for (let k = 2; k < T.legs.length - 1; k += 1) if (k !== BED && !FORKS.some((f) => f.leg === k)) { const i = T.legs[k] + 4, p = T.p[i], h = T.h[i], x = p[0] + Math.cos(h) * 1.4, z = p[2] - Math.sin(h) * 1.4; this.lantern(M, ride, x, p[1] + 2.2, z); P.lamp(x - Math.cos(h) * 0.3, p[1] + 2.1, z + Math.sin(h) * 0.3, 0xff9838, 9, 13); }
    this.beams = BEAMS.map(([leg, u]) => { const i = Math.round(T.legs[leg] + (T.legs[leg + 1] - T.legs[leg]) * u), p = T.p[i], h = T.h[i], o = put(box(4.2, 0.34, 0.36), M.beam, p[0], p[1] + 1.62, p[2], 0, h, 0.05, ride); o.rotation.order = 'YXZ'; for (const s of [-1, 1]) { const r = put(box(0.9, 0.12, 0.02), new THREE.MeshStandardMaterial({ color: 0xe8c020, emissive: 0xe8c020, emissiveIntensity: 0.25, roughness: 0.8 }), p[0] + Math.cos(h) * s * 0.7 + Math.sin(h) * 0.19, p[1] + 1.62, p[2] - Math.sin(h) * s * 0.7 + Math.cos(h) * 0.19, 0, h, 0.05, ride); r.rotation.order = 'YXZ'; } return i; });
    // the way out: daylight
    { const p = T.p[T.n - 1], h = T.h[T.n - 1]; this.day = put(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: 0xf4f8ff, fog: false }), p[0], p[1] + 1.6, p[2], 0, h, 0, ride); this.day.material.side = THREE.DoubleSide; this.dayLamp = P.lamp(p[0] + Math.sin(h) * 5, p[1] + 2, p[2] + Math.cos(h) * 5, 0xdfe8ff, 60, 34); }
    { const [x, y, z] = T.bed, h = T.bedH; for (const [a, b, c, v] of [[-12, -12, -14, 420], [-16, 6, 8, 260], [14, -14, 6, 420]]) P.lamp(x + Math.cos(h) * a - Math.sin(h) * c, y + b, z - Math.sin(h) * a - Math.cos(h) * c, 0xff7a3a, v, 60); } // something down there glows
    // things that fall
    this.bits = this.many(new THREE.DodecahedronGeometry(1), M.rock, Array.from({ length: 46 }, () => [0, -999, 0])); this.bit = Array.from({ length: 46 }, () => ({ p: new V3(0, -999, 0), v: new V3(), s: 0, a: 0, on: false })); P.group.add(this.bits); this.nb = 0;
    this.car = this.cart(M, 0, 0, 0, 0); this.car2 = this.cart(M, 0, 0, 0, 0); this.lantern(M, this.car, 0.56, 1.02, -0.98).scale.setScalar(0.75); ride.add(this.car, this.car2); P.add(foot); P.add(ride); this.bits.layers.set(10); foot.visible = ride.visible = false;
  }
  who(look = DANNY) { const m = buildHuman(look); m.traverse((o) => { if (o.isMesh) { o.castShadow = false; if (o.name === 'person') o.layers.set(10); } }); this.place.group.add(m); return { m, st: { speed: 0 }, yaw: 0 }; }
  beast(id) { const C = new Creature(id), on = () => { for (const m of Object.values(C.mesh)) m.frustumCulled = false; C.group.traverse((o) => o.layers.set(10)); }; this.place.group.add(C.group); C.group.visible = false; C.ready ? on() : (C.onready = on); return C; }
  bitsFrom(x, y, z, n, spread = 1.4, s = 0.35) { for (let i = 0; i < n; i++) { const b = this.bit[this.nb = (this.nb + 1) % this.bit.length]; b.p.set(x + rand(-1, 1) * spread, y + rand(-0.3, 0.5), z + rand(-1, 1) * spread); b.v.set(rand(-0.6, 0.6), rand(-3, 0), rand(-0.6, 0.6)); b.s = rand(0.3, 1.3) * s; b.a = rand(0, 6); b.floor = y - 3.2; b.on = true; } }

  // ================================================================ down the mine
  enter() {
    const g = this.g, S = this.S; if (this.going) return; this.going = true; if (g.player.vehicle) g.vehicles.exit(true); g.ui.fade(1); g.audio?.footstep('wood', 1);
    setTimeout(() => { this.going = false; if (this.step !== 'mine') return g.ui.fade(0); this.dig(0, true); if (S.part >= 3) this.dig(1, true); this.down(); g.ui.fade(0); }, 700);
  }
  down() { // put the player where the checkpoint says: 0 the entrance, 1 the office, 2 the two Dannys, 3 the run, 4 the cart
    const g = this.g, P = this.place, part = Math.min(4, this.S.part || 0), p = g.player; this.lampK = 1; this.dark = null; this.lampWait = 0; this.said = {}; this.run = null; this.cartRide = null; this.rest = null; g.hunting.headlamp = true; if (this.sk) this.sk.group.visible = false; this.foot.visible = this.rock[0].visible = true; this.ride.visible = this.rock[1].visible = part >= 3; this.fall.visible = part > 0; this.block = part > 0 ? [MAIN[2][0], MAIN[2][1], 2.9] : null; this.sk ||= this.beast('skinwalker');
    const [at, yaw] = [[[0, -1], 0], [[A[0], A[1] + 2], 0], [[C[0] + 0.6, C[1] + 7.2], 0], [[C[0] - 6, C[1] - 6.5], 0.78], [[D[0] + 4, D[1] - 1], 1.3]][part]; P.enter(at[0], at[1], yaw); this.at = -1; p.stamina = 100; if (this.two) for (const d of this.two) d.m.visible = part === 2; if (this.pal) this.pal.m.visible = false; this.exits();
    if (part === 0) { this.task = 'Find Danny'; this.sub('It is cold in here. The rails go down into the dark.', 5); this.after(6, () => { this.snd('knock', P.world(0, 1, -50), 0.8); this.sub('Danny, far away: "Hello? Is somebody there?"', 4); }); }
    if (part === 1) { this.task = 'Keep going. Keep your light on'; this.lampA.intensity = 0; } if (part === 2) this.meet(); if (part === 3) this.flee(); if (part === 4) this.board();
  }
  exits() { const P = this.place; for (const p of this.inside || []) this.unspot(p); this.inside = []; const add = (x, z, t, f, r) => { const s = this.spot(P.world(x, 0, z), t, f, r); this.inside.push(s); return s; }, part = this.S.part || 0; if (!part) { add(0, 1, 'Go back outside [E]', () => this.out(), 2); add(A[0] + 1.8, A[1] - 1.6, 'Look at the radio on the table [E]', () => this.radio(), 2.6); } if (part === 1) add(LOST[2][0] - 0.6, LOST[2][1] - 0.8, 'Look at the old hats [E]', () => this.say('You', 'A dead end', 'Five miners\' hats in a neat row, and one of them is new. It says CORLANES on the front. Somebody has been collecting them.', [{ label: 'Get out of here.', fn: () => {} }]), 3); if (part === 2) add(C[0], C[1] - 2.6, () => (this.pickd ? null : 'Talk to... both Dannys [E]'), () => this.ask(), 4.4); }
  out() { const g = this.g, y = g.terrain.heightAt(PORTAL[0], PORTAL[1] + 4); this.place.leave(new V3(PORTAL[0], y, PORTAL[1] + 4), Math.PI); this.timers = []; for (const p of this.inside || []) this.unspot(p); this.lampK = 1; }
  radio() {
    const g = this.g; if (this.S.part) return; g.audio?.click(); this.say('You', 'The table in the old office', 'It is Danny\'s radio. His name is on a piece of tape on the back. You press the button and nothing happens. You open it up. There are no batteries in it. There is just dust.', [{ label: 'Then who has been talking to us?', fn: () => {
      this.S.part = 1; this.exits(); this.after(0.8, () => { this.sub('Right behind the wall, very quiet: "You came by yourself."', 4); this.snd('heartbeat', null, 1.6); }); this.after(3.4, () => { this.lampA.intensity = 0; this.lampK = 0; this.lampWait = 2.4; this.burst({ dur: 0.08, f: 3000, q: 4, gain: 0.3 }); this.jolt(3); this.fall.visible = true; this.block = [MAIN[2][0], MAIN[2][1], 2.9]; const w = MAIN[2]; g.audio?.play?.('thunder', { gain: 1.3, rate: 0.8 }); this.bitsFrom(this.lx, 3, this.lz, 12, 3, 0.2); this.sub('The roof comes down behind you. The way out is GONE.', 5); }); this.after(7.5, () => { this.task = 'Find Danny. Keep your light on'; this.note('📖 There is only one way to go now. Deeper.', 'good'); this.story.keep(); }); } }]);
  }

  // ---------------------------------------------------------------- "it only moves in the dark"
  // the lamp dies. Every second it is out, the thing comes closer. Tap L to smack it back on
  blackout(need, from, speed) {
    const P = this.place, p = this.g.player, dir = this.g.camera.getWorldDirection(new V3()), [s] = nearest(MAIN, MS, this.lx, this.lz), [x1, z1] = along(MAIN, MS, s + 1), [x0, z0] = along(MAIN, MS, s - 1), way = (x1 - x0) * dir.x + (z1 - z0) * dir.z >= 0 ? 1 : -1;
    this.dark = { t: 0, need, taps: 0, d: from, speed, s, way, tapT: 0, step: 0 }; this.lampK = 0; this.burst({ dur: 0.06, f: 3400, q: 4, gain: 0.3 }); this.snd('heartbeat', null, 1.5); if (!this.taught) { this.taught = true; this.note('Your headlamp died! TAP L to smack it back on. FAST!', 'bad'); } this.big('TAP  L !');
  }
  lamp(inp) { // the game asks: should the headlamp stay on? (called every frame while the mine is on)
    if (!this.place?.on) return false; const k = this.dark; if (inp.hit('KeyL') && k && !k.won && k.tapT <= 0) { k.taps++; k.tapT = 0.09; k.flash = 0.07; this.g.audio?.click(); this.burst({ dur: 0.05, f: 420, q: 2, gain: 0.35 }); if (k.taps >= k.need) { k.won = 0.0001; this.big(''); this.burst({ dur: 0.2, f: 2400, q: 3, gain: 0.12 }); } } return true;
  }
  darkness(dt) {
    const k = this.dark, C = this.sk, P = this.place, cam = this.g.camera.position; if (!k) return; k.t += dt; k.tapT -= dt; k.flash = (k.flash || 0) - dt;
    if (!k.won) { this.lampK = k.flash > 0 ? 0.9 : 0; k.d -= k.speed * dt; k.step -= dt; if (k.step <= 0) { k.step = lerp(0.12, 0.34, clamp(k.d / 20, 0, 1)); this.g.audio?.footstep('gravel', 0.9); this.burst({ dur: 0.05, f: 900, q: 3, gain: 0.18 }); } if (!k.breath && k.d < 9) { k.breath = 1; this.g.jumpscare?.breath(1.2); } if (k.d < 1.3) return this.caught(); }
    else { k.won += dt; this.lampK = k.won < 1.5 ? (k.won < 0.25 && Math.random() < 0.4 ? 0.2 : 1) : k.won < 1.75 ? 0 : 1; if (k.won > 1.3 && !k.gone) { k.gone = 1; this.snd('growl', C.group.getWorldPosition(new V3()), 1); } if (k.won > 1.6) C.group.visible = false; if (k.won > 1.9) { this.dark = null; this.lampK = 1; return; } }
    const s = clamp(k.s + k.way * k.d, 1, sC - 9), [x, z] = along(MAIN, MS, s); C.group.position.set(x, 0, z); C.group.rotation.y = Math.atan2(this.lx - x, this.lz - z); if (!k.gone || k.won < 1.6) C.group.visible = true; const close = k.d < 7; C.animate(k.won ? dt * 0.12 : dt, { speed: k.won ? 0 : k.speed, look: cam, night: 1, camDist: k.d, quad: close ? 0 : 1, crouch: close ? 0.5 : 0, reach: close ? 0.8 : 0, jaw: k.won ? 0.8 : 0.3, lit: 0.02, rim: 0.1, under: 0.03 });
  }
  caught() { // it has you. Black, and back to the last checkpoint
    const g = this.g; if (g.jumpscare.busy) return; this.dark = null; this.big(''); if (this.sk) this.sk.group.visible = false; const again = () => { g.ui.fade(1); setTimeout(() => { if (this.place?.on && this.step === 'mine') { this.down(); this.sub(pick(['You wake up in the dark. Something let you go. Something wants you to keep looking.', 'You wake up on the cold rock. Your headlamp is still on.']), 5); } g.ui.fade(0); }, 900); }; g.jumpscare.play('skinwalker', this.sk ? { model: this.sk.group } : null, again);
  }
  big(t) { if (!this.el) { this.el = document.createElement('div'); this.el.id = 'storyBig'; document.body.append(this.el); } if (this.elT === t) return; this.elT = t; this.el.innerHTML = t; this.el.classList.toggle('on', !!t); }

  // ---------------------------------------------------------------- the two Dannys
  meet() {
    const P = this.place, [x, z] = C; this.two ||= [this.who(), this.who()]; this.fake = Math.random() < 0.5 ? 0 : 1; this.asked = {}; this.pickd = false; this.lampC.intensity = 26; this.lantC.visible = true; this.task = 'Which one is the real Danny? Talk to them'; this.sayT = 3;
    this.two.forEach((d, i) => { d.m.visible = true; d.m.position.set(x + (i ? 1.75 : -1.75), 0, z - 3); d.yaw = 0; d.st = { speed: 0 }; }); this.after(1, () => this.sub('Two men stand up in the lamp light. They are both Danny.', 5));
  }
  ask() {
    const say = (text, o) => this.say('Danny and Danny', 'One of them is lying', text, o), first = !Object.keys(this.asked).length; this.sayT = 99;
    const opts = ASK.map(([q, yes, no], i) => ({ label: `${this.asked[i] ? '✓ ' : ''}${q}`, fn: () => { this.asked[i] = 1; const a = pick(yes), b = pick(no); this.sayT = 0; say(this.fake ? `LEFT: "${a}"     RIGHT: "${b}"` : `LEFT: "${b}"     RIGHT: "${a}"`, [{ label: 'Hmm. Let me think.', fn: () => this.ask() }]); } })); opts.push({ label: '👈 The one on the LEFT is Danny!', fn: () => this.choose(0) }, { label: '👉 The one on the RIGHT is Danny!', fn: () => this.choose(1) });
    say(first ? 'LEFT: "Boss! Thank goodness! That one is not me!"     RIGHT: "Boss! Do not listen to it! I am Danny!"' : 'LEFT: "Boss, come on. It is me."     RIGHT: "Boss, come on. It is me."', opts);
  }
  choose(i) {
    const g = this.g, bad = this.two[this.fake]; this.pickd = true; if (i === this.fake) { this.sub(`Danny smiles. The smile keeps going. "${pick(['Wrong.', 'Thank you, Boss.', 'I knew you would pick me.'])}"`, 3); this.snd('heartbeat', null, 2); bad.grin = 1; this.after(1.6, () => this.caught()); return; }
    this.sub('The other one stops talking. It stops blinking. Its head tips all the way over.', 4); bad.grin = 1; this.snd('heartbeat', null, 2);
    this.after(2.4, () => { this.lampC.intensity = 0; this.lampK = 0; this.lampWait = 0.8; bad.m.visible = false; const C2 = this.sk; C2.group.position.copy(bad.m.position); C2.group.rotation.y = 0; C2.group.visible = true; this.rise = 0.001; g.jumpscare?.shriek('roar'); this.jolt(3); });
    this.after(3.4, () => { this.sub('Danny: "RUN, BOSS! RUN!"', 3); this.dig(1, true); this.S.part = 3; this.story.keep(); this.flee(); });
  }
  // ---------------------------------------------------------------- run. The roof is coming down and it is right behind you
  flee() {
    const g = this.g; this.exits(); this.rise = 0; this.ride.visible = this.rock[1].visible = true; if (this.two) { for (const d of this.two) d.m.visible = false; } this.pal ||= this.who(); this.pal.m.visible = true; this.pal.m.position.set(C[0] - 9, 0, C[1] - 9); const p = this.pal.m.position; this.lampA.intensity = this.lampC.intensity = 0;
    this.run = { t: 0, sk: -9, pal: 9, rock: 0 }; this.task = 'RUN! Hold SHIFT'; this.big('RUN!  (HOLD SHIFT)'); this.sub('Danny: "This way! There is a cart!"', 4); g.player.stamina = 100; this.lampK = 1; g.audio?.play?.('thunder', { gain: 1.4, rate: 0.75 });
  }
  running(dt) {
    const R = this.run, g = this.g, p = g.player, [s, off] = nearest(RUN, RS, this.lx, this.lz), end = RS[4]; R.t += dt; if (R.t > 2.2) this.big(''); p.stamina = Math.max(p.stamina, 25); const free = Math.hypot(this.lx - C[0], this.lz - C[1]) < 7 && s < 1 ? 1 : 0; // the first seconds it still stands there screaming
    R.sk += (R.t < 2.2 ? 0 : clamp(5.4 + (s - R.sk - 9) * 0.28, 4.6, 9)) * dt; R.pal = Math.min(end - 2, Math.max(R.pal, s + 3) + (s > R.pal - 9 ? 7.4 : 2) * dt); if (R.t > 1 && s - R.sk < 1.4) return this.caught();
    const [x, z] = along(RUN, RS, Math.max(0, R.sk)), K = this.sk; let sx = x, sz = z; if (R.sk < 0) { const q = -R.sk / 9; sx = lerp(x, C[0] + (this.fake ? 1.75 : -1.75), q); sz = lerp(z, C[1] - 3, q); } K.group.visible = true; K.group.position.set(sx, 0, sz); K.group.rotation.y = Math.atan2(this.lx - sx, this.lz - sz); K.animate(dt, { speed: R.t < 1.6 ? 0 : 6.5, look: g.camera.position, night: 1, camDist: s - R.sk, quad: R.t < 1.6 ? 0 : 1, reach: 0, roar: R.t < 1.2 ? 0.5 : 0, jaw: 0.6, lit: 0.05, rim: 0.3, under: 0.1 });
    const [px, pz] = along(RUN, RS, R.pal), [qx, qz] = along(RUN, RS, R.pal + 0.6), M = this.pal; M.m.position.set(px, 0, pz); M.yaw += wrapAngle((R.pal >= end - 2.1 ? Math.atan2(this.lx - px, this.lz - pz) : Math.atan2(qx - px, qz - pz)) - M.yaw) * Math.min(1, dt * 9); M.m.rotation.y = M.yaw; M.st.speed = R.pal >= end - 2.1 ? 0 : 6.6; M.st.anim = R.pal >= end - 2.1 ? 'wave' : null; animateHuman(M.m, M.st, dt);
    R.rock -= dt; if (R.rock <= 0) { R.rock = rand(0.15, 0.5); const [rx, rz] = along(RUN, RS, s + rand(-3, 9)); this.bitsFrom(rx, 3.1, rz, 3, 1.5, 0.3); if (Math.random() < 0.4) { this.jolt(1.2); g.audio?.play?.('thunderfar', { gain: 0.9, rate: 1.3 }); } }
    if (s > end - 3.4 && off < 5) { this.run = null; this.S.part = 4; this.story.keep(); this.board(); }
  }

  // ================================================================ the ride
  board() {
    const g = this.g, T = this.track; this.exits(); this.lampK = 1; this.big(''); this.ride.visible = this.rock[1].visible = true; this.pal ||= this.who(); this.pal.m.visible = true; this.fall.visible = false; const from = this.S.fork || 0, s = from ? T.forks[from - 1].at + 14 : 0;
    this.giant ||= (() => { const G = this.beast('giant'); G.group.scale.setScalar(6.4); return G; })(); this.giant.group.visible = false; this.cartRide = { s, v: from ? 9 : 2, gap: 24, t: 0, lever: 0, next: from, duck: 0, spur: null, beam: 0, rock: 0, bed: 0, last: null }; g.player.held = { pos: this.place.world(...T.p[0]) }; g.player.yaw = T.h[Math.floor(s)]; g.player.pitch = -0.02; this.task = 'Get out of the mine!'; g.audio?.crash(0.4); this.sub(from ? 'Danny: "Hang on, Boss!"' : 'You jump in and the cart starts to roll. Danny: "Hang on, Boss!"', 4); if (!from) this.after(3.5, () => { this.sub('Danny: "Boss... it got in the other cart."', 4); this.snd('growl', null, 1.5); }); this.move(0.001);
  }
  // where on the track, and which way it points
  spot3(s, spur) { const T = this.track, L = spur ? spur.wrong : T, i0 = spur ? s - spur.at : s, i = clamp(Math.floor(i0), 0, L.p.length - 2), t = clamp(i0 - i, 0, 1), a = L.p[i], b = L.p[i + 1]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), L.h[i] + wrapAngle(L.h[i + 1] - L.h[i]) * t]; }
  move(dt) {
    const g = this.g, p = g.player, R = this.cartRide, T = this.track, inp = g.input, P = this.place; R.t += dt; const iBed = T.legs[BED], bedEnd = T.legs[BED + 1], inside = R.s > iBed - 2 && R.s < bedEnd, late = R.s >= bedEnd;
    let want = R.t < 1.2 ? 4 : inside ? (R.s > bedEnd - 26 ? 15 : 7.5) : 12.5 + Math.min(2.5, R.s / 160); R.v = damp(R.v, want, R.v < want ? 0.9 : 1.6, dt); const h0 = this.spot3(R.s, R.spur)[3]; R.s += R.v * dt; const [x, y, z, h] = this.spot3(R.s, R.spur), rough = R.v / 13;
    p.yaw += wrapAngle(h - h0); const duck = inp.down('KeyC') || inp.down('Space') || inp.down('KeyS'); R.duck = damp(R.duck, duck ? 1 : 0, 11, dt); const buzz = Math.sin(R.t * 47) * 0.007 * rough + Math.sin(R.t * 29) * 0.006 * rough; const lean = wrapAngle(this.spot3(R.s + 5, R.spur)[3] - h); p.held && p.held.pos.copy(P.world(x + Math.cos(h) * -0.24, y + 0.02 - R.duck * 0.72 + buzz, z - Math.sin(h) * -0.24)); p.interior = P.room; p.stance = 'stand';
    this.car.position.set(x, y + buzz * 0.6, z); this.car.rotation.set(0, h, lean * -0.12, 'YXZ'); const D1 = this.pal; D1.m.position.set(x + Math.cos(h) * 0.27 + Math.sin(h) * 0.42, y + 0.06 - R.duck * 0.1, z - Math.sin(h) * 0.27 + Math.cos(h) * 0.42); D1.m.rotation.y = h + Math.PI + (R.stare || 0); D1.st.sit = true; D1.st.look = R.look || 0; animateHuman(D1.m, D1.st, dt);
    // wheels on steel
    R.click = (R.click || 0) - R.v * dt; if (R.click <= 0) { R.click = 3.2; g.audio?.play?.('metalhit', { gain: 0.16 + 0.1 * rough, rate: 1.6 }); this.burst({ dur: 0.12, f: 240, q: 1.5, gain: 0.3 }); } R.hum = (R.hum || 0) - dt; if (R.hum <= 0) { R.hum = 0.28; this.burst({ dur: 0.45, f: 380 + 40 * R.v, q: 0.8, gain: 0.13 * rough, attack: 0.12 }); if (Math.abs(lean) > 0.12) this.tone({ f0: 1900 + rand(-200, 200), f1: 1700, dur: 0.4, type: 'sawtooth', gain: 0.018, filter: ['bandpass', 2400, 4] }); }
    // forks: the lever is on whatever you pressed last
    if (inp.hit('KeyA') || inp.hit('ArrowLeft')) { R.lever = 1; g.audio?.click(); g.audio?.play?.('metalhit', { gain: 0.4, rate: 1.3 }); } if (inp.hit('KeyD') || inp.hit('ArrowRight')) { R.lever = -1; g.audio?.click(); g.audio?.play?.('metalhit', { gain: 0.4, rate: 1.3 }); }
    const F = T.forks[R.next]; let show = ''; if (!R.spur && F) { const d = F.at - R.s; if (d < 42 && d > 0) { if (R.cue !== R.next) { R.cue = R.next; R.lever = 0; this.sub(['Danny: "The track splits! LEFT! Go LEFT!"', 'Danny: "It splits again! Read the sign, Boss!"', 'Danny, very calm: "Go left. Trust me, Boss. Left."'][R.next], 3.5); } show = `<b class="${R.lever > 0 ? 'on' : ''}">◀ A</b> PULL THE LEVER <b class="${R.lever < 0 ? 'on' : ''}">D ▶</b>`; } if (d <= 0) { if (R.lever === F.way) { this.S.fork = ++R.next; g.audio?.play?.('metalhit', { gain: 0.8 }); if (R.next === 3) this.after(1.5, () => this.sub('Danny: "...I thought it was left."', 4)); } else { R.spur = F; R.next = 9; this.after(0.7, () => this.sub('Danny: "Boss, this is a DEAD END!"', 3)); } } }
    // low beams
    const b = this.beams[R.beam]; if (b !== undefined) { const d = b - R.s; if (d < -2) R.beam++; else if (!R.spur && !show && d < 24) show = 'DUCK!  <b class="' + (R.duck > 0.5 ? 'on' : '') + '">HOLD C</b>'; if (d < 0.6 && d > -1 && R.hit !== R.beam && !R.spur) { R.hit = R.beam; if (R.duck < 0.55) { this.jolt(4); g.audio?.play?.('metalhit', { gain: 1.4, rate: 0.6 }); g.audio?.hurt(); R.v *= 0.45; R.gap -= 9; p.health = Math.max(20, p.health - 8); this.note('BONK! Hold C to duck under the beams.', 'bad'); } else g.audio?.whoosh?.(1); } } this.big(show);
    if (R.spur && R.s > R.spur.at + R.spur.wrong.p.length - 6) { this.jolt(5); g.audio?.crash(1.2); this.cartRide = null; p.held = null; return this.caught(); }
    // it follows in the other cart, until it sees what is in the bedroom
    const K = this.sk; if (!late && R.bed < 2) { R.gap = damp(R.gap, R.spur ? 1 : 13, R.spur ? 0.8 : 0.12, dt); if (R.gap < 2) { this.cartRide = null; p.held = null; return this.caught(); } const s2 = R.s - R.gap, q = this.spot3(Math.max(0, s2), R.spur && s2 > R.spur.at ? R.spur : null), vis = s2 > 0 && R.t > 2.6; this.car2.visible = K.group.visible = vis; if (vis) { this.car2.position.set(q[0], q[1], q[2]); this.car2.rotation.y = q[3]; K.group.position.set(q[0], q[1] + 0.3, q[2]); K.group.rotation.y = q[3] + Math.PI; K.animate(dt, { speed: 0, look: g.camera.position, night: 1, camDist: R.gap, crouch: 0.7, reach: R.gap < 14 ? 0.9 : 0.3, jaw: 0.6, lit: 0.06, rim: 0.3, under: 0.12 }); R.yell = (R.yell ?? 5) - dt; if (R.yell <= 0) { R.yell = rand(5, 9); this.snd(pick(['predator', 'growl', 'roar']), K.group.getWorldPosition(new V3()), 1.2); } } }
    // the bedroom
    const L = this.place.look; L.density = damp(L.density, inside ? 0.017 : 0.045, 1.5, dt); L.sky = damp(L.sky, inside ? 0.75 : 0.05, 1.2, dt); L.tint = inside ? 0xffa070 : undefined;
    if (inside || R.bed) this.bedroom(dt, R, inside, late); if (late || (R.bed && R.s > iBed + 30)) { R.rock -= dt; if (R.rock <= 0) { R.rock = rand(0.12, 0.4); const q = this.spot3(R.s + rand(-12, 16)); this.bitsFrom(q[0], q[1] + 3.1, q[2], 3, 1.7, 0.3); if (Math.random() < 0.35) { this.jolt(1.4); g.audio?.play?.('thunderfar', { gain: 1.1, rate: 1.2 }); } } }
    if (R.s > T.n - 22 && !R.out) { R.out = 1; this.big(''); this.sub('Daylight!', 3); } if (R.s > T.n - 5) this.escape();
  }
  bedroom(dt, R, inside, late) {
    const g = this.g, T = this.track, G = this.giant, cam = g.camera.position, at = this.lx === undefined ? 0 : R.s - T.legs[BED]; if (late && G.group.visible) { G.group.visible = false; } if (late) return;
    const h = T.bedH, side = -1, bx = T.bed[0] + Math.cos(h) * side * 15, bz = T.bed[2] - Math.sin(h) * side * 15; if (!R.bed) { R.bed = 1; G.group.visible = true; this.big(''); this.sub('The tunnel opens up into nothing. It is huge in here. And it is warm.', 4); this.snd('heartbeat', null, 1.6); this.lampK = 1; }
    const up = smoothstep(16, 36, at), eye = smoothstep(10, 18, at); G.group.position.set(bx, T.bed[1] - lerp(25, 13.5, up), bz); G.group.rotation.y = Math.atan2(cam.x - this.place.at.x - bx, cam.z - this.place.at.z - bz); G.animate(dt, { speed: 0, look: cam, night: eye, camDist: 4, crouch: 0.9 - 0.75 * up, jaw: at > 44 ? 0.8 : 0.1, roar: at > 46 && at < 58 ? 0.5 : 0, reach: at > 50 ? 0.8 : 0, lit: 0.05 + 0.2 * up, rim: 0.1 + 0.8 * up, under: 0.05 + 0.4 * up });
    const cue = (n, a, f) => { if ((R.cn || 0) < n && at >= a) { R.cn = n; f(); } }; cue(1, 14, () => { this.sub('Danny: "Boss. Look LEFT. This is not a mine. They dug into its BEDROOM."', 5); this.snd('stomp', null, 1.6); this.jolt(0.8); }); cue(2, 30, () => { this.snd('stomp', null, 2.2); this.jolt(1.6); this.sub('It is waking up.', 3); });
    cue(3, 40, () => { R.bed = 2; R.jump = 0; this.sub('The thing behind you sees it too. It jumps out of its cart and RUNS.', 4); this.snd('predator', this.sk.group.getWorldPosition(new V3()), 1.6); }); cue(4, 47, () => { for (const [r, v] of [[0.42, 2.4], [0.6, 1.6]]) g.audio?.play?.('roar', { gain: v, rate: r }) || this.snd('roar', null, 2); this.jolt(5); this.sub('Danny: "GO GO GO GO!"', 3); });
    if (R.jump !== undefined && R.jump < 3) { R.jump += dt; const K = this.sk, q = this.spot3(Math.max(0, R.s - R.gap - R.jump * 9)); K.group.position.set(q[0], q[1], q[2]); K.group.rotation.y = q[3]; K.animate(dt, { speed: 7, quad: 1, night: 1, camDist: 20, lit: 0.05, rim: 0.3, under: 0.1 }); this.car2.visible = false; if (R.jump >= 3) K.group.visible = false; }
  }
  escape() { // out into the light. Danny is not in the cart
    const g = this.g; if (this.gone) return; this.gone = true; this.cartRide = null; g.ui.fade(1); const f = document.getElementById('fade'); this.big('');
    setTimeout(() => {
      this.gone = false; if (this.step !== 'mine') return g.ui.fade(0); this.place.leave(); this.lampK = 1; g.hunting.headlamp = false; const a = g.storeSpot, b = g.storeLook, h = g.time.hour; g.advanceTime(h < 16 ? 16.5 - h : h < 19 ? 0.2 : 40.5 - h, { sleeping: true }); g.weather.setType?.('partly', true); g.player.teleport(a.x, a.z, Math.atan2(a.x - b.x, a.z - b.z)); g.player.pitch = 0; g.player.updateCamera(0); const V = g.vehicles, r = V.owned().find((v) => Math.hypot(v.pos.x - PORTAL[0], v.pos.z - PORTAL[1]) < 160 && !v.isBoat); if (r) r.place(g.storeSpot.clone().setX(a.x + 7), 0); this.S.fork = 0;
      this.S.step = 'home'; this.S.part = 0; this.build(); this.story.keep(); g.ui.fade(0);
      this.say('You', 'Corlanes parking lot', 'The cart shot out of the hillside and you rolled in the grass and laughed until it hurt. You drove down the mountain with Danny in the seat beside you. He never said one word. You look over to tell him you made it. The seat is empty. It is wet. And it smells like a cave.', [{ label: 'Danny?', fn: () => { this.sub('He must have gone inside already.', 4); this.note('📖 Go inside Corlanes and talk to Greg. Follow the yellow !', 'good'); } }]);
    }, 1100);
  }

  // ================================================================ back at the store
  atStore() { const g = this.g, G = this.begin(), c = g.corlanes, d = c.register.clone().sub(c.counter).setY(0).normalize(); this.D2 = { m: buildHuman({ ...DANNY, boots: 0x6a4a2a }), st: { speed: 0 } }; const q = c.register.clone(); q.addScaledVector(d, 1.7).add(new V3(d.z, 0, -d.x).multiplyScalar(-1.7)); this.D2.m.position.set(q.x, g.physics.groundHeight(q.x, q.z, q.y + 0.6), q.z); this.D2.m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); G.add(this.D2.m); }
  twist() {
    this.snd('heartbeat', null, 1.2); this.talk('Corlanes', [
      ['Greg', 'You got WHO out of the mine?', 'Danny! He rode down with me. Is he in here?'],
      ['Greg', 'Boss... Danny has been here all day. Walt dropped him off this morning. He is standing right there. He has been drinking my coffee since eight o\'clock.', '(Look at Danny)'],
      ['Danny', 'Hi, Boss. I have never been in that mine in my life. You could not PAY me to go in there.', 'Then who did I...'],
      ['Greg', 'There were two of them down there, and you picked the one that told the truth. That does not mean either one was Danny. ...Boss. What did you let out?', 'I do not know.'],
      ['Greg', 'I am locking the door tonight. Here. You went in there for that kid, and that makes you family. Take this. My buddy built it in his hot rod shop, and I think you are going to need it.', 'WHOA.']], () => this.finish());
  }
  finish() {
    this.won = () => { this.won = null; const g = this.g; setTimeout(() => { if (!g.playing) return; this.burst({ dur: 1.6, f: 1800, q: 0.6, gain: 0.16, attack: 0.05 }); g.ui.subtitle('The radio on the shelf crackles. It is Danny\'s voice. But Danny is standing right there. "Thank you for letting me out, Boss."', 8); this.snd('heartbeat', null, 1.4); }, 3500); };
    this.win({ pay: 10000, buckle: 'buckle_mine', items: [['supercharger', 1], ['shells_steel', 80]], text: ['You made it out of the mine, and something made it out with you.', 'It was never a mine. It is where the giant sleeps, and now it is awake.'], extra: '80 shells to go with it', more: `Hold the trigger down on the Supercharger and see what happens. ${this.story.more(3)}` });
  }

  // ================================================================ every frame
  reset() { super.reset(); if (this.place?.on) this.place.leave(); this.dark = this.run = this.cartRide = null; this.lampK = 1; this.big(''); this.going = this.gone = false; this.inside = []; this.S && (this.at = -1); }
  update(dt, live) {
    const g = this.g, p = g.player; if (this.D2 && this.step === 'home') { const m = this.D2.m, d = m.position.distanceTo(p.pos); m.visible = d < 60; if (d < 30) { m.rotation.y += wrapAngle((d < 7 ? Math.atan2(p.pos.x - m.position.x, p.pos.z - m.position.z) : -Math.PI / 2) - m.rotation.y) * Math.min(1, dt * 4); this.D2.st.anim = d < 7 && d > 3 ? 'wave' : null; animateHuman(m, this.D2.st, dt); } }
    if (this.step === 'mine' && !this.place?.on) { if (this.group) this.group.visible = Math.hypot(p.pos.x - PORTAL[0], p.pos.z - PORTAL[1]) < 420; const near = this.group && Math.hypot(p.pos.x - PORTAL[0], p.pos.z - PORTAL[1]) < 220, on = g.lightAnchors.includes(this.portalLamp); if (near && !on && this.portalLamp) g.lightAnchors.push(this.portalLamp); if (near && live) { if (this.dig(0)) this.dig(1); } }
    const P = this.place; if (!P?.on) return; P.update(dt); this.lx = p.pos.x - P.at.x; this.lz = p.pos.z - P.at.z; if (!live) { this.stand(dt); return; } if (p.pos.y < P.at.y - 60 || p.vehicle) return this.reset(), this.build(); if (g.jumpscare.busy) return;
    if (this.S.part >= 1 && this.S.part < 4) this.dig(1); if (this.lampWait > 0 && (this.lampWait -= dt) <= 0) { this.lampK = 1; }
    this.loose(dt); this.stand(dt); if (this.cartRide) return this.move(dt); if (this.run) return this.running(dt); if (this.dark) return this.darkness(dt); if (this.S.part === 1) this.walkOn(dt);
  }
  walkOn(dt) { // what happens where on the way from the office to the two Dannys
    const [s] = nearest(MAIN, MS, this.lx, this.lz), once = (k, at, f) => { if (!this.said[k] && s > at) { this.said[k] = 1; f(); return true; } }, P = this.place; if (this.lampWait > 0) return;
    once('v1', sA + 5, () => this.sub('Danny: "I can see your light! Keep coming!"', 4)); if (once('d1', sA + 15, () => this.blackout(5, 17, 3.4))) return; once('hint', sA + 22, () => this.after(0.5, () => this.sub('It stopped moving when the light came back on. It ONLY moves in the dark.', 5))); if (once('d2', sB - 14, () => this.blackout(7, 17, 3.8))) return;
    once('v2', sB - 3, () => { this.sub('Danny, from the LEFT tunnel: "I am over here!"', 3.5); this.tone({ t: 0, f0: 180, f1: 150, dur: 0.5, type: 'triangle', gain: 0.05 }); this.after(3.6, () => this.sub('Danny, from the RIGHT tunnel: "No! I am over HERE!"', 4)); }); if (once('d3', sB + 15, () => this.blackout(8, 16, 4.2))) return; once('v3', sB + 26, () => { this.sub('Two voices, at the same time: "Hurry up, Boss."', 4); this.snd('heartbeat', null, 1.6); }); if (once('d4', sC - 16, () => this.blackout(10, 16, 4.6))) return;
    if (s > sC - 7.5) { this.S.part = 2; this.exits(); this.story.keep(); this.meet(); }
  }
  stand(dt) { // the two of them: breathing, shuffling, and one of them forgetting to
    if (this.S.part !== 2 || !this.two) return; const g = this.g; this.sayT -= dt; this.two.forEach((d, i) => { const bad = i === this.fake, x = d.m.position.x, z = d.m.position.z; d.yaw += wrapAngle(Math.atan2(this.lx - x, this.lz - z) - d.yaw) * Math.min(1, dt * 3); d.m.rotation.y = d.yaw; if (d.m.visible) { d.st.anim = !d.grin && this.sayT < 0 && Math.floor(performance.now() / 2600) % 2 === i ? 'talk' : null; animateHuman(d.m, d.st, dt); if (bad) { const h = d.m.userData.h; h.blink = 3; h.head.rotation.z = d.grin ? (d.tip = damp(d.tip || 0, 1.25, 2.5, dt)) : Math.max(0, Math.sin(performance.now() / 1900)) ** 10 * 0.35; if (d.grin) h.jaw.rotation.x = 0.5; } } if (!d.grin) d.tip = 0; });
    if (this.rise) { this.rise += dt; this.sk.animate(dt, { speed: 0, look: g.camera.position, night: 1, camDist: 4, crouch: Math.max(0, 0.9 - this.rise * 1.4), jaw: 1, roar: 0.4, reach: 0.7, lit: 0.1, rim: 0.7, under: 0.3 }); }
  }
  loose(dt) { // falling rock
    let any = false; const m = (this.mtx ||= new THREE.Matrix4()), q = (this.quat ||= new THREE.Quaternion()), e = (this.eul ||= new THREE.Euler()), s = (this.scl ||= new V3()); this.bit.forEach((b, i) => { if (!b.on) return; any = true; b.v.y -= 14 * dt; b.p.addScaledVector(b.v, dt); b.a += dt * 4; if (b.p.y < b.floor) { b.p.y = b.floor; b.v.set(0, 0, 0); b.on = false; if (Math.random() < 0.4) this.burst({ dur: 0.12, f: 260, q: 1, gain: 0.2 }); } this.bits.setMatrixAt(i, m.compose(b.p, q.setFromEuler(e.set(b.a, b.a * 1.3, i)), s.setScalar(b.s))); }); if (any) this.bits.instanceMatrix.needsUpdate = true;
  }
  light() { this.place?.light(); }
  shot() { if (!this.place?.on) return; if (this.dark) { this.sub('The bullet goes right through the dark. Something laughs, in Danny\'s voice.', 3); this.lampK = 1; } else if (this.S.part === 2 && !this.pickd) this.sub('Both of them scream: "DON\'T SHOOT! IT\'S ME!"', 3); }
}
