// Building toolkit: walls with openings, floors, roofs, doors, signs and furniture, all with colliders.
import * as THREE from 'three';
import { Tex, worldTex, texQ } from '../core/textures.js';
import { addSeason } from '../core/shaders.js';

const geoCache = new Map();
export function boxGeo(w, h, d, tile = 2, grain = false) { // grain: turn the picture so timber runs along the longer side of each face
  const key = [w, h, d, tile].map((v) => v.toFixed(3)).join(',') + (grain ? 'g' : '');
  if (geoCache.has(key)) return geoCache.get(key);
  const g = new THREE.BoxGeometry(w, h, d);
  if (tile) {
    const uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v, a = uv.getX(i) * dims[f][0] / tile, b = uv.getY(i) * dims[f][1] / tile; if (grain && dims[f][0] > dims[f][1]) uv.setXY(i, b + w * 0.37, a + d * 0.53); else uv.setXY(i, a + (grain ? d * 0.37 : 0), b); }
  }
  geoCache.set(key, g); return g;
}

const matCache = new Map();
export function M(key, make) { if (!matCache.has(key)) matCache.set(key, make()); return matCache.get(key); }
// A painted surface from assets/textures (tools/surfaces/make.py). The pictures average 0.5 grey, so the paint colour goes in doubled and every colour shares one picture.
function surf(name, c, { rough = 0.85, metal = 0, bump = 1, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: worldTex(name), roughness: rough, metalness: metal, side }); m.color.set(c).multiplyScalar(2);
  if (bump && texQ.scale === 1) { m.normalMap = worldTex(name + '_n'); m.normalScale.set(bump, bump); }
  return m;
}
const trimmed = (m, trim, noCorner = false) => { m.userData.trim = trim; m.userData.noCorner = noCorner; return m; }; // the trim colour walls of this stuff get round windows, doors and corners
export const Mats = {
  siding: (c = 0x8a6a48) => M('siding' + c, () => trimmed(addSeason(surf('siding', c), { autumn: false, snowMin: 0.9, snowMax: 0.99 }), 0xece6d8)),
  logs: (c = 0x9a6c40) => M('logs' + c, () => trimmed(surf('logs', c, { rough: 0.9 }), 0x4a3020, true)),
  barn: (c = 0x9a2a1e) => M('barn' + c, () => trimmed(addSeason(surf('battens', c, { rough: 0.82 }), { autumn: false, snowMin: 0.9, snowMax: 0.99 }), 0xf0ece2)),
  barn2: (c = 0x9a2a1e) => M('barn2' + c, () => surf('battens', c, { rough: 0.82, side: THREE.DoubleSide })),
  metal: (c = 0x5d6b5f) => M('metal' + c, () => trimmed(addSeason(surf('rib', c, { rough: 0.5, metal: 0.25 }), { autumn: false, snowMin: 0.6, snowMax: 0.9 }), 0x33383b)),
  metal2: (c = 0x5d6b5f) => M('metal2' + c, () => surf('rib', c, { rough: 0.5, metal: 0.25, side: THREE.DoubleSide })),
  shingles: (c = 0x3b3633) => M('shing' + c, () => addSeason(surf('shingles', c, { rough: 0.92 }), { autumn: false, snowMin: 0.3, snowMax: 0.7 })),
  planks: (c = 0x9c7650) => M('planks' + c, () => surf('planks', c, { rough: 0.62, bump: 0.7 })),
  tiles: () => M('tiles', () => new THREE.MeshStandardMaterial({ map: Tex.tiles(), roughness: 0.35 })),
  showroom: () => M('showroom', () => new THREE.MeshStandardMaterial({ map: Tex.tiles(0xe8e6e0, 0xd6d3cc), roughness: 0.15, metalness: 0.05 })),
  concrete: (c = 0x9a9893) => M('conc' + c, () => addSeason(surf('concrete', c, { rough: 0.9, bump: 0 }), { autumn: false, snowAmt: 0.7 })),
  brick: (c = 0x8a4a38) => M('brick' + c, () => trimmed(addSeason(surf('brick', c, { rough: 0.9 }), { autumn: false, snowMin: 0.9, snowMax: 0.99 }), 0xd8d2c4)),
  asphalt: () => M('asph', () => { const t = worldTex('asphalt'); t.repeat.set(0.25, 0.25); return addSeason(new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }), { autumn: false, snowAmt: 0.5 }); }), // the picture is 8 m wide, boxes count in 2 m
  gravel: () => M('grav', () => addSeason(new THREE.MeshStandardMaterial({ map: worldTex('concrete'), color: 0x8c8274, roughness: 1 }), { autumn: false })),
  paint: (c) => M('paint' + c, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })),
  plain: (c = 0xffffff, r = 0.8, m = 0) => M('plain' + c + r + m, () => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })),
  glass: () => M('glass', () => new THREE.MeshStandardMaterial({ color: 0x9fb8c4, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28, depthWrite: false })),
  emissive: (c, i = 1.5) => M('emis' + c + i, () => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i })),
  wood: (c = 0x7a5534) => M('wood' + c, () => { const m = surf('wood', c, { rough: 0.7, bump: 0.6 }); m.userData.grain = true; return m; }),
};

