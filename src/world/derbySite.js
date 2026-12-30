// The Mud Bowl: the demolition derby arena beside the highway, east of the MX track. A ring of concrete barriers round a mud floor,
// two grandstands full of people, light poles with flags, a pit row where the beaters are parked and a booth where you sign up.
import * as THREE from 'three';
import { mulberry32 } from '../core/utils.js';

export const RING = 27; // m, the inside of the barriers

const plain = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function sign(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.7, side: THREE.DoubleSide }); }

export function buildDerbySite(game, parent) {
  const T = game.terrain, P = T.pads.find((p) => p.name === 'Mud Bowl Demolition Derby'); if (!P) return null;
  const Y = P.h, root = new THREE.Group(); root.position.set(P.x, Y, P.z); parent.add(root); const rnd = mulberry32(77);
  const add = (geo, m, x, y, z, ry = 0, cast = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = cast; o.receiveShadow = true; root.add(o); return o; };
  const box = (w, h, d, m, x, y, z, ry, cast) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, ry, cast), pole = (r, h, m, x, y, z) => add(new THREE.CylinderGeometry(r, r * 1.15, h, 8), m, x, y, z);
  const V = (x, y, z) => new THREE.Vector3(P.x + x, Y + y, P.z + z);
  (game.noGrass ||= []).push({ x: P.x, z: P.z, c: 1, s: 0, hx: 46, hz: 46 });
  const steel = plain(0x4a4e52, 0.5, 0.6), wood = plain(0x8a6a48, 0.9), dark = plain(0x23262a, 0.8), red = plain(0xb8241a, 0.75), white = plain(0xe8e6de, 0.75), tyre = plain(0x17171a, 0.95), plank = plain(0x9a7a54, 0.9);

  // ---- the floor: churned mud, darker and wetter in the middle, with ruts and a few puddles
  { const pos = [], col = [], idx = [], nr = 22, na = 72, a = new THREE.Color(0x6a4a30), b = new THREE.Color(0x3a2616), q = new THREE.Color(), N = T.noise[3];
    for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const r = i / nr * (RING + 0.6), t = j / na * Math.PI * 2, x = Math.cos(t) * r, z = Math.sin(t) * r; const n = N(x / 5, z / 5) * 0.5 + N(x / 1.7 + 9, z / 1.7) * 0.4; const rut = Math.sin(r * 2.6 + N(x / 7, z / 7) * 4) * 0.16; pos.push(x, 0.055 + (i === nr ? 0 : n * 0.02), z); q.copy(a).lerp(b, Math.min(1, Math.max(0, 0.55 - r / RING * 0.4 + n * 0.6 + rut))); col.push(q.r, q.g, q.b); }
    for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const k = i * (na + 1) + j; idx.push(k, k + 1, k + na + 1, k + 1, k + na + 2, k + na + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(100) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
    add(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }), 0, 0, 0, 0, false);
    const water = new THREE.MeshStandardMaterial({ color: 0x33261a, roughness: 0.06, metalness: 0.25 }); for (const [x, z, r] of [[-7, 5, 3.2], [9, -8, 2.6], [4, 14, 2.1], [-14, -9, 2.4], [16, 7, 1.7]]) { const s = new THREE.Shape(); for (let i = 0; i <= 26; i++) { const t = i / 26 * Math.PI * 2, k = r * (1 + 0.22 * Math.sin(t * 3 + x) + 0.12 * Math.sin(t * 5 + z)); s[i ? 'lineTo' : 'moveTo'](Math.cos(t) * k, Math.sin(t) * k * 0.75); } add(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), water, x, 0.085, z, 0, false); } }
  // gravel all round it
  add(new THREE.RingGeometry(RING, 46, 64, 1).rotateX(-Math.PI / 2), plain(0x7d7468, 1), 0, 0.03, 0, 0, false);

  // ---- the ring: red and white concrete barriers with a gap at the north side for the gate
  const n = 44, seg = Math.PI * 2 * (RING + 0.5) / n; { const sh = new THREE.Shape([[-0.42, 0], [0.42, 0], [0.42, 0.18], [0.2, 0.42], [0.15, 1.05], [-0.15, 1.05], [-0.2, 0.42], [-0.42, 0.18]].map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: seg * 0.985, bevelEnabled: false }); g.translate(0, 0, -seg * 0.4925);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * Math.PI * 2, x = Math.sin(t) * (RING + 0.5), z = Math.cos(t) * (RING + 0.5); if (i === n / 2) continue; // the gate
      add(g, i % 2 ? red : white, x, 0, z, t + Math.PI / 2); game.physics.addBox({ x: P.x + x, z: P.z + z, hx: 0.3, hz: seg / 2, rot: t + Math.PI / 2, y0: Y - 1, y1: Y + 1.05, tag: 'derby' }); }
    const t = (n / 2 + 0.5) / n * Math.PI * 2, gx = Math.sin(t) * (RING + 0.5), gz = Math.cos(t) * (RING + 0.5); for (const y of [0.45, 0.95]) box(0.08, 0.08, seg * 0.7, steel, gx, y, gz, t + Math.PI / 2); }
  // stacks of old tyres along the outside
  for (let i = 0; i < 16; i++) { const t = (i + 0.3) / 16 * Math.PI * 2; if (Math.abs(t - Math.PI) < 0.4) continue; for (let j = 0; j < 3; j++) { const o = add(new THREE.TorusGeometry(0.3, 0.13, 7, 14).rotateX(Math.PI / 2), tyre, Math.sin(t) * (RING + 1.6) + (rnd() - 0.5) * 0.12, 0.14 + j * 0.25, Math.cos(t) * (RING + 1.6) + (rnd() - 0.5) * 0.12); o.receiveShadow = false; } }

  // ---- grandstands on the east and west sides
  const seats = []; for (const s of [-1, 1]) {
    const x0 = 31.5, L = 34, rows = 6; for (let r = 0; r < rows; r++) { const x = s * (x0 + r * 1.15), y = 0.35 + r * 0.45; box(1.15, 0.08, L, plank, x, y, 0); box(0.42, 0.07, L, wood, x + s * 0.28, y + 0.44, 0); for (let z = -L / 2; z <= L / 2; z += L / 6) box(0.09, y + 0.42, 0.09, steel, x + s * 0.28, (y + 0.42) / 2, z, 0, false);
      game.physics.addFloor({ x: P.x + x, z: P.z, hx: 0.6, hz: L / 2, top: Y + y + 0.04, tag: 'wood' }); for (let z = -L / 2 + 0.7; z < L / 2 - 0.4; z += 0.78) if (rnd() < 0.74) seats.push({ x: x + s * 0.24, y: y + 0.47, z: z + (rnd() - 0.5) * 0.2, yaw: -s * Math.PI / 2 }); }
    const bx = s * (x0 + rows * 1.15); box(0.1, 1.1, L, dark, bx, rows * 0.45 + 0.55, 0); game.physics.addBox({ x: P.x + bx, z: P.z, hx: 0.12, hz: L / 2, y0: Y - 1, y1: Y + 4, tag: 'derby' });
    for (const z of [-L / 2 - 0.05, L / 2 + 0.05]) box(rows * 1.15, 0.06, 0.06, steel, s * (x0 + 2.9), 2.6, z).rotation.z = s * 0.37;
    // roof over the back rows
    for (let z = -L / 2; z <= L / 2; z += L / 4) pole(0.08, 5.6, steel, bx, 2.8, z); const rf = box(6.2, 0.12, L + 1.5, red, s * (x0 + 4.4), 5.75, 0); rf.rotation.z = s * -0.1;
  }

  // ---- light poles joined by strings of flags
  const lampM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 0 }), tops = [], np = 6; for (let i = 0; i < np; i++) { const t = (i + 0.5) / np * Math.PI * 2, x = Math.sin(t) * (RING + 2.6), z = Math.cos(t) * (RING + 2.6); pole(0.13, 9, steel, x, 4.5, z); game.physics.addCircle(P.x + x, P.z + z, 0.2, Y - 1, Y + 9, 'derby'); const h = box(1.7, 0.5, 0.3, dark, x, 8.9, z, t); for (const d of [-0.55, 0, 0.55]) { const l = box(0.42, 0.34, 0.05, lampM, x + Math.cos(t) * d - Math.sin(t) * 0.17, 8.9, z - Math.sin(t) * d - Math.cos(t) * 0.17, t, false); (game.streetLamps ||= []).push(l); } tops.push([x, 8.2, z]); }
  { const cols = [0xd8301e, 0xf4f0e4, 0xf0b020, 0x2a62b8].map((c) => new THREE.Color(c)), p = [], c = []; const line = [];
    tops.forEach((a, i) => { const b = tops[(i + 1) % np], k = 26; let prev = null; for (let j = 0; j <= k; j++) { const t = j / k, q = [a[0] + (b[0] - a[0]) * t, a[1] - Math.sin(t * Math.PI) * 2.0, a[2] + (b[2] - a[2]) * t]; if (prev) { const C = cols[j % 4]; const m = [(prev[0] + q[0]) / 2, (prev[1] + q[1]) / 2 - 0.62, (prev[2] + q[2]) / 2], e = 0.16; p.push(prev[0] + (q[0] - prev[0]) * e, prev[1] + (q[1] - prev[1]) * e, prev[2] + (q[2] - prev[2]) * e, m[0], m[1], m[2], q[0] - (q[0] - prev[0]) * e, q[1] - (q[1] - prev[1]) * e, q[2] - (q[2] - prev[2]) * e); for (let u = 0; u < 3; u++) c.push(C.r, C.g, C.b); line.push(...prev, ...q); } prev = q; } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); add(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), 0, 0, 0, 0, false);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3)); root.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2a2a2a }))); }
  game.lightAnchors.push({ name: 'derby', pts: [V(0, 7, -34), V(-14, 7, 0), V(14, 7, 0), V(0, 7, 16), V(0, 7, -16), V(0, 5, 38)], color: 0xfff0d0, intensity: 60, dist: 34 });

  // ---- the big sign over the way in from the highway
  { const z = -41; for (const x of [-7, 7]) { pole(0.18, 7, steel, x, 3.5, z); game.physics.addCircle(P.x + x, P.z + z, 0.25, Y - 1, Y + 7, 'derby'); }
    const m = sign(1024, 256, (x, w, h) => { x.fillStyle = '#17120e'; x.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) for (const y of [0, h - 22]) { x.fillStyle = (i + (y ? 1 : 0)) % 2 ? '#f4f0e4' : '#111'; x.fillRect(i * 32, y, 32, 22); } x.textAlign = 'center'; x.fillStyle = '#f0a020'; x.font = '800 120px Impact, "Barlow Condensed", sans-serif'; x.fillText('THE MUD BOWL', w / 2, 142); x.fillStyle = '#fff'; x.font = '800 54px "Barlow Condensed", Impact, sans-serif'; x.fillText('DEMOLITION DERBY · LAST ONE RUNNING WINS', w / 2, 208, w - 70); });
    add(new THREE.PlaneGeometry(14, 3.5), m, 0, 5.6, z - 0.02, Math.PI); add(new THREE.PlaneGeometry(14, 3.5), m, 0, 5.6, z + 0.02, 0); }

  // ---- sign-up booth beside the gate
  const bz = -36, bx = 11; box(3.4, 1.05, 0.7, plank, bx, 0.53, bz); box(3.6, 0.07, 0.95, wood, bx, 1.08, bz); for (const x of [-1.75, 1.75]) for (const z of [0.3, 2.3]) pole(0.06, 2.9, steel, bx + x, 1.45, bz + z); { const r = box(4.2, 0.1, 3.4, red, bx, 2.95, bz + 1.2); r.rotation.x = -0.08; }
  game.physics.addBox({ x: P.x + bx, z: P.z + bz, hx: 1.75, hz: 0.45, y0: Y - 1, y1: Y + 1.1, tag: 'derby' });
  add(new THREE.PlaneGeometry(3.4, 0.7), sign(512, 106, (x, w, h) => { x.fillStyle = '#f0a020'; x.fillRect(0, 0, w, h); x.fillStyle = '#17120e'; x.font = '800 74px Impact, "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.fillText('SIGN UP TO SMASH', w / 2, 80); }), bx, 2.55, bz - 0.55, Math.PI);

  // ---- announcer's tower over the pits
  { const z = 35; for (const x of [-1.4, 1.4]) for (const d of [-1.2, 1.2]) pole(0.09, 3.6, steel, x, 1.8, z + d); box(3.6, 0.14, 3, plank, 0, 3.6, z); box(3.6, 0.9, 0.08, red, 0, 4.1, z - 1.45); box(3.6, 0.9, 0.08, red, 0, 4.1, z + 1.45); for (const s of [-1, 1]) { box(0.08, 0.9, 3, red, s * 1.78, 4.1, z); for (const d of [-1.4, 1.4]) pole(0.05, 1.4, steel, s * 1.72, 5.2, z + d); } box(4.2, 0.12, 3.6, dark, 0, 5.95, z); for (const s of [-1, 1]) { const h = add(new THREE.CylinderGeometry(0.34, 0.08, 0.6, 14, 1, true), plain(0xd8d8d0, 0.4, 0.4), s * 1.9, 6.4, z - 1.6); h.material.side = THREE.DoubleSide; h.rotation.x = -Math.PI / 2; } game.physics.addBox({ x: P.x, z: P.z + z, hx: 1.6, hz: 1.4, y0: Y - 1, y1: Y + 3.5, tag: 'derby' }); }

  const slots = Array.from({ length: 8 }, (_, i) => { const x = (i - 3.5) * 4.6 + (i < 4 ? -2.2 : 2.2); return { pos: V(x, 0, 37), yaw: Math.PI }; });
  return { P, Y, root, seats: seats.map((s) => ({ ...s, x: P.x + s.x, y: Y + s.y, z: P.z + s.z })), slots, booth: V(bx, 0, bz + 1.1), boothYaw: Math.PI, spot: V(bx - 0.5, 0, bz - 3.2), look: V(bx, 0, bz), announcer: V(0, 3.68, 35), centre: V(0, 0, 0) };
}
