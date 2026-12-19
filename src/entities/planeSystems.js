// Systems of a 1974-style carburetted four-seat Cessna: fuel, ignition, primer, electrics, oil, carburettor ice.
// Pure logic (no graphics), one step per frame. The plane reports symptoms only; nothing in here explains itself.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const KEY = ['OFF', 'R', 'L', 'BOTH', 'START'];
export const SEL = ['OFF', 'LEFT', 'BOTH', 'RIGHT'];
export const FLAPS = [0, 10, 20, 30];
export const TANK = 72; // litres usable per side
export const BREAKERS = { bat: 'BAT', alt: 'ALT FLD', start: 'STARTER', flap: 'FLAP', pitot: 'PITOT HT', radio: 'NAV COM', light: 'LIGHTS', gauge: 'INST' };

// what it looks like after somebody tied it down for the season
export const coldAndDark = () => ({
  chocks: true, tieL: true, tieR: true, tieT: true, pitotCover: true, plugs: true, sumpL: 2, sumpR: 2, sumpN: 1, oilSeen: false,
  hasKey: false, keyIn: false, key: 0, lock: true, belt: false, sel: 0, mix: 0, thr: 0.12, carbHeat: true, park: false,
  primer: 'locked', primeFill: 0, strokes: 0, bat: false, alt: false, avionics: true, beacon: false, nav: false, strobe: false, landing: false, pitotHeat: false,
  cb: { bat: true, alt: false, start: true, flap: true, pitot: true, radio: true, light: true, gauge: true },
  flapSel: 3, flap: 30, trim: -0.6, fuelL: 46, fuelR: 41, charge: 0.8, health: 100, hobbs: 4182.3,
});

export class PlaneSystems {
  constructor(on) { this.on = on || (() => {}); this.reset(); }
  reset(state) {
    Object.assign(this, coldAndDark(), state || {}); this.cb = { ...coldAndDark().cb, ...(state?.cb || {}) };
    Object.assign(this, { running: false, rpm: 0, prime: 0, flooded: false, line: 0, catchT: 0, starterHeat: 0, starterHot: false, cranking: false, oilP: 0, oilT: null, cht: 0, ice: 0, runT: 0, starveT: 0, coughT: 0, idleT: 0, amps: 0, volts: 0, power: 0, rough: 0, needCatch: 1.6 });
  }
  // EASY FLIGHT: no walk-around, no start-up procedure, no engine troubles. Climb in and the engine is already running;
  // everything that could stop it (water in the fuel, ice, a popped breaker, a flat battery) is quietly kept fine.
  get easy() { return false; } // easy flight was switched off again: the real, hard airplane is back
  easeUp() {
    Object.assign(this, { chocks: false, tieL: false, tieR: false, tieT: false, pitotCover: false, plugs: false, sumpL: 0, sumpR: 0, sumpN: 0, oilSeen: true, hasKey: true, keyIn: true, key: 3, lock: false, belt: true, sel: 2, mix: 1, carbHeat: false, primer: 'locked', bat: true, alt: true, avionics: true, charge: 1, ice: 0, flooded: false, starterHot: false, starterHeat: 0, line: 1, health: Math.max(this.health, 70) });
    for (const k in this.cb) this.cb[k] = true; this.fuelL = Math.max(this.fuelL, 12); this.fuelR = Math.max(this.fuelR, 12);
    if (this.oilT < 75) this.oilT = 75; if (this.cht > 190) this.cht = 190;
    if (!this.running) { this.fire(); this.rpm = Math.max(this.rpm, 750); this.oilP = 60; this.oilT = 75; }
  }
  easyStart() { this.easeUp(); Object.assign(this, { park: false, thr: 0.12, trim: 0, flapSel: 1, flap: 10 }); }
  get water() { return this.sumpL + this.sumpR + this.sumpN; }
  get powered() { return this.bat && this.cb.bat && this.charge > 0.02 || this.altOnline; }
  get altOnline() { return this.alt && this.cb.alt && this.bat && this.running && this.rpm > 850; }
  get fuel() { return this.fuelL + this.fuelR; }
  primeNeed(temp) { return this.oilT > 45 ? 0 : clamp(Math.round(3 - (temp - 8) / 8), 2, 6); }
  tankOk() { return this.sel === 1 ? this.fuelL > 0.2 : this.sel === 3 ? this.fuelR > 0.2 : this.sel === 2 ? this.fuel > 0.4 : false; }

  // ---- things a hand can do
  pushPrimer() { // plunger home: whatever it drew goes into the intake
    if (this.primer !== 'out') return; this.primer = 'in'; const k = clamp(this.primeFill, 0, 1); this.primeFill = 0;
    if (k > 0.4) { this.prime += k; this.strokes++; this.on('primed', k); } else this.on('dryPrimer');
  }
  stop(why) { if (!this.running) return; this.running = false; this.runT = 0; this.prime = Math.min(this.prime, 0.5); this.on('stopped', why); }

