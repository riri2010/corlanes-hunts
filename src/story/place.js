// A place that is not on the map: the mine, the inside of the ship. It is built far above the world, and while you are in it the camera only
// sees things that belong to it (and the lamps), so it has its own dark and its own light and the map below costs next to nothing.
import * as THREE from 'three';

const LAYER = 10;
const spread = (o) => o.layers.set(LAYER);
export class Place {
  // floor: height of the floor. keep(pos, radius): pushes you back inside. look: { fog, density, sky, env, exposure }
  constructor(g, { x, y, z, floor = 'gravel', keep, look }) {
    this.g = g; this.at = new THREE.Vector3(x, y, z); this.look = look; this.on = false; this.group = new THREE.Group(); this.group.position.copy(this.at); this.group.visible = false; g.scene.add(this.group);
    this.room = { x, z, hx: 1e4, hz: 1e4, rot: 0, cos: 1, sin: 0, y0: y - 200, y1: y + 200, floor, shelter: true, set: this, y, keep: (p, r) => { p.x -= x; p.z -= z; keep(p, r); p.x += x; p.z += z; } };
    this.anchors = [];
  }
  add(o, to = this.group) { o.traverse(spread); to.add(o); return o; }
  world(x, y, z) { return new THREE.Vector3(x, y, z).add(this.at); }
  // a lamp: one of the game's own, moved to wherever is nearest to you
  lamp(x, y, z, color = 0xffa850, intensity = 14, dist = 16) { const a = { name: 'story', pts: [this.world(x, y, z)], color, intensity, dist }; this.anchors.push(a); if (this.on) this.g.lightAnchors.push(a); return a; }
  enter(x, z, yaw, dy = 0) {
    const g = this.g, p = g.player; if (!this.on) { this.on = true; this.home = p.pos.clone(); this.cam = g.camMode; g.camMode = 0; g.lightAnchors.push(...this.anchors); g.scene.traverse((o) => { if (o.isLight) o.layers.enable(LAYER); }); this.mask = g.camera.layers.mask; document.body.classList.add('inset'); this.group.visible = true; }
    g._lightT = 0; g.photos?.toggle(false); g.fishing?.putAway?.(); g.spearfish?.putAway?.(); p.stance = 'stand'; p.stand = null; p.vel.set(0, 0, 0); p.pos.copy(this.world(x, dy, z)); if (yaw !== undefined) p.yaw = yaw; p.pitch = 0; p.interior = this.room; p.updateCamera(0); this.quiet = 0; g.physics.interiors.unshift(this.room); g.physics.interiors = [...new Set(g.physics.interiors)];
  }
  leave(to, yaw) {
    if (!this.on) return; const g = this.g, p = g.player; this.on = false; this.group.visible = false; g.camMode = this.cam; g.lightAnchors = g.lightAnchors.filter((a) => !this.anchors.includes(a)); g._lightT = 0; g.physics.interiors = g.physics.interiors.filter((r) => r !== this.room); if (g.jumpscare?.busy) g.jumpscare.mask = this.mask; else { g.camera.layers.mask = this.mask; g.jumpscare?.hush(false); } document.body.classList.remove('inset');
    p.held = null; if (p.interior === this.room) p.interior = null; if (to) { p.teleport(to.x, to.z, yaw); p.pitch = 0; p.updateCamera(0); }
  }
  // the other monsters stay home, and the wind outside can't be heard down here
  update(dt) {
    if (!this.on) return; const g = this.g; if ((this.quiet -= dt) > 0) return; this.quiet = 1; for (const id of ['bigfoot', 'yeti', 'wendigo', 'skinwalker', 'cocainebear', 'rougarou', 'elilbon', 'ufo']) { const m = g[id]; if (!m) continue; if (m.state && m.state !== 'gone') (m.hide || m.reset)?.call(m); m.timer = Math.max(m.timer || 0, 90); } if (!g.jumpscare?.busy) g.jumpscare?.hush(true);
  }
  // last thing before the picture is drawn: this place's own light instead of the weather's
  light() {
    if (!this.on) return; const g = this.g, W = g.weather, L = this.look; if (!g.jumpscare?.busy) g.camera.layers.set(LAYER); const v = g.hunting?.vm; if (v && this.vm !== v) { this.vm = v; v.traverse((o) => o.layers.enable(LAYER)); }
    W.sun.intensity = 0; W.hemi.intensity = L.sky; W.hemi.color.setHex(L.tint ?? 0x8090a0); W.hemi.groundColor.setHex(L.tint2 ?? 0x403830); g.scene.environmentIntensity = L.env; g.scene.fog.color.setHex(L.fog); g.scene.fog.density = L.density; g.renderer.toneMappingExposure = L.exposure ?? 1.4;
  }
}
