// Small shared pieces for everything with wheels: cached colours, boxes, tubes, glass, tyres and rims.
import * as THREE from 'three';

const matCache = new Map();
export const mat = (c, r = 0.6, m = 0) => { const k = c + '_' + r + '_' + m; if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })); return matCache.get(k); };
export const glassM = new THREE.MeshStandardMaterial({ color: 0x1c262c, roughness: 0.04, metalness: 0.35, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
export const tailM = new THREE.MeshStandardMaterial({ color: 0x6a0606, roughness: 0.15, emissive: 0xff1010, emissiveIntensity: 0.45 });
export const chrome = mat(0xdfe3e8, 0.14, 1), amber = mat(0xe08a18, 0.2), black = mat(0x0c0c0e, 0.5, 0.2), rubber = mat(0x17171a, 0.88), gap = mat(0x040405, 0.95);
export function box(parent, w, h, d, m, x, y, z, cast = true) { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = cast; me.receiveShadow = true; parent.add(me); return me; }
export function cyl(parent, r1, r2, h, m, x, y, z, seg = 12) { const me = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); me.position.set(x, y, z); me.castShadow = true; parent.add(me); return me; }

// a round tube / a square bar running between two points (frames, forks, pipes, A-arms, racks)
export function tube(parent, r, m, x0, y0, z0, x1, y1, z1, seg = 8, cast = true) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dx, dy, dz) || 0.001;
  const geo = new THREE.CylinderGeometry(r, r, len, seg); geo.rotateX(Math.PI / 2);
  const me = new THREE.Mesh(geo, m); me.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  me.rotation.order = 'YXZ'; me.rotation.y = Math.atan2(dx, dz); me.rotation.x = -Math.atan2(dy, Math.hypot(dx, dz));
  me.castShadow = cast; parent.add(me); return me;
}
export function bar(parent, w, h, m, x0, y0, z0, x1, y1, z1, cast = true) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dx, dy, dz) || 0.001;
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), m); me.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  me.rotation.order = 'YXZ'; me.rotation.y = Math.atan2(dx, dz); me.rotation.x = -Math.atan2(dy, Math.hypot(dx, dz));
  me.castShadow = cast; parent.add(me); return me;
}
// a bent pipe through several points
export function pipe(parent, r, m, pts, seg = 8) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), me = new THREE.Mesh(new THREE.TubeGeometry(c, pts.length * 4, r, seg), m); me.castShadow = true; parent.add(me); return me; }

