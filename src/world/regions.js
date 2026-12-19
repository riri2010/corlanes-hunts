// Regions: Corlanes' world plus the Hollow Dunes, a second map that is only built while you need it.
//  · The dunes sit OX metres east of Corlanes in the same coordinate space, so every system (player, vehicles, physics, animals)
//    keeps working: terrain questions east of SPLIT are simply answered by the dunes' own ground.
//  · It is built in slices while you drive through the tunnel (the tunnel is the loading screen), and torn down again
//    once you are far away, so a small handheld only ever holds one map at a time.
//  · While you are in the dunes Corlanes' ground, forest, grass and buildings are hidden (zero draw cost).
import * as THREE from 'three';
import { DunesTerrain } from './dunes/terrain.js';
import { OX, SPLIT, PORTAL, LAKE, DUNES } from './dunes/layout.js';
export { OX, SPLIT };

const ROUTED = ['heightAt', 'normalAt', 'waterLevelAt', 'rawDepth', 'waterDepth', 'inTown', 'nearPad', 'roadNear', 'riverNear', 'inSwamp', 'swampEdge', 'seaU', 'forestDensity', 'surfaceAt', 'inField', 'inCutblock', 'onStrip', 'sandAt', 'bridgeAt', 'inStill'];
const tick = () => new Promise((r) => setTimeout(r, 0));

export class Regions {
  constructor(game) {
    this.g = game; this.A = game.terrain; this.B = null; this.group = null; this.state = 'unloaded'; this.promise = null; this.inB = false; this.parts = {};
    const sc = game.scene; this.aRoots = [game.terrain.mesh, sc.getObjectByName('roads'), sc.getObjectByName('water'), sc.getObjectByName('backdrop'), game.vegetation?.group, game.grass?.mesh, game.world].filter(Boolean);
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
      for (const fn of this.builders || []) { await fn(this, onStep); await tick(); }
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

  // ------------------------------------------------------------ per frame
  update(dt) {
    const g = this.g, cam = g.camera.position, pp = g.player.vehicle ? g.player.vehicle.pos : g.player.pos;
    const inB = pp.x > SPLIT; if (inB && this.state === 'unloaded') this.load(); // saved game / teleport landed us here: build it
    if (inB !== this.inB && this.B) { this.inB = inB; for (const r of this.aRoots) r.visible = !inB; if (!inB) this.onLeave?.(); else this.onEnter?.(); }
    if (!this.B) return;
    this.B.update(dt);
    const draw = Math.min(g.settings.drawDist, g.drawCap || 1e9);
    this.B.updateTiles(new THREE.Vector3(cam.x - OX, cam.y, cam.z), draw, g.qTier === 'high' ? 500 : g.qTier === 'medium' ? 400 : 300);
    this.tickParts?.forEach((fn) => fn(dt, this));
    // far from the dunes and not about to enter them: free the memory
    if (!inB && this.state === 'ready' && !this.wantB && pp.x < SPLIT - 3000) this.unload();
  }
}
