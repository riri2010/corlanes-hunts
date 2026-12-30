// Shop fittings for Corlanes: stocked shelves, racks, lamps, trim and soft shadows. Goods you can pick up are placed by corlanes.js;
// `stock` here is the rest of the row behind them, plain scenery that gets merged into a few big meshes (see batch.js).
import * as THREE from 'three';
import { Mats } from './buildings.js';
import { makeItemModel } from '../data/itemModels.js';
import { mergeChildren } from './batch.js';

const sizes = new Map(), box3 = new THREE.Box3();
export function itemSize(id) { if (!sizes.has(id)) sizes.set(id, box3.setFromObject(makeItemModel(id)).getSize(new THREE.Vector3())); return sizes.get(id); }

const itemTris = (id) => { let t = 0; makeItemModel(id, true).traverse((o) => { if (o.isMesh) t += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; }); return t; };
const canvasMat = (w, h, draw, o = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: o.rough ?? 0.8 }); };
const fits = {};
const once = (k, f) => (fits[k] ||= f());
const pegboard = () => once('peg', () => canvasMat(128, 128, (x) => { x.fillStyle = '#d9c7a2'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#7a6444'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.beginPath(); x.arc(8 + i * 16, 8 + j * 16, 1.9, 0, 7); x.fill(); } }, { repeat: true }));
const priceStrip = () => once('price', () => canvasMat(512, 32, (x) => { x.fillStyle = '#23503a'; x.fillRect(0, 0, 512, 32); x.font = '700 19px "Barlow Condensed", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; ['14.99', '39', '9.99', 'SALE', '24.99', '59', '19.99', '4.99'].forEach((p, i) => { x.fillStyle = p === 'SALE' ? '#e8412a' : '#fbf7e8'; x.fillRect(6 + i * 64, 3, 46, 26); x.fillStyle = p === 'SALE' ? '#fff' : '#1c1a17'; x.fillText(p === 'SALE' ? p : '$' + p, 29 + i * 64, 17); }); }, { repeat: true, rough: 0.5 }));

export function storeFit(b, place) {
  const F = {}, shades = [], chrome = Mats.plain(0xb4b8bc, 0.3, 0.45), black = Mats.plain(0x26282a, 0.6);
  F.chrome = chrome; F.black = black; F.pegboard = pegboard;
  const V = { collide: false, cast: false };
  const goods = new THREE.Group(); goods.userData.dynamic = true; goods.name = 'store stock'; b.group.add(goods); F.goods = goods; // merged on its own so main.js can hide it when you're away from the shop
  F.stock = (id, x, y, z, ry = 0, s = 1) => { const m = makeItemModel(id, true); m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(s); goods.add(m); return m; };
  F.inGoods = (fn) => { const g = b.group; b.group = goods; fn(); b.group = g; }; // build scenery straight into that group
  // soft dark patch on the floor under something (x, z, width, depth), or on a wall; all merged into one see-through mesh by finish()
  F.shade = (x, z, w, d, y = 0.006, a = 1) => shades.push([x, y, z, w, d, a]);
  F.finish = () => {
    mergeChildren(goods); for (const m of [...goods.children]) if (m.isGroup) goods.remove(m); else { m.castShadow = false; m.matrixAutoUpdate = false; m.updateMatrix(); }
    const pos = [], uv = [], idx = [];
    for (const [x, y, z, w, d] of shades) { const o = pos.length / 3; for (const [i, j] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { pos.push(x + i * w / 2, y, z + j * d / 2); uv.push((i + 1) / 2, (j + 1) / 2); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), im = x.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const u = Math.abs((i % 64) - 31.5) / 32, v = Math.abs(Math.floor(i / 64) - 31.5) / 32, e = Math.hypot(Math.max(0, u - 0.62), Math.max(0, v - 0.62)) / 0.38, q = Math.max(0, 1 - e); im.data[i * 4 + 3] = 165 * q * q * (3 - 2 * q); } x.putImageData(im, 0, 0);
    const m = b.mesh(g, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 0, 0, 0, { cast: false, receive: false }); m.renderOrder = 1; m.name = 'store shade'; return m;
  };
  // A row of the same thing along a shelf. `axis` 'x' or 'z' is the way the shelf runs, `face` the way the goods look; `live` of them can be picked up
  F.row = (id, axis, a0, a1, cross, y, face, { depth = 0.42, live = 1, gap = 0.03, max = 14, front = 1, jitter = 0.02, stack = 0 } = {}) => {
    const s = itemSize(id), heavy = itemTris(id) > 150, along = a1 - a0, n = Math.max(1, Math.min(heavy ? Math.min(max, 7) : max, Math.floor((along + gap) / (s.x + gap)))), deep = Math.max(1, Math.min(heavy ? 1 : 2, Math.floor(depth / (s.z + 0.015)))), high = Math.max(1, Math.floor(stack / s.y)), pitch = Math.min(along / n, s.x + 0.14), mid = (a0 + a1) / 2;
    const nx = Math.sin(face), nz = Math.cos(face); let done = 0;
    const order = [...Array(n).keys()].sort((p, q) => Math.abs(p - (n - 1) / 2) - Math.abs(q - (n - 1) / 2));
    for (const i of order) for (let k = 0; k < deep; k++) for (let h = 0; h < high; h++) {
      const o = mid + (i - (n - 1) / 2) * pitch, back = front - s.z / 2 - k * (s.z + 0.012), jx = Math.sin(i * 12.9 + k * 7.1 + y * 31) * jitter, isLive = k === 0 && h === high - 1 && done < live;
      const x = axis === 'x' ? o + jx * 0.3 : cross + nx * back, z = axis === 'x' ? cross + nz * back : o + jx * 0.3;
      if (isLive) { done++; place(id, x, y + h * s.y, z, face + jx); } else if (k < 2 || n < 5) F.stock(id, x, y + h * s.y, z, face + jx * 2);
    }
  };
  // Double-sided aisle: painted steel uprights, pegboard back, four shelves with price strips, oak ends
  F.gondola = (cx, cz, L, west, east, title, ends) => {
    const steel = Mats.plain(0xd8d4c8, 0.55), kick = Mats.plain(0x2c2e30, 0.6), oak = Mats.wood(0xa87848), H = 1.98, W = 0.56, levels = [0.17, 0.66, 1.12, 1.56];
    b.box(W * 2 - 0.1, 0.13, L, kick, cx, 0.065, cz, V); const peg = b.box(0.05, H - 0.1, L, pegboard(), cx, (H - 0.1) / 2 + 0.05, cz, { ...V, tile: 0.4 }); peg.receiveShadow = true;
    b.collider(cx, 1, cz, 1.15, 2, L + 0.1); F.shade(cx, cz, W * 2 + 1.1, L + 1.1); b.box(0.09, 0.05, L, oak, cx, H - 0.02, cz, V);
    const ps = priceStrip();
    levels.forEach((y, i) => { const w = i ? W - 0.06 : W; for (const s of [-1, 1]) { b.box(w, 0.028, L, steel, cx + s * w / 2, y - 0.014, cz, V); const p = b.mesh(new THREE.PlaneGeometry(L, 0.05), ps, cx + s * (w + 0.004), y - 0.018, cz, { ry: s * Math.PI / 2, cast: false }); const uv = p.geometry.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, uv.getX(k) * L / 0.8 + i * 0.27); } });
    for (const s of [-1, 1]) { b.box(W * 2 + 0.06, H, 0.05, oak, cx, H / 2, cz + s * (L / 2 + 0.025), V); b.box(W * 2 + 0.14, 0.07, 0.11, Mats.wood(0x7a4e2a), cx, H + 0.03, cz + s * (L / 2 + 0.02), V); b.box(W * 2 + 0.1, 0.12, 0.08, kick, cx, 0.06, cz + s * (L / 2 + 0.03), V); }
    for (const [list, side] of [[west, -1], [east, 1]]) {
      const cols = Math.ceil(list.length / 4), span = (L - 0.12) / cols;
      list.forEach((id, i) => { if (!id) return; const lv = 3 - (i % 4), a = cz - L / 2 + 0.06 + Math.floor(i / 4) * span; F.row(id, 'z', a + 0.05, a + span - 0.05, cx, levels[lv] + 0.002, side * Math.PI / 2, { front: (lv ? W - 0.06 : W) - 0.03, stack: lv === 0 ? 0.36 : 0, max: itemSize(id).x < 0.2 ? 13 : 9 }); });
    }
    // end caps, facing the front door and the back of the shop
    ends?.forEach((id, i) => { if (!id) return; const s = i ? -1 : 1, z0 = cz + s * (L / 2 + 0.05); for (const y of [0.1, 0.62, 1.14]) { b.box(1.0, 0.03, 0.4, oak, cx, y, z0 + s * 0.2, V); F.row(id, 'x', cx - 0.47, cx + 0.47, z0, y + 0.016, s > 0 ? 0 : Math.PI, { front: 0.38, depth: 0.36, live: y > 0.5 && y < 1 ? 1 : 0, stack: 0.3 }); } b.collider(cx, 0.7, z0 + s * 0.2, 1.0, 1.4, 0.4); F.shade(cx, z0 + s * 0.25, 1.5, 1.0); });
    for (const s of [-1, 1]) for (const f of [0, 1]) b.sign(title, 2.2, 0.42, cx, 2.52, cz + s * (L / 2 - 0.02) + (f ? -0.03 : 0.03), { w: 512, h: 98, bg: '#1e3a2a', fg: '#f4ead0', border: '#c9a24a' }, f ? Math.PI : 0); // readable from both sides
    for (const s of [-1, 1]) for (const q of [-1, 1]) b.cyl(0.012, 0.012, 0.36, black, cx + q * 0.9, 2.15, cz + s * (L / 2 - 0.02), { seg: 6, cast: false });
  };
  // Hanging shop lamp: green enamel shade, warm bulb
  const shadeG = new THREE.LatheGeometry([[0.05, 0.3], [0.07, 0.24], [0.1, 0.2], [0.27, 0.06], [0.33, 0.0], [0.335, -0.02]].map(([r, y]) => new THREE.Vector2(r, y)), 22), enamel = once('enamel', () => new THREE.MeshStandardMaterial({ color: 0x1f4a34, roughness: 0.35, side: THREE.DoubleSide }));
  F.lamp = (x, y, z, top) => { b.mesh(shadeG, enamel, x, y, z, { cast: false }); b.mesh(new THREE.CircleGeometry(0.31, 22), Mats.emissive(0xffe6b8, 1.7), x, y + 0.012, z, { rx: Math.PI / 2, cast: false }); b.cyl(0.05, 0.05, 0.1, Mats.plain(0xb08a4a, 0.4, 0.4), x, y + 0.33, z, { seg: 10, cast: false }); b.cyl(0.008, 0.008, top - y - 0.36, black, x, (top + y + 0.36) / 2, z, { seg: 5, cast: false }); };
  // Panelling up to a rail, with a skirting board. Runs along x (at z) or along z (at x); `out` is the way into the room
  F.wainscot = (axis, a0, a1, at, out, h = 1.05) => { const L = a1 - a0, m = (a0 + a1) / 2, put = (hh, t, y, mat) => axis === 'x' ? b.box(L, hh, t, mat, m, y, at + out * t / 2, V) : b.box(t, hh, L, mat, at + out * t / 2, y, m, V); put(h, 0.03, h / 2, Mats.planks(0x6e4a2c)); put(0.07, 0.07, h + 0.03, Mats.wood(0x4e321c)); put(0.16, 0.05, 0.08, Mats.wood(0x4e321c)); };
  // Clothes rail along x or z: chrome tube on brackets, a shelf above, garments every `step`. First of each kind can be picked up
  F.rail = (axis, a0, a1, at, out, y, ids, { top = true } = {}) => {
    const L = a1 - a0, m = (a0 + a1) / 2, face = axis === 'x' ? (out > 0 ? 0 : Math.PI) : (out > 0 ? Math.PI / 2 : -Math.PI / 2);
    const P = (o, yy, off) => axis === 'x' ? [o, yy, at + out * off] : [at + out * off, yy, o];
    { const [x, yy, zz] = P(m, y + 0.135, 0.36); axis === 'x' ? b.cyl(0.017, 0.017, L, chrome, x, yy, zz, { seg: 8, rz: Math.PI / 2, cast: false }) : b.cyl(0.017, 0.017, L, chrome, x, yy, zz, { seg: 8, rx: Math.PI / 2, cast: false }); }
    for (let o = a0 + 0.2; o <= a1 - 0.1; o += Math.max(1.5, (L - 0.4) / Math.round(L / 2.4))) { const [x, yy, zz] = P(o, y + 0.17, 0.2); b.box(axis === 'x' ? 0.03 : 0.42, 0.06, axis === 'x' ? 0.42 : 0.03, chrome, x, yy, zz, V); }
    if (top) { const [x, yy, zz] = P(m, y + 0.24, 0.24); b.box(axis === 'x' ? L : 0.48, 0.04, axis === 'x' ? 0.48 : L, Mats.wood(0xa87848), x, yy, zz, V); }
    // garments hang edge-on in bunches, with the front one of every bunch turned to face the shopper
    const per = L / ids.length; ids.forEach((id, i) => { const c = a0 + (i + 0.5) * per, n = Math.min(5, Math.max(1, Math.floor((per - 0.62) / 0.13))); const [x, , zz] = P(c - per / 2 + 0.34, 0, 0.36); place(id, x, y, zz, face); for (let k = 0; k < n; k++) { const [sx, , sz] = P(c - per / 2 + 0.68 + k * 0.13, 0, 0.36); if (0.68 + k * 0.13 < per - 0.02) F.stock(id, sx, y, sz, face + Math.PI / 2 + Math.sin(i * 5 + k * 9) * 0.07); } });
  };
  // Round chrome rack in the middle of the floor
  F.roundRack = (cx, cz, r, y, ids, n = 18) => { b.mesh(new THREE.TorusGeometry(r, 0.016, 7, 30), chrome, cx, y + 0.135, cz, { rx: Math.PI / 2, cast: false }); b.cyl(0.022, 0.022, y + 0.13, chrome, cx, (y + 0.13) / 2, cz, { seg: 8 }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.box(r, 0.02, 0.02, chrome, cx + Math.cos(a) * r / 2, y + 0.13, cz + Math.sin(a) * r / 2, { ...V, ry: -a }); b.box(r * 0.8, 0.03, 0.05, chrome, cx + Math.cos(a) * r * 0.4, 0.02, cz + Math.sin(a) * r * 0.4, { ...V, ry: -a }); } const live = new Set(); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, id = ids[Math.floor(i / n * ids.length)], p = [id, cx + Math.cos(a) * r, y, cz + Math.sin(a) * r, -a + Math.PI / 2 + 1.2]; if (live.has(id)) F.stock(...p); else { live.add(id); place(...p); } } b.collider(cx, 0.8, cz, r * 1.7, 1.6, r * 1.7); F.shade(cx, cz, r * 3.6, r * 3.6); };
  // Shop dummy wearing a jacket, pants, boots and a hat
  F.mannequin = (x, y, z, ry, { jacket, pants, boots, hat }) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; goods.add(g); const skin = Mats.plain(0xd9cdb8, 0.55), sub = b.group; b.group = g;
    b.cyl(0.05, 0.065, 0.12, skin, 0, 1.56, 0, { seg: 12 }); const head = b.mesh(new THREE.SphereGeometry(0.1, 18, 14), skin, 0, 1.7, 0.01); head.scale.set(0.86, 1.18, 1); for (const s of [-1, 1]) { const h = b.mesh(new THREE.SphereGeometry(0.045, 10, 8), skin, s * 0.3, 0.86, 0.01); h.scale.set(0.7, 1.3, 0.9); }
    const wear = (id, yy, k, dz = 0) => { const m = makeItemModel(id); m.position.set(0, yy, dz); m.scale.set(...k); g.add(m); return m; };
    wear(boots, 0, [1.55, 1, 1.05]); wear(pants, 1.06, [1.0, 0.92, 1.25]); wear(jacket, 1.52, [1.0, 1.0, 1.55]); if (hat) wear(hat, 1.755, [1.02, 1, 1.02], 0.005); b.group = sub; return g;
  };
  // Woven rug with a lodge pattern
  F.rug = (x, z, w, d, ry = 0, c = ['#7a2a22', '#e2d2ac', '#24402f', '#c98a3a']) => { const m = canvasMat(256, 160, (q, W, H) => { q.fillStyle = c[0]; q.fillRect(0, 0, W, H); q.lineWidth = 6; q.strokeStyle = c[1]; q.strokeRect(9, 9, W - 18, H - 18); q.strokeStyle = c[3]; q.lineWidth = 3; q.strokeRect(17, 17, W - 34, H - 34); const dia = (cx, cy, r, f) => { q.fillStyle = f; q.beginPath(); for (let i = 0; i < 4; i++) { const s = r / 4; for (let k = 0; k < 4; k++) { const a = [[0, -1], [1, 0], [0, 1], [-1, 0]][i], e = [[1, 0], [0, 1], [-1, 0], [0, -1]][i]; q.lineTo(cx + a[0] * (r - k * s) + e[0] * k * s, cy + a[1] * (r - k * s) + e[1] * k * s); q.lineTo(cx + a[0] * (r - (k + 1) * s) + e[0] * k * s, cy + a[1] * (r - (k + 1) * s) + e[1] * k * s); } } q.fill(); }; for (const cx of [62, 128, 194]) { dia(cx, 80, 44, c[2]); dia(cx, 80, 30, c[1]); dia(cx, 80, 16, c[3]); } q.globalAlpha = 0.12; for (let i = 0; i < H; i += 2) { q.fillStyle = i % 4 ? '#000' : '#fff'; q.fillRect(0, i, W, 1); } }, { rough: 1 }); const r = b.box(w, 0.018, d, m, x, 0.009, z, { ...V, ry, tile: 0 }); return r; };
  // Framed picture or poster on a wall
  F.picture = (x, y, z, w, h, ry, draw, frame = 0x4a2e18) => { const px = 256, m = canvasMat(px, Math.round(px * h / w), draw); const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; b.group.add(g); const s = b.group; b.group = g; b.box(w + 0.09, h + 0.09, 0.035, Mats.wood(frame), 0, 0, 0, V); b.mesh(new THREE.PlaneGeometry(w, h), m, 0, 0, 0.02, { cast: false }); b.group = s; return g; };
  return F;
}
