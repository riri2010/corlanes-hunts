// Procedural canvas textures (no external image assets)
import * as THREE from 'three';
import { mulberry32 } from './utils.js';

const cache = new Map();
// Low-spec machines (little RAM / integrated graphics): big textures are drawn at half size
// (a 1024x256 sign becomes 512x128 = a quarter of the memory), and anisotropic
// filtering is turned down. Set once at boot by main.js before anything is built.
export const texQ = { scale: 1, aniso: 8 };
export function setTexQuality(lowSpec) { texQ.scale = lowSpec ? 0.5 : 1; texQ.aniso = lowSpec ? 2 : 8; }
function make(key, w, h, draw, { repeat = true, srgb = true } = {}) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'), small = texQ.scale < 1 && w * h >= 256 * 256; c.width = small ? Math.max(64, Math.round(w * texQ.scale)) : w; c.height = small ? Math.max(32, Math.round(h * texQ.scale)) : h;
  const g = c.getContext('2d'); if (small) g.scale(c.width / w, c.height / h); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = texQ.aniso;
  cache.set(key, t);
  return t;
}
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
function speckle(g, w, h, n, colors, size = 1, seed = 1) {
  const r = mulberry32(seed);
  for (let i = 0; i < n; i++) { g.fillStyle = colors[Math.floor(r() * colors.length)]; const s = size * (0.5 + r()); g.fillRect(r() * w, r() * h, s, s); }
}
function shade(hexc, f) {
  const r = Math.min(255, ((hexc >> 16) & 255) * f) | 0, gg = Math.min(255, ((hexc >> 8) & 255) * f) | 0, b = Math.min(255, (hexc & 255) * f) | 0;
  return `rgb(${r},${gg},${b})`;
}

