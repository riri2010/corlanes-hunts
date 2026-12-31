// The flying saucer and its crew. On dark nights a light wanders about the sky, notices you and comes over. It hangs above you with a
// green beam: stand in the beam too long and up you go. Inside the ship three little grey aliens look you over (there is a big red button),
// then they drop you off somewhere else. Get indoors, drive off fast or put three bullets in it and it gives up.
// The crop circle in the big hay field east of town calls it down.
//   state: 'gone' -> 'far' (a light in the sky) -> 'chase' (above you, beam on) -> 'beam' (lifting you) -> 'ship' -> 'leave' -> 'gone'
import * as THREE from 'three';
import { mergeRig } from '../core/rig.js';
import { clamp, damp, lerp, rand, pick, wrapAngle, smoothstep } from '../core/utils.js';
import { MONSTERS } from '../data/monsters.js';
import { CROP } from '../world/layout.js';

const HOVER = 17, BEAM_R = 3.3, V3 = THREE.Vector3, _v = new V3();
const std = (color, roughness = 0.6, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const glow = (color, o = {}) => new THREE.MeshBasicMaterial({ color, fog: false, ...o });
const lathe = (pts, n = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
function add(parent, geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }

// ---------------------------------------------------------------- a little grey alien, 1.25 m tall, with joints
let skinMat, eyeMat, suitMat;
export function buildAlien({ hat = false, tint = 0xa9b8a4 } = {}) {
  skinMat = std(tint, 0.55, 0, { emissive: 0x2c3a2e, emissiveIntensity: 0.4 }); eyeMat ||= std(0x040506, 0.08, 0.1); suitMat ||= std(0x39434f, 0.35, 0.55);
  const root = new THREE.Group(), joint = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; }, limb = (p, r0, r1, len) => add(p, lathe([[0, 0.01], [r0 * 0.8, 0], [r0, -len * 0.12], [(r0 + r1) / 2 * 0.86, -len * 0.55], [r1, -len * 0.94], [0, -len]], 10), skinMat);
  const hips = joint(root, 0, 0.52, 0), torso = joint(hips, 0, 0, 0);
  add(torso, lathe([[0, -0.07], [0.07, -0.05], [0.082, 0.0], [0.066, 0.1], [0.085, 0.22], [0.092, 0.3], [0.05, 0.37], [0.03, 0.39]], 16), suitMat).scale.z = 0.74;
  add(torso, new THREE.TorusGeometry(0.078, 0.012, 6, 18), std(0x9fe8c0, 0.3, 0.3), 0, 0.02, 0).rotation.x = Math.PI / 2; // belt
  const neck = joint(torso, 0, 0.37, 0); add(neck, new THREE.CylinderGeometry(0.024, 0.03, 0.12, 10), skinMat, 0, 0.04, 0);
  // the head: a sphere pulled into a big cranium and a small pointed chin
  const head = joint(neck, 0, 0.1, 0), g = new THREE.SphereGeometry(1, 28, 22), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const low = Math.max(0, -y), up = Math.max(0, y), w = 1 - 0.68 * Math.pow(low, 1.15);
    const sock = Math.exp(-((Math.abs(x) - 0.46) ** 2) / 0.05 - ((y + 0.16) ** 2) / 0.05) * (z > 0 ? 1 : 0); // eye sockets
    x *= w * (1 + up * 0.1); z = z * (w * 0.94 + 0.06 * low) * (1 - sock * 0.16) - up * 0.1; P.setXYZ(i, x * 0.148, y * 0.185 + 0.1, z * 0.152);
  }
  g.computeVertexNormals(); add(head, g, skinMat);
  const lids = [];
  for (const s of [-1, 1]) { // the famous eyes, slanted and shiny black, with lids that blink
    const e = joint(head, s * 0.066, 0.076, 0.1); e.rotation.set(-0.08, s * 0.5, s * 0.52); const ball = add(e, new THREE.SphereGeometry(1, 16, 12), eyeMat); ball.scale.set(0.055, 0.032, 0.027);
    const lid = add(e, new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), skinMat); lid.scale.set(0.058, 0.035, 0.03); lid.rotation.x = -1.5; lids.push(lid);
    add(head, new THREE.SphereGeometry(0.004, 6, 5), eyeMat, s * 0.009, 0.0, 0.123); // nostrils
  }
  const mouth = add(head, new THREE.SphereGeometry(1, 10, 6), eyeMat, 0, -0.043, 0.093); mouth.scale.set(0.022, 0.003, 0.012);
  if (hat) { const cap = std(0x2c4a33, 0.85); add(head, new THREE.SphereGeometry(0.128, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), cap, 0, 0.19, -0.012).scale.y = 0.85; const br = add(head, new THREE.CylinderGeometry(0.1, 0.1, 0.01, 18), cap, 0, 0.195, 0.1); br.scale.set(0.95, 1, 0.95); add(head, new THREE.BoxGeometry(0.06, 0.032, 0.006), std(0xe8dcb8, 0.6), 0, 0.235, 0.112).rotation.x = -0.35; }
  const arms = [-1, 1].map((sd) => {
    const sh = joint(torso, sd * 0.092, 0.31, 0); limb(sh, 0.026, 0.018, 0.25); const el = joint(sh, 0, -0.24, 0); limb(el, 0.02, 0.015, 0.24); const hand = joint(el, 0, -0.24, 0);
    add(hand, new THREE.SphereGeometry(0.02, 8, 6), skinMat, 0, -0.01, 0); for (const f of [-1, 0, 1]) { const t = add(hand, new THREE.CapsuleGeometry(0.0075, 0.08, 3, 6), skinMat, f * 0.017, -0.06, 0.004); t.rotation.z = f * 0.22; add(hand, new THREE.SphereGeometry(0.011, 6, 5), skinMat, f * 0.027, -0.105, 0.004); }
    sh.rotation.z = sd * 0.16; return { sh, el, hand, sd };
  });
  const legs = [-1, 1].map((sd) => { const hip = joint(hips, sd * 0.045, -0.02, 0); limb(hip, 0.038, 0.024, 0.25); const knee = joint(hip, 0, -0.24, 0); limb(knee, 0.025, 0.018, 0.25); const f = add(knee, new THREE.SphereGeometry(1, 10, 6), suitMat, 0, -0.245, 0.03); f.scale.set(0.032, 0.018, 0.065); return { hip, knee, sd }; });
  root.userData.a = { hips, torso, neck, head, arms, legs, lids, t: rand(0, 9), blink: rand(1, 4), seed: rand(0, 9) }; root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  mergeRig(root); return root;
}
// pose: 'idle' | 'reach' (leaning in, fingers out) | 'type' | 'panic' | 'wave' | 'talk'
export function animateAlien(m, dt, pose = 'idle', look = null) {
  const a = m.userData.a, t = (a.t += dt), q = t + a.seed, k = (o, v, r = 7) => damp(o, v, r, dt), panic = pose === 'panic';
  a.blink -= dt; const shut = a.blink < 0.16 ? 1 : 0; if (a.blink <= 0) a.blink = rand(1.5, 5); for (const l of a.lids) l.rotation.x = k(l.rotation.x, shut ? 0.35 : -1.5, 28);
  a.torso.rotation.x = k(a.torso.rotation.x, pose === 'reach' ? 0.42 : pose === 'type' ? 0.2 : 0.05); a.torso.rotation.z = Math.sin(q * (panic ? 15 : 1.1)) * (panic ? 0.16 : 0.03); a.hips.position.y = 0.52 + (panic ? Math.abs(Math.sin(q * 11)) * 0.09 : Math.sin(q * 1.6) * 0.006);
  let ry = Math.sin(q * 0.5) * 0.35, rx = 0; if (look) { m.updateWorldMatrix(true, false); _v.copy(look); m.worldToLocal(_v); ry = clamp(Math.atan2(_v.x, _v.z), -1.1, 1.1); rx = clamp(-Math.atan2(_v.y - 1.1, Math.hypot(_v.x, _v.z)), -0.7, 0.6) - a.torso.rotation.x; }
  a.neck.rotation.y = k(a.neck.rotation.y, ry, 5); a.neck.rotation.x = k(a.neck.rotation.x, rx, 5); a.head.rotation.z = k(a.head.rotation.z, panic ? Math.sin(q * 19) * 0.3 : Math.sin(q * 0.7) > 0.3 ? 0.3 : Math.sin(q * 0.43) < -0.4 ? -0.28 : 0, 4); // curious head tilts
  for (const r of a.arms) {
    let x = -0.12 + Math.sin(q * 1.3 + r.sd) * 0.06, z = r.sd * 0.16, e = -0.35;
    if (pose === 'reach') { x = -1.15 + Math.sin(q * 2.1 + r.sd * 1.4) * 0.16; e = -0.35 + Math.sin(q * 2.9 + r.sd) * 0.2; z = -r.sd * 0.06; } else if (pose === 'type') { x = -0.75; e = -0.85 + Math.sin(q * 13 + r.sd * 2) * 0.12; z = r.sd * 0.08; }
    else if (pose === 'talk') { x = -0.7 + Math.sin(q * 5 + r.sd) * 0.4; e = -0.9 + Math.sin(q * 6.3 + r.sd * 2) * 0.4; z = r.sd * 0.3; } else if (pose === 'wave' && r.sd > 0) { x = -2.7; e = -0.3; z = 0.25 + Math.sin(q * 9) * 0.45; } else if (panic) { x = -2.8 + Math.sin(q * 17 + r.sd) * 0.5; e = -0.4 + Math.sin(q * 21) * 0.3; z = r.sd * 0.5; }
    r.sh.rotation.x = k(r.sh.rotation.x, x); r.sh.rotation.z = k(r.sh.rotation.z, z); r.el.rotation.x = k(r.el.rotation.x, e); r.hand.rotation.x = Math.sin(q * 3.1 + r.sd) * 0.2;
  }
  for (const l of a.legs) { const s = panic ? Math.sin(q * 11 + (l.sd > 0 ? Math.PI : 0)) * 0.6 : 0; l.hip.rotation.x = k(l.hip.rotation.x, s, 14); l.knee.rotation.x = k(l.knee.rotation.x, Math.max(0, -s) * 1.4, 14); }
}

