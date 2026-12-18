// Watercraft: kayak, canoe, aluminum fishing boats with outboards, and the offshore boat for Driftwood Bay.
// Models are lofted hulls (station sections), physics is a small arcade water model (thrust, keel drag, side slip,
// shallow-water grounding, bridge clearance). Vehicle.drive() hands boats to driveBoat().
import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../core/utils.js';
import { buildHuman } from './npc.js';

// price is before 5% GST. marina: where it is sold ('lake' = Loon Lake Marina, 'sea' = Driftwood Landing)
export const BOAT_DEFS = {
  kayak: { style: 'kayak', name: 'Wavecrest 11 Touring Kayak', type: 'boat', boat: 'paddle', marina: 'lake', engine: null, price: 850, color: 0xe8a62a, mass: 30, power: 0, top: 3.2, grip: 1, steer: 1, wb: 3, L: 3.4, W: 0.72, cab: false, cargo: 25, fuelCap: 0, burn: 0, clear: 9, draft: 0.12, height: 0.6, seats: 1, desc: 'Sleek, quick and silent. Paddle it with W, steer A/D, and hold Shift to dig in. Slips up creeks where a motor can\'t.' },
  canoe: { style: 'canoe', name: 'Northwoods 16 ft Canoe', type: 'boat', boat: 'paddle', marina: 'lake', engine: null, price: 1450, color: 0x2f6a4a, mass: 40, power: 0, top: 2.6, grip: 1, steer: 1, wb: 4, L: 4.9, W: 0.96, cab: false, cargo: 200, fuelCap: 0, burn: 0, clear: 9, draft: 0.17, height: 0.7, seats: 2, desc: 'Stable, roomy and quiet. Carries a quartered moose and a cooler. Paddle with W, steer A/D.' },
  skiff: { style: 'skiff', name: 'Pikecast 16 Aluminum Boat, 25 hp', type: 'boat', boat: 'outboard', marina: 'lake', engine: 'outboard', price: 9800, color: 0x2c4a6a, mass: 380, power: 22, top: 12.5, grip: 1, steer: 1, wb: 4, L: 4.9, W: 1.75, cab: false, cargo: 320, fuelCap: 25, lph: 12, burn: 40, clear: 9, draft: 0.28, height: 1.3, seats: 3, desc: 'A riveted-aluminum fishing boat with a 25 hp outboard and a pedestal seat. Planes across Loon Lake and runs the creeks.' },
  skiff_big: { style: 'skiff_big', name: 'Riverrunner 18 Deep-V Aluminum, 60 hp', type: 'boat', boat: 'outboard', marina: 'lake', engine: 'outboard', price: 18900, color: 0x1f4a34, mass: 620, power: 48, top: 17.5, grip: 1, steer: 1, wb: 4.8, L: 5.6, W: 2.05, cab: false, cargo: 480, fuelCap: 48, lph: 24, burn: 55, clear: 9, draft: 0.36, height: 1.5, seats: 4, desc: 'A deep-V 18-footer with a 60 hp four-stroke, windshield and live well. Fast, dry and big enough for the whole camp.' },
  offshore: { style: 'offshore', name: 'Pacific Pioneer 27 Offshore Fisher', type: 'boat', boat: 'inboard', marina: 'sea', engine: 'inboard', price: 94000, color: 0xe8e8e2, mass: 3400, power: 150, top: 16, grip: 1, steer: 1, wb: 6.5, L: 8.3, W: 2.9, cab: false, cargo: 900, fuelCap: 300, lph: 68, burn: 150, clear: 9, draft: 0.95, height: 2.9, seats: 4, desc: 'A twin-outboard offshore fisherman with a cuddy cabin, T-top, outriggers and fish hold. Built for halibut and salmon on the open bay.' },
  yacht: { style: 'yacht', name: 'Seahaven 46 Houseboat Cruiser', type: 'boat', boat: 'inboard', marina: 'sea', engine: 'inboard', price: 285000, color: 0xf2f0ea, mass: 19000, power: 170, top: 9.5, grip: 1, steer: 0.8, wb: 8, L: 14.5, W: 4.9, cab: false, cargo: 2600, fuelCap: 1100, lph: 110, burn: 160, clear: 9, draft: 1.15, height: 6, seats: 6, desc: 'A floating house: master cabin with a real bed, a galley with a wood stove, a flybridge helm, a big cargo hold and a deckhand named Mack who comes with the boat and mans the harpoon gun. Slow, steady and made for days at sea. Press I aboard to go below.' },
};

const alum = new THREE.MeshStandardMaterial({ color: 0xaab2b8, metalness: 0.7, roughness: 0.38, side: THREE.DoubleSide });
const alumDark = new THREE.MeshStandardMaterial({ color: 0x7e868c, metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide });
const M = (c, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: THREE.DoubleSide });
const mats = {}; const mm = (c, r = 0.6, m = 0) => (mats[c + '_' + r + '_' + m] ||= M(c, r, m));
const glass = new THREE.MeshStandardMaterial({ color: 0x9fb8c4, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });

function bx(parent, w, h, d, m, x, y, z, rx = 0, ry = 0, rz = 0) { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.rotation.set(rx, ry, rz); me.castShadow = true; me.receiveShadow = true; parent.add(me); return me; }
function cy(parent, r1, r2, h, m, x, y, z, rx = 0, ry = 0, rz = 0, seg = 10) { const me = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); me.position.set(x, y, z); me.rotation.set(rx, ry, rz); me.castShadow = true; parent.add(me); return me; }

