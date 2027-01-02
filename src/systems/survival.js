// Survival: health and rest; eating (heals you a bit), sleeping, cooking, motel, death. There is no hunger, thirst or cold: Boss had them taken out.
import * as THREE from 'three';
import { ITEMS, itemDef, itemName } from '../data/items.js';
import { clamp, fmtMoney, esc } from '../core/utils.js';

export class Survival {
  constructor(game) {
    this.game = game; this.fatigue = 10; this.scentBuff = 0; this.scentT = 0;
    this.uses = {}; this.motelUntil = -1; this.dead = false; this.lastHurt = 0;
  }
  staminaCap() { return clamp(1 - Math.max(0, this.fatigue - 60) / 80, 0.3, 1); }
  // what a bite or a drink does for you: a bit of health, and coffee wakes you up
  heals(food = 0, drink = 0) { return Math.round(food * 0.4 + drink * 0.15); }
  eat(food, drink, rest = 0) { const p = this.game.player; p.health = Math.min(100, p.health + this.heals(food, drink)); this.fatigue = clamp(this.fatigue - rest, 0, 100); }
  update(dt, gameHours) {
    const g = this.game, p = g.player, inv = g.inventory;
    if (this.dead) return;
    const exert = p.vehicle ? 0.3 : clamp(p.speed / 3.6, 0, 2.5);
    this.fatigue = clamp(this.fatigue + gameHours * (3.6 + exert * 1.0), 0, 100);
    // wetness
    const raining = g.weather.precip > 0.2 && !p.interior && !(p.vehicle && p.vehicle.def.cab) && g.weather.type !== 'snow';
    if (raining && !inv.waterproof()) p.wet = Math.min(1, p.wet + gameHours * 0.6 * g.weather.precip);
    else p.wet = Math.max(0, p.wet - gameHours * 0.6);
    // scent buffs
    if (this.scentT > 0) { this.scentT -= gameHours; if (this.scentT <= 0) { this.scentBuff = 0; g.ui.note('Your scent cover has worn off.', 'info'); } }
    // worn right out
    if (this.fatigue >= 100) this.damage(0.5 * gameHours, 'needs', true); else p.health = Math.min(100, p.health + gameHours * 4);
    // warnings
    this._warnT = (this._warnT || 0) - dt;
    if (this._warnT <= 0) {
      const w = this.fatigue > 88 ? 'You\'re exhausted. Get some sleep.' : null;
      if (w) { g.ui.note(w, 'bad'); this._warnT = 45; }
    }
  }
  damage(amt, why, quiet) {
    const g = this.game, p = g.player; if (this.dead || g.derby?.safe() || g.rodeo?.on || g.story?.C?.safe) return; // nobody gets hurt at the derby or on a bull
    if (!quiet && p.vehicle?.def.style === 'transformer') { g.audio?.crash(0.5, p.vehicle.pos); return; } // nothing gets through the Transformer, truck or robot (being worn out still counts)
    p.health -= amt;
    if (!quiet) { g.audio?.hurt(); const h = document.getElementById('hurt'); h.style.opacity = Math.min(0.8, amt / 40 + 0.3); setTimeout(() => (h.style.opacity = 0), 250); }
    if (p.health <= 0) this.die(why);
  }
  die(why) {
    const g = this.game, p = g.player; this.dead = true; p.health = 0;
    const msg = { cold: 'You succumbed to hypothermia.', bear: 'You were mauled by a bear.', wolf: 'The wolf pack got you.', moose: 'A moose stomped you.', fall: 'You took a bad fall.', drown: 'You drowned.', crash: 'You crashed.', bigfoot: 'Something huge and hairy knocked you out cold.', yeti: 'Something huge and white threw you into a drift and you froze.', wendigo: 'Something thin and tall carried you off into the snow.', seamonster: 'Something huge and scaled dragged you under the black water.', elilbon: 'A straw hat, a sack of bones, and a whistle that got fainter the closer it came.', rougarou: 'Something with a wolf\'s head dragged you into the black water of the bog.', needs: 'You collapsed from exhaustion.' }[why] || 'You blacked out.';
    g.ui.fade(1);
    setTimeout(() => {
      if (p.vehicle) g.vehicles.exit(true);
      const cost = Math.min(g.economy.money, 750); g.economy.money -= cost;
      const home = g.homePos || new THREE.Vector3(40, 0, 230);
      p.teleport(home.x, home.z, p.yaw); p.health = 60; this.fatigue = 30; p.wet = 0;
      g.advanceTime(10);
      this.dead = false; g.ui.fade(0);
      g.ui.panel(`<div class="pbox" style="width:min(520px,94vw)"><div class="phead"><h2>Rescued</h2></div><div class="pbody"><p>${esc(msg)}</p><p class="muted">A passing logging crew found you and drove you home. Search & rescue and the clinic cost you ${fmtMoney(cost)}. Ten hours have passed.</p></div><div class="pfoot"><button class="primary" data-close>Continue</button></div></div>`);
    }, 1400);
  }
  use(s) {
    const g = this.game, inv = g.inventory, d = itemDef(s), id = s.id;
    if (id === 'scent_spray' || id === 'cover_scent') {
      this.scentBuff = id === 'scent_spray' ? 0.5 : 0.35; this.scentT = id === 'scent_spray' ? 6 : 4; g.audio?.spray(); g.ui.note(id === 'scent_spray' ? 'Sprayed down. Scent cut in half for 6 hours.' : 'Earth scent applied for 4 hours.', 'good');
      this.useUp(id, d.uses); return;
    }
    if (id === 'firstaid') { g.player.health = Math.min(100, g.player.health + 50); g.ui.note('Patched yourself up.', 'good'); inv.remove(id); g.audio?.zip(); return; }
    if (id === 'bottle') { g.audio?.drink(); g.ui.note('You take a sip of water.', 'info'); return; }
    if (id === 'meal' || d.cat === 'food') {
      const food = id === 'meal' ? s.data.food : d.food || 0; const drink = d.drink || 0;
      this.eat(food, drink, d.awake || 0); if (id === 'meal') inv.removeStack(s, 1); else inv.remove(id, 1);
      food ? g.audio?.eat() : g.audio?.drink();
      g.ui.note(`${food ? 'Ate' : 'Drank'} ${itemName(s)}.`, 'good'); return;
    }
    g.ui.note('You can\'t use that here.', 'bad');
  }
  useUp(id, uses = 1) { this.uses[id] = (this.uses[id] || 0) + 1; if (this.uses[id] >= uses) { this.uses[id] = 0; this.game.inventory.remove(id, 1); this.game.ui.note(`${ITEMS[id].name} used up.`, 'info'); } }
  // ---- sleeping
  openSleep(kind) {
    const g = this.game;
    if (kind === 'tent' && !g.inventory.has('bag_sleep')) { g.ui.note('You need a sleeping bag to sleep in the tent.', 'bad'); return; }
    if (kind === 'motel' && g.time.total > this.motelUntil) { this.rentMotel(); return; }
    const h = g.time.hour; const toDawn = ((g.time.sunrise - 0.75 - h + 24) % 24) || 24;
    const opts = [[1, '1 hour nap'], [3, '3 hours'], [6, '6 hours'], [Math.round(toDawn * 10) / 10, `Until before dawn (${g.time.fmtHour((g.time.sunrise - 0.75 + 24) % 24)})`]];
    const where = { cabin: 'your cabin', remote: 'the remote cabin bunk', tent: 'your tent', motel: 'the Spruce Motel', yacht: 'the master cabin of the Seahaven' }[kind] || 'here';
    g.ui.panel(`<div class="pbox" style="width:min(460px,94vw)"><div class="phead"><h2>Sleep</h2><span class="muted">${g.time.clock()} · ${esc(where)}</span></div><div class="pbody"><div class="list">${opts.map(([hrs, l]) => `<button data-h="${hrs}">${esc(l)}</button>`).join('')}</div><p class="muted" style="margin-top:10px">Fatigue ${Math.round(this.fatigue)}%. ${kind === 'cabin' || kind === 'motel' || kind === 'yacht' ? 'The game saves when you sleep here.' : 'A tent is not as restful as a real bed.'}</p></div><div class="pfoot"><button data-close>Cancel</button></div></div>`, (el) => {
      el.querySelectorAll('[data-h]').forEach((b) => b.onclick = () => { g.ui.close(); this.sleep(parseFloat(b.dataset.h), kind); });
    });
  }
  sleep(hours, kind) {
    const g = this.game; g.ui.fade(1); g.player.stance = 'stand';
    setTimeout(() => {
      const rough = kind === 'tent'; const quality = rough ? 0.75 : 1;
      g.advanceTime(hours, { sleeping: true });
      this.fatigue = clamp(this.fatigue - hours * 12.5 * quality, 0, 100);
      g.player.health = Math.min(100, g.player.health + hours * 6);
      g.player.wet = 0;
      if (kind === 'cabin' || kind === 'motel' || kind === 'yacht') { g.save.auto(); }
      g.ui.fade(0); g.ui.note(`You slept ${hours} hours. ${g.time.clock()}, ${g.time.dateStr()}. ${g.weather.label()}.`, 'info');
    }, 900);
  }
  rentMotel() {
    const g = this.game;
    if (g.time.total <= this.motelUntil) { g.ui.note('Your room\'s ready. Head to room 4 and press E on the bed.', 'info'); return; }
    g.ui.dialogue('Linda', 'Spruce Motel', 'Evening hon. Room\'s eighty-nine a night, checkout at eleven. Hot coffee in the morning and the TV mostly works.', [
      { label: 'I\'ll take a room ($89).', fn: () => { if (!g.economy.spend(89, 'Spruce Motel')) return; this.motelUntil = g.time.total + 24 * 60; g.audio?.cash(); g.ui.note('Room 4 is yours for the night. The bed is through the door on the right.', 'good'); } },
      { label: 'No thanks.', fn: () => {} },
    ]);
  }
  // ---- cooking (raw meat packages / quarters → meals)
  openCook(kind) {
    const g = this.game, inv = g.inventory;
    const raw = inv.items.map((s, i) => [s, i]).filter(([s]) => s.id === 'meat' || s.id === 'bird' || s.id === 'chili' || s.id === 'fish');
    const rows = raw.map(([s, i]) => `<div class="row"><div><b>${esc(itemName(s))}</b><small>${s.data?.kg ? s.data.kg.toFixed(2) + ' kg' : ''}${s.data?.fresh !== undefined ? ' · ' + Math.round(s.data.fresh) + '% fresh' : ''}</small></div><button data-i="${i}">Cook</button></div>`).join('') || '<p class="muted">Nothing to cook. Butchered meat cuts, birds and canned chili can be cooked.</p>';
    g.ui.panel(`<div class="pbox" style="width:min(560px,94vw)"><div class="phead"><h2>${kind === 'stove' ? 'Wood stove' : kind === 'campfire' ? 'Campfire' : 'Camp stove'}</h2><span class="muted">Cook a hot meal</span></div><div class="pbody"><div class="list">${rows}</div></div><div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => {
        const s = inv.items[+b.dataset.i]; let food = 45, name = 'Hot meal';
        if (s.id === 'chili') { inv.remove('chili', 1); food = 45; name = 'Hot chili'; }
        else {
          const kg = s.data?.kg || 0.5; const portion = Math.min(kg, 0.45); const cut = s.data?.cut || 'meat'; const sp = s.data?.species || '';
          food = Math.round(30 + portion * 80 * ((s.data?.fresh ?? 100) / 100)); name = `${titleCase(sp)} ${cut}`.trim().replace(/^\s+/, '');
          if ((s.data?.fresh ?? 100) < 15) g.ui.note('That meat had turned. It won\'t do you much good.', 'bad');
          if (kg - portion < 0.05) inv.removeStack(s); else { s.data.kg = Math.round((kg - portion) * 100) / 100; }
          name = `Cooked ${name}`;
        }
        inv.add({ id: 'meal', qty: 1, data: { name, food, kg: 0.45, fresh: 100 } });
        g.audio?.fireCrackle?.(); g.ui.note(`Cooked: ${name}. Eat it from your inventory.`, 'good'); g.advanceTime(0.4); this.openCook(kind);
      });
    });
  }
  serialize() { return { fatigue: this.fatigue, scentBuff: this.scentBuff, scentT: this.scentT, uses: this.uses, motelUntil: this.motelUntil }; }
  load(d) { const { hunger, thirst, body, bottleFill, sick, ...keep } = d || {}; Object.assign(this, keep); this.dead = false; } // old saves still carry the needs that are gone
}
const titleCase = (s) => s ? s[0].toUpperCase() + s.slice(1) : '';
