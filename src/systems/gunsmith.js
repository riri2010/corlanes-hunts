// Custom rifles: pick a model at Greg's gun counter, then a calibre, a stock finish / paint job, a scope,
// and (for an upcharge) a Ballistix custom yardage turret. Every rifle you build becomes its own item
// (ITEMS['cg_…']) so the rest of the game (inventory, ammo, locker, saves) treats it like any other gun.
//
// Scoped custom rifles are zeroed at 100 yards and have real turrets: press T while holding one to look
// at the elevation turret, T again for windage, T again to put your eye back behind the scope. Scroll to
// dial. A plain turret clicks in 1/4 MOA. A Ballistix turret is engraved in yards for your exact load,
// so you range the animal, dial the number, and hold dead on.
import * as THREE from 'three';
import { ITEMS } from '../data/items.js';
import { fmtMoney, esc } from '../core/utils.js';
import { makeItemModel } from '../data/itemModels.js';

const YD = 0.9144;
const MOA = Math.PI / (180 * 60); // one minute of angle in radians
const CLICK = 0.25; // MOA per click on a standard turret

// ---- data ---------------------------------------------------------------------------------------------
// drag: air resistance relative to an average hunting bullet (lower = flatter at long range)
export const CALIBRES = {
  '22lr': { name: '.22 LR', ammo: 'ammo_22lr', vel: 380, energy: 0.12, recoil: 0.012, drag: 1.8, range: 320, fall: 450, price: 0, snd: 'small', noise: 0.35, maxYd: 200, note: 'Small game only.' },
  '243': { name: '.243 Win', ammo: 'ammo_243', vel: 900, energy: 0.6, recoil: 0.025, drag: 1.0, price: 0, maxYd: 600, note: 'Coyotes and deer. Too light for moose or elk.' },
  '65cm': { name: '6.5 Creedmoor', ammo: 'ammo_65cm', vel: 880, energy: 0.85, recoil: 0.035, drag: 0.75, price: 100, maxYd: 1000, note: 'Very flat, mild recoil. Marginal on moose.' },
  '3030': { name: '.30-30 Win', ammo: 'ammo_3030', vel: 700, energy: 0.75, recoil: 0.04, drag: 1.6, range: 500, fall: 700, price: 0, maxYd: 300, note: 'Brush gun. Deer and black bear inside 150 m.' },
  '308': { name: '.308 Win', ammo: 'ammo_308', vel: 820, energy: 0.9, recoil: 0.045, drag: 1.0, price: 50, maxYd: 800, note: 'Do-it-all deer, bear and elk round.' },
  '3006': { name: '.30-06 Springfield', ammo: 'ammo_3006', vel: 860, energy: 1.0, recoil: 0.05, drag: 0.95, price: 75, maxYd: 800, note: 'The classic moose and elk cartridge.' },
  '7mm': { name: '7mm Rem Mag', ammo: 'ammo_7mm', vel: 930, energy: 1.2, recoil: 0.07, drag: 0.8, price: 150, mag: 3, maxYd: 1000, note: 'Flat-shooting magnum for elk and moose.' },
  '300wm': { name: '.300 Win Mag', ammo: 'ammo_300wm', vel: 900, energy: 1.35, recoil: 0.08, drag: 0.85, price: 200, mag: 3, maxYd: 1000, note: 'Hard-hitting long-range magnum. Kicks hard.' },
};

