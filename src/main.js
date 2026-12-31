// Corlanes Hunts: entry point. Builds the world, wires every system together and runs the game loop.
import * as THREE from 'three';
import { Input } from './core/input.js';
import { Physics } from './core/physics.js';
import { Interact } from './core/interact.js';
import { AudioEngine } from './core/audio.js';
import { RockRadio } from './core/music.js';
import { Terrain } from './world/terrain.js';
import { Vegetation, GrassField } from './world/vegetation.js';
import { GameTime } from './world/time.js';
import { Weather } from './world/weather.js';
import { buildCorlanes } from './world/corlanes.js';
import { buildDealership, buildFuelStation, buildBuildingSupply, buildMotel, buildTownFiller } from './world/town.js';
import { Property } from './world/property.js';
import { buildSites } from './world/sites.js';
import { buildMxTrack } from './world/mxtrack.js';
import { POIS } from './world/layout.js';
import { Sharpness } from './core/sharpness.js';
import { batchStatic, gate, cullBaked, watchBaked, setGlow } from './world/batch.js';
import { Post } from './core/post.js';
import { hazeUniforms } from './core/shaders.js';
import { lampU } from './core/lite.js';
import { Player } from './entities/player.js';
import { Greg, Dale, Hank, Cash, Townsperson, Shopkeeper } from './entities/npc.js';
import { HayCrew } from './entities/haycrew.js';
import { Regions } from './world/regions.js';
import { BigfootTour, RILEY_LOOK } from './systems/tour.js';
import { PlayerBody, CAM_MODES } from './entities/playerBody.js';
import { Dogs } from './entities/dogs.js';
import { Bigfoot } from './entities/bigfoot.js';
import { Yeti } from './entities/yeti.js';
import { Wendigo } from './entities/wendigo.js';
import { Ufo } from './entities/ufo.js';
import { Skinwalker } from './entities/skinwalker.js';
import { CocaineBear } from './entities/cocainebear.js';
import { Multiplayer } from './net/multiplayer.js';
import { Jumpscare } from './systems/jumpscare.js';
import { Cryptids } from './systems/cryptids.js';
import { warmCreatures } from './entities/monsterBody.js';
import { Casino } from './systems/casino.js';
import { TownShops } from './systems/townshops.js';
import { buildTownStores, makeStoreNpcs } from './world/stores.js';
import { buildAirfield } from './world/airfield.js';
import { photoHead, lightCutouts, turnHeads } from './entities/cutouts.js';
import { Plane } from './entities/plane.js';
import { buildBridges } from './world/bridges.js';
import { Wakes } from './entities/boats.js';
import { SpearFishing } from './systems/spearfishing.js';
import { SeaMonster } from './entities/seamonster.js';
import { Rougarou } from './entities/rougarou.js';
import { ElIlbon } from './entities/elilbon.js';
import { WeatherFauna } from './entities/weatherfauna.js';
import { Yachting } from './systems/yachting.js';
import { Taxes } from './systems/taxes.js';
import { Photos } from './systems/photos.js';
import { Fishing } from './systems/fishing.js';
import { buildNewTowns, makeNewTownNpcs } from './world/towns.js';
import { Marina } from './systems/marina.js';
import { Business } from './systems/business.js';
import { NewTowns } from './systems/newtowns.js';
import { buildFrostbite } from './world/frostbite.js';
import { buildPlains } from './world/plains.js';
import { SwampLife } from './world/swamp.js';
import { Vehicles } from './entities/vehicles.js';
import { Animals } from './entities/animals.js';
import { UI } from './ui/ui.js';
import { Inventory, Storage, Economy, Licenses } from './systems/inventory.js';
import { Shop } from './systems/shop.js';
import { Gunsmith } from './systems/gunsmith.js';
import { Talk } from './systems/talk.js';
import { Survival } from './systems/survival.js';
import { Camp } from './systems/camp.js';
import { Jobs } from './systems/jobs.js';
import { Hunting } from './systems/hunting.js';
import { Butcher } from './systems/butcher.js';
import { SaveSystem } from './systems/save.js';
import { esc } from './core/utils.js';
import { fastScene, watchAdds, mergeNew } from './core/rig.js';
import { GroundShade } from './world/groundShade.js';
import { ViewLimit } from './core/viewLimit.js';
import { Warmup, lamps, nextFrame } from './core/warmup.js';
import { setTexQuality, worldTexReady } from './core/textures.js';

const $ = (id) => document.getElementById(id);
const setLoad = async (t, p) => { $('loadText').textContent = t; $('loadBar').style.width = (p * 100) + '%'; await nextFrame(); };
const SETTINGS_KEY = 'corlanes-hunts-settings';

const game = window.game = {
  settings: { sensitivity: 1, musicVol: 0.6, sfxVol: 0.9, fogMul: 1 },
  paused: true, modal: false, playing: false, stats: {},
};
try { Object.assign(game.settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch (e) {}
game.saveSettings = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(game.settings)); } catch (e) {} };

