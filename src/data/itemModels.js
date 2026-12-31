// Physical 3D representations of items (shelf merchandise, inspect view, dropped items).
import * as THREE from 'three';
import { itemDef, ITEMS } from './items.js';
import { Tex } from '../core/textures.js';
import { mergeChildren } from '../world/batch.js';
import { buildGun, isGun } from './gunModels.js';
import { BUCKLES, buckleMesh } from './buckles.js';

const mcache = new Map();
const mat = (c, r = 0.7, m = 0) => { const k = c + '_' + r + '_' + m; if (!mcache.has(k)) { const q = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }); q.userData.flat = r < 0.56 ? 1 : 0; mcache.set(k, q); } return mcache.get(k); };
const texMat = (key, make) => { if (!mcache.has(key)) mcache.set(key, make()); return mcache.get(key); };
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, lite ? Math.max(5, s >> 1) : s);
function add(g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o; }

const cloth = (d, c) => d.tex === 'camo' ? texMat('camoJ' + c, () => new THREE.MeshStandardMaterial({ map: Tex.camo(c), roughness: 0.92 })) : d.tex === 'plaid' ? texMat('plaidJ' + c, () => new THREE.MeshStandardMaterial({ map: Tex.plaid(c, 0x1d1d1d), roughness: 0.92 })) : mat(c, 0.88);
const tone = (c, f) => { const q = (n) => Math.max(0, Math.min(255, Math.round(((c >> n) & 255) * f))); return (q(16) << 16) | (q(8) << 8) | q(0); };

// Skin a stack of rings, bottom to top. Ring: y, half-width w, half-depth d, centre x/z, p = squareness (2 round, 6 boxy)
let lite = false; // building the plainer copy that fills the back of a shelf
export function loft(rings, { seg = 16, uv = 3, capB = true, capT = true, ripple = 0 } = {}) {
  if (lite) seg = Math.max(8, Math.round(seg * 0.5));
  const pos = [], tex = [], idx = [], n = seg + 1;
  const pt = (r, k) => { const t = (k / seg) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (r.p || 2.4), rp = 1 + ripple * Math.sin(t * 5 + r.y * 9) * (r.r ?? 1); return [(r.x || 0) + Math.sign(c) * Math.abs(c) ** e * r.w * rp, r.y, (r.z || 0) + Math.sign(s) * Math.abs(s) ** e * r.d * rp]; };
  for (const r of rings) for (let k = 0; k < n; k++) { pos.push(...pt(r, k)); tex.push((k / seg) * (r.w + r.d) * 2 * uv, r.y * uv); }
  for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < seg; k++) { const q = j * n + k; idx.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); }
  const cap = (r, up) => { const o = pos.length / 3; pos.push(r.x || 0, r.y, r.z || 0); tex.push(0, 0); for (let k = 0; k < n; k++) { const v = pt(r, k); pos.push(...v); tex.push((v[0] - (r.x || 0)) * uv, (v[2] - (r.z || 0)) * uv); } for (let k = 0; k < seg; k++) up ? idx.push(o, o + k + 2, o + k + 1) : idx.push(o, o + k + 1, o + k + 2); };
  if (capB) cap(rings[0], false); if (capT) cap(rings[rings.length - 1], true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); g.setIndex(idx); g.computeVertexNormals();
  const nn = g.attributes.normal; for (let j = 0; j < rings.length; j++) { const u = j * n, v = u + seg, x = nn.getX(u) + nn.getX(v), y = nn.getY(u) + nn.getY(v), z = nn.getZ(u) + nn.getZ(v), l = Math.hypot(x, y, z) || 1; nn.setXYZ(u, x / l, y / l, z / l); nn.setXYZ(v, x / l, y / l, z / l); }
  return g;
}
// A box with rounded edges, standing on y = 0
export const RB = (w, h, d, r = 0.02, p = 6) => lite ? loft([{ y: 0, w: w / 2, d: d / 2, p }, { y: h - r, w: w / 2, d: d / 2, p }, { y: h, w: w / 2 - r, d: d / 2 - r, p }], { seg: 16 }) : loft([{ y: 0, w: w / 2 - r, d: d / 2 - r, p }, { y: r * 0.35, w: w / 2 - r * 0.3, d: d / 2 - r * 0.3, p }, { y: r, w: w / 2, d: d / 2, p }, { y: h - r, w: w / 2, d: d / 2, p }, { y: h - r * 0.35, w: w / 2 - r * 0.3, d: d / 2 - r * 0.3, p }, { y: h, w: w / 2 - r, d: d / 2 - r, p }], { seg: 20 });

// ---------- packaging: every printed box, can and bag in the shop shares one picture, so a full shelf is a single draw call
const LABEL_W = { ammo: 1.7, snack: 0.8, can: 0.95, box: 1.3, call: 0.62, headlamp: 0.75, stove: 1.7, tackle: 2.1, stuffsack: 1.5, tentbag: 2, bottle: 0.95, thermos: 1 };
const cells = new Map(); let sheet = null;
function wrapText(x, text, width, max) { const out = ['']; for (const w of text.split(' ')) { const t = (out[out.length - 1] + ' ' + w).trim(); if (x.measureText(t).width > width && out[out.length - 1]) { if (out.length === max) break; out.push(w); } else out[out.length - 1] = t; } return out; }
function goods() {
  if (sheet) return sheet;
  const cv = document.createElement('canvas'); cv.width = 2448; cv.height = 1224; const x = cv.getContext('2d'), S = 204; let i = 0;
  const css = (c) => '#' + c.toString(16).padStart(6, '0');
  for (const [id, d] of Object.entries(ITEMS)) {
    const A = LABEL_W[d.model]; if (!A || i >= 72) continue; const X = (i % 12) * S, Y = Math.floor(i / 12) * S, c = d.color ?? 0x888888, W = 176 * A, H = 176; cells.set(id, [X, Y]); i++;
    const lum = ((c >> 16) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 255, ink = lum > 0.55 ? '#1d1a16' : '#fbf5e4', alt = lum > 0.55 ? css(tone(c, 0.45)) : '#f2c14a';
    x.save(); x.beginPath(); x.rect(X, Y, S, S); x.clip(); x.fillStyle = css(c); x.fillRect(X, Y, S, S); x.translate(X + 2, Y + 2); x.scale(200 / W, 1);
    const sky = x.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, css(tone(c, 1.25))); sky.addColorStop(1, css(tone(c, 0.7))); x.fillStyle = sky; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(0,0,0,0.22)'; x.beginPath(); x.moveTo(0, H); x.lineTo(0, H * 0.72); x.lineTo(W * 0.22, H * 0.46); x.lineTo(W * 0.38, H * 0.64); x.lineTo(W * 0.62, H * 0.36); x.lineTo(W * 0.84, H * 0.62); x.lineTo(W, H * 0.52); x.lineTo(W, H); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.35)'; x.beginPath(); x.moveTo(W * 0.62, H * 0.36); x.lineTo(W * 0.7, H * 0.46); x.lineTo(W * 0.63, H * 0.44); x.lineTo(W * 0.55, H * 0.46); x.fill();
    const [name, paren] = d.name.split(/\s*[(:]\s*/), shot = d.model === 'ammo' && /^[.\d]/.test(name), big = shot ? name.split(' ')[0] : name; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = alt; x.fillRect(0, 0, W, 9); x.fillRect(0, H - 34, W, 34); x.fillStyle = alt === '#f2c14a' ? '#1d1a16' : '#fbf5e4'; x.font = '700 21px "Barlow Condensed", Arial'; x.fillText((paren ? paren.replace(')', '').split(',')[0] : 'Northern grade').toUpperCase() + (/^\d+$/.test((paren || '').replace(')', '')) ? (d.model === 'ammo' ? ' ROUNDS' : ' PACK') : ''), W / 2, H - 16, W * 0.92);
    const px = shot ? 60 : 37; x.font = `800 ${px}px "Barlow Condensed", "Arial Narrow", Arial`; const lines = wrapText(x, big.toUpperCase(), W * 0.9, 3), y0 = 76 - (lines.length - 1) * px * 0.46;
    x.lineWidth = 5; x.strokeStyle = lum > 0.55 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.4)'; lines.forEach((l, k) => { x.strokeText(l, W / 2, y0 + k * px * 0.92, W * 0.92); x.fillStyle = ink; x.fillText(l, W / 2, y0 + k * px * 0.92, W * 0.92); });
    if (shot) { x.font = '600 22px "Barlow Condensed", Arial'; x.fillText(name.split(' ').slice(1).join(' ').toUpperCase(), W / 2, 122, W * 0.9); }
    x.restore();
    x.fillStyle = css(c); x.fillRect(X, Y + 180, S, 24); // a strip of plain colour for the sides
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (sheet = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 }));
}
const cellUV = (id, u, v) => { const [X, Y] = cells.get(id) || [0, 0]; return [(X + 4 + u * 196) / 2448, 1 - (Y + 4 + (1 - v) * 172) / 1224]; }, plainUV = (id) => { const [X, Y] = cells.get(id) || [0, 0]; return [(X + 100) / 2448, 1 - (Y + 192) / 1224]; };
// printed carton: label front and back, plain colour elsewhere
function carton(id, w, h, d, faces = [4, 5]) {
  goods(); const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, pl = plainUV(id);
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const k = f * 4 + v; uv.setXY(k, ...(faces.includes(f) ? cellUV(id, uv.getX(k), uv.getY(k)) : pl)); } return g;
}
// printed tin or bottle: the label goes round twice
function tin(id, r, h, seg = 14, r2 = r) { if (lite) seg = 8; goods(); const g = new THREE.CylinderGeometry(r2, r, h, seg, 1, true), uv = g.attributes.uv; for (let k = 0; k <= seg; k++) for (const o of [0, seg + 1]) { const u = (k / seg) * 2; uv.setXY(k + o, ...cellUV(id, u >= 1 && k < seg ? u - 1 : Math.min(u, 1), o ? 0 : 1)); } g.rotateY(-Math.PI / 2); return g; } // turned so a label faces front
// printed bag: pillow shape with crimped ends
function pouch(id, w, h, d) {
  goods(); const g = new THREE.BoxGeometry(w, h, d, 6, 6, 1), p = g.attributes.position, uv = g.attributes.uv, pl = plainUV(id);
  for (let k = 0; k < p.count; k++) { const a = p.getX(k) / w * 2, b = p.getY(k) / h * 2, puff = Math.sqrt(Math.max(0, 1 - Math.abs(b) ** 3)) * Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 4)); const side = Math.abs(g.attributes.normal.getZ(k)) < 0.5; p.setZ(k, p.getZ(k) * (0.06 + 0.94 * puff)); if (side) uv.setXY(k, ...pl); else uv.setXY(k, ...cellUV(id, g.attributes.normal.getZ(k) > 0 ? a / 2 + 0.5 : 0.5 - a / 2, b / 2 + 0.5)); }
  g.computeVertexNormals(); return g;
}
const card = (g, id, w, h) => { add(g, carton(id, w, h * 0.5, 0.004), goods(), 0, h * 0.75, -0.012); add(g, B(w, h * 0.5, 0.004), mat(0xe9e2d0, 0.8), 0, h * 0.25, -0.012); }; // hang card: print on top, the thing itself below
const hanger = (g, w) => { const wood = mat(0xb98a55, 0.6), wire = mat(0x9a9ea2, 0.35, 0.6); for (const s of [-1, 1]) add(g, B(w, 0.022, 0.016), wood, s * w * 0.48, -0.012, 0, 0, 0, s * -0.2); add(g, C(0.004, 0.004, 0.07, 6), wire, 0, 0.055, 0); add(g, new THREE.TorusGeometry(0.02, 0.004, 5, 10, 4.2), wire, 0, 0.1, 0, 0, Math.PI / 2, -0.6); };

