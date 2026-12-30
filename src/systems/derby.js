// The demolition derby at the Mud Bowl. Eight beaters sit in the pits; you pick one, the others drive themselves, and the last one
// running wins the purse. Your own cars are never used and you can't get hurt in the ring.
//   beaters: rusty versions of the cars in entities/cars.js (BEATERS below) with painted numbers and welded bars
//   crashes: every car is three circles in a row; bumps push, spin, dent and wear each other down. Noses are weak, rear ends are tough
import * as THREE from 'three';
import { VEHICLES, Vehicle } from '../entities/vehicles.js';
import { box, tube, cyl, mat } from '../entities/carParts.js';
import { Shopkeeper } from '../entities/npc.js';
import { buildDerbySite, RING } from '../world/derbySite.js';
import { clamp, damp, wrapAngle, rand, pick, fmtMoney, esc } from '../core/utils.js';

const steel = mat(0x5c5a56, 0.6, 0.6), board = mat(0xe8e2d0, 0.8);
const numTex = {};
function number(n, col) { return numTex[n] ||= (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d'); x.font = '800 170px Impact, "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 16; x.strokeStyle = '#121212'; x.strokeText(n, 128, 142); x.fillStyle = col; x.fillText(n, 128, 142); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.4, roughness: 0.85 }); })(); }
// rust, primer and mud over the paint, the same on every beater but in different places
function rusty(sh) {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCar = position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vCar;
float dh(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float dn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(dh(i), dh(i + vec3(1,0,0)), f.x), mix(dh(i + vec3(0,1,0)), dh(i + vec3(1,1,0)), f.x), f.y), mix(mix(dh(i + vec3(0,0,1)), dh(i + vec3(1,0,1)), f.x), mix(dh(i + vec3(0,1,1)), dh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 q = vCar + diffuse * 40.; float a = dn(q * 2.3) * .6 + dn(q * 7.1) * .4, m = dn(q * 5.) * .5 + dn(q * 19.) * .5;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.19, .075, .03) * (.6 + a), smoothstep(.53, .62, a));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .15, .14), smoothstep(.66, .7, dn(q * 1.1 + 7.)) * .8);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .05, .028), smoothstep(.1, .5, m - vCar.y * .55 + .18) * .9); }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .82;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = .12;');
}
// painted numbers, a number board on the roof, welded push bars and a stack through the hood
function beatUp(g, def, P) {
  P.onBeforeCompile = rusty; g.updateMatrixWorld(true); const ray = new THREE.Raycaster(), hit = (o, d) => { ray.set(o, d); return ray.intersectObject(g, true).find((h) => !h.object.material.transparent); }, bb = new THREE.Box3().setFromObject(g), D = new THREE.Vector3(0, -1, 0);
  const add = [], roof = hit(new THREE.Vector3(0, 6, def.roofZ), D), hood = hit(new THREE.Vector3(0.28, 6, def.L * 0.3), D), N = number(def.num, def.ink);
  if (roof) { const y = roof.point.y, z = def.roofZ; add.push(() => { box(g, 0.05, 0.62, 1.0, board, 0, y + 0.4, z); for (const d of [-0.35, 0.35]) box(g, 0.05, 0.14, 0.05, steel, 0, y + 0.06, z + d); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.575), N); m.position.set(s * 0.03, y + 0.4, z); m.rotation.y = s * Math.PI / 2; g.add(m); } }); }
  for (const s of [-1, 1]) { const y = def.doorY, h = hit(new THREE.Vector3(s * 4, y, def.doorZ), new THREE.Vector3(-s, 0, 0)); if (h) add.push(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.6), N); m.position.set(h.point.x + s * 0.025, y, def.doorZ); m.rotation.y = s * Math.PI / 2; g.add(m); }); }
  if (hood) add.push(() => { cyl(g, 0.055, 0.055, 0.75, steel, 0.28, hood.point.y + 0.3, def.L * 0.3); cyl(g, 0.055, 0.055, 0.75, steel, -0.28, hood.point.y + 0.3, def.L * 0.3); });
  add.push(() => { const w = def.W / 2 - 0.14, y = def.barY; for (const [z, e] of [[bb.max.z, 1], [bb.min.z, -1]]) { tube(g, 0.065, steel, -w, y, z + e * 0.05, w, y, z + e * 0.05); tube(g, 0.05, steel, -w * 0.62, y + 0.24, z + e * 0.02, w * 0.62, y + 0.24, z + e * 0.02); for (const s of [-1, 0, 1]) tube(g, 0.045, steel, s * w * 0.62, y - 0.05, z + e * 0.04, s * w * 0.62, y + 0.27, z + e * 0.02); } });
  for (const f of add) f();
}
const B = (o) => ({ type: 'truck', trim: 'hd', derby: true, engine: 'pontiac', price: 400, mass: 1700, power: 150, top: 14.5, slick: 0.3, grip: 1.05, steer: 0.62, cab: true, cargo: 0, fuelCap: 40, burn: 10, clear: 0.4, fourx: true, wheel: 0.36, seats: 1, extra: beatUp, roofZ: -0.35, doorZ: -0.1, doorY: 0.68, barY: 0.5, desc: 'A derby beater.', ...o });
export const BEATERS = {
  derby_caprice: B({ name: '#73 Big Bertha', style: 'donk', color: 0x7f8f3a, two: 0x6a6048, wb: 3.3, L: 5.6, W: 2.1, mass: 2100, engine: 'donk', num: '73', ink: '#ffffff', doorY: 1.05, barY: 0.8, tag: 'heavy' }),
  derby_belair: B({ name: '#57 Rust Rocket', style: 'belair', color: 0x4a8a94, two: 0xcfc6ae, wb: 2.9, L: 5.1, W: 2.0, num: '57', ink: '#ffe14a', tag: 'tough' }),
  derby_charger: B({ name: '#71 Sour Orange', style: 'firebird', cuda: true, charger: true, engine: 'hemi', color: 0xc8581c, two: 0x1a1816, wb: 2.95, L: 5.2, W: 1.95, power: 175, num: '71', ink: '#ffffff', tag: 'fast' }),
  derby_impala: B({ name: '#13 Bad Luck', style: 'belair', engine: 'donk', color: 0x26282c, two: 0x7a1c16, wb: 3.0, L: 5.3, W: 2.0, mass: 1800, num: '13', ink: '#ff5a3a', tag: 'tough' }),
  derby_mustang: B({ name: '#22 Blue Bruiser', style: 'firebird', mustang: true, color: 0x2f5a9a, two: 0xcfcabc, wb: 2.7, L: 4.6, W: 1.85, mass: 1500, power: 170, num: '22', ink: '#ffffff', tag: 'quick' }),
  derby_pickup: B({ name: '#4 Hay Hauler', engine: 'truck', style: undefined, trim: 'ext', color: 0x9a3a2a, two: 0x8a8478, wb: 3.6, L: 5.8, W: 2.05, bed: 2.0, cabLen: 2.2, wheel: 0.44, clear: 0.85, mass: 2150, num: '4', ink: '#ffffff', roofZ: 0.1, doorZ: 0.3, doorY: 1.05, barY: 0.85, tag: 'heavy' }),
  derby_beetle: B({ name: '#35 Bug Zapper', style: 'beetle', engine: 'vw', color: 0xd8b83a, two: 0xe0dac8, wb: 2.4, L: 4.1, W: 1.55, mass: 1000, power: 110, top: 15.5, num: '35', ink: '#ffffff', tag: 'tiny and quick', doorY: 0.72 }),
  derby_camino: B({ name: '#88 Junkyard Dog', style: 'camino', engine: 'camino', color: 0x6a4a86, two: 0xcfcabc, wb: 3.0, L: 5.3, W: 2.0, power: 175, num: '88', ink: '#7dff5a', roofZ: 0.1, tag: 'fast' }),
};
Object.assign(VEHICLES, BEATERS);
const KEYS = Object.keys(BEATERS);
const ROUNDS = [
  { name: 'Rookie heat', cars: 4, fee: 25, prize: 400, top: 9.5, hurt: 0.8, gang: 1, desc: '4 cars. Good for learning.' },
  { name: 'Main event', cars: 6, fee: 75, prize: 1500, top: 11.2, hurt: 1.1, gang: 2, desc: '6 cars. They hit back.' },
  { name: 'MAYHEM', cars: 8, fee: 150, prize: 4000, top: 12.8, hurt: 1.3, gang: 3, desc: '8 cars. Good luck.' },
];
const HIT = ['OHHH! That one hurt!', 'Right in the radiator!', 'They felt that one in Edmonton!', 'There goes the bumper!', 'That is going to need more than duct tape!', 'Somebody call a tow truck!', 'WHAT A HIT!'];
const OUT = ['is done! Stick a fork in it!', 'is dead in the mud!', 'has gone up in smoke!', 'is OUT!'];

