// The home screen: open world on one side, the story and its chapters on the other. Each has its own autosave.
import { esc } from '../core/utils.js';
import { Vehicle, VEHICLES } from '../entities/vehicles.js';

const CHAPTERS = [['The Missing Camera', "Greg's trail camera went quiet. Go and find out why."], ['The Voice in the Mine', 'Danny is calling for help. Or something is.'], ['The Long Winter', 'It is waking up under the mountain.']], READY = 1; // how many can be played so far

export function titleMenu(g, go, newGame) {
  const $ = (id) => document.getElementById(id), el = $('titleBtns'), saves = g.save.list(), open = saves.find((s) => s.mode === 'open'), story = saves.find((s) => s.mode === 'story');
  const done = Math.max(0, ...saves.map((s) => s.story?.done || 0)), busy = story?.story && !story.story.done ? story.story.ch : 0;
  el.innerHTML = `
    <section class="tcard"><h2>🌲 Open World</h2><p>Hunt, fish, drive and buy stuff. No story, do whatever you want.</p>
      ${open ? `<button class="primary" data-cont>Continue<small>${esc(open.text)}</small></button>` : ''}<button ${open ? '' : 'class="primary"'} data-new>New game<small>Start with $14,500</small></button><button data-sandbox>Sandbox<small>Unlimited money · buy anything</small></button><button data-load>Load game</button></section>
    <section class="tcard"><h2>📖 Story</h2><p>Something is out there. Play the chapters one by one.</p>
      ${story ? `<button class="primary" data-story>Continue story<small>${esc(story.text)}</small></button>` : ''}
      ${CHAPTERS.map(([name, line], i) => { const n = i + 1, can = n <= READY; return `<button data-ch="${n}" ${can ? '' : 'disabled'} ${can && !story ? 'class="primary"' : ''}><b>${done >= n ? '✅' : can ? '▶' : '🔒'} Chapter ${n}: ${name}</b><small>${!can ? 'Coming soon' : done >= n ? 'Finished! Play it again' : busy === n ? 'Start it over' : line}</small></button>`; }).join('')}</section>
    <div class="tfoot"><button data-ctl>Controls</button></div>`;
  $('titleRadio').innerHTML = '';
  const on = (q, fn) => { const b = el.querySelector(q); if (b) b.onclick = fn; };
  on('[data-new]', () => go(() => newGame(false))); on('[data-sandbox]', () => go(() => newGame(false, true))); on('[data-ctl]', () => g.ui.openControls(false));
  on('[data-cont]', () => go(() => g.save.load(open.slot))); on('[data-story]', () => go(() => g.save.load(story.slot)));
  on('[data-load]', () => {
    g.audio.init(); g.ui.panel(`<div class="pbox" style="width:min(480px,94vw)"><div class="phead"><h2>Load game</h2></div><div class="pbody"><div class="list">${['auto', 'story', 0, 1, 2].map((s) => `<div class="row"><div><b>${s === 'auto' ? 'Open world autosave' : s === 'story' ? '📖 Story autosave' : 'Slot ' + (s + 1)}</b><small>${esc(g.save.describe(s))}</small></div><button data-s="${s}" ${g.save.exists(s) ? '' : 'disabled'}>Load</button></div>`).join('')}</div></div><div class="pfoot"><button data-close>Back</button></div></div>`, (p) => p.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => { const s = isNaN(+b.dataset.s) ? b.dataset.s : +b.dataset.s; g.ui.close(); go(() => g.save.load(s)); }));
  });
  on('[data-ch="1"]', () => {
    g.audio.init(); g.ui.panel(`<div class="pbox" style="width:min(560px,94vw)"><div class="phead"><h2>Chapter 1: The Missing Camera</h2></div><div class="pbody"><p>How do you want to start?</p><div class="tbtns pick">
      ${open ? `<button class="primary" data-mine>Bring my own stuff<small>Your trucks, guns and money come with you (${esc(open.text)})</small></button>` : ''}<button ${open ? '' : 'class="primary"'} data-kit>Start fresh<small>You get a truck, a rifle, a headlamp and $14,500</small></button></div>
      <p class="muted">${story ? 'This starts the story over from the beginning. ' : ''}Your open world game stays safe. The story has its own save.</p></div><div class="pfoot"><button data-close>Back</button></div></div>`, (p) => {
      const mine = p.querySelector('[data-mine]'); if (mine) mine.onclick = () => { g.ui.close(); go(() => g.save.load(open.slot, () => { g.stats.mode = 'story'; begin(g); })); };
      p.querySelector('[data-kit]').onclick = () => { g.ui.close(); go(() => { newGame(true, false, 'story'); kit(g); begin(g); }); };
    });
  });
}
// what a new player needs for the story: something to drive, something to shoot with, and a light
function kit(g) {
  const I = g.inventory; g.vehicles.list.push(new Vehicle(g, 'truck_ext', { owned: true, pos: g.storeSpot.clone(), yaw: 0, fuel: VEHICLES.truck_ext.fuelCap }));
  for (const [id, qty] of [['rifle_308', 1], ['ammo_308', 40], ['headlamp', 1], ['bearspray', 1], ['firstaid', 1]]) I.add({ id, qty });
}
function begin(g) { // out in front of Corlanes, in the morning
  g.stats.story = null; const h = g.time.hour; if (h < 7 || h > 15) g.advanceTime(h < 7 ? 8 - h : 32 - h, { sleeping: true });
  const V = g.vehicles, ride = g.player.vehicle || V.owned().find((v) => !v.isHorse && !v.isBoat && !v.isSled); if (g.player.vehicle) V.exit(true); g.regions?.setAt('A'); if (ride) ride.place(g.storeSpot.clone().setX(g.storeSpot.x + 7), 0); // your ride is waiting in the lot
  const a = g.storeSpot, b = g.storeLook; g.player.teleport(a.x, a.z, Math.atan2(a.x - b.x, a.z - b.z)); g.player.pitch = 0; g.player.updateCamera?.(0);
  g.story.card('STORY', 'Something is out there'); g.ui.note('📖 Greg wants to talk to you. He is inside Corlanes, at the counter.', 'good'); setTimeout(() => g.save.auto(), 400);
}
