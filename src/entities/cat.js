// Rockit: the barn cat. An orange tabby who naps by the stove, patrols the barn, sits out on the
// concrete apron in the sun when the door's open, chirps hello and purrs when you pet her.
import * as THREE from 'three';
import { buildQuadruped, animateRig } from './quadruped.js';
import { markAnimal } from '../core/post.js';
import { rand, pick, damp, clamp, lerp, wrapAngle } from '../core/utils.js';

const CAT_MODEL = { len: 0.5, height: 0.25, girth: 0.13, neck: 0.22, head: 0.34, leg: 0.3, color: 0xd5813a, belly: 0xf2e4cc, legColor: 0xdf9550, snout: 0xf0dcc0, tail: 0.85, earLen: 0.8, paw: true, hoof: 0xf0d6bc, tuck: 0.22, seed: 5, tailColor: 0xcf7a34 };

const PETS = [
  'Rockit pushes her head into your hand and purrs like a little outboard motor.',
  'Rockit rubs along your boot, tail straight up, and lets out a tiny chirp.',
  'Rockit flops over to show you her belly. It\'s a trap. You know it\'s a trap.',
  'Rockit kneads your sleeve with her paws, eyes half closed, purring loud.',
  'You scratch under Rockit\'s chin. She leans into it so hard she almost tips over.',
];
const SLEEP_PET = 'Rockit stretches out one paw without opening her eyes, purrs once, and keeps right on sleeping.';

