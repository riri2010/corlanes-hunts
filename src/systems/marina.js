// Marinas: Loon Lake Marina (freshwater boats) and Driftwood Landing (sea boats). Buy and tow boats, tackle, licences, sell your catch.
import * as THREE from 'three';
import { ITEMS, LICENSES } from '../data/items.js';
import { VEHICLES, Vehicle } from '../entities/vehicles.js';
import { fishValue, FISH } from './fishing.js';
import { fmtMoney, esc, clamp } from '../core/utils.js';

const gst = (p) => Math.round(p * 1.05 * 100) / 100;
const SUPPLY = { lake: ['rod_spin', 'rod_fly', 'spear_fish', 'spear_steel', 'tackle', 'lures', 'lure_jig', 'flies', 'bait_worms', 'bait_minnows', 'jerrycan'], sea: ['rod_surf', 'rod_spin', 'spear_fish', 'spear_steel', 'tackle', 'lure_jig', 'lures', 'bait_herring', 'bait_squid', 'bait_worms', 'jerrycan'] };

export class Marina {
  constructor(game) { this.game = game; }
  site(kind) { return this.game.marinas?.[kind]; }
  // a free berth beside the dock for a boat of this kind, or open water at the end
  slot(site, def) {
    const g = this.game, T = g.terrain, D = site.dock, c = Math.cos(D.rot), s = Math.sin(D.rot);
    const world = (lx, lz) => [D.x + lx * c + lz * s, D.z - lx * s + lz * c];
    const boats = g.vehicles.list.filter((v) => v.isBoat);
    const ok = (x, z) => T.rawDepth(x, z) >= Math.max(0.55, def.draft + 0.35) && boats.every((b) => Math.hypot(b.pos.x - x, b.pos.z - z) > (b.def.L + def.L) / 2 + 0.5);
    for (let zc = D.slot0 + def.L / 2; zc <= D.len - 1; zc += 0.9) for (const side of [1, -1]) {
      const lx = side * (D.w / 2 + def.W / 2 + 1.0), [x, z] = world(lx, zc); if (ok(x, z)) return { x, z, yaw: D.rot };
    }
    for (let r = 4; r < 40; r += 2) for (let a = 0; a < 16; a++) { const lx = Math.cos(a / 16 * 6.28) * r, lz = D.len + 4 + Math.sin(a / 16 * 6.28) * r, [x, z] = world(lx, lz); if (ok(x, z)) return { x, z, yaw: D.rot }; }
    return null;
  }
  buyBoat(kind, site) {
    const g = this.game, d = VEHICLES[kind], cost = Math.round(d.price * 1.05); const sl = this.slot(site, d);
    if (!sl) { g.ui.note('Every berth is full. Move a boat first.', 'bad'); return; }
    if (!g.economy.spend(cost, d.name)) return;
    const v = new Vehicle(g, kind, { owned: true, pos: new THREE.Vector3(sl.x, 0, sl.z), yaw: sl.yaw, fuel: d.fuelCap }); g.vehicles.list.push(v); g.audio?.cash(); g.ui.close();
    g.ui.note(`Purchased ${d.name} for ${fmtMoney(cost)}! It is tied up at the ${site.name} dock${d.power ? ' with a full tank' : ''}.`, 'good');
    g.ui.subtitle(`${site.keeper}: She floats. Mostly. Wear your life jacket, and watch your depth in the shallows.`, 5);
  }
  tow(v, site) {
    const g = this.game, fee = Math.round(60 + v.pos.distanceTo(new THREE.Vector3(site.dock.x, v.pos.y, site.dock.z)) * 0.06); const sl = this.slot(site, v.def);
    if (!sl) { g.ui.note('Every berth is full.', 'bad'); return; } if (!g.economy.spend(fee, 'Boat tow')) return;
    v.place(new THREE.Vector3(sl.x, 0, sl.z), sl.yaw); g.audio?.cash(); g.ui.note(`${site.keeper}'s crew towed your ${v.def.name} to the dock (${fmtMoney(fee)}).`, 'good');
  }
  open(kind) {
    const g = this.game, site = this.site(kind); if (!site) return; const L = g.licenses, inv = g.inventory;
    const h = g.time.hour; if (h < 6 || h >= 21) { g.ui.note(`${site.name} is closed. Open 6 AM to 9 PM.`, 'bad'); return; }
    const boats = Object.entries(VEHICLES).filter(([, d]) => d.type === 'boat' && (kind === 'sea' || d.marina === 'lake'));
    const row = (k) => { const d = ITEMS[k]; return `<div class="row"><div><b>${esc(d.name)}</b><small>${esc(d.desc || '')}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(gst(d.price))}</span><button data-buy="${k}">Buy</button></div></div>`; };
    const lic = (k) => { const d = LICENSES[k], has = L.has(k); return `<div class="row"><div><b>${esc(d.name)}</b><small>${esc(d.desc)}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(d.price)}</span>${has ? '<span class="tag on">Owned</span>' : `<button data-lic="${k}">Buy</button>`}</div></div>`; };
    const cont = [inv, ...g.vehicles.owned().filter((v) => v.isBoat && v.pos.distanceTo(new THREE.Vector3(site.dock.x, v.pos.y, site.dock.z)) < 90).map((v) => v.cargo)];
    const fish = cont.flatMap((c) => c.items.filter((s) => s.id === 'fish')); const total = fish.reduce((a, s) => a + fishValue(s), 0);
    const mine = g.vehicles.owned().filter((v) => v.isBoat);
    const rows = boats.map(([k, d]) => `<div class="row"><div><b>${esc(d.name)}</b><small>${esc(d.desc || '')}${d.power ? ` · ${d.power} hp · ${d.fuelCap} L tank` : ' · no fuel needed'}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(Math.round(d.price * 1.05))}</span><button data-boat="${k}">Buy</button></div></div>`).join('');
    const S = g.stats.fish;
    g.ui.panel(`<div class="pbox" style="width:min(980px,96vw)"><div class="phead"><h2>⚓ ${esc(site.name)}</h2><span class="muted">${esc(site.keeper)} · ${esc(g.economy.label())}</span></div><div class="pbody"><div class="cols"><div>
      <div class="sec">BOATS</div><div class="list">${rows}</div>
      <div class="sec">YOUR BOATS</div><div class="list">${mine.map((v, i) => `<div class="row"><div><b>${esc(v.def.name)}</b><small>${v.def.power ? `Fuel ${Math.round(v.fuel)}/${v.def.fuelCap} L · ` : ''}hull ${Math.round(v.cond)}% · ${this.where(v, site)}</small></div><button data-tow="${i}">Tow to dock</button></div>`).join('') || '<p class="muted">You don\'t own a boat yet.</p>'}</div>
      </div><div>
      <div class="sec">LICENCES</div><div class="list">${lic('fishing')}${lic('tidal')}</div>
      <div class="sec">TACKLE & SUPPLIES</div><div class="list">${SUPPLY[kind].filter((k) => ITEMS[k]).map(row).join('')}</div>
      <div class="sec">SELL YOUR CATCH</div><div class="list"><div class="row"><div><b>${fish.length ? `${fish.length} fish` : 'No fish on you'}</b><small>${fish.length ? 'Pack and nearby boats. Fresher fish pay more.' : 'Catch some and come back. Fish paid by weight and species.'}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(total)}</span><button data-sell ${fish.length ? '' : 'disabled'}>Sell all</button></div></div></div>
      <p class="muted" style="margin-top:8px">${S ? `You've landed ${S.total} fish (${S.kg.toFixed(1)} kg). Biggest: ${S.best ? esc(FISH[S.best.id].name) + ' ' + S.best.kg.toFixed(1) + ' kg' : '—'}.` : 'Press 0 for your rod. Fish at dawn and dusk. Ocean salmon and halibut need the heavy rod and a tidal licence.'}</p>
      </div></div></div><div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
      const again = () => this.open(kind);
      el.querySelectorAll('[data-boat]').forEach((b) => b.onclick = () => this.buyBoat(b.dataset.boat, site));
      el.querySelectorAll('[data-buy]').forEach((b) => b.onclick = () => { const k = b.dataset.buy; if (!g.economy.spend(gst(ITEMS[k].price), ITEMS[k].name)) return; g.shop.give(k); g.audio?.cash(); g.ui.note(`Bought ${ITEMS[k].name}`, 'good'); again(); });
      el.querySelectorAll('[data-lic]').forEach((b) => b.onclick = () => { L.buy(b.dataset.lic); again(); });
      el.querySelectorAll('[data-tow]').forEach((b) => b.onclick = () => { this.tow(mine[+b.dataset.tow], site); again(); });
      const sb = el.querySelector('[data-sell]'); if (sb) sb.onclick = () => { const r = g.fishing.sellAll(cont); if (r.n) { g.economy.earn(r.total, 'Sold fish'); g.audio?.cash(); g.ui.note(`Sold ${r.n} fish for ${fmtMoney(r.total)}.`, 'good'); } again(); };
    });
  }
  where(v, site) { const d = v.pos.distanceTo(new THREE.Vector3(site.dock.x, v.pos.y, site.dock.z)); return d < 40 ? 'at this dock' : d < 1000 ? `${Math.round(d)} m away` : `${(d / 1000).toFixed(1)} km away`; }
}