export const MODELS = {
  classic: { name: 'Corlanes Classic', kind: 'Bolt-Action', price: 849, w: 3.6, mag: 4, cycle: 1.15, cals: ['243', '65cm', '308', '3006', '7mm', '300wm'], style: 'classic', finish: 'walnut',
    desc: 'A traditional bolt gun with a full-length stock. Greg\'s first pick for somebody\'s first big-game rifle.' },
  ridgeline: { name: 'Ridgeline Lightweight', kind: 'Mountain Bolt-Action', price: 1199, w: 2.8, mag: 4, cycle: 1.1, recoilMul: 1.2, cals: ['243', '65cm', '308', '3006', '7mm'], style: 'mountain', finish: 'black',
    desc: 'Skinny barrel, carbon stock, under three kilos. Made for climbing after sheep and mule deer. Kicks a bit more.' },
  precision: { name: 'Northern Precision', kind: 'Chassis Rifle', price: 1899, w: 5.0, mag: 5, cycle: 0.95, recoilMul: 0.75, cals: ['65cm', '308', '7mm', '300wm'], style: 'chassis', finish: 'black',
    desc: 'Heavy barrel in an aluminium chassis with an adjustable cheek riser. Soaks up recoil and holds still for the long shots.' },
  brushbuster: { name: 'Brushbuster', kind: 'Lever-Action', price: 899, w: 3.2, mag: 6, cycle: 0.55, lever: true, cals: ['3030', '308'], style: 'lever', finish: 'walnut',
    desc: 'Fast-handling lever gun for thick bush. Quick follow-up shots, looks good with iron sights or a low scope.' },
  plinker: { name: 'Plinker', kind: '.22 Semi-Auto', price: 329, w: 2.4, mag: 10, cycle: 0.2, cals: ['22lr'], style: 'rimfire', finish: 'black', semi: true,
    desc: 'Cheap, quiet and fun. Grouse, rabbits, squirrels and tin cans.' },
};

// stock = stock / paint colour, metal = barrel & action, camo = patterned paint job
export const FINISHES = {
  walnut: { name: 'Oiled Walnut', stock: 0x6b4426, metal: 0x2b2d30, price: 0 },
  black: { name: 'Black Synthetic', stock: 0x1e1f21, metal: 0x2a2c2e, price: 0 },
  laminate: { name: 'Grey Laminate & Stainless', stock: 0x6e6a64, metal: 0xb4b8bc, price: 229 },
  odgreen: { name: 'OD Green Cerakote', stock: 0x4b5320, metal: 0x3a3f22, price: 149 },
  tan: { name: 'Desert Tan Cerakote', stock: 0xb59b6b, metal: 0x8f7a55, price: 149 },
  bronze: { name: 'Burnt Bronze Cerakote', stock: 0x232323, metal: 0x8c5a2b, price: 199 },
  camo: { name: 'Timber Camo Dip', stock: 0x5b5236, metal: 0x2e2e28, camo: ['#5b5236', '#3b3a26', '#7a6a48', '#2a2a1e'], price: 249 },
  snowcamo: { name: 'Arctic Camo Dip', stock: 0xdcdcd4, metal: 0xc8c8c0, camo: ['#e6e6de', '#b8bab4', '#8a8e88', '#f4f4f0'], price: 249 },
  blaze: { name: 'Blaze Orange', stock: 0xff6a00, metal: 0x2a2c2e, price: 149 },
  ruby: { name: 'Candy Apple Red', stock: 0x9a1414, metal: 0x2a2c2e, price: 199 },
};

export const SCOPES = {
  iron: { name: 'Iron sights', zoom: [1, 1], price: 0, len: 0, bell: 0 },
  s27: { name: 'Corlanes 2-7x33', zoom: [2, 7], price: 229, len: 0.26, bell: 0.024 },
  s39: { name: 'Northland 3-9x40', zoom: [3, 9], price: 349, len: 0.3, bell: 0.028 },
  s412: { name: 'Northland 4-12x44', zoom: [4, 12], price: 549, len: 0.32, bell: 0.03 },
  s315: { name: 'Summit 3-15x50', zoom: [3, 15], price: 899, len: 0.34, bell: 0.034 },
  s416: { name: 'Summit 4-16x50', zoom: [4, 16], price: 999, len: 0.35, bell: 0.034 },
  s525: { name: 'Longshot 5-25x56', zoom: [5, 25], price: 1599, len: 0.38, bell: 0.038 },
};

export const BALLISTIX = { name: 'Ballistix Custom Yardage Turret', price: 289,
  desc: 'Riley cuts every Ballistix turret by hand to your rifle\'s exact load. The elevation dial is engraved in yards: range it, dial it, hold dead on.' };