// tread drawn on a canvas, used as colour + bump on the tyre face: chunky blocks for off-road, straight ribs for the road
const treads = {};
function treadMat(road) {
  if (treads[road]) return treads[road];
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#0c0c0c'; x.fillRect(0, 0, 512, 64);
  if (road) for (let i = 0; i < 64; i++) { x.fillStyle = '#242426'; x.fillRect(i * 8, 2, 7, 13); x.fillRect(i * 8 + 3, 18, 7, 12); x.fillRect(i * 8 + 1, 34, 7, 12); x.fillRect(i * 8, 49, 7, 13); }
  else for (let i = 0; i < 32; i++) { const u = i * 16; x.fillStyle = '#2c2c2c'; x.fillRect(u + 1, 3, 11, 27); x.fillRect(u + 7, 34, 11, 27); x.fillStyle = '#3a3a3a'; x.fillRect(u + 2, 4, 9, 3); x.fillRect(u + 8, 35, 9, 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (treads[road] = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 3, roughness: 0.95 }));
}
const lathe = (pts, seg = 28) => { const g = new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)).reverse(), seg); g.rotateZ(-Math.PI / 2); return g; }; // [radius, distance out along the axle]
// one spoke from radius a to b: w0/w1 = width at hub/rim, x0/x1 = how far out it sits, t = thickness
function spoke(a, b, w0, w1, x0, x1, t) { const g = new THREE.BoxGeometry(t, b - a, 1, 1, 2, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = (p.getY(i) + (b - a) / 2) / (b - a), f = p.getX(i) > 0 ? 0.72 : 1; p.setXYZ(i, p.getX(i) + x0 + (x1 - x0) * k * k, a + (b - a) * k, p.getZ(i) * (w0 + (w1 - w0) * k) * f); } g.computeVertexNormals(); return g; }
const RIMS = { // n spokes, widths, colour [hex, rough, metal], how deep the dish is, size of the rim, lip colour
  alloy: { n: 6, w: [0.3, 0.42], c: [0xc4c8cc, 0.28, 0.85], dish: 0.12, size: 0.64, tread: 0 }, black: { n: 6, w: [0.34, 0.5], c: [0x1b1b1e, 0.4, 0.5], dish: 0.1, size: 0.62, lip: [0xb8bcc0, 0.25, 0.95], tread: 0 },
  five: { n: 5, w: [0.3, 0.42], c: [0x232326, 0.35, 0.6], dish: 0.08, size: 0.76, split: true, tread: 1 }, magnum: { n: 5, w: [0.42, 0.34], c: [0xa8acb0, 0.3, 0.9], dish: 0.22, size: 0.64, lip: [0xdfe3e8, 0.14, 1], cap: true, tread: 1 },
  rally: { n: 5, w: [0.62, 0.8], c: [0xa4a8ae, 0.35, 0.75], dish: 0.2, size: 0.62, lip: [0xdfe3e8, 0.14, 1], cap: true, tread: 1 }, gold: { n: 10, w: [0.2, 0.2], c: [0xd0a23a, 0.3, 0.85], dish: 0.16, size: 0.66, cap: true, tread: 1 },
  donk: { n: 12, w: [0.12, 0.15], c: [0xe8bc4a, 0.2, 0.95], dish: 0.02, size: 0.8, cap: true, tread: 1 }, white: { n: 6, w: [0.26, 0.34], c: [0xf2f2ee, 0.4, 0.1], dish: 0.4, size: 0.72, tread: 1 }, steel: { disc: 1, c: [0xb4b8bc, 0.35, 0.65], dish: 0.2, size: 0.6, cap: true, tread: 0 },
  hub: { disc: 2, c: [0xdfe3e8, 0.14, 1], dish: 0.05, size: 0.62, tread: 1 }, semi: { disc: 1, c: [0xdfe3e8, 0.16, 1], dish: 0.3, size: 0.6, cap: true, tread: 0 }, bead: { n: 8, w: [0.24, 0.3], c: [0x2a2a2e, 0.45, 0.5], dish: 0.3, size: 0.58, lip: [0xb8bcc0, 0.3, 0.9], bolts: true, tread: 0 },
};
// styles: see RIMS, plus 'spoke' (laced motorcycle wheel). wall: colour of a painted sidewall ring (whitewalls)
export function wheel(parent, r, w, x, y, z, style = 'alloy', { wall = 0, tread, hubC, letters = 0 } = {}) {
  const steerG = new THREE.Group(); steerG.position.set(x, y, z); parent.add(steerG);
  const spin = new THREE.Group(); steerG.add(spin);
  const add = (geo, m, px = 0, py = 0, pz = 0, rx = 0, rz = 0, cast = false) => { const me = new THREE.Mesh(geo, m); me.position.set(px, py, pz); me.rotation.set(rx, 0, rz); me.castShadow = cast; spin.add(me); return me; };
  if (style === 'spoke') { // motorcycle wheel: aluminium rim ring, 18 thin laced spokes, hub, brake disc, see-through between the spokes
    add(new THREE.CylinderGeometry(r, r, w, 28, 1, true), treadMat(tread ?? 0), 0, 0, 0, 0, Math.PI / 2, true);
    const rimR = r * 0.72, wood = hubC !== undefined, rimM = wood ? mat(hubC, 0.7) : mat(0xc4c8cc, 0.3, 0.9), spokeM = wood ? rimM : mat(0xb4b8bc, 0.35, 0.9), n = wood ? 12 : 18, t = wood ? 0.022 : 0.006;
    for (const f of [-1, 1]) { add(lathe(f > 0 ? [[rimR, w * 0.34], [rimR + 0.012, w * 0.46], [r * 0.9, w * 0.52], [r, w * 0.44]] : [[r, -w * 0.44], [r * 0.9, -w * 0.52], [rimR + 0.012, -w * 0.46], [rimR, -w * 0.34]]), wall ? mat(wall, 0.7) : rubber); add(new THREE.TorusGeometry(rimR, 0.013, 6, 28), rimM, f * w * 0.34).rotation.y = Math.PI / 2; }
    add(new THREE.CylinderGeometry(0.045, 0.045, w + 0.07, 12), wood ? chrome : rimM, 0, 0, 0, 0, Math.PI / 2);
    const len = rimR - 0.05;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, sd = wood ? 0 : i % 2 ? 1 : -1; add(new THREE.BoxGeometry(t, len, t), spokeM, sd * 0.025, Math.cos(a) * (rimR + 0.05) / 2, Math.sin(a) * (rimR + 0.05) / 2, a); }
    if (!wood) add(new THREE.CylinderGeometry(r * 0.38, r * 0.38, 0.006, 20), mat(0x9a9ea2, 0.3, 0.9), w * 0.5 + 0.02, 0, 0, 0, Math.PI / 2);
    return { steerG, spin, r, front: z > 0 };
  }
  const S = RIMS[style] || RIMS.alloy, h = w / 2, rr = r * S.size, side = r - rr, road = tread ?? S.tread;
  add(new THREE.CylinderGeometry(r, r, w * 0.8, 32, 1, true), treadMat(road), 0, 0, 0, 0, Math.PI / 2, true); // tread face
  const wallP = [[rr * 0.985, h * 0.8], [rr + side * 0.12, h * 0.95], [rr + side * 0.45, h * 1.02], [r - side * 0.22, h], [r - 0.012, h * 0.88], [r, h * 0.8]];
  add(lathe(wallP), rubber); add(lathe(wallP.map(([a, b]) => [a, -b]).reverse()), rubber); // rounded sidewalls
  const f = x < 0 ? -1 : 1, one = new THREE.Group(); spin.add(one); if (f < 0) one.rotation.y = Math.PI; // the pretty side faces out
  const put = (geo, m, px = 0, py = 0, pz = 0, rx = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(px, py, pz); me.rotation.x = rx; one.add(me); return me; };
  const rimM = mat(...S.c), lip = S.lip ? mat(...S.lip) : rimM, d = h - Math.max(0.02, w * S.dish), dark = mat(0x0b0b0c, 0.75);
  if (wall) put(lathe([[rr + side * 0.18, h * 0.985], [rr + side * 0.45, h * 1.045], [rr + side * 0.62, h * 1.03]]), mat(wall, 0.6));
  if (letters) for (const o of [0, Math.PI]) for (let i = 0; i < 9; i++) if (i !== 4) { const q = new THREE.RingGeometry(rr + side * 0.36, rr + side * 0.68, 2, 1, o + i * 0.14, 0.095); q.rotateY(Math.PI / 2); put(q, mat(0xf0f0ec, 0.7), h * 1.028); } // raised white letters
  put(lathe([[rr * 0.84, d - 0.03], [rr * 0.9, h * 0.7], [rr * 0.955, h * 0.86], [rr * 0.99, h * 0.93], [rr * 1.02, h * 0.9], [rr * 1.02, h * 0.78]]), lip); // rolled lip and barrel
  put(new THREE.CylinderGeometry(rr * 0.95, rr * 0.95, 0.012, 24).rotateZ(Math.PI / 2), dark, Math.max(-h * 0.5, d - 0.16)); put(new THREE.CylinderGeometry(rr * 0.95, rr * 0.95, 0.012, 20).rotateZ(Math.PI / 2), dark, -h * 0.8); // dark inside, closed back
  if (S.disc) {
    put(lathe(S.disc === 2 ? [[rr * 0.9, d - 0.02], [rr * 0.7, d + 0.012], [rr * 0.5, d - 0.004], [rr * 0.42, d + 0.02], [rr * 0.2, d + 0.045], [0.001, d + 0.05]].reverse() : [[0.001, d + 0.03], [rr * 0.3, d + 0.03], [rr * 0.42, d - 0.005], [rr * 0.66, d + 0.02], [rr * 0.88, d - 0.025]]), rimM);
    if (S.disc === 1) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; put(new THREE.CylinderGeometry(rr * 0.085, rr * 0.085, 0.012, 8).rotateZ(Math.PI / 2), dark, d + 0.014, Math.cos(a) * rr * 0.69, Math.sin(a) * rr * 0.69); }
  } else {
    put(new THREE.CylinderGeometry(rr * 0.7, rr * 0.7, 0.012, 22).rotateZ(Math.PI / 2), mat(0x70747a, 0.4, 0.8), d - 0.07); // brake disc
    for (let i = 0; i < S.n; i++) { const a = i / S.n * Math.PI * 2, wd = rr; if (S.split) for (const q of [-0.13, 0.13]) put(spoke(rr * 0.16, rr * 0.92, wd * 0.16, wd * 0.14, d, d + h * 0.1, 0.028), rimM, 0, 0, 0, a + q); else put(spoke(rr * 0.14, rr * 0.92, wd * S.w[0], wd * S.w[1], d, d + (S.dish > 0.15 ? 0 : h * 0.08), 0.03), rimM, 0, 0, 0, a); }
  }
  put(new THREE.CylinderGeometry(rr * 0.15, rr * 0.24, 0.05, 14).rotateZ(-Math.PI / 2), S.cap ? chrome : rimM, d + 0.03); // hub
  if (S.bolts) for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; put(new THREE.BoxGeometry(0.016, 0.02, 0.02), chrome, h * 0.94, Math.cos(a) * rr * 0.97, Math.sin(a) * rr * 0.97); }
  return { steerG, spin, r, front: z > 0 };
}
