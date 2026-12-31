// The firearms (and the bow), and the hands that hold them in first person. Stocks and frames are cut from side profiles with rounded
// edges, barrels and scopes are turned on a lathe, and the small parts are all there: triggers and guards, bolt, lever, pump, sights,
// sling studs. Every gun points down -z with the grip just below the origin, the barrel at y ≈ 0.05 and the scope at y ≈ 0.12, which
// is what aiming, the muzzle flash and the third-person arms are lined up with. Built once per kind, then copied.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { mergeChildren } from '../world/batch.js';

const PI = Math.PI, mats = new Map();
const M = (key, make) => { let m = mats.get(key); if (!m) mats.set(key, (m = make())); return m; };
const std = (color, roughness, metalness = 0) => M(`${color}_${roughness}_${metalness}`, () => new THREE.MeshStandardMaterial({ color, roughness, metalness }));
const blued = () => steel(0x3a414c, 0.24, 0.86), black = () => steel(0x202124, 0.46, 0.5), polymer = () => std(0x18191b, 0.72), rubber = () => std(0x0e0d0d, 0.95);
const stainless = () => steel(0x9ba0a4, 0.3, 0.88), brass = () => std(0xb8923e, 0.3, 0.85), gold = () => std(0xd9a63a, 0.28, 0.9), bore = () => std(0x050505, 1), glass = () => std(0x24406a, 0.04, 0.9);

