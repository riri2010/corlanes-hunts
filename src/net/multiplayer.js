// Co-op for Corlanes Hunts: simple peer-to-peer play. One player hosts and gets a 4-letter room code, friends join with it.
// You see each other walking around, in vehicles and in the plane, with name tags. Everything else (animals, money, weather,
// monsters hunting each of you show up on both screens as ghost copies. Money and animals stay your own, so it is a "hang out and explore together" mode. The browsers talk directly over WebRTC (PeerJS).
// PeerJS is only downloaded, and its free matchmaking server only contacted, when somebody presses Host or Join.
import * as THREE from 'three';
import { buildHuman, animateHuman } from '../entities/human.js';
import { lookFor, SLOTS } from '../entities/playerBody.js';
import { unpack } from '../data/looks.js';
import { buildModel, VEHICLES } from '../entities/vehicles.js';
import { buildPlaneModel } from '../entities/planeModel.js';
import { esc, damp } from '../core/utils.js';

const PEER_LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/+esm';
const PREFIX = 'corlanes-hunts-room-';
const SHIRTS = [0xc8302a, 0x2a6ad8, 0x3a9a4a, 0xd8a02a, 0x8a3ab0, 0xe8772e, 0x2aa8a8, 0xd84a8a];
const MON = ['bigfoot', 'yeti', 'wendigo', 'skinwalker', 'cocainebear', 'rougarou', 'elilbon', 'seamonster', 'ufo']; // monsters other players can see
const hashStr = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

function nameTag(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  x.font = '700 30px Barlow, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,.8)'; x.strokeText(text, 128, 32); x.fillStyle = '#fff'; x.fillText(text, 128, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); sp.scale.set(2.6, 0.65, 1); sp.renderOrder = 10; return sp;
}

// where a passenger sits: the mirrored seat, or behind the driver on single-seat ATVs
function passSeat(seat) { return Math.abs(seat.x) < 0.25 ? new THREE.Vector3(0, seat.y + 0.05, seat.z - 0.8) : new THREE.Vector3(-seat.x, seat.y, seat.z); }