// hull from station sections: each station {z, hw (half-width at the sheer), yk (keel y), ys (sheer y), p (section fullness: 1 = V, 4+ = flat bottom)}
function loft(st, M, mat, caps = [false, false]) {
  const pos = [], idx = [], S = st.length;
  for (const s of st) for (let i = 0; i <= M; i++) { const t = i / M * 2 - 1; pos.push(s.hw * t, s.yk + (s.ys - s.yk) * Math.pow(Math.abs(t), s.p ?? 1.6), s.z); }
  for (let k = 0; k < S - 1; k++) for (let i = 0; i < M; i++) { const a = k * (M + 1) + i, b = a + 1, c = a + M + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  caps.forEach((on, ci) => {
    if (!on) return; const k = ci ? S - 1 : 0; let cx = 0, cyy = 0; const base = pos.length / 3;
    for (let i = 0; i <= M; i++) { const o = (k * (M + 1) + i) * 3; pos.push(pos[o], pos[o + 1], pos[o + 2]); cyy += pos[o + 1]; }
    cyy /= M + 1; pos.push(0, cyy, st[k].z); const c = pos.length / 3 - 1; for (let i = 0; i < M; i++) idx.push(c, base + i, base + i + 1);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const me = new THREE.Mesh(g, mat); me.castShadow = true; me.receiveShadow = true; return me;
}
const ease = (a, p) => Math.pow(Math.abs(a), p);

function paddle(g, y) {
  const p = new THREE.Group(); const wood = mm(0x6a4a2a, 0.6), blade = mm(0x2a2a2a, 0.5);
  cy(p, 0.018, 0.018, 2.15, wood, 0, 0, 0, 0, 0, Math.PI / 2, 6);
  for (const s of [-1, 1]) bx(p, 0.2, 0.012, 0.42, blade, s * 1.12, 0, 0);
  p.position.set(0, y, 0.2); g.add(p); g.userData.paddle = p; return p;
}
function outboard(g, x, y, z, col, scale = 1) {
  const o = new THREE.Group(); const cowl = mm(col, 0.4, 0.2), dark = mm(0x222222, 0.7);
  bx(o, 0.42, 0.56, 0.5, cowl, 0, 0.3, 0); bx(o, 0.18, 0.62, 0.2, alumDark, 0, -0.3, -0.04); bx(o, 0.14, 0.34, 0.3, cowl, 0, -0.66, 0.02);
  cy(o, 0.015, 0.015, 0.4, dark, 0, -0.62, -0.16, 0.2, 0, Math.PI / 2, 5); bx(o, 0.04, 0.34, 0.1, alumDark, 0, -0.66, -0.14, 0, 0, 0.5); bx(o, 0.04, 0.34, 0.1, alumDark, 0, -0.66, -0.14, 0, 0, -0.5);
  bx(o, 0.05, 0.05, 0.9, dark, 0, 0.22, 0.6, 0.35, 0, 0); // tiller / control handle
  o.scale.setScalar(scale); o.position.set(x, y, z); g.add(o); return o;
}

function kayakModel(g, def, P) {
  const L = def.L, W = def.W, st = [], dk = [];
  for (let i = 0; i <= 22; i++) {
    const u = i / 22 * 2 - 1, a = Math.abs(u), z = u * L / 2, hw = (W / 2) * Math.pow(Math.max(0, 1 - Math.pow(a, 2.3)), 0.55);
    const yk = -0.1 + 0.2 * ease(a, 3), ys = 0.08 + 0.12 * ease(a, 2.6);
    st.push({ z, hw, yk, ys, p: 1.8 }); dk.push({ z, hw: hw * 0.985, yk: ys + 0.14 * (1 - a * a) * (a > 0.9 ? 0.6 : 1), ys, p: 2.2 });
  }
  g.add(loft(st, 16, P)); g.add(loft(dk, 16, mm(0xe8e8e2, 0.4, 0.1)));
  const coam = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.07, 18), mm(0x1c1c1c, 0.6)); coam.scale.set(1, 1, 1.55); coam.position.set(0, 0.26, -0.12); g.add(coam);
  bx(g, 0.34, 0.06, 0.34, mm(0x30343a, 0.9), 0, 0.12, -0.22); // seat pad
  paddle(g, 0.46);
  return { seat: new THREE.Vector3(0, 0.74, -0.12) };
}
function canoeModel(g, def, P) {
  const L = def.L, W = def.W, st = [];
  for (let i = 0; i <= 24; i++) { const u = i / 24 * 2 - 1, a = Math.abs(u), z = u * L / 2, hw = (W / 2) * Math.pow(Math.max(0, 1 - Math.pow(a, 2.1)), 0.5); st.push({ z, hw, yk: -0.17 + 0.32 * ease(a, 3), ys: 0.3 + 0.2 * ease(a, 2.3), p: 1.5 }); }
  g.add(loft(st, 16, P));
  const wood = mm(0xb8895a, 0.6); // gunwales, thwarts, cane seats
  for (const s of [-1, 1]) { let prev = null; for (let i = 0; i <= 24; i += 2) { const u = i / 24 * 2 - 1, a = Math.abs(u), hw = (W / 2) * Math.pow(Math.max(0, 1 - Math.pow(a, 2.1)), 0.5), ys = 0.3 + 0.2 * ease(a, 2.3), z = u * L / 2; if (prev) { const dx = s * hw - prev.x, dy = ys - prev.y, dz = z - prev.z; const len = Math.hypot(dx, dy, dz); const me = bx(g, 0.04, 0.04, len, wood, (s * hw + prev.x) / 2, (ys + prev.y) / 2 + 0.02, (z + prev.z) / 2); me.lookAt(me.position.x + dx, me.position.y + dy, me.position.z + dz); } prev = { x: s * hw, y: ys, z }; } }
  bx(g, W * 0.9, 0.05, 0.1, wood, 0, 0.42, 0.15); bx(g, W * 0.82, 0.05, 0.28, mm(0xc8a878, 0.9), 0, 0.3, -1.05); bx(g, W * 0.8, 0.05, 0.28, mm(0xc8a878, 0.9), 0, 0.28, 1.0);
  bx(g, 0.5, 0.03, 1.0, mm(0x4a3a2a, 0.9), 0, -0.1, -0.1);
  paddle(g, 0.55).position.z = -0.8;
  return { seat: new THREE.Vector3(0, 0.92, -1.05) };
}
function skiffModel(g, def, P) {
  const L = def.L, W = def.W, big = def.style === 'skiff_big', st = [];
  const vee = big ? 2.2 : 5.5;
  for (let i = 0; i <= 26; i++) {
    const u = i / 26 * 2 - 1, z = u * L / 2, t = clamp((u - 0.12) / 0.88, 0, 1), hw = (W / 2) * (t > 0 ? Math.pow(1 - Math.pow(t, 1.7), 0.7) : 1);
    st.push({ z, hw, yk: (big ? -0.36 : -0.27) + 0.2 * Math.pow(t, 2), ys: 0.5 + 0.2 * Math.pow(t, 2.2), p: vee });
  }
  g.add(loft(st, 12, alum, [true, false]));
  for (const s of [-1, 1]) { // painted stripe and gunwale tube
    let prev = null; for (let i = 0; i <= 26; i += 2) { const u = i / 26 * 2 - 1, z = u * L / 2, t = clamp((u - 0.12) / 0.88, 0, 1), hw = (W / 2) * (t > 0 ? Math.pow(1 - Math.pow(t, 1.7), 0.7) : 1), ys = 0.5 + 0.2 * Math.pow(t, 2.2); if (prev) { const dx = s * hw - prev.x, dy = ys - prev.y, dz = z - prev.z, len = Math.hypot(dx, dy, dz); const me = bx(g, 0.06, 0.05, len, alumDark, (s * hw + prev.x) / 2, (ys + prev.y) / 2, (z + prev.z) / 2); me.lookAt(me.position.x + dx, me.position.y + dy, me.position.z + dz); const sp = bx(g, 0.012, 0.13, len, P, (s * hw + prev.x) / 2 * 0.985, (ys + prev.y) / 2 - 0.12, (z + prev.z) / 2); sp.lookAt(sp.position.x + dx, sp.position.y + dy, sp.position.z + dz); } prev = { x: s * hw, y: ys, z }; }
  }
  bx(g, W * 0.92, 0.04, 0.34, alumDark, 0, 0.3, 1.35); bx(g, W * 0.92, 0.04, 0.34, alumDark, 0, 0.3, -1.55); // bench seats
  bx(g, W * 0.8, 0.05, 1.5, mm(0x8a8f92, 0.7, 0.4), 0, -0.22, 0.2); // floor ribs
  // bow deck
  bx(g, W * 0.55, 0.03, 0.9, alumDark, 0, 0.55, L / 2 - 0.9);
  // side console, wheel, windshield
  const cx = 0.5; bx(g, 0.55, 0.7, 0.75, P, cx, 0.35, -0.3); bx(g, 0.5, 0.05, 0.6, mm(0x222222, 0.6), cx, 0.74, -0.25);
  cy(g, 0.17, 0.17, 0.025, mm(0x1a1a1a, 0.6), cx, 0.95, -0.56, 0.9, 0, 0, 16);
  bx(g, 0.62, 0.34, 0.025, glass, cx, 1.08, -0.2, -0.3, 0, 0);
  bx(g, 0.34, 0.07, 0.34, mm(0x2a2a2a, 0.8), cx, 0.55, -0.82); cy(g, 0.04, 0.04, 0.5, alumDark, cx, 0.3, -0.82, 0, 0, 0, 8); // pedestal seat
  outboard(g, 0, 0.62, -L / 2 - 0.18, P.color.getHex(), big ? 1.25 : 1.0); bx(g, 0.5, 0.18, 0.16, alumDark, 0, 0.45, -L / 2 + 0.02);
  if (big) { bx(g, W * 0.8, 0.03, 0.05, mm(0xc0c0c0, 0.3, 0.8), 0, 1.0, 0.25); for (const s of [-1, 1]) cy(g, 0.015, 0.015, 0.5, mm(0xc0c0c0, 0.3, 0.8), s * W * 0.4, 0.78, 0.25, 0, 0, 0, 6); }
  for (const s of [-1, 1]) cy(g, 0.02, 0.02, 0.3, mm(0xc8c8c8, 0.4, 0.5), s * (W / 2 - 0.12), 0.62, -0.1, 0, 0, -s * 0.3, 6); // rod holders
  return { seat: new THREE.Vector3(cx - 0.05, 1.5, -0.82) };
}
function offshoreModel(g, def, P) {
  const L = def.L, W = def.W, st = [];
  for (let i = 0; i <= 30; i++) {
    const u = i / 30 * 2 - 1, z = u * L / 2, t = clamp((u - 0.05) / 0.95, 0, 1), hw = (W / 2) * (t > 0 ? Math.pow(1 - Math.pow(t, 1.9), 0.65) : 1);
    st.push({ z, hw, yk: -0.8 + 0.78 * Math.pow(t, 1.4), ys: 0.95 + 0.5 * Math.pow(t, 2.0), p: 1.15 });
  }
  g.add(loft(st, 12, P, [true, false]));
  const stripe = mm(0x1d3a5a, 0.5), teak = mm(0xb08a56, 0.7), white = mm(0xf0f0ea, 0.4);
  for (const s of [-1, 1]) { let prev = null; for (let i = 0; i <= 30; i += 2) { const u = i / 30 * 2 - 1, z = u * L / 2, t = clamp((u - 0.05) / 0.95, 0, 1), hw = (W / 2) * (t > 0 ? Math.pow(1 - Math.pow(t, 1.9), 0.65) : 1), ys = 0.95 + 0.5 * Math.pow(t, 2.0); if (prev) { const dx = s * hw - prev.x, dy = ys - prev.y, dz = z - prev.z, len = Math.hypot(dx, dy, dz); const me = bx(g, 0.1, 0.1, len, white, (s * hw + prev.x) / 2, (ys + prev.y) / 2 + 0.03, (z + prev.z) / 2); me.lookAt(me.position.x + dx, me.position.y + dy, me.position.z + dz); const sp = bx(g, 0.02, 0.18, len, stripe, (s * hw + prev.x) / 2 * 0.99, (ys + prev.y) / 2 - 0.3, (z + prev.z) / 2); sp.lookAt(sp.position.x + dx, sp.position.y + dy, sp.position.z + dz); } prev = { x: s * hw, y: ys, z }; } }
  bx(g, W * 0.85, 0.06, L * 0.4, teak, 0, 0.62, -L * 0.2); // cockpit sole
  bx(g, W * 0.85, 0.06, 2.6, white, 0, 1.0, L * 0.28); // foredeck
  // cuddy cabin
  bx(g, W * 0.62, 1.0, 1.9, white, 0, 1.55, 1.45); for (const s of [-1, 1]) bx(g, 0.02, 0.4, 1.2, glass, s * W * 0.31, 1.65, 1.5);
  bx(g, W * 0.6, 0.06, 1.95, white, 0, 2.07, 1.45);
  bx(g, W * 0.64, 0.55, 0.03, glass, 0, 2.0, 0.55, -0.45, 0, 0); // windshield
  // helm console + seats
  bx(g, 1.0, 0.85, 0.6, white, 0, 1.0, 0.05); bx(g, 0.8, 0.04, 0.4, mm(0x1a1a1a, 0.4), 0, 1.45, 0.08, -0.35, 0, 0);
  cy(g, 0.2, 0.2, 0.03, mm(0x1a1a1a, 0.6), 0, 1.55, -0.12, 0.7, 0, 0, 16);
  for (const s of [-1, 1]) { bx(g, 0.42, 0.1, 0.42, mm(0x2a2e34, 0.8), s * 0.36, 1.0, -0.6); cy(g, 0.05, 0.05, 0.5, alumDark, s * 0.36, 0.75, -0.6, 0, 0, 0, 8); }
  // T-top: roof on four poles, with rod launchers and outriggers
  bx(g, W * 0.92, 0.08, 2.5, white, 0, 3.0, -0.35);
  for (const sx of [-1, 1]) for (const sz of [-1.3, 0.8]) cy(g, 0.03, 0.03, 2.0, mm(0xd8d8d8, 0.3, 0.6), sx * W * 0.4, 2.0, sz - 0.35, 0, 0, 0, 6);
  for (const s of [-1, 1]) { const o = cy(g, 0.016, 0.03, 5.2, mm(0xd8d8d8, 0.3, 0.6), s * 1.9, 3.5, -0.4, 0, 0, s * -1.0, 6); o.position.set(s * 1.55, 3.9, -0.4); }
  for (let i = 0; i < 6; i++) cy(g, 0.03, 0.03, 0.4, mm(0xc8c8c8, 0.4, 0.5), (i - 2.5) * 0.35, 3.15, -1.45, 0.5, 0, 0, 6);
  bx(g, 0.9, 0.4, 0.8, mm(0xc9ccd0, 0.5), 0, 0.85, -L * 0.36); // fish box
  for (const s of [-1, 1]) cy(g, 0.02, 0.02, 0.32, mm(0xc8c8c8, 0.4, 0.5), s * (W / 2 - 0.1), 1.2, -1.3, 0, 0, -s * 0.35, 6);
  for (const s of [-0.5, 0.5]) outboard(g, s, 0.95, -L / 2 - 0.35, 0x20262c, 1.9);
  bx(g, W * 0.7, 0.35, 0.18, alumDark, 0, 0.6, -L / 2 + 0.05); // transom bracket
  return { seat: new THREE.Vector3(0, 2.25, -0.2) };
}

// the houseboat cruiser: walk-in cabin with a bed and a wood stove, flybridge helm, stern cockpit, bow anchor, a harpoon gun and Mack the deckhand
function yachtModel(g, def, P) {
  const L = def.L, W = def.W, st = [];
  const hwAt = (z) => { const u = z / (L / 2), t = clamp((u - 0.1) / 0.9, 0, 1); return (W / 2) * (t > 0 ? Math.pow(1 - Math.pow(t, 1.8), 0.6) : 1); };
  for (let i = 0; i <= 34; i++) { const u = i / 34 * 2 - 1, z = u * L / 2, t = clamp((u - 0.1) / 0.9, 0, 1); st.push({ z, hw: hwAt(z), yk: -1.1 + 0.95 * Math.pow(t, 1.5), ys: 1.5 + 0.55 * Math.pow(t, 2.2), p: 1.3 }); }
  g.add(loft(st, 14, P, [true, false]));
  const white = mm(0xf4f2ec, 0.45), stripe = mm(0x1d3a5a, 0.5), teak = mm(0xb08a56, 0.7), teakD = mm(0x7a5a38, 0.8), dark = mm(0x1c1e22, 0.6), steel = mm(0xc8ccd0, 0.3, 0.7), wood = mm(0x6a4a2a, 0.7), glassD = new THREE.MeshStandardMaterial({ color: 0x7fa0b0, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xffe8b0, emissiveIntensity: 0.9 });
  // hull stripe + sheer rail
  for (const s of [-1, 1]) { let prev = null; for (let z = -L / 2; z <= L / 2 - 0.1; z += 1.0) { const u = z / (L / 2), t = clamp((u - 0.1) / 0.9, 0, 1), hw = hwAt(z), ys = 1.5 + 0.55 * Math.pow(t, 2.2); if (prev) { const dx = s * hw - prev.x, dy = ys - prev.y, dz = z - prev.z, len = Math.hypot(dx, dy, dz); const me = bx(g, 0.02, 0.34, len, stripe, (s * hw + prev.x) / 2 * 0.99, (ys + prev.y) / 2 - 0.55, (z + prev.z) / 2); me.lookAt(me.position.x + dx, me.position.y + dy, me.position.z + dz); const rl = bx(g, 0.14, 0.1, len, white, (s * hw + prev.x) / 2, (ys + prev.y) / 2 + 0.03, (z + prev.z) / 2); rl.lookAt(rl.position.x + dx, rl.position.y + dy, rl.position.z + dz); } prev = { x: s * hw, y: ys, z }; } }
  // decks
  bx(g, W * 0.94, 0.1, 8.7, white, 0, 1.5, -2.9); bx(g, W * 0.88, 0.1, 2.6, white, 0, 1.52, 2.9); bx(g, W * 0.7, 0.1, 2.0, white, 0, 1.6, 4.7); bx(g, 2.6, 0.1, 1.7, white, 0, 1.7, 5.95);
  bx(g, W * 0.9, 0.05, 1.95, teak, 0, 1.58, -6.28); // stern cockpit sole
  // cabin shell: low walls, glass, header, roof (open glazing so the interior shows)
  const cz = -1.6, cl = 7.4;
  for (const s of [-1, 1]) { bx(g, 0.12, 0.85, cl, P, s * 2.0, 1.98, cz); bx(g, 0.12, 0.4, cl, P, s * 2.0, 3.55, cz); bx(g, 0.03, 0.95, cl, glassD, s * 2.02, 2.88, cz); }
  for (const z of [-5.3, -3.5, -1.6, 0.2, 2.1]) for (const s of [-1, 1]) bx(g, 0.14, 2.2, 0.14, P, s * 2.0, 2.65, z);
  bx(g, 4.1, 0.85, 0.12, P, 0, 1.98, 2.1); bx(g, 4.1, 0.4, 0.12, P, 0, 3.55, 2.1); bx(g, 4.0, 0.95, 0.03, glassD, 0, 2.88, 2.12);
  bx(g, 4.1, 0.85, 0.12, P, 0, 1.98, -5.3); bx(g, 4.1, 0.4, 0.12, P, 0, 3.55, -5.3); bx(g, 4.0, 0.95, 0.03, glassD, 0, 2.88, -5.32);
  bx(g, 4.3, 0.14, 7.8, white, 0, 3.87, cz); bx(g, 3.9, 0.06, 7.3, teakD, 0, 1.62, cz);
  // interior: bed forward, galley aft
  const bedBase = bx(g, 1.7, 0.35, 2.1, wood, -0.95, 1.85, 0.85); const mattress = bx(g, 1.62, 0.24, 2.0, mm(0xe8e4dc, 0.9), -0.95, 2.1, 0.85); bx(g, 1.64, 0.09, 1.2, mm(0x2a4a6a, 0.9), -0.95, 2.27, 0.45); for (const px of [-1.3, -0.6]) bx(g, 0.55, 0.14, 0.38, mm(0xf6f4ee, 0.9), px, 2.27, 1.65);
  bx(g, 0.5, 0.55, 0.5, wood, 0.15, 1.9, 1.6); bx(g, 0.18, 0.2, 0.18, lamp, 0.15, 2.28, 1.6);
  bx(g, 1.4, 1.5, 0.12, wood, -1.0, 2.5, 1.95); // headboard
  bx(g, 0.6, 0.9, 2.2, mm(0xd8d4c8, 0.6), 1.65, 2.08, -4.2); bx(g, 0.62, 0.05, 2.22, mm(0x6a6a6a, 0.4, 0.3), 1.65, 2.55, -4.2); // counter + sink side
  const stove = bx(g, 0.7, 0.85, 0.7, dark, 1.55, 2.05, -2.5); for (const [dx, dz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) cy(g, 0.1, 0.1, 0.03, mm(0x444444, 0.4, 0.5), 1.55 + dx, 2.5, -2.5 + dz, 0, 0, 0, 12);
  bx(g, 0.02, 0.4, 0.5, mm(0x8a3a1a, 0.5), 1.19, 2.0, -2.5); cy(g, 0.07, 0.07, 2.5, steel, 1.55, 3.7, -2.5, 0, 0, 0, 8); cy(g, 0.11, 0.07, 0.14, steel, 1.55, 4.97, -2.5, 0, 0, 0, 8);
  cy(g, 0.5, 0.5, 0.05, wood, -1.0, 2.15, -3.0, 0, 0, 0, 16); cy(g, 0.06, 0.06, 0.55, steel, -1.0, 1.9, -3.0, 0, 0, 0, 6);
  for (const dz of [-1, 1]) bx(g, 1.2, 0.4, 0.5, mm(0x3a5a7a, 0.9), -1.0, 1.85, -3.0 + dz * 0.9);
  for (const z of [-4.2, -2.0, 0.2]) bx(g, 0.8, 0.04, 0.3, lamp, 0, 3.78, z);
  // flybridge
  bx(g, 3.9, 0.08, 3.6, white, 0, 3.98, -0.3); for (const s of [-1, 1]) bx(g, 0.08, 0.7, 3.6, white, s * 1.9, 4.35, -0.3); bx(g, 3.9, 0.7, 0.08, white, 0, 4.35, -2.1);
  bx(g, 3.6, 0.8, 0.04, glass, 0, 4.7, 1.45, -0.3, 0, 0);
  bx(g, 2.2, 0.8, 0.7, white, 0, 4.4, 1.0); bx(g, 1.9, 0.04, 0.45, mm(0x1a1a1a, 0.4), 0, 4.82, 1.0, -0.3, 0, 0); cy(g, 0.22, 0.22, 0.04, dark, 0, 4.92, 0.78, 0.7, 0, 0, 18);
  for (const sx of [-0.6, 0.6]) { bx(g, 0.6, 0.14, 0.6, mm(0x2a2e34, 0.8), sx, 4.4, 0.1); bx(g, 0.6, 0.6, 0.1, mm(0x2a2e34, 0.8), sx, 4.72, -0.2); }
  for (const sx of [-1.75, 1.75]) for (const sz of [-1.8, 1.2]) cy(g, 0.04, 0.04, 2.3, steel, sx, 5.15, sz, 0, 0, 0, 6);
  bx(g, 4.0, 0.1, 3.7, white, 0, 6.35, -0.3); cy(g, 0.5, 0.5, 0.45, white, 0, 6.7, -1.3, 0, 0, 0, 16); for (const s of [-1, 1]) cy(g, 0.012, 0.012, 1.6, steel, s * 1.5, 7.1, -1.9, 0, 0, 0, 4);
  // railings
  const stz = []; for (let z = -6.9; z <= 6.2; z += 1.3) stz.push(z);
  for (const s of [-1, 1]) { let prev = null; for (const z of stz) { const hw = z > -5.4 && z < 2.2 ? 2.38 : hwAt(z) * 0.96; if (z > 6.0) continue; const y = 1.55 + (z > 1.4 ? 0.18 + 0.1 * clamp((z - 1.4) / 4, 0, 1) : 0); cy(g, 0.02, 0.02, 0.9, steel, s * hw, y + 0.45, z, 0, 0, 0, 5); if (prev) { const dx = s * hw - prev.x, dy = y - prev.y, dz = z - prev.z, len = Math.hypot(dx, dy, dz); const me = bx(g, 0.035, 0.035, len, steel, (s * hw + prev.x) / 2, (y + prev.y) / 2 + 0.88, (z + prev.z) / 2); me.lookAt(me.position.x + dx, me.position.y + dy, me.position.z + dz); } prev = { x: s * hw, y, z }; } }
  for (const x of [-2.1, -1.0, 0, 1.0, 2.1]) cy(g, 0.02, 0.02, 0.9, steel, x, 2.0, -7.15, 0, 0, 0, 5); bx(g, 4.3, 0.035, 0.035, steel, 0, 2.45, -7.15);
  // swim platform, ladder
  bx(g, 3.6, 0.1, 1.0, teak, 0, 0.4, -L / 2 - 0.5); for (const s of [-1, 1]) cy(g, 0.02, 0.02, 1.0, steel, s * 0.4, 1.0, -L / 2 - 0.9, 0, 0, 0, 5);
  // bow: anchor and windlass
  bx(g, 0.55, 0.3, 0.6, dark, 0, 1.9, 5.5); cy(g, 0.03, 0.03, 0.9, steel, 0, 1.9, 6.3, Math.PI / 2, 0, 0, 6); bx(g, 0.7, 0.05, 0.05, steel, 0, 1.9, 6.7);
  // stern: a chair, a table, the harpoon gun on its pedestal
  bx(g, 0.55, 0.1, 0.5, mm(0x2a2e34, 0.8), -1.5, 1.95, -6.4); bx(g, 0.55, 0.55, 0.08, mm(0x2a2e34, 0.8), -1.5, 2.25, -6.68); cy(g, 0.4, 0.4, 0.04, white, -0.5, 2.0, -6.4, 0, 0, 0, 14); cy(g, 0.05, 0.05, 0.45, steel, -0.5, 1.8, -6.4, 0, 0, 0, 6);
  const gun = new THREE.Group(); cy(gun, 0.08, 0.1, 0.9, dark, 0, 0.45, 0, 0, 0, 0, 8); const barrel = new THREE.Group(); barrel.position.y = 0.95; gun.add(barrel); bx(barrel, 0.18, 0.2, 0.7, dark, 0, 0, 0); cy(barrel, 0.045, 0.045, 1.5, steel, 0, 0.02, 0.95, Math.PI / 2, 0, 0, 8); cy(barrel, 0.02, 0.02, 1.3, mm(0xd8d4c8, 0.3, 0.8), 0, 0.02, 1.0, Math.PI / 2, 0, 0, 6); const hw = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 6), steel); hw.rotation.x = Math.PI / 2; hw.position.set(0, 0.02, 1.85); barrel.add(hw);
  gun.position.set(1.6, 1.55, -6.35); g.add(gun); g.userData.gun = barrel;
  // Mack the deckhand
  const mack = buildHuman({ skin: 0xc89070, shirt: 0x1d3a5a, pants: 0xd8d4c8, boots: 0x2a2a2a, cap: 0xf4f4ee, beard: 0x6a5238, wide: 1.08, tag: 'MACK', vest: 0xe86a1a });
  mack.position.set(0.6, 1.55, -6.1); mack.rotation.y = Math.PI * 0.8; g.add(mack); g.userData.deckhand = mack;
  g.userData.bed = mattress; g.userData.stove = stove; g.userData.bedBase = bedBase;
  return { seat: new THREE.Vector3(0, 5.25, 0.35) };
}

