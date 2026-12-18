// Lucky Caribou Casino: Blackjack, Texas Hold'em, Slots, Plinko and Roulette, all played with your in-game cash.
// Every game is a self-contained panel. Money moves through game.economy.spend / earn, so Sandbox mode and saves just work.
import { fmtMoney, esc } from '../core/utils.js';

const CSS = `
.cz{--felt:#14653a}
.cz .felt{background:radial-gradient(ellipse at 50% 20%,#1f7a46,#0d3f23);border-radius:16px;border:7px solid #4a2f1a;box-shadow:inset 0 0 40px #0008;padding:14px;color:#f4ead0;min-height:300px;position:relative}
.cz .hand{display:flex;flex-wrap:wrap;align-items:center;gap:2px;min-height:84px}
.cz .lbl{font:800 13px "Barlow Condensed",sans-serif;letter-spacing:.06em;color:#e8d8a0;margin:6px 0 2px;display:flex;gap:10px;align-items:center}
.cz .card{display:inline-flex;flex-direction:column;justify-content:space-between;width:52px;height:74px;background:#fbfaf4;border-radius:6px;color:#222;font:800 19px/1 "Barlow Condensed",sans-serif;padding:4px 5px;margin:2px;box-shadow:0 2px 5px #0009;animation:czdeal .28s ease-out}
.cz .card b{font-size:26px;align-self:flex-end;line-height:.8}
.cz .card.red{color:#c0201a}
.cz .card.back{background:repeating-linear-gradient(45deg,#7a1a1a,#7a1a1a 4px,#a82a2a 4px,#a82a2a 8px);border:2px solid #fbfaf4}
.cz .card.back *{display:none}
@keyframes czdeal{from{transform:translateY(-30px) scale(.8);opacity:0}to{transform:none;opacity:1}}
.cz .chips{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}
.cz .chip{width:46px;height:46px;border-radius:50%;border:4px dashed #fff8;display:grid;place-items:center;font:800 13px "Barlow Condensed",sans-serif;color:#fff;cursor:pointer;box-shadow:0 2px 4px #0008;user-select:none}
.cz .chip.sel{outline:3px solid #ffd24a;transform:translateY(-3px)}
.cz .chip[data-v="5"]{background:#b8281e}.cz .chip[data-v="10"]{background:#2a62b8}.cz .chip[data-v="25"]{background:#2a8a3a}.cz .chip[data-v="50"]{background:#8a3ab8}.cz .chip[data-v="100"]{background:#222}.cz .chip[data-v="250"]{background:#c8821a}.cz .chip[data-v="500"]{background:#6a2a2a}.cz .chip[data-v="1000"]{background:#1a7a8a}.cz .chip[data-v="2500"]{background:#8a1a5a}
.cz .msg{font:800 22px "Barlow Condensed",sans-serif;text-align:center;min-height:30px;margin:8px 0;color:#ffe9a0}
.cz .msg.win{color:#7dff9a}.cz .msg.lose{color:#ff8a7a}
.cz .btns{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:6px 0}
.cz .btns button{min-width:92px}
.cz .tot{background:#0007;border-radius:10px;padding:1px 8px;font-size:12px}
.cz .hl{outline:2px solid #ffd24a;border-radius:8px;padding:2px}
.cz .reels{display:flex;gap:10px;justify-content:center;background:#1a0a0a;border:6px solid #c8a24a;border-radius:16px;padding:14px;box-shadow:inset 0 0 30px #000}
.cz .reel{width:104px;background:linear-gradient(#ddd,#fff 30%,#fff 70%,#ccc);border-radius:10px;overflow:hidden;box-shadow:inset 0 0 14px #0006}
.cz .reel div{height:84px;display:grid;place-items:center;font-size:52px;line-height:1}
.cz .reel div.mid{background:#ffe9a022;outline:2px solid #d8402a55}
.cz .reel.win div.mid{animation:czflash .35s infinite alternate}
@keyframes czflash{from{background:#ffe97055}to{background:#ff8a2a99}}
.cz .pay{display:grid;grid-template-columns:repeat(4,auto);gap:2px 14px;font-size:12px;color:var(--dim);justify-content:center;margin-top:8px}
.cz canvas{display:block;margin:0 auto;background:#10161f;border-radius:10px;max-width:100%;height:min(48vh,540px);width:auto}
.cz .rtable{display:grid;grid-template-columns:46px repeat(12,1fr) 52px;gap:3px;margin:8px 0}
.cz .rc{position:relative;display:grid;place-items:center;min-height:38px;border-radius:5px;font:800 17px "Barlow Condensed",sans-serif;color:#fff;cursor:pointer;border:1px solid #fff4;user-select:none}
.cz .rc:hover{filter:brightness(1.35)}
.cz .rc.red{background:#a8201a}.cz .rc.black{background:#1a1a1a}.cz .rc.green{background:#1f7a3a}.cz .rc.out{background:#14502c;font-size:14px}
.cz .rc i{position:absolute;right:2px;bottom:1px;min-width:18px;padding:0 3px;border-radius:9px;background:#ffd24a;color:#222;font:800 11px Barlow,sans-serif;text-align:center;font-style:normal;box-shadow:0 1px 3px #000a}
.cz .rc.hit{outline:3px solid #ffe45a;z-index:2}
.cz .hist{display:flex;gap:4px;flex-wrap:wrap;margin:4px 0}
.cz .hist span{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font:800 12px Barlow,sans-serif;color:#fff}
.cz .seat{background:#0006;border-radius:12px;padding:8px 12px;min-width:150px;text-align:center}
.cz .seat.act{outline:3px solid #ffd24a}.cz .seat.fold{opacity:.45}
.cz .seats{display:flex;gap:12px;justify-content:space-around;flex-wrap:wrap}
.cz .game-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px}
.cz .gcard{background:rgba(255,255,255,.05);border:1px solid #fff2;border-radius:10px;padding:12px;cursor:pointer}
.cz .gcard:hover{border-color:var(--orange);background:rgba(232,119,46,.12)}
.cz .gcard h3{font:800 22px "Barlow Condensed",sans-serif}.cz .gcard p{color:var(--dim);font-size:13px;margin-top:3px}
`;

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUITS = ['♠', '♥', '♦', '♣'];
const rnd = (n) => Math.floor(Math.random() * n);
const cardHtml = (c, hidden) => hidden ? '<div class="card back"></div>' : `<div class="card ${c.s === '♥' || c.s === '♦' ? 'red' : ''}">${c.r}<b>${c.s}</b></div>`;
const money = (n) => fmtMoney(Math.round(n * 100) / 100);