// ---- ballistics (must match Hunting.ballistic) --------------------------------------------------------
const STEP = 1 / 400;
export function dropAt(def, distM, angle) { // height of the bullet (m) relative to the line of sight when it has travelled distM
  const drag = 1 - 0.0009 * (def.drag ?? 1);
  let x = 0, y = 0, vx = Math.cos(angle) * def.vel, vy = Math.sin(angle) * def.vel;
  for (let i = 0; i < 20000 && x < distM; i++) { vy -= 9.8 * STEP; vx *= drag; vy *= drag; x += vx * STEP; y += vy * STEP; if (vx < 1) return -1e3; }
  return y;
}
// launch angle (radians, above the line of sight) that puts the bullet on the crosshair at distM
export function angleFor(def, distM) {
  const key = def.vel + '_' + (def.drag ?? 1) + '_' + Math.round(distM);
  angleFor.cache ??= new Map(); if (angleFor.cache.has(key)) return angleFor.cache.get(key);
  let a = 0; for (let k = 0; k < 4; k++) a -= dropAt(def, distM, a) / distM;
  angleFor.cache.set(key, a); return a;
}

// the angle the gun in your hands throws the bullet at, above where you're looking: its zero plus whatever is dialled
// (off-the-shelf rifles with a scope come sighted in at 100 yards)
export function launchAngle(g, id) { const d = ITEMS[id]; return d.custom ? g.gunsmith.aimOffsets(id).up : d.zoom[1] > 1 ? angleFor(d, 100 * YD) : 0; }

// ---- builds & items -----------------------------------------------------------------------------------
export function buildPrice(b) {
  const m = MODELS[b.model]; return m.price + (CALIBRES[b.cal]?.price || 0) + (FINISHES[b.finish]?.price || 0) + (SCOPES[b.scope]?.price || 0) + (b.ballistix && b.scope !== 'iron' ? BALLISTIX.price : 0);
}
export function buildDef(b) {
  const m = MODELS[b.model], c = CALIBRES[b.cal], f = FINISHES[b.finish], s = SCOPES[b.scope]; const ballistix = !!b.ballistix && b.scope !== 'iron';
  const mag = m.lever ? (b.cal === '3030' ? 6 : 5) : m.semi ? m.mag : (c.mag ?? m.mag);
  return {
    name: `${m.name} ${c.name}, ${s.name}, ${f.name}${ballistix ? ', Ballistix' : ''}`, cat: 'weapon', price: buildPrice(b), w: +(m.w + (s.len ? 0.5 : 0)).toFixed(1),
    model: 'rifle', style: m.style, color: f.stock, metal: f.metal, camo: f.camo || null, scopeKey: b.scope, scopeLen: s.len, scopeBell: s.bell, ballistix,
    wtype: 'rifle', sub: 'Rifle', ammo: c.ammo, mag, vel: c.vel, energy: c.energy, drag: c.drag, recoil: +(c.recoil * (m.recoilMul || 1)).toFixed(3),
    zoom: s.zoom, noScope: b.scope === 'iron', lever: !!m.lever, cycle: m.cycle, range: c.range, fall: c.fall, snd: c.snd, noise: c.noise,
    after: m.semi ? 'none' : undefined, reloadT: m.semi ? 1.8 : undefined, custom: true, zeroYd: 100, maxYd: c.maxYd,
    desc: `Custom ${m.kind.toLowerCase()} in ${c.name}. ${s.zoom[1] > 1 ? `${s.name} scope, zeroed at 100 yards${ballistix ? ', with a Ballistix yardage turret cut for this load' : ', 1/4 MOA turrets'}.` : 'Iron sights.'} ${c.note}`,
  };
}