// Spot weak machines (old laptops, 4 GB RAM, integrated Intel graphics) before anything is built, so
// textures, anti-aliasing and the starting graphics preset can be picked for them up front.
function detectLowSpec() {
  const reasons = [];
  const mem = navigator.deviceMemory; if (mem && mem <= 4) reasons.push(`${mem} GB RAM`);
  const cores = navigator.hardwareConcurrency; if (cores && cores <= 4) reasons.push(`${cores} CPU threads`);
  let gpu = '';
  try {
    const c = document.createElement('canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) reasons.push('no WebGL2');
    else { const e = gl.getExtension('WEBGL_debug_renderer_info'); gpu = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  } catch (e) {}
  if (/Intel|HD Graphics|UHD|Iris|Mesa|llvmpipe|SwiftShader|Software|Radeon\(TM\) R[2-7]|Vega [3-8]\b|Mali|Adreno/i.test(gpu) && !/Arc/i.test(gpu)) reasons.push('integrated graphics');
  // integrated graphics alone is enough; otherwise it takes low RAM or few cores
  let low = reasons.includes('integrated graphics') || reasons.includes('no WebGL2') || (mem && mem <= 4);
  // manual override from the address bar: ...?lowspec=1 forces the old-laptop path, ?lowspec=0 turns it off
  const q = new URLSearchParams(location.search).get('lowspec'); if (q === '1') { low = true; reasons.push('forced by ?lowspec=1'); } else if (q === '0') low = false;
  return { low, reasons, gpu, strong: q === '0' };
}

const MONSTERS = ['bigfoot', 'yeti', 'wendigo', 'rougarou', 'elilbon', 'skinwalker', 'cocainebear', 'seamonster'];

async function boot() {
  const canvas = $('c');
  const spec = game.spec = detectLowSpec(); game.lowSpec = spec.low; console.info('hardware', spec);
  const cheap = spec.low;
  setTexQuality(true);
  // made by hand because three.js always asks for a see-through canvas, which the browser then has to blend over the page every frame
  const context = canvas.getContext('webgl2', { alpha: false, antialias: !cheap, depth: true, stencil: false, powerPreference: 'high-performance' }) || undefined;
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: !cheap, powerPreference: 'high-performance', stencil: false });
  game.sharp = new Sharpness(game, renderer, cheap ? [0.6, 0.55, 0.5] : [0.8, 0.7, 0.6]); renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = false; // trees, animals and vehicles bring their own soft ground shadows
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); fastScene(scene); const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 6000);
  scene.add(camera); game.lights = lamps(scene, camera); renderer.debug.checkShaderErrors = /[?&]debug/.test(location.search); // (asking the driver about errors makes it stop and wait)
  Object.assign(game, { renderer, scene, camera, input: new Input(canvas), clock: new THREE.Clock() });
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); game.post?.resize(); });

  await setLoad('Shaping the land…', 0.04);
  game.terrain = new Terrain(); game.terrain.generate();
  await setLoad('Laying gravel roads and lease roads…', 0.18);
  scene.add(game.terrain.buildMesh()); scene.add(game.terrain.buildRoads()); scene.add(game.terrain.buildWater()); scene.add(game.backdrop = game.terrain.buildBackdrop());
  game.physics = new Physics(game); game.wakes = new Wakes(scene);
  await setLoad('Growing spruce, pine and aspen…', 0.32);
  game.vegetation = new Vegetation(game); game.vegetation.generate(game.physics); scene.add(game.vegetation.group);
  game.grass = new GrassField(game); scene.add(game.grass.mesh);
  game.swamps = new SwampLife(game);
  game.time = new GameTime(); game.weather = new Weather(game); game.weather.setType('partly', true);
  game.post = new Post(game); game.warm = new Warmup(game); game.viewLimit = new ViewLimit(game);
  game.weather.update(0.01, camera.position); game.warm.begin(scene); // the sky must light things before their shaders are made, or they're all made twice

  await setLoad('Opening up Corlanes…', 0.5);
  await Promise.race([document.fonts?.load('800 40px "Barlow Condensed"').catch(() => {}), new Promise((r) => setTimeout(r, 1500))]); // the signs are painted once, so their lettering has to be here first
  game.ui = new UI(game); game.interact = new Interact(game);
  game.audio = new AudioEngine(game); game.radio = new RockRadio(game.audio);
  game.inventory = new Inventory(game); game.storage = new Storage(game); game.economy = new Economy(game); game.licenses = new Licenses(game);
  game.player = new Player(game); game.playerBody = new PlayerBody(game); game.camMode = game.settings.camMode || 0; game.camView = 0;
  game.shop = new Shop(game); game.gunsmith = new Gunsmith(game); game.casino = new Casino(game); game.townshops = new TownShops(game); game.camp = new Camp(game); game.camp.building = true;
  game.survival = new Survival(game); game.fishing = new Fishing(game); game.spearfish = new SpearFishing(game); game.marina = new Marina(game); game.business = new Business(game); game.newtowns = new NewTowns(game);
  game.lightAnchors = [];
  const world = new THREE.Group(); scene.add(world); game.world = world;
  buildCorlanes(game, world);
  await setLoad('Washing trucks at Northern Ridge Powersports…', 0.6);
  buildDealership(game, world); buildFuelStation(game, world); buildBuildingSupply(game, world); buildMotel(game, world); buildTownFiller(game, world); buildTownStores(game, world); buildBridges(game, world); buildNewTowns(game, world);
  await setLoad('Building your cabin on Loon Lake…', 0.68);
  game.property = new Property(game); game.property.build(world);
  buildSites(game, world); buildFrostbite(game, world); buildPlains(game, world); buildAirfield(game, world); buildMxTrack(game, world);
  game.camp.building = false;
  game.dealer = null;

  await setLoad('Hank is waking up…', 0.74);
  game.talk = new Talk(game); game.jobs = new Jobs(game);
  game.greg = new Greg(game); game.haycrew = new HayCrew(game); game.hank = new Hank(game, game.greg); game.cash = new Cash(game, game.greg); game.dale = new Dale(game); game.dogs = new Dogs(game); game.bigfoot = new Bigfoot(game); game.yeti = new Yeti(game); game.wendigo = new Wendigo(game); game.skinwalker = new Skinwalker(game); game.cocainebear = new CocaineBear(game); game.mp = new Multiplayer(game); game.seamonster = new SeaMonster(game); game.rougarou = new Rougarou(game); game.elilbon = new ElIlbon(game); game.ufo = new Ufo(game); game.weatherfauna = new WeatherFauna(game); game.yachting = new Yachting(game); game.taxes = new Taxes(game); game.photos = new Photos(game); game.jumpscare = new Jumpscare(game); for (const id of ['bigfoot', 'yeti', 'wendigo', 'skinwalker', 'rougarou', 'elilbon', 'cocainebear']) game.jumpscare.patch(id);
  game.townsfolk = makeTownsfolk(game);
  game.tour = new BigfootTour(game);
  game.tourGuide = new Shopkeeper(game, 'Riley', RILEY_LOOK, game.tourGuidePos, 0, { sit: true, idle: ['type', null, 'wipe'], greetRange: 5, action: () => game.tour.openMenu(), hello: ['Psst. You look like someone who believes in things.', 'Riley\'s Tours. Ask me about it.'], lines: ['Twelve years. Four sightings.', 'Take a seat, friend. I have maps.'] });
  photoHead(game.tourGuide.model, 'riley_head', 542 / 665, 0.5);
  game.townsfolk.push(game.tourGuide, ...makeStoreNpcs(game), ...makeNewTownNpcs(game));
  game.vehicles = new Vehicles(game); game.vehicles.init(); game.dealer = game.vehicles; game.plane = new Plane(game);
  await setLoad('Releasing the wildlife…', 0.8);
  game.animals = new Animals(game); game.hunting = new Hunting(game); game.butcher = new Butcher(game); game.save = new SaveSystem(game);
  game.regions = new Regions(game);
  if (game.motelBed) game.interact.addProximity({ pos: game.motelBed, range: 2.5, prompt: () => 'Motel room bed: sleep [E]', action: () => game.survival.openSleep('motel') });
  setupLights(game);
  const doors = [...(game.doors || []).map((d) => d.pivot), ...(game.slidingDoors || []).flatMap((d) => d.panels.map((p) => p.g))];
  console.info('static baking', batchStatic(world, (game.pumpjacks || []).flatMap((p) => [p.beam, p.rod]), { game, hot: doors }));
  game.weather.sun.castShadow = false;
  setupDistanceCulling(game); game.groundShade = new GroundShade(game); game.cryptids = new Cryptids(game);
  newGame(true);
  game.player.updateCamera(0); game.weather.update(0.01, camera.position);
  for (const n of ['terrain', 'roads', 'water', 'backdrop']) { const o = scene.getObjectByName(n); if (o) o._still = true; }
  watchAdds(scene); if (game.camp) watchAdds(game.camp.group); mergeNew();
  await setLoad('Something is moving in the trees…', 0.84); // everything from here on is about never stopping to build something mid-game: see core/warmup.js
  const W = game.warm, bar = (a, b) => (k) => { $('loadBar').style.width = (a + (b - a) * k) * 100 + '%'; }, wild = game.animals.samples(), variants = game.animals.variants();
  W.begin(scene); for (const m of wild) W.begin(m); W.begin(game.post.sample());
  worldTexReady().then(() => warmCreatures(game, MONSTERS)); // the monsters' bodies (8 MB). On a slow line they carry on arriving while you're on the title screen
  await W.finish(bar(0.84, 0.92), (ms) => game.terrain.paintMap(ms) || !variants.next().done); await worldTexReady();
  await setLoad('Painting the leaves…', 0.92); while (game.terrain.paintMap(30)) await nextFrame();
  const sent = W.upload([scene, ...wild], { near: new THREE.Vector3(110, 30, 250), step: (k) => { if (!game.up) bar(0.92, 0.98)(k); }, budget: () => (game.playing ? 3 : game.up ? 8 : 30) }); // town first. A slower computer finishes the rest while you're on the title screen
  await Promise.race([sent, new Promise((r) => setTimeout(r, 2500))]); game.up = true;
  requestAnimationFrame(loop); await nextFrame(); await nextFrame();
  const spare = () => { if (!variants.next().done) setTimeout(spare, 60); }; setTimeout(spare, 300);
  await setLoad('Ready', 1);
  $('loading').classList.add('hidden');
  showTitle();
  bindKeys();
}

