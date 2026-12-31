// Inventory, storage containers, money and hunting licences.
import { ITEMS, LICENSES, itemDef, itemName, itemWeight } from '../data/items.js';
import { fmtMoney, clamp } from '../core/utils.js';
import { MONTHS } from '../world/time.js';

const stackable = (s) => !s.data;

export class Container {
  constructor(id, cap, name, { spoil = 1, meatOnly = false } = {}) { this.id = id; this.cap = cap; this.name = name; this.items = []; this.spoil = spoil; this.meatOnly = meatOnly; }
  weight() { let w = 0; for (const s of this.items) w += itemWeight(s) * (s.qty || 1); return w; }
  count(id) { let n = 0; for (const s of this.items) if (s.id === id) n += s.qty || 1; return n; }
  find(id) { return this.items.find((s) => s.id === id); }
  canFit(s) { return this.weight() + itemWeight(s) * (s.qty || 1) <= this.cap + 1e-6; }
  add(s) {
    if (typeof s === 'string') s = { id: s, qty: 1 };
    if (stackable(s)) { const ex = this.items.find((x) => x.id === s.id && !x.data); if (ex) { ex.qty = (ex.qty || 1) + (s.qty || 1); return ex; } }
    s.qty = s.qty || 1; this.items.push(s); return s;
  }
  remove(id, qty = 1) {
    for (let i = this.items.length - 1; i >= 0 && qty > 0; i--) { const s = this.items[i]; if (s.id !== id) continue; const take = Math.min(qty, s.qty || 1); s.qty = (s.qty || 1) - take; qty -= take; if (s.qty <= 0) this.items.splice(i, 1); }
    return qty <= 0;
  }
  removeStack(s, qty = null) { const i = this.items.indexOf(s); if (i < 0) return false; if (qty && (s.qty || 1) > qty) { s.qty -= qty; return true; } this.items.splice(i, 1); return true; }
  serialize() { return { cap: this.cap, items: this.items }; }
  load(d) { this.items = d.items || []; if (d.cap) this.cap = Math.max(this.cap, d.cap); }
}

export class Inventory extends Container {
  constructor(game) {
    super('player', 25, 'Backpack'); this.game = game;
    this.slots = { jacket: null, vest: null, pants: null, hat: null, gloves: null, boots: null, buckle: null, pack: null };
    this.weapon = null;   // item id of equipped weapon
    this.loaded = {};     // weaponId -> rounds in magazine
    this.optic = null;    // binocular id in use
  }
  get capacity() { const p = this.slots.pack ? ITEMS[this.slots.pack].capacity : 0; return 25 + p; }
  weight() { let w = super.weight(); for (const k in this.slots) if (this.slots[k]) w += (ITEMS[this.slots[k]].w || 0) * 0.5; return w; }
  encumbrance() { this.cap = this.capacity; return this.weight() / this.cap; }
  has(id) { return this.count(id) > 0 || Object.values(this.slots).includes(id); }
  isWearing(id) { return Object.values(this.slots).includes(id); }
  wornList() { return Object.values(this.slots).filter(Boolean).map((id) => ITEMS[id]); }
  warmth() { return this.wornList().reduce((a, d) => a + (d.warmth || 0), 0); }
  camo() { const l = this.wornList().filter((d) => d.slot === 'jacket' || d.slot === 'pants'); if (!l.length) return 0.1; return l.reduce((a, d) => a + (d.camo || 0), 0) / 2; }
  gearNoise() { const l = this.wornList(); let n = 1; for (const d of l) n *= d.noise || 1; return clamp(n, 0.5, 2); }
  waterproof() { const j = this.slots.jacket && ITEMS[this.slots.jacket]; return !!(j && j.waterproof); }
  scentMult() { let s = 1; for (const d of this.wornList()) if (d.scent) s *= 1 - d.scent; const b = this.game.survival?.scentBuff || 0; return s * (1 - b); }
  equip(id) {
    const d = ITEMS[id]; if (!d) return;
    if (d.slot && d.slot !== 'optic') { if (!this.remove(id, 1)) return; const old = this.slots[d.slot]; if (old) this.add(old); this.slots[d.slot] = id; this.game.ui?.note(`Wearing ${d.name}`, 'info'); this.game.audio?.cloth(); }
    else if (d.cat === 'weapon') { if (!this.has(id)) return; this.weapon = this.weapon === id ? null : id; if (this.loaded[id] === undefined) this.loaded[id] = 0; this.game.hunting?.onEquip(); }
    else if (d.cat === 'optics' && d.zoom) { this.optic = id; this.game.ui?.note(`${d.name} ready (B)`, 'info'); }
  }
  unequip(slot) { const id = this.slots[slot]; if (!id) return; this.slots[slot] = null; this.add(id); this.game.audio?.cloth(); }
  bestOptic() { if (this.optic && this.has(this.optic)) return this.optic; for (const id of ['binos_10x42', 'binos_8x42']) if (this.has(id)) return id; return null; }
  serialize() { return { ...super.serialize(), slots: this.slots, weapon: this.weapon, loaded: this.loaded, optic: this.optic }; }
  load(d) { super.load(d); this.slots = { ...this.slots, ...(d.slots || {}) }; this.weapon = d.weapon; this.loaded = d.loaded || {}; this.optic = d.optic; }
}