// ---------------------------------------------------------------- the saucer: 13 m across, dome, spinning rim lights, beam
export function buildSaucer() {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt); root.name = 'ufo';
  const hull = std(0x8d959e, 0.28, 0.85, { emissive: 0x1d2b30 }), trim = std(0x3b4149, 0.45, 0.7, { emissive: 0x0b1215 }), rimG = new THREE.Group();
  add(tilt, lathe([[1.6, -1.22], [2.6, -1.12], [4.2, -0.62], [5.9, -0.16], [6.5, 0.02], [6.5, 0.14], [5.7, 0.36], [4.1, 0.78], [2.75, 1.18], [2.5, 1.3], [2.42, 1.3]], 56), hull);
  for (const [r, y, w] of [[6.5, 0.08, 0.09], [4.15, 0.8, 0.05], [2.55, 1.28, 0.11], [2.6, -1.13, 0.1]]) add(tilt, new THREE.TorusGeometry(r, w, 8, 56), trim, 0, y, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, p = add(tilt, new THREE.BoxGeometry(0.09, 0.05, 2.5), trim, Math.sin(a) * 4.9, 0.6, Math.cos(a) * 4.9); p.rotation.set(0.27, a, 0, 'YXZ'); } // panel seams
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; add(tilt, new THREE.SphereGeometry(0.62, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), trim, Math.sin(a) * 3.7, -0.72, Math.cos(a) * 3.7); } // landing pods
  mergeRig(tilt);
  const dome = add(tilt, new THREE.SphereGeometry(2.42, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0x9fe6d0, 0.06, 0.1, { transparent: true, opacity: 0.3, depthWrite: false }), 0, 1.28, 0); dome.scale.y = 0.8; dome.renderOrder = 3;
  add(tilt, new THREE.CircleGeometry(2.4, 28), glow(0x1c4a38), 0, 1.3, 0).rotation.x = -Math.PI / 2;
  // rim lights: one instanced mesh, colours chase each other round
  const N = 20, lights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.21, 10, 8), glow(0xffffff), N), M = new THREE.Matrix4(); for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; lights.setMatrixAt(i, M.makeTranslation(Math.sin(a) * 6.05, -0.2, Math.cos(a) * 6.05)); lights.setColorAt(i, new THREE.Color(1, 1, 1)); } lights.frustumCulled = false; rimG.add(lights); tilt.add(rimG);
  const eye = add(tilt, new THREE.CircleGeometry(1.62, 32), glow(0xb8ffd8), 0, -1.2, 0); eye.rotation.x = Math.PI / 2;
  // the beam: bright at the ship, fading to nothing at the ground. Additive, so it only ever adds light
  const addMat = (c, o = 1) => glow(c, { transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, vertexColors: true });
  const fade = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(f(p.getX(i), p.getY(i), p.getZ(i)), i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const beam = new THREE.Group(); beam.position.y = -1.15; root.add(beam);
  const cone = (r0, r1) => { const g = new THREE.CylinderGeometry(r0, r1, 1, 32, 8, true); g.translate(0, -0.5, 0); return fade(g, (x, y) => 0.2 + 0.8 * Math.pow(1 + y, 1.6)); };
  const b1 = add(beam, cone(1.5, BEAM_R + 0.3), addMat(0x2f9a58, 0.42)), b2 = add(beam, cone(0.8, BEAM_R * 0.6), addMat(0x6fe8a0, 0.3)); b1.renderOrder = b2.renderOrder = 4;
  const rings = [0, 1, 2, 3].map(() => { const r = add(beam, fade(new THREE.RingGeometry(0.82, 1, 36), () => 1), addMat(0x58d890, 0.5)); r.rotation.x = -Math.PI / 2; r.renderOrder = 4; return r; });
  const spotG = fade(new THREE.CircleGeometry(1, 36, 0, Math.PI * 2), (x, y) => Math.max(0, 1 - Math.hypot(x, y))); const spot = add(root, spotG, addMat(0x6fffaa, 0.8)); spot.rotation.x = -Math.PI / 2; spot.renderOrder = 3; spot.material.depthTest = true; spot.material.polygonOffset = true; spot.material.polygonOffsetFactor = -6; spot.material.polygonOffsetUnits = -12;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: 0x9fffd0, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); halo.scale.setScalar(26); root.add(halo);
  const pilot = buildAlien({ tint: 0x9fb09a }); pilot.position.set(0, 1.0, 0.9); pilot.scale.setScalar(1.25); tilt.add(pilot);
  root.userData.u = { tilt, rimG, lights, eye, beam, b1, b2, rings, spot, halo, pilot, N, on: 0 }; return root;
}
let _halo; export function haloTex() { if (_halo) return _halo; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.2, 'rgba(255,255,255,.32)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (_halo = new THREE.CanvasTexture(c)); }

// ---------------------------------------------------------------- inside the ship: a round room, crew of three, a table, screens, the button
function buildShip() {
  const R = new THREE.Group(); R.name = 'ufoShip'; const wall = std(0x46535c, 0.42, 0.55, { emissive: 0x0c1519 }), dark = std(0x2a3238, 0.4, 0.6, { emissive: 0x0a1216 }), warm = glow(0x9fffd8), cyan = glow(0x58c8ff);
  add(R, lathe([[0, 0], [3.6, 0], [4.3, 0.12], [4.75, 0.7], [4.9, 1.6], [4.6, 2.5], [3.7, 3.25], [2.2, 3.62], [0, 3.7]].reverse(), 48), wall);
  add(R, new THREE.TorusGeometry(2.3, 0.09, 8, 48), warm, 0, 3.5, 0).rotation.x = Math.PI / 2; add(R, new THREE.TorusGeometry(3.75, 0.035, 6, 60), cyan, 0, 0.06, 0).rotation.x = Math.PI / 2;
  const prof = [[4.05, 0.06], [4.55, 0.62], [4.72, 1.6], [4.44, 2.45], [3.58, 3.14], [2.36, 3.48]].reverse().map(([r, y]) => new THREE.Vector2(r, y));
  for (let i = 0; i < 15; i++) { const g = new THREE.LatheGeometry(prof, 1, i / 15 * Math.PI * 2 + (i % 3 === 0 ? 0.16 : i % 3 === 1 ? 0.02 : 0.2), i % 3 === 1 ? 0.02 : 0.055); add(R, g, i % 3 === 1 ? cyan : dark); } // ribs and thin light strips up the walls
  // portholes with stars and the blue Earth far below
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#02040a'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 130; i++) { x.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.7})`; x.fillRect(Math.random() * 256, Math.random() * 200, 1.6, 1.6); }
  const eg = x.createRadialGradient(128, 420, 200, 128, 420, 262); eg.addColorStop(0, '#123a5c'); eg.addColorStop(0.8, '#3f86b8'); eg.addColorStop(0.94, '#bfe6ff'); eg.addColorStop(1, 'rgba(120,190,255,0)'); x.fillStyle = eg; x.fillRect(0, 150, 256, 106); x.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 16; i++) { x.beginPath(); x.ellipse(Math.random() * 256, 200 + Math.random() * 56, 10 + Math.random() * 26, 2.5, 0.1, 0, 7); x.fill(); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const port = glow(0xffffff, { map: tex });
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + Math.PI / 5, h = new THREE.Group(); h.position.set(Math.sin(a) * 4.5, 1.7, Math.cos(a) * 4.5); h.rotation.y = a + Math.PI; add(h, new THREE.CircleGeometry(0.62, 28), port); add(h, new THREE.TorusGeometry(0.66, 0.075, 8, 28), dark); R.add(h); }
  // consoles: a curved desk under each side with blinking keys and wobbling graphs
  const keys = [], bars = [];
  for (const a0 of [Math.PI * 0.62, -Math.PI * 0.62]) { const d = new THREE.Group(); d.position.set(Math.sin(a0) * 3.55, 0, Math.cos(a0) * 3.55); d.rotation.y = a0 + Math.PI; R.add(d); add(d, new THREE.CylinderGeometry(0.22, 0.42, 0.8, 12), dark, 0, 0.4, 0); const top = add(d, new THREE.BoxGeometry(1.5, 0.07, 0.6), dark, 0, 0.83, 0.05); top.rotation.x = 0.28; for (let i = 0; i < 10; i++) { const k = add(d, new THREE.BoxGeometry(0.075, 0.03, 0.075), glow([0x54ff9a, 0xffd24a, 0x58c8ff, 0xff6a5a][i % 4]), -0.55 + (i % 5) * 0.275, 0.86 - Math.floor(i / 5) * 0.05, -0.02 + Math.floor(i / 5) * 0.19); keys.push(k); } for (let i = 0; i < 7; i++) { const b = add(d, new THREE.BoxGeometry(0.1, 1, 0.02), warm, -0.45 + i * 0.15, 1.45, -0.62); bars.push(b); } }
  // you float over this pad; a scanner ring runs up and down around you
  add(R, new THREE.CylinderGeometry(0.95, 1.15, 0.16, 32), dark, 0, 0.08, 0); add(R, new THREE.CircleGeometry(0.8, 32), glow(0x2f8a60), 0, 0.165, 0).rotation.x = -Math.PI / 2; const scan = add(R, new THREE.TorusGeometry(0.98, 0.025, 6, 40), warm, 0, 1, 0); scan.rotation.x = Math.PI / 2;
  const bt = new THREE.Group(); bt.position.set(0.95, 0, 1.05); R.add(bt); add(bt, new THREE.CylinderGeometry(0.13, 0.2, 0.95, 14), dark, 0, 0.475, 0); const btn = add(bt, new THREE.CylinderGeometry(0.115, 0.115, 0.09, 20), std(0xd8201a, 0.35, 0, { emissive: 0xff1408, emissiveIntensity: 0.7 }), 0, 0.98, 0);
  const crew = [[-0.95, 1.55], [0.15, 1.8], [-1.75, 0.35]].map(([px, pz], i) => { const m = buildAlien({ hat: i === 1, tint: [0xa9b8a4, 0xb4b0bc, 0x9cb4b8][i] }); m.position.set(px, 0.02, pz); m.rotation.y = Math.atan2(-px, -pz); m.scale.setScalar([1.05, 1.18, 0.95][i]); R.add(m); return { m, x: px, z: pz, pose: 'idle' }; });
  R.userData.r = { keys, bars, scan, btn, crew, warm, cyan }; return R;
}

