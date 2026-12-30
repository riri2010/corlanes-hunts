// The fun side of hunting: following a trail that lights up, marking animals with binoculars, the shot card, the legends
// (one-of-a-kind giants with names), and the record book with medals, prize money and hunter ranks. Saved in game.stats.hunt.
import * as THREE from 'three';
import { SPECIES, diff } from '../entities/animals.js';
import { sideView } from '../entities/animalModels.js';
import { clamp, wrapAngle, fmtMoney, esc, rand } from '../core/utils.js';

export const LEGENDS = [
  { id: 'ghost', name: 'The Ghost', species: 'whitetail', coat: 'ghost', prize: 5000, spots: [[-60, 520], [330, 520], [-250, 250]], tell: 'A pure white buck. Half the town thinks he isn\'t real. He slips along the field edges at first and last light.' },
  { id: 'goliath', name: 'Old Goliath', species: 'moose', coat: 'dark', rack: 1.25, prize: 6000, spots: [[830, -120], [660, -330], [1000, -420]], tell: 'The biggest bull moose anybody has ever seen, over in Beaver Muskeg. His antlers are wider than a truck door.' },
  { id: 'king', name: 'The King', species: 'elk', coat: 'gold', prize: 6000, spots: [[-700, -700], [-420, -760], [-900, -480]], tell: 'A golden bull elk that runs the country north-west of your barn. When he bugles, every other bull shuts up.' },
  { id: 'thunder', name: 'Thunder', species: 'bison', coat: 'dark', prize: 5500, spots: [[1270, -30], [1180, 90], [1380, -120]], tell: 'A coal-black bison bull out on the Windswept Plains. You feel him run before you hear him.' },
  { id: 'ironhead', name: 'Ironhead', species: 'bighorn', coat: 'dark', prize: 7000, spots: [[560, -900], [760, -1050], [300, -1000]], tell: 'An old ram way up in the high country. You can hear him cracking heads from a mile off.' },
  { id: 'scar', name: 'Old Scar', species: 'blackbear', coat: 'cinnamon', prize: 6500, spots: [[-900, 480], [-760, 620], [-1050, 350]], tell: 'A huge cinnamon-coloured black bear down toward Blackwater Swamp. He doesn\'t bluff. Bring a big rifle.' },
];
const MEDALS = [['Diamond', 96, 1000, '#9fe8ff', '💎'], ['Gold', 86, 400, '#ffc93a', '🥇'], ['Silver', 70, 150, '#d5dbe0', '🥈'], ['Bronze', 50, 50, '#d08a4a', '🥉']];
const RANKS = [[0, 'Greenhorn'], [100, 'Tracker'], [300, 'Woodsman'], [700, 'Hunting Guide'], [1500, 'Master Hunter'], [3000, 'Legend of the North']];
const ZONES = {
  brain: ['HEAD SHOT', 3, 'Dropped it on the spot.'], spine: ['SPINE SHOT', 3, 'Dropped it on the spot.'], neck: ['NECK SHOT', 2, 'Went down hard.'], heart: ['HEART SHOT', 3, 'Perfect. It won\'t go far.'], lungs: ['LUNG SHOT', 3, 'Perfect. It won\'t go far.'],
  liver: ['A BIT TOO FAR BACK', 1, 'Aim for the green circle. Follow the glowing blood trail.'], gut: ['TOO FAR BACK', 0, 'Aim for the green circle. Give it time, then follow the trail.'], leg: ['LEG HIT', 0, 'Aim higher, for the green circle. Follow the trail.'], hind: ['HIT THE BACK END', 0, 'Aim for the green circle. Follow the trail.'], flesh: ['JUST A GRAZE', 0, 'Aim for the green circle, behind the front leg.'],
};
const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const dirTo = (from, to) => DIRS[Math.round(((Math.atan2(to.x - from.x, -(to.z - from.z)) * 180 / Math.PI + 360) % 360) / 45) % 8];
export const medalOf = (q) => MEDALS.find((m) => q >= m[1]) || null;