export class Builder {
  constructor(game, parent) { this.game = game; this.parent = parent; this.phys = game.physics; }
  begin(x, y, z, rot = 0, name = 'building') {
    this.o = { x, y, z, rot, cos: Math.cos(rot), sin: Math.sin(rot) };
    const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); g.rotation.y = rot; this.parent.add(g); this.group = g; return g;
  }
  world(lx, lz) { const o = this.o; return [o.x + lx * o.cos + lz * o.sin, o.z - lx * o.sin + lz * o.cos]; }
  noGrass(x0, z0, x1, z1) { const [x, z] = this.world((x0 + x1) / 2, (z0 + z1) / 2); (this.game.noGrass ||= []).push({ x, z, hx: Math.abs(x1 - x0) / 2, hz: Math.abs(z1 - z0) / 2, c: this.o.cos, s: this.o.sin }); }
  worldV(lx, ly, lz) { const [x, z] = this.world(lx, lz); return new THREE.Vector3(x, this.o.y + ly, z); }
  mesh(geo, mat, lx, ly, lz, { ry = 0, rx = 0, rz = 0, cast = true, receive = true, parent = null } = {}) {
    const m = new THREE.Mesh(geo, mat); m.position.set(lx, ly, lz); m.rotation.set(rx, ry, rz); m.castShadow = cast; m.receiveShadow = receive;
    (parent || this.group).add(m); return m;
  }
  collider(lx, ly, lz, w, h, d, ry = 0) {
    const [x, z] = this.world(lx, lz);
    return this.phys.addBox({ x, z, hx: w / 2, hz: d / 2, rot: this.o.rot + ry, y0: this.o.y + ly - h / 2, y1: this.o.y + ly + h / 2 });
  }
  box(w, h, d, mat, lx, ly, lz, { ry = 0, collide = true, cast = true, receive = true, tile = 2, parent = null, walk = false } = {}) {
    if (walk) { const [x, z] = this.world(lx, lz); this.phys.addFloor({ x, z, hx: w / 2, hz: d / 2, rot: this.o.rot + ry, top: this.o.y + ly + h / 2 }); } // pavement you stand on, instead of sinking to the ground below it
    const m = this.mesh(boxGeo(w, h, d, tile, !!mat.userData?.grain), mat, lx, ly, lz, { ry, cast, receive, parent });
    if (collide) m.userData.collider = this.collider(lx, ly, lz, w, h, d, ry);
    return m;
  }
  cyl(rt, rb, h, mat, lx, ly, lz, { seg = 10, collide = false, rx = 0, rz = 0, cast = true } = {}) {
    const m = this.mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, lx, ly, lz, { rx, rz, cast });
    if (collide) { const [x, z] = this.world(lx, lz); this.phys.addCircle(x, z, Math.max(rt, rb), this.o.y + ly - h / 2, this.o.y + ly + h / 2); }
    return m;
  }
  // axis-aligned wall in local space with door/window openings {c,w,y0,y1,glass}
  wall(x0, z0, x1, z1, h, mat, openings = [], { thick = 0.25, y = 0, matIn = null } = {}) {
    const tc = this.trim !== undefined ? this.trim : mat.userData?.trim, face = thick + 0.07; if (tc != null && h > 2 && !mat.userData.noCorner) this.corners(x0, z0, x1, z1, h, y, thick, tc);
    const alongX = Math.abs(z1 - z0) < 1e-3; const len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
    const sx = Math.min(x0, x1), sz = Math.min(z0, z1);
    const seg = (a, b, yb, yt, m = mat, collide = true) => {
      if (b - a < 0.01 || yt - yb < 0.01) return;
      const c = (a + b) / 2, w = b - a, hh = yt - yb;
      const lx = alongX ? sx + c : x0, lz = alongX ? z0 : sz + c;
      return this.box(alongX ? w : thick, hh, alongX ? thick : w, m, lx, y + yb + hh / 2, lz, { collide });
    };
    const ops = [...openings].sort((a, b) => a.c - b.c); let cur = 0;
    for (const o of ops) {
      const a = o.c - o.w / 2, b = o.c + o.w / 2;
      seg(cur, a, 0, h); seg(a, b, o.y1, h); if (o.y0 > 0) seg(a, b, 0, o.y0);
      if (o.glass) { const gl = seg(a, b, o.y0, o.y1, Mats.glass(), true); if (gl) { gl.castShadow = false; gl.renderOrder = 2; } this.frame(alongX, sx, sz, x0, z0, a, b, o.y0 + y, o.y1 + y, thick); }
      if (tc != null && !o.bare) this.casing(alongX, sx, sz, x0, z0, a, b, o.y0 + y, o.y1 + y, face, tc);
      cur = b;
    }
    seg(cur, len, 0, h);
  }
  frame(alongX, sx, sz, x0, z0, a, b, y0, y1, thick) { // the sash: frame and glazing bars
    const m = Mats.plain(0x2b2b2b, 0.5, 0.4), t = 0.07, w = b - a, hh = y1 - y0;
    const put = (c, ww, yy, h, d = 0.12) => { const lx = alongX ? sx + c : x0, lz = alongX ? z0 : sz + c; this.box(alongX ? ww : d, h, alongX ? d : ww, m, lx, yy, lz, { collide: false, cast: false }); };
    put((a + b) / 2, w, y0 + t / 2, t); put((a + b) / 2, w, y1 - t / 2, t); put(a + t / 2, t, (y0 + y1) / 2, hh); put(b - t / 2, t, (y0 + y1) / 2, hh);
    const n = Math.max(1, Math.round(w / 1.3)); for (let i = 1; i < n; i++) put(a + w * i / n, 0.05, (y0 + y1) / 2, hh, 0.07); // big panes are split into lights
    if (w < 2 && hh > 0.7) { if (n === 1) put((a + b) / 2, 0.035, (y0 + y1) / 2, hh, 0.05); put((a + b) / 2, w, (y0 + y1) / 2, 0.035, 0.05); }
  }
  casing(alongX, sx, sz, x0, z0, a, b, y0, y1, d, col) { // painted boards round a window or doorway, with a sill and a capped head
    const m = Mats.plain(col, 0.75), W = 0.11, door = y0 < 0.3, c = (a + b) / 2, w = b - a;
    const put = (c, ww, yy, h, dd = d) => { const lx = alongX ? sx + c : x0, lz = alongX ? z0 : sz + c; this.box(alongX ? ww : dd, h, alongX ? dd : ww, m, lx, yy, lz, { collide: false, cast: false }); };
    for (const x of [a - W / 2, b + W / 2]) put(x, W, (y0 + y1) / 2, y1 - y0);
    put(c, w + W * 2, y1 + 0.07, 0.14); put(c, w + W * 2 + 0.1, y1 + 0.16, 0.04, d + 0.1); if (!door) put(c, w + W * 2 + 0.08, y0 - 0.04, 0.08, d + 0.14);
  }
  corners(x0, z0, x1, z1, h, y, thick, col) { // a corner board wherever two outside walls meet
    const seen = this.ends ||= new Map(), dir = Math.abs(z1 - z0) < 1e-3 ? 'x' : 'z';
    for (const [x, z] of [[x0, z0], [x1, z1]]) { const k = `${x.toFixed(2)},${z.toFixed(2)},${y}`, was = seen.get(k); if (!was) { seen.set(k, dir); continue; } if (was === dir || was === 'done') continue; seen.set(k, 'done'); this.box(thick + 0.09, h, thick + 0.09, Mats.plain(col, 0.75), x, y + h / 2, z, { collide: false, cast: false }); }
  }
  chimney(x, y0, z, top, { w = 0.62, col = 0x8a4a38 } = {}) { // brick stack, stepped cap and clay pot
    const h = top - y0; this.box(w, h, w, Mats.brick(col), x, y0 + h / 2, z, { collide: false }); this.box(w + 0.14, 0.1, w + 0.14, Mats.concrete(0x9a958c), x, top - 0.02, z, { collide: false }); this.box(w + 0.07, 0.1, w + 0.07, Mats.brick(col), x, top - 0.12, z, { collide: false });
    this.cyl(0.13, 0.16, 0.34, Mats.plain(0x9c5a3c, 0.9), x, top + 0.18, z, { seg: 8 });
  }
  shutters(x, y, z, w, h, col) { const m = Mats.siding(col), t = Mats.plain(col, 0.8); for (const s of [-1, 1]) { const cx = x + s * (w / 2 + 0.3); this.box(0.34, h + 0.1, 0.05, m, cx, y, z, { collide: false, cast: false, tile: 1 }); for (const e of [-1, 1]) this.box(0.34, 0.07, 0.07, t, cx, y + e * (h / 2), z, { collide: false, cast: false }); } }
  window(w, h, x, y, z, col = 0xece6d8) { // a window on a solid wall facing +z
    this.box(w, h, 0.05, Mats.glass(), x, y, z, { collide: false, cast: false }).renderOrder = 2; this.box(w, h, 0.03, Mats.plain(0x1c2024, 0.5), x, y, z - 0.02, { collide: false, cast: false });
    this.frame(true, 0, z, x, z, x - w / 2, x + w / 2, y - h / 2, y + h / 2, 0.1); this.casing(true, 0, z, x, z, x - w / 2, x + w / 2, y - h / 2, y + h / 2, 0.16, col);
  }
  panelDoor(w, h, x, z, col, collide = false) { // a proper six-panel front door with a knob
    this.box(w, h, 0.07, Mats.paint(col), x, h / 2, z, { collide }); const d = Mats.plain(new THREE.Color(col).multiplyScalar(0.62).getHex(), 0.7);
    for (const sx of [-1, 1]) for (const [y, ph] of [[0.19, 0.24], [0.5, 0.26], [0.82, 0.2]]) this.box(w * 0.32, h * ph, 0.02, d, x + sx * w * 0.21, h * y, z + 0.035, { collide: false, cast: false });
    this.mesh(new THREE.SphereGeometry(0.035, 8, 6), Mats.plain(0xc8a04a, 0.3, 0.9), x + w * 0.4, h * 0.47, z + 0.08, { cast: false });
  }
  porch(x, z, w, d, { y = 0, h = 2.5, roof = null, wood = 0x8a6a48, trim = 0xece6d8, steps = true } = {}) { // deck, posts, rail, steps and its own little roof, out along +z
    const T = Mats.plain(trim, 0.75), off = { collide: false }, P = Mats.planks(wood), no = { collide: false, cast: false }, fz = z + d - 0.1;
    this.box(w, 0.14, d, P, x, y - 0.05, z + d / 2, { collide: false, walk: true }); this.box(w, 0.5, 0.06, P, x, y - 0.36, z + d - 0.05, no);
    if (steps) for (let i = 1; i < 3; i++) this.box(1.5, 0.12, 0.34, P, x, y - 0.05 - i * 0.14, z + d + 0.17 + (i - 1) * 0.32, no);
    for (const s of [-1, 1]) { this.box(0.13, h, 0.13, T, x + s * (w / 2 - 0.1), y + h / 2, fz, off); this.box(0.2, 0.12, 0.2, T, x + s * (w / 2 - 0.1), y + 0.08, fz, no); this.box(0.2, 0.1, 0.2, T, x + s * (w / 2 - 0.1), y + h - 0.05, fz, no);
      const gap = 0.85, rw = w / 2 - 0.1 - gap; if (rw > 0.3) { const cx = x + s * (gap + rw / 2); for (const yy of [0.18, 0.92]) this.box(rw, 0.06, 0.07, T, cx, y + yy, fz, no); const n = Math.floor(rw / 0.16); for (let i = 0; i < n; i++) this.box(0.035, 0.7, 0.035, T, cx - rw / 2 + (i + 0.5) * rw / n, y + 0.55, fz, no); }
      for (const yy of [0.18, 0.92]) this.box(0.07, 0.06, d - 0.2, T, x + s * (w / 2 - 0.1), y + yy, z + d / 2, no); }
    this.box(w, 0.18, 0.1, T, x, y + h + 0.05, fz, no); const r = this.box(w + 0.4, 0.1, d + 0.45, roof || Mats.shingles(0x4a3f3a), x, y + h + 0.36, z + d / 2 + 0.08, off); r.rotation.x = 0.2;
  }
  floor(x0, z0, x1, z1, y, mat, { thick = 0.2, tile = 2 } = {}) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const m = this.box(w, thick, d, mat, cx, y - thick / 2, cz, { collide: false, cast: false, tile });
    const [x, z] = this.world(cx, cz); this.phys.addFloor({ x, z, hx: w / 2, hz: d / 2, rot: this.o.rot, top: this.o.y + y });
    // solid block under the floor so terrain bumps don't poke through
    return m;
  }
  foundation(x0, z0, x1, z1, depth = 3, y = 0) { const w = x1 - x0, d = z1 - z0; this.box(w, depth, d, Mats.concrete(0x8c8a85), (x0 + x1) / 2, y - depth / 2 - 0.19, (z0 + z1) / 2, { collide: false, cast: false }); }
  interior(x0, z0, x1, z1, y0, y1, name, floor = 'wood', extra = {}) {
    const [x, z] = this.world((x0 + x1) / 2, (z0 + z1) / 2);
    return this.phys.addInterior({ x, z, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, rot: this.o.rot, y0: this.o.y + y0, y1: this.o.y + y1, name, floor, ...extra });
  }
  roofGable(x0, z0, x1, z1, baseY, peak, mat, { alongX = true, over = 0.5, gableMat = null } = {}) {
    // ridge runs along X if alongX
    const w = x1 - x0 + over * 2, d = z1 - z0 + over * 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const span = alongX ? d : w, len = alongX ? w : d; const slope = Math.hypot(span / 2, peak), ang = Math.atan2(peak, span / 2);
    for (const s of [-1, 1]) {
      const m = this.mesh(boxGeo(alongX ? len : 0.15, 0.15, alongX ? 0.15 : len, 2), mat, 0, 0, 0);
      m.geometry = boxGeo(alongX ? len : slope, 0.18, alongX ? slope : len, 2);
      if (alongX) { m.position.set(cx, baseY + peak / 2, cz + s * span / 4); m.rotation.x = s * ang; }
      else { m.position.set(cx + s * span / 4, baseY + peak / 2, cz); m.rotation.z = -s * ang; }
    }
    { const T = Mats.plain(0xe4ded0, 0.75), no = { collide: false, cast: false }; const put = (l, h, t, u, y, v, rot = 0) => { const m = alongX ? this.box(l, h, t, T, cx + u, y, cz + v, no) : this.box(t, h, l, T, cx + v, y, cz + u, no); if (rot) m.rotation[alongX ? 'x' : 'z'] = rot; return m; };
      for (const s of [-1, 1]) { put(len, 0.2, 0.05, 0, baseY - 0.03, s * (span / 2)); // eaves
        for (const e of [-1, 1]) { const m = alongX ? this.box(0.06, 0.24, slope + 0.05, T, cx + e * len / 2, baseY + peak / 2, cz + s * span / 4, no) : this.box(slope + 0.05, 0.24, 0.06, T, cx + s * span / 4, baseY + peak / 2, cz + e * len / 2, no); if (alongX) m.rotation.x = s * ang; else m.rotation.z = -s * ang; } }
      if (alongX) this.box(len + 0.04, 0.1, 0.34, mat, cx, baseY + peak + 0.08, cz, no); else this.box(0.34, 0.1, len + 0.04, mat, cx, baseY + peak + 0.08, cz, no); }
    // gable triangles
    const gm = gableMat || mat; const tri = new THREE.Shape(); tri.moveTo(-span / 2 + over, 0); tri.lineTo(span / 2 - over, 0); tri.lineTo(0, peak - 0.05); tri.lineTo(-span / 2 + over, 0);
    const tg = new THREE.ShapeGeometry(tri); { const u = tg.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 2, u.getY(i) / 2); }
    for (const s of [-1, 1]) {
      const m = this.mesh(tg, gm, 0, 0, 0); m.material.side = THREE.DoubleSide;
      if (alongX) { m.position.set(cx + s * (len / 2 - over), baseY, cz); m.rotation.y = Math.PI / 2; }
      else { m.position.set(cx, baseY, cz + s * (len / 2 - over)); }
    }
  }
  sign(text, w, h, lx, ly, lz, opts = {}, ry = 0) {
    const t = Tex.sign(text, opts); const front = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: opts.glow ? 0xffffff : 0x000000, emissiveMap: opts.glow ? t : null, emissiveIntensity: opts.glow ? 0.0 : 0 });
    const side = Mats.plain(opts.frame || 0x2a2a2a);
    const m = this.mesh(boxGeo(w, h, 0.12, 0), [side, side, side, side, front, side], lx, ly, lz, { ry, cast: true });
    if (opts.glow) (this.game.glowSigns ||= []).push(front);
    return m;
  }
  plane(w, h, mat, lx, ly, lz, ry = 0) { const m = this.mesh(new THREE.PlaneGeometry(w, h), mat, lx, ly, lz, { ry, cast: false }); return m; }
}

