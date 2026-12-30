// The cryptid notebook and the build-up before a monster shows itself.
// - Inventory (Tab) > Cryptids: a page for each monster. A dark outline and a rumour until you meet it, then its portrait, habits and your record.
// - The first time you ever see one, a title card announces it. Meet all nine for a reward.
// - When something is close the birds stop, the wind drops and there's a low rumble you feel more than hear.
import { MONSTERS, MONSTER_IDS } from '../data/monsters.js';
import { esc, clamp, damp, pick, fmtMoney } from '../core/utils.js';
import * as THREE from 'three';

const SHEET = new URL('../../assets/cryptids.webp', import.meta.url).href, REWARD = 8000, _v = new THREE.Vector3();
const RUMOUR = {
  bigfoot: 'Loggers swear something walks upright in the deep timber at dusk. It leaves barefoot prints as long as your arm.', yeti: 'Skiers at Frostbite Lodge hear it bellow. Nobody goes past the last lift tower alone.', wendigo: 'In Frostbite Basin, after dark, a voice you know calls your name. Do not answer.', rougarou: 'The trappers won\'t check their bog lines on foggy nights. They say it has a wolf\'s head.',
  seamonster: 'Every fisherman on Driftwood Bay has a story about the long line of humps out past the shelf.', elilbon: 'Whistling on the Windswept Plains, with nobody there. If it sounds far away, it isn\'t.', skinwalker: 'In the forests and out on the Hollow Dunes, check who is walking behind you. Deer, dog or person, it may be none of them.', cocainebear: 'Something in Edmonton has been eating garbage trucks. The city will only say it is "a bear" and that it is "very awake".',
  ufo: 'Somebody pressed perfect circles into the big hay field east of town. Folks have seen a star come down there at night.',
};
export const portrait = (id, known = true, size = 100) => { const i = MONSTER_IDS.indexOf(id); return `<div class="crPic${known ? '' : ' unk'}" style="width:${size}px;height:${size}px"><i style="background-image:url(${SHEET});background-position:${(i % 4) * 33.3333}% ${Math.floor(i / 4) * 50}%"></i>${known ? '' : '<b>?</b>'}</div>`; };

export class Cryptids {
  constructor(game) {
    this.game = game; this.hush = 0; this.t = 0; this.saidT = 0; this.queue = []; this.cardT = 0;
    const el = this.el = document.createElement('div'); el.id = 'cryptidCard'; document.body.append(el);
  }
  get stats() { return (this.game.stats.cryptids ||= { met: {} }); }
  record(id) { return id === 'seamonster' ? { seen: this.game.stats.seaMonster || 0 } : this.game.stats[id] || {}; }
  met(id) { return !!(this.stats.met[id] || this.record(id).seen); }
  get found() { return MONSTER_IDS.filter((id) => this.met(id)).length; }

