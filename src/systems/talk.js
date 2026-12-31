// Dialogue trees for Greg (Corlanes) and Dale (Northern Ridge dealership).
import { ITEMS, LICENSES } from '../data/items.js';
import { pick, fmtMoney } from '../core/utils.js';
import { LEGENDS } from './huntlog.js';

const WHERE = {
  moose: 'Beaver Muskeg east of the oil road, and the willow flats along Spruce Creek. Dawn and dusk. Give \'em a cow call and wait. They come in slow.',
  elk: 'The cutblocks up the Trapline Logging Main. Bulls are bugling now. Get above them in the morning, the thermals drop.',
  whitetail: 'The hay fields on Range Road 12. They come out of the aspen right at last light. A blind on the field edge is your best bet.',
  muledeer: 'The open south-facing slopes up the Ridge Backroad, toward the remote cabin. Glass the breaks.',
  blackbear: 'Berry patches and the creek bottoms. Old homestead orchard gets bears every fall.',
  wolf: 'They follow the moose. Check the muskeg and the logging camp, and listen at dusk.',
  duck: 'Loon Lake and the muskeg ponds. Set your decoys on the lee side and use steel shot.',
  goose: 'They feed in the grain stubble on Range Road 12 in the morning and roost on Loon Lake.',
  grouse: 'Walk the old logging roads mid-morning. They sit right on the gravel picking grit.',
  coyote: 'Around the farms. A predator call at dusk works great. Ranchers will thank you.',
};
const TIPS = [
  'Always check the wind. Animals smell you long before they see you. Keep it in your face, never at your back.',
  'Slow down. Use X to stalk. Every step on gravel or dry leaves carries a long way.',
  'Glass more, walk less. Sit on a ridge with your binos for twenty minutes before you move.',
  'Aim just behind the front shoulder, a third of the way up. Heart and lungs. That\'s a clean, ethical kill.',
  'If you hit one and it runs, wait. Give it time before you follow the blood trail. Push it and you\'ll lose it.',
  'Meat spoils fast when it\'s warm. Get it cooled, in game bags, and into a cooler or a freezer quick.',
  'A tree stand keeps your scent up over the deer. Blinds hide your movement. Pick one for the spot.',
  'Rain covers your noise but soaks you to the bone. A good shell is worth every penny.',
  'Moose are huge. You\'ll want a frame pack, game bags and a saw, or a truck parked close.',
  'Last light is legal light, but only until half an hour after sunset. Watch your clock.',
  'Calls work best when you sound real. Call, then wait. Don\'t overdo it.',
  'Dress in layers. You\'ll sweat on the hike in and freeze on the stand.',
  'Sight in your rifle before every season. A scope gets knocked around in a truck more than you think.',
  'Know what\'s behind your target. A bullet doesn\'t stop at the deer.',
  'Walk into the wind, and cross the wind on the way out. Never let it carry your scent ahead of you.',
  'Deer bed down on the downwind side of a ridge, so they can smell what\'s coming and see what\'s below. Hunt the edges.',
  'Moose are loud in the rut, and quiet the rest of the year. If the swamp goes silent, something spooked it.',
  'Ducks fly into the wind to land. Put your decoys so the open water is in front of your blind.',
  'Keep a dry set of socks in your pack. Cold feet end a hunt faster than any animal.',
  'Check your licence and tags before you leave the truck, not after you\'ve got an animal down.',
  'Rattle bags and grunt calls work in the rut. Outside the rut, you\'re just making noise.',
  'Take a bad shot, and the best thing you can do is back off and be patient. Don\'t push the animal.',
  'A pack of wolves will tell you where the moose are. A raven will tell you where the wolves are.',
  'Spring bear? Check the south slopes where the green-up comes first. Fall bear? Berries and garbage.',
  'Bear spray on your belt, not in your pack. If you need it you won\'t have time to dig for it.',
];
const GOSSIP = [
  'Folks around here say there\'s something big walking the Blackwater at night. Earl swears he saw it in \'74. Earl also swears the Oilers will win the Cup.',
  'A trucker told me he saw a tall dark shape cross the highway out past the elevator, just before dawn. Didn\'t even slow down, he said. I believe him.',
  'The Blackwater Trail ends at a duck blind. You\'ll want waders. And a flashlight. And probably a friend.',
  'Somebody found a track the size of a dinner plate behind the old logging camp last fall. Could be a bear. Could be. I don\'t go up there after dark.',
  'Bunker\'s Bog, out west past Loon Lake, is some of the best moose country around. Spongy ground, tea-coloured water. Wear boots you don\'t care about.',
  'Wes says business is booming. Everybody wants a barn or a coop. I think he\'s taking over the whole county one shed at a time.',
  'John Dutton moved here a few years back and bought up half the grass in the valley. Good cattleman though. Honest as the day is long.',
  'The wolves have been working the cutblocks lately. If you\'re up the Trapline, keep your dog close.',
  'Dale\'s got a new shipment of sleds in. He\'ll tell you they\'re the fastest in the north. Dale says that every year.',
  'Marcy swears she saw a grizzly in the hay fields last week. I told her it was probably a cow. She did not appreciate that.',
];
const TOWN_INFO = [
  'Fireweed Flats is small, but it\'s got everything you need. Fuel and feed to the east, the dealership down by the highway, and Wes\'s building supply just up the road.',
  'If you need a truck or a quad, see Dale at Northern Ridge Powersports. Tell him I sent you. It won\'t help, but tell him.',
  'John Dutton runs the livestock board outside the fuel station. Cows, hay, fertilizer, whatever your ranch needs. He\'s a quiet fella, but he knows cattle.',
  'Wes Lindqvist does all the building around here. Sheds, barns, a coop. Go see him at Fireweed Building Supply if you want something built on your property.',
  'The motel on the west side is clean and cheap. The coffee is terrible. The beds are fine.',
  'You can buy a bottle of water out of the fridge at the fuel station. Tyler\'s on the pumps most days, and he\'ll tell you the whole story of his truck if you ask.',
  'The community hall does a pancake breakfast every month. Whole town shows up. Earl eats eleven.',
];
const STORE_TALK = [
  'Corlanes has been here since 1962. My grandfather started it out of a Quonset hut. Sold traps, ammo and chewing tobacco.',
  'My dad ran it after him. I took over in the nineties. If I ever retire, which I won\'t, the dogs get the place.',
  'Every hunter in the Peace has bought something from this store. Tags, boots, a good knife. Most of them come back every year.',
  'The big moose mount by the door? That\'s a real one. Fifty-eight inch spread. My uncle took it in \'81 from the Muskeg. Never let me forget it.',
  'We sell what we use. If I wouldn\'t take it hunting, it doesn\'t go on the shelf.',
  'I\'m open six to nine. Hunters get up early, and the ones who forget something get up even earlier.',
];
const FAREWELLS = ['Take care now!', 'Shoot straight!', 'Watch for moose on the highway!', 'Good luck out there.', 'Bring me a picture of the big one!', 'Keep your powder dry!', 'Say hi to the bush for me.', 'Don\'t be a stranger. Hank will miss you.', 'Stay warm out there.', 'Check the wind!'];
const AMBIENT = [
  'Hank! Get out of the jerky display.',
  'Slow day. Everybody\'s out in the bush. Can\'t blame them.',
  'Hmm, I\'m low on 30-06. Better call the supplier.',
  'You know, a good pair of boots is the cheapest thing you\'ll ever buy. And the most expensive to skimp on.',
  'If you\'re looking for something, holler. I\'ve got it somewhere.',
  'Cash, don\'t get up. I know it\'s the stove, I know.',
  'That\'s a nice rifle you\'ve got. Do you clean it? Good.',
  'I should really dust the mounts one of these days.',
  'Coffee\'s on if you want some. It\'s not good, but it\'s hot.',
  'Did you see the weather? Never trust it.',
  'My knees tell me when it\'s going to snow. They\'re saying tonight.',
  'Wes says he\'ll build me a bigger store. I said I like it small and cozy.',
];
const HANK = [
  'Hank? He\'s a yellow Lab, mostly. Eight years old. Showed up at the store as a pup in a snowstorm and never left.',
  'Hank\'s got one job: greeting customers. He\'s very good at it. Terrible at everything else.',
  'He sleeps on that red bed by the coolers about twenty hours a day. The other four he spends following me around hoping I drop a jerky.',
  'If he wanders out to the parking lot, don\'t worry. He just likes to check who\'s pulling in.',
  'Last spring he treed a porcupine. Well, the porcupine won. Four hours with the pliers that night.',
  'You can give him a pat. He\'d like that. Just don\'t feed him off the shelf, he\'s on a diet.',
];
const CASH = [
  'That\'s Cash, over by the woodstove. Yellow Lab, fourteen this spring. Hank\'s great-uncle, if you can believe it. He was my hunting partner for ten seasons.',
  'Cash used to be as gold as Hank. Now he\'s gone all cream and white around the face. Happens to the best of us. Look at my beard.',
  'Cash retrieved his last duck at Loon Lake six years ago. Swam out in a skim of ice and brought it back like it was nothing. Now the stove\'s his job.',
  'He\'s got arthritis in the hips, so he takes the long way around the aisles. Vet says keep him warm and let him do what he wants. Mostly he wants to sleep.',
  'Hank thinks he runs the place, but watch: when Cash gets up, Hank gets out of his way. Cash is still the boss.',
  'His muzzle went white about four years back. Ears still work fine when somebody opens a bag of jerky, though.',
  'Give him a scratch behind the ears if you like. He won\'t get up for you, don\'t take it personal. He doesn\'t get up for me either.',
];