// ---------------------------------------------------------------- flattened hay in rings: draped over the ground, seen from above it is a proper crop circle
function cropCircle(game) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), C = S / 2, k = S / 2 / (CROP.r * 1.95); x.strokeStyle = x.fillStyle = 'rgba(214,186,104,.95)';
  const ring = (r, w, a = 0, d = 0) => { x.lineWidth = w * k; x.beginPath(); x.arc(C + Math.sin(a) * d * k, C + Math.cos(a) * d * k, r * k, 0, 7); x.stroke(); }, disc = (r, a, d) => { x.beginPath(); x.arc(C + Math.sin(a) * d * k, C + Math.cos(a) * d * k, r * k, 0, 7); x.fill(); };
  ring(15.6, 2.4); ring(11, 1.1); disc(4.6, 0, 0); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; x.lineWidth = 1.3 * k; x.beginPath(); x.moveTo(C, C); x.lineTo(C + Math.sin(a) * 25 * k, C + Math.cos(a) * 25 * k); x.stroke(); disc(3.4, a, 23.5); ring(5.2, 0.8, a, 23.5); disc(2.1, a + Math.PI / 3, 20.5); }
  x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 2600; i++) { const a = Math.random() * 7, r = Math.random() * C, px = C + Math.cos(a) * r, py = C + Math.sin(a) * r; x.strokeStyle = Math.random() < 0.5 ? 'rgba(120,96,44,.28)' : 'rgba(250,232,160,.28)'; x.lineWidth = 1; x.beginPath(); x.arc(C, C, r, a, a + 0.12); x.stroke(); } // stalks all lie the same way round
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const W = CROP.r * 3.9, g = new THREE.PlaneGeometry(W, W, 44, 44); g.rotateX(-Math.PI / 2); const P = g.attributes.position, T = game.terrain;
  for (let i = 0; i < P.count; i++) { const X = CROP.x + P.getX(i), Z = CROP.z + P.getZ(i); P.setXYZ(i, X, T.heightAt(X, Z) + 0.07, Z); } g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); m.name = 'cropCircle'; m.renderOrder = 1; return m;
}

