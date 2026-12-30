// Look-at interaction: raycast from the screen centre against registered objects.
import * as THREE from 'three';
import { PART_LAYER } from './rig.js';
import { checkBaked } from '../world/batch.js';

export class Interact {
  constructor(game) { this.game = game; this.list = []; this.ray = new THREE.Raycaster(); this.ray.layers.enable(PART_LAYER); this.target = null; this._v = new THREE.Vector3(); this.proximity = []; }
  add(obj, def) { obj.userData.ia = def; def.obj = obj; this.list.push(obj); return def; }
  remove(obj) { const i = this.list.indexOf(obj); if (i >= 0) this.list.splice(i, 1); }
  addProximity(def) { this.proximity.push(def); return def; } // {pos:Vector3, range, prompt, action}
  removeProximity(def) { const i = this.proximity.indexOf(def); if (i >= 0) this.proximity.splice(i, 1); }
  update() {
    const g = this.game, cam = g.camera; if (g.player.vehicle || g.modal) return (this.target = null);
    const now = performance.now(); if (now - (this._at || 0) < 70 && !(this.target && this.target.ia.obj && !this.target.ia.obj.parent)) return this.target; this._at = now; this.target = null;
    const tp = g.camView ? g.player.eye : null; const cp = tp || cam.position; const cands = [];
    for (const o of this.list) {
      if (!o.parent) continue; this._v.setFromMatrixPosition(o.matrixWorld);
      const ia = o.userData.ia; if (ia.enabled === false) continue;
      if (this._v.distanceTo(cp) < (ia.range || 2.8) + (ia.size || 3)) cands.push(o);
    }
    if (cands.length) {
      if (tp) this.ray.set(tp, g.player.forward()); else this.ray.setFromCamera({ x: 0, y: 0 }, cam); this.ray.far = 6;
      const hits = this.ray.intersectObjects(cands, true);
      for (const h of hits) {
        let o = h.object; while (o && !o.userData.ia) o = o.parent;
        if (!o) continue; const ia = o.userData.ia; if (h.distance > (ia.range || 2.8)) break;
        const p = typeof ia.prompt === 'function' ? ia.prompt() : ia.prompt; if (!p) continue;
        this.target = { ia, prompt: p, dist: h.distance, point: h.point }; break;
      }
    }
    if (!this.target) {
      let best = null, bd = 1e9;
      for (const p of this.proximity) {
        if (p.enabled === false) continue; const d = p.pos.distanceTo(g.player.pos); if (d < (p.range || 2.5) && d < bd) { const pr = typeof p.prompt === 'function' ? p.prompt() : p.prompt; if (pr) { bd = d; best = { ia: p, prompt: pr, dist: d }; } }
      }
      this.target = best;
    }
    return this.target;
  }
  fire(key) { if (this.target && this.target.ia.action) { const o = this.target.ia.obj; this.target.ia.action(key); if (o) checkBaked(o); return true; } return false; }
}