export class Talk {
  constructor(game) { this.game = game; this.metGreg = false; this.metDale = false; }
  gregGreet() {
    const g = this.game, h = g.time.hour;
    const t = h < 9 ? 'Mornin\'!' : h < 17 ? 'Afternoon!' : 'Evening!';
    const w = g.weather.type;
    const wx = w === 'rain' || w === 'storm' ? ' Wet one out there, eh?' : w === 'snow' || w === 'blizzard' ? ' Shake that snow off, come warm up.' : g.weather.temp < -10 ? ' Cold enough for ya?' : '';
    const again = ['Good to see you again.', 'Back for more, eh?', 'Hank missed you.', 'Look what the wind blew in.', 'Find anything out there last time?', 'Come on in, warm up.'];
    const first = ['Welcome to Corlanes.', 'Welcome in, take a look around.', 'First time in? Make yourself at home.'];
    const story = g.story?.greet(); if (story) { g.ui.subtitle(story, 6); return; }
    g.ui.subtitle(`Greg: ${t}${wx} ${g.oldman?.owned ? pick(['Welcome to your store, Boss.', 'The new owner! Coffee is on, Boss.', 'So Old Amos was telling the truth. Good to see you, Boss.']) : pick(this.metGreg ? again : first)}`, 4);
  }
  // an occasional idle remark while you browse the store
  gregChatter() { this.game.ui.subtitle(`Greg: ${pick(AMBIENT)}`, 5); }
  greg() {
    const g = this.game, G = g.greg; if (!G) return;
    G.talking = true;
    const end = () => { G.talking = false; };
    const sh = g.shop;
    const intro = !this.metGreg
      ? 'Hey there, I\'m Greg. This is my store. Been outfitting hunters in the Peace for twenty-two years. That big yellow lump over there is Hank, and the grey-faced fella by the stove is Cash. What can I do for you?'
      : pick(['What can I get you?', 'Back again! What do you need?', 'What\'s the plan today?', 'Hank\'s been asking about you. Well, he would if he could talk. What can I do for you?', 'Hey there. Need anything, or just warming up?', 'Got a hunt planned? Tell me where, I\'ll tell you what to pack.', 'Long day? Pull up a stool. What do you need?', 'You look like a person with a list. Let\'s hear it.', 'Hope the bush treated you right. What can I do for you?']);
    this.metGreg = true;
    const opts = [];
    if (sh.basket.length) opts.push({ label: `Ring me up (${sh.basketCount()} items · ${fmtMoney(sh.basketTotal())})`, fn: () => sh.openCheckout(end) });
    const story = g.story?.gregOption(end); if (story) opts.push(story);
    opts.push({ label: 'Can I see the rifles and ammo?', fn: () => sh.openGunCounter(end) });
    opts.push({ label: 'I need licences and tags.', fn: () => sh.openLicences(end) });
    opts.push({ label: 'I\'m looking for a hunting dog.', fn: () => g.dogs.openShop(end) });
    opts.push({ label: 'What\'s open right now, and where should I go?', fn: () => this.gregSeason() });
    opts.push({ label: 'What gear do you recommend for me?', fn: () => this.gregGear() });
    opts.push({ label: 'More options…', fn: () => this.gregMore(), close: false });
    opts.push({ label: 'See you later.', fn: () => { g.ui.subtitle(`Greg: ${pick(FAREWELLS)}`); end(); } });
    g.ui.dialogue('Greg', 'Corlanes Sporting Goods', intro, opts);
  }
  gregMore() {
    const g = this.game; const end = () => { g.greg.talking = false; };
    g.ui.dialogue('Greg', 'Corlanes Sporting Goods', pick(['Sure, what\'s on your mind?', 'Fire away.']), [
      { label: 'Got any hunting tips?', fn: () => this.say(pick(TIPS), () => this.gregMore()) },
      { label: 'Heard about any legendary animals?', fn: () => { const L = pick(LEGENDS); this.say(`${L.name}... ${L.tell} There's ${fmtMoney(L.prize)} in it for whoever brings that one in. Look for the gold circles on your map.`, () => this.gregMore()); } },
      { label: 'Tell me about grizzlies.', fn: () => this.say('Grizzlies are protected in BC. No season, so don\'t even think about it. They\'re all over the high country and the logging camp. Carry bear spray, make noise in thick brush, and never leave a carcass you\'re coming back to without watching it from a distance first. If one charges, stand your ground. The spray works.', () => this.gregMore()) },
      { label: 'I\'ve got hides and antlers to sell.', fn: () => g.shop.openSell(end) },
      { label: 'Tell me about the monsters (field guide).', fn: () => g.photos?.guide(end) },
      { label: 'I\'ve got monster photos to show you.', fn: () => g.photos?.gregPhotos(end) },
      { label: 'Tell me about Hank.', fn: () => this.say(pick(HANK), () => this.gregMore()) },
      { label: 'Who\'s the old dog by the stove?', fn: () => this.say(pick(CASH), () => this.gregMore()) },
      { label: 'Heard any local gossip?', fn: () => this.say(pick(GOSSIP), () => this.gregMore()) },
      { label: 'Tell me about the town.', fn: () => this.say(pick(TOWN_INFO), () => this.gregMore()) },
      { label: 'How long has the store been here?', fn: () => this.say(pick(STORE_TALK), () => this.gregMore()) },
      { label: 'Any work going around?', fn: () => { end(); g.jobs?.openBoard(); } },
      { label: 'How do I process my meat?', fn: () => this.say('Field dress it right away, then skin and quarter it. Bag the quarters and get \'em cold. Back at your barn there\'s a gambrel and a cutting table. Break the quarters down into steaks, roasts and burger and wrap \'em for the freezer. Get a good knife and a butcher kit and you\'ll waste a lot less.', () => this.gregMore()) },
      { label: 'Back.', fn: () => this.greg() },
    ]);
  }
  say(text, then) {
    const g = this.game; g.ui.dialogue('Greg', 'Corlanes Sporting Goods', text, [{ label: 'Thanks, Greg.', fn: then }]);
  }
  gregSeason() {
    const g = this.game, L = g.licenses;
    const open = Object.entries(LICENSES).filter(([k, d]) => d.species && L.inSeason(d));
    const sp = { tag_whitetail: 'whitetail', tag_muledeer: 'mule deer', tag_moose: 'moose', tag_elk: 'elk', tag_blackbear: 'black bear', tag_wolf: 'wolf', waterfowl: 'ducks and geese', upland: 'grouse' };
    const where = { tag_whitetail: 'whitetail', tag_muledeer: 'muledeer', tag_moose: 'moose', tag_elk: 'elk', tag_blackbear: 'blackbear', tag_wolf: 'wolf', waterfowl: 'duck', upland: 'grouse' };
    const opts = open.slice(0, 6).map(([k]) => ({ label: `Where for ${sp[k]}?`, fn: () => this.say(WHERE[where[k]] + (L.has(k) ? '' : ` And you\'ll need a ${LICENSES[k].name}. I can sell you one.`), () => this.gregSeason()) }));
    opts.push({ label: 'Thanks.', fn: () => this.greg() });
    const list = open.map(([k]) => sp[k]).join(', ');
    const missing = !L.has('hunter') ? ' First thing though: you need a Resident Hunting Licence. Thirty-two bucks.' : '';
    const month = g.time.date.month;
    const rut = month === 9 ? ' Elk are bugling and the moose rut\'s starting. Best time of year.' : month === 11 ? ' Whitetail rut is on. Rattle and grunt!' : '';
    g.ui.dialogue('Greg', 'What\'s in season', `Right now you can go after: ${list || 'nothing big. It\'s the off-season'}. Coyotes are open year-round.${rut}${missing}`, opts);
  }
  gregGear() {
    const g = this.game, inv = g.inventory, L = g.licenses; const recs = [];
    if (!L.has('hunter')) recs.push(['hunter', 'a Resident Hunting Licence. Can\'t legally hunt without it']);
    if (!Object.keys(ITEMS).filter((k) => ITEMS[k].cat === 'weapon').some((id) => inv.has(id))) recs.push(['rifle_3006', 'a rifle. The .30-06 is the one I\'d buy']);
    else { const w = inv.weapon || Object.keys(ITEMS).filter((k) => ITEMS[k].cat === 'weapon').find((id) => inv.has(id)); const a = ITEMS[w].ammo; if (inv.count(a) < 5) recs.push([a, `more ${ITEMS[a].name.split('(')[0].trim()} ammo`]); }
    if (!inv.has('knife')) recs.push(['knife', 'a good knife. You can\'t field dress without one']);
    if (!inv.has('binos_8x42') && !inv.has('binos_10x42')) recs.push(['binos_8x42', 'binoculars. Find them before they find you']);
    if (!inv.isWearing('vest_orange') && !inv.isWearing('hat_orange')) recs.push(['vest_orange', 'a blaze orange vest. Deer can\'t see orange, other hunters can']);
    if (!inv.has('game_bags')) recs.push(['game_bags', 'game bags for your quarters']);
    if (!inv.slots.pack) recs.push(['pack_hunt', 'a proper pack. You\'ll need the room for meat']);
    if (g.weather.temp < 2 && inv.warmth() < 8) recs.push(['jacket_parka', 'warmer layers. It\'s getting cold']);
    if (!inv.has('bearspray')) recs.push(['bearspray', 'bear spray. Non-negotiable up here']);
    if (!inv.has('cooler_50') && !inv.has('cooler_110')) recs.push(['cooler_50', 'a cooler to keep your meat good on the drive home']);
    const month = g.time.date.month; if (month === 9 && !inv.has('call_elk_bugle') && !inv.has('call_moose')) recs.push(['call_moose', 'a moose call. It\'s the rut']);
    if (!inv.has('headlamp')) recs.push(['headlamp', 'a headlamp. You\'ll be walking in before daylight']);
    const top = recs.slice(0, 4);
    const text = top.length ? `Let\'s see what you\'ve got… I\'d grab ${top.map((r) => r[1]).join('; ')}.` : 'Honestly? You\'re kitted out better than I am. Go get \'em.';
    g.ui.dialogue('Greg', 'Gear advice', text, [
      ...(top.some((r) => r[0] === 'hunter') ? [{ label: 'Sell me that licence.', fn: () => g.shop.openLicences(() => (g.greg.talking = false)) }] : []),
      ...(top.some((r) => ITEMS[r[0]] && (ITEMS[r[0]].cat === 'weapon' || ITEMS[r[0]].cat === 'ammo')) ? [{ label: 'Show me the rifles and ammo.', fn: () => g.shop.openGunCounter(() => (g.greg.talking = false)) }] : []),
      { label: 'Thanks, I\'ll grab what I need off the shelves.', fn: () => { g.greg.talking = false; g.ui.note('Shelf items: look at one and press E to pick it up, then pay Greg at the counter.', 'info'); } },
    ]);
  }

