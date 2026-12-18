// Fireweed Flats shop row: diner, general store, health clinic, credit union, pawn shop and Cobus's dirt-bike shop.
import { ITEMS } from '../data/items.js';
import { VEHICLES, PAINTS } from '../entities/vehicles.js';
import { fmtMoney, esc, clamp, mulberry32 } from '../core/utils.js';

const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const gst = (p) => Math.round(p * 1.05 * 100) / 100;
const hrs = (h) => { const x = Math.floor(h) % 24; return (x % 12 || 12) + (x < 12 || x === 24 ? ' AM' : ' PM'); };
const SELLABLE = new Set(['weapon', 'optics', 'clothing', 'camping', 'gear', 'fishing', 'call', 'pack', 'tack']);

export class TownShops {
  constructor(game) { this.game = game; }
  get g() { return this.game; }
  isOpen(name, h0, h1) {
    const h = this.g.time.hour;
    if (h >= h0 && h < h1) return true;
    this.g.ui.note(`${name} is closed. Open ${hrs(h0)} to ${hrs(h1)}.`, 'bad'); return false;
  }

  // ---------------------------------------------------------------- Hazel's General Store
  openGeneral() {
    const g = this.g; if (!this.isOpen("Hazel's General Store", 7, 21)) return;
    const day = Math.floor(g.time.total / 1440), r = mulberry32(day * 977 + 5);
    const foods = ['sandwich', 'apple', 'trailmix', 'pop', 'energy', 'noodles', 'chocolate', 'granola', 'jerky', 'chili', 'water'];
    const special = foods[Math.floor(r() * foods.length)];
    const goods = ['headlamp', 'jerrycan', 'bearspray', 'game_bags', 'scent_spray', 'cover_scent', 'firstaid'].filter((k) => ITEMS[k]);
    const price = (k) => gst(ITEMS[k].price * (k === special ? 0.8 : 1));
    const row = (k) => { const d = ITEMS[k]; return `<div class="row"><div><b>${esc(d.name)}${k === special ? ' <span class="tag on">Today 20% off</span>' : ''}</b><small>${esc(d.desc || '')}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(price(k))}</span><button data-buy="${k}">Buy</button></div></div>`; };
    g.ui.panel(`<div class="pbox" style="width:min(820px,95vw)"><div class="phead"><h2>Hazel's General Store</h2><span class="muted">GST included · ${esc(g.economy.label())}</span></div><div class="pbody"><div class="cols"><div><div class="sec">GROCERIES & SNACKS</div><div class="list">${foods.map(row).join('')}</div></div><div><div class="sec">HARDWARE & SUPPLIES</div><div class="list">${goods.map(row).join('')}</div><div class="sec">HAZEL SAYS</div><p class="muted">"Groceries, hardware, a little bit of everything. For rifles, optics and proper clothes, go see Greg at Corlanes. For fuel, the station. For a burger, Doris. I mind the rest."</p></div></div></div><div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-buy]').forEach((b) => b.onclick = () => { const k = b.dataset.buy; if (!g.economy.spend(price(k), ITEMS[k].name)) return; g.shop.give(k); g.audio?.cash(); g.ui.note(`Bought ${ITEMS[k].name}`, 'good'); this.openGeneral(); });
    });
  }

  // ---------------------------------------------------------------- Health clinic
  openClinic() {
    const g = this.g; if (!this.isOpen('The Health Clinic', 8, 20)) return;
    const hp = Math.round(g.player.health), cold = g.survival.body < 36.3;
    const svc = [
      ['checkup', 'Check-up & treatment', `Patch up whatever is wrong. Heals you to full health. You're at ${hp}%.`, 80, hp < 100],
      ['warm', 'Warm-up & thermal blanket', 'Hot drink, heat pack and a warm room. Brings your body temperature back to normal.' + (cold ? ' You could use it.' : ''), 40, g.survival.body < 36.9],
      ['rest', 'Rest in the recovery room', 'An hour on a clean cot. Takes the edge off your fatigue.', 25, g.survival.fatigue > 15],
      ['vit', 'Multivitamins & electrolytes', 'Top up hunger and thirst a little and shake off the sluggishness.', 15, true],
    ];
    g.ui.panel(`<div class="pbox" style="width:min(720px,94vw)"><div class="phead"><h2>Fireweed Health Clinic</h2><span class="muted">Nurse Pam · ${esc(g.economy.label())}</span></div><div class="pbody"><p class="muted" style="margin-top:0">Health ${hp}% · Food ${Math.round(g.survival.hunger)}% · Water ${Math.round(g.survival.thirst)}% · Rest ${Math.round(100 - g.survival.fatigue)}%</p><div class="list">${svc.map(([k, t, d, p, ok]) => `<div class="row"><div><b>${t}</b><small>${esc(d)}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(p)}</span><button data-svc="${k}" data-p="${p}" ${ok ? '' : 'disabled'}>${ok ? 'Book' : 'Not needed'}</button></div></div>`).join('')}</div><div class="sec">PHARMACY</div><div class="list">${['firstaid'].map((k) => `<div class="row"><div><b>${esc(ITEMS[k].name)}</b><small>${esc(ITEMS[k].desc)}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(gst(ITEMS[k].price))}</span><button data-buy="${k}">Buy</button></div></div>`).join('')}</div></div><div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-svc]').forEach((b) => b.onclick = () => {
        const k = b.dataset.svc, p = +b.dataset.p; if (!g.economy.spend(p, 'Clinic')) return; const S = g.survival;
        if (k === 'checkup') { g.player.health = 100; g.ui.note('Nurse Pam patched you up. You are at full health.', 'good'); }
        if (k === 'warm') { S.body = Math.max(S.body, 37.1); g.player.wet = 0; g.ui.note('Warmed up. Body temperature back to normal.', 'good'); }
        if (k === 'rest') { S.fatigue = Math.max(0, S.fatigue - 30); g.time.total += 60; g.ui.note('An hour on the cot. You feel more rested.', 'good'); }
        if (k === 'vit') { S.hunger = clamp(S.hunger + 10, 0, 100); S.thirst = clamp(S.thirst + 15, 0, 100); S.fatigue = Math.max(0, S.fatigue - 5); g.ui.note('You feel a bit better.', 'good'); }
        g.audio?.cash(); this.openClinic();
      });
      el.querySelectorAll('[data-buy]').forEach((b) => b.onclick = () => { const k = b.dataset.buy; if (!g.economy.spend(gst(ITEMS[k].price), ITEMS[k].name)) return; g.shop.give(k); g.audio?.cash(); g.ui.note(`Bought ${ITEMS[k].name}`, 'good'); this.openClinic(); });
    });
  }

  // ---------------------------------------------------------------- Credit union: savings (4% APR) and loans (9% APR)
  bankState() {
    const g = this.g; const B = (g.stats.bank ||= { bal: 0, loan: 0, day: Math.floor(g.time.total / 1440), earned: 0, paid: 0 });
    const today = Math.floor(g.time.total / 1440), n = today - B.day;
    if (n > 0) { const sv = B.bal * (Math.pow(1 + 0.04 / 365, n) - 1), ln = B.loan * (Math.pow(1 + 0.09 / 365, n) - 1); B.bal += sv; B.loan += ln; B.earned += sv; B.paid += ln; B.day = today; }
    else if (n < 0) B.day = today;
    return B;
  }
  openBank(atm) {
    const g = this.g; if (!atm && !this.isOpen('The Credit Union', 9, 17)) return;
    const B = this.bankState(); const bal = Math.round(B.bal * 100) / 100, loan = Math.round(B.loan * 100) / 100, LIMIT = 25000;
    const cash = g.economy.money, room = Math.max(0, LIMIT - loan);
    const amts = [100, 500, 1000, 5000];
    g.ui.panel(`<div class="pbox" style="width:min(780px,95vw)"><div class="phead"><h2>${atm ? 'ATM' : 'Fireweed Credit Union'}</h2><span class="muted">Cash on hand ${esc(g.economy.label())}</span></div><div class="pbody"><div class="cols"><div><div class="sec">SAVINGS · 4% a year</div><p style="font-size:26px;margin:2px 0">${fmtMoney(bal)}</p><p class="muted">Interest earned so far ${fmtMoney(B.earned)}. Paid daily.</p><div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0"><span class="muted" style="width:70px">Deposit</span>${amts.map((a) => `<button data-dep="${a}">${fmtMoney(a)}</button>`).join('')}<button data-dep="all">All</button></div><div style="display:flex;gap:6px;flex-wrap:wrap"><span class="muted" style="width:70px">Withdraw</span>${amts.map((a) => `<button data-wd="${a}">${fmtMoney(a)}</button>`).join('')}<button data-wd="all">All</button></div></div>
      <div><div class="sec">${atm ? 'LOAN BALANCE' : 'LOANS · 9% a year'}</div><p style="font-size:26px;margin:2px 0;color:${loan > 0 ? '#ff9a8a' : 'inherit'}">${fmtMoney(loan)}</p><p class="muted">Limit ${fmtMoney(LIMIT)} · you can borrow ${fmtMoney(room)} more. Interest builds daily until you pay it back. Interest paid ${fmtMoney(B.paid)}.</p>${atm ? '' : `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0"><span class="muted" style="width:70px">Borrow</span>${[1000, 5000, 10000].map((a) => `<button data-bor="${a}" ${room >= a ? '' : 'disabled'}>${fmtMoney(a)}</button>`).join('')}</div>`}<div style="display:flex;gap:6px;flex-wrap:wrap"><span class="muted" style="width:70px">Repay</span>${amts.map((a) => `<button data-rep="${a}" ${loan > 0 ? '' : 'disabled'}>${fmtMoney(a)}</button>`).join('')}<button data-rep="all" ${loan > 0 ? '' : 'disabled'}>All</button></div></div></div><p class="muted" style="margin-top:10px">Net worth in the bank: ${fmtMoney(bal - loan)}${g.economy.sandbox ? ' · Sandbox: cash is unlimited.' : ''}</p></div><div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
      const again = () => { g.audio?.click(); this.openBank(atm); };
      el.querySelectorAll('[data-dep]').forEach((b) => b.onclick = () => { let a = b.dataset.dep === 'all' ? Math.floor(g.economy.money) : +b.dataset.dep; if (g.economy.sandbox && b.dataset.dep === 'all') a = 0; if (a <= 0) return; if (!g.economy.spend(a, 'Bank deposit')) return; B.bal += a; again(); });
      el.querySelectorAll('[data-wd]').forEach((b) => b.onclick = () => { const a = b.dataset.wd === 'all' ? B.bal : Math.min(+b.dataset.wd, B.bal); if (a <= 0.005) return; B.bal -= a; g.economy.earn(a, 'Bank withdrawal'); again(); });
      el.querySelectorAll('[data-bor]').forEach((b) => b.onclick = () => { const a = +b.dataset.bor; if (a > room) return; B.loan += a; g.economy.earn(a, 'Loan'); g.ui.note(`Loan approved: ${fmtMoney(a)} at 9% a year.`, 'info'); again(); });
      el.querySelectorAll('[data-rep]').forEach((b) => b.onclick = () => { let a = b.dataset.rep === 'all' ? B.loan : Math.min(+b.dataset.rep, B.loan); a = Math.round(a * 100) / 100; if (a <= 0) return; if (!g.economy.spend(a, 'Loan repayment')) return; B.loan = Math.max(0, B.loan - a); if (B.loan < 0.01) B.loan = 0; again(); });
    });
  }

  // ---------------------------------------------------------------- Sal's pawn shop
  pawnStock() {
    const g = this.g; const P = (g.stats.pawn ||= { day: -1, stock: [], sold: [] }); const day = Math.floor(g.time.total / 1440);
    if (P.day !== day) {
      const r = mulberry32(day * 7919 + 13); const pool = Object.keys(ITEMS).filter((k) => { const d = ITEMS[k]; return SELLABLE.has(d.cat) && d.price >= 20 && d.price <= 1400 && d.cat !== 'tack'; });
      const pick = new Set(); while (pick.size < 7 && pick.size < pool.length) pick.add(pool[Math.floor(r() * pool.length)]);
      P.day = day; P.stock = [...pick]; P.sold = [];
    }
    return P;
  }
  openPawn(tab = 'sell') {
    const g = this.g; if (!this.isOpen("Sal's Pawn & Loan", 10, 19)) return; const P = this.pawnStock(), inv = g.inventory;
    const offer = (id) => { const d = ITEMS[id]; return Math.max(1, Math.round(d.price * (d.cat === 'weapon' ? 0.4 : 0.35))); };
    const sellRows = inv.items.filter((s) => ITEMS[s.id] && SELLABLE.has(ITEMS[s.id].cat) && ITEMS[s.id].price > 0).map((s) => { const d = ITEMS[s.id], q = s.qty || 1, o = offer(s.id); return `<div class="row"><div><b>${esc(d.name)}${q > 1 ? ' ×' + q : ''}</b><small>Retail ${fmtMoney(d.price)}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(o)}</span><button data-sell="${inv.items.indexOf(s)}">Sell${q > 1 ? ' one' : ''}</button></div></div>`; }).join('') || '<p class="muted">Nothing in your pack that Sal wants. He buys weapons, optics, clothing, camping and fishing gear, and tools.</p>';
    const buyRows = P.stock.map((id, i) => { const d = ITEMS[id], p = Math.max(1, Math.round(d.price * 0.6)), sold = P.sold.includes(id); return `<div class="row"><div><b>${esc(d.name)}</b><small>${esc(d.desc || '')} · Retail ${fmtMoney(d.price)}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(p)}</span>${sold ? '<span class="tag">Sold</span>' : `<button data-buy="${i}" data-p="${p}">Buy</button>`}</div></div>`; }).join('');
    g.ui.panel(`<div class="pbox" style="width:min(760px,94vw)"><div class="phead"><h2>Sal's Pawn & Loan</h2><span class="muted">${esc(g.economy.label())}</span></div><div class="pbody"><div style="display:flex;gap:6px;margin-bottom:10px"><button data-tab="sell" class="${tab === 'sell' ? 'primary' : ''}">Sell to Sal</button><button data-tab="buy" class="${tab === 'buy' ? 'primary' : ''}">Today's used stock</button></div><div class="list">${tab === 'sell' ? sellRows : buyRows}</div><p class="muted">${tab === 'sell' ? 'Sal pays about 35% of retail (40% for guns). No questions asked, mostly.' : 'Used gear at about 60% of retail. The stock changes every day.'}</p></div><div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => this.openPawn(b.dataset.tab));
      el.querySelectorAll('[data-sell]').forEach((b) => b.onclick = () => {
        const s = inv.items[+b.dataset.sell]; if (!s) return; const id = s.id, o = offer(id); inv.removeStack(s, 1); if (inv.weapon === id && !inv.has(id)) { inv.weapon = null; g.hunting?.onEquip?.(); }
        g.economy.earn(o, 'Pawn: ' + ITEMS[id].name); g.audio?.cash(); g.ui.note(`Sold ${ITEMS[id].name} for ${fmtMoney(o)}`, 'good'); this.openPawn('sell');
      });
      el.querySelectorAll('[data-buy]').forEach((b) => b.onclick = () => {
        const id = P.stock[+b.dataset.buy], d = ITEMS[id]; if (d.cat === 'weapon' && !g.licenses.has('hunter')) { g.ui.note('Sal: "Sorry. I can\'t sell you a firearm without a valid PAL."', 'bad'); return; }
        if (!g.economy.spend(+b.dataset.p, d.name)) return; P.sold.push(id); g.shop.give(id); g.audio?.cash(); g.ui.note(`Bought ${d.name}`, 'good'); this.openPawn('buy');
      });
    });
  }

  // ---------------------------------------------------------------- Fireweed Diner
  openDiner() {
    const g = this.g; if (!this.isOpen('Fireweed Diner', 6, 22)) return; const S = g.survival;
    const menu = [
      ['Lumberjack breakfast', 'Eggs, bacon, hash browns, toast and a pot of coffee.', 15, { f: 60, d: 10, b: 0.4, r: 4 }],
      ['Classic burger & fries', 'Half-pound of local beef. The fries are the point.', 17, { f: 55, d: 5, b: 0.2 }],
      ['Chicken noodle soup', 'Hot and salty. Doris says it cures everything.', 9, { f: 30, d: 15, b: 0.7 }],
      ['Slice of saskatoon pie', 'Tart berries, flaky crust and a scoop of ice cream.', 6, { f: 18, d: 0, b: 0.1 }],
      ['Coffee, bottomless', 'Hot, black and strong enough to stand a spoon in.', 3, { f: 0, d: 12, b: 0.5, r: 6 }],
      ['Chocolate milkshake', 'Thick enough that the straw is mostly decorative.', 7, { f: 14, d: 18, b: -0.1 }],
    ];
    const rumours = ['"A fella from the lodge says something is walking around Frostbite Basin at night. Won\'t say what. Wouldn\'t go back."', '"The big bulls come down to the creek bottoms at dawn. Sit downwind and be patient."', '"Riley has been selling Bigfoot tours for years. Funny thing is, nobody asks for a refund."', '"Heard a wolf pack took a moose near the swamp last week. Keep your dog close."', '"Greg got a new muzzleloader in. Smoke everywhere. The customers love it."', '"Cobus down at the dirt-bike place says the trails behind the oil road are best at sunrise."', '"The elk are bugling early this year. Bring a call."'];
    g.ui.panel(`<div class="pbox" style="width:min(720px,94vw)"><div class="phead"><h2>Fireweed Diner</h2><span class="muted">Doris · ${esc(g.economy.label())}</span></div><div class="pbody"><p class="muted" style="margin-top:0">Food ${Math.round(S.hunger)}% · Water ${Math.round(S.thirst)}% · Body ${S.body.toFixed(1)}°C. You eat it right here at the counter.</p><div class="list">${menu.map((m, i) => `<div class="row"><div><b>${m[0]}</b><small>${m[1]}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(m[2])}</span><button data-eat="${i}">Order</button></div></div>`).join('')}</div><div class="sec">THE COUNTER SAYS</div><p class="muted" id="gossip">Ask Doris what is new around town.</p></div><div class="pfoot"><button id="gossipBtn">Ask for gossip</button><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-eat]').forEach((b) => b.onclick = () => {
        const m = menu[+b.dataset.eat], e = m[3]; if (e.f && S.hunger > 96) { g.ui.note('You are stuffed. Try a coffee.', 'info'); return; } if (!g.economy.spend(m[2], 'Diner: ' + m[0])) return;
        S.hunger = clamp(S.hunger + e.f, 0, 100); S.thirst = clamp(S.thirst + e.d, 0, 100); S.body = Math.min(37.4, S.body + e.b); if (e.r) S.fatigue = Math.max(0, S.fatigue - e.r);
        e.f ? g.audio?.eat() : g.audio?.drink(); g.ui.note(`${m[0]}. Delicious.`, 'good'); this.openDiner();
      });
      el.querySelector('#gossipBtn').onclick = () => { el.querySelector('#gossip').textContent = rumours[Math.floor(Math.random() * rumours.length)]; g.audio?.click(); };
    });
  }

  // ---------------------------------------------------------------- Dirt Ridge Moto
  openCobus(kind, paint) {
    const g = this.g; const keys = g.cobusSite?.kinds || Object.keys(VEHICLES).filter((k) => VEHICLES[k].cobus);
    const state = (this.cobus ||= { kind: keys[0], paints: {} }); if (kind && VEHICLES[kind]) state.kind = kind; if (paint != null && kind) state.paints[kind] = paint;
    const k = state.kind, d = VEHICLES[k], col = state.paints[k] ?? d.color, open = this.openNow(8, 19);
    const specs = g.vehicles.specs(d);
    g.ui.panel(`<div class="pbox" style="width:min(940px,96vw)"><div class="phead"><h2>Dirt Ridge Moto</h2><span class="muted">Cobus · prices + 5% GST · ${esc(g.economy.label())}</span></div><div class="pbody"><div class="cols" style="grid-template-columns:1fr 1.2fr"><div class="list">${keys.map((q) => { const v = VEHICLES[q]; return `<div class="row" data-k="${q}" style="cursor:pointer;${q === k ? 'outline:2px solid var(--orange);' : ''}"><div><b>${esc(v.name)}</b><small>${v.style === 'dual' ? 'Adventure' : v.power > 45 ? 'Race' : 'Trail'} · top ${Math.round(v.top * 3.6)} km/h</small></div><span class="price">${fmtMoney(v.price)}</span></div>`; }).join('')}</div>
      <div><h3 style="font:800 26px 'Barlow Condensed',sans-serif;margin:0">${esc(d.name)}</h3><p>${esc(d.desc)}</p><div class="kv">${specs}</div><div class="sec">PAINT</div><div style="display:flex;gap:6px;flex-wrap:wrap">${PAINTS.map((c) => `<span data-paint="${c}" style="width:26px;height:26px;border-radius:50%;background:${hex(c)};cursor:pointer;border:2px solid #fff4;${c === col ? 'outline:3px solid #fff;' : ''}"></span>`).join('')}</div><p class="price" style="font-size:24px;margin:12px 0 4px">${fmtMoney(gst(d.price))} <small class="muted">with GST</small></p>${open ? '' : '<p class="muted">Closed right now. Open 8 AM to 7 PM.</p>'}</div></div></div><div class="pfoot"><span class="muted" style="margin-right:auto">"Sit on one. Nobody buys a bike without sitting on it first."</span><button data-close>Close</button><button data-test ${open ? '' : 'disabled'}>Test ride</button><button class="primary" data-buy ${open ? '' : 'disabled'}>Buy ${fmtMoney(gst(d.price))}</button></div></div>`, (el) => {
      el.querySelectorAll('[data-k]').forEach((r) => r.onclick = () => { state.kind = r.dataset.k; this.openCobus(); });
      el.querySelectorAll('[data-paint]').forEach((s) => s.onclick = () => { state.paints[k] = +s.dataset.paint; this.openCobus(); });
      el.querySelector('[data-test]').onclick = () => { if (!this.isOpen('Dirt Ridge Moto', 8, 19)) return; g.ui.close(); g.vehicles.startTest(k, col, g.cobusSite); };
      el.querySelector('[data-buy]').onclick = () => { if (!this.isOpen('Dirt Ridge Moto', 8, 19)) return; if (g.vehicles.buyFromCobus(k, col)) g.ui.close(); };
    });
  }
  openNow(h0, h1) { const h = this.g.time.hour; return h >= h0 && h < h1; }
}
