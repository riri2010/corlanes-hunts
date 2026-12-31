// The big map (M). Zoomed out it only names the main places; everything else is a small dot that tells you its name when you point at it.
// Scroll to zoom in and more names come up, drag to move about. The buttons underneath switch each sort of marker on and off.
import { POIS } from '../world/layout.js';
import { OX } from '../world/dunes/layout.js';
import { LEGENDS } from '../systems/huntlog.js';
import { esc, clamp } from '../core/utils.js';

const MAIN = ['home', 'store', 'town'], NATURE = ['water', 'mountain', 'field'];
const DOT = { home: '#e8772e', store: '#2f9e57', town: '#ffffff' }, RANK = { home: 9, store: 8, town: 7, water: 6, mountain: 5 };
const SHORT = { 'Corlanes Sporting Goods': 'Corlanes' };
const LAYERS = [['mapPlaces', '#fff', 'Places'], ['mapMine', '#2a6ad8', 'My rides & dogs'], ['mapBucks', '#ffcd32', 'Big bucks'], ['mapFoot', '#c8242a', 'Bigfoot']];

export function openRegionMap(ui) {
  const g = ui.game, rg = g.regions, inB = !!(rg?.inB && rg.B), T = inB ? rg.B : g.terrain, ox = inB ? OX : 0, pois = inB ? rg.pois || [] : POIS, img = inB ? (ui._mapB ||= T.mapCanvas(800)) : T.mapCanvas(800), S = g.settings;
  const on = (k) => S[k] !== false, chips = () => LAYERS.filter(([k]) => !inB || k === 'mapPlaces' || k === 'mapMine').map(([k, c, n]) => `<button class="chip${on(k) ? ' on' : ''}" data-layer="${k}" aria-pressed="${on(k)}"><i style="background:${c}"></i>${n}</button>`).join('');
  ui.panel(`<div class="pbox map big"><div class="phead"><h2>${inB ? 'The Hollow Dunes' : 'Fireweed Flats region'}</h2><b class="here">${esc(ui.whereAmI())}</b></div><div class="pbody"><canvas id="mapc" aria-label="Map"></canvas><div class="mzoom"><button data-z="1" aria-label="Zoom in">+</button><button data-z="-1" aria-label="Zoom out">−</button><button data-z="0" aria-label="Find me" title="Find me">◎</button></div></div><div class="pfoot"><span class="chips">${chips()}</span><button data-close>Close (M)</button></div></div>`, (el) => {
    const c = el.querySelector('#mapc'), x = c.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), me = () => (g.player.vehicle ? g.player.vehicle.pos : g.player.pos);
    let W = 0, z = 1, zt = 1, mx = 0.5, my = 0.5, ptr = null, drag = null; const U = (v) => (v + T.half) / T.size; // the map runs 0..1 both ways; mx, my = the middle of the view
    const P = (v) => ({ x: (U(v.x - ox) - mx) * z * W + W / 2, y: (U(v.z) - my) * z * W + W / 2 }), hold = () => { const h = 0.5 / z; mx = clamp(mx, h, 1 - h); my = clamp(my, h, 1 - h); };
    const zoomAt = (k, px, py) => { const was = z; z = clamp(z * k, 1, 7); mx += (px - W / 2) / W * (1 / was - 1 / z); my += (py - W / 2) / W * (1 / was - 1 / z); hold(); }, spot = (e) => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * W }; };
    c.addEventListener('wheel', (e) => { e.preventDefault(); const p = spot(e); zt = 0; zoomAt(Math.exp(-clamp(e.deltaY, -120, 120) * 0.0022), p.x, p.y); }, { passive: false });
    c.addEventListener('pointerdown', (e) => { drag = spot(e); c.setPointerCapture(e.pointerId); }); c.addEventListener('pointerup', () => (drag = null)); c.addEventListener('pointercancel', () => (drag = null)); c.addEventListener('pointerleave', () => (ptr = null));
    c.addEventListener('pointermove', (e) => { const p = spot(e); if (drag) { mx -= (p.x - drag.x) / W / z; my -= (p.y - drag.y) / W / z; hold(); drag = p; zt = 0; } ptr = p; });
    el.querySelectorAll('[data-z]').forEach((b) => (b.onclick = () => { const d = +b.dataset.z; g.audio?.click(); if (d) zt = clamp((zt || z) * (d > 0 ? 1.7 : 1 / 1.7), 1, 7); else { const p = me(); mx = U(p.x - ox); my = U(p.z); z = Math.max(z, 3); zt = 0; hold(); } }));
    const foot = el.querySelector('.chips'); foot.onclick = (e) => { const b = e.target.closest('[data-layer]'); if (!b) return; S[b.dataset.layer] = !on(b.dataset.layer); g.saveSettings?.(); g.audio?.click(); foot.innerHTML = chips(); };

    // names never lie on top of each other: each one tries under, over, right and left of its spot, and is left out if none is free
    let taken = []; const free = (b) => b[0] > 2 && b[1] > 2 && b[2] < W - 2 && b[3] < W - 2 && !taken.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    const write = (t, q, { size = 14, color = '#fff', edge = 'rgba(16,22,16,.82)', off = 7, middle = false, italic = false, far = false } = {}) => {
      x.font = `${italic ? 'italic 600' : 700} ${size}px Barlow, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = x.measureText(t).width / 2, h = size * 0.62, spots = middle ? [[0, 0]] : [[0, off + h], [0, -off - h], [off + w + 2, 0], [-off - w - 2, 0], ...(far ? [[0, -26], [-w - 14, -16], [w + 14, -18], [-w - 14, 18], [w + 14, 20], [0, 30], [0, 40], [w + 20, 34], [-w - 20, 34], [0, -42]] : [])];
      const s = spots.find(([a, b]) => free([q.x + a - w - 3, q.y + b - h, q.x + a + w + 3, q.y + b + h])); if (!s) return false;
      taken.push([q.x + s[0] - w - 3, q.y + s[1] - h, q.x + s[0] + w + 3, q.y + s[1] + h]); x.lineJoin = 'round'; x.lineWidth = 3.5; x.strokeStyle = edge; x.strokeText(t, q.x + s[0], q.y + s[1]); x.fillStyle = color; x.fillText(t, q.x + s[0], q.y + s[1]); return true; };
    const dot = (q, r, fill, ring = 'rgba(16,22,16,.85)', lw = 1.5) => { x.fillStyle = fill; x.strokeStyle = ring; x.lineWidth = lw; x.beginPath(); x.arc(q.x, q.y, r, 0, 7); x.fill(); x.stroke(); }, near = (q, r) => ptr && !drag && Math.hypot(q.x - ptr.x, q.y - ptr.y) < r, seen = (q) => q.x > -8 && q.y > -8 && q.x < W + 8 && q.y < W + 8;
    const draw = () => {
      if (!c.isConnected) return; const css = Math.round(c.clientWidth) || 600; if (css !== W) { W = css; c.width = c.height = W * dpr; } if (zt && Math.abs(zt - z) > 0.01) zoomAt(1 + clamp((zt - z) / z * 0.2, -0.2, 0.2), W / 2, W / 2);
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.imageSmoothingQuality = 'high'; const n = img.width; x.drawImage(img, (mx - 0.5 / z) * n, (my - 0.5 / z) * n, n / z, n / z, 0, 0, W, W); x.fillStyle = 'rgba(24,34,24,.16)'; x.fillRect(0, 0, W, W); // a little calmer, so names stand out
      if (z > 1.6) for (const R of T.roads || []) { const t = R.def.type; x.strokeStyle = t === 'paved' ? '#2b2b2b' : t === 'trail' ? '#7a5a3a' : '#c39a66'; x.lineWidth = (t === 'paved' ? 2.4 : 1.5) * Math.sqrt(z); x.setLineDash(t === 'trail' ? [6, 5] : []); x.lineJoin = 'round'; x.beginPath(); R.samples.forEach((s, i) => { const q = P({ x: s.x + ox, z: s.z }); i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y); }); x.stroke(); } x.setLineDash([]);
      const you = P(me()), tips = []; taken = [[you.x - 15, you.y - 17, you.x + 15, you.y + 17]]; const now = performance.now();
      if (on('mapBucks') && !inB && g.huntlog) for (const B of LEGENDS) if (g.huntlog.open(B)) { const q = P(g.huntlog.where(B)); taken.push([q.x - 8, q.y - 8, q.x + 8, q.y + 8]); } // names keep clear of the stars
      if (on('mapPlaces')) {
        const L = pois.map((p) => ({ p, q: P(p), r: RANK[p.kind] || 1 })).filter((e) => seen(e.q)).sort((a, b) => b.r - a.r);
        for (const { p, q } of L) if (!NATURE.includes(p.kind)) { const m = MAIN.includes(p.kind), h = near(q, 11); dot(q, (m ? 5 : 3) + (h ? 2 : 0), DOT[p.kind] || '#e9e4d2', m ? 'rgba(16,22,16,.9)' : 'rgba(16,22,16,.65)', m ? 2 : 1.2); taken.push([q.x - 4, q.y - 4, q.x + 4, q.y + 4]); if (h) tips.push([p.name, q]); }
        for (const { p, q, r } of L) if (r > 4 || z > 1.9 || inB) { const wet = p.kind === 'water', wild = NATURE.includes(p.kind); if (wild) write(p.name, q, { size: 13, color: wet ? '#cfeaff' : '#f0ecd8', middle: true, italic: true }); else write(z < 1.9 ? SHORT[p.name] || p.name : p.name, q, { size: MAIN.includes(p.kind) ? 15 : 13, off: 6, far: MAIN.includes(p.kind) }); }
      }
      if (on('mapBucks') && !inB && g.huntlog) for (const B of LEGENDS) if (g.huntlog.open(B)) { const w = g.huntlog.where(B), q = P(w), h = near(q, 13), big = z > 1.9 || h; if (big) { x.fillStyle = 'rgba(255,205,50,.16)'; x.strokeStyle = 'rgba(255,205,50,.75)'; x.lineWidth = 1.5; x.beginPath(); x.arc(q.x, q.y, 130 / T.size * z * W, 0, 7); x.fill(); x.stroke(); } star(x, q, h ? 9 : 7); if (z > 1.9) write(B.name, q, { size: 13, color: '#ffe08a', off: 9 }); if (h && z <= 1.9) tips.push([`${B.name}, a legendary one`, q]); }
      for (const a of g.animals?.list || []) if (a.spotted > now && !a.harvested) dot(P(a.pos), 4.5, a.dead ? '#fff' : a.legend ? '#ffd23a' : '#ff8a2a');
      if (on('mapFoot') && !inB) { const G = heaps((g.stats?.bigfoot?.spots || []).map((s) => ({ q: P(s), s })), 20); for (const h of G) { const saw = h.some((e) => e.s.kind === 'seen'), q = h[0].q; if (!seen(q)) continue; dot(q, saw ? 7 : 4, saw ? '#c8242a' : '#7a4a3a', '#fff'); if (saw) letter('?', q); if (near(q, 12)) tips.push([saw ? `Bigfoot was seen here${h.length > 1 ? ` (${h.length} signs)` : ''}` : 'Bigfoot tracks', q]); } }
      if (on('mapMine')) {
        if (z > 1.9) { for (const s of g.stands || []) { const q = P(s); x.fillStyle = '#6b4a2a'; x.fillRect(q.x - 3, q.y - 3, 6, 6); if (near(q, 9)) tips.push(['Hunting stand', q]); } for (const s of g.camp?.cams || []) { const q = P(s.pos); x.fillStyle = '#9a2ad8'; x.fillRect(q.x - 3, q.y - 3, 6, 6); if (near(q, 9)) tips.push(['Trail camera', q]); } }
        const V = heaps((g.vehicles?.owned() || []).filter((v) => v !== g.player.vehicle).map((v) => ({ q: P(v.pos), v })), 24); // everything parked together is one marker with a number
        for (const h of V) { const q = h[0].q, horse = h.every((e) => e.v.isHorse); if (!seen(q)) continue; dot(q, h.length > 1 ? 9 : 7, horse ? '#8a5a2b' : '#2a6ad8', '#fff'); letter(h.length > 1 ? String(h.length) : horse ? 'H' : 'V', q); if (near(q, 13)) tips.push([h.length > 1 ? `${h.length} of your rides` : h[0].v.def?.name || (horse ? 'Your horse' : 'Your ride'), q]); }
        for (const d of g.dogs?.list || []) if (d.model.visible) { const q = P(d.pos); dot(q, 4, '#ff6a00', '#fff'); if (near(q, 9)) tips.push([d.name || 'Your dog', q]); }
      }
      if (!inB) { const s = g.story?.mark(x, P, 1.15); if (s && near(s[1], 14)) tips.push(s); }
      ui.drawPeers(x, P, 1.05);
      const k = (now % 1400) / 1400, yaw = g.player.vehicle ? g.player.vehicle.yaw + Math.PI : g.player.yaw; x.strokeStyle = `rgba(232,119,46,${1 - k})`; x.lineWidth = 3; x.beginPath(); x.arc(you.x, you.y, 12 + k * 22, 0, 7); x.stroke(); x.save(); x.translate(you.x, you.y); x.rotate(-yaw); x.fillStyle = '#e8772e'; x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -14); x.lineTo(9, 10); x.lineTo(0, 5); x.lineTo(-9, 10); x.closePath(); x.fill(); x.stroke(); x.restore();
      if (tips.length) { const [t, q] = tips[tips.length - 1]; x.font = '700 14px Barlow, sans-serif'; const w = x.measureText(t).width + 18, a = clamp(q.x - w / 2, 4, W - w - 4), b = q.y > 46 ? q.y - 40 : q.y + 16; x.fillStyle = '#16201a'; x.beginPath(); x.roundRect(a, b, w, 25, 5); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(t, a + 9, b + 13.5); }
      c.style.cursor = tips.length ? 'pointer' : drag ? 'grabbing' : z > 1 ? 'grab' : 'default'; x.textBaseline = 'alphabetic'; requestAnimationFrame(draw);
    };
    const letter = (t, q) => { x.font = '800 10.5px Barlow, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(t, q.x, q.y + 0.5); };
    draw();
  });
}
function star(x, q, r) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, k = i % 2 ? r * 0.45 : r; x[i ? 'lineTo' : 'moveTo'](q.x + Math.cos(a) * k, q.y + Math.sin(a) * k); } x.closePath(); x.fillStyle = '#ffcd32'; x.strokeStyle = 'rgba(60,40,0,.9)'; x.lineWidth = 1.5; x.stroke(); x.fill(); }
// puts things closer than r dots into one heap
export function heaps(list, r) { const out = []; for (const e of list) { const h = out.find((o) => Math.hypot(o[0].q.x - e.q.x, o[0].q.y - e.q.y) < r); if (h) h.push(e); else out.push([e]); } return out; }