export class Derby {
  constructor(game) {
    this.game = game; this.on = false; this.cars = []; this.level = 1; this.pickKey = 0; this.excite = 0; this.site = buildDerbySite(game, game.world); if (!this.site) return; const S = this.site;
    game.derbySite = S;
  }
  // after the vehicles exist: the beaters in the pits, the crowd, the smoke and the man at the booth
  init() {
    const g = this.game, S = this.site; if (!S) return;
    this.pit = KEYS.map((k, i) => { const v = new Vehicle(g, k, { pos: S.slots[i].pos, yaw: S.slots[i].yaw, fuel: 40 }); v.derby = true; g.interact.remove(v.model); g.interact.add(v.model, { prompt: () => (this.on || this.seen ? null : `${v.def.name}: sign up to drive it [E]`), action: () => { if (!this.on && !this.seen) { this.pickKey = i; this.openMenu(); } }, range: 3.4, size: 3 }); g.vehicles.list.push(v); return { v, i, home: S.slots[i], k: { x: 0, z: 0 }, w: 0, hp: 100, dent: this.skin(v) }; });
    this.makeCrowd(); this.makeSmoke();
    this.lou = new Shopkeeper(g, 'Big Lou', { skin: 0xd8a080, shirtTex: 'plaid', shirt: 0xb8241a, shirt2: 0x1d1d1d, vest: 0x2a2a2a, pants: 0x34445e, beard: 0x6a4a2a, hair: 0x6a4a2a, cap: 0xf0a020, belly: 0.35, tag: 'BIG LOU', wide: 1.14 }, S.booth, S.boothYaw, { greetRange: 9, idle: ['wipe', null, 'reach'], action: () => this.openMenu(), hello: ['You here to watch or you here to SMASH?', 'Welcome to the Mud Bowl! Pick a beater and go hit something!'], lines: ['Pro tip: hit them with your back end. Your radiator is up front.', 'Last one running takes the money.', 'Do not worry about the paint.'] });
    const hud = (this.hud = document.createElement('div')); hud.style.cssText = 'position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:12;display:none;pointer-events:none;padding:9px 18px 11px;border-radius:10px;background:rgba(18,14,10,.72);color:#fff;font:800 20px "Barlow Condensed",sans-serif;letter-spacing:.04em;text-align:center;min-width:330px';
    hud.innerHTML = '<div style="display:flex;justify-content:space-between;gap:26px"><span data-l></span><span data-h></span></div><div style="height:12px;margin-top:6px;border-radius:6px;background:rgba(255,255,255,.18);overflow:hidden"><div data-b style="height:100%;width:100%"></div></div>'; document.body.appendChild(hud);
    const big = (this.big = document.createElement('div')); big.style.cssText = 'position:fixed;left:50%;top:32%;transform:translate(-50%,-50%);z-index:12;display:none;pointer-events:none;color:#ffc02a;font:800 120px Impact,"Barlow Condensed",sans-serif;text-shadow:0 5px 0 #000,0 0 26px rgba(0,0,0,.7);text-align:center;white-space:nowrap'; document.body.appendChild(big);
  }
  shout(t, ms = 900) { this.big.textContent = t; this.big.style.fontSize = t.length > 8 ? '74px' : '120px'; this.big.style.display = 'block'; clearTimeout(this._big); this._big = setTimeout(() => (this.big.style.display = 'none'), ms); }

