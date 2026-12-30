// Loading without stutter later. A shader that is built, or a model that is sent to the graphics card, at the moment it first comes into view
// stops the game for a beat. So all of that happens behind the loading bar:
//   lamps()   every lamp the game will ever use, made first. three.js rebuilds every shader when the number of lamps changes, so it never does
//   begin()   starts building the shaders a finished part of the world needs; the graphics driver works on them while the next part is made
//   finish()  waits for them without freezing the page, moving the bar along
//   upload()  draws everything once into a single pixel, so models and textures are on the card before you turn around and look at them
import * as THREE from 'three';
import { unlist, trackLamps } from './lite.js';

export function lamps(scene, camera) {
  const point = (c, d, k) => { const l = unlist(new THREE.PointLight(c, 0, d, k)); scene.add(l); return l; }, spot = (parent, ...a) => { const l = unlist(new THREE.SpotLight(...a)); parent.add(l, l.target); return l; };
  const L = { pool: Array.from({ length: 8 }, () => point(0xffffff, 20, 1.6)), fire: point(0xff8a3a, 14, 1.6), flash: point(0xffffff, 60, 1.2),
    truck: spot(scene, 0xfff4dd, 0, 90, 0.55, 0.45, 1.2), jeep: spot(scene, 0xfff2cc, 0, 130, 0.55, 0.6, 1.1), head: spot(camera, 0xfff2dd, 0, 45, 0.5, 0.5, 1.3) }; trackLamps(Object.values(L).flat()); for (const l of [L.truck, L.jeep, L.head]) l.target._want = true; /* aimed at: has to be in its place too (core/flat.js) */ return L;
}

// the next frame, or a moment later if the tab is in the background (so loading carries on while you do something else)
export const nextFrame = () => new Promise((r) => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 150); });
const drawable = (o) => !o._skip && (o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material && o.geometry;

// a throwaway copy that shares the model and material (never make a real object the prototype of another one: the browser then treats it as a slow object for good)
function standIn(o) {
  const g = o.geometry, m = o.material; let q;
  if (o.isSkinnedMesh) { q = new THREE.SkinnedMesh(g, m); q.skeleton = o.skeleton; q.bindMatrix = o.bindMatrix; q.bindMatrixInverse = o.bindMatrixInverse; q.boundingSphere = new THREE.Sphere(); }
  else if (o.isInstancedMesh) { q = new THREE.InstancedMesh(g, m, 0); q.instanceMatrix = o.instanceMatrix; q.instanceColor = o.instanceColor; q.count = 1; }
  else if (o.isSprite) q = new THREE.Sprite(m); else if (o.isPoints) q = new THREE.Points(g, m); else if (o.isLineSegments) q = new THREE.LineSegments(g, m); else if (o.isLine) q = new THREE.Line(g, m); else q = new THREE.Mesh(g, m);
  q.matrixAutoUpdate = q.matrixWorldAutoUpdate = q.frustumCulled = false; q.matrixWorld.copy(o.matrixWorld); q.layers.mask = o.layers.mask; return q;
}

export class Warmup {
  constructor(game) { this.g = game; this.known = new Set(); this.sent = new WeakSet(); this.sigs = new Set(); }
  // one stand-in for every different mix of material and model features (three.js would otherwise re-check thousands of objects)
  begin(root) {
    const g = this.g; if (!root) return;
    const reps = []; root.traverse((o) => {
      if (!drawable(o)) return; const A = o.geometry.attributes, k = `${o.isSkinnedMesh ? 's' : ''}${o.isInstancedMesh ? 'i' : ''}${o.instanceColor ? 'c' : ''}${A.color?.itemSize || ''}${A.uv1 ? 'u' : ''}${A.tangent ? 't' : ''}${o.isPoints ? 'p' : ''}`; let fresh = false;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true; /* see-through sheets were drawn twice, with two shaders */ const s = m.uuid + k; if (!this.sigs.has(s)) { this.sigs.add(s); fresh = true; } }
      if (fresh) reps.push(o);
    });
    if (reps.length) try { g.renderer.compile({ traverse: (f) => reps.forEach(f), traverseVisible: () => {} }, g.camera, g.scene); } catch (e) { console.warn('warm-up', e); }
  }
  async finish(step = () => {}, idle = () => false) {
    const R = this.g.renderer, left = new Set(R.info.programs.filter((p) => !this.known.has(p))), total = left.size || 1; let stuck = 0;
    while (left.size) {
      const t = performance.now(); let n = 0;
      for (const p of left) { if (!p.isReady()) continue; p.getUniforms(); p.getAttributes(); this.known.add(p); left.delete(p); n++; if (performance.now() - t > 24) break; }
      while (performance.now() - t < 14 && idle(8)); // the processor has nothing to do meanwhile: finish other loading work
      step(1 - left.size / total); await nextFrame();
      stuck = n ? 0 : stuck || t; if (stuck && performance.now() - stuck > 40000) break; // never get stuck on a driver that won't answer
    }
  }
  // roots: what to send. budget: ms per frame
  async upload(roots, { step = () => {}, budget = 30, near = null } = {}) {
    const g = this.g, R = g.renderer, gl = R.getContext(), S = (this.scene ||= Object.assign(new THREE.Scene(), { matrixWorldAutoUpdate: false })), list = [], L = [g.weather.sun, g.weather.hemi];
    for (const root of roots) root?.traverse((o) => { if (drawable(o) && o.layers.test(g.camera.layers) && !this.sent.has(o)) { this.sent.add(o); list.push(o); } });
    if (near) { const d = new Map(list.map((o) => { const e = o.matrixWorld.elements; return [o, Math.hypot(e[12] - near.x, e[14] - near.z)]; })); list.sort((a, b) => d.get(a) - d.get(b)); }
    const cut = [], one = (o) => { // one triangle of each is enough: everything it is made of gets sent all the same
      const G = o.geometry, r = G.drawRange, k = G.instanceCount; if (r.count !== 3) { cut.push(() => { G.drawRange = r; if (k !== undefined) G.instanceCount = k; }); G.drawRange = { start: 0, count: 3 }; if (k !== undefined) G.instanceCount = 1; }
      return standIn(o); };
    S.environment = g.scene.environment; S.fog = g.scene.fog; const v = R.getViewport(new THREE.Vector4());
    for (let i = 0, n = budget > 20 ? 24 : 4; i < list.length;) {
      const t = performance.now(); S.children = [...L, ...list.slice(i, i + n).map(one)]; R.setViewport(0, 0, 1, 1); R.autoClear = false;
      try { R.render(S, g.camera); } catch (e) { console.warn('warm-up', e); } finally { R.autoClear = true; R.setViewport(v); S.children = []; for (const f of cut.splice(0)) f(); }
      i += n; const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t1 = performance.now(); gl.flush(); // wait until the card has really taken it, so work never piles up behind the picture
      do await nextFrame(); while (gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() - t1 < 4000); gl.deleteSync(f);
      const late = performance.now() - t1, d = Math.max(t1 - t, late > 120 ? late : 0); n = Math.max(2, Math.min(200, Math.round(n * (budget.call ? budget() : budget) / Math.max(d, 1)))); step(Math.min(1, i / list.length));
    }
    return list.length;
  }
}
