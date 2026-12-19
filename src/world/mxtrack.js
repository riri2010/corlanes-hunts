// Dirt Ridge MX Track: a motocross loop east of town with a tabletop, a double, a step-up, whoops, berms and a start gate.
// The jumps are real: each one is a smooth mesh plus a run of thin physics "floor" steps tagged 'ramp', and the vehicle
// code launches off them (see Vehicle.drive) so bikes, ATVs and cars actually catch air.
import * as THREE from 'three';

const DIRT = 0x8a5a34;

export function buildMxTrack(game, parent) {
  const T = game.terrain, P = T.pads.find((p) => p.name === 'Dirt Ridge MX Track'); if (!P) return;
  const root = new THREE.Group(); root.position.set(P.x, 0, P.z); parent.add(root);
  const Y = P.h; // the pad is levelled to this height
  const dirt = new THREE.MeshStandardMaterial({ color: DIRT, roughness: 1 });
  const dirtD = new THREE.MeshStandardMaterial({ color: 0x6c4527, roughness: 1 });
  const dirtL = new THREE.MeshStandardMaterial({ color: 0xa8774a, roughness: 1 });
  const plain = (c, r = 0.7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const orange = plain(0xff6a1a), white = plain(0xf2f2f2), black = plain(0x1a1a1a), hay = plain(0xd8b24a, 1);
  const add = (geo, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz; if (o.rx) m.rotation.x = o.rx; m.castShadow = o.cast !== false; m.receiveShadow = true; (o.parent || root).add(m); return m; };

  // ---- the track line: closed spline in the pad's local frame (x east, z south)
  const pts = [[-52, -22], [-38, -38], [-15, -38], [15, -38], [40, -38], [56, -25], [58, -5], [58, 15], [48, 32], [30, 38], [5, 38], [-20, 38], [-42, 36], [-55, 22], [-55, 0]];
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
  const N = Math.round(curve.getLength() / 1.5), W = 6.4, samples = [];
  for (let i = 0; i < N; i++) { const t = i / N, p = curve.getPointAt(t), tg = curve.getTangentAt(t); samples.push({ x: p.x, z: p.z, tx: tg.x, tz: tg.z }); }

  // dirt ribbon with a darker groove down the middle and lighter edges
  { const pos = [], col = [], idx = []; const cs = [new THREE.Color(0x9a6a40), new THREE.Color(0x70482a), new THREE.Color(0x9a6a40)];
    samples.forEach((s, i) => { const nx = -s.tz, nz = s.tx; for (let k = 0; k < 3; k++) { const o = (k - 1) * W / 2; pos.push(s.x + nx * o, Y + 0.05, s.z + nz * o); const c = cs[k]; col.push(c.r, c.g, c.b); } });
    for (let i = 0; i < N; i++) { const a = i * 3, b = ((i + 1) % N) * 3; for (let k = 0; k < 2; k++) idx.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })); m.receiveShadow = true; root.add(m); }

  // ---- earthworks: a profile h(u) laid along a straight heading. Mesh is smooth, physics is a run of thin steps.
  // (lx, lz) local start, yaw = heading (vehicle convention: forward = (sin yaw, cos yaw)), len, width, fn(u) -> height
  game.mx = { x: P.x, z: P.z, start: new THREE.Vector3(P.x - 55, Y, P.z + 20), startYaw: Math.PI };
  const STEP = 0.4;
  function earth(lx, lz, yaw, len, width, fn, mat = dirtL) {
    const g = new THREE.Group(); g.position.set(lx, Y, lz); g.rotation.y = yaw; root.add(g);
    const n = Math.ceil(len / 0.5), pos = [], idx = [], hw = width / 2;
    for (let i = 0; i <= n; i++) { const u = i / n * len, h = fn(u); pos.push(-hw, h, u, hw, h, u, -hw, 0, u, hw, 0, u); }
    for (let i = 0; i < n; i++) { const a = i * 4, b = a + 4; idx.push(a, b, a + 1, a + 1, b, b + 1); idx.push(a, a + 2, b, b, a + 2, b + 2); idx.push(a + 1, b + 1, a + 3, a + 3, b + 1, b + 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color(mat.color), roughness: 1, side: THREE.DoubleSide })); m.castShadow = true; m.receiveShadow = true; g.add(m);
    // physics steps in world space
    const wx = P.x + lx, wz = P.z + lz, dx = Math.sin(yaw), dz = Math.cos(yaw), floors = [];
    for (let u = 0; u < len; u += STEP) {
      const h0 = fn(u), h1 = fn(Math.min(len, u + STEP)), top = Y + Math.max(h0, h1), uc = u + STEP / 2;
      if (top - Y < 0.03) continue;
      const f = game.physics.addFloor({ x: wx + dx * uc, z: wz + dz * uc, hx: hw, hz: STEP / 2 + 0.03, rot: yaw, top, tag: 'ramp' });
      f.slope = (h1 - h0) / STEP; f.dx = dx; f.dz = dz; floors.push(f);
    }
    return g;
  }
  const SIDE = Math.PI / 2; // heading +x

  // bottom straight (heading +x): tabletop, then a double
  const bz = -38;
  earth(-30, bz, SIDE, 24, 7.2, (u) => (u < 8 ? u / 8 * 1.7 : u < 15 ? 1.7 : Math.max(0, (24 - u) / 9 * 1.7)));
  earth(8, bz, SIDE, 6, 7.2, (u) => (u < 5 ? u / 5 * 1.5 : 1.5 * (6 - u)));
  earth(21, bz, SIDE, 12, 7.2, (u) => (u < 4 ? u / 4 * 1.1 : u < 6 ? 1.1 : Math.max(0, (12 - u) / 6 * 1.1)));
  // right straight (heading +z): whoops
  earth(58, -15, 0, 27, 6.8, (u) => (u > 1 && u < 25 ? 0.5 * Math.max(0, Math.sin((u - 1) / 3 * Math.PI)) : 0), dirtD);
  // top straight (heading -x): step-up then a second tabletop
  const tz = 38;
  earth(27, tz, -SIDE, 18, 7.2, (u) => (u < 4 ? u / 4 * 1.2 : u < 10 ? 1.2 : Math.max(0, (18 - u) / 8 * 1.2)));
  earth(-4, tz, -SIDE, 22, 7.2, (u) => (u < 7 ? u / 7 * 1.6 : u < 14 ? 1.6 : Math.max(0, (22 - u) / 8 * 1.6)));

  // left straight (heading -z): a kicker before the start gate side, and a roller pair on the bottom-left exit
  earth(-55, -1, Math.PI, 16, 7.2, (u) => (u < 9 ? u / 9 * 1.5 : Math.max(0, (16 - u) / 4 * 1.5)), dirtD);
  earth(36, bz, SIDE, 9, 7.2, (u) => 0.7 * Math.max(0, Math.sin(u / 9 * Math.PI)), dirtD);
  // right straight exit (heading +z): a small kicker after the whoops
  earth(58, 12, 0, 12, 6.8, (u) => (u < 6 ? u / 6 * 1.3 : Math.max(0, (12 - u) / 3 * 1.3)), dirtD);
  // BIG AIR: a wide mega-jump in the infield for cars (heading +x): 3 m launch ramp, 16 m gap, long landing slope
  earth(-34, 0, SIDE, 14, 10, (u) => u / 14 * 3.0 + (u > 13 ? 0 : 0), new THREE.MeshStandardMaterial({ color: 0xb8854f }));
  earth(-9, 0, SIDE, 18, 10, (u) => (u < 5 ? u / 5 * 2.4 : Math.max(0, 2.4 * (1 - (u - 5) / 13))), new THREE.MeshStandardMaterial({ color: 0xb8854f }));
  { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#c8302a'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#fff'; x.font = '800 80px Impact, sans-serif'; x.textAlign = 'center'; x.fillText('BIG AIR', 256, 98);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; for (const [sx, sz] of [[-35, -7], [-35, 7]]) add(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6), plain(0x333333), sx, Y + 1.6, sz, { cast: false });
    add(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), -35, Y + 3.1, -7, { cast: false, ry: Math.PI / 2 }); }

  // ---- car park: a big gravel lot south of the track with painted bays
  { const gx = 25, gz = 66, w = 70, d = 22;
    add(new THREE.BoxGeometry(w, 0.1, d), new THREE.MeshStandardMaterial({ color: 0x8c8478, roughness: 1 }), gx, Y + 0.03, gz, { cast: false });
    for (let r = 0; r < 2; r++) for (let i = 0; i <= 12; i++) add(new THREE.BoxGeometry(0.12, 0.02, 5.2), white, gx - 33 + i * 5.5, Y + 0.09, gz + (r ? 4.4 : -4.4), { cast: false });
    add(new THREE.BoxGeometry(w - 2, 0.02, 0.12), white, gx, Y + 0.09, gz - 7, { cast: false });
    for (const lx of [-5, 25, 55]) { add(new THREE.CylinderGeometry(0.1, 0.12, 6, 8), plain(0x444444, 0.5, 0.5), lx, Y + 3, gz + 10, { cast: false }); add(new THREE.BoxGeometry(1.2, 0.15, 0.5), new THREE.MeshBasicMaterial({ color: 0xfff2c0 }), lx, Y + 6.05, gz + 10, { cast: false }); }
    const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#15181b'; x.fillRect(0, 0, 512, 160); x.fillStyle = '#ff8a2a'; x.font = '800 78px Impact, sans-serif'; x.textAlign = 'center'; x.fillText('CAR PARK', 256, 92); x.fillStyle = '#fff'; x.font = '700 34px sans-serif'; x.fillText('PITS · TRAILERS · TRUCKS', 256, 140);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; add(new THREE.PlaneGeometry(4.4, 1.4), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), gx, Y + 4.5, gz + 10, { cast: false });
    add(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 6), plain(0x444444, 0.5, 0.5), gx, Y + 2.1, gz + 10, { cast: false }); }
  game.mx.parking = new THREE.Vector3(P.x + 25, Y, P.z + 66);
  // pit row beside the start gate: display bikes under a canopy
  { const px = -45, pz = 63; for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(0.07, 0.07, 3, 6), plain(0x444444, 0.5, 0.5), px + sx * 9, Y + 1.5, pz + sz * 2.4, { cast: false });
    add(new THREE.BoxGeometry(19, 0.12, 6), plain(0xff8a2a, 0.6), px, Y + 3.05, pz, { cast: false });
    (game.extraDisplay ||= []).push(...['bike_mx250', 'bike_mx450', 'bike_enduro', 'bike_factory', 'bike_supermoto', 'bike_freeride', 'bike_trials'].map((kind, i) => ({ kind, pos: new THREE.Vector3(P.x + px - 7.5 + i * 2.5, Y, P.z + pz), yaw: Math.PI / 2 + (i % 2 ? 0.25 : -0.25) }))); }

  // ---- berms: banked dirt walls on the outside of the corners (visual)
  for (let i = 0; i < N; i += 3) {
    const a = samples[i], b = samples[(i + 3) % N], turn = Math.abs(a.tx * b.tz - a.tz * b.tx); if (turn < 0.1) continue;
    const L = Math.hypot(b.x - a.x, b.z - a.z) + 0.6, sgn = Math.sign(a.tx * b.tz - a.tz * b.tx), nx = -a.tz * sgn, nz = a.tx * sgn;
    const m = add(new THREE.BoxGeometry(2.8, 1.5, L), dirtL, (a.x + b.x) / 2 - nx * (W / 2 + 0.6), Y + 0.35, (a.z + b.z) / 2 - nz * (W / 2 + 0.6), { ry: Math.atan2(b.x - a.x, b.z - a.z) });
    m.rotateZ(sgn * 0.5); // lean the wall back so the inside face is a bank
  }
  // markers: orange stakes and hay bales on the outer edge here and there
  for (let i = 0; i < N; i += 8) { const s = samples[i], nx = -s.tz, nz = s.tx, o = W / 2 + 1.6; add(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6), orange, s.x + nx * o, Y + 0.65, s.z + nz * o, { cast: false }); if (i % 16 === 0) add(new THREE.BoxGeometry(1.2, 0.55, 0.6), hay, s.x - nx * o, Y + 0.28, s.z - nz * o, { ry: Math.atan2(s.tx, s.tz) }); }

  // ---- start gate and grid (left straight, heading -z), a flag tower and the signs
  { const gx = -55, gz = 10; const post = new THREE.CylinderGeometry(0.15, 0.15, 4.6, 8);
    add(post, plain(0x2a2a2a, 0.5, 0.5), gx - 5, Y + 2.3, gz); add(post, plain(0x2a2a2a, 0.5, 0.5), gx + 5, Y + 2.3, gz);
    add(new THREE.BoxGeometry(11, 1.1, 0.2), black, gx, Y + 4.6, gz);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 100; const x = c.getContext('2d'); x.fillStyle = '#15181b'; x.fillRect(0, 0, 1024, 100); x.fillStyle = '#ff8a2a'; x.font = '800 70px Impact, sans-serif'; x.textAlign = 'center'; x.fillText('DIRT RIDGE MX TRACK', 512, 76);
    for (let i = 0; i < 32; i++) { x.fillStyle = i % 2 ? '#fff' : '#111'; x.fillRect(i * 32, 0, 32, 12); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    for (const side of [1, -1]) { const s = add(new THREE.PlaneGeometry(10.6, 1.04), new THREE.MeshBasicMaterial({ map: tex }), gx, Y + 4.6, gz + side * 0.12, { cast: false }); if (side < 0) s.rotation.y = Math.PI; }
    // flip-down start gate bar + chalk grid
    add(new THREE.BoxGeometry(W, 0.08, 0.2), white, gx, Y + 0.5, gz - 1.5, { cast: false });
    for (let r = 0; r < 3; r++) add(new THREE.BoxGeometry(W, 0.05, 0.18), white, gx, Y + 0.07, gz + 3 + r * 3.4, { cast: false });
    // flag marshal tower
    add(new THREE.BoxGeometry(2.4, 0.15, 2.4), plain(0x5a4a38, 0.9), gx + 9, Y + 3.4, gz - 3); for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(new THREE.CylinderGeometry(0.07, 0.07, 3.4, 6), plain(0x5a4a38, 0.9), gx + 9 + dx, Y + 1.7, gz - 3 + dz, { cast: false });
    add(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), white, gx + 9.9, Y + 4.7, gz - 3.9, { cast: false }); add(new THREE.PlaneGeometry(1.1, 0.7), new THREE.MeshBasicMaterial({ color: 0x24a02a, side: THREE.DoubleSide }), gx + 10.5, Y + 5.55, gz - 3.9, { cast: false });
  }
  // entrance sign by the road side of the pad (north-west corner)
  { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#15181b'; x.fillRect(0, 0, 512, 256); x.strokeStyle = '#ff8a2a'; x.lineWidth = 10; x.strokeRect(8, 8, 496, 240);
    x.fillStyle = '#ff8a2a'; x.font = '800 80px Impact, sans-serif'; x.textAlign = 'center'; x.fillText('MX TRACK', 256, 110); x.fillStyle = '#fff'; x.font = '700 40px sans-serif'; x.fillText('OPEN RIDE · NO LIMITS', 256, 170); x.fillStyle = '#9fb8d8'; x.font = '30px sans-serif'; x.fillText('Rent a bike at Dirt Ridge Moto', 256, 215);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.CylinderGeometry(0.12, 0.12, 4, 8), plain(0x444444, 0.5, 0.5), -40, Y + 2, 52); const s = add(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), -40, Y + 4, 52, { cast: false }); s.rotation.y = 0; }
  // a few tyre stacks by the pit corner
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) add(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12), black, -30 + i * 0.9, Y + 0.14 + j * 0.28, 50, { cast: false });

}