const SAY = {
  far: ['One of the stars just moved.', 'There is a light over there that is not a plane. It stopped. Now it is coming this way.', 'A light zigzags across the sky with no sound at all. Then it notices you.'],
  chase: ['The light stops right above you and a green beam comes down. GET INDOORS OR RUN!', 'A flying saucer! Do NOT stand in the beam!', 'It hums in your teeth. The beam is hunting for you. RUN!'],
  up: ['Your boots leave the ground...', 'You weigh nothing. You are going UP.', 'The ground is getting smaller. That is not good.'],
  ship: ['Alien: "Zorp? Zeep zorp." The small one pokes your knee.', 'Alien: "Blib. Blib blib." They are looking through your pockets.', 'One of them is wearing somebody else\'s ball cap. It looks proud of it.', 'Alien: "Mrrp... HUNTER?" They all lean in closer.', 'They scan your boots, then your sandwich. They seem more impressed by the sandwich.', 'Alien: "Vweep." It writes something down. It is not good news about your haircut.'],
  drop: ['You wake up in the grass, somewhere else. Your watch is wrong, and you smell like burnt toast.', 'You land on your back in the dirt. Something in the sky honks twice and leaves.', 'You are back on Earth. Your pockets are inside out and your bootlaces are tied in a very neat bow.'],
  button: ['You slap the big red button. Every light goes red. The aliens scream like kettles!', 'BONK. The ship lurches sideways. The aliens run in circles!'],
};

