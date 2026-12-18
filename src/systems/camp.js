// Camping & placeables: tents, campfires (and fixed fire pits), tree stands, ground blinds, trail cameras,
// decoys, and items dropped in the world (incl. meat caches that attract bears).
import * as THREE from 'three';
import { ITEMS, itemDef, itemName } from '../data/items.js';
import { makeItemModel } from '../data/itemModels.js';
import { clamp, rand, esc } from '../core/utils.js';

const M = {};
const mat = (k, f) => (M[k] ||= f());

export class Camp {
  constructor(game) {
    this.game = game; this.group = new THREE.Group(); game.scene.add(this.group);
    this.fires = []; this.placed = []; this.drops = []; this.cams = []; this.photos = []; this.decoys = [];
    this.fireLight = new THREE.PointLight(0xff8a3a, 0, 14, 1.6); this.fireLight.castShadow = false; game.scene.add(this.fireLight);
    this._t = 0; this._camT = 0;
  }
  // ---------------------------------------------------------- fires
  addFire(pos, permanent = false, unlit = true, fuel = 0) {
    const g = new THREE.Group(); g.position.copy(pos);
    const stone = mat('stone', () => new THREE.MeshStandardMaterial({ color: 0x6a6862, roughness: 1 }));
    if (!permanent || true) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), stone); s.position.set(Math.cos(a) * 0.55, 0.05, Math.sin(a) * 0.55); s.castShadow = true; g.add(s); }
    const logM = mat('log', () => new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 }));
    for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.7, 6), logM); l.rotation.set(0.9, i * Math.PI / 2, 0); l.position.y = 0.18; g.add(l); }
    const flameM = mat('flame', () => new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    const flames = new THREE.Group(); g.add(flames);
    for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.14 + Math.random() * 0.08, 0.6 + Math.random() * 0.3, 6), flameM); f.position.set((Math.random() - 0.5) * 0.25, 0.4, (Math.random() - 0.5) * 0.25); flames.add(f); }
    const ember = new THREE.Mesh(new THREE.CircleGeometry(0.35, 10), mat('ember', () => new THREE.MeshBasicMaterial({ color: 0xff5a1a }))); ember.rotation.x = -Math.PI / 2; ember.position.y = 0.03; g.add(ember);
    this.group.add(g);
    const fire = { pos: pos.clone(), lit: !unlit, fuel: unlit ? 0 : (fuel || 3), permanent, fixed: !!this.building, mesh: g, flames, ember };
    this.game.interact.add(g, { prompt: () => fire.lit ? `Campfire (${fire.fuel.toFixed(1)} h left): cook [E] · add wood [G]` : 'Fire pit: light a fire (firewood + fire starter) [E]', action: () => (fire.lit ? this.game.survival.openCook('campfire') : this.light(fire)), alt: () => this.addWood(fire), range: 2.6, size: 1.2 });
    this.fires.push(fire); return fire;
  }
  light(fire) {
    const g = this.game, inv = g.inventory;
    if (!inv.has('firewood')) { g.ui.note('You need a firewood bundle.', 'bad'); return; }
    if (!inv.has('firestarter')) { g.ui.note('You need a fire starter kit.', 'bad'); return; }
    inv.remove('firewood', 1); g.survival.useUp('firestarter', ITEMS.firestarter.uses); fire.lit = true; fire.fuel = 3; g.audio?.fireLight?.(); g.ui.note('The fire catches and crackles to life.', 'good');
  }
  addWood(fire) { const g = this.game; if (!fire.lit) return; if (!g.inventory.remove('firewood', 1)) { g.ui.note('No firewood to add.', 'bad'); return; } fire.fuel = Math.min(8, fire.fuel + 3); g.ui.note('Added wood to the fire.', 'info'); }
  nearestFire(p) { let best = null, bd = 1e9; for (const f of this.fires) { if (!f.lit) continue; const d = f.pos.distanceTo(p); if (d < bd) { bd = d; best = f; } } return best ? { dist: bd, fire: best } : null; }

  // ---------------------------------------------------------- placing
  placeSpot(dist = 2.2) { const p = this.game.player; const x = p.pos.x - Math.sin(p.yaw) * dist, z = p.pos.z - Math.cos(p.yaw) * dist; return new THREE.Vector3(x, this.game.physics.groundHeight(x, z, p.pos.y + 1), z); }
  place(s) {
    const g = this.game, d = itemDef(s), p = g.player, inv = g.inventory;
    if (p.vehicle || p.stand) { g.ui.note('You can\'t place that here.', 'bad'); return; }
    if (p.interior && d.place !== 'trailcam') { g.ui.note('Do that outside.', 'bad'); return; }
    const spot = this.placeSpot(d.place === 'tent' ? 3 : 2);
    if (d.place === 'campfire') {
      if (!inv.has('firestarter')) { g.ui.note('You need a fire starter kit to light it.', 'bad'); return; }
      if (g.terrain.waterDepth(spot.x, spot.z) > 0) { g.ui.note('Not in the water.', 'bad'); return; }
      inv.remove('firewood', 1); g.survival.useUp('firestarter', ITEMS.firestarter.uses);
      const f = this.addFire(spot, false, false, 3); g.ui.note('Campfire built. Stand close to warm up; E to cook.', 'good'); return;
    }
    if (d.place === 'decoys') {
      if (g.terrain.waterDepth(spot.x, spot.z) <= 0.05) { g.ui.note('Decoys go on open water. Face the lake or a pond.', 'bad'); return; }
      inv.remove(s.id, 1); const grp = new THREE.Group(); grp.position.copy(spot); grp.position.y = g.terrain.waterLevelAt(spot.x, spot.z);
      for (let i = 0; i < 6; i++) { const m = makeItemModel('decoys_duck'); m.position.set(rand(-3, 3), 0, rand(-3, 3) - 3); m.rotation.y = rand(0, 6.28); grp.add(m); }
      this.group.add(grp); const pl = { kind: 'decoys', id: s.id, mesh: grp, pos: grp.position.clone() }; this.decoys.push(pl); this.addPlaced(pl, grp, 'Your decoy spread'); g.ui.note('Decoys out. Ducks flying over will want to land.', 'good'); return;
    }
    if (d.place === 'tent') {
      const sl = g.terrain.normalAt(spot.x, spot.z); if (sl.y < 0.93 || g.terrain.waterDepth(spot.x, spot.z) > 0) { g.ui.note('Find flatter, dry ground for the tent.', 'bad'); return; }
      inv.remove(s.id, 1); const grp = this.tentMesh(); grp.position.copy(spot); grp.rotation.y = p.yaw; this.group.add(grp);
      const pl = { kind: 'tent', id: s.id, mesh: grp, pos: spot.clone(), yaw: p.yaw };
      this.addPlaced(pl, grp, 'Tent: sleep [E]', () => g.survival.openSleep('tent'));
      const c = g.physics.addBox({ x: spot.x, z: spot.z, hx: 1.1, hz: 1.2, rot: p.yaw }); pl.col = c;
      g.ui.note('Tent pitched. Press E on it to sleep (needs a sleeping bag), G to pack it up.', 'good'); g.audio?.zip(); return;
    }
    if (d.place === 'treestand') {
      const trees = g.physics.treeHash.query(spot.x, spot.z, 4).filter((t) => t.kind !== 'bush' && t.kind !== 'rock' && t.kind !== 'stump' && t.kind !== 'log' && t.kind !== 'sapling');
      let best = null, bd = 1e9; for (const t of trees) { const dd = Math.hypot(t.x - spot.x, t.z - spot.z); if (dd < bd) { bd = dd; best = t; } }
      if (!best) { g.ui.note('Stand next to a solid tree to hang the stand.', 'bad'); return; }
      inv.remove(s.id, 1); const yaw = Math.atan2(p.pos.x - best.x, p.pos.z - best.z); this.buildTreeStand(best.x, best.z, yaw, s.id); g.ui.note('Tree stand hung. Climb up with E.', 'good'); return;
    }
    if (d.place === 'blind') {
      inv.remove(s.id, 1); this.buildBlind(spot.x, spot.z, p.yaw + Math.PI, s.id); g.ui.note('Ground blind popped up. Step in with E. Give game a day to get used to it.', 'good'); return;
    }
    if (d.place === 'trailcam') {
      inv.remove(s.id, 1); const m = makeItemModel('trail_cam'); const sp = this.placeSpot(1.2); m.position.set(sp.x, sp.y + 0.9, sp.z); m.rotation.y = p.yaw + Math.PI; this.group.add(m);
      const n = this.cams.length + 1; const cam = { kind: 'trailcam', id: s.id, mesh: m, pos: m.position.clone(), yaw: p.yaw, name: `CAM ${n}`, last: -1e9, shots: 0 };
      this.cams.push(cam); this.addPlaced(cam, m, `${cam.name}: check photos [E]`, () => g.ui.openInventory('photos'));
      g.ui.note(`${cam.name} set, facing the way you're looking. Photos show up in your inventory.`, 'good'); g.audio?.zip(); return;
    }
  }
  addPlaced(pl, obj, prompt, action) {
    const g = this.game; this.placed.push(pl);
    g.interact.add(obj, { prompt: () => `${prompt}${action ? '' : ''} · pack up [G]`, action: action || (() => {}), alt: () => this.pickUp(pl), range: 2.8, size: 2 });
  }
  pickUp(pl) {
    const g = this.game; if (g.player.stand && g.player.stand === pl.st) return;
    if (!g.inventory.canFit({ id: pl.id, qty: 1 }) && g.inventory.weight() + (ITEMS[pl.id].w || 0) > g.inventory.capacity * 1.6) { g.ui.note('Too heavy to carry right now.', 'bad'); return; }
    g.inventory.add(pl.id); g.interact.remove(pl.mesh); pl.mesh.parent?.remove(pl.mesh);
    if (pl.col) g.physics.remove(pl.col); if (pl.st) { const i = g.stands.indexOf(pl.st); if (i >= 0) g.stands.splice(i, 1); }
    for (const arr of [this.placed, this.cams, this.decoys]) { const i = arr.indexOf(pl); if (i >= 0) arr.splice(i, 1); }
    g.audio?.zip(); g.ui.note(`Packed up: ${ITEMS[pl.id].name}`, 'info');
  }
  tentMesh() {
    const g = new THREE.Group(); const m = mat('tent', () => new THREE.MeshStandardMaterial({ color: 0x3f6b4a, roughness: 0.85, side: THREE.DoubleSide }));
    const t = new THREE.Mesh(new THREE.SphereGeometry(1.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), m); t.scale.set(1, 0.95, 1.15); t.castShadow = true; g.add(t);
    const fly = new THREE.Mesh(new THREE.SphereGeometry(1.28, 14, 6, 0, Math.PI * 2, 0, Math.PI / 3.2), mat('fly', () => new THREE.MeshStandardMaterial({ color: 0x6a7a4a, roughness: 0.8, side: THREE.DoubleSide }))); fly.scale.set(1, 0.95, 1.15); fly.castShadow = true; g.add(fly);
    const door = new THREE.Mesh(new THREE.CircleGeometry(0.45, 12, 0, Math.PI), mat('tentdoor', () => new THREE.MeshStandardMaterial({ color: 0x1e2a1e }))); door.position.set(0, 0.02, -1.36); door.rotation.y = Math.PI; g.add(door);
    return g;
  }
  buildTreeStand(x, z, yaw, id) {
    const g = this.game; const y = g.terrain.heightAt(x, z); const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = yaw; this.group.add(grp);
    const metal = mat('standm', () => new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.5, metalness: 0.5 }));
    const box = (w, h, d, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), metal); m.position.set(px, py, pz); m.castShadow = true; grp.add(m); return m; };
    box(0.8, 0.05, 0.9, 0, 4.2, 0.75); box(0.5, 0.05, 0.35, 0, 4.65, 0.55); box(0.04, 0.5, 0.04, -0.25, 4.4, 0.45); box(0.04, 0.5, 0.04, 0.25, 4.4, 0.45);
    for (let i = 0; i < 8; i++) box(0.4, 0.035, 0.05, 0, 0.45 + i * 0.47, 0.38);
    const ladder = box(0.08, 4.2, 0.08, 0.18, 2.1, 0.38); box(0.08, 4.2, 0.08, -0.18, 2.1, 0.38);
    const c = Math.cos(yaw), s = Math.sin(yaw); const W = (lx, ly, lz) => new THREE.Vector3(x + lx * c + lz * s, y + ly, z - lx * s + lz * c);
    const st = { kind: 'treestand', seat: W(0, 4.25, 0.8), eye: 1.0, exit: W(0, 0, 1.7), height: 4.2, mesh: grp, x, z, owned: true };
    g.stands.push(st);
    const pl = { kind: 'treestand', id, mesh: grp, pos: new THREE.Vector3(x, y, z), yaw, st };
    this.placed.push(pl);
    g.interact.add(grp, { prompt: () => (g.player.stand === st ? 'Climb down [E]' : 'Climb into your tree stand [E] · take down [G]'), action: () => (g.player.stand === st ? g.player.leaveStand() : g.player.enterStand(st)), alt: () => this.pickUp(pl), range: 3, size: 5 });
    return pl;
  }
  buildBlind(x, z, yaw, id) {
    const g = this.game; const y = g.terrain.heightAt(x, z); const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = yaw; this.group.add(grp);
    const m = mat('blind', () => new THREE.MeshStandardMaterial({ color: 0x4f5038, roughness: 1 }));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 1.7, 4, 1), m); hub.rotation.y = Math.PI / 4; hub.position.y = 0.85; hub.castShadow = true; grp.add(hub);
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.35, 4), m); top.rotation.y = Math.PI / 4; top.position.y = 1.87; grp.add(top);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.28, 0.05), mat('blk', () => new THREE.MeshBasicMaterial({ color: 0x050505 }))); win.position.set(0, 1.25, 0.86); grp.add(win);
    const c = Math.cos(yaw), s = Math.sin(yaw); const W = (lx, ly, lz) => new THREE.Vector3(x + lx * c + lz * s, y + ly, z - lx * s + lz * c);
    const st = { kind: 'blind', seat: W(0, 0.02, 0), eye: 1.05, exit: W(0, 0, -1.7), height: 0, mesh: grp, blind: true, x, z, owned: true, placedAt: g.time.total };
    g.stands.push(st); const pl = { kind: 'blind', id, mesh: grp, pos: new THREE.Vector3(x, y, z), yaw, st }; this.placed.push(pl);
    g.interact.add(grp, { prompt: () => (g.player.stand === st ? 'Leave blind [E]' : 'Enter your ground blind [E] · pack up [G]'), action: () => (g.player.stand === st ? g.player.leaveStand() : g.player.enterStand(st)), alt: () => this.pickUp(pl), range: 2.8, size: 2 });
    return pl;
  }
  // ---------------------------------------------------------- dropping items in the world
  drop(s, pos, silent) {
    const g = this.game, inv = g.inventory; const p = g.player;
    const at = pos || this.placeSpot(1.0);
    if (!pos) { if (inv.weapon === s.id && inv.count(s.id) <= 1) inv.weapon = null; inv.removeStack(s); }
    const m = makeItemModel(s); m.position.copy(at); m.rotation.y = Math.random() * 6.28; this.group.add(m);
    const dr = { stack: s, mesh: m, pos: at.clone(), meat: itemDef(s).cat === 'meat', t: g.time.total };
    this.drops.push(dr);
    g.interact.add(m, { prompt: () => `Pick up ${itemName(s)}${(s.qty || 1) > 1 ? ' ×' + s.qty : ''} [E]`, action: () => this.pickDrop(dr), range: 2.4, size: 1 });
    if (!silent) g.ui.note(`Dropped ${itemName(s)}.${dr.meat ? ' Meat left out attracts bears.' : ''}`, 'info');
    return dr;
  }
  pickDrop(dr) {
    const g = this.game; const s = dr.stack;
    if (g.inventory.weight() + (s.data?.kg || itemDef(s).w || 0) * (s.qty || 1) > g.inventory.capacity * 1.6) { g.ui.note('Too heavy. Drop something or bring a vehicle.', 'bad'); return; }
    g.inventory.add(s); g.interact.remove(dr.mesh); dr.mesh.parent?.remove(dr.mesh); this.drops.splice(this.drops.indexOf(dr), 1); g.audio?.pickup(); g.ui.note(`Picked up ${itemName(s)}`, 'info');
  }
  removeDrop(dr) { const g = this.game; g.interact.remove(dr.mesh); dr.mesh.parent?.remove(dr.mesh); const i = this.drops.indexOf(dr); if (i >= 0) this.drops.splice(i, 1); }

  // ---------------------------------------------------------- per frame
  update(dt, gameHours) {
    const g = this.game; const cam = g.camera.position; let best = null, bd = 1e9; const t = performance.now() * 0.001;
    for (const f of this.fires) {
      if (f.lit) { f.fuel -= gameHours; if (f.fuel <= 0) { f.lit = false; f.fuel = 0; } }
      f.flames.visible = f.lit; f.ember.visible = f.lit;
      if (f.lit) { const d = f.pos.distanceTo(cam); if (d < bd) { bd = d; best = f; } f.flames.children.forEach((c, i) => { c.scale.y = 0.75 + Math.sin(t * 9 + i * 1.7) * 0.18 + Math.random() * 0.12; c.rotation.y += dt * 2; }); }
    }
    if (best && bd < 60) { this.fireLight.position.copy(best.pos).y += 0.8; this.fireLight.intensity = (3.5 + Math.sin(t * 13) * 0.5 + Math.random() * 0.6) * (1 - g.weather.daylight * 0.7); }
    else this.fireLight.intensity = 0;
    this.nearFire = best && bd < 8 ? best : null;
    // trail cameras
    this._camT -= dt; if (this._camT <= 0 && this.cams.length && g.animals) { this._camT = 1.5; this.checkCams(); }
    // meat drops spoil and may get taken by scavengers far from the player
    for (const dr of this.drops) if (dr.stack.data?.fresh !== undefined) dr.stack.data.fresh = Math.max(0, dr.stack.data.fresh - gameHours * clamp((g.weather.temp + 2) / 10, 0.05, 3) * 1.2);
  }
  checkCams() {
    const g = this.game;
    for (const cam of this.cams) {
      if (g.time.total - cam.last < 25) continue;
      const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
      for (const a of g.animals.list) {
        if (a.dead || a.bird) continue; const dx = a.pos.x - cam.pos.x, dz = a.pos.z - cam.pos.z, d = Math.hypot(dx, dz);
        if (d > 24 || d < 2) continue; if ((dx * fx + dz * fz) / d < 0.75) continue;
        cam.last = g.time.total; cam.shots++; this.snap(cam, a); break;
      }
    }
  }
  snap(cam, a) {
    const g = this.game, R = g.renderer; const W = 320, H = 200;
    this.rt ||= new THREE.WebGLRenderTarget(W, H); this.pc ||= new THREE.PerspectiveCamera(52, W / H, 0.1, 400);
    const pc = this.pc; pc.position.copy(cam.pos); pc.lookAt(a.pos.x, a.pos.y + 0.8, a.pos.z);
    const night = g.weather.daylight < 0.25;
    const prevFog = g.scene.fog.density; R.setRenderTarget(this.rt); R.render(g.scene, pc); R.setRenderTarget(null);
    const buf = new Uint8Array(W * H * 4); R.readRenderTargetPixels(this.rt, 0, 0, W, H, buf);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); const img = x.createImageData(W, H);
    const exp = night ? 5 : 1.6;
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
      const si = ((H - 1 - yy) * W + xx) * 4, di = (yy * W + xx) * 4;
      let r = Math.pow(Math.min(1, buf[si] / 255 * exp), 1 / 2.2) * 255, gg = Math.pow(Math.min(1, buf[si + 1] / 255 * exp), 1 / 2.2) * 255, b = Math.pow(Math.min(1, buf[si + 2] / 255 * exp), 1 / 2.2) * 255;
      if (night) { const l = (r + gg + b) / 3 + 18; r = gg = b = l; }
      const n = (Math.random() - 0.5) * (night ? 30 : 10); img.data[di] = r + n; img.data[di + 1] = gg + n; img.data[di + 2] = b + n; img.data[di + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    x.fillStyle = 'rgba(0,0,0,.65)'; x.fillRect(0, H - 16, W, 16); x.fillStyle = '#fff'; x.font = '11px monospace';
    x.fillText(`${cam.name}  ${g.time.dateStr()}  ${g.time.clock()}  ${Math.round(g.weather.temp)}°C  ${night ? 'IR' : ''}`, 5, H - 4);
    const url = cv.toDataURL('image/jpeg', 0.72);
    const caption = `${cam.name} · ${a.label()} · ${g.time.dateStr()} ${g.time.clock()}`;
    this.photos.push({ img: url, caption, species: a.species, t: g.time.total }); if (this.photos.length > 24) this.photos.shift();
    g.jobs?.onPhoto(a.species);
    if (cam.pos.distanceTo(g.player.pos) < 400) g.ui.note(`📷 ${cam.name} captured: ${a.label()}`, 'info');
  }
  // ---------------------------------------------------------- save
  serialize() {
    return {
      fires: this.fires.filter((f) => !f.permanent && !f.fixed).map((f) => ({ p: f.pos.toArray(), fuel: f.fuel, lit: f.lit })),
      fixed: this.fires.filter((f) => f.permanent || f.fixed).map((f) => ({ fuel: f.fuel, lit: f.lit })),
      placed: this.placed.map((p) => ({ kind: p.kind, id: p.id, pos: p.pos.toArray(), yaw: p.yaw || 0, name: p.name })),
      cams: this.cams.map((c) => ({ id: c.id, pos: c.pos.toArray(), yaw: c.yaw, name: c.name })),
      drops: this.drops.map((d) => ({ s: d.stack, p: d.pos.toArray() })), photos: this.photos.slice(-12),
    };
  }
  clearDynamic() {
    const g = this.game;
    for (const pl of [...this.placed, ...this.cams]) { g.interact.remove(pl.mesh); pl.mesh.parent?.remove(pl.mesh); if (pl.col) g.physics.remove(pl.col); if (pl.st) { const i = g.stands.indexOf(pl.st); if (i >= 0) g.stands.splice(i, 1); } }
    for (const d of this.drops) { g.interact.remove(d.mesh); d.mesh.parent?.remove(d.mesh); }
    for (const f of this.fires.filter((f) => !f.permanent && !f.fixed)) { g.interact.remove(f.mesh); f.mesh.parent?.remove(f.mesh); }
    this.fires = this.fires.filter((f) => f.permanent || f.fixed); this.placed = []; this.cams = []; this.drops = []; this.decoys = [];
  }
  load(d) {
    const g = this.game; this.clearDynamic(); if (!d) return;
    const fixed = this.fires.filter((f) => f.permanent || f.fixed); (d.fixed || []).forEach((s, i) => { if (fixed[i]) { fixed[i].fuel = s.fuel; fixed[i].lit = s.lit; } });
    for (const f of d.fires || []) this.addFire(new THREE.Vector3().fromArray(f.p), false, !f.lit, f.fuel);
    for (const p of d.placed || []) {
      const v = new THREE.Vector3().fromArray(p.pos);
      if (p.kind === 'treestand') this.buildTreeStand(v.x, v.z, p.yaw, p.id);
      else if (p.kind === 'blind') this.buildBlind(v.x, v.z, p.yaw, p.id);
      else if (p.kind === 'tent') { const grp = this.tentMesh(); grp.position.copy(v); grp.rotation.y = p.yaw; this.group.add(grp); const pl = { kind: 'tent', id: p.id, mesh: grp, pos: v, yaw: p.yaw }; this.addPlaced(pl, grp, 'Tent: sleep [E]', () => g.survival.openSleep('tent')); pl.col = g.physics.addBox({ x: v.x, z: v.z, hx: 1.1, hz: 1.2, rot: p.yaw }); }
      else if (p.kind === 'decoys') { const grp = new THREE.Group(); grp.position.copy(v); for (let i = 0; i < 6; i++) { const m = makeItemModel('decoys_duck'); m.position.set(rand(-3, 3), 0, rand(-3, 3) - 3); grp.add(m); } this.group.add(grp); const pl = { kind: 'decoys', id: p.id, mesh: grp, pos: v }; this.decoys.push(pl); this.addPlaced(pl, grp, 'Your decoy spread'); }
    }
    for (const c of d.cams || []) { const m = makeItemModel('trail_cam'); m.position.fromArray(c.pos); m.rotation.y = c.yaw + Math.PI; this.group.add(m); const cam = { kind: 'trailcam', id: c.id, mesh: m, pos: m.position.clone(), yaw: c.yaw, name: c.name, last: -1e9, shots: 0 }; this.cams.push(cam); this.addPlaced(cam, m, `${cam.name}: check photos [E]`, () => g.ui.openInventory('photos')); }
    for (const dr of d.drops || []) this.drop(dr.s, new THREE.Vector3().fromArray(dr.p), true);
    this.photos = d.photos || [];
  }
}
