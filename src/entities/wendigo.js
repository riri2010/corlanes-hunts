// The Wendigo of Frostbite Basin. Where the Yeti is raw bulk, the Wendigo is something starved and wrong: twelve feet of grey, skin-wrapped
// bone with a deer skull for a face, antlers like dead branches and two embers for eyes. It haunts the basin after dark (and now and then
// in the middle of a grey afternoon). It uses the Yeti's stalking rules: it only creeps closer while you look away, and it breaks into a
// terrifying run when you stare, or when it gets close. It also calls to you from the trees. Never answer it.
import * as THREE from 'three';
import { Yeti } from './yeti.js';
import { rand, pick } from '../core/utils.js';
import { MONSTERS } from '../data/monsters.js';


const CALLS = ['"Come out... it\'s cold... come out..." A voice you almost recognize is calling from the trees.', 'Somebody is whispering your name from the whiteout, over and over, a little closer each time.', 'A woman\'s voice, thin and sweet, calls "help me" from far out on the ice. There is nobody out there.', 'A long, rising shriek that starts as a human scream and ends as something else.'];

export class Wendigo extends Yeti {
  constructor(game) {
    super(game, 'wendigo');
    this.lbl = 'Wendigo'; this.seenLines = ['Something is standing out on the ice. It is too tall. It is too thin. It has antlers, and it is not an animal.', 'A pale, skeletal shape stands very still at the edge of the trees. The antlers are the last thing you notice. Then the eyes.', 'You see it only because it moves: a long grey arm, unfolding. It is twice as tall as a man and it is looking at you.'];
    this.timer = rand(25, 50); this.howlT = rand(35, 70); this.chaseCool = 30; this.stalkSp = 4.4;
  }
  get P() { return MONSTERS.wendigo.p; }
  get stats() { const s = this.game.stats; s.wendigo ||= { seen: 0, prints: 0, caught: 0, escaped: 0, hair: 0, chased: 0, spots: [] }; return s.wendigo; }
  canAppear() { const g = this.game; if (!super.canAppear()) return false; if (g.yeti && g.yeti.state !== 'gone') return false; return (g.weather?.night || 0) > 0.25 || Math.random() < 0.12; }
  appear(spot) { return super.appear(spot || this.findSpot(48, 90)); } // it shows up uncomfortably close
  update(dt) { // inhuman twitching, a rising heartbeat as it closes in, and the voice from the trees
    super.update(dt); if (this.state === 'gone') return;
    const g = this.game, p = g.player, d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    if (this.state === 'stalk' && d < 80) { this.dreadT = (this.dreadT ?? 0) - dt; if (this.dreadT <= 0) { const k = 1 - d / 80; this.dreadT = 0.9 - k * 0.5; g.audio?.animal('heartbeat', null, 0.3 + k * 0.7); if (d < 30) { const hh = document.getElementById('hurt'); if (hh) { hh.style.opacity = 0.1 + k * 0.15; setTimeout(() => (hh.style.opacity = 0), 160); } } } }
    this.whisperT = (this.whisperT ?? rand(8, 14)) - dt; if (this.whisperT <= 0) { this.whisperT = rand(14, 26); if (!g.modal) { g.ui.subtitle(pick(CALLS), 5); g.audio?.animal('bigfoot', this.pos, 0.45); } }
  }
  bellow() { const g = this.game, p = g.player, a = rand(0, Math.PI * 2), d = rand(80, 200); g.audio?.animal('bigfoot', new THREE.Vector3(p.pos.x + Math.sin(a) * d, p.pos.y + 6, p.pos.z + Math.cos(a) * d), 0.8); setTimeout(() => g.ui.subtitle(pick(CALLS), 6), 600); }
  inspect(pr) {
    const g = this.game, s = this.stats;
    g.ui.subtitle(pick(['A long, narrow print, barefoot, with toes that are far too long. It sank barely a centimetre into the snow. Whatever made it is enormously tall and weighs almost nothing.', 'Tall, thin prints, so far apart a person would have to leap. They come from the trees and stop next to your own boot prints.', 'The prints circle your campsite twice, then walk straight up to the window.']), 6);
    if (!pr.found) { pr.found = true; s.prints++; if (s.prints === 1) g.ui.note('Wendigo tracks. Do not follow them.', 'bad'); this.mark(pr.mesh.position, 'print'); }
  }
  startChase(why) {
    const g = this.game; super.startChase(why); this.roarNow = 1.6;
    g.ui.subtitle(why === 'stare' ? 'You looked too long. It folds onto all fours and comes across the snow like a spider. RUN!' : 'The thing in the whiteout throws its antlered head back and SCREAMS, then comes straight for you on all fours. RUN!', 5);
    this.chaseSp = 4.5;
  }
  caught() {
    const g = this.game; super.caught();
    setTimeout(() => g.ui.subtitle('The world goes grey and cold. You wake in the snow with ice in your hair, a long way from where you fell. Antler-shaped scratches circle the hollow where you lay. It let you live. This time.', 8), 1200);
  }
  onShot(origin, dir) {
    if (this.state === 'gone') return; const g = this.game; const c = this.pos.clone(); c.y += 2.2; const v = c.clone().sub(origin); const t = v.dot(dir);
    const miss = t > 0 ? v.addScaledVector(dir, -t).length() : 99; const dist = c.distanceTo(origin);
    if (miss < 0.9 && dist < 400) { g.audio?.animal('roar', this.pos, 1.5); this.flee(origin); if (this.state === 'chase') this.chaseOver(true); setTimeout(() => g.ui.subtitle('A hit! It shrieks like a hundred rusted hinges and vanishes into the snow. All you find is a splintered tine of antler, cold as a stone.', 7), 400); this.stats.hair++; }
    else super.onShot(origin, dir);
  }
}
