// Corlanes shopping: physical shelf items you inspect and carry to the counter, Greg's gun counter, licences, selling.
import * as THREE from 'three';
import { ITEMS, LICENSES, itemDef, itemName, itemWeight } from '../data/items.js';
import { makeItemModel } from '../data/itemModels.js';
import { fmtMoney, esc } from '../core/utils.js';

const STAT = (d) => {
  const r = [];
  if (d.cat === 'weapon') { r.push(['Calibre / load', ITEMS[d.ammo]?.name.split('(')[0]], ['Magazine', d.mag], ['Optic', d.zoom[1] > 1 ? `${d.zoom[0]}–${d.zoom[1]}x` : 'Open sights'], ['Energy', '■'.repeat(Math.round(d.energy * 5)).padEnd(7, '□')]); }
  if (d.rounds) r.push(['Rounds', d.rounds]);
  if (d.slot && d.slot !== 'optic' && d.slot !== 'pack') r.push(['Warmth', '+' + (d.warmth || 0)], ['Camouflage', Math.round((d.camo || 0) * 100) + '%'], ['Noise', (d.noise || 1) < 0.9 ? 'Quiet' : (d.noise || 1) > 1.2 ? 'Loud' : 'Normal']);
  if (d.waterproof) r.push(['Waterproof', 'Yes']);
  if (d.scent) r.push(['Scent control', Math.round(d.scent * 100) + '%']);
  if (d.capacity) r.push(['Capacity', '+' + d.capacity + ' kg']);
  if (d.zoom && d.cat === 'optics') r.push(['Magnification', d.zoom + 'x']);
  if (d.food) r.push(['Food', '+' + d.food]); if (d.drink) r.push(['Water', '+' + d.drink]); if (d.awake) r.push(['Alertness', '+' + d.awake]);
  r.push(['Weight', (d.w || 0) + ' kg']);
  return r;
};

export class Shop {
  constructor(game) {
    this.game = game; this.basket = []; this.inspecting = null; this._drag = null;
    addEventListener('mousedown', (e) => { if (this.inspecting && e.target === game.renderer.domElement) this._drag = { x: e.clientX, y: e.clientY }; });
    addEventListener('mouseup', () => (this._drag = null));
    addEventListener('mousemove', (e) => { if (this._drag && this.inspecting) { const m = this.inspecting.view; m.rotation.y += (e.clientX - this._drag.x) * 0.012; m.rotation.x += (e.clientY - this._drag.y) * 0.012; this._drag = { x: e.clientX, y: e.clientY }; } });
    addEventListener('wheel', (e) => { if (this.inspecting) { const v = this.inspecting.view; v.position.z = Math.min(-0.3, Math.max(-0.9, v.position.z + e.deltaY * 0.0006)); } }, { passive: true });
  }
  registerShelfItem(m, id) {
    const d = ITEMS[id]; if (!d) return;
    this.game.interact.add(m, { prompt: () => (m.visible ? `${d.name} · ${fmtMoney(d.price)}  [E] pick up` : null), action: () => this.inspect(id, m), range: 2.6, size: 1 });
  }
  basketTotal() { return this.basket.reduce((a, b) => a + ITEMS[b.id].price * b.qty, 0); }
  basketCount() { return this.basket.reduce((a, b) => a + b.qty, 0); }
  addBasket(id, qty = 1) { const ex = this.basket.find((b) => b.id === id); if (ex) ex.qty += qty; else this.basket.push({ id, qty }); this.game.audio?.pickup(); }

