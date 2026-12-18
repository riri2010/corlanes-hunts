// Windswept Airfield: runway 06/24, an apron, a hangar, a pilot shack with the key hook, an avgas tank, a ground power cart
// and a windsock that really follows the wind. The airplane itself is entities/plane.js.
import * as THREE from 'three';
import { Builder, Mats } from './buildings.js';
import { AIRSTRIP } from './layout.js';
import { mulberry32 } from '../core/utils.js';

function runwayTexture() { // 20 m x 600 m; top of the canvas is the 06 threshold
  const W = 256, H = 2048, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = mulberry32(606);
  g.fillStyle = '#48494a'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) { g.fillStyle = ['#3f4041', '#535455', '#4c4b48'][(r() * 3) | 0]; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
  g.strokeStyle = 'rgba(30,30,30,.55)'; for (let i = 0; i < 26; i++) { const y = r() * H; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + (r() - 0.5) * 14); g.stroke(); } // tar snakes
  g.fillStyle = '#d8d8d2'; const m = H / 600; // px per metre along
  g.fillRect(5, 0, 4, H); g.fillRect(W - 9, 0, 4, H);
  for (let y = 62; y < 600 - 62; y += 36) g.fillRect(W / 2 - 4, y * m, 8, 22 * m);
  const end = (num, flip) => {
    g.save(); g.translate(W / 2, flip ? 0 : H); if (flip) g.rotate(Math.PI);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.fillRect(s * (26 + i * 24) - 6, -24 * m, 12, 18 * m);
    g.translate(0, -33 * m); g.scale(1, (12 * m) / 60); g.font = '800 84px "Barlow Condensed", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(num, 0, 0); g.restore();
  };
  end('06', true); end('24', false);
  g.fillStyle = 'rgba(20,20,20,.28)'; for (let i = 0; i < 60; i++) { const a = r() < 0.5 ? 40 + r() * 70 : 490 + r() * 70; g.fillRect(W / 2 + (r() < 0.5 ? -38 : 30) + r() * 8, a * m, 3, (6 + r() * 14) * m); } // tire marks
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildAirfield(game, parent) {
  const A = AIRSTRIP, Y = game.terrain.stripH, b = new Builder(game, parent);
  const grp = b.begin(A.x, Y, A.z, A.rot, 'airfield'); // local +z runs down the runway toward heading 060, local -x is south (the apron side)
  const F = game.airfield = { y: Y, rot: A.rot, keyTaken: false };
  // ---- surfaces
  const flat = (w, d, mat, lx, y, lz) => { const m = b.plane(w, d, mat, lx, y, lz); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m; };
  flat(A.width, A.len, new THREE.MeshStandardMaterial({ map: runwayTexture(), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), 0, 0.05, 0);
  const apronMat = Mats.asphalt().clone(); apronMat.map = apronMat.map.clone(); apronMat.map.repeat.set(14, 14); apronMat.map.needsUpdate = true; Object.assign(apronMat, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  flat(48, 84, apronMat, -34, 0.03, -146);
  b.noGrass(-58.5, -188.5, 10.5, -103.5); b.noGrass(-10.6, -301, 10.6, 301);
  { const lineMat = new THREE.MeshStandardMaterial({ color: 0xd9b532, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -9 }); flat(30, 0.18, lineMat, -24, 0.06, -160); flat(0.18, 60, lineMat, -38, 0.06, -146); }
  // ---- runway edge lights (one instanced mesh; they come on with the street lamps)
  { const mat = new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xffe2a0, emissiveIntensity: 0 }), im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 0.35, 6), mat, 42), m4 = new THREE.Matrix4(); let n = 0;
    for (let z = -300; z <= 300; z += 30) for (const x of [-11, 11]) im.setMatrixAt(n++, m4.makeTranslation(x, 0.18, z));
    im.computeBoundingSphere(); grp.add(im); (game.streetLamps ||= []).push({ material: mat }); }
  // ---- hangar, open toward the runway
  { const x0 = -78, x1 = -62, z0 = -178, z1 = -160, tin = Mats.metal(0x6d7f8a), steel = Mats.plain(0x4d5963, 0.5, 0.45);
    b.floor(x0, z0, x1, z1, 0.06, Mats.concrete(), { tile: 4 }); b.noGrass(x0 - 1, z0 - 1, x1 + 3, z1 + 1);
    b.wall(x0, z0, x1, z0, 5, tin); b.wall(x0, z1, x1, z1, 5, tin); b.wall(x0, z0, x0, z1, 5, tin);
    b.roofGable(x0, z0, x1, z1, 5, 2, Mats.metal(0x8a3a24), { alongX: true, gableMat: tin });
    b.box(0.3, 0.5, 18, steel, x1, 4.75, -169, { collide: false });
    b.box(4, 0.9, 1, Mats.wood(0x6a4a2c), x0 + 3, 0.5, z0 + 1, {}); b.box(0.9, 1.7, 2.2, Mats.plain(0x8a1a1a, 0.4, 0.3), x0 + 1, 0.9, -166, {}); // bench, tool chest
    for (const [x, z] of [[-76.5, -162], [-75.7, -161.4], [-76.2, -163]]) b.cyl(0.29, 0.29, 0.88, Mats.plain(0x2a4a6a, 0.5, 0.3), x, 0.5, z, { collide: true });
    b.sign('WINDSWEPT AIRFIELD', 9, 1.3, x1 + 0.2, 5.5, -169, { w: 1024, h: 148, bg: '#1d3a52', fg: '#f4efe1', border: '#e8772e' }, Math.PI / 2); }
  // ---- pilot shack, key hook and notices
  { const sid = Mats.siding(0xe6e0d0); b.box(4, 2.7, 5, sid, -64, 1.35, -126, {}); b.roofGable(-66, -128.5, -62, -123.5, 2.7, 1.1, Mats.shingles(), { alongX: false, gableMat: sid }); b.noGrass(-67, -130, -58, -122);
    b.box(0.08, 2.05, 0.95, Mats.wood(0x5a3a22), -61.97, 1.05, -125, { collide: false }); b.box(0.06, 0.9, 1.1, Mats.plain(0x8fb0bd, 0.1, 0.2), -61.97, 1.65, -127.3, { collide: false });
    b.sign('FLIGHT OFFICE', 2.4, 0.42, -61.9, 2.42, -126, { w: 640, h: 112, bg: '#1d3a52', fg: '#f4efe1' }, Math.PI / 2);
    b.sign('C-GRLY', 1.5, 0.9, -61.9, 1.55, -123.95 - 0.1, { w: 400, h: 240, bg: '#f2ead2', fg: '#222', border: '#8a1a1a', sub: 'Wet rate: free. Excuses: $5.', subColor: '#8a1a1a' }, Math.PI / 2);
    const hook = new THREE.Group(); hook.position.set(-61.85, 1.32, -125.85); grp.add(hook); b.box(0.04, 0.16, 0.2, Mats.wood(0x7a5534), -61.9, 1.4, -125.85, { collide: false });
    const brass = Mats.plain(0xd0b050, 0.3, 0.8), key = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.09, 0.035), brass), tag = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.1, 0.06), Mats.plain(0xe8572e, 0.7)); tag.position.set(0, -0.1, 0); hook.add(key, tag); hook.userData.dynamic = true; F.keyMesh = hook;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.4), Mats.plain(0xffffff)); hit.visible = false; hit.position.copy(hook.position); grp.add(hit); F.keyHit = hit;
    game.interact.add(hit, { prompt: () => F.keyTaken ? 'Key hook: hang the key back up [E]' : 'Key hook: take the key tagged C-GRLY [E]', action: () => game.plane?.takeKey(), range: 3, size: 1 }); }
  // ---- avgas tank
  { const red = Mats.plain(0xb02a20, 0.5, 0.2), steel = Mats.plain(0x6a6e72, 0.5, 0.5); const tk = b.cyl(0.9, 0.9, 3.4, Mats.plain(0xe8e8e2, 0.5, 0.2), -64, 2, -112, { seg: 16, rx: Math.PI / 2 }); b.collider(-64, 1.3, -112, 2, 2.6, 3.6);
    for (const z of [-113.2, -110.8]) b.box(1.5, 1.1, 0.15, steel, -64, 0.55, z, { collide: false }); const pump = b.box(0.5, 1.3, 0.6, red, -62, 0.65, -112, {}); b.noGrass(-66, -114.5, -60, -109.5);
    b.sign('AVGAS 100LL', 2, 0.5, -63.05, 2.2, -112, { w: 512, h: 128, bg: '#2a5aa8', fg: '#fff', border: null }, Math.PI / 2);
    game.interact.add(pump, { prompt: () => game.plane?.fuelPrompt(), action: () => game.plane?.refuel(), range: 3, size: 1.5 }); }
  // ---- ground power cart + a board to get the airplane back
  { const y = Mats.plain(0xe0b020, 0.5, 0.2), k = Mats.plain(0x222222, 0.8); const cart = b.box(0.9, 0.7, 1.3, y, -55.5, 0.6, -152, {}); for (const [x, z] of [[-55.95, -151.5], [-55.05, -151.5], [-55.95, -152.5], [-55.05, -152.5]]) b.cyl(0.18, 0.18, 0.1, k, x, 0.2, z, { rz: Math.PI / 2 });
    game.interact.add(cart, { prompt: () => game.plane?.gpuPrompt(), action: () => game.plane?.gpu(), range: 3, size: 1.5 });
    const post = Mats.wood(0x6a5238); for (const z of [-118.2, -116.4]) b.box(0.1, 1.9, 0.1, post, -60.5, 0.95, z, {}); const bd = b.sign('FERRY & RECOVERY', 2, 1, -60.45, 1.45, -117.3, { w: 512, h: 256, bg: '#f2ead2', fg: '#222', border: '#1d3a52', sub: 'left it somewhere? we fetch it', subColor: '#555' }, Math.PI / 2);
    game.interact.add(bd, { prompt: () => game.plane?.ferryPrompt(), action: () => game.plane?.ferry(), range: 3.5, size: 2 }); }
  // ---- windsock
  { b.cyl(0.05, 0.08, 6, Mats.plain(0xe8e8e2), -24, 3, -86, { collide: true }); const sock = new THREE.Group(); sock.position.set(0, 5.9, 0); sock.position.x = -24; sock.position.z = -86; grp.add(sock);
    const segs = []; let par = sock; for (let i = 0; i < 5; i++) { const g = new THREE.Group(); g.position.z = i ? 0.62 : 0.05; par.add(g); const r0 = 0.38 - i * 0.045; const m = new THREE.Mesh(new THREE.CylinderGeometry(r0 - 0.045, r0, 0.62, 10, 1, true), Mats.plain(i % 2 ? 0xf0f0ea : 0xff6a10, 0.8)); m.material.side = THREE.DoubleSide; m.rotation.x = Math.PI / 2; m.position.z = 0.31; g.add(m); segs.push(g); par = g; }
    F.sock = sock; F.segs = segs; sock.userData.dynamic = true; }
  // ---- the spots everything else needs (world space)
  F.center = b.worldV(0, 0, 0); F.park = b.worldV(-42, 0, -158); F.parkYaw = A.rot + Math.PI / 2; // nose toward the runway
  F.spot = b.worldV(-54, 0, -140); F.look = b.worldV(-42, 1, -158); F.shack = b.worldV(-60, 0, -126); F.pump = b.worldV(-60, 0, -112); F.thr06 = b.worldV(0, 0, -300); F.hold = b.worldV(0, 0, -160);
  (game.townSpots ||= {}).airfield = { name: 'the flight office', town: 'Windswept Airfield', spot: F.spot, look: F.look };
  F.dynamic = [F.sock, F.keyMesh, F.keyHit];
  F.update = (dt) => {
    const W = game.weather, w = W.windSpeed; if (game.camera.position.distanceToSquared(F.park) > 360000) return;
    sockYaw += (Math.atan2(W.windVec().x, W.windVec().y) - A.rot + Math.sin(performance.now() * 0.0009) * 0.12 - sockYaw) * Math.min(1, dt); F.sock.rotation.y = sockYaw;
    const droop = Math.max(0.02, 0.34 - w * 0.012); F.segs.forEach((s, i) => { s.rotation.x = droop * (i ? 1 : 0.8) + Math.sin(performance.now() * 0.006 + i) * 0.03 * Math.min(1, w / 15); });
  };
  let sockYaw = 0;
}
