// Regions: Corlanes' world plus two places that live in the same coordinate space, east of it.
//  · The Hollow Dunes (OX = 9000): a second map, built in slices while you approach the Highway 77 west tunnel; the tunnel fade is
//    the loading screen. Once built it stays resident but is neither drawn nor updated while you are elsewhere.
//  · Edmonton (CX = 40000): an endless procedural city reached through Highway 77's east tunnel. Only the blocks around you exist.
//  Every system (player, vehicles, physics, animals) keeps working unchanged: terrain questions east of a region's split are simply
//  answered by that region's own ground. Corlanes' ground, roads, water and buildings are hidden while you are away (zero cost).
import * as THREE from 'three';
import { DunesTerrain } from './dunes/terrain.js';
import { OX, SPLIT, PORTAL, LAKE, DUNES, roadZ, A_PORTAL, B_PORTAL } from './dunes/layout.js';
import { CX, SPLITC, roadZE, AE_PORTAL, C_PORTAL } from './edmonton/layout.js';
import { CityTerrain, City } from './edmonton/city.js';
import { buildTunnel } from './dunes/tunnel.js';
import { batchStatic, batchSteps } from './batch.js';
import { nextFrame } from '../core/warmup.js';
import { setupDunesWorld } from './dunes/world.js';
export { OX, SPLIT, CX, SPLITC };

const ROUTED = ['heightAt', 'normalAt', 'waterLevelAt', 'rawDepth', 'waterDepth', 'inTown', 'nearPad', 'roadNear', 'riverNear', 'inSwamp', 'swampEdge', 'seaU', 'forestDensity', 'surfaceAt', 'inField', 'inCutblock', 'onStrip', 'sandAt', 'bridgeAt', 'inStill'];
const tick = () => new Promise((r) => setTimeout(r, 0));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SMOG = new THREE.Color(0x8c8479);

export class Regions {
  constructor(game) {
    this.g = game; this.A = game.terrain; this.B = null; this.C = null; this.city = null; this.group = null; this.state = 'unloaded'; this.promise = null; this.at = 'A'; this.parts = {};
    const sc = game.scene; this.aRoots = [game.terrain.mesh, sc.getObjectByName('roads'), sc.getObjectByName('water'), sc.getObjectByName('backdrop'), game.world].filter(Boolean);
    this.builders = []; setupDunesWorld(this);
    const me = this, A = this.A;
    for (const m of ROUTED) { const orig = A[m]; if (typeof orig !== 'function') continue; A[m] = function (x, z, ...rest) { if (x > SPLITC) { if (me.C) return me.C[m](x - CX, z, ...rest); } else if (x > SPLIT && me.B) return me.B[m](x - OX, z, ...rest); return orig.call(this, x, z, ...rest); }; }
    // properties the weather writes each frame
    let snow = A.groundSnow || 0, zf = A.zoneF || 0;
    Object.defineProperty(A, 'groundSnow', { configurable: true, get: () => snow, set: (v) => { snow = v; if (me.B) me.B.groundSnow = v; } });
    Object.defineProperty(A, 'zoneF', { configurable: true, get: () => zf, set: (v) => { zf = v; if (me.B) me.B.zoneF = 0; } });
  }
  get loaded() { return this.state === 'ready'; }
  get inB() { return this.at === 'B'; }
  get inC() { return this.at === 'C'; }
  regionOf(x) { return x > SPLITC ? 'C' : x > SPLIT ? 'B' : 'A'; }
  // keep a body inside the dunes' edge (Edmonton has none); returns true when pos belongs to another region (caller then skips Corlanes' own clamp)
  clampPos(pos, m) { if (pos.x <= SPLIT) return false; if (pos.x > SPLITC) return true; const h = DUNES.size / 2 - m; pos.x = Math.min(OX + h, Math.max(OX - h, pos.x)); pos.z = Math.min(h, Math.max(-h, pos.z)); return true; }

