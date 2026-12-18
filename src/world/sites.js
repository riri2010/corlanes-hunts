// Backcountry locations: remote hunting cabin, abandoned logging camp, oil lease, homestead, hunting stands.
import * as THREE from 'three';
import { Builder, Mats, HingedDoor, boxGeo } from './buildings.js';
import { STANDS } from './layout.js';

export function buildSites(game, parent) {
  const T = game.terrain; const pad = (n) => T.pads.find((p) => p.name === n);
  // ---- Remote hunting cabin
  { const p = pad('Remote Hunting Cabin'); const b = new Builder(game, parent); b.begin(p.x, p.h + 0.3, p.z, 0.3, 'remote cabin');
    const logs = Mats.logs(0x6a4a2a);
    b.foundation(-3, -3.5, 3, 3.5, 2); b.floor(-3, -3.5, 3, 3.5, 0, Mats.planks(0x6a4a30));
    b.wall(-3, 3.5, 3, 3.5, 2.6, logs, [{ c: 2, w: 0.9, y0: 0, y1: 2 }, { c: 4.5, w: 0.9, y0: 1, y1: 1.8, glass: true }], { thick: 0.3 });
    b.wall(-3, -3.5, 3, -3.5, 2.6, logs, [], { thick: 0.3 }); b.wall(-3, -3.5, -3, 3.5, 2.6, logs, [], { thick: 0.3 }); b.wall(3, -3.5, 3, 3.5, 2.6, logs, [{ c: 3.5, w: 0.8, y0: 1, y1: 1.8, glass: true }], { thick: 0.3 });
    b.roofGable(-3, -3.5, 3, 3.5, 2.6, 1.6, Mats.metal(0x5a4a3a), { alongX: false, gableMat: logs });
    new HingedDoor(b, -1, 3.5, 0.9, 2.0, { name: 'Cabin door' });
    b.interior(-3, -3.5, 3, 3.5, -0.5, 2.6, 'Remote hunting cabin', 'wood', { warm: true, shelter: true });
    b.box(0.9, 0.5, 2, Mats.wood(0x5a3a22), -2.3, 0.25, -2.2, {});
    const bunk = b.box(0.85, 0.12, 1.9, Mats.plain(0x4a5a3a, 1), -2.3, 0.56, -2.2, { collide: false });
    game.interact.add(bunk, { prompt: () => 'Sleep on the bunk [E]', action: () => game.survival?.openSleep('remote'), range: 2.4 });
    const st = b.box(0.6, 0.6, 0.5, Mats.plain(0x1a1a1a, 0.6, 0.6), 2.3, 0.3, -2.8, {}); b.cyl(0.07, 0.07, 3.6, Mats.plain(0x1a1a1a), 2.3, 2.2, -2.8);
    game.interact.add(st, { prompt: () => 'Barrel stove: cook food [E]', action: () => game.survival?.openCook('stove'), range: 2.4 });
    b.box(1.2, 0.7, 0.7, Mats.wood(0x6a4a2c), 1.5, 0.35, 1.5, {});
    b.sign('MOOSE CAMP · EST 1978', 2.4, 0.4, 0, 2.3, 3.7, { w: 512, h: 80, bg: '#5a3a22', fg: '#e8d8b0', border: null });
    game.lightAnchors.push({ name: 'remote', pts: [b.worldV(0, 2, 0), b.worldV(0, 2, 2), b.worldV(0, 2, -2), b.worldV(2.3, 0.6, -2.3)], color: 0xffb070, intensity: 4, dist: 9, homeOnly: true });
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28; b.mesh(new THREE.DodecahedronGeometry(0.2, 0), Mats.plain(0x6a6a64), 5 + Math.cos(a) * 0.6, 0.1, 5 + Math.sin(a) * 0.6); }
    game.camp?.addFire(b.worldV(5, 0.2, 5), false, true);
  }
  // ---- Abandoned logging camp
  { const p = pad('Old Logging Camp'); const b = new Builder(game, parent); b.begin(p.x, p.h + 0.2, p.z, 0.2, 'logging camp');
    const grey = Mats.siding(0x6a6258), rust = Mats.metal(0x7a4a2a);
    for (const [x, z, ruin] of [[-14, -8, false], [0, -12, true], [14, -6, false], [-6, 12, true]]) {
      const w = 10, d = 5;
      b.floor(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0, Mats.planks(0x5a5046));
      b.wall(x - w / 2, z + d / 2, x + w / 2, z + d / 2, 2.6, grey, [{ c: 3, w: 1, y0: 0, y1: 2 }, { c: 6.5, w: 1.2, y0: 1, y1: 1.9 }]);
      b.wall(x - w / 2, z - d / 2, x + w / 2, z - d / 2, ruin ? 1.2 : 2.6, grey);
      b.wall(x - w / 2, z - d / 2, x - w / 2, z + d / 2, 2.6, grey); if (!ruin) b.wall(x + w / 2, z - d / 2, x + w / 2, z + d / 2, 2.6, grey);
      if (!ruin) { const r = b.box(w + 0.6, 0.12, d + 0.8, rust, x, 2.75, z, { collide: false }); r.rotation.x = 0.08; b.interior(x - w / 2, z - d / 2, x + w / 2, z + d / 2, -0.5, 2.6, 'Old bunkhouse', 'wood', { shelter: true }); }
      else { const r = b.box(w * 0.6, 0.12, d, rust, x - 2, 1.4, z, { collide: false }); r.rotation.z = 0.35; }
    }
    // skidder
    b.box(5, 1.6, 2.4, Mats.plain(0x8a6a1a, 0.7, 0.3), 6, 1.4, 10, {}); b.box(1.8, 1.5, 2, Mats.plain(0x6a5a1a, 0.7, 0.3), 4.5, 2.8, 10, { collide: false });
    for (const [x, z] of [[4, 8.8], [8, 8.8], [4, 11.2], [8, 11.2]]) b.cyl(0.8, 0.8, 0.6, Mats.plain(0x1a1a1a, 0.9), x, 0.8, z, { rx: Math.PI / 2, seg: 12 });
    for (let i = 0; i < 18; i++) b.cyl(0.3, 0.32, 8, Mats.wood(0x7a6a52), -18 + (i % 6) * 0.65, 0.3 + Math.floor(i / 6) * 0.55, 18, { rx: Math.PI / 2, seg: 7 });
    b.collider(-16.4, 0.9, 18, 4.2, 1.8, 8.2);
    b.mesh(new THREE.ConeGeometry(6, 3, 12), Mats.plain(0x9a7a4a, 1), 20, 1.4, 16);
    b.sign('TRAPLINE LOGGING LTD. — CAMP 4', 5, 0.8, 0, 2.2, 22, { w: 1024, h: 120, bg: '#6a6258', fg: '#2a2a2a', border: null }, Math.PI);
  }
  // ---- Oil lease with animated pumpjack
  { const p = pad('Oil Lease 7-22'); const b = new Builder(game, parent); b.begin(p.x, p.h + 0.1, p.z, -0.4, 'oil lease');
    b.box(40, 0.1, 34, Mats.gravel(), 0, -0.05, 0, { collide: false, cast: false }); b.noGrass(-20.5, -17.5, 20.5, 17.5);
    const blue = Mats.plain(0x2a4a8a, 0.5, 0.4), grey = Mats.plain(0x6a6a6a, 0.5, 0.5);
    b.box(6, 0.5, 2, grey, 0, 0.25, 0); b.box(0.5, 4, 0.5, blue, 0, 2.2, -0.5); b.box(0.5, 4, 0.5, blue, 0, 2.2, 0.5);
    const beam = new THREE.Group(); beam.position.set(0, 4.3, 0); b.group.add(beam);
    const bm = new THREE.Mesh(boxGeo(7, 0.5, 0.5, 0), blue); bm.castShadow = true; beam.add(bm);
    const headM = new THREE.Mesh(boxGeo(0.8, 2.2, 0.6, 0), blue); headM.position.set(3.6, -0.6, 0); beam.add(headM);
    const rod = b.box(0.08, 3.6, 0.08, grey, 3.9, 1.8, 0, { collide: false });
    b.box(1.6, 1.6, 1.6, Mats.plain(0x3a3a3a, 0.6, 0.5), -2.8, 0.8, 0, {});
    game.pumpjacks ||= []; game.pumpjacks.push({ beam, rod, phase: 0, pos: b.worldV(0, 2, 0) });
    for (const [x, z] of [[-12, -10], [-8, -10]]) { b.cyl(1.8, 1.8, 5, Mats.plain(0x5a6a5a, 0.6, 0.4), x, 2.5, z, { collide: true, seg: 16 }); }
    for (let x = -20; x <= 20; x += 4) for (const z of [-17, 17]) b.box(0.1, 1.6, 0.1, grey, x, 0.8, z, { collide: false });
    b.sign('PETRO-NORTH 7-22-81-17 W6M  H2S DANGER', 4.5, 1.0, 0, 1.6, 16.8, { w: 1024, h: 220, bg: '#f4e8c0', fg: '#a82a1f', border: '#a82a1f' });
  }
  // ---- Abandoned homestead
  { const p = pad('Abandoned Homestead'); const b = new Builder(game, parent); b.begin(p.x, p.h + 0.2, p.z, 0.6, 'homestead');
    const old = Mats.siding(0x7a7064);
    const hg = b.begin(p.x, p.h + 0.2, p.z, 0.6, 'farmhouse'); hg.rotation.z = 0.04;
    b.floor(-5, -4, 5, 4, 0, Mats.planks(0x5a5046));
    b.wall(-5, 4, 5, 4, 2.8, old, [{ c: 3, w: 1, y0: 0, y1: 2.1 }, { c: 7, w: 1.4, y0: 1, y1: 2.1 }]); b.wall(-5, -4, 5, -4, 2.8, old, [{ c: 5, w: 1.4, y0: 1, y1: 2.1 }]);
    b.wall(-5, -4, -5, 4, 2.8, old); b.wall(5, -4, 5, 4, 2.8, old, [{ c: 4, w: 1.2, y0: 1, y1: 2.1 }]);
    b.roofGable(-5, -4, 5, 4, 2.8, 2.2, Mats.shingles(0x4a4038), { alongX: true, gableMat: old });
    b.interior(-5, -4, 5, 4, -0.5, 2.8, 'Abandoned farmhouse', 'wood', { shelter: true });
    const bb = new Builder(game, parent); bb.begin(p.x + 18, p.h + 0.1, p.z - 8, 0.5, 'barn'); const red = Mats.siding(0x6a2a1e);
    bb.wall(-6, 7, 6, 7, 4, red, [{ c: 6, w: 4, y0: 0, y1: 3.5 }]); bb.wall(-6, -7, 6, -7, 4, red); bb.wall(-6, -7, -6, 7, 4, red, [{ c: 6, w: 3, y0: 0, y1: 2.5 }]);
    const bw = bb.box(0.25, 4, 14, red, 6, 2, 0, {}); bw.rotation.z = -0.1;
    bb.roofGable(-6, -7, 6, 7, 4, 3.5, Mats.metal(0x6a4a3a), { alongX: false, gableMat: red });
    bb.interior(-6, -7, 6, 7, -0.5, 4, 'Old barn', 'wood', { shelter: true });
    // rusty truck shell
    const tr = new Builder(game, parent); tr.begin(p.x - 10, p.h, p.z + 10, 1.9, 'rusty truck'); const rm = Mats.plain(0x7a4a2a, 0.9, 0.4);
    tr.box(2, 0.9, 5.2, rm, 0, 0.75, 0); tr.box(1.9, 0.9, 1.6, rm, 0, 1.6, -0.4, { collide: false }); tr.box(1.9, 0.5, 1.6, rm, 0, 1.05, -2.0, { collide: false });
  }
  // ---- Hunting stands & blinds
  game.stands ||= [];
  for (const s of STANDS) addStand(game, parent, s.kind, s.x, s.z, s.rot, true);
}

