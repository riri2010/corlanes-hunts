// Swamp life: cattails and reeds along the shallows, lily pads and green scum on the still water, low mist,
// a beaver lodge and an old boardwalk into Blackwater Swamp, will-o'-the-wisp lights on dark nights,
// and the sounds: frogs at dusk, a bittern booming, mosquitoes, plops in the dark water.
import * as THREE from 'three';
import { mulberry32, smoothstep, clamp, rand, pick, damp } from '../core/utils.js';
import { Tex } from '../core/textures.js';
import { addSeason } from '../core/shaders.js';
import { batchStatic } from './batch.js';

function canvasTex(w, h, draw, repeat = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const cattailTex = () => canvasTex(128, 256, (x, w, h) => {
  const r = mulberry32(5);
  for (let i = 0; i < 9; i++) { // long leaf blades
    const bx = 20 + r() * 88, lean = (r() - 0.5) * 50, top = 20 + r() * 80; x.strokeStyle = r() < 0.5 ? '#4f6a2c' : '#6b7d34'; x.lineWidth = 3 + r() * 3;
    x.beginPath(); x.moveTo(bx, h); x.quadraticCurveTo(bx + lean * 0.3, h * 0.5, bx + lean, top); x.stroke();
  }
  for (let i = 0; i < 4; i++) { // stalks with the brown "hot dog" heads
    const bx = 30 + r() * 68, top = 8 + r() * 40; x.strokeStyle = '#5f7a34'; x.lineWidth = 2.5;
    x.beginPath(); x.moveTo(bx, h); x.lineTo(bx + (r() - 0.5) * 6, top); x.stroke();
    x.fillStyle = '#5a3a1e'; x.beginPath(); x.ellipse(bx, top + 26, 5, 18, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#7a6a4a'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(bx, top + 8); x.lineTo(bx, top - 6); x.stroke();
  }
});
const scumTex = () => canvasTex(256, 256, (x, w, h) => {
  const r = mulberry32(11);
  const g = x.createRadialGradient(128, 128, 20, 128, 128, 128); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g;
  for (let i = 0; i < 2600; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 120 * (0.75 + 0.25 * Math.sin(a * 5)); x.fillStyle = r() < 0.7 ? 'rgba(104,140,44,0.85)' : 'rgba(150,170,70,0.8)'; x.beginPath(); x.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 1 + r() * 2.2, 0, 7); x.fill(); }
});
const mistTex = () => canvasTex(128, 64, (x, w, h) => { const g = x.createRadialGradient(64, 40, 4, 64, 36, 62); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
const glowTex = () => canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(200,255,230,0.6)'); g.addColorStop(1, 'rgba(120,255,200,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
const sticksTex = () => canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#3a2a1a'; x.fillRect(0, 0, w, h); const r = mulberry32(3); for (let i = 0; i < 160; i++) { x.strokeStyle = pick(['#5a4128', '#6b5034', '#2a1e12', '#7a6448']); x.lineWidth = 2 + r() * 4; const px = r() * w, py = r() * h, a = (r() - 0.5) * 2.4, l = 20 + r() * 60; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); } }, true);

export class SwampLife {
  constructor(game) {
    this.game = game; const T = game.terrain; this.group = new THREE.Group(); this.group.name = 'swampLife';
    this.sets = []; this.wisps = []; this.mist = []; this.sndT = 2; this.bitternT = 30; this.plopT = 5; this.mozT = 8; this.visited = {};
    const reedMat = addSeason(new THREE.MeshLambertMaterial({ map: cattailTex(), alphaTest: 0.45, side: THREE.DoubleSide }), { autumn: true, snow: false });
    const reedGeo = (() => { const a = new THREE.PlaneGeometry(1.1, 1.9); a.translate(0, 0.95, 0); const b = a.clone(); b.rotateY(Math.PI / 2); const g = new THREE.BufferGeometry(); const pa = [...a.attributes.position.array, ...b.attributes.position.array], ua = [...a.attributes.uv.array, ...b.attributes.uv.array], na = [...a.attributes.normal.array, ...b.attributes.normal.array]; g.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(ua, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(na.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex([0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5]); return g; })();
    const padGeo = new THREE.CircleGeometry(1, 10, 0.35, Math.PI * 2 - 0.7); padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const scumMat = new THREE.MeshLambertMaterial({ map: scumTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), scumG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
    for (const S of T.swamps) {
      const r = mulberry32(S.deep ? 41 : 17), N = T.noise; const reeds = [], pads = [];
      const R = S.maxR + 30, step = S.deep ? 2.4 : 3.2;
      for (let z = S.z - R; z < S.z + R; z += step) for (let x = S.x - R; x < S.x + R; x += step) {
        const px = x + (r() - 0.5) * step, pz = z + (r() - 0.5) * step; const se = T.swampEdge(px, pz); if (se > 18) continue;
        const h = T.heightAt(px, pz), dep = S.level - h, clump = N[3](px / 22 + S.x, pz / 22);
        if (dep > -0.35 && dep < 0.55 && clump > -0.05 && r() < 0.75) { reeds.push([px + (r() - 0.5) * 1.5, Math.min(h, S.level + 0.1) - 0.05, pz + (r() - 0.5) * 1.5, 0.85 + r() * 0.6, r() * 6]); }
        else if (dep > 0.3 && dep < 2.2 && N[2](px / 14 - S.z, pz / 14) > 0.15 && r() < 0.55) { const s = 0.16 + r() * 0.22; pads.push([px, S.level + 0.02, pz, s, r() * 6]); if (r() < 0.07) pads.push([px + 0.05, S.level + 0.06, pz, 0.07, 0, 1]); }
      }
      const cells = (geo, mat, list, far, colors) => { const by = new Map(); for (const e of list) { const k = Math.floor(e[0] / 100) + ',' + Math.floor(e[2] / 100); if (!by.has(k)) by.set(k, []); by.get(k).push(e); } return [...by.values()].map((l) => { const m = inst(geo, mat, l, colors && ((i) => colors(i, l[i]))); m.userData.far = far; m.visible = false; return m; }); };
      const inst = (geo, mat, list, colors, cast = false) => {
        if (!list.length) return null; const mesh = new THREE.InstancedMesh(geo, mat, list.length);
        list.forEach(([x, y, z, s, rot], i) => { e.set(0, rot, 0); q.setFromEuler(e); m4.compose(p.set(x, y, z), q, sc.set(s, s, s)); mesh.setMatrixAt(i, m4); if (colors) mesh.setColorAt(i, col.setHex(colors(i))); });
        mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); mesh.castShadow = cast; this.group.add(mesh); return mesh;
      };
      const meshes = [...cells(reedGeo, reedMat, reeds, 130), ...cells(padGeo, padMat, pads, 80, (i, e) => (e[5] ? 0xf6f0e8 : pick([0x3f5e2a, 0x4a6a2e, 0x34522a, 0x587a34])))];
      // green duckweed scum drifting in the calm bays
      const scum = []; for (let i = 0; i < (S.deep ? 40 : 12); i++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * S.r * 0.95; const x = S.x + Math.cos(a) * d, z = S.z + Math.sin(a) * d; if (T.waterDepth(x, z) < 0.15) continue;
        const s = 8 + r() * 18; scum.push([x, S.level + 0.015, z, s, r() * 6]);
      }
      const sm = inst(scumG, scumMat, scum); if (sm) { sm.renderOrder = 11; sm.userData.far = 200; meshes.push(sm); }
      // low mist banks
      for (let i = 0; i < (S.deep ? 30 : 10); i++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * S.r; const sp = { position: new THREE.Vector3(), w: 22 + r() * 26, userData: null };
        sp.position.set(S.x + Math.cos(a) * d, S.level + 1.2 + r() * 1.6, S.z + Math.sin(a) * d); sp.userData = { S, drift: r() * 6 }; this.mist.push(sp);
      }
      this.sets.push({ S, meshes, reeds: reeds.length, pads: pads.length });
      if (S.deep) { this.buildLodge(S, r); this.buildBoardwalk(S); for (let i = 0; i < 4; i++) this.addWisp(S, r); }
    }
    // every mist bank in one draw: cards that turn to face you
    this.mistMat = new THREE.MeshBasicMaterial({ map: mistTex(), color: 0xdfe6e2, transparent: true, opacity: 0, depthWrite: false });
    this.mistMat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0); mvPosition.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y); gl_Position = projectionMatrix * mvPosition;'); };
    this.mistMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.mistMat, this.mist.length); this.mistMesh.frustumCulled = false; this.mistMesh.renderOrder = 60; this.mistMesh.name = 'mist'; this.mist.forEach((m, i) => { m4.makeScale(m.w, m.w * 0.28, 1).setPosition(m.position); this.mistMesh.setMatrixAt(i, m4); }); this.group.add(this.mistMesh);
    batchStatic(this.group, [...this.sets.flatMap((q) => q.meshes), this.mistMesh]); game.scene.add(this.group);
  }

  buildLodge(S, r) {
    const g = this.game, T = g.terrain; let spot = null;
    for (let i = 0; i < 200 && !spot; i++) { const a = r() * Math.PI * 2, d = 40 + r() * S.r * 0.6; const x = S.x + Math.cos(a) * d, z = S.z + Math.sin(a) * d; if (T.waterDepth(x, z) > 0.6) spot = new THREE.Vector3(x, S.level, z); }
    if (!spot) return;
    const mat = new THREE.MeshStandardMaterial({ map: sticksTex(), roughness: 1 }); mat.map.repeat.set(3, 1.5);
    const lodge = new THREE.Group(); lodge.position.copy(spot);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat); dome.scale.y = 0.55; dome.position.y = -0.3; lodge.add(dome);
    const stickMat = new THREE.MeshStandardMaterial({ color: 0x6b5034, roughness: 1 });
    for (let i = 0; i < 22; i++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.6 + r() * 1.8, 5), stickMat); const a = r() * Math.PI * 2, d = 1.2 + r() * 2.2; st.position.set(Math.cos(a) * d, 0.3 + (3.4 - d) * 0.35, Math.sin(a) * d); st.rotation.set(1.1 + r() * 0.6, a, r() - 0.5); lodge.add(st); }
    lodge.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    this.group.add(lodge); g.physics.addCircle(spot.x, spot.z, 3.2, spot.y - 2, spot.y + 1.6);
    (this.pending ||= []).push(() => g.interact.add(dome, { prompt: () => 'Beaver lodge · look [E]', action: () => g.ui.subtitle(pick(['A beaver lodge, a big dome of mud and peeled sticks. The fresh-cut aspen says somebody is home.', 'Fresh mud on top of the lodge. The beavers have been busy getting ready for winter.', 'You hear a muffled shuffle inside the lodge. Then a loud tail-slap from the channel behind you makes you jump.']), 5), range: 9, size: 4 }));
    this.lodge = spot;
  }

  // an old plank boardwalk from the end of the Blackwater Trail out to a viewing platform over open water
  buildBoardwalk(S) {
    const g = this.game, T = g.terrain, P = g.physics;
    // start where the trail ends, walk toward the middle until the ground meets the water, and build out from there
    const trailEnd = new THREE.Vector3(-1060, 0, 640), dir = new THREE.Vector3(S.x - trailEnd.x, 0, S.z - trailEnd.z).normalize(); const len = 90, segL = 2.4, w = 1.5;
    const start = trailEnd.clone(); for (let i = 0; i < 60 && T.heightAt(start.x, start.z) > S.level + 0.9; i++) start.addScaledVector(dir, 2);
    const yaw = Math.atan2(dir.x, dir.z); const plank = new THREE.MeshStandardMaterial({ map: Tex.planks ? Tex.planks() : null, color: Tex.planks ? 0x9a8468 : 0x7a6448, roughness: 0.95 }); const post = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 1 });
    const deck = S.level + 0.55; const grp = new THREE.Group();
    const top0 = T.heightAt(start.x, start.z) + 0.12;
    for (let i = 0; i * segL < len; i++) {
      const c = start.clone().addScaledVector(dir, (i + 0.5) * segL); const ground = T.heightAt(c.x, c.z);
      const y = Math.max(ground + 0.12, i < 5 ? top0 + (deck - top0) * (i + 1) / 6 : deck); // ramps gently up off the shore
      const sag = Math.sin(i * 1.7) * 0.03; // old and uneven
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, segL - 0.06), plank); m.position.set(c.x, y + sag, c.z); m.rotation.set(0, yaw, Math.sin(i * 2.3) * 0.025); grp.add(m);
      P.addFloor({ x: c.x, z: c.z, hx: w / 2, hz: segL / 2, rot: yaw, top: y + 0.04 + sag, tag: 'boardwalk' });
      for (const sd of [-1, 1]) { const px = c.x + Math.cos(yaw) * sd * (w / 2 - 0.08), pz = c.z - Math.sin(yaw) * sd * (w / 2 - 0.08); const ph = y - T.heightAt(px, pz) + 0.4; const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, ph, 6), post); pm.position.set(px, y - ph / 2 + 0.02, pz); grp.add(pm); }
    }
    // viewing platform with a bench and a weathered sign
    const end = start.clone().addScaledVector(dir, len + 2); const yEnd = deck;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(5, 0.1, 5), plank); plat.position.set(end.x, yEnd, end.z); plat.rotation.y = yaw; grp.add(plat);
    P.addFloor({ x: end.x, z: end.z, hx: 2.5, hz: 2.5, rot: yaw, top: yEnd + 0.05, tag: 'boardwalk' });
    for (const [lx, lz] of [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3]]) { const px = end.x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, pz = end.z - Math.sin(yaw) * lx + Math.cos(yaw) * lz; const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.2, 6), post); pm.position.set(px, yEnd - 0.4, pz); grp.add(pm); }
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.45), plank); const bx = end.x - Math.sin(yaw) * 1.6, bz = end.z - Math.cos(yaw) * 1.6; bench.position.set(bx, yEnd + 0.48, bz); bench.rotation.y = yaw; grp.add(bench);
    for (const sd of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.4), post); l.position.set(bx + Math.cos(yaw) * sd * 0.75, yEnd + 0.24, bz - Math.sin(yaw) * sd * 0.75); l.rotation.y = yaw; grp.add(l); }
    const signMat = new THREE.MeshStandardMaterial({ map: Tex.sign('BLACKWATER SWAMP', { w: 1024, h: 320, bg: '#3a2e22', fg: '#e8dcc0', border: '#8a7458', sub: 'Stay on the boardwalk · Waders recommended', subColor: '#cbb994' }), roughness: 0.9 });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.05), [post, post, post, post, signMat, post]); const sx = start.x - Math.cos(yaw) * 1.3, sz = start.z + Math.sin(yaw) * 1.3;
    sign.position.set(sx, top0 + 1.3, sz); sign.rotation.y = yaw + Math.PI; grp.add(sign); const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6), post); sp.position.set(sx, top0 + 0.6, sz); grp.add(sp);
    grp.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    this.group.add(grp); this.boardwalkEnd = new THREE.Vector3(end.x, yEnd, end.z); this.boardwalkStart = start.clone().setY(top0);
  }

  addWisp(S, r) {
    const mat = new THREE.SpriteMaterial({ map: (this._glow ||= glowTex()), color: 0xb8ffe0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const sp = new THREE.Sprite(mat); sp.scale.set(0.9, 0.9, 1); const home = new THREE.Vector3(S.x + (r() - 0.5) * S.r, S.level + 1.2, S.z + (r() - 0.5) * S.r);
    sp.position.copy(home); sp.userData = { S, home, t: r() * 100, fade: 0 }; this.group.add(sp); this.wisps.push(sp);
  }

  update(dt) {
    const g = this.game, p = g.player, W = g.weather, T = g.terrain; const pos = p.vehicle ? p.vehicle.pos : p.pos;
    if (this.pending && g.interact) { for (const f of this.pending) f(); this.pending = null; } // registered once the game is fully up
    const hour = g.time.hour + (g.time.minute || 0) / 60, night = W.night || 0, month = g.time.month;
    let nearest = null, nd = 1e9;
    for (const set of this.sets) { const d = Math.hypot(pos.x - set.S.x, pos.z - set.S.z) - set.S.maxR; set.d = d; if (d < nd) { nd = d; nearest = set.S; } }
    if ((this._cullT = (this._cullT || 0) - dt) <= 0) { this._cullT = 0.3; const c = g.camera.position; for (const set of this.sets) for (const m of set.meshes) { const b = m.boundingSphere; m.visible = set.d < 300 && Math.hypot(b.center.x - c.x, b.center.z - c.z) - b.radius < m.userData.far; } }
    // mist: thick at dawn, rising at dusk, thin by midday
    const dawn = smoothstep(4, 6, hour) * smoothstep(10, 7.5, hour), dusk = smoothstep(18, 20.5, hour) + smoothstep(4.5, 3, hour);
    const mo = clamp(0.06 + dawn * 0.4 + dusk * 0.25 + (W.cur?.fog || 0) * 0.3, 0, 0.5); this.mistMat.opacity = damp(this.mistMat.opacity, mo, 0.5, dt);
    const wind = W.windVec ? W.windVec() : { x: 0, y: 0 };
    const misty = (this.mistMesh.visible = nd < 260 && this.mistMat.opacity > 0.03), A = this.mistMesh.instanceMatrix; if (misty) A.needsUpdate = true;
    if (misty) for (let i = 0; i < this.mist.length; i++) { const m = this.mist[i], u = m.userData; u.drift += dt * 0.05; m.position.x += (wind.x * 0.15 + Math.sin(u.drift) * 0.1) * dt; m.position.z += (wind.y * 0.15 + Math.cos(u.drift * 0.7) * 0.1) * dt; const S = u.S; if (Math.hypot(m.position.x - S.x, m.position.z - S.z) > S.r) { m.position.x = S.x + (S.x - m.position.x) * 0.8; m.position.z = S.z + (S.z - m.position.z) * 0.8; } A.array[i * 16 + 12] = m.position.x; A.array[i * 16 + 13] = m.position.y; A.array[i * 16 + 14] = m.position.z; }
    // will-o'-the-wisps: only on dark nights, and they fade away if you get close
    for (const w of this.wisps) {
      const u = w.userData; u.t += dt; const want = night > 0.6 && Math.hypot(pos.x - w.position.x, pos.z - w.position.z) > 28 ? 1 : 0;
      u.fade = damp(u.fade, want, want ? 0.3 : 2, dt); w.material.opacity = u.fade * (0.55 + 0.35 * Math.sin(u.t * 2.3 + u.home.x));
      w.position.set(u.home.x + Math.sin(u.t * 0.13) * 30, u.S.level + 1.1 + Math.sin(u.t * 0.9) * 0.4, u.home.z + Math.cos(u.t * 0.11) * 30); w.visible = u.fade > 0.01;
    }
    // first visit
    const inS = T.inSwamp(pos.x, pos.z, 15);
    if (inS && !this.visited[inS.name] && !p.vehicle) { this.visited[inS.name] = true; g.ui.note(inS.deep ? 'Blackwater Swamp. Ducks pile in here, moose feed in the channels... and folks say something big walks these bogs at night. Bring waders.' : inS.name === "Bunker's Bog" ? "Bunker's Bog. Spongy peat, tea-coloured pools and fresh moose sign. Ducks work the open water at first and last light." : `${inS.name}. Soft ground and moose sign everywhere.`, 'info'); }
    // sounds
    if (nd > 120 || p.interior) return;
    const warm = month >= 4 && month <= 9, frogTime = warm && (hour > 19 || hour < 5.5 || (W.cur?.rain || 0) > 0.3);
    const around = (rMin, rMax) => { const a = rand(0, 6.28), d = rand(rMin, rMax); return new THREE.Vector3(pos.x + Math.sin(a) * d, (nearest?.level ?? pos.y) + 0.2, pos.z + Math.cos(a) * d); };
    this.sndT -= dt; if (this.sndT <= 0) { this.sndT = frogTime ? rand(0.25, 1.2) : warm ? rand(4, 10) : rand(15, 30); if (warm) g.audio?.animal(frogTime && Math.random() < 0.45 ? 'peeper' : 'frog', around(12, 70), frogTime ? 1 : 0.5); }
    this.plopT -= dt; if (this.plopT <= 0) { this.plopT = rand(4, 12); g.audio?.animal('plop', around(6, 40), 1); }
    this.bitternT -= dt; if (this.bitternT <= 0) { this.bitternT = rand(45, 110); if (warm && nearest?.deep && hour > 5 && hour < 21) { g.audio?.animal('bittern', around(60, 160), 1); } }
    this.mozT -= dt; if (this.mozT <= 0) { this.mozT = rand(6, 16); if (warm && p.speed < 0.5 && hour > 6 && !p.vehicle) g.audio?.animal('mosquito', p.pos.clone().add(new THREE.Vector3(rand(-0.6, 0.6), 1.5, rand(-0.6, 0.6))), 1); }
  }
}
