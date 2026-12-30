// The creatures' bodies. Each cryptid is a sculpted, skinned .glb (made by tools/creatures) that is loaded in the background after
// the game starts. This file draws them (layered fur, hair clumps, wet eyes that shine at night) and moves them: every pose is worked
// out live with IK, so feet and hands really plant on the ground, heads and eyes follow you, and a body can go from walking upright to
// galloping on all fours. The monster files only say what the creature is DOING (see `act` in animate()).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { clamp, lerp, rand } from '../core/utils.js';
import { LOOK } from '../data/creatures.js';
export { LOOK };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), X = V(1, 0, 0);

// ------------------------------------------------------------------ shared textures
let furTex = null, hairTex = null, glowTex = null;
function furTexture() { // one texel patch per hair. R: how tall the hair is here, G: hair-to-hair brightness
  if (furTex) return furTex; const n = 256, c = 32, d = new Uint8Array(n * n * 4), px = n / c, cell = [];
  for (let i = 0; i < c * c; i++) cell.push([0.5 + (Math.random() - 0.5) * 0.7, 0.5 + (Math.random() - 0.5) * 0.7, 0.3 + 0.7 * Math.random(), Math.random()]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let best = 0, br = 0.5; const cx = Math.floor(x / px), cy = Math.floor(y / px);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = cell[((cy + j + c) % c) * c + (cx + i + c) % c], dx = (x + 0.5) / px - (cx + i + q[0]), dy = (y + 0.5) / px - (cy + j + q[1]), h = q[2] * (1 - (dx * dx + dy * dy) / 0.42); if (h > best) { best = h; br = q[3]; } }
    const o = (y * n + x) * 4; d[o] = best * 255; d[o + 1] = br * 255; d[o + 2] = 0; d[o + 3] = 255;
  }
  const t = furTex = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
function hairTexture() { // four different clumps side by side, root at the top (v = 0), ragged tips at the bottom
  if (hairTex) return hairTex; const W = 256, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  for (let k = 0; k < 4; k++) { const cx = (k + 0.5) * W / 4;
    for (let i = 0; i < 46; i++) { const u = (Math.random() - 0.5), x0 = cx + u * W / 4 * 0.86, len = H * (0.55 + 0.45 * Math.random()) * (1 - Math.abs(u) * 0.5), x1 = cx + u * W / 4 * (0.25 + Math.random() * 0.5) + (Math.random() - 0.5) * 8, l = 120 + Math.random() * 135; x.strokeStyle = `rgb(${l},${l},${l})`; x.lineCap = 'round';
      const n = 10; let px = x0, py = 0; for (let s = 1; s <= n; s++) { const t = s / n, nx = lerp(x0, x1, t * t) + Math.sin(t * 3 + i) * 2, ny = len * t; x.lineWidth = Math.max(0.7, 3.4 * (1 - t * 0.85)); x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); px = nx; py = ny; } } }
  const t = hairTex = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function glowTexture() { if (glowTex) return glowTex; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.16, 'rgba(255,255,255,.75)'); g.addColorStop(0.4, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); return glowTex; }

export function eyeSprite(color) { return new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false })); }

// ------------------------------------------------------------------ loading
const cache = new Map(), waiting = {}; let loader = null;
export function loadCreature(id) {
  if (!cache.has(id)) { loader ||= new GLTFLoader(); const e = { gltf: null, p: null }; cache.set(id, e); e.p = loader.loadAsync(new URL(`../../assets/models/${id}.glb`, import.meta.url).href).then((g) => { prepare(id, g); e.gltf = g; for (const fn of waiting[id] || []) fn(g); delete waiting[id]; return g; }).catch((err) => { console.warn('creature', id, err); cache.delete(id); return null; }); }
  return cache.get(id).p;
}
// calls fn when the body is there. Bodies are fetched by preloadCreatures() once the game is up
export function onCreature(id, fn) { const g = cache.get(id)?.gltf; if (g) fn(g); else (waiting[id] ||= []).push(fn); }
// one after another, so it never competes with the game for bandwidth
export async function preloadCreatures(ids, each) { for (const id of ids) { const g = await loadCreature(id); if (g && each) await each(id, g); } }

