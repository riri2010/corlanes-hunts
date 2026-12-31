// Old Amos, in the rocking chair outside the gas station in Whistle Stop. Nobody sends you to him outright, but the folks in town
// drop hints. He will sell you Corlanes for a twenty dollar bill, and from then on it pays you a billion dollars every morning at six.
import { fmtMoney, pick } from '../core/utils.js';

const PRICE = 20, DAILY = 1e9;
const OWNER = ['Corlanes treating you right? Best store in the north. Always was.', 'I bought myself a pie with that twenty. Two pies. No regrets.', 'A billion a day, eh? I knew there was something I forgot to mention to the wife.', 'Tell Greg I said hello. He never did believe I owned the place.', 'Sit down, Boss. The sunset is free.'];

export class OldMan {
  constructor(game) { this.game = game; }
  get S() { return this.game.stats?.corlanes; } // { day: last morning paid, paid: total so far }
  get owned() { return !!this.S; }
  morning() { const t = this.game.time; return t.year * 365 + Math.floor((t.total - 360) / 1440); }
  talk(step = 0, deal = false) {
    const g = this.game; if (!step && !deal && g.story?.amos(() => this.talk(0, true))) return; const say = (text, opts) => g.ui.dialogue('Old Amos', 'Rocking chair, Gas-N-Go, Whistle Stop', text, opts), bye = { label: 'See you around, Amos.' };
    if (this.owned) return say(pick(OWNER), [{ label: `How much has it made me?`, fn: () => say(this.S.paid ? `${fmtMoney(this.S.paid)} so far. Not bad for a twenty.` : 'Patience. It pays out every morning at six. Go get some sleep.', [bye]) }, bye]);
    if (step === 0) return say('Well, look at that. Somebody finally came over to talk to the old man. Everybody just pumps their gas and goes. You look like somebody who knows a good deal when they see one.', [{ label: 'What kind of deal?', fn: () => this.talk(1) }, { label: 'Just passing through.' }]);
    if (step === 1) return say('You know Corlanes Sporting Goods, over in Fireweed Flats? Finest store in the north. I own it. Have for years. But I am old, and counting all that money makes my hands sore. It makes a billion dollars a day.', [{ label: 'A BILLION dollars a day?!', fn: () => this.talk(2) }, { label: 'Sure it does, old timer.' }]);
    say('Every single day. I will sell you the whole thing for twenty bucks. I want a slice of peach pie from the Rail Spike, and I left my wallet at home. Greg stays on, the dogs stay on, and you look after the place. Deal?', [
      { label: `Buy Corlanes for ${fmtMoney(PRICE)}`, fn: () => this.buy() }, { label: 'Let me think about it.' }]);
  }
  buy() {
    const g = this.game; if (this.owned || !g.economy.spend(PRICE, 'Bought Corlanes from Old Amos')) return;
    g.stats.corlanes = { day: this.morning(), paid: 0 }; g.audio?.cash(); g.ui.note('YOU OWN CORLANES! It pays you $1,000,000,000 every morning at 6 AM.', 'good');
    g.ui.dialogue('Old Amos', 'Rocking chair, Gas-N-Go, Whistle Stop', 'Ha! Done. Here is the deed. It has a little gravy on it. She is all yours, Boss. The first billion comes in tomorrow morning at six. Now if you will excuse me, I have a pie to see.', [{ label: 'Thank you, Amos!' }]);
  }
  update() {
    const g = this.game, S = this.S; if (!S || !g.playing) return; const m = this.morning(); if (m < S.day) S.day = m; if (m === S.day) return;
    const n = Math.min(30, m - S.day), pay = n * DAILY; S.day = m; S.paid += pay; g.economy.earn(pay, 'Corlanes takings (tax already paid)'); g.audio?.cash(); g.ui.note(`Good morning, Boss! Corlanes made you ${fmtMoney(pay)}${n > 1 ? ` over ${n} days` : ''}.`, 'good');
  }
}
