// Sneaking: what you get for crouching or lying down on a hunt.
//   names over the animals hunter vision shows, with how far off they are and what they think of you (green calm, yellow curious,
//   orange looking, red running)
//   a bar at the bottom: how hidden you are, the noise you make, and whether the wind carries your smell to them
//   cover: keep still in tall grass or among trees and you are harder to see (animals.js asks for it)
// The Skinwalker wearing an animal's shape never gets a name. That's the only warning you get.
import * as THREE from 'three';
import { clamp, damp, esc } from '../core/utils.js';
import { diff } from '../entities/animals.js';

const MOOD = [['#a4ff8a', 'calm'], ['#ffd84a', 'curious'], ['#ff9a2a', 'looking for you'], ['#ff4a32', 'running']], _v = new THREE.Vector3();
const mood = (a) => a.state === 'flee' || a.state === 'charge' ? 3 : a.aware > 0.45 ? 2 : a.aware > 0.15 ? 1 : 0;

export class Stealth {
  constructor(game) {
    this.game = game; this.cover = 1; this.hidden = false; this.t = 0; const hud = document.getElementById('hud');
    this.tags = Array.from({ length: 7 }, () => { const e = document.createElement('div'); e.className = 'animalTag'; e.style.display = 'none'; hud.appendChild(e); return { e, a: null, html: '' }; });
    const p = (this.panel = document.createElement('div')); p.id = 'stealth'; p.className = 'hidden'; p.innerHTML = '<svg viewBox="0 0 48 30" width="42" height="26"><path data-lid fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><circle data-iris cx="24" cy="15" r="6" fill="currentColor"/></svg><div><b data-word></b><small data-why></small></div><div class="sm"><span>Noise</span><i><u data-noise></u></i><span>Seen</span><i><u data-seen></u></i></div><div class="sm wind" data-wind></div>'; hud.appendChild(p);
    this.el = Object.fromEntries([...p.querySelectorAll('*')].flatMap((e) => Object.keys(e.dataset).map((k) => [k, e]))); this.open = 0; this.c = {};
  }
  set(k, f, v) { if (this.c[k + f] === v) return; this.c[k + f] = v; const e = this.el[k]; if (f === 'text') e.textContent = v; else if (f === 'd' || f === 'r') e.setAttribute(f, v); else e.style[f] = v; }
  // tall grass, crops, reeds or trees round you: 1 = out in the open
  findCover() {
    const g = this.game, p = g.player, T = g.terrain; if (p.stance === 'stand' || p.stand || p.interior) return 1; const { x, z } = p.pos;
    const thick = T.inField(x, z) ? 1 : clamp(T.forestDensity(x, z) * 1.3, 0, 1) || 0, grass = g.grass.mesh.visible && p.surface === 'grass' ? 0.55 : 0, c = Math.max(thick, grass) * (p.stance === 'prone' ? 1 : 0.8);
    return 1 - 0.55 * c * clamp(1 - p.speed / 3, 0.25, 1);
  }
  // how easy you are to see right now (0..1), the same sum the animals use
  seen() { const g = this.game, p = g.player; return clamp((1 - g.inventory.camo() * 0.55) * ({ crouch: 0.55, prone: 0.28 }[p.stance] || 1) * this.cover * clamp(0.15 + p.speed / 3.6 + (g.hunting?.motion || 0), 0.15, 2), 0, 1); }
  update(dt) {
    const g = this.game, p = g.player, H = g.hunting, low = !p.vehicle && !p.held && (p.stance === 'crouch' || p.stance === 'prone') && !g.rodeo?.on, on = low && !g.modal && !g.killcam.busy && !g.photos?.on, glass = H.binos || document.body.classList.contains('scoped');
    this.t -= dt; const slow = this.t <= 0; if (slow) { this.t = 0.2; this.cover = low ? this.findCover() : 1; }
    document.body.classList.toggle('sneaking', on && !glass); this.panel.classList.toggle('hidden', !on || glass); if (on && !glass) this.bar(dt, slow); this.names(on && !glass && g.settings.hunterVision !== false, slow);
  }
  bar(dt, slow) {
    const g = this.game, p = g.player, lvl = g.animals.maxAwareness, seen = this.seen(); this.open = damp(this.open, clamp(Math.max(lvl, seen * 0.6), 0.04, 1), 6, dt); const o = Math.round(this.open * 24) / 2;
    this.set('lid', 'd', `M3 15 Q24 ${15 - o * 1.9} 45 15 Q24 ${15 + o * 1.9} 3 15Z`); this.set('iris', 'r', Math.min(6.5, o * 0.75).toFixed(1)); if (!slow) return;
    let near = null, nd = 320; for (const a of g.animals.list) { if (a.dead) continue; const d = a.pos.distanceTo(p.pos); if (d < nd) { nd = d; near = a; } }
    const i = lvl > 0.95 ? 3 : lvl > 0.45 ? 2 : lvl > 0.15 ? 1 : 0, still = p.speed < 0.25, k = near && { noise: 'It hears you', sight: 'It sees you move', scent: 'It smells you' }[near.lastWhy]; this.set('word', 'text', ['HIDDEN', 'CAREFUL', 'IT\'S LOOKING', 'SPOTTED'][i]); this.panel.style.color = ['#a8f08a', '#ffe07a', '#ffb04a', '#ff7a5a'][i];
    this.set('why', 'text', i && k ? k : this.cover < 0.8 ? (still ? 'Good cover. Stay still' : 'In cover, moving') : still ? 'Staying still' : p.hurry ? 'Fast and loud' : p.stalk ? 'Slow and quiet' : 'Sneaking');
    const bar = (id, v) => { v = clamp(v, 0, 1); this.set(id, 'width', Math.round(v * 100) + '%'); this.set(id, 'background', v > 0.6 ? '#ff6a4a' : v > 0.3 ? '#ffc84a' : '#8fe07a'); }; bar('noise', p.noise / 0.75); bar('seen', seen / 0.55);
    let w = '', col = '#cfd8c8'; if (near) { const v = g.weather.windVec(), al = ((near.pos.x - p.pos.x) * v.x + (near.pos.z - p.pos.z) * v.y) / Math.hypot(near.pos.x - p.pos.x, near.pos.z - p.pos.z); if (al > 0.88) { w = '⚠ Wind blows your smell at it'; col = '#ff8a5a'; } else if (al > 0.6) { w = 'Wind is nearly on it'; col = '#ffd06a'; } else { w = '✓ Wind is good'; col = '#a8f08a'; } } else w = 'No animals close by'; this.set('wind', 'text', w); this.set('wind', 'color', col);
  }
  names(on, slow) {
    const g = this.game, cam = g.camera, W = innerWidth, H = innerHeight; if (!on) { if (this.shown) { for (const t of this.tags) { t.a = null; t.e.style.display = 'none'; } this.shown = false; } return; }
    this.shown = true; if (slow) {
      const reach = Math.min(diff(g).sense === 1 ? 180 : 420, g.viewCap || 1e9), L = []; for (const a of g.animals.list) { if (a.harvested || !a.model.visible) continue; const d = a.pos.distanceTo(cam.position); if (d < reach) L.push([d, a]); } L.sort((x, y) => x[0] - y[0]); const keep = L.slice(0, this.tags.length).map((q) => q[1]);
      for (const t of this.tags) if (t.a && !keep.includes(t.a)) { t.a = null; t.e.style.display = 'none'; } for (const a of keep) if (!this.tags.some((t) => t.a === a)) { const t = this.tags.find((q) => !q.a); if (t) t.a = a; }
    }
    const placed = []; for (const t of this.tags) { const a = t.a; if (!a) continue; _v.set(a.pos.x, a.pos.y + a.S.q.height * a.scale * (a.dead ? 0.7 : 1.45), a.pos.z); const d = _v.distanceTo(cam.position); _v.project(cam); const x = (_v.x + 1) * W / 2; let y = (1 - _v.y) * H / 2 - (a.spotted > performance.now() ? 34 : 6); const off = _v.z > 1 || x < 20 || x > W - 20 || y < 60 || y > H; if (off !== t.off || t.e.style.display === 'none') { t.off = off; t.e.style.display = off ? 'none' : ''; } if (off) continue;
      for (const q of placed) if (Math.abs(q[0] - x) < 96 && Math.abs(q[1] - y) < 30) y = q[1] - 31; placed.push([x, y]); // a herd's names stack up instead of piling on one spot
      if (slow || !t.html) { const m = MOOD[mood(a)], h = `<b>${esc(a.label())}</b><span style="color:${a.dead ? '#fff' : m[0]}">${a.dead ? 'down' : m[1]} · ${Math.round(d)} m</span>`; if (h !== t.html) t.e.innerHTML = t.html = h; } t.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; }
  }
}
