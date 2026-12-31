// Rowdy Rodeo: the bull riding arena beside the highway, east of the Mud Bowl. A sand floor inside a pipe fence, four bucking chutes
// at the south end with a scoreboard over them, two grandstands, strings of flags and a booth where you sign up.
import * as THREE from 'three';
import { mulberry32 } from '../core/utils.js';

export const HX = 21, HZ = 15; // m, half the size of the arena floor
export const CHUTES = [-3.9, -1.3, 1.3, 3.9]; // x of each chute

const plain = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function sign(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.3, roughness: 0.7, side: THREE.DoubleSide }); }

export function buildRodeoSite(game, parent) {
  const T = game.terrain, P = T.pads.find((p) => p.name === 'Rowdy Rodeo Bull Riding'); if (!P) return null;
  const Y = P.h, root = new THREE.Group(); root.position.set(P.x, Y, P.z); parent.add(root); const rnd = mulberry32(808);
  const add = (geo, m, x, y, z, ry = 0, cast = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = cast; o.receiveShadow = true; root.add(o); return o; };
  const box = (w, h, d, m, x, y, z, ry, cast) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, ry, cast), pole = (r, h, m, x, y, z) => add(new THREE.CylinderGeometry(r, r * 1.1, h, 8), m, x, y, z);
  const wall = (x, z, hx, hz, h) => game.physics.addBox({ x: P.x + x, z: P.z + z, hx, hz, y0: Y - 1, y1: Y + h, tag: 'rodeo' }), V = (x, y, z) => new THREE.Vector3(P.x + x, Y + y, P.z + z);
  (game.noGrass ||= []).push({ x: P.x, z: P.z, c: 1, s: 0, hx: 41, hz: 41 });
  const steel = plain(0x5a5e62, 0.5, 0.6), wood = plain(0x8a6a48, 0.9), dark = plain(0x23262a, 0.8), teal = plain(0x1f6f78, 0.7), red = plain(0xa8321e, 0.75), plank = plain(0x9a7a54, 0.9), pipe = plain(0xe6e2d6, 0.55, 0.2), hay = plain(0xc8a24e, 1);

  // ---- the floor: raked sand, a bit lumpy, scuffed darker in front of the chutes
  { const pos = [], col = [], idx = [], nx = 56, nz = 40, a = new THREE.Color(0xb08a5c), b = new THREE.Color(0x7c5a38), q = new THREE.Color(), N = T.noise[3];
    for (let i = 0; i <= nz; i++) for (let j = 0; j <= nx; j++) { const x = (j / nx * 2 - 1) * (HX + 0.4), z = (i / nz * 2 - 1) * (HZ + 0.4), n = N(x / 4, z / 4) * 0.5 + N(x / 1.3 + 7, z / 1.3) * 0.5, edge = i === 0 || j === 0 || i === nz || j === nx; pos.push(x, edge ? 0.03 : 0.07 + n * 0.035, z); q.copy(a).lerp(b, Math.min(1, Math.max(0, 0.32 + n * 0.55 + 0.4 * Math.exp(-(x * x) / 60 - (z - HZ) ** 2 / 40)))); col.push(q.r, q.g, q.b); }
    for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) { const k = i * (nx + 1) + j; idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); add(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }), 0, 0, 0, 0, false); }
  add(new THREE.CircleGeometry(41, 48).rotateX(-Math.PI / 2), plain(0x857a68, 1), 0, 0.02, 0, 0, false); // packed gravel all round

  // ---- pipe fence: white rails on steel posts. The chutes fill the middle of the south side
  const cw = 5.3, rails = [0.35, 0.75, 1.15, 1.55]; const run = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), n = Math.round(L / 3); for (const y of rails) add(new THREE.CylinderGeometry(0.035, 0.035, L, 6).rotateX(Math.PI / 2), pipe, (x0 + x1) / 2, y, (z0 + z1) / 2, a); for (let i = 0; i <= n; i++) pole(0.055, 1.75, steel, x0 + (x1 - x0) * i / n, 0.87, z0 + (z1 - z0) * i / n); wall((x0 + x1) / 2, (z0 + z1) / 2, Math.max(0.12, Math.abs(x1 - x0) / 2), Math.max(0.12, Math.abs(z1 - z0) / 2), 1.7); };
  run(-HX - 0.5, -HZ - 0.5, HX + 0.5, -HZ - 0.5); run(-HX - 0.5, -HZ - 0.5, -HX - 0.5, HZ + 0.5); run(HX + 0.5, -HZ - 0.5, HX + 0.5, HZ + 0.5); run(-HX - 0.5, HZ + 0.5, -cw, HZ + 0.5); run(cw, HZ + 0.5, HX + 0.5, HZ + 0.5);

  // ---- the chutes: narrow stalls of heavy pipe with a walkway behind and a scoreboard above
  { const z0 = HZ + 0.5, z1 = z0 + 3.9, mid = (z0 + z1) / 2; for (let i = 0; i <= 4; i++) { const x = -5.2 + i * 2.6; for (const y of [0.4, 0.85, 1.3, 1.75]) box(0.09, 0.13, z1 - z0, teal, x, y, mid); for (const z of [z0, mid, z1]) pole(0.07, 2.1, steel, x, 1.05, z); }
    for (const y of [0.4, 0.85, 1.3, 1.75]) box(10.4, 0.13, 0.09, teal, 0, y, z1); wall(0, mid, 5.3, (z1 - z0) / 2 + 0.1, 2);
    box(11.4, 0.12, 1.8, plank, 0, 1.15, z1 + 1.05); for (const x of [-5.6, -2.8, 0, 2.8, 5.6]) for (const z of [z1 + 0.25, z1 + 1.85]) pole(0.06, 1.15, steel, x, 0.58, z); for (const y of [1.65, 2.15]) box(11.4, 0.05, 0.05, steel, 0, y, z1 + 1.9); for (const x of [-5.6, 0, 5.6]) pole(0.04, 1.1, steel, x, 1.7, z1 + 1.9); wall(0, z1 + 1.05, 5.7, 0.95, 1.2);
    for (const x of [-6.1, 6.1]) { pole(0.16, 7.4, steel, x, 3.7, z1 + 0.2); game.physics.addCircle(P.x + x, P.z + z1 + 0.2, 0.25, Y - 1, Y + 7, 'rodeo'); } box(12.6, 0.18, 0.3, steel, 0, 3.7, z1 + 0.2); box(12.6, 0.18, 0.3, steel, 0, 7.3, z1 + 0.2); box(9.2, 3.3, 0.16, dark, 0, 5.5, z1 + 0.24); }

  // ---- grandstands on the east and west sides
  const seats = []; for (const s of [-1, 1]) {
    const x0 = HX + 3.2, L = 28, rows = 6; for (let r = 0; r < rows; r++) { const x = s * (x0 + r * 1.15), y = 0.35 + r * 0.45; box(1.15, 0.08, L, plank, x, y, 0); box(0.42, 0.07, L, wood, x + s * 0.28, y + 0.44, 0); for (let z = -L / 2; z <= L / 2; z += L / 5) box(0.09, y + 0.42, 0.09, steel, x + s * 0.28, (y + 0.42) / 2, z, 0, false);
      game.physics.addFloor({ x: P.x + x, z: P.z, hx: 0.6, hz: L / 2, top: Y + y + 0.04, tag: 'wood' }); for (let z = -L / 2 + 0.7; z < L / 2 - 0.4; z += 0.78) if (rnd() < 0.76) seats.push({ x: x + s * 0.24, y: y + 0.47, z: z + (rnd() - 0.5) * 0.2, yaw: -s * Math.PI / 2 }); }
    const bx = s * (x0 + rows * 1.15); box(0.1, 1.1, L, dark, bx, rows * 0.45 + 0.55, 0); wall(bx, 0, 0.12, L / 2, 4); for (let z = -L / 2; z <= L / 2; z += L / 4) pole(0.08, 5.6, steel, bx, 2.8, z); const rf = box(6.2, 0.12, L + 1.5, teal, s * (x0 + 4.4), 5.75, 0); rf.rotation.z = s * -0.1;
  }

  // ---- light poles joined by strings of flags
  const lampM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 0 }), tops = []; for (const [x, z] of [[-HX - 1.4, -HZ - 1.6], [0, -HZ - 1.6], [HX + 1.4, -HZ - 1.6], [HX + 1.4, HZ + 1.6], [-HX - 1.4, HZ + 1.6]]) { const t = Math.atan2(x, z); pole(0.13, 9, steel, x, 4.5, z); game.physics.addCircle(P.x + x, P.z + z, 0.2, Y - 1, Y + 9, 'rodeo'); box(1.7, 0.5, 0.3, dark, x, 8.9, z, t); for (const d of [-0.55, 0, 0.55]) { const l = box(0.42, 0.34, 0.05, lampM, x + Math.cos(t) * d - Math.sin(t) * 0.17, 8.9, z - Math.sin(t) * d - Math.cos(t) * 0.17, t, false); (game.streetLamps ||= []).push(l); } tops.push([x, 8.2, z]); }
  { const cols = [0x1f8a94, 0xf4f0e4, 0xf0b020, 0xc8401e].map((c) => new THREE.Color(c)), p = [], c = [], line = [], n = tops.length;
    tops.forEach((a, i) => { const b = tops[(i + 1) % n], k = 26; let prev = null; for (let j = 0; j <= k; j++) { const t = j / k, q = [a[0] + (b[0] - a[0]) * t, a[1] - Math.sin(t * Math.PI) * (i === 3 ? 0.6 : 2), a[2] + (b[2] - a[2]) * t]; if (prev) { const C = cols[j % 4], e = 0.16; p.push(prev[0] + (q[0] - prev[0]) * e, prev[1] + (q[1] - prev[1]) * e, prev[2] + (q[2] - prev[2]) * e, (prev[0] + q[0]) / 2, (prev[1] + q[1]) / 2 - 0.62, (prev[2] + q[2]) / 2, q[0] - (q[0] - prev[0]) * e, q[1] - (q[1] - prev[1]) * e, q[2] - (q[2] - prev[2]) * e); for (let u = 0; u < 3; u++) c.push(C.r, C.g, C.b); line.push(...prev, ...q); } prev = q; } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); add(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), 0, 0, 0, 0, false);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3)); root.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2a2a2a }))); }
  game.lightAnchors.push({ name: 'rodeo', pts: [V(0, 7, -28), V(-12, 7, 0), V(12, 7, 0), V(0, 7, 9), V(0, 7, -9), V(0, 5, 24)], color: 0xfff0d0, intensity: 60, dist: 34 });

  // ---- the big sign over the way in from the highway
  { const z = -35; for (const x of [-7, 7]) { pole(0.2, 7, wood, x, 3.5, z); game.physics.addCircle(P.x + x, P.z + z, 0.25, Y - 1, Y + 7, 'rodeo'); }
    const m = sign(1024, 256, (x, w, h) => { x.fillStyle = '#5a2a16'; x.fillRect(0, 0, w, h); x.strokeStyle = '#f0c060'; x.lineWidth = 12; x.strokeRect(14, 14, w - 28, h - 28); x.textAlign = 'center'; x.fillStyle = '#f0c060'; x.font = '800 118px Rockwell, "Roboto Slab", Impact, serif'; x.fillText('ROWDY RODEO', w / 2, 138, w - 90); x.fillStyle = '#fff'; x.font = '800 56px "Barlow Condensed", Impact, sans-serif'; x.fillText('BULL RIDING · HANG ON FOR 8 SECONDS', w / 2, 206, w - 90); });
    box(14.3, 3.7, 0.12, wood, 0, 5.6, z); add(new THREE.PlaneGeometry(14, 3.5), m, 0, 5.6, z - 0.08, Math.PI); add(new THREE.PlaneGeometry(14, 3.5), m, 0, 5.6, z + 0.08, 0); }

  // ---- sign-up booth, hay bales and barrels
  const bz = -29, bx = 10; box(3.4, 1.05, 0.7, plank, bx, 0.53, bz); box(3.6, 0.07, 0.95, wood, bx, 1.08, bz); for (const x of [-1.75, 1.75]) for (const z of [0.3, 2.3]) pole(0.06, 2.9, steel, bx + x, 1.45, bz + z); { const r = box(4.2, 0.1, 3.4, teal, bx, 2.95, bz + 1.2); r.rotation.x = -0.08; } wall(bx, bz, 1.75, 0.45, 1.1);
  add(new THREE.PlaneGeometry(3.4, 0.7), sign(512, 106, (x, w, h) => { x.fillStyle = '#f0c060'; x.fillRect(0, 0, w, h); x.fillStyle = '#5a2a16'; x.font = '800 72px "Barlow Condensed", Impact, sans-serif'; x.textAlign = 'center'; x.fillText('RIDE A BULL HERE', w / 2, 78, w - 30); }), bx, 2.55, bz - 0.55, Math.PI);
  for (const [x, z, y, a] of [[-9, -29, 0, 0.2], [-7.8, -29.2, 0, 0.1], [-8.4, -29.1, 0.5, 0.15], [5.6, -28.4, 0, 1.4], [15.6, -28, 0, 0.3], [-14, -20, 0, 0.6], [9, 22, 0, 0.2], [10.2, 22.3, 0, 0.1], [9.6, 22.1, 0.5, 0.2], [-10, 22, 0, 0.8]]) { box(1.1, 0.48, 0.55, hay, x, 0.25 + y, z, a); if (!y) wall(x, z, 0.5, 0.4, 0.5); }

  // ---- things that move, kept out of the merged scenery: the chute gates and the scoreboard
  const gates = CHUTES.map((x) => { const g = new THREE.Group(); g.position.copy(V(x - 1.22, 0, HZ + 0.5)); const parts = []; for (const y of [0.4, 0.85, 1.3, 1.75]) parts.push(new THREE.BoxGeometry(2.4, 0.13, 0.08).translate(1.2, y, 0)); for (const q of [0.06, 1.2, 2.34]) parts.push(new THREE.BoxGeometry(0.09, 1.75, 0.09).translate(q, 1, 0)); for (const q of parts) { const m = new THREE.Mesh(q, red); m.castShadow = true; g.add(m); } game.scene.add(g); return g; });
  const c = document.createElement('canvas'); c.width = 768; c.height = 256; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const board = new THREE.Mesh(new THREE.PlaneGeometry(9, 3), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); board.position.copy(V(0, 5.5, HZ + 4.5)); board.rotation.y = Math.PI; game.scene.add(board);
  const write = (a, b, col = '#ffb020') => { const x = c.getContext('2d'); x.fillStyle = '#0c0a08'; x.fillRect(0, 0, 768, 256); x.textAlign = 'center'; x.fillStyle = '#f4f0e4'; x.font = '800 62px "Barlow Condensed", Impact, sans-serif'; x.fillText(a, 384, 74, 730); x.fillStyle = col; x.font = '800 150px "Barlow Condensed", Impact, sans-serif'; x.fillText(b, 384, 218, 730); tex.needsUpdate = true; };
  write('ROWDY RODEO', '8 SECONDS');
  return { P, Y, root, seats: seats.map((s) => ({ ...s, x: P.x + s.x, y: Y + s.y, z: P.z + s.z })), chutes: CHUTES.map((x) => V(x, 0.05, HZ + 2.35)), gates, board, write, booth: V(bx, 0, bz + 1.1), boothYaw: Math.PI, spot: V(bx - 0.5, 0, bz - 3.2), look: V(bx, 0, bz), centre: V(0, 0, 0), clown: V(-15, 0.05, -8) };
}
