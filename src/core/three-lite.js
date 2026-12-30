// What the rest of the game gets when it imports 'three' (see the import map in index.html): the real library, with two changes that suit
// a small graphics chip. Every lit material uses the cheap shader in lite.js, and round shapes are made with far fewer sides.
export * from 'three-core';
import * as C from 'three-core';
import './lite.js';

const TAU = Math.PI * 2, part = (a) => Math.max(0.3, Math.min(1, (a ?? TAU) / TAU));
// how many sides something this big deserves
const sides = (r) => (r < 0.02 ? 4 : r < 0.09 ? 5 : r < 0.3 ? 7 : r < 0.8 ? 9 : r < 3 ? 12 : r < 12 ? 18 : 28);
const cut = (asked, r, arc) => Math.max(3, Math.min(asked, Math.ceil(sides(Math.abs(r)) * part(arc))));

export class CylinderGeometry extends C.CylinderGeometry {
  constructor(rt = 1, rb = 1, h = 1, rs = 32, hs = 1, open = false, t0 = 0, tl = TAU) { super(rt, rb, h, cut(rs, Math.max(rt, rb), tl), Math.min(hs, 6), open, t0, tl); }
}
export class ConeGeometry extends C.ConeGeometry {
  constructor(r = 1, h = 1, rs = 32, hs = 1, open = false, t0 = 0, tl = TAU) { super(r, h, cut(rs, r, tl), Math.min(hs, 6), open, t0, tl); }
}
export class SphereGeometry extends C.SphereGeometry {
  constructor(r = 1, ws = 32, hs = 16, p0 = 0, pl = TAU, t0 = 0, tl = Math.PI) { if (r > 100) super(r, ws, hs, p0, pl, t0, tl); else super(r, cut(ws, r * 0.8, pl), Math.max(3, Math.min(hs, Math.ceil(sides(r * 0.8) * 0.75 * Math.max(0.5, tl / Math.PI)))), p0, pl, t0, tl); }
}
export class CapsuleGeometry extends C.CapsuleGeometry {
  constructor(r = 1, len = 1, cs = 4, rs = 8) { super(r, len, Math.min(cs, r < 0.05 ? 1 : 2), cut(rs, r)); }
}
export class TorusGeometry extends C.TorusGeometry {
  constructor(r = 1, tube = 0.4, rs = 12, ts = 48, arc = TAU) { super(r, tube, Math.min(rs, tube < 0.03 ? 3 : 5), Math.max(3, Math.min(ts, Math.ceil(Math.max(8, sides(r) * 1.35) * part(arc)))), arc); }
}
export class CircleGeometry extends C.CircleGeometry {
  constructor(r = 1, s = 32, t0 = 0, tl = TAU) { super(r, r > 20 ? s : cut(s, r * 2, tl), t0, tl); }
}
export class RingGeometry extends C.RingGeometry {
  constructor(a = 0.5, b = 1, ts = 32, ps = 1, t0 = 0, tl = TAU) { super(a, b, Math.min(ts, Math.max(8, cut(ts, b * 2, tl))), ps, t0, tl); }
}
export class LatheGeometry extends C.LatheGeometry {
  constructor(pts, s = 12, p0 = 0, pl = TAU) { super(pts, s === undefined ? 12 : cut(s, Math.max(...pts.map((p) => Math.abs(p.x))), pl), p0, pl); }
}
export class TubeGeometry extends C.TubeGeometry {
  constructor(path, ts = 64, r = 1, rs = 8, closed = false) { super(path, Math.min(ts, 24), r, Math.min(rs, r < 0.03 ? 3 : 5), closed); }
}
export class IcosahedronGeometry extends C.IcosahedronGeometry { constructor(r = 1, d = 0) { super(r, Math.min(d, 1)); } }
