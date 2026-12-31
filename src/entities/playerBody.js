// The hunter's own body, seen in 2nd- and 3rd-person views. Dressed from the worn clothing slots,
// holds the equipped weapon, and poses for walking, crouching, prone, aiming and sitting.
import * as THREE from 'three';
import { buildHuman, animateHuman, reachTo, forgetHuman } from './human.js';
import { makeItemModel } from '../data/itemModels.js';
import { ITEMS } from '../data/items.js';
import { BUCKLES } from '../data/buckles.js';
import { applyLook, beltColor, pack } from '../data/looks.js';
import { damp, clamp } from '../core/utils.js';

const _g = new THREE.Vector3(), _f = new THREE.Vector3(), _v = new THREE.Vector3(), _p1 = new THREE.Vector3(-0.75, -0.6, -0.35), _p2 = new THREE.Vector3(0.65, -0.8, 0.1);
export const SLOTS = ['jacket', 'vest', 'pants', 'hat', 'boots', 'gloves', 'buckle'];
export const CAM_MODES = ['1st person', '3rd person', '2nd person'];

// what somebody looks like in these clothes (also used for the rider on a quad or horse, and for friends in multiplayer)
export function lookFor(slots, look) {
  const J = ITEMS[slots.jacket], V = ITEMS[slots.vest], P = ITEMS[slots.pants], H = ITEMS[slots.hat], B = ITEMS[slots.boots], L = ITEMS[slots.gloves];
  const o = { skin: 0xd9a88a, shirt: J ? J.color : 0x5a6a4a, pants: P ? P.color : 0x4a4a3a, boots: B ? B.color ?? 0x3a2a1a : 0x3a2a1a, hair: 0x4a3222, eyes: 0x4a6a3a };
  if (J?.tex === 'plaid') { o.shirtTex = 'plaid'; o.shirt2 = 0x1d1d1d; } else if (J?.tex === 'camo') o.shirtTex = 'camo';
  if (P?.tex === 'camo') o.pantsTex = 'camo'; if (V) o.vest = V.color; if (L) o.gloves = L.color ?? 0x3a2a1a;
  if (H?.model === 'cowboy') { o.hat = H.color; o.hatBand = H.band ?? 0x2a1c12; } else if (H?.model === 'cap') { o.cap = H.color; o.capLogo = 0xe8dcb8; } else if (H) { o.toque = H.color; if (slots.hat === 'hat_trapper') o.flaps = 1; }
  if (Object.hasOwn(BUCKLES, slots.buckle || '')) { o.buckle = slots.buckle; o.belt = beltColor(look); }
  return applyLook(o, look);
}

export class PlayerBody {
  constructor(game) { this.game = game; this.root = null; this.sig = ''; this.st = {}; this.gunId = null; this.gun = null; }

  outfitSig() {
    const s = this.game.inventory?.slots || {};
    return SLOTS.map((k) => s[k] || '-').join('|') + '|' + pack(this.game.stats?.look);
  }

  // hats come off while you pick your hair, so you can see it
  bare() { const W = this.game.wardrobe; return !!W?.on && W.tab === 'face'; }

