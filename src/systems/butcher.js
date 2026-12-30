// Harvest & butchering: a hands-on, non-graphic process.
// Field: tag the animal → field dress (trace the cut line) → skin (work the hide off) → quarter (timed joint cuts)
//        → saw antlers / save skull → pack out quarters, loins, trim, hide and trophies.
// Home:  break quarters down into labelled cuts (steaks, roasts, stew, burger) and wrap them for the freezer.
import * as THREE from 'three';
import { SPECIES } from '../entities/animals.js';
import { MONTHS } from '../world/time.js';
import { clamp, lerp, rand, esc, fmtMoney } from '../core/utils.js';
import { itemName } from '../data/items.js';

const CUTS = {
  hind: [['Round steaks', 'steak', 0.25], ['Sirloin tip roasts', 'roast', 0.25], ['Rump roast', 'roast', 0.15], ['Stew meat', 'stew', 0.15], ['Ground', 'burger', 0.2]],
  front: [['Shoulder roasts', 'roast', 0.35], ['Stew meat', 'stew', 0.25], ['Ground', 'burger', 0.4]],
  loins: [['Backstrap steaks', 'steak', 0.8], ['Tenderloin', 'steak', 0.2]],
  trim: [['Ground', 'burger', 0.65], ['Breakfast sausage', 'sausage', 0.35]],
  bird: [['Breast fillets', 'fillet', 0.7], ['Legs & thighs', 'legs', 0.3]],
};
const FUR = { whitetail: '#7e6244', muledeer: '#8a7e70', moose: '#33261c', elk: '#9a7448', blackbear: '#1a1614', grizzly: '#6e5236', wolf: '#6e6862', coyote: '#9a7a58', caribou: '#6a5a4c', bison: '#2e2218', mtngoat: '#eee8dc', bighorn: '#8a7258', cougar: '#b08a5e', redfox: '#c4602a', pronghorn: '#b8864a', lynx: '#9a8e7c' };