// ---------------------------------------------------------------- townsfolk
function makeTownsfolk(g) {
  const H = g.terrain.townH + 0.2; const V = (x, z) => new THREE.Vector3(x, H, z);
  const C = g.corlanes;
  return [
    new Townsperson(g, 'Earl', { old: 1, skin: 0xd8a888, shirt: 0x5a4a3a, pants: 0x3a3a3a, hair: 0xd8d8d0, beard: 0xd0d0c8, cap: 0x8a1a1a, wide: 1.05 }, [C.w(-8, 16.2)], { sit: true, yaw: 0 }),
    new Townsperson(g, 'Marcy', { fem: 1, style: 'long', skin: 0xf0c8a8, shirt: 0x8a3a5a, pants: 0x34445e, hair: 0x6a3a1a }, [V(60, 230), V(110, 238), V(180, 236), V(230, 250), V(120, 262)]),
    // Wes Lindqvist runs the counter at Fireweed Building Supply; John Dutton sells cattle and farm supplies by the livestock board
    new Shopkeeper(g, 'Wes', { skin: 0xc89870, shirt: 0xd8a02a, vest: 0xff6a00, pants: 0x4a4a3a, cap: 0xd8d8d0, beard: 0x3a2a1a, tag: 'WES', wide: 1.05 }, g.supplyCounter, 0, {
      action: () => g.property.openBoard('supply'), idle: ['type', 'wipe', null], hello: ['Come on in! Looking to put something up on your land?', 'Morning. Barns, sheds, coops, you name it. I\'ve got the catalogue right here.', 'Wes Lindqvist. We build it, you just pick it.'],
      lines: ['Pick a project, and my crew will have it standing at your place right away.', 'Good lumber doesn\'t come cheap, but it lasts.', 'I\'ll have the crew out to your barn before the paint\'s dry.'] }),
    new Shopkeeper(g, 'John Dutton', { skin: 0xcf9f7f, shirtTex: 'plaid', shirt: 0x3a5a8a, shirt2: 0x1d2a3a, vest: 0x3a2a1a, pants: 0x2a3a5a, boots: 0x2a1e14, hat: 0x1e1a16, hatBand: 0x6a5a3a, stache: 0xb8b0a0, hair: 0xb8b0a0, tag: 'DUTTON', wide: 1.06 }, g.duttonPos, 0.35, {
      action: () => g.farm.openDutton(), idle: ['reach', null, 'wipe'], greetRange: 7,
      hello: ['Morning. If you want good cattle, you came to the right man.', 'Cows, hay, feed. Take a look.', 'Land and livestock. That\'s all I know and all I need to.'],
      lines: ['Take care of your herd and they\'ll take care of you.', 'Feed them every day. A fat cow sells for a lot more.', 'Good grass, clean water, honest work. That\'s a ranch.'] }),
    new Townsperson(g, 'Tyler', { hair: 0x5a3a22, skin: 0xe8c0a0, shirt: 0x2a5a8a, pants: 0x2a2a2a, cap: 0x2a5a8a }, [V(322, 222), V(338, 222)], { pump: true }),
  ];
}

