// Lightweight collision world: oriented boxes, circles (trees/rocks), walkable floors, interior volumes.
import { SpatialHash, clamp } from './utils.js';

export class Physics {
  constructor(game) {
    this.game = game; this.hash = new SpatialHash(16); this.treeHash = new SpatialHash(8);
    this.floorHash = new SpatialHash(16); this.interiors = []; this._buf = []; this._tb = [];
  }
  addBox({ x, z, hx, hz, rot = 0, y0 = -1e5, y1 = 1e5, tag = null }) {
    const c = { type: 'box', x, z, hx, hz, rot, cos: Math.cos(rot), sin: Math.sin(rot), y0, y1, tag, enabled: true, r: Math.hypot(hx, hz) };
    this.hash.insert(x, z, c, c.r); return c;
  }
  addCircle(x, z, r, y0 = -1e5, y1 = 1e5, tag = null) { const c = { type: 'circle', x, z, r, y0, y1, tag, enabled: true }; this.hash.insert(x, z, c, r); return c; }
  addTree(x, z, r, kind) { this.treeHash.insert(x, z, { type: 'circle', x, z, r, kind, y0: -1e5, y1: 1e5, enabled: true, tree: true }, r); }
  remove(c) { this.hash.remove(c); }
  addFloor({ x, z, hx, hz, rot = 0, top, tag }) { const f = { x, z, hx, hz, rot, cos: Math.cos(rot), sin: Math.sin(rot), top, tag }; this.floorHash.insert(x, z, f, Math.hypot(hx, hz)); return f; }
  removeFloor(f) { this.floorHash.remove(f); }
  addInterior(o) { const it = { rot: 0, y0: -1e5, y1: 1e5, floor: 'wood', ...o }; it.cos = Math.cos(it.rot); it.sin = Math.sin(it.rot); this.interiors.push(it); return it; }

  local(c, x, z) { const dx = x - c.x, dz = z - c.z; return [dx * c.cos - dz * c.sin, dx * c.sin + dz * c.cos]; }
  inBox(c, x, z, pad = 0) { const [lx, lz] = this.local(c, x, z); return Math.abs(lx) <= c.hx + pad && Math.abs(lz) <= c.hz + pad; }

  groundHeight(x, z, y = 1e5) {
    let g = this.game.terrain.heightAt(x, z); this.lastFloor = null;
    const fl = this.floorHash.queryFast(x, z, this._tb);
    for (let i = 0; i < fl.length; i++) { const f = fl[i]; if (f.top > g && f.top <= y + 0.6 && this.inBox(f, x, z)) { g = f.top; this.lastFloor = f; } }
    this._tb.length = 0;
    return g;
  }
  insideInterior(x, z, y) {
    for (const it of this.interiors) { if (y !== undefined && (y < it.y0 - 0.5 || y > it.y1)) continue; if (this.inBox(it, x, z)) return it; }
    return null;
  }

  // push a vertical capsule (circle in XZ) out of colliders. Returns hit info.
  resolve(pos, radius, height = 1.8, opts = {}) {
    let hit = null;
    for (let iter = 0; iter < 3; iter++) {
      const list = this.hash.queryFast(pos.x, pos.z, this._buf);
      if (!opts.noTrees) this.treeHash.queryFast(pos.x, pos.z, list);
      let moved = false;
      for (let i = 0; i < list.length; i++) {
        const c = list[i]; if (!c.enabled || c === opts.ignore) continue;
        if (c.y0 > pos.y + height || c.y1 < pos.y + 0.35) continue;
        if (c.type === 'circle') {
          const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), m = radius + c.r;
          if (d < m && d > 1e-5) { const p = (m - d) / d; pos.x += dx * p; pos.z += dz * p; moved = true; hit = { c, nx: dx / d, nz: dz / d, depth: m - d }; }
        } else {
          const [lx, lz] = this.local(c, pos.x, pos.z);
          const cx = clamp(lx, -c.hx, c.hx), cz = clamp(lz, -c.hz, c.hz);
          let ddx = lx - cx, ddz = lz - cz, d = Math.hypot(ddx, ddz);
          if (d >= radius) continue;
          let px, pz;
          if (d > 1e-5) { const p = (radius - d) / d; px = ddx * p; pz = ddz * p; }
          else { const ox = c.hx - Math.abs(lx), oz = c.hz - Math.abs(lz); if (ox < oz) { px = (ox + radius) * Math.sign(lx || 1); pz = 0; } else { pz = (oz + radius) * Math.sign(lz || 1); px = 0; } }
          const wx = px * c.cos + pz * c.sin, wz = -px * c.sin + pz * c.cos;
          pos.x += wx; pos.z += wz; moved = true; const l = Math.hypot(wx, wz) || 1; hit = { c, nx: wx / l, nz: wz / l, depth: l };
        }
      }
      list.length = 0;
      if (!moved) break;
    }
    return hit;
  }

  // first blocking hit along segment a->b (Vector3s). Returns t in [0,1] or null.
  segment(a, b, { trees = true, terrain = true } = {}) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const len = Math.hypot(dx, dz);
    let best = null; const seen = new Set();
    const steps = Math.max(1, Math.ceil(len / 8));
    for (let s = 0; s <= steps; s++) {
      const t0 = s / steps; const x = a.x + dx * t0, z = a.z + dz * t0;
      const list = this.hash.queryFast(x, z, []); if (trees) this.treeHash.queryFast(x, z, list);
      for (const c of list) {
        if (seen.has(c) || !c.enabled) continue; seen.add(c);
        let t = null;
        if (c.type === 'circle') {
          const fx = a.x - c.x, fz = a.z - c.z; const A = dx * dx + dz * dz, B = 2 * (fx * dx + fz * dz), C = fx * fx + fz * fz - c.r * c.r;
          const disc = B * B - 4 * A * C; if (disc >= 0 && A > 0) { const tt = (-B - Math.sqrt(disc)) / (2 * A); if (tt >= 0 && tt <= 1) t = tt; }
          if (t !== null && c.tree) { const y = a.y + dy * t; const gy = this.game.terrain.heightAt(c.x, c.z); if (y > gy + 14) t = null; }
        } else {
          const [ax, az] = this.local(c, a.x, a.z); const [bx, bz] = this.local(c, b.x, b.z);
          const ldx = bx - ax, ldz = bz - az; let tmin = 0, tmax = 1;
          for (const [o, d, h] of [[ax, ldx, c.hx], [az, ldz, c.hz]]) {
            if (Math.abs(d) < 1e-9) { if (o < -h || o > h) { tmin = 2; break; } }
            else { let t1 = (-h - o) / d, t2 = (h - o) / d; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) { tmin = 2; break; } }
          }
          if (tmin <= 1) { const y = a.y + dy * tmin; if (y >= c.y0 && y <= c.y1) t = tmin; }
        }
        if (t !== null && (best === null || t < best)) best = t;
      }
    }
    if (terrain) { // march terrain
      const n = Math.max(2, Math.ceil(Math.hypot(dx, dy, dz) / 2));
      for (let i = 1; i <= n; i++) { const t = i / n; if (best !== null && t > best) break; const y = a.y + dy * t; if (y < this.game.terrain.heightAt(a.x + dx * t, a.z + dz * t) - 0.05) { best = t; break; } }
    }
    return best;
  }
}