export class Ufo {
  constructor(game) {
    this.game = game; this.lbl = 'UFO'; this.state = 'gone'; this.pos = new V3(); this.vel = new V3(); this.yaw = 0; this.timer = rand(50, 110); this.t = 0; this.grab = 0; this.hp = 3; this.st = { speed: 0 }; this.humT = 0; this.wob = rand(0, 9);
    this.model = buildSaucer(); this.model.visible = false; game.scene.add(this.model); this.group = this.model;
    if (game.ufo) return; // a friend's saucer (multiplayer) only needs the outside
    this.ship = buildShip(); this.ship.visible = false; game.scene.add(this.ship); this.crop = cropCircle(game); (game.world || game.scene).add(this.crop); this.cropT = 0;
    this.room = { x: 0, z: 0, hx: 6, hz: 6, y0: 0, y1: 0, floor: 'tile', ufo: true };
    this.lampBeam = { name: 'ufo', pts: [new V3(0, -9999, 0)], color: 0x7dffb0, intensity: 55, dist: 34 }; this.lampShip = { name: 'ufoShip', pts: [new V3(0, -9999, 0), new V3(0, -9999, 0)], color: 0xcffff0, intensity: 5, dist: 11 }; (game.lightAnchors ||= []).push(this.lampBeam, this.lampShip);
    this.veil = document.createElement('div'); this.veil.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:45;opacity:0;background:radial-gradient(circle at 50% 30%,#fff,#a8ffd0 45%,#1f8a55)'; document.body.append(this.veil);
  }
  get P() { return MONSTERS.ufo.p; }
  get stats() { const s = this.game.stats; return (s.ufo ||= { seen: 0, caught: 0, escaped: 0, shot: 0, button: 0 }); }
  get agentPos() { return null; }
  get seenNow() { return this.state !== 'gone'; }
  busy() { const g = this.game; for (const k of ['bigfoot', 'yeti', 'wendigo', 'skinwalker', 'cocainebear', 'rougarou', 'elilbon']) if (g[k]?.state === 'chase') return true; return (g.seamonster?.state || 'away') !== 'away' && g.seamonster.state !== 'gone'; }
  canAppear() { const g = this.game, p = g.player; return g.playing && !g.modal && !p.held && !p.interior && !p.vehicle?.isPlane && !g.mp?.riding && !g.vehicles?.testDrive && !g.tour?.active && !g.jumpscare?.busy && !this.busy() && (g.weather?.night || 0) > 0.45; }
  me() { const p = this.game.player; return p.vehicle ? p.vehicle.pos : p.pos; }
  sfx(o, near = 30) { const a = this.game.audio; if (a?.ok?.()) a.tone({ dest: a.at(this.pos, near, 1), ...o }); }
  chirp() { const a = this.game.audio; if (!a?.ok?.()) return; const n = 3 + Math.floor(rand(0, 4)); for (let i = 0; i < n; i++) a.tone({ t: i * 0.11, f0: rand(500, 1500), f1: rand(400, 1900), dur: 0.1, type: 'square', gain: 0.035, vib: 60, vibF: 24, filter: ['bandpass', 1200, 1] }); }

  appear(at = null) {
    const g = this.game, m = this.me(), a = rand(0, Math.PI * 2), d = Math.min(420, (g.viewCap || 1e9) * 0.8); if (at?.isVector3) this.pos.copy(at); else this.pos.set(m.x + Math.sin(a) * d, m.y + 130, m.z + Math.cos(a) * d);
    this.vel.set(0, 0, 0); this.state = 'far'; this.t = 0; this.hp = 3; this.grab = 0; this.model.visible = true; this.zig = 0; this.stats.seen++;
    g.ui.subtitle(pick(SAY.far), 5); this.sfx({ dur: 2.6, type: 'sine', gain: 0.3, curve: [420, 640, 520, 880, 700, 1040], vib: 14, vibF: 7 }, 120); return true;
  }
  startChase() {
    const g = this.game; this.state = 'chase'; this.t = 0; this.safeT = 0; this.farT = 0; this.grab = 0; g.ui.subtitle(pick(SAY.chase), 5); g.ui.note('UFO! Get inside a building, or drive away fast.', 'bad');
    if (g.player.vehicle?.def?.cab) setTimeout(() => g.ui.note('The radio fills with static and the headlights flicker.', 'info'), 1500);
    this.sfx({ f0: 90, f1: 220, dur: 1.4, type: 'sawtooth', gain: 0.25, filter: ['lowpass', 700] }, 50);
  }
  leave(why) {
    if (this.state === 'leave' || this.state === 'gone') return; const g = this.game; if (why === 'escaped') { this.stats.escaped++; g.ui.subtitle(pick(['The beam snaps off. The saucer hangs there a moment, bored, then shoots straight up and is gone.', 'It gives up. One blink, one hum, and there are only stars.']), 6); }
    this.state = 'leave'; this.t = 0; this.sfx({ f0: 300, f1: 2400, dur: 1.1, type: 'sine', gain: 0.3, vib: 30, vibF: 11 }, 60);
  }
  vanish() { this.state = 'gone'; this.model.visible = false; this.timer = rand(200, 380); }
  reset() { this.letGo(); this.state = 'gone'; this.model.visible = false; this.timer = rand(50, 110); this.cropT = 0; }
  letGo() { const p = this.game.player; if (this.hold) { if (p.held === this.hold) { p.held = null; p.interior = null; } this.hold = null; if (this.cam !== undefined) this.game.camMode = this.cam; this.cam = undefined; } if (this.ship) { this.ship.visible = false; this.veil.style.opacity = 0; for (const l of [this.lampBeam, this.lampShip]) for (const q of l.pts) q.y = -9999; } }

  // ---------------------------------------------------------------- caught in the beam
  caught() {
    const g = this.game, p = g.player; if (p.vehicle) g.vehicles.exit(true); if (p.vehicle) return this.leave('escaped'); p.stand = null; p.stance = 'stand'; p.drag = null; g.photos?.toggle(false); g.fishing?.putAway?.(); g.spearfish?.putAway?.();
    this.hold = p.held = { pos: p.pos.clone(), home: p.pos.clone() }; this.state = 'beam'; this.t = 0; this.stats.caught++; g.ui.setPrompt(null); g.hunting.aiming = false; this.gun = g.inventory.weapon; if (this.gun) { g.inventory.weapon = null; g.hunting.onEquip(); } g.ui.subtitle(pick(SAY.up), 5);
    this.sfx({ dur: 4.6, type: 'sine', gain: 0.35, curve: [200, 260, 330, 420, 560, 760, 1080, 1600], vib: 18, vibF: 9 }, 80); g.audio?.animal('heartbeat', null, 1.2);
  }
  board() { // the light swallows you and you are in the ship, far above the clouds
    const g = this.game, p = g.player, S = this.ship, y = this.hold.home.y + 900; S.position.set(this.hold.home.x, y, this.hold.home.z); S.rotation.y = 0; S.visible = true; this.model.visible = false; this.state = 'ship'; this.t = 0; this.pressed = 0; this.out = 0; S.userData.r.btn.position.y = 0.98; this.sayT = 2.2; this.lines = [...SAY.ship].sort(() => Math.random() - 0.5);
    g.cryptids.hush = 0; g.cryptids.saidT = 60; this.hold.pos.set(S.position.x, y - 0.12, S.position.z); Object.assign(this.room, { x: S.position.x, z: S.position.z, y0: y - 1, y1: y + 3.4 }); p.yaw = Math.PI; p.pitch = -0.12; this.cam = g.camMode; g.camMode = 0;
    this.lampShip.pts[0].set(S.position.x, y + 3, S.position.z + 0.6); this.lampShip.pts[1].set(S.position.x - 1.4, y + 2.2, S.position.z - 0.4); this.lampBeam.pts[0].y = -9999; g._lightT = 0;
  }
  press() { const g = this.game, u = this.ship.userData.r; if (this.pressed) return; this.pressed = 0.001; this.stats.button++; u.btn.position.y = 0.945; g.ui.setPrompt(null); g.ui.subtitle(pick(SAY.button), 5); const a = g.audio; if (a?.ok?.()) for (let i = 0; i < 7; i++) { a.tone({ t: i * 0.5, f0: 620, f1: 900, dur: 0.25, type: 'square', gain: 0.07 }); a.tone({ t: 0.25 + i * 0.5, f0: 900, f1: 620, dur: 0.25, type: 'square', gain: 0.07 }); } }
  // a dry, open, fairly flat place to put you down, a good walk from where you were
  dropSpot() {
    const g = this.game, T = g.terrain, h = this.hold.home, at = g.regions?.at || 'A', q = new V3(); if (at === 'C') return h.clone();
    for (let i = 0; i < 90; i++) {
      const a = rand(0, Math.PI * 2), d = rand(260, 760); q.set(h.x + Math.sin(a) * d, 0, h.z + Math.cos(a) * d); if (at === 'A' ? Math.abs(q.x) > 1380 || Math.abs(q.z) > 1380 : !g.regions.clampPos(_v.copy(q), 160) || _v.distanceTo(q) > 1) continue;
      const y = T.heightAt(q.x, q.z); if ((T.waterLevelAt(q.x, q.z) ?? -1e9) > y - 0.1) continue; let ok = true; for (const [ex, ez] of [[5, 0], [-5, 0], [0, 5], [0, -5]]) if (Math.abs(T.heightAt(q.x + ex, q.z + ez) - y) > 1.6) ok = false; if (!ok || g.physics.insideInterior(q.x, q.z)) continue;
      _v.set(q.x, y, q.z); g.physics.resolve(_v, 2.2, 3); if (Math.hypot(_v.x - q.x, _v.z - q.z) > 0.01) continue; q.y = y; return q;
    }
    return h.clone();
  }
  drop() {
    const g = this.game, p = g.player, to = this.dropSpot(), far = to.distanceTo(this.hold.home), won = this.pressed; this.letGo(); if (this.gun && g.inventory.has(this.gun)) { g.inventory.weapon = this.gun; g.hunting.onEquip(); } this.veil.style.opacity = 1; p.teleport(to.x, to.z, rand(0, 6.28)); p.pitch = 0.5; p.stance = 'prone'; p.eyeH = 0.38; p.health = Math.max(15, p.health - (won ? 0 : 8));
    if (g.mp?.role !== 'client') g.time.advance(Math.round(rand(35, 80))); this.pos.set(p.pos.x, p.pos.y + 24, p.pos.z); this.vel.set(0, 0, 0); this.model.visible = true; this.state = 'leave'; this.t = -2.2; this.veilOut = 1; // it waits a moment above you, then shoots off
    setTimeout(() => { if (!g.playing) return; g.ui.subtitle(won ? 'The hatch pops open and you fall into the grass. In your fist: a glowing alien gizmo!' : pick(SAY.drop), 7); if (won) { g.economy.earn(600, 'Alien gizmo'); g.audio?.cash?.(); g.ui.note('You pushed the button! Greg pays $600 for the alien gizmo and asks no questions.', 'good'); } else g.ui.note(`Abducted by aliens! They put you down ${far > 60 ? Math.round(far / 10) * 10 + ' m from where they took you' : 'right where they took you'}.`, 'bad'); }, 1100);
  }

  // ---------------------------------------------------------------- every frame
  update(dt) {
    const g = this.game, p = g.player; if (this.hold && p.held !== this.hold) this.reset(); // a saved game was loaded in the middle of it
    if (this.veilOut > 0) { this.veilOut = Math.max(0, this.veilOut - dt * 0.8); this.veil.style.opacity = this.veilOut; }
    if (this.crop) this.crop.visible = Math.hypot(g.camera.position.x - CROP.x, g.camera.position.z - CROP.z) < Math.min(420, g.viewCap || 1e9) && (g.regions?.at || 'A') === 'A';
    if (g.modal || !dt) return; this.t += dt; const m = this.me(), night = g.weather?.night || 0;
    if (this.state === 'gone') {
      const inCrop = Math.hypot(m.x - CROP.x, m.z - CROP.z) < CROP.r + 1 && m.x < 3000;
      if (inCrop && !this.cropSaid && g.playing) { this.cropSaid = true; g.ui.subtitle(night > 0.45 ? 'The hay is pressed flat in perfect circles. The hair on your arms stands up.' : 'The hay is pressed flat in perfect circles. No tracks lead in or out. Maybe come back after dark...', 6); } else if (!inCrop) this.cropSaid = false;
      if (!this.canAppear()) { this.cropT = 0; return; } this.cropT = inCrop ? this.cropT + dt : 0; if ((this.timer -= dt) <= 0 || this.cropT > 4) { this.cropT = 0; this.appear(); }
      return;
    }
    if (this.state === 'ship') return this.inShip(dt);
    const ground = Math.max(g.terrain.heightAt(this.pos.x, this.pos.z), g.terrain.waterLevelAt(this.pos.x, this.pos.z) ?? -1e9), dx = m.x - this.pos.x, dz = m.z - this.pos.z, d = Math.hypot(dx, dz), want = _v.set(0, 0, 0); let on = 0;
    if (this.state === 'far') {
      this.zig -= dt; if (this.zig <= 0) { this.zig = rand(0.5, 1.5); this.zx = rand(-1, 1); this.zy = rand(-0.5, 0.5); this.zs = rand(0.3, 1.6); }
      const sp = 46 * this.zs, nx = dx / (d || 1), nz = dz / (d || 1); want.set((nx + -nz * this.zx * 1.4) * sp, clamp(m.y + 46 - this.pos.y, -12, 12) + this.zy * 22, (nz + nx * this.zx * 1.4) * sp);
      if (p.interior && !p.interior.porch && this.t > 4) this.leave(); else if (d < 70 || this.t > 20) { if (this.canAppear()) this.startChase(); else this.leave(); }
    } else if (this.state === 'chase') {
      const v = p.vehicle, sp = v ? clamp(12 + Math.abs(v.speed || 0) * 0.75, 12, 25) : Math.min(8.6, 5.4 + this.t * 0.12), k = clamp(d / 7, 0, 1), safe = (p.interior && !p.interior.porch) || v?.isPlane || g.mp?.riding || g.tour?.active;
      want.set(dx / (d || 1) * sp * k, clamp(Math.max(ground, m.y) + HOVER + Math.sin(this.t * 1.7) * 0.8 - this.pos.y, -14, 14) * 1.3, dz / (d || 1) * sp * k); on = d < 45 ? 1 : 0;
      this.safeT = safe ? this.safeT + dt : 0; this.farT = d > 190 ? this.farT + dt : 0; if (safe) on *= 0.55;
      if (d < BEAM_R && !safe && this.pos.y - m.y < HOVER + 10) { this.grab += dt; if (this.grab > 0.25 && !this.warned) { this.warned = true; g.ui.note('You are in the beam! MOVE!', 'bad'); } } else { this.grab = Math.max(0, this.grab - dt * 1.4); this.warned = this.grab > 0; }
      if (this.veil && !(this.veilOut > 0)) this.veil.style.opacity = clamp(this.grab / 1.5, 0, 1) * 0.3;
      if (this.grab > 1.5) this.caught(); else if (this.safeT > 9 || this.farT > 2.5 || this.t > 75) { this.veil.style.opacity = 0; this.leave('escaped'); }
    } else if (this.state === 'beam') {
      const h = this.hold, k = clamp(this.t / 4.6, 0, 1), top = this.pos.y - 3.4; on = 1; want.set((h.home.x - this.pos.x) * 2.5, (h.home.y + HOVER - this.pos.y) * 1.5, (h.home.z - this.pos.z) * 2.5);
      h.pos.x = damp(h.pos.x, this.pos.x, 2, dt); h.pos.z = damp(h.pos.z, this.pos.z, 2, dt); h.pos.y = lerp(h.home.y, top, k * k * (3 - 2 * k)) + Math.sin(this.t * 3) * 0.06; p.yaw += dt * 0.35 * k; p.pitch = damp(p.pitch, 0.75, 0.6, dt); p.sway.x = Math.sin(this.t * 2.1) * 0.05 * k; p.sway.y = Math.cos(this.t * 1.7) * 0.04 * k;
      this.veil.style.opacity = 0.12 + 0.88 * smoothstep(0.72, 1, k); if (k >= 1) { p.sway.set(0, 0); this.board(); this.veilOut = 1; return; }
    } else if (this.state === 'leave') { on = this.t < 0 ? 0.7 : 0; if (this.t >= 0) { const k = Math.min(1, this.t / 1.2); want.set(this.vel.x + 90 * k * dt * 4, 160 * k * k + 8, this.vel.z); } if (this.t > 5 || this.pos.y - m.y > 480) return this.vanish(); }
    const r = this.state === 'far' ? 3 : this.state === 'chase' ? 1.7 : 2.6; this.vel.x = damp(this.vel.x, want.x, r, dt); this.vel.y = damp(this.vel.y, want.y, r, dt); this.vel.z = damp(this.vel.z, want.z, r, dt); this.pos.addScaledVector(this.vel, dt); if (this.pos.y < ground + 9) this.pos.y = ground + 9;
    this.st.speed = Math.hypot(this.vel.x, this.vel.z); this.on = damp(this.on || 0, on, 5, dt); this.draw(dt, ground, m);
    const L = this.lampBeam.pts[0]; if (this.on > 0.05) L.set(this.pos.x, ground + 5.5, this.pos.z); else L.y = -9999; for (const l of g.lightPool || []) if (l.userData.a === this.lampBeam) l.position.copy(L);
    this.humT -= dt; if (this.humT <= 0) { this.humT = 0.5; const w = 58 + this.st.speed * 1.2; this.sfx({ f0: w, f1: w * 1.04, dur: 0.75, type: 'sawtooth', gain: 0.16, attack: 0.2, filter: ['lowpass', 260] }, 26); if (this.on > 0.3) this.sfx({ dur: 0.7, type: 'sine', gain: 0.07, attack: 0.15, curve: [560, 620 + 160 * this.grab, 560], vib: 16, vibF: 8 }, 22); }
  }
  // where everything on the saucer is: also used for a friend's saucer
  draw(dt, ground, look = null) {
    const u = this.model.userData.u, q = (this.wob += dt), B = this.on || 0; this.yaw += dt * 0.25; this.model.position.copy(this.pos); u.tilt.rotation.set(clamp(this.vel.z * 0.012, -0.3, 0.3) + Math.sin(q * 1.3) * 0.035, 0, clamp(-this.vel.x * 0.012, -0.3, 0.3) + Math.cos(q * 1.1) * 0.035);
    u.rimG.rotation.y = this.yaw * 2; for (let i = 0; i < u.N; i++) { const k = 0.25 + 1.5 * Math.pow(0.5 + 0.5 * Math.sin(q * 5 - i / u.N * Math.PI * 6), 3), c = i % 3; u.lights.setColorAt(i, _c.setRGB(k * (c === 0 ? 1.5 : 0.3), k * (c === 1 ? 1.3 : 0.6), k * (c === 2 ? 1.6 : 0.35))); } u.lights.instanceColor.needsUpdate = true;
    u.eye.material.color.setRGB(0.35 + B * 0.6, 0.8 + B * 0.5, 0.55 + B * 0.5); const h = Math.max(1, this.pos.y - 1.15 - ground); u.beam.visible = u.spot.visible = B > 0.02; u.beam.scale.set(0.4 + 0.6 * B, h, 0.4 + 0.6 * B); u.b1.material.opacity = 0.42 * B * (0.9 + 0.1 * Math.sin(q * 17)); u.b2.material.opacity = 0.3 * B; u.b2.rotation.y = q;
    u.rings.forEach((r, i) => { const f = (q * 0.55 + i / 4) % 1; r.position.y = -1 + f; r.scale.setScalar(lerp(BEAM_R, 1.45, f)); r.material.opacity = 0.5 * B * Math.sin(f * Math.PI); }); // rings run up the beam
    u.spot.position.set(0, ground - this.pos.y + 0.22, 0); u.spot.scale.setScalar(BEAM_R * 1.9 * (0.96 + 0.04 * Math.sin(q * 9))); u.spot.material.opacity = 0.75 * B; u.halo.material.opacity = 0.34 + 0.1 * Math.sin(q * 6); animateAlien(u.pilot, dt, 'type', look);
  }
  inShip(dt) {
    const g = this.game, p = g.player, S = this.ship, u = S.userData.r, t = this.t, eye = _e.set(p.pos.x, p.pos.y + p.eyeH, p.pos.z), red = this.pressed > 0, END = red ? 4.6 : 19; p.interior = this.room; this.hold.pos.y = S.position.y - 0.12 + Math.sin(t * 1.4) * 0.06;
    u.scan.position.y = 1.2 + Math.sin(t * 1.3) * 0.95; u.keys.forEach((k, i) => { k.visible = Math.sin(t * (red ? 14 : 3) + i * 2.4) > -0.35; }); u.bars.forEach((b, i) => { b.scale.y = 0.12 + 0.5 * Math.abs(Math.sin(t * (1.1 + (i % 7) * 0.33) + i)) * (red ? 1.5 : 1); });
    const f = red ? 0.35 + 0.65 * Math.abs(Math.sin(t * 7)) : 1; u.warm.color.setRGB(red ? f : 0.62, red ? 0.12 : 1, red ? 0.1 : 0.85); this.lampShip.color = red ? 0xff3a22 : 0xcffff0; for (const l of g.lightPool || []) if (l.userData.a === this.lampShip) l.color.setHex(this.lampShip.color);
    u.crew.forEach((c, i) => { // they shuffle in for a look, take turns to poke and gossip, and lose their heads when the button goes
      const close = smoothstep(1.5 + i, 5 + i * 1.5, t), a = red ? t * (3 + i) + i * 2 : 0, r = red ? 2.3 : lerp(1.3, 0.62, close), x = red ? Math.sin(a) * r : c.x * r, z = red ? Math.cos(a) * r : c.z * r, turn = Math.floor(t / 2.6 + i) % 3; const mx = x - c.m.position.x, mz = z - c.m.position.z; c.m.position.x = damp(c.m.position.x, x, 3, dt); c.m.position.z = damp(c.m.position.z, z, 3, dt);
      const face = red ? Math.atan2(mx, mz) : Math.atan2(-c.m.position.x, -c.m.position.z); c.m.rotation.y += wrapAngle(face - c.m.rotation.y) * Math.min(1, dt * 8); animateAlien(c.m, dt, red ? 'panic' : t < 3 ? (i === 2 ? 'wave' : 'idle') : turn === 0 ? 'reach' : turn === 1 ? 'talk' : 'idle', red ? null : eye);
    });
    this.sayT -= dt; if (this.sayT <= 0 && !red && t < END - 2) { this.sayT = 5; g.ui.subtitle(this.lines.pop() || pick(SAY.ship), 4.6); this.chirp(); if (Math.random() < 0.6) setTimeout(() => this.chirp(), 1300); }
    this.humT -= dt; if (this.humT <= 0 && g.audio?.ok?.()) { this.humT = 0.8; g.audio.tone({ f0: 74, f1: 78, dur: 1.1, type: 'sawtooth', gain: 0.09, attack: 0.3, filter: ['lowpass', 220] }); if (Math.random() < 0.4) g.audio.tone({ f0: rand(700, 1400), dur: 0.08, type: 'sine', gain: 0.05 }); }
    if (red) { this.pressed += dt; p.sway.x = Math.sin(t * 23) * 0.02; p.sway.y = Math.cos(t * 19) * 0.02; if (this.pressed > END) { p.sway.set(0, 0); return this.drop(); } } else if (t > 2.5) { g.ui.setPrompt('A big red button! Push it [E]'); if (g.input.hit('KeyE')) return this.press(); }
    if (!red && t > END) { if (!this.out) g.ui.subtitle('Alien: "Zorp." They all shake their heads. You are too noisy. Out you go.', 4); this.out += dt; this.veil.style.opacity = clamp((this.out - 1.2) / 0.9, 0, 1); if (this.out > 2.2) return this.drop(); }
    if (red && this.pressed > END - 0.8) this.veil.style.opacity = (this.pressed - END + 0.8) / 0.8;
  }
  onShot(origin, dir) {
    if (!['far', 'chase'].includes(this.state)) return; const v = _v.copy(this.pos).sub(origin), t = v.dot(dir); if (t < 0) return; const miss = v.addScaledVector(dir, -t).length(); if (miss > 5.6) return; const g = this.game;
    this.hp--; this.sfx({ f0: 1900, f1: 500, dur: 0.5, type: 'triangle', gain: 0.5 }, 90); this.vel.y += 7; this.vel.addScaledVector(dir, 6); this.grab = 0;
    if (this.hp > 0) { g.ui.note(`TING! You hit the saucer. ${this.hp} more and it might leave.`, 'info'); if (this.state === 'far') this.startChase(); return; }
    this.stats.shot++; g.ui.subtitle('CLANG! Sparks! The saucer wobbles, honks at you and wheels away over the trees. A piece of shiny hull lands in the grass.', 7); g.economy.earn(450, 'Alien hull scrap'); g.audio?.cash?.(); g.ui.note('You fought off a UFO! Greg gives you $450 for the shiny scrap.', 'good'); if (this.veil) this.veil.style.opacity = 0; this.leave();
  }
  // what friends see: position, turn and how bright the beam is
  share() { return [this.pos.x, this.pos.y, this.pos.z, this.yaw, this.on || 0]; }
  ghost(dt, x, y, z, yaw, on) { const T = this.game.terrain; if (dt > 0) this.vel.lerp(_v.set((x - this.pos.x) / dt, 0, (z - this.pos.z) / dt).clampLength(0, 30), Math.min(1, dt * 3)); this.pos.set(x, y, z); this.on = on; this.model.visible = true; this.draw(dt, Math.max(T.heightAt(x, z), T.waterLevelAt(x, z) ?? -1e9)); }
}
const _c = new THREE.Color(), _e = new V3();