// ---------------------------------------------------------------- lights
function setupLights(g) { g.lightPool = g.lights.pool; g._lightT = 0; }
function updateLights(g, dt) {
  g._lightT -= dt; const W = g.weather, cam = g.camera.position, night = W.night, dark = 1 - W.daylight;
  if (g._lightT <= 0) {
    g._lightT = 0.4; const cand = [];
    for (const a of g.lightAnchors) {
      const homeLit = !a.homeOnly || g.property.upgrades.has('solar') || a.name !== 'cabin';
      if (a.homeOnly && (!homeLit && dark < 0.3)) continue;
      if (a.homeOnly && a.name === 'remote' && cam.distanceTo(a.pts[0]) > 40) continue;
      for (const p of a.pts) { const d = p.distanceTo(cam); if (d < 75) cand.push({ p, d, a }); }
    }
    cand.sort((x, y) => x.d - y.d);
    g.lightPool.forEach((l, i) => { const c = cand[i]; if (!c) { l.intensity = 0; l.userData.a = null; return; } l.position.copy(c.p); l.color.setHex(c.a.color); l.distance = c.a.dist; l.userData.a = c.a; });
  }
  for (const l of g.lightPool) { const a = l.userData.a; if (!a) continue; const indoor = g.player.interior ? 1 : 0; l.intensity = a.intensity * (0.35 + dark * 0.65 + indoor * 0.3) * (a.homeOnly && a.name === 'cabin' && !g.property.upgrades.has('solar') ? 0.6 : 1); }
  const glow = 0.15 + dark * 1.6, lamp = dark > 0.55 ? 3 : 0; setGlow(glow, lamp); if (glow !== g._glow || lamp !== g._lamp) { g._glow = glow; g._lamp = lamp; for (const m of g.glowSigns || []) m.emissiveIntensity = glow; for (const h of g.streetLamps || []) h.material.emissiveIntensity = lamp; }
  for (const pj of g.pumpjacks || []) { pj.phase += dt * 1.25; pj.beam.rotation.z = Math.sin(pj.phase) * 0.32; pj.rod.position.y = 1.8 + Math.sin(pj.phase) * 1.1; }
  W.indoor = g.player.interior && !g.player.interior.porch ? 1 : 0;
}