// ---- poker hand evaluation: best five of seven cards, returns one comparable number
const HAND_NAMES = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
const enc = (cat, a) => { let s = cat; for (let i = 0; i < 5; i++) s = s * 15 + (a[i] || 0); return s; };
function pokerScore(cards) { // cards: [{v:2..14, s:0..3}]
  const cnt = new Array(15).fill(0), bys = [[], [], [], []];
  for (const c of cards) { cnt[c.v]++; bys[c.s].push(c.v); }
  const straight = (has) => { for (let h = 14; h >= 5; h--) { let ok = true; for (let k = 0; k < 5; k++) { const v = h - k === 1 ? 14 : h - k; if (!has[v]) { ok = false; break; } } if (ok) return h; } return 0; };
  let flush = null;
  for (let s = 0; s < 4; s++) if (bys[s].length >= 5) { const has = new Array(15).fill(false); bys[s].forEach((v) => (has[v] = true)); const sf = straight(has); if (sf) return enc(8, [sf]); flush = bys[s].slice().sort((a, b) => b - a).slice(0, 5); }
  const quads = [], trips = [], pairs = [];
  for (let v = 14; v >= 2; v--) { if (cnt[v] === 4) quads.push(v); else if (cnt[v] === 3) trips.push(v); else if (cnt[v] === 2) pairs.push(v); }
  const kick = (ex, n) => { const o = []; for (let v = 14; v >= 2 && o.length < n; v--) if (cnt[v] && !ex.includes(v)) o.push(v); return o; };
  if (quads.length) return enc(7, [quads[0], ...kick([quads[0]], 1)]);
  if (trips.length && (trips.length > 1 || pairs.length)) { const p = trips.length > 1 ? Math.max(trips[1], pairs[0] || 0) : pairs[0]; return enc(6, [trips[0], p]); }
  if (flush) return enc(5, flush);
  const has = cnt.map((n) => n > 0); const st = straight(has); if (st) return enc(4, [st]);
  if (trips.length) return enc(3, [trips[0], ...kick([trips[0]], 2)]);
  if (pairs.length >= 2) return enc(2, [pairs[0], pairs[1], ...kick([pairs[0], pairs[1]], 1)]);
  if (pairs.length) return enc(1, [pairs[0], ...kick([pairs[0]], 3)]);
  return enc(0, kick([], 5));
}
const handName = (sc) => HAND_NAMES[Math.floor(sc / Math.pow(15, 5))];
const RV = { A: 14, J: 11, Q: 12, K: 13 };
const pc = (c) => ({ v: RV[c.r] || +c.r, s: SUITS.indexOf(c.s) });
const newDeck = () => { const d = []; for (const s of SUITS) for (const r of RANKS) d.push({ r, s }); for (let i = d.length - 1; i > 0; i--) { const j = rnd(i + 1);[d[i], d[j]] = [d[j], d[i]]; } return d; };

