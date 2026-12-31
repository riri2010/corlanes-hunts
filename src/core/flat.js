// The drawing list. three.js walks every object in the scene each frame (some 7,000 here) to find the 60 or so worth drawing. This keeps that answer ready instead:
// the scene is cut into records (one per model, building or patch of land), each remembers what it has to draw and which of its joints lead there, and only
// a slice of the records is looked at again each frame, so all of them within REFRESH seconds (SLOW for things that belong to a place: buildings, furniture, land). A moving model that is shown or hidden is noticed at once.
// Between looks only the things on the list are moved, and only if they did move.
import * as THREE from 'three';
import { DRAW } from './rig.js';

const REFRESH = 0.12, SLOW = 0.3, HOLD = 24, EMPTY = [];
const eyeMask = new THREE.Layers(); let made = 0;

class Rec { constructor(root) { this.root = root; this.hold = null; this.vis = false; this.live = false; this.objs = EMPTY; this.nodes = EMPTY; this.busy = true; this.n = made++; this.stamp = 0; this.at = -1; } }
class Node { constructor(o) { this.o = o; this.up = null; this.moved = false; this.x = this.y = this.z = this.a = this.b = this.c = this.d = this.i = this.j = this.k = NaN; } }
const nodeOf = (o) => o._fn || (o._fn = new Node(o));

// moves one joint if it changed. force: what it hangs on has moved
function settle(n, force) {
  const o = n.o; let go = force;
  if (o.matrixAutoUpdate) {
    const p = o.position, q = o.quaternion, s = o.scale;
    if (n.x !== p.x || n.y !== p.y || n.z !== p.z || n.a !== q.x || n.b !== q.y || n.c !== q.z || n.d !== q.w || n.i !== s.x || n.j !== s.y || n.k !== s.z) {
      n.x = p.x; n.y = p.y; n.z = p.z; n.a = q.x; n.b = q.y; n.c = q.z; n.d = q.w; n.i = s.x; n.j = s.y; n.k = s.z; o.matrix.compose(p, q, s); go = true;
    }
  } else if (o.matrixWorldNeedsUpdate) go = true;
  if (go) { if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); o.matrixWorldNeedsUpdate = false; if (o.isSkinnedMesh && o.bindMode === THREE.AttachedBindMode) o.bindMatrixInverse.copy(o.matrixWorld).invert(); } // (three.js does that last bit in its own walk: without it monsters are drawn far from where they are)
  return (n.moved = go);
}

let objs, nodes, bones; // of the record being looked at
function walk(o, up) {
  if (!o.visible) return false; const n = nodeOf(o); n.up = up; settle(n, true);
  const at = nodes.length; nodes.push(n); let need = o.isLight === false || o._want === true || o.isBone === true;
  if ((o.isMesh || o.isSprite || o.isPoints || o.isLine || o.isLight) && !o._skip && o.layers.test(eyeMask)) { objs.push(o); need = true; }
  const ch = o._lazy && o._short ? o._short() : o.children; for (let i = 0; i < ch.length; i++) if (walk(ch[i], n)) need = true;
  if (!need) nodes.length = at; // nothing to draw below here
  return need;
}

// the four sides of what the camera sees, as planes through its eye, and how far it sees
const S = new Float64Array(16); let ex = 0, ey = 0, ez = 0, fx = 0, fy = 0, fz = 0, far = 0;
function aim(cam) {
  const e = cam.matrixWorld.elements, p = cam.projectionMatrix.elements, a = 1 / p[0], b = 1 / p[5]; ex = e[12]; ey = e[13]; ez = e[14]; fx = -e[8]; fy = -e[9]; fz = -e[10]; far = cam.far;
  const put = (k, x, y, z) => { const l = 1 / Math.hypot(x, y, z); x *= l; y *= l; z *= l; S[k] = e[0] * x + e[4] * y + e[8] * z; S[k + 1] = e[1] * x + e[5] * y + e[9] * z; S[k + 2] = e[2] * x + e[6] * y + e[10] * z; };
  put(0, 1, 0, -a); put(4, -1, 0, -a); put(8, 0, 1, -b); put(12, 0, -1, -b);
}
function inView(o) {
  let s = o.boundingSphere; if (s === undefined || s === null) { const g = o.geometry; if (!g || o.isSprite) return true; s = g.boundingSphere; if (s === null) { g.computeBoundingSphere(); s = g.boundingSphere; } }
  const m = o.matrixWorld.elements, c = s.center, x = m[0] * c.x + m[4] * c.y + m[8] * c.z + m[12] - ex, y = m[1] * c.x + m[5] * c.y + m[9] * c.z + m[13] - ey, z = m[2] * c.x + m[6] * c.y + m[10] * c.z + m[14] - ez;
  const r = s.radius * Math.sqrt(Math.max(m[0] * m[0] + m[1] * m[1] + m[2] * m[2], m[4] * m[4] + m[5] * m[5] + m[6] * m[6], m[8] * m[8] + m[9] * m[9] + m[10] * m[10])), d = x * fx + y * fy + z * fz;
  if (d < -r || d > far + r) return false; for (let k = 0; k < 16; k += 4) if (S[k] * x + S[k + 1] * y + S[k + 2] * z < -r) return false; return true;
}

