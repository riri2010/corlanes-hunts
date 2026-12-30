// The monsters of Corlanes Hunts: who they are, how they behave (personality), what Greg pays for a photo.
// `p` = the tuning numbers the snow/swamp stalkers read (stare: seconds you can stare before it charges; close: how near before it
// charges; noise/hear: how loud and how far before it comes for you; hold: how close it will creep while you look away;
// sp: stalking speed; away: seconds it stays gone after running off).
export const MONSTERS = {
  bigfoot: {
    name: 'Bigfoot', icon: '🦶', base: 900, persona: 'Shy gentle giant', where: 'the deep timber, mostly dusk and dawn',
    guide: 'Bashful and curious. It watches from the tree line, keeps a tree between you and it, and bolts at any loud noise. It only charges if you corner it or rush it. Move slow and quiet and it will often just look at you.',
    tips: 'Stay quiet. Photograph it from the shadows while it is watching, not while it runs.',
    gregLines: ['Greg: Well I\'ll be... that\'s him all right. Look at how he\'s peeking from behind that tree. Shy as a church mouse.', 'Greg: Hank, come look. The big fella! Everyone says he just wants to be left alone. Can\'t blame him.'],
  },
  yeti: {
    name: 'Yeti', icon: '❄️', base: 1200, persona: 'Territorial brute', where: 'Frostbite Basin',
    guide: 'Proud, loud and short-tempered. It owns the basin and wants you out of it. It beats its chest and bellows, creeps up whenever you look away, and charges if you stare it down or get too close. It never kills you; it just throws you in a drift.',
    tips: 'It charges at 26 m or after about nine seconds of staring. A photo of it mid-charge is worth the most, if you live.',
    gregLines: ['Greg: That\'s the basin bully, no doubt about it. Look at that scowl. He\'d throw you in a drift for looking at him sideways.', 'Greg: Big, white and angry. Yep. That\'s the Yeti. You got close enough to count his teeth?'],
    p: { stare: 9, close: 26, noise: 1.8, hear: 60, hold: 20, sp: 3.3, away: [60, 110], display: true },
  },
  wendigo: {
    name: 'Wendigo', icon: '🦌', base: 1800, persona: 'Patient trickster', where: 'Frostbite Basin, after dark',
    guide: 'Quiet, patient and cruel. It calls to you in voices you know, hears you from far off, and gets bored of staring contests fast. If you chase it off it simply goes around and comes back within minutes, usually from behind.',
    tips: 'Do not answer its voice. It is back soon after you scare it, so be ready with the camera on the second visit.',
    gregLines: ['Greg: Put it down. Don\'t show me that in the shop. ...All right, show me. Dear Lord. It really is wearing the skull.', 'Greg: I don\'t like looking at that. It\'s looking back. ...Best photo I\'ve ever been scared by.'],
    p: { stare: 5, close: 20, noise: 1.4, hear: 95, hold: 16, sp: 4.4, away: [18, 35] },
  },
  rougarou: {
    name: 'Rougarou', icon: '🐺', base: 1500, persona: 'Curious lurker', where: 'the bogs and muskegs, nights and fog',
    guide: 'A wolf-headed swamp prowler that is more curious than hungry. It creeps close to watch you and sniff the air, and if you stay still and do not stare it will often wander off satisfied. Stare at it, make noise or run and the curiosity turns vicious in a heartbeat.',
    tips: 'Stand still, do not stare, and let it come close: the best photos come from letting it sniff around. Never run.',
    gregLines: ['Greg: Loup-garou. My grandmother swore by it. Look at those amber eyes. Curious old thing, isn\'t he? Nose in everything.', 'Greg: Wolf\'s head, man\'s shoulders, standing in the water like he owns it. That\'s the Rougarou. Good eye, getting that close.'],
    p: { stare: 3.5, close: 11, noise: 2.6, hear: 40, hold: 15, sp: 3.9, away: [40, 80], curious: true },
  },
  seamonster: {
    name: 'Old Gnash', icon: '🐉', base: 2200, persona: 'Proud grudge-holder', where: 'the deep water off Driftwood Bay',
    guide: 'A sixty-foot sea serpent with a long memory. It circles to show off, then strikes. Hurt it and it holds a grudge: it comes back sooner and bites harder until it either forgets you or you finish it. Fast boats dodge its lunge.',
    tips: 'Photograph it rearing up before the lunge. Keep moving. Shooting it makes it angrier.',
    gregLines: ['Greg: Old Gnash! Four generations of fishermen have sworn he\'s real. And here he is, sitting in my shop. In a photo, anyway.', 'Greg: Sixty feet of mean. And you lived to take the picture! That deserves a bonus. Let me check the till.'],
  },
  elilbon: {
    name: 'El Silbón', icon: '🎵', base: 2000, persona: 'Whistling counter', where: 'the Windswept Plains, at dusk and in the noon heat',
    guide: 'The Whistler: a ghost from the old plains legends. Ten feet of thin man in a huge straw hat, arms to his knees, a death\'s-head grin and a sack of his father\'s bones on his back. You hear him before you see him: a two-note whistle and the rattle of bones. Loud whistle, he is far. Faint whistle, he is right behind you. He is the only monster that can lose a staring contest: he counts bones, and if you stand still and stay quiet he loses count. He is terrified of dogs.',
    tips: 'Stand still, hold his eyes, make no noise. About six seconds and he loses count and leaves a bone from the sack. Bring a hunting dog and he will not come near. Move or shoot and he charges.',
    gregLines: ['Greg: El Silbón. The Whistler. My grandmother told us about him on the porch to make us come in before dark. Straw hat, sack of bones, the whole picture. You really got him.', 'Greg: Quiet. If I hear a whistle, I am closing the store. ...That is a hell of a photo. Look at the sack on him.'],
    p: { stare: 999, close: 13, noise: 1.7, hear: 75, hold: 17, sp: 4.6, away: [45, 90] },
  },
  skinwalker: {
    name: 'Skinwalker', icon: '🎭', base: 2600, persona: 'Patient mimic', where: 'the Hollow Dunes, mostly at dusk and after dark',
    guide: 'It wears the skin of a mule deer, a coyote, a pronghorn, a wolf, or sometimes your own dog Hank, and stands out on the dunes behaving almost right. It faces you, does not run, creeps closer whenever you look away, and calls in animal voices at the wrong moments. Get close, stare through binoculars or fire a shot and the skin slides off: a pale, hairless thing on all fours with long arms, white eyes and a mouth too wide. Then it hunts you.',
    tips: 'An animal that will not run from you is not an animal. Keep your distance, glass it with binoculars from far away and take the photo the moment the skin comes off. Outrun it, drive away or shoot to scare it.',
    gregLines: ['Greg: Lord have mercy. Is that a deer? ...No. No, that is something wearing a deer. And look at those eyes. Hank, come look at this. Actually, no, Hank, don\'t.', 'Greg: Skinwalker. My grandmother would not even say the word. Pale as a candle, mouth like a door, and it learned that dog\'s bark off our Hank. I hate that I\'m paying you for this.'],
    p: { stare: 6, close: 18, noise: 1.5, hear: 80, hold: 14, sp: 4.2, away: [40, 90] },
  },
  cocainebear: {
    name: 'Cocaine Bear', icon: '🐻', base: 2200, persona: 'Vibrating menace', where: 'the streets of Edmonton, any time of day',
    guide: 'A full-grown grizzly that found something it should not have. It never stops shaking, like a chihuahua at the vet, its eyes are bloodshot and enormous, and its snout is crusted white. It shuffles around the streets sniffing the curb, then sprints in sudden bursts. Get close or stare too long and it charges, zig-zagging, faster than any bear has a right to be.',
    tips: 'It only lives in Edmonton. Keep your distance, take the photo while it is still sniffing around and then get out of there. Cars and a lucky shot scare it off. If it catches you it just shakes you like a chew toy and loses interest.',
    gregLines: ['Greg: Is that a bear? Why is it vibrating? Why is its nose... Oh no. Oh, that poor animal. Hank, do NOT lick that.', 'Greg: Cocaine Bear. The eyes alone are worth the money. It will not stop shaking, will it? My nephew did the same thing after a Red Bull and three coffees.'],
    p: { stare: 3.5, close: 32, noise: 1.5, hear: 90, hold: 10, sp: 7.6, away: [30, 70] },
  },
  ufo: {
    name: 'The Greys', icon: '🛸', base: 2400, persona: 'Nosy visitors', where: 'the sky, on any dark night, anywhere on the map. The crop circle in the big hay field east of town calls them down',
    guide: 'Three little grey aliens in a big flying saucer. First you see a star that moves. Then it stops over your head and a green beam comes down. Stand in the beam too long and up you go, for a quick look inside the ship, and they put you back down somewhere else entirely. They are not mean, just very, very nosy.',
    tips: 'Get inside a building or drive off fast and they get bored. Three good shots chase the saucer away and knock off some shiny scrap. If they do get you, look for the big red button.',
    gregLines: ['Greg: That is a weather balloon. ...With windows. And a little fella waving out the top. Okay, that is not a weather balloon.', 'Greg: Aliens. Aliens in Fireweed Flats. Hank has been barking at that field all week and I told him he was being silly. Sorry, Hank.'],
  },
};
export const MONSTER_IDS = Object.keys(MONSTERS);