export class HuntLog {
  constructor(game) {
    this.game = game; this.trail = null; this.hintT = 0; this.spotT = 0; this.legT = 1; this.live = {};
    const el = (id) => { const e = document.createElement('div'); e.id = id; e.className = 'hidden'; document.getElementById('hud').appendChild(e); return e; };
    this.hud = el('trailHud'); this.card = el('shotCard');
    this.makeLights();
    // markers over animals you've spotted: always the same size, seen through trees
    const icon = (fill, sym) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = fill; x.strokeStyle = 'rgba(0,0,0,.75)'; x.lineWidth = 5; x.lineJoin = 'round'; x.beginPath(); if (sym) x.arc(32, 30, 22, 0, 7); else { x.moveTo(10, 14); x.lineTo(54, 14); x.lineTo(32, 52); x.closePath(); } x.stroke(); x.fill(); if (sym) { x.fillStyle = '#1b1b1b'; x.font = '800 32px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(sym, 32, 32); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, fog: false, toneMapped: false }); };
    this.mk = { spot: icon('#ff8a2a'), legend: icon('#ffd23a', '★'), down: icon('#ffffff', '✕') };
    this.marks = Array.from({ length: 14 }, () => { const s = new THREE.Sprite(this.mk.spot); s.scale.setScalar(0.045); s.visible = false; s.renderOrder = 20; game.scene.add(s); return s; }); this.marks[0].material = this.mk.legend; this.marks[1].material = this.mk.down;
  }
  // little lights floating over the prints of the trail you're on, one draw call for all of them
  makeLights() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), G = x.createRadialGradient(32, 32, 1, 32, 32, 31); G.addColorStop(0, 'rgba(255,255,255,1)'); G.addColorStop(0.42, 'rgba(255,255,255,1)'); G.addColorStop(0.52, 'rgba(255,255,255,.35)'); G.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = G; x.fillRect(0, 0, 64, 64);
    const N = 110, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setDrawRange(0, 1); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const L = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.5, map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false })); L.frustumCulled = false; L.visible = false; L.renderOrder = 2; this.lights = L; this.game.scene.add(L);
  }
  shine(pos) { // the nearest prints; fresher ones are brighter, blood is red
    const L = this.lights, S = this.game.animals.signs, now = this.game.time.total; if (!this.trail) { L.visible = false; return; }
    const q = S.items.filter((i) => i.aid === S.hot).map((i) => [Math.hypot(i.pos.x - pos.x, i.pos.z - pos.z), i]).filter((e) => e[0] > 1.2 && e[0] < 130).sort((a, b) => a[0] - b[0]), P = L.geometry.attributes.position, C = L.geometry.attributes.color; let n = 0, last = null;
    for (const [d, i] of q) { if (n >= P.count) break; if (d > 25 && last && i.pos.distanceToSquared(last) < 4) continue; last = i.pos; const k = clamp(1.15 - (now - i.t) / 240, 0.35, 1), b = i.blood; P.setXYZ(n, i.pos.x, i.pos.y + 0.8, i.pos.z); C.setXYZ(n, 1, b ? 0.03 : 0.2 + k * 0.25, b ? 0.02 : 0); n++; }
    P.needsUpdate = C.needsUpdate = true; L.geometry.setDrawRange(0, n); L.visible = n > 0;
  }
  get S() { const s = (this.game.stats.hunt ||= {}); s.best ||= {}; s.count ||= {}; s.legends ||= {}; s.xp ||= 0; s.longest ||= 0; return s; }
  rank() { let r = 0; for (let i = 0; i < RANKS.length; i++) if (this.S.xp >= RANKS[i][0]) r = i; return r; }
  steady() { return 1 - this.rank() * 0.05; } // a better hunter holds steadier
  xp(n, why) { const a = this.rank(); this.S.xp += Math.round(n); const b = this.rank(); if (b > a) { this.game.ui.note(`⭐ New hunter rank: ${RANKS[b][1]}! You hold the rifle steadier now.`, 'good'); this.game.audio?.cash?.(); } }

  // ------------------------------------------------------------ following a trail
  follow(aid, why = '') {
    const g = this.game, a = g.animals.list.find((q) => q.id === aid); if (!a) { g.ui.note('This trail has gone cold.', 'info'); return false; }
    if (a.dead && a.harvested) return false; this.trail = { a, until: performance.now() + (240 + this.rank() * 40) * 1000 }; g.animals.signs.glow(aid); if (why) g.ui.note(why, 'good'); this.hintT = 0; return true;
  }
  drop(msg) { if (!this.trail) return; this.trail = null; this.game.animals.signs.glow(0); if (msg) this.game.ui.note(msg, 'info'); }
  // ------------------------------------------------------------ binoculars: rest them on an animal and it gets marked
  look(dt, o, dir, zoom) {
    const g = this.game; let best = null, bs = Math.max(0.006, 0.075 / zoom); for (const a of g.animals.list) { if (!a.model.visible || a.dead && a.harvested) continue; const v = a.eyePos.setY(a.pos.y + a.S.q.height * a.scale * 0.85).sub(o), d = v.length(); if (d > 800) continue; const ang = v.angleTo(dir) - a.S.q.len * a.scale * 0.4 / d; if (ang < bs) { bs = ang; best = a; } }
    if (best !== this.lookAt) { this.lookAt = best; this.lookT = 0; this.lookOk = false; } if (!best) return null; this.lookT -= dt; if (this.lookT <= 0) { this.lookT = 0.3; const t = g.physics.segment(o, best.eyePos, { trees: true, terrain: true }); this.lookOk = t === null || t > 0.96; }
    if (!this.lookOk) return null; if (!best.spotted || best.spotted < performance.now()) { best.stare = (best.stare || 0) + dt; if (best.stare > 0.6) { best.stare = 0; best.spotted = performance.now() + 300000; g.audio?.click(); if (!best.dead) g.ui.note(`Marked: ${best.label()}. It's on your map now.`, 'good'); } } return best;
  }
  describe(a) { const m = a.legend ? null : medalOf(a.quality), d = Math.round(a.pos.distanceTo(this.game.player.pos)); return `${esc(a.label())}${a.dead ? ' (down)' : ` · ~${Math.round(a.kg * 2.2)} lb · about ${Math.round(d / 10) * 10} m`}${a.legend ? ' · <b style="color:#ffd23a">★ LEGEND</b>' : m ? ` · <b style="color:${m[3]}">${m[0]} medal size</b>` : ''}`; }

  // ------------------------------------------------------------ the shot card
  shot(hit, weapon) {
    const a = hit.animal; if (a.bird) return; const Z = ZONES[hit.zone] || ZONES.flesh, dist = Math.round(hit.dist), good = Z[1] >= 2; this.S.shots = (this.S.shots || 0) + 1; if (good) this.S.vital = (this.S.vital || 0) + 1;
    const cv = this.draw(a, hit.rest); this.card.innerHTML = `<b class="${good ? 'good' : 'poor'}">${Z[0]}</b><span>${'★'.repeat(Z[1])}${'☆'.repeat(3 - Z[1])} · ${dist} m</span>`; this.card.appendChild(cv); const p = document.createElement('small'); p.textContent = Z[2]; this.card.appendChild(p); this.card.classList.remove('hidden'); clearTimeout(this._card); this._card = setTimeout(() => this.card.classList.add('hidden'), 8000);
    if (!a.dead) this.follow(a.id);
  }
  draw(a, rest) {
    const c = document.createElement('canvas'); c.width = 300; c.height = 170; const x = c.getContext('2d'), s = sideView(a.species, a.points ? a.antlerScale : 0), k = Math.min(280 / (s.z1 - s.z0), 150 / (s.y1 - s.y0)), X = (z) => 150 + (z - (s.z0 + s.z1) / 2) * k, Y = (y) => 160 - (y - s.y0) * k;
    x.fillStyle = '#e9e2d0'; x.beginPath(); for (const T of s.tris) for (let i = 0; i < T.i.length; i += 3) for (let q = 0; q < 3; q++) { const v = T.i[i + q] * 3; x[q ? 'lineTo' : 'moveTo'](X(T.p[v + 2]), Y(T.p[v + 1])); }
    x.fill(); x.strokeStyle = '#e9e2d0'; x.lineWidth = 0.8; x.stroke();
    x.fillStyle = 'rgba(60,170,80,.55)'; x.strokeStyle = '#2c8a40'; x.lineWidth = 2.5; x.beginPath(); x.ellipse(X(s.body.z + s.L * 0.28), Y(s.body.y - s.G * 0.05), s.L * 0.12 * k, s.G * 0.55 * k, 0, 0, 7); x.fill(); x.stroke();
    if (rest) { const px = X(rest.z), py = Y(rest.y); x.strokeStyle = '#fff'; x.lineWidth = 6; const cross = () => { x.beginPath(); x.arc(px, py, 7, 0, 7); x.moveTo(px - 13, py); x.lineTo(px + 13, py); x.moveTo(px, py - 13); x.lineTo(px, py + 13); x.stroke(); }; cross(); x.strokeStyle = '#e8501e'; x.lineWidth = 3; cross(); }
    return c;
  }
  // ------------------------------------------------------------ it's down / it's tagged
  down(a) {
    const g = this.game; if (diff(g).sense < 1) a.spotted = performance.now() + 1e7; const m = a.legend ? null : medalOf(a.quality); a.flat = true;
    if (a.legend) { g.ui.subtitle(`★ YOU GOT ${a.legend.name.toUpperCase()}! ★`, 7); g.audio?.cash?.(); } else if (m) g.ui.subtitle(`${m[4]} ${m[0]} medal ${a.label()}!`, 5);
  }
  bag(a) {
    const g = this.game, S = this.S, legal = a.processed?.legal !== false && !(a.killInfo?.viol?.length); if (!legal) return; const sp = a.species, dist = a.killInfo?.dist || 0, m = medalOf(a.quality), b = S.best[sp];
    S.count[sp] = (S.count[sp] || 0) + 1; if (dist > S.longest) { S.longest = dist; S.longestWhat = a.label(); }
    if (!b || a.quality > b.q) { const old = b ? medalOf(b.q)?.[2] || 0 : 0; S.best[sp] = { q: Math.round(a.quality), kg: a.kg, name: a.label(), dist, date: g.time.dateStr(), legend: a.legend?.id }; if (m && !a.legend && m[2] > old) { g.economy.earn(m[2], `${m[0]} medal`); g.ui.note(`${m[4]} New record! Your best ${SPECIES[sp].name.toLowerCase()} yet, a ${m[0]} medal. The Big Game Board pays you ${fmtMoney(m[2])}.`, 'good'); } else if (b) g.ui.note(`New personal best ${SPECIES[sp].name.toLowerCase()}!`, 'good'); }
    if (a.legend) { S.legends[a.legend.id] = { day: Math.floor(g.time.total / 1440), n: (S.legends[a.legend.id]?.n || 0) + 1 }; g.economy.earn(a.legend.prize, a.legend.name); g.ui.note(`★ LEGEND: you got ${a.legend.name}! Greg's Wall of Legends pays you ${fmtMoney(a.legend.prize)}.`, 'good'); this.xp(400); }
    this.xp(15 + clamp(a.quality, 0, 100) * 0.35 + (dist > 150 ? 10 : 0) + (a.hits === 1 ? 10 : 0));
  }
  // ------------------------------------------------------------ the legends
  open(L) { const r = this.S.legends[L.id], day = Math.floor(this.game.time.total / 1440); return !r || day - r.day >= 14; }
  where(L) { const g = this.game, day = Math.floor(g.time.total / 1440), i = (day + LEGENDS.indexOf(L)) % L.spots.length, key = L.id + i; const W = (this._where ||= {}); if (W[key]) return W[key]; // a good bit of habitat close to the spot on paper
    let best = null, bs = -1; for (let k = 0; k < 40; k++) { const a = k * 2.4, d = Math.sqrt(k) * 24, x = L.spots[i][0] + Math.sin(a) * d, z = L.spots[i][1] + Math.cos(a) * d, r = g.terrain.roadNear(x, z), s = g.animals.habitatScore(L.species, x, z) - d / 200 - (r && r.d < 40 ? 2 : 0) + (g.terrain.waterDepth(x, z) > 0 ? -9 : 0); if (s > bs || !best) { bs = s; best = { x, z }; } } return (W[key] = best); }
  legends(p) {
    const g = this.game; if ((g.regions?.at || 'A') !== 'A') return;
    for (const L of LEGENDS) {
      let a = this.live[L.id]; if (a && (!g.animals.list.includes(a) || a.harvested)) a = this.live[L.id] = null; a ||= this.live[L.id] = g.animals.list.find((q) => q.legend === L) || null; if (a || !this.open(L)) continue;
      const w = this.where(L); if (Math.hypot(w.x - p.x, w.z - p.z) > 420) continue; if (Math.hypot(w.x - p.x, w.z - p.z) < 90) continue; // never pops up in front of you
      this.live[L.id] = g.animals.spawnLegend(L, new THREE.Vector3(w.x, 0, w.z), p); g.ui.note(`★ Something big has been through here. ${L.name} is close! Look for the gold star with your binoculars, or find its tracks.`, 'good'); g.audio?.animal('hoof', null, 0.6);
    }
  }
  drawMarks(x, P, s) { // on the maps
    const g = this.game, now = performance.now(); if ((g.regions?.at || 'A') === 'A') for (const L of LEGENDS) if (this.open(L)) { const w = this.where(L), q = P(w), r = Math.abs(P({ x: w.x + 130, z: w.z }).x - q.x); x.fillStyle = 'rgba(255,205,50,.22)'; x.strokeStyle = 'rgba(200,140,0,.9)'; x.lineWidth = 2; x.beginPath(); x.arc(q.x, q.y, r, 0, 7); x.fill(); x.stroke(); x.font = `800 ${Math.round(13 * s)}px Barlow Condensed, sans-serif`; x.textAlign = 'center'; x.lineWidth = 3 * s; x.strokeStyle = 'rgba(255,255,255,.9)'; x.strokeText(`★ ${L.name}`, q.x, q.y); x.fillStyle = '#8a5a00'; x.fillText(`★ ${L.name}`, q.x, q.y); }
    for (const a of g.animals.list) if (a.spotted > now && !a.harvested) { const q = P(a.pos); x.fillStyle = a.dead ? '#fff' : a.legend ? '#ffd23a' : '#ff8a2a'; x.strokeStyle = '#111'; x.lineWidth = 1.5; x.beginPath(); x.arc(q.x, q.y, 4.5 * s, 0, 7); x.fill(); x.stroke(); }
  }
  // ------------------------------------------------------------ every frame
  update(dt) {
    const g = this.game, p = g.player, pos = p.vehicle ? p.vehicle.pos : p.pos, now = performance.now();
    this.legT -= dt; if (this.legT <= 0) { this.legT = 2; this.legends(pos); }
    // markers
    let n = [0, 0, 0]; const free = this.marks.slice(); for (const s of free) s.visible = false; let i = 0; if (!g.killcam?.busy && !g.photos?.on) for (const a of g.animals.list) { if (!(a.spotted > now) || a.harvested || i >= free.length) continue; const s = free[i++]; s.material = a.dead ? this.mk.down : a.legend ? this.mk.legend : this.mk.spot; s.visible = true; s.scale.setScalar(0.045 * g.camera.fov / 70); s.position.set(a.pos.x, a.pos.y + a.S.q.height * a.scale * (a.dead ? 0.9 : 1.75) + 0.4, a.pos.z); }
    this.hintT -= dt; if (this.hintT > 0) return; this.hintT = 0.3; this.shine(pos); const T = this.trail; let txt = '';
    if (T) {
      const a = T.a, d = a.pos.distanceTo(pos); if (!g.animals.list.includes(a) || a.harvested) this.drop(a.harvested ? '' : 'The trail has gone cold.'); else if (now > T.until && !a.wound && !a.dead) this.drop('You\'ve lost the trail. Look for fresh tracks.');
      else if (d < 14 && a.dead) this.drop('There it is!'); else { const turn = wrapAngle(Math.atan2(a.pos.x - pos.x, a.pos.z - pos.z) - (p.yaw + Math.PI)); txt = `<i style="transform:rotate(${(-turn * 180 / Math.PI).toFixed(0)}deg)">▲</i><b>${a.wound ? '🩸' : '🐾'} ${esc(a.dead ? 'It\'s down!' : a.legend ? a.legend.name : a.S.name)}</b><span>${dirTo(pos, a.pos)} · ${d < 60 ? 'very close, go quiet' : `about ${Math.round(d / 25) * 25} m`}</span>`; }
    } else if (!p.vehicle && !g.modal && p.speed < 6) { const s = g.animals.signs.nearest(pos, 3.2), a = s?.aid && g.animals.list.find((q) => q.id === s.aid && !q.dead); if (a) txt = `<b>🐾 ${esc(a.legend ? 'Huge' : SPECIES[s.species].name)} tracks</b><span>press <kbd>F</kbd> to follow</span>`; }
    if (txt !== this._txt) { this._txt = txt; this.hud.innerHTML = txt; } this.hud.classList.toggle('hidden', !txt || !!g.modal);
  }
  // ------------------------------------------------------------ the page in your pack (Tab)
  html() {
    const S = this.S, r = this.rank(), nx = RANKS[r + 1], pct = nx ? Math.round((S.xp - RANKS[r][0]) / (nx[0] - RANKS[r][0]) * 100) : 100;
    const leg = LEGENDS.map((L) => { const got = S.legends[L.id]; return `<div class="card"><b style="color:#ffd23a">★ ${L.name}</b> <span class="tag ${got ? 'on' : ''}">${got ? 'Got it' : fmtMoney(L.prize)}</span><p class="muted" style="margin:6px 0 0">${esc(L.tell)}${got && !this.open(L) ? ' Another one is bound to turn up in a couple of weeks.' : ''}</p></div>`; }).join('');
    const rec = Object.entries(SPECIES).filter(([k]) => k !== 'grizzly').map(([k, s]) => { const b = S.best[k], m = b && !b.legend ? medalOf(b.q) : null; return `<div class="row"><div><b>${s.name}</b><small>${b ? `${esc(b.name)} · ${b.kg} kg${b.dist ? ` · ${b.dist} m` : ''} · ${esc(b.date)}` : 'None yet'}</small></div><span class="tag" ${m ? `style="color:${m[3]}"` : ''}>${b ? (b.legend ? '★ Legend' : m ? `${m[4]} ${m[0]}` : 'No medal') : '—'}${S.count[k] ? ` · ${S.count[k]}` : ''}</span></div>`; }).join('');
    return `<div class="row"><div><b style="font-size:20px">${RANKS[r][1]}</b><small>${S.xp} points${nx ? ` · next: ${nx[1]} at ${nx[0]}` : ' · top rank!'} · longest shot ${S.longest} m · ${S.shots ? Math.round((S.vital || 0) / S.shots * 100) : 0}% good hits</small><div style="height:8px;background:rgba(255,255,255,.12);border-radius:4px;margin-top:6px"><i style="display:block;height:100%;width:${pct}%;background:#e8772e;border-radius:4px"></i></div></div></div>
      <div class="sec">LEGENDS (the gold circles on your map)</div><div class="grid3">${leg}</div><div class="sec">RECORD BOOK</div><div class="list">${rec}</div>`;
  }
}
