// El Silbón ("the Whistler") of the Windswept Plains: the ghost from the plains legends of the llaneros. A tall, impossibly thin
// man in a wide straw hat, with long arms, a death's-head grin, and a sack of his father's bones over his shoulder. You hear him
// before you see him: a long, two-note whistle, and the dry rattle of bones in the sack. The old tale: when the whistle is LOUD,
// he is far away; when it is faint, he is right behind you. He walks the open prairie at dusk and in the noon heat.
// He uses the Yeti's stalking rules (creeps closer only while you look away) but he has his own habits:
//   - he counts bones. Stare him down and stand perfectly still and silent for about six seconds and he loses count, goes quiet,
//     tips his hat, and leaves a bone from the sack behind;
//   - he is afraid of dogs: a hunting dog beside you sends him off with his tail (and his whistle) between his legs;
//   - flinch, make noise, shoot, or let him get close and he charges. If he catches you he flings you into the sagebrush.
// (File and ids keep the early working name "elilbon"; the monster is called El Silbón everywhere the player sees it.)
import * as THREE from 'three';
import { Yeti } from './yeti.js';
import { rand, pick } from '../core/utils.js';
import { PLAINS } from '../world/layout.js';
import { MONSTERS } from '../data/monsters.js';


function footTexture() { // a long, narrow bare foot print (he drags his toes) with a scuff
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = 'rgba(40,30,20,0.75)'; x.beginPath(); x.ellipse(32, 84, 11, 28, 0, 0, Math.PI * 2); x.fill();
  for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(18 + i * 7, 46 - Math.abs(i - 2) * 3, 3.6, 7, 0, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = 'rgba(14,10,6,0.4)'; x.fillRect(26, 108, 12, 14);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const WHISTLE_FAR = ['A long, two-note whistle, bright and clear, drifts across the plains from the {d}. Loud like that, he has to be a long way off.', 'Somewhere to the {d} a man is whistling, high and clear: one rising note, one falling. It sounds close. The old folks say that means he is far.'];
const WHISTLE_NEAR = ['The whistle is so faint you almost miss it. A thread of sound, right behind you. Faint means near. TURN AROUND.', 'Hardly a sound: two soft notes, a breath away. The old folks say the quieter it is, the closer he stands. Do not run. Look.'];
const BELLOWS = ['A long, mournful two-note whistle drifts over the prairie from the {d}, and under it, the dry rattle of bones in a sack.', 'From the {d}: whistling. Not a bird. A man, whistling the same two notes over and over as he walks, and a click like knuckles counting bones.', 'Loud and clear, a whistle from the {d}. Every dog for ten kilometres starts to howl. The grass stands still as if it is listening.', 'A thin column of dust stands up straight to the {d}, and the whistle comes from the bottom of it.'];
const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const dirName = (dx, dz) => DIRS[((Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) % 8) + 8) % 8];

export class ElIlbon extends Yeti {
  constructor(game) {
    super(game, 'elilbon');
    this.printMat = new THREE.MeshBasicMaterial({ map: footTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.printGeo = new THREE.PlaneGeometry(0.3, 0.56); this.printGeo.rotateX(-Math.PI / 2);
    this.lbl = 'El Silbón'; this.topMul = 1.25; this.stalkSp = 4.6; this.timer = rand(25, 45); this.howlT = rand(30, 70); this.chaseCool = 30; this.duelT = 0; this.duelHint = false; this.whistleT = rand(10, 18);
    this.seenLines = ['A figure stands out on the prairie, very tall and very thin, with a huge straw hat and a lumpy sack on its back. It is whistling. You can see its breath move, and it does not make a sound.', 'A man, ten feet of him, thin as a fence post, with arms that hang to his knees and a sack that clicks when the wind moves it. The hat is turned to you. The whistling has stopped.', 'The long-armed shape under the straw hat has not moved since you saw it. Bones poke out of the top of the sack on its back. Somewhere, very close, someone starts to whistle.'];
  }
  get stats() { const s = this.game.stats; s.elilbon ||= { seen: 0, prints: 0, caught: 0, escaped: 0, hair: 0, chased: 0, spots: [], respect: 0, dogs: 0 }; return s.elilbon; }
  lair() { return null; }
  get P() { return MONSTERS.elilbon.p; }
  inBasin(x, z, pad = 0) { return Math.hypot(x - PLAINS.x, z - PLAINS.z) < PLAINS.r + pad; }
  wild(x, z) { const T = this.game.terrain; if (!this.inBasin(x, z, -25)) return false; if (T.waterDepth(x, z) > 0.05 || T.inSwamp(x, z, 20)) return false; const r = T.roadNear(x, z); if (r && r.d < r.s.half + 8) return false; if (T.nearPad(x, z, 70)) return false; const w = this.game.plains?.windmill; return !(w && Math.hypot(x - w.x, z - w.z) < 24); }
  canAppear() {
    const g = this.game; if (!super.canAppear()) return false; for (const k of ['yeti', 'wendigo', 'rougarou']) if (g[k] && g[k].state !== 'gone') return false;
    const dl = g.weather?.daylight ?? 1, hr = g.time?.hour ?? 12; return dl < 0.6 || (hr >= 11 && hr <= 15) || Math.random() < 0.1;
  }
  appear(spot) { return super.appear(spot || this.findSpot(70, 120)); }
  dogNear() { const g = this.game, p = g.player; for (const a of g.dogs?.agents || []) { if (a && Math.hypot(a.x - p.pos.x, a.z - p.pos.z) < 30) return true; } return false; }
  update(dt) {
    super.update(dt); if (this.state === 'gone') return;
    const g = this.game, p = g.player, d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    // dogs: he is afraid of them
    if ((this.state === 'stalk' || this.state === 'chase') && d < 130 && this.dogNear()) { const was = this.state === 'chase'; this.stats.dogs++; this.state = 'run'; this.timer = 12; this.walkDir = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z) + rand(-0.3, 0.3); g.audio?.animal('growl', this.pos, 0.6); g.ui.subtitle(was ? 'Your dog goes stiff-legged and barks, once, then again, and El Silbón skids, flinches like it has been kicked, and bolts. The whistle cuts off in the middle of a note.' : 'Your dog has seen it. Hackles up, a low steady growl. The tall figure flinches, whistles a single scared note, and retreats into the grass. They say he cannot stand dogs.', 7); g.ui.note('Dogs keep El Silbón away!', 'good'); return; }
    // the duel: stare, stay still, stay quiet
    if (this.state === 'stalk' && !g.modal) {
      const spd = p.vehicle ? Math.abs(p.vehicle.speed || 0) : (p.speed || 0), still = spd < 1.3 && (p.noise || 0) < 1.0 && !p.vehicle;
      if (this.stare > 0.25 && d > 16 && d < 90 && still) {
        this.duelT += dt;
        if (!this.duelHint && this.duelT > 1.5) { this.duelHint = true; g.ui.subtitle('The whistling stops. It is counting the bones in the sack now, under its breath, and it is staring at you. If you do not flinch it will lose count. Do not move. Do not blink.', 5); g.audio?.animal('heartbeat', null, 0.6); }
        if (this.duelT > 6) this.duelWon();
      } else { if (this.duelT > 1.5 && this.stare > 0.25 && !still && d < 60 && this.chaseOK() && Math.random() < dt * 0.6) { this.startChase('close'); } this.duelT = Math.max(0, this.duelT - dt * 1.5); if (this.duelT <= 0) this.duelHint = false; }
      // the whistle: loud when he is far, faint when he is near
      this.whistleT -= dt; if (this.whistleT <= 0 && this.duelT < 0.5 && d < 140) { this.whistleT = rand(16, 28); const k = d > 45; const dir = dirName(this.pos.x - p.pos.x, this.pos.z - p.pos.z); g.ui.subtitle(pick(k ? WHISTLE_FAR : WHISTLE_NEAR).replace('{d}', dir), 6); if (!k) g.audio?.animal('heartbeat', null, 0.9); }
    } else this.duelT = 0;
    if (this.state === 'stalk' && d < 80) { this.dreadT = (this.dreadT ?? 0) - dt; if (this.dreadT <= 0) { const k = 1 - d / 80; this.dreadT = 1.1 - k * 0.5; g.audio?.animal('heartbeat', null, 0.2 + k * 0.5); } }
    if (this.state === 'stalk' && d < 100) { this.rattleT = (this.rattleT ?? 1) - dt; if (this.rattleT <= 0) { this.rattleT = rand(0.7, 1.4); g.audio?.animal('knock', this.pos, 0.2); } } // bones in the sack
    this.growlT = (this.growlT ?? rand(10, 18)) - dt; if (this.growlT <= 0) { this.growlT = rand(14, 28); if (!g.modal && d < 100) g.audio?.animal('wolf', this.pos, 0.35); }
  }
  pose() { return this.state === 'stalk' ? { crouch: 0 } : null; } // he never crouches: he walks up like he has all the time in the world
  duelWon() {
    const g = this.game, p = g.player, s = this.stats; this.duelT = 0; this.duelHint = false; s.respect++; this.chaseCool = rand(150, 240);
    const first = !s.spur; if (first) { s.spur = true; g.inventory?.add({ id: 'silver_spur', qty: 1 }); }
    g.audio?.animal('knock', this.pos, 0.9);
    g.ui.subtitle(first ? 'Six seconds. It lifts a long finger and tips the huge straw hat to you, slowly, the way a man does who has lost count and does not want to start over. A bone drops from the sack and rolls to a stop in the grass at your feet. Then it turns, taking up its whistle again, and walks into the heat shimmer. The tune gets louder with every step it takes away.' : 'It loses count, mutters, tips the straw hat. You tip your head. It turns and walks away whistling, and this time the whistle gets louder as it goes. You earned that.', 10);
    g.ui.note(first ? 'El Silbón lost count of his bones. You got a Bone from the Sack! Hang it on the Monster Wall at Corlanes.' : `You outstared El Silbón. (Duels won: ${s.respect})`, 'good');
    this.state = 'run'; this.timer = 9; this.walkDir = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z) + rand(-0.3, 0.3);
  }
  bellow() {
    const g = this.game, p = g.player, a = rand(0, Math.PI * 2), d = rand(150, 320), at = new THREE.Vector3(p.pos.x + Math.sin(a) * d, p.pos.y + 3, p.pos.z + Math.cos(a) * d);
    g.audio?.animal('wolf', at, 0.55); const dir = dirName(at.x - p.pos.x, at.z - p.pos.z); setTimeout(() => g.ui.subtitle(pick(BELLOWS).replace('{d}', dir), 6), 800);
  }
  inspect(pr) {
    const g = this.game, s = this.stats;
    g.ui.subtitle(pick(['A long, narrow bare foot, far bigger than a man\'s, pressed into the hardpan and dragged at the toe. Beside it, a dusting of grey-white chalk, like bone dust.', 'Prints a metre apart, very long, with a scuff at every toe. The stride of someone ten feet tall who is not in a hurry.', 'A trail of bare footprints and, every few steps, a small dry bone fragment, as if something is leaking from a sack.']), 6);
    if (!pr.found) { pr.found = true; s.prints++; if (s.prints === 1) g.ui.note('Long bare footprints with bone dust. The old llaneros tell of this.', 'bad'); this.mark(pr.mesh.position, 'print'); }
  }
  startChase(why) {
    const g = this.game; super.startChase(why);
    g.ui.subtitle(why === 'stare' ? 'The whistle stops dead. It folds down on its long legs and comes at you across the grass in huge ten-foot bounds, the sack clattering. RUN!' : 'The whistling stops. It pulls the straw hat low and comes for you in great loping strides, the sack of bones rattling on its back like a snake. RUN!', 5);
    g.ui.note('El Silbón is chasing you! Sprint, get inside a building, jump in a truck or on a horse, shoot to scare it off, or get a dog.', 'bad');
    this.chaseSp = 4.4;
  }
  chaseOver(quiet, how) {
    const g = this.game, p = g.player; if (this.state === 'chase') this.flee(p.vehicle ? p.vehicle.pos : p.pos);
    this.stats.escaped++; if (quiet) return;
    const msg = { lost: 'The rattle fades behind you into the grass. Far away, a thin whistle starts up again. It is getting louder. Good. Louder means farther.', tired: 'It slows, stops, and stands there with its long arms hanging, the whistle starting up again, soft and sad. Then the dust closes over it.', drove: 'You floor it. In the mirror, something thin and tall in a straw hat stands in the road, one hand raised, whistling. You can see it in the mirror. You cannot hear it. That is worse.', inside: 'Long steps circle the building. Something taps on the window, one bone knuckle, politely, then a whistle, softer and softer until it is gone.' }[how];
    if (how === 'inside') g.audio?.animal('knock', this.pos, 1); else if (how === 'tired') g.audio?.animal('wolf', this.pos, 0.6);
    if (msg) setTimeout(() => g.ui.subtitle(msg, 6), 300); g.ui.note(`You escaped ${this.lbl}! (Escapes: ${this.stats.escaped})`, 'good');
  }
  caught() {
    const g = this.game, p = g.player, s = this.stats; s.caught++; g.audio?.animal('knock', this.pos, 1.3); g.audio?.animal('wolf', this.pos, 0.8);
    const dmg = { easy: 14, normal: 24, realistic: 34 }[g.settings?.difficulty || 'easy'] || 14; const amt = Math.min(dmg, p.health - 10); if (amt > 0) g.survival?.damage(amt, 'elilbon');
    const dir = this.yaw; this.hide(); this.timer = rand(90, 150); this.chaseCool = rand(120, 200); g.ui.fade(1);
    setTimeout(() => {
      if (p.vehicle) g.vehicles.exit(true);
      const T = g.terrain; let x = p.pos.x + Math.sin(dir) * 11, z = p.pos.z + Math.cos(dir) * 11; if (T.waterDepth(x, z) > 0.3) { x = p.pos.x; z = p.pos.z; }
      p.teleport(x, z, dir + Math.PI); p.pitch = -0.3; p.stamina = 0;
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; this.addPrint(x + Math.sin(a) * 2.6, z + Math.cos(a) * 2.6, a + Math.PI / 2, i % 2 ? 1 : -1); }
      this.mark(new THREE.Vector3(x, 0, z), 'seen'); g.advanceTime?.(0.2); g.ui.fade(0);
      g.ui.subtitle('A cold, bony hand closes on your collar, a smell of dust and old graves, and you are flung through the air. You come down in the sagebrush on your back with the wind knocked out of you. A ring of long bare footprints circles you, and there is one small bone laid neatly by your hand. Far off, someone is whistling. You are alive.', 9);
      g.ui.note(`${this.lbl} caught you! (${s.caught} time${s.caught > 1 ? 's' : ''}) Catch your breath.`, 'bad');
    }, 800);
  }
  onShot(origin, dir) {
    if (this.state === 'gone') return; const g = this.game; const c = this.pos.clone(); c.y += 2.6; const v = c.clone().sub(origin); const t = v.dot(dir);
    const miss = t > 0 ? v.addScaledVector(dir, -t).length() : 99; const dist = c.distanceTo(origin); const chasing = this.state === 'chase';
    this.duelT = 0; // a shot breaks the duel
    if (miss < 0.9 && dist < 400) {
      g.audio?.animal('knock', this.pos, 1.2); this.flee(origin); if (chasing) this.chaseOver(true);
      setTimeout(() => g.ui.subtitle('The round goes through the shirt and rings off bone. It looks down at the hole, then at you, and whistles two notes, almost amused, and is gone. Nothing on the ground but a scrap of burlap and a fine white dust.', 7), 400); this.stats.hair++;
    } else if (chasing) { if (miss < 5 || Math.random() < 0.35) { this.flee(origin); this.chaseOver(true); setTimeout(() => g.ui.subtitle('A shot cracks past the straw hat. The whistle rises into a shriek, and the dust closes behind it.', 5), 300); } }
    else if (dist < 450 && this.state === 'stalk') { this.startChaseSafe(origin); }
  }
  startChaseSafe(origin) { if (this.chaseOK()) this.startChase('close'); else this.flee(origin); } // a miss in a duel is an insult
  flee(from) { if (this.state === 'gone') return; this.state = 'run'; this.timer = 14; this.walkDir = Math.atan2(this.pos.x - from.x, this.pos.z - from.z) + rand(-0.4, 0.4); }
}
