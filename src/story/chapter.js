// What every story chapter after the first has in common. A chapter keeps where you are in g.stats.story (step, part) and answers the
// story (systems/story.js) when it asks: where the yellow ! goes, what Greg says, what stands in the world, and what happens each frame.
import * as THREE from 'three';
import { fmtMoney } from '../core/utils.js';
import { ITEMS } from '../data/items.js';

export class Chapter {
  constructor(story, n, title) { this.story = story; this.g = story.game; this.n = n; this.title = title; this.group = null; this.spots = []; this.timers = []; }
  get S() { return this.story.S; }
  get live() { return this.S?.ch === this.n && this.S.step !== 'end'; }
  get step() { return this.live ? this.S.step : null; }
  say(who, sub, text, opts) { this.g.ui.dialogue(who, sub, text, opts.filter(Boolean)); }
  greg(text, opts) { this.say('Greg', `Chapter ${this.n}: ${this.title}`, text, opts); }
  sub(t, n = 4) { this.g.ui.subtitle(t, n); }
  big(t) { let e = document.getElementById('storyBig'); if (!e) { e = document.createElement('div'); e.id = 'storyBig'; document.body.append(e); } if (this.elT === t && t) return; this.elT = t; if (t) e.innerHTML = t; e.classList.toggle('on', !!t); } // an order across the screen
  bar(html) { let e = this.barEl; if (!e) { if (!html) return; e = this.barEl = document.createElement('div'); e.className = 'storyBar'; document.body.append(e); } if (html !== this.barT) { this.barT = html; if (html) e.innerHTML = html; e.classList.toggle('on', !!html); } } // the strip at the top: what the chapter counts
  note(t, k = 'info') { this.g.ui.note(t, k); }
  snd(kind, pos = null, v = 1) { this.g.audio?.animal(kind, pos, v); }
  tone(o) { if (this.g.audio?.ok?.()) this.g.audio.tone(o); }
  burst(o) { if (this.g.audio?.ok?.()) this.g.audio.burst(o); }
  jolt(v) { this.story.jolt = Math.max(this.story.jolt || 0, v); }
  // later, unless the player has moved on or loaded another game meanwhile. Waits while a menu is open
  after(sec, f, step = this.S?.step) { this.timers.push({ t: sec, f, step }); }
  tick(dt) { if (!this.timers.length) return; const due = []; this.timers = this.timers.filter((q) => { q.t -= dt; if (q.t > 0) return true; due.push(q); return false; }); for (const q of due) if (this.live && this.S.step === q.step) q.f(); }
  go(step, text) { this.S.step = step; this.S.part = 0; this.story.enter(text); }
  // dialogue as a list of lines: [who, text]. The last one runs `done`
  talk(sub, lines, done, i = 0) { const [who, text, reply] = lines[i], last = i === lines.length - 1; this.say(who, sub, text, [{ label: reply || (last ? 'Okay.' : 'Go on...'), fn: () => (last ? done?.() : this.talk(sub, lines, done, i + 1)) }]); }
  // ---- things in the world
  begin() { this.end(); this.group = new THREE.Group(); this.g.scene.add(this.group); return this.group; }
  end() { if (this.group) { this.g.scene.remove(this.group); this.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); this.group = null; } for (const p of this.spots) this.g.interact.removeProximity(p); this.spots = []; }
  spot(pos, prompt, action, range = 2.6) { const p = this.g.interact.addProximity({ pos, range, prompt, action }); this.spots.push(p); return p; }
  unspot(p) { this.g.interact.removeProximity(p); this.spots = this.spots.filter((q) => q !== p); }
  reset() { this.timers = []; this.end(); this.big(''); this.bar(null); }
  build() {}
  update() {}
  frame() {}
  light() {}
  // the end of the chapter: what you won, and the page that says so
  win({ pay, items = [], buckle, text, extra = '', more = '' }) {
    const g = this.g, S = this.S, I = g.inventory; S.fin = { ...(S.fin || Object.fromEntries(Array.from({ length: S.done || 0 }, (_, i) => [i + 1, 1]))), [this.n]: 1 }; S.done = this.n; delete S.want; S.step = 'end'; this.reset(); g.economy.earn(pay, `Story chapter ${this.n}`); if (!I.has(buckle)) I.add(buckle); I.equip(buckle); for (const [id, qty] of items) if (ITEMS[id].cat === 'ammo' || !I.has(id)) I.add({ id, qty });
    g.audio?.cash(); this.story.build(); this.story.keep(); const things = items.filter(([id]) => ITEMS[id].cat !== 'ammo').map(([id]) => `the <b>${ITEMS[id].name.replace(/^The /, "")}</b>`);
    g.ui.panel(`<div class="pbox" style="width:min(620px,94vw)"><div class="phead"><h2>End of chapter ${this.n}</h2><span class="muted">${this.title}</span></div><div class="pbody">${text.map((t) => `<p style="font-size:17px">${t}</p>`).join('')}<p><b>You got:</b> ${[`${fmtMoney(pay)}`, `the <b>${ITEMS[buckle].name}</b>`, ...things, extra].filter(Boolean).join(', ')}. Nobody can buy those.</p><p class="muted">${more}</p></div><div class="pfoot"><button class="primary" data-close>Alright</button></div></div>`, null, () => this.won?.());
  }
}