export class Gunsmith {
  constructor(game) {
    this.game = game; this.builds = {}; this.n = 0; this.mode = null; // turret view: null | 'elev' | 'wind'
    this.el = document.createElement('canvas'); this.el.id = 'turretView'; this.el.width = 520; this.el.height = 300; this.el.className = 'hidden';
    document.getElementById('hud').appendChild(this.el);
    this.hudEl = document.createElement('div'); this.hudEl.id = 'dialHud'; this.hudEl.className = 'hidden'; document.getElementById('hud').appendChild(this.hudEl);
  }
  // a line of text under the scope picture: what the turrets are set to
  hud(id, scoped) {
    const show = !!(scoped && this.canDial(id) && !this.mode); this.hudEl.classList.toggle('hidden', !show); if (!show) return;
    const t = `${ITEMS[id].ballistix ? 'BALLISTIX ' : ''}ELEV ${this.elevText(id)} · WIND ${this.windText(id)} · T to dial`; if (this.hudEl.textContent !== t) this.hudEl.textContent = t;
  }
  register(id, b) { this.builds[id] = b; b.dial ??= { elev: 0, wind: 0 }; ITEMS[id] = buildDef(b); return id; }
  create(b) { this.n++; let id; do { id = 'cg_' + Date.now().toString(36) + this.n; } while (ITEMS[id]); return this.register(id, { ...b, dial: { elev: 0, wind: 0 } }); }
  serialize() { return { n: this.n, builds: this.builds }; }
  load(d) { this.n = d?.n || 0; this.builds = {}; for (const [id, b] of Object.entries(d?.builds || {})) this.register(id, b); this.mode = null; }
  reset() { this.builds = {}; this.mode = null; }
  ids() { return Object.keys(this.builds); }