export class Flat {
  constructor(scene, camera) {
    this.scene = scene; this.camera = camera; this.list = []; this.recs = []; this.top = []; this.rest = []; this.a = { i: 0 }; this.b = { i: 0 }; this.active = []; this.fresh = true; this.holds = []; this.byRoot = new Map(); this.stamp = 0; this.at = 0; this.n = 0; this.age = 1e9; this.kids = -1;
    let kids = scene.children; const me = this; // three.js asks the scene for its children: while drawing it gets the list
    Object.defineProperty(scene, 'children', { configurable: true, get() { return DRAW.flat ? me.list : kids; }, set(v) { kids = v; } });
    eyeMask.mask = camera.layers.mask;
  }
  // which records are there? Groups with many children are cut up further
  sync() {
    const st = ++this.stamp, recs = [], holds = [], byRoot = this.byRoot;
    const visit = (o, hold) => { for (const c of o.children) {
      if (c !== this.camera && (c._hold || (c.children.length > HOLD && !c._lazy && !c.isMesh && !c.userData.mergedRig && !c.isBone))) { c._hold = true; const h = c._fh || (c._fh = { o: c, hold: null, vis: false, moved: false, len: 0, node: nodeOf(c) }); h.hold = hold; h.len = c._short ? -1 : c.children.length; holds.push(h); visit(c, h); continue; }
      let r = byRoot.get(c); if (!r) byRoot.set(c, (r = new Rec(c))); r.hold = hold; r.stamp = st; recs.push(r);
    } };
    visit(this.scene, null); this.recs = recs; this.top = recs.filter((r) => r.hold === null); this.rest = recs.filter((r) => r.hold !== null); this.fresh = true; this.holds = holds; this.kids = this.scene.children.length; this.age = 0;
    if (byRoot.size > recs.length + 40) for (const [k, r] of byRoot) if (r.stamp !== st) byRoot.delete(k);
  }
  some(L, at, share) { // look at the next few
    const N = L.length; let again = false; for (let k = Math.min(N, Math.ceil(N * Math.min(1, share))); k > 0; k--) { if (at.i >= N) at.i = 0; const r = L[at.i++], had = r.live; this.peek(r); if (r.live !== had) again = true; } return again;
  }
  peek(r) { r.vis = r.root.visible; r.at = this.n; if (r.vis && (r.hold === null || r.hold.vis)) { this.look(r); r.live = r.objs.length > 0 || r.nodes.length > 0; } else r.live = false; }
  look(r) {
    r.objs = objs = r.objs === EMPTY ? [] : r.objs; r.nodes = nodes = r.nodes === EMPTY ? [] : r.nodes; objs.length = nodes.length = 0; walk(r.root, null);
    for (let i = 0; i < objs.length; i++) leaf(objs[i]);
  }
  stale() {
    if (this.age > 2 || this.scene.children.length !== this.kids) return true;
    for (const h of this.holds) { const o = h.o; if (o._short ? o._slimT <= 0 : o.children.length !== h.len) return true; } return false;
  }
  // before the picture is made: list = what to draw, all of it in its place
  prepare(dt) {
    const cam = this.camera; this.n++; this.age += dt; eyeMask.mask = cam.layers.mask;
    DRAW.on = true; if (this.stale()) this.sync();
    cam.updateMatrix(); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); aim(cam);
    for (const h of this.holds) { h.vis = h.o.visible && (!h.hold || h.hold.vis); h.moved = h.vis ? settle(h.node, !!h.hold?.moved) : h.moved; }
    const list = this.list, now = this.n; let m = 0, again = this.some(this.top, this.a, dt / REFRESH); again = this.some(this.rest, this.b, dt / SLOW) || again; const recs = this.recs, N = recs.length;
    for (const r of this.top) if (r.root.visible !== r.vis && r.at !== now) { this.peek(r); again = true; }
    if (again || this.fresh) { this.fresh = false; let n = 0; const A = this.active; for (let k = 0; k < N; k++) if (recs[k].live) A[n++] = recs[k]; A.length = n; }
    for (const r of this.active) {
      if (r.hold !== null && !r.hold.vis || !r.root.visible) continue;
      if (r.at !== now && (r.hold === null || r.busy || (now + r.n & 3) === 0)) { const L = r.nodes, H = r.hold !== null && r.hold.moved; let go = false; for (let i = 0; i < L.length; i++) { const q = L[i]; if (settle(q, q.up === null ? H || q.o === cam : q.up.moved)) go = true; } if (r.hold !== null) r.busy = go; } // furniture that stands still is only asked now and then; a door that starts to move is followed from then on
      const O = r.objs; for (let i = 0; i < O.length; i++) if (!O[i].frustumCulled || inView(O[i])) list[m++] = O[i];
    }
    list.length = m;
  }
}
// things on the list are drawn by themselves: while drawing they have no children
function leaf(o) {
  if (o._leaf || (!o.children.length && !o._short)) return; o._leaf = true; if (o._short) return; let kids = o.children;
  Object.defineProperty(o, 'children', { configurable: true, get() { return DRAW.flat ? EMPTY : kids; }, set(v) { kids = v; } });
}