  // ---------------------------------------------------------------- crowd
  makeCrowd() {
    const S = this.site, g = this.game, n = S.seats.length, tint = new THREE.Color(); const at = (geo, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0) => geo.scale(sx, sy, sz).rotateX(rx).translate(x, y, z);
    const join = (list) => { const p = [], q = []; for (let G of list) { G = G.index ? G.toNonIndexed() : G; p.push(...G.attributes.position.array); q.push(...G.attributes.normal.array); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); return G; };
    const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 3, 8), sph = () => new THREE.SphereGeometry(1, 10, 8);
    const shirt = join([at(cap(0.17, 0.3), 0, 0.3, 0, 1.15, 1, 0.8), ...[-1, 1].map((s) => at(cap(0.055, 0.28), s * 0.25, 0.34, 0.06, 1, 1, 1, 0.5))]), skin = join([at(sph(), 0, 0.72, 0.01, 0.1, 0.125, 0.115), at(cap(0.05, 0.05), 0, 0.58, 0), ...[-1, 1].map((s) => at(sph(), s * 0.25, 0.17, 0.17, 0.05, 0.05, 0.06))]), pants = join([-1, 1].flatMap((s) => [at(cap(0.075, 0.3), s * 0.1, 0.05, 0.2, 1, 1, 1, Math.PI / 2), at(cap(0.06, 0.3), s * 0.1, -0.2, 0.42)])), hat = join([at(new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.755, 0.0, 0.118, 0.11, 0.13), at(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 10), 0, 0.765, 0.13)]);
    const cols = { shirt: [0xb8241a, 0x2a5a8a, 0xe8e2d0, 0x2a2a2e, 0xe8772e, 0x3a6a3a, 0x8a6aa8, 0xd8b02a, 0x5a4a3a, 0x7a9ab8], skin: [0xe8c0a0, 0xd8a080, 0xc08a64, 0x8a5a3c, 0x5c3a26], pants: [0x34445e, 0x2a2a2a, 0x5a4a32, 0x4a4a44], hat: [0xf0a020, 0xb8241a, 0x1a1a1a, 0x2a4a6a, 0x4a3222, 0xc8c0a8] };
    const M = new THREE.MeshStandardMaterial({ roughness: 0.9 }), share = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16); share.setUsage(THREE.DynamicDrawUsage); this.crowd = new THREE.Group(); this.fans = S.seats.map((s) => ({ ...s, ph: Math.random() * 6, k: rand(0.5, 1), h: rand(0.92, 1.08) })); this.seatM = share;
    const mid = S.centre; for (const [k, geo] of Object.entries({ shirt, skin, pants, hat })) { const m = new THREE.InstancedMesh(geo, M, n); m.instanceMatrix = share; for (let i = 0; i < n; i++) m.setColorAt(i, tint.setHex(cols[k][Math.floor(Math.random() * cols[k].length)])); m.boundingSphere = new THREE.Sphere(mid.clone(), 48); m.raycast = () => {}; this.crowd.add(m); }
    this.layCrowd(0); g.scene.add(this.crowd);
  }
  layCrowd(t) { const a = this.seatM.array, e = this.excite; this.fans.forEach((f, i) => { const o = i * 16, up = e > 0.05 ? Math.abs(Math.sin(t * (6 + f.k * 3) + f.ph)) * 0.28 * e * f.k : 0, yaw = f.yaw + Math.sin(t * 0.5 + f.ph) * 0.25, c = Math.cos(yaw), s = Math.sin(yaw), h = f.h; a[o] = c * h; a[o + 1] = 0; a[o + 2] = -s * h; a[o + 5] = h; a[o + 8] = s * h; a[o + 10] = c * h; a[o + 12] = f.x; a[o + 13] = f.y + up; a[o + 14] = f.z; a[o + 15] = 1; }); this.seatM.needsUpdate = true; }
  cheer(k = 1) {
    this.excite = Math.min(1, this.excite + k * 0.8); const A = this.game.audio, now = performance.now(); if (!A?.ok() || now - (this._ch || 0) < 700) return; this._ch = now;
    const p = this.site.centre, d = A.at(p, 26); A.burst({ dur: 1.6 + k, f: 850, f2: 650, q: 0.55, gain: 0.34 * k, attack: 0.25, dest: d }); A.burst({ dur: 1.3 + k, f: 1900, f2: 1500, q: 0.8, gain: 0.16 * k, attack: 0.35, dest: d });
    for (let i = 0; i < 5 * k; i++) { const f = rand(320, 620); A.tone({ t: rand(0, 0.7), dur: rand(0.5, 1), type: 'sawtooth', gain: 0.028 * k, curve: [f, f * 1.35, f * 1.25, f * 0.85], vib: 9, vibF: 6, filter: ['bandpass', 1100, 1.2], dest: d }); }
    if (k > 0.7) A.tone({ t: 0.3, dur: 0.5, type: 'sine', gain: 0.05, curve: [1500, 2500, 1900], dest: d });
  }

  // ---------------------------------------------------------------- smoke, steam, mud and flames: one pool of soft puffs
  makeSmoke() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 1, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const map = new THREE.CanvasTexture(c);
    this.puffs = Array.from({ length: 90 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; this.game.scene.add(s); return { s, life: 0, max: 1, v: new THREE.Vector3(), g: 0, a: 1, s0: 1, s1: 1 }; });
  }
  puff(x, y, z, o) { const p = this.puffs.find((q) => q.life <= 0); if (!p) return; p.life = p.max = o.life; p.v.set(o.vx || 0, o.vy || 0, o.vz || 0); p.g = o.g || 0; p.a = o.a ?? 0.6; p.s0 = o.s0; p.s1 = o.s1; p.s.material.color.setHex(o.c); p.s.position.set(x, y, z); p.s.scale.setScalar(o.s0); p.s.material.opacity = 0; p.s.visible = true; }
  runPuffs(dt) { for (const p of this.puffs) { if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) { p.s.visible = false; continue; } const k = 1 - p.life / p.max; p.v.y -= p.g * dt; p.s.position.addScaledVector(p.v, dt); if (p.g && p.s.position.y < this.site.Y) p.life = 0.01; p.s.scale.setScalar(p.s0 + (p.s1 - p.s0) * k); p.s.material.opacity = p.a * Math.min(1, k * 9 + 0.15) * (1 - k); } }
  fume(c, dt) { // what comes out from under the hood
    if (c.hp > 60) return; c.fu = (c.fu || 0) - dt; if (c.fu > 0) return; const v = c.v, f = v.def.L * (v.def.style === 'beetle' ? -0.36 : 0.32), x = v.pos.x + Math.sin(v.yaw) * f + rand(-0.3, 0.3), z = v.pos.z + Math.cos(v.yaw) * f + rand(-0.3, 0.3), y = v.pos.y + (v.def.doorY + 0.35), dead = c.hp <= 0, bad = c.hp < 28; c.fu = dead ? 0.16 : bad ? 0.13 : 0.24;
    this.puff(x, y, z, { life: rand(1.4, 2.4), vy: rand(1.1, 1.9), vx: rand(-0.3, 0.5), vz: rand(-0.3, 0.3), a: dead || bad ? 0.62 : 0.42, s0: 0.5, s1: dead ? 3.4 : 2.4, c: dead ? 0x17130f : bad ? 0x3a3632 : 0xd8d8d4 }); if (dead && c.fire > 0) { c.fire -= 0.16; for (let i = 0; i < 2; i++) this.puff(x + rand(-0.3, 0.3), y - 0.1, z + rand(-0.3, 0.3), { life: 0.45, vy: rand(1.2, 2.2), a: 0.95, s0: 0.65, s1: 0.15, c: pick([0xff7a1a, 0xffb52a, 0xff4a12]) }); }
  }
  mud(x, z, n, sp) { for (let i = 0; i < n; i++) this.puff(x + rand(-0.5, 0.5), this.site.Y + 0.3, z + rand(-0.5, 0.5), { life: rand(0.5, 0.9), vx: rand(-1, 1) * sp, vz: rand(-1, 1) * sp, vy: rand(1.5, 4.2), g: 10, a: 0.95, s0: rand(0.12, 0.3), s1: 0.1, c: 0x2e1d10 }); }

  // ---------------------------------------------------------------- dents: the metal near a hit is really pushed in
  skin(v) {
    const out = [], still = new Set(); v.model.updateMatrixWorld(true); const wheelBits = new Set(); for (const w of v.wheels) w.steerG.traverse((o) => wheelBits.add(o));
    const fixed = (o) => !wheelBits.has(o) && o.position.lengthSq() < 1e-8 && Math.abs(o.quaternion.w) > 0.99999 && o.parent === v.model; v.model.traverse((o) => { if (fixed(o)) still.add(o); });
    v.model.traverse((o) => { if (!o.isMesh || o.userData.part || !o.geometry.attributes.position) return; const A = o.geometry.attributes.position, idx = []; if (o.isSkinnedMesh) { const si = o.geometry.attributes.skinIndex, bones = o.skeleton.bones; for (let i = 0; i < A.count; i++) if (still.has(bones[si.getX(i)])) idx.push(i); } else if (still.has(o)) for (let i = 0; i < A.count; i++) idx.push(i); else return; if (idx.length) out.push({ geo: o.geometry, idx: Uint32Array.from(idx), p0: A.array.slice(), n0: o.geometry.attributes.normal.array.slice() }); });
    return out;
  }
  dentAt(c, wx, wz, nx, nz, k) { // n points into the car
    const v = c.v, s = Math.sin(v.yaw), q = Math.cos(v.yaw), dx = wx - v.pos.x, dz = wz - v.pos.z, lx = dx * q - dz * s, lz = dx * s + dz * q, ix = nx * q - nz * s, iz = nx * s + nz * q, ly = v.def.doorY, R = 0.75 + k * 0.45, amt = 0.07 + k * 0.2; c.dented = true;
    for (const d of c.dent) { const P = d.geo.attributes.position, N = d.geo.attributes.normal, p = P.array, n = N.array, p0 = d.p0; let hit = false; for (const i of d.idx) { const a = i * 3, X = p0[a], Y = p0[a + 1], Z = p0[a + 2], r = Math.hypot(X - lx, (Y - ly) * 0.8, Z - lz); if (r > R) continue; const w = (1 - r / R) ** 1.3, u = Math.sin(X * 11 + Z * 7) * Math.cos(Y * 13 - Z * 9), m = amt * w * (0.75 + 0.55 * u); const gone = Math.hypot(p[a] - X, p[a + 2] - Z), m2 = Math.max(0, Math.min(m, 0.5 - gone)); p[a] += ix * m2; p[a + 2] += iz * m2; p[a + 1] += u * w * 0.035; n[a] += Math.cos(X * 11 + Z * 7) * w * 0.7; n[a + 1] += u * w * 0.6; n[a + 2] += Math.sin(Y * 13 - Z * 9) * w * 0.7; const l = Math.hypot(n[a], n[a + 1], n[a + 2]) || 1; n[a] /= l; n[a + 1] /= l; n[a + 2] /= l; hit = true; } if (hit) P.needsUpdate = N.needsUpdate = true; }
  }
  fix(c) { if (c.dented) for (const d of c.dent) { d.geo.attributes.position.array.set(d.p0); d.geo.attributes.normal.array.set(d.n0); d.geo.attributes.position.needsUpdate = d.geo.attributes.normal.needsUpdate = true; } c.dented = false; const v = c.v; v.speed = 0; v.on = false; v.fuel = 40; v.cond = 100; v.steerA = v.pitch = v.roll = v.vy = 0; v.lights = false; Object.assign(c, { hp: 100, w: 0, back: 0, stuck: 0, dry: 0, fire: 0, out: 0, hits: 0, k: { x: 0, z: 0 } }); v.place(c.home.pos, c.home.yaw); }

  // ---------------------------------------------------------------- signing up
  openMenu() {
    const g = this.game; if (this.on || g.player.vehicle || g.ui.isOpen()) return; if (this.seen) { g.ui.note('A round is on right now! Grab a seat and watch, then sign up.', 'info'); return; }
    let lv = this.level, car = this.pickKey; const wins = g.stats?.derbyWins || 0;
    const html = () => `<div class="pbox" style="width:min(760px,95vw)"><div class="phead"><h2>The Mud Bowl · Demolition Derby</h2><span class="muted">Big Lou · ${wins ? `${wins} win${wins > 1 ? 's' : ''} so far` : 'no wins yet'} · ${esc(g.economy.label())}</span></div><div class="pbody"><p>Smash the other cars until yours is the last one running. The car is ours, so wreck it all you want.</p><div class="sec">PICK A ROUND</div><div class="list">${ROUNDS.map((r, i) => `<div class="row" style="${i === lv ? 'outline:2px solid #f0a020' : ''}"><div><b>${r.name}</b><small>${r.desc} Costs ${fmtMoney(r.fee)}, winner gets ${fmtMoney(r.prize)}.</small></div><button data-lv="${i}">${i === lv ? 'Picked' : 'Pick'}</button></div>`).join('')}</div><div class="sec">PICK YOUR BEATER</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px">${KEYS.map((k, i) => `<button data-car="${i}" style="text-align:left;${i === car ? 'outline:2px solid #f0a020' : ''}"><b>${esc(BEATERS[k].name)}</b><br><small>${BEATERS[k].tag}</small></button>`).join('')}</div><p class="muted">Hit them with your back end when you can: the front is where your radiator is. E twice to give up.</p></div><div class="pfoot"><button data-close>Maybe later</button><button class="primary" data-go>Let's smash (${fmtMoney(ROUNDS[lv].fee)})</button></div></div>`;
    const bind = (el) => { el.querySelectorAll('[data-lv]').forEach((b) => (b.onclick = () => { lv = +b.dataset.lv; redo(el); })); el.querySelectorAll('[data-car]').forEach((b) => (b.onclick = () => { car = +b.dataset.car; redo(el); })); el.querySelector('[data-close]').onclick = () => g.ui.close(); el.querySelector('[data-go]').onclick = () => { if (!g.economy.spend(ROUNDS[lv].fee, 'Derby entry')) return; g.ui.close(); this.start(lv, car); }; };
    const redo = (el) => { g.audio?.click(); const s = el.querySelector('.pbody').scrollTop; el.innerHTML = html(); bind(el); el.querySelector('.pbody').scrollTop = s; }; g.ui.panel(html(), bind);
  }

  // ---------------------------------------------------------------- a round
  start(lv, car) {
    const g = this.game, R = (this.R = ROUNDS[lv]), S = this.site; this.level = lv; this.pickKey = car; g.ui.fade(1); this.starting = true;
    setTimeout(() => {
      this.starting = false; for (const c of this.pit) this.fix(c); const others = this.pit.filter((c) => c.i !== car).sort(() => Math.random() - 0.5).slice(0, R.cars - 1); this.cars = [this.pit[car], ...others]; this.me = this.pit[car];
      this.cars.forEach((c, i) => { const a = (i / this.cars.length) * Math.PI * 2, r = RING - 7; c.v.unpark(); c.v.pos.set(S.centre.x + Math.sin(a) * r, S.Y, S.centre.z + Math.cos(a) * r); c.v.yaw = a + Math.PI; c.v.on = true; c.skill = rand(0.85, 1.1); c.aim = null; c.aimT = 0; c.v.syncModel(0); });
      Object.assign(this, { on: true, t: -3.99, done: 0, left: this.cars.length, hitsMine: 0, shy: false, quitT: 0, talkT: 0, place: 0 }); g.player.stand = null; g.vehicles.enter(this.me.v); this.me.v.radioOn = false; g.ui.showRadio?.(); g.ui.fade(0); this.hud.style.display = 'block'; this.noise();
      g.ui.note('W and S to drive, A and D to steer, V to see your car from outside. Last one running wins!', 'good'); g.ui.subtitle('Announcer: Drivers, START YOUR ENGINES!', 3); this.cheer(0.6);
    }, 420);
  }
  noise() { const A = this.game.audio; if (!A?.ready || this.motors) return; this.motors = ['pontiac', 'truck'].map((k) => { const e = A.makeEngine(k); if (!e) return null; try { const n = A.ctx.createGain(); n.gain.value = 0; e.out.disconnect(); e.out.connect(n); n.connect(A.sfx); e.vol = n; } catch (x) { e.stop(); return null; } return e; }).filter(Boolean); }
  hush() { for (const e of this.motors || []) e.stop(); this.motors = null; }
  hold(v) { return this.on && v === this.me.v && (this.t < 0 || this.me.hp <= 0 || this.done); } // no driving before GO or once you're wrecked
  safe() { return this.on; }
  tryExit() { const g = this.game; if (this.done) return; const now = performance.now(); if (now - this.quitT < 3500) { this.finish(false, true); return; } this.quitT = now; g.ui.note('Give up on this round? Press E again to get out.', 'bad'); }
  vel(c, o) { const v = c.v; o.x = Math.sin(v.yaw) * v.speed + c.k.x; o.z = Math.cos(v.yaw) * v.speed + c.k.z; return o; }
  shove(c, jx, jz, rx, rz) { const v = c.v, m = v.def.mass, dx = jx / m, dz = jz / m, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), f = dx * fx + dz * fz; v.speed = clamp(v.speed + f, -9, 15); c.k.x += dx - fx * f; c.k.z += dz - fz * f; const I = m * (v.def.L ** 2 + v.def.W ** 2) / 12; c.w = clamp(c.w + ((rz * jx - rx * jz) / I) * 0.75, -2.6, 2.6); }
  wound(c, amt, by) {
    if (c.hp <= 0 || this.done || amt <= 0) return; if (this.t > 100) amt *= 1 + (this.t - 100) / 40; if (c === this.me) amt *= this.R.hurt; else if (by === this.me) { amt *= 1.35; }
    c.hp -= amt; if (c.hp <= 0) { c.hp = 0; c.fire = 6; c.v.on = false; c.out = this.left--; this.cheer(1); this.game.audio?.crash(1.2, c.v.pos); this.mud(c.v.pos.x, c.v.pos.z, 8, 3); if (by === this.me && c !== this.me) this.kos = (this.kos || 0) + 1; if (c !== this.me) { this.game.ui.subtitle(`Announcer: ${c.v.def.name} ${pick(OUT)}`, 3); this.talkT = 3; } if (c === this.me) this.finish(false); else if (this.left === 1 && this.me.hp > 0) this.finish(true); }
  }
  // which end took it: engines are up front, trunks are for ramming
  zone(c, x, z) { const v = c.v, f = ((x - v.pos.x) * Math.sin(v.yaw) + (z - v.pos.z) * Math.cos(v.yaw)) / (v.def.L / 2); return (f > 0.45 ? 1.15 : f < -0.45 ? 0.45 : 1); }
  drive(c, dt) { // the other drivers
    const v = c.v, S = this.site, R = this.R, d = v.def; let thr = 0, steer = 0, rev = false;
    if (this.t >= 0 && c.hp > 0 && !this.done) {
      c.aimT -= dt; if (!c.aim || c.aim.hp <= 0 || c.aimT <= 0) { let best = null, bs = 1e9; const onMe = this.cars.filter((o) => o !== c && o !== this.me && o.hp > 0 && o.aim === this.me).length; for (const o of this.cars) { if (o === c || o.hp <= 0 || (o === this.me && onMe >= R.gang && this.left > 2 && !this.shy)) continue; const s = Math.hypot(o.v.pos.x - v.pos.x, o.v.pos.z - v.pos.z) + rand(0, 22) - (this.shy && o === this.me ? 60 : 0); if (s < bs) { bs = s; best = o; } } c.aim = best; c.aimT = rand(2.5, 5.5); }
      const o = c.aim, dx = o ? o.v.pos.x + Math.sin(o.v.yaw) * o.v.speed * 0.45 - v.pos.x : 0, dz = o ? o.v.pos.z + Math.cos(o.v.yaw) * o.v.speed * 0.45 - v.pos.z : 0, ang = wrapAngle(Math.atan2(dx, dz) - v.yaw), dist = Math.hypot(dx, dz);
      if (c.back > 0) { c.back -= dt; thr = -1; steer = c.turn; } else if (Math.abs(ang) > 2.35 && dist < 15) { rev = true; thr = -1; steer = -clamp(wrapAngle(ang + Math.PI) * 1.6, -1, 1); } else { thr = Math.abs(ang) > 1.3 && v.speed > 6 ? 0.1 : 1; steer = clamp(ang * 1.7, -1, 1); }
      c.dry = (c.dry || 0) + dt; if (c.dry > 4 && dist < 11 && Math.abs(ang) > 0.7 && c.back <= 0) { c.dry = 1; c.back = rand(1.2, 2); c.turn = -Math.sign(ang) * rand(0.2, 0.7); } // going round in circles: back off and take a run at it
      c.stuck = Math.abs(v.speed) < 0.9 ? c.stuck + dt : 0; if (c.stuck > 0.55) { c.stuck = 0; if (c.back > 0) c.back = 0; else if (!rev) { c.back = rand(0.8, 1.5); c.turn = -Math.sign(ang || 1) * rand(0.4, 1); } else { c.aimT = 0; v.speed = 2; } }
    }
    const top = R.top * c.skill * (0.6 + c.hp / 250), want = thr > 0 ? top * thr : thr < 0 ? -top * 0.68 : 0; v.speed += clamp(want - v.speed, -(thr ? 8.5 : c.hp > 0 ? 6 : 3.5) * dt, (thr ? 7 : 6) * dt);
    v.steerA = damp(v.steerA, steer * d.steer, 7, dt); v.yaw += clamp((v.speed / d.wb) * Math.tan(v.steerA) * 0.85, -1.8, 1.8) * dt; v.pos.x += Math.sin(v.yaw) * v.speed * dt; v.pos.z += Math.cos(v.yaw) * v.speed * dt; v.pos.y = S.Y;
    if (thr && Math.abs(v.speed) > 4 && Math.random() < dt * 5) this.mud(v.pos.x - Math.sin(v.yaw) * d.wb * 0.5 * Math.sign(v.speed), v.pos.z - Math.cos(v.yaw) * d.wb * 0.5 * Math.sign(v.speed), 1, 0.8);
  }
  // called by Vehicles.update right after your own car has moved
  step(dt) {
    if (!this.on) return; const S = this.site, C = this.cars, me = this.me, g = this.game, A = this._a ||= {}, D = this._b ||= {}; const was = this.t; this.t += dt; this.talkT -= dt;
    if (was < 0) { const n = Math.ceil(-this.t); if (Math.ceil(-was) !== n || was < -3.95) { if (this.t < 0 && n <= 3) { this.shout(String(n)); g.audio?.tone({ f0: 440, dur: 0.22, type: 'square', gain: 0.07 }); } } if (this.t >= 0) { this.shout('SMASH!', 1100); g.audio?.tone({ f0: 880, dur: 0.7, type: 'square', gain: 0.08 }); g.audio?.horn(S.centre); this.cheer(1); } }
    if (this.t > 0 && !this.done) { me.dry = (me.dry || 0) + dt; const shy = me.dry > 14; if (shy && !this.shy) { g.ui.subtitle(`Announcer: Number ${me.v.def.num} is HIDING! Go get 'em, boys!`, 3); this.talkT = 3; for (const c of C) c.aimT = 0; } this.shy = shy; } // no sitting it out
    for (const c of C) if (c !== me) this.drive(c, dt); if (me.v.speed && this.t < 0) me.v.speed = 0;
    if (Math.abs(me.v.speed) > 4 && Math.random() < dt * 7) this.mud(me.v.pos.x - Math.sin(me.v.yaw) * 1.6, me.v.pos.z - Math.cos(me.v.yaw) * 1.6, 1, 0.8);
    for (const c of C) { const v = c.v, e = Math.exp(-3.4 * dt); v.pos.x += c.k.x * dt; v.pos.z += c.k.z * dt; v.yaw += c.w * dt; c.k.x *= e; c.k.z *= e; c.w *= Math.exp(-3.8 * dt); v.roll = damp(v.roll, clamp((c.k.x * Math.cos(v.yaw) - c.k.z * Math.sin(v.yaw)) * 0.03, -0.14, 0.14), 9, dt); v.pitch = damp(v.pitch, clamp(-(v.speed - (c.ps ?? 0)) / Math.max(dt, 0.008) * 0.004, -0.09, 0.09), 8, dt); c.ps = v.speed; }
    // car against car
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
      const a = C[i], b = C[j], p = a.v, q = b.v; if (Math.hypot(p.pos.x - q.pos.x, p.pos.z - q.pos.z) > (p.def.L + q.def.L) / 2 + 0.2) continue; let deep = 0, nx = 0, nz = 0, cx = 0, cz = 0; const ra = p.def.W / 2, rb = q.def.W / 2, oa = p.def.L / 2 - ra, ob = q.def.L / 2 - rb;
      for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const ax = p.pos.x + Math.sin(p.yaw) * oa * m, az = p.pos.z + Math.cos(p.yaw) * oa * m, bx = q.pos.x + Math.sin(q.yaw) * ob * n, bz = q.pos.z + Math.cos(q.yaw) * ob * n, dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz) || 0.01, o = ra + rb - d; if (o > deep) { deep = o; nx = dx / d; nz = dz / d; cx = ax + nx * ra; cz = az + nz * ra; } }
      if (!deep) continue; const ma = p.def.mass, mb = q.def.mass, sh = deep * 0.55 / (ma + mb); p.pos.x -= nx * sh * mb * 2; p.pos.z -= nz * sh * mb * 2; q.pos.x += nx * sh * ma * 2; q.pos.z += nz * sh * ma * 2;
      this.vel(a, A); this.vel(b, D); const va = A.x * nx + A.z * nz, vb = -(D.x * nx + D.z * nz), vr = va + vb; if (vr <= 0.05) continue; const J = 1.3 * vr * (ma * mb) / (ma + mb); this.shove(a, -nx * J, -nz * J, cx - p.pos.x, cz - p.pos.z); this.shove(b, nx * J, nz * J, cx - q.pos.x, cz - q.pos.z);
      if (vr > 2.6) { const e = (vr - 2.4) ** 1.12 * 1.35, ka = va > vb + 1 ? 0.55 : 1, kb = vb > va + 1 ? 0.55 : 1, k = clamp((vr - 2.6) / 13, 0, 1); this.crunch(a, b, cx, cz, nx, nz, k, vr); this.wound(a, e * this.zone(a, cx, cz) * ka * Math.sqrt(1700 / ma), b); this.wound(b, e * this.zone(b, cx, cz) * kb * Math.sqrt(1700 / mb), a); for (const [c, u] of [[a, va], [b, vb]]) if (c !== me && u > 3 && c.hp > 0 && c.back <= 0 && Math.random() < 0.6) { c.back = rand(0.7, 1.5); c.turn = rand(-1, 1); } }
    }
    // the wall
    for (const c of C) { const v = c.v, o = v.def.L / 2 - v.def.W / 2; for (const s of [1, -1]) { const x = v.pos.x + Math.sin(v.yaw) * o * s - S.centre.x, z = v.pos.z + Math.cos(v.yaw) * o * s - S.centre.z, r = Math.hypot(x, z), over = r - (RING - 0.1 - v.def.W / 2); if (over <= 0) continue; const nx = x / r, nz = z / r; v.pos.x -= nx * over; v.pos.z -= nz * over; this.vel(c, A); const u = A.x * nx + A.z * nz; if (u <= 0.05) continue; const m = v.def.mass * 0.62 * u; this.shove(c, -nx * m * 1.25, -nz * m * 1.25, (x - nx * -v.def.W / 2) + S.centre.x - v.pos.x, (z - nz * -v.def.W / 2) + S.centre.z - v.pos.z); if (u > 5) { const k = clamp((u - 5) / 14, 0, 0.7); this.dentAt(c, S.centre.x + nx * RING, S.centre.z + nz * RING, -nx, -nz, k); g.audio?.crash(0.2 + k, v.pos); this.wound(c, (u - 5) * 0.7 * this.zone(c, S.centre.x + nx * RING, S.centre.z + nz * RING), null); } } }
    for (const c of C) { c.v.cond = Math.max(30, c.hp); if (c.hp <= 0) c.v.on = false; this.fume(c, dt); c.v.syncModel(dt); }
    if (this.motors) { let sp = 0, n = 0; for (const c of C) if (c !== me && c.hp > 0) { sp += Math.abs(c.v.speed); n++; } const m = n ? sp / n : 0; this.motors.forEach((e, i) => { e.set(0.25 + clamp(m / 13, 0, 1) * 0.6 + Math.sin(this.t * (1.7 + i)) * 0.12, n ? 0.75 : 0, n > i); e.vol.gain.value = 0.16 + n * 0.035; }); }
    if (!this.done && this.talkT <= -14 && this.t > 5) { this.talkT = 0; g.ui.subtitle(`Announcer: ${this.t > 100 ? 'These cars are falling apart! Somebody finish it!' : `${this.left} cars still running and the mud is flying!`}`, 3); }
    if (this.done) { this.done -= dt; if (this.done <= 0) this.results(); } this.showHud();
  }
  crunch(a, b, x, z, nx, nz, k, vr) {
    const g = this.game, me = this.me, idle = (c) => c === me && Math.abs(c.v.speed) < 1.5 && !g.input.down('KeyW') && !g.input.down('KeyS');
    const parked = idle(a) || idle(b); a.dry = b.dry = 0; if (parked) me.dry = this.shy ? 20 : 8; // being hit while parked doesn't count
    const mine = a === me || b === me; g.audio?.crash(0.25 + k * 1.1, new THREE.Vector3(x, this.site.Y + 0.8, z)); if (vr > 3.4) { this.dentAt(a, x, z, -nx, -nz, k); this.dentAt(b, x, z, nx, nz, k); } this.mud(x, z, 2 + Math.round(k * 6), 1 + k * 3);
    for (let i = 0; i < 2 + k * 5; i++) this.puff(x, this.site.Y + 0.7, z, { life: rand(0.2, 0.45), vx: rand(-5, 5), vz: rand(-5, 5), vy: rand(1, 4), g: 9, a: 1, s0: 0.12, s1: 0.03, c: 0xffd070 }); if (mine) { this.hitsMine++; this.jolt = Math.min(1, (this.jolt || 0) + 0.25 + k); }
    if (k > 0.3) this.cheer(0.25 + k * 0.6); if (k > 0.42 && this.talkT <= 0) { this.talkT = 5; g.ui.subtitle('Announcer: ' + pick(HIT), 2.5); }
  }
  shake(cam, dt) { if (!(this.jolt > 0.01)) return; this.jolt *= Math.exp(-6 * dt); const j = this.jolt * 0.12; cam.position.x += rand(-j, j); cam.position.y += rand(-j, j); cam.rotation.z += rand(-j, j) * 0.35; }
  showHud() { const h = Math.round(this.me.hp), e = this.hud, key = this.left + '|' + h + '|' + this.hitsMine; if (key === this._hk) return; this._hk = key; e.querySelector('[data-l]').textContent = `CARS LEFT ${this.left}`; e.querySelector('[data-h]').textContent = `HITS ${this.hitsMine}`; const b = e.querySelector('[data-b]'); b.style.width = h + '%'; b.style.background = h > 55 ? '#58c040' : h > 25 ? '#f0a020' : '#e0341e'; }
  finish(won, quit) {
    if (this.done) return; this.won = won; this.place = won ? 1 : quit ? this.left : this.me.out; this.done = quit ? 0.01 : 4; if (quit) return; const g = this.game; this.shout(won ? 'YOU WIN!' : 'WRECKED!', 3200); this.cheer(1);
    if (won) { (g.stats ||= {}).derbyWins = (g.stats.derbyWins || 0) + 1; g.ui.subtitle(`Announcer: ${this.me.v.def.name} WINS THE MUD BOWL!`, 4); const P = this.me.v.pos; for (let i = 0; i < 34; i++) this.puff(P.x + rand(-3, 3), P.y + rand(4, 7), P.z + rand(-3, 3), { life: rand(2, 3.5), vy: rand(-0.6, 0.8), vx: rand(-1, 1), vz: rand(-1, 1), g: 0.5, a: 1, s0: 0.22, s1: 0.18, c: pick([0xff4a3a, 0xffd02a, 0x4ac8ff, 0x7dff5a, 0xff7ad8]) }); } else g.ui.subtitle('Announcer: And that is the end of the road for number ' + this.me.v.def.num + '!', 4);
  }
  stop() { // everything back to the pits, whatever the reason
    const g = this.game; this.on = false; this.done = 0; this.jolt = 0; this.hud.style.display = this.big.style.display = 'none'; this._hk = null; this.hush(); this.cars = []; for (const c of this.pit) this.fix(c); g.audio && (this.excite = Math.min(this.excite, 0.5));
  }
  results() {
    const g = this.game, S = this.site, R = this.R, n = this.cars.length, pl = this.place, prize = pl === 1 ? R.prize : pl === 2 ? Math.round(R.prize * 0.25) : 0, hits = this.hitsMine, lv = this.level, car = this.pickKey, name = this.me.v.def.name; const nth = ['', '1st', '2nd', '3rd'][pl] || pl + 'th';
    this.done = 0; if (g.player.vehicle === this.me.v) g.vehicles.exit(true); this.stop(); g.player.teleport(S.spot.x, S.spot.z, Math.atan2(-(S.look.x - S.spot.x), -(S.look.z - S.spot.z))); g.player.pitch = 0; if (prize) { g.economy.earn(prize, 'Derby prize'); g.audio?.cash(); }
    g.ui.panel(`<div class="pbox" style="width:min(480px,94vw)"><div class="phead"><h2>${pl === 1 ? '🏆 You won the Mud Bowl!' : `${nth} place out of ${n}`}</h2></div><div class="pbody"><p>${pl === 1 ? `${esc(name)} was the last one running.` : 'Your beater is scrap. The crew will hammer it back together.'}</p><div class="kv"><span>Round</span><span>${R.name}</span><span>Hits</span><span>${hits}</span><span>Prize</span><span>${prize ? fmtMoney(prize) : 'nothing this time'}</span><span>Wins so far</span><span>${g.stats?.derbyWins || 0}</span></div></div><div class="pfoot"><button data-close>Done</button><button data-menu>Change car or round</button><button class="primary" data-again>Go again (${fmtMoney(R.fee)})</button></div></div>`, (el) => { el.querySelector('[data-again]').onclick = () => { if (!g.economy.spend(R.fee, 'Derby entry')) return; g.ui.close(); this.start(lv, car); }; el.querySelector('[data-menu]').onclick = () => { g.ui.close(); this.openMenu(); }; });
  }

  // ---------------------------------------------------------------- friends in multiplayer see the round from the stands
  share() { return this.cars.map((c) => [c.i, +c.v.pos.x.toFixed(2), +c.v.pos.z.toFixed(2), +c.v.yaw.toFixed(3), Math.round(c.hp), c === this.me ? 1 : 0]); }
  watch(list) { if (this.on || this.starting || !this.pit || !Array.isArray(list)) return; if (!this.seen) for (const c of this.pit) c.v.unpark(); this.seen = { t: performance.now(), list }; }
  watching(dt) {
    const s = this.seen; if (performance.now() - s.t > 2500 || this.on || this.starting) { this.seen = null; for (const c of this.pit) if (!this.on || !this.cars.includes(c)) { c.v.model.scale.setScalar(1); if (!this.on) this.fix(c); } return; }
    const k = Math.min(1, dt * 10); for (const c of this.pit) { const e = s.list.find((q) => q[0] === c.i); if (!e) { if (!c.v.col) c.v.park(); continue; } const v = c.v; const far = Math.hypot(e[1] - v.pos.x, e[2] - v.pos.z) > 12, q = far ? 1 : k, x = v.pos.x, z = v.pos.z; if (e[4] < c.hp - 2) { this.dentAt(c, v.pos.x + rand(-1, 1), v.pos.z + rand(-1, 1), rand(-1, 1), rand(-1, 1), 0.4); this.game.audio?.crash(0.5, v.pos); this.mud(v.pos.x, v.pos.z, 4, 2); this.cheer(0.4); } c.hp = e[4]; if (c.hp <= 0 && !c.out) { c.out = 1; c.fire = 6; } v.pos.x += (e[1] - v.pos.x) * q; v.pos.z += (e[2] - v.pos.z) * q; v.pos.y = this.site.Y; v.yaw += wrapAngle(e[3] - v.yaw) * q; v.speed = far ? 0 : ((v.pos.x - x) * Math.sin(v.yaw) + (v.pos.z - z) * Math.cos(v.yaw)) / Math.max(dt, 0.005); v.model.scale.setScalar(e[5] ? 0.0001 : 1); this.fume(c, dt); v.syncModel(dt); } // [5]: the friend's own car is already drawn by multiplayer.js
  }
  update(dt) {
    if (!this.pit) return; const g = this.game, S = this.site, d = Math.hypot(g.camera.position.x - S.centre.x, g.camera.position.z - S.centre.z), near = d < 320 && !(g.regions && g.regions.at && g.regions.at !== 'A'); this.crowd.visible = near; if (this.on && g.player.vehicle !== this.me.v) this.stop(); // teleported away, loaded a save...
    this.lou.update(dt); if (this.seen) this.watching(dt); if (!near) return; this.runPuffs(dt); this.excite = Math.max(this.on || this.seen ? 0.12 : 0, this.excite - dt * 0.45); this._ct = (this._ct || 0) - dt; if (d < 130 && this._ct <= 0) { this._ct = this.excite > 0.05 ? 0.033 : 0.12; this.layCrowd(performance.now() / 1000); }
  }
}
