// My Look: change your body, face, hair, clothes colours and belt buckle while you watch yourself in the world. The camera stands in
// front of you, the panel is on the right, and dragging the mouse turns you round. Every change shows straight away and is kept.
import * as THREE from 'three';
import { ITEMS } from '../data/items.js';
import { BUCKLES, buckleIcon, buckleRound } from '../data/buckles.js';
import { LISTS, pick, randomLook } from '../data/looks.js';
import { clamp, damp, esc, fmtMoney, wrapAngle } from '../core/utils.js';

const V3 = THREE.Vector3, _a = new V3(), _b = new V3(), _r = new V3();
const TABS = { face: 'Face', body: 'Body', clothes: 'Clothes', buckles: 'Buckles' };
const VIEW = { face: [1.68, 0.62], body: [0.95, 2.1], clothes: [0.95, 2.1], buckles: [1.0, 0.68] }; // height looked at, how far away
const ROWS = { face: [['face', 'Face'], ['skin', 'Skin'], ['eyes', 'Eyes'], ['hair', 'Hair'], ['hairC', 'Hair colour'], ['beard', 'Beard'], ['beardC', 'Beard colour'], ['glasses', 'Glasses'], ['paint', 'Face paint']], body: [['body', 'Body'], ['build', 'Build'], ['height', 'Height'], ['skin', 'Skin']] };
const WEAR = [['hat', 'Hat'], ['jacket', 'Jacket'], ['vest', 'Vest'], ['pants', 'Pants'], ['gloves', 'Gloves'], ['boots', 'Boots']];
const hex = (v) => '#' + v.toString(16).padStart(6, '0');

export class Wardrobe {
  constructor(game) {
    this.game = game; this.on = false; this.tab = 'face'; this.drag = null; this.light = { name: 'wardrobe', pts: [new V3(0, -9999, 0)], color: 0xfff0dc, intensity: 9, dist: 9 }; game.lightAnchors.push(this.light);
    addEventListener('mousedown', (e) => { if (this.on && e.target === game.renderer.domElement) this.drag = e.clientX; }); addEventListener('mouseup', () => (this.drag = null));
    addEventListener('mousemove', (e) => { if (this.on && this.drag !== null) { this.spin += (e.clientX - this.drag) * 0.011; this.drag = e.clientX; } }); addEventListener('wheel', (e) => { if (this.on && e.target === game.renderer.domElement) this.zoom = clamp(this.zoom + e.deltaY * 0.0008, 0.6, 1.4); }, { passive: true });
  }
  get look() { const s = (this.game.stats ||= {}); return (s.look ||= {}); }
  set(k, n) { this.look[k] = n; if (!n) delete this.look[k]; }

  open(tab = this.tab) {
    const g = this.game, p = g.player; if (p.vehicle || p.held || p.stand || g.rodeo?.on) { g.ui.close(); g.ui.note('Get off first, then you can change your look.', 'info'); return; }
    if (!this.on) {
      this.on = true; this.spin = -0.12; this.zoom = 1; this.k = null; p.stance = 'stand'; p.vel?.set(0, 0, 0); p.speed = 0; g.hunting.aiming = g.hunting.binos = false; g.hunting.aimT = 0;
      // stand the camera wherever there's the most room, trying straight ahead first
      let best = -1; for (let i = 0; i < 12; i++) { const y = p.yaw + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI / 6, t = this.reach(y, 2.6) - Math.abs(wrapAngle(y - p.yaw)) * 0.04; if (t > best + 0.03) { best = t; this.yaw = y; } } this.room = this.reach(this.yaw, 2.6);
      this.light.pts[0].set(p.pos.x - Math.sin(this.yaw + 0.5) * 1.9, p.pos.y + 2.3, p.pos.z - Math.cos(this.yaw + 0.5) * 1.9); g._lightT = 0; document.body.classList.add('wardrobe');
    }
    this.tab = tab; document.getElementById('panel').classList.add('inspect'); g.ui.panel('<div class="pbox wd"></div>', (el) => { this.box = el.querySelector('.pbox'); this.draw(); }, () => this.shut());
  }
  shut() { const g = this.game; this.on = false; this.drag = null; this.light.pts[0].y = -9999; g._lightT = 0; document.body.classList.remove('wardrobe'); document.getElementById('panel').classList.remove('inspect'); g.hunting.onEquip(); g.audio?.cloth(); }
  // how far the camera can stand back this way before it hits something (1 = all the way)
  reach(yaw, d) { const P = this.game.player.pos; let best = 1; for (const h of [0.5, 1.1, 1.7]) for (const s of [-0.4, 0, 0.5, 1, 1.4]) { const c = Math.cos(yaw) * s, q = -Math.sin(yaw) * s; _a.set(P.x, P.y + h, P.z); _b.set(P.x - Math.sin(yaw) * d - c, P.y + h, P.z - Math.cos(yaw) * d - q); const t = this.game.physics.segment(_a.clone(), _b.clone(), { trees: true, terrain: false }); if (t !== null && t !== undefined) best = Math.min(best, t); } return best; }

