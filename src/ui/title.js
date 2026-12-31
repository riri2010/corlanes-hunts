// The home screen: open world on one side, the story and its chapters on the other. Each has its own autosave.
import { esc } from '../core/utils.js';
import { Vehicle, VEHICLES } from '../entities/vehicles.js';

const CHAPTERS = [['The Missing Camera', "Greg's trail camera went quiet. Go and find out why."], ['The Voice in the Mine', 'Danny is calling for help. From inside the old mine.'], ['The Midnight Run', 'Get a locked crate home before sunrise. Something inside it is knocking.'], ['Lights Over the Dunes', 'The thing in the crate was a phone. Somebody picked up.'], ['The Long Night', 'A snowstorm. Boards on the windows. Everything on the mountain wants in.'], ['Wake the Giant', 'It is taller than the trees, and it is walking to town. Knock it down.'], ['Deer Season', 'You wake up as a deer. On opening day.']]; // 0: still being built
const svg = (d) => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PEAKS = svg('<path d="M3 39 17 15l8 13 5-8 15 19Z"/><path d="m12.5 22.800 4.500 4 4-5"/><circle cx="35" cy="11" r="4"/>'), EYES = svg('<path d="M4 23c4-7 11-8 16-1-4 6-11 7-16 1Z"/><path d="M44 23c-4-7-11-8-16-1 4 6 11 7 16 1Z"/><path d="M12.500 20v5M35.500 20v5"/><path d="M13 36l4 3 3.500-3 3.500 3 3.500-3 3.500 3 4-3"/>');

