// Bull riding at the Rowdy Rodeo. Pick a bull and hang on for eight seconds: A and D lean, Space holds on tight, W waves your hat for points.
// Every second after the horn pays extra, and E lets you hop off safely. You can't get hurt out here, only dusty.
//   the ride:  bal is how far you've slipped (-1 left .. 1 right), slip how fast. A spin throws you to the outside, so you lean into it.
//              |bal| = 1 and you're off. grip is how much squeeze is left in your hands
//   the bull:  ph runs through one buck (0..1): rear up, leap, land on the front feet with the back feet kicked out. nx is the move
//              it does next, called out on screen `warn` seconds before. A big buck knocks you loose unless Space is down when it leaps
//   prizes:    a bronze, silver or gold buckle for each bull, and the champion's purse for riding all four
import * as THREE from 'three';
import { buildQuadruped, animateRig } from '../entities/quadruped.js';
import { buildHuman, animateHuman, reachTo } from '../entities/human.js';
import { lookFor } from '../entities/playerBody.js';
import { Shopkeeper } from '../entities/npc.js';
import { Derby } from './derby.js';
import { ITEMS } from '../data/items.js';
import { buckleIcon, buckleRound } from '../data/buckles.js';
import { buildRodeoSite, HX, HZ } from '../world/rodeoSite.js';
import { clamp, damp, lerp, wrapAngle, rand, pick, fmtMoney, esc, smoothstep } from '../core/utils.js';

export const BULLS = [
  { name: 'Buttercup', coat: 'cream', size: 1.0, horn: 0.75, fee: 50, prize: 400, pts: 34, shove: 1.15, pull: 0.45, spin: 0.9, beat: 0.86, warn: 1.25, big: 0.2, level: 'Easy', desc: 'Big softie. Mostly wants a snack.' },
  { name: 'Dump Truck', coat: 'redangus', size: 1.14, horn: 0.9, fee: 150, prize: 1200, pts: 40, shove: 1.8, pull: 0.85, spin: 1.5, beat: 0.78, warn: 1.05, big: 0.3, level: 'Medium', desc: 'A thousand kilos and no brakes.' },
  { name: 'Cyclone', coat: 'brindle', size: 1.08, horn: 1.05, fee: 400, prize: 3000, pts: 45, shove: 2.5, pull: 1.25, spin: 2.7, beat: 0.7, warn: 0.85, big: 0.28, level: 'Hard', desc: 'Spins until you forget your own name.' },
  { name: 'Nightmare', coat: 'dark', size: 1.24, horn: 1.3, fee: 1000, prize: 8000, pts: 50, shove: 3.3, pull: 1.8, spin: 3.1, beat: 0.62, warn: 0.7, big: 0.38, level: 'Crazy', desc: 'Hardly anybody has ever made it to the horn.' },
];
const OFF = ['And DOWN he goes! No, wait, they\'re up! They\'re okay!', 'That bull just filed a complaint!', 'Ooooh, right in the sand!', 'And the bull wins this one, folks!', 'Somebody get that cowboy a broom!'];
const MID = [[3, 'Three seconds! Look at them go!'], [5, 'Five! The crowd is on its feet!'], [6.6, 'Hang on! HANG ON!']];
const BUCKLE = [['🥉', 'Bronze', 0, '#d08a4a'], ['🥈', 'Silver', 0.55, '#d4dae0'], ['🥇', 'Gold', 0.8, '#ffc83a']], CHAMP = 15000; // what share of the rider's 50 points each one takes
const PRIZE = ['buckle_rodeo_bronze', 'buckle_rodeo_silver', 'buckle_rodeo_gold'];
const buckle = (i, s) => (s ? ((s - BULLS[i].pts) / 50 >= 0.8 ? 3 : (s - BULLS[i].pts) / 50 >= 0.55 ? 2 : 1) : 0);
const hump = (x, a, b, c) => smoothstep(a, b, x) * (1 - smoothstep(b, c, x));
const V3 = THREE.Vector3, _v = new V3(), _w = new V3(), _q = new THREE.Quaternion(), POLE = [new V3(-0.8, -0.2, -0.6), new V3(0.8, -0.2, -0.6)];

// the shape is the farm cow's, so smooth the udder up into the belly and colour it like the hide around it (on a copy)
function makeBull(m) {
  const skins = []; m.traverse((o) => { if (o.isSkinnedMesh) skins.push(o); }); const G = skins[0].geometry, P = G.attributes.position.clone(), C = G.attributes.color.clone(), N = G.attributes.normal.clone(), S = G.attributes.skinIndex, line = (z) => 0.6 + Math.max(0, -z) * 0.235, fix = []; let near = 0, nd = 9;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (S.getX(i)) continue; const e = Math.hypot(x, y - 0.6, z - 0.1); if (e < nd) { nd = e; near = i; } if (Math.abs(x) < 0.24 && z > -0.74 && z < -0.02 && y < line(z) + 0.02) fix.push(i); }
  for (const i of fix) { const l = line(P.getZ(i)) + Math.abs(P.getX(i)) * 0.12; P.setY(i, l + (P.getY(i) - l) * 0.06); C.setXYZ(i, C.getX(near), C.getY(near), C.getZ(near)); N.setXYZ(i, 0, -1, 0); }
  for (const q of skins) { const g = q.geometry, k = g.clone(); k.boundingSphere = g.boundingSphere; if (g.instanceCount !== undefined) k.instanceCount = g.instanceCount; k.setAttribute('position', P); k.setAttribute('color', C); k.setAttribute('normal', N); q.geometry = k; }
}