function furryIndex(geo, maxStretch = 0, uvScale = 1) { // only the triangles that grow hair
  const ix = geo.index.array, f = geo.attributes._fur, out = []; const p = geo.attributes.position, q = geo.attributes.uv, a = V(), b = V(), c = V();
  // triangles squashed in the texture would draw their hair as one solid patch: leave those bald, the fur around covers them
  const flat = (i, j, k) => { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, j).sub(a); c.fromBufferAttribute(p, k).sub(a); const u = Math.abs((q.getX(j) - q.getX(i)) * (q.getY(k) - q.getY(i)) - (q.getX(k) - q.getX(i)) * (q.getY(j) - q.getY(i))); return Math.sqrt(b.cross(c).length() / Math.max(u, 1e-12)) > maxStretch * uvScale; };
  for (let i = 0; i < ix.length; i += 3) if (!(maxStretch && flat(ix[i], ix[i + 1], ix[i + 2])) && Math.max(f.getW(ix[i]), f.getW(ix[i + 1]), f.getW(ix[i + 2])) > 0.07) out.push(ix[i], ix[i + 1], ix[i + 2]);
  return new THREE.BufferAttribute(new ix.constructor(out), 1);
}
// lets a creature glow very slightly in its own colours: a readable outline at night, a face you can see in the jump scare
const GLINT = (power, k) => `\n totalEmissiveRadiance += vec3(${k}) * pow(max(dot(reflect(-normalize(vViewPosition), normal), vec3(-0.338, 0.483, 0.808)), 0.0), ${power});`;
function lit(sh, u) { Object.assign(sh.uniforms, { uLit: u.uLit, uRim: u.uRim, uUnder: u.uUnder }); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLit; uniform vec3 uRim; uniform vec3 uUnder;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (dot(normal, nonPerturbedNormal) < 0.3) normal = nonPerturbedNormal;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uLit;\n { float edge = 1.0 - abs(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += uRim * edge * edge * edge * (diffuseColor.rgb + 0.12); totalEmissiveRadiance += uUnder * diffuseColor.rgb * max(dot(normal, vec3(0.21, -0.87, 0.45)), 0.0); }'); }
// ------------------------------------------------------------------ what makes them look alive (and unwell), worked out per pixel from the
// body's rest shape, so it stays put on the skin as it moves: pores and wrinkles, blotches, sunken eye sockets, stains round the mouth
const NOISE = `
 float h31(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
 float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
 const mat3 TURN = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);`;
const FACE = ` float sock = min(distance(vRest, uEyeA), distance(vRest, uEyeB)) / uEyeR; diffuseColor.rgb *= mix(0.22, 1.0, smoothstep(1.05, 2.7, sock));
 vec3 mq = vRest - uMouth; mq.y *= mq.y < 0.0 ? 0.5 : 1.35; float md = length(mq) / uMouthR, gore = 0.0; if (md < 2.3) gore = uStain * smoothstep(1.2, 0.4, md + (vn(vRest * vec3(95.0, 11.0, 95.0)) - 0.5) * 1.3 + (vn(TURN * vRest * 42.0) - 0.5) * 0.8);
 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.014, 0.008), gore * 0.85);`;
function detail(sh, u, kind) {
  for (const k of ['uEyeA', 'uEyeB', 'uEyeR', 'uMouth', 'uMouthR', 'uStain']) sh.uniforms[k] = u[k];
  const coarse = kind === 'fur' ? 'vMange = vec3(vn(vRest * 8.0));' : kind === 'skin' ? 'vMange = vec3(vn(vRest * 27.0), vn(vRest * 27.0 + 7.3), vn(vRest * 27.0 + 13.1));' : 'vMange = vec3(0.0);';
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest, vMange;' + NOISE).replace('#include <project_vertex>', 'vRest = position; ' + coarse + '\n#include <project_vertex>');
  let f = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest, vMange; uniform vec3 uEyeA, uEyeB, uMouth; uniform float uEyeR, uMouthR, uStain;' + NOISE);
  const color = (code) => { f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + code); };
  if (kind === 'fur') color(FACE + ' diffuseColor.rgb *= 0.62 + 0.76 * vMange.x; // mangy patches');
  if (kind === 'hard') color(` diffuseColor.rgb *= (0.6 + 0.6 * vn(vRest * 140.0)) * (0.78 + 0.42 * vn(vRest * vec3(260.0, 38.0, 260.0))); float wet = uStain * smoothstep(1.3, 0.3, distance(vRest, uMouth) / uMouthR + vn(vRest * 90.0) - 0.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.03, 0.015), wet * 0.4);`);
  if (kind === 'skin') {
    color(FACE + ` vec3 wp = TURN * vRest + 0.022 * vMange; float m1 = vn(wp * 11.0), m2 = vn(TURN * wp * 34.0), cr = 1.0 - abs(vn(wp * 58.0) * 2.0 - 1.0); cr *= cr; cr *= cr; diffuseColor.rgb *= (0.56 + 0.6 * m1 + 0.3 * m2) * (1.0 - 0.3 * cr);`);
    f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(clamp(roughnessFactor * (0.45 + 0.75 * m2), 0.25, 1.0), 0.32, gore);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 float near = clamp(1.0 - length(fwidth(vRest)) * 230.0, 0.0, 1.0); if (near > 0.0) { float hh = (vn(TURN * wp * 170.0) * 0.45 + vn(TURN * TURN * wp * 75.0) * 0.55 - cr * 0.7) * near * 0.0032; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2)); }`);
  }
  sh.fragmentShader = f;
}
// where its eyes and mouth are (in the rest shape), and the points its drool hangs between
function faceOf(id, gltf, meshes) {
  const L = LOOK[id], u = gltf.uniforms, v = V(); Object.assign(u, { uEyeA: { value: V(0, 1e3, 0) }, uEyeB: { value: V(0, 1e3, 0) }, uEyeR: { value: 0.02 }, uMouth: { value: V(0, 1e3, 0) }, uMouthR: { value: 0.1 }, uStain: { value: L.stain ?? 0.65 } }); gltf.drool = [];
  const { eyes, hard } = meshes; if (!eyes || !hard?.isSkinnedMesh) return;
  const side = [[], []], P = eyes.geometry.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); side[v.x > 0 ? 0 : 1].push(v.clone()); } if (!side[0].length || !side[1].length) return;
  const c = side.map((l) => l.reduce((s, p) => s.add(p), V()).divideScalar(l.length)); u.uEyeA.value.copy(c[0]); u.uEyeB.value.copy(c[1]); u.uEyeR.value = side[0].reduce((s, p) => s + p.distanceTo(c[0]), 0) / side[0].length;
  const G = hard.geometry.attributes, bones = hard.skeleton.bones, head = bones.findIndex((b) => b.name === 'head'), jaw = bones.findIndex((b) => b.name === 'jaw'); if (jaw < 0) return;
  const on = (j) => { const out = []; for (let i = 0; i < G.position.count; i++) if (G.skinIndex.getX(i) === j && G.skinWeight.getX(i) > 0.5) out.push(V().fromBufferAttribute(G.position, i)); return out; };
  const low = on(jaw); if (low.length < 8) return; const at = (k, q) => { const s = low.map((p) => p[k]).sort((a, b) => a - b); return s[Math.floor(q * (s.length - 1))]; };
  const M = u.uMouth.value.set(0, at('y', 0.55), at('z', 0.78)), R = u.uMouthR.value = L.mouthR ?? Math.max(c[0].distanceTo(c[1]) * 1.15, 0.06);
  const high = on(head).filter((p) => p.distanceTo(M) < R * 1.5), near = low.filter((p) => p.distanceTo(M) < R * 1.5), half = R * 0.55;
  const local = (p, j) => p.clone().applyMatrix4(hard.bindMatrix).applyMatrix4(hard.skeleton.boneInverses[j]);
  for (const k of [-0.72, -0.2, 0.34, 0.8]) {
    const pick = (l, best) => l.filter((p) => Math.abs(p.x - k * half) < half * 0.22).reduce((a, p) => (!a || best(p, a) ? p : a), null);
    const a = pick(high, (p, q) => p.y < q.y), b = pick(near, (p, q) => p.y > q.y); if (a && b) gltf.drool.push({ a: local(a, head), b: local(b, jaw), rest: a.distanceTo(b) });
  }
}
let droolGeo = null, droolMat = null;
const droolLine = () => { droolGeo ||= new THREE.LatheGeometry([[0.0034, -0.5], [0.0015, -0.3], [0.0009, 0.05], [0.0016, 0.34], [0.0032, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 5); droolMat ||= new THREE.MeshStandardMaterial({ color: 0xb9a9a2, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.6, depthWrite: false }); const m = new THREE.Mesh(droolGeo, droolMat); m.visible = false; m.frustumCulled = false; return m; };
function prepare(id, gltf) { // materials + the fur layers; shared by every copy of this creature
  const L = LOOK[id], ex = gltf.scene.userData || {}, meshes = {}; gltf.scene.traverse((o) => { if (o.isMesh) meshes[o.name] = o; }); const u = gltf.uniforms = { uGlow: { value: 0 }, uShells: { value: L.shells }, uFurOn: { value: 1 }, uLit: { value: 0 }, uRim: { value: new THREE.Color(0) }, uUnder: { value: new THREE.Color(0) } };
  faceOf(id, gltf, meshes);
  const { skin, hard, eyes, hair } = meshes;
  if (skin) {
    const m = skin.material; m.roughness = L.rough ?? 0.92; m.metalness = 0; if (m.map) m.map.anisotropy = 4; const dens = (ex.uvScale || 4) / (L.gap || 0.009) / 32;
    if (L.fur) {
      m.onBeforeCompile = (sh) => { sh.uniforms.uFurOn = u.uFurOn; lit(sh, u); detail(sh, u, 'skin'); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _fur; varying float vFur;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vFur = _fur.w;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFur; uniform float uFurOn;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= 1.0 - 0.5 * uFurOn * smoothstep(0.1, 0.6, vFur);'); };
      const g = new THREE.InstancedBufferGeometry(); g.index = furryIndex(skin.geometry, L.fine ? 3 : 0, ex.uvScale); for (const [k, a] of Object.entries(skin.geometry.attributes)) g.setAttribute(k, a); g.setAttribute('aShell', new THREE.InstancedBufferAttribute(new Float32Array(L.shells).map((_, i) => i), 1)); g.instanceCount = L.shells;
      const f = new THREE.MeshStandardMaterial({ map: m.map, roughness: 1, metalness: 0 });
      f.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, { uShells: u.uShells, tFur: { value: furTexture() } }); lit(sh, u); detail(sh, u, 'fur');
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _fur; attribute float aShell; uniform float uShells; varying float vH; varying float vLen;')
          .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vH = (aShell + 1.0) / uShells; vLen = _fur.w; objectNormal = normalize(objectNormal + _fur.xyz * 0.35);')
          .replace('#include <begin_vertex>', `vec3 transformed = position; { float l = ${L.fur.toFixed(4)} * _fur.w; transformed += normal * l * vH * (1.0 - 0.35 * vH) + _fur.xyz * l * vH * vH * ${(L.comb ?? 1.05).toFixed(2)}; }`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; varying float vLen; uniform sampler2D tFur;')
          .replace('#include <map_fragment>', `${L.fine ? `float fk = ${dens.toFixed(3)} * (vLen < 0.42 ? ${L.fine.toFixed(2)} : 1.0); vec3 fx = textureGrad(tFur, vMapUv * fk, dFdx(vMapUv) * fk, dFdy(vMapUv) * fk).rgb;` : `vec3 fx = texture2D(tFur, vMapUv * ${dens.toFixed(3)}).rgb;`} float cl = texture2D(tFur, vMapUv * ${(dens * 0.11).toFixed(3)}).r; if (fx.r * (0.62 + 0.5 * cl) < vH || vLen < 0.08) discard;
#include <map_fragment>
 diffuseColor.rgb *= (0.42 + 1.15 * vH) * (0.75 + 0.6 * fx.g);`);
      };
      f.customProgramCacheKey = () => 'fur' + id; m.customProgramCacheKey = () => 'skin' + id;
      gltf.furGeo = g; gltf.furMat = f;
    }
  }
  if (skin && !L.fur) skin.material.onBeforeCompile = (sh) => { lit(sh, u); detail(sh, u, 'skin'); };
  if (hard) { hard.material.vertexColors = true; hard.material.roughness = 0.28; hard.material.onBeforeCompile = (sh) => { lit(sh, u); detail(sh, u, 'hard'); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', GLINT('40.0', '0.22') + '\n#include <lights_fragment_begin>'); }; }
  if (eyes) { const m = eyes.material; m.vertexColors = true; m.roughness = 0.08; m.onBeforeCompile = (sh) => { sh.uniforms.uGlow = u.uGlow; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * uGlow;' + GLINT('90.0', '1.6')); }; }
  if (hair) hair.material = new THREE.MeshStandardMaterial({ map: hairTexture(), vertexColors: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1 }), hair.material.onBeforeCompile = (sh) => { lit(sh, u); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
}

// ------------------------------------------------------------------ the body
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _eu = new THREE.Euler();
const basis = (y, z, out) => { const yy = _d.copy(y).normalize(), x = _e.crossVectors(yy, z).normalize(), zz = _c.crossVectors(x, yy); return out.makeBasis(x, yy, zz); };
const ease = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));

export class Creature {
  constructor(id) {
    this.id = id; this.L = LOOK[id]; this.group = new THREE.Group(); this.ready = false; this.t = rand(0, 50); this.ph = 0; this.s = { speed: 0, quad: 0, crouch: 0, jaw: 0, reach: 0, threat: 0, lean: 0, lookY: 0, lookP: 0, roar: 0 }; this.roarT = 0; this.beatT = 0; this.tw = { x: 0, y: 0, z: 0, t: 0 };
    onCreature(id, (g) => this.build(g));
  }
  build(gltf) {
    this.gltf = gltf; const root = cloneSkinned(gltf.scene); this.group.add(root); this.B = {}; this.R = {}; const mesh = {}; root.updateMatrixWorld(true);
    root.traverse((o) => { if (o.isBone) this.B[o.name] = o; else if (o.isSkinnedMesh) mesh[o.name] = o; }); this.mesh = mesh;
    const wp = (b) => { const p = V(); let o = b; while (o && o.isBone) { p.add(o.position); o = o.parent; } return p; }; for (const k in this.B) this.R[k] = wp(this.B[k]); // rest positions
    this.P = {}; this.Q = {}; for (const k in this.B) { this.P[k] = this.R[k].clone(); this.Q[k] = new THREE.Quaternion(); }
    const H = this.H = (this.R.head || this.R.hips).y * 1.12; const sph = this.L.quadruped ? new THREE.Sphere(V(0, H * 0.9, H * 0.2), H * 2.1) : new THREE.Sphere(V(0, H * 0.5, 0), H * 1.15); if (this.L.quadruped) this.s.quad = 1;
    if (gltf.furGeo) { const f = this.fur = new THREE.SkinnedMesh(gltf.furGeo, gltf.furMat); f.bind(mesh.skin.skeleton, mesh.skin.bindMatrix); f.name = 'fur'; root.add(f); mesh.fur = f; }
    for (const m of Object.values(mesh)) { m.boundingSphere = sph; m.castShadow = m.name === 'skin'; m.receiveShadow = false; }
    this.eyes = []; if (this.L.glow !== undefined) for (const k of ['eyeL', 'eyeR']) { const b = this.B[k]; if (!b) continue; const s = eyeSprite(this.L.glow); s.position.set(0, 0, 0.05); b.add(s); this.eyes.push(s); }
    const ex = gltf.scene.userData || {}; this.handN = ex.handN ? V(...ex.handN) : V(0.8, 0.4, 0.4); this.handD = ex.handD ? V(...ex.handD) : V(0.5, -0.85, 0); this.fingers = Object.keys(this.B).filter((k) => k.startsWith('fing'));
    const R = this.R, len = (a, b) => R[a].distanceTo(R[b]); this.legLen = len('legL', 'shinL') + len('shinL', 'footL'); this.armLen = len('armL', 'foreL') + len('foreL', 'handL'); this.torso = V(0, R.armL.y - R.hips.y, R.armL.z - R.hips.z).length();
    this.drool = (gltf.drool || []).map((d) => { const m = droolLine(); m.userData.d = d; this.group.add(m); return m; });
    this.ready = true; this.onready?.();
  }
  set(k, q) { this.Q[k].copy(q); } // model-space rotation
  // forward kinematics for one bone: local rotation l on top of its parent
  fk(k, l) { const par = this.B[k].parent; if (par?.isBone) { const pk = par.name; this.Q[k].copy(this.Q[pk]).multiply(l); this.P[k].copy(this.B[k].position).applyQuaternion(this.Q[pk]).add(this.P[pk]); } else this.Q[k].copy(l); this.B[k].quaternion.copy(l); }
  // give a bone a model-space rotation
  aim(k, qModel) { const par = this.B[k].parent; _q2.copy(this.Q[par.name]).invert().multiply(qModel); this.fk(k, _q2); }
  // two-bone limb: root bone a, middle b, end c; reach the model-space point t, bending towards `hint`
  ik(a, b, c, t, hint) {
    const R = this.R, l1 = R[a].distanceTo(R[b]), l2 = R[b].distanceTo(R[c]); this.fk(a, _q.identity()); const p0 = this.P[a], dir = V().subVectors(t, p0); let d = dir.length(); dir.divideScalar(d || 1); d = clamp(d, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.997);
    const co = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), si = Math.sqrt(1 - co * co), perp = V().copy(hint).addScaledVector(dir, -hint.dot(dir)).normalize(), v1 = V().copy(dir).multiplyScalar(co).addScaledVector(perp, si), mid = V().copy(p0).addScaledVector(v1, l1), end = V().copy(p0).addScaledVector(dir, d), v2 = V().subVectors(end, mid).normalize();
    const r1 = V().subVectors(R[b], R[a]), r2 = V().subVectors(R[c], R[b]), rd = V().subVectors(R[c], R[a]).normalize(), rh = this._rh.copy(b.startsWith('shin') ? RESTK : RESTE);
    const q = (v, r) => { basis(r, rh, _m2); _m2.invert(); basis(v, perp, _m); _m.multiply(_m2); return new THREE.Quaternion().setFromRotationMatrix(_m); };
    this.aim(a, q(v1, r1)); this.aim(b, q(v2, r2)); return end;
  }
  // where a foot is at phase f (0..1) of its stride. duty = share of the time it is planted
  step(f, stride, duty, lift, out) { f -= Math.floor(f); if (f < duty) { const k = f / duty; out.z = stride * duty * (0.5 - k); out.y = 0; out.r = k > 0.72 ? (k - 0.72) / 0.28 : 0; } else { const k = (f - duty) / (1 - duty), e = k * k * (3 - 2 * k); out.z = stride * duty * (e - 0.5); out.y = Math.sin(Math.PI * Math.min(1, k * 1.08)) * lift; out.r = (1 - k) * 1.0 - k * 0.12; } return out; }

  // act: { speed m/s, state, look: world point to stare at, quad 0..1, crouch 0..1, jaw 0..1, reach 0..1, threat 0..1, ground(x, z) -> height, night 0..1, camDist }
  animate(dt, act) {
    this.t += dt; if (!this.ready) return; const L = this.L, s = this.s, R = this.R, B = this.B, t = this.t, G = this.group; dt = Math.min(dt, 0.05);
    const sp = act.speed || 0; s.speed = ease(s.speed, sp, 9, dt); s.quad = ease(s.quad, L.quadruped ? 1 : clamp(act.quad || 0, 0, 1), 4.5, dt); s.crouch = ease(s.crouch, act.crouch || 0, 3, dt); s.reach = ease(s.reach, act.reach || 0, 8, dt); s.threat = ease(s.threat, act.threat || 0, 6, dt);
    if (act.roar) this.roarT = act.roar; this.roarT = Math.max(0, this.roarT - dt); const roar = clamp(this.roarT * 3, 0, 1); s.roar = ease(s.roar, roar, 12, dt); s.jaw = ease(s.jaw, Math.max(act.jaw || 0, roar), 14, dt);
    const rear = L.quadruped ? Math.max(s.threat, s.reach * 0.8) : 0, tn = L.tremble ? (f, a) => Math.sin(t * f) * Math.sin(t * f * 0.37 + a) * L.tremble : () => 0; // four-legged ones rear up to threaten or grab; some never stop shaking
    const v = s.speed, quad = s.quad, run = clamp((v - 2.4) / 3, 0, 1), leg = this.legLen;
    const stride = Math.max(0.01, (leg * (1.15 + 0.5 * Math.min(v, 9)) * (L.stride || 1)) * clamp(v / 0.8, 0, 1)); this.ph += v * dt / Math.max(stride, leg * 0.9); const ph = this.ph, duty = lerp(0.62, 0.36, run), lift = leg * lerp(0.13, 0.32, run) * clamp(v / 1.2, 0, 1);
    // --- trunk. on all fours the hips pitch forward until the hands reach the ground
    const br = Math.sin(t * (1.5 + run * 2.5)), idle = 1 - clamp(v / 1, 0, 1); let hipY = R.hips.y * (1 - 0.035 - 0.05 * run - 0.16 * s.crouch); const quadHip = R.hips.y * (L.quadHip ?? 0.72), th = L.quadruped ? 0 : Math.acos(clamp((this.armLen * (L.armBend ?? 0.9) - quadHip) / this.torso, -0.25, 1));
    const bob = Math.sin(ph * Math.PI * (quad > 0.5 ? 2 : 4)) * leg * lerp(0.018, L.quadruped ? 0.10 : 0.055, run) * clamp(v, 0, 1); hipY = lerp(hipY, L.quadruped ? R.hips.y * (0.985 - 0.07 * s.crouch + 0.03 * rear) : quadHip, quad) + bob + br * 0.004 * this.H;
    const lean = (L.lean + run * 0.28 + s.crouch * 0.45 - s.roar * 0.25 - s.threat * 0.2) * (1 - quad), gal = quad * run * Math.sin(ph * 2 * Math.PI) * (L.quadruped ? 0.23 : 0.16);
    const hp = this.P.hips.set(Math.sin(ph * 2 * Math.PI) * 0.03 * leg * (1 - run) * clamp(v, 0, 1) + Math.sin(t * 0.6) * 0.015 * idle * leg, hipY, R.hips.z - quad * (L.quadruped ? -0.12 * rear * leg : this.torso * 0.45)); if (L.tremble) { hp.x += tn(61, 0) * 0.012; hp.y += tn(53, 1) * 0.008; } B.hips.position.copy(hp);
    const tw = Math.sin(ph * 2 * Math.PI) * 0.11 * clamp(v / 1.5, 0, 1) * (1 - quad); this.fk('hips', _q.setFromEuler(_eu.set(th * quad + lean * 0.25 + gal - rear * 1.0, tw, Math.sin(ph * 2 * Math.PI) * 0.03 * (1 - run)))); const Pc = this.P;
    this.fk('spine', _q.setFromEuler(_eu.set(lean * 0.3 - gal * 1.4, -tw * 0.7, 0))); this.fk('spine2', _q.setFromEuler(_eu.set(lean * 0.35 + br * 0.012 - rear * 0.14, -tw * 0.8, 0))); this.fk('chest', _q.setFromEuler(_eu.set(lean * 0.35 - s.roar * 0.12 + br * 0.018, -tw * 0.7, 0)));
    // --- head: turns to stare at you, neck first
    const T = this.tw; if (L.twitch) { T.t -= dt; if (T.t <= 0) { T.t = rand(0.12, 1.4); const a = L.twitch * (0.4 + 0.6 * clamp(v, 0, 1)); T.x = rand(-0.3, 0.3) * a; T.y = rand(-0.5, 0.5) * a; T.z = rand(-0.7, 0.7) * a; } }
    let ly = 0, lp = 0; if (act.look) { _a.copy(act.look); G.worldToLocal(_a); _a.sub(L.quadruped ? _b.copy(this.P.head) : _b.copy(this.R.head).setY(this.P.chest.y + 0.3)); ly = clamp(Math.atan2(_a.x, _a.z), -1.25, 1.25); lp = clamp(-Math.atan2(_a.y, Math.hypot(_a.x, _a.z)), -0.7, 0.75); } else lp = 0.05;
    s.lookY = ease(s.lookY, ly, 4, dt); s.lookP = ease(s.lookP, lp, 4, dt); const shake = s.roar * Math.sin(t * 38) * 0.05;
    const hq = new THREE.Quaternion().setFromEuler(_eu.set(s.lookP + T.x - s.roar * (L.roarUp ?? 0.32) + (L.headDown || 0) * s.crouch, s.lookY + T.y + shake, T.z + Math.sin(t * 0.43) * 0.05 * idle + shake, 'YXZ')); // where the head should face, in model space
    if (L.tremble) hq.multiply(_q.setFromEuler(_eu.set(tn(47, 2) * 0.045, tn(59, 3) * 0.045, tn(43, 4) * 0.055)));
    _q.copy(this.Q.chest).slerp(hq, 0.5); if (L.quadruped) _q.multiply(_q2.setFromAxisAngle(X, 0.55 * s.crouch)); this.aim('neck', _q.clone()); this.aim('head', hq); if (B.jaw) this.fk('jaw', _q.setFromEuler(_eu.set((s.jaw * (L.jaw ?? 0.6)) - (L.shut || 0) * (1 - s.jaw) + Math.max(0, br) * 0.03 + tn(67, 5) * 0.035, 0, 0)));
    for (const k of ['eyeL', 'eyeR']) if (B[k]) this.fk(k, _q.setFromEuler(_eu.set(clamp(lp - s.lookP, -0.4, 0.4), clamp(ly - s.lookY + Math.sin(t * 0.9) * 0.03, -0.5, 0.5), 0)));
    if (L.mad) { const M = this.mad ||= { t: 0, x: [0, 0], y: [0, 0], a: [0, 0], b: [0, 0] }; M.t -= dt; if (M.t <= 0) { M.t = rand(0.08, 0.8); const i = Math.random() < 0.5 ? 0 : 1; M.a[i] = rand(-0.22, 0.22) * L.mad; M.b[i] = rand(-0.28, 0.28) * L.mad; } for (const i of [0, 1]) { M.x[i] = ease(M.x[i], M.a[i], 30, dt); M.y[i] = ease(M.y[i], M.b[i], 30, dt); this.fk(i ? 'eyeR' : 'eyeL', _q.setFromEuler(_eu.set(M.x[i], M.y[i], 0))); } } // each eye minds its own business
    if (L.ears) for (const sd of [1, -1]) { const k = sd > 0 ? 'earL' : 'earR'; if (B[k]) this.fk(k, _q.setFromEuler(_eu.set(-0.5 * Math.max(s.roar, run) + (Math.sin(t * 0.8 + sd) > 0.94 ? 0.3 : 0), 0, sd * 0.15 * s.roar))); }
    // --- tail: hangs and sways, streams out behind when it runs
    if (B.tail0) for (let i = 0; B['tail' + i]; i++) this.fk('tail' + i, _q.setFromEuler(_eu.set(i ? 0.06 * run + Math.sin(t * 2.1 - i * 0.9) * 0.04 : (L.tailUp || 0) + 0.95 * run - th * quad - lean * 0.25 - gal, 0, Math.sin(t * 1.6 - i * 0.8) * 0.07 + Math.sin(ph * 2 * Math.PI - i * 0.7) * 0.10 * clamp(v, 0, 1))));
    // --- legs
    const c = Math.cos(G.rotation.y), sn = Math.sin(G.rotation.y), gy = act.ground ? (x, z) => clamp(act.ground(G.position.x + x * c + z * sn, G.position.z - x * sn + z * c) - G.position.y, -0.6, 0.6) : () => 0, o = this._o;
    for (const sd of [1, -1]) {
      const S = sd > 0 ? 'L' : 'R', ft = 'foot' + S, toe = B['toe' + S] ? 'toe' + S : null, rest = toe ? R[toe] : R[ft], f = ph + (quad > 0.5 ? (run > 0.3 ? (sd > 0 ? 0 : 0.13) : (sd > 0 ? 0 : 0.5)) : (sd > 0 ? 0 : 0.5));
      this.step(f, stride, duty, lift, o); const x = rest.x * (1 - 0.18 * run * (1 - quad) + 0.12 * s.crouch + 0.15 * s.threat), z = rest.z + o.z + (quad * (1 - (L.quadruped ? 1 : 0))) * (hp.z - R.hips.z + leg * 0.12) + (idle * s.crouch * sd * 0.10) * leg, pit = o.r * lerp(0.45, 0.95, run) * clamp(v / 0.8, 0, 1) * (o.y > 0 || o.r > 0 ? 1 : 0);
      const fq = new THREE.Quaternion().setFromAxisAngle(X, pit), tgt = _a.set(x, rest.y + o.y + gy(x, z), z).clone(); if (toe) tgt.add(_b.subVectors(R[ft], R[toe]).applyQuaternion(fq));
      this.ik('leg' + S, 'shin' + S, ft, tgt, this._h.set(sd * (0.22 + (L.splay || 0) * quad), 0, 1)); this.aim(ft, fq); if (toe) this.fk(toe, _q.setFromAxisAngle(X, -Math.max(0, pit) * (o.y > 0 ? 0.3 : 0.9)));
    }
    // --- arms: swing, reach for you, spread wide in a threat, or run as front legs
    for (const sd of [1, -1]) {
      const S = sd > 0 ? 'L' : 'R', cl = B['clav' + S] ? 'clav' + S : null; if (cl) this.fk(cl, _q.setFromEuler(_eu.set(0, -sd * 0.25 * s.reach, sd * (0.25 * s.threat + 0.12 * s.roar + br * 0.02)))); this.fk('arm' + S, _q.identity()); const sh = this.P['arm' + S].clone(), al = this.armLen;
      const swing = -Math.sin((ph + (sd > 0 ? 0 : 0.5)) * 2 * Math.PI) * lerp(0.26, 0.5, run) * clamp(v / 1.5, 0, 1) * L.sway, down = V(sh.x + sd * al * (0.13 + 0.05 * run), sh.y - al * (L.arms - 0.30 * run * L.sway + 0.02 * br), sh.z + al * (swing + 0.10 + 0.20 * run));
      if (s.crouch > 0.01) down.lerp(V(sh.x + sd * al * 0.10, sh.y - al * 0.62, sh.z + al * 0.55 + Math.sin(t * 1.7 + sd) * 0.02), s.crouch * 0.6);
      if (s.threat > 0.01) { const bt = act.beat ? Math.sin(t * 15 + (sd > 0 ? 0 : Math.PI)) : 0; down.lerp(act.beat ? V(sd * al * 0.10, sh.y - al * (0.18 + 0.05 * bt), sh.z + al * (0.36 + 0.16 * bt)) : V(sh.x + sd * al * 0.62, sh.y + al * (0.30 + Math.sin(t * 9 + sd) * 0.02), sh.z + al * 0.42), s.threat); }
      if (s.reach > 0.01) { const rp = act.look ? G.worldToLocal(_a.copy(act.look)).clone() : V(0, sh.y, 3); rp.y -= 0.1; const dv = rp.sub(sh); dv.x += sd * al * 0.30; const n = dv.length(); dv.multiplyScalar(al * (0.88 + 0.08 * Math.sin(t * 7 + sd * 2)) / n); down.lerp(dv.add(sh), s.reach); }
      let onG = 0; if (quad > 0.01) { const hf = run > 0.3 ? 0.46 + (sd > 0 ? 0 : 0.12) : 0.25 + (sd > 0 ? 0.5 : 0); this.step(ph + hf, stride, duty, lift * 0.8, o); const hx = L.quadruped ? R['hand' + S].x : sd * Math.abs(R.armL.x) * 1.08, hz = L.quadruped ? R['hand' + S].z : sh.z - gal * 0.4, hh = L.quadruped ? R['hand' + S].y : al * 0.075, w = L.quadruped ? 1 - rear : quad * (1 - s.reach * 0.6); down.lerp(V(hx, hh + o.y + gy(hx, hz + o.z), hz + o.z), w); onG = w; }
      const paw = L.quadruped ? o.r * lerp(0.6, 0.95, run) * clamp(v / 0.8, 0, 1) * onG : 0; if (paw) { const pl = L.paw || 0, hh = R['hand' + S].y, cp = Math.cos(paw), sp = Math.sin(paw); down.y += hh * cp + pl * sp - hh; down.z += pl - pl * cp + hh * sp; } // the paw rolls over its toes
      this.ik('arm' + S, 'fore' + S, 'hand' + S, down, L.quadruped ? this._h.set(sd * (0.10 + 0.6 * rear), -0.1 * rear, -1) : this._h.set(sd * (0.55 + 0.6 * s.threat + (0.3 + (L.splay || 0)) * onG), -0.12, -1 + 0.4 * s.reach));
      // hands: hang in line with the forearm; flat on the ground when they carry weight; palms open towards you when they reach
      const hq0 = this.Q['fore' + S].clone(); if (L.quadruped) hq0.setFromAxisAngle(X, lerp(paw, -0.75 + 0.15 * Math.sin(t * 6 + sd), rear)); else if (onG > 0.01 || s.reach > 0.01) { const rn = _a.copy(this.handN), rd = _b.copy(this.handD); if (sd < 0) { rn.x *= -1; rd.x *= -1; } basis(rd, rn, _m2); _m2.invert(); const g1 = onG > s.reach; basis(g1 ? this._h.set(sd * 0.18, -0.12 - o.y * 1.5, 1) : L.claws ? this._h.set(-sd * 0.12, 0.62, 0.78) : this._h.set(-sd * 0.10, 0.25, 1), g1 ? this._h2.set(0, 1, 0.1) : this._h2.set(sd * 0.25, 1, L.claws ? -0.9 : -0.45), _m); _m.multiply(_m2); hq0.slerp(new THREE.Quaternion().setFromRotationMatrix(_m), Math.max(onG, s.reach)); }
      this.aim('hand' + S, hq0);
    }
    const curl = lerp(lerp(0.32, 0.05, s.quad), -0.25, Math.max(s.reach, s.threat * (act.beat ? -3 : 1))); for (const k of this.fingers) { const sd = k.endsWith('L') ? 1 : -1, ax = this._fx(sd), i = +k[4] || 0; this.fk(k, _q.setFromAxisAngle(ax, curl * (k.includes('b') ? 1.2 : 0.8) + Math.sin(t * 2.1 + i * 1.3 + sd) * 0.05 * (1 + (L.twitch || 0)))); }
    if (B.thumbL) for (const k of ['thumbL', 'thumbR']) this.fk(k, _q.identity());
    if (B.sack) this.fk('sack', _q.setFromEuler(_eu.set(-lean * 0.8 + Math.sin(ph * 4 * Math.PI) * 0.09 * clamp(v / 1.5, 0, 1) + Math.sin(t * 1.1) * 0.015, 0, Math.sin(ph * 2 * Math.PI + 0.7) * 0.10 * clamp(v / 1.5, 0, 1)))); // a load on the back swings a beat behind the steps
    this.extra?.(dt, act);
    // --- eyes, breath and level of detail
    const n = clamp(act.night ?? 0, 0, 1), cd = act.camDist ?? 10, day = L.glowDay ?? 0.1; this.gltf.uniforms.uLit.value = act.lit ?? n * 0.05; this.gltf.uniforms.uRim.value.setHex(L.rimC ?? 0x8899bb).multiplyScalar(act.rim ?? n * 0.3); this.gltf.uniforms.uUnder.value.setHex(L.underC ?? 0xff7040).multiplyScalar(act.under ?? 0); this.gltf.uniforms.uGlow.value = Math.max(n, day) * (L.glowK ?? 1.6) + s.roar * 0.4; for (const e of this.eyes) { e.material.opacity = Math.max(n, day) * (0.75 + 0.15 * Math.sin(t * 3)); e.scale.setScalar(clamp(cd * 0.011, 0.13, 0.75) * (L.glowSize || 1)); }
    if (this.fur) { const N = cd < 7 ? L.shells : cd < 16 ? Math.ceil(L.shells * 0.7) : cd < 32 ? Math.ceil(L.shells * 0.4) : 0; this.fur.visible = N > 0; this.gltf.uniforms.uFurOn.value = N ? 1 : 0; if (N) { this.gltf.furGeo.instanceCount = N; this.gltf.uniforms.uShells.value = N; } } if (this.mesh.hair) this.mesh.hair.visible = cd < 90;
    this.hang(cd);
  }
  // drool strands stretch between the upper and lower teeth as the mouth opens
  hang(cd) {
    if (!this.drool?.length) return; const open = this.s.jaw > 0.12 && cd < 30; if (open) this.group.updateWorldMatrix(true, true);
    for (const m of this.drool) {
      const d = m.userData.d; m.visible = open && !!this.B.head && !!this.B.jaw; if (!m.visible) continue;
      const a = this.group.worldToLocal(this.B.head.localToWorld(_a.copy(d.a))), b = this.group.worldToLocal(this.B.jaw.localToWorld(_b.copy(d.b))), len = a.distanceTo(b); if (len > d.rest + this.H * 0.085) { m.visible = false; continue; } // it snaps
      m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, _c.subVectors(b, a).divideScalar(len || 1).negate()); const w = this.H / 2.4; m.scale.set(w * clamp(0.05 / (len + 0.001), 0.6, 1.5), len, w);
    }
  }
  // the axis a finger curls around (across the knuckles)
  _fx(sd) { const k = sd > 0 ? '_f1' : '_f0'; if (!this[k]) { const n = this.handN.clone(), d = this.handD.clone(); if (sd < 0) { n.x *= -1; d.x *= -1; } this[k] = V().crossVectors(d, n).normalize().negate(); } return this[k]; }
  headPos(out = V()) { this.group.updateWorldMatrix(true, false); return out.copy(this.P?.head || V(0, 1.8, 0)).applyMatrix4(this.group.matrixWorld); }
}
Creature.prototype._rh = V(); Creature.prototype._h = V(); Creature.prototype._h2 = V(); Creature.prototype._o = { y: 0, z: 0, r: 0 };
const RESTK = V(0, 0, 1), RESTE = V(0, 0, -1);
