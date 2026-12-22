// Soft shadows under everything that moves, so nothing looks like it's floating. One draw call for all of them.
import * as THREE from 'three';

const MAX = 96, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _y = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export class GroundShade {
  constructor(game) {
    this.game = game; const N = 64, d = new Uint8Array(N * N * 4); // a soft-edged rounded square
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = Math.abs(x / (N - 1) * 2 - 1), v = Math.abs(y / (N - 1) * 2 - 1), r = Math.pow(u ** 2.7 + v ** 2.7, 1 / 2.7), k = Math.min(1, Math.max(0, (1 - r) / 0.62)); d[(y * N + x) * 4 + 3] = 255 * k * k * (3 - 2 * k); }
    const t = new THREE.DataTexture(d, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    this.mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: 0x05080a, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), this.mat, MAX); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.name = 'groundShade'; game.scene.add(this.mesh);
  }
  put(pos, yaw, hw, hl, off = 0) {
    if (this.n >= MAX) return; const T = this.game.terrain, h = T.heightAt(pos.x, pos.z), wet = T.waterDepth(pos.x, pos.z) > 0.15; if (wet && !off) return; const up = pos.y - h; if (up > 6) return;
    if (Math.abs(up) < 0.45) { T.normalAt(pos.x, pos.z, _n); _p.set(pos.x, Math.max(h, pos.y - 0.1) + 0.04, pos.z); } else { _n.copy(UP); _p.set(pos.x, (off ? h : pos.y) + 0.035, pos.z); }
    const k = Math.max(0.35, 1 - Math.max(0, off ? up : 0) * 0.12); _y.setFromAxisAngle(UP, yaw); _q.setFromUnitVectors(UP, _n).multiply(_y); this.mesh.setMatrixAt(this.n++, _m.compose(_p, _q, _s.set(hw * k, 1, hl * k)));
  }
  update() {
    const g = this.game, cam = g.camera.position, W = g.weather; this.n = 0; const near = (p, r) => { const x = p.x - cam.x, z = p.z - cam.z; return x * x + z * z < r * r; };
    for (const v of g.vehicles.list) if (v.model.visible && !v.isBoat && near(v.pos, 110)) this.put(v.pos, v.yaw, v.def.W * 0.66 + 0.12, v.def.L * 0.58 + 0.12);
    for (const c of g.vehicles.traffic?.cars || []) if (c.m?.g.visible && near(c.pos, 110)) this.put(c.pos, c.yaw, 1.35, 2.9);
    for (const a of g.animals.list) if (a.model.visible && near(a.pos, 90)) { const q = a.S?.q || a.sp?.q || {}, s = a.scale || 1; this.put(a.pos, a.yaw, Math.max(0.3, (q.girth || 0.3) * 1.35) * s, Math.max(0.4, (q.len || 1.2) * 0.62) * s); }
    const man = (o, w = 0.42, l = 0.42) => { if (o && o.pos && o.model?.visible !== false && o.visible !== false && near(o.pos, 60)) this.put(o.pos, o.yaw || 0, w, l); };
    for (const t of g.townsfolk) man(t); man(g.greg); man(g.dale); man(g.hank, 0.3, 0.6); man(g.cash, 0.3, 0.6); for (const d of g.dogs.list || []) man(d, 0.28, 0.55);
    for (const m of [g.bigfoot, g.yeti, g.wendigo, g.skinwalker, g.cocainebear, g.rougarou, g.elilbon]) if (m?.group?.visible && m.pos && near(m.pos, 90)) this.put(m.pos, m.yaw || 0, 0.95, 1.05);
    const P = g.player; if (g.playing && !P.vehicle && !P.swimming) this.put(P.pos, 0, 0.42, 0.42, 1);
    this.mat.opacity = 0.62 - 0.25 * (W.cur.cloud || 0) * W.daylight - 0.22 * W.night; this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.clearUpdateRanges(); this.mesh.instanceMatrix.addUpdateRange(0, this.n * 16); this.mesh.instanceMatrix.needsUpdate = true;
  }
}
