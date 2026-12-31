// Franchise chains you can buy into. Every outlet in every town has a lamp over its door: red = for sale, green = yours.
// Owned outlets earn money while you play (collect it at the counter). Own two outlets of one chain for a 15% bonus, three for 30%.
import { fmtMoney, esc, clamp } from '../core/utils.js';

export const CHAINS = {
  // little stands: cheap to start with, and they pay themselves back quickly
  lemon: { name: "Hank's Lemonade", icon: '🍋', price: 750, income: 25, tag: 'Ice-cold lemonade, squeezed by hand and taste-tested by Hank.', bg: '#f2c81e', fg: '#4a2a0a', border: '#ffffff', sub: 'ICE COLD · 50¢', body: 0xf2c81e, trim: 0xfff8e0, style: 'lemon', stand: true },
  worms: { name: 'Wiggly Worms Bait', icon: '🪱', price: 1500, income: 45, tag: 'Dew worms by the dozen, dug fresh every morning.', bg: '#3a5a2a', fg: '#fff0c8', border: '#e8a0a0', sub: 'DEW WORMS · LEECHES · MINNOWS', body: 0x4a7a3a, trim: 0xf0e6c8, style: 'worms', stand: true },
  wood: { name: 'Split & Stacked Firewood', icon: '🪵', price: 2500, income: 70, tag: 'Dry birch and pine by the bundle for campers.', bg: '#5a3418', fg: '#ffe8c0', border: '#d89a4a', sub: 'DRY BIRCH · KINDLING', body: 0x8a5228, trim: 0xf0d8a8, style: 'wood', stand: true },
  hotdog: { name: 'Top Dog Hot Dogs', icon: '🌭', price: 4000, income: 105, tag: 'Foot-longs with everything on them.', bg: '#c8281e', fg: '#ffffff', border: '#f2c81e', sub: 'FOOT-LONGS · FRIES · POP', body: 0xd0342a, trim: 0xffffff, style: 'hotdog', stand: true },
  icecream: { name: 'Frosty Paws Ice Cream', icon: '🍦', price: 6000, income: 150, tag: 'Two scoops, even in January.', bg: '#e87aa8', fg: '#ffffff', border: '#ffffff', sub: '12 FLAVOURS · HUGE SCOOPS', body: 0xf09ac0, trim: 0xffffff, style: 'icecream', stand: true },
  jerky: { name: "Cash's Smokehouse Jerky", icon: '🥓', price: 8500, income: 200, tag: 'Elk, bison and beef jerky, smoked for two days.', bg: '#3a1a10', fg: '#f8d8a0', border: '#c8642a', sub: 'ELK · BISON · BEEF', body: 0x6a2a1a, trim: 0xe8c890, style: 'jerky', stand: true },
  brew: { name: 'Northern Brew Coffee', icon: '☕', price: 42000, income: 240, tag: 'Drive-thru coffee, donuts and the morning rush.', bg: '#4a2414', fg: '#ffe0b0', border: '#e8c890', sub: 'FRESH · FAST · NORTHERN', body: 0x6a3a24, trim: 0xf0d8a8, style: 'coffee' },
  burger: { name: 'Moose Burger Co.', icon: '🍔', price: 58000, income: 330, tag: 'Half-pound burgers and poutine. Open late.', bg: '#b8241a', fg: '#ffe6a0', border: '#ffffff', sub: 'BIG BURGERS · BIGGER MOOSE', body: 0xc84a3a, trim: 0xf2d060, style: 'burger' },
  gas: { name: 'Gas-N-Go', icon: '⛽', price: 96000, income: 560, tag: 'Fuel, convenience store and lottery tickets.', bg: '#1f5a3a', fg: '#ffffff', border: '#f2d060', sub: 'FUEL · SNACKS · COFFEE', body: 0xdad8cc, trim: 0x2a8a52, style: 'gas' },
  outfit: { name: 'Trapline Outfitters', icon: '🦌', price: 72000, income: 410, tag: 'Camo, boots and trail gear for the serious hunter.', bg: '#3a4a2a', fg: '#f2ead0', border: '#c9a24a', sub: 'HUNT · TRAP · SURVIVE', body: 0x5a6a44, trim: 0xc9a24a, style: 'outfit' },
  tackle: { name: 'Reel Deal Bait & Tackle', icon: '🎣', price: 48000, income: 270, tag: 'Rods, bait and tall tales for the water.', bg: '#1f4a6a', fg: '#ffffff', border: '#7ac0e8', sub: 'RODS · REELS · LIVE BAIT', body: 0x3a6a8a, trim: 0xe8e4d0, style: 'tackle' },
  pizza: { name: 'Bear Claw Pizza', icon: '🍕', price: 64000, income: 360, tag: 'Wood-fired pizza by the slice or the whole pie.', bg: '#8a1f1a', fg: '#fff0c0', border: '#f2d060', sub: 'HOT · CHEESY · BEAR-SIZED', body: 0xb8402a, trim: 0xf6e4b0, style: 'pizza' },
  hardware: { name: 'Timber Hardware & Lumber', icon: '🔨', price: 84000, income: 470, tag: 'Nails, tools and lumber for every cabin in the north.', bg: '#6a4a1a', fg: '#fff4d0', border: '#e8b84a', sub: 'TOOLS · LUMBER · PAINT', body: 0x8a6a3a, trim: 0xe8b84a, style: 'hardware' },
  wash: { name: 'Suds Car Wash', icon: '🚿', price: 38000, income: 210, tag: 'Wash off the mud, the bog and the bear.', bg: '#1a5a8a', fg: '#ffffff', border: '#8ad8f8', sub: 'SPOTLESS TRUCKS SINCE 1998', body: 0x3a8ac0, trim: 0xe8f4fc, style: 'wash' },
  bank: { name: 'Northern Savings Bank', icon: '🏦', price: 180000, income: 1050, tag: 'Loans, savings and a very large vault.', bg: '#1a3a2a', fg: '#f4e4b0', border: '#c9a24a', sub: 'YOUR MONEY, OUR MOOSE', body: 0x8a8a7a, trim: 0xd8d0b0, style: 'bank' },
  inn: { name: 'Timberline Inn', icon: '🛏', price: 130000, income: 760, tag: 'Log-cabin rooms and a hot breakfast.', bg: '#3a2a1a', fg: '#f4e4c0', border: '#c9a24a', sub: 'ROOMS · MEALS · MOUNTAIN VIEWS', body: 0x7a5a3a, trim: 0xe8d8a8, style: 'inn' },
};
// key, chain, town (positions are in world/towns.js)
export const OUTLETS = [
  { key: 'biz_ff_lemon', chain: 'lemon', town: 'Fireweed Flats' }, { key: 'biz_ff_worms', chain: 'worms', town: 'Fireweed Flats' }, { key: 'biz_ff_wood', chain: 'wood', town: 'Fireweed Flats' }, { key: 'biz_ff_hotdog', chain: 'hotdog', town: 'Fireweed Flats' }, { key: 'biz_ff_icecream', chain: 'icecream', town: 'Fireweed Flats' }, { key: 'biz_ff_jerky', chain: 'jerky', town: 'Fireweed Flats' },
  { key: 'biz_dw_lemon', chain: 'lemon', town: 'Driftwood Bay' }, { key: 'biz_ws_lemon', chain: 'lemon', town: 'Whistle Stop' }, { key: 'biz_br_worms', chain: 'worms', town: "Bunker's Rest" }, { key: 'biz_br_wood', chain: 'wood', town: "Bunker's Rest" }, { key: 'biz_ws_wood', chain: 'wood', town: 'Whistle Stop' }, { key: 'biz_ws_hotdog', chain: 'hotdog', town: 'Whistle Stop' }, { key: 'biz_dw_icecream', chain: 'icecream', town: 'Driftwood Bay' }, { key: 'biz_br_jerky', chain: 'jerky', town: "Bunker's Rest" },
  { key: 'biz_ff_brew', chain: 'brew', town: 'Fireweed Flats' }, { key: 'biz_ff_burger', chain: 'burger', town: 'Fireweed Flats' }, { key: 'biz_ff_outfit', chain: 'outfit', town: 'Fireweed Flats' }, { key: 'biz_ff_gas', chain: 'gas', town: 'Fireweed Flats' },
  { key: 'biz_dw_brew', chain: 'brew', town: 'Driftwood Bay' }, { key: 'biz_dw_burger', chain: 'burger', town: 'Driftwood Bay' }, { key: 'biz_dw_tackle', chain: 'tackle', town: 'Driftwood Bay' }, { key: 'biz_dw_inn', chain: 'inn', town: 'Driftwood Bay' }, { key: 'biz_dw_gas', chain: 'gas', town: 'Driftwood Bay' },
  { key: 'biz_br_outfit', chain: 'outfit', town: "Bunker's Rest" }, { key: 'biz_br_gas', chain: 'gas', town: "Bunker's Rest" }, { key: 'biz_br_brew', chain: 'brew', town: "Bunker's Rest" }, { key: 'biz_br_inn', chain: 'inn', town: "Bunker's Rest" },
  { key: 'biz_ws_gas', chain: 'gas', town: 'Whistle Stop' }, { key: 'biz_ws_inn', chain: 'inn', town: 'Whistle Stop' },
  { key: 'biz_br_pizza', chain: 'pizza', town: "Bunker's Rest" }, { key: 'biz_br_hardware', chain: 'hardware', town: "Bunker's Rest" },
  { key: 'biz_ws_wash', chain: 'wash', town: 'Whistle Stop' }, { key: 'biz_ws_bank', chain: 'bank', town: 'Whistle Stop' },
  { key: 'biz_sl_pizza', chain: 'pizza', town: 'Sandpiper Landing' }, { key: 'biz_sl_wash', chain: 'wash', town: 'Sandpiper Landing' },
  { key: 'biz_wh_gas', chain: 'gas', town: 'Windhaven' }, { key: 'biz_wh_hardware', chain: 'hardware', town: 'Windhaven' },
];
const MAXLVL = 4;