  camera(dt) { // called in place of the usual camera
    const g = this.game, p = g.player, cam = g.camera, body = g.playerBody, s = [1, 0.93, 1.06][pick(this.look, 'height')]; g.camView = 1; body.update(dt, 1); if (body.root) body.root.rotation.y = this.yaw + Math.PI + this.spin;
    const [h, d] = VIEW[this.tab], far = Math.min(d * this.zoom, Math.max(0.7, this.room * 2.6 - 0.2)), k = (this.k ||= { h, d: far }); k.h = damp(k.h, h * s, 6, dt); k.d = damp(k.d, far, 6, dt);
    const wide = innerWidth / innerHeight, side = innerWidth > 760 ? Math.tan(cam.fov * Math.PI / 360) * wide * k.d * Math.min(0.42, 235 / innerWidth * 1.6) : 0; _r.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); // you stand left of the middle, clear of the panel
    _a.set(p.pos.x, p.pos.y + k.h, p.pos.z).addScaledVector(_r, -side); cam.position.set(_a.x - Math.sin(this.yaw) * k.d, _a.y + 0.06 * k.d, _a.z - Math.cos(this.yaw) * k.d); cam.up.set(0, 1, 0); cam.lookAt(_a);
  }

  // ---------------------------------------------------------------- the panel
  owned(slot) { const inv = this.game.inventory, s = new Set(inv.items.filter((q) => ITEMS[q.id]?.slot === slot).map((q) => q.id)); if (inv.slots[slot]) s.add(inv.slots[slot]); return Object.keys(ITEMS).filter((id) => s.has(id)); }
  wear(slot, id) { const inv = this.game.inventory; if (inv.slots[slot] === id) return; if (id) inv.equip(id); else inv.unequip(slot); }
  picks(k) { // a row of colours or a row of words
    const L = LISTS[k], n = pick(this.look, k); return L[0].n ? `<div class="sw">${L.map((c, i) => `<button data-k="${k}" data-v="${i}" class="${i === n ? 'on' : ''}" title="${c.n}" aria-label="${c.n}" style="${c.v === null ? '' : `background:${hex(c.v)}`}">${c.v === null ? '↺' : ''}</button>`).join('')}</div>` : `<div class="wo">${L.map((c, i) => `<button data-k="${k}" data-v="${i}" class="${i === n ? 'primary' : ''}">${c}</button>`).join('')}</div>`;
  }
  draw() {
    const g = this.game, inv = g.inventory, T = this.tab, keep = this.box.querySelector('.pbody')?.scrollTop || 0; let body;
    if (ROWS[T]) body = ROWS[T].map(([k, n]) => `<div class="wr"><h4>${n}</h4>${this.picks(k)}</div>`).join('');
    else if (T === 'clothes') body = `<p class="muted">The arrows swap between clothes you own. The colours are free.</p>` + WEAR.map(([k, n]) => { const id = inv.slots[k], own = this.owned(k); return `<div class="wr"><h4>${n}</h4><div class="arrows"><button data-swap="${k}" data-by="-1" aria-label="Previous ${n}" ${own.length ? '' : 'disabled'}>◀</button><span>${id ? esc(ITEMS[id].name) : own.length ? 'None' : 'You have none. Corlanes sells them.'}</span><button data-swap="${k}" data-by="1" aria-label="Next ${n}" ${own.length ? '' : 'disabled'}>▶</button></div>${id || k === 'jacket' || k === 'pants' || k === 'boots' ? this.picks(k + 'C') : ''}${k === 'jacket' ? this.picks('pattern') : ''}</div>`; }).join('');
    else body = `<div class="wr"><h4>Belt colour</h4>${this.picks('belt')}</div><div class="bk">${Object.entries(BUCKLES).map(([id, b]) => { const on = inv.slots.buckle === id, has = inv.has(id); return `<button data-bk="${id}" class="${on ? 'on' : ''} ${has ? '' : 'no'}" title="${esc(b.desc)}" ${!has && b.win ? 'disabled' : ''}><img src="${buckleIcon(id)}" alt="" style="border-radius:${buckleRound(id)}"><b>${esc(b.name)}</b><small>${on ? 'Wearing it. Click to take off' : has ? 'Yours. Click to wear' : b.win ? '🏆 ' + b.win : `Buy for ${fmtMoney(b.price)}`}</small></button>`; }).join('')}</div>`;
    this.box.innerHTML = `<div class="phead"><h2>My Look</h2><div class="tabs">${Object.entries(TABS).map(([k, n]) => `<button data-t="${k}" class="${k === T ? 'primary' : ''}">${n}</button>`).join('')}</div></div><div class="pbody">${body}</div><div class="pfoot"><span class="muted" style="margin-right:auto">Drag to turn</span><button data-rnd>🎲 Surprise me</button><button data-zero>Reset</button><button class="primary" data-ok>Done</button></div>`; this.box.querySelector('.pbody').scrollTop = keep;
    const all = (q, f) => this.box.querySelectorAll(q).forEach((b) => (b.onclick = () => { f(b); g.audio?.click(); this.draw(); }));
    all('[data-t]', (b) => { this.tab = b.dataset.t; this.spin = b.dataset.t === 'face' ? -0.12 : 0; this.zoom = 1; this.box.querySelector('.pbody').scrollTop = 0; }); all('[data-k]', (b) => this.set(b.dataset.k, +b.dataset.v));
    all('[data-swap]', (b) => { const k = b.dataset.swap, L = [null, ...this.owned(k)], i = L.indexOf(inv.slots[k]); this.wear(k, L[(i + +b.dataset.by + L.length) % L.length]); });
    all('[data-bk]', (b) => { const id = b.dataset.bk; if (inv.slots.buckle === id) { inv.unequip('buckle'); return; } if (!inv.has(id)) { if (BUCKLES[id].win || !g.economy.spend(BUCKLES[id].price, BUCKLES[id].name)) return; g.audio?.cash(); inv.add(id); } inv.equip(id); });
    all('[data-rnd]', () => { g.stats.look = randomLook(this.look); }); all('[data-zero]', () => { g.stats.look = {}; }); this.box.querySelector('[data-ok]').onclick = () => g.ui.close();
  }
}
