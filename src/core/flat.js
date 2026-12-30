// The drawing list. three.js walks every object in the scene each frame (some 7,000 here) to find the 60 or so worth drawing. This keeps that answer ready instead:
// the scene is cut into records (one per model, building or patch of land), each remembers what it has to draw and which of its joints lead there, and only
// a slice of the records is looked at again each frame, so all of them within REFRESH seconds. A model that is shown or hidden as a whole is noticed at once.
// Between looks only the things on the list are moved, and only if they did move.
import * as THREE from 'three';
import { DRAW } from './rig.js';

const REFRESH = 0.1, HOLD = 24, EMPTY = [];
const eyeMask = new THREE.Layers();
let made = 0;

class Rec { constructor(root) { this.root = root; this.hold = null; this.vis = false; this.objs = EMPTY; this.nodes = EMPTY; this.stamp = 0; this.at = -1; } }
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
  if (go) { if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); o.matrixWorldNeedsUpdate = false; }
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

export class Flat {
  constructor(scene, camera) {
    this.scene = scene; this.camera = camera; this.list = []; this.recs = []; this.holds = []; this.byRoot = new Map(); this.stamp = 0; this.at = 0; this.n = 0; this.age = 1e9; this.kids = -1;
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
    visit(this.scene, null); this.recs = recs; this.holds = holds; this.kids = this.scene.children.length; this.age = 0;
    if (byRoot.size > recs.length + 40) for (const [k, r] of byRoot) if (r.stamp !== st) byRoot.delete(k);
  }
  look(r) {
    r.objs = objs = r.objs === EMPTY ? [] : r.objs; r.nodes = nodes = r.nodes === EMPTY ? [] : r.nodes; objs.length = nodes.length = 0; r.at = this.n; walk(r.root, null);
    for (let i = 0; i < objs.length; i++) leaf(objs[i]);
  }
  stale() {
    if (this.age > 0.7 || this.scene.children.length !== this.kids) return true;
    for (const h of this.holds) { const o = h.o; if (o._short ? o._slimT <= 0 : o.children.length !== h.len) return true; } return false;
  }
  // before the picture is made: list = what to draw, all of it in its place
  prepare(dt) {
    const cam = this.camera; this.n++; this.age += dt; eyeMask.mask = cam.layers.mask;
    DRAW.on = true; if (this.stale()) this.sync();
    cam.updateMatrix(); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    for (const h of this.holds) { h.vis = h.o.visible && (!h.hold || h.hold.vis); h.moved = h.vis ? settle(h.node, !!h.hold?.moved) : h.moved; }
    const recs = this.recs, N = recs.length, share = Math.min(N, Math.ceil(N * Math.min(1, dt / REFRESH))), list = this.list; let from = this.at % N, m = 0; this.at = (from + share) % N;
    for (let k = 0; k < N; k++) {
      const r = recs[k], vis = r.root.visible && (r.hold === null || r.hold.vis), turn = (k - from + N) % N < share;
      if (!vis) { r.vis = false; continue; }
      if (turn || !r.vis) { r.vis = true; this.look(r); } else { const L = r.nodes, H = r.hold !== null && r.hold.moved; for (let i = 0; i < L.length; i++) { const q = L[i]; settle(q, q.up === null ? H || q.o.parent === cam : q.up.moved); } }
      const O = r.objs; for (let i = 0; i < O.length; i++) list[m++] = O[i];
    }
    list.length = m;
  }
}
// things on the list are drawn by themselves: while drawing they have no children
function leaf(o) {
  if (o._leaf || (!o.children.length && !o._short)) return; o._leaf = true; if (o._short) return; let kids = o.children;
  Object.defineProperty(o, 'children', { configurable: true, get() { return DRAW.flat ? EMPTY : kids; }, set(v) { kids = v; } });
}