  rebuild() {
    const g = this.game, s = g.inventory?.slots || {}, o = lookFor(this.bare() ? { ...s, hat: null } : s, g.stats?.look); if (this.look && g.wardrobe?.on) forgetHuman(this.look); this.look = o;
    if (this.root) { g.scene.remove(this.root); this.root = null; }
    const root = buildHuman(o); root.name = 'playerBody';
    root.visible = false; g.scene.add(root);
    // first-person crawling arms: sleeves and hands that reach into view hand over hand
    if (this.fp) g.camera.remove(this.fp);
    const sleeve = new THREE.MeshStandardMaterial({ color: o.shirt, roughness: 0.9 }), skin = new THREE.MeshStandardMaterial({ color: o.skin, roughness: 0.7 });
    const glove = o.gloves !== undefined ? new THREE.MeshStandardMaterial({ color: o.gloves, roughness: 0.8 }) : skin;
    this.fp = new THREE.Group(); this.fpArms = [];
    for (const sd of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(sd * 0.2, -0.3, 0.1);
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.42, 4, 8), sleeve); fore.rotation.x = Math.PI / 2; fore.position.z = -0.25; arm.add(fore);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), sleeve); cuff.rotation.x = Math.PI / 2; cuff.position.z = -0.47; arm.add(cuff);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.035, 0.11), glove); hand.position.set(-sd * 0.01, -0.01, -0.54); hand.rotation.z = sd * 0.15; arm.add(hand);
      const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.06), glove); thumb.position.set(-sd * 0.05, 0, -0.51); thumb.rotation.y = -sd * 0.5; arm.add(thumb);
      arm.traverse((m) => { if (m.isMesh) { m.renderOrder = 10; m.castShadow = false; m.material = m.material.clone(); m.material.depthTest = false; } }); // drawn over the ground like a viewmodel
      this.fp.add(arm); this.fpArms.push({ arm, sd });
    }
    this.fp.visible = false; g.camera.add(this.fp);
    this.root = root; this.gunId = null; this.gun = null; this.sig = this.outfitSig() + this.bare();
  }

  setGun(id) {
    if (this.gunId === id) return; this.gunId = id;
    if (this.gun) { this.gun.parent?.remove(this.gun); this.gun = null; }
    if (!id || !this.root) return;
    const m = makeItemModel(id);
    const wrap = new THREE.Group(); wrap.add(m);
    // carried in the torso frame so it points where the body points
    this.root.userData.h.torso.add(wrap); this.gun = wrap; this.gunBow = ITEMS[id]?.wtype === 'bow';
    // where the hands go, from the size of the gun: behind the trigger, and out under the fore-end
    const b = new THREE.Box3().setFromObject(m), len = b.max.z - b.min.z; this.grip = new THREE.Vector3(0, -0.035, 0.035); this.fore = new THREE.Vector3(0, -0.02, Math.max(b.min.z * 0.52, -0.42)); if (len < 0.4) this.fore.set(0.03, -0.05, 0.04); // a handgun: both hands on the grip
  }

  // view: 0 first person (body hidden), 1 third, 2 second
  update(dt, view) {
    const g = this.game, p = g.player;
    if (!this.root || this.sig !== this.outfitSig() + this.bare()) this.rebuild();
    const R = this.root, h = R.userData.h;
    this.updateFP(dt, view);
    const show = view !== 0 && !p.vehicle && !g.rodeo?.on;
    R.visible = show; if (!show) return;
    this.setGun(g.wardrobe?.on ? null : g.inventory?.weapon || null);
    const st = this.st; const hunt = g.hunting; const aiming = !!hunt?.aiming || !!hunt?.binos;
    // place the body; the model faces +z so it needs yaw + PI to face where the player looks
    const prone = p.stance === 'prone' && !p.stand, crouch = (p.stance === 'crouch' || p.stand) && !prone;
    R.position.copy(p.pos); R.rotation.set(0, p.yaw + Math.PI, 0, 'YXZ');
    st.speed = p.speed; st.sit = false; st.anim = null; st.look = 0;
    st.lookDown = clamp(-p.pitch * 0.6, -0.5, 0.6);
    st.crouch = damp(st.crouch || 0, crouch ? 1 : 0, 10, dt); animateHuman(R, st, dt);
    this.pr = damp(this.pr || 0, prone ? 1 : 0, 8, dt);
    if (this.pr > 0.01) {
      // lie face down: tip the whole body forward around the feet, then slide it back so the head is at the player's spot.
      // In this frame the body's +y points the way you crawl and +z points into the ground.
      const k = this.pr; R.rotation.x = (Math.PI / 2) * k;
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      const ph = p.crawlPh || 0, cr = this.cw = damp(this.cw || 0, p.speed > 0.12 ? 1 : 0, 6, dt); // how much we're crawling
      const surge = Math.sin(ph * 2) * 0.05 * cr; // the body lurches forward with each pull
      R.position.x -= fx * (1.25 - surge) * k; R.position.z -= fz * (1.25 - surge) * k; R.position.y += 0.12 * k;
      h.hips.position.y = 0.95 * h.s; h.hips.position.x = 0;
      h.hips.rotation.y = Math.sin(ph) * 0.14 * cr * k; h.hips.rotation.z = Math.sin(ph) * 0.06 * cr * k; // hips roll side to side
      // leopard crawl legs: one knee draws up and out to the side, then pushes back straight, alternating
      for (const l of h.legs) {
        const lift = cr * Math.max(0, Math.sin(ph + (l.sd > 0 ? Math.PI : 0)));
        const thigh = l.sd * (0.12 + 1.15 * lift), shin = -l.sd * 1.25 * lift;
        l.hip.rotation.x = l.hip.rotation.x * (1 - k); l.knee.rotation.x = l.knee.rotation.x * (1 - k) + 0.12 * k; // toes dug in
        l.hip.rotation.z = thigh * k; l.knee.rotation.z = shin * k;
        l.foot.rotation.x = l.foot.rotation.x * (1 - k) + 1.2 * k; l.foot.rotation.z = 0; // feet laid flat, soles up
      }
      h.torso.rotation.x = -0.32 * k * (1 - cr * 0.55); // chest up on the elbows; flatter while moving
      h.torso.rotation.y = -Math.sin(ph) * 0.1 * cr * k;
      h.head.rotation.x = (-1.0 - clamp(p.pitch, -0.4, 0.6) * 0.7) * k + st.lookDown * (1 - k);
      this._prone = { k, cr, ph };
    } else this._prone = null;
    // arms: carry the weapon across the body, shoulder it when aiming; both hands are put on it wherever it is
    if (this.gun) {
      const a = this.ai = damp(this.ai || 0, aiming ? 1 : 0, 10, dt), L = (x, y) => x + (y - x) * a, R1 = h.arms[0], L1 = h.arms[1], up = clamp(p.pitch, -0.9, 0.9) * a, s = h.s, G = this.gun, bob = Math.sin((st.ph || 0) * Math.PI * 4) * 0.012 * clamp(p.speed / 2, 0, 1) * (1 - a);
      h.torso.rotation.y = h.torso.rotation.y * (1 - a) - (this.gunBow ? 0.5 : 0.34) * a; h.neck.rotation.y -= h.torso.rotation.y * a * 0.8; // side-on to the target, cheek on the stock
      if (this.gunBow) { G.position.set(L(0.2, 0.16) * s, L(0.2, 0.6) * s + bob, L(0.3, 0.46) * s); G.rotation.set(-up, Math.PI - h.torso.rotation.y * a, -0.35 * (1 - a), 'YXZ'); }
      else { G.position.set(L(-0.1, -0.05) * s, L(0.2, 0.655) * s + bob + Math.max(0, up) * 0.05, L(0.24, 0.27) * s); G.rotation.set(L(0.38, 0) - up, Math.PI + L(0.62, 0) - h.torso.rotation.y * a, L(-0.25, 0), 'YXZ'); if (a > 0.3) h.head.rotation.z = -0.14 * a; }
      if (hunt?.reloadT > 0) G.rotation.x += 0.35;
      G.updateMatrix(); const grip = this.grip, fore = this.fore; _g.copy(this.gunBow ? _v.set(0.02, 0.0, 0.3 + 0.32 * a) : grip).applyMatrix4(G.matrix); _f.copy(this.gunBow ? _v.set(0, 0, 0.02) : fore).applyMatrix4(G.matrix); const k = 1 - (this._prone?.k || 0);
      reachTo(R, R1, _g, _p1, k); reachTo(R, L1, _f, _p2, k); R1.hand.rotation.set(-0.25 * a, 0, 0); L1.hand.rotation.set(-0.3, 0, 0);
    }
    if (this._prone) this.proneArms(h, this._prone, aiming, p);
  }
  updateFP(dt, view) {
    const g = this.game, p = g.player, hunt = g.hunting; if (!this.fp) return;
    const want = view === 0 && !p.vehicle && !p.stand && p.stance === 'prone' && p.speed > 0.1 && !hunt?.aiming && !hunt?.binos && !g.modal;
    this.fpW = damp(this.fpW || 0, want ? 1 : 0, 6, dt); this.fp.visible = this.fpW > 0.02; if (!this.fp.visible) return;
    const ph = p.crawlPh || 0, w = this.fpW;
    for (const { arm, sd } of this.fpArms) {
      const r = Math.sin(ph + (sd < 0 ? Math.PI : 0)); // >0 reaching forward into view, <0 pulling back down past you
      arm.rotation.x = (-0.4 + 0.3 * Math.max(0, r) - 0.2 * Math.max(0, -r)) * w - (1 - w) * 0.9;
      arm.rotation.y = sd * (0.3 + 0.1 * Math.max(0, r)); // angled in toward the middle of the view
      arm.position.z = 0.12 - 0.12 * r * w + (1 - w) * 0.3; arm.position.y = -0.2 - 0.05 * Math.max(0, -r);
    }
  }
  // arms and rifle while lying down: elbows planted, hand-over-hand when crawling, rifle shouldered when aiming
  proneArms(h, { k, cr, ph }, aiming, p) {
    const L = (a, b, t) => a + (b - a) * t; const a = this.ai || 0; const pitch = clamp(p.pitch, -0.4, 0.6);
    for (const ar of h.arms) {
      const r = 0.5 + 0.5 * Math.sin(ph + (ar.sd < 0 ? Math.PI : 0)); // 1 = reaching out ahead, 0 = pulled back under the chest
      let sx = -2.5, el = -1.57, sz = -ar.sd * 0.28; // resting on both elbows
      sx = L(sx, L(-1.95, -2.95, r), cr); el = L(el, L(-1.45, -0.2, r), cr); sz = L(sz, ar.sd * 0.12, cr);
      if (this.gun) { sx = L(sx, -2.55 - pitch * 0.8, a); el = L(el, -1.75, a); sz = L(sz, -ar.sd * 0.36, a); }
      ar.sh.rotation.x = L(ar.sh.rotation.x, sx, k); ar.el.rotation.x = L(ar.el.rotation.x, el, k); ar.sh.rotation.z = L(ar.sh.rotation.z, sz, k);
    }
    if (this.gun) {
      const s = h.s, c = cr * (1 - a), up = this.gunBow ? 0.1 : 0;
      // crawling: rifle slung along the right side; still or aiming: out in front of the face on the elbows
      const px = L(-0.07, -0.3, c), py = L(0.74 + up, 0.48, c), pz = L(-0.14 - a * 0.04, -0.02, c);
      this.gun.position.set(L(this.gun.position.x, px * s, k), L(this.gun.position.y, py * s, k), L(this.gun.position.z, pz * s, k));
      const rx = -Math.PI / 2 - pitch * a * 0.9 + 0.08 * (1 - a);
      this.gun.rotation.set(L(this.gun.rotation.x, rx, k), Math.PI, L(this.gun.rotation.z, c * 0.5, k));
    }
  }
}
