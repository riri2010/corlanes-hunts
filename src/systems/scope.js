// What you see through a rifle scope. The picture fills most of the screen; round it sits the dark tube with its metal rim.
//   the glass:   a shadow slides in from the edge when you swing or the rifle kicks, like when your eye is off centre
//   the reticle: a fine cross with thick posts. The little lines underneath are how far the bullet drops, worked out for the gun in
//                your hands at the zoom you're on, each with its distance in metres
//   the glow:    an orange dot where the bullet will land at the distance you're pointing at. Put the dot on the animal (not on Realistic)
// The rim and the reticle are only drawn again when something about them changes; every frame just moves a few elements.
import * as THREE from 'three';
import { clamp, damp } from '../core/utils.js';
import { ITEMS } from '../data/items.js';
import { diff } from '../entities/animals.js';
import { dropAt, launchAngle } from './gunsmith.js';

const MARKS = [150, 200, 250, 300, 400, 500, 600, 800], _o = new THREE.Vector3(), _d = new THREE.Vector3(), _f = new THREE.Vector3();
const div = (parent, css, cls) => { const e = document.createElement('div'); e.style.cssText = css; if (cls) e.className = cls; parent.appendChild(e); return e; };

export class ScopeView {
  constructor(game) {
    this.game = game; const el = (this.el = document.getElementById('scope')); el.textContent = ''; el.style.background = 'none';
    this.rim = document.createElement('canvas'); this.rim.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; el.appendChild(this.rim);
    this.lens = div(el, 'position:absolute;overflow:hidden;border-radius:50%'); this.shade = div(this.lens, 'position:absolute;inset:-60%;will-change:transform;background:radial-gradient(circle closest-side,transparent 0 43.5%,rgba(0,0,0,.55) 46%,#000 50%)');
    this.ret = document.createElement('canvas'); this.ret.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; this.lens.appendChild(this.ret);
    this.dot = div(this.lens, 'position:absolute;left:50%;top:50%;width:10px;height:10px;margin:-5px;border-radius:50%;background:radial-gradient(circle,#fff 0 18%,#ff6a1a 40%,rgba(255,90,20,.35) 62%,transparent 72%);will-change:transform');
    const text = 'position:absolute;left:0;right:0;text-align:center;color:#fff;text-shadow:0 0 4px #000,0 1px 3px #000,0 0 10px rgba(0,0,0,.7);font-family:"Barlow Condensed",Arial;white-space:nowrap';
    this.name = div(this.lens, text + ';top:9%;font-size:19px;font-weight:700'); this.info = div(this.lens, text + ';bottom:14%;font-size:22px;font-weight:700;letter-spacing:.03em');
    const b = div(this.lens, 'position:absolute;left:50%;bottom:11.5%;width:150px;margin-left:-75px;height:6px;border-radius:3px;background:rgba(0,0,0,.5);overflow:hidden'); this.lung = div(b, 'height:100%;width:100%;transform-origin:left;background:#8fd0ff');
    this.tip = div(this.lens, text + ';bottom:6.5%;font:600 13px Barlow,Arial;opacity:.9'); this.k = 0; this.ox = this.oy = 0; this.t = 0; this.held = 0; this.on = false;
  }
  layout() {
    const w = innerWidth, h = innerHeight; if (this.w === w && this.h === h) return; this.w = w; this.h = h; const R = (this.R = Math.round(Math.min(w, h) * 0.465)), q = Math.min(2, devicePixelRatio || 1);
    this.lens.style.cssText += `;left:${w / 2 - R}px;top:${h / 2 - R}px;width:${R * 2}px;height:${R * 2}px`; this.ret.width = this.ret.height = Math.round(R * 2 * q); this.q = q; this.key = '';
    const c = this.rim, x = c.getContext('2d'); c.width = w; c.height = h; x.fillStyle = '#050605'; x.fillRect(0, 0, w, h); const cx = w / 2, cy = h / 2, band = R * 0.13;
    // the eyepiece: a rubber ring, a machined edge that catches the light from up left, then the glass
    let g = x.createRadialGradient(cx, cy, R, cx, cy, R + band * 2.4); g.addColorStop(0, '#000'); g.addColorStop(0.16, '#1d2022'); g.addColorStop(0.3, '#0c0d0e'); g.addColorStop(0.42, '#17191a'); g.addColorStop(1, 'rgba(5,6,5,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R + band * 2.4, 0, 7); x.fill();
    g = x.createLinearGradient(cx - R, cy - R, cx + R, cy + R); g.addColorStop(0, 'rgba(190,200,205,.5)'); g.addColorStop(0.4, 'rgba(120,125,130,.08)'); g.addColorStop(0.75, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(120,130,135,.2)'); x.strokeStyle = g; x.lineWidth = Math.max(2, R * 0.012); x.beginPath(); x.arc(cx, cy, R + band * 0.42, 0, 7); x.stroke();
    x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over';
    g = x.createRadialGradient(cx, cy, R * 0.72, cx, cy, R + 1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.7, 'rgba(0,0,0,.16)'); g.addColorStop(0.93, 'rgba(0,0,0,.6)'); g.addColorStop(1, '#000'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R + 1, 0, 7); x.fill();
  }
  // how far down the picture (in pixels) the bullet lands at this distance
  hold(id, dist) { const y = dropAt(ITEMS[id], dist, launchAngle(this.game, id)) / dist; return -y / Math.tan(this.game.camera.fov * Math.PI / 360) * innerHeight / 2; }
  reticle(id, night) {
    const g = this.game, a = launchAngle(g, id), key = [id, g.camera.fov.toFixed(3), a.toFixed(6), night, this.R].join(); if (key === this.key) return; this.key = key;
    const R = this.R, x = this.ret.getContext('2d'); x.setTransform(this.q, 0, 0, this.q, R * this.q, R * this.q); x.clearRect(-R, -R, R * 2, R * 2); const ink = '#050505', fine = night ? '#e8381c' : ink, line = (x0, y0, x1, y1, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); };
    const all = (c, w, c2 = c) => { x.strokeStyle = c2; line(-R, 0, -6, 0, 1.4 + w); line(6, 0, R, 0, 1.4 + w); line(0, -R, 0, -6, 1.4 + w); line(0, 6, 0, R, 1.4 + w); x.strokeStyle = c; for (const s of [-1, 1]) line(s * R, 0, s * R * 0.5, 0, 5 + w); line(0, R, 0, R * 0.8, 5 + w); };
    all(night ? 'rgba(150,170,190,.35)' : 'rgba(255,255,255,.28)', 1.6, night ? 'rgba(0,0,0,.4)' : 'rgba(255,255,255,.28)'); all(ink, 0, fine); x.fillStyle = night ? '#ff4a2a' : '#c8200a'; x.beginPath(); x.arc(0, 0, 1.7, 0, 7); x.fill();
    x.font = '700 13px "Barlow Condensed",Arial'; x.textBaseline = 'middle'; x.lineJoin = 'round'; let last = 9;
    for (const m of MARKS) { const y = this.hold(id, m); if (y < last + 13) continue; if (y > R * 0.72) break; last = y; const half = m % 100 ? 6 : 11; x.strokeStyle = night ? 'rgba(0,0,0,.4)' : 'rgba(255,255,255,.28)'; line(-half, y, half, y, 3.2); x.strokeStyle = fine; line(-half, y, half, y, 1.6); x.strokeStyle = 'rgba(0,0,0,.75)'; x.lineWidth = 3; x.strokeText(m, half + 6, y); x.fillStyle = night ? '#ff8a6a' : '#fff'; x.fillText(m, half + 6, y); }
  }
  // what's under the cross and how far is it? A few times a second is plenty
  look(id, zoom) {
    const g = this.game, H = g.hunting, a = (this.a = g.huntlog?.look(0.12, g.camera.getWorldPosition(_o), g.camera.getWorldDirection(_d), zoom) || null); let dist = a ? a.pos.distanceTo(_o) : null;
    if (!a) { _f.copy(_o).addScaledVector(_d, 1000); const t = g.physics.segment(_o, _f, { trees: true, terrain: true }); dist = t === null ? null : t * 1000; const r = g.range?.hit(_o, _f); if (r && (dist === null || r.t * 1000 < dist)) dist = r.t * 1000; }
    this.dist = dist && dist > 5 ? dist : null; this.name.innerHTML = a ? g.huntlog.describe(a).replace(/ · about \d+ m/, '') : '';
    this.info.textContent = `${this.dist ? Math.round(this.dist) + ' m' : '– – –'}  ·  ${+H.zoomLevel.toFixed(1)}x`; this.dead = !!a?.dead;
  }
  update(dt, show, H) {
    if (show !== this.on) { this.on = show; this.el.classList.toggle('hidden', !show); document.body.classList.toggle('scoped', show); if (show) { this.k = 0; this.ox = this.oy = 0; this.t = 0; this.dist = null; } } if (!show) return;
    const g = this.game, p = g.player, id = g.inventory.weapon, W = g.weather; this.layout(); this.k = damp(this.k, 1, 9, dt); this.t -= dt; if (this.t <= 0) { this.t = 0.12; this.look(id, H.zoomNow); }
    const night = W.daylight < 0.25; this.reticle(id, night); const lift = !g.spec.low && W.night > 0.05 ? `brightness(${(1 + W.night * 0.7).toFixed(2)})` : ''; if (lift !== this.lift) this.lens.style.backdropFilter = this.lift = lift; // good glass gathers light at dusk
    // the shadow at the edge: swinging the rifle, the kick and working the bolt all take your eye off centre
    const m = g.input.mouse, R = this.R; this.ox = damp(this.ox, clamp(-m.dx * 0.012, -0.16, 0.16), 7, dt); this.oy = damp(this.oy, clamp(-m.dy * 0.012, -0.16, 0.16) + Math.min(0.3, p.recoil * 3) + (H.cycleT > 0.15 ? Math.sin(H.cycleT * 9) * 0.03 : 0), 9, dt);
    this.shade.style.transform = `translate(${((this.ox + p.sway.x * 14) * R).toFixed(1)}px,${((this.oy - p.sway.y * 14) * R).toFixed(1)}px) scale(${(0.72 + 0.28 * this.k).toFixed(3)})`;
    const y = this.dist && diff(g).sense < 1 && !this.dead ? this.hold(id, this.dist) : null, ok = y !== null && Math.abs(y) < R * 0.86; this.dot.style.opacity = ok ? 1 : 0; if (ok) { this.dy = this.dyId === id ? damp(this.dy, y, 16, dt) : y; this.dyId = id; this.dot.style.transform = `translateY(${this.dy.toFixed(1)}px)`; }
    this.lung.style.transform = `scaleX(${H.breath.toFixed(3)})`; this.lung.style.background = H.breath < 0.25 ? '#ff6a4a' : H.holding ? '#fff' : '#8fd0ff'; if (H.holding) this.held += dt;
    const tip = H.holding ? 'Holding your breath' : this.held < 6 ? 'Shift: hold breath · Wheel: zoom' : ''; if (tip !== this._tip) this.tip.textContent = this._tip = tip;
  }
}
