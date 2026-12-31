// What you see behind the home screen: the lot out front of Corlanes. Pointing at Open World gives you a golden
// evening with your own ride parked there; pointing at Story turns it into a misty night, and something is standing in it.
import * as THREE from 'three';
import { damp, lerp, clamp } from '../core/utils.js';
import { buildModel, VEHICLES } from '../entities/vehicles.js';
import { Creature } from '../entities/creature.js';

const EYE = [70, 236], LOOK = [37, 205], RIDE = [61.2, 222.2, 0.2], THING = [[61.6, 209.5], [60.9, 213.5], [63.6, 217.2]]; // camera, what it looks at, the parked ride (x, z, yaw), where the thing stands (each time you look away it is closer)
const DAY = 16.9, NIGHT = 21.9, still = matchMedia('(prefers-reduced-motion: reduce)');

export class HomeScene {
  constructor(game) { this.game = game; this.on = false; this.k = 0; this.want = 0; this.lamp = { name: 'home', pts: [new THREE.Vector3(0, -9999, 0)], color: 0xffe2b0, intensity: 30, dist: 16 }; }
  // ride: { kind, paint } out of the newest save
  enter(ride) {
    const g = this.game; if (!this.on) { this.keep = { total: g.time.total, weather: g.weather.serialize() }; this.away = [g.tour?.jeep, g.tour?.chair].filter((o) => o?.visible); for (const o of this.away) o.visible = false; } // Riley's Jeep is parked right where the camera looks
    this.on = true; this.k = this.want = 0; this.t = 0; this.near = 0; g.time.total = g.time.fromDate(9, 20, 12); g.weather.setType('partly', true); g.weather.nextChange = Infinity;
    if (!g.lightAnchors.includes(this.lamp)) g.lightAnchors.push(this.lamp);
    const d = VEHICLES[ride?.kind] ? ride : { kind: 'hellcat' }, key = d.kind + d.paint; if (this.key !== key) {
      if (this.ride) g.scene.remove(this.ride.g); this.key = key; const m = (this.ride = buildModel(VEHICLES[d.kind], d.paint ?? VEHICLES[d.kind].color)); m.g.rotation.order = 'YXZ'; g.scene.add(m.g);
    }
    const G = this.ride.g, [x, z, yaw] = RIDE; G.position.set(x, g.terrain.heightAt(x, z), z); G.rotation.set(0, yaw, 0); G.visible = true;
    const s = Math.sin(yaw), c = Math.cos(yaw), L = this.ride.lightZ + 2.2; this.lamp.pts[0].set(x + s * L, G.position.y + 1.1, z + c * L); g._lightT = 0;
    this.stand();
  }
  leave() {
    const g = this.game; if (!this.on) return; this.on = false; this.ride.g.visible = false; for (const o of this.away) o.visible = true; if (this.thing) this.thing.group.visible = false; this.lamp.pts[0].y = -9999; g._lightT = 0;
    g.camera.fov = 70; g.camera.updateProjectionMatrix(); g.time.total = this.keep.total; g.weather.load(this.keep.weather);
  }
  mood(story) { if (this.want === +story) return; if (story) { this.stand(); this.near = (this.near + 1) % THING.length; } this.want = +story; }
  stand() { this.at = THING[this.near]; }
  update(dt) {
    const g = this.game, cam = g.camera, T = g.terrain, W = g.weather; this.t += dt;
    const k = (this.k = damp(this.k, this.want, 1.9, dt)), t = still.matches ? 0 : this.t, y0 = T.heightAt(EYE[0], EYE[1]);
    g.time.total = Math.floor(g.time.total / 1440) * 1440 + lerp(DAY, NIGHT, k) * 60; Object.assign(W.cur, { cloud: lerp(0.18, 0.45, k), fog: lerp(0.0005, 0.017, k), rain: 0, snow: 0 }); W.target = { ...W.target, ...W.cur }; W.raw = null;
    cam.fov = lerp(46, 40, k); cam.updateProjectionMatrix();
    cam.position.set(EYE[0] + Math.sin(t * 0.11) * 2.4, y0 + 1.75 + Math.sin(t * 0.17) * 0.25, EYE[1] + Math.cos(t * 0.11) * 1.4); cam.lookAt(LOOK[0], y0 + 4.1, LOOK[1]);
    for (const l of this.ride.lights) l.material.emissiveIntensity = 0.6 + 2.4 * k;
    // the thing in the fog. Only there at night, and it never stops looking at you
    if (k > 0.25 && !this.thing) { const C = (this.thing = new Creature('wendigo')); C.group.visible = false; g.scene.add(C.group); }
    const C = this.thing; if (C) { const E = C.group, show = clamp((k - 0.55) / 0.35, 0, 1); E.visible = C.ready && show > 0.02; if (E.visible) {
      E.position.set(this.at[0], T.heightAt(this.at[0], this.at[1]), this.at[1]); E.rotation.y = Math.atan2(cam.position.x - E.position.x, cam.position.z - E.position.z);
      C.animate(dt, { speed: 0, look: cam.position, night: show, camDist: cam.position.distanceTo(E.position), crouch: 0.12, jaw: 0.12 + 0.1 * Math.sin(this.t * 0.7), lit: 0.1 * show, rim: 0.7 * show, ground: (x, z) => T.heightAt(x, z) });
    } }
  }
}
