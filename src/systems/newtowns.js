// Shops of Driftwood Bay and Bunker's Rest: cafes, general stores, a trading post, inns.
import { ITEMS } from '../data/items.js';
import { fmtMoney, esc, clamp, mulberry32 } from '../core/utils.js';
import { itemName } from '../data/items.js';

const gst = (p) => Math.round(p * 1.05 * 100) / 100;
const hrs = (h) => { const x = Math.floor(h) % 24; return (x % 12 || 12) + (x < 12 ? ' AM' : ' PM'); };

export class NewTowns {
  constructor(game) { this.game = game; }
  get g() { return this.game; }
  isOpen(name, h0, h1) { const h = this.g.time.hour; if (h >= h0 && h < h1) return true; this.g.ui.note(`${name} is closed. Open ${hrs(h0)} to ${hrs(h1)}.`, 'bad'); return false; }

  // menu rows: [name, desc, price, {f,d,b,r}] ; gossip: array of strings
  eatery(title, who, menu, gossip, open = [6, 22]) {
    const g = this.g; if (!this.isOpen(title, open[0], open[1])) return; const S = g.survival;
    g.ui.panel(`<div class="pbox" style="width:min(720px,94vw)"><div class="phead"><h2>${esc(title)}</h2><span class="muted">${esc(who)} · ${esc(g.economy.label())}</span></div><div class="pbody"><p class="muted" style="margin-top:0">Food ${Math.round(S.hunger)}% · Water ${Math.round(S.thirst)}% · Body ${S.body.toFixed(1)}°C. You eat it right here.</p><div class="list">${menu.map((m, i) => `<div class="row"><div><b>${esc(m[0])}</b><small>${esc(m[1])}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(m[2])}</span><button data-eat="${i}">Order</button></div></div>`).join('')}</div><div class="sec">LOCAL TALK</div><p class="muted" id="gossip">Ask ${esc(who)} what is new around here.</p></div><div class="pfoot"><button id="gossipBtn">Ask for gossip</button><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-eat]').forEach((b) => b.onclick = () => {
        const m = menu[+b.dataset.eat], e = m[3]; if (e.f && S.hunger > 96) { g.ui.note('You are stuffed. Try a hot drink.', 'info'); return; } if (!g.economy.spend(m[2], title + ': ' + m[0])) return;
        S.hunger = clamp(S.hunger + e.f, 0, 100); S.thirst = clamp(S.thirst + e.d, 0, 100); S.body = Math.min(37.4, S.body + (e.b || 0)); if (e.r) S.fatigue = Math.max(0, S.fatigue - e.r);
        e.f ? g.audio?.eat() : g.audio?.drink(); g.ui.note(`${m[0]}. Delicious.`, 'good'); this.eatery(title, who, menu, gossip, open);
      });
      el.querySelector('#gossipBtn').onclick = () => { el.querySelector('#gossip').textContent = gossip[Math.floor(Math.random() * gossip.length)]; g.audio?.click(); };
    });
  }
  vendor(title, who, groups, note, open = [7, 21], sellBack = false) {
    const g = this.g; if (!this.isOpen(title, open[0], open[1])) return;
    const day = Math.floor(g.time.total / 1440), r = mulberry32(day * 811 + title.length); const all = groups.flatMap((x) => x[1]).filter((k) => ITEMS[k]); const special = all[Math.floor(r() * all.length)];
    const price = (k) => gst(ITEMS[k].price * (k === special ? 0.85 : 1));
    const row = (k) => { const d = ITEMS[k]; return `<div class="row"><div><b>${esc(d.name)}${k === special ? ' <span class="tag on">Today 15% off</span>' : ''}</b><small>${esc(d.desc || '')}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(price(k))}</span><button data-buy="${k}">Buy</button></div></div>`; };
    const sells = sellBack ? g.inventory.items.map((s, i) => [s, i, Math.round(g.shop.sellValue(s) * 1.12)]).filter((x) => x[2] > 0) : [];
    g.ui.panel(`<div class="pbox" style="width:min(900px,95vw)"><div class="phead"><h2>${esc(title)}</h2><span class="muted">${esc(who)} · GST included · ${esc(g.economy.label())}</span></div><div class="pbody"><div class="cols"><div>${groups.map(([t, ids]) => `<div class="sec">${t}</div><div class="list">${ids.filter((k) => ITEMS[k]).map(row).join('')}</div>`).join('')}</div><div>${sellBack ? `<div class="sec">WE BUY PELTS, HIDES & ANTLERS · +12% over town</div><div class="list">${sells.map(([s, i, v]) => `<div class="row"><div><b>${esc(itemName(s))}</b><small>${esc(s.data?.detail || '')}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(v)}</span><button data-sell="${i}">Sell</button></div></div>`).join('') || '<p class="muted">Nothing I\'d buy. Bring me hides, pelts, antlers and sheds.</p>'}</div>` : ''}<div class="sec">${esc(who.toUpperCase())} SAYS</div><p class="muted">${esc(note)}</p></div></div></div><div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-buy]').forEach((b) => b.onclick = () => { const k = b.dataset.buy; if (!g.economy.spend(price(k), ITEMS[k].name)) return; g.shop.give(k); g.audio?.cash(); g.ui.note(`Bought ${ITEMS[k].name}`, 'good'); this.vendor(title, who, groups, note, open, sellBack); });
      el.querySelectorAll('[data-sell]').forEach((b) => b.onclick = () => { const s = g.inventory.items[+b.dataset.sell]; const v = Math.round(g.shop.sellValue(s) * 1.12); g.inventory.removeStack(s); g.economy.earn(v, 'Sold ' + itemName(s)); g.audio?.cash(); g.ui.note(`Sold ${itemName(s)} for ${fmtMoney(v)}`, 'good'); this.vendor(title, who, groups, note, open, sellBack); });
    });
  }
  inn(title, who, rate) {
    const g = this.g; const S = g.survival;
    g.ui.panel(`<div class="pbox" style="width:min(520px,94vw)"><div class="phead"><h2>${esc(title)}</h2><span class="muted">${esc(who)} · ${esc(g.economy.label())}</span></div><div class="pbody"><p style="margin-top:0">A clean room, a warm bed and the game saves when you sleep. Checkout is noon.</p><div class="row"><div><b>Room for the night</b><small>Good for twelve hours, sleep as long as you like.</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(rate)}</span><button class="primary" data-room>Book &amp; sleep</button></div></div></div><div class="pfoot"><button data-close>Not now</button></div></div>`, (el) => {
      el.querySelector('[data-room]').onclick = () => { if (!g.economy.spend(rate, title)) return; S.motelUntil = g.time.total + 12 * 60; g.audio?.cash(); g.ui.close(); S.openSleep('motel'); };
    });
  }
}
