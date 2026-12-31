// HUD, notifications, modal panels, dialogue, inventory, containers, map, pause menu.
import * as THREE from 'three';
import { ITEMS, LICENSES, itemDef, itemName, itemWeight } from '../data/items.js';
import { POIS } from '../world/layout.js';
import { OX, B_PORTAL } from '../world/dunes/layout.js';
import { CX, PITCH } from '../world/edmonton/layout.js';
import { district } from '../world/edmonton/city.js';
import { fmtMoney, esc, clamp } from '../core/utils.js';
import { makeItemModel } from '../data/itemModels.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(game) {
    this.game = game; this.notes = []; this.modalStack = 0; this.onClose = null;
    $('binos').innerHTML = `<svg width="100%" height="100%" preserveAspectRatio="none" style="position:absolute;inset:0"><defs><mask id="bm"><rect width="100%" height="100%" fill="white"/><circle cx="38%" cy="50%" r="27vmin" fill="black"/><circle cx="62%" cy="50%" r="27vmin" fill="black"/></mask></defs><rect width="100%" height="100%" fill="black" mask="url(#bm)"/></svg><div class="binoInfo" id="binoInfo"></div>`;
    let strip = ''; const marks = ['N', '15', '30', 'NE', '60', '75', 'E', '105', '120', 'SE', '150', '165', 'S', '195', '210', 'SW', '240', '255', 'W', '285', '300', 'NW', '330', '345'];
    for (let k = 0; k < 3; k++) for (const m of marks) strip += `<span class="${/^[NSEW]+$/.test(m) ? 'c' : ''}">${m}</span>`;
    $('compassStrip').innerHTML = strip;
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.isOpen()) { e.preventDefault(); this.close(); } });
  }
  isOpen() { return !$('panel').classList.contains('hidden') || !$('dialogue').classList.contains('hidden'); }
  note(msg, kind = '') {
    const el = document.createElement('div'); el.className = 'note ' + kind; el.textContent = msg; $('notes').prepend(el);
    while ($('notes').children.length > 5) $('notes').lastChild.remove();
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 700); }, 5200 + msg.length * 30);
  }
  subtitle(text, dur = 4) { const el = $('subtitle'); el.textContent = text; el.classList.remove('hidden'); clearTimeout(this._sub); this._sub = setTimeout(() => el.classList.add('hidden'), dur * 1000); }
  setPrompt(t) { const el = $('prompt'); if (!t) { el.classList.add('hidden'); return; } el.classList.remove('hidden'); el.innerHTML = t.replace(/\[([A-Z0-9]+)\]/g, '<kbd>$1</kbd>'); }
  openPhone() { // P: your phone. Call Dale to haul a vehicle or horse, or the feed store for cattle.
    const g = this.game; if (this.isOpen() || g.vehicles?.testDrive) return; g.audio?.click?.();
    this.panel('<div class="pbox" style="width:min(420px,92vw)"><div class="phead"><h2>📞 Phone</h2><span class="muted">One bar of signal. It will do.</span></div><div class="pbody"><div style="display:flex;flex-direction:column;gap:8px"><button class="primary" data-ph="dale">Call Dale: haul my trucks, bikes & horses</button><button data-ph="feed">Call Fireweed Feed: buy or sell cattle</button></div></div><div class="pfoot"><button data-close>Hang up</button></div></div>', (el) => {
      el.querySelector('[data-ph=dale]').onclick = () => { this.close(); g.vehicles.openGarage(() => this.openPhone(), true); };
      el.querySelector('[data-ph=feed]').onclick = () => { this.close(); g.farm?.openCattle(() => this.openPhone()); };
    });
  }
  fade(o) { $('fade').style.opacity = o; }

  openModal() { this.game.modal = true; this.game.input.uiOpen = true; this.game.input.exitLock(); this.game.syncCursor?.(); }
  panel(html, bind, onClose) {
    const el = $('panel'); el.innerHTML = html; el.classList.remove('hidden'); $('dialogue').classList.add('hidden'); this.openModal(); this.onClose = onClose || null;
    el.querySelectorAll('[data-close]').forEach((b) => b.onclick = () => this.close());
    el.onclick = (e) => { if (e.target === el) this.close(); };
    if (bind) bind(el);
  }
  close() {
    $('panel').classList.add('hidden'); $('dialogue').classList.add('hidden'); $('panel').innerHTML = '';
    this.game.modal = false; this.game.input.uiOpen = false; const cb = this.onClose; this.onClose = null; if (cb) cb();
    this.game.audio?.click();
    if (this.game.playing && !this.isOpen()) this.game.input.requestLock(); // re-capture the mouse when a menu closes
    this.game.syncCursor?.();
  }
  dialogue(who, sub, text, options) {
    const el = $('dialogue'); $('panel').classList.add('hidden'); this.openModal();
    el.innerHTML = `<div class="who">${esc(who)}<small>${esc(sub || '')}</small></div><div class="say" id="say"></div><div class="opts">${options.map((o, i) => `<button data-i="${i}">${i + 1}. ${esc(o.label)}</button>`).join('')}</div>`;
    el.classList.remove('hidden');
    const say = $('say'); let i = 0; clearInterval(this._tw); this._tw = setInterval(() => { i += 2; say.textContent = text.slice(0, i); if (i >= text.length) clearInterval(this._tw); }, 16);
    el.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => { clearInterval(this._tw); const o = options[+b.dataset.i]; this.game.audio?.click(); if (o.close !== false) { el.classList.add('hidden'); this.game.modal = false; this.game.input.uiOpen = false; } o.fn && o.fn(); if (!this.isOpen() && this.game.playing) this.game.input.requestLock(); });
    this._dlgKeys = (e) => { const n = parseInt(e.key); if (n >= 1 && n <= options.length && !el.classList.contains('hidden')) el.querySelector(`[data-i="${n - 1}"]`).click(); };
    removeEventListener('keydown', this._dlgKeysPrev || (() => {})); addEventListener('keydown', this._dlgKeys); this._dlgKeysPrev = this._dlgKeys;
  }

  // ---------- HUD per frame
  // DOM writes are the expensive part of the HUD, so each element is only touched when its content
  // actually changes, layout is never read back mid-frame, and slow panels refresh ~10x a second.
  setText(id, s) { const c = (this._hc ||= {}); if (c[id] === s) return; c[id] = s; $(id).textContent = s; }
  setHTML(id, s) { const c = (this._hh ||= {}); if (c[id] === s) return; c[id] = s; $(id).innerHTML = s; }
  setStyle(el, k, v) { const key = el.id + k; const c = (this._hs ||= {}); if (c[key] === v) return; c[key] = v; el.style[k] = v; }
  updateHUD() {
    const g = this.game, p = g.player, t = g.time, W = g.weather;
    const deg = ((-p.yaw * 180 / Math.PI) % 360 + 360) % 360; // 0 = north
    if (!this._compassW || this._compassWAt !== innerWidth) { this._compassW = $('compass').clientWidth; this._compassWAt = innerWidth; }
    const per = 40 / 15; $('compassStrip').style.transform = `translateX(${(this._compassW / 2 - (24 * 40 + deg * per) - 20).toFixed(1)}px)`;
    const windTo = Math.atan2(W.windVec().x, -W.windVec().y) * 180 / Math.PI; // bearing wind blows toward
    $('windArrow').setAttribute('transform', `rotate(${(windTo - deg).toFixed(1)} 20 20)`);
    const h = g.hunting;
    this.setStyle($('crosshair'), 'display', (h?.aiming && h.scoped) || h?.binos ? 'none' : '');
    this._radioShow = (this._radioShow || 0) - 1 / 60;
    if ((this._mmF = (this._mmF || 0) + 1) % 2 === 0) this.drawMinimap();
    this._hudT = (this._hudT || 0) - 1; if (this._hudT > 0) return; this._hudT = 6;
    this.setText('clock', t.clock());
    this.setText('wx', `${t.dateStr()} · ${W.label()} · ${Math.round(W.tempAt(p.pos.y))}°C`);
    this.setText('windTxt', `${Math.round(W.windSpeed)} km/h`);
    this.setText('money', g.economy.label ? g.economy.label() : fmtMoney(g.economy.money));
    const s = g.survival; if (s) {
      const bars = [['Health', p.health, '#c8442f'], ['Food', s.hunger, '#d9b45a'], ['Water', s.thirst, '#5a9ad9'], ['Rest', 100 - s.fatigue, '#9a8ad9'], ['Warmth', s.warmthPct(), s.body < 36 ? '#7fc0ff' : '#e8772e'], ['Stamina', p.stamina, '#8ac06a']];
      this.setHTML('needs', bars.map(([n, v, c]) => `<div class="need"><span>${n}</span><b><i style="width:${Math.round(clamp(v, 0, 100))}%;background:${c}"></i></b></div>`).join(''));
    }
    const inv = g.inventory;
    let eq = '';
    if (p.vehicle?.isPlane) eq = '';
    else if (g.photos?.on) eq = '<div class="big">Camera</div><div>click to shoot · <kbd>=</kbd> or a slot key to lower</div>';
    else if (inv.weapon) { const d = ITEMS[inv.weapon]; eq = `<div class="big">${esc(d.name.split(',')[0])}</div><div>${inv.loaded[inv.weapon] || 0} / ${d.mag} loaded · ${inv.count(d.ammo) + (d.ammoAlt ? inv.count(d.ammoAlt) : 0)} spare</div>`; if (h?.zoomLevel > 1 && h.aiming) eq += `<div class="muted">${h.zoomLevel.toFixed(0)}x</div>`; }
    else eq = `<div class="muted">Hands empty · <kbd>1</kbd>–<kbd>9</kbd> weapons/camera/rod · <kbd>[</kbd> <kbd>]</kbd> cycle</div>`;
    eq += `<div class="muted">${inv.weight().toFixed(1)} / ${inv.capacity} kg${p.stance !== 'stand' ? ' · ' + p.stance : ''}${p.stalk ? ' · stalking' : ''}</div>`;
    if (p.vehicle && !inv.weapon && !g.photos?.on) eq = ''; // the vehicle's own readout goes there
    this.setHTML('equip', eq); this.setStyle($('equip'), 'bottom', p.vehicle ? '190px' : '');
    const v = p.vehicle; const vh = $('vehHud');
    if (v) { vh.classList.remove('hidden'); this.setHTML('vehHud', v.hudHTML()); } else vh.classList.add('hidden');
    const r = g.radio; const rh = $('radioHud');
    if (r && r.song && (r.route === 'car' || r.route === 'store') && this._radioShow > 0) { rh.classList.remove('hidden'); this.setHTML('radioHud', `<b>CRZY 98.1</b> · ${esc(r.song.band)} — “${esc(r.song.title)}”`); } else rh.classList.add('hidden');
    const det = $('detect'); const lvl = g.animals?.maxAwareness || 0;
    if (lvl > 0.15) { det.classList.remove('hidden'); this.setText('detect', lvl > 0.95 ? 'Spotted!' : lvl > 0.5 ? 'Animal alert' : 'Animal curious'); this.setStyle(det, 'color', lvl > 0.95 ? '#ff7a5a' : lvl > 0.5 ? '#ffc45a' : '#e8e0c8'); } else det.classList.add('hidden');
    this.setHTML('hint', this.hintText());
  }
  showRadio() { this._radioShow = 6; }
  hintText() {
    const g = this.game, p = g.player;
    if (p.vehicle?.hint) return p.vehicle.hint();
    if (p.vehicle) return `<kbd>W</kbd><kbd>S</kbd> throttle/brake · <kbd>Space</kbd> handbrake · <kbd>H</kbd> lights · <kbd>N</kbd> radio · <kbd>]</kbd> next song · <kbd>V</kbd> camera · <kbd>E</kbd> exit`;
    if (p.stand) return `<kbd>E</kbd> leave · <kbd>B</kbd> binoculars · <kbd>RMB</kbd> aim`;
    return `<kbd>Tab</kbd> inventory · <kbd>M</kbd> map · <kbd>B</kbd> binoculars · <kbd>F</kbd> call/inspect · <kbd>C</kbd>/<kbd>Z</kbd> stance · <kbd>Alt</kbd> mouse · <kbd>Esc</kbd> menu`;
  }

  // ---------- inventory
  openInventory(tab = 'items') {
    const g = this.game, inv = g.inventory;
    const slotRow = (k) => { const id = inv.slots[k]; return `<div class="row" data-slot="${k}"><div><small>${k}</small>${id ? esc(ITEMS[id].name) : '<span class="muted">—</span>'}</div>${id ? '<button data-un="' + k + '">Remove</button>' : ''}</div>`; };
    const items = inv.items.map((s, i) => {
      const d = itemDef(s); const fresh = s.data?.fresh !== undefined ? ` · ${Math.round(s.data.fresh)}% fresh` : '';
      return `<div class="row" data-i="${i}"><div><b>${esc(itemName(s))}</b>${(s.qty || 1) > 1 ? ` ×${s.qty}` : ''}<small>${d.cat} · ${(itemWeight(s) * (s.qty || 1)).toFixed(2)} kg${fresh}${s.data?.detail ? ' · ' + esc(s.data.detail) : ''}</small></div><div style="display:flex;gap:6px">${this.itemActions(s, i)}</div></div>`;
    }).join('') || '<p class="muted">Your pack is empty. Corlanes has what you need.</p>';
    const lic = g.licenses; const licRows = Object.entries(LICENSES).filter(([k]) => lic.has(k)).map(([k, L]) => `<div class="row"><div><b>${esc(L.name)}</b><small>${lic.seasonText(k)}${L.limit && L.limit < 99 ? ` · used ${lic.used[k] || 0}/${lic.owned[k]}` : ''}</small></div><span class="tag ${lic.inSeason(L) || !L.open ? 'on' : ''}">${!L.open ? 'Valid' : lic.inSeason(L) ? 'Open' : 'Closed'}</span></div>`).join('') || '<p class="muted">No licences. Buy them from Greg at Corlanes.</p>';
    const journal = (g.licenses.harvests || []).slice().reverse().map((h) => `<div class="row"><div><b>${esc(h.name)}</b><small>${esc(h.detail)}</small></div><span class="tag">${esc(h.date)}</span></div>`).join('') || '<p class="muted">No harvests yet.</p>';
    const mph = g.inventory.items.filter((s) => s.id === 'monster_photo').map((s) => `<div class="card"><img src="${s.data.img}" style="width:100%;border-radius:4px;display:block"><small class="muted">${esc(s.data.name)} · worth about $${s.data.value}</small></div>`).join(''); const photos = mph + (g.camp?.photos || []).slice().reverse().map((ph) => `<div class="card"><img src="${ph.img}" style="width:100%;border-radius:4px;display:block"><small class="muted">${esc(ph.caption)}</small></div>`).join('') || '<p class="muted">No trail camera photos yet. Place a trail camera near a game trail.</p>';
    const tabs = ['items', 'hunting', 'licences', 'journal', 'photos', 'cryptids'];
    const body = tab === 'items' ? `<div class="cols"><div><div class="sec">WORN</div><div class="list">${Object.keys(inv.slots).map(slotRow).join('')}</div><div class="sec">STATUS</div><div class="kv"><span>Warmth</span><span>${inv.warmth()} (${g.survival?.tempLabel() || ''})</span><span>Camouflage</span><span>${Math.round(inv.camo() * 100)}%</span><span>Noise</span><span>${inv.gearNoise() < 0.9 ? 'Quiet' : inv.gearNoise() > 1.2 ? 'Loud' : 'Normal'}</span><span>Scent</span><span>${Math.round(inv.scentMult() * 100)}%</span><span>Carry</span><span>${inv.weight().toFixed(1)} / ${inv.capacity} kg</span></div></div><div><div class="sec">PACK</div><div class="list">${items}</div></div></div>`
      : tab === 'hunting' ? g.huntlog.html() : tab === 'licences' ? `<div class="list">${licRows}</div>` : tab === 'journal' ? `<div class="list">${journal}</div>` : tab === 'cryptids' ? g.cryptids.html() : `<div class="grid3">${photos}</div>`;
    this.panel(`<div class="pbox"><div class="phead"><h2>Inventory</h2><div style="display:flex;gap:6px"><button data-look>👕 My Look</button>${tabs.map((t) => `<button data-tab="${t}" class="${t === tab ? 'primary' : ''}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div></div><div class="pbody">${body}</div><div class="pfoot"><span class="muted" style="margin-right:auto">${fmtMoney(g.economy.money)}</span><button data-close>Close (Tab)</button></div></div>`, (el) => {
      el.querySelector('[data-look]').onclick = () => g.wardrobe.open();
      el.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => this.openInventory(b.dataset.tab));
      el.querySelectorAll('[data-un]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); inv.unequip(b.dataset.un); this.openInventory(); });
      el.querySelectorAll('[data-act]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); const s = inv.items[+b.dataset.idx]; this.doAction(b.dataset.act, s); });
    });
  }
  itemActions(s, i) {
    const d = itemDef(s); const a = [];
    if (d.slot && d.slot !== 'optic') a.push(['equip', 'Wear']);
    if (d.cat === 'weapon') a.push(['weapon', this.game.inventory.weapon === s.id ? 'Holster' : 'Equip']);
    if (s.id === 'camera') a.push(['camera', this.game.photos?.on ? 'Lower' : 'Raise']);
    if (d.food || d.drink || d.heal || s.id === 'meal') a.push(['use', d.food || s.id === 'meal' ? 'Eat' : d.drink ? 'Drink' : 'Use']);
    if (s.id === 'scent_spray' || s.id === 'cover_scent') a.push(['use', 'Apply']);
    if (d.place) a.push(['place', 'Place']);
    if (d.cat === 'optics' && d.zoom) a.push(['optic', 'Use']);
    a.push(['drop', 'Drop']);
    return a.map(([k, l]) => `<button data-act="${k}" data-idx="${i}">${l}</button>`).join('');
  }
  doAction(act, s) {
    const g = this.game, inv = g.inventory;
    if (act === 'equip') inv.equip(s.id);
    else if (act === 'weapon') inv.equip(s.id);
    else if (act === 'camera') g.hunting.pick(g.photos?.on ? null : 'camera');
    else if (act === 'use') g.survival.use(s);
    else if (act === 'optic') inv.equip(s.id);
    else if (act === 'place') { this.close(); g.camp.place(s); return; }
    else if (act === 'drop') { g.camp.drop(s); }
    this.openInventory();
  }
  openContainer(id) {
    const g = this.game, inv = g.inventory, c = g.storage.get(id); if (!c) return;
    const row = (s, i, side) => `<div class="row" data-side="${side}" data-i="${i}"><div><b>${esc(itemName(s))}</b>${(s.qty || 1) > 1 ? ` ×${s.qty}` : ''}<small>${(itemWeight(s) * (s.qty || 1)).toFixed(1)} kg${s.data?.fresh !== undefined ? ` · ${Math.round(s.data.fresh)}% fresh` : ''}</small></div><button>${side === 'p' ? 'Store →' : '← Take'}</button></div>`;
    this.panel(`<div class="pbox"><div class="phead"><h2>${esc(c.name)}</h2><span class="muted">${c.meatOnly ? 'Meat & fish only · ' : ''}${c.spoil === 0 ? 'Frozen: no spoilage' : c.spoil < 0.2 ? 'Chilled: slow spoilage' : ''}</span></div><div class="pbody"><div class="cols"><div><div class="sec">YOU · ${inv.weight().toFixed(1)}/${inv.capacity} kg</div><div class="list">${inv.items.map((s, i) => row(s, i, 'p')).join('') || '<p class="muted">Empty</p>'}</div></div><div><div class="sec">${esc(c.name.toUpperCase())} · ${c.weight().toFixed(1)}/${c.cap} kg</div><div class="list">${c.items.map((s, i) => row(s, i, 'c')).join('') || '<p class="muted">Empty</p>'}</div></div></div></div><div class="pfoot"><button data-all>Store all meat</button><button data-close>Close</button></div></div>`, (el) => {
      el.querySelectorAll('[data-side]').forEach((r) => r.onclick = () => {
        const from = r.dataset.side === 'p' ? inv : c, to = r.dataset.side === 'p' ? c : inv; const s = from.items[+r.dataset.i];
        if (to === c && c.meatOnly && itemDef(s).cat !== 'meat') { this.note('Only meat and fish go in here.', 'bad'); return; }
        const one = { ...s, qty: 1, data: s.data ? { ...s.data } : undefined }; if (!s.data) delete one.data;
        if (to !== inv && !to.canFit(one)) { this.note('Not enough room.', 'bad'); return; }
        from.removeStack(s, 1); to.add(s.data ? s : one); g.audio?.pickup(); this.openContainer(id);
      });
      el.querySelector('[data-all]').onclick = () => { for (const s of [...inv.items]) if (itemDef(s).cat === 'meat' && c.canFit(s)) { inv.removeStack(s); c.add(s); } this.openContainer(id); };
    });
  }

  // ---------- map
  // Edmonton has no fixed map: draw the streets around you on a canvas (cached per call)
  cityCanvas(cx, cz, span, N) {
    const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), T = this.game.regions.C, k = span / N, cols = { downtown: '#7d8590', industrial: '#8a6a5a', park: '#5d8a4a', residential: '#8d8a80', commercial: '#8f8472' };
    for (let a = 0; a < N; a += 2) for (let b = 0; b < N; b += 2) { const wx = cx - span / 2 + a * k, wz = cz - span / 2 + b * k, lx = wx - CX; x.fillStyle = T.isOpen(lx, wz) ? (district(Math.floor(lx / PITCH), Math.floor(wz / PITCH)) === 'park' ? '#6fa056' : '#d9d5cc') : cols[district(Math.floor(lx / PITCH), Math.floor(wz / PITCH))] || '#888'; x.fillRect(a, b, 2, 2); }
    return c;
  }
  openMap() {
    if (this.game.regions?.inC) { const g = this.game, pl = g.player.vehicle ? g.player.vehicle.pos : g.player.pos; const img = this.cityCanvas(pl.x, pl.z, 900, 450);
      this.panel(`<div class="pbox map" style="width:min(720px,96vw)"><div class="phead"><h2>Edmonton</h2><span class="muted"><b style="color:var(--orange)">${esc(this.whereAmI())}</b> · the city goes on forever</span></div><div class="pbody"><canvas id="mapc" width="450" height="450" style="height:min(60vh,450px);width:auto;display:block;margin:0 auto"></canvas></div><div class="pfoot"><span class="muted" style="margin-right:auto">▲ you · white = streets · green = parks · brown = industrial (the smoke) · the highway tunnel home is at the city's western edge, where you arrived</span><button data-close>Close (M)</button></div></div>`, (el) => {
        const cv = el.querySelector('#mapc'), x = cv.getContext('2d'), draw = () => { if (!cv.isConnected) return; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(img, 0, 0); this.drawPeers(x, (v) => ({ x: 225 + (v.x - pl.x) / 900 * 450, y: 225 + (v.z - pl.z) / 900 * 450 }), 1.2); x.translate(225, 225); x.rotate(-(g.player.vehicle ? g.player.vehicle.yaw + Math.PI : g.player.yaw)); x.fillStyle = '#e8772e'; x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -12); x.lineTo(8, 9); x.lineTo(0, 4); x.lineTo(-8, 9); x.closePath(); x.fill(); x.stroke(); requestAnimationFrame(draw); }; draw(); }); return; }
    const g = this.game, rg = g.regions, inB = !!(rg?.inB && rg.B), T = inB ? rg.B : g.terrain, ox = inB ? OX : 0, pois = inB ? (rg.pois || []) : POIS; const img = inB ? (this._mapB ||= T.mapCanvas(800)) : T.mapCanvas(800);
    this.panel(`<div class="pbox map" style="width:min(820px,96vw)"><div class="phead"><h2>${inB ? 'The Hollow Dunes' : 'Fireweed Flats region'}</h2><span class="muted"><b style="color:var(--orange)">${esc(this.whereAmI())}</b> · 1 grid square = 400 m</span></div><div class="pbody"><canvas id="mapc" width="800" height="800"></canvas></div><div class="pfoot"><span class="muted" style="margin-right:auto">▲ you · <b style="color:#35c46a">▲</b> other players · <b style="color:#2a6ad8">V</b> vehicle · <b style="color:#8a5a2b">H</b> horse · <b style="color:#ff6a00">●</b> dog · <b style="color:#c8242a">?</b> Bigfoot sighting · 👣 Bigfoot tracks</span><button data-close>Close (M)</button></div></div>`, (el) => {
      const c = el.querySelector('#mapc'), x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const P = (v) => (v + T.half) / T.size * 800;
      x.strokeStyle = 'rgba(0,0,0,.15)'; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 100, 0); x.lineTo(i * 100, 800); x.stroke(); x.beginPath(); x.moveTo(0, i * 100); x.lineTo(800, i * 100); x.stroke(); }
      x.font = '600 13px Barlow, sans-serif'; x.textAlign = 'center';
      for (const p of pois) { x.fillStyle = p.kind === 'home' ? '#e8772e' : '#1b1b1b'; x.beginPath(); x.arc(P(p.x - ox), P(p.z), p.kind === 'town' ? 6 : 4, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.85)'; const tw = x.measureText(p.name).width; x.fillRect(P(p.x - ox) - tw / 2 - 3, P(p.z) - 22, tw + 6, 16); x.fillStyle = '#1b1b1b'; x.fillText(p.name, P(p.x - ox), P(p.z) - 10); }
      this.drawMarks(x, (v) => ({ x: P(v.x - ox), y: P(v.z) }), 1);
      const pl = g.player.vehicle ? g.player.vehicle.pos : g.player.pos; const yaw = g.player.vehicle ? g.player.vehicle.yaw + Math.PI : g.player.yaw;
      const px = P(pl.x - ox), py = P(pl.z);
      // YOU ARE HERE: pulsing ring, big arrow, label
      const draw = () => {
        if (!c.isConnected) return; const k = (performance.now() % 1400) / 1400;
        x.drawImage(this._mapLayer, 0, 0); this.drawPeers(x, (v) => ({ x: P(v.x - ox), y: P(v.z) }), 1.2);
        x.strokeStyle = `rgba(232,119,46,${1 - k})`; x.lineWidth = 3; x.beginPath(); x.arc(px, py, 12 + k * 32, 0, 7); x.stroke();
        x.save(); x.translate(px, py); x.rotate(-yaw); x.fillStyle = '#e8772e'; x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -17); x.lineTo(11, 12); x.lineTo(0, 6); x.lineTo(-11, 12); x.closePath(); x.fill(); x.stroke(); x.restore();
        requestAnimationFrame(draw);
      };
      x.font = '800 15px Barlow Condensed, sans-serif'; const lab = 'YOU ARE HERE'; const tw = x.measureText(lab).width; const ly = py > 60 ? py - 54 : py + 62;
      x.fillStyle = '#e8772e'; x.fillRect(px - tw / 2 - 6, ly - 14, tw + 12, 20); x.fillStyle = '#fff'; x.fillText(lab, px, ly + 1);
      x.fillStyle = '#1b1b1b'; x.font = '800 16px Barlow Condensed'; x.fillText('N ↑', 770, 24);
      this._mapLayer = document.createElement('canvas'); this._mapLayer.width = this._mapLayer.height = 800; this._mapLayer.getContext('2d').drawImage(c, 0, 0);
      draw();
    });
  }
  whereAmI() {
    if (this.game.regions?.inC) { const pl = this.game.player.vehicle ? this.game.player.vehicle.pos : this.game.player.pos; const d = district(Math.floor((pl.x - CX) / PITCH), Math.floor(pl.z / PITCH)); return `Edmonton: ${{ downtown: 'Downtown', industrial: 'the Industrial District', park: 'a city park', residential: 'a residential street', commercial: 'the Commercial strip' }[d] || 'the city'}`; }
    const p = this.game.player; const pl = p.vehicle ? p.vehicle.pos : p.pos; let best = null, bd = 1e9;
    for (const q of (this.game.regions?.inB ? this.game.regions.pois || [] : POIS)) { const d = Math.hypot(q.x - pl.x, q.z - pl.z); if (d < bd) { bd = d; best = q; } }
    if (!best) return '';
    if (bd < 120) return `You are at ${best.name}`;
    const D = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
    const dir = D[((Math.round(Math.atan2(pl.x - best.x, -(pl.z - best.z)) / (Math.PI / 4)) % 8) + 8) % 8];
    return `You are ${bd > 1000 ? (bd / 1000).toFixed(1) + ' km' : Math.round(bd / 10) * 10 + ' m'} ${dir} of ${best.name}`;
  }
  // markers shared by the big map and the minimap; s = icon scale
  drawMarks(x, P, s) {
    const g = this.game; const dot = (q, r, fill, stroke = '#111') => { x.fillStyle = fill; x.strokeStyle = stroke; x.lineWidth = 1.5; x.beginPath(); x.arc(q.x, q.y, r * s, 0, 7); x.fill(); x.stroke(); };
    g.huntlog?.drawMarks(x, P, s);
    for (const st of g.stands || []) { const q = P(st); x.fillStyle = '#6b4a2a'; x.fillRect(q.x - 3 * s, q.y - 3 * s, 6 * s, 6 * s); }
    for (const cam of g.camp?.cams || []) { const q = P(cam.pos); x.fillStyle = '#9a2ad8'; x.fillRect(q.x - 3 * s, q.y - 3 * s, 6 * s, 6 * s); }
    x.font = `800 ${Math.round(9 * s)}px Barlow, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const v of g.vehicles?.owned() || []) { if (v === g.player.vehicle) continue; const q = P(v.pos); dot(q, 5.5, v.isHorse ? '#8a5a2b' : '#2a6ad8', '#fff'); x.fillStyle = '#fff'; x.fillText(v.isHorse ? 'H' : 'V', q.x, q.y + 0.5); }
    for (const d of g.dogs?.list || []) if (d.model.visible) dot(P(d.pos), 3.5, '#ff6a00', '#fff');
    for (const sp of g.stats?.bigfoot?.spots || []) { const q = P(sp); x.font = `800 ${Math.round(14 * s)}px Barlow Condensed, sans-serif`; if (sp.kind === 'seen') { dot(q, 6, '#c8242a', '#fff'); x.fillStyle = '#fff'; x.font = `800 ${Math.round(10 * s)}px Barlow, sans-serif`; x.fillText('?', q.x, q.y + 0.5); } else x.fillText('👣', q.x, q.y); }
    x.textBaseline = 'alphabetic';
  }
  // other players (multiplayer): green arrows with name tags; P maps world {x,z} -> canvas {x,y}
  drawPeers(x, P, s) {
    const mp = this.game.mp; if (!mp?.active) return;
    for (const r of mp.remotes.values()) {
      const q = P({ x: r.pos.x, z: r.pos.z }); if (!isFinite(q.x) || !isFinite(q.y)) continue;
      x.save(); x.translate(q.x, q.y); x.save(); x.rotate(-(r.yaw + Math.PI)); x.fillStyle = '#35c46a'; x.strokeStyle = '#fff'; x.lineWidth = 2.2 * s; x.beginPath(); x.moveTo(0, -12 * s); x.lineTo(8 * s, 9 * s); x.lineTo(0, 4 * s); x.lineTo(-8 * s, 9 * s); x.closePath(); x.fill(); x.stroke(); x.restore();
      x.font = `800 ${Math.round(13 * s)}px Barlow Condensed, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineWidth = 4 * s; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(r.name, 0, -16 * s); x.fillStyle = '#9dffbe'; x.fillText(r.name, 0, -16 * s); x.restore();
    }
  }
  drawMinimap() {
    const g = this.game, c = $('minimap'); if (!c) return;
    const show = g.settings.minimap !== false && !g.modal; this.setStyle(c, 'display', show ? '' : 'none'); if (!show) return;
    if (g.regions?.inC) { const p = g.player, pl = p.vehicle ? p.vehicle.pos : p.pos, yaw = p.vehicle ? p.vehicle.yaw + Math.PI : p.yaw, now = performance.now(); const W = c.width, R = W / 2, x = c.getContext('2d');
      if (!this._cmm || now - this._cmmT > 400 || Math.hypot(pl.x - this._cmmP.x, pl.z - this._cmmP.z) > 25) { this._cmm = this.cityCanvas(pl.x, pl.z, 600, 150); this._cmmT = now; this._cmmP = { x: pl.x, z: pl.z }; }
      const off = ((pl.x - this._cmmP.x) / 600) * W, offz = ((pl.z - this._cmmP.z) / 600) * W;
      x.save(); x.beginPath(); x.arc(R, R, R, 0, 7); x.clip(); x.fillStyle = '#3c4636'; x.fillRect(0, 0, W, W); x.imageSmoothingEnabled = false; x.drawImage(this._cmm, off * 150 / W, offz * 150 / W, 150, 150, 0, 0, W, W);
      this.drawPeers(x, (v) => ({ x: R + (v.x - pl.x) / 600 * W, y: R + (v.z - pl.z) / 600 * W }), 1.5);
      x.translate(R, R); x.rotate(-yaw); x.fillStyle = '#e8772e'; x.strokeStyle = '#fff'; x.lineWidth = 3.5; x.beginPath(); x.moveTo(0, -20); x.lineTo(13, 14); x.lineTo(0, 7); x.lineTo(-13, 14); x.closePath(); x.fill(); x.stroke(); x.restore();
      x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.arc(R, 20, 15, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '800 20px Barlow Condensed, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText('N', R, 21); x.textBaseline = 'alphabetic'; return; }
    const rg = g.regions, inB = !!(rg?.inB && rg.B), T = inB ? rg.B : g.terrain, ox = inB ? OX : 0, pois = inB ? (rg.pois || []) : POIS; const img = inB ? (this._mmImgB ||= T.mapCanvas(800)) : (this._mmImg ||= T.mapCanvas(800)); const x = c.getContext('2d'); const W = c.width, R = W / 2;
    const p = g.player; const pl = p.vehicle ? p.vehicle.pos : p.pos; const yaw = p.vehicle ? p.vehicle.yaw + Math.PI : p.yaw;
    const span = 600; const k = 800 / T.size; const sw = span * k;
    x.save(); x.beginPath(); x.arc(R, R, R, 0, 7); x.clip(); x.fillStyle = '#3c4636'; x.fillRect(0, 0, W, W);
    x.drawImage(img, (pl.x - ox + T.half) * k - sw / 2, (pl.z + T.half) * k - sw / 2, sw, sw, 0, 0, W, W);
    const P = (v) => ({ x: R + (v.x - pl.x) / span * W, y: R + (v.z - pl.z) / span * W });
    x.font = '700 17px Barlow, sans-serif'; x.textAlign = 'center';
    const boxes = [];
    for (const q of pois) { const m = P(q); if (Math.hypot(m.x - R, m.y - R) > R - 10) continue; x.fillStyle = q.kind === 'home' ? '#e8772e' : '#1b1b1b'; x.beginPath(); x.arc(m.x, m.y, 6, 0, 7); x.fill();
      const tw = x.measureText(q.name).width, bx = { l: m.x - tw / 2, r: m.x + tw / 2, t: m.y - 26, b: m.y - 6 }; if (boxes.some((o) => bx.l < o.r && bx.r > o.l && bx.t < o.b && bx.b > o.t)) continue; boxes.push(bx); x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,.85)'; x.strokeText(q.name, m.x, m.y - 12); x.fillStyle = '#1b1b1b'; x.fillText(q.name, m.x, m.y - 12); }
    this.drawMarks(x, P, 2); this.drawPeers(x, P, 1.5);
    x.translate(R, R); x.rotate(-yaw); x.fillStyle = '#e8772e'; x.strokeStyle = '#fff'; x.lineWidth = 3.5; x.beginPath(); x.moveTo(0, -20); x.lineTo(13, 14); x.lineTo(0, 7); x.lineTo(-13, 14); x.closePath(); x.fill(); x.stroke();
    x.restore();
    x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.arc(R, 20, 15, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '800 20px Barlow Condensed, sans-serif'; x.textBaseline = 'middle'; x.fillText('N', R, 21); x.textBaseline = 'alphabetic';
  }

  // ---------- pause menu & settings
  openTown() {
    const g = this.game; const list = [['diner', '🍔', 'Fireweed Diner', 'Doris · meals, coffee, gossip'], ['general', '🛒', "Hazel's General Store", 'groceries & supplies'], ['clinic', '⚕️', 'Health Clinic', 'Nurse Pam · treatment & pharmacy'], ['bank', '🏦', 'Credit Union', 'Marlene · savings & loans'], ['pawn', '💍', "Sal's Pawn & Loan", 'sell your gear, buy it used'], ['cobus', '🏍', 'Dirt Ridge Moto', 'Cobus · dirt bikes'], ['casino', '🎲', 'Lucky Caribou Casino', 'blackjack · poker · slots · plinko · roulette']];
    this.panel(`<div class="pbox" style="width:min(560px,94vw)"><div class="phead"><h2>Towns & shops</h2><span class="muted">Fast travel · ${esc(g.business ? g.business.summary() : '')}</span></div><div class="pbody"><div class="list">${(() => { const row = ([k, ic, n, d]) => `<div class="row"><div><b>${ic} ${esc(n)}</b><small>${esc(d)}</small></div><button data-go="${k}">Go</button></div>`; const rows = { 'Fireweed Flats': list.slice(), 'Windswept Plains': [['airfield', '🛩', 'Windswept Airfield', 'one runway, one airplane, good luck']], 'Other maps': [['to_dunes', '🏜', 'The Hollow Dunes', 'sand dunes, big lake, 2 towns, the Skinwalker'], ['to_edmonton', '🏙', 'Edmonton', 'infinite smoggy city, the Cocaine Bear']] }; for (const t of g.travelList || []) (rows[t.town] ||= []).push([t.key, t.icon, t.name, t.desc]); return Object.entries(rows).map(([town, r]) => `<div class="sec">${esc(town).toUpperCase()}</div><div class="list">${r.map(row).join('')}</div>`).join(''); })()}</div><div class="pfoot"><button data-back>Back</button><button data-close>Close</button></div></div>`, (el) => {
      el.querySelectorAll('[data-go]').forEach((b) => b.onclick = () => { const k = b.dataset.go; if (k === 'to_dunes' || k === 'to_edmonton') { const d = k === 'to_dunes' ? 'B' : 'C'; this.close(); if (g.regions.at === d) g.ui.note('You are already here.', 'info'); else g.regions.cross(d); } else g.property.goToShop(k); });
      el.querySelector('[data-back]').onclick = () => this.openPause();
    });
  }
  // ---------- teleport: jump around inside Corlanes, the Hollow Dunes towns and Edmonton
  openWarp() {
    const g = this.game, rg = g.regions, P = g.property; const E = [];
    const sec = (t) => E.push({ sec: t });
    const add = (ic, name, desc, go) => E.push({ ic, name, desc, go });
    const ensure = async (d) => { if (rg.at !== d) await rg.cross(d); else if (d === 'B' && rg.state === 'unloaded') await rg.load(); };
    const warpTo = (x, z, lx, lz, msg) => P.travel({ x, z }, { x: lx, z: lz }, msg);
    const near = (towns, pt) => { let best = null, bd = 1e9; for (const s of Object.values(g.townSpots || {})) { if (!towns.includes(s.town)) continue; const d = Math.hypot(s.spot.x - pt.x, s.spot.z - pt.z); if (d < bd) { bd = d; best = s; } } return best; };
    const town = (name) => async () => { await ensure('B'); const poi = (rg.pois || []).find((q) => q.name === name); const s = poi && near([name], poi); if (s) P.travel(s.spot, s.look, `You're in ${name}.`); else if (poi) warpTo(poi.x, poi.z, poi.x + 10, poi.z, `You're in ${name}.`); else g.ui.note(`${name} isn't built yet. Try again in a moment.`, 'info'); };
    const edm = (type, label, centre) => async () => {
      await ensure('C'); const pp = g.player.pos, ci = centre ? 0 : Math.floor((pp.x - CX) / PITCH), cj = centre ? 0 : Math.floor(pp.z / PITCH); let best = null, bd = 1e9;
      for (let a = -16; a <= 16; a++) for (let b = -16; b <= 16; b++) { const i = ci + a, j = cj + b; if (district(i, j) !== type) continue; const d = Math.hypot(a, b) + (centre ? 0 : (a === 0 && b === 0 ? 3 : 0)); if (d < bd) { bd = d; best = [i, j]; } }
      if (!best) { g.ui.note('Could not find that part of town.', 'info'); return; }
      const x = CX + best[0] * PITCH, z = best[1] * PITCH; warpTo(x + 5, z + 5, x + 48, z + 48, `Edmonton · ${label}.`);
    };
    sec('CORLANES');
    add('🏠', 'Your barn', 'home sweet home', () => P.goHome()); add('🏪', 'Fireweed Flats', 'Corlanes Sporting Goods and town', () => P.goToCorlanes()); add('🚙', 'Northern Ridge Powersports', 'cars, trucks, quads', () => P.goToDealer());
    add('🏍', 'Dirt Ridge Moto', 'Cobus and the dirt bikes', () => P.goToShop('cobus'));
    if (g.mx) add('🏁', 'Dirt Ridge MX Track', 'jumps, whoops and BIG AIR', () => P.travel({ x: g.mx.x - 52, z: g.mx.z + 22 }, { x: g.mx.x - 52, z: g.mx.z - 30 }, "You're at the Dirt Ridge MX Track."));
    if (g.derbySite) add('💥', 'Mud Bowl Demolition Derby', 'smash cars, last one running wins', () => P.travel(g.derbySite.spot, g.derbySite.look, "You're at the Mud Bowl. Talk to Big Lou to sign up."));
    if (g.rodeoSite) add('🐂', 'Rowdy Rodeo Bull Riding', 'hang on for 8 seconds', () => P.travel(g.rodeoSite.spot, g.rodeoSite.look, "You're at the Rowdy Rodeo. Talk to Dusty to ride a bull."));
    add('❄️', 'Frostbite Sled Shop', 'snowmobiles, deep snow', () => P.goToFrostbite());
    sec('THE HOLLOW DUNES');
    add('🏖', 'Sandpiper Landing', 'the lakeside resort town', town('Sandpiper Landing')); add('⚡', 'Windhaven', 'the hydro dam town', town('Windhaven'));
    add('🚇', 'Dunes tunnel gate', 'Highway 77, the way home', async () => { if (rg.at !== 'B') await ensure('B'); else warpTo(B_PORTAL.mouth - 30, B_PORTAL.z, B_PORTAL.mouth - 80, B_PORTAL.z, "You're at the Hollow Dunes tunnel."); });
    for (const t of g.travelList || []) { const sp = g.townSpots?.[t.key]; if (sp && (sp.town === 'Sandpiper Landing' || sp.town === 'Windhaven')) add(t.icon, t.name, t.town, () => P.goToShop(t.key)); }
    sec('EDMONTON');
    add('🏙', 'City centre', 'downtown towers', edm('downtown', 'city centre', true)); add('🌳', 'Nearest park', 'trees and a pond', edm('park', 'park')); add('🏭', 'Industrial yards', 'smokestacks and smog', edm('industrial', 'the industrial yards')); add('🏘', 'Residential streets', 'quiet suburbs', edm('residential', 'the suburbs')); add('🛒', 'Shopping strip', 'commercial blocks', edm('commercial', 'the shopping strip'));
    add('🚇', 'Edmonton tunnel gate', 'Highway 77, the way home', async () => { if (rg.at !== 'C') await ensure('C'); else warpTo(CX + 60, 0, CX + 140, 0, "You're at the Edmonton tunnel."); });
    this.panel(`<div class="pbox" style="width:min(560px,94vw)"><div class="phead"><h2>🌀 Teleport</h2><span class="muted">F2 any time</span></div><div class="pbody"><div class="list">${E.map((e, i) => e.sec ? `<div class="sec">${e.sec}</div>` : `<div class="row"><div><b>${e.ic} ${esc(e.name)}</b><small>${esc(e.desc || '')}</small></div><button data-w="${i}">Go</button></div>`).join('')}</div><div class="pfoot"><button data-back>Back</button><button data-close>Close</button></div></div></div>`, (el) => {
      el.querySelectorAll('[data-w]').forEach((b) => b.onclick = () => { this.close(); E[+b.dataset.w].go(); });
      el.querySelector('[data-back]').onclick = () => this.openPause();
    });
  }
  openPause() {
    const g = this.game; const s = g.settings;
    this.panel(`<div class="pbox" style="width:min(560px,94vw)"><div class="phead"><h2>Paused</h2><span class="muted">${g.time.dateStr()} ${g.time.clock()}</span></div><div class="pbody">
      <div class="list" style="gap:8px">${[0, 1, 2].map((i) => `<div class="row"><div><b>Slot ${i + 1}</b><small>${esc(g.save.describe(i))}</small></div><div style="display:flex;gap:6px"><button data-save="${i}">Save</button><button data-load="${i}" ${g.save.exists(i) ? '' : 'disabled'}>Load</button></div></div>`).join('')}</div>
      <div class="sec">SETTINGS</div>
      <div class="kv" style="align-items:center;row-gap:10px">
        <span>Mouse sensitivity</span><input type="range" id="setSens" min="0.3" max="2.5" step="0.05" value="${s.sensitivity}">
        <span>Music volume</span><input type="range" id="setMus" min="0" max="1" step="0.05" value="${s.musicVol}">
        <span>Effects volume</span><input type="range" id="setSfx" min="0" max="1" step="0.05" value="${s.sfxVol}">
        <span>Hunting difficulty</span><select id="setDiff"><option value="easy" ${(s.difficulty || 'easy') === 'easy' ? 'selected' : ''}>Easy: animals are calmer and go down fast</option><option value="normal" ${s.difficulty === 'normal' ? 'selected' : ''}>Normal</option><option value="realistic" ${s.difficulty === 'realistic' ? 'selected' : ''}>Realistic: sharp senses, real ballistics</option></select>
        <span>Transmission</span><select id="setTrans"><option value="auto" ${s.manual ? '' : 'selected'}>Automatic</option><option value="manual" ${s.manual ? 'selected' : ''}>Manual (Shift up, Q down)</option></select>
        <span>Bullet cam</span><label><input type="checkbox" id="setBc" ${s.bulletCam !== false ? 'checked' : ''}> follow the bullet on a good shot</label>
        <span>Minimap</span><label><input type="checkbox" id="setMm" ${s.minimap !== false ? 'checked' : ''}> show where you are, top right</label>
        <span>Bigfoot chases</span><label><input type="checkbox" id="setBf" ${s.bigfootChase !== false ? 'checked' : ''}> sometimes he charges at you</label>
        <span>Hunter vision when crouching</span><label><input type="checkbox" id="setHv" ${s.hunterVision !== false ? 'checked' : ''}> animals glow and show their names</label>
        <span>Short view for old PCs</span><label><input type="checkbox" id="setFog" ${g.viewLimit.on ? 'checked' : ''}> thick fog in the distance, runs faster</label>
      </div></div>
      <div class="pfoot"><button data-cabin title="Shortcut: K">🏠 Go to barn</button><button data-store title="Shortcut: J">🏪 Go to Corlanes</button><button data-dealer title="Shortcut: U">🚙 Go to dealership</button><button data-feed title="Shortcut: L">🐄 Go to cow store</button><button data-supply>🔨 Go to building store</button><button data-frost>❄️ Go to Frostbite Basin</button>${g.regions && g.regions.at !== 'A' ? `<button data-leave>🚪 Leave ${g.regions.at === 'C' ? 'Edmonton' : 'the Dunes'}</button>` : ''}<button data-town>🛍 Town shops & casino</button><button data-warp title="Shortcut: F2">🌀 Teleport</button><button data-look>👕 My Look</button><button data-mp>🌐 Multiplayer</button><button data-controls>Controls</button><button data-title>Quit to title</button><button class="primary" data-close>Resume</button></div></div>`, (el) => {
      el.querySelector('[data-cabin]').onclick = () => g.property.goHome();
      el.querySelector('[data-store]').onclick = () => g.property.goToCorlanes();
      el.querySelector('[data-dealer]').onclick = () => g.property.goToDealer();
      el.querySelector('[data-feed]').onclick = () => g.property.goToFeedStore(); el.querySelector('[data-supply]').onclick = () => g.property.goToSupply(); el.querySelector('[data-frost]').onclick = () => g.property.goToFrostbite(); el.querySelector('[data-mp]').onclick = () => g.mp.openPanel(); const lv = el.querySelector('[data-leave]'); if (lv) lv.onclick = () => { this.close(); g.regions.cross('A'); };
      el.querySelector('[data-look]').onclick = () => g.wardrobe.open();
      el.querySelector('[data-town]').onclick = () => this.openTown();
      el.querySelector('[data-warp]').onclick = () => this.openWarp();
      el.querySelectorAll('[data-save]').forEach((b) => b.onclick = () => { g.save.save(+b.dataset.save); this.openPause(); });
      el.querySelectorAll('[data-load]').forEach((b) => b.onclick = () => { this.close(); g.save.load(+b.dataset.load); });
      const bindR = (id, key, fn) => { el.querySelector(id).oninput = (e) => { s[key] = e.target.type === 'checkbox' ? e.target.checked : parseFloat(e.target.value); fn && fn(); g.saveSettings(); }; };
      bindR('#setSens', 'sensitivity'); bindR('#setMus', 'musicVol', () => g.audio.applyVolumes()); bindR('#setSfx', 'sfxVol', () => g.audio.applyVolumes());
      el.querySelector('#setDiff').onchange = (e) => { s.difficulty = e.target.value; g.saveSettings(); g.ui.note('Hunting difficulty: ' + e.target.selectedOptions[0].textContent.split(':')[0], 'info'); };
      el.querySelector('#setTrans').onchange = (e) => { s.manual = e.target.value === 'manual'; g.saveSettings(); const v = g.player.vehicle; if (v && s.manual) v.mGear = v.fitGear(); };
      bindR('#setHv', 'hunterVision'); bindR('#setMm', 'minimap'); bindR('#setBc', 'bulletCam'); bindR('#setFog', 'shortView'); bindR('#setBf', 'bigfootChase');
      el.querySelector('[data-controls]').onclick = () => this.openControls();
      el.querySelector('[data-title]').onclick = () => { this.close(); g.toTitle(); };
    });
  }
  openControls(back = true) {
    const rows = [['W A S D', 'Walk'], ['Shift', 'Sprint'], ['X', 'Toggle stalking pace (quiet)'], ['C / Z', 'Crouch / lie down: animals glow and show their names, and a bar shows how hidden you are'], ['Shift / X (crouched)', 'Scoot along faster (louder) / creep (quieter)'], ['Space', 'Jump'], ['E', 'Interact, talk, enter/exit vehicles'], ['Tab', 'Inventory, licences, photos and your cryptid notebook'], ['M', 'Map'], ['1 – 4', 'Cycle weapons / holster'], ['Right mouse', 'Aim / scope (wheel = zoom, orange dot = where the bullet lands)'], ['Left mouse', 'Shoot (bow: hold to draw)'], ['R', 'Reload · rangefinder while glassing'], ['Shift (aiming)', 'Hold breath'], ['B', 'Binoculars'], ['F', 'Use call · inspect tracks'], ['L', 'Headlamp (once you own one)'], ['H', 'Vehicle headlights'], ['N / ]', 'Radio on/off · next song'], ['V', 'Switch view: 1st, 3rd, 2nd person (on foot and in vehicles)'], ['H', 'On foot: whistle for your horse'], ['T', 'Vehicle: automatic / manual transmission'], ['Shift / Q', 'Manual: shift up / shift down (N, R, 1 to 5)'], ['Y', 'Hunting dog: heel / stay'], ['O', 'Whistle: call your dog back to you'], ['P', 'Phone: Dale hauls your vehicles & horses, buy cattle'], ['F5 / F9', 'Quick save / quick load'], ['K', 'Go home to your barn'], ['J', 'Go to Corlanes Sporting Goods'], ['U', 'Go to the dealership'], ['Shift + L', 'Go to the cow store (livestock board)'], ['Alt', 'Capture / release the mouse'], ['Arrow keys', 'Turn / look (works without the mouse)'], ['Esc', 'Pause menu']];
    this.panel(`<div class="pbox" style="width:min(560px,94vw)"><div class="phead"><h2>Controls</h2></div><div class="pbody"><div class="kv">${rows.map(([k, v]) => `<span><kbd>${k}</kbd></span><span>${v}</span>`).join('')}</div></div><div class="pfoot">${back ? '<button data-back>Back</button>' : ''}<button data-close>Close</button></div></div>`, (el) => { const b = el.querySelector('[data-back]'); if (b) b.onclick = () => this.openPause(); });
  }
}