// Drawn textures from assets/textures (made by tools/foliage). boot() waits for worldTexReady() so nothing pops in
const files = new Map(), waits = [], loader = new THREE.TextureLoader();
export function worldTex(name) {
  if (files.has(name)) return files.get(name); let done; waits.push(new Promise((r) => (done = r)));
  const t = loader.load('assets/textures/' + name + '.webp', done, undefined, () => { console.warn('texture missing', name); done(); });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = texQ.aniso; if (name !== 'turf' && name !== 'dirt' && !name.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace; files.set(name, t); return t;
}
export const worldTexReady = () => Promise.all(waits);

export const Tex = {
  detail() { // terrain multiply detail
    return make('detail', 256, 256, (g, w, h) => {
      g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h);
      speckle(g, w, h, 9000, ['#ffffff', '#c4c4c4', '#b0b0b0', '#e8e8e8', '#9a9a9a'], 2, 3);
      g.globalAlpha = 0.25; speckle(g, w, h, 300, ['#888', '#fff'], 7, 5); g.globalAlpha = 1;
    }, { srgb: false });
  },
  // vertical board-and-batten barn siding, weathered paint
  tiles(c1 = 0xd9d4c7, c2 = 0xc9c3b4) {
    return make('tiles' + c1, 128, 128, (g, w, h) => {
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = hex((x + y) % 2 ? c1 : c2); g.fillRect(x * 32, y * 32, 32, 32); }
      g.strokeStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); }
      speckle(g, w, h, 400, ['rgba(0,0,0,0.06)', 'rgba(255,255,255,0.1)'], 2, 17);
    });
  },
  camo(base = 0x6b6a4a) {
    return make('camo' + base, 256, 256, (g, w, h) => {
      g.fillStyle = hex(base); g.fillRect(0, 0, w, h);
      const r = mulberry32(base); const cols = ['#3e3a2a', '#8a7f5a', '#2d3324', '#a59a72', '#4e4a36'];
      for (let i = 0; i < 70; i++) {
        g.fillStyle = cols[i % cols.length]; g.beginPath();
        const x = r() * w, y = r() * h; g.ellipse(x, y, 8 + r() * 26, 4 + r() * 10, r() * 3, 0, Math.PI * 2); g.fill();
      }
      g.strokeStyle = '#2a2418'; g.lineWidth = 2; for (let i = 0; i < 40; i++) { g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + r() * 30 - 15, y + 20 + r() * 30); g.stroke(); }
    });
  },
  plaid(c1 = 0xa3241f, c2 = 0x1d1d1d) {
    return make('plaid' + c1 + '_' + c2, 64, 64, (g, w, h) => {
      g.fillStyle = hex(c1); g.fillRect(0, 0, w, h);
      g.fillStyle = hex(c2); g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32);
      g.globalAlpha = 0.5; g.fillRect(32, 0, 32, 32); g.fillRect(0, 32, 32, 32); g.globalAlpha = 1;
    });
  },
  fur(color = 0xd9a650, seed = 1, soft = false) {
    return make('fur' + color + '_' + seed + (soft ? 's' : ''), soft ? 256 : 128, soft ? 256 : 128, (g, w, h) => {
      g.fillStyle = hex(color); g.fillRect(0, 0, w, h);
      const r = mulberry32(seed);
      const hi = soft ? 1.05 : 1.18, lo = soft ? 0.93 : 0.8, n = soft ? 9000 : 2600;
      if (soft) g.globalAlpha = 0.55;
      for (let i = 0; i < n; i++) { g.strokeStyle = r() > 0.5 ? shade(color, hi) : shade(color, lo); g.lineWidth = 1; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + r() * 1.4 - 0.7, y + 4 + r() * 6); g.stroke(); }
      g.globalAlpha = 1;
    });
  },
  bark(color = 0x5a4632) {
    return make('bark' + color, 64, 128, (g, w, h) => {
      g.fillStyle = hex(color); g.fillRect(0, 0, w, h);
      const r = mulberry32(color); for (let i = 0; i < 80; i++) { g.fillStyle = r() > 0.5 ? shade(color, 0.6) : shade(color, 1.3); g.fillRect(r() * w, r() * h, 2 + r() * 3, 10 + r() * 30); }
    });
  },
  water() {
    return make('waterN', 256, 256, (g, w, h) => {
      g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, w, h);
      const r = mulberry32(31);
      for (let i = 0; i < 400; i++) { const x = r() * w, y = r() * h, s = 4 + r() * 14; const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, `rgba(${100 + r() * 60},${100 + r() * 60},255,0.5)`); gr.addColorStop(1, 'rgba(128,128,255,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); }
    }, { srgb: false });
  },
  track(kind) { // animal track decal with alpha
    return make('track_' + kind, 64, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(40,30,22,0.85)';
      if (kind === 'hoof') { g.beginPath(); g.ellipse(24, 30, 7, 16, -0.08, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(40, 30, 7, 16, 0.08, 0, Math.PI * 2); g.fill(); }
      else if (kind === 'paw') { g.beginPath(); g.ellipse(32, 40, 11, 9, 0, 0, Math.PI * 2); g.fill(); for (const [x, y] of [[18, 22], [28, 15], [38, 15], [48, 22]]) { g.beginPath(); g.ellipse(x, y, 5, 6, 0, 0, Math.PI * 2); g.fill(); } }
      else if (kind === 'bear') { g.beginPath(); g.ellipse(32, 38, 16, 14, 0, 0, Math.PI * 2); g.fill(); for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(14 + i * 9, 16 + Math.abs(i - 2) * 3, 4, 5, 0, 0, Math.PI * 2); g.fill(); } }
      else { g.lineWidth = 4; g.strokeStyle = 'rgba(40,30,22,0.85)'; g.beginPath(); g.moveTo(32, 50); g.lineTo(32, 26); g.moveTo(32, 30); g.lineTo(18, 12); g.moveTo(32, 30); g.lineTo(46, 12); g.moveTo(32, 30); g.lineTo(32, 8); g.stroke(); }
    }, { repeat: false });
  },
  blood() {
    return make('blood', 64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.fillStyle = 'rgba(90,12,10,0.8)'; const r = mulberry32(41); for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(20 + r() * 24, 20 + r() * 24, 2 + r() * 5, 0, Math.PI * 2); g.fill(); } }, { repeat: false });
  },
  // Text / sign textures (not cached by default unless key given)
  sign(text, { w = 1024, h = 256, bg = '#1f3b2c', fg = '#f4efe1', font = 'Barlow Condensed', weight = 800, border = '#c9a24a', sub = null, subColor = null, size = null, align = 'center' } = {}) {
    const key = 'sign:' + text + bg + fg + w + h + (sub || '');
    return make(key, w, h, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      if (border) { g.strokeStyle = border; g.lineWidth = Math.max(4, h * 0.04); g.strokeRect(g.lineWidth, g.lineWidth, w - g.lineWidth * 2, h - g.lineWidth * 2); }
      g.fillStyle = fg; g.textAlign = align; g.textBaseline = 'middle';
      const fs = size || h * (sub ? 0.48 : 0.62);
      g.font = `${weight} ${fs}px "${font}", "Arial Narrow", Arial, sans-serif`;
      let tw = g.measureText(text).width; const maxW = w * 0.92;
      if (tw > maxW) { g.font = `${weight} ${fs * maxW / tw}px "${font}", "Arial Narrow", Arial, sans-serif`; }
      const x = align === 'center' ? w / 2 : w * 0.05;
      g.fillText(text, x, sub ? h * 0.4 : h * 0.53);
      if (sub) { g.fillStyle = subColor || fg; g.font = `600 ${h * 0.2}px "${font}", Arial, sans-serif`; g.fillText(sub, x, h * 0.78); }
    }, { repeat: false });
  },
  label(lines, { w = 256, h = 160, bg = '#e9e2cf', fg = '#222', accent = '#b8411d' } = {}) {
    const key = 'label:' + lines.join('|') + bg + fg + accent;
    return make(key, w, h, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.fillStyle = accent; g.fillRect(0, 0, w, h * 0.22);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `800 ${h * 0.15}px "Barlow Condensed", Arial, sans-serif`; g.fillText(lines[0], w / 2, h * 0.11, w * 0.94);
      g.fillStyle = fg;
      for (let i = 1; i < lines.length; i++) { g.font = `${i === 1 ? 700 : 500} ${h * (i === 1 ? 0.2 : 0.14)}px "Barlow Condensed", Arial, sans-serif`; g.fillText(lines[i], w / 2, h * (0.38 + (i - 1) * 0.22), w * 0.92); }
    }, { repeat: false });
  },
  poster(title, body, { bg = '#2c3e2f', fg = '#f1e9d2', accent = '#e8772e' } = {}) {
    return make('poster:' + title + body, 256, 360, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = accent; g.fillRect(0, h - 40, w, 40);
      g.fillStyle = fg; g.textAlign = 'center'; g.font = '800 38px "Barlow Condensed", Arial'; g.fillText(title, w / 2, 70, w - 20);
      g.font = '500 20px "Barlow", Arial'; body.split('\n').forEach((l, i) => g.fillText(l, w / 2, 130 + i * 28, w - 24));
      // mountain glyph
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(20, h - 40); g.lineTo(90, h - 150); g.lineTo(140, h - 90); g.lineTo(180, h - 130); g.lineTo(240, h - 40); g.fill();
    }, { repeat: false });
  },
  cork() {
    return make('cork', 256, 192, (g, w, h) => {
      g.fillStyle = '#b48a5a'; g.fillRect(0, 0, w, h); speckle(g, w, h, 3000, ['#8e6a42', '#c99f6b', '#7a5a38'], 2, 43);
      const notes = [['#fff7b0', 'MOOSE HUNTERS:', 'Swamp east of', 'oil road. -G'], ['#cfe8ff', 'COYOTE CONTRACT', 'Henderson Ranch', '$150/pelt'], ['#ffd0c4', 'LOST: red heeler', 'answers to Duke'], ['#e2ffd0', 'Firewood for sale', 'call Wes'], ['#fff', 'BEAR AWARE', 'Grizzly seen near', 'old logging camp']];
      notes.forEach((n, i) => { const x = 10 + (i % 3) * 82, y = 10 + Math.floor(i / 3) * 92; g.save(); g.translate(x + 38, y + 40); g.rotate((i % 2 ? 1 : -1) * 0.06); g.fillStyle = n[0]; g.fillRect(-36, -38, 74, 80); g.fillStyle = '#c00'; g.beginPath(); g.arc(0, -32, 3, 0, 7); g.fill(); g.fillStyle = '#222'; g.font = '700 10px Arial'; g.textAlign = 'center'; n.slice(1).forEach((t, k) => g.fillText(t, 0, -14 + k * 14, 70)); g.restore(); });
    }, { repeat: false });
  },
  starsky() { return null; },
};

export function clearTexCache() { cache.clear(); }
