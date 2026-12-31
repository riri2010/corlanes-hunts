// Belt buckles: what each one looks like. Every buckle is one drawing on a canvas, used for the one on your belt, the one on the
// shelf and the little picture in the My Look screen. ITEMS gets an entry for each, so they're bought, worn, sold and saved like clothes.
import * as THREE from 'three';

const GOLD = ['#fff0b0', '#e0ab3a', '#8a5a14'], SILVER = ['#ffffff', '#b8c0c8', '#5e666e'], BRASS = ['#f6e2a4', '#c0964a', '#6e4c1c'], BRONZE = ['#ffd2a4', '#b8703a', '#5e3014'], BLACK = ['#5a5a5e', '#26262a', '#0a0a0c'];
// plate: the metal behind, rim: the edge, art: the drawing's metal, enamel: a coloured middle, k: how big, e: 2 oval .. 6 square
export const BUCKLES = {
  buckle_brass: { name: 'Plain Brass Buckle', price: 19, plate: BRASS, rim: BRASS, e: 5, k: 0.85, desc: 'Holds your pants up. That is all it does.' },
  buckle_horseshoe: { name: 'Lucky Horseshoe Buckle', price: 49, plate: SILVER, rim: SILVER, art: BRASS, draw: 'horseshoe', enamel: '#5a2418', desc: 'Horseshoe pointing up, so the luck stays in.' },
  buckle_corlanes: { name: 'Corlanes Antler Buckle', price: 59, plate: BRASS, rim: BRASS, art: GOLD, draw: 'antlers', enamel: '#1e4a30', text: 'CORLANES', desc: "Greg's favourite. He'll notice if you wear it in." },
  buckle_maple: { name: 'Maple Leaf Buckle', price: 59, plate: SILVER, rim: SILVER, art: ['#ff6a5a', '#c81e1e', '#7a0c0c'], draw: 'maple', desc: 'Red enamel leaf on a silver plate.' },
  buckle_fish: { name: 'Big Fish Buckle', price: 59, plate: SILVER, rim: BRASS, art: SILVER, draw: 'fish', enamel: '#1c4a6a', desc: 'It was THIS big. Honest.' },
  buckle_star: { name: 'Sheriff Star Buckle', price: 69, plate: BLACK, rim: BRASS, art: GOLD, draw: 'star', desc: 'A gold star on black. New sheriff in town.' },
  buckle_truck: { name: 'Pickup Truck Buckle', price: 79, plate: SILVER, rim: SILVER, art: ['#ffb27a', '#d8541a', '#7a2a08'], draw: 'truck', enamel: '#2a2e34', e: 5, desc: 'For people who love their truck more than most things.' },
  buckle_flames: { name: 'Hot Rod Flames Buckle', price: 79, plate: BLACK, rim: SILVER, art: ['#fff08a', '#ff8a1a', '#d82a0a'], draw: 'flames', e: 5, desc: 'Adds five horsepower. Probably.' },
  buckle_longhorn: { name: 'Longhorn Buckle', price: 89, plate: SILVER, rim: BRASS, art: BRASS, draw: 'longhorn', enamel: '#3a2214', desc: 'Big horns on a big buckle.' },
  buckle_bigfoot: { name: 'Bigfoot Buckle', price: 99, plate: BRASS, rim: BRASS, art: ['#6a5040', '#38281e', '#140c08'], draw: 'bigfoot', enamel: '#d89a4a', desc: 'He is real and now he is on your belt.' },
  buckle_skull: { name: 'Buck Skull Buckle', price: 99, plate: BLACK, rim: SILVER, art: ['#ffffff', '#e4dcc4', '#8a8068'], draw: 'skull', desc: 'A buck skull on black steel. Looks mean.' },
  buckle_boss: { name: 'THE BOSS Buckle', price: 499, plate: GOLD, rim: GOLD, art: GOLD, enamel: '#16130f', text: 'BOSS', e: 4, k: 1.3, desc: 'Solid gold colour, and you can read it from across the road. Only one person gets to wear this.' },
  // won, never sold
  buckle_night: { name: 'Night Watch Buckle', price: 0, win: 'Finish chapter 1 of the story (talk to Greg)', plate: BLACK, rim: BLACK, art: ['#fff0a0', '#ffb01e', '#a84a00'], draw: 'eyes', enamel: '#07090c', text: 'NIGHT WATCH', e: 3, k: 1.25, desc: 'Two eyes in the dark. You saw them, and you are still here.' },
  buckle_mine: { name: 'Two Faces Buckle', price: 0, win: 'Finish chapter 2 of the story', plate: BLACK, rim: BRONZE, art: ['#ffd6a8', '#c67a3c', '#5a2a10'], draw: 'twofaces', enamel: '#0d0b0c', text: 'TWO FACES', e: 3.4, k: 1.3, desc: 'One of them was Danny. Wasn\'t he?' },
  buckle_run: { name: 'Midnight Run Buckle', price: 0, win: 'Finish chapter 3 of the story', plate: BLACK, rim: SILVER, art: ['#eaf6ff', '#8ab8e0', '#2a4a78'], draw: 'nightroad', enamel: '#060a14', text: 'MIDNIGHT RUN', e: 3.2, k: 1.3, desc: 'Edmonton to Corlanes before sunrise, with something knocking in the back.' },
  buckle_spared: { name: 'Spared Buckle', price: 0, win: 'Finish chapter 7 of the story', plate: BRONZE, rim: BRASS, art: ['#ffe9c0', '#c88a48', '#5e3a18'], draw: 'spared', enamel: '#16301f', text: 'SPARED', e: 2.6, k: 1.3, desc: 'You looked him in the eye until he let you go.' },
  buckle_rodeo_bronze: { name: 'Bronze Rodeo Buckle', price: 0, win: 'Ride a bull for 8 seconds at the Rowdy Rodeo', plate: BRONZE, rim: BRONZE, art: BRONZE, draw: 'longhorn', enamel: '#3a1c10', text: '8 SECONDS', k: 1.1, desc: 'You stayed on a bull for eight seconds.' },
  buckle_rodeo_silver: { name: 'Silver Rodeo Buckle', price: 0, win: 'Win a silver buckle at the Rowdy Rodeo', plate: SILVER, rim: SILVER, art: SILVER, draw: 'longhorn', enamel: '#1e2e44', text: '8 SECONDS', k: 1.15, desc: 'The judges liked that ride.' },
  buckle_rodeo_gold: { name: 'Gold Rodeo Buckle', price: 0, win: 'Win a gold buckle at the Rowdy Rodeo', plate: GOLD, rim: GOLD, art: GOLD, draw: 'longhorn', enamel: '#4a1018', text: '8 SECONDS', k: 1.25, desc: 'As good as it gets on the back of a bull.' },
  buckle_champion: { name: "Rodeo Champion's Buckle", price: 0, win: 'Ride all four bulls at the Rowdy Rodeo', plate: GOLD, rim: SILVER, art: GOLD, draw: 'star', enamel: '#1a3a8a', text: 'CHAMPION', k: 1.6, desc: 'All four bulls. The size of a dinner plate, as it should be.' },
};