export function addStand(game, parent, kind, x, z, rot, pub = false) {
  const T = game.terrain; const y = T.heightAt(x, z); const b = new Builder(game, parent); const g = b.begin(x, y, z, rot, kind);
  let st;
  if (kind === 'treestand') {
    b.cyl(0.32, 0.38, 14, Mats.plain(0x5a4632), 0, 7, 0, { collide: true, seg: 8 });
    b.mesh(new THREE.ConeGeometry(2.4, 7, 7), Mats.plain(0x23402c, 0.9), 0, 11, 0);
    b.box(0.9, 0.06, 1.0, Mats.plain(0x2a2a2a, 0.5, 0.5), 0, 4.5, 0.75, { collide: false });
    b.box(0.6, 0.06, 0.4, Mats.plain(0x3a3a30), 0, 4.95, 0.55, { collide: false });
    b.box(0.9, 0.04, 0.04, Mats.plain(0x2a2a2a), 0, 5.4, 1.2, { collide: false });
    for (let i = 0; i < 9; i++) b.box(0.45, 0.04, 0.06, Mats.plain(0x2a2a2a, 0.5, 0.5), 0, 0.4 + i * 0.47, 0.42, { collide: false });
    const ladder = b.box(0.5, 4.4, 0.1, Mats.plain(0x2a2a2a, 0.5, 0.5), 0, 2.2, 0.42, { collide: false });
    st = { kind, seat: b.worldV(0, 4.55, 0.85), eye: 1.0, exit: b.worldV(0, 0, 1.8), height: 4.5, mesh: g };
    game.interact.add(ladder, { prompt: () => (game.player.stand === st ? 'Climb down [E]' : 'Climb into tree stand [E]'), action: () => (game.player.stand === st ? game.player.leaveStand() : game.player.enterStand(st)), range: 2.8 });
  } else {
    const m = new THREE.MeshStandardMaterial({ map: null, color: 0x4f5038, roughness: 1 });
    const hub = b.mesh(new THREE.CylinderGeometry(0.9, 1.25, 1.75, 4, 1), m, 0, 0.88, 0, { ry: Math.PI / 4 });
    b.mesh(new THREE.ConeGeometry(0.95, 0.4, 4), m, 0, 1.95, 0, { ry: Math.PI / 4 });
    b.box(0.8, 0.3, 0.05, Mats.plain(0x050505), 0, 1.3, 0.92, { collide: false });
    b.box(0.05, 0.3, 0.6, Mats.plain(0x050505), 0.92, 1.3, 0, { collide: false }); b.box(0.05, 0.3, 0.6, Mats.plain(0x050505), -0.92, 1.3, 0, { collide: false });
    st = { kind: 'blind', seat: b.worldV(0, 0.02, 0), eye: 1.05, exit: b.worldV(0, 0, -1.8), height: 0, mesh: g, blind: true };
    game.interact.add(hub, { prompt: () => (game.player.stand === st ? 'Leave blind [E]' : 'Enter ground blind [E]'), action: () => (game.player.stand === st ? game.player.leaveStand() : game.player.enterStand(st)), range: 2.6 });
  }
  st.x = x; st.z = z; st.pub = pub; game.stands.push(st);
  return st;
}