  // Inspect: bring the physical item up in front of the camera, rotate it with the mouse.
  inspect(id, shelfModel) {
    const g = this.game, d = ITEMS[id];
    const view = makeItemModel(id); const box = new THREE.Box3().setFromObject(view); const size = box.getSize(new THREE.Vector3()); const c = box.getCenter(new THREE.Vector3());
    const s = 0.32 / Math.max(size.x, size.y, size.z, 0.05); const pivot = new THREE.Group(); view.position.sub(c); pivot.add(view); pivot.scale.setScalar(s);
    pivot.position.set(-0.12, -0.02, -0.55); pivot.rotation.set(0.25, -0.6, 0); g.camera.add(pivot);
    view.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 5; } });
    if (shelfModel) shelfModel.visible = false;
    this.inspecting = { id, view: pivot, shelf: shelfModel };
    g.audio?.pickup();
    const stats = STAT(d).map(([k, v]) => `<span>${esc(k)}</span><span>${esc(String(v))}</span>`).join('');
    const inBasket = this.basket.find((b) => b.id === id)?.qty || 0;
    const owned = g.inventory.count(id) + (g.inventory.isWearing(id) ? 1 : 0);
    document.getElementById('panel').classList.add('inspect');
    g.ui.panel(`<div class="pbox"><div class="phead"><h2>${esc(d.name)}</h2><span class="price">${fmtMoney(d.price)}</span></div><div class="pbody"><p>${esc(d.desc || '')}</p><div class="kv">${stats}</div>
      <p class="muted" style="margin-top:10px">Drag to turn it over · wheel to bring closer${owned ? ` · you own ${owned}` : ''}${inBasket ? ` · ${inBasket} in your basket` : ''}</p></div>
      <div class="pfoot"><span class="muted" style="margin-right:auto">Basket: ${this.basketCount()} · ${fmtMoney(this.basketTotal())}</span><button data-put>Put back</button><button data-add class="primary">Carry to counter</button></div></div>`, (el) => {
      el.querySelector('[data-put]').onclick = () => g.ui.close();
      el.querySelector('[data-add]').onclick = () => { this.addBasket(id); g.ui.note(`${d.name} added to your basket. Pay Greg at the counter.`, 'info'); g.ui.close(); };
    }, () => this.endInspect());
  }
  endInspect() {
    const ins = this.inspecting; if (!ins) return; this.game.camera.remove(ins.view); if (ins.shelf) ins.shelf.visible = true; this.inspecting = null;
    document.getElementById('panel').classList.remove('inspect');
  }

  // Checkout at Greg's counter
  openCheckout(after) {
    const g = this.game;
    if (!this.basket.length) { g.ui.note('Your basket is empty. Pick things up off the shelves and bring them here.', 'info'); after && after(); return; }
    const rows = this.basket.map((b, i) => `<div class="row"><div><b>${esc(ITEMS[b.id].name)}</b><small>${fmtMoney(ITEMS[b.id].price)} each</small></div><div style="display:flex;gap:6px;align-items:center"><button data-m="${i}">−</button><b style="min-width:22px;text-align:center">${b.qty}</b><button data-p="${i}">+</button><span style="min-width:80px;text-align:right">${fmtMoney(ITEMS[b.id].price * b.qty)}</span></div></div>`).join('');
    const sub = this.basketTotal(), gst = Math.round(sub * 0.05 * 100) / 100; const tot = sub + gst;
    const wt = this.basket.reduce((a, b) => a + itemWeight({ id: b.id }) * b.qty * (ITEMS[b.id].rounds || 1), 0);
    g.ui.panel(`<div class="pbox" style="width:min(620px,94vw)"><div class="phead"><h2>Corlanes · Checkout</h2><span class="muted">Greg rings you up</span></div><div class="pbody"><div class="list">${rows}</div>
      <div class="kv" style="margin-top:12px"><span>Subtotal</span><span>${fmtMoney(sub)}</span><span>GST 5%</span><span>${fmtMoney(gst)}</span><span><b>Total</b></span><span><b>${fmtMoney(tot)}</b></span><span>You have</span><span>${fmtMoney(g.economy.money)}</span></div>
      <p class="muted">Adds about ${wt.toFixed(1)} kg. Anything that won't fit in your pack goes to the gear locker in your barn.</p></div>
      <div class="pfoot"><button data-clear>Put it all back</button><button data-close>Keep shopping</button><button class="primary" data-pay>Pay ${fmtMoney(tot)}</button></div></div>`, (el) => {
      el.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => { const it = this.basket[+b.dataset.m]; it.qty--; if (it.qty <= 0) this.basket.splice(+b.dataset.m, 1); this.openCheckout(after); });
      el.querySelectorAll('[data-p]').forEach((b) => b.onclick = () => { this.basket[+b.dataset.p].qty++; this.openCheckout(after); });
      el.querySelector('[data-clear]').onclick = () => { this.basket = []; g.ui.close(); g.ui.subtitle('Greg: No worries, I\'ll put those back. Holler if you change your mind.'); };
      el.querySelector('[data-pay]').onclick = () => {
        if (!g.economy.spend(tot, 'Corlanes purchase')) return;
        let toLocker = 0;
        for (const b of this.basket) for (let k = 0; k < b.qty; k++) { if (!this.give(b.id)) toLocker++; }
        this.basket = []; g.audio?.cash(); g.ui.close();
        g.ui.subtitle(`Greg: ${pick(['There you go. Good luck out there!', 'Receipt\'s in the bag. Shoot straight!', 'Pleasure doing business. Say hi to the moose for me.', 'All set. Hank says thanks too.'])}`, 4);
        if (toLocker) g.ui.note(`${toLocker} item(s) didn't fit and were sent to your cabin's gear locker.`, 'info');
        g.stats.spent = (g.stats.spent || 0) + tot;
      };
    });
  }
  // put a purchased item into the pack, or the cabin locker if too heavy
  give(id) {
    const g = this.game, d = ITEMS[id]; const s = { id, qty: d.rounds || 1 };
    if (d.place === 'tent' || d.cat === 'cooler' || g.inventory.weight() + itemWeight(s) * s.qty <= g.inventory.capacity) { g.inventory.add(s); return true; }
    g.storage.get('locker').add(s); return false;
  }
  quickBuy(id, price) {
    const g = this.game; if (!g.economy.spend(price, ITEMS[id].name)) return; this.give(id); g.audio?.cash(); g.ui.note(`Bought ${ITEMS[id].name} for ${fmtMoney(price)}`, 'good');
  }

  // Gun counter: Greg hands you the guns off the rack
  openGunCounter(back) {
    const g = this.game; const groups = [['SHOTGUNS', ['shotgun_12', 'shotgun_ou', 'shotgun_slug']], ['HANDGUNS', ['pistol_9mm', 'pistol_45', 'pistol_10mm', 'revolver_357', 'revolver_44']], ['MUZZLELOADERS (BLACK POWDER)', ['muzzle_inline', 'muzzle_flint', 'muzzle_capball']], ['BOWS', ['bow_compound']]]; const ammo = ['ammo_22lr', 'ammo_243', 'ammo_3030', 'ammo_308', 'ammo_65cm', 'ammo_3006', 'ammo_7mm', 'ammo_300wm', 'shells_steel', 'shells_upland', 'shells_slug', 'ammo_9mm', 'ammo_45', 'ammo_10mm', 'ammo_357', 'ammo_44mag', 'ammo_muzz', 'ammo_ball', 'ammo_cap', 'arrows'];
    const card = (id) => { const d = ITEMS[id]; const own = g.inventory.has(id); return `<div class="row"><div><b>${esc(d.name)}</b><small>${esc(d.desc)}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(d.price)}</span>${own && d.cat === 'weapon' ? '<span class="tag on">Owned</span>' : `<button data-buy="${id}">${d.cat === 'weapon' ? 'Buy' : 'Buy box'}</button>`}</div></div>`; };
    g.ui.panel(`<div class="pbox"><div class="phead"><h2>Firearms & Ammunition</h2><span class="muted">${g.licenses.has('hunter') ? 'PAL on file ✓' : 'Greg checks your PAL'}</span></div><div class="pbody"><div class="cols"><div><div class="sec">CUSTOM RIFLES · PICK A MODEL, THEN BUILD IT</div><div class="list">${g.gunsmith.modelCards()}</div>${groups.map(([t, ids]) => `<div class="sec">${t}</div><div class="list">${ids.map(card).join('')}</div>`).join('')}</div><div><div class="sec">AMMUNITION</div><div class="list">${ammo.map(card).join('')}</div><div class="sec">GREG SAYS</div><p class="muted">"Every rifle I sell gets built to order: pick the model, the calibre, the finish and the glass. For a first rifle up here, you can't go wrong with a .30-06. Want to reach way out there? Add one of Riley's Ballistix turrets. Riley cuts every one by hand to your exact load: range the animal, dial the yardage, hold dead on. Moose, elk, bear, deer: it does it all. For ducks, grab a 12 gauge and <b>steel shot</b>: lead's illegal for waterfowl. Handguns are fine for bear-country backup but you'll want a rifle for the actual hunting. And the black-powder guns? One shot, a long reload and a lot of smoke. Make it count."</p></div></div></div><div class="pfoot"><span class="muted" style="margin-right:auto">${fmtMoney(g.economy.money)}</span><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-build]').forEach((b) => b.onclick = () => g.gunsmith.openBuilder(b.dataset.build, back));
      el.querySelectorAll('[data-buy]').forEach((b) => b.onclick = () => {
        const id = b.dataset.buy, d = ITEMS[id]; const tax = Math.round(d.price * 1.05 * 100) / 100;
        if (!g.economy.spend(tax, d.name)) return; this.give(id); g.audio?.cash();
        if (d.cat === 'weapon') { g.ui.note(`Bought ${d.name} (${fmtMoney(tax)} incl. GST). Press 1–9 (or [ and ]) to equip.`, 'good'); if (!g.inventory.weapon) g.inventory.equip(id); }
        else g.ui.note(`Bought ${d.name}`, 'good');
        this.openGunCounter(back);
      });
    }, back);
  }
  openLicences(back) {
    const g = this.game, L = g.licenses;
    const rows = Object.entries(LICENSES).map(([k, d]) => { const n = L.owned[k] || 0; const lim = d.limit || 1; const full = n >= lim;
      return `<div class="row"><div><b>${esc(d.name)}</b><small>${L.seasonText(k)}${d.desc ? ' · ' + esc(d.desc) : ''}${lim > 1 && lim < 99 ? ` · limit ${lim}` : ''}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="tag ${d.open && L.inSeason(d) ? 'on' : ''}">${!d.open ? 'Any time' : L.inSeason(d) ? 'Open now' : 'Closed now'}</span><span class="price">${d.price ? fmtMoney(d.price) : 'Free'}</span>${full ? `<span class="tag on">${lim > 1 && lim < 99 ? n + '/' + lim : 'Owned'}</span>` : `<button data-k="${k}">Buy</button>`}</div></div>`; }).join('');
    g.ui.panel(`<div class="pbox"><div class="phead"><h2>Licences & Tags</h2><span class="muted">Region 7B · Peace</span></div><div class="pbody"><div class="list">${rows}</div>
      <div class="sec">REGULATIONS SUMMARY</div><p class="muted">Hunting is legal from ½ hour before sunrise to ½ hour after sunset. No discharge within the Fireweed Flats town limits or from a road. You must tag an animal immediately after harvest. <b>Grizzly bears are protected: no open season.</b> Steel or non-toxic shot only for ducks and geese.</p></div>
      <div class="pfoot"><span class="muted" style="margin-right:auto">${fmtMoney(g.economy.money)}</span><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { L.buy(b.dataset.k); this.openLicences(back); });
    }, back);
  }
  // Greg buys hides, pelts, antlers, sheds (meat can't be sold in Canada)
  sellValue(s) {
    const d = s.data || {}; const q = (d.quality ?? 0.8);
    if (s.id === 'hide') return Math.round((d.base || 40) * q);
    if (s.id === 'pelt') return Math.round((d.base || 60) * q);
    if (s.id === 'shed') return Math.round((d.kg || 2) * 18);
    if (s.id === 'antlers') return Math.round((d.score || 120) * 1.1);
    return 0;
  }
  openSell(back) {
    const g = this.game, inv = g.inventory;
    const list = inv.items.map((s, i) => [s, i, this.sellValue(s)]).filter((x) => x[2] > 0);
    const rows = list.map(([s, i, v]) => `<div class="row"><div><b>${esc(itemName(s))}</b><small>${esc(s.data?.detail || '')}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(v)}</span><button data-i="${i}">Sell</button></div></div>`).join('') || '<p class="muted">Nothing Greg wants. He buys hides, pelts, antlers and shed antlers. Wild game meat can\'t legally be sold in Canada, so keep it for your freezer.</p>';
    g.ui.panel(`<div class="pbox" style="width:min(620px,94vw)"><div class="phead"><h2>Sell to Greg</h2><span class="muted">Hides, pelts, antlers, sheds</span></div><div class="pbody"><div class="list">${rows}</div></div><div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => { const s = inv.items[+b.dataset.i]; const v = this.sellValue(s); inv.removeStack(s); g.economy.earn(v, 'Sold ' + itemName(s)); g.audio?.cash(); g.ui.note(`Sold ${itemName(s)} for ${fmtMoney(v)}`, 'good'); this.openSell(back); });
    }, back);
  }
  // leaving the store with unpaid items
  update() {
    const g = this.game; const p = g.player;
    const inStore = p.interior?.store === 'corlanes';
    if (this._wasIn && !inStore && !p.interior?.porch && this.basket.length) {
      this.basket = []; g.ui.subtitle('Greg: Hey bud! You gotta pay for those first. No problem, I\'ll put \'em back on the shelf.', 5); g.audio?.animal('bark', g.corlanes.door.pos);
    }
    if (inStore || !p.interior?.porch) this._wasIn = inStore;
  }
}
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