export class Storage {
  constructor(game) {
    this.game = game; this.map = new Map();
    this.ensure('freezer', 150, 'Chest freezer', { spoil: 0, meatOnly: true });
    this.ensure('locker', 300, 'Gear locker');
  }
  ensure(id, cap, name, opts) { if (!this.map.has(id)) this.map.set(id, new Container(id, cap, name || id, opts)); else if (cap) this.map.get(id).cap = Math.max(this.map.get(id).cap, cap); return this.map.get(id); }
  get(id) { if (id === 'player') return this.game.inventory; if (id === 'storage') return this.ensure('storage', 400, 'Storage building'); if (id === 'coolshed') return this.ensure('coolshed', 300, 'Walk-in cooler', { spoil: 0.02, meatOnly: true }); return this.map.get(id); }
  all() { return [this.game.inventory, ...this.map.values()]; }
  // meat spoilage, called with elapsed game hours
  tick(hours) {
    const temp = this.game.weather.temp;
    const base = clamp((temp + 2) / 10, 0.04, 3) * 1.1; // % per hour
    const playerCooler = this.game.inventory.has('cooler_50') || this.game.inventory.has('cooler_110');
    for (const c of this.all()) {
      let mult = c.spoil; if (c === this.game.inventory && playerCooler) mult = 0.12;
      if (c.vehicleCooler) mult = 0.1;
      if (mult <= 0) continue;
      for (const s of c.items) if (s.data && s.data.fresh !== undefined) {
        const m = s.id === 'quarter' ? 1 : s.id === 'meat' ? 0.8 : s.id === 'meal' ? 1.5 : 1;
        s.data.fresh = Math.max(0, s.data.fresh - base * mult * m * hours);
      }
    }
  }
  serialize() { const o = {}; for (const [k, c] of this.map) o[k] = { ...c.serialize(), name: c.name, spoil: c.spoil, meatOnly: c.meatOnly }; return o; }
  load(d) { for (const [k, v] of Object.entries(d || {})) { const c = this.ensure(k, v.cap, v.name, { spoil: v.spoil ?? 1, meatOnly: v.meatOnly }); c.load(v); } }
}

