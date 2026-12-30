// Save / load: three manual slots + autosave, stored in localStorage (with an in-memory fallback).
import { fmtMoney } from '../core/utils.js';

const KEY = 'corlanes-hunts-save-';
const mem = {};
const store = {
  get(k) { try { const v = localStorage.getItem(k); if (v !== null) return v; } catch (e) {} return mem[k] ?? null; },
  set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
};

export class SaveSystem {
  constructor(game) { this.game = game; }
  key(slot) { return KEY + slot; }
  exists(slot) { return !!store.get(this.key(slot)); }
  describe(slot) { const raw = store.get(this.key(slot)); if (!raw) return 'Empty'; try { const d = JSON.parse(raw); return d.meta?.text || 'Saved game'; } catch (e) { return 'Corrupt save'; } }
  latest() { let best = null, bt = -1; for (const s of ['auto', 0, 1, 2]) { const raw = store.get(this.key(s)); if (!raw) continue; try { const d = JSON.parse(raw); if ((d.meta?.real || 0) > bt) { bt = d.meta.real; best = s; } } catch (e) {} } return best; }
  snapshot() {
    const g = this.game; const p = g.player;
    if (p.vehicle) { /* save the vehicle where it is */ }
    return {
      v: 1, meta: { text: `${g.time.dateStr()} ${g.time.clock()} · ${g.economy.label()} · ${g.playerArea()}`, real: Date.now() },
      time: g.time.serialize(), weather: g.weather.serialize(), player: p.serialize(), inVehicle: p.vehicle?.uid || null,
      guns: g.gunsmith?.serialize(), inventory: g.inventory.serialize(), storage: g.storage.serialize(), economy: g.economy.serialize(), licenses: g.licenses.serialize(),
      survival: g.survival.serialize(), property: g.property.serialize(), vehicles: g.vehicles.serialize(), camp: g.camp.serialize(), jobs: g.jobs.serialize(),
      animals: g.animals.serialize(), talk: { greg: g.talk.metGreg, dale: g.talk.metDale }, stats: g.stats, dogs: g.dogs.serialize(), cows: g.farm?.serialize(), ranch: g.ranch?.serialize(), plane: g.plane?.serialize(),
    };
  }
  save(slot) {
    const g = this.game; let data;
    try { data = JSON.stringify(this.snapshot()); } catch (e) { console.error(e); g.ui.note('Save failed.', 'bad'); return false; }
    let ok = store.set(this.key(slot), data);
    if (!ok) { // storage full: drop trail-cam photos and try again
      const d = JSON.parse(data); d.camp.photos = []; ok = store.set(this.key(slot), JSON.stringify(d));
    }
    g.ui.note(slot === 'auto' ? 'Autosaved.' : `Saved to slot ${slot + 1}.`, ok ? 'info' : 'bad');
    return true;
  }
  load(slot) {
    const g = this.game; const raw = store.get(this.key(slot)); if (!raw) { g.ui.note('No save in that slot.', 'bad'); return false; }
    let d; try { d = JSON.parse(raw); } catch (e) { g.ui.note('That save is corrupt.', 'bad'); return false; }
    g.ui.fade(1);
    setTimeout(() => {
      try {
        if (g.player.vehicle) g.vehicles.exit(true);
        g.time.load(d.time); g.weather.load(d.weather);
        g.economy.load(d.economy); g.licenses.load(d.licenses); g.survival.load(d.survival);
        g.gunsmith?.load(d.guns); g.inventory.items = []; g.inventory.load(d.inventory); g.storage.load(d.storage);
        g.property.load(d.property || {}); g.vehicles.load(d.vehicles); g.property.repark(d.property); g.camp.load(d.camp); g.jobs.load(d.jobs); g.animals.load(d.animals);
        g.talk.metGreg = !!d.talk?.greg; g.talk.metDale = !!d.talk?.dale; g.stats = d.stats || {}; g.business?.refreshLamps(); g.fishing?.putAway(); g.spearfish?.putAway();
        g.player.load(d.player); g.hunting.onEquip(); g.dogs.load(d.dogs || {}); g.farm?.load(d.cows || {}); g.ranch?.load(d.ranch || {}); g.plane?.load(d.plane);
        if (d.inVehicle) { const v = g.vehicles.owned().find((x) => x.uid === d.inVehicle); if (v) g.vehicles.enter(v); }
        g.vegetation?.setSeasonLeaves(g.time.month);
        g.ui.note(`Loaded: ${d.meta?.text || ''}`, 'good');
      } catch (e) { console.error(e); g.ui.note('Something went wrong loading that save.', 'bad'); }
      g.ui.fade(0);
    }, 350);
    return true;
  }
}