  update(dt) {
    const g = this.game; if (this.cardT > 0) { const hold = g.modal || g.jumpscare?.busy; this.cardT -= hold ? 0 : dt; this.el.classList.toggle('on', this.cardT > 0 && !hold); } else if (this.queue.length) this.show(this.queue.shift());
    if (!g.playing) return;
    // how close is the nearest one, seen or not?
    const p = g.player, me = p.vehicle ? p.vehicle.pos : p.pos; let near = 1e9, seen = false, who = '';
    for (const id of MONSTER_IDS) { const m = g[id], at = id === 'seamonster' ? (m?.state !== 'away' ? m?.head : null) : m?.state !== 'gone' ? m?.pos : null; if (!at) continue; const d = Math.hypot(at.x - me.x, at.z - me.z); if (d < near) { near = d; who = id; seen = m.model?.visible && (m.seenNow || m.seen); } }
    const inside = p.interior && !p.interior.porch; this.hush = damp(this.hush, inside ? 0 : clamp(1 - (near - 45) / 90, 0, 1), 0.5, dt);
    this.saidT -= dt; if (this.hush > 0.45 && !seen && who !== 'skinwalker' && !p.vehicle && this.saidT <= 0 && !g.modal) { this.saidT = 420; g.ui.subtitle(pick((g.weather?.daylight ?? 1) > 0.4 ? ['The birds have stopped singing.', 'It just went very, very quiet.', 'Not a single bird. Something is out here with you.'] : ['The crickets went silent all at once.', 'Even the wind has stopped. You are not alone out here.', 'You get the feeling something is watching you.']), 5); }
    // first meetings
    this.t -= dt; if (this.t > 0) return; this.t = 0.3; const cam = g.camera;
    for (const m of g.photos?.list() || []) {
      if (this.stats.met[m.id]) continue; const d = cam.position.distanceTo(m.pos); if (d > 150) continue; _v.copy(m.pos).project(cam); if (_v.z > 1 || Math.abs(_v.x) > 0.85 || Math.abs(_v.y) > 0.9) continue;
      if (g.physics.segment(cam.position, m.pos, { trees: true, terrain: true }) !== null) continue; this.meet(m.id);
    }
  }
  meet(id) {
    const g = this.game, S = this.stats; if (S.met[id]) return; const first = !this.record(id).seen || this.record(id).seen <= 1; S.met[id] = g.time.dateStr?.() || 'met'; if (first) this.queue.push(id);
    if (this.found === MONSTER_IDS.length && !S.paid) { S.paid = true; setTimeout(() => { g.economy.earn(REWARD, 'Met every cryptid'); g.audio?.cash(); g.ui.note(`You have met all ${MONSTER_IDS.length} cryptids! Greg wires you ${fmtMoney(REWARD)} and says you are out of your mind.`, 'good'); }, 6500); }
  }
  show(id) {
    const g = this.game, M = MONSTERS[id], a = g.audio; this.cardT = 6; this.el.innerHTML = `${portrait(id, true, 100)}<div><small>NEW CRYPTID · ${this.found} OF ${MONSTER_IDS.length}</small><h1>${esc(M.name)}</h1><p>${esc(M.persona)} <br><span class="muted">Added to your notebook: Tab, Cryptids</span></p></div>`; void this.el.offsetWidth; this.el.classList.add('on');
    a?.tone?.({ f0: 55, f1: 41, dur: 2.6, type: 'sawtooth', gain: 0.22, filter: ['lowpass', 240] }); a?.tone?.({ f0: 233, f1: 220, dur: 2.2, type: 'triangle', gain: 0.07 }); a?.tone?.({ f0: 247, f1: 233, dur: 2.2, type: 'triangle', gain: 0.07 });
  }
  // the notebook page in the inventory
  html() {
    const P = this.game.photos?.stats || {}, n = MONSTER_IDS.length, shot = MONSTER_IDS.filter((id) => P.best?.[id]).length;
    const cards = MONSTER_IDS.map((id) => {
      const M = MONSTERS[id], known = this.met(id), r = this.record(id), pic = P.wall?.[id]?.img, bits = [r.seen ? `seen ${r.seen}×` : null, r.escaped ? `escaped ${r.escaped}×` : null, r.caught ? `caught you ${r.caught}×` : null, P.best?.[id] ? `best photo ${fmtMoney(P.best[id])}` : 'no photo yet'].filter(Boolean).join(' · ');
      return `<div class="card crCard">${portrait(id, known, 116)}<div><b class="crName">${known ? esc(M.name) : '???'}</b>${known ? ` <span class="tag on">${esc(M.persona)}</span>` : ''}<small class="muted">${known ? esc(bits) : 'Never seen'}</small><p>${esc(known ? M.tips : RUMOUR[id])}</p><small class="muted">Where: ${esc(M.where)}</small></div>${known && pic ? `<img src="${pic}" title="Your photo on Greg's wall">` : ''}</div>`;
    }).join('');
    return `<div class="crBar"><b>${this.found} of ${n} found</b><i><u style="width:${this.found / n * 100}%"></u></i><b>${shot} of ${n} photographed</b></div><div class="crGrid">${cards}</div>`;
  }
}