export class Economy {
  constructor(game) { this.game = game; this._m = 14500; this.sandbox = false; this.log = []; }
  // Sandbox mode: the wallet never runs dry and never goes down.
  get money() { return this.sandbox ? 999999999 : this._m; }
  set money(v) { if (!this.sandbox) this._m = v; }
  label() { return this.sandbox ? '∞ Sandbox' : fmtMoney(this._m); }
  spend(amt, why) { if (this.sandbox) { this.log.push([this.game.time.total, -amt, why]); this.game.taxes?.track(-amt, why); return true; } if (this.money < amt - 0.001) { this.game.ui?.note(`Not enough money (${fmtMoney(amt)} needed).`, 'bad'); this.game.audio?.deny(); return false; } this.money -= amt; this.log.push([this.game.time.total, -amt, why]); this.game.taxes?.track(-amt, why); return true; }
  earn(amt, why) { this.money += amt; this.log.push([this.game.time.total, amt, why]); this.game.taxes?.track(amt, why); }
  serialize() { return { money: this._m, sandbox: this.sandbox }; }
  load(d) { this.sandbox = !!d.sandbox; this._m = d.money ?? 14500; }
}

export class Licenses {
  constructor(game) { this.game = game; this.owned = {}; this.used = {}; this.harvests = []; }
  has(k) { return (this.owned[k] || 0) > 0; }
  buy(k) {
    const L = LICENSES[k]; const g = this.game;
    if (k !== 'hunter' && k !== 'fishing' && k !== 'tidal' && !this.has('hunter')) { g.ui.note('You need a Resident Hunting Licence first.', 'bad'); return false; }
    if ((this.owned[k] || 0) >= (L.limit || 1)) { g.ui.note(`You've reached the limit for ${L.name}.`, 'bad'); return false; }
    if (L.price > 0 && !g.economy.spend(L.price, L.name)) return false;
    this.owned[k] = (this.owned[k] || 0) + 1; g.ui.note(`Purchased: ${L.name}`, 'good'); g.audio?.cash(); return true;
  }
  inSeason(L) {
    const { month, day } = this.game.time.date; const md = month * 100 + day;
    const within = (r) => { if (!r) return false; const a = r[0][0] * 100 + r[0][1], b = r[1][0] * 100 + r[1][1]; return a <= b ? md >= a && md <= b : md >= a || md <= b; };
    return within(L.open) || within(L.open2);
  }
  keyFor(species) { for (const [k, L] of Object.entries(LICENSES)) { const sp = L.species; if (sp === species || (Array.isArray(sp) && sp.includes(species))) return k; } return null; }
  status(species, legend) {
    if (legend) return this.has('hunter') ? { ok: true, key: null, legend: true } : { ok: false, why: 'You have no Resident Hunting Licence.' }; // the legends need no tag and have no season
    if (species === 'grizzly') return { ok: false, why: 'Grizzly bears are protected. There is no open season in BC.' };
    if (species === 'coyote') return this.has('hunter') ? { ok: true, key: null } : { ok: false, why: 'You need a hunting licence, even for coyotes.' };
    const k = this.keyFor(species); if (!k) return { ok: false, why: 'No licence exists for that.' };
    const L = LICENSES[k];
    if (!this.has('hunter')) return { ok: false, why: 'You have no Resident Hunting Licence.' };
    if (!this.inSeason(L)) return { ok: false, why: `${L.name}: season is closed.` };
    const avail = (this.owned[k] || 0) - (this.used[k] || 0);
    if (L.limit >= 99) return this.has(k) ? { ok: true, key: k, bird: true } : { ok: false, why: `You need a ${L.name}.` };
    if (avail <= 0) return { ok: false, why: this.has(k) ? `Your ${L.name} is already used.` : `You need a ${L.name}.` };
    return { ok: true, key: k };
  }
  useTag(species) { const s = this.status(species); if (!s.ok) return false; if (s.key && !s.bird) this.used[s.key] = (this.used[s.key] || 0) + 1; return true; }
  seasonText(k) { const L = LICENSES[k]; if (!L.open) return 'Year-round'; const f = (r) => `${MONTHS[r[0][0] - 1].slice(0, 3)} ${r[0][1]} – ${MONTHS[r[1][0] - 1].slice(0, 3)} ${r[1][1]}`; return f(L.open) + (L.open2 ? ` & ${f(L.open2)}` : ''); }
  serialize() { return { owned: this.owned, used: this.used, harvests: this.harvests }; }
  load(d) { this.owned = d.owned || {}; this.used = d.used || {}; this.harvests = d.harvests || []; }
}