// Sliding automatic glass doors (store entrances)
export function storefront(b, w, d, H) { // cornice, parapet cap, corner piers, a knee wall, sign lamps and roof plant: shared by every shop
  const dk = Mats.plain(0x2e2a26, 0.7), cr = Mats.plain(0xe4ded0, 0.75), no = { collide: false, cast: false };
  b.box(w + 0.8, 0.12, 0.5, dk, 0, H + 1.74, d / 2 + 0.15, no); b.box(w + 0.7, 0.1, 0.42, cr, 0, H + 1.63, d / 2 + 0.17, no); b.box(w + 0.7, 0.14, 0.42, cr, 0, H + 0.2, d / 2 + 0.17, no);
  for (const s of [-1, 1]) { b.box(0.42, H + 0.1, 0.42, Mats.brick(0x8a5240), s * (w / 2 - 0.02), H / 2, d / 2 + 0.03, no); b.box(0.52, 0.3, 0.52, Mats.concrete(0x9a958c), s * (w / 2 - 0.02), 0.12, d / 2 + 0.03, no); b.box(0.3, 1.36, d + 0.5, dk, s * (w / 2 + 0.16), H + 0.57, 0, no); }
  b.box(w + 0.5, 1.36, 0.3, dk, 0, H + 0.57, -d / 2 - 0.16, no);
  const n = Math.max(2, Math.round(w / 4)); for (let i = 0; i < n; i++) { const x = (i + 0.5) * w / n - w / 2; b.box(0.04, 0.04, 0.7, dk, x, H + 1.95, d / 2 + 0.5, no); b.mesh(new THREE.ConeGeometry(0.15, 0.16, 10, 1, true), dk, x, H + 1.88, d / 2 + 0.85, { cast: false }); b.mesh(new THREE.SphereGeometry(0.06, 6, 5), Mats.emissive(0xffe2b0, 1.2), x, H + 1.83, d / 2 + 0.85, { cast: false }); }
  const st = Mats.metal2 ? Mats.metal2(0x9aa0a4) : Mats.metal(0x9aa0a4); b.box(1.5, 0.95, 1.2, st, w * 0.22, H + 0.75, -d * 0.18, no); b.cyl(0.42, 0.42, 0.06, dk, w * 0.22, H + 1.25, -d * 0.18, { seg: 14 }); b.cyl(0.13, 0.13, 0.9, st, -w * 0.25, H + 0.7, -d * 0.2, { seg: 8 }); b.cyl(0.22, 0.13, 0.12, st, -w * 0.25, H + 1.2, -d * 0.2, { seg: 8 });
}