// Western hat: pinched cattleman crown (lathe, creased on top and pinched at the front), oval brim curled up at the sides, ribbon band.
export function cowboyHat(color, bandColor = 0x2a1c12, straw = false) {
  const g = new THREE.Group();
  const m = straw ? texMat('straw' + color, () => new THREE.MeshStandardMaterial({ map: Tex.fur(color, 23), roughness: 0.95, side: THREE.DoubleSide })) : texMat('felt' + color, () => new THREE.MeshStandardMaterial({ color, roughness: 0.92, side: THREE.DoubleSide }));
  const prof = [[0.072, 0], [0.074, 0.03], [0.073, 0.07], [0.068, 0.1], [0.055, 0.118], [0.03, 0.112], [0.0, 0.1]].map(([x, y]) => new THREE.Vector2(x, y));
  const crown = new THREE.LatheGeometry(prof, 28); const cp = crown.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i); const r = Math.hypot(x, z) || 1; const a = Math.atan2(x, z);
    let nx = x * 0.84, nz = z * 1.06; // oval crown, longer front-to-back
    if (y > 0.09) nz *= 1 - 0.18 * Math.max(0, Math.cos(a)) * ((y - 0.09) / 0.03); // front pinch
    const crease = y > 0.1 ? Math.exp(-(x * x) / 0.0006) * 0.022 * Math.min(1, (y - 0.1) / 0.015) : 0; // centre dent on top
    cp.setXYZ(i, nx, y - crease, nz); void r;
  }
  crown.computeVertexNormals();
  add(g, crown, m, 0, 0.012, 0);
  const brim = new THREE.RingGeometry(0.06, 0.19, 36, 3); brim.rotateX(-Math.PI / 2); const bp = brim.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    let x = bp.getX(i), z = bp.getZ(i); x *= 0.9; z *= 1.08; const side = Math.max(0, Math.abs(x) - 0.07);
    const y = side * side * 7.5 - Math.max(0, Math.abs(z) - 0.12) * 0.12; // sides curl up, front/back dip slightly
    bp.setXYZ(i, x, y, z);
  }
  brim.computeVertexNormals();
  add(g, brim, m, 0, 0.012, 0);
  const band = new THREE.CylinderGeometry(0.0745, 0.0752, 0.016, 28, 1, true); band.scale(0.85, 1, 1.07);
  add(g, band, mat(bandColor, 0.5), 0, 0.022, 0);
  return g;
}

// the gunsmith's camo dips (the guns themselves are in gunModels.js)
const camoTex = (cols) => texMat('camo' + cols.join(), () => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = cols[0]; x.fillRect(0, 0, 128, 128);
  let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) { x.fillStyle = cols[1 + (i % (cols.length - 1))]; x.beginPath(); const cx = rnd() * 128, cy = rnd() * 128; x.ellipse(cx, cy, 4 + rnd() * 12, 2 + rnd() * 6, rnd() * 3, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 });
});

