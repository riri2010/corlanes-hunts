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
export const Mats = {
  siding: (c = 0x8a6a48) => M('siding' + c, () => addSeason(surf('siding', c), { autumn: false, snowMin: 0.9, snowMax: 0.99 })),
  logs: (c = 0x9a6c40) => M('logs' + c, () => surf('logs', c, { rough: 0.9 })),
  barn: (c = 0x9a2a1e) => M('barn' + c, () => addSeason(surf('battens', c, { rough: 0.82 }), { autumn: false, snowMin: 0.9, snowMax: 0.99 })),
  barn2: (c = 0x9a2a1e) => M('barn2' + c, () => surf('battens', c, { rough: 0.82, side: THREE.DoubleSide })),
  metal: (c = 0x5d6b5f) => M('metal' + c, () => addSeason(surf('rib', c, { rough: 0.5, metal: 0.25 }), { autumn: false, snowMin: 0.6, snowMax: 0.9 })),
  metal2: (c = 0x5d6b5f) => M('metal2' + c, () => surf('rib', c, { rough: 0.5, metal: 0.25, side: THREE.DoubleSide })),
  shingles: (c = 0x3b3633) => M('shing' + c, () => addSeason(surf('shingles', c, { rough: 0.92 }), { autumn: false, snowMin: 0.3, snowMax: 0.7 })),
  planks: (c = 0x9c7650) => M('planks' + c, () => surf('planks', c, { rough: 0.62, bump: 0.7 })),
  tiles: () => M('tiles', () => new THREE.MeshStandardMaterial({ map: Tex.tiles(), roughness: 0.35 })),
  showroom: () => M('showroom', () => new THREE.MeshStandardMaterial({ map: Tex.tiles(0xe8e6e0, 0xd6d3cc), roughness: 0.15, metalness: 0.05 })),
  concrete: (c = 0x9a9893) => M('conc' + c, () => addSeason(surf('concrete', c, { rough: 0.9, bump: 0 }), { autumn: false, snowAmt: 0.7 })),
  brick: (c = 0x8a4a38) => M('brick' + c, () => addSeason(surf('brick', c, { rough: 0.9 }), { autumn: false, snowMin: 0.9, snowMax: 0.99 })),
  asphalt: () => M('asph', () => { const t = worldTex('asphalt'); t.repeat.set(0.25, 0.25); return addSeason(new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }), { autumn: false, snowAmt: 0.5 }); }), // the picture is 8 m wide, boxes count in 2 m
  gravel: () => M('grav', () => addSeason(new THREE.MeshStandardMaterial({ map: Tex.gravel(), roughness: 1 }), { autumn: false })),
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
      cur = b;
    }
    seg(cur, len, 0, h);
  }
  frame(alongX, sx, sz, x0, z0, a, b, y0, y1, thick) { // window trim
    const m = Mats.plain(0x2b2b2b, 0.5, 0.4), t = 0.08;
    const put = (c, w, yy, hh) => { const lx = alongX ? sx + c : x0, lz = alongX ? z0 : sz + c; this.box(alongX ? w : thick + 0.04, hh, alongX ? thick + 0.04 : w, m, lx, yy, lz, { collide: false, cast: false }); };
    put((a + b) / 2, b - a, y0 + t / 2, t); put((a + b) / 2, b - a, y1 - t / 2, t); put(a + t / 2, t, (y0 + y1) / 2, y1 - y0); put(b - t / 2, t, (y0 + y1) / 2, y1 - y0);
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
    // gable triangles
    const gm = gableMat || mat; const tri = new THREE.Shape(); tri.moveTo(-span / 2 + over, 0); tri.lineTo(span / 2 - over, 0); tri.lineTo(0, peak - 0.05); tri.lineTo(-span / 2 + over, 0);
    const tg = new THREE.ShapeGeometry(tri);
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
