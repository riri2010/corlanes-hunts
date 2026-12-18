// The hunter's own body, seen in 2nd- and 3rd-person views. Dressed from the worn clothing slots,
// holds the equipped weapon, and poses for walking, crouching, prone, aiming and sitting.
import * as THREE from 'three';
import { buildHuman, animateHuman } from './npc.js';
import { makeItemModel } from '../data/itemModels.js';
import { ITEMS } from '../data/items.js';
import { damp, clamp } from '../core/utils.js';

export const CAM_MODES = ['1st person', '3rd person', '2nd person'];

export class PlayerBody {
  constructor(game) { this.game = game; this.root = null; this.sig = ''; this.st = {}; this.gunId = null; this.gun = null; }

  outfitSig() {
    const s = this.game.inventory?.slots || {};
    return ['jacket', 'vest', 'pants', 'hat', 'boots'].map((k) => s[k] || '-').join('|');
  }

  rebuild() {
    const g = this.game, slots = g.inventory?.slots || {};
    if (this.root) { g.scene.remove(this.root); this.root = null; }
    const J = ITEMS[slots.jacket], V = ITEMS[slots.vest], P = ITEMS[slots.pants], H = ITEMS[slots.hat], B = ITEMS[slots.boots];
    const o = { skin: 0xd9a88a, shirt: J ? J.color : 0x5a6a4a, pants: P ? P.color : 0x4a4a3a, boots: B ? B.color ?? 0x3a2a1a : 0x3a2a1a, hair: 0x4a3222 };
    if (J?.tex === 'plaid') { o.shirtTex = 'plaid'; o.shirt2 = 0x1d1d1d; } else if (J?.tex === 'camo') o.shirtTex = 'camo';
    if (P?.tex === 'camo') o.pantsTex = 'camo';
    if (V) o.vest = V.color;
    const root = buildHuman(o); root.name = 'playerBody';
    const h = root.userData.h;
    if (H) { // the actual hat model, sized to the head
      const hat = makeItemModel(slots.hat); const isCowboy = H.model === 'cowboy';
      hat.scale.setScalar(isCowboy ? 1.5 : 1.25); hat.position.set(0, isCowboy ? 0.045 : 0.03, 0); h.head.add(hat);
    }
    // a hand anchor on the right forearm for the weapon
    this.hand = new THREE.Group(); h.arms.find((a) => a.sd < 0).el.add(this.hand); this.hand.position.set(0, -0.3, 0.02);
    root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    root.visible = false; g.scene.add(root);
    // first-person crawling arms: sleeves and hands that reach into view hand over hand
    if (this.fp) g.camera.remove(this.fp);
    const sleeve = new THREE.MeshStandardMaterial({ color: J ? J.color : 0x5a6a4a, roughness: 0.9 }), skin = new THREE.MeshStandardMaterial({ color: o.skin, roughness: 0.7 });
    const glove = g.inventory?.isWearing?.('gloves') ? new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.8 }) : skin;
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
    this.root = root; this.gunId = null; this.gun = null; this.sig = this.outfitSig();
  }

  setGun(id) {
    if (this.gunId === id) return; this.gunId = id;
    if (this.gun) { this.gun.parent?.remove(this.gun); this.gun = null; }
    if (!id || !this.root) return;
    const m = makeItemModel(id); m.traverse((c) => { if (c.isMesh) c.castShadow = true; });
    const wrap = new THREE.Group(); wrap.add(m);
    // carried in the torso frame so it points where the body points
    this.root.userData.h.torso.add(wrap); this.gun = wrap; this.gunBow = ITEMS[id]?.wtype === 'bow';
  }

  // view: 0 first person (body hidden), 1 third, 2 second
  update(dt, view) {
    const g = this.game, p = g.player;
    if (!this.root || this.sig !== this.outfitSig()) this.rebuild();
    const R = this.root, h = R.userData.h;
    this.updateFP(dt, view);
    const show = view !== 0 && !p.vehicle;
    R.visible = show; if (!show) return;
    this.setGun(g.inventory?.weapon || null);
    const st = this.st; const hunt = g.hunting; const aiming = !!hunt?.aiming || !!hunt?.binos;
    // place the body; the model faces +z so it needs yaw + PI to face where the player looks
    const prone = p.stance === 'prone' && !p.stand, crouch = (p.stance === 'crouch' || p.stand) && !prone;
    R.position.copy(p.pos); R.rotation.set(0, p.yaw + Math.PI, 0, 'YXZ');
    st.speed = p.speed; st.sit = false; st.anim = null; st.look = 0;
    st.lookDown = clamp(-p.pitch * 0.6, -0.5, 0.6);
    animateHuman(R, st, dt);
    // stance overrides
    this.pr = damp(this.pr || 0, prone ? 1 : 0, 8, dt); this.cr = damp(this.cr || 0, crouch ? 1 : 0, 10, dt);
    if (this.cr > 0.01) {
      const k = this.cr; h.hips.position.y -= 0.36 * h.s * k;
      for (const l of h.legs) { l.hip.rotation.x = l.hip.rotation.x * (1 - k) - 1.35 * k + (l.sd > 0 ? 0.25 : -0.1) * k; l.knee.rotation.x = l.knee.rotation.x * (1 - k) + 2.0 * k; }
      h.torso.rotation.x = 0.25 * k;
    } else h.torso.rotation.x = 0;
    for (const l of h.legs) { l.hip.rotation.z = 0; l.knee.rotation.z = 0; } h.hips.rotation.y = 0; h.hips.rotation.z = 0;
    if (this.pr > 0.01) {
      // lie face down: tip the whole body forward around the feet, then slide it back so the head is at the player's spot.
      // In this frame the body's +y points the way you crawl and +z points into the ground.
      const k = this.pr; R.rotation.x = (Math.PI / 2) * k;
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      const ph = p.crawlPh || 0, cr = this.cw = damp(this.cw || 0, p.speed > 0.12 ? 1 : 0, 6, dt); // how much we're crawling
      const surge = Math.sin(ph * 2) * 0.05 * cr; // the body lurches forward with each pull
      R.position.x -= fx * (1.25 - surge) * k; R.position.z -= fz * (1.25 - surge) * k; R.position.y += 0.12 * k;
      h.hips.position.y = 0.95 * h.s;
      h.hips.rotation.y = Math.sin(ph) * 0.14 * cr * k; h.hips.rotation.z = Math.sin(ph) * 0.06 * cr * k; // hips roll side to side
      // leopard crawl legs: one knee draws up and out to the side, then pushes back straight, alternating
      for (const l of h.legs) {
        const lift = cr * Math.max(0, Math.sin(ph + (l.sd > 0 ? Math.PI : 0)));
        const thigh = l.sd * (0.12 + 1.15 * lift), shin = -l.sd * 1.25 * lift;
        l.hip.rotation.x = l.hip.rotation.x * (1 - k); l.knee.rotation.x = l.knee.rotation.x * (1 - k) + 0.12 * k; // toes dug in
        l.hip.rotation.z = thigh * k; l.knee.rotation.z = shin * k;
        const boot = l.knee.children[1]; if (boot) { boot.rotation.x = 1.35 * k; boot.position.y = (-0.44 - 0.08 * k) * h.s; boot.position.z = 0.05 * (1 - k) * h.s; } // feet laid flat, soles up
      }
      h.torso.rotation.x = -0.32 * k * (1 - cr * 0.55); // chest up on the elbows; flatter while moving
      h.torso.rotation.y = -Math.sin(ph) * 0.1 * cr * k;
      h.head.rotation.x = (-1.0 - clamp(p.pitch, -0.4, 0.6) * 0.7) * k + st.lookDown * (1 - k);
      this._prone = { k, cr, ph };
    } else this._prone = null; h.torso.rotation.y = this._prone ? h.torso.rotation.y : 0;
    // arms: carry the weapon at the hip, shoulder it when aiming
    if (this.gun) {
      const a = this.ai = damp(this.ai || 0, aiming ? 1 : 0, 10, dt);
      const R1 = h.arms.find((x) => x.sd < 0), L1 = h.arms.find((x) => x.sd > 0);
      const pitchUp = clamp(p.pitch, -0.8, 0.8) * a;
      // right hand on the grip, left hand out under the fore-end; both angle in toward the gun
      R1.sh.rotation.x = -0.45 - 0.8 * a - pitchUp; R1.sh.rotation.z = 0.3; R1.el.rotation.x = -0.95 - 0.35 * a;
      L1.sh.rotation.x = -0.85 - 0.6 * a - pitchUp; L1.sh.rotation.z = -0.4; L1.el.rotation.x = -0.45 + 0.15 * a;
      const s = h.s;
      if (this.gunBow) { this.gun.position.set(0.12 * s, 0.32 * s + 0.2 * a, 0.42 * s); this.gun.rotation.set(-pitchUp, Math.PI, -0.25 * (1 - a)); }
      else { // muzzle forward and a bit down at the ready, up on the shoulder when aiming
        this.gun.position.set(-0.07 * s, 0.24 * s + 0.24 * a, 0.3 * s - 0.05 * a);
        this.gun.rotation.set(0.35 * (1 - a) - pitchUp, Math.PI, 0);
      }
      if (hunt?.reloadT > 0) this.gun.rotation.x += 0.5;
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
