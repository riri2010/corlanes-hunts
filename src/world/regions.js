// Regions: Corlanes' world plus the Hollow Dunes, a second map that is only built while you need it.
//  · The dunes sit OX metres east of Corlanes in the same coordinate space, so every system (player, vehicles, physics, animals)
//    keeps working: terrain questions east of SPLIT are simply answered by the dunes' own ground.
//  · It is built in slices: prefetch starts ~500 m before the Highway 77 tunnel portal and the tunnel (fade + card) is the loading
//    screen. Once built it stays resident (towns, NPCs and lights are cheap) but is never drawn or updated while you are in Corlanes.
//  · While you are in the dunes Corlanes' ground, roads, water and buildings are hidden (zero draw cost).
import * as THREE from 'three';
import { DunesTerrain } from './dunes/terrain.js';
import { OX, SPLIT, PORTAL, LAKE, DUNES, roadZ, A_PORTAL, B_PORTAL } from './dunes/layout.js';
import { buildTunnel } from './dunes/tunnel.js';
import { batchStatic } from './batch.js';
import { setupDunesWorld } from './dunes/world.js';
export { OX, SPLIT };

const ROUTED = ['heightAt', 'normalAt', 'waterLevelAt', 'rawDepth', 'waterDepth', 'inTown', 'nearPad', 'roadNear', 'riverNear', 'inSwamp', 'swampEdge', 'seaU', 'forestDensity', 'surfaceAt', 'inField', 'inCutblock', 'onStrip', 'sandAt', 'bridgeAt', 'inStill'];
const tick = () => new Promise((r) => setTimeout(r, 0));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Regions {
  constructor(game) {
    this.g = game; this.A = game.terrain; this.B = null; this.group = null; this.state = 'unloaded'; this.promise = null; this.inB = false; this.parts = {};
    const sc = game.scene; this.aRoots = [game.terrain.mesh, sc.getObjectByName('roads'), sc.getObjectByName('water'), sc.getObjectByName('backdrop'), game.world].filter(Boolean);
    this.builders = []; setupDunesWorld(this);
    const me = this, A = this.A;
    for (const m of ROUTED) { const orig = A[m]; if (typeof orig !== 'function') continue; A[m] = function (x, z, ...rest) { if (x > SPLIT && me.B) return me.B[m](x - OX, z, ...rest); return orig.call(this, x, z, ...rest); }; }
    // properties the weather writes each frame
    const gs = Object.getOwnPropertyDescriptor(A, 'groundSnow'); let snow = A.groundSnow || 0, zf = A.zoneF || 0;
    Object.defineProperty(A, 'groundSnow', { configurable: true, get: () => snow, set: (v) => { snow = v; if (me.B) me.B.groundSnow = v; } });
    Object.defineProperty(A, 'zoneF', { configurable: true, get: () => zf, set: (v) => { zf = v; if (me.B) me.B.zoneF = 0; } });
  }
  get loaded() { return this.state === 'ready'; }
  // true when a world position belongs to the dunes
  isDunes(x) { return x > SPLIT; }
  // keep a body inside the dunes' edge; returns true when pos belongs to the dunes (caller then skips Corlanes' own clamp)
  clampPos(pos, m) { if (pos.x <= SPLIT) return false; const h = DUNES.size / 2 - m; pos.x = Math.min(OX + h, Math.max(OX - h, pos.x)); pos.z = Math.min(h, Math.max(-h, pos.z)); return true; }
  toWorld(lx, lz) { return [lx + OX, lz]; }

  // ------------------------------------------------------------ build / tear down
  load(onStep = () => {}) {
    if (this.promise) return this.promise;
    this.state = 'loading';
    this.promise = (async () => {
      const g = this.g, t0 = performance.now();
      const B = new DunesTerrain(); B.generate(); onStep('ground', 0.25); await tick();
      B.groundSnow = this.A.groundSnow;
      const grp = new THREE.Group(); grp.name = 'dunes'; grp.position.set(OX, 0, 0);
      const mesh = B.buildMesh(); grp.add(mesh); onStep('mesh', 0.5); await tick();
      const roads = B.buildRoads(); grp.add(roads); const water = B.buildWater(); grp.add(water); const back = B.buildBackdrop(); grp.add(back); onStep('water', 0.6); await tick();
      g.scene.add(grp); this.B = B; this.group = grp; this.parts = { mesh, roads, water, back };
      // everything else (trees, towns, tunnel, wildlife) hangs off here
      this.world = new THREE.Group(); this.world.name = 'dunesWorld'; g.scene.add(this.world); this.colliders = [];
      const P = g.physics, oB = P.addBox, oC = P.addCircle; // remember every collider the builders make, so unload can drop them
      P.addBox = (...a) => { const c = oB.apply(P, a); this.colliders.push(c); return c; }; P.addCircle = (...a) => { const c = oC.apply(P, a); this.colliders.push(c); return c; };
      try { for (const fn of this.builders || []) { await fn(this, onStep); await tick(); } } finally { P.addBox = oB; P.addCircle = oC; }
      // static batching, same as Corlanes: one mesh per material per 96 m cell (interactive and animated bits are left alone)
      const keep = [...g.interact.list, ...(g.doors || []).map((d) => d.pivot), ...(g.slidingDoors || []).flatMap((d) => d.panels.map((q) => q.g))];
      const bs = batchStatic(this.world, keep); console.info('dunes batching', bs); await tick();
      this.state = 'ready'; console.info('dunes ready in', Math.round(performance.now() - t0), 'ms');
    })();
    return this.promise;
  }
  unload() {
    if (this.state === 'unloaded') return; const g = this.g;
    this.teardown?.forEach((fn) => fn(this));
    for (const root of [this.group, this.world]) if (root) { g.scene.remove(root); root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    for (const c of this.colliders || []) g.physics.remove(c);
    this.B = null; this.group = null; this.world = null; this.state = 'unloaded'; this.promise = null; this.colliders = []; this.parts = {};
    for (const r of this.aRoots) r.visible = true; this.inB = false;
  }

  // ------------------------------------------------------------ the tunnel crossing
  setInB(inB) { if (inB === this.inB) return; this.inB = inB; for (const r of this.aRoots) r.visible = !inB; if (this.group && this.world) this.group.visible = this.world.visible = inB; if (!inB) this.onLeave?.(); else this.onEnter?.(); }
  async cross(toB) {
    if (this.busy) return; this.busy = true; const g = this.g, ui = g.ui;
    try {
      ui.fade(1); ui.subtitle(toB ? 'Highway 77 · Hollow Dunes Tunnel' : 'Highway 77 · back to Corlanes', 4); await sleep(650);
      if (toB) await this.load();
      const veh = g.player.vehicle, body = veh || g.player, z = toB ? B_PORTAL.z : roadZ(A_PORTAL.mouthX + 30), x = toB ? B_PORTAL.mouth - 30 : A_PORTAL.mouthX + 30;
      if (veh) { veh.pos.set(x, g.terrain.heightAt(x, z) + 0.3, z); veh.yaw = Math.PI / 2; veh.syncModel?.(0); g.player.pos.copy(veh.pos); } else g.player.teleport(x, z, -Math.PI / 2);
      g.player.updateCamera?.(0); this.setInB(toB); this.update(0.016); await sleep(500); ui.fade(0);
    } finally { this.busy = false; this.cool = 3; }
  }

  // ------------------------------------------------------------ per frame
  update(dt) {
    const g = this.g, cam = g.camera.position, pp = g.player.vehicle ? g.player.vehicle.pos : g.player.pos;
    if (!this.portalA) { this.portalA = true; this.buildPortalA(); }
    this.cool = Math.max(0, (this.cool || 0) - dt);
    const inB = pp.x > SPLIT; if (inB && this.state === 'unloaded') this.load(); // saved game / teleport landed us here: build it
    // prefetch ~500 m before the portal while driving towards it
    if (!inB && this.state === 'unloaded' && pp.x < A_PORTAL.mouthX + 500 && pp.z > 150 && pp.z < 520) this.load();
    if (this.B) this.setInB(inB);
    if (!this.busy && this.cool <= 0) { // the far end of each tube is the trigger
      if (!inB && pp.x < A_PORTAL.endX + 5 && Math.abs(pp.z - roadZ(pp.x)) < 9) this.cross(true);
      else if (inB && this.state === 'ready' && pp.x < B_PORTAL.end + 5 && Math.abs(pp.z - B_PORTAL.z) < 9) this.cross(false);
    }
    if (!this.B || !inB) return;
    this.B.update(dt);
    const draw = Math.min(g.settings.drawDist, g.drawCap || 1e9);
    this.B.updateTiles(new THREE.Vector3(cam.x - OX, cam.y, cam.z), draw, g.qTier === 'high' ? 500 : g.qTier === 'medium' ? 400 : 300);
    this.tickParts?.forEach((fn) => fn(dt, this));
  }
  buildPortalA() {
    const g = this.g; const grp = new THREE.Group(); grp.name = 'dunesPortalA'; g.scene.add(grp);
    const A = this.A; const tun = buildTunnel(g, grp, { name: 'Hollow Dunes Tunnel', sign: 'HOLLOW DUNES TUNNEL', sub: 'HWY 77 WEST · 14 KM', mouth: { x: A_PORTAL.mouthX, z: roadZ(A_PORTAL.mouthX) }, end: { x: A_PORTAL.endX, z: roadZ(A_PORTAL.endX) }, hAt: (x, z) => A.heightAt(x, z) });
    batchStatic(grp, [...g.interact.list]);
  }
}