export function boatModel(def, P) {
  const g = new THREE.Group();
  const out = def.style === 'kayak' ? kayakModel(g, def, P) : def.style === 'canoe' ? canoeModel(g, def, P) : def.style === 'offshore' ? offshoreModel(g, def, P) : def.style === 'yacht' ? yachtModel(g, def, P) : skiffModel(g, def, P);
  // everything is double-sided; P is the paint material
  P.side = THREE.DoubleSide;
  return { g, seat: out.seat, paddle: g.userData.paddle || null };
}

// ---------------------------------------------------------------- wake rings on the water
export class Wakes {
  constructor(scene) {
    this.pool = []; this.i = 0; const geo = new THREE.RingGeometry(0.55, 1, 22); geo.rotateX(-Math.PI / 2);
    for (let k = 0; k < 44; k++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.userData = { t: 0, life: 1, s0: 1, s1: 2 }; scene.add(m); this.pool.push(m); }
  }
  spawn(x, y, z, s0, s1, life, op = 0.5) { const m = this.pool[this.i++ % this.pool.length]; m.position.set(x, y + 0.04, z); m.userData = { t: life, life, s0, s1, op }; m.visible = true; }
  update(dt) { for (const m of this.pool) if (m.visible) { const u = m.userData; u.t -= dt; if (u.t <= 0) { m.visible = false; continue; } const k = 1 - u.t / u.life; const s = u.s0 + (u.s1 - u.s0) * k; m.scale.set(s, 1, s); m.material.opacity = (1 - k) * (u.op ?? 0.5); } }
}