  // ------------------------------------------------------------ Hollow Dunes: build in slices
  load(onStep = () => {}) {
    if (this.promise) return this.promise;
    this.state = 'loading';
    this.promise = (async () => {
      const g = this.g, t0 = performance.now();
      const B = new DunesTerrain(); await this.paced(B.generateSteps()); onStep('ground', 0.25);
      B.groundSnow = this.A.groundSnow;
      const grp = new THREE.Group(); grp.name = 'dunes'; grp.position.set(OX, 0, 0); grp.visible = this.at === 'B'; // hidden until you're there
      const mesh = await this.paced(B.meshSteps()); grp.add(mesh); onStep('mesh', 0.5); await this.beat();
      const roads = B.buildRoads(); grp.add(roads); await this.beat(); const water = B.buildWater(); grp.add(water); await this.beat(); const back = B.buildBackdrop(); grp.add(back); onStep('water', 0.6); await this.beat();
      g.scene.add(grp); this.B = B; this.group = grp; this.parts = { mesh, roads, water, back };
      this.world = new THREE.Group(); this.world.name = 'dunesWorld'; this.world.visible = this.at === 'B'; g.scene.add(this.world); this.colliders = [];
      const P = g.physics, oB = P.addBox, oC = P.addCircle; // remember every collider the builders make, so unload can drop them
      this.watch = (on) => { P.addBox = on ? (...a) => { const c = oB.apply(P, a); this.colliders.push(c); return c; } : oB; P.addCircle = on ? (...a) => { const c = oC.apply(P, a); this.colliders.push(c); return c; } : oC; };
      try { for (const fn of this.builders || []) { this.watch(true); await fn(this, onStep); await this.beat(); } } finally { this.watch(false); this.watch = null; }
      const keep = [...g.interact.list, ...(g.doors || []).map((d) => d.pivot), ...(g.slidingDoors || []).flatMap((d) => d.panels.map((q) => q.g))];
      const bs = await this.paced(batchSteps(this.world, keep)); console.info('dunes batching', bs); await this.beat();
      this.state = 'ready'; console.info('dunes ready in', Math.round(performance.now() - t0), 'ms'); this.ready([this.group, this.world]);
    })();
    return this.promise;
  }
  // work happens in small bites: a few milliseconds a frame while you're driving, bigger ones once the screen is dark
  async beat() { if (performance.now() - (this.beatT || 0) < (this.busy || this.hurry ? 40 : 4)) return; const w = this.watch; w?.(false); await nextFrame(); w?.(true); this.beatT = performance.now(); }
  async paced(steps) { let r; while (!(r = steps.next()).done) await this.beat(); return r.value; }
  unload() {
    if (this.state === 'unloaded') return; const g = this.g;
    this.teardown?.forEach((fn) => fn(this));
    for (const root of [this.group, this.world]) if (root) { g.scene.remove(root); root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    for (const c of this.colliders || []) g.physics.remove(c);
    this.B = null; this.group = null; this.world = null; this.state = 'unloaded'; this.promise = null; this.colliders = []; this.parts = {};
    this.setAt('A');
  }
  // ------------------------------------------------------------ Edmonton: instant (nothing but the tunnel until blocks stream in)
  loadC() {
    if (this.C) return; const g = this.g;
    this.C = new CityTerrain(); this.city = new City(g); this.city.root.visible = this.at === 'C';
    const tun = buildTunnel(g, this.city.root, { name: 'Highway 77 Tunnel', sign: 'HWY 77 · CORLANES', sub: 'WEST PORTAL · 14 KM', mouth: { x: C_PORTAL.mouth, z: C_PORTAL.z }, end: { x: C_PORTAL.end, z: C_PORTAL.z }, hAt: () => 0 });
    this.city.update(0.016, new THREE.Vector3(CX + 40, 0, 0), 0); // first ring of blocks right now
  }

  // ------------------------------------------------------------ crossing
  setAt(at) {
    if (at === this.at) return; const prev = this.at; this.at = at; const g = this.g;
    for (const r of this.aRoots) r.visible = at === 'A';
    for (const r of [this.group, this.world]) if (r) r.visible = at === 'B';
    if (this.city) this.city.root.visible = at === 'C';
    if (at !== 'C') { g.regionCap = 0; if (prev === 'C') this.onLeaveC?.(); }
    if (at === 'C') this.onEnterC?.();
    if (at === 'B') this.onEnter?.(); else if (prev === 'B') this.onLeave?.();
  }
  // while the screen is dark: shaders, models and the map picture, so nothing has to be made in the first seconds on the other side
  ready(roots) {
    const W = this.g.warm, slow = () => this.busy;
    return (roots[0].userData.warm ||= (async () => {
      try { for (const r of roots) { r.updateMatrixWorld(true); W.begin(r); await this.beat(); } await W.finish(); await W.upload(roots, { budget: () => slow() ? 60 : 4 }); if (this.B) while (this.B.paintMap(slow() ? 60 : 3)) await nextFrame(); } catch (e) { console.warn(e); }
    })());
  }
  async cross(dest) {
    if (this.busy) return; this.busy = true; const g = this.g, ui = g.ui;
    try {
      ui.fade(1); await sleep(650);
      if (dest === 'B') { ui.subtitle('Highway 77 · Hollow Dunes Tunnel', 4); await this.load(); await this.ready([this.group, this.world]); }
      else if (dest === 'C') { ui.subtitle('Highway 77 · Edmonton', 4); this.loadC(); await this.ready([this.city.root]); }
      else ui.subtitle('Highway 77 · back to Corlanes', 4);
      const here = this.at; let x, z, east; // vehicles: yaw PI/2 faces +x; player: yaw -PI/2 faces +x
      if (dest === 'B') { x = B_PORTAL.mouth - 30; z = B_PORTAL.z; east = true; }
      else if (dest === 'C') { x = C_PORTAL.arrive; z = C_PORTAL.z; east = true; }
      else if (here === 'B') { x = A_PORTAL.mouthX + 30; z = roadZ(x); east = true; }
      else { x = AE_PORTAL.mouthX - 30; z = roadZE(x); east = false; }
      const veh = g.player.vehicle;
      this.setAt(dest); // switch regions FIRST so the ground height below is the new region's (Edmonton is flat at 0, the old way dropped cars ~28 m and wrecked them)
      if (veh) { veh.pos.set(x, g.terrain.heightAt(x, z) + 0.15, z); veh.vy = 0; veh.dv = null; veh.yaw = east ? Math.PI / 2 : -Math.PI / 2; veh.syncModel?.(0); g.player.pos.copy(veh.pos); } else g.player.teleport(x, z, east ? -Math.PI / 2 : Math.PI / 2);
      g.player.updateCamera?.(0); this.update(0.016); await sleep(500); ui.fade(0);
    } finally { this.busy = false; this.cool = 3; }
  }

  // ------------------------------------------------------------ per frame
  update(dt) {
    const g = this.g, cam = g.camera.position, pp = g.player.vehicle ? g.player.vehicle.pos : g.player.pos;
    if (!this.portalA) { this.portalA = true; this.buildPortalA(); }
    this.cool = Math.max(0, (this.cool || 0) - dt);
    const at = this.regionOf(pp.x);
    if (at === 'B' && this.state !== 'ready') { this.hurry = true; if (this.state === 'unloaded') this.load().finally(() => { this.hurry = false; }); } // saved game / teleport landed us here: build it
    if (at === 'C' && !this.C) this.loadC();
    if (at === 'A' && this.state === 'unloaded' && pp.x < A_PORTAL.mouthX + 500 && pp.z > 150 && pp.z < 520) this.load(); // prefetch ~500 m before the west portal
    if ((at === 'B' && this.B) || at !== 'B') this.setAt(at);
    if (!this.busy && this.cool <= 0) { // the far end of each tube is the trigger
      if (at === 'A') { if (pp.x < A_PORTAL.endX + 5 && pp.x < -1000 && Math.abs(pp.z - roadZ(pp.x)) < 9) this.cross('B'); else if (pp.x > AE_PORTAL.endX - 5 && Math.abs(pp.z - roadZE(pp.x)) < 9) this.cross('C'); }
      else if (at === 'B' && this.state === 'ready' && pp.x < B_PORTAL.end + 5 && Math.abs(pp.z - B_PORTAL.z) < 9) this.cross('A');
      else if (at === 'C' && pp.x < C_PORTAL.end + 5 && pp.x > C_PORTAL.end - 30 && Math.abs(pp.z - C_PORTAL.z) < 9) this.cross('A');
    }
    if (at === 'B' && this.B) {
      this.B.update(dt);
      this.B.updateTiles(new THREE.Vector3(cam.x - OX, cam.y, cam.z), 700, g.viewCap ? 130 : 320, g.viewCap || 1e9); this.parts.back.visible = !g.viewCap || g.viewCap > 1500;
      this.tickParts?.forEach((fn) => fn(dt, this));
    } else if (at === 'C' && this.city && this.at === 'C') {
      const W = g.weather, night = W?.night || 0, day = W?.daylight ?? 1;
      this.city.update(dt, pp, night);
      // thick smog haze: the short view distance is the smokestacks' doing
      g.regionCap = 300; const fog = g.scene.fog; if (fog) { fog.density = 0.006 + 0.009 * this.city.smogK; fog.color.lerp(SMOG, 0.75).multiplyScalar(0.3 + 0.7 * day); }
    }
  }
  buildPortalA() {
    const g = this.g; const A = this.A;
    const west = new THREE.Group(); west.name = 'dunesPortalA'; g.scene.add(west);
    buildTunnel(g, west, { name: 'Hollow Dunes Tunnel', sign: 'HOLLOW DUNES TUNNEL', sub: 'HWY 77 WEST · 14 KM', mouth: { x: A_PORTAL.mouthX, z: roadZ(A_PORTAL.mouthX) }, end: { x: A_PORTAL.endX, z: roadZ(A_PORTAL.endX) }, hAt: (x, z) => A.heightAt(x, z) });
    batchStatic(west, [...g.interact.list]);
    const east = new THREE.Group(); east.name = 'edmontonPortalA'; g.scene.add(east);
    buildTunnel(g, east, { name: 'Edmonton Tunnel', sign: 'EDMONTON', sub: 'HWY 77 EAST · CITY CENTRE', mouth: { x: AE_PORTAL.mouthX, z: roadZE(AE_PORTAL.mouthX) }, end: { x: AE_PORTAL.endX, z: roadZE(AE_PORTAL.endX) }, hAt: (x, z) => A.heightAt(x, z), mound: true });
    batchStatic(east, [...g.interact.list]);
  }
}