  // ---- dialling -------------------------------------------------------------------------------------
  canDial(id) { const d = ITEMS[id]; return !!(d?.custom && !d.noScope); }
  // the extra launch angles for a shot: zero (100 yd) + elevation dial, and windage (positive = right)
  aimOffsets(id) {
    const d = ITEMS[id], b = this.builds[id]; if (!d?.custom) return { up: 0, right: 0 };
    let up = angleFor(d, d.zeroYd * YD); if (d.noScope || !b) return { up, right: 0 };
    up += this.elevAngle(id); return { up, right: b.dial.wind * CLICK * MOA };
  }
  elevAngle(id) { // dial (above the 100 yd zero) in radians
    const d = ITEMS[id], b = this.builds[id]; if (!b) return 0;
    if (d.ballistix) return b.dial.elev <= d.zeroYd ? 0 : angleFor(d, b.dial.elev * YD) - angleFor(d, d.zeroYd * YD);
    return b.dial.elev * CLICK * MOA;
  }
  elevText(id) { const d = ITEMS[id], b = this.builds[id]; if (!b) return ''; if (d.ballistix) return `${Math.max(d.zeroYd, b.dial.elev)} yd`; return `${(b.dial.elev * CLICK).toFixed(2)} MOA`; }
  windText(id) { const b = this.builds[id]; if (!b) return ''; const w = b.dial.wind * CLICK; return w === 0 ? '0 MOA' : `${Math.abs(w).toFixed(2)} MOA ${w > 0 ? 'R' : 'L'}`; }
  toggle(id) {
    if (!this.canDial(id)) { if (ITEMS[id]?.custom) this.game.ui.note('Iron sights have nothing to dial.', 'info'); else if (ITEMS[id]?.wtype === 'rifle') this.game.ui.note('This rifle\'s turrets are capped. Build a custom rifle at Corlanes to dial.', 'info'); this.mode = null; return; }
    this.mode = this.mode === null ? 'elev' : this.mode === 'elev' ? 'wind' : null; this.game.audio?.cloth();
  }
  close() { this.mode = null; this.el.classList.add('hidden'); this.hudEl.classList.add('hidden'); }
  scroll(id, ticks) { // one wheel notch = one click (a Ballistix elevation dial steps 25 yards a notch)
    const d = ITEMS[id], b = this.builds[id]; if (!b || !ticks) return; const dir = -Math.sign(ticks);
    if (this.mode === 'elev') {
      if (d.ballistix) b.dial.elev = Math.min(d.maxYd, Math.max(d.zeroYd, Math.max(d.zeroYd, b.dial.elev) + dir * 25));
      else b.dial.elev = Math.min(480, Math.max(0, b.dial.elev + dir)); // up to 120 MOA of travel
    } else if (this.mode === 'wind') b.dial.wind = Math.min(120, Math.max(-120, b.dial.wind + dir));
    this.game.audio?.click();
  }
  // draw the close-up of the turret: the knob seen side-on, engraved marks scrolling past an index line
  draw(id) {
    const show = this.mode && this.canDial(id) && this.game.playing && !this.game.modal; this.el.classList.toggle('hidden', !show); if (!show) return;
    const d = ITEMS[id], b = this.builds[id], x = this.el.getContext('2d'), W = this.el.width, H = this.el.height; const elev = this.mode === 'elev';
    x.clearRect(0, 0, W, H);
    // backdrop
    x.fillStyle = 'rgba(10,12,10,.86)'; x.beginPath(); x.roundRect(0, 0, W, H, 18); x.fill();
    x.fillStyle = '#d8d2bf'; x.font = '700 19px "Barlow Condensed", Arial'; x.textAlign = 'center';
    x.fillText(elev ? 'ELEVATION TURRET' : 'WINDAGE TURRET', W / 2, 30);
    // knob: a cylinder seen from the side, shaded
    const kx = 60, ky = 54, kw = W - 120, kh = 150; const metal = d.ballistix && elev ? ['#6b4a12', '#e0b04a', '#7a5414'] : ['#111', '#4a4d50', '#111'];
    const gr = x.createLinearGradient(kx, 0, kx + kw, 0); gr.addColorStop(0, metal[0]); gr.addColorStop(0.5, metal[1]); gr.addColorStop(1, metal[2]);
    x.fillStyle = gr; x.beginPath(); x.roundRect(kx, ky, kw, kh, 10); x.fill();
    // knurling at the top of the knob
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; for (let i = 0; i < kw; i += 7) { x.beginPath(); x.moveTo(kx + i, ky + 4); x.lineTo(kx + i + 5, ky + 30); x.stroke(); }
    // engraved scale: positions are angles on the knob; centre of the knob faces you
    const ticks = []; // [value, label|null, major]
    let cur;
    if (elev && d.ballistix) { cur = Math.max(d.zeroYd, b.dial.elev); for (let v = d.zeroYd; v <= d.maxYd; v += 25) ticks.push([v, v % 100 === 0 ? String(v / 100) : null, v % 100 === 0]); }
    else { cur = (elev ? b.dial.elev : b.dial.wind) * CLICK; const lo = elev ? 0 : -30, hi = elev ? 120 : 30; for (let v = lo; v <= hi + 1e-6; v += CLICK) { const r = Math.round(v * 100) / 100; ticks.push([r, Number.isInteger(r) ? String(Math.abs(r)) : null, Number.isInteger(r)]); } }
    const span = elev && d.ballistix ? 25 : CLICK; const px = elev && d.ballistix ? 46 : 18; // pixels between neighbouring marks at the centre
    x.save(); x.beginPath(); x.roundRect(kx, ky, kw, kh, 10); x.clip();
    for (const [v, lbl, major] of ticks) {
      const off = (v - cur) / span * px; const ang = off / (kw * 0.5); if (Math.abs(ang) > 1.45) continue; // wrap round the cylinder
      const sx = W / 2 + Math.sin(ang) * kw * 0.5; const fade = Math.cos(ang);
      x.globalAlpha = Math.max(0.15, fade); x.strokeStyle = d.ballistix && elev ? '#1a1206' : '#e8e4d6'; x.fillStyle = x.strokeStyle; x.lineWidth = major ? 3 : 1.6;
      x.beginPath(); x.moveTo(sx, ky + kh - 8); x.lineTo(sx, ky + kh - (major ? 50 : 32)); x.stroke();
      if (lbl) { x.font = `800 ${Math.round(26 * (0.6 + 0.4 * fade))}px "Barlow Condensed", Arial`; x.fillText(lbl, sx, ky + kh - 58); }
    }
    x.globalAlpha = 1;
    if (d.ballistix && elev) { x.fillStyle = '#1a1206'; x.font = '800 15px "Barlow Condensed", Arial'; x.fillText(`BALLISTIX · ${CALIBRES[this.builds[id].cal].name} · ×100 YD · CUT BY RILEY`, W / 2, ky + 52); }
    else { x.fillStyle = '#c9c4b2'; x.font = '700 14px "Barlow Condensed", Arial'; x.fillText(elev ? '1 CLICK = 1/4 MOA · UP ↑' : '1 CLICK = 1/4 MOA · L ← · → R', W / 2, ky + 52); }
    x.restore();
    // fixed index line on the scope body below the knob
    x.fillStyle = '#ff6a00'; x.beginPath(); x.moveTo(W / 2 - 9, ky + kh + 20); x.lineTo(W / 2 + 9, ky + kh + 20); x.lineTo(W / 2, ky + kh + 4); x.fill();
    x.fillStyle = '#f4efe1'; x.font = '800 26px "Barlow Condensed", Arial';
    x.fillText(elev ? this.elevText(id) : this.windText(id), W / 2, H - 46);
    x.fillStyle = '#a8a294'; x.font = '500 14px Barlow, Arial';
    x.fillText(`Scroll to dial · T for ${elev ? 'windage' : 'scope'}${this.game.weather ? ` · wind ${Math.round(this.game.weather.windSpeed)} km/h` : ''}`, W / 2, H - 20);
  }