// ---------------------------------------------------------------- time
game.advanceTime = (hours, opts = {}) => {
  const g = game; const before = g.time.dayOfYear;
  g.time.advance(hours * 60); g.storage.tick(hours); g.camp.update(0, hours);
  if (!opts.sleeping) g.survival.update(0, hours);
  if (hours >= 2) { for (const a of [...g.animals.list]) if (!(a.dead && a.tagged)) { a.remove(); g.animals.list.splice(g.animals.list.indexOf(a), 1); } for (const b of g.animals.birds) b.remove(); g.animals.birds = []; g.animals.herds = []; g.animals.spawnT = 0; }
  if (g.time.dayOfYear !== before) g.jobs.refresh();
  if (hours >= 2) g.weather.pickWeather();
  g.vegetation.setSeasonLeaves(g.time.month);
};
game.playerArea = () => {
  const p = game.player.vehicle ? game.player.vehicle.pos : game.player.pos; let best = 'the backcountry', bd = 1e9;
  for (const poi of POIS) { const d = Math.hypot(poi.x - p.x, poi.z - p.z); if (d < bd && d < (poi.kind === 'town' ? 320 : 220)) { bd = d; best = poi.name; } }
  return best;
};

// ---------------------------------------------------------------- new game / title
function newGame(silent, sandbox = false) {
  const g = game;
  g.time.total = g.time.fromDate(9, 8, 6, 30); g.weather.setType('partly', true);
  g.economy.sandbox = false; g.economy.money = 14500; g.economy.sandbox = sandbox; g.licenses.owned = {}; g.licenses.used = {}; g.licenses.harvests = [];
  g.inventory.items = []; g.inventory.slots = { jacket: 'jacket_wool', vest: null, pants: null, hat: 'hat_cap', gloves: null, boots: 'boots_leather', pack: null }; g.inventory.weapon = null; g.inventory.loaded = {}; g.gunsmith?.reset();
  g.inventory.add({ id: 'granola', qty: 2 }); g.inventory.add({ id: 'water', qty: 1 });
  Object.assign(g.survival, { hunger: 85, thirst: 85, fatigue: 10, body: 37, scentBuff: 0, scentT: 0, bottleFill: 0, uses: {}, motelUntil: -1, sick: 0 });
  g.player.health = 100; g.player.stamina = 100; g.player.wet = 0;
  g.player.teleport(40, 240, 0); g.player.pitch = -0.05;
  g.stats = {}; g.business?.refreshLamps(); g.fishing?.putAway(); g.spearfish?.putAway(); g.talk.metGreg = false; g.talk.metDale = false; g.jobs.active = []; g.jobs.offers = []; g.jobs.refresh();
  g.hunting.onEquip(); g.dogs.reset(); g.bigfoot.reset(); g.yeti?.reset(); g.wendigo?.reset(); g.skinwalker?.reset(); g.cocainebear?.reset(); g.seamonster?.reset(); g.rougarou?.reset(); g.elilbon?.reset(); g.ufo?.reset(); g.plane?.load(null); g.weatherfauna?.reset(); g.photos?.toggle(false); g.farm?.reset(); g.ranch?.reset(); g.tour?.reset();
  if (!silent) {
    g.ui.panel(`<div class="pbox" style="width:min(620px,94vw)"><div class="phead"><h2>Fireweed Flats, BC · September 8${sandbox ? ' · Sandbox' : ''}</h2></div><div class="pbody">
      ${sandbox ? `<p><b>Sandbox mode:</b> your wallet is bottomless. Buy every rifle, truck, horse and cabin upgrade you want. Everything else (seasons, tags, wardens, weather, survival) still works the same.</p>` : `<p>You've just moved into an old red barn you've fixed up on Loon Lake, outside Fireweed Flats in northern British Columbia. You have <b>$14,500</b> in savings, the clothes on your back, and a whole season ahead of you.</p>`}
      <p><b>Start here:</b> Corlanes Sporting Goods is right in front of you. Greg can set you up with a hunting licence, tags, a rifle and gear. Hank will probably want to say hi. Old Cash will just thump his tail from his bed by the woodstove.</p>
      <p>Then walk down the highway to <b>Northern Ridge Powersports & Auto</b> and talk to Dale about a truck, quad or horse, because your barn is a long way down the gravel.</p>
      <p class="muted">WASD move · Mouse look · E interact · Tab inventory · M map · Esc menu. <b>Alt</b> captures / releases the mouse.</p></div>
      <div class="pfoot"><button data-ctl>Controls</button><button class="primary" data-close>Let's go</button></div></div>`, (el) => { el.querySelector('[data-ctl]').onclick = () => g.ui.openControls(false); });
  }
}
function showTitle() {
  const g = game; g.playing = false; g.paused = true; $('hud').classList.add('hidden'); $('title').classList.remove('hidden');
  g.player.teleport(52, 266, 0.35); g.player.pitch = 0.08; g.player.updateCamera(0);
  const latest = g.save.latest();
  $('titleBtns').innerHTML = `${latest !== null ? `<button class="primary" data-cont>Continue<small>${esc(g.save.describe(latest))}</small></button>` : ''}<button ${latest === null ? 'class="primary"' : ''} data-new>New season</button><button data-sandbox>Sandbox<small>Unlimited money · buy anything</small></button><button data-load>Load game</button><button data-ctl>Controls</button>`;
  $('titleRadio').innerHTML = '';
  const go = (fn) => { g.audio.init(); if (!g.radio.out) g.radio.init(); $('title').classList.add('hidden'); $('hud').classList.remove('hidden'); g.playing = true; g.paused = false; g.input.requestLock(); fn(); };
  const el = $('titleBtns');
  el.querySelector('[data-new]').onclick = () => go(() => newGame(false));
  el.querySelector('[data-sandbox]').onclick = () => go(() => newGame(false, true));
  const c = el.querySelector('[data-cont]'); if (c) c.onclick = () => go(() => g.save.load(latest));
  el.querySelector('[data-load]').onclick = () => { g.audio.init(); g.ui.panel(`<div class="pbox" style="width:min(480px,94vw)"><div class="phead"><h2>Load game</h2></div><div class="pbody"><div class="list">${['auto', 0, 1, 2].map((s) => `<div class="row"><div><b>${s === 'auto' ? 'Autosave' : 'Slot ' + (s + 1)}</b><small>${esc(g.save.describe(s))}</small></div><button data-s="${s}" ${g.save.exists(s) ? '' : 'disabled'}>Load</button></div>`).join('')}</div></div><div class="pfoot"><button data-close>Back</button></div></div>`, (p) => p.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => { const s = b.dataset.s === 'auto' ? 'auto' : +b.dataset.s; g.ui.close(); go(() => g.save.load(s)); })); };
  el.querySelector('[data-ctl]').onclick = () => g.ui.openControls(false);
  // start the menu music on the first interaction with the title screen
  const startMenuMusic = () => { g.audio.init(); if (!g.radio.out) g.radio.init(); if (!g.playing) g.radio.setRoute('menu'); };
  $('title').addEventListener('pointerdown', startMenuMusic, { once: true });
}
game.toTitle = () => { if (game.player.vehicle) game.vehicles.exit(true); game.input.exitLock(); game.radio.setRoute('off'); showTitle(); };