// paint: the colours. relief(x, rand, w, h), if there is one, paints a height map in greys: grain, checkering, engraving. shine does the same for how dull it is
function canvasMat(key, w, h, paint, rough, repeat, metal = 0, relief = null, depth = 1, shine = null) {
  return M(key, () => {
    const tex = (fn, srgb) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); let s = 7; fn(x, () => ((s = (s * 16807) % 2147483647) / 2147483647), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); t.anisotropy = 4; return t; };
    const o = { roughness: rough, metalness: metal }; if (paint) o.map = tex(paint, true); if (relief) { o.bumpMap = tex(relief, false); o.bumpScale = depth; } if (shine) o.roughnessMap = tex(shine, false); return new THREE.MeshStandardMaterial(o);
  });
}
// steel that has been carried: hair-fine polishing lines, small scuffs and the odd oily patch in the shine
const steel = (color, rough, metal) => { const m = canvasMat(`steel_${color}_${rough}`, 256, 256, null, Math.min(1, rough * 1.55), [3, 3], metal, null, 0, (x, r, w, h) => { x.fillStyle = '#a4a4a4'; x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const a = r() * w, b = r() * h, R = 14 + r() * 40, q = x.createRadialGradient(a, b, 0, a, b, R), v = r() < 0.5 ? 60 : 235; q.addColorStop(0, `rgba(${v},${v},${v},0.28)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); x.fillStyle = q; x.fillRect(a - R, b - R, R * 2, R * 2); } for (let i = 0; i < 420; i++) { const v = r() < 0.5 ? 70 : 240, a = r() * w, b = r() * h; x.strokeStyle = `rgba(${v},${v},${v},${0.10 + r() * 0.3})`; x.lineWidth = 0.4 + r() * 0.7; x.beginPath(); x.moveTo(a, b); x.lineTo(a + 10 + r() * 60, b + r() * 4 - 2); x.stroke(); } }); m.color.set(color); return m; };
const hex = (c, k = 1) => `rgb(${Math.min(255, ((c >> 16) & 255) * k) | 0},${Math.min(255, ((c >> 8) & 255) * k) | 0},${Math.min(255, (c & 255) * k) | 0})`;
// oiled walnut: long wavy grain that wanders round a couple of knots, dark figured streaks, and open pores you could feel
const grain = (r, h) => { const kn = [0, 1, 2].map(() => [r() * 512, r() * h, 22 + r() * 30]), p = r() * 6; return (u, y) => { let v = y + Math.sin(u * 0.0245 + p) * 7 + Math.sin(u * 0.061 + y * 0.03 + p * 2) * 3; for (const [a, b, R] of kn) { const dx = Math.min(Math.abs(u - a), 512 - Math.abs(u - a)) / 90, d = y - b; v += Math.sign(d || 1) * R * Math.exp(-dx * dx - (d / 46) ** 2) * 0.55; } return v; }; };
const wood = (c) => canvasMat('wood' + c, 512, 256, (x, r, w, h) => {
  x.fillStyle = hex(c, 0.98); x.fillRect(0, 0, w, h); const G = grain(r, h);
  for (let i = 0; i < 9; i++) { const y = r() * h; x.strokeStyle = r() < 0.6 ? hex(c, 0.42) : hex(c, 1.5); x.globalAlpha = 0.16; x.lineWidth = 10 + r() * 26; x.beginPath(); for (let u = 0; u <= w; u += 8) x[u ? 'lineTo' : 'moveTo'](u, G(u, y)); x.stroke(); }
  for (let i = 0; i < 330; i++) { const y = r() * h; x.strokeStyle = r() < 0.72 ? hex(c, 0.34 + r() * 0.36) : hex(c, 1.35 + r() * 0.45); x.globalAlpha = 0.14 + r() * 0.4; x.lineWidth = 0.4 + r() * r() * r() * 5; x.beginPath(); for (let u = 0; u <= w; u += 8) x[u ? 'lineTo' : 'moveTo'](u, G(u, y)); x.stroke(); }
  for (let i = 0; i < 1500; i++) { const u = r() * w, y = r() * h; x.strokeStyle = hex(c, 0.22); x.globalAlpha = 0.25 + r() * 0.35; x.lineWidth = 0.7; x.beginPath(); x.moveTo(u, G(u, y)); x.lineTo(u + 6, G(u + 6, y)); x.stroke(); } x.globalAlpha = 1;
}, 0.34, [1.7, 5], 0, (x, r, w, h) => { x.fillStyle = '#b0b0b0'; x.fillRect(0, 0, w, h); const G = grain(r, h); for (let i = 0; i < 1500; i++) { const u = r() * w, y = r() * h; x.strokeStyle = r() < 0.8 ? '#404040' : '#e0e0e0'; x.globalAlpha = 0.35; x.lineWidth = 0.8; x.beginPath(); x.moveTo(u, G(u, y)); x.lineTo(u + 9, G(u + 9, y)); x.stroke(); } }, 0.5);
const flecks = (c) => (x, r, w, h) => { x.fillStyle = c == null ? '#808080' : hex(c); x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { x.fillStyle = c == null ? (r() < 0.5 ? '#404040' : '#d0d0d0') : hex(c, r() < 0.5 ? 0.6 : 1.5); x.globalAlpha = 0.5; x.fillRect(r() * w, r() * h, 1.4, 1.4); } };
const speckle = (c) => canvasMat('syn' + c, 128, 128, flecks(c), 0.72, [6, 14], 0, flecks(null), 0.6);
// checkering: rows of little pyramids, cut both ways, that light up on one side
const diamonds = (a, b) => (x, r, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); x.lineWidth = 2.6; for (let i = -64; i <= 128; i += 8) for (const k of [1, -1]) { x.strokeStyle = b; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + k * 64, 64); x.stroke(); } };
const checker = (c) => canvasMat('chk' + c, 64, 64, diamonds(hex(c, 0.95), hex(c, 0.4)), 0.55, [22, 22], 0, diamonds('#ffffff', '#202020'), 1.6);

function add(g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o; }
// a part cut from a side view. path: [z, y] to go in a straight line, [z, y, cz, cy] to curve towards it. w = thickness, b = edge rounding
function side(g, m, path, w, b = 0.006, x = 0) {
  const s = new THREE.Shape(); s.moveTo(path[0][0], path[0][1]); for (const p of path.slice(1)) p.length > 2 ? s.quadraticCurveTo(p[2], p[3], p[0], p[1]) : s.lineTo(p[0], p[1]);
  const t = Math.min(b, w * 0.42), geo = new THREE.ExtrudeGeometry(s, { depth: w - 2 * t, bevelEnabled: true, bevelThickness: t, bevelSize: t, bevelOffset: -t, bevelSegments: 3, curveSegments: 7 });
  geo.translate(0, 0, -(w - 2 * t) / 2); geo.rotateY(-PI / 2); return add(g, toCreasedNormals(geo, 0.75), m, x, 0, 0);
}
// turned on a lathe: [z, radius] pairs
function turn(g, m, prof, y, x = 0, seg = 16) {
  const pts = [...prof].sort((a, b) => b[0] - a[0]).map(([z, r]) => new THREE.Vector2(r, -z)); const geo = new THREE.LatheGeometry(pts, seg); geo.rotateX(-PI / 2); return add(g, toCreasedNormals(geo, 0.7), m, x, y, 0);
}
const rod = (g, m, x, y, z0, z1, r, seg = 12) => turn(g, m, [[z0, 0.0001], [z0, r], [z1, r], [z1, 0.0001]], y, x, seg);
const tube = (g, m, pts, r, seg = 18, sides = 7) => add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, sides), m);
const box = (g, m, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => add(g, new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.28), m, x, y, z, rx, ry, rz);
const ball = (g, m, r, x, y, z) => add(g, new THREE.SphereGeometry(r, 10, 8), m, x, y, z);
const hoop = (g, m, R, r, x, y, z) => add(g, new THREE.TorusGeometry(R, r, 6, 18), m, x, y, z);

// ------------------------------------------------------------------ shared parts
function triggerGroup(g, m, z = 0, y = -0.022) {
  tube(g, m, [[0, y, z - 0.048], [0, y - 0.028, z - 0.038], [0, y - 0.037, z - 0.006], [0, y - 0.028, z + 0.028], [0, y - 0.004, z + 0.044]], 0.0033);
  tube(g, m, [[0, y + 0.004, z + 0.002], [0, y - 0.014, z - 0.004], [0, y - 0.026, z + 0.004]], 0.0028, 8);
}
// barrel from the action forward, with a crowned muzzle and a dark bore
function barrel(g, m, z0, z1, r0, r1, y, x = 0) {
  turn(g, m, [[z0, r0 * 1.18], [z0 - 0.07, r0 * 1.18], [z0 - 0.1, r0], [z1 + 0.012, r1], [z1 + 0.008, r1 * 1.08], [z1, r1 * 1.08], [z1, r1 * 0.55]], y, x, 14);
  add(g, new THREE.CircleGeometry(r1 * 0.58, 12), bore(), x, y, z1 - 0.0006, 0, PI);
}
function ironSights(g, m, zFront, yBarrel) {
  side(g, m, [[zFront + 0.03, yBarrel], [zFront + 0.006, yBarrel + 0.018], [zFront - 0.014, yBarrel]], 0.012, 0.002); box(g, m, 0.004, 0.11 - yBarrel - 0.006, 0.006, 0, (0.11 + yBarrel + 0.006) / 2, zFront); ball(g, brass(), 0.0028, 0, 0.111, zFront + 0.002);
  box(g, m, 0.028, 0.008, 0.02, 0, 0.08, -0.06); for (const s of [-1, 1]) box(g, m, 0.009, 0.03, 0.006, s * 0.009, 0.095, -0.055);
}
function scope(g, o) {
  const L = o.scopeLen || 0.3, bell = o.scopeBell || 0.028, y = 0.115 + bell * 0.3, z = -0.08, a = z + L / 2, f = z - L / 2, m = black();
  turn(g, m, [[a + 0.055, 0.0195], [a + 0.05, 0.022], [a + 0.014, 0.022], [a - 0.012, 0.0165], [f + 0.045, 0.0165], [f + 0.004, bell], [f - 0.05, bell * 1.02], [f - 0.054, bell * 0.94]], y, 0, 20);
  add(g, new THREE.CircleGeometry(bell * 0.86, 18), glass(), 0, y, f - 0.047, 0, PI); add(g, new THREE.CircleGeometry(0.0185, 18), glass(), 0, y, a + 0.05);
  hoop(g, m, 0.0222, 0.002, 0, y, a + 0.024); hoop(g, stainless(), bell * 1.0, 0.0012, 0, y, f - 0.036);
  for (const rz of [f + 0.075, a - 0.05]) { hoop(g, black(), 0.0185, 0.004, 0, y, rz); box(g, black(), 0.016, y - 0.07, 0.016, 0, (y + 0.07) / 2 - 0.012, rz); }
  box(g, black(), 0.018, 0.008, L * 0.55, 0, 0.071, z);
  const turret = (tm, r, h, side_) => { const c = new THREE.CylinderGeometry(r, r, h, 20); if (side_) { add(g, c, tm, 0.0165 + h / 2, y, z + 0.01, 0, 0, PI / 2); add(g, new THREE.CylinderGeometry(r * 0.82, r * 0.82, 0.006, 20), black(), 0.0165 + h + 0.003, y, z + 0.01, 0, 0, PI / 2); } else { add(g, c, tm, 0, y + 0.0165 + h / 2, z + 0.01); add(g, new THREE.CylinderGeometry(r * 0.82, r * 0.82, 0.006, 20), black(), 0, y + 0.0165 + h + 0.003, z + 0.01); for (let i = 0; i < 14; i++) { const q = (i / 14) * 2 * PI; box(g, black(), 0.0016, h * 0.7, 0.0016, Math.sin(q) * r, y + 0.0165 + h / 2, z + 0.01 + Math.cos(q) * r); } } };
  turret(o.ballistix ? gold() : m, o.ballistix ? 0.0185 : 0.012, o.ballistix ? 0.036 : 0.02, false); turret(m, 0.012, 0.018, true);
}
const butt = (g, z, y0, y1, w) => { side(g, rubber(), [[z, y0], [z, y1], [z + 0.024, y1 - 0.004], [z + 0.022, y0 + 0.004, z + 0.03, (y0 + y1) / 2]], w, 0.006); side(g, std(0xd8d0c0, 0.5), [[z - 0.001, y0 + 0.002], [z - 0.001, y1 - 0.002], [z + 0.002, y1 - 0.002], [z + 0.002, y0 + 0.002]], w * 0.99, 0.001); };
const stud = (g, y, z) => { box(g, black(), 0.008, 0.012, 0.008, 0, y, z); add(g, new THREE.TorusGeometry(0.008, 0.0018, 5, 12), black(), 0, y - 0.01, z, 0, PI / 2); };
// a pistol-grip rifle or shotgun stock with its cheek comb
const sporter = (g, m, fore = -0.4) => side(g, m, [[0.52, -0.078], [0.52, 0.046], [0.31, 0.048], [0.19, 0.03, 0.2, 0.05], [0.075, 0.012, 0.13, -0.004], [0.035, 0.042], [fore + 0.04, 0.042], [fore, 0.022, fore, 0.042], [fore + 0.04, -0.003, fore, -0.002], [-0.1, -0.019], [0.0, -0.023], [0.062, -0.046, 0.042, -0.022], [0.108, -0.073, 0.078, -0.08], [0.18, -0.038, 0.13, -0.038], [0.52, -0.078]], 0.047, 0.014);

// ------------------------------------------------------------------ rifles
function rifle(g, o) {
  const metal = o.metal ? steel(o.metal, 0.3, 0.8) : blued(), st = o.style || (o.lever ? 'lever' : 'classic');
  const col = new THREE.Color(o.color), hsl = col.getHSL({}), synth = o.synthetic ?? (hsl.s < 0.22 || st === 'chassis');
  const stock = o.stockMat || (synth ? speckle(o.color) : wood(o.color)), grip = o.stockMat || (synth ? polymer() : checker(o.color));
  const rim = st === 'rimfire', zM = rim ? -0.69 : st === 'muzzle' ? -0.86 : -0.81, r0 = st === 'chassis' ? 0.0175 : st === 'mountain' || rim ? 0.0115 : 0.0138;
  if (st === 'lever') { // straight western stock, separate fore-end, tube magazine and the loop
    side(g, stock, [[0.52, -0.088], [0.52, 0.042, 0.49, -0.02], [0.36, 0.043], [0.1, 0.026, 0.22, 0.038], [0.065, 0.022], [0.065, -0.022], [0.14, -0.03], [0.52, -0.088, 0.26, -0.038]], 0.044, 0.014); butt(g, 0.518, -0.086, 0.04, 0.044);
    side(g, stock, [[-0.09, 0.036], [-0.34, 0.036], [-0.34, -0.002], [-0.09, -0.008]], 0.046, 0.016);
    side(g, metal, [[0.072, -0.028], [0.072, 0.03], [0.03, 0.07, 0.07, 0.068], [-0.1, 0.07], [-0.1, -0.02], [-0.05, -0.028]], 0.038, 0.008);
    tube(g, metal, [[0, -0.026, -0.052], [0, -0.042, -0.012], [0, -0.045, 0.028], [0, -0.088, 0.036], [0, -0.096, 0.085], [0, -0.072, 0.122], [0, -0.048, 0.104], [0, -0.034, 0.055]], 0.0052, 30); tube(g, metal, [[0, -0.022, 0.004], [0, -0.04, -0.001], [0, -0.05, 0.008]], 0.0028, 8);
    rod(g, metal, 0, 0.022, -0.09, zM + 0.09, 0.0108); barrel(g, metal, -0.1, zM, r0, 0.0098, 0.05);
    for (const z of [-0.34, zM + 0.11]) side(g, metal, [[z, 0.008], [z, 0.064], [z - 0.018, 0.064], [z - 0.018, 0.008]], 0.034, 0.012);
    tube(g, metal, [[0, 0.055, 0.06], [0, 0.076, 0.072], [0, 0.082, 0.09]], 0.0045, 6); box(g, bore(), 0.004, 0.02, 0.07, 0.018, 0.048, -0.03); box(g, brass(), 0.004, 0.014, 0.03, 0.0192, 0.008, -0.04);
    stud(g, -0.074, 0.44); stud(g, -0.01, -0.3);
  } else {
    if (st === 'chassis') { // skeleton chassis: slotted fore-end, adjustable cheek piece, box magazine, muzzle brake
      side(g, stock, [[0.06, 0.038], [-0.4, 0.038], [-0.42, 0.014], [-0.4, -0.012], [-0.09, -0.012], [-0.08, -0.028], [0.06, -0.026]], 0.05, 0.008);
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) box(g, bore(), 0.003, 0.012, 0.038, s * 0.0248, 0.012, -0.14 - i * 0.056);
      side(g, stock, [[0.06, 0.036], [0.4, 0.036], [0.4, 0.012], [0.2, 0.01], [0.09, -0.012]], 0.024, 0.005); side(g, stock, [[0.17, -0.052], [0.4, -0.082], [0.4, -0.058], [0.2, -0.032]], 0.024, 0.005); side(g, stock, [[0.39, -0.086], [0.39, 0.05], [0.43, 0.05], [0.43, -0.086]], 0.046, 0.01); butt(g, 0.43, -0.086, 0.05, 0.046);
      side(g, polymer(), [[0.19, 0.04], [0.2, 0.062], [0.34, 0.062], [0.34, 0.04]], 0.044, 0.012);
      side(g, polymer(), [[0.035, -0.015], [0.1, -0.12, 0.05, -0.08], [0.14, -0.112], [0.095, 0.0]], 0.032, 0.012);
      side(g, black(), [[-0.095, -0.02], [-0.108, -0.13], [-0.048, -0.135], [-0.035, -0.022]], 0.026, 0.004);
      for (let i = 0; i < 3; i++) rod(g, black(), 0, 0.05, zM - i * 0.017, zM - 0.011 - i * 0.017, 0.022, 10); rod(g, black(), 0, 0.05, zM + 0.005, zM - 0.04, 0.014);
    } else {
      sporter(g, stock, st === 'mountain' ? -0.34 : -0.4); butt(g, 0.518, -0.076, 0.045, 0.047);
      for (const p of [[[-0.18, 0.02], [-0.33, 0.022], [-0.34, 0.006], [-0.18, -0.006]], [[0.076, 0.0], [0.05, -0.03], [0.1, -0.062], [0.128, -0.042]]]) side(g, grip, p, 0.0482, 0.002);
      box(g, std(0x1b1816, 0.4), 0.036, 0.008, 0.044, 0, -0.072, 0.11, -0.45);
      stud(g, -0.07, 0.44); stud(g, -0.012, st === 'mountain' ? -0.27 : -0.33);
    }
    barrel(g, metal, -0.14, zM, r0, st === 'chassis' ? 0.0135 : r0 * 0.68, 0.05);
    turn(g, metal, [[0.075, 0.0001], [0.075, 0.015], [0.05, 0.018], [-0.13, 0.018], [-0.14, 0.0165]], 0.05);
    box(g, bore(), 0.004, 0.014, 0.075, 0.0172, 0.055, -0.04);
    if (st === 'muzzle') { rod(g, std(0xb08a4a, 0.45, 0.5), 0, 0.027, -0.39, zM + 0.04, 0.0052); for (const z of [-0.52, zM + 0.14]) box(g, metal, 0.014, 0.026, 0.012, 0, 0.033, z); box(g, black(), 0.008, 0.03, 0.012, 0, 0.078, 0.07, -0.5); }
    else if (rim) { box(g, black(), 0.022, 0.085, 0.04, 0, -0.055, -0.065, 0.1); tube(g, metal, [[0.016, 0.052, -0.02], [0.034, 0.052, -0.02]], 0.004, 4); ball(g, black(), 0.006, 0.036, 0.052, -0.02); }
    else { // bolt handle with its knob, and the magazine floorplate
      tube(g, stainless(), [[0.014, 0.052, 0.038], [0.036, 0.046, 0.042], [0.048, 0.022, 0.052], [0.052, 0.01, 0.056]], 0.0046, 10); ball(g, metal, 0.0105, 0.054, 0.002, 0.058); rod(g, stainless(), 0, 0.05, 0.096, 0.074, 0.011);
      if (st !== 'chassis') side(g, metal, [[-0.11, -0.026], [-0.105, -0.032], [-0.035, -0.032], [-0.028, -0.026]], 0.028, 0.004);
    }
    triggerGroup(g, metal);
  }
  if (o.noScope) ironSights(g, black(), zM + 0.05, 0.059); else scope(g, o);
}

// ------------------------------------------------------------------ shotguns
function shotgun(g, o) {
  const metal = blued(), stock = wood(o.color), synth = new THREE.Color(o.color).getHSL({}).s < 0.22, sm = synth ? speckle(o.color) : stock, grip = synth ? polymer() : checker(o.color);
  side(g, sm, [[0.5, -0.084], [0.5, 0.036], [0.3, 0.04], [0.1, 0.028, 0.19, 0.038], [0.055, 0.03], [0.055, -0.024], [0.098, -0.06, 0.07, -0.052], [0.17, -0.038, 0.125, -0.04], [0.5, -0.084]], 0.046, 0.014); butt(g, 0.498, -0.082, 0.034, 0.046); side(g, grip, [[0.068, -0.004], [0.06, -0.03], [0.096, -0.052], [0.13, -0.03]], 0.047, 0.002); stud(g, -0.074, 0.42);
  side(g, o.double ? stainless() : metal, [[0.064, -0.028], [0.064, 0.036], [0.02, 0.078, 0.062, 0.076], [-0.12, 0.078], [-0.125, -0.012], [-0.1, -0.028]], 0.042, 0.01);
  box(g, bore(), 0.004, 0.024, 0.07, 0.0205, 0.052, -0.045); triggerGroup(g, metal, 0.004, -0.028);
  if (o.double) { // one barrel over the other, wooden fore-end
    for (const y of [0.066, 0.038]) barrel(g, metal, -0.11, -0.83, 0.012, 0.0115, y);
    side(g, sm, [[-0.122, 0.05], [-0.36, 0.05], [-0.385, 0.036, -0.385, 0.05], [-0.34, 0.006, -0.37, 0.01], [-0.122, -0.012]], 0.05, 0.018); side(g, grip, [[-0.17, 0.038], [-0.31, 0.038], [-0.3, 0.014], [-0.17, 0.004]], 0.0512, 0.002);
    ball(g, brass(), 0.0042, 0, 0.082, -0.815); box(g, metal, 0.008, 0.004, 0.7, 0, 0.078, -0.47); box(g, stainless(), 0.008, 0.004, 0.04, 0, 0.08, 0.05);
  } else {
    barrel(g, metal, -0.11, -0.83, 0.0135, 0.0118, 0.06); rod(g, metal, 0, 0.026, -0.11, -0.6, 0.0125); rod(g, black(), 0, 0.026, -0.6, -0.628, 0.015);
    const rib = []; for (let i = 0; i <= 9; i++) { const z = -0.25 - i * 0.021; rib.push([z, 0.0235], [z - 0.011, 0.0235], [z - 0.0135, 0.0195], [z - 0.0185, 0.0195]); } turn(g, sm, [[-0.235, 0.014], ...rib, [-0.45, 0.02], [-0.462, 0.014]], 0.024);
    for (const s of [-0.012, 0.012]) box(g, metal, 0.004, 0.008, 0.15, s, 0.022, -0.18);
    hoop(g, metal, 0.0135, 0.003, 0, 0.026, -0.57); box(g, metal, 0.007, 0.022, 0.012, 0, 0.042, -0.57);
    if (o.slug) { turn(g, black(), [[0.03, 0.02], [0.0, 0.02], [-0.015, 0.0155], [-0.2, 0.0155], [-0.22, 0.021], [-0.25, 0.021]], 0.12); add(g, new THREE.CircleGeometry(0.018, 14), glass(), 0, 0.12, -0.248, 0, PI); add(g, new THREE.CircleGeometry(0.017, 14), glass(), 0, 0.12, 0.028); for (const z of [-0.03, -0.16]) box(g, black(), 0.014, 0.038, 0.016, 0, 0.092, z); ironSights(g, black(), -0.79, 0.07); }
    else { box(g, metal, 0.008, 0.004, 0.68, 0, 0.077, -0.45); for (let i = 0; i < 9; i++) box(g, metal, 0.004, 0.006, 0.008, 0, 0.072, -0.16 - i * 0.078); ball(g, brass(), 0.0045, 0, 0.083, -0.785); }
  }
}

// ------------------------------------------------------------------ handguns
function pistol(g, o) {
  const slideM = steel(new THREE.Color(o.color).lerp(new THREE.Color(0x40444a), 0.35).getHex(), 0.3, 0.8), frame = steel(o.color, 0.55, 0.3);
  side(g, slideM, [[0.062, -0.008], [0.062, 0.022], [0.05, 0.028], [-0.155, 0.028], [-0.172, 0.018], [-0.172, -0.008]], 0.029, 0.006);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) box(g, bore(), 0.0016, 0.028, 0.0028, s * 0.0147, 0.01, 0.054 - i * 0.0065);
  box(g, bore(), 0.018, 0.004, 0.042, 0.006, 0.0275, -0.045); box(g, stainless(), 0.014, 0.003, 0.038, 0.004, 0.0282, -0.046);
  box(g, black(), 0.005, 0.01, 0.008, 0, 0.0325, -0.158); for (const s of [-1, 1]) box(g, black(), 0.007, 0.011, 0.01, s * 0.0075, 0.0325, 0.046); ball(g, std(0xe8f0d0, 0.4), 0.0014, 0, 0.0355, -0.154);
  turn(g, stainless(), [[-0.168, 0.0075], [-0.181, 0.0075], [-0.181, 0.0045]], 0.012); add(g, new THREE.CircleGeometry(0.0048, 10), bore(), 0, 0.012, -0.1815, 0, PI); rod(g, black(), 0, -0.002, -0.168, -0.176, 0.0045, 8);
  side(g, frame, [[0.058, -0.009], [-0.162, -0.009], [-0.162, -0.028], [-0.075, -0.03], [-0.07, -0.038], [0.016, -0.038], [0.012, -0.03], [0.03, -0.05], [0.052, -0.125], [0.104, -0.118], [0.08, -0.04, 0.078, -0.07], [0.078, -0.016, 0.07, -0.026]], 0.028, 0.008);
  for (let i = 0; i < 3; i++) box(g, frame, 0.0295, 0.004, 0.01, 0, -0.027, -0.145 + i * 0.022);
  side(g, checker(o.color), [[0.03, -0.042], [0.054, -0.113], [0.092, -0.107], [0.072, -0.042]], 0.0335, 0.004); box(g, black(), 0.03, 0.012, 0.062, 0, -0.127, 0.08, -0.14);
  triggerGroup(g, frame, -0.012, -0.034); tube(g, black(), [[0, 0.002, 0.062], [0, 0.016, 0.074], [0, 0.028, 0.074]], 0.0042, 6); rod(g, stainless(), 0.0155, -0.018, 0.02, 0.006, 0.004, 8);
}
function revolver(g, o) {
  const L = o.big ? 0.26 : 0.19, cap = (o.name || '').includes('Cap'), metal = cap ? std(0x6a5526, 0.38, 0.7) : new THREE.Color(o.color).getHSL({}).l > 0.36 ? stainless() : steel(0x585c60, 0.3, 0.85), z1 = -0.06 - L;
  barrel(g, metal, -0.045, z1, 0.0092, 0.0098, 0.015);
  if (o.big) { side(g, metal, [[-0.05, 0.012], [z1 + 0.012, 0.012], [z1 + 0.03, -0.01], [-0.05, -0.014]], 0.017, 0.005); box(g, metal, 0.008, 0.006, L - 0.02, 0, 0.0285, (-0.05 + z1) / 2); for (let i = 0; i < 5; i++) box(g, bore(), 0.0086, 0.002, 0.012, 0, 0.0316, -0.09 - i * 0.036); } else rod(g, metal, 0, -0.002, -0.05, -0.05 - L * 0.62, 0.0052);
  turn(g, metal, [[0.013, 0.0001], [0.013, 0.0225], [0.01, 0.0255], [-0.042, 0.0255], [-0.046, 0.022], [-0.046, 0.0001]], 0.006, 0, 24);
  for (let i = 0; i < 6; i++) { const q = (i / 6) * 2 * PI + 0.52; rod(g, bore(), Math.sin(q) * 0.0237, 0.006 + Math.cos(q) * 0.0237, -0.022, -0.044, 0.0045, 8); }
  side(g, metal, [[0.052, -0.032], [0.05, 0.022], [0.03, 0.04, 0.048, 0.038], [-0.058, 0.04], [-0.058, 0.03], [0.016, 0.03], [0.016, -0.02], [-0.046, -0.022], [-0.05, -0.034]], 0.022, 0.004);
  side(g, o.big ? checker(0x2a2420) : wood(cap ? 0x4a2a16 : 0x6a3c1e), [[0.034, -0.012], [0.062, -0.01], [0.112, -0.122, 0.085, -0.055], [0.096, -0.14, 0.118, -0.14], [0.058, -0.128], [0.036, -0.045, 0.062, -0.078]], 0.033, 0.013);
  for (const s of [-1, 1]) ball(g, brass(), 0.0042, s * 0.0165, -0.062, 0.066);
  triggerGroup(g, metal, -0.006, -0.028); tube(g, metal, [[0, 0.016, 0.046], [0, 0.036, 0.058], [0, 0.047, 0.072]], 0.0042, 8); box(g, black(), 0.004, 0.012, 0.012, 0, 0.033, z1 + 0.012); box(g, black(), 0.016, 0.007, 0.012, 0, 0.044, 0.03);
}
function flintlock(g, o) {
  const w = wood(o.color), iron = steel(0x4a4c4e, 0.42, 0.75);
  side(g, w, [[0.56, -0.105], [0.565, 0.028], [0.4, 0.036], [0.12, 0.028, 0.2, 0.01], [0.04, 0.05], [-0.68, 0.052], [-0.7, 0.036, -0.7, 0.052], [-0.66, 0.02], [-0.1, -0.016], [0.02, -0.022], [0.09, -0.056, 0.06, -0.026], [0.2, -0.05, 0.13, -0.066], [0.56, -0.105, 0.34, -0.052]], 0.043, 0.013);
  side(g, brass(), [[0.557, -0.108], [0.567, 0.03], [0.58, 0.028], [0.572, -0.106]], 0.046, 0.004);
  add(g, new THREE.CylinderGeometry(0.0145, 0.0165, 1.06, 8), iron, 0, 0.066, -0.5, PI / 2); add(g, new THREE.CircleGeometry(0.008, 10), bore(), 0, 0.066, -1.0305, 0, PI);
  side(g, brass(), [[0.075, 0.018], [0.06, 0.056], [-0.05, 0.056], [-0.075, 0.032], [-0.02, 0.012]], 0.006, 0.002, 0.0235);
  tube(g, iron, [[0.03, 0.04, 0.03], [0.033, 0.072, 0.052], [0.033, 0.098, 0.034], [0.03, 0.106, 0.012]], 0.0055, 12); box(g, std(0x7a7468, 0.6), 0.012, 0.012, 0.016, 0.029, 0.104, 0.004);
  side(g, iron, [[-0.028, 0.06], [-0.014, 0.098], [-0.028, 0.096], [-0.04, 0.062]], 0.01, 0.002, 0.026); box(g, iron, 0.016, 0.008, 0.026, 0.022, 0.062, -0.03);
  tube(g, std(0x8a6a3a, 0.6), [[0, -0.014, -0.14], [0, 0.0, -0.42], [0, 0.018, -0.66], [0, 0.036, -0.93]], 0.0056, 16, 8); ball(g, brass(), 0.0072, 0, 0.036, -0.93);
  for (const [y, z] of [[-0.004, -0.35], [0.01, -0.55]]) hoop(g, brass(), 0.0082, 0.0026, 0, y, z);
  side(g, brass(), [[-0.67, 0.018], [-0.67, 0.056], [-0.705, 0.052], [-0.705, 0.022]], 0.04, 0.008);
  triggerGroup(g, brass(), 0.02, -0.022); box(g, brass(), 0.004, 0.012, 0.01, 0, 0.087, -0.99); box(g, iron, 0.018, 0.012, 0.01, 0, 0.087, -0.1);
}
function bow(g, o) {
  const riser = std(o.color, 0.45, 0.35), limb = std(0x20231c, 0.5, 0.2), string = std(0xd8d4c4, 0.8);
  side(g, riser, [[0.012, -0.19], [0.03, -0.09, 0.01, -0.13], [0.02, -0.045], [0.034, 0.0, 0.05, -0.022], [0.0, 0.05, 0.008, 0.02], [0.03, 0.19, -0.028, 0.11], [0.012, 0.196], [-0.028, 0.13, -0.006, 0.168], [-0.022, -0.13, -0.05, 0.0], [-0.004, -0.19, -0.014, -0.17]], 0.024, 0.007);
  box(g, rubber(), 0.031, 0.1, 0.03, 0, -0.048, 0.016, -0.12);
  for (const s of [-1, 1]) {
    for (const x of [-0.011, 0.011]) tube(g, limb, [[x, s * 0.185, 0.02], [x, s * 0.3, 0.038], [x, s * 0.39, 0.078], [x, s * 0.442, 0.128]], 0.0062, 14, 6);
    add(g, new THREE.CylinderGeometry(0.038, 0.038, 0.008, 18), black(), 0, s * 0.446, 0.13, 0, 0, PI / 2); add(g, new THREE.TorusGeometry(0.038, 0.004, 5, 18), stainless(), 0, s * 0.446, 0.13, 0, PI / 2); rod(g, stainless(), 0, s * 0.446, 0.138, 0.122, 0.006);
    box(g, black(), 0.034, 0.03, 0.03, 0, s * 0.19, 0.02);
  }
  tube(g, string, [[0, -0.442, 0.166], [0, 0, 0.168], [0, 0.442, 0.166]], 0.0016, 8, 4); for (const x of [-0.005, 0.005]) tube(g, black(), [[x, -0.446, 0.096], [x * 2, 0, 0.11], [x, 0.446, 0.096]], 0.0012, 8, 4);
  hoop(g, black(), 0.032, 0.005, -0.034, 0.085, -0.035); box(g, black(), 0.03, 0.008, 0.012, -0.016, 0.052, -0.02);
  for (const [dy, c] of [[0.012, 0x40ff50], [-0.002, 0xffd020], [-0.016, 0xff4030]]) { rod(g, std(c, 0.3), -0.034, 0.085 + dy, -0.03, -0.04, 0.0028, 6); box(g, black(), 0.03, 0.0014, 0.0014, -0.05, 0.085 + dy, -0.035); }
  rod(g, black(), 0, -0.09, -0.02, -0.2, 0.0075); rod(g, rubber(), 0, -0.09, -0.19, -0.25, 0.015); // stabiliser
  rod(g, std(0x2a2c2e, 0.35, 0.6), 0.014, 0.018, 0.17, -0.4, 0.0042, 6); turn(g, stainless(), [[-0.4, 0.0055], [-0.446, 0.0001]], 0.018, 0.014, 4);
  for (let i = 0; i < 3; i++) { const q = (i / 3) * 2 * PI; box(g, std(i ? 0xf07018 : 0xf0f0e8, 0.7), 0.0012, 0.022, 0.06, 0.014 + Math.sin(q) * 0.012, 0.018 + Math.cos(q) * 0.012, 0.12, 0, 0, -q); }
}

// ------------------------------------------------------------------ the Giant Slayer: what you get for beating the story's last boss. A heavy double rifle, the
// real kind made for the biggest game there is, built with what was left of the monster: its antler, its claws, a tooth, and one small amber eye in the hinge
const antler = () => canvasMat('antler', 512, 256, (x, r, w, h) => {
  x.fillStyle = '#6a553b'; x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const a = r() * w, b = r() * h, R = 20 + r() * 50, c = r() < 0.42 ? '196,180,146' : '52,36,22'; for (const o of [0, -w, w]) { const q = x.createRadialGradient(a + o, b, 0, a + o, b, R); q.addColorStop(0, `rgba(${c},0.5)`); q.addColorStop(1, `rgba(${c},0)`); x.fillStyle = q; x.fillRect(a + o - R, b - R, R * 2, R * 2); } } furrows(x, r, w, h, ['#24170c', '#b8a681']);
}, 0.5, [4.5, 13], 0, (x, r, w, h) => { x.fillStyle = '#b8b8b8'; x.fillRect(0, 0, w, h); furrows(x, r, w, h, ['#101010', '#ffffff']); }, 4);
function furrows(x, r, w, h, [dark, pale]) { for (let i = 0; i < 260; i++) { const y = r() * h, a = r() * w, l = 40 + r() * 150, p = r() * 6; x.strokeStyle = r() < 0.7 ? dark : pale; x.globalAlpha = 0.18 + r() * 0.5; x.lineWidth = 0.6 + r() * r() * 4; for (const o of [0, -w]) { x.beginPath(); for (let u = 0; u <= l; u += 8) x[u ? 'lineTo' : 'moveTo'](a + o + u, y + Math.sin(u * 0.05 + p) * 2.5); x.stroke(); } } x.globalAlpha = 1; } // carries on round the edge, so it tiles
// the giant's face, scrolls and a border, cut into the lock plates. gold: the colours; otherwise the depth
function engrave(x, w, h, line, inlay) {
  x.lineCap = x.lineJoin = 'round'; const S = (pts, lw, c) => { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.stroke(); };
  const scroll = (cx, cy, R, dir, a0) => { const P = []; for (let t = 0; t < 15; t += 0.2) { const k = R * (1 - t / 15.5); P.push([cx + Math.cos(a0 + dir * t) * k, cy + Math.sin(a0 + dir * t) * k]); } S(P, 3.2, line); for (let t = 0; t < 11; t += 0.62) { const k = R * (1 - t / 15.5), a = a0 + dir * t, q = a + dir * 0.5; S([[cx + Math.cos(a) * k, cy + Math.sin(a) * k], [cx + Math.cos(q) * k * 1.22, cy + Math.sin(q) * k * 1.22], [cx + Math.cos(q + 0.16 * dir) * k * 1.05, cy + Math.sin(q + 0.16 * dir) * k * 1.05]], 2.2, line); } };
  for (const [a, b, R, d, q] of [[92, 150, 62, 1, 2], [205, 96, 48, -1, 1], [214, 208, 50, 1, 4], [806, 96, 48, 1, 2], [800, 208, 50, -1, 5], [925, 150, 62, -1, 1], [318, 60, 34, 1, 0], [318, 246, 34, -1, 0], [706, 60, 34, -1, 3], [706, 246, 34, 1, 3]]) scroll(a, b, R, d, q);
  for (let i = 0; i < 128; i++) for (const y of [10, h - 10]) S([[i * 8 + 1, y], [i * 8 + 5, y + (y < 50 ? 7 : -7)]], 2, line);
  const g = inlay, cx = 512, cy = 176, two = (pts, lw) => { for (const s of [1, -1]) S(pts.map(([a, b]) => [cx + s * a, cy + b]), lw, g); }; // the giant, looking straight at you
  two([[22, -42], [60, -66], [110, -78], [150, -110], [160, -140]], 9); two([[58, -65], [50, -104], [62, -134]], 6.5); two([[88, -74], [92, -112], [110, -140]], 6); two([[124, -88], [132, -116]], 5); two([[60, -66], [74, -44]], 4);
  x.fillStyle = g; x.beginPath(); x.moveTo(cx - 52, cy - 34); x.quadraticCurveTo(cx, cy - 62, cx + 52, cy - 34); x.quadraticCurveTo(cx + 66, cy + 10, cx + 44, cy + 52); x.quadraticCurveTo(cx, cy + 88, cx - 44, cy + 52); x.quadraticCurveTo(cx - 66, cy + 10, cx - 52, cy - 34); x.fill();
  x.fillStyle = line; for (const s of [1, -1]) { x.beginPath(); x.moveTo(cx + s * 10, cy - 2); x.lineTo(cx + s * 44, cy - 18); x.lineTo(cx + s * 38, cy + 4); x.closePath(); x.fill(); x.beginPath(); x.ellipse(cx + s * 6, cy + 18, 3, 7, s * -0.4, 0, 7); x.fill(); } x.beginPath(); x.moveTo(cx - 46, cy + 30); x.quadraticCurveTo(cx, cy + 40, cx + 46, cy + 30); x.quadraticCurveTo(cx, cy + 86, cx - 46, cy + 30); x.fill(); x.fillStyle = g; for (let i = -4; i <= 4; i++) { x.beginPath(); x.moveTo(cx + i * 9.5 - 4, cy + 34); x.lineTo(cx + i * 9.5 + 4, cy + 34); x.lineTo(cx + i * 9.5, cy + 54); x.fill(); }
}
const locks = () => canvasMat('locks', 1024, 306, (x, r, w, h) => { // colours from the hardening fire: blue, straw and smoke
  x.fillStyle = '#737d86'; x.fillRect(0, 0, w, h); for (let i = 0; i < 150; i++) { const a = r() * w, b = r() * h, R = 16 + r() * 62, q = x.createRadialGradient(a, b, R * 0.2, a, b, R), c = ['52,84,122', '150,116,66', '104,74,56', '150,160,168', '66,72,92'][(r() * 5) | 0]; q.addColorStop(0, `rgba(${c},0.62)`); q.addColorStop(1, `rgba(${c},0)`); x.fillStyle = q; x.fillRect(a - R, b - R, R * 2, R * 2); } engrave(x, w, h, 'rgba(14,14,18,0.85)', '#e2ae4c');
}, 0.3, [1, 1], 0.9, (x, r, w, h) => { x.fillStyle = '#a0a0a0'; x.fillRect(0, 0, w, h); engrave(x, w, h, '#101010', '#ffffff'); }, 1.8);
const amber = () => { const m = canvasMat('amber', 128, 128, (x, r, w) => { const c = w / 2, q = x.createRadialGradient(c, c, 3, c, c, c); q.addColorStop(0, '#ffc860'); q.addColorStop(0.45, '#d9720e'); q.addColorStop(0.85, '#7a2604'); q.addColorStop(1, '#1c0800'); x.fillStyle = q; x.fillRect(0, 0, w, w); for (let i = 0; i < 110; i++) { const a = r() * 6.28, k = 12 + r() * 16; x.strokeStyle = r() < 0.5 ? '#ffd88a' : '#5a1c02'; x.globalAlpha = 0.2 + r() * 0.35; x.beginPath(); x.moveTo(c + Math.cos(a) * k, c + Math.sin(a) * k); x.lineTo(c + Math.cos(a) * 56, c + Math.sin(a) * 56); x.stroke(); } x.globalAlpha = 1; x.fillStyle = '#050100'; x.beginPath(); x.ellipse(c, c, 7, 44, 0, 0, 7); x.fill(); }, 0.04, [1, 1]); m.emissive.set(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 0.55; return m; };
const leather = () => canvasMat('leather', 256, 256, (x, r, w, h) => { x.fillStyle = '#4a2a18'; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.6 ? '#2c160c' : '#6e4428'; x.globalAlpha = 0.3; x.beginPath(); x.arc(r() * w, r() * h, 1 + r() * 4, 0, 7); x.fill(); } x.globalAlpha = 1; }, 0.62, [8, 8], 0, (x, r, w, h) => { x.fillStyle = '#909090'; x.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { x.fillStyle = r() < 0.6 ? '#404040' : '#d0d0d0'; x.globalAlpha = 0.4; x.beginPath(); x.arc(r() * w, r() * h, 0.8 + r() * 2.4, 0, 7); x.fill(); } }, 0.8);
function horn(g, m, pts, r0, sides = 10, seg = 20, flat = 1) { // a tube that tapers to a point: claws and teeth
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), geo = new THREE.TubeGeometry(c, seg, r0, sides), P = geo.attributes.position, v = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { const t = i / seg, k = Math.max(0.02, 1 - t ** 1.5); c.getPointAt(t, o); for (let j = 0; j <= sides; j++) { const n = i * (sides + 1) + j; v.fromBufferAttribute(P, n).sub(o).multiplyScalar(k); v.x *= flat; v.add(o); P.setXYZ(n, v.x, v.y, v.z); } } geo.computeVertexNormals(); return add(g, geo, m);
}
function slayer(g, o) {
  const B = blued(), W = wood(o.color || 0x54301a), A = antler(), claw = std(0x15110e, 0.16, 0.05), old = gold(), L = leather(), Z = -0.76, X = 0.0148;
  // two barrels side by side, the rib between them, and the sights
  for (const s of [-1, 1]) { turn(g, B, [[-0.034, 0.0001], [-0.034, 0.0200], [-0.15, 0.0195], [-0.21, 0.0165], [-0.42, 0.0148], [Z + 0.01, 0.0138], [Z + 0.001, 0.0138], [Z, 0.0128], [Z, 0.0098]], 0.05, s * X, 28); turn(g, bore(), [[Z + 0.05, 0.0001], [Z + 0.05, 0.0092], [Z + 0.0002, 0.0098]], 0.05, s * X, 20); turn(g, stainless(), [[Z - 0.0002, 0.0098], [Z - 0.0004, 0.0110], [Z + 0.0006, 0.0112]], 0.05, s * X, 24); }
  side(g, B, [[-0.034, 0.058], [-0.034, 0.0715], [-0.24, 0.067], [Z + 0.004, 0.0625], [Z + 0.004, 0.052]], 0.013, 0.0015); side(g, B, [[-0.12, 0.05], [Z + 0.004, 0.05], [Z + 0.004, 0.042], [-0.12, 0.036]], 0.009, 0.001);
  box(g, B, 0.030, 0.008, 0.026, 0, 0.071, -0.235); for (const s of [-1, 1]) side(g, B, [[-0.232, 0.07], [-0.232, 0.088], [-0.236, 0.088], [-0.236, 0.07]], 0.0095, 0.001, s * 0.0092); box(g, old, 0.0016, 0.007, 0.0012, 0, 0.0745, -0.2215);
  side(g, B, [[Z + 0.085, 0.061], [Z + 0.03, 0.076], [Z + 0.016, 0.076], [Z + 0.008, 0.061]], 0.009, 0.0015); horn(g, std(0xe9dfc4, 0.35), [[0, 0.070, Z + 0.024], [0, 0.082, Z + 0.024], [0, 0.0905, Z + 0.026]], 0.0032, 8, 10); // the bead is the tip of a tooth
  turn(g, B, [[Z + 0.125, 0.0001], [Z + 0.125, 0.006], [Z + 0.112, 0.006], [Z + 0.112, 0.0001]], 0.031, 0, 14); hoop(g, B, 0.0095, 0.0018, 0, 0.0185, Z + 0.118);
  // action: rounded bar, fences behind the barrels, engraved lock plates, a claw for each hammer
  const plate = locks(), P = [[0.098, 0.016], [0.092, 0.034, 0.1, 0.03], [0.03, 0.050, 0.06, 0.044], [-0.018, 0.053], [-0.03, 0.043], [-0.098, 0.040], [-0.104, 0.006, -0.108, 0.02], [-0.02, -0.010], [0.05, -0.008], [0.098, 0.016, 0.09, -0.002]];
  side(g, steel(0x5a646e, 0.32, 0.88), [[0.07, -0.014], [0.06, 0.05], [0.0, 0.068, 0.03, 0.058], [-0.03, 0.068], [-0.034, 0.046], [-0.112, 0.043], [-0.118, 0.0, -0.122, 0.02], [-0.02, -0.022], [0.03, -0.022]], 0.054, 0.017);
  for (const s of [-1, 1]) {
    const m = side(g, plate, P, 0.007, 0.0016, s * 0.0262), p = m.geometry.attributes.position, u = m.geometry.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (0.1 - p.getZ(i)) / 0.206, (p.getY(i) + 0.0115) / 0.066);
    for (const [z, y] of [[0.074, 0.022], [-0.006, 0.0]]) { turn(g, B, [[0, 0.0001], [0.0007, 0.0024], [-0.0012, 0.0028]], 0, 0, 12).rotation.y = s * PI / 2; const q = g.children[g.children.length - 1]; q.position.set(s * 0.0302, y, z); box(g, bore(), 0.0008, 0.0008, 0.0042, s * 0.0309, y, z, 0.5); }
    add(g, new THREE.SphereGeometry(0.0212, 24, 16), steel(0x5a646e, 0.32, 0.88), s * X, 0.051, -0.028).scale.set(0.95, 0.95, 0.72);
    { const c = new THREE.Vector3(s * 0.0268, 0.019, -0.087); add(g, new THREE.CylinderGeometry(0.0125, 0.0138, 0.006, 28), old, c.x + s * 0.0012, c.y, c.z, 0, 0, PI / 2 * -s); const e = new THREE.CircleGeometry(0.0106, 30), q = e.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, 0.0045 * Math.sqrt(Math.max(0, 1 - (q.getX(i) ** 2 + q.getY(i) ** 2) / 0.0106 ** 2))); e.computeVertexNormals(); add(g, e, amber(), c.x + s * 0.0042, c.y, c.z, 0, s * PI / 2); hoop(g, old, 0.0109, 0.0012, c.x + s * 0.0044, c.y, c.z).rotation.y = PI / 2; }
    add(g, new THREE.CylinderGeometry(0.0072, 0.0085, 0.006, 20), B, s * 0.0315, 0.030, 0.022, 0, 0, PI / 2 * -s); horn(g, claw, [[s * 0.0325, 0.030, 0.020], [s * 0.0325, 0.050, 0.036], [s * 0.030, 0.072, 0.044], [s * 0.0255, 0.092, 0.036], [s * 0.022, 0.102, 0.022]], 0.0080, 12, 22, 0.75); horn(g, claw, [[s * 0.031, 0.066, 0.043], [s * 0.0245, 0.066, 0.022], [s * 0.019, 0.062, 0.002]], 0.0055, 10, 12, 0.8);
  }
  side(g, B, [[0.085, 0.040], [0.03, 0.062], [-0.004, 0.0715], [-0.004, 0.068], [0.03, 0.057], [0.085, 0.034]], 0.010, 0.002); // top lever
  // stock: figured walnut, antler grip cap and butt plate, checkered wrist
  side(g, W, [[0.505, -0.098], [0.505, 0.022, 0.498, -0.04], [0.33, 0.030], [0.17, 0.024, 0.23, 0.036], [0.05, 0.050, 0.11, 0.014], [0.035, -0.010], [0.075, -0.026, 0.05, -0.022], [0.112, -0.072, 0.082, -0.066], [0.142, -0.070], [0.19, -0.040, 0.158, -0.040], [0.505, -0.098, 0.3, -0.046]], 0.047, 0.018);
  for (const s of [-1, 1]) side(g, checker(0x4a2a16), [[0.086, 0.012], [0.150, 0.018], [0.168, -0.020, 0.176, 0.0], [0.140, -0.050], [0.108, -0.052], [0.090, -0.020]], 0.004, 0.0015, s * 0.0222);
  add(g, new THREE.SphereGeometry(0.044, 24, 14), W, 0.0125, -0.004, 0.33).scale.set(0.34, 0.62, 1.75); // cheek piece
  side(g, A, [[0.108, -0.066], [0.147, -0.064], [0.147, -0.079], [0.127, -0.085, 0.142, -0.085], [0.106, -0.078, 0.112, -0.085]], 0.040, 0.008); side(g, A, [[0.503, -0.099], [0.503, 0.023, 0.497, -0.04], [0.520, 0.021], [0.526, -0.098, 0.512, -0.04]], 0.049, 0.010); side(g, old, [[0.501, -0.099], [0.501, 0.023, 0.495, -0.04], [0.504, 0.023], [0.504, -0.099, 0.498, -0.04]], 0.0485, 0.001); side(g, old, [[0.107, -0.064], [0.148, -0.062], [0.148, -0.066], [0.107, -0.068]], 0.0395, 0.001);
  // fore-end: one slab of antler with a gold band
  side(g, A, [[-0.122, 0.046], [-0.36, 0.046], [-0.405, 0.040], [-0.375, 0.020, -0.395, 0.024], [-0.24, 0.006, -0.3, 0.008], [-0.122, 0.002]], 0.060, 0.020); side(g, old, [[-0.1195, 0.045], [-0.1235, 0.045], [-0.1235, 0.001], [-0.1195, 0.001]], 0.0615, 0.0195);
  // guard and two triggers
  tube(g, B, [[0, -0.018, -0.046], [0, -0.034, -0.036], [0, -0.052, -0.012], [0, -0.054, 0.024], [0, -0.040, 0.054], [0, -0.036, 0.072], [0, -0.048, 0.092]], 0.0036, 30, 9); for (const z of [-0.006, 0.022]) tube(g, old, [[0, -0.014, z + 0.006], [0, -0.028, z - 0.001], [0, -0.042, z + 0.007]], 0.0026, 10, 8);
  // leather cuff laced on the butt, holding five big rounds, and one claw on a thong
  side(g, L, [[0.300, -0.0672], [0.303, 0.0315], [0.445, 0.0285], [0.440, -0.0885]], 0.0510, 0.0195); for (const y of [-0.004, -0.046]) for (const x of [0.0258]) side(g, L, [[0.312, y + 0.007], [0.432, y + 0.005], [0.432, y - 0.007], [0.312, y - 0.005]], 0.004, 0.0015, x + 0.0135);
  for (let i = 0; i < 5; i++) { const z = 0.326 + i * 0.023; add(g, new THREE.CylinderGeometry(0.0094, 0.0098, 0.062, 20), brass(), 0.0322, -0.030, z); add(g, new THREE.CylinderGeometry(0.0110, 0.0110, 0.003, 20), brass(), 0.0322, -0.0625, z); add(g, new THREE.CylinderGeometry(0.0070, 0.0094, 0.006, 20), brass(), 0.0322, 0.004, z); turn(g, steel(0x9a5a34, 0.3, 0.9), [[0.0, 0.0070], [-0.012, 0.0066], [-0.020, 0.0046], [-0.024, 0.0001]], 0, 0, 16).rotation.x = PI / 2; g.children[g.children.length - 1].position.set(0.0322, 0.006, z); }
  for (let i = 0; i < 6; i++) tube(g, L, [[-0.026, 0.018 - i * 0.017, 0.360], [-0.0275, 0.012 - i * 0.017, 0.373], [-0.026, 0.006 - i * 0.017, 0.386]], 0.0016, 6, 5);
  tube(g, L, [[0.004, 0.012, Z + 0.118], [0.007, -0.02, Z + 0.120], [0.004, -0.058, Z + 0.119]], 0.0018, 12, 6); tube(g, L, [[-0.004, 0.012, Z + 0.118], [-0.006, -0.024, Z + 0.117], [0.002, -0.058, Z + 0.119]], 0.0018, 12, 6); turn(g, old, [[0.006, 0.0001], [0.006, 0.0070], [-0.004, 0.0092], [-0.006, 0.0086], [-0.006, 0.0001]], 0, 0, 18).rotation.x = PI / 2; g.children[g.children.length - 1].position.set(0.003, -0.063, Z + 0.119); horn(g, claw, [[0.003, -0.066, Z + 0.119], [0.003, -0.092, Z + 0.123], [0.003, -0.116, Z + 0.114], [0.003, -0.134, Z + 0.094]], 0.0088, 12, 20);
}

const MAKERS = { rifle, muzzle: rifle, shotgun, pistol, revolver, flintlock, bow, slayer };
const cache = new Map();
export const isGun = (model) => model in MAKERS;
// camoMat: the gunsmith's dip, when there is one
export function buildGun(d, camoMat = null) {
  const key = [d.model, d.color, d.style, d.camo?.join(), d.metal, d.scopeLen, d.scopeBell, d.ballistix, d.noScope, d.lever, d.double, d.slug, d.big, (d.name || '').includes('Cap')].join('|');
  let src = cache.get(key);
  if (!src) {
    src = new THREE.Group();
    if (d.model === 'rifle' || d.model === 'muzzle') rifle(src, { ...d, style: d.model === 'muzzle' ? 'muzzle' : d.custom ? d.style : null, stockMat: camoMat }); else MAKERS[d.model](src, d);
    mergeChildren(src); cache.set(key, src);
  }
  return src.clone();
}

// ------------------------------------------------------------------ first person: your own two hands
const limb = (g, m, a, b, r0, r1, seg = 12) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), o = add(g, new THREE.CylinderGeometry(r1, r0, d.length(), seg), m); o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o; };
const finger = (g, m, pts, r) => { tube(g, m, pts, r, 12, 8); ball(g, m, r * 1.04, ...pts[pts.length - 1]); ball(g, m, r * 1.1, ...pts[0]); ball(g, m, r * 1.07, ...pts[1]); };
function arm(g, skin, sleeve, cuff, wrist, elbow) {
  const mid = wrist.map((v, i) => v + (elbow[i] - v) * 0.13); limb(g, skin, wrist, mid, 0.027, 0.03); ball(g, skin, 0.028, ...wrist);
  limb(g, cuff, mid, mid.map((v, i) => v + (elbow[i] - wrist[i]) * 0.07), 0.038, 0.039); limb(g, sleeve, mid, elbow, 0.036, 0.058, 14); ball(g, sleeve, 0.058, ...elbow);
}
// look: { sleeve, skin, gloves } colours
export function buildHands(d, look) {
  const g = new THREE.Group(), glove = look.gloves != null, skin = glove ? std(look.gloves, 0.82) : std(look.skin ?? 0xd09a78, 0.62), sleeve = std(look.sleeve ?? 0x5a6a4a, 0.92), cuff = std(new THREE.Color(look.sleeve ?? 0x5a6a4a).multiplyScalar(0.65).getHex(), 0.95);
  const palm = (x, y, z, w, h, dp, rx = 0, rz = 0) => box(g, skin, w, h, dp, x, y, z, rx, 0, rz), R = glove ? 0.0108 : 0.0093;
  const pis = d.model === 'pistol' || d.model === 'revolver';
  if (d.model === 'bow') { // bow hand around the grip
    palm(-0.022, -0.052, 0.022, 0.03, 0.09, 0.05); for (let i = 0; i < 4; i++) { const y = -0.018 - i * 0.022; finger(g, skin, [[-0.026, y, 0.012], [-0.004, y - 0.002, -0.016], [0.022, y - 0.004, -0.004], [0.024, y - 0.006, 0.018]], R); }
    finger(g, skin, [[-0.022, -0.02, 0.04], [0.0, -0.006, 0.048], [0.02, -0.004, 0.036]], R * 1.15); arm(g, skin, sleeve, cuff, [-0.03, -0.085, 0.04], [-0.17, -0.26, 0.3]);
    return g;
  }
  // trigger hand
  const gz = pis ? 0.064 : d.model === 'flintlock' ? 0.085 : 0.072, gy = pis ? -0.066 : -0.032, wx = pis ? 0.017 : 0.023;
  palm(wx + 0.01, gy - 0.008, gz + 0.012, 0.03, 0.07, 0.066, pis ? 0.25 : -0.45);
  for (let i = 0; i < 3; i++) { const y = gy + 0.004 - i * 0.021, z = gz - 0.014 + i * (pis ? 0.008 : 0.016); finger(g, skin, [[wx + 0.016, y, z + 0.008], [wx + 0.004, y - 0.012, z - 0.022], [-wx + 0.006, y - 0.014, z - 0.024], [-wx - 0.008, y - 0.008, z - 0.002]], R); }
  const ty = pis ? -0.043 : -0.04, tz = pis ? -0.014 : 0.002; finger(g, skin, [[wx + 0.012, gy + 0.022, gz + 0.004], [wx + 0.006, ty + 0.012, tz + 0.034], [0.012, ty, tz + 0.006], [0.0, ty, tz + 0.005]], R * 0.96); // on the trigger
  finger(g, skin, pis ? [[wx + 0.006, gy + 0.03, gz + 0.022], [0.0, gy + 0.044, gz + 0.022], [-0.022, gy + 0.034, gz - 0.008]] : [[wx + 0.008, gy + 0.016, gz + 0.042], [0.002, gy + 0.058, gz + 0.02], [-0.026, gy + 0.042, gz - 0.008]], R * 1.18);
  arm(g, skin, sleeve, cuff, [wx + 0.016, gy - 0.034, gz + 0.046], pis ? [0.1, -0.21, 0.34] : [0.11, -0.19, 0.4]);
  if (pis) { // support hand cups the grip from the other side
    palm(-0.028, -0.087, 0.068, 0.028, 0.066, 0.06, 0.25, -0.2); for (let i = 0; i < 4; i++) { const y = -0.058 - i * 0.019, z = 0.034 + i * 0.008; finger(g, skin, [[-0.033, y - 0.008, z + 0.028], [-0.022, y - 0.006, z - 0.01], [0.006, y - 0.004, z - 0.016], [0.028, y - 0.002, z - 0.002]], R); }
    finger(g, skin, [[-0.028, -0.052, 0.072], [-0.027, -0.038, 0.04], [-0.022, -0.028, 0.006]], R * 1.15); arm(g, skin, sleeve, cuff, [-0.036, -0.118, 0.09], [-0.17, -0.24, 0.32]);
    return g;
  }
  const fz = d.model === 'shotgun' ? -0.33 : d.model === 'flintlock' ? -0.36 : -0.27, fy = d.model === 'shotgun' && !d.double ? -0.008 : -0.026; // support hand under the fore-end
  palm(-0.006, fy - 0.014, fz + 0.006, 0.058, 0.03, 0.08, 0, 0.12);
  for (let i = 0; i < 4; i++) { const z = fz - 0.03 + i * 0.022; finger(g, skin, [[0.004, fy - 0.016, z], [0.029, fy - 0.002, z - 0.002], [0.034, fy + 0.025, z - 0.003], [0.026, fy + 0.046, z - 0.004]], R); }
  finger(g, skin, [[-0.026, fy - 0.01, fz + 0.034], [-0.034, fy + 0.02, fz + 0.012], [-0.028, fy + 0.042, fz - 0.016]], R * 1.18);
  arm(g, skin, sleeve, cuff, [-0.022, fy - 0.03, fz + 0.042], [-0.23, -0.27, 0.12]);
  return g;
}
