// Rooms for a story place, drawn from a floor plan of round rooms, corridors and rings that run into each other. It works out where the walls
// go (everywhere one shape's edge is not inside another) and keeps you inside.
//   { c: [x, z], r } a round room · { a: [x, z], b: [x, z], w } a corridor, w = half its width · { ring: R, w } a round corridor · shut: true = a closed door
import * as THREE from 'three';

const dist = (s, x, z) => { // how far (x, z) is outside the shape; below 0 = inside
  if (s.ring) return Math.abs(Math.hypot(x, z) - s.ring) - s.w; if (s.c) return Math.hypot(x - s.c[0], z - s.c[1]) - s.r;
  const [ax, az] = s.a, dx = s.b[0] - ax, dz = s.b[1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t) - s.w;
};
const near = (s, x, z, d) => { // the closest point at depth d inside the shape
  if (s.ring) { const h = Math.hypot(x, z) || 1, r = Math.max(s.ring - s.w + d, Math.min(s.ring + s.w - d, h)); return [x / h * r, z / h * r]; } if (s.c) { const u = x - s.c[0], v = z - s.c[1], h = Math.hypot(u, v) || 1, k = Math.min(1, (s.r - d) / h); return [s.c[0] + u * k, s.c[1] + v * k]; }
  const [ax, az] = s.a, dx = s.b[0] - ax, dz = s.b[1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), cx = ax + dx * t, cz = az + dz * t, u = x - cx, v = z - cz, h = Math.hypot(u, v) || 1, k = Math.min(1, (s.w - d) / h); return [cx + u * k, cz + v * k];
};
export class Rooms {
  constructor(shapes, H = 3) { this.shapes = shapes; this.H = H; }
  has(x, z, pad = 0) { return this.shapes.some((s) => !s.shut && dist(s, x, z) < -pad); }
  keep(p, r) { let b = null, bd = 1e9; for (const s of this.shapes) { if (s.shut) continue; if (dist(s, p.x, p.z) < -r) return; const q = near(s, p.x, p.z, r), d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d < bd) { bd = d; b = q; } } if (b) { p.x = b[0]; p.z = b[1]; } }
  clear(x0, z0, x1, z1) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.4); for (let i = 1; i < n; i++) if (!this.has(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, 0.05)) return false; return true; } // can you see from one point to the other
  edges() { // the outline: runs of [x, z, nx, nz] with n pointing into the room
    const out = [], line = (f, n, me) => { let run = null; const free = (t) => { const [x, z] = f(t); return !this.shapes.some((s) => s !== me && dist(s, x, z) < -0.01); }; let was = false, pt = 0; const cut = (a, b, fa) => { for (let k = 0; k < 9; k++) { const m = (a + b) / 2; free(m) === fa ? (a = m) : (b = m); } return (a + b) / 2; };
      for (let i = 0; i <= n; i++) { const t = i / n, ok = free(t); if (ok && !was) { run = []; if (i) run.push(f(cut(pt, t, false))); out.push(run); } if (ok) run.push(f(t)); if (!ok && was) run.push(f(cut(pt, t, true))); was = ok; pt = t; } };
    for (const s of this.shapes) { const T = Math.PI * 2; if (s.ring) for (const q of [-1, 1]) { const R = s.ring + q * s.w; line((t) => [Math.sin(t * T) * R, Math.cos(t * T) * R, -q * Math.sin(t * T), -q * Math.cos(t * T)], Math.ceil(R * T / 0.4), s); } else if (s.c) line((t) => [s.c[0] + Math.sin(t * T) * s.r, s.c[1] + Math.cos(t * T) * s.r, -Math.sin(t * T), -Math.cos(t * T)], Math.ceil(s.r * T / 0.35), s);
      else { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L; for (const q of [-1, 1]) line((t) => [s.a[0] + dx * t - uz * q * s.w, s.a[1] + dz * t + ux * q * s.w, uz * q, -ux * q], Math.ceil(L / 0.3), s); } }
    return out.filter((r) => r.length > 1);
  }
  // a wall of this cross-section, [[y, how far it comes into the room], ...], all the way round
  wall(rows, mat, len = 2.4) {
    const P = [], U = [], I = []; for (const run of (this._e ||= this.edges())) { let d = 0; const n0 = P.length / 3, m = rows.length; run.forEach(([x, z, nx, nz], i) => { if (i) d += Math.hypot(x - run[i - 1][0], z - run[i - 1][1]); for (const [y, k] of rows) { P.push(x + nx * k, y, z + nz * k); U.push(d / len, y / this.H); } if (i) for (let j = 0; j < m - 1; j++) { const a = n0 + (i - 1) * m + j, b = a + 1, c = a + m, e = c + 1; I.push(a, c, b, b, c, e); } }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const G = new THREE.Group(), o = new THREE.Mesh(g, mat); o.frustumCulled = false; G.add(o);
    const post = new THREE.LatheGeometry(rows.map(([y, k]) => new THREE.Vector2(Math.max(k, 0.03), y)), 14), done = []; for (const run of this._e) for (const [x, z] of [run[0], run[run.length - 1]]) { if (done.some((d) => Math.hypot(d[0] - x, d[1] - z) < 0.05)) continue; done.push([x, z]); const p = new THREE.Mesh(post, mat); p.position.set(x, 0, z); G.add(p); } return G; // a post in every corner, where two walls that lean in would leave a gap
  }
  flat(y, mat, down = false, size = 3) { // the floor, or the ceiling
    const G = new THREE.Group(); for (const s of this.shapes) { let g; if (s.ring) g = new THREE.RingGeometry(s.ring - s.w, s.ring + s.w, 72); else if (s.c) { g = new THREE.CircleGeometry(s.r, 40); g.translate(s.c[0], -s.c[1], 0); } else { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1]; g = new THREE.PlaneGeometry(s.w * 2, Math.hypot(dx, dz)); g.rotateZ(Math.atan2(dx, dz)); g.translate((s.a[0] + s.b[0]) / 2, -(s.a[1] + s.b[1]) / 2, 0); }
      g.rotateX(-Math.PI / 2); if (down) { const i = g.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } g.computeVertexNormals(); } const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / size, p.getZ(i) / size); const m = new THREE.Mesh(g, mat); m.position.y = y; G.add(m); } return G;
  }
}
