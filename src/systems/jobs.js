// Community board at Corlanes: small contracts that pay out (predator control, trail-cam surveys, sheds, deliveries).
import { fmtMoney, esc, pick, randi } from '../core/utils.js';

const NAMES = ['Earl Thibodeau', 'Marcy & Glen Paquette', 'Northern Ridge Outfitters', 'Peace Country Wildlife Society', 'Wes Lindgren', 'Fireweed Flats Community Hall', 'Range Road 12 Ranch'];
const SP_LABEL = { moose: 'moose', elk: 'elk', whitetail: 'whitetail deer', muledeer: 'mule deer', blackbear: 'black bear', grizzly: 'grizzly', wolf: 'wolf', coyote: 'coyote', caribou: 'caribou', bison: 'bison', mtngoat: 'mountain goat', bighorn: 'bighorn sheep', cougar: 'cougar', redfox: 'red fox', pronghorn: 'pronghorn', lynx: 'lynx' };

export class Jobs {
  constructor(game) { this.game = game; this.active = []; this.offers = []; this.done = 0; this.lastRefresh = -1; }
  refresh() {
    const g = this.game; const day = Math.floor(g.time.total / 1440); if (day === this.lastRefresh && this.offers.length) return; this.lastRefresh = day;
    const gen = () => {
      const r = Math.random();
      if (r < 0.28) { const n = randi(2, 3); return { type: 'coyote', need: n, have: 0, pay: n * 120, who: 'Range Road 12 Ranch', title: `Coyote trouble: ${n} coyotes`, text: `Coyotes have been after our calves. $120 a head for ${n}. Fields on Range Road 12. Call them in at dusk.` }; }
      if (r < 0.52) { const sp = pick(['moose', 'elk', 'whitetail', 'blackbear', 'wolf', 'muledeer']); return { type: 'photo', species: sp, need: 1, have: 0, pay: sp === 'wolf' ? 220 : 140, who: 'Peace Country Wildlife Society', title: `Trail cam survey: ${SP_LABEL[sp]}`, text: `We're tracking ${SP_LABEL[sp]} movement this fall. Get a trail camera photo of one and we'll pay ${fmtMoney(sp === 'wolf' ? 220 : 140)}.` }; }
      if (r < 0.7) { const n = randi(2, 3); return { type: 'shed', need: n, have: 0, pay: 0, bonus: 60 * n, who: 'Northern Ridge Outfitters', title: `Wanted: ${n} shed antlers`, text: `Paying a bonus of ${fmtMoney(60 * n)} for ${n} shed antlers, on top of what Greg pays. Look along game trails and in the aspen.` }; }
      if (r < 0.86) { return { type: 'meat', need: 5, have: 0, pay: 0, who: 'Fireweed Flats Community Hall', title: 'Wild game for the fall supper', text: 'Donate 5 packages of wild game meat for the community supper. We can\'t pay for meat (that\'s the law), but there\'s a $250 "volunteer honorarium" and Earl\'s famous pie.', reward: 250 }; }
      return { type: 'harvest', species: 'wolf', need: 1, have: 0, pay: 300, who: 'Earl Thibodeau', title: 'Wolf pack near the muskeg', text: 'Wolves have been working the moose around Beaver Muskeg. Need a licence. $300 to anyone who takes one.' };
    };
    this.offers = []; for (let i = 0; i < 3; i++) this.offers.push(gen());
  }
  openBoard() {
    const g = this.game; this.refresh();
    const card = (j, i, act) => `<div class="card"><div class="sec">${esc(j.who.toUpperCase())}</div><b>${esc(j.title)}</b><p class="muted" style="margin:6px 0">${esc(j.text)}</p>${act ? `<div class="row" style="padding:0"><small>Progress ${j.have}/${j.need}</small>${j.have >= j.need || j.type === 'meat' ? `<button class="primary" data-turn="${i}">${j.type === 'meat' ? 'Donate meat' : 'Collect'}</button>` : `<button data-drop="${i}">Abandon</button>`}</div>` : `<button data-take="${i}">Take job</button>`}</div>`;
    g.ui.panel(`<div class="pbox"><div class="phead"><h2>Community Board</h2><span class="muted">Corlanes · notices & odd jobs</span></div><div class="pbody">
      <div class="sec">YOUR JOBS</div><div class="grid3">${this.active.map((j, i) => card(j, i, true)).join('') || '<p class="muted">None taken.</p>'}</div>
      <div class="sec">POSTED</div><div class="grid3">${this.offers.map((j, i) => card(j, i, false)).join('')}</div>
      <div class="sec">ALSO PINNED UP</div><p class="muted">🐕 LOST: one tennis ball. Answers to "Hank\'s". If found return to Greg. · Hunter education course, Community Hall, Thursdays 7pm · 2004 Arctic Cat, runs good, $2,800 obo, see Dale · Bear sighted behind the motel. Lock your garbage!</p>
      </div><div class="pfoot"><span class="muted" style="margin-right:auto">${this.done} jobs completed</span><button data-close>Close</button></div></div>`, (el) => {
      el.querySelectorAll('[data-take]').forEach((b) => b.onclick = () => { if (this.active.length >= 3) { g.ui.note('You can only take 3 jobs at a time.', 'bad'); return; } this.active.push(this.offers.splice(+b.dataset.take, 1)[0]); g.audio?.click(); this.openBoard(); });
      el.querySelectorAll('[data-drop]').forEach((b) => b.onclick = () => { this.active.splice(+b.dataset.drop, 1); this.openBoard(); });
      el.querySelectorAll('[data-turn]').forEach((b) => b.onclick = () => { this.turnIn(+b.dataset.turn); this.openBoard(); });
    });
  }
  turnIn(i) {
    const g = this.game, j = this.active[i]; const inv = g.inventory;
    if (j.type === 'meat') {
      const pk = inv.items.filter((s) => s.id === 'meat' && s.data?.pk); const have = pk.reduce((a, s) => a + s.data.pk, 0);
      if (have < j.need) { g.ui.note(`You need ${j.need} wrapped meat packages (you have ${have}). Cut meat at your processing table.`, 'bad'); return; }
      let left = j.need; for (const s of pk) { if (left <= 0) break; const take = Math.min(left, s.data.pk); const per = s.data.kg / s.data.pk; s.data.pk -= take; s.data.kg = Math.round((s.data.kg - per * take) * 10) / 10; left -= take; if (s.data.pk <= 0) inv.removeStack(s); else s.data.name = s.data.name.replace(/×\d+/, '×' + s.data.pk); }
      g.economy.earn(j.reward, 'Community supper'); g.ui.note(`Donated ${j.need} packages. Honorarium: ${fmtMoney(j.reward)}. The pie is excellent.`, 'good');
    } else if (j.type === 'shed') {
      const sh = inv.items.filter((s) => s.id === 'shed'); if (sh.length < j.need) { g.ui.note(`You need ${j.need} shed antlers.`, 'bad'); return; }
      for (let k = 0; k < j.need; k++) inv.removeStack(sh[k]); g.economy.earn(j.bonus, 'Shed bonus'); g.ui.note(`Outfitter bonus: ${fmtMoney(j.bonus)}`, 'good');
    } else { if (j.have < j.need) return; g.economy.earn(j.pay, j.title); g.ui.note(`Job done: ${j.title}. Paid ${fmtMoney(j.pay)}`, 'good'); }
    g.audio?.cash(); this.active.splice(i, 1); this.done++;
  }
  onHarvest(species) { for (const j of this.active) if ((j.type === 'coyote' && species === 'coyote') || (j.type === 'harvest' && j.species === species)) { j.have = Math.min(j.need, j.have + 1); if (j.have >= j.need) this.game.ui.note(`Job complete: ${j.title}. Collect at the Corlanes board.`, 'good'); } }
  onPhoto(species) { for (const j of this.active) if (j.type === 'photo' && j.species === species && j.have < j.need) { j.have = 1; this.game.ui.note(`Job complete: ${j.title}. Collect at the Corlanes board.`, 'good'); } }
  serialize() { return { active: this.active, done: this.done }; }
  load(d) { this.active = d?.active || []; this.done = d?.done || 0; this.offers = []; this.lastRefresh = -1; }
}