// ---------------------------------------------------------------- keys
function bindKeys() {
  document.addEventListener('pointerlockchange', () => {
    const inp = game.input;
    if (document.pointerLockElement) return;
    if (inp.altReleased) { inp.altReleased = false; return; } // released on purpose with Alt: no pause menu
    if (game.playing && !game.modal && !game.ui.isOpen()) game.ui.openPause();
  });
  game.input.onToggle = (on) => { game.syncCursor(); if (!game.playing) return; game.ui.note(on ? 'Mouse captured (Alt to release)' : 'Mouse released: Alt to capture again', 'info'); };
}
game.syncCursor = () => {
  const g = game, inp = g.input, ui = g.ui; if (!inp || !ui) return;
  const hide = !!(g.playing && !ui.isOpen() && !g.modal && (inp.locked || (inp.freeLook && !inp.lookOff)));
  if (hide !== g._cursorHidden) { g._cursorHidden = hide; document.body.classList.toggle('nocursor', hide); }
};
function handleKeys() {
  const g = game, inp = g.input, ui = g.ui;
  // hide the mouse pointer while it's steering the camera (real pointer lock hides it by itself;
  // free-look, used where the browser blocks lock, needs this). Menus bring it back.
  g.syncCursor();
  if (!g.playing) { $('lockHint').classList.add('hidden'); return; }
  if (inp.hit('Escape') && !ui.isOpen() && !g._escClosed) ui.openPause();
  g._escClosed = false;
  if (inp.hit('Tab')) { if (ui.isOpen()) { if (document.querySelector('#panel h2')?.textContent === 'Inventory') ui.close(); } else ui.openInventory(); }
  if (inp.hit('KeyM')) { if (ui.isOpen()) { if (document.querySelector('#panel .map')) ui.close(); } else ui.openMap(); }
  if (inp.hit('F5')) g.save.save(0);
  if (inp.hit('F9')) { if (g.save.exists(0)) g.save.load(0); else ui.note('No quick save yet (F5 saves to slot 1).', 'info'); }
  if (g.modal || g.player.held) return;
  if (inp.hit('KeyK')) g.property.goHome();
  if (inp.hit('KeyJ')) g.property.goToCorlanes();
  if (inp.hit('KeyU')) g.property.goToDealer();
  if (inp.hit('F2')) ui.openWarp();
  if (inp.hit('KeyL') && (inp.down('ShiftLeft') || !g.inventory.has('headlamp'))) g.property.goToFeedStore(); // plain L is the headlamp once you own one
  if (inp.hit('KeyY')) g.dogs.command();
  if (inp.hit('KeyO')) g.dogs.call();
  if (inp.hit('KeyP')) ui.openPhone?.();
  if (inp.hit('KeyH') && !g.player.vehicle) g.vehicles.whistle();
  if (inp.hit('KeyV')) { g.camMode = ((g.camMode || 0) + 1) % 3; g.settings.camMode = g.camMode; g.saveSettings(); ui.note('View: ' + CAM_MODES[g.camMode] + (g.camMode ? ' (V to switch, aim with a scope for 1st person)' : ''), 'info'); }
  // interaction
  const t = g.interact.target;
  ui.setPrompt(t ? t.prompt : null);
  if (!g.player.vehicle) {
    if (inp.hit('KeyE') && t) g.interact.fire('KeyE');
    if (inp.hit('KeyG') && t && t.ia.alt) t.ia.alt();
  }
}
addEventListener('keydown', (e) => { if (e.code === 'Escape' && game.ui?.isOpen()) game._escClosed = true; });

