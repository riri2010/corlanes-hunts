// Carman's Tax & Bookkeeping (Fireweed Flats). Every dollar you earn and every deductible expense is tracked in the
// ledger (game.stats.ledger, saved with the game). Press E on Carman to file a return: income minus deductions and a basic
// exemption, taxed on three brackets. Late returns (over 120 days) carry a 10% penalty; a low-income year earns a GST credit.
import { fmtMoney, esc } from '../core/utils.js';

const FEE = 60, EXEMPT = 1500, LATE_DAYS = 120, DAY = 1440;
const BRACKETS = [[12000, 0.15], [40000, 0.24], [Infinity, 0.33]]; // [upper limit of taxable income, rate]
const NOT_INCOME = /^Casino|Tax|Carman|Sold franchise/i; // casino winnings are tax-free; refunds are not income; a franchise sale is not wages
const DEDUCT = /Fuel|Repair|Hauling|tow|Paint|licen|franchise|Carman/i; // business-ish costs

const TIPS = [
  'Keep every receipt. Fuel, repairs, hauling, licences and franchise costs all come off your income.',
  'Casino winnings are tax-free in this country. Your losses are not deductible, dear. Just so we are clear.',
  'File within four months of your last return or I add ten percent. That is not me. That is the Revenue Agency.',
  'Franchise takings count as income the day you collect them, not the day the till fills up.',
  'Sold a franchise? Not income. A bounty from the harbourmaster? Very much income.',
  'The first fifteen hundred is yours, no questions asked. Everything after that, we have a conversation.',
  'Earn very little and I can get you a GST credit. Earn a lot and I can get you a payment plan. Neither is bad news.',
];

export class Taxes {
  constructor(game) { this.game = game; }
  get L() { const g = this.game, s = g.stats; if (!s) return { inc: 0, ded: 0, last: 0, paid: 0, filed: 0, credits: 0 }; return (s.ledger ||= { inc: 0, ded: 0, last: g.time?.total ?? 0, paid: 0, filed: 0, credits: 0 }); }
  track(amt, why = '') {
    if (!this.game.stats) return; const L = this.L;
    if (amt > 0 && !NOT_INCOME.test(why)) L.inc += amt;
    else if (amt < 0 && DEDUCT.test(why)) L.ded += -amt;
  }
  calc() {
    const L = this.L, g = this.game, days = Math.max(0, Math.floor((g.time.total - L.last) / DAY));
    const taxable = Math.max(0, L.inc - L.ded - EXEMPT); let tax = 0, lo = 0;
    for (const [hi, r] of BRACKETS) { if (taxable > lo) tax += (Math.min(taxable, hi) - lo) * r; lo = hi; }
    const late = days > LATE_DAYS, penalty = late ? tax * 0.1 : 0, credit = taxable === 0 && L.inc > 0 ? 75 : 0;
    return { days, taxable, tax: Math.round(tax), penalty: Math.round(penalty), late, credit, net: Math.round(tax + penalty) };
  }
  open() {
    const g = this.game; if (!g.newtowns?.isOpen("Carman's Tax & Bookkeeping", 8, 17)) return;
    const L = this.L, c = this.calc(), tag = c.late ? '<span class="tag">OVERDUE</span>' : '<span class="tag on">on time</span>';
    g.ui.panel(`<div class="pbox" style="width:min(640px,94vw)"><div class="phead"><h2>Carman's Tax &amp; Bookkeeping</h2><span class="muted">Carman · ${esc(g.economy.label())}</span></div><div class="pbody">
      <p class="muted" style="margin-top:0">Your return covers the last <b>${c.days}</b> day${c.days === 1 ? '' : 's'} ${tag}</p>
      <div class="kv"><span>Income</span><b>${fmtMoney(L.inc)}</b></div>
      <div class="kv"><span>Deductible expenses</span><b>− ${fmtMoney(L.ded)}</b></div>
      <div class="kv"><span>Basic exemption</span><b>− ${fmtMoney(EXEMPT)}</b></div>
      <div class="kv"><span>Taxable income</span><b>${fmtMoney(c.taxable)}</b></div>
      <div class="kv"><span>Tax owing</span><b>${fmtMoney(c.tax)}</b></div>
      ${c.penalty ? `<div class="kv"><span>Late penalty (10%)</span><b>${fmtMoney(c.penalty)}</b></div>` : ''}
      ${c.credit ? `<div class="kv"><span>GST credit</span><b>+ ${fmtMoney(c.credit)}</b></div>` : ''}
      <div class="kv"><span>Carman's fee</span><b>${fmtMoney(FEE)}</b></div>
      <div class="sec">LIFETIME</div><p class="muted">Returns filed: ${L.filed} · Tax paid: ${fmtMoney(L.paid)} · Credits: ${fmtMoney(L.credits)}</p>
      <p class="muted" id="tip">Carman peers over her glasses. "Ask me anything, hon. Nothing scares me but a shoebox of unlabelled receipts."</p></div>
      <div class="pfoot"><button id="tipBtn">Ask for advice</button><button class="primary" id="fileBtn">File my return (${fmtMoney(c.net + FEE - c.credit)})</button><button data-close>Done</button></div></div>`, (el) => {
      el.querySelector('#tipBtn').onclick = () => { el.querySelector('#tip').textContent = TIPS[Math.floor(Math.random() * TIPS.length)]; g.audio?.click(); };
      el.querySelector('#fileBtn').onclick = () => this.file(); });
  }
  file() {
    const g = this.game, L = this.L, c = this.calc(), due = c.net + FEE;
    if (!g.economy.spend(due - c.credit, "Income tax & Carman's fee")) return; if (c.credit) L.credits += c.credit;
    L.paid += c.net; L.filed++; L.inc = 0; L.ded = 0; L.last = g.time.total; g.audio?.cash();
    g.ui.close();
    g.ui.subtitle(c.net ? `Carman: Filed and stamped. ${fmtMoney(c.net)} to the Revenue Agency${c.late ? ' (including the late penalty, sweetheart)' : ''}. See you next quarter.` : `Carman: Nothing owing this time${c.credit ? `, and I got you a ${fmtMoney(c.credit)} GST credit` : ''}. Beautiful.`, 7);
    g.ui.note(`Return filed. Paid ${fmtMoney(due)} (tax ${fmtMoney(c.net)} + fee ${fmtMoney(FEE)}).`, 'good');
  }
}