export class Business {
  constructor(game) { this.game = game; this.acc = 0; }
  get S() { const g = this.game; return (g.stats.biz ||= { own: {}, earned: 0, last: null }); }
  site(key) { return this.game.bizSites?.[key]; }
  own(key) { return this.S.own[key]; }
  count(chain) { let n = 0; for (const k in this.S.own) if (this.site(k)?.chain === chain) n++; return n; }
  bonus(chain) { const n = this.count(chain); return n >= 3 ? 0.3 : n === 2 ? 0.15 : 0; }
  daily(key) { const o = this.own(key), s = this.site(key); if (!o || !s) return 0; return Math.round(CHAINS[s.chain].income * (1 + 0.55 * (o.lvl - 1)) * (1 + this.bonus(s.chain))); }
  total() { let t = 0; for (const k in this.S.own) t += this.daily(k); return t; }
  update() {
    const g = this.game; if (!g.playing) return; const S = this.S, now = g.time.total;
    if (S.last == null || now < S.last) { S.last = now; return; }
    const d = Math.min(now - S.last, 1440 * 3); if (d <= 0) return; S.last = now;
    for (const k in S.own) { const o = S.own[k], dd = this.daily(k); o.cash = Math.min(dd * 7, (o.cash || 0) + dd / 1440 * d); }
  }
  lamp(key) { const s = this.site(key); if (!s?.lamp) return; const own = !!this.own(key); s.lamp.material.emissive.set(own ? 0x2aff6a : 0xff3a2a); s.lamp.material.color.set(own ? 0x1a6a3a : 0x6a1a1a); }
  refreshLamps() { for (const k in (this.game.bizSites || {})) this.lamp(k); }
  open(key) {
    const g = this.game, s = this.site(key); if (!s) return; const C = CHAINS[s.chain], o = this.own(key), S = this.S;
    const net = OUTLETS.filter((x) => this.site(x.key)).map((x) => { const so = this.own(x.key), c = CHAINS[x.chain]; return `<div class="row"><div><b>${c.icon} ${esc(c.name)}</b><small>${esc(x.town)}</small></div>${so ? `<span class="tag on">Owned · lvl ${so.lvl}</span><span class="price">${fmtMoney(this.daily(x.key))}/day</span>` : `<span class="muted">${fmtMoney(c.price)}</span>`}</div>`; }).join('');
    const bonusNext = this.count(s.chain) + (o ? 0 : 1); const bn = bonusNext >= 3 ? 30 : bonusNext === 2 ? 15 : 0;
    let main;
    if (!o) {
      const est = Math.round(C.income * (1 + (bn / 100))); main = `<p style="margin:2px 0">${esc(C.tag)}</p><div class="kv"><span>Town</span><span>${esc(s.town)}</span><span>${C.stand ? 'Price' : 'Franchise price'}</span><span>${fmtMoney(C.price)}</span><span>Expected income</span><span>${fmtMoney(est)} / game day${bn ? ` (includes +${bn}% chain bonus)` : ''}</span><span>Payback</span><span>${Math.round(C.price / est)} game days</span><span>Outlets you own</span><span>${this.count(s.chain)} of ${OUTLETS.filter((x) => x.chain === s.chain).length} in this chain</span></div><p class="muted">It comes fully stocked and runs itself. Collect your takings at the counter whenever you pass by, or upgrade it to earn more. Own two outlets of a chain for +15% on every outlet, three for +30%.</p>`;
    } else {
      const dd = this.daily(key), cash = Math.floor(o.cash || 0), up = Math.round(C.price * 0.35 * o.lvl), refund = Math.round(C.price * 0.55 + (o.spent || 0) * 0.4);
      main = `<p style="margin:2px 0">${esc(C.tag)}</p><div class="kv"><span>Level</span><span>${o.lvl} of ${MAXLVL}${o.lvl >= MAXLVL ? ' · flagship' : ''}</span><span>Income</span><span>${fmtMoney(dd)} / game day${this.bonus(s.chain) ? ` · +${Math.round(this.bonus(s.chain) * 100)}% chain bonus` : ''}</span><span>Takings waiting</span><span><b>${fmtMoney(cash)}</b> (holds up to a week)</span><span>Earned so far</span><span>${fmtMoney(o.total || 0)}</span></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="primary" data-collect ${cash >= 1 ? '' : 'disabled'}>Collect ${fmtMoney(cash)}</button><button data-collect-all>Collect from every outlet</button>${o.lvl < MAXLVL ? `<button data-up>Renovate to level ${o.lvl + 1} · ${fmtMoney(up)}</button>` : ''}<button data-sell>Sell ${C.stand ? 'stand' : 'franchise'} · ${fmtMoney(refund)}</button></div>`;
    }
    g.ui.panel(`<div class="pbox" style="width:min(760px,95vw)"><div class="phead"><h2>${C.icon} ${esc(C.name)}</h2><span class="muted">${esc(s.town)} · ${esc(g.economy.label())}</span></div><div class="pbody"><div class="cols"><div>${o ? '<div class="sec">YOUR OUTLET</div>' : `<div class="sec">${C.stand ? 'STAND' : 'FRANCHISE'} FOR SALE</div>`}${main}${o ? '' : `<div style="margin-top:10px"><button class="primary" data-buy>Buy this ${C.stand ? 'stand' : 'franchise'} · ${fmtMoney(C.price)}</button></div>`}</div><div><div class="sec">YOUR CHAIN NETWORK · ${fmtMoney(this.total())}/day</div><div class="list" style="max-height:340px;overflow:auto">${net}</div></div></div></div><div class="pfoot"><button data-close>Close</button></div></div>`, (el) => {
      const again = () => { g.audio?.click(); this.open(key); };
      const q = (sel, fn) => { const b = el.querySelector(sel); if (b) b.onclick = fn; };
      q('[data-buy]', () => { if (!g.economy.spend(C.price, 'Franchise: ' + C.name)) return; S.own[key] = { lvl: 1, cash: 0, total: 0, spent: 0, since: g.time.total }; S.last = g.time.total; this.lamp(key); g.audio?.cash(); g.ui.note(`You now own ${C.name} in ${s.town}!`, 'good'); if (Object.keys(CHAINS).every((c) => this.count(c) > 0)) g.ui.note('You own every chain in the north. Your name is on every sign.', 'good'); this.open(key); });
      q('[data-collect]', () => { const c = Math.floor(o.cash); if (c < 1) return; o.cash -= c; o.total = (o.total || 0) + c; S.earned += c; g.economy.earn(c, 'Franchise takings'); g.audio?.cash(); g.ui.note(`Collected ${fmtMoney(c)}.`, 'good'); this.open(key); });
      q('[data-collect-all]', () => { let t = 0; for (const k in S.own) { const so = S.own[k], c = Math.floor(so.cash || 0); so.cash -= c; so.total = (so.total || 0) + c; t += c; } if (t < 1) { g.ui.note('Nothing to collect yet.', 'info'); return; } S.earned += t; g.economy.earn(t, 'Franchise takings'); g.audio?.cash(); g.ui.note(`Collected ${fmtMoney(t)} from all your outlets.`, 'good'); this.open(key); });
      q('[data-up]', () => { const up = Math.round(C.price * 0.35 * o.lvl); if (!g.economy.spend(up, 'Renovation: ' + C.name)) return; o.lvl++; o.spent = (o.spent || 0) + up; g.audio?.cash(); g.ui.note(`${C.name} renovated to level ${o.lvl}.`, 'good'); this.open(key); });
      q('[data-sell]', () => { const refund = Math.round(C.price * 0.55 + (o.spent || 0) * 0.4) + Math.floor(o.cash || 0); g.economy.earn(refund, 'Sold franchise'); delete S.own[key]; this.lamp(key); g.audio?.cash(); g.ui.note(`Sold ${C.name} in ${s.town} for ${fmtMoney(refund)}.`, 'info'); this.open(key); });
    });
  }
  // the business desk at Fireweed Building Supply: buy any franchise in any town from here
  openBrokerage(back) {
    const g = this.game, S = this.S; const rows = OUTLETS.filter((x) => this.site(x.key)).map((x) => {
      const C = CHAINS[x.chain], o = this.own(x.key), bn = (this.count(x.chain) + (o ? 0 : 1)) >= 3 ? 30 : (this.count(x.chain) + (o ? 0 : 1)) === 2 ? 15 : 0;
      return `<div class="row"><div><b>${C.icon} ${esc(C.name)}</b><small>${esc(x.town)} · about ${fmtMoney(Math.round(C.income * (1 + bn / 100)))}/day</small></div>${o ? `<span class="tag on">Owned · lvl ${o.lvl}</span>` : `<button data-bz="${x.key}" ${g.economy.money >= C.price ? '' : 'class="muted"'}>Buy ${fmtMoney(C.price)}</button>`}</div>`;
    }).join('');
    g.ui.panel(`<div class="pbox" style="width:min(640px,95vw)"><div class="phead"><h2>🏪 Business desk</h2><span class="muted">Wes · ${esc(g.economy.label())} · Balance ${fmtMoney(g.economy.money)}</span></div><div class="pbody"><p class="muted" style="margin:0 0 8px">Buy a business in any town from right here, starting with a ${fmtMoney(CHAINS.lemon.price)} lemonade stand. Own two of one chain for +15% income, three for +30%. ${esc(this.summary())}.</p><div style="margin-bottom:8px"><button data-all>Collect from every outlet</button></div><div class="list">${rows || '<p class="muted">No outlets for sale yet.</p>'}</div></div><div class="pfoot"><button data-back>Back</button><button data-close>Close</button></div></div>`, (el) => {
      el.querySelectorAll('[data-bz]').forEach((b) => b.onclick = () => { const key = b.dataset.bz, s = this.site(key), C = CHAINS[s.chain]; if (!g.economy.spend(C.price, 'Franchise: ' + C.name)) return; S.own[key] = { lvl: 1, cash: 0, total: 0, spent: 0, since: g.time.total }; S.last = g.time.total; this.lamp(key); g.audio?.cash(); g.ui.note(`You now own ${C.name} in ${s.town}!`, 'good'); this.openBrokerage(back); });
      el.querySelector('[data-all]').onclick = () => { let t = 0; for (const k in S.own) { const so = S.own[k], c = Math.floor(so.cash || 0); so.cash -= c; so.total = (so.total || 0) + c; t += c; } if (t < 1) { g.ui.note('Nothing to collect yet.', 'info'); return; } S.earned += t; g.economy.earn(t, 'Franchise takings'); g.audio?.cash(); g.ui.note(`Collected ${fmtMoney(t)} from all your outlets.`, 'good'); this.openBrokerage(back); };
      el.querySelector('[data-back]').onclick = () => back?.();
    });
  }
  // a short line for the pause menu / notes
  summary() { const g = this.game; return (g.oldman?.owned ? 'You own CORLANES · $1,000,000,000/day · ' : '') + this.outlets(); }
  outlets() { const n = Object.keys(this.S.own).length; return n ? `${n} outlet${n > 1 ? 's' : ''} · ${fmtMoney(this.total())}/day` : 'No franchises yet'; }
}
