// Survival: hunger, thirst, fatigue, body temperature, health; eating/drinking, sleeping, cooking, motel, death.
import * as THREE from 'three';
import { ITEMS, itemDef, itemName } from '../data/items.js';
import { clamp, lerp, fmtMoney, esc } from '../core/utils.js';

export class Survival {
  constructor(game) {
    this.game = game; this.hunger = 85; this.thirst = 85; this.fatigue = 10; this.body = 37.0; this.scentBuff = 0; this.scentT = 0;
    this.bottleFill = 0; this.uses = {}; this.sick = 0; this.motelUntil = -1; this.dead = false; this.lastHurt = 0;
    this.nearWater = false;
    this.waterProx = game.interact.addProximity({ pos: game.player.pos, range: 99, prompt: () => this.waterPrompt(), action: () => this.drinkFromWater() });
  }
  warmthPct() { return clamp((this.body - 33) / 4 * 100, 0, 100); }
  tempLabel() { const b = this.body; return b < 34.5 ? 'Hypothermic' : b < 35.8 ? 'Very cold' : b < 36.5 ? 'Chilly' : b > 38 ? 'Overheating' : 'Comfortable'; }
  staminaCap() { return clamp(1 - Math.max(0, this.fatigue - 60) / 80 - (this.hunger < 15 ? 0.25 : 0) - (this.thirst < 15 ? 0.3 : 0), 0.3, 1); }
  // environment temperature felt by the player right now
  feltTemp() {
    const g = this.game, p = g.player, W = g.weather;
    let t = W.tempAt(p.pos.y);
    const it = p.interior;
    if (it && it.warm) t = Math.max(t, 19); else if (it && it.shelter) t = Math.max(t + 6, t * 0.5 + 6); else if (it) t += 3;
    if (p.vehicle && p.vehicle.def.cab) t = Math.max(t, 18);
    if (!it && !(p.vehicle && p.vehicle.def.cab)) t -= W.windSpeed * 0.18 * (p.stance === 'prone' ? 0.5 : 1);
    const f = g.camp?.nearestFire(p.pos); if (f && f.dist < 5) t += 26 * (1 - f.dist / 5);
    if (g.stoveFire && p.interior?.store === 'corlanes') t = Math.max(t, 21);
    t -= p.wet * 10;
    return t;
  }
  update(dt, gameHours) {
    const g = this.game, p = g.player, inv = g.inventory;
    if (this.dead) return;
    const exert = p.vehicle ? 0.3 : clamp(p.speed / 3.6, 0, 2.5);
    this.hunger = clamp(this.hunger - gameHours * (2.1 + exert * 1.2), 0, 100);
    this.thirst = clamp(this.thirst - gameHours * (3.4 + exert * 2 + (this.body > 37.6 ? 2 : 0)), 0, 100);
    this.fatigue = clamp(this.fatigue + gameHours * (3.6 + exert * 1.0), 0, 100);
    // temperature
    const felt = this.feltTemp(); const insul = 6 + inv.warmth() * 2.6 + (inv.waterproof() && g.weather.precip > 0 ? 2 : 0);
    const balance = felt + insul - 14; // >0 warming, <0 cooling
    const target = clamp(37 + balance * 0.06, 33, 38.8);
    this.body = lerp(this.body, target, 1 - Math.exp(-gameHours * (balance < 0 ? 0.55 : 1.4)));
    // wetness
    const raining = g.weather.precip > 0.2 && !p.interior && !(p.vehicle && p.vehicle.def.cab) && g.weather.type !== 'snow';
    if (raining && !inv.waterproof()) p.wet = Math.min(1, p.wet + gameHours * 0.6 * g.weather.precip);
    else p.wet = Math.max(0, p.wet - gameHours * (felt > 15 ? 0.8 : 0.25));
    // scent buffs
    if (this.scentT > 0) { this.scentT -= gameHours; if (this.scentT <= 0) { this.scentBuff = 0; g.ui.note('Your scent cover has worn off.', 'info'); } }
    if (this.sick > 0) { this.sick -= gameHours; this.thirst = Math.max(0, this.thirst - gameHours * 3); }
    // damage from deprivation
    let dmg = 0; if (this.hunger <= 0) dmg += 1.5; if (this.thirst <= 0) dmg += 3; if (this.body < 34.5) dmg += (34.5 - this.body) * 6; if (this.fatigue >= 100) dmg += 0.5;
    if (dmg > 0) this.damage(dmg * gameHours, this.body < 34.5 ? 'cold' : 'needs', true);
    else if (this.hunger > 40 && this.thirst > 40 && this.body > 36) p.health = Math.min(100, p.health + gameHours * 4);
    // warnings
    this._warnT = (this._warnT || 0) - dt;
    if (this._warnT <= 0) {
      const w = this.body < 35.5 ? 'You\'re getting dangerously cold. Find shelter, a fire, or warmer clothes.' : this.thirst < 12 ? 'You\'re very thirsty.' : this.hunger < 12 ? 'You\'re starving.' : this.fatigue > 88 ? 'You\'re exhausted. Get some sleep.' : null;
      if (w) { g.ui.note(w, 'bad'); this._warnT = 45; }
    }
    // fatigue vision blur and shiver
    if (this.body < 35.2 && !p.vehicle) { p.sway.x += Math.sin(performance.now() * 0.05) * 0.0008; }
    this.nearWater = this.checkWater();
  }
  damage(amt, why, quiet) {
    const g = this.game, p = g.player; if (this.dead || g.derby?.safe() || g.rodeo?.on || g.story?.C?.safe) return; // nobody gets hurt at the derby or on a bull
    if (!quiet && p.vehicle?.def.style === 'transformer') { g.audio?.crash(0.5, p.vehicle.pos); return; } // nothing gets through the Transformer, truck or robot (hunger and cold still count)
    p.health -= amt;
    if (!quiet) { g.audio?.hurt(); const h = document.getElementById('hurt'); h.style.opacity = Math.min(0.8, amt / 40 + 0.3); setTimeout(() => (h.style.opacity = 0), 250); }
    if (p.health <= 0) this.die(why);
  }
  die(why) {
    const g = this.game, p = g.player; this.dead = true; p.health = 0;
    const msg = { cold: 'You succumbed to hypothermia.', bear: 'You were mauled by a bear.', wolf: 'The wolf pack got you.', moose: 'A moose stomped you.', fall: 'You took a bad fall.', drown: 'You drowned.', crash: 'You crashed.', bigfoot: 'Something huge and hairy knocked you out cold.', yeti: 'Something huge and white threw you into a drift and you froze.', wendigo: 'Something thin and tall carried you off into the snow.', seamonster: 'Something huge and scaled dragged you under the black water.', elilbon: 'A straw hat, a sack of bones, and a whistle that got fainter the closer it came.', rougarou: 'Something with a wolf\'s head dragged you into the black water of the bog.', needs: 'You collapsed from exhaustion and thirst.' }[why] || 'You blacked out.';
    g.ui.fade(1);
    setTimeout(() => {
      if (p.vehicle) g.vehicles.exit(true);
      const cost = Math.min(g.economy.money, 750); g.economy.money -= cost;
      const home = g.homePos || new THREE.Vector3(40, 0, 230);
      p.teleport(home.x, home.z, p.yaw); p.health = 60; this.body = 37; this.hunger = Math.max(this.hunger, 50); this.thirst = Math.max(this.thirst, 50); this.fatigue = 30; p.wet = 0;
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
    if (id === 'bottle') {
      if (this.bottleFill <= 0) { g.ui.note('Your bottle is empty. Refill at a creek or lake (E at the water).', 'bad'); return; }
      this.bottleFill--; this.thirst = clamp(this.thirst + d.drink, 0, 100); g.audio?.drink();
      if (this.bottleDirty && !inv.has('filter') && Math.random() < 0.35) { this.sick = 8; g.ui.note('That creek water didn\'t sit right. You feel sick (no filter).', 'bad'); }
      g.ui.note(`Drank from your bottle (${this.bottleFill} L left).`, 'info'); return;
    }
    if (id === 'meal' || d.cat === 'food') {
      const food = id === 'meal' ? s.data.food : d.food || 0; const drink = d.drink || 0;
      if (food && this.hunger > 97) { g.ui.note('You\'re full.', 'info'); return; }
      this.hunger = clamp(this.hunger + food, 0, 100); this.thirst = clamp(this.thirst + drink, 0, 100); if (d.awake) this.fatigue = clamp(this.fatigue - d.awake, 0, 100);
      if (id === 'meal') { this.body = Math.min(37.3, this.body + 0.4); inv.removeStack(s, 1); } else inv.remove(id, 1);
      food ? g.audio?.eat() : g.audio?.drink();
      g.ui.note(`${food ? 'Ate' : 'Drank'} ${itemName(s)}.`, 'good'); return;
    }
    g.ui.note('You can\'t use that here.', 'bad');
  }
  useUp(id, uses = 1) { this.uses[id] = (this.uses[id] || 0) + 1; if (this.uses[id] >= uses) { this.uses[id] = 0; this.game.inventory.remove(id, 1); this.game.ui.note(`${ITEMS[id].name} used up.`, 'info'); } }
  // ---- water
  checkWater() {
    const g = this.game, p = g.player; if (p.vehicle || p.stand) return false; const f = p.forward();
    for (const d of [0, 1, 1.8]) { if (g.terrain.waterDepth(p.pos.x - Math.sin(p.yaw) * d, p.pos.z - Math.cos(p.yaw) * d) > 0.05 && p.pitch < 0.2) return true; }
    return false;
  }
  waterPrompt() { if (!this.nearWater || this.game.player.interior?.set || this.game.player.vehicle) return null; const b = this.game.inventory.count('bottle'); return b ? `Drink · refill bottles [E]` : 'Drink from the water [E]'; }
  drinkFromWater() {
    const g = this.game; this.thirst = clamp(this.thirst + 30, 0, 100); g.audio?.splash(g.player.pos, 0.3); g.audio?.drink();
    const filt = g.inventory.has('filter'); const n = g.inventory.count('bottle');
    if (n) { this.bottleFill = n; this.bottleDirty = !filt; }
    if (!filt && Math.random() < 0.2) { this.sick = 10; g.ui.note('You drank untreated water. Your stomach is turning. A water filter would help.', 'bad'); }
    else g.ui.note(n ? `Drank and refilled ${n} bottle${n > 1 ? 's' : ''}${filt ? ' (filtered)' : ''}.` : 'You drink the cold water.', 'good');
  }
  // ---- sleeping
  openSleep(kind) {
    const g = this.game;
    if (kind === 'tent' && !g.inventory.has('bag_sleep')) { g.ui.note('You need a sleeping bag to sleep in the tent.', 'bad'); return; }
    if (kind === 'motel' && g.time.total > this.motelUntil) { this.rentMotel(); return; }
    const h = g.time.hour; const toDawn = ((g.time.sunrise - 0.75 - h + 24) % 24) || 24;
    const opts = [[1, '1 hour nap'], [3, '3 hours'], [6, '6 hours'], [Math.round(toDawn * 10) / 10, `Until before dawn (${g.time.fmtHour((g.time.sunrise - 0.75 + 24) % 24)})`]];
    const where = { cabin: 'your cabin', remote: 'the remote cabin bunk', tent: 'your tent', motel: 'the Spruce Motel', yacht: 'the master cabin of the Seahaven' }[kind] || 'here';
    g.ui.panel(`<div class="pbox" style="width:min(460px,94vw)"><div class="phead"><h2>Sleep</h2><span class="muted">${g.time.clock()} · ${esc(where)}</span></div><div class="pbody"><div class="list">${opts.map(([hrs, l]) => `<button data-h="${hrs}">${esc(l)}</button>`).join('')}</div><p class="muted" style="margin-top:10px">Fatigue ${Math.round(this.fatigue)}%. ${kind === 'cabin' || kind === 'motel' || kind === 'yacht' ? 'The game saves when you sleep here.' : 'Sleeping rough in the cold is risky without warm gear.'}</p></div><div class="pfoot"><button data-close>Cancel</button></div></div>`, (el) => {
      el.querySelectorAll('[data-h]').forEach((b) => b.onclick = () => { g.ui.close(); this.sleep(parseFloat(b.dataset.h), kind); });
    });
  }
  sleep(hours, kind) {
    const g = this.game; g.ui.fade(1); g.player.stance = 'stand';
    setTimeout(() => {
      const rough = kind === 'tent'; const quality = rough ? 0.75 : 1;
      g.advanceTime(hours, { sleeping: true });
      this.fatigue = clamp(this.fatigue - hours * 12.5 * quality, 0, 100);
      this.hunger = clamp(this.hunger - hours * 1.1, 0, 100); this.thirst = clamp(this.thirst - hours * 1.6, 0, 100);
      g.player.health = Math.min(100, g.player.health + hours * 6); this.body = rough && g.weather.temp < -5 && g.inventory.warmth() < 6 ? 35.6 : 37;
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
          if ((s.data?.fresh ?? 100) < 15) { this.sick = 10; g.ui.note('That meat had turned. You feel ill.', 'bad'); }
          if (kg - portion < 0.05) inv.removeStack(s); else { s.data.kg = Math.round((kg - portion) * 100) / 100; }
          name = `Cooked ${name}`;
        }
        inv.add({ id: 'meal', qty: 1, data: { name, food, kg: 0.45, fresh: 100 } });
        g.audio?.fireCrackle?.(); g.ui.note(`Cooked: ${name}. Eat it from your inventory.`, 'good'); g.advanceTime(0.4); this.openCook(kind);
      });
    });
  }
  serialize() { return { hunger: this.hunger, thirst: this.thirst, fatigue: this.fatigue, body: this.body, scentBuff: this.scentBuff, scentT: this.scentT, bottleFill: this.bottleFill, uses: this.uses, motelUntil: this.motelUntil }; }
  load(d) { Object.assign(this, d || {}); this.dead = false; }
}
const titleCase = (s) => s ? s[0].toUpperCase() + s.slice(1) : '';