class Remote {
  constructor(mp, id, name) {
    this.mp = mp; this.id = id; this.name = name; this.group = new THREE.Group(); this.group.visible = false; mp.game.scene.add(this.group);
    const h = hashStr(id);
    this.skin = [0xe2b394, 0xc89070, 0x8a5a3a, 0xf0c8a8][h % 4]; this.human = buildHuman({ skin: this.skin, hair: 0x4a3222, shirt: SHIRTS[h % SHIRTS.length], pants: [0x34445e, 0x3a3a3a, 0x5a4a32][(h >> 3) % 3], boots: 0x2a2218, cap: SHIRTS[(h >> 5) % SHIRTS.length] });
    this.group.add(this.human); this.tag = nameTag(name); this.group.add(this.tag); this.st = { speed: 0 };
    this.pos = new THREE.Vector3(); this.want = new THREE.Vector3(); this.yaw = 0; this.wantYaw = 0; this.veh = null; this.vkey = null; this.first = true; this.q = new THREE.Quaternion(); this.wantQ = new THREE.Quaternion(); this.speed = 0; this.vel = new THREE.Vector3(); this.lastT = 0;
  }
  apply(s) {
    this.rd = s.rd || null; this.mo = s.mo || null; this.moT = performance.now();
    const now = performance.now(); if (!this.first && this.raw) { const dtm = Math.min(0.4, Math.max(0.04, (now - this.lastT) / 1000)); const nv = new THREE.Vector3(s.x - this.raw.x, s.y - this.raw.y, s.z - this.raw.z).divideScalar(dtm); if (nv.length() > 90) nv.setLength(90); this.vel.multiplyScalar(0.4).addScaledVector(nv, 0.6); } this.lastT = now; (this.raw ||= new THREE.Vector3()).set(s.x, s.y, s.z);
    this.want.set(s.x, s.y, s.z); this.wantYaw = s.h; this.speed = s.sp || 0; if (this.first) { this.pos.copy(this.want); this.yaw = s.h; this.first = false; }
    this.low = !!s.cr; if (typeof s.of === 'string' && s.of !== this.of) this.dress(s.of);
    if (s.q) this.wantQ.fromArray(s.q); this.robot = !!s.rb;
    if (s.pv) this.setParked(s.pv); if (s.db) this.mp.game.derby?.watch(s.db); this.bull = !!s.bu; if (s.bu) this.mp.game.rodeo?.watch(s.bu);
    const key = s.v ? s.v + ':' + (s.vp ?? '') : null; if (key !== this.vkey) { this.vkey = key; this.setVehicle(s.v, s.vp); }
  }
  dress(sig) { // friends wear what they really have on
    this.of = sig; try { const v = sig.split('|'), old = this.human, L = unpack(v[SLOTS.length]), o = lookFor(Object.fromEntries(SLOTS.map((k, i) => [k, !v[i] || v[i] === '-' ? null : v[i]])), L), m = buildHuman(L.skin ? o : { ...o, skin: this.skin }); m.visible = old.visible; m.position.copy(old.position); m.rotation.copy(old.rotation); this.group.remove(old); this.group.add(m); this.human = m; } catch (e) { console.warn('outfit', e); }
  }
  setVehicle(kind, paint) {
    if (this.veh) { this.group.remove(this.veh.g); this.veh = null; }
    this.human.visible = true;
    if (!kind) return;
    let m = null; try { if (kind === 'plane') { const P = buildPlaneModel(); m = { g: P.root, wheels: [], seat: new THREE.Vector3(0.28, 0.1, -0.04), plane: true }; P.ring && (P.ring.visible = false); if (P.cabin) P.cabin.visible = true; } else if (VEHICLES[kind]) m = buildModel(VEHICLES[kind], paint ?? VEHICLES[kind].color); } catch (e) { m = null; }
    if (!m) return; m.cab = !!VEHICLES[kind]?.cab || kind === 'plane'; m.drop = VEHICLES[kind]?.type === 'horse' ? 1.34 : 1.25; this.veh = m; this.group.add(m.g); this.human.visible = !m.cab;
  }
  // the cars this player has left parked, so everyone sees them
  setParked(list) {
    this.parked ||= new Map(); const seen = new Set();
    for (const e of list) {
      const key = e.u; seen.add(key); let o = this.parked.get(key);
      if (!o || o.k !== e.k || o.p !== e.p) { if (o) this.mp.game.scene.remove(o.g); let m = null; try { if (VEHICLES[e.k]) m = buildModel(VEHICLES[e.k], e.p ?? VEHICLES[e.k].color); } catch (x) { m = null; } if (!m) continue; o = { k: e.k, p: e.p, g: m.g }; this.mp.game.scene.add(m.g); this.parked.set(key, o); }
      o.g.position.set(e.x, e.y, e.z); o.g.rotation.y = e.h;
    }
    for (const [key, o] of this.parked) if (!seen.has(key)) { this.mp.game.scene.remove(o.g); this.parked.delete(key); }
  }
  seatKind() { const k = this.vkey ? this.vkey.split(':')[0] : null; const d = k && VEHICLES[k]; return d && (d.cab || d.type === 'sxs' || d.type === 'atv' || (d.type === 'truck' && d.seats >= 2)) ? d : null; }
  // the monsters hunting this player, shown as ghost copies on everyone else's screen
  updateGhosts(dt, cam) {
    const g = this.mp.game; this.gh ||= {}; const seen = new Set(); const live = this.mo && performance.now() - this.moT < 800 ? this.mo : null;
    if (live) for (const [i, x, y, z, yaw, sp, ch, shape] of live) {
      const key = MON[i], src = key && g[key]; if (!src) continue; seen.add(key); let o = this.gh[key];
      if (!o) { try { o = this.gh[key] = { m: new src.constructor(g), pos: new THREE.Vector3(x, y, z), yaw }; } catch (e) { continue; } }
      o.want = [x, y, z, yaw, sp, shape]; o.chase = !!ch;
    }
    for (const [key, o] of Object.entries(this.gh)) {
      if (!seen.has(key)) { o.m.model.visible = false; o.m.hideGhost?.(); continue; }
      const [x, y, z, yaw, sp, shape] = o.want, k = Math.min(1, dt * 10); if (o.pos.distanceTo(new THREE.Vector3(x, y, z)) > 25) { o.pos.set(x, y, z); o.yaw = yaw; } else o.pos.lerp(new THREE.Vector3(x, y, z), k);
      let dy = yaw - o.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; o.yaw += dy * k;
      if (o.pos.distanceTo(cam.position) > 900) { o.m.model.visible = false; o.m.hideGhost?.(); continue; }
      const mine = g[key]; this.joinHunt(key, o, mine);
      if (mine.state !== 'gone' && (mine.model.visible || mine.disg)) { o.m.model.visible = false; o.m.hideGhost?.(); continue; } // my own copy of this monster is already out: don't draw two
      o.m.ghost(dt, o.pos.x, o.pos.y, o.pos.z, o.yaw, sp, shape);
    }
  }
  // a friend's monster that is charging and gets close to me notices me too: my own copy of it appears there and chases me
  joinHunt(key, o, mine) {
    const g = this.mp.game, p = g.player, now = performance.now(); if (!o.chase || mine.state !== 'gone' || (this.huntCool?.[key] || 0) > now) return;
    const me = p.vehicle ? p.vehicle.pos : p.pos; if (!g.playing || g.modal || p.interior || p.stand || me.distanceTo(o.pos) > 110) return;
    (this.huntCool ||= {})[key] = now + 60000;
    try { mine.appear(o.pos.clone()); mine.pos.copy(o.pos); mine.yaw = o.yaw; mine.model.visible = true; mine.startChase(key === 'bigfoot' ? false : 'mp'); g.ui.note(`${this.name}'s ${mine.lbl || key} spotted you too! RUN!`, 'bad'); } catch (e) { /* monster could not appear here */ }
  }
  update(dt, cam) {
    this.updateGhosts(dt, cam);
    if (this.parked) for (const o of this.parked.values()) o.g.visible = o.g.position.distanceTo(cam.position) < 500;
    if (this.rd) { // riding as a passenger in somebody's car: sit in the other seat (hidden inside closed cabs)
      const dr = this.mp.driverOf(this.rd); const d = dr ? dr.pos.distanceTo(cam.position) : 1e9; this.group.visible = !!dr && !dr.cab && d < 600 && d > 0.01; if (!this.group.visible) return;
      this.group.position.copy(dr.pos); this.group.rotation.set(0, 0, 0); const sp = passSeat(dr.seat).applyEuler(new THREE.Euler(0, dr.yaw, 0));
      this.human.visible = true; this.human.position.set(sp.x, sp.y - 1.25, sp.z); this.human.rotation.y = dr.yaw; this.st.sit = true; this.st.speed = 0; this.st.anim = this.rd ? null : 'drive'; animateHuman(this.human, this.st, dt); this.tag.visible = d < 160; this.tag.position.set(sp.x, sp.y + 0.7, sp.z); if (this.veh) { this.group.remove(this.veh.g); this.veh = null; this.vkey = null; } return;
    }
    const k = Math.min(1, dt * 12); const d = this.pos.distanceTo(cam.position); if (performance.now() - this.lastT < 400) this.want.addScaledVector(this.vel, dt); this.pos.lerp(this.want, k); // keeps gliding between 10 Hz updates
    let dy = this.wantYaw - this.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; this.yaw += dy * k;
    this.group.visible = d < 900 && d > 0.01; if (!this.group.visible) return;
    this.tag.visible = d < 160 && !(this.veh && this.veh.plane && d < 6); this.tag.position.set(0, this.veh ? (this.veh.cab ? 2.4 : 2.9) : 2.15, 0);
    if (this.veh) {
      const m = this.veh.g; if (this.veh.plane) { this.q.slerp(this.wantQ, k); m.position.set(0, 0, 0); m.quaternion.copy(this.q); this.group.position.copy(this.pos); this.group.rotation.set(0, 0, 0); this.tag.position.y = 3; }
      else { this.group.position.copy(this.pos); this.group.rotation.set(0, 0, 0); m.rotation.y = this.yaw; for (const w of this.veh.wheels) { w.spin.rotation.x += (this.speed / w.r) * dt; } const u = m.userData.tf; if (u) this.strideRobot(u, dt); }
      if (!this.veh.cab) { const sp = this.veh.seat.clone().applyEuler(new THREE.Euler(0, this.yaw, 0)); this.human.position.set(sp.x, sp.y - this.veh.drop, sp.z); this.human.rotation.y = this.yaw; this.st.sit = true; this.st.speed = 0; this.st.anim = this.rd ? null : 'drive'; animateHuman(this.human, this.st, dt); }
    } else { this.group.position.copy(this.pos); this.group.rotation.set(0, 0, 0); this.human.visible = !this.bull; this.human.position.set(0, 0, 0); this.human.rotation.y = this.yaw; this.st.sit = false; this.st.anim = null; this.st.crouch = damp(this.st.crouch || 0, this.low ? 1 : 0, 10, dt); this.st.speed = this.speed; animateHuman(this.human, this.st, dt); }
  }
  // a friend's Transformer: unfold into the robot when they do, and stride along with them
  strideRobot(u, dt) {
    this.rk = damp(this.rk || 0, this.robot ? 1 : 0, 3, dt); const k = this.rk, mv = Math.abs(this.speed), ph = (this.rph = (this.rph || 0) + dt * mv * 0.42), a = Math.min(1, mv / 6);
    u.car.visible = k < 0.97; u.car.scale.setScalar(Math.max(0.02, 1 - k)); u.bot.visible = k > 0.03; u.bot.scale.setScalar(Math.max(0.05, k > 0.97 ? 1 : k)); u.bot.position.y = Math.abs(Math.sin(ph)) * 0.22 * a; u.bot.rotation.z = Math.sin(ph) * 0.05 * a; u.bot.rotation.x = Math.min(1, mv / 17) * 0.14; if (this.tag) this.tag.position.y = 2.4 + k * 6.4;
  }
  dispose() { for (const o of Object.values(this.gh || {})) { this.mp.game.scene.remove(o.m.model); o.m.hideGhost?.(); } this.gh = null; for (const o of this.parked?.values() || []) this.mp.game.scene.remove(o.g); this.parked = null; this.mp.game.scene.remove(this.group); this.group.traverse((o) => { o.geometry?.dispose?.(); if (o.material?.map) o.material.map.dispose?.(); }); }
}