export class SlidingDoor {
  constructor(b, lx, lz, width, height, { alongX = true } = {}) {
    this.b = b; this.open = 0; this.width = width; this.panels = []; this.pos = b.worldV(lx, 0, lz);
    const pw = width / 2;
    const frameM = Mats.plain(0x2a2a2a, 0.4, 0.5);
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(lx + (alongX ? s * pw / 2 : 0), 0, lz + (alongX ? 0 : s * pw / 2)); b.group.add(g);
      const glass = new THREE.Mesh(boxGeo(alongX ? pw : 0.05, height - 0.1, alongX ? 0.05 : pw, 0), Mats.glass()); glass.position.y = height / 2; glass.renderOrder = 2; g.add(glass);
      const fr = new THREE.Mesh(boxGeo(alongX ? pw : 0.08, 0.1, alongX ? 0.08 : pw, 0), frameM); fr.position.y = 0.05; g.add(fr);
      const fr2 = fr.clone(); fr2.position.y = height - 0.05; g.add(fr2);
      const handle = new THREE.Mesh(boxGeo(0.04, 0.5, 0.04, 0), frameM); handle.position.set(alongX ? -s * (pw / 2 - 0.1) : 0, 1.0, alongX ? 0 : -s * (pw / 2 - 0.1)); g.add(handle);
      this.panels.push({ g, s, base: g.position.clone() });
    }
    this.alongX = alongX;
    this.col = b.collider(lx, height / 2, lz, alongX ? width : 0.3, height, alongX ? 0.3 : width);
    this.locked = false; this.chime = false;
  }
  update(dt, agents) {
    let near = false; if (!this.locked) for (const a of agents) if (a && Math.hypot(a.x - this.pos.x, a.z - this.pos.z) < 3.2) { near = true; break; }
    const prev = this.open;
    this.open = Math.max(0, Math.min(1, this.open + (near ? dt * 2.2 : -dt * 1.6)));
    if (prev === 0 && this.open > 0 && this.onOpen) this.onOpen();
    for (const p of this.panels) { const off = p.s * this.open * this.width * 0.48; p.g.position.set(p.base.x + (this.alongX ? off : 0), p.base.y, p.base.z + (this.alongX ? 0 : off)); }
    this.col.enabled = this.open < 0.7;
  }
}