// ---------------------------------------------------------------- the drawings, about 200 wide around the middle. S = stroke with this width, no S = fill
const poly = (x, p) => { x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); };
const both = (x, f) => { f(1); f(-1); };
const ART = {
  horseshoe: (x, S) => { x.beginPath(); x.moveTo(-34, -52); x.bezierCurveTo(-66, 10, -46, 56, 0, 56); x.bezierCurveTo(46, 56, 66, 10, 34, -52); S(24); },
  star: (x, S, F) => { const p = []; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 25 : 60; p.push([Math.cos(a) * r, Math.sin(a) * r]); } poly(x, p); F(); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - Math.PI / 2; x.beginPath(); x.arc(Math.cos(a) * 62, Math.sin(a) * 62, 7, 0, 7); F(); } },
  antlers: (x, S, F) => { both(x, (s) => { x.beginPath(); x.moveTo(s * 8, 34); x.bezierCurveTo(s * 26, 8, s * 78, 20, s * 74, -46); x.moveTo(s * 32, 14); x.lineTo(s * 26, -36); x.moveTo(s * 54, 4); x.lineTo(s * 50, -50); x.moveTo(s * 70, -14); x.lineTo(s * 92, -40); S(9); }); x.beginPath(); x.ellipse(0, 36, 15, 11, 0, 0, 7); F(); },
  longhorn: (x, S, F) => { both(x, (s) => { x.beginPath(); x.moveTo(s * 18, -18); x.bezierCurveTo(s * 60, -10, s * 96, -14, s * 98, -56); S(13); x.beginPath(); x.ellipse(s * 38, 0, 17, 7, s * 0.5, 0, 7); F(); }); poly(x, [[-24, -26], [24, -26], [25, 0], [14, 34], [17, 50], [8, 60], [-8, 60], [-17, 50], [-14, 34], [-25, 0]]); F(); x.fillStyle = 'rgba(20,10,4,.8)'; both(x, (s) => { x.beginPath(); x.ellipse(s * 13, 0, 4, 6, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(s * 7, 49, 3.4, 2.6, 0, 0, 7); x.fill(); }); },
  maple: (x, S, F) => { const h = [[0, -66], [12, -44], [26, -51], [21, -20], [38, -38], [43, -27], [62, -31], [56, -12], [66, -5], [36, 19], [40, 32], [5, 27], [6, 62]]; poly(x, [...h, ...h.slice(1).reverse().map(([a, b]) => [-a, b])]); F(); },
  fish: (x, S, F) => { x.beginPath(); x.moveTo(-88, 4); x.bezierCurveTo(-54, -46, 22, -46, 58, -4); x.lineTo(92, -36); x.quadraticCurveTo(80, 0, 94, 36); x.lineTo(58, 10); x.bezierCurveTo(22, 44, -54, 44, -88, 4); F(); poly(x, [[-20, -32], [6, -58], [30, -24]]); F(); x.fillStyle = 'rgba(10,20,30,.85)'; x.beginPath(); x.arc(-62, -6, 5.5, 0, 7); x.fill(); x.strokeStyle = 'rgba(10,20,30,.5)'; x.lineWidth = 3; x.beginPath(); x.arc(-62, 2, 26, -0.9, 0.9); x.stroke(); for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(-26 + i * 18, 0, 14, -0.9, 0.9); x.stroke(); } },
  truck: (x, S, F) => { x.beginPath(); x.moveTo(-88, 24); x.lineTo(-88, -4); x.lineTo(-22, -4); x.lineTo(-16, -38); x.lineTo(28, -38); x.lineTo(46, -6); x.lineTo(84, 0); x.lineTo(90, 24); x.closePath(); F(); x.fillStyle = 'rgba(190,225,245,.9)'; poly(x, [[-8, -31], [8, -31], [8, -6], [-13, -6]]); x.fill(); poly(x, [[14, -31], [24, -31], [37, -6], [14, -6]]); x.fill(); for (const w of [-52, 56]) { x.fillStyle = '#0c0c0e'; x.beginPath(); x.arc(w, 28, 21, 0, 7); x.fill(); x.fillStyle = '#d4dae0'; x.beginPath(); x.arc(w, 28, 10, 0, 7); x.fill(); } },
  flames: (x, S, F) => { for (const [q, h] of [[0, 1], [1, 0.62]]) { x.beginPath(); x.moveTo(-104, 62); for (let i = 0; i < 6; i++) { const a = -104 + i * 35, t = [64, 100, 78, 116, 84, 60][i] * h; x.bezierCurveTo(a - 6, 62 - t * 0.5, a + 22, 62 - t * 0.6, a + 12, 62 - t); x.bezierCurveTo(a + 34, 62 - t * 0.7, a + 28, 62 - t * 0.25, a + 35, 62 - t * 0.18); } x.lineTo(106, 62); x.closePath(); if (q) { x.fillStyle = 'rgba(255,240,130,.85)'; x.fill(); } else F(); } },
  bigfoot: (x, S, F) => { x.beginPath(); x.ellipse(4, -48, 13, 16, 0.2, 0, 7); F(); x.beginPath(); x.moveTo(-6, -34); x.bezierCurveTo(-34, -28, -26, 10, -16, 20); x.lineTo(18, 20); x.bezierCurveTo(30, 0, 32, -30, 12, -36); x.closePath(); F(); x.beginPath(); x.moveTo(-14, -22); x.lineTo(-40, 0); x.lineTo(-54, 20); x.moveTo(18, -22); x.lineTo(36, 2); x.lineTo(56, -4); x.moveTo(-6, 14); x.lineTo(-22, 36); x.lineTo(-48, 58); x.moveTo(8, 14); x.lineTo(22, 38); x.lineTo(20, 60); x.lineTo(34, 60); S(15); },
  eyes: (x, S, F) => { both(x, (s) => { x.beginPath(); x.moveTo(s * 12, 12); x.quadraticCurveTo(s * 40, -46, s * 84, -34); x.quadraticCurveTo(s * 72, 34, s * 12, 12); F(); x.fillStyle = '#080200'; x.beginPath(); x.ellipse(s * 46, -10, 5, 21, 0, 0, 7); x.fill(); }); },
  nightroad: (x, S, F) => { // a road running to the moon, and headlights coming up behind
    x.beginPath(); x.arc(0, -34, 25, 0, 7); F(); x.fillStyle = 'rgba(10,20,40,.35)'; for (const [a, b, r] of [[-8, -40, 5], [7, -30, 4], [-2, -24, 3]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
    poly(x, [[-104, -8], [-78, -34], [-62, -18], [-44, -42], [-22, -8]]); F(); poly(x, [[104, -8], [82, -30], [64, -14], [46, -38], [22, -8]]); F(); poly(x, [[-5, -7], [5, -7], [66, 60], [-66, 60]]); F(); x.fillStyle = 'rgba(8,14,28,.92)'; poly(x, [[-3, -4], [3, -4], [54, 58], [-54, 58]]); x.fill();
    x.fillStyle = '#ffd24a'; for (const [a, b, w] of [[0, 8, 1.4], [14, 26, 2.6], [33, 50, 4.4]]) poly(x, [[-w * 0.7, a], [w * 0.7, a], [w, b - 6], [-w, b - 6]]), x.fill(); both(x, (s) => { const g = x.createRadialGradient(s * 23, 44, 1, s * 23, 44, 17); g.addColorStop(0, '#fff'); g.addColorStop(0.35, 'rgba(255,240,190,.9)'); g.addColorStop(1, 'rgba(255,220,120,0)'); x.fillStyle = g; x.beginPath(); x.arc(s * 23, 44, 17, 0, 7); x.fill(); });
  },
  spared: (x, S, F) => { // a buck looking straight at you, with the crosshairs still on him
    both(x, (s) => { x.beginPath(); x.moveTo(s * 9, -20); x.bezierCurveTo(s * 20, -44, s * 74, -30, s * 60, -84); x.moveTo(s * 26, -36); x.lineTo(s * 20, -74); x.moveTo(s * 46, -40); x.lineTo(s * 40, -80); x.moveTo(s * 61, -52); x.lineTo(s * 82, -72); S(6.5); x.beginPath(); x.ellipse(s * 40, -10, 21, 8.5, s * -0.28, 0, 7); F(); });
    x.beginPath(); x.moveTo(-20, -22); x.quadraticCurveTo(0, -32, 20, -22); x.bezierCurveTo(30, -4, 20, 14, 14, 32); x.quadraticCurveTo(12, 50, 0, 52); x.quadraticCurveTo(-12, 50, -14, 32); x.bezierCurveTo(-20, 14, -30, -4, -20, -22); x.closePath(); F();
    x.fillStyle = '#0e0703'; both(x, (s) => { x.beginPath(); x.ellipse(s * 17, -1, 5, 6.5, s * 0.25, 0, 7); x.fill(); }); x.beginPath(); x.ellipse(0, 43, 9, 6, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; both(x, (s) => { x.beginPath(); x.arc(s * 16 + 1.5, -3.5, 1.7, 0, 7); x.fill(); });
    x.strokeStyle = 'rgba(255,70,40,.9)'; x.lineWidth = 2.6; x.beginPath(); x.arc(0, 0, 50, 0, 7); for (const [a, b, c, d] of [[-66, 0, -36, 0], [36, 0, 66, 0], [0, 38, 0, 62]]) { x.moveTo(a, b); x.lineTo(c, d); } x.stroke();
  },
  twofaces: (x, S, F) => { // half a miner, half the thing that wore his face, with crossed pickaxes behind
    both(x, (s) => { x.beginPath(); x.moveTo(s * -78, 50); x.lineTo(s * 74, -38); S(8); x.beginPath(); x.moveTo(s * 52, -60); x.quadraticCurveTo(s * 86, -48, s * 98, -4); x.quadraticCurveTo(s * 74, -34, s * 46, -52); x.closePath(); F(); });
    x.beginPath(); x.moveTo(8, -52); x.bezierCurveTo(20, -64, 26, -74, 24, -86); x.moveTo(20, -66); x.lineTo(38, -78); S(6);
    poly(x, [[0, -64], [16, -58], [27, -44], [44, -62], [40, -34], [37, -14], [28, 8], [25, 26], [20, 48], [12, 62], [0, 66]]); F(); x.beginPath(); x.moveTo(0, -64); x.quadraticCurveTo(-38, -62, -39, -28); x.lineTo(-50, -23); x.lineTo(-49, -15); x.lineTo(-34, -16); x.quadraticCurveTo(-37, 22, -20, 42); x.quadraticCurveTo(-10, 52, 0, 52); x.closePath(); F();
    const k = 'rgba(16,6,2,.92)', D = (p, w) => { x.strokeStyle = k; x.lineWidth = w; x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); }, E = (c, a, b, u, v, q = 0) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, b, u, v, q, 0, 7); x.fill(); };
    D([[-48, -19], [0, -21]], 3); D([[-28, -56], [-26, -26]], 1.8); E(k, -17, -3, 9, 6); E('#f6efe0', -17, -3, 7, 4.4); E('#1c3a5a', -16, -3, 3, 3.6); D([[-28, -13], [-9, -11]], 3.2); D([[-3, 6], [-9, 15], [-2, 17]], 2.2); E(k, -10, 32, 8, 8); x.fillStyle = '#f6efe0'; x.fillRect(-15, 25, 10, 3); for (const [a, b] of [[-30, 14], [-27, 20], [-24, 30], [-29, 25], [-19, 40], [-13, 45]]) E(k, a, b, 1.2, 1.2);
    E(k, 18, -10, 13, 9, -0.45); const g = x.createRadialGradient(18, -10, 1, 18, -10, 10); g.addColorStop(0, '#fff6c0'); g.addColorStop(0.5, '#ffae1a'); g.addColorStop(1, 'rgba(255,80,0,0)'); E(g, 18, -10, 10, 9); E(k, 18, -10, 1.3, 5); D([[4, -28], [30, -24]], 3); D([[10, -40], [26, -34]], 2); E(k, 6, 38, 2.6, 6, -0.3);
    poly(x, [[2, 48], [24, 14], [22, 34], [12, 58], [2, 62]]); x.fillStyle = k; x.fill(); x.fillStyle = '#fff4dc'; for (let i = 0; i < 6; i++) { const t = i / 5, a = 4 + t * 18, b = 46 - t * 30; poly(x, [[a - 2.6, b + 3], [a + 2.4, b - 2.5], [a + 2.6, b + 9]]); x.fill(); } for (let i = 0; i < 4; i++) { const t = i / 3, a = 6 + t * 14, b = 60 - t * 24; poly(x, [[a - 1.6, b + 1], [a + 2.6, b - 4], [a - 0.6, b - 8]]); x.fill(); }
    D([[0, -66], [4, -44], [-4, -26], [4, -6], [-4, 14], [3, 32], [-2, 50], [1, 66]], 3.4); { const q = x.createRadialGradient(-20, -40, 2, -20, -40, 34); q.addColorStop(0, 'rgba(255,240,170,.95)'); q.addColorStop(0.3, 'rgba(255,200,80,.45)'); q.addColorStop(1, 'rgba(255,170,40,0)'); E(k, -20, -40, 10.5, 10.5); E('#fff3b8', -20, -40, 7.5, 7.5); E(q, -20, -40, 34, 34); }
  },
  skull: (x, S, F) => { both(x, (s) => { x.beginPath(); x.moveTo(s * 13, -14); x.bezierCurveTo(s * 34, -34, s * 80, -14, s * 66, -64); x.moveTo(s * 34, -25); x.lineTo(s * 28, -60); x.moveTo(s * 56, -28); x.lineTo(s * 48, -64); x.moveTo(s * 68, -38); x.lineTo(s * 88, -54); S(7); }); poly(x, [[-20, -20], [20, -20], [26, 0], [12, 18], [12, 50], [5, 62], [-5, 62], [-12, 50], [-12, 18], [-26, 0]]); F(); x.fillStyle = '#0c0a08'; both(x, (s) => { x.beginPath(); x.ellipse(s * 14, 1, 6.5, 8, s * 0.3, 0, 7); x.fill(); x.beginPath(); x.ellipse(s * 4, 45, 2.6, 8, 0, 0, 7); x.fill(); }); },
};