export class Multiplayer {
  constructor(game) {
    this.game = game; this.peer = null; this.conns = new Map(); this.remotes = new Map(); this.role = null; this.code = ''; this.status = 'Not connected'; this.t = 0; this.name = localStorage.getItem('ch_mpname') || 'Hunter' + (100 + Math.floor(Math.random() * 900)); this.myId = '';
  }
  get active() { return !!this.role; }
  setStatus(s) { this.status = s; const el = document.getElementById('mpStatus'); if (el) el.textContent = s; }
  async lib() { if (!this._lib) { const m = await import(/* @vite-ignore */ PEER_LIB); this._lib = m.Peer || m.default?.Peer || m.default; } return this._lib; }

  async hostGame() {
    if (this.active) return; this.setStatus('Starting…');
    try {
      const Peer = await this.lib();
      for (let tries = 0; tries < 5; tries++) {
        const code = Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
        const ok = await new Promise((res) => { const p = new Peer(PREFIX + code); p.on('open', () => { this.peer = p; res(true); }); p.on('error', (e) => { try { p.destroy(); } catch (x) {} res(e.type === 'unavailable-id' ? false : e); }); });
        if (ok === true) { this.code = code; break; } if (ok !== false) throw ok;
      }
      if (!this.peer) throw new Error('Could not get a room code. Try again.');
      this.role = 'host'; this.myId = 'host'; this.peer.on('connection', (c) => this.accept(c)); this.peer.on('error', (e) => this.setStatus('Network error: ' + (e.type || e.message)));
      this.setStatus(`Hosting room ${this.code}. Tell your friends this code.`); this.game.ui.note(`Multiplayer room ${this.code} is open!`, 'good'); this.refreshUI();
    } catch (e) { this.leave(); this.setStatus('Could not start: ' + (e?.type || e?.message || e)); }
  }
  async join(code) {
    if (this.active) return; code = String(code || '').trim().toUpperCase(); if (code.length < 3) { this.setStatus('Type the room code first.'); return; } this.setStatus('Connecting…');
    try {
      const Peer = await this.lib(); const p = new Peer(); this.peer = p;
      await new Promise((res, rej) => { p.on('open', res); p.on('error', rej); });
      this.myId = p.id; const c = p.connect(PREFIX + code, { reliable: false, serialization: 'json' });
      await new Promise((res, rej) => { const to = setTimeout(() => rej(new Error('No room with that code (or it timed out).')), 12000); c.on('open', () => { clearTimeout(to); res(); }); c.on('error', rej); p.on('error', (e) => { clearTimeout(to); rej(e); }); });
      this.role = 'client'; this.code = code; this.hostConn = c; c.on('data', (d) => this.onData(d, null)); c.on('close', () => { this.game.ui.note('The host left the game.', 'bad'); this.leave(); });
      c.send({ k: 'hi', id: this.myId, name: this.name }); this.setStatus(`Connected to room ${code}.`); this.game.ui.note(`Joined room ${code}!`, 'good'); this.refreshUI();
    } catch (e) { this.leave(); this.setStatus('Could not join: ' + (e?.type === 'peer-unavailable' ? 'no room with that code.' : e?.message || e?.type || e)); }
  }
  accept(c) {
    c.on('open', () => { this.conns.set(c.peer, c); c.on('data', (d) => this.onData(d, c)); c.on('close', () => { this.conns.delete(c.peer); this.drop(c.peer); this.broadcast({ k: 'bye', id: c.peer }, c.peer); }); this.refreshUI(); });
  }
  broadcast(msg, except) { for (const [id, c] of this.conns) if (id !== except && c.open) try { c.send(msg); } catch (e) {} }
  drop(id) { const r = this.remotes.get(id); if (r) { this.game.ui.note(`${r.name} left.`, 'info'); r.dispose(); this.remotes.delete(id); } this.refreshUI(); }
  onData(d, from) {
    if (!d || !d.k) return;
    if (d.k === 'hi') { if (!this.remotes.has(d.id)) { this.remotes.set(d.id, new Remote(this, d.id, String(d.name || 'Hunter').slice(0, 16))); this.game.ui.note(`${String(d.name || 'Hunter').slice(0, 16)} joined.`, 'good'); this.refreshUI(); } if (this.role === 'host') { this.broadcast(d, d.id); for (const [id, r] of this.remotes) if (id !== d.id) try { from.send({ k: 'hi', id, name: r.name }); } catch (e) {} try { from.send({ k: 'hi', id: 'host', name: this.name }); from.send(this.world()); } catch (e) {} } }
    else if (d.k === 's') { let r = this.remotes.get(d.id); if (!r) { r = new Remote(this, d.id, String(d.n || 'Hunter').slice(0, 16)); this.remotes.set(d.id, r); } r.apply(d); if (this.role === 'host') this.broadcast(d, d.id); }
    else if (d.k === 'w' && this.role === 'client') this.applyWorld(d);
    else if (d.k === 'bye') this.drop(d.id);
  }
  // the host decides the time of day and the weather, everyone else follows
  world() { const g = this.game; return { k: 'w', t: +g.time.total.toFixed(2), y: g.time.year, w: g.weather.type, d: +g.weather.windDir.toFixed(2) }; }
  applyWorld(d) {
    const g = this.game; if (typeof d.t === 'number' && Math.abs(g.time.total - d.t) > 1.5) { g.time.total = d.t; g.time.year = d.y || g.time.year; }
    const W = g.weather; if (d.w && d.w !== this.lastW) { this.lastW = d.w; W.setType(d.w); } if (d.w) W.lockedType = d.w; if (typeof d.d === 'number') W.windDir = d.d; this.synced = true;
  }
  leave() {
    if (this.synced) { this.synced = false; this.lastW = null; if (this.game.weather.lockedType) this.game.weather.lockedType = null; }
    if (this.riding && this.game.player.stand === this.rideStand) { this.game.player.stand = null; this.game.player.stance = 'stand'; } this.riding = null; this.hint?.(''); for (const r of this.remotes.values()) r.dispose(); this.remotes.clear(); for (const c of this.conns.values()) try { c.close(); } catch (e) {} this.conns.clear(); try { this.hostConn?.close(); } catch (e) {} this.hostConn = null; try { this.peer?.destroy(); } catch (e) {} this.peer = null; const was = this.role; this.role = null; this.code = ''; this.setStatus('Not connected'); if (was) this.refreshUI();
  }
  mine() {
    const g = this.game, p = g.player, v = p.vehicle, pl = g.plane; const pos = v ? v.pos : p.pos; const s = { k: 's', id: this.role === 'host' ? 'host' : this.myId, n: this.name, x: +pos.x.toFixed(2), y: +pos.y.toFixed(2), z: +pos.z.toFixed(2), h: +(((v ? (v.isPlane ? v.yaw : v.yaw) : p.yaw + Math.PI)).toFixed(3)), sp: +(v ? Math.abs(v.speed || 0) : p.speed || 0).toFixed(2) };
    s.of = g.playerBody?.outfitSig(); if (!v && p.stance !== 'stand') s.cr = 1; if (this.riding) s.rd = this.riding; if (g.rodeo?.on) s.bu = g.rodeo.share();
    const mo = []; MON.forEach((k, i) => { const m = g[k]; if (!m || !m.model || m.state === 'gone') return; if (m.disg) { mo.push([i, +m.pos.x.toFixed(1), +m.pos.y.toFixed(1), +m.pos.z.toFixed(1), +m.yaw.toFixed(2), +(m.st?.speed || 0).toFixed(1), 0, m.guiseN]); return; } if (!m.model.visible) return; if (m.share) { mo.push([i, ...m.share().map((n) => +n.toFixed(2)), m.state === 'chase' ? 1 : 0]); return; } const q = m.model.position; mo.push([i, +q.x.toFixed(1), +q.y.toFixed(1), +q.z.toFixed(1), +m.model.rotation.y.toFixed(2), +(m.st?.speed || 0).toFixed(1), m.state === 'chase' ? 1 : 0]); }); if (mo.length) s.mo = mo;
    this.pvT = (this.pvT || 0) - 1; if (this.pvT <= 0 || !this.pvLast) { this.pvT = 5; const list = []; for (const o of g.vehicles?.owned() || []) { if (o === v || o.test || o.display) continue; if (!VEHICLES[o.kind]) continue; list.push({ u: o.uid, k: o.kind, p: o.paint, x: +o.pos.x.toFixed(2), y: +o.pos.y.toFixed(2), z: +o.pos.z.toFixed(2), h: +o.yaw.toFixed(3) }); if (list.length >= 40) break; } this.pvLast = list; s.pv = list; }
    if (v) { if (v.isPlane) { s.v = 'plane'; s.q = [v.q.x, v.q.y, v.q.z, v.q.w].map((n) => +n.toFixed(4)); s.y = +(pos.y).toFixed(2); } else { s.v = v.kind; s.vp = v.paint; if (v.robot || v.tf) s.rb = 1; if (v.derby && g.derby.on) s.db = g.derby.share(); } } return s;
  }
  // who is driving (or has driven off in) the car with this player id? {pos, yaw, seat, cab} or null
  driverOf(id) {
    const g = this.game, v = g.player.vehicle;
    if (id === (this.role === 'host' ? 'host' : this.myId)) return v && !v.isPlane && v.seat && !v.isHorse && !v.isBoat && v.def.type !== 'bike' && v.def.type !== 'sled' ? { pos: v.pos, yaw: v.yaw, seat: v.seat, cab: !!v.def.cab } : null;
    const r = this.remotes.get(id); if (!r || !r.veh || r.veh.plane || !r.seatKind()) return null; return { pos: r.pos, yaw: r.yaw, seat: r.veh.seat, cab: !!r.veh.cab };
  }
  hint(text) { let el = this._hint; if (!el) { el = this._hint = document.createElement('div'); el.style.cssText = 'position:fixed;left:50%;bottom:22%;transform:translateX(-50%);z-index:30;padding:8px 14px;border-radius:8px;background:rgba(0,0,0,.65);color:#fff;font:600 18px Barlow,sans-serif;pointer-events:none;display:none'; document.body.appendChild(el); } el.style.display = text ? 'block' : 'none'; if (text) el.innerHTML = text; }
  // sharing a car: walk up to another player's car and press G to sit in the passenger seat, E to get out
  rideUpdate(dt) {
    const g = this.game, p = g.player, inp = g.input; if (!g.playing || g.modal) { this.hint(''); return; }
    if (this.riding) {
      const dr = this.driverOf(this.riding), nm = this.remotes.get(this.riding)?.name || 'the driver';
      if (!dr || p.vehicle || p.stand !== this.rideStand) { this.stopRide(dr && !p.vehicle && p.stand !== this.rideStand ? null : dr ? null : `${nm} stopped. You get out.`, true); return; }
      this.seatPlayer(dr); this.hint(`Riding with ${esc(nm)} · press <b>E</b> to get out`); if (inp.hit('KeyE')) this.stopRide(); return;
    }
    if (p.vehicle || p.interior) { this.hint(''); return; }
    let best = null, bd = 6; for (const r of this.remotes.values()) { if (r.rd || !r.seatKind()) continue; const dr = this.driverOf(r.id); if (!dr) continue; const d = Math.hypot(dr.pos.x - p.pos.x, dr.pos.z - p.pos.z); if (d < bd && ![...this.remotes.values()].some((o) => o.rd === r.id)) { bd = d; best = r; } }
    if (best && best.speed < 14) { this.hint(`Press <b>G</b> to ride with ${esc(best.name)}`); if (inp.hit('KeyG')) { this.startRide(best); g.ui.note(`You hop in with ${best.name}.`, 'good'); g.audio?.door?.(false); } } else this.hint('');
  }
  // sit the player in the passenger seat like a hunting-stand seat: no walking, the camera is glued to the seat
  seatPlayer(dr) {
    const g = this.game, p = g.player, st = this.rideStand; const sp = passSeat(dr.seat).applyEuler(new THREE.Euler(0, dr.yaw, 0)); const side = new THREE.Vector3(-(dr.seat.x < 0 ? -3.2 : 3.2), 0, 0).applyEuler(new THREE.Euler(0, dr.yaw, 0));
    st.seat.set(dr.pos.x + sp.x, dr.pos.y + dr.seat.y - 0.6, dr.pos.z + sp.z); st.exit.set(dr.pos.x + side.x, 0, dr.pos.z + side.z); st.eye = 0.6;
    p.pos.copy(st.seat); p.vel.set(0, 0, 0); p.speed = 0; p.updateCamera(0);
  }
  startRide(r) { const p = this.game.player, dr = this.driverOf(r.id); if (!dr) return; this.riding = r.id; this.rideStand = { seat: new THREE.Vector3(), exit: new THREE.Vector3(), eye: 0.6, ride: true }; p.stand = this.rideStand; p.stance = 'crouch'; this.seatPlayer(dr); }
  stopRide(msg, already) {
    const g = this.game, p = g.player; if (!this.riding) return; const dr = this.driverOf(this.riding); this.riding = null; this.hint(''); if (p.stand === this.rideStand) p.stand = null; this.rideStand = null; p.stance = 'stand';
    if (dr && !already) { const side = new THREE.Vector3(-(dr.seat.x < 0 ? -3.2 : 3.2), 0, 0).applyEuler(new THREE.Euler(0, dr.yaw, 0)); p.teleport(dr.pos.x + side.x, dr.pos.z + side.z, p.yaw); g.audio?.door?.(true); }
    else if (!dr && !p.vehicle) p.teleport(p.pos.x, p.pos.z);
    if (msg) g.ui.note(msg, 'info');
  }
  update(dt) {
    if (!this.active) return; const g = this.game; for (const r of this.remotes.values()) r.update(dt, g.camera); this.rideUpdate(dt);
    if (this.role === 'host') { this.wt = (this.wt || 0) - dt; if (this.wt <= 0 && this.conns.size) { this.wt = 2; this.broadcast(this.world()); } }
    this.t -= dt; if (this.t > 0 || !g.playing) return; this.t = 0.1; const s = this.mine();
    if (this.role === 'host') this.broadcast(s); else if (this.hostConn?.open) try { this.hostConn.send(s); } catch (e) {}
  }
  refreshUI() { const el = document.getElementById('mpList'); if (el) el.innerHTML = this.listHTML(); const b = document.getElementById('mpBtns'); if (b) b.innerHTML = this.btnHTML(); this.bind(document.getElementById('mpBox')); }
  listHTML() { return this.active ? `<div class="sec">PLAYERS</div><div class="list"><div class="row"><div><b>${esc(this.name)}</b> (you)</div></div>${[...this.remotes.values()].map((r) => `<div class="row"><div><b>${esc(r.name)}</b></div></div>`).join('')}</div>` : ''; }
  btnHTML() { return this.active ? '<button data-mpleave class="primary">Leave game</button>' : '<button data-mphost class="primary">Host a game</button><div style="display:flex;gap:6px;margin-top:8px"><input id="mpCode" maxlength="6" placeholder="ROOM CODE" style="text-transform:uppercase;flex:1"><button data-mpjoin>Join</button></div>'; }
  bind(box) {
    if (!box) return; const q = (s) => box.querySelector(s);
    const nm = q('#mpName'); if (nm) nm.onchange = () => { this.name = (nm.value || 'Hunter').trim().slice(0, 16) || 'Hunter'; localStorage.setItem('ch_mpname', this.name); };
    q('[data-mphost]')?.addEventListener('click', () => { nm?.onchange?.(); this.hostGame(); }); q('[data-mpjoin]')?.addEventListener('click', () => { nm?.onchange?.(); this.join(q('#mpCode')?.value); }); q('[data-mpleave]')?.addEventListener('click', () => { this.leave(); });
  }
  openPanel() {
    const g = this.game; g.ui.panel(`<div class="pbox" id="mpBox" style="width:min(460px,94vw)"><div class="phead"><h2>🌐 Multiplayer</h2><span class="muted">Co-op with friends</span></div><div class="pbody"><p class="muted" style="margin:0 0 10px">One person hosts and shares the 4-letter code, everyone else joins with it. You see each other walking, driving and flying. The host's time of day and weather are shared. Animals and money stay your own.</p><div class="kv" style="align-items:center;row-gap:8px"><span>Your name</span><input id="mpName" maxlength="16" value="${esc(this.name)}"></div><p id="mpStatus" class="muted" style="margin:10px 0">${esc(this.status)}</p><div id="mpBtns">${this.btnHTML()}</div><div id="mpList">${this.listHTML()}</div></div><div class="pfoot"><button data-close>Close</button></div></div>`, (el) => this.bind(el.querySelector('#mpBox')));
  }
}