// ---------------------------------------------------------------- physics
export function driveBoat(v, dt, ctrl) {
  const g = v.game, T = g.terrain, d = v.def, inp = g.input;
  const powered = d.power > 0; v.vel ||= { x: 0, z: 0 }; v.yawV ||= 0; v.t = (v.t || 0) + dt;
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
  let fwd = v.vel.x * fx + v.vel.z * fz, lat = v.vel.x * rx + v.vel.z * rz;
  const wl = T.waterLevelAt(v.pos.x, v.pos.z), depth = wl > -1e8 ? T.rawDepth(v.pos.x, v.pos.z) : 0;
  const inSea = T.seaU(v.pos.x, v.pos.z) > 0;
  const canRun = powered ? v.on && v.fuel > 0 && v.cond > 5 : true;
  const thr = ctrl.throttle, brk = ctrl.brake;
  const shallow = depth < d.draft * 1.8 + 0.25;
  // ---- thrust
  let target = 0, rate = 0.5;
  if (powered) {
    const top = d.top * (0.72 + v.cond / 360) * (shallow ? 0.28 : 1) * (v.fuel < d.fuelCap * 0.04 ? 0.6 : 1);
    if (canRun && thr > 0) { target = top * thr; rate = fwd < top * 0.45 ? 0.5 + 0.2 * (d.power / 40) : 0.7; }
    else if (brk > 0) { target = canRun ? -Math.min(3.2, top * 0.22) : 0; rate = fwd > 1 ? 0.95 : 0.8; }
    else { target = 0; rate = 0.32; }
  } else {
    const sprint = ctrl.sprint && g.player.stamina > 6 && thr > 0;
    const sp = (thr > 0 || brk > 0) ? (sprint ? 1.5 : 1.0) : 0; v.stroke = (v.stroke || 0) + dt * 1.15 * sp;
    const pulse = 0.5 + 0.5 * Math.sin(v.stroke * Math.PI * 2 - 1.2);
    if (thr > 0) { target = d.top * (shallow ? 0.55 : 1) * (0.58 + 0.42 * pulse) * (sprint ? 1.3 : 1); rate = 1.1; if (sprint) g.player.stamina = Math.max(0, g.player.stamina - 7 * dt); }
    else if (brk > 0) { target = fwd > 0.6 ? 0 : -d.top * 0.3 * (0.6 + 0.4 * pulse); rate = fwd > 0.6 ? 1.1 : 1.0; }
    else { target = 0; rate = 0.35; }
  }
  fwd += (target - fwd) * Math.min(1, rate * dt);
  fwd *= 1 - Math.min(0.5, dt * (shallow ? 0.6 : 0.05) * (1 + Math.abs(fwd) * 0.05));
  lat *= Math.exp(-dt * (powered ? 1.5 + clamp(fwd / d.top, 0, 1) * 1.5 : 3.6));
  // ---- steering
  const spd = Math.abs(fwd); let turnCap;
  if (powered) turnCap = (spd < 0.4 ? 0.18 : clamp(spd / 3.5, 0.3, 1)) * (1.15 - clamp(spd / d.top, 0, 1) * 0.6) * (d.L > 7 ? 0.62 : 1);
  else turnCap = 0.5 + 0.55 * clamp(spd / d.top, 0, 1) + ((thr > 0 || brk > 0) ? 0.15 : 0.1);
  const dir = fwd < -0.6 ? -1 : 1;
  v.yawV = damp(v.yawV, ctrl.steer * turnCap * dir, powered ? 2.4 : 3.2, dt);
  v.yaw += v.yawV * dt;
  // ---- integrate in world space with side slip
  v.vel.x = fx * fwd + rx * lat; v.vel.z = fz * fwd + rz * lat;
  const prev = v.pos.clone(); const dx = v.vel.x * dt, dz = v.vel.z * dt;
  const need = Math.max(0.16, d.draft * 0.75);
  const hullOk = (x, z) => {
    const f2x = Math.sin(v.yaw), f2z = Math.cos(v.yaw), r2x = Math.cos(v.yaw), r2z = -Math.sin(v.yaw), hl = d.L * 0.45, hw = d.W * 0.5;
    for (const [a, b] of [[0, hl], [0, -hl], [hw, 0], [-hw, 0]]) { const px = x + r2x * a + f2x * b, pz = z + r2z * a + f2z * b; if (T.rawDepth(px, pz) < need) return false; }
    const br = T.bridges.length ? T.bridgeAt(x, z, 0.5) : null; if (br && br.top - wl < d.height + 0.3) return false;
    return true;
  };
  let hit = 0;
  if (hullOk(prev.x + dx, prev.z + dz)) { v.pos.x += dx; v.pos.z += dz; }
  else if (hullOk(prev.x + dx, prev.z)) { v.pos.x += dx; hit = Math.abs(dz) / dt; }
  else if (hullOk(prev.x, prev.z + dz)) { v.pos.z += dz; hit = Math.abs(dx) / dt; }
  else { hit = Math.hypot(v.vel.x, v.vel.z); fwd *= -0.25; lat *= -0.2; v.vel.x *= -0.2; v.vel.z *= -0.2; }
  if (hit > 0.1 && (!v._hitCd || v._hitCd <= 0)) { // scraped the bottom or bumped the bank
    v._hitCd = 0.6; if (hit > 2.2) { v.cond = Math.max(0, v.cond - (hit - 2.2) * (powered ? 2.2 : 0.8)); g.audio?.crash(clamp(hit / 14, 0.15, 0.9), v.pos); if (hit > 6) g.ui.note('Aground! Back off the bank.', 'bad'); }
  } else if (v._hitCd > 0) v._hitCd -= dt;
  // collisions with docks, pilings, other boats
  for (const s of [1, -1]) { const off = s * Math.max(0, d.L / 2 - d.W / 2 - 0.2); const c = new THREE.Vector3(v.pos.x + fx * off, v.pos.y, v.pos.z + fz * off); const b4 = c.clone(); const h = g.physics.resolve(c, d.W / 2, d.height * 0.8, { ignore: v.col, noTrees: false }); if (h) { v.pos.x += c.x - b4.x; v.pos.z += c.z - b4.z; const into = (h.nx * fx + h.nz * fz) * fwd < -0.05; if (into) { const sp = Math.abs(fwd); if (sp > 2) { v.cond = Math.max(0, v.cond - (sp - 2) * 1.5); g.audio?.crash(clamp(sp / 14, 0.15, 0.8), v.pos); } fwd *= 0.5; } } }
  const lim = 3150; v.pos.x = clamp(v.pos.x, -lim, lim); v.pos.z = clamp(v.pos.z, -lim, lim);
  // ---- float on the water: gentle bob, bow-up when planing, heel into turns
  const sea = inSea ? 1 : 0.35; const bobT = v.t * 1.6 + v.uid;
  const bob = Math.sin(bobT) * 0.035 * sea + Math.sin(bobT * 0.53 + 1.1) * 0.025 * sea + (inSea ? Math.sin(v.pos.x * 0.07 + v.pos.z * 0.05 + v.t * 0.9) * 0.1 : 0);
  const gh = wl > -1e8 ? wl : T.heightAt(v.pos.x, v.pos.z);
  v.pos.y = damp(v.pos.y, gh + bob - (powered ? clamp(spd / d.top, 0, 1) * 0.06 : 0), 8, dt);
  const plane = powered ? smoothstep(0.25, 0.65, spd / d.top) : 0;
  v.pitch = damp(v.pitch, -(0.02 + 0.075 * Math.sin(Math.min(1, spd / (d.top * 0.5)) * Math.PI) * (1 - plane * 0.55)) + Math.sin(bobT * 0.8) * 0.012 * sea + (inSea ? Math.sin(v.pos.x * 0.05 + v.t) * 0.02 : 0), 4, dt);
  v.roll = damp(v.roll, clamp(-v.yawV * spd * 0.03, -0.3, 0.3) + Math.sin(bobT * 0.7 + 2) * 0.02 * sea, 3, dt);
  v.speed = fwd; v.vel.x = fx * fwd + rx * lat; v.vel.z = fz * fwd + rz * lat;
  // ---- fuel, odometer, engine
  const dist = prev.distanceTo(v.pos); v.odo += dist; v.depth = depth;
  if (powered && v.on) { v.fuel = Math.max(0, v.fuel - dt * (d.lph / 3600) * (0.12 + 0.88 * thr) * 3); if (v.fuel <= 0) { v.on = false; g.ui.note('Out of fuel! The engine coughs and dies.', 'bad'); } }
  if (powered) {
    const tRpm = v.on ? clamp(0.18 + (spd / d.top) * 0.62 + thr * 0.2, 0, 1) : 0; v.rpm = damp(v.rpm, tRpm, 5, dt);
    if (!v.engine && g.audio?.ready && d.engine) v.engine = g.audio.makeEngine(d.engine);
    v.engine?.set(v.rpm, thr, v.on);
  }
  // ---- wake and paddle drips
  const w = g.wakes; if (w && spd > 0.8) { v._wk = (v._wk || 0) - dt * Math.min(spd, 12); if (v._wk <= 0) { v._wk = powered ? 1.1 : 0.7; const s = d.W; w.spawn(v.pos.x - fx * d.L * 0.42, gh, v.pos.z - fz * d.L * 0.42, s * 0.8, s * (powered ? 3.2 + spd * 0.25 : 2.2), powered ? 2.6 : 1.8, powered ? 0.45 : 0.28); } }
  v.syncModel(dt);
}

