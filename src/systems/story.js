// The story. Chapter 1, "The Missing Camera": Greg's trail camera has gone quiet up the Trapline. You find it smashed, follow
// tracks that are too big to be Bigfoot's to a torn-up camp, hear what Walt and Old Amos know, and look at the pictures with Greg.
// Everything it needs to remember is in g.stats.story, so it is saved with the game and can be left and picked up at any time.
// It has its own way in from the home screen (ui/title.js) and its own autosave; g.stats.mode is 'story' there, and in the open world nobody brings it up.
// The chapters after the first are files of their own in src/story/; this one hands over to whichever you are in.
// Greg starts it (systems/talk.js); Walt (world/towns.js) and Old Amos (systems/oldman.js) ask here first if they have a part to play.
import * as THREE from 'three';
import { makeItemModel } from '../data/itemModels.js';
import { Bigfoot } from '../entities/bigfoot.js';
import { Creature } from '../entities/creature.js';
import { warmCreatures } from '../entities/monsterBody.js';
import { Tex } from '../core/textures.js';
import { Mine } from '../story/mine.js';
import { Run } from '../story/run.js';
import { Lights } from '../story/lights.js';
import { Night } from '../story/night.js';
import { Giant } from '../story/giant.js';
import { buildSkull } from '../story/skull.js';
import { Deer } from '../story/deer.js';
import { clamp, fmtMoney, lerp, wrapAngle } from '../core/utils.js';

const CAM = [-686, -593.5], TREE = [-786, -725], CAMP = [-1008, -872], BACK = [40, 166], PAY = 5000, BUCKLE = 'buckle_night', BIG = 7;
const FIND = { tent: [-1.6, -1.2, 'Look inside the ripped tent [E]'], book: [2.6, 1.5, 'Read the notebook [E]'], boot: [0.3, 3.4, 'Look in the boot [E]'] }; // the three things to find in the camp, metres from its middle
const STEPS = {
  camera: ["Find Greg's trail camera", CAM], tree: ['Follow the giant tracks', TREE], camp: ['Follow the tracks to the logging camp', CAMP], walt: ['Ask Walt about Danny (Whistle Stop General Store)', 'Walt'],
  amos: ['Talk to Old Amos (gas station, Whistle Stop)', 'Old Amos'], greg: ['Take the memory card to Greg', [40, 200]], back: ['Look behind Corlanes', BACK],
};
const PICS = [
  ['2:14 AM, three nights ago', 'Greg: That is a big bull elk. So far so good. Nice animal.'],
  ['1:47 AM, two nights ago', 'Greg: Is that... that is BIGFOOT. A real picture of Bigfoot! But look at him go. He is running flat out.'],
  ['1:48 AM, two nights ago', 'Greg: And one minute later that thing. The Wendigo. Same direction. Boss, they are not hunting. They are running AWAY from something.'],
  ['1:49 AM, two nights ago', 'Greg: What is... is that an EYE? It is right up against the lens. The camera is three metres up that tree!'],
  ['3:12 AM, LAST NIGHT', 'Greg: Hold on. Last night? The camera was already smashed last night. So who took this one? And Boss... is that not YOUR barn?'],
];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _n = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, ...o });