export class Rodeo {
  constructor(game) { this.game = game; this.on = false; this.pickI = 0; this.excite = 0; this.site = buildRodeoSite(game, game.world); if (this.site) game.rodeoSite = this.site; }
  init() {
    const g = this.game, S = this.site; if (!S) return;
    const rope = new THREE.MeshStandardMaterial({ color: 0xd8c08a, roughness: 1 }), pad = new THREE.MeshStandardMaterial({ color: 0x5a3018, roughness: 0.8 }), hornM = new THREE.MeshStandardMaterial({ color: 0xe6dcc0, roughness: 0.45 }), bell = new THREE.MeshStandardMaterial({ color: 0xc89a3a, roughness: 0.35, metalness: 0.8 });
    this.bulls = BULLS.map((d, i) => {
      const m = buildQuadruped({ kind: 'cow', coat: d.coat }), r = m.userData.rig; makeBull(m); m.scale.setScalar(d.size); m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); g.scene.add(m);
      for (const s of [-1, 1]) { const e = r.ears.find((q) => q.userData.side === s).position, k = d.horn, c = new THREE.CatmullRomCurve3([[0, 0, 0], [0.13, 0.015, 0.01], [0.25, 0.07, 0.05], [0.31, 0.19, 0.1], [0.3, 0.3, 0.12]].map(([x, y, z]) => new V3(x * s * k, y * k, z * k))), geo = new THREE.TubeGeometry(c, 16, 0.036, 8), P = geo.attributes.position; for (let j = 0; j <= 16; j++) { c.getPointAt(j / 16, _v); const q = 1 - 0.86 * (j / 16) ** 1.3; for (let n = 0; n <= 8; n++) { const a = j * 9 + n; _w.fromBufferAttribute(P, a).sub(_v).multiplyScalar(q).add(_v); P.setXYZ(a, _w.x, _w.y, _w.z); } } geo.computeVertexNormals(); const h = new THREE.Mesh(geo, hornM); h.position.set(e.x * 0.55, e.y + 0.05, e.z); h.castShadow = true; r.head.add(h); }
      const z = (r.ropeZ = r.L * 0.16), ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.022, 8, 30), rope); ring.scale.set(r.W * 1.1, r.G * 1.04, 1.6); ring.position.set(0, r.info.back - r.G * 1.02, z); r.body.add(ring); // the bull rope, with a pad on top and a bell underneath
      const p = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), pad); p.scale.set(0.15, 0.03, 0.1); p.position.set(0, r.info.back + 0.015, z); r.body.add(p); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.065, 0.11, 10), bell); b.position.set(0, r.info.back - r.G * 2.12, z); r.body.add(b);
      const o = { i, d, m, r, st: { headDown: 0 }, pos: S.chutes[i].clone(), home: S.chutes[i], yaw: Math.PI, ph: 0, amp: 0, rate: 0, v: 0, y: 0, gate: 0, move: 0, moveT: 0, kickW: 1 };
      g.interact.add(m, { prompt: () => (this.on || this.seen ? null : `${d.name} (${d.level}): ride this bull [E]`), action: () => { if (!this.on && !this.seen) { this.pickI = i; this.openMenu(); } }, range: 5, size: 3 }); this.pose(o, 0.01); return o;
    });
    this.makeCrowd(); this.makeSmoke(); this.dress();
    this.dusty = new Shopkeeper(g, 'Dusty', { skin: 0xc89070, shirt: 0x1f6f78, vest: 0x5a3018, pants: 0x34445e, boots: 0x4a2a16, hair: 0x8a8a86, beard: 0x9a9a94, hat: 0xd8c08a, hatBand: 0x5a3018, tag: 'DUSTY' }, S.booth, S.boothYaw, { greetRange: 9, idle: ['wipe', null, 'reach'], action: () => this.openMenu(), hello: ['Howdy! You look like somebody who can hang on for eight seconds!', 'Welcome to the Rowdy Rodeo! The bulls are extra grumpy today.'], lines: ['Lean the way he spins. That is the whole trick.', 'When he winds up for a big one, squeeze tight with Space!', 'Wave your hat and the judges go wild.', 'Ride all four and I will hand you the champion purse myself.', 'Start with Buttercup. Everybody starts with Buttercup.'] });
    // Pickles the rodeo clown, who keeps the bulls busy when somebody comes off
    const cl = (this.clown = buildHuman({ skin: 0xf0d8c8, shirtTex: 'plaid', shirt: 0xf0b020, shirt2: 0xb8241a, pants: 0x2a62b8, boots: 0xb8241a, hair: 0xe8641a, hat: 0x3a8a4a, hatBand: 0xf0b020, wide: 1.1 })); const nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd81a1a, roughness: 0.4 })); nose.position.set(0, 0.0, 0.125); cl.userData.h.head.add(nose); g.scene.add(cl); this.cl = { pos: S.clown.clone(), yaw: 1.2, st: { speed: 0 } };
    const hud = (this.hud = document.createElement('div')); hud.id = 'rodeoHud'; hud.style.display = 'none';
    hud.innerHTML = '<div class="edge" data-x></div><div class="top"><span data-n></span><b data-t></b><span data-s></span></div><div class="call" data-c></div><div class="low"><div class="pop" data-p></div><div class="lean"><b data-a>A</b><div class="bar"><i data-m></i></div><b data-d>D</b></div><div class="grip"><b data-k>SPACE</b><span>Hold on tight</span><div><i data-g></i></div></div><small data-h></small></div>'; document.body.appendChild(hud); this.el = Object.fromEntries([...'xntscpamdkgh'].map((k) => [k, hud.querySelector(`[data-${k}]`)]));
    const big = (this.big = document.createElement('div')); big.style.cssText = 'position:fixed;left:50%;top:42%;transform:translate(-50%,-50%);z-index:12;display:none;pointer-events:none;color:#ffc02a;font:800 120px Impact,"Barlow Condensed",sans-serif;text-shadow:0 5px 0 #000,0 0 26px rgba(0,0,0,.7);text-align:center;white-space:nowrap'; document.body.appendChild(big);
  }
  // the rider wears your clothes; built again only when they change
  dress() {
    const g = this.game, sig = g.playerBody?.outfitSig() || '-'; if (this.rider && sig === this.sig) return; this.sig = sig; this.rider?.removeFromParent();
    const h = (this.rider = buildHuman(lookFor(g.inventory?.slots || {}, g.stats?.look))); h.traverse((o) => { if (o.isMesh) o.castShadow = true; }); h.visible = false; g.scene.add(h); this.rst = { sit: true };
  }

  // ---------------------------------------------------------------- signing up
  openMenu() {
    const g = this.game; if (this.on || g.player.vehicle || g.player.held || g.ui.isOpen()) return; this.hand(); if (this.seen) { g.ui.note("Somebody's riding right now! Grab a seat and watch, then sign up.", 'info'); return; }
    let i = this.pickI; const R = g.stats?.rodeo || {}, best = R.best || {};
    const html = () => `<div class="pbox" style="width:min(720px,95vw)"><div class="phead"><h2>Rowdy Rodeo · Bull Riding</h2><span class="muted">Dusty · ${R.made ? `${R.made} full ride${R.made > 1 ? 's' : ''} so far` : 'no full rides yet'} · ${esc(g.economy.label())}</span></div><div class="pbody"><p>Stay on for <b>8 seconds</b> and you win the prize. Lean with <b>A</b> and <b>D</b> the way he spins, and hold <b>Space</b> when he does a <b>big buck</b>. Hold <b>W</b> to wave your hat for more points, but it's harder to hang on. You can't get hurt.</p><p>${R.champ ? '🏆 <b>You are the Rowdy Rodeo champion!</b>' : `Ride all four bulls to win the <b>champion's purse: ${fmtMoney(CHAMP)}</b>. You've done ${BULLS.filter((_, k) => best[k]?.s).length} of 4.`}</p><div class="sec">PICK YOUR BULL</div><div class="list">${BULLS.map((b, k) => `<div class="row" style="${k === i ? 'outline:2px solid #f0a020' : ''}"><div><b>${b.name} <span class="muted">· ${b.level}</span>${buckle(k, best[k]?.s) ? ` ${BUCKLE[buckle(k, best[k].s) - 1][0]}` : ''}</b><small>${b.desc} Costs ${fmtMoney(b.fee)}, prize is ${fmtMoney(b.prize)}.${best[k] ? ` Your best: ${best[k].t.toFixed(1)} s${best[k].s ? `, ${best[k].s} points` : ''}.` : ''}</small></div><button data-bull="${k}">${k === i ? 'Picked' : 'Pick'}</button></div>`).join('')}</div></div><div class="pfoot"><button data-close>Not today</button><button class="primary" data-go>Ride ${BULLS[i].name} (${fmtMoney(BULLS[i].fee)})</button></div></div>`;
    const bind = (el) => { el.querySelectorAll('[data-bull]').forEach((b) => (b.onclick = () => { i = +b.dataset.bull; g.audio?.click(); el.innerHTML = html(); bind(el); })); el.querySelector('[data-close]').onclick = () => g.ui.close(); el.querySelector('[data-go]').onclick = () => { if (!g.economy.spend(BULLS[i].fee, 'Rodeo entry')) return; g.ui.close(); this.start(i); }; };
    g.ui.panel(html(), bind);
  }

  // ---------------------------------------------------------------- a ride
  start(i, again) {
    const g = this.game; if (this.on || this.starting) return; this.pickI = i; this.starting = true; g.ui.fade(1);
    setTimeout(() => {
      this.starting = false; g.ui.fade(0); if (g.player.vehicle || g.player.held || !g.playing) return; this.dress(); for (const b of this.bulls) this.stall(b); const b = (this.bull = this.bulls[i]), p = g.player;
      Object.assign(this, { on: true, mode: 'ride', t: again ? -2.4 : -3.99, bal: 0, slip: 0, sum: 0, wave: 0, n: 0, made: false, score: 0, extra: 0, air: 0, camYaw: Math.PI, camP: null, camT: null, atGate: true, first: g.camMode === 0 && this.first, gust: 0, gustT: 1, slow: 0, grip: 1, squeeze: 0, style: 0, bigs: 0, held: 0, said: 0, popT: 0, shake: 0 });
      p.stand = null; p.stance = 'stand'; p.vel.set(0, 0, 0); this.hold = p.held = { pos: b.pos.clone(), home: this.site.spot.clone() }; const H = g.hunting; if (H) { H.aiming = H.binos = false; H.aimT = 0; if (H.vm) H.vm.visible = false; } g.ui.setPrompt(null);
      this.mount(b); document.body.classList.add('rodeo'); this.hud.style.display = 'block'; this.el.n.textContent = b.d.name; this.el.h.innerHTML = 'Lean the way he spins · <b>W</b> waves your hat for points · <b>V</b> view'; this.site.write(b.d.name.toUpperCase(), 'READY'); g.ui.subtitle(`Announcer: Next up, on ${b.d.name}... it's YOU! Good luck!`, 3.5); g.audio?.animal('moo', b.pos, 0.9); this.cheer(0.6);
    }, 420);
  }
  mount(b) { const h = this.rider, k = 1 / b.d.size; b.r.body.add(h); h.scale.setScalar(k); h.position.set(0, b.r.info.back - 0.42 * k, b.r.ropeZ - 0.2); h.rotation.set(0, 0, 0); h.visible = true; this.rst = { sit: true }; }
  stall(b) { b.pos.copy(b.home); b.yaw = Math.PI; b.ph = b.amp = b.rate = b.v = b.y = 0; b.gate = 0; b.loose = 0; b.big = b.w = b.wv = 0; b.nx = null; b.bigPend = b.bigOn = false; }
  throwOff() {
    const g = this.game, b = this.bull, h = this.rider, s = Math.sign(this.bal) || 1; this.mode = 'fly'; this.flyT = 0; this.score = this.made ? this.score : 0; h.updateWorldMatrix(true, false); h.matrixWorld.decompose(_v, _q, _w); g.scene.add(h); h.scale.setScalar(1); h.position.copy(_v); h.quaternion.copy(_q);
    const rx = -Math.cos(b.yaw), rz = Math.sin(b.yaw); this.fly = { c: _v.clone().setY(_v.y + 0.6), v: new V3(rx * s * 3.4 + Math.sin(b.yaw) * 1.4, 4.2 + b.d.shove * 0.42, rz * s * 3.4 + Math.cos(b.yaw) * 1.4), yaw: b.yaw, a: 0, spin: 7.4, down: 0 }; b.loose = 1;
    const C = this.site.centre, F = this.fly; if (Math.abs(F.c.x + F.v.x - C.x) > HX - 2) F.v.x *= -0.4; if (Math.abs(F.c.z + F.v.z - C.z) > HZ - 2) F.v.z *= -0.4;
    g.audio?.whoosh?.(0.7); this.cheer(1); this.shout(this.made ? `${this.t.toFixed(1)} SECONDS!` : 'BUCKED OFF!', 2000); g.ui.subtitle(`Announcer: ${this.made ? 'What a ride! Give it up for our rider!' : pick(OFF)}`, 3.5); this.hud.style.display = 'none'; this.slow = 0.7; this.site.write(this.made ? 'WHAT A RIDE' : 'BUCKED OFF', this.t.toFixed(1) + ' s', this.made ? '#7dff5a' : '#ff5a3a');
  }
  hopOff() { this.throwOff(); this.fly.v.multiplyScalar(0.62); this.fly.v.y = 3; this.fly.spin = 0; this.slow = 0; this.shout(`${this.score} POINTS!`, 2200); }
  stop() { // everybody back where they belong, whatever the reason
    const p = this.game.player; this.on = false; this.starting = false; this.mode = null; document.body.classList.remove('rodeo'); this.hud.style.display = this.big.style.display = 'none'; const h = this.rider; h.removeFromParent(); this.game.scene.add(h); h.visible = false; h.scale.setScalar(1); for (const b of this.bulls) this.stall(b); if (p.held === this.hold) p.held = null; this.hold = null; this.site.write('ROWDY RODEO', '8 SECONDS');
  }
  results() {
    const g = this.game, S = this.site, i = this.bull.i, d = this.bull.d, t = this.t, made = this.made, sc = this.score, J = this.judge, extra = made ? Math.floor(Math.max(0, t - 8)) * d.prize * 0.1 : 0, R = ((g.stats ||= {}).rodeo ||= { made: 0, best: {} }), old = R.best[i] || { t: 0, s: 0 }, rec = t > old.t + 0.05 || sc > old.s;
    const bk = buckle(i, sc), had = buckle(i, old.s), won = bk > had ? BUCKLE[bk - 1] : null, bonus = won ? d.prize * [0, 0.25, 0.5][bk - 1] : 0; R.best[i] = { t: Math.max(old.t, +t.toFixed(1)), s: Math.max(old.s, sc) }; if (made) R.made++;
    const champ = !R.champ && BULLS.every((_, k) => R.best[k]?.s); if (champ) R.champ = 1; const item = this.hand().at(-1), prize = made ? d.prize + extra + bonus + (champ ? CHAMP : 0) : 0, left = BULLS.filter((_, k) => !R.best[k]?.s).length;
    this.stop(); g.player.teleport(S.spot.x, S.spot.z, Math.atan2(-(S.look.x - S.spot.x), -(S.look.z - S.spot.z))); g.player.pitch = 0; if (prize) { g.economy.earn(prize, 'Rodeo prize'); g.audio?.cash(); }
    if (champ) { this.cheer(1); g.ui.note('🏆 Rowdy Rodeo CHAMPION! You rode all four bulls!', 'good'); }
    const why = made ? `The judges gave you <b>${sc} out of 100</b>.` : t > 6 ? 'So close! Eight seconds is the magic number.' : this.knock > 0 ? 'That big buck got you. When you see BIG BUCK, hold Space.' : 'Lean the way he spins, and get back on.', row = (a, b) => `<span>${a}</span><span>${b}</span>`;
    g.ui.panel(`<div class="pbox" style="width:min(500px,94vw)"><div class="phead"><h2>${champ ? '🏆 Rodeo champion!' : made ? `You rode ${d.name}!` : `${d.name} bucked you off`}</h2></div><div class="pbody"><p>${why}${rec ? ' <b>New personal best!</b>' : ''}</p>${won ? `<p style="font-size:22px;font-weight:800;color:${won[3]}">${won[0]} You won the ${won[1]} buckle!</p>` : ''}${item ? `<p style="display:flex;align-items:center;gap:12px"><img src="${buckleIcon(item)}" alt="" style="width:120px;border-radius:${buckleRound(item)}"><span><b>${ITEMS[item].name}</b><br>You can wear it on your belt! Change it any time in My Look.</span></p>` : ''}<div class="kv">${row('Time on the bull', t.toFixed(1) + ' seconds')}${made ? row('How mean the bull is', `${d.pts} points`) + row('Staying in the middle', `${J[0]} of 24`) + row('Waving your hat', `${J[1]} of 12`) + row('Big bucks held', `${this.held} of ${this.bigs}, ${J[2]} of 14`) : ''}${row('Prize', prize ? fmtMoney(prize) + (extra ? ` (${fmtMoney(extra)} for staying on)` : '') : 'nothing this time')}${bonus ? row('Buckle bonus', fmtMoney(bonus) + ' (in the prize)') : ''}${champ ? row("Champion's purse", fmtMoney(CHAMP) + ' (in the prize)') : R.champ ? '' : row('Bulls left to ride', left)}</div></div><div class="pfoot"><button data-close>Done</button><button data-menu>Change bull</button><button class="primary" data-again>Ride again (${fmtMoney(d.fee)})</button></div></div>`, (el) => { el.querySelector('[data-again]').onclick = () => { if (!g.economy.spend(d.fee, 'Rodeo entry')) return; g.ui.close(); this.start(i, true); }; el.querySelector('[data-menu]').onclick = () => { g.ui.close(); this.openMenu(); }; });
  }

  // the real buckles: one of each kind you've earned goes in your pack, once. Also catches up with rides from before there were any
  hand() {
    const g = this.game, R = g.stats?.rodeo; if (!R?.best) return []; const got = (R.got ||= {}), best = Math.max(0, ...BULLS.map((_, k) => buckle(k, R.best[k]?.s))), won = PRIZE.filter((id, i) => i < best && !got[id]); if (R.champ && !got.buckle_champion) won.push('buckle_champion');
    for (const id of won) { got[id] = 1; g.inventory.add(id); if (won.at(-1) === id && !g.inventory.slots.buckle) g.inventory.equip(id); } if (won.length) g.ui.note(`${ITEMS[won.at(-1)].name}! Wear it from My Look, under Buckles.`, 'good'); return won;
  }

  // how hard you're being shoved and pulled, and what A and D do about it. key: -1 = A, 1 = D
  balance(dt, key, hat) {
    const d = this.bull.d, late = this.made ? 1 + (this.t - 8) * 0.13 : 0.7 + 0.3 * smoothstep(0, 5, this.t), sq = this.squeeze, grip = (hat ? 0.66 : 1) * (1 - sq * 0.4); this.gustT -= dt; if (this.gustT <= 0) { this.gustT = rand(0.35, 0.8); this.gust = rand(-1, 1); }
    const out = Math.sign(this.bull.rate) * Math.min(1, Math.abs(this.bull.rate) / 3) * 0.55; // a spin throws you to the outside
    this.slip += ((this.gust + out) * d.shove * late * (1 - sq * 0.35) + this.bal * d.pull * 2.2 * late + key * 5.4 * grip) * dt; this.slip *= Math.exp(-(1.9 + sq * 1.4) * dt); this.bal += this.slip * dt;
  }
  ride(dt) {
    const g = this.game, inp = g.input, b = this.bull, was = this.t; this.t += dt;
    if (was < 0) { const n = Math.ceil(-this.t); if ((Math.ceil(-was) !== n || was < -3.95) && this.t < 0 && n <= 3) { this.shout(String(n)); g.audio?.tone({ f0: 440, dur: 0.2, type: 'square', gain: 0.06 }); } if (this.t >= 0) { this.shout('HANG ON!', 1000); g.audio?.tone({ f0: 880, dur: 0.6, type: 'square', gain: 0.07 }); this.cheer(1); g.audio?.crash?.(0.25, b.pos); b.moveT = 0.9; b.rate = 0; } }
    const live = this.t >= 0, key = live ? (inp.down('KeyD') ? 1 : 0) - (inp.down('KeyA') ? 1 : 0) : 0, sp = live && inp.down('Space') && this.grip > 0.01, hat = live && !sp && inp.down('KeyW'); this.squeeze = damp(this.squeeze, sp ? 1 : 0, 16, dt); this.grip = clamp(this.grip + (sp ? -dt / 2.7 : dt / 3.6), 0, 1); if (this.grip === 0) this.grip = -0.12; this.hat = damp(this.hat || 0, hat ? 1 : 0, 9, dt);
    if (live) {
      b.gate = damp(b.gate, 1, 7, dt); b.amp = damp(b.amp, 1, 4, dt); this.balance(dt, key, hat); this.sum += (1 - Math.min(1, Math.abs(this.bal))) * dt; if (hat) this.wave += dt;
      this.knock = Math.max(0, (this.knock || 0) - dt); if (hat && this.wave > 1.2 && !this.showed) { this.showed = true; this.cheer(0.5); this.pop('THE CROWD LOVES IT!'); }
      const M = MID[this.said]; if (M && this.t >= M[0]) { this.said++; g.ui.subtitle(`Announcer: ${M[1]}`, 1.8); this.cheer(0.35 + this.said * 0.15); }
      if (this.t >= 8 && !this.made) { this.made = true; this.slow = 0.9; const T = this.t, J = (this.judge = [24 * Math.min(1, this.sum / T * 1.25), 12 * Math.min(1, this.wave / T * 2), 14 * (this.bigs ? this.held / this.bigs : 0.6)].map(Math.round)); this.score = this.bull.d.pts + J[0] + J[1] + J[2]; this.shout('8 SECONDS!', 1700); this.cheer(1); g.audio?.tone({ f0: 330, dur: 1.4, type: 'sawtooth', gain: 0.1, filter: ['lowpass', 1400] }); g.audio?.tone({ f0: 415, dur: 1.4, type: 'sawtooth', gain: 0.08, filter: ['lowpass', 1400] }); this.el.h.innerHTML = 'YOU DID IT! Press <b>E</b> to hop off, or stay on for extra money.'; }
      if (Math.abs(this.bal) >= 1) { this.throwOff(); return; } if (this.made && inp.hit('KeyE')) { this.hopOff(); return; } if (this.t > 40) { this.hopOff(); return; }
    }
    if (inp.hit('KeyV')) this.first = !this.first;
    this.seat(this.rider, b, this.bal, this.hat, dt, this.rst, this.squeeze); this.drawHud(dt, key, sp); this.el.h.style.display = this.t < 3 || this.made ? 'block' : 'none';
    this.bt = (this.bt || 0) - dt; if (live && this.bt <= 0) { this.bt = 0.1; this.site.write(this.made ? 'STILL ON!' : b.d.name.toUpperCase(), this.t.toFixed(1), this.made ? '#7dff5a' : '#ffb020'); }
  }
  pop(t, good = true) { const e = this.el.p; e.textContent = t; e.style.color = good ? '#8dff6a' : '#ff7a5a'; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
  drawHud(dt, key, sp) {
    const E = this.el, b = this.bull, bal = this.bal, bad = Math.abs(bal) > 0.45, live = this.t >= 0; E.t.textContent = Math.max(0, this.t).toFixed(1); E.t.style.color = this.made ? '#7dff5a' : '#fff'; E.s.textContent = this.made ? `${this.score} points` : 'of 8.0'; E.m.style.left = clamp(50 + bal * 50, 1, 99) + '%';
    const c = live ? (b.bigPend || (b.bigOn && b.ph < 0.2) ? 'big' : b.moveT < b.d.warn && b.nx ? (b.nx.k === 'big' ? 'big' : b.nx.d > 0 ? 'L' : b.nx.d < 0 ? 'R' : '') : Math.abs(b.rate) > 0.5 ? (b.rate > 0 ? 'l' : 'r') : '') : ''; // a capital is a warning, a small letter is what he's doing now
    if (c !== this.callNow) { this.callNow = c; E.c.className = 'call' + (c === 'big' ? ' big' : c && c === c.toUpperCase() ? ' warn' : ''); E.c.innerHTML = { big: 'BIG BUCK! <b>HOLD SPACE</b>', L: '◀ SPINNING LEFT <b>A</b>', R: '<b>D</b> SPINNING RIGHT ▶', l: '◀ Lean left', r: 'Lean right ▶' }[c] || ''; if (c === 'big') this.game.audio?.burst({ dur: 0.4, f: 420, f2: 160, q: 0.6, gain: 0.35, attack: 0.05 }); }
    const l = c.toLowerCase(), A = l === 'l' || (bad && bal > 0), D = l === 'r' || (bad && bal < 0); E.a.className = key < 0 ? 'on' : A ? 'want' : ''; E.d.className = key > 0 ? 'on' : D ? 'want' : ''; E.k.className = sp ? 'on' : c === 'big' ? 'want' : ''; E.g.style.width = Math.max(0, this.grip) * 100 + '%'; E.g.style.background = this.grip < 0.25 ? '#ff5a3a' : '#5ab8ff'; E.x.style.opacity = live ? smoothstep(0.5, 1, Math.abs(bal)) : 0;
  }
  // the rider on the bull's back: one hand on the rope, the other in the air, the body whipping against each buck
  seat(h, b, bal, hat, dt, st = this.rst, sq = 0) {
    st.sit = true; st.speed = 0; st.anim = null; animateHuman(h, st, dt); const H = h.userData.h, k = 1 / b.d.size, a = b.amp, p = b.st.rear || 0, t = performance.now() / 1000; { const n = Math.max(1, Math.ceil(dt / 0.017)), q = dt / n; b.w ||= 0; b.wv ||= 0; for (let i = 0; i < n; i++) { b.wv += ((-p * 1.05 - b.w) * 130 - b.wv * (9 + sq * 10)) * q; b.w += b.wv * q; } } const w = clamp(b.w, -0.95, 0.8) * (1 - sq * 0.35); h.position.x = -bal * 0.13 * k; h.position.y = b.r.info.back - (0.42 + Math.abs(bal) * 0.05) * k + Math.max(0, Math.sin(b.ph * 6.283 + 2.4)) * (0.05 + 0.1 * (b.big || 0) * (1 - sq)) * a; h.rotation.set(0, bal * 0.12, bal * 0.55);
    for (const l of H.legs) { l.hip.rotation.x = -1.02 - p * 0.7; l.hip.rotation.z = l.sd * (0.56 - sq * 0.08) + Math.max(0, -l.sd * bal) * l.sd * 0.5;  l.knee.rotation.x = 1.15 + p * 0.5; l.foot.rotation.x = -0.25; }
    H.torso.rotation.x = 0.12 + w * 0.85 + a * 0.06 + sq * 0.3; H.torso.rotation.z = -bal * 0.5; H.torso.rotation.y = 0.12; H.head.rotation.x = 0.12 - w * 0.55 - sq * 0.15; H.neck.rotation.y = 0;
    const [R, L] = H.arms; reachTo(h, R, _v.set(0.0, -0.02, 0.27), POLE[0], 1); R.hand.rotation.x = -0.2; L.sh.rotation.set(-2.35 - w * 1.1 - hat * 0.35 + sq * 0.7, 0, 0.75 - bal * 0.8 + Math.sin(t * 8.5) * (0.1 * a + 0.42 * hat)); L.el.rotation.x = -0.55 + Math.sin(t * 8.5 + 0.8) * 0.3 * Math.max(hat, 0.25 * a); L.hand.rotation.x = 0;
  }
  // tumbling through the air, a slide in the sand, then up on their feet with a wave
  tumble(dt) {
    const F = this.fly, h = this.rider, H = h.userData.h, Y = this.site.Y + 0.05, C = this.site.centre, st = this.rst; this.flyT += dt; const soft = F.spin === 0; F.c.addScaledVector(F.v, dt); F.c.x = clamp(F.c.x, C.x - HX + 1, C.x + HX - 1); F.c.z = clamp(F.c.z, C.z - HZ + 1, C.z + HZ - 1); const low = Y + lerp(0.95, 0.17, Math.abs(Math.sin(F.a)));
    if (!F.down) { F.v.y -= 11 * dt; F.a += F.spin * dt; if (F.v.y < 0 && F.c.y <= low) { F.down = 0.001; F.hitA = F.a; F.lie = soft ? 0 : Math.PI / 2 + Math.round((F.a - Math.PI / 2) / (Math.PI * 2)) * Math.PI * 2; this.dust(F.c.x, F.c.z, soft ? 5 : 16, soft ? 1 : 2); this.game.audio?.burst({ dur: 0.18, f: 160, f2: 70, q: 0.7, gain: soft ? 0.25 : 0.7 }); } }
    else { F.down += dt; F.v.multiplyScalar(Math.exp(-5 * dt)); F.v.y = 0; if (!soft && F.down < 0.35 && Math.random() < 0.5) this.dust(F.c.x, F.c.z, 1, 1); const up = soft ? 1 : smoothstep(1.15, 2, F.down); F.a = lerp(lerp(F.hitA, F.lie, Math.min(1, F.down * 7)), F.lie - (soft ? 0 : Math.PI / 2), up); F.c.y = damp(F.c.y, Y + lerp(0.17, 0.95, up), 14, dt); }
    const up = F.down ? (soft ? 1 : smoothstep(1.15, 2, F.down)) : 0; st.sit = false; st.speed = 0; st.crouch = F.down && up < 1 ? Math.sin(up * Math.PI) : 0; st.anim = up > 0.95 ? 'wave' : null; animateHuman(h, st, dt);
    if (up < 0.5) { const w = F.down ? 0 : 1, t = this.flyT; for (const l of H.legs) { l.hip.rotation.x = -0.35 + Math.sin(t * 13 + l.sd * 1.4) * 0.6 * w; l.hip.rotation.z = l.sd * 0.3; l.knee.rotation.x = 0.4 + 0.3 * w; } for (const q of H.arms) { q.sh.rotation.set(-2.6 + Math.sin(t * 15 + q.sd * 1.5) * 0.7 * w, 0, q.sd * 0.6); q.el.rotation.x = -0.4; } }
    h.rotation.set(F.a, F.yaw, 0, 'YXZ'); H.hips.updateMatrix(); _v.set(0, 0.95, 0).applyQuaternion(h.quaternion); h.position.copy(F.c).sub(_v); if (F.down > 3.1) this.results();
  }

  // ---------------------------------------------------------------- the bulls
  buck(b, dt) { // moves a bull that's out of its chute
    const S = this.site, C = S.centre, d = b.d, was = b.ph; b.big = damp(b.big || 0, b.bigOn ? 1 : 0, b.bigOn ? 14 : 5, dt); b.ph += dt / d.beat * (b.loose ? 0.85 : 1) * (1 - 0.32 * b.big); if (b.ph >= 1) { b.ph -= 1; b.kickW = rand(0.75, 1.15); if (b.bigOn) { b.bigOn = false; b.moveT = 0.45 + d.warn; } if (b.bigPend) { b.bigPend = false; b.bigOn = true; b.judged = false; } this.dust(b.pos.x + Math.sin(b.yaw) * 0.9, b.pos.z + Math.cos(b.yaw) * 0.9, 4, 1.2); }
    if (b.bigOn && !b.judged && b.ph >= 0.2) this.bigBuck(b);
    if (was < 0.72 && b.ph >= 0.72) { this.shake = 0.5 + 0.7 * b.big; this.clods(b, 0.95, 5 + Math.round(9 * b.big)); if (b.amp > 0.4) this.game.audio?.tone({ f0: 1250, f1: 1190, dur: 0.16, type: 'triangle', gain: 0.025 }); this.game.audio?.burst({ dur: 0.12, f: 95, f2: 50, q: 0.8, gain: 0.55 * b.amp, dest: this.game.audio.ok() ? this.game.audio.at(b.pos, 14) : undefined }); if (Math.random() < 0.3) this.game.audio?.animal('moo', b.pos, 0.5); }
    const dx = b.pos.x - C.x, dz = b.pos.z - C.z, wall = Math.max(Math.abs(dx) / (HX - 5), Math.abs(dz) / (HZ - 5)), home = wrapAngle(Math.atan2(-dx, -dz) - b.yaw); let want, sp = 2.6;
    if (b.loose) { const c = this.cl.pos; b.loose += dt; want = clamp(wrapAngle(Math.atan2(c.x - b.pos.x, c.z - b.pos.z) - b.yaw) * 3, -2.6, 2.6) * smoothstep(1.3, 1.9, b.loose); sp = lerp(2.2, 5, smoothstep(1.3, 2.2, b.loose)); } // nobody on his back any more: go and get that clown
    else {
      b.nx ||= this.plan(b); b.moveT -= dt; if (b.moveT <= 0 && !b.bigPend && !b.bigOn) { const n = b.nx; b.nx = this.plan(b, n); if (n.k === 'big') { b.bigPend = true; b.move = 0; } else { b.move = n.d * d.spin; b.moveT = rand(0.35, 1) + d.warn; } }
      want = b.move; if (wall > 1) { if (Math.abs(home) > 0.6) { want = Math.sign(b.move || home) * Math.max(1.5, Math.abs(b.move)); sp = 1.3; } else want = b.move * 0.3; }
    }
    if (Math.abs(b.rate) > 1 && Math.random() < dt * 14) this.clods(b, -0.9, 1);
    b.rate = damp(b.rate, want, 5, dt); b.yaw += b.rate * dt * (0.55 + 0.9 * hump(b.ph, 0.05, 0.4, 0.8)); b.v = sp * (0.35 + 1.3 * hump(b.ph, 0.05, 0.35, 0.8)) * b.amp; b.pos.x = clamp(b.pos.x + Math.sin(b.yaw) * b.v * dt, C.x - HX + 1.7, C.x + HX - 1.7); b.pos.z = clamp(b.pos.z + Math.cos(b.yaw) * b.v * dt, C.z - HZ + 1.7, C.z + HZ - 1.7);
  }
  plan(b, last) { // what he does next: mostly spins, sometimes a big one, now and then a straight run
    const r = Math.random(), d = b.d; b.calm = last?.k === 'big' || !last ? 0 : (b.calm || 0) + 1; if (b.calm > 1 || (b.calm && r < d.big * 2)) return { k: 'big', d: 0 }; if (r > 0.88) return { k: 'run', d: 0 }; return { k: 'spin', d: (Math.random() < 0.5 ? -1 : 1) * rand(0.65, 1) };
  }
  bigBuck(b) { // the moment he leaps: were you holding on?
    b.judged = true; this.game.audio?.animal('moo', b.pos, 0.6); if (this.mode !== 'ride') return; this.bigs++; if (this.squeeze > 0.4) { this.held++; this.pop(this.held > 1 ? `HELD IT! ${this.held} IN THE BAG` : 'HELD IT!'); this.cheer(0.45); } else { this.slip += (Math.sign(this.bal) || 1) * (0.85 + 0.33 * b.d.shove); this.knock = 1.6; this.pop('KNOCKED LOOSE!', false); this.cheer(0.3); }
  }
  clods(b, z, n) { const x = b.pos.x + Math.sin(b.yaw) * z, q = b.pos.z + Math.cos(b.yaw) * z; for (let i = 0; i < n; i++) this.puff(x + rand(-0.4, 0.4), this.site.Y + 0.15, q + rand(-0.4, 0.4), { life: rand(0.5, 0.9), vx: rand(-2.2, 2.2), vz: rand(-2.2, 2.2), vy: rand(2, 4.6), g: 11, a: 0.95, s0: rand(0.07, 0.17), s1: 0.06, c: pick([0x8a6a40, 0x6e5230, 0xa07e50]) }); }
  out(b, dt) { b.ph = (b.ph + dt / b.d.beat) % 1; b.pos.z -= dt * 3.4; b.rate = 0; } // straight out of the chute before anything else
  pose(b, dt) {
    const s = b.st, u = b.ph, a = b.amp * (1 + 0.42 * (b.big || 0)), m = b.m, k = b.kickW; s.speed = a > 0.05 ? 0 : b.v; const c1 = Math.min(a, 1); s.rear = a * (-0.4 * hump(u, -0.02, 0.17, 0.42) + 0.56 * k * hump(u, 0.36, 0.64, 0.98)); s.tuck = c1 * hump(u, 0.02, 0.2, 0.5); s.kick = c1 * Math.min(1, k * hump(u, 0.42, 0.66, 0.92)); s.roll = a * clamp(-b.rate * 0.1, -0.3, 0.3) + a * Math.sin(u * 6.283) * 0.1; s.toss = a * (0.32 * hump(u, 0.35, 0.62, 0.95) - 0.12); if (a > 0.05 && !(b.loose > 2)) s.tailRot = 1.5 + Math.sin(u * 6.283) * 0.6; else s.tailRot = undefined; s.alert = a > 0.05;
    b.y = a * 0.72 * Math.sin(Math.PI * clamp((u - 0.08) / 0.62, 0, 1)); m.position.set(b.pos.x, this.site.Y + 0.05 + b.y, b.pos.z); m.rotation.y = b.yaw; animateRig(m, s, dt); const G = this.site.gates[b.i]; if (G) G.rotation.y = b.gate * 1.75;
  }
  dust(x, z, n, sp) { for (let i = 0; i < n; i++) this.puff(x + rand(-0.6, 0.6), this.site.Y + 0.2, z + rand(-0.6, 0.6), { life: rand(0.7, 1.3), vx: rand(-1, 1) * sp, vz: rand(-1, 1) * sp, vy: rand(0.3, 1.2), a: 0.5, s0: rand(0.25, 0.5), s1: rand(0.9, 1.7), c: 0xb8986c }); }

  camera(dt) {
    const g = this.game, cam = g.camera, b = this.bull, gate = this.mode === 'ride' && this.t < 1.1; if (this.atGate !== gate) { this.atGate = gate; if (!gate && this.mode === 'ride') { this.camP = this.camT = null; this.camYaw = b.yaw; } } cam.rotation.order = 'YXZ'; if (this.mode === 'ride' && this.first) {
      this.rider.userData.h.head.getWorldPosition(_v); cam.position.copy(_v).y += 0.1; this.camYaw += wrapAngle(b.yaw - this.camYaw) * Math.min(1, dt * 9); cam.rotation.set(-0.32 - (b.st.rear || 0) * 0.35, this.camYaw + Math.PI, -this.bal * 0.35); this.rider.visible = false; this.camP = null; return; }
    this.rider.visible = true; const fly = this.mode === 'fly', T = fly ? _v.copy(this.fly.c) : _v.set(b.pos.x, this.site.Y + (gate ? 2.1 : 1.45) + b.y * 0.35, b.pos.z); if (!fly) this.camYaw += wrapAngle(b.yaw - this.camYaw) * Math.min(1, dt * 1.7);
    const swing = fly || gate ? 0 : Math.sin(this.t * 0.55) * 0.55, back = fly ? 4.6 : gate ? 6 : 5.1 + 0.8 * (b.big || 0), C = this.site.centre, y = this.site.Y + (fly ? 2 : gate ? 3.1 : 2.75); let yaw = this.camYaw + swing; if (gate) yaw = 0.5; // from the front while you wait in the chute and burst out of it
    _w.set(T.x - Math.sin(yaw) * back, y, T.z - Math.cos(yaw) * back); _w.x = clamp(_w.x, C.x - HX + 0.4, C.x + HX - 0.4); _w.z = clamp(_w.z, C.z - HZ + 0.4, C.z + HZ - 0.4); if (!this.camP) this.camP = _w.clone(); this.camP.lerp(_w, 1 - Math.exp(-dt * (fly ? 4 : 6))); this.camT = this.camT && this.camP ? this.camT.lerp(T, 1 - Math.exp(-dt * 9)) : T.clone(); cam.position.copy(this.camP); cam.up.set(0, 1, 0); cam.lookAt(this.camT); this.shake = Math.max(0, (this.shake || 0) - dt * 3.2); const k = this.shake * this.shake * 0.05, T0 = performance.now() / 1000; cam.rotateX(Math.sin(T0 * 61) * k); cam.rotateZ(Math.sin(T0 * 47) * k * 0.7 + (fly || gate ? 0 : this.bal * 0.07)); // the ground thumps when he lands
  }

  // ---------------------------------------------------------------- friends in multiplayer see the ride from the stands
  share() { const b = this.bull, f = this.mode === 'fly' ? this.fly : null, r = (n) => +n.toFixed(2); return [b.i, r(b.pos.x), r(b.pos.z), r(b.yaw), r(b.ph), r(b.amp * (1 + 0.42 * (b.big || 0))), r(b.gate), r(this.bal), f ? 1 : 0, ...(f ? [r(f.c.x), r(f.c.y), r(f.c.z), r(f.a)] : [])]; }
  watch(s) { if (this.on || this.starting || !this.bulls || !Array.isArray(s) || !this.bulls[s[0]]) return; if (this.seen && this.seen.s[0] !== s[0]) this.stop(); if (!this.seen || !this.rider.visible) { this.dress(); this.mount(this.bulls[s[0]]); this.cheer(0.8); } this.seen = { t: performance.now(), s }; }
  watching(dt) {
    const { t, s } = this.seen; if (performance.now() - t > 2500 || this.on || this.starting) { this.seen = null; if (!this.on) this.stop(); return; }
    const b = this.bulls[s[0]], k = Math.min(1, dt * 10), h = this.rider; const far = Math.hypot(s[1] - b.pos.x, s[2] - b.pos.z) > 6; b.pos.x += (s[1] - b.pos.x) * (far ? 1 : k); b.pos.z += (s[2] - b.pos.z) * (far ? 1 : k); b.rate = damp(b.rate, clamp(wrapAngle(s[3] - b.yaw) * 6, -3, 3), 6, dt); b.yaw += wrapAngle(s[3] - b.yaw) * k; b.amp = damp(b.amp, s[5], 8, dt); b.gate = damp(b.gate, s[6], 8, dt); if (b.amp > 0.05) { const w = b.ph; b.ph = (b.ph + dt / b.d.beat) % 1; if (b.ph < w) this.dust(b.pos.x, b.pos.z, 4, 1.2); let e = s[4] - b.ph; e -= Math.round(e); b.ph = (b.ph + e * dt * 1.5 + 1) % 1; } this.excite = Math.max(this.excite, 0.35);
    if (!s[8]) { if (h.parent !== b.r.body) this.mount(b); this.wb = damp(this.wb || 0, s[7], 8, dt); this.seat(h, b, this.wb, 0, dt); } else { if (h.parent !== this.game.scene) { this.game.scene.add(h); h.scale.setScalar(1); h.position.set(s[9], s[10] - 0.95, s[11]); this.cheer(1); } h.rotation.set(s[12], s[3], 0, 'YXZ'); this.rst.sit = false; animateHuman(h, this.rst, dt); _v.set(0, 0.95, 0).applyQuaternion(h.quaternion); _w.set(s[9], s[10], s[11]).sub(_v); h.position.lerp(_w, k); }
  }

  update(dt) {
    if (!this.bulls) return; if (this.on && this.slow > 0) { this.slow -= dt; dt *= 0.38; } const g = this.game, S = this.site, p = g.player; if (this.on && p.held !== this.hold) this.stop(); // a saved game was loaded in the middle of it
    const d = Math.hypot(g.camera.position.x - S.centre.x, g.camera.position.z - S.centre.z), near = this.on || (d < 320 && !(g.regions?.at && g.regions.at !== 'A')); this.crowd.visible = near; for (const b of this.bulls) b.m.visible = near; for (const q of S.gates) q.visible = near; S.board.visible = near; this.clown.visible = near && d < 200; if (dt) this.dusty.update(dt); if (this.seen && dt) this.watching(dt); if (!near) return;
    if (dt) {
      this.runPuffs(dt); if (this.on) {
        if (this.mode === 'ride') this.ride(dt); if (this.mode === 'fly') this.tumble(dt); if (!this.on) return; const b = this.bull; if (this.t >= 0) { if (this.mode === 'ride' && b.pos.z > S.centre.z + HZ - 3.5) this.out(b, dt); else { this.buck(b, dt); if (b.loose) b.amp = b.loose > 1.3 ? damp(b.amp, 0, 3, dt) : b.amp; } }
        this.hold.pos.set(b.pos.x, S.Y + 0.05, b.pos.z); p.pos.copy(this.hold.pos); p.yaw = b.yaw + Math.PI;
      }
      for (const b of this.bulls) if (d < 130 || b.amp > 0) this.pose(b, dt);
      // Pickles runs at a loose bull, waves, and then leads him off round the arena
      const c = this.cl, busy = this.on && this.mode === 'fly' ? this.bull : null; let tx = S.clown.x, tz = S.clown.z; if (busy) { const away = Math.atan2(c.pos.x - busy.pos.x, c.pos.z - busy.pos.z), q = Math.hypot(c.pos.x - busy.pos.x, c.pos.z - busy.pos.z), run = q < 7; tx = clamp(run ? c.pos.x + Math.sin(away + 0.5) * 5 : busy.pos.x, S.centre.x - HX + 1.5, S.centre.x + HX - 1.5); tz = clamp(run ? c.pos.z + Math.cos(away + 0.5) * 5 : busy.pos.z, S.centre.z - HZ + 1.5, S.centre.z + HZ - 1.5); }
      const r = Math.hypot(tx - c.pos.x, tz - c.pos.z); c.st.speed = damp(c.st.speed, r > 0.6 ? (busy ? 5.8 : 2.4) : 0, 8, dt); if (r > 0.3) { const a = Math.atan2(tx - c.pos.x, tz - c.pos.z); c.yaw += wrapAngle(a - c.yaw) * Math.min(1, dt * 8); c.pos.x += Math.sin(a) * Math.min(r, c.st.speed * dt); c.pos.z += Math.cos(a) * Math.min(r, c.st.speed * dt); } else c.yaw += wrapAngle(1.2 - c.yaw) * Math.min(1, dt * 3); c.st.anim = c.st.speed < 0.4 && (this.excite > 0.2 || Math.sin(performance.now() / 2600) > 0.55) ? 'wave' : null; if (this.clown.visible) { this.clown.position.copy(c.pos); this.clown.rotation.y = c.yaw; animateHuman(this.clown, c.st, dt); }
      this.excite = Math.max(this.on || this.seen ? 0.12 : 0, this.excite - dt * 0.45); this._ct = (this._ct || 0) - dt; if (d < 130 && this._ct <= 0) { this._ct = this.excite > 0.05 ? 0.033 : 0.12; this.layCrowd(performance.now() / 1000); }
    }
    if (this.on) this.camera(dt);
  }
}
// the crowd, the soft puffs and the big letters are the derby's
for (const k of ['makeCrowd', 'layCrowd', 'cheer', 'makeSmoke', 'puff', 'runPuffs', 'shout']) Rodeo.prototype[k] = Derby.prototype[k];