export function titleMenu(g, go, newGame) {
  const $ = (id) => document.getElementById(id), el = $('titleBtns'), saves = g.save.list(), open = saves.find((s) => s.mode === 'open'), story = saves.find((s) => s.mode === 'story');
  const fin = (n) => saves.some((s) => (s.story?.fin ? s.story.fin[n] : (s.story?.done || 0) >= n)), busy = story?.story && story.story.step !== 'end' ? story.story.ch : 0;
  const ride = saves[0]?.ride, line = (s) => esc(s.text);
  el.innerHTML = `
    <section class="tcard open" data-mood="0"><header>${PEAKS}<div><h2>Open World</h2><p>Hunt, fish, drive and buy stuff. No story.</p></div></header>
      ${open ? `<button class="primary" data-cont>Continue<small>${line(open)}</small></button>` : ''}
      <button ${open ? '' : 'class="primary"'} data-new>New game<small>Start with $14,500</small></button>
      <div class="tpair"><button data-sandbox>Sandbox<small>Unlimited money</small></button><button data-load>Load game<small>Pick a save</small></button></div></section>
    <section class="tcard story" data-mood="1"><header>${EYES}<div><h2>Story</h2><p>Something is out there. Find out what.</p></div></header>
      ${story ? `<button class="primary" data-story>Continue story<small>${line(story)}</small></button>` : ''}
      ${CHAPTERS.map((c, i) => { const n = i + 1; if (!c) return CHAPTERS[i - 1] ? `<div class="tch soon"><i>…</i><span>Chapters ${n} to ${CHAPTERS.findIndex((q, k) => k > i && q)}<small>Coming soon</small></span></div>` : ''; const [name, about] = c; return `<button class="tch${story ? '' : ' primary'}" data-ch="${n}"><i>${fin(n) ? '✓' : n}</i><span>${name}<small>${fin(n) ? 'Finished. Play it again' : busy === n ? 'Start it over' : about}</small></span></button>`; }).join('')}</section>
    <div class="tfoot"><button data-ctl>Controls</button></div>`;
  g.home.enter(ride); $('titleRide').innerHTML = ride ? `<small>Your ride</small>${esc(VEHICLES[ride.kind].name)}` : '';
  // pointing at a side changes the world behind it
  const mood = (n) => { g.home.mood(n); $('title').classList.toggle('dark', !!n); }; mood(0);
  for (const c of el.querySelectorAll('[data-mood]')) for (const ev of ['pointerenter', 'focusin']) c.addEventListener(ev, () => mood(+c.dataset.mood));
  $('titleRadio').innerHTML = '';
  const on = (q, fn) => { const b = el.querySelector(q); if (b) b.onclick = fn; };
  on('[data-new]', () => go(() => newGame(false))); on('[data-sandbox]', () => go(() => newGame(false, true))); on('[data-ctl]', () => g.ui.openControls(false));
  on('[data-cont]', () => go(() => g.save.load(open.slot))); on('[data-story]', () => go(() => g.save.load(story.slot)));
  on('[data-load]', () => {
    g.audio.init(); g.ui.panel(`<div class="pbox" style="width:min(480px,94vw)"><div class="phead"><h2>Load game</h2></div><div class="pbody"><div class="list">${['auto', 'story', 0, 1, 2].map((s) => `<div class="row"><div><b>${s === 'auto' ? 'Open world autosave' : s === 'story' ? '📖 Story autosave' : 'Slot ' + (s + 1)}</b><small>${esc(g.save.describe(s))}</small></div><button data-s="${s}" ${g.save.exists(s) ? '' : 'disabled'}>Load</button></div>`).join('')}</div></div><div class="pfoot"><button data-close>Back</button></div></div>`, (p) => p.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => { const s = isNaN(+b.dataset.s) ? b.dataset.s : +b.dataset.s; g.ui.close(); go(() => g.save.load(s)); }));
  });
  // your things: from the story you already have, from the open world, or a fresh start
  CHAPTERS.forEach((c, i) => { if (!c) return; const [name] = c, n = i + 1, from = n > 1 ? story || open : open, what = from === story && n > 1 ? 'Carry on with my story' : 'Bring my own stuff'; on(`[data-ch="${n}"]`, () => {
    g.audio.init(); g.ui.panel(`<div class="pbox" style="width:min(560px,94vw)"><div class="phead"><h2>Chapter ${n}: ${name}</h2></div><div class="pbody"><p>How do you want to start?</p><div class="tbtns pick">
      ${from ? `<button class="primary" data-mine>${what}<small>Your trucks, guns and money come with you (${esc(from.text)})</small></button>` : ''}<button ${from ? '' : 'class="primary"'} data-kit>Start fresh<small>You get a truck, a rifle, a headlamp and $14,500</small></button></div>
      <p class="muted">${n > 1 && CHAPTERS[n - 2] && !fin(n - 1) ? `You have not finished chapter ${n - 1} yet, but you can play this one anyway. ` : ''}${story ? `This starts chapter ${n} from the beginning. ` : ''}Your open world game stays safe. The story has its own save.</p></div><div class="pfoot"><button data-close>Back</button></div></div>`, (p) => {
      const mine = p.querySelector('[data-mine]'); if (mine) mine.onclick = () => { g.ui.close(); go(() => g.save.load(from.slot, () => { g.stats.mode = 'story'; begin(g, n); })); };
      p.querySelector('[data-kit]').onclick = () => { g.ui.close(); go(() => { newGame(true, false, 'story'); kit(g); begin(g, n); }); };
    });
  }); });
}
// what a new player needs for the story: something to drive, something to shoot with, and a light
function kit(g) {
  const I = g.inventory; g.vehicles.list.push(new Vehicle(g, 'truck_ext', { owned: true, pos: g.storeSpot.clone(), yaw: 0, fuel: VEHICLES.truck_ext.fuelCap }));
  for (const [id, qty] of [['rifle_308', 1], ['ammo_308', 40], ['headlamp', 1], ['bearspray', 1], ['firstaid', 1]]) I.add({ id, qty });
}
function begin(g, n = 1) { // out in front of Corlanes, in the morning
  const old = g.stats.story, fin = old?.fin || Object.fromEntries(Array.from({ length: old?.done || 0 }, (_, i) => [i + 1, 1])); g.stats.story = n > 1 ? { ch: n - 1, step: 'end', found: {}, done: n - 1, want: n, fin } : null; g.story.build(); const h = g.time.hour; if (h < 7 || h > 15) g.advanceTime(h < 7 ? 8 - h : 32 - h, { sleeping: true });
  const V = g.vehicles, ride = g.player.vehicle || V.owned().find((v) => !v.isHorse && !v.isBoat && !v.isSled); if (g.player.vehicle) V.exit(true); g.regions?.setAt('A'); if (ride) ride.place(g.storeSpot.clone().setX(g.storeSpot.x + 7), 0); // your ride is waiting in the lot
  const a = g.storeSpot, b = g.storeLook; g.player.teleport(a.x, a.z, Math.atan2(a.x - b.x, a.z - b.z)); g.player.pitch = 0; g.player.updateCamera?.(0);
  g.story.card(n > 1 ? `CHAPTER ${n}` : 'STORY', n > 1 ? CHAPTERS[n - 1][0] : 'Something is out there'); g.ui.note('📖 Greg wants to talk to you. He is inside Corlanes, at the counter.', 'good'); setTimeout(() => g.save.auto(), 400);
}