// Plain-coloured parts share two materials (matte and satin) and carry their colour in the mesh, so an item is one to three draw calls and a whole shop of them a couple of dozen
const flatMat = [0.78, 0.42].map((r) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: r < 0.5 ? 0.12 : 0 }));
function bakeColours(g) {
  g.traverse((o) => { const k = o.material?.userData?.flat; if (!o.isMesh || k === undefined) return; const n = o.geometry.attributes.position.count, a = new Float32Array(n * 3), c = o.material.color; for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); o.geometry.setAttribute('color', new THREE.BufferAttribute(a, 3)); o.material = flatMat[k]; });
}
const protos = new Map();
export function makeItemModel(idOrStack, plain = false) { // plain: fewer polygons, for rows of scenery
  const id = typeof idOrStack === 'string' ? idOrStack : idOrStack.id;
  const d = itemDef(idOrStack);
  if (isGun(d.model)) { const g = new THREE.Group(); g.add(buildGun(d, d.camo ? camoTex(d.camo) : null)); g.userData.itemId = id; mergeChildren(g); return g; }
  const key = plain ? id + '~' : id; let p = protos.get(key); if (!p) { lite = plain; p = buildItem(id, d); lite = false; p.userData.itemId = id; bakeColours(p); mergeChildren(p); protos.set(key, p); } // shapes are built once and shared by every copy
  const g = p.clone(true); return g;
}
function buildItem(id, d) {
  const g = new THREE.Group(); const c = d.color ?? 0x888888;
  const dark = mat(0x26282a, 0.6), steel = mat(0x9a9ea2, 0.38, 0.45), printed = (geo, ...at) => add(g, geo, goods(), ...at);
  switch (d.model) {
    case 'ammo': if (id === 'arrows') { for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.013; add(g, C(0.003, 0.003, 0.72, 5), mat(0x2a2a2a, 0.5), x, 0.012, 0, 0, 0, Math.PI / 2).position.set(0, 0.012 + (i % 2) * 0.012, x); add(g, B(0.05, 0.014, 0.002), mat(i % 3 ? 0xff7a1a : 0xf4f0e0, 0.7), -0.31, 0.012 + (i % 2) * 0.012, x); } printed(carton(id, 0.16, 0.06, 0.09), 0.02, 0.03, 0); break; }
      printed(carton(id, 0.13, 0.075, 0.07, [4, 5, 2]), 0, 0.0375, 0); break;
    case 'binos': {
      const m = mat(c, 0.7);
      for (const s of [-1, 1]) { const L = new THREE.LatheGeometry([[0.018, -0.075], [0.021, -0.07], [0.021, -0.045], [0.024, -0.04], [0.027, 0], [0.032, 0.05], [0.034, 0.078], [0.029, 0.08], [0.028, 0.072]].map(([r, y]) => new THREE.Vector2(r, y)), lite ? 8 : 16); add(g, L, m, s * 0.038, 0.036, 0, Math.PI / 2); add(g, new THREE.CircleGeometry(0.029, 14), mat(0x3a4f78, 0.12, 0.3), s * 0.038, 0.036, 0.074); add(g, C(0.022, 0.022, 0.008, 14), dark, s * 0.038, 0.036, -0.058, Math.PI / 2); }
      add(g, RB(0.045, 0.024, 0.07, 0.008), m, 0, 0.026, 0); add(g, C(0.011, 0.011, 0.03, 12), dark, 0, 0.054, -0.01, Math.PI / 2); break;
    }
    case 'rangefinder': add(g, RB(0.045, 0.08, 0.11, 0.014), mat(c, 0.75), 0, 0, 0); add(g, C(0.014, 0.014, 0.004, 12), mat(0x3a4f78, 0.12, 0.3), 0, 0.055, 0.056, Math.PI / 2); add(g, C(0.01, 0.01, 0.004, 12), mat(0x7a2a2a, 0.12, 0.3), 0, 0.026, 0.056, Math.PI / 2); add(g, C(0.015, 0.013, 0.018, 12), dark, 0, 0.05, -0.06, Math.PI / 2); add(g, B(0.016, 0.006, 0.026), mat(0xd86a1a, 0.6), 0, 0.082, 0.01); break;
    case 'call': {
      if (id === 'call_elk_bugle') { const L = new THREE.LatheGeometry([[0.014, -0.25], [0.016, -0.22], [0.024, -0.2], ...Array.from({ length: 17 }, (_, i) => [0.026 + (i % 2) * 0.005 + i * 0.0006, -0.17 + i * 0.022]), [0.045, 0.22], [0.052, 0.25], [0.046, 0.245]].map(([r, y]) => new THREE.Vector2(r, y)), lite ? 7 : 14); add(g, L, mat(c, 0.75), 0, 0.052, 0, 0, 0, -Math.PI / 2); add(g, C(0.004, 0.004, 0.3, 5), dark, 0, 0.088, 0.02, 0, 0, Math.PI / 2); break; }
      card(g, id, 0.12, 0.22); const L = new THREE.LatheGeometry([[0.009, -0.055], [0.012, -0.05], [0.011, -0.01], [0.016, -0.005], [0.018, 0.0], [0.016, 0.008], [0.014, 0.03], [0.019, 0.055], [0.014, 0.053]].map(([r, y]) => new THREE.Vector2(r, y)), lite ? 6 : 12); add(g, L, mat(c, 0.35), 0, 0.055, 0.012, 0, 0, 0); add(g, C(0.0175, 0.0175, 0.006, 12), mat(0xc9a24a, 0.35, 0.5), 0, 0.056, 0.012); break;
    }
    case 'cone': { const m = texMat('birch', () => new THREE.MeshStandardMaterial({ map: Tex.bark(c), roughness: 0.95, side: THREE.DoubleSide })); add(g, C(0.09, 0.022, 0.38, 14, true), m, 0, 0.09, 0, 0, 0, Math.PI / 2); for (const x of [-0.1, 0.06]) add(g, new THREE.TorusGeometry(0.0585 - x * 0.18, 0.004, 5, 14), mat(0x7a5a34, 0.9), x, 0.09, 0, 0, Math.PI / 2); break; }
    case 'antlers': {
      const am = mat(c, 0.75), tine = (x0, y0, x1, y1, r) => { const l = Math.hypot(x1 - x0, y1 - y0); add(g, C(r * 0.35, r, l, 7), am, (x0 + x1) / 2, (y0 + y1) / 2, 0.02, 0, 0, Math.atan2(-(x1 - x0), y1 - y0)); };
      for (const s of [-1, 1]) { const P = [[0.03, 0], [0.09, 0.07], [0.15, 0.17], [0.17, 0.29], [0.12, 0.38]]; for (let i = 0; i < 4; i++) add(g, C(0.017 - i * 0.003, 0.02 - i * 0.003, 0.125, 7), am, s * (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2, 0.02, 0, 0, -s * Math.atan2(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1])); tine(s * 0.09, 0.07, s * 0.04, 0.19, 0.012); tine(s * 0.15, 0.17, s * 0.08, 0.3, 0.012); tine(s * 0.17, 0.27, s * 0.22, 0.38, 0.01); add(g, new THREE.TorusGeometry(0.019, 0.006, 6, 10), am, s * 0.03, 0.006, 0.02, Math.PI / 2); } break;
    }
    case 'jacket': {
      const m = cloth(d, c), puff = id === 'jacket_down' || id === 'jacket_parka', trim = mat(id === 'jacket_blaze' ? 0x2a2a2a : id === 'jacket_flannel' ? 0x1d1d1d : tone(c, 0.55), 0.85), zip = mat(id === 'jacket_denim' ? 0xc08a4a : 0x2a2a2a, 0.5, 0.2);
      const hem = id === 'jacket_leather' || id === 'jacket_denim' ? -0.6 : -0.7, T = (y, w, dd) => ({ y, w, d: dd, p: 2.8 });
      const quilt = (rs) => { if (id !== 'jacket_down') return rs; const out = []; for (let i = 0; i < rs.length - 1; i++) for (let k = 0; k < 4; k++) { const t = k / 4, a = rs[i], b = rs[i + 1], q = k === 0 ? 0.955 : k === 2 ? 1.05 : 1.03; out.push({ y: a.y + (b.y - a.y) * t, w: (a.w + (b.w - a.w) * t) * q, d: (a.d + (b.d - a.d) * t) * q, x: (a.x || 0) + ((b.x || 0) - (a.x || 0)) * t, p: a.p }); } out.push(rs[rs.length - 1]); return out; };
      const k = puff ? 1.18 : 1;
      add(g, loft(quilt([T(hem, 0.225 * k, 0.07 * k), T(hem + 0.05, 0.235 * k, 0.078 * k), T(-0.38, 0.222 * k, 0.082 * k), T(-0.18, 0.23, 0.086 * k), T(-0.09, 0.218, 0.078 * k), T(-0.035, 0.15, 0.062), T(0.0, 0.075, 0.05)]), { seg: 22, ripple: 0.018 }), m);
      for (const s of [-1, 1]) add(g, loft(quilt([{ y: -0.63, w: 0.04 * k, d: 0.045 * k, x: s * 0.3 }, { y: -0.6, w: 0.05 * k, d: 0.054 * k, x: s * 0.3 }, { y: -0.36, w: 0.055 * k, d: 0.06 * k, x: s * 0.285 }, { y: -0.16, w: 0.06 * k, d: 0.066 * k, x: s * 0.24 }, { y: -0.06, w: 0.045, d: 0.055, x: s * 0.185 }]), { seg: 12, ripple: 0.03 }), m);
      for (const s of [-1, 1]) add(g, loft([{ y: -0.645, w: 0.041 * k, d: 0.046 * k, x: s * 0.3 }, { y: -0.605, w: 0.046 * k, d: 0.051 * k, x: s * 0.3 }], { seg: 12 }), trim);
      if (id === 'jacket_parka' || id === 'jacket_rain') { add(g, loft([{ y: -0.05, w: 0.1, d: 0.07, z: -0.015 }, { y: 0.02, w: 0.115, d: 0.075, z: -0.025 }, { y: 0.09, w: 0.09, d: 0.06, z: -0.035 }, { y: 0.115, w: 0.04, d: 0.03, z: -0.035 }], { seg: 14 }), m); if (id === 'jacket_parka') add(g, new THREE.TorusGeometry(0.088, 0.022, 7, 16), mat(0x8a7356, 1), 0, 0.03, 0.03, 0.25); }
      else for (const s of [-1, 1]) add(g, B(0.075, 0.014, 0.05), id === 'jacket_blaze' ? m : trim, s * 0.045, -0.012, 0.045, 0.7, s * 0.35, s * -0.45);
      add(g, B(0.012, -hem - 0.05, 0.006), zip, 0, hem / 2 - 0.02, 0.083 * k); if (['jacket_wool', 'jacket_flannel', 'jacket_denim'].includes(id)) for (let i = 0; i < 6; i++) add(g, C(0.007, 0.007, 0.006, 8), mat(0xe8dcc0, 0.4), 0.014, -0.08 - i * 0.095, 0.088, Math.PI / 2);
      for (const s of [-1, 1]) { add(g, RB(0.1, 0.11, 0.016, 0.006), m, s * 0.115, hem + 0.1, 0.075 * k); add(g, B(0.104, 0.028, 0.02), trim, s * 0.115, hem + 0.205, 0.078 * k); if (id !== 'jacket_rain' && id !== 'jacket_down') { add(g, RB(0.085, 0.085, 0.012, 0.005), m, s * 0.105, -0.27, 0.076 * k); add(g, B(0.088, 0.022, 0.014), trim, s * 0.105, -0.185, 0.08 * k); } }
      add(g, B(0.055, 0.03, 0.002), mat(0xe8dcb8, 0.8), 0, -0.05, 0.062, -0.35); hanger(g, 0.17); break;
    }
    case 'vest': {
      const m = cloth(d, c), dn = id === 'vest_down', T = (y, w, dd) => ({ y, w, d: dd, p: 2.8 }); let R = [T(-0.6, 0.2, 0.065), T(-0.55, 0.212, 0.072), T(-0.35, 0.205, 0.076), T(-0.2, 0.19, 0.076), T(-0.09, 0.17, 0.066), T(-0.03, 0.13, 0.05), T(0.0, 0.075, 0.042)];
      if (dn) R = R.flatMap((r, i) => i === R.length - 1 ? [r] : [{ ...r, w: r.w * 0.96, d: r.d * 0.92 }, { y: (r.y + R[i + 1].y) / 2, w: (r.w + R[i + 1].w) / 2 * 1.07, d: (r.d + R[i + 1].d) / 2 * 1.3, p: 2.6 }]);
      add(g, loft(R, { seg: 20, ripple: 0.015 }), m); for (const s of [-1, 1]) { add(g, RB(0.11, 0.1, 0.02, 0.007), m, s * 0.1, -0.53, 0.07); add(g, B(0.113, 0.026, 0.022), mat(tone(c, 0.65), 0.85), s * 0.1, -0.435, 0.073); }
      add(g, B(0.012, 0.52, 0.006), dark, 0, -0.32, 0.079 * (dn ? 1.12 : 1)); if (id === 'vest_orange') for (const y of [-0.26, -0.4]) add(g, loft([{ y: y - 0.018, w: 0.209, d: 0.08, p: 2.8 }, { y: y + 0.018, w: 0.206, d: 0.08, p: 2.8 }], { seg: 20, capB: false, capT: false }), mat(0xe8ecd8, 0.3)); hanger(g, 0.15); break;
    }
    case 'pants': {
      const m = cloth(d, c), k = id === 'pants_snow' || id === 'pants_bibs' ? 1.15 : 1, trim = mat(tone(c, 0.6), 0.85);
      add(g, loft([{ y: -0.31, w: 0.17 * k, d: 0.072 * k, p: 3 }, { y: -0.2, w: 0.19 * k, d: 0.085 * k, p: 2.8 }, { y: -0.08, w: 0.172 * k, d: 0.074 * k, p: 2.8 }, { y: -0.03, w: 0.165 * k, d: 0.068 * k, p: 2.8 }], { seg: 18, ripple: 0.015 }), m);
      for (const s of [-1, 1]) { add(g, loft([{ y: -1.0, w: 0.068 * k, d: 0.062 * k, x: s * 0.108 }, { y: -0.97, w: 0.074 * k, d: 0.068 * k, x: s * 0.108 }, { y: -0.62, w: 0.076 * k, d: 0.07 * k, x: s * 0.1 }, { y: -0.36, w: 0.085 * k, d: 0.076 * k, x: s * 0.09 }, { y: -0.24, w: 0.088 * k, d: 0.078 * k, x: s * 0.088 }], { seg: 14, ripple: 0.025 }), m); add(g, B(0.075, 0.008, 0.01), trim, s * 0.115, -0.14, 0.079 * k, 0, 0, s * -0.55); if (id === 'pants_camo' || id === 'pants_canvas') { add(g, RB(0.02, 0.15, 0.1, 0.006), m, s * 0.183, -0.56, 0); add(g, B(0.026, 0.035, 0.104), trim, s * 0.183, -0.42, 0); } }
      add(g, loft([{ y: -0.045, w: 0.17 * k, d: 0.073 * k, p: 2.8 }, { y: -0.005, w: 0.166 * k, d: 0.069 * k, p: 2.8 }], { seg: 18, capB: false }), id === 'pants_jeans' ? mat(tone(c, 0.85), 0.88) : trim); add(g, C(0.009, 0.009, 0.006, 10), mat(0xc9a24a, 0.4, 0.4), 0, -0.026, 0.074 * k, Math.PI / 2); add(g, B(0.008, 0.13, 0.004), trim, 0.004, -0.11, 0.08 * k);
      if (id === 'pants_bibs') { add(g, loft([{ y: -0.02, w: 0.17, d: 0.07, p: 3.4 }, { y: 0.16, w: 0.12, d: 0.05, p: 3.4, z: 0.015 }], { seg: 16 }), m); for (const s of [-1, 1]) add(g, B(0.032, 0.2, 0.008), dark, s * 0.09, 0.22, 0.02, -0.25); }
      if (id !== 'pants_bibs') { hanger(g, 0.15); } else { add(g, C(0.004, 0.004, 0.08, 6), steel, 0, 0.35, 0); } break;
    }
    case 'hat': {
      const m = mat(c, 0.98), knit = (prof, n = 22) => { const L = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), lite ? 20 : n * 2), p = L.attributes.position; for (let i = 0; i < p.count; i++) { const col = Math.floor(i / prof.length), q = col % 2 ? 0.965 : 1.015; p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q * 1.1); } L.computeVertexNormals(); return L; };
      if (id === 'hat_trapper') { const fur = texMat('furT', () => new THREE.MeshStandardMaterial({ map: Tex.fur(0x8a7356, 3), roughness: 1 })); add(g, new THREE.SphereGeometry(0.105, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(c, 0.8), 0, 0.05, 0).scale.set(1, 0.95, 1.12); add(g, new THREE.TorusGeometry(0.1, 0.032, 10, 22), fur, 0, 0.055, 0, Math.PI / 2).scale.set(1, 1.12, 1.1); add(g, RB(0.15, 0.075, 0.035, 0.014), fur, 0, 0.05, 0.115); for (const s of [-1, 1]) add(g, RB(0.035, 0.11, 0.1, 0.014), fur, s * 0.115, -0.015 + 0.02, -0.01); break; }
      add(g, knit([[0.098, 0.045], [0.1, 0.07], [0.094, 0.1], [0.078, 0.128], [0.05, 0.147], [0.018, 0.153], [0, 0.153]]), m); add(g, knit([[0.094, 0], [0.105, 0.002], [0.109, 0.03], [0.106, 0.056], [0.098, 0.058]]), id === 'hat_toque' ? mat(0x8a2a22, 0.98) : m); if (id !== 'hat_beanie') { const pm = new THREE.IcosahedronGeometry(0.034, lite ? 1 : 2), p = pm.attributes.position; for (let i = 0; i < p.count; i++) { const q = 1 + 0.18 * Math.sin(p.getX(i) * 310 + p.getY(i) * 270) * Math.cos(p.getZ(i) * 330); p.setXYZ(i, p.getX(i) * q, p.getY(i) * q, p.getZ(i) * q); } pm.computeVertexNormals(); add(g, pm, m, 0, 0.175, 0); } else add(g, B(0.04, 0.022, 0.003), mat(0x2a1c12, 0.8), 0, 0.028, 0.121); break;
    }
    case 'buckle': { const m = buckleMesh(id), k = BUCKLES[id].k || 1; m.position.y = 0.0435 * k; m.castShadow = true; g.add(m); break; }
    case 'cowboy': g.add(cowboyHat(c, d.band ?? 0x2a1c12, d.straw)); break;
    case 'cap': {
      const m = cloth({ tex: id === 'hat_cap_camo' ? 'camo' : null }, c), crown = new THREE.SphereGeometry(0.095, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); crown.scale(1, 1.12, 1.12); add(g, crown, m, 0, 0.004, 0); add(g, C(0.008, 0.01, 0.006, 10), m, 0, 0.113, 0);
      const br = new THREE.RingGeometry(0.0, 1, 18, 4, 0, Math.PI); br.rotateX(Math.PI / 2); const p = br.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setXYZ(i, x * 0.09, 0.012 - (x * x) * 0.022 - z * 0.006, 0.03 + z * 0.155); } br.computeVertexNormals(); const bm = texMat('brim' + id, () => { const q = m.clone(); q.side = THREE.DoubleSide; return q; }); add(g, br, bm);
      if (id === 'hat_cap') { add(g, new THREE.CylinderGeometry(0.104, 0.108, 0.048, 12, 1, true, -0.38, 0.76), mat(0xf0e6c8, 0.85), 0, 0.055, 0.002, -0.12); add(g, new THREE.CylinderGeometry(0.1055, 0.1085, 0.013, 12, 1, true, -0.27, 0.54), mat(0x2c4a33, 0.85), 0, 0.055, 0.002, -0.12); } break;
    }
    case 'gloves': {
      const m = mat(c, 0.9), lx = id === 'gloves_leather', cuff = mat(lx ? 0xd8b070 : tone(c, 0.6), 0.9);
      for (const s of [-1, 1]) { const h = new THREE.Group(); h.position.set(s * 0.065, 0, 0); h.rotation.y = s * -0.12; g.add(h); add(h, RB(0.09, 0.026, 0.1, 0.01, 3), m, 0, 0.002, 0.0); add(h, RB(0.08, 0.032, 0.06, 0.01, 3), cuff, 0, 0, 0.075); if (id === 'gloves_mitts') add(h, RB(0.088, 0.034, 0.12, 0.014, 2.6), m, 0, 0.001, -0.07); else for (let f = 0; f < 4; f++) add(h, new THREE.CapsuleGeometry(0.0108, 0.062 - Math.abs(f - 1.4) * 0.008, 2, lite ? 5 : 8), m, (f - 1.5) * 0.0215, 0.014, -0.078, Math.PI / 2, 0, (f - 1.5) * -0.06); add(h, new THREE.CapsuleGeometry(0.0125, 0.04, 2, lite ? 5 : 8), m, s * -0.054, 0.014, -0.015, Math.PI / 2, 0, s * -0.7); } break;
    }
    case 'boots': {
      if (id === 'waders') { const m = mat(c, 0.7); add(g, loft([{ y: 0.24, w: 0.12, d: 0.075, p: 3 }, { y: 0.4, w: 0.17, d: 0.09, p: 3 }, { y: 0.62, w: 0.16, d: 0.08, p: 3 }], { seg: 18, ripple: 0.02 }), m); for (const s of [-1, 1]) add(g, B(0.03, 0.16, 0.008), dark, s * 0.09, 0.69, 0.03, -0.35); add(g, RB(0.15, 0.1, 0.02, 0.006), mat(tone(c, 0.8), 0.8), 0, 0.46, 0.085); }
      const H = id === 'boots_cowboy' ? 0.34 : id === 'boots_rubber' ? 0.38 : id === 'waders' ? 0.3 : id === 'boots_hiking' ? 0.17 : id === 'boots_pac' ? 0.29 : 0.25, m = mat(id === 'waders' ? 0x2f3328 : c, id === 'boots_rubber' ? 0.4 : 0.72), sole = mat(id === 'boots_work' ? 0xb08a58 : id === 'boots_hiking' ? 0x3a3a3a : 0x1f1c19, 0.85), cw = id === 'boots_cowboy';
      for (const s of [-1, 1]) {
        const x = s * 0.065, u = loft([{ y: 0.018, w: 0.045, d: 0.135, z: 0.035, p: 2.5 }, { y: 0.05, w: 0.048, d: 0.137, z: 0.035, p: 2.5 }, { y: 0.075, w: 0.046, d: 0.126, z: 0.026, p: 2.4 }, { y: 0.1, w: 0.043, d: 0.1, z: 0.002, p: 2.3 }, { y: 0.13, w: 0.041, d: 0.075, z: -0.024, p: 2.2 }, { y: 0.165, w: 0.043, d: 0.063, z: -0.037, p: 2.2 }, { y: H - 0.01, w: cw ? 0.058 : 0.048, d: cw ? 0.074 : 0.066, z: -0.04, p: 2.2 }, { y: H, w: cw ? 0.055 : 0.045, d: cw ? 0.071 : 0.062, z: -0.04, p: 2.2 }], { seg: 18, capB: false, capT: false }); add(g, u, m, x, 0, 0);
        add(g, loft([{ y: 0, w: 0.043, d: 0.132, z: 0.036, p: 2.5 }, { y: 0.02, w: 0.05, d: 0.141, z: 0.036, p: 2.5 }, { y: 0.028, w: 0.05, d: 0.141, z: 0.036, p: 2.5 }], { seg: 18 }), sole, x, cw ? 0.004 : 0, 0); add(g, B(0.08, cw ? 0.045 : 0.03, 0.07), sole, x, cw ? 0.0 : 0.004, -0.06);
        add(g, loft([{ y: H - 0.006, w: cw ? 0.0555 : 0.0455, d: cw ? 0.0715 : 0.0625, z: -0.04, p: 2.2 }, { y: H - 0.03, w: 0.001, d: 0.001, z: -0.04 }], { seg: 12, capB: false }), mat(id === 'boots_pac' ? 0xd8cdb8 : 0x17120e, 1), x, 0, 0); // looking down into the boot
        if (['boots_leather', 'boots_pac', 'boots_work', 'boots_hiking'].includes(id)) for (let i = 0; i < Math.round((H - 0.08) / 0.03); i++) { const y = 0.1 + i * 0.03, z = y < 0.165 ? 0.105 - (y - 0.1) * 1.2 : 0.027; add(g, B(0.034, 0.005, 0.005), mat(id === 'boots_hiking' ? 0xd86a1a : 0xe0c890, 0.8), x, y, z + 0.002, 0, 0, i % 2 ? 0.35 : -0.35); }
        if (id === 'boots_pac') add(g, new THREE.TorusGeometry(0.052, 0.012, 6, 16), mat(0xd8cdb8, 1), x, H, -0.04, Math.PI / 2).scale.set(0.95, 1.3, 1); if (id === 'boots_pac' || id === 'boots_rubber') add(g, loft([{ y: 0.03, w: 0.0515, d: 0.1425, z: 0.036, p: 2.5 }, { y: 0.055, w: 0.0505, d: 0.14, z: 0.036, p: 2.5 }], { seg: 18, capB: false, capT: false }), mat(id === 'boots_rubber' ? 0xb0522a : 0x1f1c19, 0.6), x, 0, 0);
        if (cw) for (const q of [-1, 1]) add(g, B(0.003, 0.09, 0.016), mat(0xd8a860, 0.8), x + q * 0.057, H - 0.02, -0.04);
      }
      break;
    }
    case 'pack': case 'framepack': {
      const m = d.tex === 'camo' || id === 'pack_hunt' ? texMat('camoJ' + 0x6b6a4a, () => new THREE.MeshStandardMaterial({ map: Tex.camo(0x6b6a4a), roughness: 0.92 })) : mat(c, 0.88), t = mat(tone(c, 0.55), 0.85), fr = d.model === 'framepack', k = fr ? 1.25 : id === 'pack_day' ? 0.92 : 1.05, w = 0.155 * k, y0 = fr ? 0.06 : 0;
      add(g, loft([{ y: 0, w: w * 0.86, d: 0.075 * k }, { y: 0.03, w, d: 0.092 * k }, { y: 0.26 * k, w: w * 1.04, d: 0.1 * k }, { y: 0.42 * k, w: w * 0.92, d: 0.085 * k }, { y: 0.45 * k, w: w * 0.7, d: 0.06 * k }].map((r) => ({ ...r, y: r.y + y0, p: 3.2 })), { seg: 20, ripple: 0.01 }), m);
      add(g, loft([{ y: 0.4 * k, w: w * 0.98, d: 0.1 * k }, { y: 0.45 * k, w: w, d: 0.104 * k }, { y: 0.49 * k, w: w * 0.8, d: 0.075 * k }].map((r) => ({ ...r, y: r.y + y0, p: 3.2 })), { seg: 20 }), t); // lid
      add(g, RB(0.2 * k, 0.17 * k, 0.06, 0.016, 4), m, 0, 0.05 + y0, 0.115 * k); add(g, B(0.2 * k, 0.012, 0.004), t, 0, 0.18 * k + y0, 0.147 * k); for (const s of [-1, 1]) { add(g, RB(0.045, 0.16 * k, 0.1, 0.014, 4), m, s * (w + 0.018), 0.05 + y0, 0); add(g, B(0.018, 0.4 * k, 0.006), dark, s * 0.07 * k, 0.24 * k + y0, 0.118 * k); add(g, B(0.03, 0.022, 0.012), mat(0x3a3c3e, 0.5), s * 0.07 * k, 0.3 * k + y0, 0.124 * k); add(g, B(0.05, 0.34 * k, 0.02), dark, s * 0.075, 0.25 * k + y0, -0.105 * k, 0.08); }
      add(g, new THREE.TorusGeometry(0.03, 0.006, 5, 10, Math.PI), dark, 0, 0.485 * k + y0, -0.04);
      if (fr) { for (const s of [-1, 1]) add(g, C(0.01, 0.01, 0.78, 8), steel, s * 0.17, 0.39, -0.14); for (const y of [0.05, 0.3, 0.55, 0.75]) add(g, C(0.008, 0.008, 0.34, 8), steel, 0, y, -0.14, 0, 0, Math.PI / 2); add(g, B(0.32, 0.015, 0.22), steel, 0, 0.045, -0.03); }
      else if (id === 'pack_hunt') add(g, C(0.045, 0.045, 0.3, 12), mat(0x3a4a5a, 0.9), 0, -0.0 + 0.045, 0.02 - 0.0, 0, 0, Math.PI / 2).position.set(0, 0.56 * k, 0);
      break;
    }
    case 'tentbag': { const m = mat(c, 0.85); add(g, loft([{ y: -0.29, w: 0.05, d: 0.05, p: 2 }, { y: -0.27, w: 0.085, d: 0.085, p: 2 }, { y: 0.27, w: 0.085, d: 0.085, p: 2 }, { y: 0.29, w: 0.05, d: 0.05, p: 2 }], { seg: 16, ripple: 0.02 }), m, 0, 0.087, 0, 0, 0, Math.PI / 2); printed(new THREE.PlaneGeometry(0.2, 0.09), 0, 0.09, 0.0885); { const q = g.children[g.children.length - 1].geometry.attributes.uv; for (let i = 0; i < 4; i++) q.setXY(i, ...cellUV(id, q.getX(i), q.getY(i))); } for (const s of [-1, 1]) add(g, new THREE.TorusGeometry(0.088, 0.008, 6, 18), dark, s * 0.17, 0.087, 0, 0, Math.PI / 2); add(g, B(0.34, 0.008, 0.03), dark, 0, 0.182, 0); break; }
    case 'stuffsack': { const m = mat(c, 0.85), light = id === 'game_bags'; if (light) { printed(carton(id, 0.2, 0.13, 0.12), 0, 0.065, 0); break; } add(g, loft([{ y: 0, w: 0.09, d: 0.09, p: 2 }, { y: 0.02, w: 0.112, d: 0.112, p: 2 }, { y: 0.27, w: 0.112, d: 0.112, p: 2 }, { y: 0.31, w: 0.07, d: 0.07, p: 2 }, { y: 0.335, w: 0.03, d: 0.03, p: 2 }], { seg: 18, ripple: 0.03 }), m); for (const a of [0, 1, 2, 3]) add(g, B(0.016, 0.26, 0.006), dark, Math.cos(a * 1.57) * 0.114, 0.145, Math.sin(a * 1.57) * 0.114, 0, -a * 1.57 + 1.57); printed(tin(id, 0.1145, 0.1, 18), 0, 0.15, 0); break; }
    case 'stove': { const m = mat(c, 0.45); add(g, RB(0.42, 0.09, 0.26, 0.014), m, 0, 0.006, 0); add(g, B(0.4, 0.008, 0.24), mat(0xb8bcc0, 0.35, 0.4), 0, 0.098, 0); for (const s of [-1, 1]) { add(g, C(0.045, 0.05, 0.018, 16), dark, s * 0.1, 0.108, 0); add(g, C(0.016, 0.016, 0.02, 12), dark, s * 0.13, 0.05, 0.138, Math.PI / 2); } for (let i = -4; i <= 4; i++) add(g, B(0.005, 0.005, 0.22), steel, i * 0.043, 0.128, 0); add(g, B(0.4, 0.005, 0.005), steel, 0, 0.128, 0.1); add(g, B(0.4, 0.005, 0.005), steel, 0, 0.128, -0.1); const lid = carton(id, 0.42, 0.2, 0.012, [4]); printed(lid, 0, 0.2, -0.15, -0.22); for (const s of [-1, 1]) add(g, B(0.004, 0.13, 0.15), m, s * 0.208, 0.15, -0.09, 0.5); break; }
    case 'lantern': add(g, C(0.05, 0.05, 0.11, 16), texMat('lantG', () => new THREE.MeshStandardMaterial({ color: 0xfff2cc, emissive: 0xffe2a0, emissiveIntensity: 0.55, roughness: 0.3 })), 0, 0.12, 0); add(g, loft([{ y: 0, w: 0.068, d: 0.068, p: 2 }, { y: 0.045, w: 0.066, d: 0.066, p: 2 }, { y: 0.065, w: 0.052, d: 0.052, p: 2 }], { seg: 16 }), mat(0x3f6b4a, 0.5)); add(g, loft([{ y: 0.17, w: 0.06, d: 0.06, p: 2 }, { y: 0.19, w: 0.062, d: 0.062, p: 2 }, { y: 0.225, w: 0.03, d: 0.03, p: 2 }], { seg: 16 }), mat(0x3f6b4a, 0.5)); for (const a of [0.8, 2.37, 3.94, 5.5]) add(g, C(0.004, 0.004, 0.12, 5), dark, Math.cos(a) * 0.056, 0.12, Math.sin(a) * 0.056); add(g, new THREE.TorusGeometry(0.05, 0.004, 5, 14, Math.PI), steel, 0, 0.21, 0); add(g, C(0.01, 0.01, 0.01, 10), mat(0xd86a1a, 0.5), 0, 0.03, 0.066, Math.PI / 2); break;
    case 'axe': { const h = loft([{ y: -0.26, w: 0.013, d: 0.022 }, { y: -0.23, w: 0.012, d: 0.018 }, { y: -0.05, w: 0.011, d: 0.015, z: 0.004 }, { y: 0.15, w: 0.011, d: 0.016 }, { y: 0.27, w: 0.01, d: 0.018 }], { seg: 10 }); add(g, h, mat(0xc89a5a, 0.55), 0, 0.022, 0, 0, 0, -Math.PI / 2); const sh = new THREE.Shape(); sh.moveTo(-0.03, -0.028); sh.lineTo(0.03, -0.022); sh.quadraticCurveTo(0.075, -0.03, 0.1, -0.06); sh.quadraticCurveTo(0.118, 0, 0.1, 0.058); sh.quadraticCurveTo(0.07, 0.03, 0.03, 0.022); sh.lineTo(-0.03, 0.028); const e = new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 6 }); add(g, e, mat(c, 0.45), 0.235, 0.012, 0, -Math.PI / 2, 0, Math.PI / 2); add(g, B(0.01, 0.012, 0.11), steel, 0.235, 0.022, -0.1); break; }
    case 'firewood': { const bark = texMat('fwB', () => new THREE.MeshStandardMaterial({ map: Tex.bark(0x6a4a2a), roughness: 0.95 })), end = mat(0xd8b078, 0.85); [[-0.11, 0.055], [0, 0.05], [0.11, 0.056], [-0.055, 0.145], [0.056, 0.148], [0, 0.235]].forEach(([x, y], i) => { const q = C(0.055, 0.055, 0.4, i % 2 ? 9 : 7); add(g, new THREE.CylinderGeometry(0.055, 0.055, 0.4, i % 2 ? 9 : 7, 1, true), bark, x, y, 0, Math.PI / 2, i * 1.1); for (const s of [-1, 1]) add(g, new THREE.CircleGeometry(0.054, i % 2 ? 9 : 7), end, x, y, s * 0.2005, 0, s < 0 ? Math.PI : 0, i); q.dispose(); }); for (const z of [-0.1, 0.1]) add(g, new THREE.TorusGeometry(0.165, 0.005, 5, 18), mat(0xc8a868, 0.9), 0, 0.125, z).scale.set(1.05, 0.95, 1); break; }
    case 'bottle': if (id === 'water') { add(g, new THREE.LatheGeometry([[0, 0], [0.03, 0], [0.033, 0.01], [0.033, 0.06], [0.031, 0.065], [0.033, 0.07], [0.033, 0.15], [0.026, 0.175], [0.013, 0.195], [0.013, 0.2]].map(([r, y]) => new THREE.Vector2(r, y)), lite ? 7 : 14), mat(0xb8dcf0, 0.12), 0, 0, 0); printed(tin(id, 0.0338, 0.062), 0, 0.105, 0); add(g, C(0.0145, 0.0145, 0.018, 12), mat(0x2a6ac0, 0.5), 0, 0.206, 0); break; }
      add(g, new THREE.LatheGeometry([[0, 0], [0.036, 0], [0.039, 0.006], [0.039, 0.19], [0.034, 0.21], [0.026, 0.215]].map(([r, y]) => new THREE.Vector2(r, y)), lite ? 8 : 16), mat(c, 0.35), 0, 0, 0); printed(tin(id, 0.0395, 0.075, 16), 0, 0.09, 0); add(g, C(0.028, 0.028, 0.035, 16), dark, 0, 0.232, 0); add(g, new THREE.TorusGeometry(0.02, 0.005, 6, 12, Math.PI), dark, 0, 0.247, 0); break;
    case 'thermos': add(g, C(0.042, 0.042, 0.23, 16), mat(c, 0.4), 0, 0.115, 0); printed(tin(id, 0.0425, 0.09, 16), 0, 0.12, 0); add(g, C(0.041, 0.043, 0.06, 16), mat(0xb8bcc0, 0.35, 0.45), 0, 0.262, 0); add(g, C(0.044, 0.044, 0.012, 16), dark, 0, 0.23, 0); add(g, new THREE.TorusGeometry(0.035, 0.007, 6, 12, Math.PI), dark, 0.043, 0.13, 0, 0, 0, -Math.PI / 2); break;
    case 'can': if (['bearspray', 'scent_spray', 'cover_scent'].includes(id)) { printed(tin(id, 0.029, 0.15, 16), 0, 0.077, 0); add(g, C(0.02, 0.029, 0.014, 16), steel, 0, 0.158, 0); add(g, id === 'bearspray' ? RB(0.03, 0.05, 0.05, 0.008) : C(0.019, 0.019, 0.035, 14), mat(id === 'bearspray' ? 0xe8501a : 0xf0ece0, 0.5), 0, id === 'bearspray' ? 0.16 : 0.18, 0); if (id === 'bearspray') add(g, new THREE.TorusGeometry(0.017, 0.004, 5, 12), dark, 0, 0.19, 0.035, 0, Math.PI / 2); break; }
      { const cup = id === 'noodles', h = cup ? 0.1 : id === 'energy' ? 0.15 : 0.11; printed(tin(id, cup ? 0.034 : 0.036, h - 0.01, 16, cup ? 0.046 : 0.036), 0, h / 2, 0); for (const y of [0.004, h - 0.004]) add(g, C(y > 0.05 ? (cup ? 0.047 : 0.034) : 0.035, y > 0.05 ? (cup ? 0.047 : 0.0375) : 0.034, 0.008, 16), cup ? mat(0xf0ece0, 0.6) : steel, 0, y, 0); break; }
    case 'knife': if (id === 'serpent_tooth') { add(g, new THREE.ConeGeometry(0.035, 0.26, 12), mat(c, 0.35), 0, 0.035, 0, Math.PI / 2 - 0.0); add(g, C(0.036, 0.03, 0.05, 12), mat(0x8a7a5a, 0.8), 0, 0.035, -0.15, Math.PI / 2); break; }
      { const hd = mat(c, 0.6), sh = new THREE.Shape(); if (id === 'saw') { sh.moveTo(0, 0); sh.lineTo(0.2, 0.004); sh.lineTo(0.205, 0.02); sh.lineTo(0, 0.034); } else { sh.moveTo(0, 0.002); sh.lineTo(0.09, 0); sh.quadraticCurveTo(0.125, 0.006, 0.14, 0.03); sh.lineTo(0, 0.028); }
        const e = new THREE.ExtrudeGeometry(sh, { depth: 0.003, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 1 }); add(g, e, mat(0xc4c8cc, 0.28, 0.5), 0, 0.012, 0.014, -Math.PI / 2, 0, Math.PI / 2); g.children[g.children.length - 1].rotation.set(-Math.PI / 2, 0, Math.PI / 2); add(g, loft([{ y: 0, w: 0.014, d: 0.011 }, { y: 0.02, w: 0.012, d: 0.01 }, { y: 0.07, w: 0.0155, d: 0.012 }, { y: 0.115, w: 0.013, d: 0.011 }, { y: 0.125, w: 0.016, d: 0.011 }], { seg: 12 }), hd, 0, 0.014, 0.002, Math.PI / 2); add(g, B(0.05, 0.014, 0.008), mat(0xc9a24a, 0.4, 0.4), 0, 0.014, 0); for (const z of [0.04, 0.085]) add(g, C(0.0035, 0.0035, 0.026, 8), steel, 0, 0.014, z); break; }
    case 'sticks': for (const s of [-1, 0, 1]) { add(g, C(0.009, 0.011, 1.4, 8), mat(c, 0.6), s * 0.02, 0.02, 0, Math.PI / 2, 0, s * 0.05); add(g, C(0.013, 0.013, 0.14, 8), mat(0x4a4a4a, 0.95), s * 0.005, 0.02, 0.3, Math.PI / 2, 0, s * 0.05); } break;
    case 'treestand': { const m = mat(0x3a3e38, 0.6); for (let i = -4; i <= 4; i++) add(g, B(0.5, 0.012, 0.018), m, 0, 0.02, i * 0.066); for (const s of [-1, 1]) { add(g, B(0.028, 0.03, 0.62), m, s * 0.25, 0.02, 0); add(g, C(0.004, 0.004, 0.66, 5), steel, s * 0.24, 0.27, -0.03, -0.75); } add(g, B(0.05, 0.75, 0.04), m, 0, 0.37, -0.31); add(g, RB(0.42, 0.06, 0.28, 0.02), texMat('camoJ' + 0x6b6a4a, () => new THREE.MeshStandardMaterial({ map: Tex.camo(0x6b6a4a), roughness: 0.92 })), 0, 0.42, -0.14); add(g, new THREE.TorusGeometry(0.16, 0.012, 5, 16, Math.PI), mat(0xd86a1a, 0.8), 0, 0.5, -0.32, Math.PI / 2, 0, Math.PI); break; }
    case 'trailcam': if (id === 'camera') { add(g, RB(0.13, 0.08, 0.05, 0.012), mat(c, 0.7)); add(g, RB(0.05, 0.02, 0.04, 0.006), mat(c, 0.7), 0, 0.078, 0); add(g, C(0.034, 0.036, 0.05, 18), dark, 0, 0.042, 0.045, Math.PI / 2); add(g, C(0.026, 0.026, 0.003, 18), mat(0x3a4f78, 0.1, 0.3), 0, 0.042, 0.071, Math.PI / 2); add(g, C(0.007, 0.007, 0.008, 10), mat(0xc8302a, 0.5), 0.045, 0.083, 0); break; }
      add(g, RB(0.1, 0.15, 0.06, 0.012), texMat('tcam', () => new THREE.MeshStandardMaterial({ map: Tex.camo(0x5a5a3a), roughness: 0.9 }))); add(g, RB(0.076, 0.05, 0.008, 0.004), dark, 0, 0.09, 0.031); for (let i = 0; i < 12; i++) add(g, C(0.0035, 0.0035, 0.003, 6), mat(0x7a2020, 0.3), (i % 6 - 2.5) * 0.012, 0.102 + Math.floor(i / 6) * 0.013, 0.036, Math.PI / 2); add(g, C(0.012, 0.012, 0.006, 14), mat(0x3a4f78, 0.12, 0.3), 0, 0.072, 0.034, Math.PI / 2); add(g, C(0.016, 0.016, 0.006, 14), mat(0xe8e4d8, 0.6), 0, 0.037, 0.031, Math.PI / 2); add(g, B(0.11, 0.02, 0.066), dark, 0, 0.13, 0); break;
    case 'decoy': { const bodyM = mat(0x8a8478, 0.7); add(g, loft([{ y: 0.0, w: 0.06, d: 0.12, p: 2.2 }, { y: 0.03, w: 0.085, d: 0.165, p: 2.2 }, { y: 0.075, w: 0.08, d: 0.16, z: -0.004, p: 2.2 }, { y: 0.105, w: 0.05, d: 0.11, z: -0.012, p: 2.2 }, { y: 0.118, w: 0.012, d: 0.04, z: -0.02, p: 2.2 }], { seg: 18 }), bodyM); add(g, new THREE.SphereGeometry(0.062, 14, 10), mat(0x4a2e20, 0.7), 0, 0.075, 0.105).scale.set(1, 0.9, 1); add(g, C(0.026, 0.034, 0.055, 12), mat(0x1f5a34, 0.35), 0, 0.14, 0.125, 0.15); add(g, C(0.031, 0.032, 0.008, 12), mat(0xf0ece0, 0.6), 0, 0.117, 0.122, 0.15); add(g, new THREE.SphereGeometry(0.036, 14, 10), mat(0x1f5a34, 0.35), 0, 0.182, 0.135).scale.set(0.9, 0.95, 1.12); add(g, RB(0.03, 0.012, 0.06, 0.005, 3), mat(0xd8a830, 0.5), 0, 0.166, 0.185); for (const s of [-1, 1]) { add(g, new THREE.SphereGeometry(0.005, 6, 5), dark, s * 0.03, 0.19, 0.152); add(g, B(0.004, 0.022, 0.05), mat(0x2a4aa0, 0.5), s * 0.083, 0.07, -0.04); } add(g, new THREE.ConeGeometry(0.03, 0.08, 8), mat(0xe8e4d8, 0.8), 0, 0.09, -0.17, -1.9); break; }
    case 'rod': {
      if (id.startsWith('spear')) { add(g, C(0.011, 0.012, 1.6, 8), mat(c, 0.6), 0, 0.8, 0); for (const s of [-1, 0, 1]) add(g, C(0.002, 0.005, 0.22, 6), steel, s * 0.028, 1.72, 0, 0, 0, s * -0.12); add(g, C(0.017, 0.014, 0.05, 10), steel, 0, 1.6, 0); add(g, C(0.015, 0.015, 0.2, 10), dark, 0, 0.7, 0); break; }
      const cork = mat(0xd0a878, 0.9), fly = id === 'rod_fly'; add(g, C(0.0018, 0.0065, 1.6, 7), mat(c, 0.35), 0, 1.12, 0); add(g, C(0.0125, 0.014, 0.17, 10), cork, 0, 0.1, 0); add(g, C(0.009, 0.0125, 0.1, 10), cork, 0, 0.3, 0); add(g, C(0.009, 0.009, 0.08, 10), dark, 0, 0.21, 0); add(g, C(0.015, 0.013, 0.015, 10), dark, 0, 0.012, 0);
      for (let i = 0; i < 6; i++) add(g, new THREE.TorusGeometry(0.011 - i * 0.0013, 0.0013, 4, 10), steel, 0, 0.5 + i * 0.27 - i * i * 0.01, 0.013 - i * 0.001, Math.PI / 2 - 0.3);
      if (fly) { add(g, C(0.04, 0.04, 0.022, 18), mat(0x7a5a2a, 0.35, 0.4), 0, 0.17, 0.045, 0, 0, Math.PI / 2); add(g, C(0.03, 0.03, 0.024, 16), mat(0xd8e04a, 0.6), 0, 0.17, 0.045, 0, 0, Math.PI / 2); } else { add(g, C(0.022, 0.024, 0.045, 16), mat(0xc4c8cc, 0.35, 0.4), 0, 0.215, 0.06); add(g, C(0.026, 0.026, 0.01, 16), dark, 0, 0.24, 0.06); add(g, RB(0.03, 0.04, 0.032, 0.006), dark, 0, 0.155, 0.045); add(g, C(0.004, 0.004, 0.055, 6), steel, 0.035, 0.18, 0.045, 0, 0, Math.PI / 2); add(g, C(0.009, 0.009, 0.02, 8), dark, 0.062, 0.18, 0.045); add(g, B(0.008, 0.05, 0.012), dark, 0, 0.2, 0.025, 0.6); } break;
    }
    case 'tackle': { add(g, RB(0.38, 0.1, 0.2, 0.014), mat(c, 0.55)); add(g, RB(0.385, 0.06, 0.205, 0.016), mat(tone(c, 0.7), 0.55), 0, 0.102, 0); add(g, new THREE.TorusGeometry(0.06, 0.009, 6, 14, Math.PI), dark, 0, 0.158, 0); for (const s of [-1, 1]) add(g, B(0.03, 0.04, 0.01), mat(0xd8a830, 0.5), s * 0.12, 0.1, 0.106); const pl = new THREE.PlaneGeometry(0.17, 0.075), q = pl.attributes.uv; goods(); for (let i = 0; i < 4; i++) q.setXY(i, ...cellUV(id, q.getX(i), q.getY(i))); printed(pl, 0, 0.05, 0.1015); break; }
    case 'cooler': {
      const k = d.capacity > 40 ? 1.25 : 1, lid = mat(c === 0xe8e8e2 ? 0x2a5aa0 : tone(c, 0.72), 0.5), W = 0.62 * k, H = 0.36 * k, D = 0.38 * k; add(g, loft([{ y: 0, w: W * 0.45, d: D * 0.44 }, { y: 0.02, w: W * 0.47, d: D * 0.46 }, { y: H, w: W * 0.5, d: D * 0.5 }].map((r) => ({ ...r, p: 7 })), { seg: 28 }), mat(c, 0.55)); add(g, RB(W * 1.03, 0.062, D * 1.04, 0.016, 7), lid, 0, H, 0);
      for (const s of [-1, 1]) { add(g, RB(0.035, 0.1, 0.018, 0.005), dark, s * W * 0.27, H - 0.055, D * 0.51); add(g, new THREE.TorusGeometry(0.06, 0.011, 6, 12, Math.PI), dark, s * W * 0.5, H * 0.72, 0, 0, Math.PI / 2, Math.PI); for (const z of [-1, 1]) add(g, C(0.022, 0.025, 0.02, 10), dark, s * W * 0.38, 0.005, z * D * 0.36); } add(g, RB(W * 0.34, 0.07, 0.006, 0.003), mat(0xe8dcb8, 0.6), 0, H * 0.45, D * 0.495); add(g, B(W * 0.28, 0.02, 0.004), mat(0x1f3a2a, 0.6), 0, H * 0.45 + 0.036, D * 0.495 + 0.004); break;
    }
    case 'jerrycan': { const m = mat(c, 0.45); add(g, RB(0.165, 0.43, 0.345, 0.03, 5), m, 0, 0, 0); for (const s of [-1, 1]) { add(g, B(0.006, 0.36, 0.02), mat(tone(c, 0.75), 0.5), s * 0.083, 0.21, 0, 0.62); add(g, B(0.006, 0.36, 0.02), mat(tone(c, 0.75), 0.5), s * 0.083, 0.21, 0, -0.62); } for (const x of [-0.045, 0, 0.045]) add(g, C(0.009, 0.009, 0.15, 8), m, x, 0.47, -0.05, Math.PI / 2); for (const z of [-0.12, 0.02]) add(g, B(0.115, 0.05, 0.014), m, 0, 0.446, z); add(g, C(0.026, 0.028, 0.05, 12), dark, 0, 0.45, 0.115, 0.35); add(g, B(0.05, 0.012, 0.03), mat(0xd8a830, 0.5), 0, 0.482, 0.12, 0.35); break; }
    case 'snack': {
      if (id === 'apple') { add(g, new THREE.LatheGeometry([[0, 0.006], [0.018, 0], [0.034, 0.018], [0.04, 0.042], [0.034, 0.066], [0.016, 0.075], [0, 0.066]].map(([r, y]) => new THREE.Vector2(r, y)), lite ? 7 : 14), mat(c, 0.35)); add(g, C(0.002, 0.003, 0.02, 5), mat(0x4a3018), 0, 0.078, 0, 0, 0, 0.2); break; }
      if (id === 'sandwich' || id === 'wrap') { if (id === 'wrap') { add(g, new THREE.CapsuleGeometry(0.028, 0.09, 5, 12), mat(0xe0c08a, 0.85), 0, 0.03, 0, 0, 0, Math.PI / 2); printed(tin(id, 0.0305, 0.1, 14), -0.025, 0.03, 0, 0, 0, Math.PI / 2); } else { for (const [y, h, q] of [[0.0, 0.018, 0xd8a868], [0.019, 0.006, 0x5a9a3a], [0.025, 0.008, 0xd88a7a], [0.033, 0.005, 0xf0c040], [0.038, 0.02, 0xd8a868]]) add(g, C(0.075, 0.075, h, 3), mat(q, 0.85), 0, y + h / 2, 0); } break; }
      const bar = id === 'granola' || id === 'chocolate'; if (bar) printed(carton(id, 0.15, 0.075, 0.1, [4, 5]), 0, 0.0375, 0); else printed(pouch(id, 0.15, 0.19, 0.05), 0, 0.095, 0, -0.06); break;
    }
    case 'headlamp': { card(g, id, 0.15, 0.21); add(g, new THREE.TorusGeometry(0.052, 0.008, 5, 20), dark, 0, 0.055, 0.004).scale.set(1, 0.85, 1); add(g, RB(0.055, 0.036, 0.03, 0.008), mat(0xd86a1a, 0.5), 0, 0.02, 0.018); add(g, C(0.013, 0.013, 0.006, 12), mat(0xf4f0d8, 0.2), 0, 0.038, 0.035, Math.PI / 2); break; }
    case 'quarter': add(g, new THREE.SphereGeometry(0.2, 14, 10), mat(0xe8e2d0, 0.95), 0, 0.15, 0).scale.set(1, 0.8, 1.6); add(g, new THREE.TorusGeometry(0.05, 0.012, 6, 12), mat(0xb8a880, 0.9), 0, 0.17, 0.29); break; // in a game bag
    case 'meatpkg': add(g, RB(0.2, 0.06, 0.14, 0.012, 5), mat(0xece6d6, 0.9)); add(g, B(0.09, 0.002, 0.05), mat(0xf8f6ee, 0.8), 0, 0.0605, 0); add(g, B(0.06, 0.002, 0.008), mat(0xb03028), 0, 0.0615, 0.008); add(g, B(0.205, 0.003, 0.012), mat(0xc8a868, 0.9), 0, 0.0605, 0.05); break;
    case 'hide': add(g, loft([{ y: 0, w: 0.28, d: 0.23, p: 3 }, { y: 0.03, w: 0.31, d: 0.26, p: 3 }, { y: 0.09, w: 0.3, d: 0.25, p: 3 }, { y: 0.125, w: 0.26, d: 0.2, p: 3 }], { seg: 20, ripple: 0.05 }), texMat('hide' + c, () => new THREE.MeshStandardMaterial({ map: Tex.fur(c, 9), roughness: 1 }))); break;
    case 'skull': add(g, new THREE.SphereGeometry(0.1, 14, 10), mat(0xe8e2d0, 0.6), 0, 0.08, 0).scale.set(1, 0.8, 1.6); break;
    case 'bird': add(g, new THREE.SphereGeometry(0.12, 14, 10), mat(c, 0.9), 0, 0.1, 0).scale.set(1, 0.8, 1.5); break;
    default:
      if (id === 'hay') { add(g, RB(0.16, 0.08, 0.09, 0.008), texMat('hayI', () => new THREE.MeshStandardMaterial({ map: Tex.fur(c, 5), roughness: 1 }))); for (const s of [-1, 1]) add(g, B(0.003, 0.083, 0.094), mat(0xd86a1a), s * 0.04, 0.0405, 0); break; }
      if (id === 'saddle') { const m = mat(c, 0.55), dk = mat(tone(c, 0.7), 0.6); add(g, loft([{ y: 0.06, w: 0.06, d: 0.1, p: 2.4 }, { y: 0.09, w: 0.045, d: 0.095, p: 2.4 }, { y: 0.1, w: 0.02, d: 0.08, p: 2.4 }], { seg: 16 }), m); add(g, new THREE.TorusGeometry(0.045, 0.012, 7, 14, Math.PI), m, 0, 0.09, -0.085, -0.35).scale.set(1.2, 0.9, 1); add(g, C(0.006, 0.012, 0.045, 8), dk, 0, 0.125, 0.075, 0.2); add(g, C(0.012, 0.01, 0.007, 10), dk, 0, 0.15, 0.08, 0.2); for (const s of [-1, 1]) { add(g, RB(0.008, 0.1, 0.08, 0.004), dk, s * 0.066, 0, 0, 0, 0, s * 0.18); add(g, new THREE.TorusGeometry(0.016, 0.004, 5, 10), mat(0xc4c8cc, 0.35, 0.4), s * 0.078, -0.0, 0.01, 0, Math.PI / 2); } break; }
      printed(cells.has(id) || (goods(), cells.has(id)) ? carton(id, 0.16, 0.12, 0.1) : B(0.16, 0.12, 0.1), 0, 0.06, 0);
  }
  return g;
}