  // ------------------------------------------------ Dale
  dale() {
    const g = this.game, D = g.dale; D.talking = true; const end = () => (D.talking = false); const V = g.vehicles;
    const intro = !this.metDale ? 'Dale Kowalchuk, Northern Ridge Powersports & Auto. Trucks, quads, side-by-sides, bikes, sleds, even horses out back. You need wheels to hunt this country. What are you looking for?' : pick(['What can I do for ya?', 'Back for more horsepower?', 'How\'s the rig treating you?']);
    this.metDale = true;
    g.ui.dialogue('Dale', 'Northern Ridge Powersports & Auto', intro, [
      { label: 'Show me what you\'ve got for sale.', fn: () => V.openCatalog(end) },
      { label: 'Can I take one for a test drive?', fn: () => V.openTestDrive(end) },
      { label: 'Service, repairs and accessories.', fn: () => V.openService(end) },
      { label: 'Horse tack and feed.', fn: () => V.openTack(end) },
      { label: 'Where are my vehicles?', fn: () => { V.openGarage(end); } },
      { label: 'Any advice?', fn: () => { g.ui.dialogue('Dale', 'Northern Ridge Powersports & Auto', pick(['A quad gets you down those cutlines where a truck can\'t. Load it in the box and drive it to the trailhead.', 'Keep an eye on your fuel. The Fireweed pumps are the only ones for 80 km.', 'Muskeg eats trucks. Don\'t drive into the swamp unless you want to walk home.', 'Side-by-side hauls a whole moose and two guys. Best money you\'ll ever spend.', 'Horses don\'t need gas, but they need hay and a brush. Treat \'em right and they\'ll pack your elk out.']), [{ label: 'Thanks, Dale.', fn: () => this.dale() }]); } },
      { label: 'Just looking.', fn: () => { g.ui.subtitle('Dale: Take your time. Keys are on the board when you\'re ready.'); end(); } },
    ]);
  }
}