// ---------------------------------------------------------------- loop
let accHours = 0, stTick = 0, slowHours = 0;
// turn(): how much time has passed for one part of the world if it is its turn, or 0. No more than `hz` turns a second
const waited = [0, 0.008, 0.02, 0, 0.02, 0.04, 0.01, 0];
function turn(i, dt, hz) { const t = (waited[i] += dt); if (t < 1 / hz - 0.0025) return 0; waited[i] = 0; return Math.min(t, 0.1); }
// people far away are only thought about now and then
function folk(g, dt) { const c = g.camera.position; for (const t of g.townsfolk) { const d = t.pos ? t.pos.distanceToSquared(c) : 0, w = (t._w = (t._w || 0) + dt); if (w < (d > 25600 ? 0.4 : d > 3600 ? 0.045 : 0)) continue; t._w = 0; t.update(Math.min(w, 0.4)); } }
function loop() {
  requestAnimationFrame(loop);
  const g = game, real = g.clock.getDelta(), dt = Math.min(real, 0.05); const { player, camera } = g;
  const live = g.playing && !g.modal, began = performance.now(); g.viewLimit.watch(real * 1000, live);
  if (g.playing) {
    if (live) { g.time.update(dt); g.input.beginFrame(dt); }
    const gameHours = live ? dt * g.time.scale / 3600 : 0;
    g.interact.update();
    handleKeys();
    if (live) {
      player.update(dt);
      g.hunting.update(dt);
    } else if (!player.vehicle) player.updateCamera(dt);
    // The camera, your hands and whatever you drive move in every picture. Everybody else moves at most 60 times a second: when the pictures come faster than that,
    // one half of the world moves in one picture and the other half in the next
    const riding = !!player.vehicle, wa = turn(0, dt, 60), wb = turn(1, dt, 60), ws = turn(2, dt, 12);
    if (riding) g.vehicles.update(dt); else if (wa) g.vehicles.update(wa);
    if (live) { g.fishing?.update(dt); g.spearfish?.update(dt); } g.photos?.update(dt);
    if (wa) {
      g.greg.update(wa); g.hank.update(wa); g.cash.update(wa); g.dale.update(wa); g.rockit?.update(wa); folk(g, wa); g.haycrew?.update(wa); g.farm?.update(wa); g.ranch?.update(wa); g.business?.update(wa);
      const agents = [riding ? player.vehicle.pos : player.pos, g.greg.visible ? g.greg.pos : null, g.hank.agentPos, g.cash.agentPos, g.rockit?.agentPos, ...g.dogs.agents, g.bigfoot.agentPos, g.yeti?.agentPos, g.wendigo?.agentPos, g.rougarou?.agentPos, g.elilbon?.agentPos, g.dale.visible ? g.dale.pos : null];
      for (const d of g.slidingDoors || []) d.update(wa, agents);
      for (const d of g.doors || []) d.update(wa);
    }
    if (wb) {
      g.dogs.update(wb); g.bigfoot.update(wb); g.yeti?.update(wb); g.wendigo?.update(wb); g.skinwalker?.update(wb); g.cocainebear?.update(wb); g.mp?.update(wb); g.jumpscare?.update(wb); g.rougarou?.update(wb); g.elilbon?.update(wb); g.ufo?.update(wb); g.cryptids.update(wb); g.yachting?.update(wb); g.swamps?.update(wb); g.tour?.update(wb); g.plains?.update?.(wb); g.airfield?.update(wb); g.trophywall?.update(wb);
      if (live) { g.animals.update(wb); g.weatherfauna?.update(wb); g.seamonster?.update(wb); }
    }
    slowHours += gameHours; if (ws && live) { g.survival.update(ws, slowHours); g.camp.update(ws, slowHours); g.shop.update(); slowHours = 0; }
    else if (g.modal) g.hunting.update(dt);
    accHours += gameHours; stTick -= dt; if (stTick <= 0) { stTick = 1; g.storage.tick(accHours); accHours = 0; }
    // jobs board refresh on new day
    if (g.time.dayOfYear !== g._day) { g._day = g.time.dayOfYear; if (g.jobs.lastRefresh !== g._day) g.jobs.refresh(); }
    // radio routing: truck radio, store radio, or nothing
    const v = player.vehicle; let route = 'off', rpos = null;
    if (v && v.on && v.radioOn && !v.isHorse && v.def.cab) route = 'car';
    else if (v && v.on && v.radioOn && !v.isHorse) { route = 'store'; rpos = v.pos; }
    else if (g.storeRadio && g.greg.visible && camera.position.distanceTo(g.storeRadio.pos) < 30) { route = 'store'; rpos = g.storeRadio.pos; }
    if (g.radio.out && (route !== g.radio.route || route === 'store')) g.radio.setRoute(route, rpos);
    if (g.modal || turn(3, dt, 10)) g.ui.updateHUD(); // 10 times a second, all at once: a picture that leaves the page alone is much cheaper for the browser
    // mouse-capture hint (hidden after a while in drag-to-look mode so it doesn't nag)
    const inp = g.input; const fallback = inp.dragLook || inp.freeLook;
    if (inp.locked || g.modal) g._dragSince = 0; else if (fallback && !g._dragSince) g._dragSince = performance.now();
    const hintKey = !inp.lockAllowed ? (inp.freeLook ? 'free' : 'off') : 'lock';
    if (hintKey !== g._hintKey) { g._hintKey = hintKey; g._dragSince = performance.now(); $('lockHint').innerHTML = hintKey === 'free' ? 'Mouse look is on<small>This window blocks true mouse lock: move the mouse to look, hold it near an edge to keep turning, arrow keys also turn.<br>Press <b>Alt</b> to free the cursor. Open the game in a normal Chrome/Edge/Firefox tab for full mouse lock.</small>' : hintKey === 'off' ? 'Mouse look is off<small>Press <b>Alt</b> to look around with the mouse again (arrow keys still turn)</small>' : 'Click or press Alt to capture the mouse<small>Alt releases it again. If your browser won\'t lock it, hold the left button and drag to look.</small>'; }
    const old = performance.now() - g._dragSince > 7000;
    $('lockHint').classList.toggle('hidden', inp.locked || g.modal || (old && (hintKey !== 'lock' || inp.dragLook)));
  } else {
    // title screen: slow orbit of the camera over town
    const t = performance.now() * 0.00004; camera.position.set(110 + Math.cos(t) * 150, g.terrain.townH + 45, 250 + Math.sin(t) * 150); camera.lookAt(120, g.terrain.townH + 5, 250);
    g.time.update(dt * 0.3);
    g.greg.update(dt); g.hank.update(dt); g.cash.update(dt);
    g.vehicles.traffic?.update(dt);
  }
  const wl = turn(4, dt, 30); if (wl) { updateLights(g, wl); lightCutouts(g.weather.daylight); turnHeads(g.camera); g.terrain.update(wl); }
  const wet = g.weather.precip > 0.02 || !g.playing, ww = wet ? dt : turn(5, dt, 30); if (ww) { g.weather.update(ww, camera.position); } g.wakes?.update(dt, g.weather.daylight, innerHeight * 0.9);
  g.viewLimit.update(dt); const cap = g.viewCap || 1e9, viewDist = Math.min(VIEW, g.regionCap || 1e9, cap); // cap: the fog wall on really old PCs
  g.vegetation.update(camera.position, cap); g.backdrop.visible = cap > 1500 && (g.regions?.at || 'A') === 'A';
  g.terrain.updateTiles(camera.position, viewDist, g.viewCap ? 130 : 320, cap);
  updateDistanceCulling(g, dt, viewDist);
  if (ww) g.regions?.update(ww); /* right after the weather: the city's smog goes on top of it */ if (g.playing && turn(6, dt, 60)) g.groundShade.update();
  g.grass.update(player.vehicle ? player.vehicle.pos : player.pos);
  g.audio.update(dt);
  g.viewLimit.apply();
  g.post.frame(dt);
  g.input.endFrame(); g.sharp.frame(real * 1000, performance.now() - began, live);
}