export class Butcher {
  constructor(game) { this.game = game; this.a = null; }
  stagesFor(a) {
    const S = a.S; const st = ['tag'];
    if (S.canine) { st.push('skin'); return st; }
    st.push('dress', 'skin', 'quarter'); if (a.points) st.push('antlers'); if (S.bear) st.push('skull'); return st;
  }
  // ---------------------------------------------- field
  openField(a) {
    const g = this.game; this.a = a; a.processed ||= { i: 0, quality: 1, out: [], log: [] };
    if (!g.inventory.has('knife') && a.processed.i > 0) { g.ui.note('You need a hunting knife to process the animal. Corlanes sells them.', 'bad'); return; }
    this.render();
  }
  steps(a) { const names = { tag: 'Tag', dress: 'Field dress', skin: 'Skin', quarter: 'Quarter', antlers: 'Antlers', skull: 'Skull', pack: 'Pack out' }; const st = [...this.stagesFor(a), 'pack']; return `<div class="bsteps">${st.map((s, i) => `<span class="${i < a.processed.i ? 'done' : i === a.processed.i ? 'on' : ''}">${i + 1}. ${names[s]}</span>`).join('')}</div>`; }
  render() {
    const g = this.game, a = this.a, P = a.processed; const stages = [...this.stagesFor(a), 'pack']; const stage = stages[P.i];
    const info = `${esc(a.label())} · ~${Math.round(a.kg)} kg live weight${a.killInfo?.dist ? ` · shot at ${a.killInfo.dist} m (${a.killInfo.zone})` : ''}`;
    const head = `<div class="phead"><h2>${stage === 'pack' ? 'Pack out' : 'Harvest'}: ${esc(a.label())}</h2><span class="muted">${info}</span></div>`;
    const wrap = (body, foot) => g.ui.panel(`<div class="pbox butcher" style="width:min(780px,96vw)">${head}<div class="pbody">${this.steps(a)}${body}</div><div class="pfoot">${foot || ''}<button data-close>Step away</button></div></div>`, (el) => this.bind(el, stage), () => this.offKeys());
    if (stage === 'tag') {
      const st = g.licenses.status(a.species, a.legend); const k = st.key; const L = k ? g.licenses : null;
      const { month, day } = g.time.date;
      const ok = st.ok;
      wrap(`<p>${ok ? 'Before you move the animal you must notch your tag: cut out the <b>month</b> and <b>day</b> of the kill.' : `<b style="color:#ff9a7a">${esc(st.why)}</b> You can still process it, but possessing it without a valid tag is an offence.`}</p>
        <div class="tagcard"><div class="sec">${esc(k ? (k === 'waterfowl' ? 'MIGRATORY BIRD PERMIT' : (g.licenses && k ? k.replace('tag_', '').toUpperCase() + ' TAG' : '')) : (a.species === 'coyote' || a.legend ? 'NO TAG REQUIRED' : 'NO VALID TAG'))} · BC RESIDENT</div>
        <div class="tagrow">${MONTHS.map((m, i) => `<button data-m="${i + 1}">${m.slice(0, 3)}</button>`).join('')}</div>
        <div class="tagrow">${Array.from({ length: 31 }, (_, i) => `<button data-d="${i + 1}">${i + 1}</button>`).join('')}</div></div>
        <p class="muted">Today is ${MONTHS[month - 1]} ${day}.</p>`, `<button class="primary" data-tag>Notch tag & attach</button>`);
      return;
    }
    if (stage === 'pack') { this.renderPack(); return; }
    const texts = {
      dress: `<p>Field dress the animal to cool the meat quickly. <b>Trace the dotted line</b> along the belly with the mouse held down, slowly and steadily. Going off the line nicks the gut and taints meat.</p>`,
      skin: `<p>Work the hide free. <b>Hold the mouse button and scrub over the hide</b> to peel it back. Cleaner skinning gives a better hide${a.S.canine ? ' (pelts are judged on this)' : ''}.</p>`,
      quarter: `<p>Separate the quarters at the joints. <b>Click when the marker is in the green zone</b> for each cut. A bone saw makes the zones wider.</p>`,
      antlers: `<p>Saw the antlers off with a skull plate for a European or shoulder mount. <b>Alternate A and D</b> (or move the mouse left-right with the button held) in a steady rhythm.</p>`,
      skull: `<p>Bear skulls are measured for the record books. <b>Click the marked points</b> to clean the skull.</p>`,
    };
    wrap(`${texts[stage]}<canvas id="bc" width="760" height="360"></canvas><div class="row" style="margin-top:6px"><span id="bstat" class="muted">Ready</span><span id="bqual" class="muted">Meat quality ${Math.round(P.quality * 100)}%</span></div>`, stage === 'antlers' || stage === 'skull' ? `<button data-skip>Skip</button>` : '');
  }
  bind(el, stage) {
    const g = this.game, a = this.a, P = a.processed;
    const sk = el.querySelector('[data-skip]'); if (sk) sk.onclick = () => this.next();
    if (stage === 'tag') {
      let m = 0, d = 0;
      el.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => { el.querySelectorAll('[data-m]').forEach((x) => x.classList.remove('primary')); b.classList.add('primary'); m = +b.dataset.m; g.audio?.knife(0.6); });
      el.querySelectorAll('[data-d]').forEach((b) => b.onclick = () => { el.querySelectorAll('[data-d]').forEach((x) => x.classList.remove('primary')); b.classList.add('primary'); d = +b.dataset.d; g.audio?.knife(0.6); });
      el.querySelector('[data-tag]').onclick = () => {
        const { month, day } = g.time.date; const st = g.licenses.status(a.species, a.legend);
        if (st.ok || a.species === 'coyote') { if (m !== month || d !== day) { g.ui.note('That\'s the wrong date. A mis-notched tag is invalid. Notch today\'s month and day.', 'bad'); return; } if (a.species !== 'coyote' && !a.legend) g.licenses.useTag(a.species); P.legal = true; }
        else { P.legal = false; if (a.killInfo && !a.killInfo.viol.includes(st.why)) a.killInfo.viol.push(st.why); }
        a.tagged = true; g.ui.note(P.legal ? 'Tag notched and attached.' : 'No valid tag attached.', P.legal ? 'good' : 'bad'); this.next();
      };
      return;
    }
    const c = el.querySelector('#bc'); if (!c) return; const x = c.getContext('2d');
    const pt = (e) => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * c.width, y: (e.clientY - r.top) / r.height * c.height }; };
    const stat = (t) => { const s = el.querySelector('#bstat'); if (s) s.textContent = t; };
    const qual = () => { const q = el.querySelector('#bqual'); if (q) q.textContent = `Meat quality ${Math.round(P.quality * 100)}%`; };
    const fur = FUR[a.species] || '#7a6248';
    const drawAnimal = (alpha = 1, skinned = 0) => this.silhouette(x, a, fur, alpha, skinned);
    if (stage === 'dress') {
      const path = []; for (let i = 0; i <= 40; i++) { const t = i / 40; path.push({ x: lerp(250, 520, t), y: 232 + Math.sin(t * Math.PI) * 14 }); }
      let prog = 0, off = 0, down = false;
      const draw = () => { x.clearRect(0, 0, 760, 360); drawAnimal(); x.setLineDash([6, 8]); x.strokeStyle = '#f4ead0'; x.lineWidth = 2; x.beginPath(); path.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.stroke(); x.setLineDash([]); x.strokeStyle = '#e8a050'; x.lineWidth = 4; x.beginPath(); for (let i = 0; i <= prog; i++) { const p = path[i]; i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y); } x.stroke(); const nx = path[Math.min(prog + 1, 40)]; x.fillStyle = '#e8772e'; x.beginPath(); x.arc(nx.x, nx.y, 7, 0, 7); x.fill(); };
      draw(); stat('Start at the left end of the line.');
      c.onmousedown = (e) => { down = true; }; window.addEventListener('mouseup', this._mu = () => (down = false));
      c.onmousemove = (e) => {
        if (!down) return; const p = pt(e); const target = path[Math.min(prog + 1, 40)]; const dd = Math.hypot(p.x - target.x, p.y - target.y);
        if (dd < 16) { prog++; if (prog % 4 === 0) g.audio?.knife(0.8); draw(); if (prog >= 40) { const acc = clamp(1 - off / 120, 0.6, 1); P.quality *= acc; if (acc < 0.85) P.log.push('The gut was nicked during field dressing.'); stat(acc > 0.9 ? 'Clean job. The carcass is cooling.' : 'Done, but a little messy.'); qual(); g.advanceTime(0.3 + a.kg / 1500); setTimeout(() => this.next(), 700); } }
        else if (dd > 30 && prog > 0) { off += 1; if (off % 20 === 0) stat('Careful! Stay on the line.'); }
      };
      return;
    }
    if (stage === 'skin') {
      const mask = document.createElement('canvas'); mask.width = 760; mask.height = 360; const mx = mask.getContext('2d'); this.silhouette(mx, a, fur, 1, 0, true);
      const total = this.countAlpha(mx); let rough = 0; let down = false; let last = null;
      const draw = () => { x.clearRect(0, 0, 760, 360); this.silhouette(x, a, fur, 1, 1); x.drawImage(mask, 0, 0); };
      draw();
      c.onmousedown = (e) => { down = true; last = pt(e); }; window.addEventListener('mouseup', this._mu = () => (down = false));
      c.onmousemove = (e) => {
        if (!down) return; const p = pt(e); const sp = last ? Math.hypot(p.x - last.x, p.y - last.y) : 0; last = p; if (sp > 60) rough++;
        mx.globalCompositeOperation = 'destination-out'; mx.beginPath(); mx.arc(p.x, p.y, 20, 0, 7); mx.fill(); mx.globalCompositeOperation = 'source-over'; draw();
        if (Math.random() < 0.15) g.audio?.knife(0.5);
        this._sc = (this._sc || 0) + 1; if (this._sc % 12 === 0) { const left = this.countAlpha(mx) / total; stat(`Hide off: ${Math.round((1 - left) * 100)}%`); if (left < 0.1) { c.onmousemove = null; const hq = clamp(1 - rough / 40, 0.5, 1); P.hideQ = hq; g.audio?.tear(); stat('Hide is off. Roll it up and keep it cool.'); g.advanceTime(0.4 + a.kg / 900); setTimeout(() => this.next(), 700); } }
      };
      return;
    }
    if (stage === 'quarter') {
      const hasSaw = g.inventory.has('saw'); const joints = ['Left front shoulder', 'Right front shoulder', 'Left hind quarter', 'Right hind quarter', 'Backstraps', 'Tenderloins'];
      let j = 0, t = 0, dir = 1, miss = 0; const zoneW = hasSaw ? 0.2 : 0.12; let zone = rand(0.2, 0.8 - zoneW); let raf;
      const loop = () => {
        t += dir * (0.012 + j * 0.002); if (t > 1 || t < 0) dir *= -1;
        x.clearRect(0, 0, 760, 360); this.silhouette(x, a, fur, 1, 1);
        const spots = [[350, 170], [360, 205], [470, 175], [480, 205], [410, 140], [410, 200]];
        spots.forEach(([sx, sy], i) => { x.strokeStyle = i < j ? '#8ac06a' : i === j ? '#e8772e' : 'rgba(255,255,255,.4)'; x.lineWidth = 3; x.setLineDash([5, 5]); x.beginPath(); x.arc(sx, sy, 22, 0, 7); x.stroke(); x.setLineDash([]); });
        x.fillStyle = '#2a2d26'; x.fillRect(80, 310, 600, 22); x.fillStyle = '#3f6b4a'; x.fillRect(80 + zone * 600, 310, zoneW * 600, 22); x.fillStyle = '#f4ead0'; x.fillRect(80 + t * 600 - 3, 304, 6, 34);
        x.fillStyle = '#f4ead0'; x.font = '600 16px Barlow'; x.fillText(j < joints.length ? `Cut: ${joints[j]}` : 'Done', 80, 296);
        if (j < joints.length) raf = requestAnimationFrame(loop);
      };
      loop(); this._raf = () => cancelAnimationFrame(raf);
      c.onclick = () => {
        if (j >= joints.length) return; const hit = t >= zone && t <= zone + zoneW; g.audio?.[hasSaw ? 'saw' : 'knife']();
        if (hit) { j++; stat(`${joints[j - 1]} separated.`); zone = rand(0.1, 0.9 - zoneW); } else { miss++; P.quality *= 0.97; qual(); stat('Missed the joint. Wasted some meat.'); }
        if (j >= joints.length) { P.yieldMul = clamp(1 - miss * 0.03, 0.75, 1); g.advanceTime(0.5 + a.kg / 400); setTimeout(() => this.next(), 600); }
      };
      return;
    }
    if (stage === 'antlers') {
      if (!g.inventory.has('saw')) { x.fillStyle = '#f4ead0'; x.font = '600 18px Barlow'; x.fillText('You need a bone saw to remove the antlers.', 180, 180); stat('Buy a folding bone saw at Corlanes, or skip.'); return; }
      let prog = 0, lastSide = 0, rhythm = 0; const draw = () => { x.clearRect(0, 0, 760, 360); this.silhouette(x, a, fur, 1, 1); x.fillStyle = '#2a2d26'; x.fillRect(180, 310, 400, 20); x.fillStyle = '#d9b45a'; x.fillRect(180, 310, prog * 400, 20); x.fillStyle = '#f4ead0'; x.font = '600 16px Barlow'; x.fillText('Saw: A ↔ D', 180, 300); };
      draw();
      const stroke = (side) => { if (side === lastSide) { rhythm = Math.max(0, rhythm - 1); return; } lastSide = side; rhythm = Math.min(5, rhythm + 1); prog = Math.min(1, prog + 0.025 + rhythm * 0.006); g.audio?.saw(); draw(); if (prog >= 1) { this.offKeys(); P.antlers = true; stat('Antlers off with the skull plate.'); setTimeout(() => this.next(), 600); } };
      this._keys = (e) => { if (e.code === 'KeyA') stroke(-1); if (e.code === 'KeyD') stroke(1); }; addEventListener('keydown', this._keys);
      let lx = null; c.onmousemove = (e) => { if (!(e.buttons & 1)) return; const p = pt(e); if (lx !== null && Math.abs(p.x - lx) > 40) { stroke(p.x > lx ? 1 : -1); lx = p.x; } else if (lx === null) lx = p.x; };
      return;
    }
    if (stage === 'skull') {
      const pts = Array.from({ length: 6 }, () => ({ x: rand(560, 640), y: rand(120, 200), done: false })); const draw = () => { x.clearRect(0, 0, 760, 360); this.silhouette(x, a, fur, 1, 1); for (const p of pts) { x.fillStyle = p.done ? '#8ac06a' : '#e8772e'; x.beginPath(); x.arc(p.x, p.y, 10, 0, 7); x.fill(); } };
      draw(); c.onclick = (e) => { const p = pt(e); for (const q of pts) if (!q.done && Math.hypot(q.x - p.x, q.y - p.y) < 16) { q.done = true; g.audio?.knife(); } draw(); if (pts.every((q) => q.done)) { P.skull = true; stat('Skull saved.'); setTimeout(() => this.next(), 600); } };
    }
  }
  offKeys() { if (this._keys) { removeEventListener('keydown', this._keys); this._keys = null; } if (this._mu) { removeEventListener('mouseup', this._mu); this._mu = null; } if (this._raf) { this._raf(); this._raf = null; } }
  next() { this.offKeys(); const P = this.a.processed; P.i++; this.render(); }
  countAlpha(cx) { const d = cx.getImageData(0, 0, 760, 360).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 40) n++; return n; }
  // stylised side-view silhouette (no gore: fur coat, then a pale "processed" form)
  silhouette(x, a, fur, alpha = 1, skinned = 0, maskOnly = false) {
    const S = a.S, big = S.q.len > 2, bear = S.bear, canine = S.canine;
    x.save(); x.globalAlpha = alpha; x.translate(0, 10);
    const col = maskOnly ? fur : skinned ? '#c9a07a' : fur;
    x.fillStyle = col; x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2;
    const bl = big ? 330 : canine ? 230 : bear ? 260 : 280, bh = big ? 120 : canine ? 70 : bear ? 115 : 95; const cx = 400, cy = 185;
    x.beginPath(); x.ellipse(cx, cy, bl / 2, bh / 2, 0, 0, Math.PI * 2); x.fill(); x.stroke();
    // neck + head (lying flat, to the right)
    x.beginPath(); x.ellipse(cx + bl / 2 + 25, cy - 18, 45, bh * 0.28, -0.3, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.ellipse(cx + bl / 2 + 85, cy - 40, big ? 48 : 34, big ? 26 : 20, -0.2, 0, Math.PI * 2); x.fill(); x.stroke();
    // legs
    for (const [lx, ly] of [[cx - bl * 0.32, 1], [cx - bl * 0.2, 1], [cx + bl * 0.25, 1], [cx + bl * 0.36, 1]]) { x.fillRect(lx - 9, cy + bh * 0.3, 18, big ? 120 : 90); }
    if (!maskOnly && !skinned && a.points) { x.strokeStyle = '#d8cbaa'; x.lineWidth = 6; x.beginPath(); x.moveTo(cx + bl / 2 + 80, cy - 62); x.quadraticCurveTo(cx + bl / 2 + 40, cy - 150, cx + bl / 2 - 10, cy - 130); x.stroke(); for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(cx + bl / 2 + 60 - i * 22, cy - 100 - i * 12); x.lineTo(cx + bl / 2 + 70 - i * 22, cy - 140 - i * 8); x.stroke(); } }
    if (skinned && !maskOnly) { x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 2; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(cx - bl / 2 + 40 + i * 45, cy - bh / 2 + 10); x.lineTo(cx - bl / 2 + 30 + i * 45, cy + bh / 2 - 10); x.stroke(); } }
    x.restore();
  }
  // ---------------------------------------------- outputs & pack out
  outputs(a) {
    const P = a.processed, S = a.S; if (P.out.length) return P.out;
    const q = P.quality, y = P.yieldMul || 0.9; const meat = a.kg * S.meat * q * y; const sp = a.species; const nm = S.name.replace(' deer', '');
    const mk = (part, frac, label) => ({ id: part === 'loins' || part === 'trim' ? 'meat' : 'quarter', qty: 1, data: { name: `${nm} ${label}`, species: sp, part, kg: Math.round(meat * frac * 10) / 10, fresh: 100 * q, cut: part === 'loins' || part === 'trim' ? 'raw' : 'quarter', detail: `${Math.round(meat * frac)} kg · bone-in` } });
    const out = [];
    if (S.meat > 0 && P.i > this.stagesFor(a).indexOf('quarter')) { out.push(mk('hind', 0.24, 'hind quarter (L)'), mk('hind', 0.24, 'hind quarter (R)'), mk('front', 0.18, 'front shoulder (L)'), mk('front', 0.18, 'front shoulder (R)'), mk('loins', 0.08, 'backstraps & tenderloins'), mk('trim', 0.08, 'neck & rib trim')); out.forEach((s) => { if (s.data.part === 'loins' || s.data.part === 'trim') { s.data.cut = 'raw'; s.data.part2 = s.data.part; } }); }
    if (P.hideQ) { const base = { whitetail: 45, muledeer: 50, moose: 90, elk: 80, blackbear: 220, grizzly: 0, wolf: 260, coyote: 70, caribou: 60, bison: 110, mtngoat: 70, bighorn: 75, cougar: 240, redfox: 90, pronghorn: 60, lynx: 200 }[sp] || 40; out.push({ id: S.canine ? 'pelt' : 'hide', qty: 1, data: { name: `${nm} ${S.canine ? 'pelt' : 'hide'}`, species: sp, quality: P.hideQ, base, kg: Math.max(1.5, a.kg * 0.07), color: parseInt((FUR[sp] || '#7a6248').slice(1), 16), detail: `${Math.round(P.hideQ * 100)}% grade` } }); }
    if (P.antlers) { const spread = Math.round(a.antlerScale * (sp === 'moose' ? 120 : sp === 'elk' ? 110 : 50)); out.push({ id: 'antlers', qty: 1, data: { name: `${nm} antlers (${sp === 'moose' ? spread + ' cm spread' : a.points + ' points'})`, species: sp, score: a.score, size: a.antlerScale, kg: sp === 'moose' ? 18 : sp === 'elk' ? 9 : 2.5, detail: `Score ${a.score}` } }); }
    if (P.skull) out.push({ id: 'skull', qty: 1, data: { name: `${nm} skull`, species: sp, kg: 2, size: 1, detail: `${(17 + a.kg / 40).toFixed(1)}" score` } });
    P.out = out; return out;
  }
  renderPack() {
    const g = this.game, a = this.a; const out = this.outputs(a); const veh = g.vehicles?.owned().find((v) => v.pos.distanceTo(a.pos) < 15 && !v.test);
    const total = out.reduce((s, o) => s + o.data.kg, 0);
    const rows = out.map((s, i) => `<div class="row"><div><b>${esc(s.data.name)}</b><small>${s.data.kg.toFixed(1)} kg${s.data.detail ? ' · ' + esc(s.data.detail) : ''}</small></div><div style="display:flex;gap:6px"><button data-take="${i}">Carry</button>${veh ? `<button data-veh="${i}">Load in ${esc(veh.def.name.split(' ').slice(-2).join(' '))}</button>` : ''}</div></div>`).join('') || '<p class="muted">Everything has been packed out.</p>';
    const bags = g.inventory.count('game_bags') ? 'Game bags keep the quarters clean and cool.' : 'No game bags: meat will spoil faster and pick up dirt.';
    g.ui.panel(`<div class="pbox butcher" style="width:min(780px,96vw)"><div class="phead"><h2>Pack out: ${esc(a.label())}</h2><span class="muted">${total.toFixed(0)} kg to move · you carry ${g.inventory.weight().toFixed(0)}/${g.inventory.capacity} kg</span></div><div class="pbody">${this.steps(a)}<div class="list">${rows}</div>
      <p class="muted">${bags} Too heavy? Leave pieces here (they'll stay on the ground) and make trips, or bring a truck, ATV or horse close. Bears may find meat left out overnight.</p>${a.processed.log.length ? `<p class="muted">${a.processed.log.map(esc).join(' ')}</p>` : ''}</div>
      <div class="pfoot">${veh ? '<button data-vall>Load everything into the vehicle</button>' : ''}<button data-leave>Leave the rest on the ground</button><button class="primary" data-close>Done for now</button></div></div>`, (el) => {
      const take = (i, to) => { const s = out[i]; if (!g.inventory.count('game_bags') && s.id === 'quarter') s.data.fresh *= 0.97; if (to === 'inv') { if (g.inventory.weight() + s.data.kg > g.inventory.capacity * 1.6) { g.ui.note('Too heavy to carry with everything else. Leave it or load a vehicle.', 'bad'); return; } g.inventory.add(s); } else { if (!veh.cargo.canFit(s)) { g.ui.note('No room left in the vehicle.', 'bad'); return; } veh.cargo.add(s); } out.splice(i, 1); g.audio?.pickup(); this.checkDone(); this.renderPack(); };
      el.querySelectorAll('[data-take]').forEach((b) => b.onclick = () => take(+b.dataset.take, 'inv'));
      el.querySelectorAll('[data-veh]').forEach((b) => b.onclick = () => take(+b.dataset.veh, 'veh'));
      const va = el.querySelector('[data-vall]'); if (va) va.onclick = () => { for (let i = out.length - 1; i >= 0; i--) if (veh.cargo.canFit(out[i])) { veh.cargo.add(out[i]); out.splice(i, 1); } g.audio?.pickup(); this.checkDone(); this.renderPack(); };
      el.querySelector('[data-leave]').onclick = () => { for (const s of out) g.camp.drop(s, a.pos.clone().add(new THREE.Vector3(rand(-1.5, 1.5), 0, rand(-1.5, 1.5))), true); out.length = 0; this.checkDone(); g.ui.close(); g.ui.note('Left the remaining pieces by the carcass site.', 'info'); };
    });
    this.logHarvest(a);
  }
  logHarvest(a) {
    if (a.logged) return; a.logged = true; const g = this.game;
    g.licenses.harvests.push({ name: a.label(), detail: `${a.kg} kg live${a.score ? ' · score ' + a.score : ''}${a.killInfo?.dist ? ' · ' + a.killInfo.dist + ' m' : ''}${a.processed.legal === false ? ' · UNTAGGED' : ''}`, date: g.time.dateStr() });
    g.jobs?.onHarvest(a.species); g.huntlog?.bag(a); g.stats.harvests = (g.stats.harvests || 0) + 1;
  }
  checkDone() { const a = this.a; if (!a.processed.out.length) { a.harvested = true; this.game.ui.note(`Finished with the ${a.label()}. Get that meat cold!`, 'good'); } }

  // ---------------------------------------------- home processing
  openProcessing(where) {
    const g = this.game, inv = g.inventory; const extra = where === 'coolshed' ? g.storage.get('coolshed') : null; const fr = g.storage.get('freezer');
    const raws = []; for (const [src, c] of [['pack', inv], ['cooler', extra]]) if (c) c.items.forEach((s) => { if ((s.id === 'quarter') || (s.id === 'meat' && s.data?.cut === 'raw') || s.id === 'bird') raws.push({ s, c, src }); });
    const rows = raws.map((r, i) => `<div class="row"><div><b>${esc(itemName(r.s))}</b><small>${r.s.data.kg.toFixed(1)} kg · ${Math.round(r.s.data.fresh)}% fresh · in ${r.src === 'pack' ? 'your pack' : 'walk-in cooler'}</small></div><button data-i="${i}">Process</button></div>`).join('') || '<p class="muted">No quarters, loins, trim or birds to process. Bring them from the field in your pack or vehicle.</p>';
    g.ui.panel(`<div class="pbox butcher" style="width:min(780px,96vw)"><div class="phead"><h2>Processing table</h2><span class="muted">${g.inventory.has('butcher_kit') ? 'Butchering kit: +8% yield' : 'Tip: a butchering kit improves yield'}</span></div><div class="pbody"><div class="list">${rows}</div><p class="muted">Cuts are wrapped and labelled. Put them in the chest freezer (no spoilage) or cook them.</p></div><div class="pfoot"><button data-freezer>Open freezer</button><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => this.cutGame(raws[+b.dataset.i], where));
      el.querySelector('[data-freezer]').onclick = () => g.ui.openContainer('freezer');
    });
  }
  cutGame(r, where) {
    const g = this.game; const s = r.s; const part = s.id === 'bird' ? 'bird' : s.data.part2 || s.data.part || 'trim';
    const plan = CUTS[part] || CUTS.trim; const n = 6 + Math.floor(Math.min(6, s.data.kg / 10));
    g.ui.panel(`<div class="pbox butcher" style="width:min(780px,96vw)"><div class="phead"><h2>Cutting: ${esc(itemName(s))}</h2><span class="muted">${plan.map((p) => p[0]).join(' · ')}</span></div><div class="pbody"><p><b>Click the cut marks in order</b>, quickly and accurately. Each clean cut means less waste.</p><canvas id="cc" width="760" height="340"></canvas><div class="row"><span id="cstat" class="muted"></span></div></div><div class="pfoot"><button data-close>Stop</button></div></div>`, (el) => {
      const c = el.querySelector('#cc'), x = c.getContext('2d'); const pts = Array.from({ length: n }, (_, i) => ({ x: 170 + i * (420 / (n - 1)) + rand(-12, 12), y: 170 + Math.sin(i * 1.3) * 60 + rand(-20, 20) })); let k = 0, miss = 0; const t0 = performance.now();
      const draw = () => { x.clearRect(0, 0, 760, 340); x.fillStyle = '#b8846a'; x.beginPath(); x.ellipse(380, 170, part === 'bird' ? 150 : 260, part === 'bird' ? 90 : 120, 0, 0, 7); x.fill(); x.fillStyle = '#e8d8c8'; x.beginPath(); x.ellipse(380, 170, part === 'bird' ? 40 : 60, 18, 0.4, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.35)'; x.setLineDash([4, 6]); x.lineWidth = 2; for (let i = 0; i < n - 1; i++) { x.beginPath(); x.moveTo(pts[i].x, pts[i].y - 60); x.lineTo(pts[i].x, pts[i].y + 60); x.stroke(); } x.setLineDash([]); pts.forEach((p, i) => { x.fillStyle = i < k ? '#8ac06a' : i === k ? '#e8772e' : 'rgba(255,255,255,.3)'; x.beginPath(); x.arc(p.x, p.y, i === k ? 12 : 7, 0, 7); x.fill(); }); };
      draw();
      c.onclick = (e) => {
        const rc = c.getBoundingClientRect(); const px = (e.clientX - rc.left) / rc.width * 760, py = (e.clientY - rc.top) / rc.height * 340; const p = pts[k];
        if (Math.hypot(px - p.x, py - p.y) < 18) { k++; g.audio?.knife(); } else { miss++; g.audio?.knife(0.4); }
        draw(); el.querySelector('#cstat').textContent = `${k}/${n} cuts`;
        if (k >= n) {
          const secs = (performance.now() - t0) / 1000; const acc = clamp(0.92 - miss * 0.02 - Math.max(0, secs - n * 1.2) * 0.004, 0.72, 0.92) + (g.inventory.has('butcher_kit') ? 0.06 : 0);
          const net = s.data.kg * (part === 'bird' ? 0.45 : s.id === 'quarter' ? 0.82 : 0.95) * acc; const sp = s.data.species; const nm = (SPECIES[sp]?.name || (sp === 'duck' ? 'Mallard' : sp === 'goose' ? 'Goose' : 'Grouse')).replace(' deer', '');
          r.c.removeStack(s);
          const made = [];
          for (const [label, cut, frac] of plan) { const kg = Math.round(net * frac * 10) / 10; if (kg < 0.1) continue; const pk = Math.max(1, Math.round(kg / 0.9)); const item = { id: 'meat', qty: 1, data: { name: `${nm} ${label.toLowerCase()} ×${pk}`, species: sp, cut, kg, pk, fresh: s.data.fresh, detail: `${pk} wrapped pkg · ${kg} kg` } }; made.push(item); (where === 'coolshed' ? g.storage.get('coolshed') : g.inventory).add(item); }
          g.advanceTime(0.25 + s.data.kg / 60); g.audio?.zip();
          g.ui.note(`Wrapped ${made.length} kinds of cuts, ${net.toFixed(1)} kg total (${Math.round(acc * 100)}% yield).`, 'good');
          g.stats.meatKg = (g.stats.meatKg || 0) + net;
          setTimeout(() => this.openProcessing(where), 600);
        }
      };
    });
  }
}
