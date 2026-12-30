// The short view for really old PCs: a wall of fog about 200 m out, and nothing at all is drawn on the far side of it.
// It comes on by itself: at start-up when the machine is plainly old, or after a few minutes of play when a weak one can't keep up.
// The pause menu has a tick box for it, and ?fog=1 or ?fog=0 in the address decides it for one visit.
// Turning it on or off only moves numbers (how far, how thick), so nothing has to be rebuilt and the screen never flickers.
import * as THREE from 'three';
import { damp } from './utils.js';

const NEAR = 200, OPEN = 5200, THICK = 2.25; // THICK: at the edge the fog hides 99.4 % of whatever is left to see

// Which computers count as really old, from what the browser tells us
export function isOldPC({ low, strong, gpu = '', reasons = [] }) {
  if (strong) return false; // ?lowspec=0
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  // Intel's plain and four-digit "HD Graphics" are from 2010-2015 (three digits and "UHD" are newer); GeForce 200-700 and Radeon HD are from the same days
  return (low && (mem <= 4 || cores <= 2)) || reasons.includes('no WebGL2') || /GMA|(?:^|[^U])HD Graphics(?! P?\d{3}\b)|GeForce (?:GT |GTX |GTS )?[2-7]\d\dM?\b|Radeon HD|llvmpipe|SwiftShader|Software|Basic Render/i.test(gpu);
}

export class ViewLimit {
  constructor(g) {
    this.g = g; this.q = new URLSearchParams(location.search).get('fog'); this.old = true; /* this branch: always */ this.k = this.on ? 1 : 0; this.slow = 0; this.n = 0; this.t = 0; this.cap = OPEN; this.update(0);
    if (this.on) console.info('short view: fog at', NEAR, 'm');
  }
  get on() { const s = this.g.settings.shortView; return this.q === '1' || (this.q !== '0' && (s ?? this.old)); }
  // called first thing each frame: how far can we see from here?
  update(dt) {
    const g = this.g, was = this.k; this.k = this.on ? Math.min(1, damp(this.k, 1.02, 1.2, dt)) : Math.max(0, damp(this.k, -0.02, 1.2, dt)); if (!was && !this.k) { g.viewCap = 0; this.cap = OPEN; return; }
    const c = g.camera.position, up = g.terrain ? Math.max(0, c.y - g.terrain.heightAt(c.x, c.z) - 12) : 0; // from the plane you see further, or you'd never find the runway
    const want = Math.min(700, NEAR + up * 1.4); this.near = dt && this.near ? damp(this.near, want, 2, dt) : want;
    this.cap = g.viewCap = this.near * (OPEN / this.near) ** (1 - this.k); // slides in and out evenly
  }
  // after the weather and the city's smog have set the fog: thicken it so the edge is never seen, and melt the foot of the sky into it
  apply() {
    const g = this.g, fog = g.scene.fog, U = g.weather.skyU, cam = g.camera; let far = g.regionCap ? Math.min(700, g.regionCap) * 4 : OPEN;
    U.uWall.value = this.k;
    if (this.k) { fog.density = Math.max(fog.density, THICK / this.cap); far = Math.min(far, this.cap, (THICK + 0.1) / fog.density); fog.color.getRGB(U.uWallCol.value, THREE.SRGBColorSpace); } // in a blizzard you see less still, so draw less
    if (Math.abs(cam.far - far) > 0.01) { cam.far = far; cam.updateProjectionMatrix(); }
  }
  // a weak machine that stays under about 22 pictures a second gets the fog too, and keeps it next time
  watch(ms, live) {
    const g = this.g; if (this.on || this.q === '0' || g.settings.shortView === false || !g.spec.low || !live || document.hidden || ms > 400) return;
    this.t += ms; this.n++; if (this.t < 20000) return; const avg = this.t / this.n; this.t = this.n = 0; this.slow = avg > 45 ? this.slow + 1 : 0;
    if (this.slow >= 3) { g.settings.shortView = true; g.saveSettings(); g.ui.note('This computer is working hard, so the fog has rolled in to speed things up. You can turn it off in the pause menu.', 'info'); }
  }
}