// ---------------------------------------------------------------- distance culling
// The whole map (every town, store, barn and sign) is built at load. Without this the GPU still has to
// consider every far-off building each frame. Each top-level object in the world gets a bounding sphere
// once; a few times a second anything past the view distance (small props sooner) is skipped.
// The game's own show/hide of an object is kept: we only ever hide on top of it.
function setupDistanceCulling(g) {
  const box = new THREE.Box3(), sph = new THREE.Sphere(); g.cullList = [];
  for (const o of g.world.children) {
    if (o.userData.bakedMesh || o._skip && !o.isMesh && !o.children.length) continue;
    box.setFromObject(o); if (box.isEmpty()) continue; box.getBoundingSphere(sph);
    if (sph.radius > 400) continue; // huge things (roads, fences spanning the map) stay on
    gate(o); g.cullList.push({ o, c: sph.center.clone(), r: sph.radius });
  }
  g._cullT = 0;
}
function updateDistanceCulling(g, dt, viewDist) {
  if (!g.cullList) return; g._cullT -= dt; if (g._cullT > 0) return; g._cullT = 0.06; const part = (g._cullN = ((g._cullN ?? -1) + 1) % 4); // a quarter of the work at a time
  const cam = g.camera.position, room = g.playing ? g.player.interior : null, inside = !!room; if (part === 0 || room !== g._cullRoom) { g._cullRoom = room; cullBaked(cam, viewDist, room); } if (part === 1) watchBaked(cam);
  { const h = hazeUniforms.uHazeColor.value; lampU.uLampK.value[3] = inside ? 0 : 0.028 * h.g * h.g; }
  const L = g.cullList; for (let i = part; i < L.length; i += 4) { const e = L[i];
    // small props vanish sooner; indoors, hardly anything farther than 50 m can be seen anyway
    const lim = Math.min(viewDist, e.r < 3 ? 90 : e.r < 10 ? 260 : viewDist, inside ? 50 : 1e9);
    e.o._culled = e.c.distanceTo(cam) - e.r > lim;
  }
}

// ---------------------------------------------------------------- graphics
// One fixed look for everybody (switching while playing made the screen flicker black). Only the sharpness is chosen at start-up:
// old laptops draw at 80 % resolution without edge smoothing, everything else at full size with it.
const VIEW = 700; // m: how far buildings, animals and vehicles are drawn. Land, trees and mountains go on to the horizon

boot().catch((e) => { console.error(e); $('loadText').textContent = 'Error: ' + e.message; });