// Hinged door: press E to open/close
export class HingedDoor {
  constructor(b, lx, lz, width, height, { alongX = true, mat = null, flip = false, locked = false, name = 'Door' } = {}) {
    this.b = b; this.isOpen = false; this.angle = 0; this.locked = locked;
    const pivot = new THREE.Group(); pivot.position.set(lx - (alongX ? width / 2 : 0), 0, lz - (alongX ? 0 : width / 2)); b.group.add(pivot);
    const leaf = new THREE.Mesh(boxGeo(alongX ? width : 0.06, height, alongX ? 0.06 : width, 1), mat || Mats.wood(0x6a4a30)); leaf.position.set(alongX ? width / 2 : 0, height / 2, alongX ? 0 : width / 2); leaf.castShadow = true; pivot.add(leaf);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), Mats.plain(0xb89a55, 0.3, 0.8)); knob.position.set(alongX ? width - 0.1 : 0.06, 1.0, alongX ? 0.06 : width - 0.1); pivot.add(knob);
    const k2 = knob.clone(); k2.position.set(alongX ? width - 0.1 : -0.06, 1.0, alongX ? -0.06 : width - 0.1); pivot.add(k2);
    this.pivot = pivot; this.flip = flip ? -1 : 1;
    this.col = b.collider(lx, height / 2, lz, alongX ? width : 0.2, height, alongX ? 0.2 : width);
    b.game.interact?.add(leaf, { prompt: () => (this.locked ? `${name} (locked)` : `${this.isOpen ? 'Close' : 'Open'} ${name.toLowerCase()}`), action: () => this.toggle(), range: 2.6 });
    (b.game.doors ||= []).push(this);
  }
  toggle() { if (this.locked) { this.b.game.audio?.knock(); return; } this.isOpen = !this.isOpen; this.b.game.audio?.door(this.isOpen); }
  update(dt) { const t = this.isOpen ? -1.6 * this.flip : 0; this.angle += (t - this.angle) * Math.min(1, dt * 6); this.pivot.rotation.y = this.angle; this.col.enabled = Math.abs(this.angle) < 0.3; }
}