export function boatHud(v, g) {
  const d = v.def, kmh = Math.round(Math.abs(v.speed) * 3.6);
  const bar = (label, pct, col) => `<div class="bar"><span>${label}</span><b><i style="width:${clamp(pct, 0, 100)}%;background:${col}"></i></b></div>`;
  const fuel = d.fuelCap ? bar('Fuel', v.fuel / d.fuelCap * 100, v.fuel / d.fuelCap < 0.15 ? '#c8442f' : '#d9b45a') : '';
  const sh = (v.depth ?? 9) < d.draft * 1.8 + 0.25 ? '<div class="muted" style="color:#ff9a7a">Shallow water! Head for the deep channel.</div>' : '';
  const t = g.vehicles.testDrive; const tt = t && t.v === v ? `<div class="muted" style="color:#e8a050">Test: ${Math.max(0, Math.ceil(t.left))} s left</div>` : '';
  return `<div class="big">${kmh} <small>km/h</small></div><div>${d.power ? (v.on ? 'Engine running' : 'Engine OFF · R to start') : 'Paddling'} · depth ${(v.depth ?? 0).toFixed(1)} m</div>${fuel}${bar('Hull', v.cond, v.cond < 35 ? '#c8442f' : '#8ac06a')}<div class="muted">W ${d.power ? 'throttle' : 'paddle'} · S ${d.power ? 'reverse' : 'back-paddle'} · A/D steer${d.power ? '' : ' · Shift dig in'} · 0 rod · E leave</div>${sh}${tt}`;
}
