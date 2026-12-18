// The Windswept Plains: open golden prairie east of town (terrain, colour, grass and tree thinning live in terrain.js / vegetation.js).
// This file builds the props: a creaking windmill with a stock tank, a pole corral, the abandoned chuck wagon with the cook's
// journal (the story of El Silbón and how to survive him), the father's cairn with a longhorn skull, a bone pile, hay rolls,
// sagebrush, rolling tumbleweeds and a roadside warning sign on Highway 77. El Silbón himself is entities/elilbon.js.
import * as THREE from 'three';
import { Builder, Mats } from './buildings.js';
import { PLAINS } from './layout.js';
import { mulberry32 } from '../core/utils.js';

const JOURNAL = [
  'AUG 9. Eight hundred head up from the llanos, forty days to the railhead at Fireweed. The drovers sing at night to keep the herd calm. The old vaquero Chucho will not sing. He says a song is only a whistle with a name, and he does not whistle out here. Not on the plains. Not after dark.',
  'AUG 21. Chucho told it by the fire. A young man killed his own father and was cursed to carry the bones in a sack forever, whistling, counting them, never finding the last one. El Silbón. "Hear him loud? Relax, he is far off. Hear him soft?" And he drew a finger across his neck.',
  'SEP 2. The dogs knew first. Every dog in camp went under the wagon at dusk, shaking. Chucho says El Silbón is afraid of dogs, since the dogs were the only ones who ever took the old man\'s side. Keep a dog close, he says, and the Whistler keeps his distance.',
  'SEP 4. I met him today. The whistle was so soft I thought it was the wind. Then it stopped, and there he was, a long thin thing in a straw hat, counting under his breath. I stood still, looked him in the hat, and did not blink. He lost count. Muttered, tipped the hat, dropped a bone at my feet and walked off, whistling loud. Chucho was right. Cookie.',
];

function strut(group, a, b, r, mat) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length(); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.castShadow = true; group.add(m); return m;
}

function longhornSkull(scale = 1) {
  const g = new THREE.Group(), bone = Mats.plain(0xe0d8c0, 0.6);
  const cran = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bone); cran.scale.set(1, 0.9, 1.1); g.add(cran);
  const mz = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.34), bone); mz.position.set(0, -0.06, 0.24); g.add(mz);
  for (const sd of [-1, 1]) {
    const pts = [[0.12, 0.04, 0], [0.34, 0.02, 0.02], [0.58, 0.08, 0.06], [0.76, 0.22, 0.12], [0.82, 0.42, 0.2]].map(([x, y, z]) => new THREE.Vector3(sd * x, y, z));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.035, 7), Mats.plain(0xd0c49c, 0.5)));
  }
  g.scale.setScalar(scale); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
}