function trackTexture() { // three long toes with claws, nothing like a foot you know
  const c = document.createElement('canvas'); c.width = 96; c.height = 160; const x = c.getContext('2d'); x.fillStyle = 'rgba(14,10,6,.86)'; x.strokeStyle = 'rgba(14,10,6,.86)'; x.lineCap = 'round';
  x.beginPath(); x.ellipse(48, 112, 26, 38, 0, 0, 7); x.fill(); for (const [a, b, d, e] of [[36, 88, 17, 38], [48, 84, 48, 24], [60, 88, 79, 38]]) { x.lineWidth = 17; x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke(); x.lineWidth = 5; x.beginPath(); x.moveTo(d, e); x.lineTo(d + (d - a) * 0.35, e - 20); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function tentTexture() { // orange nylon with seams, and four long slashes down the front
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#b8622a'; x.fillRect(0, 0, 1024, 256); x.strokeStyle = 'rgba(70,30,10,.55)'; x.lineWidth = 3; for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(i * 128 + 60, 0); x.lineTo(i * 128 + 60, 256); x.stroke(); } x.fillStyle = 'rgba(60,40,20,.35)'; x.fillRect(0, 236, 1024, 20);
  for (const [at, w] of [[230, 1], [700, 0.8]]) for (let i = 0; i < 4; i++) for (const [k, col] of [[1.6, '#e6a878'], [1, '#080605']]) { const a = at + i * 34, t = 66 + (i % 2) * 12, b = 226 - (i % 3) * 14; x.fillStyle = col; x.beginPath(); x.moveTo(a, t); for (let q = 1; q <= 10; q++) x.lineTo(a - q * 5 + 8 * w * k * Math.sin(q / 10 * Math.PI) + (q % 2) * 2, t + (b - t) * q / 10); for (let q = 9; q > 0; q--) x.lineTo(a - q * 5 - 8 * w * k * Math.sin(q / 10 * Math.PI) - (q % 2) * 2, t + (b - t) * q / 10); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function glow(draw, w = 128, h = 128) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export class Story {
  constructor(game) {
    this.game = game; this.chapters = {}; for (const C of [Mine, Run, Lights, Night, Giant, Deer]) { const c = new C(this); this.chapters[c.n] = c; } this.props = null; this.key = ''; this.t = 0; this.sc = null; this.spots = [];
    const el = (this.hud = document.createElement('div')); el.id = 'storyHud'; el.className = 'hidden'; document.getElementById('topright').append(el);
  }
  get S() { return this.game.stats?.story; } // { ch, step, found: {tent, book, boot}, hold, done: last chapter finished }
  get step() { const S = this.S; return S && S.step !== 'end' ? S.step : null; }
  get C() { return this.step && this.S.ch > 1 ? this.chapters[this.S.ch] : null; } // the chapter you are in, after the first
  // the chapter Greg offers: the one picked on the home screen, or the next one you have not finished
  get next() { const S = this.S; if (!S || S.step !== 'end') return null; if (S.want) return this.chapters[S.want] || null; for (const from of [S.done + 1, 2]) for (let n = from; n < 9; n++) if (this.chapters[n] && !S.fin?.[n] && (S.fin || n > S.done)) return this.chapters[n]; return null; }
  more(n) { return this.chapters[n] ? `Talk to Greg when you are ready for chapter ${n}.` : `To be continued in chapter ${n}...`; }
  // the headlamp, a shot, and the light: only a chapter that is on cares
  get lampK() { return this.C?.lampK ?? 1; }
  lamp(inp) { return this.C?.lamp?.(inp) || false; }
  shot() { this.C?.shot?.(); }
  light() { this.C?.light(); }
  get on() { return this.game.stats?.mode === 'story'; } // playing the story, not the open world
  get isNight() { const h = this.game.time.hour; return h >= 21.5 || h < 5; }
  keep() { if (this.on) this.game.save?.auto(); }
  go(step, note) { const g = this.game; this.S.step = step; this.t = 0; setTimeout(() => this.keep(), 50); g.audio?.pickup(); if (note !== false) g.ui.note(`📖 ${note || STEPS[step][0]}. Follow the yellow ! on your map (M).`, 'good'); this.build(); }
  enter(note) { const g = this.game; this.t = 0; setTimeout(() => this.keep(), 50); g.audio?.pickup(); if (note) g.ui.note(`📖 ${note}. Follow the yellow ! on your map (M).`, 'good'); this.build(); } // a new step in a later chapter
  keeper(name) { return this.game.newKeepers?.find((k) => k.name === name); }
  // where the yellow ! goes
  get goal() {
    if (!this.S && this.on) return { x: 40, z: 200, text: 'Go inside Corlanes and talk to Greg' };
    const s = this.step; if (!s || this.S.hold) return null; if (this.C) return this.C.goal; const at = STEPS[s][1], g = this.game;
    if (typeof at === 'string') { const k = this.keeper(at); return k ? { x: k.pos.x, z: k.pos.z, text: STEPS[s][0] } : null; }
    let text = STEPS[s][0]; if (s === 'back' && !this.isNight) text = 'Come back after 10 PM and look behind Corlanes'; if (s === 'camp') { const n = Object.keys(this.S.found).length; if (n) text = `Search the torn-up camp (${n} of 3 clues)`; }
    if (s === 'greg' && !g.greg.open) text += ' (he opens at 6 AM)'; return { x: at[0], z: at[1], text };
  }

  // ------------------------------------------------------------ Greg
  greet() { if (this.C) return this.C.greet?.() || null; return this.S || !this.on ? (this.step === 'greg' ? 'Greg: Boss! Did you find it? Come over to the counter.' : null) : 'Greg: Boss, am I glad to see you. Come over to the counter. Something strange is going on.'; }
  gregOption(end) {
    const g = this.game, S = this.S, s = this.step, say = (text, opts) => g.ui.dialogue('Greg', 'Chapter 1: The Missing Camera', text, opts);
    if (!S && !this.on) return null;
    if (!S) return { label: '⭐ STORY: What is going on, Greg?', fn: () => say('Something has been scaring folks at night. Dogs barking at nothing. Trees snapping up on the ridge. I put a trail camera up the Trapline Logging Road to see what it is, and two nights ago it just... stopped.', [
      { label: 'What do you think it is?', fn: () => say('I would have said a bear. But Hank will not go near the back door, and Hank is not scared of anything except the vacuum. Would you drive up there and find my camera? I would go myself, but... well. I do not want to.', [
        { label: 'I will find it. (Start chapter 1)', fn: () => { end(); this.start(); } }, { label: 'Not right now.', fn: end }]) },
      { label: 'Not right now.', fn: end }]) };
    if (this.C) return this.C.gregSays(end); const next = this.next; if (next) return next.offer(end);
    if (S.done > 1) return { label: '⭐ STORY: What happens now, Greg?', fn: () => say('I do not know, Boss. But it is not over. Get some rest while you can.', [{ label: `To be continued in chapter ${S.done + 1}...`, fn: end }]) };
    if (S.done) return { label: '⭐ STORY: What was that thing, Greg?', fn: () => say('I have been thinking about it all day. Those trees out back were snapped off as high as my roof. Old Amos says it came down from under the mountain. Keep your doors locked, Boss. This is not over.', [{ label: 'To be continued in chapter 2...', fn: end }]) };
    if (s === 'greg') return { label: '⭐ STORY: I found the memory card.', fn: () => { end(); this.pictures(0); } };
    return { label: '⭐ STORY: What was I doing again?', fn: () => say({ camera: 'My trail camera, up the Trapline Logging Road, by the tree stand. Look for the yellow ! on your map.', tree: 'You found the camera smashed? And tracks? Follow them. Carefully.', camp: 'The tracks go up to the old logging camp? See if anybody is up there, and if they are okay.', walt: 'Danny is Walt\'s nephew. Walt runs the general store over in Whistle Stop. Go and ask him.', amos: 'Old Amos? The fella in the rocking chair at the gas station in Whistle Stop? If Walt says he knows something, go ask him.', back: 'Come back after dark, about ten, and look behind the store. I am NOT going out there.' }[s], [
      { label: 'I am on it.', fn: () => { S.hold = false; end(); } }, S.hold ? null : { label: 'I will do it later. (Hide the yellow !)', fn: () => { S.hold = true; end(); g.ui.note('📖 The story will wait for you. Talk to Greg when you want to carry on.', 'info'); } }].filter(Boolean)) };
  }
  start() { const g = this.game; g.stats.story = { ch: 1, step: 'camera', found: {}, done: 0 }; g.audio?.animal('heartbeat', null, 1); this.card('CHAPTER 1', 'The Missing Camera'); this.go('camera'); }
  card(a, b) { // the big title across the screen
    const e = document.createElement('div'); e.className = 'storyCard'; e.innerHTML = `<b>${a}</b><span>${b}</span>`; document.body.append(e); setTimeout(() => e.remove(), 5200);
  }

  // ------------------------------------------------------------ the people who help. They return true if the story had something to say
  walt(shop) {
    const g = this.game; if (this.step !== 'walt') return false; const say = (t, o) => g.ui.dialogue('Walt', 'Whistle Stop General Store', t, o);
    say('You have been up at Camp 4? You found Danny\'s camp? Thank goodness somebody went. He is okay. He is asleep in my back room. Ran the whole way down the mountain in his socks.', [
      { label: 'What did he see?', fn: () => say('He says something walked around his tent all night. Then it called his name. And it used MY voice. I was here in the store, forty kilometres away. Then the ground shook, and whatever was talking stopped, and ran.', [
        { label: 'Something scared IT?', fn: () => say('That is what I said. There is only one man I know who has seen tracks like that. Old Amos. He sits out front of the gas station all day in that rocking chair. Nobody ever asks him about 1962. Maybe you should.', [{ label: 'Thanks, Walt. Look after Danny.', fn: () => this.go('amos') }]) }]) },
      { label: 'Actually, I am here to shop.', fn: shop }]); return true;
  }
  amos(other) {
    const g = this.game; if (this.step !== 'amos') return false; const say = (t, o) => g.ui.dialogue('Old Amos', 'Rocking chair, Gas-N-Go, Whistle Stop', t, o);
    say('Three toes. Long as a canoe paddle. That is what you came to ask me about. I can see it on your face.', [
      { label: 'How did you know?', fn: () => say('Because I had that same face in the fall of 1962. We were cutting timber up at Camp 4. First the animals left. Then Bigfoot came through, and he did not even look at us. He was running. They were ALL running.', [
        { label: 'Running from what?', fn: () => say('We never gave it a name. It sleeps under the mountain, and every sixty years or so it wakes up. Everybody is scared of Bigfoot. Well, I will tell you who Bigfoot is scared of. That.', [
          { label: 'What do I do?', fn: () => say('You take that memory card to Greg and you look at the pictures. ALL of them. And if it has already seen you... keep a light on, and do not open the door. Now go on. It is getting late.', [{ label: 'Thank you, Amos.', fn: () => { this.go('greg'); for (let i = 1; i <= PICS.length; i++) new Image().src = `assets/story/ch1_${i}.webp`; } }]) }]) }]) },
      { label: 'I want to talk about something else.', fn: other }]); return true;
  }

  // ------------------------------------------------------------ looking at the pictures with Greg
  pictures(i) {
    const g = this.game, [when, line] = PICS[i], last = i === PICS.length - 1; g.audio?.click(); if (i === 3) g.audio?.animal('heartbeat', null, 1.2); if (last) { g.audio?.animal('heartbeat', null, 1.6); g.audio?.tone?.({ f0: 55, f1: 42, dur: 3, type: 'sine', gain: 0.3, attack: 0.6 }); }
    let next = false;
    g.ui.panel(`<div class="pbox" style="width:min(760px,95vw)"><div class="phead"><h2>Picture ${i + 1} of ${PICS.length}</h2><span class="muted">${when}</span></div><div class="pbody"><img src="assets/story/ch1_${i + 1}.webp" alt="Trail camera picture" style="width:100%;border-radius:4px;display:block;background:#0a0c0a;aspect-ratio:16/9"><p style="font-size:17px;margin:12px 0 0">${line}</p></div><div class="pfoot"><button class="primary" data-next>${last ? 'That IS my barn.' : 'Next picture'}</button></div></div>`, (el) => {
      el.querySelector('[data-next]').onclick = () => { next = true; g.ui.close(); setTimeout(() => (last ? this.knocks() : this.pictures(i + 1)), 30); };
    }, () => { if (!next && this.step === 'greg') g.ui.note('📖 Talk to Greg again to look at the pictures.', 'info'); });
  }
  knocks() { // it gets late, the lights go, and something knocks on the back wall
    const g = this.game, h = g.time.hour; g.ui.fade(1); this.go('back', false);
    setTimeout(() => { if (!this.isNight && this.step === 'back') { g.advanceTime(22.2 - h + (h > 22.2 ? 24 : 0), { sleeping: true }); g.weather.setType('partly', true); } g.ui.fade(0); g.ui.subtitle('You and Greg sit there looking at that last picture for a long time. When you look up, it is dark outside.', 6); }, 900);
    const at = () => new THREE.Vector3(BACK[0], g.player.pos.y + 1, 179), say = (ms, f) => setTimeout(() => { if (this.step === 'back' && g.playing) f(); }, ms);
    for (const ms of [8000, 11500]) say(ms, () => { g.audio?.animal('knock', at(), 2); g.audio?.knock(); });
    say(8600, () => g.ui.subtitle('KNOCK. KNOCK. KNOCK. It is coming from the back wall.', 3)); say(12500, () => g.ui.subtitle('Greg: ...I am not going out there. You are the Boss, Boss. YOU go look.', 6));
    say(15000, () => g.ui.note('📖 Go outside and look behind Corlanes. Follow the yellow !', 'good'));
  }

  // ------------------------------------------------------------ things in the world, only there while they are needed
  clear() { const g = this.game; if (this.props) { g.scene.remove(this.props); this.props.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); this.props = null; } for (const p of this.spots) g.interact.removeProximity(p); this.spots = []; this.led = null; }
  spot(x, z, prompt, action, range = 2.6) { const g = this.game; this.spots.push(g.interact.addProximity({ pos: new THREE.Vector3(x, g.terrain.heightAt(x, z), z), range, prompt, action })); }
  build() {
    for (const n in this.chapters) { const c = this.chapters[n]; if (c !== this.C && (c.group || c.place?.on)) c.reset(); } // picked another chapter half way: tidy up the one you left
    this.clear(); const g = this.game, s = this.step, T = g.terrain; if (this.C) this.C.build(); this.trophy(); if (this.S?.done) this.proof(); if (!['camera', 'tree', 'camp', 'walt'].includes(s)) return; const G = (this.props = new THREE.Group()); g.scene.add(G);
    const M = (this.mats ||= { cloth: std(0xffffff, { side: THREE.DoubleSide, map: tentTexture() }), dark: std(0x17130f, { side: THREE.DoubleSide }), wood: std(0xffffff, { map: Tex.bark(0x5a4632) }), pale: std(0xd8b888), steel: std(0x777c80, { roughness: 0.5, metalness: 0.4 }), blue: std(0x2c4a72), paper: std(0xe8e0c8), boot: std(0x4a3322), red: std(0xa8281e), green: std(0x24401f), glass: std(0x20262a, { roughness: 0.2 }), hair: std(0x0e0c0a), track: new THREE.MeshBasicMaterial({ map: trackTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }) });
    const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, to = G) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; to.add(m); return m; }, box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
    { // the tracks, all the way from the camera to the camp
      const pts = [], L = [CAM, TREE, CAMP]; for (let k = 0; k < 2; k++) { const [ax, az] = L[k], [bx, bz] = L[k + 1], d = Math.hypot(bx - ax, bz - az), n = Math.round((d - 6) / 3.4), yaw = Math.atan2(bx - ax, bz - az); for (let i = 1; i <= n; i++) { const t = i / (n + 1), w = Math.sin(t * Math.PI * 3) * 5 * Math.sin(t * Math.PI) + (i % 2 ? 0.8 : -0.8); pts.push([ax + (bx - ax) * t + Math.cos(yaw) * w, az + (bz - az) * t - Math.sin(yaw) * w, yaw]); } }
      const geo = new THREE.PlaneGeometry(1.05, 1.75); geo.rotateX(-Math.PI / 2); const im = new THREE.InstancedMesh(geo, M.track, pts.length); im.renderOrder = 2; im.frustumCulled = false; // rotated flat, the toes point to -z
      pts.forEach(([x, z, yaw], i) => { const e = 0.6; _n.set(T.heightAt(x - e, z) - T.heightAt(x + e, z), 2 * e, T.heightAt(x, z - e) - T.heightAt(x, z + e)).normalize(); _q.setFromUnitVectors(_up, _n).multiply(new THREE.Quaternion().setFromAxisAngle(_up, yaw + Math.PI)); im.setMatrixAt(i, _m.compose(_p.set(x, T.heightAt(x, z) + 0.07, z), _q, _s)); }); G.add(im);
    }
    if (s === 'camera') { // on its side in the moss, lens smashed, one red light still blinking
      const [x, z] = CAM, y = T.heightAt(x, z), c = makeItemModel('trail_cam'); c.scale.setScalar(2.1); c.position.set(x, y + 0.12, z); c.rotation.set(-1.1, 0.6, 0.5); G.add(c);
      for (let i = 0; i < 7; i++) put(new THREE.TetrahedronGeometry(0.025 + (i % 3) * 0.012), i % 2 ? M.glass : M.steel, x + Math.cos(i * 2.1) * (0.2 + i * 0.05), y + 0.04, z + Math.sin(i * 2.1) * (0.2 + i * 0.05), i, i * 2, i * 3);
      this.led = new THREE.Sprite(this.ledMat ||= new THREE.SpriteMaterial({ map: glow((q) => { const r = q.createRadialGradient(64, 64, 2, 64, 64, 62); r.addColorStop(0, '#fff'); r.addColorStop(0.2, 'rgba(255,60,40,.95)'); r.addColorStop(1, 'rgba(255,0,0,0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.led.position.set(x, y + 0.42, z); G.add(this.led);
      this.spot(x, z, 'Pick up the smashed camera [E]', () => { g.audio?.animal('heartbeat', null, 1); g.ui.dialogue('Greg\'s trail camera', 'Smashed', 'Four long claw marks go right through the metal, and the strap is ripped off the tree three metres up. The memory card is gone. Then you see the ground. Tracks. Three toes, as long as your arm. That is not a bear. That is not even Bigfoot.', [{ label: 'Follow the tracks...', fn: () => this.go('tree') }]); }, 3.2);
    }
    { // a tree snapped off way above your head
      const [x, z] = TREE, y = T.heightAt(x, z), t = new THREE.Group(); t.position.set(x, y - 0.3, z); G.add(t); put(cyl(0.36, 0.5, 3.6, 14), M.wood, 0, 1.8, 0, 0, 0, 0, t); const splint = (to, y, R, n) => { for (let i = 0; i < n; i++) { const a = i * 2.4, q = R * Math.sqrt((i + 0.5) / n), h = 0.25 + ((i * 7) % 5) * 0.13; put(new THREE.ConeGeometry(0.075, h, 4), M.pale, Math.cos(a) * q, y + h / 2 - 0.05, Math.sin(a) * q, Math.sin(i) * 0.12, i, Math.cos(i * 2) * 0.12, to); } }; splint(t, 3.6, 0.32, 22);
      const lie = new THREE.Group(), ya = T.heightAt(x - 1.6, z + 1), yb = T.heightAt(x - 9.4, z + 5.6); lie.position.set(x - 1.6, ya + 0.3, z + 1); lie.quaternion.setFromUnitVectors(_up, _n.set(-7.8, yb - ya, 4.6).normalize()); G.add(lie); put(cyl(0.12, 0.34, 9, 12), M.wood, 0, 4.5, 0, 0, 0, 0, lie); const butt = new THREE.Group(); butt.rotation.x = Math.PI; lie.add(butt); splint(butt, 0, 0.28, 16); // the top half, thrown down beside it
      for (let i = 0; i < 30; i++) { const a = i * 2.4, y = 2.8 + i * 0.2, l = 1.8 - i * 0.045, b = new THREE.Group(); b.position.y = y; b.rotation.set(0, a, -1.05); lie.add(b); put(cyl(0.012, 0.04, l, 5), M.wood, 0, l / 2, 0, 0, 0, 0, b); if (i > 3) put(new THREE.ConeGeometry(0.5, l * 1.1, 7), M.green, 0, l * 0.68, 0, 0, 0, 0, b).scale.z = 0.4; }
      for (let i = 0; i < 16; i++) put(new THREE.ConeGeometry(0.012, 0.42, 4), M.hair, Math.cos(0.4 + i * 0.05) * 0.47, 1.6 + (i % 5) * 0.05, Math.sin(0.4 + i * 0.05) * 0.47, 0.3 - (i % 3) * 0.2, 0, Math.PI - 0.3 + (i % 4) * 0.15, t); for (let i = 0; i < 4; i++) put(box(0.03, 1.2, 0.05), M.pale, Math.cos(1 + i * 0.2) * 0.44, 2.5 - i * 0.1, Math.sin(1 + i * 0.2) * 0.44, 0, -1 - i * 0.2, 0.05, t);
      if (s === 'tree') this.spot(x, z, 'Look at the snapped tree [E]', () => { g.audio?.crash?.(0.3); g.ui.dialogue('Snapped tree', 'Trapline', 'Something walked straight through this tree and broke it off higher than you can reach. There is a clump of black hair stuck in the bark. It is ice cold, and it smells like a cave. The tracks keep going, up toward the old logging camp.', [{ label: 'Keep following...', fn: () => { this.go('camp'); setTimeout(() => { if (g.playing) { g.audio?.animal('knock', new THREE.Vector3(CAMP[0], 60, CAMP[1]), 2.4); g.ui.subtitle('Knock... knock. That came from the camp.', 4); } }, 2500); } }]); }, 4.5);
    }
    { // Danny's camp. Nobody hurt, but nobody slept much either
      const [cx, cz] = CAMP, y = T.heightAt(cx, cz), c = new THREE.Group(); c.position.set(cx, y, cz); G.add(c); const at = (x, z) => T.heightAt(cx + x, cz + z) - y;
      const tent = new THREE.Group(); tent.position.set(-1.9, at(-1.9, -1.8), -1.8); tent.rotation.y = 0.35; c.add(tent); // caved in on one side, with four slashes you can see through
      const geo = new THREE.SphereGeometry(1.5, 22, 12, 0, 6.283, 0, 1.571), P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), h = P.getY(i), z = P.getZ(i), k = clamp((x + 0.3) / 1.6, 0, 1); P.setY(i, h * (0.86 - 0.62 * k) + Math.sin(x * 7 + z * 5) * 0.035 * h); P.setX(i, x * (1 + 0.12 * k)); } geo.computeVertexNormals(); put(geo, M.cloth, 0, 0, 0, 0, 0, 0, tent);
      for (const [a, b, r] of [[1.2, 0.5, 0.9], [-0.6, 1.0, -0.5]]) put(cyl(0.013, 0.013, 1.9, 6), M.steel, a, b, -0.4, 0.4, 0, r, tent);
      put(new THREE.CapsuleGeometry(0.3, 1.3, 4, 10), M.blue, 0.2, at(0.2, 0.4) + 0.12, 0.4, Math.PI / 2, 0, 0.7, c).scale.z = 0.42; // sleeping bag, dragged out
      const ch = new THREE.Group(); ch.position.set(3.2, at(3.2, -0.6) + 0.26, -0.6); ch.rotation.set(1.5, 0.4, 0.2); c.add(ch); put(box(0.55, 0.03, 0.5), M.red, 0, 0, 0, 0, 0, 0, ch); put(box(0.55, 0.55, 0.03), M.red, 0, 0.28, -0.25, -0.15, 0, 0, ch); for (const [a, b] of [[-0.25, -0.22], [0.25, -0.22], [-0.25, 0.22], [0.25, 0.22]]) put(cyl(0.012, 0.012, 0.5, 6), M.steel, a, -0.24, b, 0, 0, 0, ch);
      put(box(0.7, 0.38, 0.42), M.blue, -0.4, at(-0.4, 2.2) + 0.2, 2.2, 0, 0.5, 0.05, c); put(box(0.72, 0.06, 0.44), M.paper, 0.35, at(0.35, 2.5) + 0.05, 2.5, 0, 0.9, 0.1, c); for (let i = 0; i < 8; i++) { const x = Math.sin(i * 5.1) * 2.6, z = 1.2 + Math.cos(i * 3.3) * 1.8; put(cyl(0.035, 0.035, 0.11, 10), i % 2 ? M.steel : M.red, x, at(x, z) + 0.04, z, 1.5, i, 0, c); }
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, x = 1.5 + Math.cos(a) * 0.55, z = -0.1 + Math.sin(a) * 0.55; put(new THREE.DodecahedronGeometry(0.13), M.steel, x, at(x, z) + 0.05, z, i, 0, 0, c); } for (const r of [0.3, 1.5, 2.5]) put(cyl(0.05, 0.06, 0.8, 7), M.dark, 1.5, at(1.5, -0.1) + 0.09, -0.1, Math.PI / 2, 0, r, c);
      const S = this.S.found, mark = (id, m) => { if (s !== 'camp' || S[id]) return; const [x, z, prompt] = FIND[id], act = { tent: () => this.clue('tent', 'The ripped tent', 'Four slashes, top to bottom, right through both sides. The sleeping bag is dragged out, but there is no blood. Whoever was in here got away. There is a name on the backpack: DANNY.'), book: () => this.clue('book', "Danny's notebook", '"Night 1. Great spot. Quiet. Night 2. TOO quiet. No birds. Night 3. Something is walking around the tent. It said my name in Uncle Walt\'s voice. Uncle Walt is in Whistle Stop. Night 4. The voice ran away. Something bigger is coming. The ground is sh"  The writing stops there.'), boot: () => this.clue('boot', 'A single boot', 'Something rattles in the toe. It is a memory card, with GREG written on it in marker! Danny must have found it by the smashed camera and hidden it here. Smart kid.') }[id]; this.spot(cx + x, cz + z, prompt, act, 1.9); };
      put(box(0.24, 0.03, 0.32), M.red, 2.6, at(2.6, 1.5) + 0.05, 1.5, 0, 0.5, 0, c); put(box(0.22, 0.02, 0.3), M.paper, 2.62, at(2.6, 1.5) + 0.075, 1.5, 0, 0.62, 0.04, c); put(box(0.13, 0.1, 0.32), M.boot, 0.3, at(0.3, 3.4) + 0.06, 3.4, 0, 0.8, 0, c); put(cyl(0.075, 0.07, 0.26, 10), M.boot, 0.39, at(0.3, 3.4) + 0.2, 3.31, 0.1, 0, 0.1, c); for (const id in FIND) mark(id);
    }
  }
  // every chapter finished: the giant's skull goes up on the front of your barn
  trophy() {
    const g = this.game, o = g.property?.origin, F = this.S?.fin, all = F && [1, 2, 3, 4, 5, 6, 7].every((n) => F[n]); if (!all || !o) { if (this.skull) this.skull.visible = false; return; }
    if (!this.skull) { const m = (this.skull = buildSkull()); m.scale.setScalar(1.55); m.position.set(o.x, o.y + 4.3, o.z + 5.45); m.rotation.x = 0.1; g.scene.add(m); } this.skull.visible = true;
  }
  proof() { // after the end: one giant track behind the store, and claw marks down the back wall
    const g = this.game, G = (this.props = new THREE.Group()), y = g.physics.groundHeight(BACK[0], BACK[1] - 4, 3), o = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }; g.scene.add(G); this.proofMats ||= [new THREE.MeshBasicMaterial({ map: trackTexture(), ...o }), new THREE.MeshBasicMaterial({ ...o, map: glow((q) => { for (let i = 0; i < 4; i++) for (const [w, c] of [[17, 'rgba(214,170,120,.9)'], [10, '#0c0805']]) { const a = 60 + i * 44; q.fillStyle = c; q.beginPath(); q.moveTo(a, 8 + i % 2 * 14); q.quadraticCurveTo(a - 14 + w, 128, a - 34, 246 - i % 3 * 16); q.quadraticCurveTo(a - 14 - w, 128, a, 8 + i % 2 * 14); q.fill(); } }, 256, 256) })];
    const a = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.6), this.proofMats[0]); a.rotation.x = -Math.PI / 2; a.position.set(BACK[0], y + 0.06, BACK[1] - 4); a.renderOrder = 2; G.add(a); const b = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), this.proofMats[1]); b.rotation.y = Math.PI; b.position.set(BACK[0] + 4, y + 3.1, 180.62); b.renderOrder = 2; G.add(b);
  }
  clue(id, who, text) {
    const g = this.game, F = this.S.found; g.audio?.pickup(); g.ui.dialogue(who, 'Torn-up camp', text, [{ label: 'Keep looking around.', fn: () => { F[id] = 1; const n = Object.keys(F).length; if (n < 3) { g.ui.note(`📖 Clue ${n} of 3.`, 'good'); this.build(); return; }
      setTimeout(() => { if (this.step !== 'camp') return; g.audio?.animal('bigfoot', new THREE.Vector3(CAMP[0] - 120, 90, CAMP[1] - 160), 1.2); g.ui.dialogue('You', 'Torn-up camp', 'Danny got away, and his uncle is Walt, who runs the general store in Whistle Stop. You have the memory card. But first, somebody should find out if Danny is okay. Also... you should probably leave. Now.', [{ label: 'Go and see Walt.', fn: () => { this.go('walt'); setTimeout(() => { if (g.playing) { g.audio?.animal('stomp', null, 1.5); this.jolt = 0.6; g.ui.subtitle('The ground shakes. Just once.', 4); } }, 6000); } }]); }, 900); } }]);
  }

  // the giant's body: fetched while you are still following the clues, so it is there when it is needed
  wake() { if (this.giant) return; const g = this.game, C = (this.giant = new Creature('giant')), on = () => { for (const m of Object.values(C.mesh)) { m.frustumCulled = false; m.castShadow = false; } }; C.group.scale.setScalar(BIG); C.group.visible = false; g.scene.add(C.group); C.ready ? on() : (C.onready = on); g.giant = { body: C }; warmCreatures(g, ['giant']); }

  // ------------------------------------------------------------ behind the store: how the chapter ends
  finale() {
    const g = this.game, p = g.player, H = g.terrain.heightAt(BACK[0], BACK[1] - 40); this.sc = { t: 0, n: 0, x: p.pos.x, z: p.pos.z, H }; for (const id of ['bigfoot', 'yeti', 'wendigo', 'skinwalker', 'cocainebear']) { const m = g[id]; if (!m) continue; if (m.state !== 'gone') m.hide?.(); m.timer = Math.max(m.timer || 0, 120); }
    const B = (this.bf ||= new Bigfoot(g)); B.pos.set(p.pos.x + 7, H, p.pos.z - 25); this.sc.yaw = Math.PI * 0.02;
    this.wake(); this.giant.group.visible = false; g.jumpscare?.hush(true);
  }
  play(dt) {
    const g = this.game, c = this.sc, A = g.audio, B = this.bf, p = g.player, t = (c.t += dt), cue = (n, at, f) => { if (c.n < n && t >= at) { c.n = n; f(); } }, sub = (s, n) => g.ui.subtitle(s, n);
    cue(1, 0.2, () => { sub('Something is standing out there in the dark. Something huge. It is BIGFOOT.', 4); A?.animal('heartbeat', null, 1.4); A?.animal('bigfoot', B.pos, 0.35); }); cue(2, 4.4, () => sub('...but he is not looking at you. He is looking behind him.', 4)); cue(3, 7.6, () => { A?.animal('stomp', null, 1.2); this.jolt = 0.7; }); cue(4, 9.2, () => { A?.animal('stomp', null, 1.7); this.jolt = 1.1; sub('BOOM. The ground shakes.', 2.5); });
    cue(5, 10.4, () => { A?.animal('roar', B.pos, 0.9); sub('Bigfoot is RUNNING. He goes right past you, and he does not even look.', 3.5); }); cue(6, 12.4, () => { A?.animal('stomp', null, 2.2); this.jolt = 1.6; }); cue(7, 14, () => { A?.animal('heartbeat', null, 1.7); sub('Then two eyes open. High up. Higher than the roof.', 4); }); cue(8, 16.2, () => A?.animal('heartbeat', null, 2)); cue(9, 17.6, () => A?.animal('heartbeat', null, 2.2));
    cue(10, 18.6, () => { for (const [r, v] of [[0.42, 2.4], [0.6, 1.6]]) A?.play?.('roar', { gain: v, rate: r }) || A?.animal('roar', null, 2); A?.tone?.({ f0: 48, f1: 26, dur: 2.2, type: 'sawtooth', gain: 0.4, filter: ['lowpass', 160] }); this.jolt = 4; });
    // Bigfoot: stares, looks back over his shoulder, then runs by on your right
    if (t < 13.4) { const run = t > 10.3, want = run ? Math.atan2(c.x + 13 - B.pos.x, c.z + (B.pos.z > c.z - 6 ? -4 : 0) - B.pos.z) : t > 4.2 ? Math.PI : Math.atan2(p.pos.x - B.pos.x, p.pos.z - B.pos.z); c.yaw += wrapAngle((run && B.pos.z > c.z - 7 ? Math.PI / 2 : want) - c.yaw) * Math.min(1, dt * (run ? 6 : 1.8)); const v = run ? 11 : 0; if (run) { B.pos.x += Math.sin(c.yaw) * v * dt; B.pos.z += Math.cos(c.yaw) * v * dt; c.st = (c.st || 0) - dt; if (c.st <= 0) { c.st = 0.3; A?.animal('stomp', B.pos, 0.8); } } B.ghost(dt, B.pos.x, g.terrain.heightAt(B.pos.x, B.pos.z), B.pos.z, c.yaw, v * 0.75); } else B.model.visible = false;
    // and then the other one
    const C = this.giant, E = C.group; if (t > 13.2) {
      const cam = g.camera.position; if (!E.visible) { const f = g.camera.getWorldDirection(new THREE.Vector3()), a = clamp(wrapAngle(Math.atan2(f.x, f.z) - Math.PI), -0.75, 0.75) + Math.PI; c.dx = Math.sin(a); c.dz = Math.cos(a); E.visible = true; } // straight ahead if you are looking out at the field
      const up = clamp((t - 13.2) / 3, 0, 1), sm = up * up * (3 - 2 * up), rush = clamp((t - 18.7) / 0.75, 0, 1), k = rush * rush, d = lerp(50, 9.5, k), show = clamp((t - 14.6) / 1.6, 0, 1); // climbs out of the ground, eyes first, then comes down on you mouth first
      const head = C.ready ? C.P.head.y * BIG : 21; E.position.set(cam.x + c.dx * d, lerp(c.H - 15 * (1 - sm), cam.y - head * 1.0, k), cam.z + c.dz * d); E.rotation.y = Math.atan2(-c.dx, -c.dz);
      C.animate(dt, { speed: 0, look: cam, night: 1, camDist: d / BIG, crouch: 0.75 * (1 - sm), jaw: t > 16.6 ? 0.45 : 0.1, roar: t > 17.5 ? 0.5 : 0, reach: t > 18 ? 1 : 0, lit: 0.05 + 0.34 * show, rim: 0.15 + 1.1 * show, under: 0.55 * show });
    }
    if (t > 19.45) this.finish();
  }
  finish() {
    const g = this.game, S = this.S, first = !S.done; this.stopScene(); g.ui.fade(1); S.done = 1; S.step = 'end'; this.build();
    setTimeout(() => {
      const h = g.time.hour; g.advanceTime(h < 6.5 ? 6.5 - h : 30.5 - h, { sleeping: true }); const a = g.storeSpot, b = g.storeLook; g.player.teleport(a.x, a.z, Math.atan2(a.x - b.x, a.z - b.z)); g.player.pitch = 0; g.player.updateCamera?.(0); g.ui.fade(0);
      if (first) { g.economy.earn(PAY, "Greg's thank you"); if (!g.inventory.has(BUCKLE)) g.inventory.add(BUCKLE); if (!g.inventory.slots.buckle) g.inventory.equip(BUCKLE); g.audio?.cash(); }
      this.keep(); g.ui.panel(`<div class="pbox" style="width:min(600px,94vw)"><div class="phead"><h2>End of chapter 1</h2><span class="muted">The Missing Camera</span></div><div class="pbody"><p style="font-size:17px">You wake up in the parking lot. It is morning, and Greg is standing over you with a coffee. It let you go.</p><p style="font-size:17px">Behind the store there is one track, three toes, longer than a truck. It points straight at the mountain. And there are claw marks down the back wall of Corlanes, right where it was knocking. Go and see for yourself.</p><p><b>You got:</b> ${fmtMoney(PAY)} from Greg, and the <b>Night Watch belt buckle</b>. Nobody can buy that one.</p><p class="muted">To be continued in chapter 2...${this.on ? ' You can stay and look around, or go back to the home screen for the open world.' : ''}</p></div><div class="pfoot"><button class="primary" data-close>I will be ready</button></div></div>`);
    }, 1900);
  }
  stopScene() { this.sc = null; this.jolt = 0; if (this.bf) this.bf.model.visible = false; if (this.giant) this.giant.group.visible = false; const c = document.getElementById('c'); if (c) c.style.transform = ''; this.game.jumpscare?.hush(false); }

  // ------------------------------------------------------------ every frame
  update(dt) {
    const g = this.game, p = g.player; if (this.was !== g.stats) { this.was = g.stats; if (this.sc) this.stopScene(); for (const n in this.chapters) this.chapters[n].reset(); this.build(); this.t = 0; for (const [n, id] of [[4, 'buckle_starman'], [5, 'buckle_longnight']]) if (this.S?.fin?.[n] && !g.inventory.has(id)) g.inventory.add(id); } // new game or another save
    if (!g.playing) return; const live = !g.modal; this.t += live ? dt : 0; const S = this.S;
    if (this.jolt > 0 && !g.jumpscare?.busy) { this.jolt = Math.max(0, this.jolt - dt * (this.sc?.n === 10 ? 0.5 : 1.6)); const j = this.jolt * 7, c = document.getElementById('c'); if (c) c.style.transform = this.jolt ? `translate(${(Math.random() - 0.5) * j}px,${(Math.random() - 0.5) * j}px) scale(${1 + this.jolt * 0.012})` : ''; }
    const C = this.C; if (C) { if (live) C.tick(dt); C.update(Math.min(dt, 0.05), live); }
    if (!this.giant && S && S.ch === 1 && !S.done && this.t > 8 && ['walt', 'amos', 'greg', 'back'].includes(this.step)) this.wake();
    if (this.sc) { if (live) this.play(Math.min(dt, 0.05)); return; }
    if (this.led) this.led.scale.setScalar(performance.now() % 1400 < 220 ? 0.55 : 0.001);
    const at = p.vehicle ? p.vehicle.pos : p.pos; if (this.props) this.props.visible = S?.done ? Math.hypot(at.x - BACK[0], at.z - BACK[1]) < 200 : Math.abs(at.x + 850) < 700 && Math.abs(at.z + 740) < 700;
    if (this.step === 'back' && live && !S.hold && !p.vehicle && !p.interior && this.isNight && Math.hypot(at.x - BACK[0], at.z - BACK[1]) < 15) { this.finale(); this.show(''); return; }
    this.ht = (this.ht || 0) - dt; if (this.ht > 0) return; this.ht = 0.25; const G = this.goal, away = g.regions && G?.x !== undefined && g.regions.regionOf(G.x) !== g.regions.at; let txt = '';
    if (G) { const d = Math.hypot(G.x - at.x, G.z - at.z), turn = wrapAngle(Math.atan2(G.x - at.x, G.z - at.z) - ((p.vehicle ? p.vehicle.yaw + Math.PI : p.yaw) + Math.PI)); txt = G.x === undefined ? `<b>📖 ${G.text}</b>` : `<b>📖 ${G.text}</b><span>${away ? 'Back in Fireweed Flats' : d < 12 ? 'Right here' : `<i style="transform:rotate(${Math.round(-turn * 18 / Math.PI) * 10}deg)">▲</i> ${d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`}`}</span>`; } this.show(txt);
  }
  show(txt) { if (txt === this.txt) return; this.txt = txt; this.hud.innerHTML = txt; this.hud.classList.toggle('hidden', !txt); }
  // the yellow ! on the little map (stays on the rim when it is far off) and the big one
  mark(x, P, s, rim) {
    const G = this.goal; if (!G || G.x === undefined) return null; const q = P(G); if (rim) { const dx = q.x - rim, dy = q.y - rim, d = Math.hypot(dx, dy), m = rim - 11 * s; if (d > m) { q.x = rim + dx / d * m; q.y = rim + dy / d * m; } }
    x.fillStyle = '#ffd21e'; x.strokeStyle = '#1a1200'; x.lineWidth = 2 * s; x.beginPath(); x.arc(q.x, q.y, 8.5 * s, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#1a1200'; x.font = `900 ${Math.round(14 * s)}px Barlow, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', q.x, q.y + 0.5 * s); x.textBaseline = 'alphabetic'; return [G.text, q];
  }
}