  step(dt, env) { // env {temp, damp 0..1, speed m/s, alt m}
    if (this.oilT === null) { this.oilT = env.temp; this.cht = env.temp; }
    if (this.easy && this.aboard) this.easeUp();
    const spark = this.keyIn && this.key > 0;
    // --- fuel line from the tanks to the carburettor bowl
    const feed = this.tankOk(); this.line = clamp(this.line + (feed ? dt / 2.5 : this.running ? -dt / 20 * (0.5 + this.rpm / 2000) : 0), 0, 1);
    if (this.primer === 'out') this.primeFill = clamp(this.primeFill + (this.line > 0.5 && feed ? dt / 0.9 : 0), 0, 1);
    if (this.prime > 0) this.prime = Math.max(0, this.prime - dt * 0.007);

    // --- starter
    const wantCrank = this.keyIn && this.key === 4;
    if (this.starterHot && this.starterHeat < 0.3) this.starterHot = false;
    const canCrank = wantCrank && this.bat && this.cb.bat && this.cb.start && this.charge > 0.12 && !this.starterHot;
    if (wantCrank && !canCrank && !this._dead) { this._dead = true; this.on('noCrank', !this.bat || !this.cb.bat || !this.cb.start ? 'dead' : this.starterHot ? 'hot' : 'weak'); }
    if (!wantCrank) this._dead = false;
    if (canCrank && this.running && this.rpm > 500) { this._grindT = (this._grindT || 0) + dt; if (this._grindT > 0.25) { this._grindT = 0; this.health = Math.max(20, this.health - 1); this.on('grind'); } }
    this.cranking = canCrank && !this.running;
    if (this.cranking) {
      this.charge = Math.max(0, this.charge - dt * 0.009 * (env.temp < 0 ? 1.6 : 1)); this.starterHeat += dt / 26;
      if (this.avionics && this.cb.radio) { this.cb.radio = false; this.on('trip', 'radio'); } // radios hate a starter
      if (this.starterHeat > 1) { this.starterHot = true; this.on('hotStarter'); }
      const full = this.thr > 0.75;
      if (this.mix < 0.1) this.prime = Math.max(0, this.prime - dt * (full ? 1.1 : 0.15)); // no fuel going in: the cylinders blow clear
      else if (this.line > 0.3) this.prime += dt * 0.2 * this.mix * (this.thr > 0.5 ? 1.8 : 1); // the carburettor pours more in
    } else if (!canCrank) this.starterHeat = Math.max(0, this.starterHeat - dt / 60);
    const need = this.primeNeed(env.temp);
    if (!this.flooded && !this.running && this.prime > need + 3.2) { this.flooded = true; this.on('flooded'); }
    if (this.flooded && this.prime < need * 0.5 + 0.6) { this.flooded = false; if (this.mix < 0.1) this.on('cleared'); }

    // --- will it catch?
    if (this.cranking) {
      const fuelOk = this.line > 0.3 && this.mix > 0.6 && !this.flooded, primed = this.prime >= need - 0.6;
      const air = this.thr < 0.03 ? 0.25 : this.thr <= 0.35 ? 1 : 0.2;
      if (spark && fuelOk && primed) { this.catchT += dt * air * (0.6 + this.charge * 0.6); if (this.catchT > this.needCatch) this.fire(); }
      else if (spark) { this.coughT -= dt; if (this.coughT <= 0 && this.prime > 0.8) { this.coughT = 1.3 + Math.random() * 1.6; this.on('cough'); } }
    } else this.catchT = Math.max(0, this.catchT - dt);

    // --- running
    let target = this.cranking ? 90 + 150 * this.charge : 0; this.power = 0; this.rough = 0;
    if (this.running) {
      this.runT += dt; this.flooded = false;
      let p = 1, r = 0;
      if (this.mix < 0.1) this.leanT = (this.leanT || 0) + dt; else this.leanT = 0;
      if (this.mix < 0.1) { p *= 0.3; if (this.leanT > 1.4) this.stop('mixture'); }
      else if (this.mix < 0.45) { p *= 0.35 + this.mix * 1.4; r += 0.5; }
      if (this.line < 0.15) { p *= 0.4; r += 0.8; this.starveT += dt; if (this.starveT > 1.5) this.stop('fuel'); } else this.starveT = 0;
      if (!spark) this.stop('mags'); else if (this.key < 3) p *= this.key === 1 ? 0.94 : 0.955; // one magneto
      if (this.primer !== 'locked') { p *= 0.86; r += 0.35; } // raw fuel is being sucked past the primer
      if (this.carbHeat) p *= 0.93;
      if (this.oilT < 18 && this.thr > 0.6) { p *= 0.72; r += 0.6; } // cold engine, hot hand
      // water lies at the bottom of the tanks until the sumps are drained
      if (this.water > 0 && this.runT > 28) { r += 0.9; p *= 0.55; if (this.runT > 36) this.stop('water'); }
      // carburettor ice: damp air, throttle closed, no heat
      const icing = env.damp > 0.45 && env.temp > -8 && env.temp < 20 && this.thr < 0.45 && !this.carbHeat;
      this.ice = clamp(this.ice + (icing ? dt * 0.006 * env.damp : this.carbHeat ? -dt * 0.08 : -dt * 0.01), 0, 1); if (this.ice > 0.1) { p *= 1 - this.ice * 0.75; r += this.ice * 0.7; }
      if (this.cht > 250) { p *= 0.6; r += 0.7; this.health = Math.max(0, this.health - dt * 1.5); if (this.cht > 285) this.stop('heat'); }
      p *= 0.55 + this.health / 222;
      if (this.oilT < 22 && this.thr < 0.03) { this.idleT += dt; r += 0.3; if (this.idleT > 4) this.stop('coldIdle'); } else this.idleT = 0;
      if (this.oilP < 20 && this.rpm > 1700) { this.health = Math.max(0, this.health - dt * 2); } // revving it dry
      this.power = p; this.rough = clamp(r, 0, 1.4);
      const thr = Math.pow(this.thr, 0.8); target = (560 + thr * 1800 * p) * (p < 0.5 ? 0.6 + p * 0.8 : 1) + env.speed * 5.2 * (0.4 + thr * 0.6) - r * 60; target = Math.min(target, 2780);
      if (p < 0.22) this.stop('weak');
      const burn = (6 + 30 * this.thr * p) / 3600 * 6 * dt; // litres, at six times real speed so fuel planning matters
      if (this.sel === 1) this.fuelL -= burn; else if (this.sel === 3) this.fuelR -= burn; else if (this.sel === 2) { const l = this.fuelL > 0, rr = this.fuelR > 0; if (l) this.fuelL -= rr ? burn / 2 : burn; if (rr) this.fuelR -= l ? burn / 2 : burn; }
      this.fuelL = Math.max(0, this.fuelL); this.fuelR = Math.max(0, this.fuelR); this.hobbs += dt / 3600;
    } else if (env.speed > 33 && this.rpm > 200) { target = env.speed * 14; if (spark && this.line > 0.3 && this.mix > 0.5 && this.water === 0) { this.windT = (this.windT || 0) + dt; if (this.windT > 1.2) { this.windT = 0; this.fire(); } } else this.windT = 0; } // windmilling restart
    this.rpm += (target - this.rpm) * (1 - Math.exp(-dt * (target > this.rpm ? 2.4 : 1.9))); if (this.rpm < 4) this.rpm = 0;

    // --- oil and temperatures
    const oT = this.running ? 78 + this.thr * 12 : env.temp; this.oilT += (oT - this.oilT) * dt / (this.running ? 105 : 900);
    const oP = this.running ? clamp(24 + this.rpm / 38, 25, 88) : this.cranking ? 6 : 0; this.oilP += (oP - this.oilP) * (1 - Math.exp(-dt / (this.running ? (this.oilT < 0 ? 5 : 2.6) : 1.5)));
    const cT = this.running ? (this.plugs ? 330 : 150 + this.thr * 45) : env.temp; this.cht += (cT - this.cht) * dt / (this.running ? 70 : 400);

    // --- electrics
    let a = 0; if (this.bat && this.cb.bat) { a = 1.5; if (this.avionics && this.cb.radio) a += 5; if (this.cb.light) { if (this.beacon) a += 4; if (this.nav) a += 4; if (this.strobe) a += 3; if (this.landing) a += 9; } if (this.pitotHeat && this.cb.pitot) a += 8; }
    if (this.altOnline) { this.amps = clamp((1 - this.charge) * 40, 1, 30); this.charge = Math.min(1, this.charge + dt * 0.0035); this.volts = 14.1; }
    else { this.amps = -a; this.charge = Math.max(0, this.charge - a * dt / 10500); this.volts = this.bat && this.cb.bat ? 10.6 + this.charge * 2 - (this.cranking ? 2.6 : 0) : 0; }
    if (this.flap !== FLAPS[this.flapSel] && this.powered && this.cb.flap) { const t = FLAPS[this.flapSel]; this.flap += clamp(t - this.flap, -dt * 5, dt * 5); }
  }
  fire() { this.running = true; this.catchT = 0; this.runT = 0; this.prime = 0; this.leanT = 0; this.needCatch = 1 + Math.random() * 1.4; this.rpm = Math.max(this.rpm, 420); this.on('started'); }

  // rpm drop you see on one magneto / with carb heat, for anyone comparing numbers
  static get SAVE() { return ['chocks', 'tieL', 'tieR', 'tieT', 'pitotCover', 'plugs', 'sumpL', 'sumpR', 'sumpN', 'oilSeen', 'hasKey', 'keyIn', 'key', 'lock', 'belt', 'sel', 'mix', 'thr', 'carbHeat', 'park', 'primer', 'bat', 'alt', 'avionics', 'beacon', 'nav', 'strobe', 'landing', 'pitotHeat', 'cb', 'flapSel', 'flap', 'trim', 'fuelL', 'fuelR', 'charge', 'health', 'hobbs']; }
  serialize() { const o = {}; for (const k of PlaneSystems.SAVE) o[k] = k === 'cb' ? { ...this.cb } : this[k]; if (o.key === 4) o.key = 3; return o; }
}
