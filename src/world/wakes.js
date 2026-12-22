// Foam and spray on the water: ripple rings, churned wakes and splashes. Two draw calls for all of it.
import * as THREE from 'three';

const N = 72, D = 360, _m = new THREE.Matrix4();
function foam() { // left half: a broken ring of foam, right half: a churned patch
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const dot = (px, py, rad, a) => { const g = x.createRadialGradient(px, py, 0, px, py, rad); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, 6.3); x.fill(); };
  for (let i = 0; i < 420; i++) { const a = r() * 6.2832, gap = 0.5 + 0.5 * Math.sin(a * 5 + 1) * Math.sin(a * 3), d = 47 + (r() - 0.5) * 14 * (0.5 + r()); if (r() < 0.25 + gap * 0.75) dot(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1.5 + r() * 5, 0.16 + r() * 0.25); }
  for (let i = 0; i < 200; i++) { const a = r() * 6.2832, d = 34 + (r() - 0.5) * 10; dot(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1 + r() * 2.5, 0.12); }
  for (let i = 0; i < 520; i++) { const a = r() * 6.2832, d = Math.sqrt(r()) * 50; dot(192 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1.5 + r() * 6 * (1 - d / 70), (0.08 + r() * 0.24) * (1.1 - d / 56)); }
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; return t;
}
export class Wakes {
  constructor(scene) {
    this.list = Array.from({ length: N }, () => ({ t: 0, life: 1 })); this.i = 0; this.live = 0;
    const geo = new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2); this.fade = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); geo.setAttribute('aFade', this.fade);
    const mat = this.mat = new THREE.MeshBasicMaterial({ map: foam(), transparent: true, depthWrite: false });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFade; varying float vOp;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2(uv.x * 0.5 + aFade.y * 0.5, uv.y); vOp = aFade.x;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOp;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vOp;');
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, N); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'wakes'; scene.add(this.mesh);
    // spray
    this.drops = Array.from({ length: D }, () => ({ t: 0 })); this.di = 0; const g = this.dgeo = new THREE.BufferGeometry(); this.dpos = new THREE.BufferAttribute(new Float32Array(D * 3), 3); this.dop = new THREE.BufferAttribute(new Float32Array(D * 2), 2); g.setAttribute('position', this.dpos); g.setAttribute('aDrop', this.dop);
    this.dmat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uDay: { value: 1 }, uH: { value: 600 } }, vertexShader: 'attribute vec2 aDrop; varying float vA; uniform float uH; void main(){ vA = aDrop.x; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(90.0, aDrop.y * uH / max(0.5, -p.z)); }', fragmentShader: 'varying float vA; uniform float uDay; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.15, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.9, 0.95, 1.0) * uDay, a); }' });
    this.points = new THREE.Points(g, this.dmat); this.points.frustumCulled = false; this.points.visible = false; scene.add(this.points);
  }
  // patch: churned water instead of a ring
  spawn(x, y, z, s0, s1, life, op = 0.5, patch = false) { const w = this.list[this.i++ % N]; w.x = x; w.y = y + 0.04 + (this.i % 7) * 0.004; w.z = z; w.t = w.life = life; w.s0 = s0; w.s1 = s1; w.op = Math.min(1, op * 1.5); w.patch = patch ? 1 : 0; w.a = Math.random() * 6.28; this.live = Math.max(this.live, life); }
  // a burst of spray thrown up from the water. size: metres high, roughly
  burst(x, y, z, size = 2, n = 40) {
    n = Math.min(D, Math.round(n * 1.4));
    for (let i = 0; i < n; i++) { const d = this.drops[this.di++ % D], a = Math.random() * 6.28, r = Math.random(), up = Math.sqrt(2 * 9.8 * size) * (0.45 + Math.random() * 0.6), out = Math.sqrt(size) * (0.4 + r * 1.5); d.x = x + Math.cos(a) * size * 0.25 * r; d.y = y; d.z = z + Math.sin(a) * size * 0.25 * r; d.vx = Math.cos(a) * out; d.vz = Math.sin(a) * out; d.vy = up; d.y0 = y; const mist = i % 6 === 0; d.s = (mist ? 0.5 + Math.random() * 0.5 : 0.02 + Math.random() * 0.06) * Math.sqrt(size); d.t = 3; d.o = mist ? 0.16 : 0.45 + Math.random() * 0.5; }
    this.wet = 3;
  }
  update(dt, day = 1, h = 600) {
    if (this.live > 0) {
      this.live -= dt; let k = 0; for (const w of this.list) {
        if (w.t <= 0) continue; w.t -= dt; if (w.t <= 0) continue; const q = 1 - w.t / w.life, s = w.s0 + (w.s1 - w.s0) * Math.sqrt(q), c = Math.cos(w.a) * s, n = Math.sin(w.a) * s;
        _m.set(c, 0, n, w.x, 0, 1, 0, w.y, -n, 0, c, w.z, 0, 0, 0, 1); this.mesh.setMatrixAt(k, _m); this.fade.setXY(k, w.op * (1 - q) * Math.min(1, q * 8 + 0.3), w.patch); k++;
      }
      this.mesh.count = k; this.mesh.visible = k > 0; this.mesh.instanceMatrix.needsUpdate = this.fade.needsUpdate = true; this.mat.color.setScalar(0.12 + 0.88 * day);
    } else this.mesh.visible = false;
    if (this.wet > 0) {
      this.wet -= dt; let any = false; for (let i = 0; i < D; i++) { const d = this.drops[i]; if (d.t > 0) { d.t -= dt; d.vy -= 9.8 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.y < d.y0 - 0.1) d.t = 0; any = true; this.dpos.setXYZ(i, d.x, d.y, d.z); this.dop.setXY(i, d.t > 0 ? d.o : 0, d.s); } else this.dop.setXY(i, 0, 0); }
      this.points.visible = any; this.dpos.needsUpdate = this.dop.needsUpdate = true; this.dmat.uniforms.uDay.value = 0.15 + 0.85 * day; this.dmat.uniforms.uH.value = h;
    } else this.points.visible = false;
  }
}