  // ---- buying: model list, then the configurator -----------------------------------------------------
  defaults(model) { const m = MODELS[model]; return { model, cal: m.cals.includes('308') ? '308' : m.cals[0], finish: m.finish, scope: m.style === 'lever' ? 'iron' : m.style === 'rimfire' ? 's27' : m.style === 'chassis' ? 's416' : 's39', ballistix: false }; }
  modelCards() {
    return Object.entries(MODELS).map(([k, m]) => `<div class="row"><div><b>${esc(m.name)} <span class="muted">· ${esc(m.kind)}</span></b><small>${esc(m.desc)} Calibres: ${m.cals.map((c) => CALIBRES[c].name).join(', ')}.</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">from ${fmtMoney(m.price)}</span><button data-build="${k}">Build</button></div></div>`).join('');
  }
  openBuilder(model, back, b = this.defaults(model)) {
    const g = this.game, m = MODELS[model]; const shop = g.shop;
    const opt = (sel, k, label, price) => `<button class="gs-opt ${sel ? 'on' : ''}" data-k="${k}">${esc(label)}${price ? `<small>+${fmtMoney(price)}</small>` : ''}</button>`;
    const cal = m.cals.map((k) => opt(b.cal === k, 'cal:' + k, CALIBRES[k].name, CALIBRES[k].price)).join('');
    const fin = Object.entries(FINISHES).map(([k, f]) => `<button class="gs-opt gs-sw ${b.finish === k ? 'on' : ''}" data-k="finish:${k}"><i style="background:${f.camo ? `repeating-linear-gradient(35deg,${f.camo.join(' 0 6px,')} 0 6px)` : '#' + f.stock.toString(16).padStart(6, '0')};border-color:#${f.metal.toString(16).padStart(6, '0')}"></i>${esc(f.name)}${f.price ? `<small>+${fmtMoney(f.price)}</small>` : ''}</button>`).join('');
    const sc = Object.entries(SCOPES).map(([k, s]) => opt(b.scope === k, 'scope:' + k, s.name, s.price)).join('');
    const total = buildPrice(b), tax = Math.round(total * 1.05 * 100) / 100; const c = CALIBRES[b.cal];
    shop.endInspect(); this.preview(b);
    document.getElementById('panel').classList.add('inspect');
    g.ui.panel(`<div class="pbox gs"><div class="phead"><h2>${esc(m.name)} · Build your rifle</h2><span class="price">${fmtMoney(total)}</span></div><div class="pbody">
      <div class="sec">CALIBRE</div><div class="gs-row">${cal}</div><p class="muted gs-note">${esc(c.note)} Ammo: ${esc(ITEMS[c.ammo].name)}.</p>
      <div class="sec">STOCK FINISH / PAINT JOB</div><div class="gs-row">${fin}</div>
      <div class="sec">SCOPE</div><div class="gs-row">${sc}</div>
      <div class="sec">UPGRADE</div>
      <label class="gs-bx ${b.scope === 'iron' ? 'off' : ''}"><input type="checkbox" data-bx ${b.ballistix && b.scope !== 'iron' ? 'checked' : ''} ${b.scope === 'iron' ? 'disabled' : ''}><span><b>${BALLISTIX.name}</b> <span class="price">+${fmtMoney(BALLISTIX.price)}</span><small>${esc(BALLISTIX.desc)}${b.scope === 'iron' ? ' Needs a scope.' : ''}</small></span></label>
      <p class="muted" style="margin-top:10px">Drag the rifle to turn it · Scoped rifles come zeroed at 100 yards. Hold the rifle and press <b>T</b> to dial the turrets.</p></div>
      <div class="pfoot"><span class="muted" style="margin-right:auto">${fmtMoney(tax)} incl. GST · you have ${fmtMoney(g.economy.money)}</span><button data-back>Back</button><button class="primary" data-buy>Buy rifle</button></div></div>`, (el) => {
      el.querySelectorAll('[data-k]').forEach((btn) => btn.onclick = () => { const [k, v] = btn.dataset.k.split(':'); this.openBuilder(model, back, { ...b, [k]: v }); });
      el.querySelector('[data-bx]').onchange = (e) => this.openBuilder(model, back, { ...b, ballistix: e.target.checked });
      el.querySelector('[data-back]').onclick = () => { this.endPreview(); shop.openGunCounter(back); };
      el.querySelector('[data-buy]').onclick = () => {
        if (!g.economy.spend(tax, m.name + ' rifle')) return;
        const id = this.create(b); this.endPreview(); shop.give(id); g.audio?.cash(); g.ui.close();
        g.ui.note(`Bought ${ITEMS[id].name} (${fmtMoney(tax)} incl. GST). Press 1–9 (or [ and ]) to equip.`, 'good');
        g.ui.subtitle(b.ballistix && b.scope !== 'iron' ? 'Greg: Riley\'s turret on that one. Range it, dial the number, hold dead on. Can\'t miss.' : 'Greg: She\'s zeroed at a hundred yards. Go put some rounds through her at the range.', 5);
        if (!g.inventory.weapon) g.inventory.equip(id);
      };
    }, () => this.endPreview());
  }
  // the rifle you're building floats in front of the camera, like inspecting shelf items
  preview(b) {
    const g = this.game; ITEMS.cg_preview = buildDef(b); const keep = this.pv?.rotation.clone();
    this.endPreview(); const view = makeItemModel('cg_preview');
    const box = new THREE.Box3().setFromObject(view); const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const pivot = new THREE.Group(); view.position.sub(c); pivot.add(view); pivot.scale.setScalar(0.3 / Math.max(size.x, size.y, size.z)); pivot.position.set(-0.17, 0.0, -0.55);
    if (keep) pivot.rotation.copy(keep); else pivot.rotation.set(0.2, -1.25, 0);
    view.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 5; } });
    g.camera.add(pivot); this.pv = pivot; g.shop.inspecting = { id: 'cg_preview', view: pivot, shelf: null, gunsmith: true };
  }
  endPreview() { if (this.pv) { this.game.camera.remove(this.pv); this.pv = null; } if (this.game.shop.inspecting?.gunsmith) this.game.shop.inspecting = null; document.getElementById('panel').classList.remove('inspect'); }
}