export function buildPlains(game, parent) {
  const T = game.terrain, rnd = mulberry32(7331); const P = game.plains = { name: PLAINS.name, tumble: [], wheel: null, windmill: null };
  const pad = T.pads.find((q) => q.name === 'Prairie Windmill'); if (!pad) return;
  const wood = Mats.wood(0x6a5238), grey = Mats.wood(0x8a7a62), steel = Mats.plain(0x6a6e72, 0.5, 0.6), rust = Mats.plain(0x7a4a2c, 0.8, 0.3), water = new THREE.MeshStandardMaterial({ color: 0x4a7a8a, roughness: 0.15, metalness: 0.2 });
  const site = (x, z, rot = 0, name = 'plains prop') => { const b = new Builder(game, parent); b.begin(x, T.heightAt(x, z), z, rot, name); return b; };

  // ---------------- windmill + stock tank + corral ----------------
  { const b = new Builder(game, parent); b.begin(pad.x, pad.h, pad.z, 0.4, 'prairie windmill'); P.windmill = { x: pad.x, z: pad.z };
    const top = 12.2, mill = new THREE.Group(); b.group.add(mill);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) strut(mill, new THREE.Vector3(sx * 2.3, 0, sz * 2.3), new THREE.Vector3(sx * 0.55, top, sz * 0.55), 0.09, grey);
    for (const y of [3, 6.2, 9]) { const k = 2.3 - (2.3 - 0.55) * (y / top); const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) strut(mill, new THREE.Vector3(c[i][0] * k, y, c[i][1] * k), new THREE.Vector3(c[(i + 1) % 4][0] * k, y, c[(i + 1) % 4][1] * k), 0.04, grey); }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.5), wood); deck.position.y = top; mill.add(deck);
    const head = new THREE.Group(); head.position.set(0, top + 0.4, 0); mill.add(head);
    const gear = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 1.2), steel); head.add(gear);
    const wheel = new THREE.Group(); wheel.position.set(0, 0, 0.85); head.add(wheel); P.wheel = wheel;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10), steel); hub.rotation.x = Math.PI / 2; wheel.add(hub);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, bl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.8, 0.03), rust); bl.position.set(Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0); bl.rotation.z = a - Math.PI / 2 + 0.35; wheel.add(bl); }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.04, 5, 28), steel); wheel.add(rim);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 3.2), steel); tail.position.z = -2.2; head.add(tail);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.5, 1.4), rust); fin.position.set(0, 0.2, -3.8); head.add(fin);
    mill.traverse((o) => { if (o.isMesh) o.castShadow = true; }); b.collider(0, 6, 0, 3.4, 12, 3.4);
    const pump = b.cyl(0.16, 0.16, 1.6, steel, 3.4, 0.8, -1.5, { collide: false }); b.box(0.5, 0.3, 0.9, steel, 3.4, 1.55, -1.1, { collide: false });
    const tank = b.cyl(2.4, 2.4, 1.0, Mats.plain(0x7a7e82, 0.45, 0.6), 8, 0.5, 3, { seg: 20, collide: true }); const wl = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.05, 20), water); wl.position.set(8, 0.92, 3); b.group.add(wl);
    game.interact?.add(wl, { prompt: () => 'Drink from the stock tank [E]', action: () => { const s = game.survival; if (s) s.thirst = Math.min(100, s.thirst + 30); game.audio?.drink?.(); game.ui.note('Cold, iron-tasting water. It is fine.', 'good'); }, range: 3.5, size: 2 });
    b.noGrass(-4, -4, 4, 4); b.noGrass(5, 0, 11, 6);
    // pole corral
    const cx = 24, cz = 8, R = 9, N = 22;
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; if (i === 0 || i === N - 1) continue; const x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R; b.cyl(0.12, 0.14, 1.7, wood, x, 0.85, z, { seg: 6, collide: false }); const a2 = ((i + 1) / N) * Math.PI * 2; if (i < N - 1 - 0) for (const y of [0.7, 1.3]) { const x2 = cx + Math.cos(a2) * R, z2 = cz + Math.sin(a2) * R; const len = Math.hypot(x2 - x, z2 - z); if (i === N - 2) continue; b.box(len, 0.1, 0.06, grey, (x + x2) / 2, y, (z + z2) / 2, { ry: -Math.atan2(z2 - z, x2 - x), collide: false }); } }
    b.noGrass(cx - R - 1, cz - R - 1, cx + R + 1, cz + R + 1);
    // hay rolls
    for (const [x, z] of [[-9, 5], [-9, 8.4], [-7.5, 6.6]]) { const roll = b.cyl(0.8, 0.8, 1.4, Mats.plain(0xb89a4e, 1), x, 0.8, z, { seg: 14, collide: true, rx: Math.PI / 2 }); }
  }

  // ---------------- chuck wagon + cook's journal ----------------
  { const wx = pad.x - 34, wz = pad.z + 26; const b = site(wx, wz, 0.9, 'chuck wagon');
    const bed = b.box(3.6, 0.9, 1.7, wood, 0, 1.15, 0, {}); b.box(3.7, 0.08, 1.8, grey, 0, 1.64, 0, { collide: false });
    const cover = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 3.2, 14, 1, true, 0, Math.PI), Mats.plain(0xcfc4a4, 1)); cover.rotation.z = Math.PI / 2; cover.rotation.y = 0; cover.position.set(0, 1.62, 0); cover.scale.set(1, 1, 0.9); cover.material.side = THREE.DoubleSide; cover.rotation.set(0, Math.PI / 2, Math.PI / 2); b.group.add(cover);
    for (const [x, z] of [[-1.2, 1.0], [1.2, 1.0], [-1.2, -1.0], [1.2, -1.0]]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 18), grey); w.position.set(x, 0.65, z * 0.98); b.group.add(w); for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.2, 0.03), grey); sp.position.copy(w.position); sp.rotation.z = (k / 6) * Math.PI; b.group.add(sp); } }
    b.box(0.12, 0.12, 2.8, wood, 2.7, 0.7, 0, { ry: Math.PI / 2, collide: false }); b.box(1.2, 0.9, 0.6, wood, -2.15, 1.0, 0, { collide: false }); // tongue + chuck box
    b.collider(0, 1, 0, 3.6, 2, 1.8);
    const book = b.box(0.34, 0.05, 0.26, Mats.plain(0x5a2a1e, 0.9), -2.15, 1.5, 0.4, { collide: false }); let e = 0;
    game.interact?.add(book, { prompt: () => "Read the cook's journal [E]", action: () => { game.ui.subtitle(JOURNAL[e % JOURNAL.length], 13); e++; }, range: 3 });
    b.noGrass(-3, -2, 3, 2);
  }

  // ---------------- the father's cairn ----------------
  { const cx = pad.x + 62, cz = pad.z - 48; const b = site(cx, cz, 0.3, 'cairn');
    for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, r = rnd() * 1.4, lvl = Math.floor(rnd() * 3); const rock = b.mesh(new THREE.DodecahedronGeometry(0.35 + rnd() * 0.3, 0), Mats.plain(0x77726a, 1), Math.cos(a) * r, 0.25 + lvl * 0.4, Math.sin(a) * r, { ry: rnd() * 6 }); rock.scale.set(1.2, 0.8, 1); }
    const post = b.cyl(0.07, 0.09, 2.4, wood, 0, 1.9, 0, { seg: 6, collide: false }); b.box(1.2, 0.1, 0.1, wood, 0, 2.5, 0, { collide: false }); // cross arm
    const sk = longhornSkull(1); sk.position.set(0, 2.7, 0.05); sk.rotation.x = -0.1; b.group.add(sk);
    const hatM = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.015, 16), Mats.plain(0xc9b072, 1)); hatM.position.set(0.5, 2.38, 0.14); hatM.rotation.z = 0.4; b.group.add(hatM);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.14, 12), Mats.plain(0xc9b072, 1)); crown.position.set(0.5, 2.45, 0.14); crown.rotation.z = 0.4; b.group.add(crown);
    const plate = b.sign('AQUÍ YACE UN PADRE', 1.5, 0.5, 0, 0.9, 1.4, { w: 640, h: 200, bg: '#3a2a1e', fg: '#e8dcc0', border: '#8a6a3a', sub: 'his bones are carried still · 1887', subColor: '#c8a870' }, 0);
    game.interact?.add(plate, { prompt: () => 'Read the grave marker [E]', action: () => game.ui.subtitle('A cairn of prairie stones with a wooden cross, a longhorn skull and a straw hat nailed through the brim. Scratched into the crossbeam: "Here lies a father. His bones are not here: his son carries them. If you hear a whistle, loud is far, soft is near. Stand still. Keep a dog. Do not run."', 12), range: 3.4, size: 1.5 });
    b.noGrass(-2.5, -2.5, 2.5, 2.5); P.cairn = { x: cx, z: cz };
  }
  // ---------------- bone pile ----------------
  { const bx = pad.x - 40, bz = pad.z + 72; const b = site(bx, bz, 0, 'bone pile'); for (let i = 0; i < 8; i++) { const sk = longhornSkull(0.7 + rnd() * 0.5); sk.position.set((rnd() - 0.5) * 6, 0.16, (rnd() - 0.5) * 6); sk.rotation.set(-1.3, rnd() * 6.28, 0); b.group.add(sk); } for (let i = 0; i < 14; i++) b.cyl(0.04, 0.05, 0.9 + rnd() * 0.6, Mats.plain(0xe0d8c0, 0.7), (rnd() - 0.5) * 7, 0.07, (rnd() - 0.5) * 7, { rz: Math.PI / 2, seg: 5, collide: false }); }
  // ---------------- roadside warning sign (Highway 77) ----------------
  { const sx = 1175, sz = 262; const b = site(sx, sz, -0.35, 'plains sign'); b.cyl(0.07, 0.07, 3.2, wood, -1.1, 1.6, 0, { seg: 6 }); b.cyl(0.07, 0.07, 3.2, wood, 1.1, 1.6, 0, { seg: 6 });
    b.sign('WINDSWEPT PLAINS', 3.4, 1.3, 0, 2.7, 0.1, { w: 768, h: 290, bg: '#6a4a1e', fg: '#f4ead0', border: '#e8c860', sub: 'OPEN RANGE · STAY ON THE ROAD AFTER DUSK', subColor: '#f0d890' }, 0); }

  // ---------------- sagebrush (instanced) and tumbleweeds ----------------
  { const N = 320, geo = new THREE.IcosahedronGeometry(0.55, 0); const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0x7e8a64 }), N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(); let n = 0;
    for (let i = 0; i < 2000 && n < N; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * (PLAINS.r + 40), x = PLAINS.x + Math.cos(a) * r, z = PLAINS.z + Math.sin(a) * r; if (T.waterDepth(x, z) > 0.02 || T.inSwamp(x, z, 12) || T.inTown(x, z, 10) || T.onStrip(x, z, 2)) continue; const rn = T.roadNear(x, z); if (rn && rn.d < rn.s.half + 4) continue; if (Math.hypot(x - pad.x, z - pad.z) < 12) continue;
      const k = 0.7 + rnd() * 1.1; m4.compose(p.set(x, T.heightAt(x, z) + 0.25 * k, z), q.setFromEuler(new THREE.Euler(rnd(), rnd() * 6, rnd())), s.set(k * 1.3, k * 0.8, k * 1.3)); mesh.setMatrixAt(n++, m4); }
    mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.castShadow = true; parent.add(mesh); }
  { const tg = new THREE.IcosahedronGeometry(0.55, 1), tm = new THREE.MeshBasicMaterial({ color: 0x9a8350, wireframe: true });
    for (let i = 0; i < 7; i++) { const t = new THREE.Mesh(tg, tm); t.scale.setScalar(0.8 + rnd() * 0.6); t.userData = { x: PLAINS.x + (rnd() - 0.5) * PLAINS.r * 1.6, z: PLAINS.z + (rnd() - 0.5) * PLAINS.r * 1.6, v: 2 + rnd() * 2, ph: rnd() * 6 }; parent.add(t); P.tumble.push(t); } }

  P.update = (dt) => {
    const g = game; const near = Math.hypot(g.player.pos.x - PLAINS.x, g.player.pos.z - PLAINS.z) < PLAINS.r + 220; if (!near) return;
    const wind = g.weather?.windSpeed ?? 4, spin = 0.6 + wind * 0.35; if (P.wheel) P.wheel.rotation.z -= spin * dt;
    const wd = g.weather?.windDir ?? 0.8, ux = Math.sin(wd), uz = Math.cos(wd);
    for (const t of P.tumble) { const d = t.userData; d.x += ux * (d.v + wind * 0.4) * dt; d.z += uz * (d.v + wind * 0.4) * dt; if (Math.hypot(d.x - PLAINS.x, d.z - PLAINS.z) > PLAINS.r) { const a = rnd() * 6.28; d.x = PLAINS.x - ux * PLAINS.r * 0.9 + Math.cos(a) * 40; d.z = PLAINS.z - uz * PLAINS.r * 0.9 + Math.sin(a) * 40; } d.ph += dt * (d.v + wind * 0.4) * 1.6; t.rotation.x = d.ph; t.rotation.z = d.ph * 0.7; t.position.set(d.x, g.terrain.heightAt(d.x, d.z) + 0.5 + Math.abs(Math.sin(d.ph * 0.9)) * 0.25, d.z); }
  };
}