const W = 384, H = 288, faces = new Map();
function face(id) { // the finished picture
  if (faces.has(id)) return faces.get(id); const d = BUCKLES[id], c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), e = d.e || 2.2;
  const metal = (m, a = -H / 2, b = H / 2) => { const g = x.createLinearGradient(-40, a, 40, b); g.addColorStop(0, m[1]); g.addColorStop(0.22, m[0]); g.addColorStop(0.5, m[1]); g.addColorStop(0.8, m[2]); g.addColorStop(1, m[1]); return g; };
  const shape = (k) => { x.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), p = 2 / e; x.lineTo(Math.sign(C) * Math.abs(C) ** p * W / 2 * k, Math.sign(S) * Math.abs(S) ** p * H / 2 * k); } x.closePath(); };
  x.translate(W / 2, H / 2); x.fillStyle = metal(d.rim); x.fillRect(-W / 2, -H / 2, W, H);
  // a twisted rope round the edge
  for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), p = 2 / e, px = Math.sign(C) * Math.abs(C) ** p * W / 2 * 0.93, py = Math.sign(S) * Math.abs(S) ** p * H / 2 * 0.91; x.save(); x.translate(px, py); x.rotate(Math.atan2(S * W, C * H) + 0.7); x.fillStyle = d.rim[2]; x.beginPath(); x.ellipse(1, 2, 12, 6, 0, 0, 7); x.fill(); x.fillStyle = d.rim[0]; x.beginPath(); x.ellipse(0, 0, 11, 4.4, 0, 0, 7); x.fill(); x.restore(); }
  shape(0.86); x.fillStyle = d.rim[2]; x.fill(); shape(0.84); x.fillStyle = d.enamel ? (() => { const g = x.createRadialGradient(-50, -50, 10, 0, 0, W / 2); g.addColorStop(0, d.enamel); g.addColorStop(1, d.enamel); return g; })() : metal(d.plate); x.fill();
  if (d.enamel) { shape(0.84); x.fillStyle = 'rgba(255,255,255,.1)'; x.save(); x.clip(); x.beginPath(); x.ellipse(-40, -110, 210, 90, -0.1, 0, 7); x.fill(); x.restore(); }
  // raised art: a shadow down and right, a bright edge up and left, then the metal
  const emboss = (put) => { x.lineCap = x.lineJoin = 'round'; for (const [o, col] of [[4, 'rgba(0,0,0,.6)'], [-2.2, d.art[0]], [0, metal(d.art, -70, 70)]]) { x.save(); x.translate(o, o * 1.1); put(col); x.restore(); } };
  if (d.draw) { x.save(); if (d.text) { x.translate(0, -26); x.scale(1.12, 1.12); } else x.scale(1.38, 1.38); emboss((col) => { const S = (w) => { x.strokeStyle = col; x.lineWidth = w; x.stroke(); }, F = () => { x.fillStyle = col; x.fill(); }; ART[d.draw](x, S, F); }); x.restore(); }
  if (d.text) { const big = !d.draw; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${big ? 128 : 44}px "Barlow Condensed", Impact, sans-serif`; emboss((col) => { x.fillStyle = col; x.fillText(d.text, 0, big ? 8 : 80, W * (big ? 0.76 : 0.52)); }); }
  if (!d.draw && !d.text) { for (const k of [0.62, 0.55]) { shape(k); x.strokeStyle = k > 0.6 ? d.plate[2] : d.plate[0]; x.lineWidth = 5; x.stroke(); } }
  faces.set(id, c); return c;
}
export const buckleIcon = (id) => { const c = face(id); return (c._url ||= c.toDataURL('image/png')); };
export const buckleRound = (id) => ((BUCKLES[id].e || 2.2) > 3 ? '16px' : '50%');

const geos = new Map(), mats = new Map();
export function buckleMesh(id) { // stands upright, facing +z, its back at z = 0
  const d = BUCKLES[id], e = d.e || 2.2, k = d.k || 1, key = e + '|' + k;
  if (!geos.has(key)) { // a domed plate with a rolled edge
    const R = [[0, 1], [0.35, 0.97], [0.65, 0.86], [0.85, 0.72], [0.95, 0.62], [1, 0.4], [1, 0]], n = 40, P = [], U = [], ix = []; for (let i = 0; i < R.length; i++) for (let j = 0; j <= n; j++) { const a = j / n * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), p = 2 / e, x = Math.sign(C) * Math.abs(C) ** p * R[i][0], y = Math.sign(S) * Math.abs(S) ** p * R[i][0]; P.push(x * 0.058 * k, y * 0.0435 * k, R[i][1] * 0.011); U.push(x * 0.497 + 0.5, y * 0.497 + 0.5); if (i && j) { const b = i * (n + 1) + j, c = b - n - 1; ix.push(c - 1, b - 1, b, c - 1, b, c); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals(); geos.set(key, g);
  }
  if (!mats.has(id)) { const t = new THREE.CanvasTexture(face(id)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; mats.set(id, new THREE.MeshStandardMaterial({ map: t, roughness: 0.32, metalness: 0.45 })); }
  const m = new THREE.Mesh(geos.get(key), mats.get(id)); m.name = 'buckle'; return m;
}