export class Casino {
  constructor(game) {
    this.game = game; this.timers = new Set();
    if (!document.getElementById('casinoCss')) { const st = document.createElement('style'); st.id = 'casinoCss'; st.textContent = CSS; document.head.appendChild(st); }
  }
  get st() { return (this.game.stats.casino ||= { played: 0, won: 0, lost: 0, biggest: 0 }); }
  spend(a, why) { return this.game.economy.spend(a, 'Casino: ' + why); }
  earn(a, why) { if (a > 0) this.game.economy.earn(a, 'Casino: ' + why); }
  rec(bet, payout) { const s = this.st, net = payout - bet; s.played++; if (net > 0) { s.won += net; s.biggest = Math.max(s.biggest, net); } else s.lost += -net; }
  wallet() { const el = document.getElementById('cw'); if (el) el.textContent = this.game.economy.label(); }
  later(fn, ms) { const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms); this.timers.add(t); return t; }
  clear() { for (const t of this.timers) clearTimeout(t); this.timers.clear(); }
  frame(title, sub, body, foot = '', width = 'min(980px,96vw)') {
    return `<div class="pbox cz" style="width:${width}"><div class="phead"><h2>${title}</h2><span class="muted">${sub} · <b id="cw">${esc(this.game.economy.label())}</b></span></div><div class="pbody">${body}</div><div class="pfoot">${foot}<button data-lobby>Casino floor</button><button data-close>Leave table</button></div></div>`;
  }
  show(html, bind, onLeave) {
    this.clear(); const g = this.game;
    g.ui.panel(html, (el) => { el.querySelector('[data-lobby]')?.addEventListener('click', () => { onLeave?.(); this.clear(); this.lobby(); }); bind(el); }, () => { onLeave?.(); this.clear(); });
  }
  open(kind) { (this[kind] || this.lobby).call(this); }
  chipsRow(values, sel, id = 'chips') { return `<div class="chips" id="${id}">${values.map((v) => `<div class="chip ${v === sel ? 'sel' : ''}" data-v="${v}">${v >= 1000 ? v / 1000 + 'K' : v}</div>`).join('')}</div>`; }

  // ================================================================ lobby
  lobby() {
    const g = this.game, s = this.st;
    const games = [['blackjack', '♠ Blackjack', 'Beat the dealer to 21. Blackjack pays 3:2. Double down and split. Dealer stands on all 17s.'], ['poker', '♥ Texas Hold\'em', 'Limit hold\'em against Dusty and Maple. Four betting rounds, best five cards wins the pot.'], ['slots', '🎰 Slots', 'Three reels, one payline. Triple sevens and diamonds pay huge.'], ['plinko', '🔴 Plinko', 'Drop the ball through the pegs. Pick low, medium or high risk.'], ['roulette', '🎡 Roulette', 'European wheel with a single zero. Inside and outside bets.']];
    this.show(`<div class="pbox cz" style="width:min(900px,96vw)"><div class="phead"><h2>🎲 Lucky Caribou Casino</h2><span class="muted">Fireweed Flats · <b id="cw">${esc(g.economy.label())}</b></span></div><div class="pbody">
      <p class="muted" style="margin-bottom:10px">Everything here is play money from your own pocket. Table limits are posted on each game. The house always has a small edge. Know when to walk away.</p>
      <div class="game-list">${games.map(([k, t, d]) => `<div class="gcard" data-g="${k}"><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>
      <div class="sec">YOUR NIGHT</div><div class="kv" style="display:grid;grid-template-columns:auto 1fr;gap:4px 14px"><span class="muted">Hands & spins played</span><b>${s.played}</b><span class="muted">Total won</span><b style="color:#7dff9a">${money(s.won)}</b><span class="muted">Total lost</span><b style="color:#ff8a7a">${money(s.lost)}</b><span class="muted">Biggest single win</span><b>${money(s.biggest)}</b></div>
    </div><div class="pfoot"><button data-close>Leave the casino</button></div></div>`, (el) => { el.querySelectorAll('[data-g]').forEach((c) => c.onclick = () => this.open(c.dataset.g)); });
  }

  // ================================================================ blackjack
  blackjack() {
    const g = this.game, self = this; let shoe = [];
    const mk = () => { shoe = []; for (let d = 0; d < 6; d++) for (const s of SUITS) for (const r of RANKS) shoe.push({ r, s }); for (let i = shoe.length - 1; i > 0; i--) { const j = rnd(i + 1);[shoe[i], shoe[j]] = [shoe[j], shoe[i]]; } }; mk();
    const draw = () => { if (shoe.length < 80) mk(); return shoe.pop(); };
    const val = (r) => (['10', 'J', 'Q', 'K'].includes(r) ? 10 : r === 'A' ? 11 : +r);
    const total = (cs) => { let t = 0, a = 0; for (const c of cs) { t += val(c.r); if (c.r === 'A') a++; } while (t > 21 && a > 0) { t -= 10; a--; } return { t, soft: a > 0 }; };
    const S = { bet: 25, phase: 'bet', dealer: [], hands: [], cur: 0, msg: 'Place your bet and press Deal.', kind: '' };
    const alive = () => !!document.getElementById('bjt');
    const payout = () => {
      S.phase = 'done'; const d = total(S.dealer).t; let bet = 0, pay = 0; const parts = [];
      for (const h of S.hands) { const t = total(h.cards).t; bet += h.bet; if (h.bj) { pay += h.bet * 2.5; parts.push('Blackjack!'); } else if (t > 21) parts.push('Bust'); else if (d > 21 || t > d) { pay += h.bet * 2; parts.push('Win'); } else if (t === d) { pay += h.bet; parts.push('Push'); } else parts.push('Lose'); }
      self.earn(pay, 'Blackjack'); self.rec(bet, pay); return { net: pay - bet, parts };
    };
    const instant = () => { // you walked away mid-hand: the dealer plays it out for you
      if (S.phase !== 'play' && S.phase !== 'dealer') return;
      for (const h of S.hands) while (h.cards.length < 2) h.cards.push(draw());
      while (total(S.dealer).t < 17 && !S.hands.every((h) => total(h.cards).t > 21)) S.dealer.push(draw());
      payout();
    };
    this.show(this.frame('♠ Blackjack', 'Blackjack pays 3:2 · dealer stands on 17 · $5–$2,500', `<div class="felt" id="bjt"></div>${this.chipsRow([5, 25, 100, 500, 2500], S.bet)}<div class="btns"><button class="primary" data-a="deal">Deal</button><button data-a="hit">Hit</button><button data-a="stand">Stand</button><button data-a="double">Double</button><button data-a="split">Split</button></div>`), (el) => {
      const btn = (a) => el.querySelector(`[data-a="${a}"]`);
      const render = () => {
        if (!alive()) return; const hide = S.phase === 'play';
        const dt = S.dealer.length ? total(hide ? [S.dealer[0]] : S.dealer).t : '';
        el.querySelector('#bjt').innerHTML = `<div class="lbl">DEALER <span class="tot">${S.dealer.length ? dt : ''}</span></div><div class="hand">${S.dealer.map((c, i) => cardHtml(c, hide && i === 1)).join('')}</div>
          ${S.hands.map((h, i) => { const t = total(h.cards); return `<div class="lbl ${S.phase === 'play' && i === S.cur && S.hands.length > 1 ? 'hl' : ''}">${S.hands.length > 1 ? 'HAND ' + (i + 1) : 'YOU'} <span class="tot">${t.t}${t.soft && t.t < 21 ? ' (soft)' : ''}</span> <span class="tot">${money(h.bet)}</span></div><div class="hand">${h.cards.map((c) => cardHtml(c)).join('')}</div>`; }).join('') || '<div class="lbl">YOU</div><div class="hand"></div>'}
          <div class="msg ${S.kind}">${esc(S.msg)}</div>`;
        const playing = S.phase === 'play', h = S.hands[S.cur];
        btn('deal').disabled = playing || S.phase === 'dealer'; btn('hit').disabled = !playing; btn('stand').disabled = !playing;
        btn('double').disabled = !(playing && h.cards.length === 2 && !S.split) ; btn('split').disabled = !(playing && h.cards.length === 2 && S.hands.length === 1 && val(h.cards[0].r) === val(h.cards[1].r));
        el.querySelectorAll('#chips .chip').forEach((c) => c.style.opacity = playing || S.phase === 'dealer' ? 0.4 : 1);
        self.wallet();
      };
      const settle = () => {
        const { net, parts } = payout();
        S.msg = `${parts.join(' · ')}   ${net > 0 ? '+' + money(net) : net < 0 ? '-' + money(-net) : 'even'}`; S.kind = net > 0 ? 'win' : net < 0 ? 'lose' : ''; if (net > 0) g.audio?.cash(); render();
      };
      const dealerPlay = () => {
        S.phase = 'dealer'; render();
        if (S.hands.every((h) => total(h.cards).t > 21)) { settle(); return; }
        const step = () => { if (!alive()) return; if (total(S.dealer).t < 17) { S.dealer.push(draw()); render(); self.later(step, 650); } else settle(); };
        self.later(step, 600);
      };
      const advance = () => { S.cur++; if (S.cur >= S.hands.length) dealerPlay(); else { const h = S.hands[S.cur]; if (h.cards.length === 1) h.cards.push(draw()); render(); if (total(h.cards).t === 21) advance(); } };
      btn('deal').onclick = () => {
        if (!self.spend(S.bet, 'Blackjack')) return; g.audio?.click();
        S.dealer = [draw(), draw()]; S.hands = [{ cards: [draw(), draw()], bet: S.bet }]; S.cur = 0; S.split = false; S.phase = 'play'; S.msg = 'Hit, stand, double or split?'; S.kind = '';
        const p = total(S.hands[0].cards).t, d = total(S.dealer).t;
        if (p === 21 || d === 21) { S.phase = 'dealer'; if (p === 21 && d !== 21) S.hands[0].bj = true; if (p === 21 && d === 21) { /* push */ } settle(); return; }
        render();
      };
      btn('hit').onclick = () => { const h = S.hands[S.cur]; h.cards.push(draw()); const t = total(h.cards).t; render(); if (t >= 21) self.later(advance, 450); };
      btn('stand').onclick = () => advance();
      btn('double').onclick = () => { const h = S.hands[S.cur]; if (!self.spend(h.bet, 'Blackjack double')) return; h.bet *= 2; h.cards.push(draw()); render(); self.later(advance, 600); };
      btn('split').onclick = () => { const h = S.hands[0]; if (!self.spend(h.bet, 'Blackjack split')) return; S.split = true; const [a, b] = h.cards; S.hands = [{ cards: [a, draw()], bet: h.bet }, { cards: [b], bet: h.bet }]; S.cur = 0; render(); if (total(S.hands[0].cards).t === 21) self.later(advance, 500); };
      el.querySelectorAll('#chips .chip').forEach((c) => c.onclick = () => { if (S.phase === 'play' || S.phase === 'dealer') return; S.bet = +c.dataset.v; el.querySelectorAll('#chips .chip').forEach((x) => x.classList.toggle('sel', x === c)); g.audio?.click(); });
      render();
    }, instant);
  }

  // ================================================================ slots
  slots() {
    const g = this.game, self = this;
    const SYM = [['🍒', 30, 8], ['🍋', 26, 12], ['🔔', 18, 20], ['🍀', 12, 40], ['⭐', 8, 90], ['7️⃣', 4, 250], ['💎', 2, 800]];
    const pick = () => { let r = rnd(100); for (const s of SYM) { if (r < s[1]) return s; r -= s[1]; } return SYM[0]; };
    const S = { bet: 10, spinning: false, msg: 'Pull the lever, friend.', kind: '' };
    const bets = [5, 10, 25, 50, 100, 250];
    this.show(this.frame('🎰 Lucky Caribou Slots', 'Three reels · centre line pays · 2 cherries pay 1.5x', `<div class="reels" id="rl">${[0, 1, 2].map((i) => `<div class="reel" id="r${i}"><div>🍒</div><div class="mid">🍋</div><div>🔔</div></div>`).join('')}</div><div class="msg" id="sm">${S.msg}</div>${this.chipsRow(bets, S.bet)}<div class="btns"><button class="primary" id="spin" style="min-width:160px;font-size:18px">SPIN</button></div>
      <div class="pay">${SYM.map(([e, , m]) => `<span>${e}${e}${e}</span><b>${m}x</b>`).join('')}<span>🍒🍒 (any)</span><b>1.5x</b></div>`, '', 'min(640px,96vw)'), (el) => {
      const sm = el.querySelector('#sm'), spin = el.querySelector('#spin');
      const setReel = (i, a, b, c, win) => { const r = el.querySelector('#r' + i); if (!r) return; r.children[0].textContent = a; r.children[1].textContent = b; r.children[2].textContent = c; r.classList.toggle('win', !!win); };
      el.querySelectorAll('#chips .chip').forEach((c) => c.onclick = () => { if (S.spinning) return; S.bet = +c.dataset.v; el.querySelectorAll('#chips .chip').forEach((x) => x.classList.toggle('sel', x === c)); g.audio?.click(); });
      spin.onclick = () => {
        if (S.spinning) return; if (!self.spend(S.bet, 'Slots')) return; S.spinning = true; spin.disabled = true; sm.className = 'msg'; sm.textContent = 'Spinning…'; self.wallet(); g.audio?.click();
        const final = [pick(), pick(), pick()]; const stopAt = [700, 1150, 1600]; const t0 = performance.now(); const done = [false, false, false];
        let mult = 0; if (final[0][0] === final[1][0] && final[1][0] === final[2][0]) mult = final[0][2]; else if (final.filter((s) => s[0] === '🍒').length === 2) mult = 1.5;
        const pay = S.bet * mult, wager = S.bet; setTimeout(() => { self.earn(pay, 'Slots'); self.rec(wager, pay); self.wallet(); }, 1700); // paid even if you walk away mid-spin
        const tick = () => {
          if (!document.getElementById('rl')) return; const t = performance.now() - t0;
          for (let i = 0; i < 3; i++) { if (t >= stopAt[i]) { if (!done[i]) { done[i] = true; setReel(i, pick()[0], final[i][0], pick()[0]); g.audio?.click(); } } else setReel(i, pick()[0], pick()[0], pick()[0]); }
          if (done.every(Boolean)) {
            const three = final[0][0] === final[1][0] && final[1][0] === final[2][0];
            sm.textContent = mult ? `${mult >= 40 ? 'JACKPOT! ' : ''}${final.map((s) => s[0]).join(' ')}   +${money(pay)}` : 'No luck. Try again!'; sm.className = 'msg ' + (mult ? 'win' : 'lose');
            if (mult) { g.audio?.cash(); final.forEach((s, i) => el.querySelector('#r' + i)?.classList.toggle('win', three || s[0] === '🍒')); }
            S.spinning = false; spin.disabled = false; self.wallet(); return;
          }
          self.later(tick, 60);
        };
        tick();
      };
    });
  }

  // ================================================================ roulette
  roulette() {
    const g = this.game, self = this;
    const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
    const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
    const col = (n) => (n === 0 ? 'green' : RED.has(n) ? 'red' : 'black'); const hex = { green: '#1f7a3a', red: '#a8201a', black: '#1a1a1a' };
    const S = { chip: 25, bets: {}, last: null, spinning: false, hist: [] };
    const wins = (key, n) => { if (key[0] === 'n') return +key.slice(1) === n ? 36 : 0; if (n === 0) return 0; switch (key) { case 'red': return RED.has(n) ? 2 : 0; case 'black': return !RED.has(n) ? 2 : 0; case 'odd': return n % 2 ? 2 : 0; case 'even': return n % 2 === 0 ? 2 : 0; case 'low': return n <= 18 ? 2 : 0; case 'high': return n > 18 ? 2 : 0; case 'd1': return n <= 12 ? 3 : 0; case 'd2': return n > 12 && n <= 24 ? 3 : 0; case 'd3': return n > 24 ? 3 : 0; case 'c1': return n % 3 === 1 ? 3 : 0; case 'c2': return n % 3 === 2 ? 3 : 0; case 'c3': return n % 3 === 0 ? 3 : 0; } return 0; };
    const seg = 360 / 37; const polar = (r, a) => [110 + r * Math.sin(a * Math.PI / 180), 110 - r * Math.cos(a * Math.PI / 180)];
    const wheel = `<svg viewBox="0 0 220 220" width="210" height="210" id="wheel" style="transition:transform 5s cubic-bezier(.12,.6,.1,1)"><circle cx="110" cy="110" r="108" fill="#4a2f1a"/>${ORDER.map((n, i) => { const a0 = i * seg, a1 = (i + 1) * seg; const [x0, y0] = polar(100, a0), [x1, y1] = polar(100, a1), [x2, y2] = polar(62, a1), [x3, y3] = polar(62, a0); const [tx, ty] = polar(82, a0 + seg / 2); return `<path d="M${x0},${y0} A100,100 0 0 1 ${x1},${y1} L${x2},${y2} A62,62 0 0 0 ${x3},${y3}Z" fill="${hex[col(n)]}" stroke="#c8a24a" stroke-width=".6"/><text x="${tx}" y="${ty}" fill="#fff" font-size="9" font-weight="800" text-anchor="middle" dominant-baseline="middle" transform="rotate(${a0 + seg / 2} ${tx} ${ty})">${n}</text>`; }).join('')}<circle cx="110" cy="110" r="56" fill="#2a1a10" stroke="#c8a24a" stroke-width="2"/><circle cx="110" cy="110" r="10" fill="#c8a24a"/></svg>`;
    const cells = [`<div class="rc green" data-b="n0" style="grid-row:1/4;grid-column:1">0</div>`];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 12; c++) { const n = c * 3 + (3 - r); cells.push(`<div class="rc ${col(n)}" data-b="n${n}" style="grid-row:${r + 1};grid-column:${c + 2}">${n}</div>`); }
    [['c3', 1], ['c2', 2], ['c1', 3]].forEach(([k, r]) => cells.push(`<div class="rc out" data-b="${k}" style="grid-row:${r};grid-column:14">2:1</div>`));
    [['d1', '1st 12', 2], ['d2', '2nd 12', 6], ['d3', '3rd 12', 10]].forEach(([k, t, c]) => cells.push(`<div class="rc out" data-b="${k}" style="grid-row:4;grid-column:${c}/span 4">${t}</div>`));
    [['low', '1–18', 2, 2], ['even', 'EVEN', 4, 2], ['red', '◆ RED', 6, 2], ['black', '◆ BLACK', 8, 2], ['odd', 'ODD', 10, 2], ['high', '19–36', 12, 2]].forEach(([k, t, c]) => cells.push(`<div class="rc ${k === 'red' ? 'red' : k === 'black' ? 'black' : 'out'}" data-b="${k}" style="grid-row:5;grid-column:${c}/span 2">${t}</div>`));
    this.show(this.frame('🎡 Roulette', 'European wheel · single zero · straight pays 35:1 · $5 min', `<div style="display:grid;grid-template-columns:230px 1fr;gap:14px;align-items:start"><div style="text-align:center;position:relative"><div style="position:absolute;left:50%;top:-4px;transform:translateX(-50%);z-index:3;color:#ffd24a;font-size:22px">▼</div>${wheel}<div class="msg" id="rm" style="font-size:19px">Place your bets.</div><div class="hist" id="rh"></div></div><div><div class="rtable" id="rt">${cells.join('')}</div>${this.chipsRow([5, 25, 100, 500, 2500], S.chip)}<div class="btns"><button class="primary" id="rspin">Spin</button><button id="rclear">Clear bets</button><button id="rrebet">Rebet</button></div><div class="muted" id="rtot" style="text-align:center"></div></div></div>`), (el) => {
      const rm = el.querySelector('#rm'), tot = () => Object.values(S.bets).reduce((a, b) => a + b, 0);
      const render = () => { el.querySelectorAll('.rc').forEach((c) => { c.querySelector('i')?.remove(); const v = S.bets[c.dataset.b]; if (v) { const i = document.createElement('i'); i.textContent = v >= 1000 ? (v / 1000).toFixed(1) + 'K' : v; c.appendChild(i); } }); el.querySelector('#rtot').textContent = `On the table: ${money(tot())}`; el.querySelector('#rh').innerHTML = S.hist.slice(-12).map((n) => `<span style="background:${hex[col(n)]}">${n}</span>`).join(''); self.wallet(); };
      el.querySelectorAll('#chips .chip').forEach((c) => c.onclick = () => { S.chip = +c.dataset.v; el.querySelectorAll('#chips .chip').forEach((x) => x.classList.toggle('sel', x === c)); g.audio?.click(); });
      el.querySelectorAll('.rc').forEach((c) => c.onclick = () => { if (S.spinning) return; if (!self.spend(S.chip, 'Roulette')) return; S.bets[c.dataset.b] = (S.bets[c.dataset.b] || 0) + S.chip; g.audio?.click(); render(); });
      el.querySelector('#rclear').onclick = () => { if (S.spinning) return; self.earn(tot(), 'Roulette refund'); S.bets = {}; render(); };
      el.querySelector('#rrebet').onclick = () => { if (S.spinning || !S.last) return; if (tot()) { self.earn(tot(), 'Roulette refund'); S.bets = {}; } const t = Object.values(S.last).reduce((a, b) => a + b, 0); if (!self.spend(t, 'Roulette')) return; S.bets = { ...S.last }; render(); };
      el.querySelector('#rspin').onclick = () => {
        if (S.spinning) return; if (!tot()) { rm.textContent = 'Place a bet first.'; return; }
        S.spinning = true; const bets = { ...S.bets }, staked = tot(); S.last = bets; rm.className = 'msg'; rm.textContent = 'No more bets…';
        const n = rnd(37), idx = ORDER.indexOf(n); const w = el.querySelector('#wheel'); const turns = 5 + rnd(3); const deg = turns * 360 - (idx + 0.5) * seg; w.style.transform = `rotate(${deg}deg)`; g.audio?.click();
        const finish = () => {
          let pay = 0; for (const [k, v] of Object.entries(bets)) pay += v * wins(k, n);
          self.earn(pay, 'Roulette'); self.rec(staked, pay); S.hist.push(n); S.bets = {}; S.spinning = false;
          const net = pay - staked; rm.textContent = `${n} ${col(n).toUpperCase()}   ${net > 0 ? '+' + money(net) : net < 0 ? '-' + money(-net) : 'even'}`; rm.className = 'msg ' + (net > 0 ? 'win' : net < 0 ? 'lose' : ''); if (net > 0) g.audio?.cash();
          if (document.getElementById('rt')) { render(); el.querySelector(`[data-b="n${n}"]`)?.classList.add('hit'); self.later(() => el.querySelector(`[data-b="n${n}"]`)?.classList.remove('hit'), 3000); }
        };
        setTimeout(finish, 5200); // the result is paid even if you walk away mid-spin
      };
      render();
    }, null);
  }

  // ================================================================ plinko
  plinko() {
    const g = this.game, self = this; const R = 10, PS = 40, W = 560, H = 540, top = 40, rowH = 38;
    const TABLES = { Low: [8.4, 3, 1.4, 1.1, 1, 0.45, 1, 1.1, 1.4, 3, 8.4], Medium: [24, 5.5, 2.2, 1.4, 0.5, 0.3, 0.5, 1.4, 2.2, 5.5, 24], High: [85, 11, 3, 0.9, 0.2, 0.1, 0.2, 0.9, 3, 11, 85] };
    const S = { bet: 10, risk: 'Medium', balls: [], pops: [] };
    this.show(this.frame('🔴 Plinko', 'Drop as many balls as you like · pays on the slot it lands in', `<canvas id="pl" width="${W}" height="${H}"></canvas><div class="chips" style="justify-content:center">${[5, 10, 25, 100, 500].map((v) => `<div class="chip ${v === S.bet ? 'sel' : ''}" data-v="${v}" id="pb${v}">${v}</div>`).join('')}<span class="muted" style="margin-left:10px">Risk:</span>${['Low', 'Medium', 'High'].map((r) => `<button data-r="${r}" class="${r === S.risk ? 'primary' : ''}">${r}</button>`).join('')}</div><div class="btns"><button class="primary" id="drop" style="min-width:180px;font-size:18px">DROP BALL</button></div>`, '', 'min(640px,96vw)'), (el) => {
      const cv = el.querySelector('#pl'), ctx = cv.getContext('2d'); const cx = W / 2;
      const pegPos = (k, j) => [cx + (j - (k - 1) / 2) * PS, top + k * rowH];
      const binX = (b) => cx + (b - R / 2) * PS, binY = top + (R + 1) * rowH + 4;
      el.querySelectorAll('.chip').forEach((c) => c.onclick = () => { S.bet = +c.dataset.v; el.querySelectorAll('.chip').forEach((x) => x.classList.toggle('sel', x === c)); g.audio?.click(); });
      el.querySelectorAll('[data-r]').forEach((b) => b.onclick = () => { S.risk = b.dataset.r; el.querySelectorAll('[data-r]').forEach((x) => x.classList.toggle('primary', x === b)); });
      const mcol = (m) => m >= 20 ? '#e8302a' : m >= 5 ? '#e8772e' : m >= 2 ? '#d8b830' : m >= 1 ? '#4a9a4a' : '#3a5a8a';
      el.querySelector('#drop').onclick = () => {
        if (S.balls.length >= 25) return; if (!self.spend(S.bet, 'Plinko')) return; self.wallet(); g.audio?.click();
        let rights = 0; const path = [[cx, top - 26]]; for (let k = 1; k <= R; k++) { const [px, py] = pegPos(k, rights); path.push([px + (Math.random() - 0.5) * 3, py - 7]); if (Math.random() < 0.5) rights++; }
        const mult = TABLES[S.risk][rights]; path.push([binX(rights), binY + 8]); const bet = S.bet, risk = S.risk;
        S.balls.push({ path, t: 0, dur: 0.26, mult, bet, risk, rights }); setTimeout(() => { const pay = bet * mult; self.earn(pay, 'Plinko'); self.rec(bet, pay); S.pops.push({ x: binX(rights), y: binY - 10, t: 1.6, txt: `${mult}x`, win: mult >= 1 }); self.wallet(); if (mult >= 1) g.audio?.cash(); }, (path.length - 1) * 260 + 80);
      };
      let last = performance.now();
      const loop = (now) => {
        if (!document.getElementById('pl')) return; const dt = Math.min(0.05, (now - last) / 1000); last = now;
        ctx.clearRect(0, 0, W, H); const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1a2535'); gr.addColorStop(1, '#0c1018'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#9fb8d8'; for (let k = 1; k <= R; k++) for (let j = 0; j < k; j++) { const [x, y] = pegPos(k, j); ctx.beginPath(); ctx.arc(x, y, 4.2, 0, 7); ctx.fill(); }
        const tb = TABLES[S.risk]; ctx.font = '800 13px Barlow, sans-serif'; ctx.textAlign = 'center';
        for (let b = 0; b <= R; b++) { const x = binX(b); ctx.fillStyle = mcol(tb[b]); ctx.beginPath(); ctx.roundRect?.(x - 17, binY, 34, 26, 5); if (!ctx.roundRect) ctx.rect(x - 17, binY, 34, 26); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(tb[b] + 'x', x, binY + 17); }
        for (const bl of S.balls) {
          bl.t += dt; const seg = Math.min(bl.path.length - 2, Math.floor(bl.t / bl.dur)); const f = Math.min(1, (bl.t - seg * bl.dur) / bl.dur); const a = bl.path[seg], b = bl.path[seg + 1]; if (!b) { bl.dead = true; continue; }
          const ex = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2; const x = a[0] + (b[0] - a[0]) * ex, y = a[1] + (b[1] - a[1]) * (f * f * 0.65 + f * 0.35) - Math.sin(f * Math.PI) * 6;
          ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); ctx.fillStyle = '#fff8'; ctx.beginPath(); ctx.arc(x - 2, y - 2, 2.2, 0, 7); ctx.fill();
          if (bl.t >= (bl.path.length - 1) * bl.dur) bl.dead = true;
        }
        S.balls = S.balls.filter((b) => !b.dead);
        for (const p of S.pops) { p.t -= dt; ctx.globalAlpha = Math.max(0, Math.min(1, p.t)); ctx.fillStyle = p.win ? '#7dff9a' : '#ff9a8a'; ctx.font = '800 20px Barlow, sans-serif'; ctx.fillText(p.txt, p.x, p.y - (1.6 - p.t) * 28); ctx.globalAlpha = 1; }
        S.pops = S.pops.filter((p) => p.t > 0);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }, null);
  }

  // ================================================================ limit texas hold'em vs Dusty and Maple
  poker() {
    const g = this.game, self = this;
    const stakes = [['$10 / $20', 20], ['$50 / $100', 100], ['$250 / $500', 500]];
    this.show(`<div class="pbox cz" style="width:min(560px,96vw)"><div class="phead"><h2>♥ Texas Hold'em</h2><span class="muted">Limit · three-handed · <b id="cw">${esc(g.economy.label())}</b></span></div><div class="pbody"><p class="muted">Dusty and Maple are regulars. Buy in for 40 big blinds. Bets are fixed: one big blind before the turn, two after, with up to three raises a round. Cash out any time by leaving the table.</p><div class="list" style="margin-top:10px">${stakes.map(([t, bb]) => `<div class="row" data-bb="${bb}"><div><b>${t}</b><small>Buy-in ${money(bb * 40)}</small></div><button class="primary">Sit down</button></div>`).join('')}</div></div><div class="pfoot"><button data-lobby>Casino floor</button><button data-close>Leave table</button></div></div>`, (el) => {
      el.querySelectorAll('[data-bb]').forEach((r) => r.onclick = () => { const bb = +r.dataset.bb; if (!this.spend(bb * 40, 'Poker buy-in')) return; this.pokerTable(bb); });
    });
  }
  pokerTable(BB) {
    const g = this.game, self = this;
    const P = [{ name: 'You', stack: BB * 40, you: true }, { name: 'Dusty', stack: BB * 40, ag: 0.95 }, { name: 'Maple', stack: BB * 40, ag: 1.1 }];
    const G = { button: 2, board: [], deck: [], street: 0, cur: 0, bet: 0, raises: 0, over: true, msg: 'Press Deal to start a hand.', kind: '', log: '' };
    let cashed = false; const cashOut = () => { if (cashed) return; cashed = true; self.earn(P[0].stack, 'Poker cash-out'); P[0].stack = 0; };
    const alive = () => !!document.getElementById('pkt');
    const pot = () => P.reduce((a, p) => a + (p.total || 0), 0);
    this.show(this.frame('♥ Texas Hold\'em', `Limit ${money(BB / 2)} / ${money(BB)}`, `<div class="felt" id="pkt"></div><div class="btns"><button id="pk-fold">Fold</button><button id="pk-call" class="primary">Check</button><button id="pk-raise">Raise</button><button id="pk-deal" class="primary">Deal</button></div>`), (el) => {
      const q = (id) => el.querySelector(id); const order = (from) => [0, 1, 2].map((i) => (from + i) % 3);
      const size = () => (G.street < 2 ? BB : BB * 2);
      const active = () => P.filter((p) => !p.folded);
      const render = (reveal) => {
        if (!alive()) return; const toCall = G.over ? 0 : Math.max(0, G.bet - P[0].bet), me = P[0], myTurn = !G.over && !G.busy && G.cur === 0 && !me.folded && !me.allin;
        q('#pkt').innerHTML = `<div class="seats">${P.slice(1).map((p, i) => `<div class="seat ${!G.over && G.cur === i + 1 ? 'act' : ''} ${p.folded ? 'fold' : ''}"><b>${p.name}</b> ${G.button === i + 1 ? '<span class="tot">D</span>' : ''}<div class="muted">${money(p.stack)}${p.allin ? ' · ALL IN' : ''}${p.folded ? ' · folded' : ''}</div><div class="hand" style="justify-content:center">${(p.hole || []).map((c) => cardHtml(c, !(reveal && !p.folded))).join('')}</div>${p.bet ? `<div class="tot">bet ${money(p.bet)}</div>` : ''}</div>`).join('')}</div>
          <div class="lbl" style="justify-content:center">POT <span class="tot">${money(pot())}</span> ${G.street >= 0 && !G.over ? `<span class="tot">${['Pre-flop', 'Flop', 'Turn', 'River'][G.street]}</span>` : ''}</div><div class="hand" style="justify-content:center;min-height:80px">${G.board.map((c) => cardHtml(c)).join('')}</div>
          <div class="msg ${G.kind}" style="font-size:18px">${esc(G.msg)}</div>
          <div class="seat ${myTurn ? 'act' : ''} ${me.folded ? 'fold' : ''}" style="margin:0 auto;max-width:260px"><b>You</b> ${G.button === 0 ? '<span class="tot">D</span>' : ''}<div class="muted">${money(me.stack)}${me.allin ? ' · ALL IN' : ''}</div><div class="hand" style="justify-content:center">${(me.hole || []).map((c) => cardHtml(c)).join('')}</div>${me.bet ? `<div class="tot">bet ${money(me.bet)}</div>` : ''}</div>`;
        q('#pk-fold').disabled = !myTurn; q('#pk-call').disabled = !myTurn; q('#pk-call').textContent = toCall ? `Call ${money(Math.min(toCall, me.stack))}` : 'Check';
        q('#pk-raise').disabled = !(myTurn && G.raises < 4 && me.stack > toCall); q('#pk-raise').textContent = G.bet === 0 ? `Bet ${money(size())}` : `Raise to ${money(G.bet + size())}`;
        q('#pk-deal').disabled = !G.over; q('#pk-deal').textContent = me.stack <= 0 ? 'Rebuy ' + money(BB * 40) : 'Deal';
        self.wallet();
      };
      const post = (p, amt) => { const a = Math.min(amt, p.stack); p.stack -= a; p.bet = (p.bet || 0) + a; p.total = (p.total || 0) + a; if (p.stack <= 0) p.allin = true; return a; };
      const deal = () => {
        if (P[0].stack <= 0) { if (!self.spend(BB * 40, 'Poker rebuy')) return; P[0].stack = BB * 40; cashed = false; }
        for (const p of P.slice(1)) if (p.stack < BB * 4) p.stack = BB * 40; // regulars always rebuy
        G.deck = newDeck(); G.board = []; G.street = 0; G.over = false; G.kind = ''; G.msg = ''; G.button = (G.button + 1) % 3;
        for (const p of P) { p.folded = false; p.allin = false; p.bet = 0; p.total = 0; p.acted = false; p.hole = [G.deck.pop(), G.deck.pop()]; }
        post(P[(G.button + 1) % 3], BB / 2); post(P[(G.button + 2) % 3], BB); G.bet = BB; G.raises = 1; G.busy = false; G.cur = G.button; // three-handed: the button acts first pre-flop (left of the big blind)
        g.audio?.click(); render(); next();
      };
      const live = () => P.filter((p) => !p.folded);
      const finish = (reveal) => {
        G.over = true; G.street = -1;
        // side-pot aware showdown
        const live = P.filter((p) => !p.folded); const won = [0, 0, 0]; const lines = [];
        const levels = [...new Set(P.filter((p) => p.total > 0).map((p) => p.total))].sort((a, b) => a - b); let prev = 0;
        const score = {}; if (live.length > 1) for (const p of live) score[p.name] = pokerScore([...p.hole, ...G.board].map(pc));
        for (const L of levels) {
          const contrib = P.map((p) => Math.max(0, Math.min(p.total, L) - prev)); const amt = contrib.reduce((a, b) => a + b, 0); prev = L;
          const elig = live.filter((p) => p.total >= L); if (!elig.length) { P.forEach((p, i) => { p.stack += contrib[i]; won[i] += contrib[i]; }); continue; } // uncalled money goes back
          let best = -1, ws = []; for (const p of elig) { const s = live.length > 1 ? score[p.name] : 0; if (s > best) { best = s; ws = [p]; } else if (s === best) ws.push(p); }
          for (const w of ws) { w.stack += amt / ws.length; won[P.indexOf(w)] += amt / ws.length; }
        }
        const me = P[0], inv = me.total, got = won[0]; self.rec(inv, got);
        const winnerIdx = won.map((w, i) => [w, i]).sort((a, b) => b[0] - a[0])[0][1], wn = P[winnerIdx];
        if (live.length === 1) G.msg = `${wn.name} ${wn.you ? 'win' : 'wins'} ${money(won[winnerIdx])} (everyone else folded)`;
        else G.msg = `${wn.name} ${wn.you ? 'win' : 'wins'} ${money(won[winnerIdx])} with ${handName(score[wn.name]).toLowerCase()}${live.length > 2 ? '' : ''}`;
        G.kind = got > inv ? 'win' : got < inv ? 'lose' : ''; if (got > inv) g.audio?.cash();
        for (const p of P) { p.bet = 0; } render(live.length > 1);
      };
      const nextStreet = () => {
        for (const p of P) { p.bet = 0; p.acted = false; } G.bet = 0; G.raises = 0; G.street++;
        if (G.street === 1) G.board.push(G.deck.pop(), G.deck.pop(), G.deck.pop()); else if (G.street <= 3) G.board.push(G.deck.pop());
        if (G.street > 3) { finish(true); return; }
        // everyone all-in (or only one left with chips): run out the board
        const canBet = P.filter((p) => !p.folded && !p.allin); if (canBet.length < 2) { render(); self.later(nextStreet, 900); return; }
        G.cur = (G.button + 1) % 3; while (P[G.cur].folded || P[G.cur].allin) G.cur = (G.cur + 1) % 3; render(); next();
      };
      const advance = () => {
        G.busy = false; if (G.over) return;
        if (live().length === 1) { finish(false); return; }
        const need = P.filter((p) => !p.folded && !p.allin && (!p.acted || p.bet < G.bet));
        if (!need.length) { nextStreet(); return; }
        let i = (G.cur + 1) % 3; while (!need.includes(P[i])) i = (i + 1) % 3; G.cur = i; render(); next();
      };
      const act = (p, a) => {
        if (G.busy || G.over) return; G.busy = true;
        const toCall = Math.max(0, G.bet - p.bet);
        if (a === 'fold') { p.folded = true; G.log = `${p.name} folds`; }
        else if (a === 'call') { const paid = post(p, toCall); G.log = paid ? `${p.name} calls` : `${p.name} checks`; }
        else if (a === 'raise') { const nb = G.bet + size(); post(p, nb - p.bet); G.bet = Math.max(G.bet, p.bet); G.raises++; for (const o of P) if (o !== p) o.acted = false; G.log = `${p.name} ${toCall ? 'raises' : 'bets'} to ${money(p.bet)}`; }
        p.acted = true; if (!p.you) { G.msg = G.log; } render(); g.audio?.click(); self.later(advance, p.you ? 150 : 350);
      };
      const equity = (p, n) => {
        const known = [...p.hole, ...G.board].map(pc); const seen = new Set([...p.hole, ...G.board].map((c) => c.r + c.s)); const rest = []; for (const s of SUITS) for (const r of RANKS) if (!seen.has(r + s)) rest.push({ r, s });
        let w = 0; const T = 90;
        for (let t = 0; t < T; t++) {
          for (let i = rest.length - 1; i > rest.length - 1 - (5 - G.board.length) - 2 * n; i--) { const j = rnd(i + 1);[rest[i], rest[j]] = [rest[j], rest[i]]; }
          const tail = rest.slice(rest.length - ((5 - G.board.length) + 2 * n)); const bd = [...G.board, ...tail.slice(0, 5 - G.board.length)].map(pc); const mine = pokerScore([...known.slice(0, 2), ...bd]); let beat = true, tie = 0;
          for (let o = 0; o < n; o++) { const oh = tail.slice((5 - G.board.length) + o * 2, (5 - G.board.length) + o * 2 + 2).map(pc); const s = pokerScore([...oh, ...bd]); if (s > mine) { beat = false; break; } if (s === mine) tie++; }
          if (beat) w += tie ? 1 / (tie + 1) : 1;
        }
        return w / T;
      };
      const next = () => {
        if (!alive() || G.over) return; const p = P[G.cur]; if (p.you) { render(); return; }
        self.later(() => {
          if (!alive() || G.over || G.cur !== P.indexOf(p)) return;
          const n = P.filter((o) => !o.folded && o !== p).length; const eq = equity(p, n), base = 1 / (n + 1), toCall = Math.max(0, G.bet - p.bet); const potOdds = toCall / (pot() + toCall || 1);
          const strong = (base + (1 - base) * 0.4) / p.ag + (Math.random() - 0.5) * 0.06; const okCall = Math.max(potOdds * 0.95, base * 0.82) + (Math.random() - 0.5) * 0.05;
          const canRaise = G.raises < 4 && p.stack > toCall; let a;
          if (eq > strong && canRaise) a = 'raise'; else if (toCall === 0) a = Math.random() < 0.07 * p.ag && canRaise ? 'raise' : 'call'; else a = eq > okCall || Math.random() < 0.04 ? 'call' : 'fold';
          act(p, a);
        }, 750 + rnd(700));
      };
      q('#pk-deal').onclick = () => { if (G.over) deal(); };
      q('#pk-fold').onclick = () => { if (G.cur === 0 && !G.over) act(P[0], 'fold'); };
      q('#pk-call').onclick = () => { if (G.cur === 0 && !G.over) act(P[0], 'call'); };
      q('#pk-raise').onclick = () => { if (G.cur === 0 && !G.over) act(P[0], 'raise'); };
      render();
    }, cashOut);
  }
}