export class Cat {
  // b: the barn's Builder (local coordinates), door: the barn's HingedDoor
  constructor(game, b, door) {
    this.game = game; this.b = b; this.door = door; this.name = 'Rockit';
    const m = buildQuadruped(CAT_MODEL); const r = m.userData.rig;
    r.head.scale.set(1, 1, 0.62); // short cat face instead of a dog's snout
    // tabby stripes on the back and a little pink nose
    const stripe = new THREE.MeshStandardMaterial({ color: 0xa65a22, roughness: 0.95 });
    for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 4, 10, Math.PI), stripe); s.position.set(0, 0.075, -0.13 + i * 0.075); s.rotation.y = Math.PI / 2; r.body.add(s); }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 5), new THREE.MeshStandardMaterial({ color: 0xd88a8a, roughness: 0.5 })); nose.position.set(0, -0.005, 0.05); r.head.add(nose);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.007, 5, 14), new THREE.MeshStandardMaterial({ color: 0x2a6ab8, roughness: 0.5 })); collar.position.set(0, 0.03, 0.03); collar.rotation.x = 1.0; r.neck.add(collar);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd8b84a, metalness: 0.8, roughness: 0.3 })); bell.position.set(0, -0.01, 0.065); r.neck.add(bell);
    m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    markAnimal(m); game.scene.add(m); this.model = m;
    // favourite spots in the barn (local x, height, local z)
    this.spots = {
      bed: [1.75, 0, -4.3], bowl: [-1.6, 0, -4.4], rug: [0.6, 0, -1.4], bedTop: [-3.1, 0.76, -3.7], table: [1.6, 0.78, 0.5],
      freezer: [-3.2, 0.9, 3.9], window: [2.6, 0, 4.5], doorIn: [-1, 0, 4.2], doorOut: [-1, 0, 6.0], apron: [2.4, 0, 6.6], apronL: [-3.2, 0, 6.8],
    };
    this.outside = new Set(['doorOut', 'apron', 'apronL']);
    this.pos = this.at('bed'); this.y = 0; this.yaw = 2.4; this.path = []; this.state = 'sleep'; this.timer = rand(20, 50);
    this.st = { lie: 1, headDown: 0.7 }; this.lieAmt = 1; this.sitAmt = 0; this.happy = 0; this.near = false; this.where = 'bed';
    game.interact.add(m, { prompt: () => (m.visible ? (this.state === 'sleep' ? 'Pet Rockit (she\'s napping) [E]' : 'Pet Rockit [E]') : null), action: () => this.pet(), range: 2.4, size: 1 });
  }
  at(k) { const s = this.spots[k]; const v = this.b.worldV(s[0], 0, s[2]); v.h = s[1]; return v; }
  isOut(k) { return this.outside.has(k); }
  // route through the doorway when going between inside and outside (only if the door's open)
  goTo(k) {
    const from = this.where; const out0 = this.isOut(from), out1 = this.isOut(k);
    if (out0 !== out1 && !this.door?.isOpen) return false;
    this.path = [];
    if (out0 !== out1) { this.path.push(this.at(out0 ? 'doorOut' : 'doorIn'), this.at(out0 ? 'doorIn' : 'doorOut')); }
    this.path.push(this.at(k)); this.where = k; return true;
  }
  set(s, t) { this.state = s; this.timer = t; }
  pet() {
    const g = this.game; this.happy = 6; g.audio?.animal('purr', this.pos);
    if (this.state === 'sleep' && Math.random() < 0.65) { g.ui.subtitle(SLEEP_PET, 4); return; }
    g.ui.subtitle(pick(PETS), 4); this.path = []; this.set(Math.random() < 0.45 ? 'follow' : 'sit', rand(10, 22));
    g.stats.rockitPets = (g.stats.rockitPets || 0) + 1;
  }
  pickNext() {
    const r = Math.random(), h = this.game.time.hour, day = h > 8 && h < 19;
    if (r < 0.32) { this.goTo(pick(['bed', 'bed', 'bedTop', 'rug'])); this.set('toSleep', 60); }
    else if (r < 0.44) { this.goTo('bowl'); this.set('eat', rand(5, 9)); }
    else if (r < 0.62 && day && this.door?.isOpen) { if (this.goTo(pick(['apron', 'apronL']))) this.set('sun', rand(25, 60)); else this.set('groom', 8); }
    else if (r < 0.74) { this.goTo(pick(['table', 'freezer', 'window'])); this.set('perch', rand(15, 40)); }
    else if (r < 0.88) { this.goTo(pick(['rug', 'window', 'doorIn'])); this.set('groom', rand(8, 16)); }
    else { this.goTo(pick(['rug', 'bowl', 'window', 'bed'])); this.set('prowl', rand(4, 8)); }
  }
  update(dt) {
    const g = this.game, p = g.player, m = this.model;
    const dHome = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    m.visible = dHome < 140; if (!m.visible) return;
    this.timer -= dt; this.happy = Math.max(0, this.happy - dt);
    const playerNear = dHome < 5 && !p.vehicle;
    let wantLie = 0, wantSit = 0; const st = this.st; st.headDown = 0; st.alert = false; st.tailUp = false;
    // chirp hello when you walk in
    if (playerNear && !this.near && this.state !== 'sleep' && Math.random() < 0.6) { g.audio?.animal('mrrp', this.pos); if (Math.random() < 0.5) { this.path = []; this.set('greet', rand(6, 10)); } }
    if (playerNear && !this.near && this.state === 'sleep' && Math.random() < 0.25) { st.alert = true; }
    this.near = playerNear;
    switch (this.state) {
      case 'sleep': wantLie = 1; st.headDown = 0.8; if (this.timer <= 0) this.pickNext(); break;
      case 'toSleep': if (!this.path.length) this.set('sleep', rand(60, 180)); break;
      case 'eat': if (!this.path.length) { st.headDown = 1; if (this.timer <= 0) this.pickNext(); } break;
      case 'sun': if (!this.path.length) { wantLie = this.timer < 40 ? 1 : 0; wantSit = 1 - wantLie; st.headDown = wantLie ? 0.5 : 0; } if (this.timer <= 0) { if (!this.goTo('rug')) this.timer = rand(20, 40); /* door shut: keep sunning till someone lets her in */ else this.set('prowl', 6); } break;
      case 'perch': case 'groom': if (!this.path.length) { wantSit = 1; st.headDown = this.state === 'groom' ? (Math.sin(performance.now() * 0.006) > 0 ? 0.9 : 0.3) : 0; if (playerNear) this.face(p.pos, dt); if (this.timer <= 0) this.pickNext(); } break;
      case 'prowl': if (!this.path.length && this.timer <= 0) this.pickNext(); break;
      case 'greet': st.tailUp = true; { const d = dHome; if (d > 0.9 && d < 10) this.path = [p.pos.clone()]; else { this.path = []; if (d <= 0.9) { wantSit = 1; this.face(p.pos, dt); } } } if (this.timer <= 0) { this.where = 'rug'; this.pickNext(); } break;
      case 'follow': st.tailUp = true; if (dHome > 1.2 && dHome < 20) this.path = [p.pos.clone()]; else { this.path = []; if (dHome <= 1.2) { wantSit = 1; this.face(p.pos, dt); } }
        if (this.timer <= 0 || dHome >= 20) { this.where = this.isOut(this.where) ? this.where : 'rug'; this.set('prowl', 1); } break;
      case 'sit': wantSit = 1; if (playerNear) this.face(p.pos, dt); if (this.timer <= 0) this.pickNext(); break;
    }
    // move
    let sp = 0;
    if (this.path.length) {
      const t = this.path[0]; const dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.18) { this.path.shift(); }
      else {
        sp = Math.min(this.state === 'greet' || this.state === 'follow' ? 2.2 : 0.9, d * 3); if (this.lieAmt > 0.3) sp *= 0.2;
        this.yaw += wrapAngle(Math.atan2(dx, dz) - this.yaw) * Math.min(1, dt * 7); this.pos.x += Math.sin(this.yaw) * sp * dt; this.pos.z += Math.cos(this.yaw) * sp * dt;
      }
      wantLie = 0; wantSit = 0; st.tailUp = true;
    }
    // her own routes are laid out between open spots (and hop onto furniture), so only collide while chasing you
    if (this.state === 'follow' || this.state === 'greet') g.physics.resolve(this.pos, 0.12, 0.3, { noTrees: true });
    const ground = g.physics.groundHeight(this.pos.x, this.pos.z, this.pos.y + 0.4);
    // hop up onto furniture when she's arrived at a raised spot
    const spot = this.spots[this.where]; const atSpot = !this.path.length && spot && Math.hypot(this.at(this.where).x - this.pos.x, this.at(this.where).z - this.pos.z) < 0.3;
    this.y = damp(this.y, atSpot && this.state !== 'follow' && this.state !== 'greet' ? spot[1] : 0, 9, dt);
    this.pos.y = ground;
    this.lieAmt = damp(this.lieAmt, wantLie, wantLie > this.lieAmt ? 2 : 4, dt); this.sitAmt = damp(this.sitAmt, wantSit, 5, dt);
    st.speed = sp; st.lie = this.lieAmt; st.tailWag = this.happy > 0;
    st.look = playerNear && this.state !== 'sleep' ? clamp(wrapAngle(Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.yaw), -0.9, 0.9) : 0;
    animateRig(m, st, dt);
    const r = m.userData.rig;
    if (this.sitAmt > 0.01) {
      for (const leg of r.legs) if (!leg.front) { leg.hip.rotation.x = lerp(leg.hip.rotation.x, -1.1, this.sitAmt); leg.knee.rotation.x = lerp(leg.knee.rotation.x, 2.3, this.sitAmt); }
      r.body.rotation.x = lerp(r.body.rotation.x, -0.6, this.sitAmt); r.body.position.y = lerp(r.body.position.y, r.baseY * 0.8, this.sitAmt); r.neck.rotation.x -= 0.45 * this.sitAmt;
    }
    // cat tail: up like a question mark when walking or happy, curled around her when lying down
    const t = performance.now() * 0.001;
    r.tail.rotation.x = lerp(st.tailUp || this.happy > 0 ? -2.3 + Math.sin(t * 2) * 0.08 : -0.5 + Math.sin(t * 0.8) * 0.15, 0.1, this.lieAmt);
    r.tail.rotation.y = this.lieAmt > 0.5 ? 1.0 : Math.sin(t * (this.happy > 0 ? 6 : 1.3)) * 0.25;
    r.body.scale.y = this.state === 'sleep' ? 1 + Math.sin(t * 2.2) * 0.04 : 1;
    m.position.set(this.pos.x, this.pos.y + this.y, this.pos.z); m.rotation.y = this.yaw;
  }
  face(q, dt) { this.yaw += wrapAngle(Math.atan2(q.x - this.pos.x, q.z - this.pos.z) - this.yaw) * Math.min(1, dt * 4); }
  get agentPos() { return this.model.visible ? this.pos : null; }
}
