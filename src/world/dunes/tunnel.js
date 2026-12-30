// A highway tunnel: a lit concrete tube that follows the ground, a portal facade at the mouth and a dark end wall.
// Used on both sides of the Hollow Dunes crossing. Cheap: ~15 boxes per 4 m segment pair, no per-frame work.
import * as THREE from 'three';
import { Builder, Mats, boxGeo } from '../buildings.js';

// o: { name, mouth:{x,z}, end:{x,z}, hAt(x,z), sign, sub, colliders[] (out) }
export function buildTunnel(game, parent, o) {
  const b = new Builder(game, parent); const cols = o.colliders || [];
  const oc = b.collider.bind(b); b.collider = (...a) => { const c = oc(...a); cols.push(c); return c; };
  const dx = o.end.x - o.mouth.x, dz = o.end.z - o.mouth.z, L = Math.hypot(dx, dz), th = Math.atan2(-dz, dx);
  b.begin(o.mouth.x, 0, o.mouth.z, th, o.name);
  const seg = 4, n = Math.ceil(L / seg), conc = Mats.concrete(0x85837e), dark = Mats.concrete(0x4a4946), lamp = Mats.emissive(0xffe2a8, 1.6), roadMat = Mats.asphalt();
  const ys = []; for (let i = 0; i <= n; i++) { const [x, z] = b.world(Math.min(L, i * seg), 0); ys.push(o.hAt(x, z)); }
  const HW = 6.4, HT = 6.2; // half width and clear height
  for (let i = 0; i < n; i++) {
    const lx = i * seg + seg / 2, y = (ys[i] + ys[i + 1]) / 2, pitch = Math.atan2(ys[i + 1] - ys[i], seg);
    const len = seg * 1.06 / Math.cos(pitch);
    for (const s of [-1, 1]) { // side walls
      b.mesh(new THREE.BoxGeometry(len, HT + 1.4, 0.7), conc, lx, y + HT / 2 + 0.1, s * (HW + 0.35), { rz: pitch });
      b.collider(lx, y + HT / 2, s * (HW + 0.35), seg + 0.2, HT + 4, 0.7);
    }
    b.mesh(new THREE.BoxGeometry(len, 0.9, HW * 2 + 1.6), dark, lx, y + HT + 0.5, 0, { rz: pitch }); // roof slab
    b.mesh(new THREE.BoxGeometry(len, 0.4, HW * 2 + 1.6), conc, lx, y + HT + 1.15, 0, { rz: pitch, cast: false }); // cap
    const roll = Math.atan2(o.hAt(...b.world(lx, -HW)) - o.hAt(...b.world(lx, HW)), HW * 2); // the road, tipped with the ground under it
    b.mesh(boxGeo(len, 0.1, HW * 2 + 0.2, 4), roadMat, lx, y + 0.06, 0, { rx: roll, rz: pitch, cast: false });
    if (i % 2 === 0) b.mesh(new THREE.BoxGeometry(2.4, 0.1, 0.16), Mats.plain(0xd8b030, 0.8), lx, y + 0.07, 0, { rz: pitch, cast: false });
    if (i % 2 === 0) { for (const s of [-1, 1]) b.mesh(new THREE.BoxGeometry(2.2, 0.12, 0.5), lamp, lx, y + HT - 0.15, s * 2.6, { rz: pitch, cast: false }); }
    if (i % 3 === 1) for (const s of [-1, 1]) b.mesh(new THREE.BoxGeometry(0.5, 0.3, 0.12), Mats.emissive(0xff9a1a, 1.4), lx, y + 1.1, s * (HW - 0.05), { rz: pitch, cast: false }); // amber wall reflectors
  }
  // anchors for real light inside (three along the tube)
  for (const f of [0.18, 0.5, 0.82]) { const lx = L * f, i = Math.min(n, Math.round(lx / seg)); game.lightAnchors.push({ name: o.name, pts: [b.worldV(lx, ys[i] + HT - 0.6, 0)], color: 0xffe2a8, intensity: 16, dist: 26, tunnel: true }); }
  // dark end wall, so the tube reads as continuing
  const ye = ys[n]; b.mesh(new THREE.BoxGeometry(0.6, HT + 2, HW * 2 + 1.4), Mats.plain(0x050505, 1), L + 0.3, ye + HT / 2, 0, { cast: false });
  b.collider(L + 0.5, ye + HT / 2, 0, 0.8, HT + 4, HW * 2 + 2);
  // portal facade at the mouth: two piers and a lintel, a sign facing oncoming traffic
  const y0 = ys[0];
  for (const s of [-1, 1]) { b.box(2.6, HT + 5, 4.6, conc, 0.4, y0 + (HT + 5) / 2 - 0.5, s * (HW + 2.6), {}); }
  b.box(2.6, 4.6, HW * 2 + 10.4, conc, 0.4, y0 + HT + 2.4, 0, { collide: false });
  b.box(2.2, 0.5, HW * 2 + 10.9, Mats.plain(0xe8c030, 0.7), -0.9, y0 + HT + 4.9, 0, { collide: false });
  const sg = o.sign || o.name.toUpperCase();
  b.sign(sg, 11.2, 2.2, -1.0, y0 + HT + 2.4, 0, { w: 1024, h: 200, bg: '#0f3d2e', fg: '#ffffff', border: '#ffffff', sub: o.sub || '', subColor: '#cfe8dc', glow: false }, -Math.PI / 2);
  // hazard chevrons on the piers
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) b.box(0.15, 0.7, 2.6, Mats.plain(k % 2 ? 0x111111 : 0xe8c030, 0.6), -0.95, y0 + 1 + k * 0.9, s * (HW + 2.6), { collide: false, cast: false });
  if (o.mound) { // a hill the tube is cut into, so the portal reads as a tunnel through a ridge even on flat ground
    const ym = (ys[0] + ys[n]) / 2; const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), Mats.plain(0x6f6d5c, 1)); dome.scale.set(L / 2 + 12, 17, 20); dome.position.set(L / 2 + 2, ym - 1.5, 0); dome.receiveShadow = true; dome.castShadow = true; b.group.add(dome);
    for (const s of [-1, 1]) b.collider(L / 2 + 2, ym + 7, s * (HW + 6.4), L + 6, 22, 10);
  }
  b.noGrass(-4, -HW - 6, L + 2, HW + 6);
  return { b, L, th, world: (lx, lz) => b.world(lx, lz), cols };
}
