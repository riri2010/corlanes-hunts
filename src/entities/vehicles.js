// Vehicles: dealership stock, driving physics, trucks/ATVs/side-by-sides/bikes/snowmobiles/horses,
// fuel, condition, cargo, customizing, test drives, and highway traffic.
import * as THREE from 'three';
import { clamp, lerp, damp, wrapAngle, fmtMoney, esc, rand, pick } from '../core/utils.js';
import { Container } from '../systems/inventory.js';
import { buildQuadruped, animateRig } from './quadruped.js';
import { buildHuman, animateHuman } from './human.js';
import { lookFor } from './playerBody.js';
import { ITEMS } from '../data/items.js';
import { mergeChildren } from '../world/batch.js';
import { mergeRig } from '../core/rig.js';
import { markAnimal } from '../core/post.js';
import { BOAT_DEFS, boatModel, driveBoat, boatHud } from './boats.js';

// ------------------------------------------------------------------ catalogue
export const VEHICLES = {
  truck_old: { name: '1994 Half-Ton Work Truck', type: 'truck', trim: 'old', engine: 'truck', price: 6500, color: 0x7a2a1a, mass: 1900, power: 150, top: 38, grip: 0.9, steer: 0.55, wb: 3.3, L: 5.4, W: 2.0, cab: true, cargo: 550, fuelCap: 95, burn: 19, clear: 0.7, fourx: false, desc: 'Rusty, loud and honest. Two-wheel drive, so stay out of the mud. The heater works. Mostly.', bed: 2.2, cabLen: 1.7, wheel: 0.42, seats: 2 },
  truck_ext: { name: '2016 Half-Ton 4x4 Extended Cab', type: 'truck', trim: 'ext', engine: 'truck', price: 24900, color: 0x2c4a6a, mass: 2200, power: 260, top: 46, grip: 1.05, steer: 0.55, wb: 3.6, L: 5.8, W: 2.05, cab: true, cargo: 700, fuelCap: 98, burn: 16, clear: 0.85, fourx: true, desc: 'The northern standard. Shift-on-the-fly 4x4, tow package, room for a quad in the box.', bed: 2.0, cabLen: 2.2, wheel: 0.44, seats: 4 },
  truck_4x4: { name: '2024 Ridgeline 2500 Diesel Crew Cab', type: 'truck', trim: 'hd', engine: 'diesel', price: 61900, color: 0xe8e8e2, mass: 3100, power: 430, top: 50, grip: 1.15, steer: 0.52, wb: 3.9, L: 6.3, W: 2.1, cab: true, cargo: 1100, fuelCap: 130, burn: 14, clear: 1.0, fourx: true, desc: 'Heavy-duty diesel with locking diffs, heated everything and a box big enough for two moose.', bed: 2.0, cabLen: 2.7, wheel: 0.48, seats: 5, lift: true },
  truck_iron: { name: "1998 Ironhorn 2500 Turbo Diesel 4x4", type: 'truck', trim: 'iron', style: 'bigrig', engine: 'oldDiesel', price: 18900, color: 0x1f4a34, two: 0xb8b8b4, mass: 2900, power: 340, top: 44, grip: 1.1, steer: 0.5, wb: 3.75, L: 6.0, W: 2.02, cab: true, cargo: 1000, fuelCap: 132, burn: 15, clear: 0.95, fourx: true, desc: "Big-rig nose, a mechanical inline-six turbo diesel and a manual transfer case. 412,000 km and just getting broken in. You'll hear it coming a mile off.", bed: 2.4, cabLen: 2.05, wheel: 0.46, seats: 3 },
  truck_ram: { name: '2005 Ram 2500 5.9 Cummins Quad Cab 4x4', type: 'truck', trim: 'ram', style: 'ram3', engine: 'diesel', price: 34900, color: 0x1c1c20, two: 0x8a8a88, mass: 3150, power: 385, top: 47, grip: 1.12, steer: 0.5, wb: 3.9, L: 6.4, W: 2.04, cab: true, cargo: 1050, fuelCap: 129, burn: 15, clear: 0.98, fourx: true, desc: 'The third-gen Ram everyone still wants: a 5.9 L Cummins turbo diesel with 610 lb-ft, big crosshair grille, quad cab, and a transfer case that never gives up. 330,000 km and the clutch still bites. Shift it yourself with T.', bed: 2.05, cabLen: 2.45, wheel: 0.47, seats: 5 },
  hellcat: { name: 'Hellcat 707 Supercharged Muscle Sedan', type: 'truck', trim: 'hd', style: 'muscle', engine: 'hellcat', price: 79900, color: 0x16161a, two: 0xe8772e, mass: 2050, power: 800, top: 85, slick: 0.08, grip: 1.0, steer: 0.5, wb: 3.05, L: 5.0, W: 2.6, cab: true, cargo: 260, fuelCap: 72, burn: 24, clear: 0.28, fourx: false, desc: 'A long, fat, supercharged V8 muscle sedan on huge fat tyres, with a supercharged V8 muscle sedan with a hood scoop, racing stripes and a tail light that goes all the way across. 707 horsepower, a 300 km/h top end and the exhaust note of a thunderstorm. Great on pavement, helpless in mud and snow.', wheel: 0.46, seats: 2, label: 'Muscle car' },
  hellcat_wide: { name: 'Hellcat Redeye Widebody', type: 'truck', trim: 'hd', style: 'muscle', wide: true, engine: 'hellcat', price: 99900, color: 0x6a1a8a, two: 0x101010, mass: 2100, power: 1000, top: 100, slick: 0.07, grip: 1.08, steer: 0.5, wb: 3.05, L: 5.0, W: 2.9, cab: true, cargo: 260, fuelCap: 72, burn: 28, clear: 0.28, fourx: false, desc: 'Fender flares, fat tyres and 797 horsepower. Plum purple with black stripes. Slingshot launch and a 350 km/h top end: the fastest thing on four wheels in the whole game. Keep it on the highway.', wheel: 0.5, seats: 2, label: 'Muscle car' },
  elcamino: { name: '1970 El Camino SS 454 Supercharged Car-Truck', type: 'truck', trim: 'hd', style: 'camino', engine: 'camino', price: 38900, color: 0x1f5a8a, two: 0xf0f0f0, mass: 1750, power: 1100, top: 110, slick: 0.06, grip: 1.0, steer: 0.5, wb: 3.0, L: 5.3, W: 2.0, cab: true, cargo: 520, fuelCap: 80, burn: 20, clear: 0.3, fourx: false, desc: 'Half car, half pickup: a long muscle-car nose, white racing stripes, a polished supercharger poking through the hood with a screaming blower whine, a big-block V8 rumble and an open bed out back for the haul. Brutally fast on pavement (400 km/h flat out) and loud; leave it off the mud.', wheel: 0.38, seats: 2, label: 'Car-truck' },
  firebird: { name: '1968 Pontiac Firebird 400', type: 'truck', trim: 'hd', style: 'firebird', engine: 'pontiac', price: 31900, color: 0xa01c1c, two: 0x141414, mass: 1600, power: 520, top: 72, slick: 0.1, grip: 1.0, steer: 0.55, wb: 2.75, L: 4.8, W: 1.9, cab: true, cargo: 120, fuelCap: 68, burn: 18, clear: 0.28, fourx: false, desc: "The original pony car: a split Pontiac beak nose, twin hood bulges, a fastback roof and the lumpy, uneven burble of a 400 cubic inch V8 on dual exhaust. It idles like thunder in a barrel and pops and crackles when you lift. Pavement only.", wheel: 0.36, seats: 2, label: 'Pony car' },
  belair: { name: '1957 Bel Air Hardtop V8', type: 'truck', trim: 'hd', style: 'belair', engine: 'truck', price: 27900, color: 0x3ab0a8, two: 0xf4f1e6, mass: 1500, power: 300, top: 50, slick: 0.25, grip: 1.0, steer: 0.5, wb: 2.9, L: 5.1, W: 2.0, cab: true, cargo: 220, fuelCap: 66, burn: 17, clear: 0.28, fourx: false, desc: 'Tail fins, a chrome smile of a bumper, whitewalls and a two-tone turquoise-and-white paint job. A smooth old V8 and a bench seat for the whole family. Cruises like a couch on pavement.', wheel: 0.37, seats: 4, label: 'Classic' },
  hotrod: { name: '1932 Ford Deuce Hot Rod', type: 'truck', trim: 'hd', style: 'hotrod', engine: 'pontiac', price: 44900, color: 0xe8c020, two: 0xd8401a, mass: 1050, power: 640, top: 84, slick: 0.09, grip: 0.95, steer: 0.55, wb: 2.6, L: 4.1, W: 1.9, cab: false, cargo: 40, fuelCap: 50, burn: 22, clear: 0.28, fourx: false, desc: 'A chopped, channelled 1932 coupe with no fenders, flames down the sides and a huge blown V8 sticking out of the front. Fat tyres in the back, skinny ones in the front, and nothing between you and the noise. Pavement only.', wheel: 0.4, seats: 2, label: 'Hot rod' },
  bike_iron: { name: 'Harley-Davidson Iron 883', type: 'bike', style: 'cruiser', engine: 'harley', price: 12900, color: 0x1a1a1c, mass: 255, power: 55, top: 38, grip: 0.95, steer: 0.65, wb: 1.6, L: 2.3, W: 0.9, cab: false, cargo: 30, fuelCap: 12, burn: 6, clear: 0.4, fourx: false, desc: 'A blacked-out Sportster with a bobbed rear fender and the lazy potato-potato rumble of an air-cooled V-twin. Light, cheap for a Harley and happy on the highway.', wheel: 0.34 },
  bike_roadking: { name: 'Harley-Davidson Road King', type: 'bike', style: 'cruiser', bags: true, screen: true, engine: 'harley', price: 24900, color: 0x7a1010, mass: 365, power: 70, top: 42, grip: 0.95, steer: 0.6, wb: 1.7, L: 2.45, W: 0.95, cab: false, cargo: 70, fuelCap: 22, burn: 7, clear: 0.4, fourx: false, desc: 'Chrome everywhere, a big windshield, leather saddlebags and a sound you can hear from the next county. The classic highway cruiser.', wheel: 0.35 },
  bike_fatboy: { name: 'Harley-Davidson Fat Boy', type: 'bike', style: 'cruiser', fat: true, engine: 'harley', price: 21900, color: 0x8a8d92, mass: 335, power: 72, top: 43, grip: 1.0, steer: 0.6, wb: 1.65, L: 2.4, W: 0.95, cab: false, cargo: 30, fuelCap: 19, burn: 7, clear: 0.4, fourx: false, desc: 'Solid disc wheels, fat fenders, drag bars and a big V-twin with twin chrome pipes. Looks like it is sitting still at 100 km/h.', wheel: 0.36 },
  transam: { name: '1977 Pontiac Trans Am Special Edition', type: 'truck', trim: 'hd', style: 'firebird', ta: true, engine: 'pontiac', price: 42900, color: 0x0c0c10, two: 0xd8a830, mass: 1700, power: 620, top: 78, slick: 0.09, grip: 1.0, steer: 0.55, wb: 2.75, L: 4.9, W: 1.9, cab: true, cargo: 120, fuelCap: 68, burn: 20, clear: 0.28, fourx: false, desc: 'Black and gold, with a screaming gold firebird across the hood, a shaker scoop, a rear spoiler, T-tops and gold snowflake wheels. The big Pontiac 455 on dual exhaust burbles, pops and crackles. Pavement only.', wheel: 0.37, seats: 2, label: 'Pony car' },
  cuda: { name: '1970 Plymouth Barracuda 426 Hemi', type: 'truck', trim: 'hd', style: 'firebird', cuda: true, engine: 'hemi', price: 58900, color: 0x6a2a9a, two: 0xf0f0f0, mass: 1550, power: 700, top: 80, slick: 0.085, grip: 1.0, steer: 0.55, wb: 2.7, L: 4.7, W: 1.9, cab: true, cargo: 100, fuelCap: 64, burn: 22, clear: 0.28, fourx: false, desc: "Plum Crazy purple, a shaker scoop through a matte-black hood, a gaping grille and the hockey-stick stripe. The 426 Hemi is the loudest, meanest thing Plymouth ever built, and it sounds like a dropped anvil falling down stairs. Pavement only.", wheel: 0.36, seats: 2, label: 'Muscle car' },
  ratrod: { name: "1934 Ford Rat Rod 'Rust Bucket'", type: 'truck', trim: 'hd', style: 'hotrod', rat: true, engine: 'hemi', price: 14900, color: 0x7a4a2a, two: 0x4a2a14, mass: 980, power: 520, top: 72, slick: 0.1, grip: 0.95, steer: 0.55, wb: 2.6, L: 4.1, W: 1.9, cab: false, cargo: 40, fuelCap: 45, burn: 20, clear: 0.28, fourx: false, desc: "Rust, primer and bare welds on purpose. Tall stacks poking out of the hood, a gas can strapped to the back, no fenders and an engine that was never meant to be this loud. Looks like it will fall apart. Won't.", wheel: 0.4, seats: 2, label: 'Hot rod' },
  donk: { name: '1973 Chevy Caprice Donk on 26s', type: 'truck', trim: 'hd', style: 'donk', engine: 'donk', price: 36900, color: 0x7a1a8a, two: 0xffd24a, mass: 2100, power: 380, top: 52, slick: 0.2, grip: 0.95, steer: 0.5, wb: 3.3, L: 5.6, W: 2.1, cab: true, cargo: 260, fuelCap: 90, burn: 21, clear: 0.7, fourx: false, desc: 'A boxy seventies Caprice lifted on huge 26 inch gold rims, candy purple paint, a vinyl roof, gold trim and neon underglow. Rides tall, rides loud, with a bass line you can feel in your chest. The tyres are mostly for show.', wheel: 0.62, seats: 4, label: 'Show car' },
  charger: { name: '1969 Dodge Charger R/T 440', type: 'truck', trim: 'hd', style: 'firebird', cuda: true, charger: true, engine: 'hemi', price: 52900, color: 0xe8601a, two: 0x101010, mass: 1750, power: 640, top: 78, slick: 0.09, grip: 1.0, steer: 0.5, wb: 2.95, L: 5.2, W: 1.95, cab: true, cargo: 140, fuelCap: 70, burn: 22, clear: 0.28, fourx: false, desc: 'Long, low and mean: a full-width black grille with hidden headlights, a black bumblebee stripe and a 440 Magnum that rumbles like the bad guy in every chase scene. Jump it if you dare.', wheel: 0.37, seats: 2, label: 'Muscle car' },
  mustang: { name: '1967 Ford Mustang Shelby Fastback', type: 'truck', trim: 'hd', style: 'firebird', mustang: true, engine: 'pontiac', price: 49900, color: 0xf4f4f0, two: 0x1a3a8a, mass: 1450, power: 560, top: 74, slick: 0.1, grip: 1.02, steer: 0.55, wb: 2.7, L: 4.6, W: 1.85, cab: true, cargo: 90, fuelCap: 60, burn: 19, clear: 0.28, fourx: false, desc: 'The original pony car in racing white, twin blue Le Mans stripes over the hood and roof, a black honeycomb grille and a snarling V8 on side exhaust. Light, quick and loud.', wheel: 0.35, seats: 2, label: 'Pony car' },
  impala: { name: '1959 Chevy Impala Lowrider', type: 'truck', trim: 'hd', style: 'belair', engine: 'donk', price: 24900, color: 0x2a5ac8, two: 0xe8d4a0, mass: 1600, power: 280, top: 44, slick: 0.3, grip: 0.95, steer: 0.5, wb: 3.0, L: 5.3, W: 2.0, cab: true, cargo: 220, fuelCap: 70, burn: 17, clear: 0.1, fourx: false, desc: 'Candy blue, giant batwing fins, whitewalls on small chrome wheels and a body that hugs the road. Low and slow with a deep rumble. Do not try the mud.', wheel: 0.3, seats: 4, label: 'Lowrider' },
  beetle: { name: '1967 Volkswagen Beetle', type: 'truck', trim: 'hd', style: 'beetle', engine: 'vw', price: 6900, color: 0xe8c82a, two: 0xf0f0ea, mass: 800, power: 60, top: 30, slick: 0.5, grip: 1.05, steer: 0.55, wb: 2.4, L: 4.1, W: 1.55, cab: true, cargo: 80, fuelCap: 40, burn: 8, clear: 0.2, fourx: false, desc: 'Round, sunny, slow and impossible to kill. Air-cooled flat-four out back that buzzes like an angry sewing machine, whitewall-free but full of charm. Great on gas, awful on hills.', wheel: 0.3, seats: 4, label: 'Classic' },
  modelt: { name: '1923 Ford Model T Tourer', type: 'truck', trim: 'hd', style: 'modelt', engine: 'atv', price: 5900, color: 0x181818, two: 0xb5894a, mass: 700, power: 24, top: 17, slick: 0.7, grip: 1.0, steer: 0.55, wb: 2.5, L: 3.4, W: 1.6, cab: false, cargo: 120, fuelCap: 38, burn: 12, clear: 0.55, fourx: false, desc: 'A hundred years old, hand-cranked in spirit and brass where it counts. Tall black body, canvas top, spindly spoked wheels and a top speed that will not scare the cows. Takes mud better than you would think.', wheel: 0.42, seats: 2, label: 'Antique' },
  hoonicorn: { name: "1965 Mustang 'Hoonicorn' V2, 1400 hp Twin-Turbo AWD", type: 'truck', trim: 'hd', style: 'firebird', mustang: true, hoon: true, drift: true, engine: 'hellcat', price: 149900, color: 0x0c0c0e, two: 0x7cd62a, mass: 1500, power: 1400, top: 96, slick: 0.06, grip: 1.3, steer: 0.6, wb: 2.7, L: 4.6, W: 1.9, cab: true, cargo: 80, fuelCap: 60, burn: 40, clear: 0.28, fourx: true, desc: 'The most famous hooning machine ever built: a 65 Mustang fastback in matte black with green slashes, white deep-dish wheels, taped-X headlights, twin turbo E85 V8 with 1400 horsepower, all-wheel drive, a giant wing and a pair of turbos poking out of the hood that spit flames. Drift mode (X to switch on and off) lets it slide sideways with tyre smoke and screech: hold the throttle in a turn or tap Space (handbrake) to break the rear loose. Handle with care. Or do not.', wheel: 0.37, seats: 2, label: 'Hoon car' },
  truck_blown: { name: "'Thunderbolt' 3500 Turbo & Supercharged Monster Truck", type: 'truck', trim: 'hd', engine: 'hellcat', blown: true, price: 94900, color: 0x16161a, two: 0xc8201a, mass: 3200, power: 1100, top: 66, grip: 1.2, steer: 0.5, wb: 3.9, L: 6.3, W: 2.1, cab: true, cargo: 900, fuelCap: 160, burn: 38, clear: 1.0, fourx: true, desc: 'A lifted 3500 crew cab with BOTH a supercharger and twin turbos bolted to the V8: polished blower sticking out of the hood, tall exhaust stacks behind the cab, a push bar and a roof light bar. 1100 horsepower. The whine can be heard in the next county.', bed: 2.0, cabLen: 2.7, wheel: 0.5, seats: 5, lift: true },
  transformer: { name: "'Optimal Prime' Cab-Over Transformer Semi", type: 'truck', trim: 'hd', style: 'transformer', engine: 'diesel', price: 120000, color: 0xb81c1c, two: 0x1a3a9a, mass: 7000, power: 700, top: 45, grip: 1.1, steer: 0.45, wb: 3.8, L: 6.4, W: 2.5, cab: true, cargo: 1500, fuelCap: 300, burn: 30, clear: 0.9, fourx: false, desc: "A red-and-blue cab-over semi with painted flames and tall chrome stacks. Press T inside to transform into a 7 m tall robot. We did NOT test what happens to the driver. (We did. It is bad.)", wheel: 0.55, seats: 2, label: 'Autobot' },
  atv_util: { name: 'Grizzlor 570 Utility ATV', type: 'atv', style: 'util', engine: 'atv', price: 9800, color: 0x3f5a2f, mass: 380, power: 42, top: 22, grip: 1.15, steer: 0.75, wb: 1.3, L: 2.1, W: 1.2, cab: false, cargo: 140, fuelCap: 18, burn: 9, clear: 0.6, fourx: true, desc: 'Racks front and back, winch-ready, 4x4. Gets you down cutlines and pulls a moose out of the bush.', wheel: 0.32 },
  atv_sport: { name: 'Raptor-X 450 Sport ATV', type: 'atv', style: 'sport', engine: 'atv', price: 11500, color: 0xc8302a, mass: 300, power: 52, top: 27, grip: 1.0, steer: 0.78, wb: 1.25, L: 1.9, W: 1.18, cab: false, cargo: 30, fuelCap: 12, burn: 10, clear: 0.45, fourx: false, desc: 'Lightweight, fast and twitchy. Not much of a pack mule, but it\'s a blast on the oil lease roads.', wheel: 0.3 },
  atv_race: { cobus: true, name: 'Banshee 350 Two-Stroke Race Quad', type: 'atv', style: 'sport', engine: 'atv', num: '5', two: 0xf0f0f0, price: 13900, color: 0x2a6ad8, mass: 285, power: 62, top: 31, grip: 1.0, steer: 0.8, wb: 1.25, L: 1.9, W: 1.18, cab: false, cargo: 25, fuelCap: 12, burn: 11, clear: 0.45, fourx: false, desc: 'Screaming two-stroke race quad. Lightweight, razor sharp and not for the faint of heart.', wheel: 0.3 },
  atv_youth: { cobus: true, name: 'Pee-Wee 90 Youth Quad', type: 'atv', style: 'sport', engine: 'atv', num: '1', two: 0xf0f0f0, price: 2800, color: 0xe8d020, mass: 120, power: 12, top: 15, grip: 1.0, steer: 0.9, wb: 1.0, L: 1.55, W: 0.95, cab: false, cargo: 5, fuelCap: 4, burn: 3, clear: 0.35, fourx: false, desc: 'A little quad for little legs. Governed top speed. Still plenty fun.', wheel: 0.24 },
  atv_camo: { name: 'Timberwolf 650 Camo Hunter ATV', type: 'atv', style: 'util', engine: 'atv', camo: true, two: 0x1a1a1a, price: 11200, color: 0x5a6a3a, mass: 395, power: 46, top: 24, grip: 1.15, steer: 0.75, wb: 1.3, L: 2.1, W: 1.2, cab: false, cargo: 160, fuelCap: 19, burn: 9, clear: 0.6, fourx: true, desc: 'Full camo, quiet-ish engine, 4x4 and racks everywhere. Made for packing out an elk.', wheel: 0.32 },
  atv_bigbore: { name: 'Bruiser 1000 Big-Bore 4x4', type: 'atv', style: 'util', engine: 'atv', two: 0x1a1a1a, price: 15900, color: 0xd8601a, mass: 440, power: 70, top: 31, grip: 1.15, steer: 0.75, wb: 1.32, L: 2.15, W: 1.25, cab: false, cargo: 150, fuelCap: 22, burn: 12, clear: 0.65, fourx: true, desc: 'The biggest, nastiest 4x4 quad on the lot. Winch, light bar, thirty-inch tyres.', wheel: 0.35 },
  sxs: { name: 'Ranger Crew 1000 Side-by-Side', type: 'sxs', engine: 'sxs', price: 26900, color: 0x5a5a3a, mass: 800, power: 82, top: 28, grip: 1.15, steer: 0.62, wb: 2.4, L: 3.4, W: 1.6, cab: false, cargo: 450, fuelCap: 42, burn: 12, clear: 0.7, fourx: true, desc: 'Roll cage, dump bed, room for gear and a quartered moose. The best hunting rig money can buy.', wheel: 0.36 },
  rail: { name: 'Dune Slayer 1400 Turbo Sand Rail', type: 'sxs', style: 'rail', engine: 'rail', price: 49900, color: 0xe8772e, mass: 560, power: 320, top: 56, grip: 1.2, steer: 0.75, wb: 2.5, L: 3.2, W: 1.9, cab: false, cargo: 120, fuelCap: 50, burn: 16, clear: 0.55, fourx: false, sand: true, desc: 'Open tube-frame dune buggy with real paddle tyres, long-travel coilovers, a roof light bar, a rear wing and a turbocharged screamer out back. Flies over sand like nothing else. Hopeless in the mud.', wheel: 0.46 },
  rail_classic: { name: 'Dune Cruiser 2000 Classic Sand Rail', type: 'sxs', style: 'rail', engine: 'rail', two: 0xf0f0f0, cage: 0xc8ccd0, price: 32900, color: 0x2a8ad8, mass: 560, power: 220, top: 44, grip: 1.2, steer: 0.75, wb: 2.5, L: 3.2, W: 1.9, cab: false, cargo: 110, fuelCap: 48, burn: 15, clear: 0.55, fourx: false, sand: true, desc: 'Chrome cage, blue paint and a smooth V6 burble. The cruiser for sunset runs along the dunes.', wheel: 0.46 },
  rail_viper: { name: 'Desert Viper 1800 Race Rail', type: 'sxs', style: 'rail', engine: 'rail', two: 0x1a1a1a, cage: 0x1a1a1c, price: 69900, color: 0xd8202a, mass: 560, power: 430, top: 66, grip: 1.2, steer: 0.75, wb: 2.5, L: 3.2, W: 1.9, cab: false, cargo: 110, fuelCap: 48, burn: 15, clear: 0.55, fourx: false, sand: true, desc: 'Full race trim with big power. Red, mean and happiest at the top of a dune.', wheel: 0.46 },
  rail_sandstorm: { name: 'Sandstorm 2200 Long-Travel Rail', type: 'sxs', style: 'rail', engine: 'rail', two: 0x1a1a1a, cage: 0x1a1a1c, price: 54900, color: 0xf0d020, mass: 560, power: 350, top: 60, grip: 1.2, steer: 0.75, wb: 2.5, L: 3.2, W: 1.9, cab: false, cargo: 110, fuelCap: 48, burn: 15, clear: 0.55, fourx: false, sand: true, desc: 'Yellow, loud and built to soak up the biggest dune jumps.', wheel: 0.46 },
  rail_ghost: { name: 'Ghost 2500 Stealth Rail', type: 'sxs', style: 'rail', engine: 'rail', two: 0x3ad870, cage: 0x2a2a2e, price: 74900, color: 0x15161a, mass: 560, power: 480, top: 70, grip: 1.2, steer: 0.75, wb: 2.5, L: 3.2, W: 1.9, cab: false, cargo: 110, fuelCap: 48, burn: 15, clear: 0.55, fourx: false, sand: true, desc: 'Matte black with green accents. You hear it a second after it passes.', wheel: 0.46 },
  rail_flamingo: { name: 'Flamingo 1200 Party Rail', type: 'sxs', style: 'rail', engine: 'rail', two: 0xffffff, cage: 0xf4f4f4, price: 29900, color: 0xff6aa8, mass: 560, power: 200, top: 42, grip: 1.2, steer: 0.75, wb: 2.5, L: 3.2, W: 1.9, cab: false, cargo: 110, fuelCap: 48, burn: 15, clear: 0.55, fourx: false, sand: true, desc: 'Hot pink and proud of it. It goes exactly as fast as the paint suggests. Okay, a bit faster.', wheel: 0.46 },
  sxs_sport: { name: 'Rhino-R 1000 Turbo Sport Side-by-Side', type: 'sxs', engine: 'sxs', price: 31900, color: 0x2a8ad8, mass: 720, power: 105, top: 34, grip: 1.12, steer: 0.66, wb: 2.4, L: 3.3, W: 1.7, cab: false, cargo: 200, fuelCap: 40, burn: 14, clear: 0.65, fourx: true, sand: true, desc: 'Long-travel suspension and a turbo. Faster than the Ranger, thirstier too. Cargo bed is a suggestion.', wheel: 0.38 },
  atv_sandhog: { name: 'Sand Hog 700 Paddle-Tire ATV', type: 'atv', style: 'util', engine: 'atv', price: 12900, color: 0xd8b24a, mass: 400, power: 54, top: 26, grip: 1.1, steer: 0.75, wb: 1.3, L: 2.1, W: 1.3, cab: false, cargo: 120, fuelCap: 20, burn: 10, clear: 0.6, fourx: true, sand: true, desc: 'Fat paddle tyres built for dunes. Digs in and climbs the soft stuff where other quads bog down.', wheel: 0.34 },
  truck_crawler: { name: 'Boulder Biter Rock Crawler 4x4', type: 'truck', trim: 'iron', style: 'bigrig', engine: 'oldDiesel', price: 44900, color: 0xd8741c, two: 0x1a1a1a, mass: 2700, power: 360, top: 40, grip: 1.25, steer: 0.5, wb: 3.3, L: 5.2, W: 2.1, cab: true, cargo: 500, fuelCap: 100, burn: 20, clear: 1.2, fourx: true, lift: true, desc: 'A lifted, locked-up monster on 40-inch tyres. Climbs anything, fords deep water. Slow on the highway, and it drinks.', bed: 1.8, cabLen: 1.8, wheel: 0.62, seats: 2 },
  bike_dirt: { name: 'KX 250 Dirt Bike', type: 'bike', style: 'dirt', engine: 'bike', price: 8900, color: 0x3aa84a, mass: 110, power: 40, top: 30, grip: 0.95, steer: 0.8, wb: 1.45, L: 2.1, W: 0.8, cab: false, cargo: 10, fuelCap: 8, burn: 6, clear: 0.55, fourx: false, desc: 'Light, loud and fast. Mud, roots and cutlines. Not much room for meat.', wheel: 0.36 },
  bike_dual: { name: 'DR 650 Dual-Sport', type: 'bike', style: 'dual', engine: 'bike', price: 10900, color: 0xe8e8e8, mass: 170, power: 44, top: 38, grip: 0.95, steer: 0.75, wb: 1.5, L: 2.2, W: 0.85, cab: false, cargo: 35, fuelCap: 13, burn: 5, clear: 0.5, fourx: false, desc: 'Highway-legal, gravel-ready. Panniers for a day\'s gear.', wheel: 0.36 },
  // ---- Cobus's Dirt Ridge Moto (sold only there)
  bike_mini: { cobus: true, name: 'Stinger 125 Mini MX', type: 'bike', style: 'dirt', engine: 'bike', price: 5200, color: 0xe8772e, mass: 82, power: 22, top: 24, grip: 0.95, steer: 0.9, wb: 1.3, L: 1.9, W: 0.75, cab: false, cargo: 6, fuelCap: 5, burn: 4, clear: 0.45, fourx: false, desc: 'Lightweight and easy to throw around. A great first bike. Cutline-ready and cheap to run.', wheel: 0.32 },
  bike_trail: { cobus: true, name: 'Ridgerunner 230 Trail Bike', type: 'bike', style: 'dirt', engine: 'bike', price: 6900, color: 0x3a8a3a, mass: 100, power: 27, top: 27, grip: 1.05, steer: 0.85, wb: 1.4, L: 2.0, W: 0.78, cab: false, cargo: 14, fuelCap: 9, burn: 4, clear: 0.55, fourx: false, desc: 'Torquey four-stroke that will climb anything slowly. Electric start and a big tank for long days.', wheel: 0.34 },
  bike_mx250: { cobus: true, name: 'Thunder 250F Motocross', type: 'bike', style: 'dirt', engine: 'bike', price: 10900, color: 0xe8d020, mass: 104, power: 44, top: 33, grip: 0.95, steer: 0.82, wb: 1.46, L: 2.1, W: 0.8, cab: false, cargo: 8, fuelCap: 7, burn: 6, clear: 0.55, fourx: false, desc: 'A proper race four-stroke. Buzzy, light and dangerously quick on the gravel.', wheel: 0.36 },
  bike_enduro: { cobus: true, name: 'Trailmaster 300 Two-Stroke Enduro', type: 'bike', style: 'dirt', engine: 'bike', price: 11900, color: 0x2a8ad8, mass: 103, power: 40, top: 31, grip: 1.1, steer: 0.86, wb: 1.46, L: 2.1, W: 0.8, cab: false, cargo: 10, fuelCap: 9, burn: 6, clear: 0.6, fourx: false, desc: 'Wet-weather wizard. Gets up rocks and roots that stop other bikes cold. Smells wonderful.', wheel: 0.36 },
  bike_mx450: { cobus: true, name: 'Vengeance 450 Factory Race', type: 'bike', style: 'dirt', engine: 'bike', price: 13900, color: 0xe0301a, mass: 106, power: 58, top: 37, grip: 0.92, steer: 0.8, wb: 1.48, L: 2.12, W: 0.8, cab: false, cargo: 6, fuelCap: 6, burn: 8, clear: 0.55, fourx: false, desc: 'Race-ready 450. Ridiculous power, factory suspension. Not for the faint of heart.', wheel: 0.36 },
  bike_adv: { cobus: true, name: 'Wanderer 700 Adventure', type: 'bike', style: 'dual', engine: 'bike', price: 17900, color: 0xb8b8b0, mass: 205, power: 68, top: 47, grip: 0.95, steer: 0.7, wb: 1.58, L: 2.3, W: 0.9, cab: false, cargo: 55, fuelCap: 20, burn: 5, clear: 0.5, fourx: false, desc: 'Big-tank adventure tourer. Highway-quick and gravel-capable with panniers. The long-haul one.', wheel: 0.38 },
  bike_supermoto: { cobus: true, name: 'Apex 450 Supermoto', type: 'bike', style: 'dirt', engine: 'bike', wst: 'alloy', num: '21', two: 0xc81e1e, price: 12400, color: 0xeeeeee, mass: 112, power: 50, top: 40, grip: 1.15, steer: 0.82, wb: 1.45, L: 2.1, W: 0.8, cab: false, cargo: 8, fuelCap: 7, burn: 7, clear: 0.5, fourx: false, desc: 'Motocross frame, road wheels and slicks. Tarmac is its home turf, gravel is its playground.', wheel: 0.33 },
  bike_trials: { cobus: true, name: 'Feather 125 Trials Bike', type: 'bike', style: 'dirt', engine: 'bike', num: '1', two: 0xf0f0f0, price: 7400, color: 0xc01818, mass: 70, power: 16, top: 19, grip: 1.1, steer: 0.95, wb: 1.3, L: 1.9, W: 0.75, cab: false, cargo: 4, fuelCap: 3, burn: 3, clear: 0.6, fourx: false, desc: 'Featherweight, no seat to speak of. Climbs rocks and logs like a mountain goat.', wheel: 0.34 },
  bike_pit: { cobus: true, name: 'Pit Rocket 110 Pit Bike', type: 'bike', style: 'dirt', engine: 'bike', num: '9', two: 0x1a1a1a, price: 2900, color: 0x20c8d8, mass: 58, power: 12, top: 21, grip: 0.95, steer: 0.95, wb: 1.1, L: 1.7, W: 0.7, cab: false, cargo: 3, fuelCap: 3, burn: 3, clear: 0.4, fourx: false, desc: 'Tiny, loud and hilarious. A grown adult on this is a sight to behold.', wheel: 0.26 },
  bike_factory: { cobus: true, name: 'Phantom 450 Factory Edition', type: 'bike', style: 'dirt', engine: 'bike', num: '7', two: 0xd8a830, price: 15900, color: 0x141416, mass: 105, power: 62, top: 39, grip: 0.92, steer: 0.8, wb: 1.48, L: 2.12, W: 0.8, cab: false, cargo: 6, fuelCap: 6, burn: 8, clear: 0.55, fourx: false, desc: 'Blacked-out factory machine with gold forks and a very serious attitude.', wheel: 0.36 },
  bike_freeride: { cobus: true, name: 'Skyline 300 Freeride Big Air', type: 'bike', style: 'dirt', engine: 'bike', num: '3', two: 0xf26a1a, price: 11400, color: 0x6a2ad8, mass: 107, power: 48, top: 34, grip: 0.95, steer: 0.84, wb: 1.5, L: 2.14, W: 0.8, cab: false, cargo: 7, fuelCap: 7, burn: 7, clear: 0.6, fourx: false, desc: 'Long-travel suspension built for the big jumps. Land it or bail.', wheel: 0.37 },
  sled: { name: 'Summit 850 Mountain Snowmobile', type: 'sled', style: 'mountain', two: 0xe8e8e8, logo: 'SUMMIT', engine: 'sled', price: 16900, color: 0x1f3a8a, mass: 230, power: 120, top: 32, grip: 1.0, steer: 0.6, wb: 1.8, L: 3.4, W: 1.1, cab: false, cargo: 60, fuelCap: 40, burn: 15, clear: 0.6, fourx: false, snow: true, desc: 'Deep-powder mountain sled. Needs snow. It\'s September, so park it in the garage until November.', wheel: 0.2 },
  sled_demon: { name: 'THE SPEED DEMON Supercharged Rocket Sled', type: 'sled', style: 'demon', engine: 'sled', snow: true, logo: 'SPEED DEMON', num: '666', two: 0xff6a10, price: 59900, color: 0xb01018, mass: 215, power: 640, top: 82, grip: 1.0, steer: 0.6, wb: 1.8, L: 3.3, W: 1.1, cab: false, cargo: 5, fuelCap: 30, burn: 34, clear: 0.55, fourx: false, desc: 'A supercharged 1500 cc monster with the blower sticking right out of the hood. Absurdly fast. Brakes are a rumour. Needs snow, and a death wish.', wheel: 0.2 },
  sled_cross: { name: 'Rift 800 Crossover Sled', type: 'sled', style: 'cross', engine: 'sled', snow: true, logo: 'RIFT', two: 0xf2f2f2, price: 14900, color: 0xe8772e, mass: 225, power: 110, top: 38, grip: 1.0, steer: 0.62, wb: 1.8, L: 3.4, W: 1.1, cab: false, cargo: 50, fuelCap: 38, burn: 14, clear: 0.55, fourx: false, desc: 'Half trail, half mountain. Goes everywhere there is snow, and some places where there is not much.', wheel: 0.2 },
  sled_tour: { name: 'Glacier 900 Luxury Touring Sled', type: 'sled', style: 'tour', engine: 'sled', snow: true, logo: 'GLACIER', two: 0x2a3a5a, price: 21900, color: 0xb8bcc4, mass: 290, power: 95, top: 34, grip: 1.0, steer: 0.62, wb: 1.8, L: 3.7, W: 1.2, cab: false, cargo: 90, fuelCap: 45, burn: 13, clear: 0.55, fourx: false, desc: 'Heated seats, a huge windshield and side bags. Two-up touring in comfort.', wheel: 0.2 },
  sled_vintage: { name: '1975 Blizzard 440 Vintage Sled', type: 'sled', style: 'vintage', engine: 'sled', snow: true, logo: 'BLIZZARD', two: 0xc8302a, price: 6900, color: 0xe8d8a8, mass: 190, power: 38, top: 22, grip: 1.0, steer: 0.62, wb: 1.8, L: 3.0, W: 1.0, cab: false, cargo: 25, fuelCap: 22, burn: 11, clear: 0.55, fourx: false, desc: 'A cream-and-red classic with a round headlight and chrome. Loud, slow and loved.', wheel: 0.2 },
  sled_mini: { name: 'Snow Pup 120 Youth Sled', type: 'sled', style: 'mini', engine: 'sled', snow: true, logo: 'PUP', two: 0x1a1a1a, price: 3200, color: 0xe8c820, mass: 110, power: 14, top: 16, grip: 1.0, steer: 0.62, wb: 1.8, L: 2.4, W: 0.85, cab: false, cargo: 10, fuelCap: 10, burn: 6, clear: 0.55, fourx: false, desc: 'Governed little sled for little riders. Zero chance of frostbite from boredom.', wheel: 0.2 },
  sled_race: { name: 'Hillclimb 1000 Race Sled', type: 'sled', style: 'race', engine: 'sled', snow: true, logo: 'HC1000', two: 0xf0f0f0, num: '12', price: 24900, color: 0x1fa8d8, mass: 200, power: 190, top: 48, grip: 1.0, steer: 0.62, wb: 1.8, L: 3.3, W: 1.0, cab: false, cargo: 5, fuelCap: 20, burn: 22, clear: 0.55, fourx: false, desc: 'Stripped-out hillclimb monster. Almost no brakes and absolutely no manners.', wheel: 0.2 },
  sled_trail: { name: 'Ridge Runner 600 Trail Sled', type: 'sled', style: 'trail', logo: 'RIDGE', engine: 'sled', snow: true, two: 0x1a1a1a, price: 11900, color: 0xc8302a, mass: 215, power: 90, top: 36, grip: 1.0, steer: 0.65, wb: 1.8, L: 3.2, W: 1.1, cab: false, cargo: 45, fuelCap: 28, burn: 12, clear: 0.5, fourx: false, desc: 'Comfy trail sled with a big windshield and a smooth ride. Needs snow, like all of them.', wheel: 0.2 },
  sled_sport: { name: 'Viper 850 Turbo Sport Sled', type: 'sled', style: 'sport', logo: 'VIPER', num: '85', engine: 'sled', snow: true, two: 0xd8f020, price: 19900, color: 0x141416, mass: 225, power: 150, top: 43, grip: 1.0, steer: 0.7, wb: 1.75, L: 3.2, W: 1.1, cab: false, cargo: 35, fuelCap: 22, burn: 17, clear: 0.5, fourx: false, desc: 'Turbocharged, lowered and wicked fast. Neon graphics so they can see you coming. Barely.', wheel: 0.2 },
  sled_util: { name: 'Workhorse 600 Utility Sled', type: 'sled', style: 'util', logo: 'WORKHORSE', engine: 'sled', snow: true, two: 0x1a1a1a, price: 10900, color: 0x3f5a2f, mass: 265, power: 72, top: 27, grip: 1.05, steer: 0.55, wb: 2.0, L: 3.8, W: 1.2, cab: false, cargo: 170, fuelCap: 45, burn: 12, clear: 0.6, fourx: false, desc: 'Long track, rear rack and two-up seat. Hauls meat, firewood and the whole crew.', wheel: 0.2 },
  horse_bay: { name: 'Quarter Horse, "Duke" (Bay)', type: 'horse', engine: null, price: 4500, color: 0x6a3a1e, mass: 500, power: 0, top: 15, grip: 1.2, steer: 1.0, wb: 1.4, L: 2.4, W: 0.7, cab: false, cargo: 90, fuelCap: 0, burn: 0, clear: 1.1, desc: 'Calm, sure-footed ranch horse. Goes where no machine can and packs out an elk quarter. Needs a saddle, feed and grooming.' },
  horse_paint: { name: 'Paint Horse, "Juniper"', type: 'horse', engine: null, price: 5200, color: 0xd8c8b0, coat: 'paint', mass: 470, power: 0, top: 16, grip: 1.2, steer: 1.0, wb: 1.4, L: 2.35, W: 0.7, cab: false, cargo: 80, fuelCap: 0, burn: 0, clear: 1.1, desc: 'Quick and smart, a little opinionated. Loves apples and hates muskeg.' },
  horse_grey: { name: 'Appaloosa, "Smoke"', type: 'horse', engine: null, price: 4800, color: 0x9a9890, coat: 'grey', mass: 480, power: 0, top: 15, grip: 1.25, steer: 1.0, wb: 1.4, L: 2.35, W: 0.7, cab: false, cargo: 85, fuelCap: 0, burn: 0, clear: 1.1, desc: 'Steady old mountain horse. Has packed more elk out of the Rockies than most outfitters.' },
};
Object.assign(VEHICLES, BOAT_DEFS);
const ACCESSORIES = {
  winch: { name: 'Winch', price: 650, types: ['truck', 'atv', 'sxs'], desc: 'Better traction in mud and on steep climbs.' },
  lift: { name: 'Lift kit & all-terrain tires', price: 2400, types: ['truck', 'sxs'], desc: 'More clearance: ford deeper water and handle rough ground.' },
  lightbar: { name: 'LED light bar', price: 480, types: ['truck', 'atv', 'sxs'], desc: 'Turns night into day on the backroads.' },
  rack: { name: 'Cargo rack / box extender', price: 350, types: ['truck', 'atv', 'sxs', 'bike'], desc: '+30% cargo capacity.' },
  cooler: { name: 'Mounted cooler box', price: 420, types: ['truck', 'atv', 'sxs', 'sled'], desc: 'Meat in the vehicle cargo spoils 10x slower.' },
  gunrack: { name: 'Rifle scabbard / gun rack', price: 160, types: ['truck', 'atv', 'sxs', 'bike', 'sled', 'horse'], desc: 'Look the part.' },
};
export const PAINTS = [0x7a2a1a, 0xe8e8e2, 0x1a1a1a, 0x2c4a6a, 0x3f5a2f, 0xc8302a, 0x8a8a84, 0x5a4a32, 0xd8a02a, 0xe8772e, 0x2a6a6a, 0x4a2a5a];

const matCache = new Map();
const mat = (c, r = 0.6, m = 0) => { const k = c + '_' + r + '_' + m; if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })); return matCache.get(k); };
const glassM = new THREE.MeshStandardMaterial({ color: 0x222a30, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
function box(parent, w, h, d, m, x, y, z, cast = true) { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = cast; me.receiveShadow = true; parent.add(me); return me; }
function cyl(parent, r1, r2, h, m, x, y, z, seg = 12) { const me = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); me.position.set(x, y, z); me.castShadow = true; parent.add(me); return me; }

// a round tube / a square bar running between two points (frames, forks, pipes, A-arms, racks)
function tube(parent, r, m, x0, y0, z0, x1, y1, z1, seg = 8, cast = true) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dx, dy, dz) || 0.001;
  const geo = new THREE.CylinderGeometry(r, r, len, seg); geo.rotateX(Math.PI / 2);
  const me = new THREE.Mesh(geo, m); me.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  me.rotation.order = 'YXZ'; me.rotation.y = Math.atan2(dx, dz); me.rotation.x = -Math.atan2(dy, Math.hypot(dx, dz));
  me.castShadow = cast; parent.add(me); return me;
}
function bar(parent, w, h, m, x0, y0, z0, x1, y1, z1, cast = true) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dx, dy, dz) || 0.001;
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), m); me.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  me.rotation.order = 'YXZ'; me.rotation.y = Math.atan2(dx, dz); me.rotation.x = -Math.atan2(dy, Math.hypot(dx, dz));
  me.castShadow = cast; parent.add(me); return me;
}

// all-terrain tread: staggered rubber blocks drawn on a canvas, used as colour + bump on the tyre face
let treadM = null;
function treadMat() {
  if (treadM) return treadM;
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#0c0c0c'; x.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 32; i++) { const u = i * 16; x.fillStyle = '#2c2c2c'; x.fillRect(u + 1, 3, 11, 27); x.fillRect(u + 7, 34, 11, 27); x.fillStyle = '#3a3a3a'; x.fillRect(u + 2, 4, 9, 3); x.fillRect(u + 8, 35, 9, 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (treadM = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 3, roughness: 0.95 }));
}
// rim styles: 'alloy' (silver six-spoke), 'black' (satin-black off-road with machined lip), 'steel' (silver steelie with holes and a chrome cap)
function wheel(parent, r, w, x, y, z, style = 'alloy') {
  const steerG = new THREE.Group(); steerG.position.set(x, y, z); parent.add(steerG);
  const spin = new THREE.Group(); steerG.add(spin);
  const add = (geo, m, px, py, pz, rx = 0, rz = 0, cast = false) => { const me = new THREE.Mesh(geo, m); me.position.set(px, py, pz); me.rotation.set(rx, 0, rz); me.castShadow = cast; spin.add(me); return me; };
  add(new THREE.CylinderGeometry(r, r, w, 28, 1, true), treadMat(), 0, 0, 0, 0, Math.PI / 2, true); // tread face
  if (style === 'spoke') { // motorcycle wheel: aluminium rim ring, 18 thin laced spokes, hub, brake disc, see-through between the spokes
    const rimR = r * 0.72, rimM = mat(0xc4c8cc, 0.3, 0.9), side = mat(0x151515, 0.92), spokeM = mat(0xb4b8bc, 0.35, 0.9);
    for (const f of [-1, 1]) { const rg = new THREE.RingGeometry(rimR, r * 0.985, 28); rg.rotateY(f * Math.PI / 2); add(rg, side, f * w * 0.5, 0, 0); add(new THREE.TorusGeometry(rimR, 0.012, 6, 28), rimM, f * w * 0.34, 0, 0).rotation.y = Math.PI / 2; }
    add(new THREE.CylinderGeometry(0.045, 0.045, w + 0.07, 12), rimM, 0, 0, 0, 0, Math.PI / 2);
    const len = rimR - 0.05;
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, sd = i % 2 ? 1 : -1; add(new THREE.BoxGeometry(0.006, len, 0.006), spokeM, sd * 0.025, Math.cos(a) * (rimR + 0.05) / 2, Math.sin(a) * (rimR + 0.05) / 2, a); }
    add(new THREE.CylinderGeometry(r * 0.38, r * 0.38, 0.006, 20), mat(0x9a9ea2, 0.3, 0.9), w * 0.5 + 0.02, 0, 0, 0, Math.PI / 2);
    return { steerG, spin, r, front: z > 0 };
  }
  add(new THREE.CylinderGeometry(r * 0.97, r * 0.97, w * 0.94, 28), mat(0x181818, 0.9), 0, 0, 0, 0, Math.PI / 2); // sidewalls
  const rr = r * 0.62, rimM = style === 'black' ? mat(0x1c1c1e, 0.45, 0.4) : style === 'steel' ? mat(0xb8bcbe, 0.4, 0.6) : style === 'gold' ? mat(0xd4a838, 0.3, 0.9) : style === 'white' ? mat(0xf2f2f0, 0.55, 0.15) : mat(0xc8cacc, 0.25, 0.85);
  add(new THREE.CylinderGeometry(rr, rr, w * 0.98, 20), mat(0x101010, 0.7), 0, 0, 0, 0, Math.PI / 2); // dark barrel behind the spokes
  for (const f of [-1, 1]) {
    const fx = f * w * 0.5;
    if (style === 'black') add(new THREE.TorusGeometry(rr * 0.96, 0.018, 5, 24), mat(0xb8b8b8, 0.3, 0.9), fx, 0, 0, 0, 0).rotation.y = Math.PI / 2; // machined lip
    if (style === 'steel') { add(new THREE.CylinderGeometry(rr, rr, 0.02, 20), rimM, fx, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(new THREE.BoxGeometry(0.025, rr * 0.22, rr * 0.22), mat(0x0a0a0a, 0.8), fx + f * 0.004, Math.cos(a) * rr * 0.62, Math.sin(a) * rr * 0.62); } }
    else for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(new THREE.BoxGeometry(0.03, rr * 0.82, rr * (style === 'black' ? 0.34 : 0.26)), rimM, fx, Math.cos(a) * rr * 0.5, Math.sin(a) * rr * 0.5, a); }
    add(new THREE.CylinderGeometry(rr * 0.3, rr * 0.34, 0.05, 14), style === 'steel' ? mat(0xd8d8d8, 0.2, 0.95) : rimM, fx, 0, 0, 0, Math.PI / 2); // hub cap
  }
  return { steerG, spin, r, front: z > 0 };
}

// race number plate texture (white plate, bold black digits with a coloured edge)
const _np = {};
function numberPlate(n, edge = 0xf26a1a) {
  const key = n + edge; if (_np[key]) return _np[key];
  const c = document.createElement('canvas'); c.width = 128; c.height = 100; const x = c.getContext('2d');
  x.fillStyle = '#f4f4ee'; x.fillRect(0, 0, 128, 100); x.strokeStyle = '#' + edge.toString(16).padStart(6, '0'); x.lineWidth = 8; x.strokeRect(4, 4, 120, 92);
  x.fillStyle = '#111'; x.font = '800 78px Impact, sans-serif'; x.textAlign = 'center'; x.fillText(String(n), 64, 80);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (_np[key] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
}
function camoTexture() {
  if (camoTexture.t) return camoTexture.t;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#5a6238'; x.fillRect(0, 0, 128, 128);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const col of ['#2e3820', '#7a7a4a', '#3a2a18']) for (let i = 0; i < 14; i++) { x.fillStyle = col; x.beginPath(); x.ellipse(rnd() * 128, rnd() * 128, 8 + rnd() * 16, 5 + rnd() * 9, rnd() * 3, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return (camoTexture.t = t);
}

// ATV: tube frame, double A-arm suspension with sprung shocks and CV axles, plastic fenders, nose with twin lamps,
// racks + brush guard + winch (utility) or a sporty tail + flag whip (sport), floorboards, exhaust and steering bars.
function atvModel(g, def, o) {
  const { P, lights, steer } = o; const r = def.wheel, W = def.W, L = def.L, wz = def.wb / 2, sport = def.style === 'sport';
  const base = r + 0.15, hx = W / 2 - 0.12, tw = 0.3;
  P.metalness = 0.1; P.roughness = 0.42; if (def.camo) { P.map = camoTexture(); P.color.set(0xffffff); P.needsUpdate = true; }
  const steel = mat(0x232326, 0.5, 0.6), black = mat(0x141414, 0.85), alu = mat(0xa4a8ac, 0.35, 0.85), seatM = mat(0x1b1b1b, 0.93), engM = mat(0x4a4c50, 0.5, 0.6), springM = mat(sport ? 0xf0a818 : 0xc02a1e, 0.5, 0.4);
  const lensM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 });
  // frame, skid plate, engine
  for (const s of [-1, 1]) { tube(g, 0.03, steel, s * 0.2, base - 0.02, wz + 0.28, s * 0.2, base - 0.02, -wz - 0.3); tube(g, 0.022, steel, s * 0.2, base - 0.02, wz + 0.28, s * 0.15, base + 0.42, wz - 0.1); tube(g, 0.022, steel, s * 0.2, base - 0.02, -wz - 0.25, s * 0.16, base + 0.4, -wz + 0.2); }
  box(g, 0.5, 0.025, 0.95, alu, 0, base - 0.1, 0.15); box(g, 0.34, 0.3, 0.44, engM, 0, base + 0.12, -0.05);
  // plastics: nose, tank cover, rear body
  box(g, 0.52, 0.26, 0.44, P, 0, base + 0.36, wz + 0.1).rotation.x = 0.1;
  box(g, 0.5, 0.24, 0.6, P, 0, base + 0.42, 0.25).rotation.x = -0.05;
  box(g, 0.44, 0.3, 0.82, P, 0, base + 0.34, -0.45);
  if (sport) { box(g, 0.4, 0.14, 0.4, P, 0, base + 0.42, -1.0).rotation.x = 0.22; box(g, 0.3, 0.05, 0.03, mat(0xc01818, 0.4), 0, base + 0.42, -1.2); }
  // seat
  box(g, 0.4, 0.13, 0.62, seatM, 0, base + 0.56, -0.25); box(g, 0.1, 0.006, 0.5, mat(0x2c2c2c, 0.9), 0, base + 0.628, -0.25);
  if (sport) box(g, 0.38, 0.09, 0.26, seatM, 0, base + 0.55, -0.66);
  // per-wheel: fender, lip, A-arms, shock + spring, CV axle
  for (const sz of [1, -1]) for (const s of [-1, 1]) {
    const x = s * hx, z = sz * wz, fl = sz > 0 ? 0.8 : 0.86;
    box(g, tw + 0.1, 0.04, fl, P, x, 2 * r + 0.07, z + (sz > 0 ? 0.04 : -0.02)).rotation.x = sz > 0 ? 0.08 : -0.06;
    box(g, 0.035, 0.14, fl - 0.04, P, x + s * (tw / 2 + 0.05), 2 * r - 0.04, z);
    if (sz > 0) box(g, tw + 0.1, 0.12, 0.05, P, x, 2 * r - 0.03, z + 0.4).rotation.x = 0.5;
    const hubX = s * (hx - 0.14);
    for (const dz of [-0.13, 0.13]) { tube(g, 0.014, steel, s * 0.2, base + 0.1, z + dz, hubX, r + 0.2, z); tube(g, 0.016, steel, s * 0.2, base - 0.06, z + dz, hubX, r - 0.14, z); }
    tube(g, 0.036, black, s * 0.2, r, z, hubX, r, z); // CV axle boot
    tube(g, 0.02, alu, s * 0.27, base + 0.38, z, hubX + s * 0.03, r - 0.12, z, 8);
    tube(g, 0.036, springM, s * 0.27 + (hubX + s * 0.03 - s * 0.27) * 0.3, base + 0.38 + (r - 0.12 - base - 0.38) * 0.3, z, s * 0.27 + (hubX + s * 0.03 - s * 0.27) * 0.85, base + 0.38 + (r - 0.12 - base - 0.38) * 0.85, z, 10);
  }
  // floorboards + nerf bars + exhaust
  for (const s of [-1, 1]) {
    box(g, 0.22, 0.03, 0.8, steel, s * 0.38, base - 0.08, -0.1);
    for (let i = 0; i < 7; i++) box(g, 0.2, 0.012, 0.025, black, s * 0.38, base - 0.06, -0.45 + i * 0.12);
    tube(g, 0.022, alu, s * 0.52, base - 0.06, 0.3, s * 0.52, base - 0.06, -0.5); tube(g, 0.014, steel, s * 0.52, base - 0.06, 0.0, s * 0.3, base - 0.06, 0.0);
  }
  tube(g, 0.045, alu, 0.3, base - 0.02, -0.1, 0.32, base + 0.03, -wz - 0.28); tube(g, 0.05, engM, 0.3, base + 0.04, -0.2, 0.32, base + 0.08, -wz - 0.2); tube(g, 0.047, black, 0.32, base + 0.03, -wz - 0.28, 0.32, base + 0.03, -wz - 0.33);
  // lamps + tail light
  for (const s of [-1, 1]) { box(g, 0.16, 0.1, 0.035, black, s * 0.17, base + 0.4, wz + 0.325, false); lights.push(box(g, 0.13, 0.075, 0.02, lensM, s * 0.17, base + 0.4, wz + 0.345, false)); }
  box(g, 0.3, 0.06, 0.03, new THREE.MeshStandardMaterial({ color: 0x8a1010, emissive: 0xff2010, emissiveIntensity: 0.2 }), 0, base + (sport ? 0.42 : 0.5), sport ? -1.21 : -1.045, false);
  if (!sport) { // utility: racks, brush guard, winch
    const rack = (zA, zB, hw, y) => {
      for (const s of [-1, 1]) tube(g, 0.014, steel, s * hw, y, zA, s * hw, y, zB);
      for (const z of [zA, zB]) tube(g, 0.014, steel, -hw, y, z, hw, y, z);
      for (let i = 1; i < 4; i++) { const z = zA + (zB - zA) * i / 4; tube(g, 0.01, steel, -hw, y, z, hw, y, z); }
      for (const s of [-1, 1]) for (const z of [zA + 0.04, zB - 0.04]) tube(g, 0.012, steel, s * hw * 0.9, y, z, s * hw * 0.9, y - 0.1, z);
    };
    rack(wz - 0.12, wz + 0.3, 0.27, base + 0.57); rack(-1.02, -0.6, 0.29, base + 0.57);
    const gz = wz + 0.46; for (const s of [-1, 1]) { tube(g, 0.02, steel, s * 0.27, base + 0.05, gz, s * 0.27, base + 0.5, gz - 0.04); tube(g, 0.014, steel, s * 0.27, base + 0.05, gz, s * 0.25, base + 0.1, wz + 0.2); }
    tube(g, 0.02, steel, -0.27, base + 0.5, gz - 0.04, 0.27, base + 0.5, gz - 0.04); tube(g, 0.016, steel, -0.27, base + 0.28, gz - 0.02, 0.27, base + 0.28, gz - 0.02); tube(g, 0.022, steel, -0.27, base + 0.05, gz, 0.27, base + 0.05, gz);
    box(g, 0.32, 0.13, 0.14, black, 0, base + 0.0, wz + 0.4); box(g, 0.1, 0.05, 0.05, mat(0xc8241a, 0.5), 0, base + 0.0, wz + 0.5);
  } else { // sport: front bumper, number plate, safety flag whip
    box(g, 0.5, 0.06, 0.08, black, 0, base + 0.08, wz + 0.36); box(g, 0.26, 0.2, 0.015, mat(0xf2f2ee, 0.5), 0, base + 0.62, wz + 0.03).rotation.x = -0.5;
    tube(g, 0.006, black, 0.36, base + 0.45, -wz - 0.3, 0.36, base + 1.75, -wz - 0.3, 5); box(g, 0.3, 0.2, 0.008, mat(0xf26a1a, 0.7), 0.36, base + 1.66, -wz - 0.45, false);
  }
  // extras: accent stripes, race numbers, big-bore light bar
  if (def.two != null && def.style === 'sport') { const ac = mat(def.two, 0.4, 0.2); box(g, 0.53, 0.05, 0.46, ac, 0, base + 0.43, wz + 0.1).rotation.x = 0.1; box(g, 0.455, 0.045, 0.84, ac, 0, base + 0.46, -0.45); }
  if (sport && def.num) for (const s of [-1, 1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.16), numberPlate(def.num, def.two)); pl.position.set(s * 0.226, base + 0.36, -0.45); pl.rotation.y = s * Math.PI / 2; g.add(pl); }
  if (!sport && def.cargo > 145) { box(g, 0.6, 0.06, 0.06, black, 0, base + 0.78, wz + 0.16); for (let i = 0; i < 6; i++) lights.push(box(g, 0.07, 0.04, 0.012, lensM, -0.25 + i * 0.1, base + 0.78, wz + 0.195, false)); }
  // steering: column, bars, grips, levers, gauge (turns with the front wheels)
  const sg = new THREE.Group(); sg.position.set(0, base + 0.5, wz - 0.2); g.add(sg); sg.userData.k = 1; steer.push(sg);
  tube(sg, 0.025, steel, 0, 0, 0, 0, 0.3, -0.1);
  for (const s of [-1, 1]) {
    tube(sg, 0.012, alu, s * 0.4, 0.3, -0.22, s * 0.22, 0.33, -0.13); tube(sg, 0.012, alu, s * 0.22, 0.33, -0.13, 0, 0.34, -0.11);
    tube(sg, 0.019, black, s * 0.34, 0.305, -0.2, s * 0.5, 0.285, -0.255); bar(sg, 0.012, 0.012, alu, s * 0.36, 0.31, -0.2, s * 0.33, 0.3, -0.03);
    if (sport || true) box(sg, 0.025, 0.1, 0.16, black, s * 0.46, 0.33, -0.16).rotation.y = s * 0.15; // hand guards
  }
  box(sg, 0.14, 0.06, 0.08, black, 0, 0.38, -0.08).rotation.x = 0.4; box(sg, 0.1, 0.03, 0.01, new THREE.MeshBasicMaterial({ color: 0x3ad8c8 }), 0, 0.395, -0.045, false).rotation.x = 0.4;
}

// ---- snowmobile helpers
const _sd = {};
function sledDecal(text, two = 0xffffff) {
  const key = text + two; if (_sd[key]) return _sd[key];
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.clearRect(0, 0, 256, 64);
  const col = '#' + two.toString(16).padStart(6, '0'); x.fillStyle = col; x.fillRect(0, 44, 256, 6); x.fillRect(40, 54, 216, 4);
  x.font = 'italic 800 40px Impact, sans-serif'; x.textAlign = 'left'; x.lineWidth = 5; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(text, 8, 38); x.fillStyle = '#fff'; x.fillText(text, 8, 38);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (_sd[key] = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -3, side: THREE.DoubleSide, depthWrite: false }));
}
function ell(parent, m, rx, ry, rz, x, y, z, ax = 0, az = 0, seg = 14) { const me = new THREE.Mesh(new THREE.SphereGeometry(1, seg, Math.max(6, seg * 0.7 | 0)), m); me.scale.set(rx, ry, rz); me.position.set(x, y, z); me.rotation.set(ax, 0, az); me.castShadow = true; me.receiveShadow = true; parent.add(me); return me; }
function capsule(parent, m, w, h, len, x, y, z, ax = 0) { const me = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, len, 14), m); me.rotation.x = Math.PI / 2 + ax; me.scale.set(w, 1, h); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; parent.add(me); return me; }

// Snowmobile: smooth ellipsoid hood, nose and cowl, decals, curved windshield, A-arm skis with springs and loops, rubber track with lugs
// on slide rails and bogey wheels, heat-exchanger side panels, running boards, mirrors, bars with hand guards, can exhaust and snow flap.
//   mountain = tall narrow powder sled, trail = touring, sport = low turbo, util = long track + rack, cross = crossover, tour = luxury 2-up with bags,
//   vintage = 70s round-light classic with chrome, mini = youth sled, race = hillclimb with number plate
function sledModel(g0, def, o) {
  const { P, lights, steer } = o; const st = def.style || 'mountain', L = def.L;
  const K = { demon: { tw: 0.46, ws: 0.24, seat: 0.95, sk: 0.5 }, mountain: { tw: 0.4, ws: 0.36, seat: 0.85, sk: 0.46 }, trail: { tw: 0.46, ws: 0.52, seat: 1.1, sk: 0.5 }, sport: { tw: 0.46, ws: 0.26, seat: 1.0, sk: 0.5 }, util: { tw: 0.5, ws: 0.52, seat: 1.5, sk: 0.52 },
    cross: { tw: 0.44, ws: 0.4, seat: 1.0, sk: 0.5 }, tour: { tw: 0.5, ws: 0.64, seat: 1.6, sk: 0.54 }, vintage: { tw: 0.42, ws: 0.4, seat: 1.2, sk: 0.48 }, mini: { tw: 0.4, ws: 0.34, seat: 0.8, sk: 0.46 }, race: { tw: 0.4, ws: 0.22, seat: 0.8, sk: 0.46 } }[st] || { tw: 0.46, ws: 0.4, seat: 1.0, sk: 0.5 };
  const fast = st === 'sport' || st === 'race' || st === 'demon';
  const g = new THREE.Group(); g0.add(g); const mini = st === 'mini', sc = mini ? 0.78 : 1; if (mini) g.scale.setScalar(sc);
  P.metalness = 0.3; P.roughness = 0.22;
  const black = mat(0x141414, 0.85), rubber = mat(0x0c0c0c, 0.95), alu = mat(0xb4b8bc, 0.3, 0.85), seatM = mat(0x1c1c1c, 0.92), steel = mat(0x2a2a2e, 0.5, 0.6), chromeM = mat(0xd8d8d8, 0.15, 0.95);
  const acc = mat(def.two ?? 0xffffff, 0.35, 0.2), springM = mat(st === 'sport' ? 0xd8f020 : 0xe87820, 0.5, 0.4), belly = mat(0x1a1b1e, 0.7, 0.3);
  const lensM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 });
  const tz0 = -L / 2 + 0.25, tz1 = 0.25, tw = K.tw, trL = tz1 - tz0, rot = (m, x, y, z) => { m.rotation.set(x, y, z); return m; };
  const low = fast ? -0.05 : 0;
  // --- track
  box(g, tw, 0.05, trL, rubber, 0, 0.52, (tz0 + tz1) / 2); box(g, tw, 0.05, trL - 0.2, rubber, 0, 0.07, (tz0 + tz1) / 2);
  for (const z of [tz0 + 0.02, tz1 - 0.02]) rot(cyl(g, 0.23, 0.23, tw, rubber, 0, 0.295, z, 16), 0, 0, Math.PI / 2);
  for (let i = 0; i < Math.floor((trL - 0.3) / 0.11); i++) box(g, tw, 0.04, 0.03, black, 0, 0.035, tz0 + 0.2 + i * 0.11, false);
  for (const sx of [-1, 1]) {
    box(g, 0.035, 0.035, trL - 0.3, alu, sx * (tw / 2 - 0.06), 0.14, (tz0 + tz1) / 2);
    for (const z of [tz0 + 0.5, (tz0 + tz1) / 2, tz1 - 0.5]) rot(cyl(g, 0.07, 0.07, 0.04, black, sx * (tw / 2 - 0.02), 0.22, z, 10), 0, 0, Math.PI / 2);
    tube(g, 0.017, steel, sx * 0.16, 0.5, tz1 - 0.2, sx * (tw / 2 - 0.06), 0.15, tz0 + 0.6, 6); tube(g, 0.027, springM, sx * 0.16, 0.5, tz1 - 0.3, sx * 0.22, 0.34, tz0 + 0.8, 8);
    box(g, 0.03, 0.22, trL - 0.2, alu, sx * (tw / 2 + 0.03), 0.4, (tz0 + tz1) / 2 - 0.1); // heat-exchanger side panel
  }
  // --- tunnel, belly pan, chassis
  box(g, tw + 0.1, 0.1, trL + 0.1, fast ? black : mat(0x24262a, 0.6, 0.4), 0, 0.62, (tz0 + tz1) / 2 - 0.05);
  ell(g, belly, 0.42, 0.2, 1.05, 0, 0.3, 0.95);
  // --- skis: tapered ski + curled tip + loop, A-arms, spring shocks
  for (const sx of [-1, 1]) {
    const x = sx * K.sk, sz = 1.2;
    box(g, 0.15, 0.04, 0.95, black, x, 0.07, sz - 0.1); rot(box(g, 0.15, 0.04, 0.34, black, x, 0.1, sz + 0.5), -0.28, 0, 0); rot(box(g, 0.14, 0.04, 0.26, black, x, 0.2, sz + 0.78), -0.75, 0, 0); box(g, 0.05, 0.03, 1.0, alu, x, 0.025, sz - 0.08, false);
    tube(g, 0.008, steel, x, 0.25, sz + 0.82, x, 0.25, sz + 0.6, 5); // pull loop
    tube(g, 0.016, steel, sx * 0.14, 0.38, 0.95, x, 0.16, sz - 0.05, 6); tube(g, 0.016, steel, sx * 0.14, 0.32, 1.25, x, 0.14, sz + 0.1, 6);
    tube(g, 0.02, alu, sx * 0.24, 0.74, 1.05, x, 0.16, sz, 8); tube(g, 0.034, springM, sx * 0.26 + (x - sx * 0.26) * 0.3, 0.72 - 0.48 * 0.3, 1.04, sx * 0.26 + (x - sx * 0.26) * 0.75, 0.72 - 0.48 * 0.75, 1.03, 10);
  }
  // --- bodywork: smooth ellipsoids (sits low over the skis)
  const bd = new THREE.Group(); bd.position.y = -0.14; g.add(bd);
  const hd = fast ? 0.0 : 0.03;
  ell(bd, P, 0.46, 0.17 + hd, 0.92, 0, 0.77 + hd + low, 0.9, -0.1); // hood
  ell(bd, P, 0.31, 0.12, 0.36, 0, 0.64 + low, 1.52, 0.3); // nose
  ell(bd, P, 0.47, 0.24, 0.5, 0, 0.82 + low * 0.5, 0.2); // cowl
  for (const sx of [-1, 1]) { ell(bd, P, 0.09, 0.2, 0.92, sx * 0.4, 0.6, 0.85, 0, sx * -0.12); box(bd, 0.18, 0.035, 1.0, steel, sx * 0.4, 0.32, -0.15); for (let i = 0; i < 5; i++) box(bd, 0.14, 0.012, 0.03, black, sx * 0.4, 0.34, -0.55 + i * 0.2, false); }
  ell(bd, acc, 0.12, 0.03, 0.7, 0, 0.96 + hd + low, 0.9, -0.1); // hood stripe
  if (fast || st === 'mountain' || st === 'cross') ell(bd, black, 0.13, 0.06, 0.26, 0, 0.99 + hd + low, 0.6, -0.1); // hood scoop
  for (const sx of [-1, 1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.155), sledDecal(def.logo || 'SNO', def.two ?? 0xffffff)); d.position.set(sx * 0.452, 0.75 + low, 0.88); d.rotation.y = sx * Math.PI / 2; bd.add(d); }
  if (st === 'race' && def.num) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.2), numberPlate(def.num, def.two)); pl.position.set(0, 0.7, 1.77); pl.rotation.x = -0.2; bd.add(pl); }
  // --- windshield (curved look: tilted pane + side wings) with mirrors
  const wh = K.ws, ws = new THREE.Mesh(new THREE.PlaneGeometry(0.64, wh), glassM); ws.position.set(0, 0.97 + wh / 2 - 0.05, 0.4); ws.rotation.x = -0.55; bd.add(ws);
  for (const sx of [-1, 1]) { const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.2, wh * 0.9), glassM); wing.position.set(sx * 0.33, 0.97 + wh * 0.45 - 0.05, 0.35); wing.rotation.set(-0.5, sx * 0.9, 0); bd.add(wing); tube(bd, 0.012, black, sx * 0.31, 0.95, 0.44, sx * 0.3, 0.95 + wh * 0.9, 0.44 - wh * 0.55, 6); }
  if (st === 'trail' || st === 'tour' || st === 'util' || st === 'cross') for (const sx of [-1, 1]) { ell(bd, P, 0.05, 0.035, 0.03, sx * 0.4, 1.02 + wh * 0.6, 0.18); tube(bd, 0.008, black, sx * 0.34, 0.97 + wh * 0.5, 0.3, sx * 0.4, 1.02 + wh * 0.6, 0.18, 5); }
  // --- headlights
  if (st === 'vintage') { cyl(bd, 0.12, 0.12, 0.1, chromeM, 0, 0.74, 1.72, 16).rotation.x = Math.PI / 2; const ls = cyl(bd, 0.1, 0.1, 0.02, lensM, 0, 0.74, 1.78, 16); ls.rotation.x = Math.PI / 2; lights.push(ls); }
  else for (const sx of [-1, 1]) { rot(box(bd, 0.2, 0.07, 0.04, black, sx * 0.2, 0.7 + low, 1.74), -0.2, 0, 0); lights.push(rot(box(bd, 0.17, 0.035, 0.02, lensM, sx * 0.2, 0.715 + low, 1.765, false), -0.2, 0, 0)); }
  if (st === 'util' || st === 'trail' || st === 'tour') for (const sx of [-1, 1]) box(bd, 0.08, 0.07, 0.05, mat(0xe89a20, 0.3), sx * 0.37, 0.64, 1.62, false);
  // --- steering post, bars, grips, hand guards, gauge
  const sg = new THREE.Group(); sg.position.set(0, 0.95, 0.3); bd.add(sg); sg.userData.k = 1; steer.push(sg);
  tube(sg, 0.03, steel, 0, -0.18, 0.0, 0, 0.18, -0.12);
  for (const sx of [-1, 1]) { tube(sg, 0.013, st === 'vintage' ? chromeM : alu, sx * 0.36, 0.2, -0.16, sx * 0.1, 0.2, -0.12); tube(sg, 0.02, black, sx * 0.3, 0.2, -0.17, sx * 0.43, 0.2, -0.2); rot(box(sg, 0.03, 0.12, 0.2, fast ? acc : black, sx * 0.4, 0.24, -0.12), 0, sx * 0.2, 0); }
  rot(box(sg, 0.22, 0.08, 0.1, black, 0, 0.26, -0.02), 0.4, 0, 0); rot(box(sg, 0.14, 0.04, 0.01, new THREE.MeshBasicMaterial({ color: 0x3ad8c8 }), 0, 0.285, 0.03, false), 0.4, 0, 0);
  // --- seat (rounded), backrest, racks, bags, tail
  const long = K.seat, sc0 = -0.35 - (long - 1) * 0.4;
  capsule(bd, seatM, 0.42, 0.15, long, 0, 0.8, sc0, 0.03); if (st !== 'mountain' && st !== 'race' && st !== 'sport') capsule(bd, mat(0x2c2c2c, 0.9), 0.3, 0.05, long - 0.15, 0, 0.88, sc0, 0.03);
  if (st === 'util' || st === 'trail' || st === 'tour') box(bd, 0.34, 0.26, 0.08, seatM, 0, 1.0, sc0 - long / 2 - 0.02);
  const tz = tz0 - 0.15;
  if (st === 'util') { for (const sx of [-1, 1]) tube(bd, 0.014, steel, sx * 0.24, 0.72, tz + 0.1, sx * 0.24, 0.72, tz + 1.0, 6); for (let i = 0; i < 6; i++) tube(bd, 0.012, steel, -0.24, 0.72, tz + 0.1 + i * 0.18, 0.24, 0.72, tz + 0.1 + i * 0.18, 6); }
  else if (st === 'tour') { for (const sx of [-1, 1]) ell(bd, P, 0.13, 0.17, 0.42, sx * 0.34, 0.66, tz + 0.5); box(bd, 0.4, 0.22, 0.5, black, 0, 0.84, tz + 0.35); box(bd, 0.36, 0.03, 0.46, acc, 0, 0.96, tz + 0.35); }
  else if (st === 'vintage') { for (let i = 0; i < 4; i++) tube(bd, 0.012, chromeM, -0.2, 0.7, tz + 0.1 + i * 0.14, 0.2, 0.7, tz + 0.1 + i * 0.14, 6); for (const sx of [-1, 1]) tube(bd, 0.012, chromeM, sx * 0.2, 0.7, tz + 0.1, sx * 0.2, 0.7, tz + 0.56, 6); }
  else for (const sx of [-1, 1]) tube(bd, 0.016, black, sx * 0.2, 0.7, tz + 0.15, sx * 0.2, 0.76, tz + 0.5, 6);
  rot(box(bd, 0.44, 0.2, 0.03, rubber, 0, 0.45, tz - 0.02), 0.2, 0, 0);
  box(bd, 0.24, 0.06, 0.03, new THREE.MeshStandardMaterial({ color: 0x8a1010, emissive: 0xff2010, emissiveIntensity: 0.3 }), 0, 0.68, tz + 0.03, false);
  if (st === 'demon') { // THE SPEED DEMON: supercharger blower poking out of the hood, twin glowing pipes, flames, tail wing
    const blow = mat(0xd8dade, 0.18, 0.95), hot = new THREE.MeshStandardMaterial({ color: 0xff5a10, emissive: 0xff4a00, emissiveIntensity: 1.6 });
    capsule(bd, blow, 0.4, 0.3, 0.6, 0, 1.12, 0.82, 0.05); // blower case
    for (let i = 0; i < 6; i++) box(bd, 0.4, 0.012, 0.03, black, 0, 1.27, 0.6 + i * 0.075, false); // intake fins
    cyl(bd, 0.12, 0.14, 0.18, hot, 0, 1.3, 0.98, 14); cyl(bd, 0.1, 0.1, 0.03, mat(0x0a0a0a, 0.3), 0, 1.4, 0.98, 14); // intake funnel
    for (const sx of [-1, 1]) { tube(bd, 0.025, chromeM, sx * 0.14, 1.04, 0.6, sx * 0.22, 0.86, 0.35, 8); box(bd, 0.04, 0.05, 0.3, black, sx * 0.17, 1.02, 0.78); } // belt covers + pipes
    for (const sx of [-1, 1]) { rot(cyl(g, 0.06, 0.05, 0.5, chromeM, sx * 0.3, 0.7, tz + 0.1, 12), Math.PI / 2 + 0.15, 0, 0); rot(cyl(g, 0.055, 0.0, 0.18, hot, sx * 0.3, 0.64, tz - 0.22, 10), -Math.PI / 2 - 0.15, 0, 0); }
    box(g, 0.9, 0.04, 0.3, acc, 0, 1.02, tz + 0.05); for (const sx of [-1, 1]) box(g, 0.03, 0.18, 0.3, acc, sx * 0.45, 0.95, tz + 0.05); // tail wing
    for (const sx of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.2), sledDecal('DEMON', 0xff6a10)); f.position.set(sx * 0.452, 0.88 + low, 0.35); f.rotation.y = sx * Math.PI / 2; bd.add(f); }
  }
  // exhaust can
  rot(cyl(g, 0.07, 0.065, 0.55, st === 'vintage' ? chromeM : alu, 0.4, 0.68, -0.1, 10), 0.4, 0, 0.05); rot(cyl(g, 0.045, 0.045, 0.1, black, 0.4, 0.88, -0.28, 8), 0.4, 0, 0.05);
  if (fast) for (const sx of [-1, 1]) box(g, 0.06, 0.12, 0.5, acc, sx * 0.47, 0.55, 1.0);
}

// Motorcycles: dirt bike (twin-spar aluminium frame, finned engine, expansion pipe, gold forks, number plates, high fender,
// spoked wheels with brake discs, chain) and dual-sport (steel cradle frame, round headlight + beak, mirrors, big muffler,
// engine guard, panniers, rear fender, turn signals). The fork, bars, front fender and front wheel steer together about the steering head.
// Harley-style cruiser: low, long, V-twin, chrome, teardrop tank, ape-hanger or drag bars, optional saddlebags and windshield
function cruiserModel(g, def, o) {
  const { P, lights, steer, wheels } = o; const r = def.wheel, wb = def.wb, zf = wb / 2, zr = -wb / 2; P.metalness = 0.5; P.roughness = 0.28;
  const chr = mat(0xd4d6da, 0.15, 0.95), blk = mat(0x121214, 0.6, 0.4), leather = mat(0x2a1a12, 0.85), eng = mat(0x2a2a2e, 0.4, 0.7), lens = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 });
  const matte = def.color < 0x303030, hy = r + 0.72, fat = !!def.fat;
  // front end: raked fork, fat wheel, chrome tubes, big headlight bucket, skirted fender
  const head = new THREE.Group(); head.position.set(0, 0, zf - 0.28); g.add(head); head.userData.k = 1; steer.push(head);
  const fw = wheel(head, r, fat ? 0.16 : 0.12, 0, r, 0.42, fat ? 'steel' : 'spoke'); fw.front = false; wheels.push(fw);
  for (const sx of [-1, 1]) { tube(head, 0.024, chr, sx * 0.09, r, 0.42, sx * 0.09, hy - 0.05, 0.0, 10); tube(head, 0.03, chr, sx * 0.09, r + 0.34, 0.27, sx * 0.09, hy + 0.0, 0.02, 10); box(head, 0.025, 0.12, 0.08, chr, sx * 0.1, r + 0.04, 0.42); }
  for (const ph of [-0.3, 0.05, 0.4, 0.8, 1.15]) box(head, 0.2, 0.012, 0.18, fat ? chr : P, 0, r + (r + 0.07) * Math.cos(ph), 0.42 + (r + 0.07) * Math.sin(ph)).rotation.x = ph; // fender
  box(head, 0.2, 0.05, 0.1, chr, 0, hy + 0.0, 0.0); box(head, 0.2, 0.04, 0.08, chr, 0, r + 0.5, 0.18);
  tube(head, 0.1, chr, 0, hy - 0.02, 0.14, 0, hy - 0.02, 0.28, 16); lights.push(tube(head, 0.085, lens, 0, hy - 0.02, 0.28, 0, hy - 0.02, 0.3, 16, false)); // chrome bucket + lens
  for (const sx of [-1, 1]) { tube(head, 0.016, chr, sx * 0.1, hy + 0.02, 0.0, sx * (fat ? 0.2 : 0.17), hy + 0.1, -0.12, 8); // bars: drag bars on the Fat Boy, risers + pullbacks on the rest
    if (fat) { tube(head, 0.014, chr, sx * 0.2, hy + 0.1, -0.12, sx * 0.4, hy + 0.12, -0.2, 8); } else { tube(head, 0.016, chr, sx * 0.17, hy + 0.1, -0.12, sx * 0.3, hy + 0.34, -0.16, 8); tube(head, 0.014, chr, sx * 0.3, hy + 0.34, -0.16, sx * 0.42, hy + 0.36, -0.32, 8); }
    box(head, 0.04, 0.04, 0.12, blk, sx * (fat ? 0.42 : 0.42), fat ? hy + 0.12 : hy + 0.36, fat ? -0.22 : -0.34); }
  if (def.screen) { const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.42), glassM); sg.position.set(0, hy + 0.36, 0.12); sg.rotation.x = -0.35; head.add(sg); for (const sx of [-1, 1]) tube(head, 0.012, chr, sx * 0.24, hy + 0.1, 0.1, sx * 0.24, hy + 0.5, 0.06, 6); }
  // frame + belly
  const hz = zf - 0.28; for (const sx of [-1, 1]) { tube(g, 0.03, blk, sx * 0.08, hy - 0.05, hz, sx * 0.1, r + 0.4, -0.45); tube(g, 0.026, blk, sx * 0.08, hy - 0.15, hz, sx * 0.1, r + 0.12, 0.05); tube(g, 0.026, blk, sx * 0.1, r + 0.12, 0.05, sx * 0.11, r + 0.12, zr + 0.15); tube(g, 0.026, blk, sx * 0.1, r + 0.4, -0.45, sx * 0.1, r + 0.42, zr + 0.15); tube(g, 0.024, blk, sx * 0.11, r + 0.12, zr + 0.2, sx * 0.1, r, zr, 8); }
  // V-twin: two finned jugs in a V, rocker covers, air cleaner, case
  box(g, 0.26, 0.28, 0.42, eng, 0, r + 0.24, -0.05);
  for (const [ang, z0] of [[0.6, 0.22], [-0.6, -0.28]]) { const cx = new THREE.Group(); cx.position.set(0, r + 0.42, z0); cx.rotation.x = ang; g.add(cx); for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.1 - i * 0.002, 0.1 - i * 0.002, 0.018, 14), mat(0x3a3a3e, 0.4, 0.7)); f.position.y = 0.06 + i * 0.045; cx.add(f); } const rc = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.12), chr); rc.position.y = 0.37; cx.add(rc); }
  cyl(g, 0.12, 0.12, 0.07, chr, 0.14, r + 0.52, 0.0, 16).rotation.z = Math.PI / 2; // air cleaner
  // pipes: two chrome drag pipes down the right side to shotgun-style mufflers
  for (const dy of [0, 0.07]) { tube(g, 0.03, chr, 0.12, r + 0.4 - dy, 0.34, 0.2, r + 0.14 + dy, 0.28, 10); tube(g, 0.032, chr, 0.2, r + 0.14 + dy, 0.28, 0.2, r + 0.12 + dy, -0.35, 10); tube(g, 0.048, chr, 0.2, r + 0.12 + dy, -0.35, 0.2, r + 0.18 + dy, zr - 0.2 + dy * 0.3, 12); tube(g, 0.05, blk, 0.2, r + 0.18 + dy, zr - 0.2 + dy * 0.3, 0.2, r + 0.19 + dy, zr - 0.25 + dy * 0.3, 12); }
  // tank (teardrop), seat, rear fender, taillight, floorboards, belt guard
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), P); tank.scale.set(0.95, 0.78, 1.65); tank.position.set(0, r + 0.76, -0.02); tank.castShadow = true; g.add(tank); box(g, 0.06, 0.03, 0.05, chr, 0, r + 0.93, 0.05, false);
  box(g, 0.3, 0.08, 0.62, leather, 0, r + 0.64, -0.55).rotation.x = 0.03; box(g, 0.22, 0.12, 0.2, leather, 0, r + 0.68, -0.88).rotation.x = 0.1;
  for (const ph of [0.0, 0.45, 0.9, 1.25]) box(g, fat ? 0.26 : 0.2, 0.012, 0.2, fat ? chr : P, 0, r + (r + 0.07) * Math.cos(ph) * 0.95, zr - (r + 0.06) * Math.sin(ph) * 0.9 + 0.0).rotation.x = -ph; // rear fender hugging the tyre
  box(g, 0.1, 0.05, 0.03, new THREE.MeshStandardMaterial({ color: 0x8a1010, emissive: 0xff2010, emissiveIntensity: 0.3 }), 0, r + 0.5, zr - 0.3, false);
  for (const sx of [-1, 1]) { box(g, 0.3, 0.025, 0.14, blk, sx * 0.2, r + 0.1, -0.1); box(g, 0.03, 0.12, 0.16, chr, sx * 0.36, r + 0.1, -0.1, false); tube(g, 0.012, chr, sx * 0.2, r + 0.56, zr - 0.05, sx * 0.1, r + 0.95, -0.9, 6); }
  tube(g, 0.012, chr, -0.1, r + 0.95, -0.9, 0.1, r + 0.95, -0.9, 6); // sissy bar
  if (def.bags) for (const sx of [-1, 1]) { box(g, 0.18, 0.28, 0.58, leather, sx * 0.3, r + 0.42, -0.72); for (const k of [-0.15, 0.15]) box(g, 0.012, 0.06, 0.05, chr, sx * 0.395, r + 0.5, -0.72 + k, false); }
  tube(g, 0.07, chr, 0.095, r, zr, 0.1, r, zr, 16); // belt pulley
  wheels.push(wheel(g, r, fat ? 0.2 : 0.16, 0, r, zr, fat ? 'steel' : 'spoke'));
}

function bikeModel(g, def, o) {
  const { P, lights, steer, wheels } = o; const r = def.wheel, wb = def.wb, dual = def.style === 'dual', zf = wb / 2, zr = -wb / 2;
  P.metalness = 0.1; P.roughness = 0.4;
  const frameM = dual ? mat(0x1a1a1c, 0.5, 0.6) : mat(0xb8bcc0, 0.3, 0.85), alu = mat(0xb0b4b8, 0.3, 0.85), black = mat(0x141414, 0.8), seatM = mat(0x1a1a1a, 0.92), white = mat(0xf2f2ee, 0.5);
  const gold = mat(0xc89a30, 0.3, 0.8), engM = mat(0x6a6c70, 0.45, 0.7), pipeM = mat(0xc8c8c4, 0.25, 0.9), springM = mat(dual ? 0x303030 : 0xe87820, 0.5, 0.5);
  const lensM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 });
  const hy = r + (dual ? 0.95 : 0.9); // steering-head height
  // ---- steering assembly (pivots about the head: group origin at head top, wheel centre at local (0, r, 0.3))
  const head = new THREE.Group(); head.position.set(0, 0, zf - 0.3); g.add(head); head.userData.k = 1; steer.push(head);
  const fw = wheel(head, r, dual ? 0.11 : 0.1, 0, r, 0.3, def.wst || 'spoke'); fw.front = false; wheels.push(fw);
  for (const s of [-1, 1]) {
    const ax = s * 0.065, A = [ax, r, 0.3], T = [ax, hy, 0.0], M = [ax, r + (hy - r) * 0.5, 0.15];
    tube(head, 0.021, dual ? black : gold, ...A, ...M, 10); tube(head, 0.027, dual ? alu : black, ...M, ...T, 10);
    box(head, 0.05, 0.1, 0.06, black, ax, r + 0.06, 0.3 + 0.0); // axle lug + caliper
  }
  box(head, 0.2, 0.05, 0.07, black, 0, hy - 0.01, 0.0); box(head, 0.2, 0.04, 0.06, black, 0, r + (hy - r) * 0.82, 0.3 - 0.3 * 0.82);
  // front fender (high on the dirt bike, low on the dual-sport) built from short arc segments
  const Rf = r + (dual ? 0.05 : 0.09); for (const ph of dual ? [-0.1, 0.3, 0.7, 1.05] : [-0.25, 0.05, 0.4, 0.8]) box(head, dual ? 0.13 : 0.11, 0.012, 0.16, P, 0, r + Rf * Math.cos(ph), 0.3 + Rf * Math.sin(ph)).rotation.x = ph;
  // bars
  const cy = hy + 0.06;
  for (const s of [-1, 1]) {
    const bw = dual ? 0.38 : 0.41; tube(head, 0.0115, alu, s * bw, cy + 0.03, -0.1, s * 0.2, cy, -0.02); tube(head, 0.0115, alu, s * 0.2, cy, -0.02, 0, cy, 0.0);
    tube(head, 0.017, black, s * (bw + 0.06), cy + 0.035, -0.115, s * (bw - 0.05), cy + 0.03, -0.095); bar(head, 0.01, 0.012, alu, s * (bw - 0.07), cy + 0.03, -0.09, s * (bw - 0.1), cy + 0.03, 0.03);
    box(head, 0.025, dual ? 0.12 : 0.09, 0.15, dual ? black : P, s * (bw + 0.03), cy + 0.06, -0.06);
    if (dual) { tube(head, 0.006, black, s * 0.36, cy + 0.02, 0.0, s * 0.4, cy + 0.2, -0.04, 5); box(head, 0.11, 0.07, 0.012, black, s * 0.4, cy + 0.22, -0.04); box(head, 0.1, 0.06, 0.008, mat(0x9aa8b0, 0.05, 0.9), s * 0.4, cy + 0.22, -0.033, false); }
  }
  if (!dual) { tube(head, 0.01, alu, -0.2, cy + 0.075, -0.02, 0.2, cy + 0.075, -0.02); box(head, 0.14, 0.05, 0.035, P, 0, cy + 0.085, -0.02); }
  // front plate / headlight
  if (!dual) { box(head, 0.25, 0.23, 0.02, white, 0, r + 0.62, 0.165).rotation.x = -0.33; lights.push(box(head, 0.12, 0.07, 0.012, lensM, 0, r + 0.63, 0.18, false)); }
  else {
    tube(head, 0.075, black, 0, r + 0.74, 0.08, 0, r + 0.74, 0.19, 14); const lens = tube(head, 0.062, lensM, 0, r + 0.74, 0.19, 0, r + 0.74, 0.205, 14, false); lights.push(lens);
    box(head, 0.2, 0.1, 0.14, P, 0, r + 0.87, 0.11).rotation.x = -0.3; // beak
    box(head, 0.13, 0.05, 0.07, black, 0, cy + 0.0, -0.1); box(head, 0.1, 0.02, 0.005, new THREE.MeshBasicMaterial({ color: 0x3ad8c8 }), 0, cy + 0.03, -0.14, false);
    for (const s of [-1, 1]) box(head, 0.04, 0.03, 0.03, mat(0xe89a20, 0.3), s * 0.14, r + 0.74, 0.12, false); // turn signals
  }
  // ---- frame
  const hz = zf - 0.3, piv = [0.085, r + 0.22, -0.12];
  for (const s of [-1, 1]) {
    tube(g, 0.024, frameM, s * 0.075, hy - 0.08, hz - 0.02, s * 0.085, r + 0.66, -0.28); // main spar / top rail
    tube(g, 0.021, frameM, s * 0.07, hy - 0.2, hz - 0.01, s * 0.075, r + 0.1, 0.18); tube(g, 0.021, frameM, s * 0.075, r + 0.1, 0.18, s * 0.075, r + 0.08, -0.08); tube(g, 0.021, frameM, s * 0.075, r + 0.08, -0.08, s * 0.085, r + 0.22, -0.12); // cradle
    tube(g, 0.02, frameM, s * 0.085, r + 0.66, -0.28, s * 0.07, r + 0.64, -0.92); tube(g, 0.016, frameM, s * 0.085, r + 0.24, -0.14, s * 0.07, r + 0.6, -0.7); // subframe
    bar(g, 0.04, 0.075, alu, s * 0.095, piv[1], piv[2], s * 0.085, r + 0.0, zr); // swingarm
    box(g, 0.025, 0.07, 0.06, black, s * 0.092, r, zr, false);
    box(g, 0.12, 0.02, 0.05, alu, s * 0.16, r + 0.16, -0.1); // footpeg
    if (!dual) box(g, 0.022, 0.2, 0.26, white, s * 0.105, r + 0.56, -0.46); // side number plates
    if (!dual && def.num) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.19), numberPlate(def.num, def.two)); pl.position.set(s * 0.1175, r + 0.56, -0.46); pl.rotation.y = s * Math.PI / 2; g.add(pl); }
  }
  box(g, 0.16, 0.02, 0.38, dual ? black : alu, 0, r + 0.06, 0.12); // skid plate
  // ---- engine + exhaust
  box(g, 0.2, 0.22, 0.32, engM, 0, r + 0.2, 0.04);
  const fin = (x, y, z, rr) => tube(g, rr, engM, x, y, z, x, y + 0.012, z + 0.004, 14);
  if (!dual) { for (let i = 0; i < 6; i++) fin(0, r + 0.34 + i * 0.045, 0.12 + i * 0.022, 0.085 - i * 0.002); tube(g, 0.072, engM, 0, r + 0.34, 0.12, 0, r + 0.6, 0.22, 12); tube(g, 0.058, P, 0, r + 0.6, 0.22, 0, r + 0.66, 0.24, 12); }
  else { for (let i = 0; i < 7; i++) fin(0, r + 0.34 + i * 0.05, 0.08 + i * 0.01, 0.1 - i * 0.002); tube(g, 0.085, engM, 0, r + 0.34, 0.08, 0, r + 0.66, 0.14, 12); tube(g, 0.09, black, 0, r + 0.7, 0.15, 0, r + 0.76, 0.16, 12); tube(g, 0.012, alu, 0.1, r + 0.5, 0.2, 0.1, r + 0.2, 0.3); }
  if (!dual) { // 2-stroke style expansion pipe sweeping to a silencer
    const pp = [[0.03, r + 0.52, 0.26], [0.13, r + 0.34, 0.3], [0.17, r + 0.16, 0.08], [0.16, r + 0.17, -0.2]]; for (let i = 0; i < pp.length - 1; i++) tube(g, 0.02, pipeM, ...pp[i], ...pp[i + 1], 8);
    tube(g, 0.045, pipeM, 0.16, r + 0.18, -0.2, 0.14, r + 0.34, -0.5, 10); tube(g, 0.05, pipeM, 0.14, r + 0.4, -0.5, 0.15, r + 0.6, -0.97, 10); tube(g, 0.052, black, 0.15, r + 0.6, -0.97, 0.15, r + 0.62, -1.01, 10);
  } else { // four-stroke: header down and under, big muffler high on the right
    const pp = [[0.04, r + 0.36, 0.2], [0.14, r + 0.28, 0.24], [0.17, r + 0.12, 0.08], [0.18, r + 0.14, -0.2]]; for (let i = 0; i < pp.length - 1; i++) tube(g, 0.022, pipeM, ...pp[i], ...pp[i + 1], 8);
    tube(g, 0.06, pipeM, 0.19, r + 0.18, -0.25, 0.2, r + 0.48, -0.95, 12); tube(g, 0.062, black, 0.2, r + 0.48, -0.95, 0.2, r + 0.5, -1.0, 12);
    for (const s of [-1, 1]) { tube(g, 0.014, alu, s * 0.14, r + 0.55, 0.3, s * 0.17, r + 0.18, 0.34); tube(g, 0.014, alu, s * 0.17, r + 0.18, 0.34, s * 0.12, r + 0.06, 0.1); } // engine guard
  }
  // ---- tank, shrouds, seat, tail, rear shock, chain
  if (!dual) {
    box(g, 0.26, 0.2, 0.46, P, 0, r + 0.7, 0.08).rotation.x = 0.1;
    if (def.two != null) { const sm = mat(def.two, 0.4, 0.2); box(g, 0.272, 0.05, 0.4, sm, 0, r + 0.74, 0.08).rotation.x = 0.1; box(g, 0.2, 0.012, 0.3, sm, 0, r + 0.76, -1.0).rotation.x = 0.22; for (const s of [-1, 1]) box(g, 0.113, 0.035, 0.3, sm, s * 0.17, r + 0.54, 0.22).rotation.x = 0.12; }
    for (const s of [-1, 1]) box(g, 0.1, 0.24, 0.4, white, s * 0.17, r + 0.58, 0.22).rotation.x = 0.12;
    box(g, 0.2, 0.07, 0.74, seatM, 0, r + 0.73, -0.43).rotation.x = 0.03; box(g, 0.17, 0.02, 0.4, P, 0, r + 0.72, -1.0).rotation.x = 0.22;
    box(g, 0.14, 0.05, 0.03, new THREE.MeshStandardMaterial({ color: 0x8a1010, emissive: 0xff2010, emissiveIntensity: 0.2 }), 0, r + 0.74, -1.17, false);
  } else {
    box(g, 0.34, 0.26, 0.54, P, 0, r + 0.73, 0.04).rotation.x = 0.06; box(g, 0.06, 0.04, 0.04, black, 0, r + 0.87, 0.1, false); // tank + cap
    box(g, 0.27, 0.09, 0.84, seatM, 0, r + 0.72, -0.5); box(g, 0.25, 0.07, 0.38, seatM, 0, r + 0.77, -1.0).rotation.x = 0.1;
    for (const s of [-1, 1]) { box(g, 0.15, 0.3, 0.4, black, s * 0.27, r + 0.55, -0.66); box(g, 0.153, 0.02, 0.4, mat(0x2a2a2a, 0.7), s * 0.27, r + 0.7, -0.66, false); tube(g, 0.012, black, s * 0.14, r + 0.7, -0.35, s * 0.27, r + 0.74, -1.0); } // panniers + rack
    box(g, 0.2, 0.14, 0.015, white, 0, r + 0.46, -1.13, false); for (const s of [-1, 1]) box(g, 0.04, 0.03, 0.03, mat(0xe89a20, 0.3), s * 0.15, r + 0.5, -1.13, false);
    box(g, 0.16, 0.014, 0.5, black, 0, r + 0.62, zr - 0.2).rotation.x = 0.28; // rear mud guard
    box(g, 0.12, 0.05, 0.03, new THREE.MeshStandardMaterial({ color: 0x8a1010, emissive: 0xff2010, emissiveIntensity: 0.2 }), 0, r + 0.52, -1.14, false);
  }
  tube(g, 0.02, alu, 0, r + 0.6, -0.34, 0, r + 0.22, -0.15); tube(g, 0.037, springM, 0, r + 0.52, -0.3, 0, r + 0.3, -0.19, 10); // rear shock + spring
  tube(g, 0.036, alu, 0.1, r + 0.15, -0.1, 0.11, r + 0.15, -0.1, 12); tube(g, 0.082, alu, 0.1, r, zr, 0.11, r, zr, 16);
  bar(g, 0.004, 0.02, black, 0.105, r + 0.186, -0.1, 0.105, r + 0.082, zr); bar(g, 0.004, 0.02, black, 0.105, r + 0.114, -0.1, 0.105, r - 0.082, zr); // chain runs
  wheels.push(wheel(g, r, dual ? 0.14 : 0.13, 0, r, zr, def.wst || 'spoke'));
}

// The "real truck" pass: wheel wells and arches the tyres tuck into, rocker panels, door seams and handles,
// window trim, mirrors, wipers, a proper grille per model, tailgate, plate, running boards, mud flaps, exhaust.
//   trim 'old' = 90s work truck (chrome egg-crate grille, square lamps, steelies, a bit of rust)
//   trim 'ext' = 2010s half-ton (chrome-bar grille, projector lamps, alloys, half rear doors)
//   trim 'hd'  = modern heavy-duty diesel crew cab (huge black/chrome grille, LED strips, black off-road wheels, roof marker lights)
//   trim 'iron' = the 98 Ironhorn (keeps its big-rig nose; gets the same wells, trim and details)
function truckDetails(g, def, o) {
  const { P, dark, chrome, L, W, r, base, big, front, hoodLen, cy, ch, cz0, cz1, bedZ0, bedZ1, wf, wr } = o; const trim = def.trim || 'ext';
  const black = mat(0x141414, 0.75), satin = mat(0x1e1e1e, 0.5, 0.3), seam = mat(0x050505, 0.95), well = mat(0x070707, 1);
  const bodyBot = base + 0.19, skirtY0 = r + 0.04, sh = bodyBot - skirtY0, sx2 = W / 2 - 0.03;
  P.roughness = trim === 'old' ? 0.55 : 0.3; P.metalness = trim === 'old' ? 0.25 : 0.5;
  // --- wells: body panels come down around the wheels, black wells inside, arches over the tyres
  for (const s of [-1, 1]) {
    const x = s * sx2;
    if (sh > 0.05) {
      box(g, 0.06, sh, wr - r - 0.08 - (-L / 2 + 0.02), P, x, skirtY0 + sh / 2, (wr - r - 0.08 + (-L / 2 + 0.02)) / 2); // behind rear wheel
      box(g, 0.06, sh, (wf - r - 0.08) - (wr + r + 0.08), P, x, skirtY0 + sh / 2, (wf - r - 0.08 + wr + r + 0.08) / 2); // rocker between wheels
      box(g, 0.06, sh, front - 0.05 - (wf + r + 0.08), P, x, skirtY0 + sh / 2, (front - 0.05 + wf + r + 0.08) / 2); // front fender ahead of the wheel
    }
    for (const wz of [wf, wr]) {
      box(g, 0.32, 0.04, r * 2.2, well, s * (W / 2 - 0.3), 2 * r + 0.1, wz, false); // well ceiling
      box(g, 0.04, r * 1.2, r * 2.2, well, s * (W / 2 - 0.46), r + 0.35, wz, false); // inner well wall
      if (big && wz === wf) continue; // the Ironhorn already has its round front arches
      const flare = trim === 'hd' || trim === 'ext' || trim === 'ram' ? black : P;
      const a = new THREE.Mesh(new THREE.TorusGeometry(r + 0.08, trim === 'hd' ? 0.085 : 0.06, 6, 18, Math.PI), flare); a.rotation.y = Math.PI / 2; a.scale.set(1, 1, trim === 'hd' ? 1.8 : 1.3); a.position.set(s * (W / 2 + 0.005), r, wz); a.castShadow = true; g.add(a);
    }
    // body crease line and beltline molding
    box(g, 0.012, 0.014, L - 0.5, seam, s * (W / 2 + 0.004), base + 0.64, -0.1, false);
    box(g, 0.03, 0.04, (cz0 - cz1) - 0.25, black, s * (W / 2 - 0.02), cy + 0.01, (cz0 + cz1) / 2 - 0.1, false);
    // doors: seams + handles (regular cab one door; extended cab half rear door; crew cab full rear door)
    const doorF = cz0 - 0.12, split = trim === 'hd' ? cz0 - 1.35 : trim === 'ext' ? cz0 - 1.25 : trim === 'ram' ? cz0 - 1.3 : null, doorR = cz1 + 0.12;
    for (const z of [doorF, doorR, ...(split ? [split] : [])]) box(g, 0.012, 0.6, 0.014, seam, s * (W / 2 + 0.004), base + 0.5, z, false);
    box(g, 0.012, 0.014, doorF - doorR, seam, s * (W / 2 + 0.004), bodyBot + 0.03, (doorF + doorR) / 2, false);
    const hm = trim === 'old' || trim === 'iron' || trim === 'ram' ? chrome : trim === 'hd' ? satin : P;
    box(g, 0.03, 0.04, 0.16, hm, s * (W / 2 + 0.012), base + 0.68, (split ?? doorR) + 0.2, false);
    if (trim === 'hd') box(g, 0.03, 0.04, 0.16, hm, s * (W / 2 + 0.012), base + 0.68, doorR + 0.2, false);
    if (split) box(g, 0.07, ch, 0.12, black, s * (W / 2 - 0.05), cy + ch / 2, split, false); // B-pillar
    // mirrors (the Ironhorn has its own tow mirrors)
    if (!big) { box(g, 0.04, 0.04, 0.26, black, s * (W / 2 + 0.1), cy + 0.08, cz0 - 0.35, false).rotation.y = s * 0.5; box(g, 0.08, trim === 'hd' ? 0.34 : 0.22, 0.24, trim === 'hd' ? black : P, s * (W / 2 + 0.24), cy + 0.14, cz0 - 0.3); box(g, 0.01, trim === 'hd' ? 0.28 : 0.17, 0.2, mat(0x9aa8b0, 0.05, 0.9), s * (W / 2 + 0.24), cy + 0.14, cz0 - 0.36, false); }
    // running boards
    if (trim === 'hd' || trim === 'ext' || trim === 'ram') box(g, 0.24, 0.05, cz0 - cz1 - 0.2, trim === 'hd' ? black : satin, s * (W / 2 + 0.08), skirtY0 - 0.06, (cz0 + cz1) / 2 - 0.1);
    // mud flaps behind the rear wheels
    if (trim !== 'ext') box(g, 0.3, 0.34, 0.02, black, s * (W / 2 - 0.13), r * 0.55 + 0.05, wr - r - 0.12);
    // bed rail caps
    box(g, 0.14, 0.03, bedZ0 - bedZ1 - 0.05, trim === 'old' ? P : black, s * (W / 2 - 0.05), base + 0.855, (bedZ0 + bedZ1) / 2, false);
  }
  // --- roof drip rails, wipers, antenna
  for (const s of [-1, 1]) box(g, 0.025, 0.025, cz0 - cz1 - 0.3, black, s * (W / 2 - 0.02), cy + ch + 0.01, (cz0 + cz1) / 2 - 0.1, false);
  for (const x of [-0.35, 0.3]) { const wp = box(g, 0.62, 0.02, 0.025, black, x, cy + 0.06, cz0 - 0.05, false); wp.rotation.z = 0.12; }
  cyl(g, 0.006, 0.006, 0.8, black, W / 2 - 0.15, base + 1.2, cz0 + 0.15, 4);
  // --- grille & lamps per model
  if (!big) {
    const gy = base + 0.52, gz = front + 0.012;
    if (trim === 'hd') {
      const gw = W - 0.34, gh = 0.62; box(g, gw, gh, 0.05, mat(0x0a0a0a, 0.8), 0, gy, gz, false);
      for (const y of [-0.18, 0, 0.18]) box(g, gw - 0.1, 0.06, 0.05, satin, 0, gy + y, gz + 0.02, false);
      box(g, gw + 0.06, 0.07, 0.07, chrome, 0, gy + gh / 2, gz + 0.02, false); box(g, gw + 0.06, 0.05, 0.07, chrome, 0, gy - gh / 2, gz + 0.02, false);
      box(g, 0.42, 0.16, 0.06, chrome, 0, gy + 0.02, gz + 0.04, false); // plain centre badge plate (no branding)
      for (const s of [-1, 1]) { box(g, 0.34, 0.03, 0.05, mat(0xffffff, 0.3), s * (W / 2 - 0.25), base + 0.7, front + 0.03, false).material = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf4ff, emissiveIntensity: 0.8 }); box(g, 0.38, 0.26, 0.04, black, s * (W / 2 - 0.25), base + 0.6, front, false); }
      box(g, 0.08, 0.06, 0.06, mat(0xc8241a, 0.5), -0.55, base + 0.0, front + 0.18); box(g, 0.08, 0.06, 0.06, mat(0xc8241a, 0.5), 0.55, base + 0.0, front + 0.18); // red tow hooks
      box(g, W - 0.6, 0.06, 0.6, satin, 0, base - 0.16, front - 0.3); // skid plate
      for (const x of [-0.3, 0, 0.3]) box(g, 0.08, 0.035, 0.05, mat(0xd88a20, 0.3), x, cy + ch + 0.05, cz0 - 0.2, false); // cab clearance lights
      box(g, 0.7, 0.06, 0.9, P, 0, base + 0.83, front - hoodLen / 2 + 0.1); // hood power bulge
    } else if (trim === 'old') {
      const gw = W - 0.95, gh = 0.34; box(g, gw, gh, 0.04, mat(0x0a0a0a, 0.8), 0, gy, gz, false);
      for (let i = 0; i <= 4; i++) box(g, 0.03, gh, 0.05, chrome, -gw / 2 + i * gw / 4, gy, gz + 0.01, false);
      for (let i = 0; i <= 2; i++) box(g, gw, 0.03, 0.05, chrome, 0, gy - gh / 2 + i * gh / 2, gz + 0.01, false);
      for (const s of [-1, 1]) { box(g, 0.36, 0.22, 0.04, chrome, s * (W / 2 - 0.25), base + 0.6, front + 0.005, false); box(g, 0.32, 0.07, 0.04, mat(0xd88a20, 0.3), s * (W / 2 - 0.25), base + 0.45, front + 0.01, false); }
      for (const [x, y, z, w2, h2] of [[-W / 2 - 0.005, base + 0.32, 1.2, 0.3, 0.12], [W / 2 + 0.005, base + 0.28, -1.6, 0.4, 0.1], [W / 2 + 0.005, base + 0.36, 0.9, 0.18, 0.14], [-W / 2 - 0.005, base + 0.3, -2.1, 0.25, 0.1]]) box(g, 0.01, h2, w2, mat(0x5a3418, 1), x, y, z, false); // rust
    } else {
      const gw = W - 0.82, gh = 0.4; box(g, gw, gh, 0.04, mat(0x0a0a0a, 0.8), 0, gy, gz, false);
      for (const y of [-0.13, 0, 0.13]) box(g, gw, 0.05, 0.05, chrome, 0, gy + y, gz + 0.02, false);
      box(g, gw + 0.06, 0.04, 0.06, chrome, 0, gy + gh / 2, gz + 0.02, false); box(g, 0.05, gh, 0.06, chrome, -gw / 2, gy, gz + 0.02, false); box(g, 0.05, gh, 0.06, chrome, gw / 2, gy, gz + 0.02, false);
      for (const s of [-1, 1]) { box(g, 0.36, 0.22, 0.04, black, s * (W / 2 - 0.25), base + 0.6, front, false); cyl(g, 0.05, 0.05, 0.04, mat(0xe8e8e8, 0.1, 0.5), s * (W / 2 - 0.3), base + 0.05, front + 0.16, 10).rotation.x = Math.PI / 2; } // housings + fog lamps
      box(g, W - 0.3, 0.12, 0.1, black, 0, base - 0.08, front + 0.06); // lower valance
    }
  }
  // --- rear: tailgate seams + handle, plate, exhaust
  const tz = bedZ1 - 0.005; box(g, W - 0.24, 0.012, 0.012, seam, 0, base + 0.82, tz, false); box(g, W - 0.24, 0.012, 0.012, seam, 0, base + 0.29, tz, false);
  box(g, 0.24, 0.06, 0.03, trim === 'old' || trim === 'iron' || trim === 'ram' ? chrome : black, 0, base + 0.72, tz - 0.01, false);
  box(g, 0.31, 0.155, 0.02, mat(0xf2f2ee, 0.5), 0, base + 0.06, -L / 2 - 0.105, false); box(g, 0.27, 0.025, 0.021, mat(0x2a4a8a, 0.5), 0, base + 0.115, -L / 2 - 0.106, false);
  const ex = cyl(g, 0.045, 0.045, 0.3, mat(0x9a9a98, 0.35, 0.8), W / 2 - 0.45, r * 0.75, -L / 2 + 0.05, 10); ex.rotation.x = Math.PI / 2;
  if (trim === 'hd') { const ex2 = cyl(g, 0.06, 0.06, 0.3, mat(0x9a9a98, 0.35, 0.8), -(W / 2 - 0.45), r * 0.75, -L / 2 + 0.05, 10); ex2.rotation.x = Math.PI / 2; }
}

// Builds a vehicle model; +z forward; origin at ground centre
export function buildModel(def, paint) {
  const g = new THREE.Group(); const P = new THREE.MeshStandardMaterial({ color: paint, roughness: 0.38, metalness: 0.45 }); const wheels = []; const lights = []; const steer = [];
  const dark = mat(0x1a1a1a, 0.7), chrome = mat(0xb8b8b8, 0.25, 0.9), plastic = mat(0x2a2a2a, 0.8);
  let seat = new THREE.Vector3(0, 1.3, 0), lightZ = def.L / 2;
  if (def.style === 'muscle') {
    // Hellcat: a long, low supercharged four-door muscle sedan. Hood scoop, wide stripes, a full-width red tail light, quad exhaust.
    const L = def.L, W = def.W, r = def.wheel, wz = def.wb / 2, base = r + 0.08, front = L / 2, wide = !!def.wide, black = mat(0x0c0c0e, 0.55, 0.3), stripe = mat(def.two ?? 0xf0f0f0, 0.4, 0.3);
    box(g, W - 0.5, 0.2, L - 0.6, dark, 0, base, 0); // floor pan
    box(g, W, 0.6, L - 0.1, P, 0, base + 0.32, 0); // main slab: fat
    for (const sx of [-1, 1]) { box(g, 0.05, 0.2, L - 1.2, black, sx * (W / 2 + 0.005), base + 0.02, 0, false); box(g, 0.02, 0.05, 1.4, stripe, sx * (W / 2 + 0.01), base + 0.34, 0.2, false); } // side skirts + side stripe
    const hoodLen = 1.75; box(g, W - 0.06, 0.1, hoodLen, P, 0, base + 0.55, front - hoodLen / 2 - 0.05).rotation.x = -0.04; // long hood
    box(g, 0.5, 0.11, 0.85, black, 0, base + 0.64, front - 1.0, false); box(g, 0.44, 0.03, 0.7, mat(0x1a1a1c, 0.4, 0.6), 0, base + 0.7, front - 1.0, false); // hood scoop
    for (const sx of [-1, 1]) box(g, 0.1, 0.02, 0.6, black, sx * 0.55, base + 0.61, front - 0.95, false);
    for (const dx of [-0.12, 0.12]) box(g, 0.2, 0.006, L - 0.3, stripe, dx * 1.1 + (dx < 0 ? -0.02 : 0.02), base + 0.601, 0, false); // twin racing stripes: hood, roof, trunk
    // nose: black lower intake, split grille, slim LED headlights
    box(g, W - 0.15, 0.18, 0.1, black, 0, base + 0.17, front + 0.01, false); box(g, W * 0.6, 0.13, 0.06, mat(0x050506, 0.9), 0, base + 0.32, front + 0.04, false); box(g, W - 0.1, 0.07, 0.34, black, 0, base - 0.02, front - 0.06, false);
    for (const sx of [-1, 1]) { const hl = box(g, 0.46, 0.065, 0.05, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 }), sx * (W / 2 - 0.35), base + 0.43, front + 0.02, false); lights.push(hl); box(g, 0.54, 0.1, 0.04, black, sx * (W / 2 - 0.35), base + 0.43, front + 0.0, false); box(g, 0.34, 0.035, 0.05, mat(0xff7a10, 0.3), sx * (W / 2 - 0.62), base + 0.36, front + 0.025, false); }
    // greenhouse: fastback roof, pillars, tinted glass
    const cz0 = 0.95, cz1 = -1.5, ry = base + 1.12, roofW = W - 0.34; box(g, roofW, 0.07, cz0 - cz1 - 0.6, P, 0, ry, (cz0 + cz1) / 2 - 0.05);
    for (const sx of [-1, 1]) { box(g, 0.07, 0.56, 0.09, P, sx * (roofW / 2), base + 0.82, cz0 - 0.25).rotation.x = -0.5; box(g, 0.07, 0.56, 0.32, P, sx * (roofW / 2), base + 0.82, cz1 + 0.15).rotation.x = 0.45; box(g, 0.07, 0.55, 0.1, P, sx * (roofW / 2), base + 0.82, (cz0 + cz1) / 2 - 0.05); const gl = new THREE.Mesh(new THREE.PlaneGeometry(cz0 - cz1 - 0.9, 0.42), glassM); gl.position.set(sx * (W / 2 - 0.1), base + 0.82, (cz0 + cz1) / 2 - 0.05); gl.rotation.y = sx * Math.PI / 2; g.add(gl); }
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, 0.82), glassM); ws.position.set(0, base + 0.8, cz0 - 0.12); ws.rotation.x = -0.9; g.add(ws);
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.55, 0.7), glassM); rw.position.set(0, base + 0.78, cz1 + 0.05); rw.rotation.x = 0.95; g.add(rw);
    box(g, W - 0.1, 0.1, 1.25, P, 0, base + 0.55, -L / 2 + 0.7).rotation.x = 0.03; // trunk deck
    box(g, W - 0.35, 0.05, 0.4, black, 0, base + 0.72, -L / 2 + 0.1); for (const sx of [-1, 1]) box(g, 0.04, 0.12, 0.3, black, sx * (W / 2 - 0.4), base + 0.66, -L / 2 + 0.12); // ducktail spoiler
    // the signature full-width tail light, bumper valance and quad exhaust
    const tail = new THREE.MeshStandardMaterial({ color: 0x5a0000, emissive: 0xff1010, emissiveIntensity: 0.9 }); box(g, W - 0.2, 0.06, 0.05, tail, 0, base + 0.5, -L / 2 - 0.01, false);
    box(g, W - 0.1, 0.2, 0.12, black, 0, base + 0.13, -L / 2 + 0.02, false); for (const sx of [-1, 1]) for (const dx of [0.2, 0.44]) cyl(g, 0.055, 0.055, 0.16, mat(0xc8c8cc, 0.2, 0.95), sx * dx * 1.2, base + 0.05, -L / 2 - 0.02, 12).rotation.x = Math.PI / 2;
    // mirrors
    for (const sx of [-1, 1]) { box(g, 0.05, 0.05, 0.22, P, sx * (W / 2 + 0.06), base + 0.78, cz0 - 0.2); box(g, 0.2, 0.12, 0.06, P, sx * (W / 2 + 0.16), base + 0.84, cz0 - 0.2); }
    // interior: dash, wheel, seats
    box(g, W - 0.35, 0.12, 0.4, mat(0x1c1b1b, 0.7), 0, base + 0.62, cz0 - 0.38); const sw = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 6, 18), mat(0x111111, 0.6)); sw.position.set(-0.42, base + 0.74, cz0 - 0.62); sw.rotation.x = 1.15; g.add(sw);
    for (const sx of [-0.45, 0.45]) { box(g, 0.55, 0.13, 0.55, mat(0x2a1a14, 0.9), sx, base + 0.42, 0.05); box(g, 0.55, 0.6, 0.12, mat(0x2a1a14, 0.9), sx, base + 0.75, -0.2).rotation.x = -0.15; box(g, 0.14, 0.2, 0.1, mat(0x2a1a14, 0.9), sx, base + 1.08, -0.2); }
    box(g, W - 0.3, 0.13, 0.5, mat(0x2a1a14, 0.9), 0, base + 0.42, -0.85); box(g, W - 0.3, 0.55, 0.12, mat(0x2a1a14, 0.9), 0, base + 0.72, -1.15);
    seat.set(-0.45, base + 1.22, -0.05);
    // wheels: wide black five-spoke rims, and flares on the widebody
    const tw = wide ? 0.8 : 0.62; for (const sz of [1, -1]) for (const sx of [-1, 1]) { wheels.push(wheel(g, r, tw, sx * (W / 2 - tw / 2 + 0.06), r, sz * wz, 'black')); box(g, tw * 0.5, 0.14, 1.3, P, sx * (W / 2 - 0.05), r * 2 + 0.02, sz * wz, false); } // big fat flares over fat tyres
    lightZ = front;
  } else if (def.style === 'firebird') {
    // 1968 Firebird: split "beak" nose, twin round headlights, twin hood bulges, fastback roof, coke-bottle rear haunches, four rectangular tail lights, dual exhaust
    const L = def.L, W = def.W, r = def.wheel, wz = def.wb / 2, base = r + 0.1, front = L / 2, rear = -L / 2, black = mat(0x0c0c0e, 0.55, 0.3), stripe = mat(def.two ?? 0x141414, 0.45, 0.3);
    box(g, W - 0.4, 0.2, L - 0.6, dark, 0, base, 0); // floor pan
    box(g, W, 0.52, L - 0.1, P, 0, base + 0.3, 0); // body slab
    box(g, W - 0.06, 0.1, 1.5, P, 0, base + 0.6, front - 0.8).rotation.x = -0.03; // hood
    for (const sx of [-1, 1]) { box(g, 0.34, 0.07, 1.05, P, sx * 0.36, base + 0.67, front - 0.95).rotation.x = -0.03; box(g, 0.2, 0.012, 0.8, black, sx * 0.36, base + 0.71, front - 1.0, false); } // twin hood bulges with dark vents
    box(g, W - 0.1, 0.1, 0.85, P, 0, base + 0.6, rear + 0.55).rotation.x = 0.04; box(g, W - 0.4, 0.04, 0.25, P, 0, base + 0.7, rear + 0.14); // short deck + ducktail lip
    for (const sx of [-1, 1]) { box(g, 0.1, 0.4, 1.5, P, sx * (W / 2 - 0.02), base + 0.5, -1.4, false); box(g, 0.02, 0.05, L - 1.2, stripe, sx * (W / 2 + 0.01), base + 0.18, 0, false); } // haunches + rocker stripes
    // nose: dark grille halves each side of a body-colour beak, chrome bumper, round headlights at the corners
    for (const sx of [-1, 1]) { box(g, W * 0.3, 0.2, 0.06, mat(0x0a0a0a, 0.8), sx * W * 0.26, base + 0.36, front + 0.01, false); box(g, W * 0.3, 0.025, 0.07, chrome, sx * W * 0.26, base + 0.47, front + 0.02, false); box(g, W * 0.3, 0.025, 0.07, chrome, sx * W * 0.26, base + 0.25, front + 0.02, false);
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 })); hl.rotation.x = Math.PI / 2; hl.position.set(sx * (W / 2 - 0.25), base + 0.42, front + 0.02); g.add(hl); lights.push(hl); cyl(g, 0.18, 0.18, 0.03, chrome, sx * (W / 2 - 0.25), base + 0.42, front, 14).rotation.x = Math.PI / 2; }
    if (!def.cuda && !def.mustang) { box(g, 0.34, 0.34, 0.2, P, 0, base + 0.38, front + 0.04); box(g, 0.1, 0.22, 0.04, chrome, 0, base + 0.38, front + 0.15, false); } // the Pontiac beak
    box(g, W + 0.04, 0.11, 0.14, chrome, 0, base + 0.1, front + 0.03, false); box(g, W + 0.04, 0.11, 0.14, chrome, 0, base + 0.1, rear - 0.03, false);
    const tail = new THREE.MeshStandardMaterial({ color: 0x5a0000, emissive: 0xff1010, emissiveIntensity: 0.7 }); for (const sx of [-1, 1]) for (const dx of [0.45, 0.82]) box(g, 0.3, 0.12, 0.05, tail, sx * dx, base + 0.5, rear - 0.01, false);
    for (const sx of [-1, 1]) cyl(g, 0.05, 0.05, 0.2, mat(0xc8c8cc, 0.2, 0.95), sx * 0.55, base - 0.03, rear - 0.05, 12).rotation.x = Math.PI / 2; // dual exhaust tips
    // greenhouse
    const ry = base + 1.12, cz0 = 0.5, cz1 = -0.75; box(g, W - 0.34, 0.07, cz0 - cz1, P, 0, ry, (cz0 + cz1) / 2);
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, 0.74), glassM); ws.position.set(0, base + 0.86, 0.72); ws.rotation.x = -0.74; g.add(ws);
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.5, 1.05), glassM); rw.position.set(0, base + 0.88, -1.2); rw.rotation.x = 1.06; g.add(rw);
    for (const sx of [-1, 1]) { box(g, 0.07, 0.78, 0.08, P, sx * (W / 2 - 0.18), base + 0.86, 0.72).rotation.x = -0.74; box(g, 0.09, 1.0, 0.1, P, sx * (W / 2 - 0.2), base + 0.86, -1.2).rotation.x = 1.06;
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.44), glassM); sg.position.set(sx * (W / 2 - 0.17), base + 0.87, -0.2); sg.rotation.y = Math.PI / 2; g.add(sg);
      box(g, 0.05, 0.05, 0.22, chrome, sx * (W / 2 + 0.06), base + 0.8, 0.6); box(g, 0.16, 0.1, 0.06, chrome, sx * (W / 2 + 0.15), base + 0.84, 0.6); }
    // interior: dash, wheel, bucket seats
    box(g, W - 0.35, 0.12, 0.38, mat(0x1c1b1b, 0.7), 0, base + 0.62, 0.48); const sw = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 6, 18), mat(0x111111, 0.6)); sw.position.set(-0.42, base + 0.76, 0.28); sw.rotation.x = 1.15; g.add(sw);
    for (const sx of [-0.4, 0.4]) { box(g, 0.5, 0.13, 0.55, mat(0x111111, 0.9), sx, base + 0.45, -0.15); box(g, 0.5, 0.55, 0.12, mat(0x111111, 0.9), sx, base + 0.78, -0.45).rotation.x = -0.15; }
    seat.set(-0.4, base + 1.05, -0.15);
    for (const sz of [1, -1]) for (const sx of [-1, 1]) wheels.push(wheel(g, r, def.hoon ? 0.5 : 0.36, sx * (W / 2 - (def.hoon ? 0.25 : 0.18)), r, sz * wz, def.ta ? 'gold' : def.hoon ? 'white' : 'steel'));
    if (def.ta) { // Trans Am: shaker scoop, big gold hood bird, spoiler, T-tops, gold stripes
      const gold = mat(def.two ?? 0xd8a830, 0.35, 0.6); box(g, 0.36, 0.14, 0.5, black, 0, base + 0.76, front - 0.85); box(g, 0.3, 0.1, 0.04, mat(0x050506, 0.9), 0, base + 0.78, front - 0.6, false); // shaker scoop through the hood
      box(g, 0.14, 0.012, 0.9, gold, 0, base + 0.655, front - 0.5, false); for (const sx of [-1, 1]) { box(g, 0.5, 0.012, 0.22, gold, sx * 0.3, base + 0.655, front - 0.7, false).rotation.y = sx * 0.55; box(g, 0.34, 0.012, 0.16, gold, sx * 0.42, base + 0.655, front - 0.92, false).rotation.y = sx * 0.4; box(g, 0.18, 0.012, 0.12, gold, sx * 0.1, base + 0.655, front - 0.2, false).rotation.y = sx * 0.6; } // the firebird decal
      box(g, W - 0.5, 0.05, 0.3, black, 0, base + 0.82, rear + 0.2); for (const sx of [-1, 1]) box(g, 0.03, 0.12, 0.3, black, sx * (W / 2 - 0.3), base + 0.74, rear + 0.2); // rear spoiler
      for (const sx of [-1, 1]) { box(g, 0.02, 0.07, 2.4, gold, sx * (W / 2 + 0.01), base + 0.32, 0, false); box(g, 0.02, 0.05, 0.6, gold, sx * (W / 2 + 0.01), base + 0.5, 1.6, false); } // gold side stripes
      for (const sx of [-1, 1]) box(g, 0.5, 0.012, 0.65, mat(0x0a0a10, 0.15, 0.2), sx * 0.4, base + 1.16, -0.1, false); // T-top glass panels
    }
    if (def.cuda && !def.charger) { // 'Cuda: gaping black grille, shaker scoop, matte black hood, hockey-stick stripe, rear gills
      box(g, W - 0.5, 0.22, 0.06, black, 0, base + 0.38, front + 0.04); box(g, W - 0.5, 0.03, 0.07, chrome, 0, base + 0.5, front + 0.05, false); box(g, W - 0.5, 0.03, 0.07, chrome, 0, base + 0.26, front + 0.05, false);
      box(g, 0.42, 0.16, 0.55, black, 0, base + 0.78, front - 0.8); box(g, 0.34, 0.1, 0.04, mat(0x050506, 0.9), 0, base + 0.8, front - 0.55, false); box(g, 0.8, 0.012, 1.1, mat(0x0a0a0a, 0.85), 0, base + 0.655, front - 0.85, false); // shaker + matte hood
      for (const sx of [-1, 1]) { box(g, 0.02, 0.07, 2.3, stripe, sx * (W / 2 + 0.01), base + 0.4, 0.2, false); box(g, 0.02, 0.07, 0.6, stripe, sx * (W / 2 + 0.01), base + 0.5, -1.4, false).rotation.x = -0.4; for (let i = 0; i < 3; i++) box(g, 0.02, 0.1, 0.03, black, sx * (W / 2 + 0.012), base + 0.5, -1.0 - i * 0.1, false); }
      box(g, W - 0.5, 0.05, 0.3, black, 0, base + 0.76, rear + 0.2);
    }
    if (def.charger) { // Charger: full-width black grille with hidden-lamp bezels, black tail panel and a bumblebee stripe across the deck
      box(g, W - 0.4, 0.26, 0.06, black, 0, base + 0.38, front + 0.04); box(g, W - 0.4, 0.03, 0.07, chrome, 0, base + 0.52, front + 0.05, false); box(g, W - 0.4, 0.03, 0.07, chrome, 0, base + 0.24, front + 0.05, false); for (const sx of [-1, 1]) box(g, 0.5, 0.16, 0.04, mat(0x1c1c1e, 0.5, 0.6), sx * 0.55, base + 0.38, front + 0.075, false);
      box(g, W - 0.4, 0.16, 0.05, black, 0, base + 0.5, rear - 0.015); box(g, W - 0.2, 0.012, 0.25, black, 0, base + 0.655, rear + 0.9, false); box(g, 0.4, 0.14, 0.5, black, 0, base + 0.76, front - 0.8); box(g, 0.34, 0.1, 0.04, mat(0x050506, 0.9), 0, base + 0.78, front - 0.55, false);
    }
    if (def.mustang) { // Mustang fastback: black honeycomb grille with a chrome pony corral, twin Le Mans stripes over hood, roof and deck
      box(g, W - 0.5, 0.22, 0.06, black, 0, base + 0.38, front + 0.04); box(g, 0.5, 0.15, 0.04, chrome, 0, base + 0.38, front + 0.07, false); box(g, 0.14, 0.1, 0.03, mat(0x222222, 0.4, 0.5), 0, base + 0.38, front + 0.09, false);
      if (!def.hoon) for (const dx of [-0.17, 0.17]) { box(g, 0.2, 0.012, 1.45, stripe, dx, base + 0.665, front - 0.8, false); box(g, 0.2, 0.012, 1.3, stripe, dx, base + 1.16, -0.1, false); box(g, 0.2, 0.012, 0.9, stripe, dx, base + 0.655, rear + 0.5, false); }
      if (!def.hoon) for (const sx of [-1, 1]) box(g, 0.02, 0.05, 1.6, stripe, sx * (W / 2 + 0.012), base + 0.46, -0.1, false);
    }
    if (def.hoon) { // Hoonicorn, as in the photo: matte black, green slashes, white deep-dish wheels, taped-X headlights, twin turbos spitting flames out of the hood
      const green = mat(def.two ?? 0x7cd62a, 0.4, 0.3), white = mat(0xf4f4f2, 0.5, 0.2), chromeM = mat(0xd8dadd, 0.2, 0.9), carbon = mat(0x1a1a1e, 0.35, 0.5);
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 3; i++) box(g, 0.014, 0.42, 0.07, green, sx * (W / 2 + 0.03), base + 0.33, -1.15 + i * 0.16, false).rotation.x = -0.35; // three claw slashes on the rear quarter
        for (let i = 0; i < 2; i++) box(g, 0.014, 0.28, 0.06, green, sx * (W / 2 + 0.03), base + 0.34, 0.15 - i * 0.14, false).rotation.x = -0.3; // and a pair at the door
        box(g, 0.3, 0.012, 0.5, white, sx * 0.45, base + 0.66, front - 0.2, false); // white vinyl sticker bars on the hood corners
        box(g, 0.012, 0.18, 0.3, white, sx * (W / 2 + 0.012), base + 0.32, front - 0.3, false);
        box(g, 0.14, 0.34, 0.9, P, sx * (W / 2 + 0.05), base + 0.3, wz); box(g, 0.14, 0.34, 0.9, P, sx * (W / 2 + 0.05), base + 0.3, -wz); // wide flares
        const hx = sx * (W / 2 - 0.25), hy = base + 0.42; box(g, 0.24, 0.016, 0.02, white, hx, hy, front + 0.075, false).rotation.z = 0.78; box(g, 0.24, 0.016, 0.02, white, hx, hy, front + 0.075, false).rotation.z = -0.78; // tape X over each headlight
        // twin turbos laid on their sides, each with a vertical exhaust pipe and a flame
        const tx = sx * 0.46, tz = front - 1.15; cyl(g, 0.2, 0.2, 0.3, chromeM, tx, base + 0.86, tz, 18).rotation.z = Math.PI / 2; cyl(g, 0.12, 0.12, 0.08, carbon, sx * 0.66, base + 0.86, tz, 14).rotation.z = Math.PI / 2; cyl(g, 0.1, 0.12, 0.06, mat(0x050506, 0.9), sx * 0.3, base + 0.86, tz, 14).rotation.z = Math.PI / 2;
        tube(g, 0.055, chromeM, sx * 0.58, base + 0.86, tz + 0.1, sx * 0.58, base + 1.12, tz + 0.1, 10);
        const fm = new THREE.MeshBasicMaterial({ color: 0xff7a18, transparent: true, opacity: 0.85, depthWrite: false }), fi = new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.9, depthWrite: false });
        for (const [m, r0, hgt] of [[fm, 0.17, 0.75], [fi, 0.09, 0.5]]) { const cone = new THREE.Mesh(new THREE.ConeGeometry(r0, hgt, 8), m); cone.geometry.translate(0, hgt / 2, 0); cone.position.set(sx * 0.58, base + 1.14, tz + 0.1); cone.renderOrder = 5; g.add(cone); const ph = Math.random() * 6; cone.onBeforeRender = () => { const t = performance.now() * 0.02 + ph; cone.scale.set(0.8 + 0.25 * Math.sin(t * 1.7), 0.75 + 0.35 * Math.sin(t) * Math.sin(t * 0.37 + 1), 0.8 + 0.25 * Math.cos(t * 1.3)); }; }
        tube(g, 0.03, black, sx * 0.78, base + 0.6, 0.3, sx * 0.78, base + 1.1, 0.25, 6); // roll cage hoops inside the cabin
      }
      tube(g, 0.03, black, -0.78, base + 1.1, 0.25, 0.78, base + 1.1, 0.25, 6); tube(g, 0.03, black, -0.78, base + 1.08, -0.7, 0.78, base + 1.08, -0.7, 6);
      box(g, 0.7, 0.16, 0.8, black, 0, base + 0.76, front - 0.75); // plenum between the turbos
      box(g, W + 0.14, 0.05, 0.42, black, 0, base - 0.02, front + 0.1); box(g, W * 0.55, 0.12, 0.02, white, 0, base + 0.06, front + 0.2, false); box(g, W * 0.5, 0.08, 0.02, carbon, 0, base + 0.06, front + 0.21, false); // big splitter with a white banner strip
      box(g, W + 0.2, 0.05, 0.55, black, 0, base + 1.0, rear + 0.1); for (const sx of [-1, 1]) { box(g, 0.05, 0.34, 0.65, black, sx * (W / 2 + 0.05), base + 0.95, rear + 0.1); tube(g, 0.025, black, sx * 0.6, base + 0.65, rear + 0.3, sx * 0.6, base + 0.98, rear + 0.1, 6); } // giant wing
    }
    lightZ = front;
  } else if (def.style === 'belair') {
    // 1957 Bel Air: tail fins, two-tone paint with a white roof and side sweep, chrome bumpers with bullets, egg-crate grille, whitewalls
    const L = def.L, W = def.W, r = def.wheel, wz = def.wb / 2, base = r + 0.1, front = L / 2, rear = -L / 2, white = mat(def.two ?? 0xf4f1e6, 0.4, 0.3), red = new THREE.MeshStandardMaterial({ color: 0x5a0000, emissive: 0xff1010, emissiveIntensity: 0.7 });
    box(g, W - 0.4, 0.2, L - 0.6, dark, 0, base, 0); box(g, W, 0.5, L - 0.1, P, 0, base + 0.3, 0);
    box(g, W - 0.06, 0.1, 1.55, P, 0, base + 0.58, front - 0.85).rotation.x = -0.03; box(g, W - 0.1, 0.1, 1.2, P, 0, base + 0.58, rear + 0.75);
    for (const sx of [-1, 1]) { box(g, 0.07, 0.2, 1.1, P, sx * (W / 2 - 0.06), base + 0.78, rear + 0.65).rotation.x = -0.16; box(g, 0.1, 0.09, 0.1, red, sx * (W / 2 - 0.06), base + 0.78, rear + 0.1, false); // tail fins with the lights built in
      box(g, 0.025, 0.2, 2.5, white, sx * (W / 2 + 0.01), base + 0.34, -0.35, false); box(g, 0.03, 0.025, 3.4, chrome, sx * (W / 2 + 0.02), base + 0.46, -0.1, false); } // two-tone sweep + chrome spear
    // nose: egg-crate grille, chrome bumper with bullets, round headlights, hood ornament
    box(g, W - 0.5, 0.22, 0.07, chrome, 0, base + 0.38, front + 0.01, false); box(g, W - 0.58, 0.16, 0.08, mat(0x1a1a1a, 0.8), 0, base + 0.38, front + 0.02, false);
    for (const sx of [-1, 1]) { const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 })); hl.rotation.x = Math.PI / 2; hl.position.set(sx * (W / 2 - 0.28), base + 0.46, front + 0.02); g.add(hl); lights.push(hl); cyl(g, 0.17, 0.17, 0.03, chrome, sx * (W / 2 - 0.28), base + 0.46, front, 14).rotation.x = Math.PI / 2; cyl(g, 0.07, 0.07, 0.14, chrome, sx * 0.4, base + 0.14, front + 0.1, 10).rotation.x = Math.PI / 2; cyl(g, 0.06, 0.06, 0.13, chrome, sx * (W / 2 - 0.1), base + 0.14, rear - 0.1, 10).rotation.x = Math.PI / 2; }
    box(g, W + 0.06, 0.14, 0.16, chrome, 0, base + 0.12, front + 0.03, false); box(g, W + 0.06, 0.14, 0.16, chrome, 0, base + 0.12, rear - 0.03, false); box(g, 0.05, 0.1, 0.14, chrome, 0, base + 0.68, front - 0.1, false);
    // greenhouse: white roof, wraparound windshield, big rear window
    const ry = base + 1.2, cz0 = 0.55, cz1 = -1.0; box(g, W - 0.3, 0.07, cz0 - cz1, white, 0, ry, (cz0 + cz1) / 2);
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.35, 0.8), glassM); ws.position.set(0, base + 0.9, 0.82); ws.rotation.x = -0.55; g.add(ws);
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.5, 0.65), glassM); rw.position.set(0, base + 0.9, cz1 - 0.12); rw.rotation.x = 0.5; g.add(rw);
    for (const sx of [-1, 1]) { box(g, 0.07, 0.8, 0.08, white, sx * (W / 2 - 0.15), base + 0.9, 0.82).rotation.x = -0.55; box(g, 0.07, 0.7, 0.1, white, sx * (W / 2 - 0.15), base + 0.9, cz1 - 0.12).rotation.x = 0.5;
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.52), glassM); sg.position.set(sx * (W / 2 - 0.15), base + 0.92, -0.2); sg.rotation.y = Math.PI / 2; g.add(sg); box(g, 0.05, 0.05, 0.2, chrome, sx * (W / 2 + 0.05), base + 0.8, 0.6); box(g, 0.14, 0.1, 0.05, chrome, sx * (W / 2 + 0.13), base + 0.84, 0.6); }
    box(g, W - 0.35, 0.12, 0.38, mat(0x2a8a84, 0.7), 0, base + 0.62, 0.5); const sw = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 6, 18), mat(0xeeeeee, 0.5)); sw.position.set(-0.42, base + 0.76, 0.3); sw.rotation.x = 1.1; g.add(sw);
    box(g, W - 0.4, 0.14, 0.6, mat(0xd8d0c0, 0.9), 0, base + 0.45, -0.15); box(g, W - 0.4, 0.6, 0.12, mat(0xd8d0c0, 0.9), 0, base + 0.78, -0.5).rotation.x = -0.12; box(g, W - 0.4, 0.14, 0.6, mat(0xd8d0c0, 0.9), 0, base + 0.45, -1.05); box(g, W - 0.4, 0.5, 0.12, mat(0xd8d0c0, 0.9), 0, base + 0.75, -1.35);
    seat.set(-0.45, base + 1.1, -0.15);
    for (const sz of [1, -1]) for (const sx of [-1, 1]) { wheels.push(wheel(g, r, 0.3, sx * (W / 2 - 0.15), r, sz * wz, 'steel')); cyl(g, r * 0.92, r * 0.92, 0.01, mat(0xf2f2ee, 0.5), sx * (W / 2 - 0.0), r, sz * wz, 18).rotation.z = Math.PI / 2; } // whitewall faces
    lightZ = front;
  } else if (def.style === 'hotrod') {
    // 1932 Ford Deuce hot rod: chopped coupe cab, no fenders, a blown V8 sticking out of the front, side pipes, flames, fat rear tyres
    const L = def.L, W = def.W, wz = def.wb / 2, rr = 0.46, fr = 0.34, base = rr + 0.22, front = L / 2, rear = -L / 2, flame = mat(def.two ?? 0xd8401a, 0.4, 0.3);
    for (const sx of [-1, 1]) tube(g, 0.045, dark, sx * (W / 2 - 0.45), base - 0.05, rear + 0.2, sx * (W / 2 - 0.45), base - 0.05, front - 0.2, 8); // frame rails
    box(g, W - 0.7, 0.1, 2.4, dark, 0, base - 0.02, 0); // floor
    // cab: tall narrow coupe body with a chopped roof
    const cz0 = 0.45, cz1 = -1.05; box(g, W - 0.3, 0.6, cz0 - cz1, P, 0, base + 0.35, (cz0 + cz1) / 2); box(g, W - 0.5, 0.08, cz0 - cz1 - 0.05, P, 0, base + 0.98, (cz0 + cz1) / 2 - 0.03);
    for (const sx of [-1, 1]) { box(g, 0.07, 0.4, 0.09, P, sx * (W / 2 - 0.25), base + 0.78, cz0 - 0.02); box(g, 0.07, 0.4, 0.14, P, sx * (W / 2 - 0.25), base + 0.78, cz1 + 0.05); const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.3), glassM); sg.position.set(sx * (W / 2 - 0.15), base + 0.8, -0.3); sg.rotation.y = Math.PI / 2; g.add(sg);
      for (let i = 0; i < 3; i++) box(g, 0.02, 0.12 - i * 0.025, 0.7 - i * 0.12, flame, sx * (W / 2 - 0.145), base + 0.3 + i * 0.09, 0.0 + i * 0.12, false); } // flames along the sides
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.5, 0.34), glassM); ws.position.set(0, base + 0.8, cz0 + 0.02); ws.rotation.x = -0.1; g.add(ws);
    box(g, W - 0.5, 0.3, 0.06, P, 0, base + 0.2, rear + 0.12); box(g, W - 0.5, 0.06, 0.55, P, 0, base + 0.46, -1.3).rotation.x = 0.04; // rear deck and tail
    const red = new THREE.MeshStandardMaterial({ color: 0x5a0000, emissive: 0xff1010, emissiveIntensity: 0.7 }); for (const sx of [-1, 1]) box(g, 0.12, 0.1, 0.05, red, sx * (W / 2 - 0.4), base + 0.4, rear + 0.08, false);
    // the engine: blown V8, polished blower, headers
    const eng = mat(0x6a6c70, 0.4, 0.7), blow = mat(0xc4c6ca, 0.2, 0.95), ez = front - 1.05; box(g, 0.7, 0.38, 0.85, eng, 0, base + 0.28, ez); for (const sx of [-1, 1]) { box(g, 0.2, 0.18, 0.8, blow, sx * 0.34, base + 0.54, ez); for (let i = 0; i < 4; i++) tube(g, 0.032, blow, sx * 0.42, base + 0.6, ez - 0.3 + i * 0.2, sx * 0.5, base + 0.2, ez - 0.3 + i * 0.2, 8); }
    box(g, 0.56, 0.32, 0.7, blow, 0, base + 0.68, ez); cyl(g, 0.17, 0.2, 0.2, mat(0x050506, 0.9), 0, base + 0.92, ez, 14); cyl(g, 0.2, 0.2, 0.02, blow, 0, base + 1.03, ez, 14);
    for (const sx of [-1, 1]) tube(g, 0.045, mat(0xc8c8cc, 0.2, 0.95), sx * (W / 2 - 0.25), base - 0.02, ez + 0.4, sx * (W / 2 - 0.25), base - 0.02, rear + 0.3, 10); // side pipes
    // radiator shell: tall chrome with a black grille, headlamps on stalks, front axle and spring
    box(g, 0.62, 0.78, 0.08, chrome, 0, base + 0.32, front - 0.12); box(g, 0.5, 0.64, 0.09, mat(0x101010, 0.8), 0, base + 0.32, front - 0.11, false);
    for (const sx of [-1, 1]) { tube(g, 0.02, chrome, sx * 0.4, base - 0.1, front - 0.12, sx * 0.55, base + 0.55, front - 0.2, 6); const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 })); hl.rotation.x = Math.PI / 2; hl.position.set(sx * 0.55, base + 0.6, front - 0.15); g.add(hl); lights.push(hl); }
    tube(g, 0.025, mat(0x888888, 0.5, 0.6), -W / 2 + 0.2, fr, wz, W / 2 - 0.2, fr, wz, 8); tube(g, 0.04, dark, -W / 2 + 0.3, fr, -wz, W / 2 - 0.3, fr, -wz, 8);
    if (def.rat) { // rat rod: dull rust and primer, tall exhaust stacks, welded patches, a gas can strapped on the back
      P.roughness = 0.97; P.metalness = 0.05; const rust = mat(0x5a2e16, 0.97), prim = mat(0x6a6a66, 0.95), stack = mat(0x3a2a22, 0.8, 0.5);
      for (const sx of [-1, 1]) { tube(g, 0.05, stack, sx * 0.3, base + 0.6, ez - 0.3, sx * 0.3, base + 1.45, ez - 0.3, 8); tube(g, 0.05, stack, sx * 0.3, base + 0.6, ez - 0.1, sx * 0.3, base + 1.35, ez - 0.1, 8); box(g, 0.02, 0.18, 0.34, rust, sx * (W / 2 - 0.145), base + 0.72, -0.2, false); box(g, 0.02, 0.22, 0.3, prim, sx * (W / 2 - 0.145), base + 0.4, -0.7, false); }
      box(g, 0.3, 0.1, 0.4, prim, 0, base + 1.03, -0.3, false); box(g, 0.32, 0.38, 0.16, mat(0x9a1c1c, 0.8), 0.45, base + 0.42, rear + 0.2); box(g, 0.34, 0.03, 0.18, dark, 0.45, base + 0.64, rear + 0.2);
    }
    seat.set(-0.35, base + 1.0, -0.2); box(g, W - 0.7, 0.13, 0.5, mat(0x2a1a14, 0.9), 0, base + 0.2, -0.3);
    for (const sx of [-1, 1]) { wheels.push(wheel(g, fr, 0.14, sx * (W / 2 - 0.1), fr, wz, 'spoke')); wheels.push(wheel(g, rr, 0.5, sx * (W / 2 - 0.15), rr, -wz, 'black')); }
    lightZ = front;
  } else if (def.style === 'donk') {
    // donk: a boxy 1970s Chevy Caprice on 26-inch rims, candy paint, vinyl roof, chrome, neon underglow
    const L = def.L, W = def.W, r = def.wheel, wz = def.wb / 2, base = r + 0.2, front = L / 2, rear = -L / 2, gold = mat(def.two ?? 0xffd24a, 0.3, 0.9), vinyl = mat(0x16101a, 0.9), red = new THREE.MeshStandardMaterial({ color: 0x5a0000, emissive: 0xff1010, emissiveIntensity: 0.7 });
    const neon = new THREE.MeshBasicMaterial({ color: 0x8a3aff }); box(g, W - 0.4, 0.03, L - 1.0, neon, 0, base - 0.14, 0, false); box(g, W - 0.5, 0.2, L - 0.6, dark, 0, base, 0);
    box(g, W, 0.62, L - 0.1, P, 0, base + 0.32, 0); box(g, W - 0.08, 0.1, 1.75, P, 0, base + 0.66, front - 0.95); box(g, W - 0.1, 0.1, 1.4, P, 0, base + 0.66, rear + 0.8);
    for (const sx of [-1, 1]) { box(g, 0.03, 0.03, L - 0.5, gold, sx * (W / 2 + 0.015), base + 0.44, 0, false); box(g, 0.03, 0.14, 0.5, red, sx * (W / 2 - 0.02), base + 0.52, rear + 0.03, false); } // gold beltline trim
    box(g, W - 0.3, 0.2, 0.06, chrome, 0, base + 0.42, front + 0.01, false); box(g, W - 0.4, 0.14, 0.07, mat(0x1a1a1a, 0.8), 0, base + 0.42, front + 0.02, false); // grille
    for (const sx of [-1, 1]) for (const dz of [-0.1, 0.1]) { const hl = box(g, 0.3, 0.12, 0.05, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 }), sx * (W / 2 - 0.34), base + 0.44 + dz * 0.5, front + 0.02, false); lights.push(hl); box(g, 0.34, 0.16, 0.03, chrome, sx * (W / 2 - 0.34), base + 0.44 + dz * 0.5, front + 0.0, false); }
    box(g, W + 0.06, 0.14, 0.18, chrome, 0, base + 0.1, front + 0.03, false); box(g, W + 0.06, 0.14, 0.18, chrome, 0, base + 0.1, rear - 0.03, false); box(g, 0.5, 0.12, 0.04, red, 0, base + 0.5, rear - 0.01, false);
    const ry = base + 1.28, cz0 = 0.7, cz1 = -1.25; box(g, W - 0.3, 0.08, cz0 - cz1, vinyl, 0, ry, (cz0 + cz1) / 2);
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, 0.78), glassM); ws.position.set(0, base + 0.98, cz0 + 0.18); ws.rotation.x = -0.5; g.add(ws); const rw = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.5, 0.65), glassM); rw.position.set(0, base + 0.98, cz1 - 0.1); rw.rotation.x = 0.45; g.add(rw);
    for (const sx of [-1, 1]) { box(g, 0.07, 0.8, 0.08, P, sx * (W / 2 - 0.16), base + 0.98, cz0 + 0.18).rotation.x = -0.5; box(g, 0.08, 0.8, 0.1, P, sx * (W / 2 - 0.16), base + 0.98, cz1 - 0.05).rotation.x = 0.45; box(g, 0.07, 0.62, 0.1, P, sx * (W / 2 - 0.16), base + 0.98, -0.3);
      for (const [z0, l] of [[0.1, 0.8], [-0.85, 0.85]]) { const sg = new THREE.Mesh(new THREE.PlaneGeometry(l, 0.5), glassM); sg.position.set(sx * (W / 2 - 0.15), base + 1.0, z0); sg.rotation.y = Math.PI / 2; g.add(sg); }
      box(g, 0.05, 0.05, 0.2, chrome, sx * (W / 2 + 0.05), base + 0.86, cz0 + 0.1); box(g, 0.14, 0.1, 0.05, chrome, sx * (W / 2 + 0.13), base + 0.9, cz0 + 0.1); }
    box(g, W - 0.35, 0.12, 0.38, mat(0x2a1a30, 0.7), 0, base + 0.68, 0.55); const sw = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 6, 18), mat(0x111111, 0.6)); sw.position.set(-0.45, base + 0.82, 0.34); sw.rotation.x = 1.1; g.add(sw);
    for (const z0 of [-0.1, -1.0]) { box(g, W - 0.4, 0.14, 0.6, mat(0xd8ccd8, 0.9), 0, base + 0.5, z0); box(g, W - 0.4, 0.6, 0.12, mat(0xd8ccd8, 0.9), 0, base + 0.82, z0 - 0.35).rotation.x = -0.12; }
    seat.set(-0.45, base + 1.15, -0.1);
    for (const sz of [1, -1]) for (const sx of [-1, 1]) { wheels.push(wheel(g, r, 0.3, sx * (W / 2 - 0.14), r, sz * wz, 'gold')); cyl(g, r * 0.97, r * 0.97, 0.02, mat(0x0c0c0c, 0.9), sx * (W / 2 - 0.0), r, sz * wz, 24).rotation.z = Math.PI / 2; }
    lightZ = front;
  } else if (def.style === 'beetle') {
    // VW Beetle: rounded, all curves: scaled-sphere body, bug-eye headlights, running boards, chrome bumpers, rear engine grille
    const L = def.L, W = def.W, r = def.wheel, wz = def.wb / 2, base = r + 0.12, front = L / 2, rear = -L / 2, white = mat(def.two ?? 0xf0f0ea, 0.4, 0.3);
    const sph = (m, sx, sy, sz, x, y, z) => { const me = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 14), m); me.scale.set(sx, sy, sz); me.position.set(x, y, z); me.castShadow = true; g.add(me); return me; };
    const gl = mat(0x1c2a32, 0.1, 0.3); box(g, W - 0.4, 0.15, L - 0.8, dark, 0, base, 0); sph(P, W / 2 - 0.05, 0.42, L / 2 * 0.98, 0, base + 0.42, 0); // main hull
    for (const sz of [1, -1]) for (const sx of [-1, 1]) sph(P, 0.22, 0.28, 0.5, sx * (W / 2 - 0.12), base + 0.45, sz * (wz + 0.1)); // fenders
    sph(P, W / 2 - 0.16, 0.4, 0.95, 0, base + 0.86, -0.2); // rounded cabin / roof in body colour
    for (const sx of [-1, 1]) { box(g, 0.02, 0.26, 0.95, gl, sx * (W / 2 - 0.24), base + 0.92, -0.2, false).rotation.y = 0; }
    box(g, W - 0.55, 0.3, 0.03, gl, 0, base + 0.9, 0.7, false).rotation.x = -0.35; box(g, W - 0.65, 0.24, 0.03, gl, 0, base + 0.9, -1.1, false).rotation.x = 0.4; // windscreen + rear window
    for (const sx of [-1, 1]) { box(g, 0.2, 0.05, 2.5, dark, sx * (W / 2 - 0.02), base + 0.08, 0, false); const hl = sph(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 }), 0.11, 0.11, 0.08, sx * (W / 2 - 0.3), base + 0.78, wz + 0.82); lights.push(hl); sph(chrome, 0.13, 0.13, 0.05, sx * (W / 2 - 0.3), base + 0.78, wz + 0.78); sph(red2(), 0.07, 0.09, 0.05, sx * (W / 2 - 0.3), base + 0.72, rear + 0.14); }
    function red2() { return new THREE.MeshStandardMaterial({ color: 0x5a0000, emissive: 0xff1010, emissiveIntensity: 0.7 }); }
    box(g, W - 0.15, 0.07, 0.06, chrome, 0, base + 0.2, front + 0.02, false); box(g, W - 0.15, 0.07, 0.06, chrome, 0, base + 0.2, rear - 0.02, false); box(g, 0.3, 0.14, 0.05, dark, 0, base + 0.7, rear + 0.1, false); // bumpers + engine grille
    box(g, 0.45, 0.02, 0.4, white, 0, base + 0.74, front - 0.5, false); // trunk-lid highlight
    box(g, W - 0.45, 0.12, 0.36, mat(0x2a2220, 0.8), 0, base + 0.5, 0.45); const sw = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 6, 18), mat(0x111111, 0.6)); sw.position.set(-0.34, base + 0.7, 0.28); sw.rotation.x = 1.1; g.add(sw);
    for (const z0 of [0.0, -0.95]) for (const sx of [-0.33, 0.33]) if (z0 === 0 || sx) { box(g, 0.45, 0.13, 0.5, mat(0xd8d0b8, 0.9), sx, base + 0.42, z0); box(g, 0.45, 0.5, 0.1, mat(0xd8d0b8, 0.9), sx, base + 0.72, z0 - 0.3).rotation.x = -0.1; }
    seat.set(-0.33, base + 0.98, -0.05);
    for (const sz of [1, -1]) for (const sx of [-1, 1]) wheels.push(wheel(g, r, 0.2, sx * (W / 2 - 0.08), r, sz * wz, 'steel'));
    lightZ = front;
  } else if (def.style === 'modelt') {
    // Model T: tall black boxy tourer, brass radiator and lamps, spindly spoked wheels, canvas top, running boards
    const L = def.L, W = def.W, r = def.wheel, wz = def.wb / 2, base = r + 0.18, front = L / 2, brass = mat(def.two ?? 0xb5894a, 0.3, 0.9), black = mat(0x0c0c0c, 0.6, 0.3), canvas = mat(0x2a241c, 0.95);
    box(g, W - 0.5, 0.1, L - 0.4, dark, 0, base, 0); box(g, W - 0.5, 0.5, 0.9, P, 0, base + 0.3, front - 0.7); // frame + hood
    box(g, W - 0.3, 0.55, 1.5, P, 0, base + 0.4, -0.45); box(g, W - 0.3, 0.45, 0.7, P, 0, base + 0.35, -1.3); // body + rear
    for (const sx of [-1, 1]) { box(g, 0.25, 0.04, 2.6, black, sx * (W / 2 - 0.05), base + 0.05, 0.1); for (const sz of [1, -1]) { box(g, 0.3, 0.05, 0.9, black, sx * (W / 2 - 0.15), base + 0.52, sz * wz).rotation.x = 0; box(g, 0.3, 0.05, 0.5, black, sx * (W / 2 - 0.15), base + 0.45, sz * (wz + (sz > 0 ? 0.6 : -0.6))).rotation.x = sz * 0.5; } } // fenders + running boards
    box(g, 0.55, 0.62, 0.1, brass, 0, base + 0.42, front - 0.18); box(g, 0.5, 0.5, 0.11, mat(0x101010, 0.8), 0, base + 0.42, front - 0.17, false); // brass radiator shell
    for (const sx of [-1, 1]) { const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.14, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 })); hl.rotation.x = Math.PI / 2; hl.position.set(sx * 0.5, base + 0.7, front - 0.35); g.add(hl); lights.push(hl); cyl(g, 0.12, 0.12, 0.05, brass, sx * 0.5, base + 0.7, front - 0.42, 14).rotation.x = Math.PI / 2; }
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.45, 0.4), glassM); ws.position.set(0, base + 0.98, 0.2); g.add(ws); box(g, W - 0.45, 0.04, 0.04, brass, 0, base + 1.18, 0.2, false);
    for (const sx of [-1, 1]) { tube(g, 0.025, black, sx * (W / 2 - 0.3), base + 0.65, -0.85, sx * (W / 2 - 0.3), base + 1.55, -1.15, 6); tube(g, 0.025, black, sx * (W / 2 - 0.3), base + 0.65, 0.2, sx * (W / 2 - 0.3), base + 1.4, 0.15, 6); }
    box(g, W - 0.2, 0.06, 1.7, canvas, 0, base + 1.55, -0.55).rotation.x = 0.05; // canvas top
    box(g, W - 0.45, 0.1, 0.5, mat(0x3a2a1a, 0.9), 0, base + 0.62, -0.1); box(g, W - 0.45, 0.4, 0.1, mat(0x3a2a1a, 0.9), 0, base + 0.85, -0.4).rotation.x = -0.1; const sw2 = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 6, 18), mat(0x2a1a0a, 0.7)); sw2.position.set(-0.3, base + 0.82, 0.05); sw2.rotation.x = 0.9; g.add(sw2);
    seat.set(-0.3, base + 1.0, -0.25);
    for (const sz of [1, -1]) for (const sx of [-1, 1]) wheels.push(wheel(g, r, 0.1, sx * (W / 2 - 0.08), r, sz * wz, 'spoke'));
    lightZ = front;
  } else if (def.style === 'transformer') {
    // Transformer: a red-and-blue cab-over semi that unfolds into a giant robot. carG = the truck, botG = the robot (hidden until T is pressed)
    const L = def.L, W = def.W, r = def.wheel, base = r + 0.35, front = 3.05, blue = mat(0x1a3a9a, 0.4, 0.5), grey = mat(0x8a8d92, 0.4, 0.7), flat = mat(0x303038, 0.7, 0.3);
    const carG = new THREE.Group(); g.add(carG); const botG = new THREE.Group(); botG.visible = false; botG.scale.setScalar(0.05); g.add(botG); g.userData.tf = { car: carG, bot: botG };
    box(carG, W - 0.6, 0.3, L - 0.4, dark, 0, base, 0); box(carG, W - 0.1, 1.45, 2.3, P, 0, base + 1.0, 1.9); box(carG, W, 0.55, 2.35, blue, 0, base + 0.42, 1.9); // chassis, red cab, blue lower cab
    box(carG, W - 0.4, 0.95, 0.08, chrome, 0, base + 0.95, front + 0.03, false); for (let i = 0; i < 7; i++) box(carG, 0.04, 0.9, 0.1, dark, -0.8 + i * 0.27, base + 0.95, front + 0.05, false); // grille
    for (const sx of [-1, 1]) { lights.push(box(carG, 0.45, 0.2, 0.06, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 }), sx * (W / 2 - 0.4), base + 0.6, front + 0.04, false)); }
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, 0.85), glassM); ws.position.set(0, base + 1.45, front + 0.02); ws.rotation.x = -0.12; carG.add(ws); box(carG, W - 0.3, 0.1, 2.0, blue, 0, base + 1.78, 1.9); // glass + blue roof
    for (const sx of [-1, 1]) { for (let i = 0; i < 4; i++) box(carG, 0.02, 0.16 - i * 0.03, 0.6 - i * 0.1, mat(i % 2 ? 0xffd23a : 0xff7a18, 0.4, 0.3), sx * (W / 2 + 0.015), base + 0.75 + i * 0.12, 2.4 - i * 0.15, false); // painted flames up the cab
      tube(carG, 0.09, chrome, sx * (W / 2 - 0.15), base + 0.6, 0.7, sx * (W / 2 - 0.15), base + 2.9, 0.7, 10); cyl(carG, 0.11, 0.11, 0.05, dark, sx * (W / 2 - 0.15), base + 2.92, 0.7, 10); box(carG, 0.05, 1.0, 2.0, blue, sx * (W / 2 - 0.02), base + 1.0, 1.9, false); } // stacks + windows frames
    box(carG, W - 0.2, 0.25, 2.6, flat, 0, base + 0.2, -1.95); for (const sx of [-1, 1]) box(carG, 0.08, 0.5, 2.6, blue, sx * (W / 2 - 0.1), base + 0.45, -1.95);
    for (const [sz, n] of [[2.2, 1], [-1.6, 1], [-2.6, 1]]) for (const sx of [-1, 1]) wheels.push(wheel(carG, r, 0.42, sx * (W / 2 - 0.2), r, sz, 'black'));
    seat.set(-0.6, base + 1.35, 1.3);
    box(carG, W - 0.5, 0.15, 0.6, mat(0x2a2a2e, 0.7), 0, base + 0.95, 2.6); const swh = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 18), mat(0x111111, 0.6)); swh.position.set(-0.6, base + 1.2, 2.4); swh.rotation.x = 0.9; carG.add(swh);
    // the robot, standing: feet on the ground at y = 0, about 7 m tall
    const eye = new THREE.MeshStandardMaterial({ color: 0x99ffff, emissive: 0x44ddff, emissiveIntensity: 1.6 }), gl = new THREE.MeshStandardMaterial({ color: 0x7ad0ff, emissive: 0x1a6a9a, emissiveIntensity: 0.6, roughness: 0.1 });
    for (const sx of [-1, 1]) {
      box(botG, 0.95, 1.8, 1.0, blue, sx * 0.7, 2.7, 0); box(botG, 1.0, 2.0, 1.1, blue, sx * 0.7, 1.2, 0.05); box(botG, 1.1, 0.4, 1.9, grey, sx * 0.7, 0.2, 0.35); // legs
      box(botG, 0.9, 0.9, 0.9, grey, sx * 1.75, 6.1, 0); box(botG, 0.7, 1.7, 0.7, P, sx * 1.95, 5.0, 0); box(botG, 0.85, 1.6, 0.85, blue, sx * 1.95, 3.4, 0.1); box(botG, 0.75, 0.75, 0.75, grey, sx * 1.95, 2.4, 0.1); // shoulders, arms, fists
      tube(botG, 0.1, chrome, sx * 1.1, 6.0, -0.5, sx * 1.1, 7.6, -0.5, 10); // exhaust stacks over the shoulders
      box(botG, 0.85, 0.7, 0.05, gl, sx * 0.6, 5.5, 0.78, false); box(botG, 0.2, 0.1, 0.05, eye, sx * 0.22, 6.85, 0.5, false); // chest windows, eyes
    }
    box(botG, 2.0, 0.8, 1.2, grey, 0, 3.8, 0); box(botG, 2.7, 2.3, 1.6, P, 0, 5.1, 0); box(botG, 1.8, 0.8, 0.1, chrome, 0, 4.35, 0.85, false); box(botG, 0.9, 1.0, 0.9, blue, 0, 6.75, 0.05); box(botG, 0.6, 0.5, 0.1, grey, 0, 6.6, 0.5, false); box(botG, 0.12, 0.35, 0.7, blue, 0, 7.4, 0.0); box(botG, 0.12, 0.7, 0.12, blue, -0.5, 7.0, -0.1); box(botG, 0.12, 0.7, 0.12, blue, 0.5, 7.0, -0.1); // hips, chest, head and crest
    lightZ = front;
  } else if (def.style === 'camino') {
    // El Camino: long muscle-car hood, bench-seat cab, open pickup bed, two-tone with racing stripes, chrome bumpers, twin round headlights
    const L = def.L, W = def.W, r = def.wheel, wz = def.wb / 2, base = r + 0.12, front = L / 2, rear = -L / 2, bedZ = -0.95, black = mat(0x0c0c0e, 0.55, 0.3), stripe = mat(def.two ?? 0xf0f0f0, 0.4, 0.3), vinyl = mat(0x2a1a14, 0.9);
    box(g, W - 0.4, 0.2, L - 0.6, dark, 0, base, 0); // floor pan
    const fl = front - bedZ; box(g, W, 0.55, fl, P, 0, base + 0.32, (front + bedZ) / 2); // nose + cab body
    box(g, W - 0.06, 0.1, 1.7, P, 0, base + 0.62, front - 0.9).rotation.x = -0.03; // long hood
    box(g, 0.5, 0.1, 0.8, black, 0, base + 0.72, front - 0.9, false); // hood scoop
    // supercharger: polished blower case poking through the hood, twin-throat intake scoop, belt pulley at the front
    const blow = mat(0xc4c6ca, 0.22, 0.95); box(g, 0.62, 0.3, 0.82, blow, 0, base + 0.78, front - 0.95); box(g, 0.66, 0.05, 0.86, mat(0x8a8c90, 0.3, 0.9), 0, base + 0.64, front - 0.95, false);
    for (const dz of [-0.2, 0.2]) { cyl(g, 0.15, 0.17, 0.2, black, 0, base + 1.0, front - 0.95 + dz, 14); cyl(g, 0.12, 0.12, 0.02, mat(0x050506, 0.9), 0, base + 1.11, front - 0.95 + dz, 14); }
    for (const sx of [-1, 1]) cyl(g, 0.03, 0.03, 0.7, blow, sx * 0.2, base + 0.9, front - 0.95, 8).rotation.x = Math.PI / 2;
    cyl(g, 0.12, 0.12, 0.06, blow, 0, base + 0.78, front - 0.45, 14).rotation.z = Math.PI / 2; // belt pulley
    for (const dx of [-0.2, 0.2]) box(g, 0.22, 0.008, L - 0.4, stripe, dx, base + 0.675, 0, false); // twin stripes over hood and cab
    // bed: floor, side walls with wheel arches, front wall, tailgate
    box(g, W - 0.1, 0.1, 1.7, P, 0, base + 0.36, (bedZ + rear) / 2); box(g, W - 0.4, 0.04, 1.6, mat(0x2a2a2a, 0.9), 0, base + 0.43, (bedZ + rear) / 2, false);
    for (const sx of [-1, 1]) { box(g, 0.08, 0.42, 1.7, P, sx * (W / 2 - 0.04), base + 0.62, (bedZ + rear) / 2); box(g, 0.28, 0.3, 0.75, P, sx * (W / 2 - 0.22), base + 0.5, -wz); box(g, 0.02, 0.16, 1.2, stripe, sx * (W / 2 + 0.01), base + 0.5, 0, false); }
    box(g, W, 0.42, 0.08, P, 0, base + 0.62, rear + 0.04); box(g, W - 0.2, 0.06, 0.04, chrome, 0, base + 0.82, rear + 0.01, false); // tailgate
    // nose: chrome grille between twin round headlights, chrome bumper
    box(g, W - 0.2, 0.22, 0.08, mat(0x0a0a0a, 0.8), 0, base + 0.4, front + 0.01, false);
    for (const sx of [-1, 1]) { const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 })); hl.rotation.x = Math.PI / 2; hl.position.set(sx * (W / 2 - 0.3), base + 0.45, front + 0.03); g.add(hl); lights.push(hl); cyl(g, 0.19, 0.19, 0.03, chrome, sx * (W / 2 - 0.3), base + 0.45, front + 0.01, 14).rotation.x = Math.PI / 2; }
    box(g, W + 0.05, 0.12, 0.14, chrome, 0, base + 0.12, front + 0.02, false); box(g, W + 0.05, 0.12, 0.14, chrome, 0, base + 0.12, rear - 0.02, false);
    const tail = new THREE.MeshStandardMaterial({ color: 0x5a0000, emissive: 0xff1010, emissiveIntensity: 0.7 }); for (const sx of [-1, 1]) box(g, 0.35, 0.14, 0.05, tail, sx * (W / 2 - 0.3), base + 0.58, rear - 0.01, false);
    // cab: raked windshield, roof, big rear window, side glass, mirrors
    const ry = base + 1.18, cz0 = 0.7, cz1 = bedZ + 0.1; box(g, W - 0.3, 0.07, cz0 - cz1, P, 0, ry, (cz0 + cz1) / 2);
    for (const sx of [-1, 1]) { box(g, 0.07, 0.72, 0.08, P, sx * (W / 2 - 0.17), base + 0.9, cz0 + 0.17).rotation.x = -0.5; box(g, 0.07, 0.6, 0.1, P, sx * (W / 2 - 0.17), base + 0.9, cz1); const sg = new THREE.Mesh(new THREE.PlaneGeometry(cz0 - cz1 - 0.2, 0.5), glassM); sg.position.set(sx * (W / 2 - 0.16), base + 0.9, (cz0 + cz1) / 2); sg.rotation.y = Math.PI / 2; g.add(sg); box(g, 0.05, 0.05, 0.22, P, sx * (W / 2 + 0.06), base + 0.82, cz0 + 0.05); box(g, 0.2, 0.12, 0.06, P, sx * (W / 2 + 0.16), base + 0.88, cz0 + 0.05); }
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, 0.74), glassM); ws.position.set(0, base + 0.92, cz0 + 0.17); ws.rotation.x = -0.5; g.add(ws);
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.5, 0.5), glassM); rw.position.set(0, base + 0.9, cz1 - 0.01); g.add(rw);
    // interior: dash, wheel, bench seat
    box(g, W - 0.35, 0.12, 0.4, mat(0x1c1b1b, 0.7), 0, base + 0.64, cz0 - 0.05); const sw = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 6, 18), mat(0x111111, 0.6)); sw.position.set(-0.42, base + 0.78, cz0 - 0.3); sw.rotation.x = 1.15; g.add(sw);
    box(g, W - 0.4, 0.14, 0.55, vinyl, 0, base + 0.48, -0.1); box(g, W - 0.4, 0.6, 0.12, vinyl, 0, base + 0.82, -0.45).rotation.x = -0.12;
    seat.set(-0.45, base + 1.12, -0.1);
    for (const sz of [1, -1]) for (const sx of [-1, 1]) { wheels.push(wheel(g, r, 0.42, sx * (W / 2 - 0.2), r, sz * wz, 'steel')); }
    lightZ = front;
  } else if (def.type === 'truck') {
    const L = def.L, W = def.W, r = def.wheel, lift = def.lift ? 0.18 : 0; const base = r + (def.style === 'bigrig' || def.style === 'ram3' ? 0.17 : 0.25) + lift;
    box(g, W - 0.2, 0.25, L - 0.6, dark, 0, base, 0);
    const big = def.style === 'bigrig' || def.style === 'ram3', ram = def.style === 'ram3';
    const front = L / 2, hoodLen = big ? 1.75 : 1.5, cabEnd = front - hoodLen - def.cabLen;
    if (!big) box(g, W, 0.62, hoodLen, P, 0, base + 0.5, front - hoodLen / 2);
    else {
      // "big-rig" nose: tall narrow centre hood, front fenders that sweep down below it like a semi
      const hw = W * 0.56, fw = (W - hw) / 2, hz = front - hoodLen / 2;
      box(g, hw, 0.78, hoodLen, P, 0, base + 0.58, hz); // centre hood (top sits above fender line)
      box(g, hw - 0.1, 0.03, hoodLen - 0.3, mat(0x000000, 0.9), 0, base + 0.975, hz + 0.05, false); // hood seam shadow
      for (const sx of [-1, 1]) {
        const fx = sx * (W / 2 - fw / 2);
        // fender drops ~0.26 m from cowl to nose along a sloped top
        const fl = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.5, hoodLen), P); fl.position.set(fx, base + 0.45, hz); fl.castShadow = true; g.add(fl);
        // rounded fender crown: half-cylinder along z (theta π/2..3π/2 gives the upper half after rotateX)
        const tg = new THREE.CylinderGeometry(fw / 2, fw / 2, hoodLen, 10, 1, false, Math.PI / 2, Math.PI); tg.rotateX(Math.PI / 2);
        const top = new THREE.Mesh(tg, P); top.position.set(fx, base + 0.7, hz); top.scale.set(1, 0.55, 1); top.rotation.x = -0.12; top.castShadow = true; g.add(top);
        // headlight + amber marker in the fender face
        const hl = box(g, fw * 0.72, 0.2, 0.05, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 }), fx, base + 0.58, front + 0.02, false); lights.push(hl);
        box(g, fw * 0.72, 0.07, 0.04, mat(0xd88a20, 0.3), fx, base + 0.44, front + 0.02, false);
        box(g, fw * 0.8, 0.26, 0.03, chrome, fx, base + 0.56, front + 0.005, false); // bezel
        // wheel-well arch over the front tyre
        const arch = new THREE.Mesh(new THREE.TorusGeometry(r + 0.06, 0.06, 6, 14, Math.PI), P); arch.rotation.y = Math.PI / 2; arch.position.set(sx * (W / 2 + 0.01), r, def.wb / 2 + 0.1); g.add(arch);
      }
      // cross-bar grille: chrome surround with a heavy vertical + horizontal bar
      const gz = front + 0.01, gy = base + 0.58, gw = hw - 0.12, gh = 0.6;
      box(g, gw, gh, 0.04, mat(0x0c0c0c, 0.8), 0, gy, gz - 0.01, false);
      for (const [w2, h2, x2, y2] of [[gw + 0.06, 0.05, 0, gy + gh / 2], [gw + 0.06, 0.05, 0, gy - gh / 2], [0.05, gh, -gw / 2, gy], [0.05, gh, gw / 2, gy], [0.1, gh, 0, gy], [gw, 0.09, 0, gy]]) box(g, w2, h2, 0.06, chrome, x2, y2, gz + 0.02, false);
      // badge-free emblem block where the hood meets the grille (plain chrome, no branding)
      box(g, 0.22, 0.08, 0.05, chrome, 0, gy + gh / 2 + 0.07, gz + 0.02, false);
      // tow mirrors
      for (const sx of [-1, 1]) { box(g, 0.04, 0.04, 0.5, chrome, sx * (W / 2 + 0.15), base + 1.05, front - hoodLen - 0.3, false).rotation.y = sx * 0.9; box(g, 0.05, 0.32, 0.22, dark, sx * (W / 2 + 0.33), base + 1.12, front - hoodLen - 0.2); }
      // two-tone lower body (silver rocker band) + bed-side stripe
      const two = mat(def.two ?? 0xb8b8b4, 0.4, 0.5);
      for (const sx of [-1, 1]) { box(g, 0.02, 0.22, L - 1.0, two, sx * (W / 2 + 0.005), base + 0.3, -0.3, false); box(g, 0.02, 0.04, L - 1.0, chrome, sx * (W / 2 + 0.008), base + 0.42, -0.3, false); }
      // stacked marker lights on the cab roof
      for (const x2 of [-0.3, -0.15, 0, 0.15, 0.3]) box(g, 0.08, 0.04, 0.05, mat(0xd88a20, 0.3), x2, base + 1.66, front - hoodLen - 0.12, false);
      if (ram) { // 3rd-gen Ram: power-bulge hood, heavy chrome crosshair lintel, fog lamps and red tow hooks in a body-colour valance
        box(g, W * 0.3, 0.07, hoodLen * 0.62, P, 0, base + 1.02, hz - 0.15, false); box(g, hw - 0.04, 0.05, 0.06, chrome, 0, gy + gh / 2 + 0.05, gz + 0.02, false); box(g, 0.05, gh + 0.1, 0.07, chrome, 0, gy, gz + 0.03, false);
        for (const sx of [-1, 1]) { cyl(g, 0.055, 0.055, 0.04, mat(0xf4f0e0, 0.1, 0.5), sx * (W / 2 - 0.42), base + 0.02, front + 0.2, 10).rotation.x = Math.PI / 2; box(g, 0.08, 0.06, 0.06, mat(0xc8241a, 0.5), sx * 0.55, base - 0.02, front + 0.2); }
        box(g, W - 0.5, 0.18, 0.1, mat(0x2a2a2c, 0.5), 0, base - 0.03, front + 0.19, false);
      }
    }
    box(g, W, 0.62, def.cabLen, P, 0, base + 0.5, front - hoodLen - def.cabLen / 2); // door panels lower
    // cab upper: pillars + roof + glass (thin parts so the interior reads from the driver seat)
    const cy = base + 0.81, ch = 0.78, cz0 = front - hoodLen, cz1 = cabEnd;
    box(g, W, 0.06, def.cabLen - 0.2, P, 0, cy + ch, (cz0 + cz1) / 2 - 0.1);
    for (const sx of [-1, 1]) { box(g, 0.08, ch, 0.1, P, sx * (W / 2 - 0.05), cy + ch / 2, cz0 - 0.25); box(g, 0.08, ch, 0.14, P, sx * (W / 2 - 0.05), cy + ch / 2, cz1 + 0.07); const gl = new THREE.Mesh(new THREE.PlaneGeometry(def.cabLen - 0.4, ch - 0.05), glassM); gl.rotation.y = Math.PI / 2; gl.position.set(sx * (W / 2 - 0.04), cy + ch / 2, (cz0 + cz1) / 2 - 0.1); g.add(gl); }
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.12, ch + 0.1), glassM); ws.position.set(0, cy + ch / 2, cz0 - 0.22); ws.rotation.x = -0.35; g.add(ws);
    box(g, W, ch, 0.08, P, 0, cy + ch / 2, cz1 + 0.04).material = P; const rw = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.5, 0.4), glassM); rw.position.set(0, cy + ch * 0.6, cz1 + 0.09); g.add(rw);
    // interior: dash, wheel, seats
    box(g, W - 0.15, 0.25, 0.45, mat(0x22201e, 0.8), 0, cy + 0.05, cz0 - 0.4);
    const sw = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.025, 6, 18), mat(0x111111, 0.6)); sw.position.set(-0.42, cy + 0.18, cz0 - 0.68); sw.rotation.x = -0.45 - Math.PI / 2 + Math.PI / 2; sw.rotation.x = 1.2; g.add(sw);
    box(g, 0.05, 0.05, 0.3, dark, -0.42, cy + 0.1, cz0 - 0.55).rotation.x = 0.8;
    for (const sx of [-0.45, 0.45]) { box(g, 0.6, 0.15, 0.6, mat(0x3a3530, 0.95), sx, cy - 0.15, cz0 - 1.3); box(g, 0.6, 0.7, 0.14, mat(0x3a3530, 0.95), sx, cy + 0.2, cz0 - 1.62); }
    const gauge = box(g, 0.3, 0.08, 0.02, new THREE.MeshBasicMaterial({ color: 0x3ad86a }), -0.42, cy + 0.2, cz0 - 0.62); gauge.rotation.x = -0.6;
    if (def.blown) { // blown + turbo: polished supercharger poking through the hood, twin turbos, tall exhaust stacks behind the cab, push bar, roof light bar
      const hz = front - hoodLen / 2 - 0.1, hy = base + 0.81, blow = mat(0xc4c6ca, 0.18, 0.95), blk = mat(0x0c0c0e, 0.6, 0.4), hot = mat(0x6a2a12, 0.5, 0.7);
      box(g, 0.78, 0.3, 0.9, blow, 0, hy + 0.12, hz); for (const dz of [-0.2, 0.2]) { cyl(g, 0.15, 0.17, 0.2, blk, 0, hy + 0.36, hz + dz, 14); cyl(g, 0.12, 0.12, 0.02, mat(0x050506, 0.9), 0, hy + 0.47, hz + dz, 14); }
      for (const sx of [-1, 1]) { cyl(g, 0.13, 0.13, 0.26, blow, sx * 0.5, hy + 0.1, hz + 0.2, 14).rotation.z = Math.PI / 2; cyl(g, 0.09, 0.09, 0.08, hot, sx * 0.66, hy + 0.1, hz + 0.2, 12).rotation.z = Math.PI / 2; tube(g, 0.045, blow, sx * (W / 2 - 0.2), hy + 0.05, hz - 0.1, sx * (W / 2 - 0.2), hy + 0.1, cz1 + 0.1, 8); tube(g, 0.06, blow, sx * (W / 2 - 0.12), cy + 0.2, cz1 - 0.15, sx * (W / 2 - 0.12), cy + 1.55, cz1 - 0.15, 10); cyl(g, 0.07, 0.07, 0.03, blk, sx * (W / 2 - 0.12), cy + 1.57, cz1 - 0.15, 10); }
      tube(g, 0.04, blow, -0.5, base + 0.15, front + 0.18, 0.5, base + 0.15, front + 0.18, 8); for (const sx of [-1, 1]) tube(g, 0.04, blow, sx * 0.5, base + 0.15, front + 0.18, sx * 0.5, base + 0.7, front + 0.12, 8); // push bar
      box(g, 1.1, 0.08, 0.12, blk, 0, cy + ch + 0.05, cz0 - 0.3); for (let i = 0; i < 6; i++) lights.push(box(g, 0.12, 0.06, 0.02, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 }), -0.47 + i * 0.19, cy + ch + 0.05, cz0 - 0.24, false));
    }
    seat.set(-0.45, cy + 0.42, cz0 - 1.3);
    // bed
    const bedZ0 = cabEnd - 0.05, bedZ1 = -L / 2 + 0.1, bl = bedZ0 - bedZ1;
    box(g, W, 0.12, bl, P, 0, base + 0.22, (bedZ0 + bedZ1) / 2);
    for (const sx of [-1, 1]) box(g, 0.1, 0.58, bl, P, sx * (W / 2 - 0.05), base + 0.55, (bedZ0 + bedZ1) / 2);
    box(g, W, 0.58, 0.1, P, 0, base + 0.55, bedZ1 + 0.05);
    // bumpers, grille, lights
    if (big) { box(g, W + 0.1, 0.3, 0.24, chrome, 0, base + 0.08, front + 0.08); box(g, W * 0.5, 0.1, 0.2, dark, 0, base - 0.1, front + 0.06); box(g, W + 0.06, 0.24, 0.2, chrome, 0, base + 0.05, -L / 2); box(g, 0.3, 0.12, 0.3, dark, 0, base - 0.02, -L / 2 - 0.1); /* hitch receiver */ }
    else if (def.trim === 'hd') { box(g, W + 0.08, 0.3, 0.24, mat(0x1c1c1c, 0.6, 0.3), 0, base + 0.08, front + 0.06); box(g, W + 0.06, 0.22, 0.2, mat(0x1c1c1c, 0.6, 0.3), 0, base + 0.05, -L / 2); }
    else { box(g, W + 0.06, 0.22, 0.2, chrome, 0, base + 0.05, front + 0.05); box(g, W + 0.06, 0.2, 0.18, chrome, 0, base + 0.05, -L / 2); }
    for (const sx of [-1, 1]) { if (!big) { const hl = box(g, 0.3, 0.16, 0.05, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 }), sx * (W / 2 - 0.25), base + 0.6, front + 0.02, false); lights.push(hl); } const tl = box(g, 0.12, 0.32, 0.04, new THREE.MeshStandardMaterial({ color: 0x8a1010, emissive: 0xff2010, emissiveIntensity: 0.15 }), sx * (W / 2 - 0.08), base + 0.62, -L / 2 - 0.02, false); }
    // fender flares + wheels
    const wz = def.wb / 2;
    const rimStyle = def.trim === 'hd' ? 'black' : def.trim === 'old' ? 'steel' : 'alloy', tw = def.trim === 'hd' ? 0.34 : 0.3;
    for (const sz of [1, -1]) for (const sx of [-1, 1]) wheels.push(wheel(g, r, tw, sx * (W / 2 - 0.12), r, sz * wz - (sz > 0 ? -0.1 : 0.2), rimStyle));
    truckDetails(g, def, { P, dark, chrome, L, W, r, base, big, front, hoodLen, cy, ch, cz0, cz1, bedZ0, bedZ1, wf: wz + 0.1, wr: -wz - 0.2 });
    lightZ = front;
  } else if (def.type === 'sxs' && def.style === 'rail') {
    // sand rail: open chrome-moly tube frame, bucket seats, rear-mounted engine, big paddle tyres, nose cone
    const r = def.wheel, W = def.W, L = def.L, wz = def.wb / 2; const base = r + 0.12; const tm = mat(def.cage ?? 0x1a1a1c, 0.4, 0.6), chromeT = mat(0xc8ccd0, 0.25, 0.9), seatM = mat(0x16161a, 0.9);
    for (const s2 of [-1, 1]) { // main rails, hoops, braces
      tube(g, 0.032, tm, s2 * 0.42, base, wz + 0.1, s2 * 0.42, base, -wz + 0.1); tube(g, 0.028, tm, s2 * 0.42, base + 0.02, wz + 0.1, s2 * 0.3, base + 0.55, wz - 0.25);
      tube(g, 0.032, tm, s2 * 0.4, base, -0.05, s2 * 0.36, base + 1.05, -0.25); tube(g, 0.032, tm, s2 * 0.36, base + 1.05, -0.25, s2 * 0.34, base + 1.0, 0.55); tube(g, 0.03, tm, s2 * 0.34, base + 1.0, 0.55, s2 * 0.3, base + 0.55, wz - 0.25);
      tube(g, 0.03, tm, s2 * 0.4, base, -0.25, s2 * 0.3, base + 0.8, -wz + 0.05); tube(g, 0.026, chromeT, s2 * 0.3, base + 0.8, -wz + 0.05, s2 * 0.3, base + 0.3, -wz - 0.2);
    }
    tube(g, 0.032, tm, -0.36, base + 1.05, -0.25, 0.36, base + 1.05, -0.25); tube(g, 0.028, tm, -0.34, base + 1.0, 0.55, 0.34, base + 1.0, 0.55); tube(g, 0.026, tm, -0.3, base + 0.55, wz - 0.25, 0.3, base + 0.55, wz - 0.25);
    tube(g, 0.022, tm, -0.36, base + 0.7, -0.2, 0.36, base + 0.7, -0.2); // harness bar
    box(g, 0.7, 0.05, 2.0, mat(0x2a2a2e, 0.6, 0.5), 0, base - 0.08, 0.1); // belly pan
    box(g, 0.62, 0.24, 0.9, P, 0, base + 0.3, wz + 0.15).rotation.x = 0.18; // nose cone
    box(g, 0.5, 0.12, 0.3, P, 0, base + 0.48, wz - 0.28).rotation.x = -0.1; // cowl
    for (const sx of [-0.32, 0.32]) { box(g, 0.44, 0.1, 0.5, seatM, sx, base + 0.3, -0.1); box(g, 0.44, 0.6, 0.12, seatM, sx, base + 0.62, -0.38).rotation.x = -0.12; }
    box(g, 0.3, 0.3, 0.55, mat(0x4a4c50, 0.5, 0.6), 0, base + 0.15, -wz + 0.15); // exposed engine
    for (let i = 0; i < 4; i++) cyl(g, 0.06, 0.06, 0.1, mat(0x888b90, 0.4, 0.7), -0.14 + (i % 2) * 0.28, base + 0.38, -wz + 0.0 - Math.floor(i / 2) * 0.22, 8); // cylinder heads
    tube(g, 0.04, chromeT, 0.1, base + 0.05, -wz - 0.1, 0.12, base + 0.1, -wz - 0.75); tube(g, 0.045, chromeT, 0.12, base + 0.1, -wz - 0.75, 0.12, base + 0.1, -wz - 0.9); // pipe
    const sw = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 16), mat(0x111111)); sw.position.set(-0.32, base + 0.78, 0.18); sw.rotation.x = 1.1; g.add(sw);
    tube(g, 0.006, mat(0x111111), 0.3, base + 0.8, -wz + 0.05, 0.3, base + 2.1, -wz - 0.05, 5); box(g, 0.34, 0.22, 0.008, mat(0xf26a1a, 0.7), 0.3, base + 2.0, -wz - 0.2, false); // safety flag
    for (const sx of [-1, 1]) { const hl = box(g, 0.18, 0.1, 0.04, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 }), sx * 0.2, base + 0.36, wz + 0.58, false); lights.push(hl); }
    for (const sz of [1, -1]) for (const sx of [-1, 1]) { tube(g, 0.016, tm, sx * 0.42, base, sz * wz * 0.8, sx * (W / 2 - 0.2), r, sz * wz); tube(g, 0.016, tm, sx * 0.42, base + 0.3, sz * wz * 0.8, sx * (W / 2 - 0.2), r + 0.25, sz * wz); }
    // ---- upgrades: paddle tyres, long-travel coilovers, roof light bar, rear wing, turbo + headers, tube bumper, LED headlights, harnesses
    const black = mat(0x0c0c0e, 0.6, 0.4), led = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 }), spr = mat(0xe8c020, 0.4, 0.5);
    for (const sz of [1, -1]) for (const sx of [-1, 1]) { const w = wheel(g, r, sz > 0 ? 0.22 : 0.46, sx * (W / 2 - 0.12), r, sz * wz, 'black'); wheels.push(w);
      if (sz < 0) for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, pd = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.07), black); pd.position.set(0, Math.cos(a) * (r + 0.015), Math.sin(a) * (r + 0.015)); pd.rotation.x = a; pd.castShadow = true; w.spin.add(pd); } // paddle scoops
      tube(g, 0.032, spr, sx * 0.34, base + 0.5, sz * wz * 0.85, sx * (W / 2 - 0.3), r + 0.5, sz * wz, 8); cyl(g, 0.05, 0.05, 0.3, spr, sx * (W / 2 - 0.32), r + 0.4, sz * wz, 10).rotation.z = 0.5; } // coilover shocks
    box(g, 0.95, 0.08, 0.1, black, 0, base + 1.12, 0.58); for (let i = 0; i < 6; i++) lights.push(box(g, 0.1, 0.06, 0.02, led, -0.4 + i * 0.16, base + 1.12, 0.64, false)); // roof light bar
    for (const sx of [-1, 1]) { lights.push(box(g, 0.12, 0.12, 0.04, led, sx * 0.3, base + 0.34, wz + 0.62, false)); tube(g, 0.022, tm, sx * 0.3, base + 0.1, wz + 0.45, sx * 0.3, base + 0.1, wz + 0.78); } tube(g, 0.026, tm, -0.3, base + 0.1, wz + 0.78, 0.3, base + 0.1, wz + 0.78); // front tube bumper
    tube(g, 0.02, tm, -0.3, base + 0.1, wz + 0.45, -0.3, base + 0.35, wz + 0.7, 6); tube(g, 0.02, tm, 0.3, base + 0.1, wz + 0.45, 0.3, base + 0.35, wz + 0.7, 6);
    const hdr = mat(0xc8c8cc, 0.2, 0.95); for (let i = 0; i < 4; i++) tube(g, 0.026, hdr, -0.14 + (i % 2) * 0.28, base + 0.36, -wz - 0.1 - Math.floor(i / 2) * 0.2, i % 2 ? 0.2 : -0.2, base + 0.12, -wz - 0.4, 8); // headers
    cyl(g, 0.1, 0.1, 0.16, mat(0xc4c6ca, 0.2, 0.95), 0.28, base + 0.42, -wz - 0.2, 14).rotation.z = Math.PI / 2; cyl(g, 0.075, 0.075, 0.08, black, 0.4, base + 0.42, -wz - 0.2, 14).rotation.z = Math.PI / 2; // turbo
    for (const sx of [-1, 1]) { tube(g, 0.03, tm, sx * 0.3, base + 0.75, -wz - 0.05, sx * 0.3, base + 1.0, -wz - 0.4, 6); box(g, 0.03, 0.2, 0.55, P, sx * 0.55, base + 1.05, -wz - 0.5); } box(g, 1.1, 0.03, 0.5, P, 0, base + 1.06, -wz - 0.5).rotation.x = -0.1; // rear wing + end plates
    for (const sx of [-0.32, 0.32]) { box(g, 0.05, 0.4, 0.04, mat(0xd02020, 0.6), sx - 0.17, base + 0.62, -0.3, false); box(g, 0.05, 0.4, 0.04, mat(0xd02020, 0.6), sx + 0.17, base + 0.62, -0.3, false); } // harness straps
    box(g, 0.5, 0.03, 0.3, mat(0xe8772e, 0.5), 0, base + 0.5, wz - 0.1); for (const sx of [-1, 1]) box(g, 0.02, 0.04, 2.2, mat(def.two ?? 0xf0f0f0, 0.4), sx * 0.44, base + 0.08, 0, false); // dash + side stripes
    seat.set(-0.32, base + 0.85, -0.05);
  } else if (def.type === 'atv' || def.type === 'sxs') {
    const r = def.wheel, W = def.W, L = def.L, sxs = def.type === 'sxs'; const base = r + 0.15;
    if (!sxs) { atvModel(g, def, { P, lights, steer }); seat.set(0, base + 1.25, -0.15); }
    else {
      box(g, W - 0.35, 0.22, L - 0.4, dark, 0, base, 0);
      box(g, W, 0.3, 1.0, P, 0, base + 0.35, L / 2 - 0.55); // hood
      box(g, W, 0.55, 0.9, P, 0, base + 0.5, -L / 2 + 0.5); // bed
      for (const sx of [-0.35, 0.35]) { box(g, 0.48, 0.12, 0.5, mat(0x1a1a1a, 0.95), sx, base + 0.45, 0.0); box(g, 0.48, 0.55, 0.1, mat(0x1a1a1a, 0.95), sx, base + 0.75, -0.25); }
      const tube = mat(0x1a1a1a, 0.4, 0.6); const cy = base + 1.55;
      for (const sx of [-1, 1]) { const a = cyl(g, 0.03, 0.03, 1.4, tube, sx * (W / 2 - 0.05), base + 0.85, 0.55, 6); a.rotation.x = -0.35; cyl(g, 0.03, 0.03, 1.2, tube, sx * (W / 2 - 0.05), base + 0.95, -0.45, 6); const top = cyl(g, 0.03, 0.03, 1.1, tube, sx * (W / 2 - 0.05), cy, 0.05, 6); top.rotation.x = Math.PI / 2; }
      box(g, W, 0.04, 1.1, P, 0, cy + 0.03, 0.05);
      box(g, W - 0.2, 0.2, 0.3, mat(0x22201e, 0.8), 0, base + 0.75, 0.6);
      const sw = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 6, 16), mat(0x111111)); sw.position.set(-0.35, base + 0.95, 0.42); sw.rotation.x = 1.1; g.add(sw);
      for (const sx of [-1, 1]) { const hl = box(g, 0.2, 0.1, 0.04, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 }), sx * 0.45, base + 0.42, L / 2 - 0.03, false); lights.push(hl); }
      seat.set(-0.35, base + 1.15, -0.05);
    }
    for (const sz of [1, -1]) for (const sx of [-1, 1]) wheels.push(wheel(g, r, sxs ? 0.26 : 0.3, sx * (W / 2 - 0.12), r, sz * def.wb / 2, 'black'));
  } else if (def.type === 'bike') {
    if (def.style === 'cruiser') { cruiserModel(g, def, { P, lights, steer, wheels }); seat.set(0, def.wheel + 1.22, -0.5); } else { bikeModel(g, def, { P, lights, steer, wheels }); seat.set(0, def.wheel + 1.35, -0.3); }
  } else if (def.type === 'sled') {
    sledModel(g, def, { P, lights, steer }); seat.set(0, 1.4, def.style === 'util' ? -0.55 : -0.35);
  } else if (false) {
    box(g, 0.9, 0.35, 1.3, P, 0, 0.55, 0.9); box(g, 0.8, 0.25, 0.5, P, 0, 0.75, 0.4); // hood
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.35), glassM); ws.position.set(0, 1.0, 0.45); ws.rotation.x = -0.5; g.add(ws);
    box(g, 0.42, 0.14, 1.1, mat(0x1a1a1a, 0.95), 0, 0.72, -0.45); box(g, 0.55, 0.4, 1.9, dark, 0, 0.3, -0.5); // seat + tunnel/track
    for (const sx of [-1, 1]) { const ski = box(g, 0.14, 0.04, 1.1, dark, sx * 0.48, 0.05, 1.2); const st = box(g, 0.04, 0.4, 0.04, dark, sx * 0.48, 0.25, 1.1); }
    box(g, 0.75, 0.035, 0.035, chrome, 0, 1.05, 0.25);
    const hl = box(g, 0.3, 0.1, 0.05, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 }), 0, 0.6, 1.56, false); lights.push(hl);
    seat.set(0, 1.4, -0.35);
  } else if (def.type === 'boat') {
    const b = boatModel(def, P); g.add(b.g); seat.copy(b.seat); if (b.paddle) steer.push(b.paddle);
  } else if (def.type === 'horse') {
    const h = buildQuadruped({ kind: 'horse', coat: def.coat }); markAnimal(h);
    g.add(h); g.userData.horse = h;
    const r = h.userData.rig; const sad = new THREE.Group(); r.body.add(sad); sad.visible = false; g.userData.saddle = sad;
    const top = r.info.back, lea = mat(0x6a3a1a, 0.55), dark = mat(0x4a2812, 0.6), wool = mat(0x8a2a22, 0.9);
    const wrap = (ry, rx, len, z, m, y = 0) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, len, 20, 1, true, -1.5, 3).rotateX(Math.PI / 2).rotateZ(Math.PI), m); q.material.side = THREE.DoubleSide; q.scale.set(rx, ry, 1); q.position.set(0, top - ry + y, z); sad.add(q); return q; };
    wrap(r.G * 1.02, r.W * 1.06, 0.82, 0.02, wool, 0.018); wrap(r.G * 0.8, r.W * 1.09, 0.52, 0.03, lea, 0.045); // blanket, saddle skirt
    const st = (g2, x, y, z, sx, sy, sz, m, rx = 0) => { const q = new THREE.Mesh(g2, m); q.position.set(x, y, z); q.scale.set(sx, sy, sz); q.rotation.x = rx; sad.add(q); }, bl = new THREE.SphereGeometry(1, 14, 10), cyl = new THREE.CylinderGeometry(1, 1, 1, 10);
    st(bl, 0, top + 0.055, 0.02, 0.17, 0.05, 0.24, dark); st(bl, 0, top + 0.12, -0.23, 0.18, 0.09, 0.05, lea, -0.3); st(bl, 0, top + 0.1, 0.25, 0.13, 0.07, 0.05, lea, 0.3); st(cyl, 0, top + 0.18, 0.27, 0.018, 0.09, 0.018, lea, 0.25); st(bl, 0, top + 0.225, 0.283, 0.035, 0.016, 0.035, lea, 0.25); // seat, cantle, pommel and horn
    for (const sx of [-1, 1]) { st(cyl, sx * r.W * 1.08, top - r.G * 1.05, 0.08, 0.035, r.G * 1.1, 0.012, lea); st(new THREE.TorusGeometry(0.06, 0.012, 6, 14), sx * r.W * 1.1, top - r.G * 1.72, 0.08, 1, 1, 2.6, dark); } // fenders and stirrups
    seat.set(0, 2.35, 0.0);
  }
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  if (def.type !== 'horse') { const skip = [...wheels.map((w) => w.steerG), ...steer]; mergeChildren(g, skip); for (const s of steer) mergeChildren(s, wheels.map((w) => w.steerG)); for (const w of wheels) mergeChildren(w.spin); // fewer draw calls
    mergeRig(g, { own: [P, ...lights.map((l) => l.material)], key: def }); }
  return { g, wheels, lights, seat, paintMat: P, lightZ, steer };
}

let UID = 1;
// ------------------------------------------------------------------ vehicle instance
const DECK = { skiff: 0.42, skiff_big: 0.42, offshore: 0.95, yacht: 1.62 }; // deck height above the waterline, for walking on parked boats
export class Vehicle {
  constructor(game, kind, opts = {}) {
    this.game = game; this.kind = kind; this.def = VEHICLES[kind]; this.uid = opts.uid || UID++; UID = Math.max(UID, this.uid + 1);
    this.paint = opts.paint ?? this.def.color; this.acc = opts.acc || {}; this.owned = !!opts.owned; this.display = !!opts.display; this.test = !!opts.test;
    const m = buildModel(this.def, this.paint); this.model = m.g; this.wheels = m.wheels; this.steerParts = m.steer || []; this.lightMeshes = m.lights; this.seat = m.seat; this.paintMat = m.paintMat;
    game.scene.add(this.model);
    this.pos = new THREE.Vector3(); this.yaw = opts.yaw || 0; this.speed = 0; this.steerA = 0; this.rpm = 0; this.gear = 1; this.mGear = 0; this.mRpm = 0; this.pitch = 0; this.roll = 0; this.vy = 0; this.suspY = 0;
    this.fuel = opts.fuel ?? this.def.fuelCap * (this.owned ? 1 : 0.6); this.cond = opts.cond ?? 100; this.on = false; this.lights = false; this.radioOn = this.def.type !== 'boat'; this.odo = opts.odo || 0;
    this.hunger = opts.hunger ?? 80; this.happy = opts.happy ?? 70; this.saddled = !!opts.saddled; this.hst = {}; this.stuck = 0;
    this.cargo = new Container('veh_' + this.uid, Math.round(this.def.cargo * (this.acc.rack ? 1.3 : 1)), this.def.name + ' cargo'); this.cargo.vehicleCooler = !!this.acc.cooler;
    if (opts.cargo) this.cargo.load(opts.cargo);
    if (this.def.type === 'horse') this.model.userData.saddle.visible = this.saddled;
    this.engine = null; this.col = null;
    if (opts.pos) this.place(opts.pos, this.yaw);
    this.rider = null;
    this.register();
  }
  get isHorse() { return this.def.type === 'horse'; }
  // manual gearbox (snowmobiles keep their CVT, horses have legs)
  get canManual() { return !this.isHorse && this.def.type !== 'sled' && this.def.type !== 'boat'; }
  get isBoat() { return this.def.type === 'boat'; }
  get manual() { return this.canManual && !!this.game.settings.manual; }
  gearTops() { const t = this.def.top; return [0, t * 0.22, t * 0.4, t * 0.6, t * 0.8, t]; }
  fitGear() { if (Math.abs(this.speed) < 1) return 0; if (this.speed < 0) return -1; const tops = this.gearTops(); for (let i = 1; i <= 5; i++) if (this.speed < tops[i] * 0.92) return i; return 5; }
  shift(dir) {
    const g = this.game; const ng = (this.mGear || 0) + dir; if (ng > 5 || ng < -1) return;
    if (ng === -1 && this.speed > 1) { g.audio?.crash(0.12, this.pos); g.ui.note('Grrrind! Stop before you shift into reverse.', 'bad'); return; }
    if (ng > 0 && dir < 0 && this.speed > this.gearTops()[ng] * 1.15) { this.cond = Math.max(Math.min(8, this.cond), this.cond - 2); g.ui.note('Over-revved! You\'re going too fast for that gear.', 'bad'); }
    this.mGear = ng; this.lug = 0; g.audio?.click();
  }
  place(p, yaw = this.yaw) {
    const T = this.game.terrain; let y = this.game.physics.groundHeight(p.x, p.z, (p.y || 0) + 3);
    if (this.isBoat) { const wl = T.waterLevelAt(p.x, p.z); y = wl > -1e8 && T.rawDepth(p.x, p.z) > this.def.draft ? wl : y + this.def.draft * 0.8; this.vel = { x: 0, z: 0 }; this.speed = 0; }
    this.pos.set(p.x, y, p.z); this.yaw = yaw; this.syncModel(0); this.park();
  }
  // a parked boat with a deck can be walked on: the hull is solid up to the deck, and the deck itself is a floor
  park() { this.unpark(); const d = this.def, dk = this.isBoat ? DECK[d.style] : 0; this.col = this.game.physics.addBox({ x: this.pos.x, z: this.pos.z, hx: d.W / 2, hz: d.L / 2, rot: this.yaw, y0: this.pos.y - 0.5, y1: dk ? this.pos.y + dk - 0.12 : this.pos.y + 2.2, tag: 'vehicle' }); this.col.vehicle = this; if (dk) this.floor = this.game.physics.addFloor({ x: this.pos.x, z: this.pos.z, hx: d.W / 2 * 0.82, hz: d.L / 2 * 0.86, rot: this.yaw, top: this.pos.y + dk, tag: 'boatdeck' }); }
  unpark() { if (this.col) { this.game.physics.remove(this.col); this.col = null; } if (this.floor) { this.game.physics.removeFloor(this.floor); this.floor = null; } }
  register() {
    const g = this.game;
    g.interact.add(this.model, {
      prompt: () => {
        if (this.display) return `${this.def.name} · ${fmtMoney(this.def.price)}  [E] inspect`;
        if (this.test) return `Test drive: ${this.def.name} [E]`;
        if (!this.owned) return null;
        if (this.isHorse) return `${this.def.name.split(',')[1]?.trim() || 'Horse'}: ${this.saddled || g.inventory.has('saddle') ? 'ride' : 'needs a saddle'} [E] · care & saddlebags [G]`;
        if (this.isBoat) return `${this.def.name}: board [E] · cargo${this.def.fuelCap ? ' & fuel' : ''} [G]`;
        return `${this.def.name}: drive [E] · cargo & fuel [G]`;
      },
      action: () => { if (this.display) g.vehicles.openInspect(this); else g.vehicles.enter(this); },
      alt: () => { if (this.owned) g.vehicles.openCargo(this); }, range: 3.4, size: Math.max(2.5, this.def.L * 0.6),
    });
  }
  setPaint(c) { this.paint = c; this.paintMat.color.setHex(c); }
  remove() { const g = this.game; this.unpark(); g.interact.remove(this.model); g.scene.remove(this.model); this.engine?.stop(); this.engine = null; }

  // --------------------------------------------- driving physics
  drive(dt, ctrl) {
    if (this.def.type === 'boat') return driveBoat(this, dt, ctrl);
    const g = this.game, T = g.terrain, d = this.def;
    const surf = T.surfaceAt(this.pos.x, this.pos.z); const depth = T.waterDepth(this.pos.x, this.pos.z);
    let grip = { paved: 1.0, gravel: 0.82, grass: 0.78, forest: 0.68, rock: 0.75, mud: 0.45, snow: 0.55, water: 0.5, sand: 0.6 }[surf] ?? 0.7;
    if (d.sand && surf === 'sand') grip = 1.0; // paddle tyres float on dunes
    if (d.fourx || this.acc.winch) grip = Math.min(1.05, grip + (surf === 'mud' || surf === 'snow' ? 0.3 : 0.1));
    if (d.type === 'sled') grip = surf === 'snow' || T.groundSnow > 0.35 ? 1.0 : surf === 'mud' || surf === 'grass' ? 0.25 : 0.12;
    if (this.isHorse) grip = surf === 'mud' ? 0.6 : 1;
    grip *= d.grip;
    const dm = !!(d.drift && this.driftMode && !this.isHorse); // drift mode: the car slides, the velocity lags behind where it points
    const clear = d.clear + (this.acc.lift ? 0.3 : 0);
    const flooded = depth > clear + 0.25 && !this.isHorse;
    if (flooded && this.on) { this.on = false; g.ui.note('Engine flooded! The water was too deep.', 'bad'); g.audio?.splash(this.pos); this.cond = Math.max(Math.min(8, this.cond), this.cond - 15); }
    const canRun = this.isHorse ? this.hunger > 0 : this.on && this.fuel > 0 && this.cond > 5;
    // forward direction & slope
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const hF = T.heightAt(this.pos.x + fx * d.wb / 2, this.pos.z + fz * d.wb / 2), hB = T.heightAt(this.pos.x - fx * d.wb / 2, this.pos.z - fz * d.wb / 2);
    const slope = (hF - hB) / d.wb;
    // longitudinal
    let thr = ctrl.throttle, brk = ctrl.brake;
    let acc = 0;
    if (this.isHorse) {
      const gaitTop = ctrl.sprint && this.hunger > 15 ? d.top : ctrl.walk ? 1.6 : 6.5;
      const want = thr > 0 ? gaitTop : brk > 0 ? -1.4 : 0;
      acc = (want - this.speed) * (want === 0 ? 3 : 1.6);
    } else {
      const mass = d.mass + this.cargo.weight(); const pw = d.power * 1000 * (0.4 + this.cond / 166);
      if (this.manual) {
        // manual gearbox: each gear has a top speed (rev limiter), tall gears bog from a stop, lifting off engine-brakes
        const gr = this.mGear; this.mRpm = 0;
        if (gr !== 0) {
          const dir = gr > 0 ? 1 : -1, top = gr > 0 ? this.gearTops()[gr] : 6, v = this.speed * dir;
          const rpm = clamp(v / top, 0, 1.3); this.mRpm = rpm;
          if (canRun && thr > 0) {
            const tq = rpm >= 1 ? 0 : Math.abs(gr) === 1 ? 1 : rpm < 0.25 ? 0.25 + rpm * 3 : 1;
            const f = Math.min(pw / Math.max(3, Math.abs(this.speed)), mass * 9.8 * grip * 0.9) * tq; acc += dir * f / mass * thr;
          }
          if (v > top) acc -= dir * (v - top) * 4; // bouncing off the limiter
          if (canRun && thr === 0 && v > 0.5) acc -= dir * (0.5 + 1.5 * Math.min(1.2, rpm)) * (6 - Math.min(5, Math.abs(gr))) / 5;
          // trying to pull away in 3rd or higher: it lugs, shudders, and stalls
          if (canRun && Math.abs(gr) >= 3 && thr > 0 && v < 1.5) { this.lug = (this.lug || 0) + dt; if (this.lug > 1.3) { this.on = false; this.lug = 0; g.audio?.crash(0.15, this.pos); g.ui.note(`Stalled! ${gr}${gr === 3 ? 'rd' : 'th'} gear is too tall to pull away in. Shift down to 1st (Q) and press R to restart.`, 'bad'); } } else this.lug = 0;
        }
        if (brk > 0) { if (Math.abs(this.speed) > 0.4) acc -= Math.sign(this.speed) * 9 * grip * brk; else { this.speed = 0; } }
      } else {
      if (canRun && thr > 0) { const f = Math.min(pw / Math.max(3, Math.abs(this.speed)), mass * 9.8 * grip * 0.9); acc += f / mass * thr; }
      if (brk > 0) { if (this.speed > 0.6) acc -= 9 * grip * brk; else if (canRun) acc -= 3.5 * brk * (this.speed > -6 ? 1 : 0); }
      }
      if (ctrl.hand) acc -= Math.sign(this.speed) * Math.min(Math.abs(this.speed) / dt, 7 * grip) * (dm ? 0.18 : 1);
      acc -= 9.8 * slope * 0.95;
      acc -= Math.sign(this.speed) * (0.012 * (d.slick || 1) * this.speed * this.speed + (surf === 'mud' ? 2.2 : surf === 'snow' && d.type !== 'sled' ? 1.2 : surf === 'forest' ? 0.6 : 0.25));
      if (depth > 0.2) acc -= this.speed * depth * 1.8;
      if (!canRun && Math.abs(this.speed) < 0.3 && Math.abs(slope) < 0.08) { this.speed = 0; acc = 0; }
    }
    this.speed += acc * dt;
    this.speed = clamp(this.speed, -8, d.top * (this.isHorse ? 1 : (0.7 + this.cond / 330)));
    if (Math.abs(this.speed) < 0.05 && thr === 0) this.speed = 0;
    // steering
    const maxSt = d.steer * (1 - clamp(Math.abs(this.speed) / (d.top * 1.4), 0, 0.7)) * (dm ? 1.45 : 1);
    this.steerA = damp(this.steerA, ctrl.steer * maxSt, 6, dt);
    const yawRate = this.speed / d.wb * Math.tan(this.steerA) * (0.55 + grip * 0.45) * (dm ? 1.4 : 1);
    this.yaw += yawRate * dt;
    // integrate position
    const prev = this.pos.clone();
    let mvx = Math.sin(this.yaw) * this.speed, mvz = Math.cos(this.yaw) * this.speed;
    if (dm) { // the velocity vector chases the heading: low rate = long slide. Handbrake or throttle-in-a-turn breaks the rear loose.
      const dv = this.dv || (this.dv = { x: mvx, z: mvz }); const sp = Math.hypot(dv.x, dv.z);
      let rate = 3.2; if (ctrl.hand) rate = 0.28; else if (thr > 0.4 && Math.abs(ctrl.steer) > 0.2 && sp > 9) rate = 0.85;
      rate *= clamp(grip, 0.35, 1); const kk = 1 - Math.exp(-rate * dt); dv.x += (mvx - dv.x) * kk; dv.z += (mvz - dv.z) * kk; mvx = dv.x; mvz = dv.z;
      const latV = dv.x * Math.cos(this.yaw) - dv.z * Math.sin(this.yaw); this.slip = Math.abs(latV); this.speed -= Math.sign(this.speed) * this.slip * 0.3 * dt;
    } else { this.dv = null; this.slip = 0; }
    this.pos.x += mvx * dt; this.pos.z += mvz * dt;
    // collisions: two circles (front/rear)
    let hitSp = 0;
    for (const s of [1, -1]) {
      const off = s * Math.max(0, d.L / 2 - d.W / 2);
      const c = new THREE.Vector3(this.pos.x + Math.sin(this.yaw) * off, this.pos.y, this.pos.z + Math.cos(this.yaw) * off);
      const before = c.clone(); const hit = g.physics.resolve(c, d.W / 2, 1.6, { ignore: this.col });
      if (hit) { const dx = c.x - before.x, dz = c.z - before.z; this.pos.x += dx; this.pos.z += dz; const n = Math.hypot(dx, dz) || 1; const vn = Math.abs((Math.sin(this.yaw) * dx + Math.cos(this.yaw) * dz) / n); hitSp = Math.max(hitSp, Math.abs(this.speed) * vn); }
    }
    if (hitSp > 0.5) {
      if (hitSp > 6) { const dmg = (hitSp - 6) * 3.5; this.cond = Math.max(12, this.cond - dmg); g.audio?.crash(clamp(hitSp / 20, 0.2, 1.2), this.pos); if (hitSp > 16 && !d.cab) g.survival?.damage((hitSp - 16) * 5, 'crash'); else if (hitSp > 22) g.survival?.damage((hitSp - 22) * 4, 'crash'); }
      this.speed *= hitSp > 3 ? -0.15 : 0.4; this.dv = null;
    }
    if (!this.game.regions?.clampPos(this.pos, 15)) { const half = T.half - 15; this.pos.x = clamp(this.pos.x, -half, half); this.pos.z = clamp(this.pos.z, -half, half); }
    // vertical: follow ground with suspension
    const gh = g.physics.groundHeight(this.pos.x, this.pos.z, this.pos.y + 1.2);
    const gf = g.physics.lastFloor, rampF = gf && gf.tag === 'ramp' ? gf : null; // jump ramps (world/mxtrack.js)
    const swim = T.waterLevelAt(this.pos.x, this.pos.z); const floor = this.isHorse && swim > -1e8 ? Math.max(gh, swim - 1.1) : gh;
    if (this.pos.y > floor + 0.05) { this.vy -= 18 * dt; this.pos.y += this.vy * dt; if (this.pos.y < floor) { if (this.vy < -8 && !rampF) { this.cond = Math.max(12, this.cond - (-this.vy - 8) * 2); g.audio?.crash(0.4, this.pos); } this.pos.y = floor; this.vy = 0; } }
    else { const climb = (floor - this.pos.y) / dt; this.pos.y = floor; this.vy = Math.min(climb, 6) * 0.3; if (rampF) { const up = rampF.slope * (fx * rampF.dx + fz * rampF.dz) * this.speed; this.rampPitch = Math.atan(rampF.slope * (fx * rampF.dx + fz * rampF.dz)); if (up > 0.5) this.vy = Math.min(up * 0.9, 9); } }
    // pitch / roll from wheel samples
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const hL = T.heightAt(this.pos.x - rx * d.W / 2, this.pos.z - rz * d.W / 2), hR = T.heightAt(this.pos.x + rx * d.W / 2, this.pos.z + rz * d.W / 2);
    const onFloor = g.physics.groundHeight(this.pos.x, this.pos.z, this.pos.y + 1) > T.heightAt(this.pos.x, this.pos.z) + 0.1;
    this.pitch = damp(this.pitch, rampF ? -(this.rampPitch || 0) : onFloor ? 0 : -Math.atan(slope), 8, dt); this.roll = damp(this.roll, onFloor ? 0 : Math.atan((hR - hL) / d.W) + (d.type === 'bike' ? -this.steerA * clamp(this.speed / 10, 0, 1) * 0.9 : 0), 8, dt);
    // fuel and odometer
    const dist = prev.distanceTo(this.pos); this.odo += dist;
    if (!this.isHorse && this.on) this.fuel = Math.max(0, this.fuel - (dist / 1000) * d.burn / 100 * (0.7 + thr * 0.6) * 6 - dt * 0.0006 * d.burn);
    if (!this.isHorse && this.on && this.fuel <= 0) { this.on = false; g.ui.note('Out of fuel!', 'bad'); }
    if (this.isHorse) { this.hunger = Math.max(0, this.hunger - dt * (0.002 + Math.abs(this.speed) * 0.0012)); }
    // engine sound
    if (!this.isHorse) {
      let tRpm;
      if (this.manual) { this.gear = this.mGear; tRpm = !this.on ? 0 : this.mGear === 0 ? 0.15 + thr * 0.8 : clamp(0.15 + this.mRpm * 0.85 + (this.mRpm < 0.1 ? thr * 0.1 : 0), 0, 1.08); }
      else {
        const gearTop = [0, 8, 15, 23, 32, 42, 60]; let gr = 1; while (gr < 6 && Math.abs(this.speed) > gearTop[gr]) gr++; this.gear = this.speed < -0.2 ? -1 : gr;
        const lo = gearTop[gr - 1], hi = gearTop[gr]; tRpm = this.on ? clamp((Math.abs(this.speed) - lo) / (hi - lo), 0, 1) * 0.8 + 0.15 + thr * 0.12 : 0;
      }
      this.rpm = damp(this.rpm, tRpm, 6, dt);
      if (!this.engine && g.audio?.ready && d.engine) this.engine = g.audio.makeEngine(d.engine);
      this.engine?.set(this.rpm, thr, this.on);
    } else {
      this.gait = Math.abs(this.speed) > 9 ? 'gallop' : Math.abs(this.speed) > 3.5 ? 'trot' : Math.abs(this.speed) > 0.3 ? 'walk' : 'stand';
      this._hoofT = (this._hoofT || 0) - dt * Math.abs(this.speed);
      if (this._hoofT <= 0 && Math.abs(this.speed) > 0.3) { this._hoofT = this.gait === 'gallop' ? 1.6 : 0.9; g.audio?.animal('hoof', this.pos, 0.4); }
    }
    this.stuck = Math.abs(this.speed) < 0.3 && thr > 0 && canRun ? this.stuck + dt : 0;
    this.syncModel(dt);
  }
  syncModel(dt) {
    const m = this.model; m.position.copy(this.pos); m.rotation.set(0, 0, 0); m.rotation.order = 'YXZ'; m.rotation.y = this.yaw; m.rotation.x = this.pitch; m.rotation.z = -this.roll;
    for (const w of this.wheels) { w.spin.rotation.x += (this.speed / w.r) * dt; if (w.front) w.steerG.rotation.y = this.steerA; } for (const sp of this.steerParts) sp.rotation.y = this.steerA * (sp.userData.k ?? 1);
    for (const l of this.lightMeshes) l.material.emissiveIntensity = this.lights ? 3 : 0;
    if (this.isBoat) { const pd = m.userData.paddle || this.steerParts[0]; if (pd) { const act = this.game.player.vehicle === this && (this.game.input.down('KeyW') || this.game.input.down('KeyS')); const ph = (this.stroke || 0) * Math.PI * 2; pd.rotation.y = act ? Math.sin(ph) * 0.5 : 0; pd.rotation.z = act ? Math.cos(ph) * 0.32 : 0; } }
    if (this.isHorse) { const h = this.model.userData.horse; this.hst.speed = Math.abs(this.speed) * 0.9; this.hst.headDown = this.speed === 0 && this.game.player.vehicle !== this ? (Math.sin(performance.now() * 0.0003 + this.uid) > 0.2 ? 0.85 : 0) : 0; animateRig(h, this.hst, dt); }
  }
  get horseName() { return this.def.name.split(',')[1]?.replace(/"/g, '').replace(/\(.*\)/, '').trim() || 'Your horse'; }
  comeToCall(dt) { // whistled for: find a way to you through the trees and stop at your shoulder
    const g = this.game, p = g.player; this.unpark(); this.calledT += dt;
    let dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d > 650) { const k = 260 / d; this.pos.set(p.pos.x - dx * k, 0, p.pos.z - dz * k); this.pos.y = g.terrain.heightAt(this.pos.x, this.pos.z); dx = p.pos.x - this.pos.x; dz = p.pos.z - this.pos.z; d = Math.hypot(dx, dz); }
    if (d < 3.2 || this.calledT > 150) {
      this.called = false; this.speed = 0; this.syncModel(dt); this.park(); g.audio?.animal('snort', this.pos);
      if (d < 6) g.ui.note(`${this.horseName} walks up and nuzzles your shoulder. Press E to ride.`, 'good'); return;
    }
    const turn = wrapAngle(Math.atan2(dx, dz) - this.yaw);
    if (this.stuck > 1.2) { this.dodge = 1.2; this.dodgeDir = Math.random() < 0.5 ? -1 : 1; this.stuck = 0; } // walked into a tree: step around it
    this.dodge = Math.max(0, (this.dodge || 0) - dt);
    const steer = this.dodge > 0 ? this.dodgeDir : clamp(turn * 2.2, -1, 1);
    this.drive(dt, { throttle: 1, brake: 0, steer, sprint: d > 45 && Math.abs(turn) < 0.6, walk: d < 14 || Math.abs(turn) > 1.2, hand: false });
    if (this._callNeigh === undefined || (this._callNeigh -= dt) < 0) { this._callNeigh = rand(6, 12); g.audio?.animal('horse', this.pos, 0.7); }
  }
  // transformer: T unfolds the truck into a 7 m robot you can walk around in; T again folds it back into a truck
  tfAnim(dt) {
    const g = this.game, u = this.model.userData.tf, tf = this.tf; if (!u || !tf) return; const dir = tf.dir || 1, cv = document.getElementById('c'); const car = u.car, bot = u.bot;
    tf.t = clamp(tf.t + dir * dt, 0, 2.7); const t = tf.t;
    const clank = (n) => { if (Math.floor(t * 4) !== tf.last) { tf.last = Math.floor(t * 4); g.audio?.crash(0.25 + 0.05 * n, this.pos); g.audio?.tone?.({ f0: 140 + Math.random() * 300, f1: 600 + Math.random() * 600, dur: 0.3, type: 'square', gain: 0.07, filter: ['lowpass', 1600] }); } };
    if (t < 0.9) { car.visible = true; bot.visible = false; car.scale.setScalar(1); car.position.y = 0; car.position.x = Math.sin(t * 60) * 0.05; car.rotation.z = Math.sin(t * 45) * 0.02; clank(0); }
    else { const k = Math.min(1, (t - 0.9) / 1.8), e = k * k * (3 - 2 * k); car.visible = e < 1; car.position.x = 0; car.rotation.z = 0; car.scale.setScalar(Math.max(0.02, 1 - e)); car.position.y = e * 2; bot.visible = true; bot.scale.setScalar(0.05 + 0.95 * e); bot.rotation.x = -(1 - e) * 1.3; bot.position.y = 0; bot.rotation.z = 0; clank(1); }
    if (cv) cv.style.transform = `translate(${(Math.random() - 0.5) * 6}px,${(Math.random() - 0.5) * 6}px)`;
    if (dir > 0 && t >= 2.7) { // standing up: you are the robot now
      this.tf = null; this.robot = true; car.visible = false; bot.visible = true; bot.scale.setScalar(1); bot.rotation.set(0, 0, 0); this.seatCar ||= this.seat.clone(); this.seat.set(0, 6.9, 0.25); this.speed = 0;
      if (cv) cv.style.transform = ''; g.audio?.crash(1.2, this.pos); g.audio?.crash(0.9, this.pos); g.ui.note('YOU ARE THE TRANSFORMER. W/S walk · A/D turn · Shift run · Space stomp · F roar · T turns back into a truck.', 'good');
    } else if (dir < 0 && t <= 0) { // folded back down
      this.tf = null; this.robot = false; car.visible = true; car.scale.setScalar(1); car.position.set(0, 0, 0); car.rotation.set(0, 0, 0); bot.visible = false; bot.scale.setScalar(0.05); if (this.seatCar) this.seat.copy(this.seatCar);
      if (cv) cv.style.transform = ''; g.audio?.crash(0.8, this.pos); g.ui.note('Back in truck mode.', 'info');
    }
  }
  // walking around as the robot: no suspension or gears, just big strides
  robotMove(dt, ctrl) {
    const g = this.game, T = g.terrain, bot = this.model.userData.tf.bot;
    const top = ctrl.sprint ? 17 : 8, want = ctrl.throttle > 0 ? top : ctrl.brake > 0 ? -4.5 : 0;
    this.speed = damp(this.speed, want, 3.2, dt);
    this.yaw += ctrl.steer * 1.5 * dt;
    const prev = this.pos.clone(); this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt;
    const c = this.pos.clone(); const before = c.clone(); const hit = g.physics.resolve(c, 1.5, 2.5, { ignore: this.col });
    if (hit) { this.pos.x += c.x - before.x; this.pos.z += c.z - before.z; this.speed *= 0.6; }
    if (!g.regions?.clampPos(this.pos, 15)) { const half = T.half - 15; this.pos.x = clamp(this.pos.x, -half, half); this.pos.z = clamp(this.pos.z, -half, half); }
    this.pos.y = Math.max(g.physics.groundHeight(this.pos.x, this.pos.z, this.pos.y + 1.5), T.heightAt(this.pos.x, this.pos.z)); this.vy = 0; this.pitch = 0; this.roll = 0; this.steerA = 0;
    // stride: bob, sway and lean, with a thud for each footfall
    const mv = Math.abs(this.speed); this.walkPh = (this.walkPh || 0) + dt * mv * 0.42; const ph = this.walkPh;
    const lastStep = Math.floor(ph / Math.PI), moved = mv > 2.5; if (moved && lastStep !== this._lastStep) { g.audio?.crash(clamp(mv / 40, 0.12, 0.4), this.pos); this.stepShake = clamp(mv / 17, 0.2, 1); } this._lastStep = lastStep;
    this.stepShake = Math.max(0, (this.stepShake || 0) - dt * 4);
    bot.position.y = Math.abs(Math.sin(ph)) * 0.22 * Math.min(1, mv / 6); bot.rotation.z = Math.sin(ph) * 0.05 * Math.min(1, mv / 6); bot.rotation.x = clamp(this.speed / 17, -0.3, 1) * 0.14;
    // stomp: Space
    if (this.stompCd > 0) this.stompCd -= dt; if (ctrl.hand && !(this.stompCd > 0)) { this.stompCd = 0.9; this.stepShake = 1.6; g.audio?.crash(1.3, this.pos); const h = document.getElementById('hurt'); if (h) { h.style.opacity = 0.25; setTimeout(() => (h.style.opacity = 0), 160); } }
    this.odo += prev.distanceTo(this.pos); this.rpm = damp(this.rpm, 0.2 + 0.4 * mv / 17, 4, dt); if (!this.engine && g.audio?.ready && this.def.engine) this.engine = g.audio.makeEngine(this.def.engine); this.engine?.set(this.rpm, ctrl.throttle, this.on);
    this.syncModel(dt);
  }
  resetTf() { const u = this.model.userData.tf; if (!u) return; this.tf = null; this.robot = false; u.car.visible = true; u.car.scale.setScalar(1); u.car.position.set(0, 0, 0); u.car.rotation.set(0, 0, 0); u.bot.visible = false; u.bot.scale.setScalar(0.05); if (this.seatCar) this.seat.copy(this.seatCar); const cv = document.getElementById('c'); if (cv) cv.style.transform = ''; }
  idle(dt) { // parked: horses graze & wander a little
    if (this.isHorse && this.called && dt > 0) { this.comeToCall(dt); return; }
    if (this.isBoat) { // moored: bob on the water
      if (dt > 0 && this.pos.distanceToSquared(this.game.camera.position) < 14400) { this.t = (this.t || 0) + dt; const s = this.game.terrain.seaU(this.pos.x, this.pos.z) > 0 ? 1 : 0.35, a = this.t * 1.6 + this.uid; this.pitch = Math.sin(a * 0.8) * 0.015 * s - 0.01; this.roll = Math.sin(a * 0.7 + 2) * 0.02 * s; const y0 = this.pos.y; this.pos.y += Math.sin(a) * 0.03 * s; this.syncModel(dt); this.pos.y = y0; }
      return;
    }
    if (this.isHorse && !this.test) { this.hunger = Math.max(0, this.hunger - dt * 0.0008); if (dt > 0) this.syncModel(dt); }
    if (this.engine && !this.on) { this.engine.set(0, 0, false); }
  }
  hudHTML() {
    const d = this.def, g = this.game;
    if (this.isBoat) return boatHud(this, g);
    if (this.isHorse) return `<div class="big">${esc(d.name.split(',')[1]?.replace(/"/g, '').trim() || 'Horse')}</div><div>${this.gait || 'stand'} · ${Math.round(Math.abs(this.speed) * 3.6)} km/h</div><div class="bar"><span>Feed</span><b><i style="width:${this.hunger}%;background:#d9b45a"></i></b></div><div class="bar"><span>Mood</span><b><i style="width:${this.happy}%;background:#8ac06a"></i></b></div><div class="muted">Shift gallop · Ctrl walk</div>`;
    const t = g.vehicles.testDrive; const tt = t && t.v === this ? `<div class="muted" style="color:#e8a050">Test drive: ${Math.max(0, Math.ceil(t.left))} s left</div>` : '';
    const man = this.manual; const gl = this.mGear === 0 ? 'N' : this.mGear < 0 ? 'R' : String(this.mGear);
    const box = man ? `<div class="gearbox"><span class="gear">${gl}</span><span class="rpm"><i style="width:${Math.round(clamp(this.rpm, 0, 1.08) / 1.08 * 100)}%;background:${this.rpm > 0.95 ? '#e8572e' : '#d9b45a'}"></i></span></div><div class="muted">Manual · Shift ▲ · Q ▼ · T auto</div>` : (this.canManual ? '<div class="muted">Automatic · T for manual</div>' : '');
    return `<div class="big">${Math.round(Math.abs(this.speed) * 3.6)} <small>km/h</small></div>${box}<div>${this.on ? (man ? (this.mGear === 0 ? 'Neutral' : this.mGear < 0 ? 'Reverse' : 'Gear ' + this.mGear) : this.gear < 0 ? 'R' : 'D' + this.gear) : 'OFF'}${d.fourx ? ' · 4x4' : ''}${d.style === 'transformer' ? ' · T transform' : ''}${d.drift ? (this.driftMode ? ' · <b style="color:#7cd62a">DRIFT</b> (X)' : ' · grip (X)') : ''}${this.lights ? ' · lights' : ''}${this.radioOn && this.on ? ' · CRZY 98.1' : ''}</div>${d.fuelCap ? `<div class="bar"><span>Fuel</span><b><i style="width:${this.fuel / d.fuelCap * 100}%;background:${this.fuel / d.fuelCap < 0.15 ? '#c8442f' : '#d9b45a'}"></i></b></div>` : ''}<div class="bar"><span>Condition</span><b><i style="width:${this.cond}%;background:${this.cond < 35 ? '#c8442f' : '#8ac06a'}"></i></b></div>${tt}${this.stuck > 2 ? '<div class="muted" style="color:#ff9a7a">Stuck! Try reversing or rocking it.</div>' : ''}`;
  }
  serialize() { return { kind: this.kind, uid: this.uid, pos: this.pos.toArray(), yaw: this.yaw, paint: this.paint, acc: this.acc, fuel: this.fuel, cond: this.cond, odo: this.odo, cargo: this.cargo.serialize(), hunger: this.hunger, happy: this.happy, saddled: this.saddled }; }
}

// ------------------------------------------------------------------ traffic on Highway 77
class Traffic {
  constructor(game) {
    this.game = game; this.cars = [];
    const road = game.terrain.roads.find((r) => r.def.name === 'Highway 77'); this.path = road.samples;
    const kinds = [['truck_ext', 0x8a1a1a], ['truck_old', 0x3a5a3a], ['truck_4x4', 0x2a2a2a], ['truck_ext', 0xd8d0c0]];
    kinds.forEach(([k, c], i) => {
      const def = VEHICLES[k]; const m = buildModel(def, c); game.scene.add(m.g);
      this.cars.push({ m, def, t: rand(0, this.path.length - 2), dir: i % 2 ? 1 : -1, speed: rand(20, 26), y: 0, lights: m.lights, wheels: m.wheels, pos: new THREE.Vector3(), yaw: 0, horn: 0 });
    });
  }
  update(dt) {
    const g = this.game, P = this.path, pl = g.player; const night = g.weather.night > 0.4 || g.weather.cur.fog > 0.01;
    for (const c of this.cars) {
      const i = Math.floor(c.t), f = c.t - i; const a = P[clamp(i, 0, P.length - 1)], b = P[clamp(i + 1, 0, P.length - 1)];
      const seg = Math.hypot(b.x - a.x, b.z - a.z) || 1; const dx = (b.x - a.x) / seg, dz = (b.z - a.z) / seg;
      const lane = 2.2 * c.dir; const x = lerp(a.x, b.x, f) + dz * lane, z = lerp(a.z, b.z, f) - dx * lane;
      // slow for the player / other things ahead
      const ppos = pl.vehicle ? pl.vehicle.pos : pl.pos; const ahead = (ppos.x - x) * dx * c.dir + (ppos.z - z) * dz * c.dir; const side = Math.abs((ppos.x - x) * dz - (ppos.z - z) * dx);
      const inTown = g.terrain.inTown(x, z); const target = inTown ? 13 : c.speed;
      let v = target; if (ahead > 0 && ahead < 40 && side < 3.5) { v = Math.max(0, (ahead - 9) * 0.6); if (c.horn <= 0 && ahead < 25) { g.audio?.horn(c.pos); c.horn = 6; } }
      c.v = damp(c.v ?? v, v, 1.5, dt); c.horn -= dt;
      c.t += c.dir * c.v * dt / seg;
      if (c.t >= P.length - 1.01) { c.t = P.length - 1.02; c.dir = -1; } if (c.t <= 0) { c.t = 0.01; c.dir = 1; }
      const y = g.terrain.heightAt(x, z) + 0.05; c.pos.set(x, y, z); c.yaw = Math.atan2(dx * c.dir, dz * c.dir);
      c.m.g.position.copy(c.pos); c.m.g.rotation.y = c.yaw; for (const w of c.wheels) w.spin.rotation.x += c.v / w.r * dt; for (const l of c.lights) l.material.emissiveIntensity = night ? 3 : 0;
      // hits
      const d = Math.hypot(ppos.x - x, ppos.z - z);
      if (d < 2.6 && c.v > 5) {
        if (pl.vehicle) { pl.vehicle.speed *= -0.3; pl.vehicle.cond -= c.v * 2; g.audio?.crash(1, c.pos); g.survival?.damage(c.v * (pl.vehicle.def.cab ? 1.2 : 3), 'crash'); }
        else { g.survival?.damage(c.v * 5, 'crash'); pl.vel.x += dz * 8; pl.vel.z -= dx * 8; g.audio?.crash(1, c.pos); }
        c.v = 0;
      }
      c.m.g.visible = c.pos.distanceTo(g.camera.position) < 900;
    }
  }
}

// ------------------------------------------------------------------ manager
export class Vehicles {
  constructor(game) {
    this.game = game; this.list = []; this.cam3 = false; this.look = { yaw: 0, pitch: 0 }; this.testDrive = null;
    this.head = game.lights.truck;
    this.riderModel = buildHuman({ skin: 0xe0b090, shirt: 0x6b6a4a, pants: 0x4a4a3a, cap: 0xff6a00 }); this.riderModel.visible = false; game.scene.add(this.riderModel);
  }
  init() {
    const g = this.game, D = g.dealerSite;
    const show = ['atv_util', 'atv_sport', 'sxs', 'bike_dirt', 'bike_dual', 'sled'];
    show.forEach((k, i) => this.list.push(new Vehicle(g, k, { display: true, pos: D.showroom[i], yaw: D.showYaw[i] })));
    ['truck_iron', 'truck_ext', 'truck_4x4', 'truck_ram', 'truck_old', 'truck_4x4'].forEach((k, i) => this.list.push(new Vehicle(g, k, { display: true, pos: D.lot[i], yaw: D.lotYaw + (i % 2 ? 0.15 : -0.1), paint: [0x1f4a34, 0x2c4a6a, 0xe8e8e2, 0x7a1a1a, 0x5a4a32, 0x1a1a1a][i] })));
    ['horse_bay', 'horse_paint', 'horse_grey'].forEach((k, i) => this.list.push(new Vehicle(g, k, { display: true, pos: D.corral[i], yaw: rand(0, 6.28) })));
    const S = g.sledShop; if (S) this.list.push(new Vehicle(g, 'sled', { display: true, pos: S.sale, yaw: S.yaw - 0.4, paint: 0xd8412a }));
    for (const e of g.extraDisplay || []) this.list.push(new Vehicle(g, e.kind, { display: true, pos: e.pos, yaw: e.yaw }));
    const C = g.cobusSite; if (C) C.kinds.forEach((k, i) => { if (C.bikes[i]) this.list.push(new Vehicle(g, k, { display: true, pos: C.bikes[i], yaw: C.bikeYaw[i] })); });
    this.traffic = new Traffic(g);
  }
  owned() { return this.list.filter((v) => v.owned); }
  pumpPrompt(p) { const v = this.nearOwned(p, 8); if (!v || v.isHorse) return 'Fuel pump: park an owned vehicle beside it'; const need = v.def.fuelCap - v.fuel; return need < 0.5 ? `${v.def.name} is full` : `Fill up ${v.def.name}: ${need.toFixed(0)} L × $1.65 = ${fmtMoney(need * 1.65)} [E]`; }
  refuelAt(p) { const g = this.game, v = this.nearOwned(p, 8); if (!v || v.isHorse) return; const need = v.def.fuelCap - v.fuel; if (need < 0.5) return; const cost = need * 1.65; if (!g.economy.spend(cost, 'Fuel')) return; v.fuel = v.def.fuelCap; g.audio?.cash(); g.ui.note(`Filled up: ${need.toFixed(1)} L for ${fmtMoney(cost)}`, 'good'); }
  nearOwned(p, r) { let best = null, bd = r; for (const v of this.list) if (v.owned) { const d = v.pos.distanceTo(p); if (d < bd) { bd = d; best = v; } } return best; }

  // --------------------------------------------- enter / exit
  whistle() {
    const g = this.game, p = g.player; g.audio?.animal('whistle', null); g.player.noise = Math.max(g.player.noise || 0, 1.4);
    for (const a of g.animals?.list || []) if (!a.dead && !a.wound && a.pos.distanceTo(p.pos) < 110) a.alarm(p.pos, 0.7); // game hears it too
    const horses = this.owned().filter((v) => v.isHorse && !v.test);
    if (!horses.length) { g.ui.note('You whistle. Nothing comes running. (You don\'t own a horse yet. Dale at the dealership sells them.)', 'info'); return; }
    const h = horses.reduce((a, b) => (a.pos.distanceTo(p.pos) <= b.pos.distanceTo(p.pos) ? a : b)); const d = h.pos.distanceTo(p.pos);
    if (d < 4) { g.ui.note(`${h.horseName} is right here. Press E to ride.`, 'info'); return; }
    h.called = true; h.calledT = 0; h._callNeigh = 0.6;
    setTimeout(() => g.audio?.animal('horse', h.pos, 1), 700);
    g.ui.note(d > 650 ? `Far off, ${h.horseName} lifts its head at your whistle. You hear hoofbeats coming...` : `${h.horseName} whinnies and comes ${d > 45 ? 'galloping' : 'trotting'} over (${Math.round(d)} m away).`, 'good');
  }
  enter(v) {
    if (this.game.player.held) return; // up in the UFO
    if (this.game.playerBody?.root) this.game.playerBody.root.visible = false; // you're in the driver's seat now, not standing beside it
    const g = this.game, p = g.player; if (p.vehicle) return; v.called = false;
    if (v.isHorse && !v.saddled) { if (g.inventory.has('saddle')) { g.inventory.remove('saddle'); v.saddled = true; v.model.userData.saddle.visible = true; g.ui.note('You saddle up.', 'good'); } else { g.ui.note('You need a saddle to ride. Dale sells tack.', 'bad'); return; } }
    if (v.isHorse && v.happy < 20 && Math.random() < 0.5) { g.ui.note('The horse sidesteps away from you. Brush and feed it first.', 'bad'); g.audio?.animal('snort', v.pos); return; }
    v.unpark(); p.vehicle = v; p.stand = null; this.look.yaw = 0; this.look.pitch = -0.05; this.enterT = performance.now();
    if (v.isBoat) { v.vel = { x: 0, z: 0 }; v.on = v.def.power ? v.fuel > 0 : true; if (v.on && v.def.engine) g.audio?.startEngine(v.def.engine); g.audio?.splash(v.pos, 0.3); if (g.fishing?.out) g.fishing.putAway(); }
    else if (!v.isHorse) { v.on = v.fuel > 0; if (v.on) g.audio?.startEngine(v.def.engine); if (g.weather.night > 0.5) v.lights = true; } else g.audio?.animal('horse', v.pos, 0.5);
    g.ui.note(v.isHorse ? 'Mounted up. W to walk, Shift to gallop, E to dismount.' : v.isBoat ? `Aboard the ${v.def.name}. ${v.def.power ? 'W throttle, S reverse' : 'W paddle, S back-paddle'}, A/D steer, 0 for your rod, E to step off.` : `In the ${v.def.name}. W/S drive, A/D steer, E to get out.`, 'info');
    g.ui.showRadio();
  }
  exit(force) {
    const g = this.game, p = g.player, v = p.vehicle; if (!v) return; if (v.robot || v.tf) v.resetTf(); if (v.isPlane) { v.leave(force); return; }
    if (!force && Math.abs(v.speed) > 3 && !v.isHorse) { g.ui.note('Slow down first.', 'bad'); return; }
    if (v.isBoat) { this.exitBoat(v); return; }
    v.speed = 0; v.on = false; v.engine?.set(0, 0, false);
    const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw); const side = v.def.W / 2 + 0.8;
    let spot = null; for (const s of [-1, 1, 0]) { const x = v.pos.x + rx * side * s * (s === 0 ? 0 : 1) - (s === 0 ? Math.sin(v.yaw) * (v.def.L / 2 + 1) : 0), z = v.pos.z + rz * side * s - (s === 0 ? Math.cos(v.yaw) * (v.def.L / 2 + 1) : 0); const t = new THREE.Vector3(x, v.pos.y, z); const tt = t.clone(); g.physics.resolve(tt, 0.35, 1.7, { ignore: v.col }); if (tt.distanceTo(t) < 0.1) { spot = t; break; } }
    spot ||= new THREE.Vector3(v.pos.x + rx * -side, v.pos.y, v.pos.z + rz * -side);
    p.vehicle = null; p.teleport(spot.x, spot.z, v.yaw + Math.PI + this.look.yaw);
    p.pitch = 0; v.park(); this.head.intensity = 0; this.riderModel.visible = false;
    if (v.isHorse && !force && !v.test) g.farm?.leadIn(v); // get off by the stable and your horse goes in its stall
    if (this.testDrive && this.testDrive.v === v && !force) this.endTest();
  }
  // step off a boat onto the nearest dock or shore (or into the water beside it)
  exitBoat(v) {
    const g = this.game, p = g.player, T = g.terrain; v.speed = 0; v.vel = { x: 0, z: 0 }; v.on = false; v.engine?.set(0, 0, false);
    const wl = T.waterLevelAt(v.pos.x, v.pos.z); let best = null;
    for (let r = 1.8; r <= 10 && !best; r += 0.8) for (let a = 0; a < 24 && !best; a++) {
      const ang = a / 24 * Math.PI * 2, x = v.pos.x + Math.cos(ang) * r, z = v.pos.z + Math.sin(ang) * r;
      const gy = g.physics.groundHeight(x, z, wl + 1.3); if (!(T.rawDepth(x, z) < 0.3 || gy > wl + 0.25)) continue;
      const c = new THREE.Vector3(x, gy, z), cc = c.clone(); g.physics.resolve(cc, 0.4, 1.7, { ignore: v.col }); if (cc.distanceTo(c) > 0.1) continue; best = c;
    }
    const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), side = v.def.W / 2 + 0.9;
    const spot = best || new THREE.Vector3(v.pos.x + rx * side, v.pos.y, v.pos.z + rz * side);
    p.vehicle = null; p.teleport(spot.x, spot.z, v.yaw + Math.PI + this.look.yaw); p.pitch = 0; v.park(); this.head.intensity = 0; this.riderModel.visible = false;
    g.ui.note(best ? 'You step ashore.' : 'You slip over the side into the water. Swim to shore, or climb back in with E.', 'info'); g.audio?.splash(spot, 0.35);
    if (this.testDrive && this.testDrive.v === v) this.endTest();
  }
  // --------------------------------------------- per frame
  // tyre smoke and screech while a drift-mode car slides
  smokeInit() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(235,235,235,0.95)'); gr.addColorStop(1, 'rgba(235,235,235,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c); this.smoke = { acc: 0, snd: 0, list: [] };
    for (let i = 0; i < 60; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 })); sp.visible = false; this.game.scene.add(sp); this.smoke.list.push({ s: sp, life: 0, vy: 0, vx: 0, vz: 0, max: 1 }); }
  }
  driftFx(v, dt) {
    if (!this.smoke) this.smokeInit(); const S = this.smoke, d = v.def; const slide = v.driftMode && Math.abs(v.speed) > 5 ? clamp((v.slip || 0) / 3.5, 0, 1) : 0;
    if (slide > 0.15) {
      S.acc += dt * 55 * slide; S.snd -= dt;
      if (S.snd <= 0) { S.snd = 0.09; this.game.audio?.burst({ dur: 0.14, f: 1500 + Math.random() * 900, q: 5, gain: 0.12 + 0.12 * slide, f2: 1100 }); }
      const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
      while (S.acc >= 1) { S.acc -= 1; const p = S.list.find((q) => q.life <= 0); if (!p) break; const sx = Math.random() < 0.5 ? -1 : 1;
        p.s.position.set(v.pos.x + rx * sx * d.W / 2 * 0.8 - fx * d.wb / 2, v.pos.y + 0.25, v.pos.z + rz * sx * d.W / 2 * 0.8 - fz * d.wb / 2); p.life = p.max = 1.2 + Math.random() * 0.8; p.vy = 0.8 + Math.random() * 0.8; p.vx = (Math.random() - 0.5) * 1.2; p.vz = (Math.random() - 0.5) * 1.2; p.s.visible = true; p.s.scale.setScalar(0.9); }
    }
  }
  smokeUpdate(dt) {
    if (!this.smoke) return; for (const p of this.smoke.list) { if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) { p.s.visible = false; continue; } const k = 1 - p.life / p.max; p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt; p.s.scale.setScalar(0.9 + k * 3.4); p.s.material.opacity = 0.55 * (1 - k) * Math.min(1, k * 8 + 0.2); }
  }
  update(dt) {
    const g = this.game, p = g.player, inp = g.input; const v = p.vehicle;
    const cp = g.camera.position;
    for (const o of this.list) {
      const d = o.pos.distanceTo(cp); o.model.visible = o === v || d < (o.owned ? 600 : 260);
      const still = o !== v && !o.isHorse && !o.tf && !o.robot; if (still !== o.model._still) { o.model._still = still; o.model._stillK = NaN; } // parked: nothing below it needs working out each frame (core/rig.js)
      if (o.tf) o.tfAnim(dt);
      if (o !== v) o.idle(dt);
    }
    this.traffic?.update(dt);
    if (this.testDrive) { this.testDrive.left -= dt; if (this.testDrive.left <= 0 && v === this.testDrive.v && Math.abs(v.speed) < 25) { g.ui.note(this.testDrive.site?.cobus ? 'Test ride over. Cobus is waving you back in.' : 'Test drive over. Dale\'s waving you back in.', 'info'); this.endTest(); return; } }
    g.plane?.update(dt, v === g.plane); if (v && v === g.plane) return;
    this.smokeUpdate(dt);
    if (!v) { this.head.intensity = 0; this._driftNoted = null; return; }
    if (v.def.drift && this._driftNoted !== v) { this._driftNoted = v; if (v.driftMode === undefined) v.driftMode = true; g.ui.note(v.driftMode ? 'Drift mode is ON · press X to switch it off. Hold throttle in a turn or Space to slide.' : 'Press X for drift mode.', 'info'); }
    if (g.modal) { v.drive(dt, { throttle: 0, brake: 0.3, steer: 0, hand: true }); this.camera(dt, v); return; }
    const ctrl = { throttle: inp.down('KeyW') ? 1 : 0, brake: inp.down('KeyS') ? 1 : 0, steer: (inp.down('KeyA') ? 1 : 0) - (inp.down('KeyD') ? 1 : 0), hand: inp.down('Space'), sprint: inp.down('ShiftLeft'), walk: inp.down('ControlLeft') };
    // gearbox: T switches automatic / manual; in manual, Shift shifts up and Q shifts down
    if (v.def.style === 'transformer' && inp.hit('KeyT') && !v.tf) { if (Math.abs(v.speed) > 8 && !v.robot) g.ui.note('Slow down before you transform!', 'bad'); else if (v.robot) { v.tf = { t: 2.7, dir: -1 }; g.ui.note('Folding back into a truck...', 'info'); } else { v.tf = { t: 0, dir: 1 }; g.ui.note('TRANSFORMING...', 'info'); } }
    if (v.tf) { ctrl.throttle = 0; ctrl.brake = 0; ctrl.steer = 0; ctrl.hand = true; }
    if (v.canManual && v.def.style !== 'transformer' && inp.hit('KeyT')) { g.settings.manual = !g.settings.manual; g.saveSettings(); if (g.settings.manual) v.mGear = v.fitGear(); g.audio?.click(); g.ui.note(g.settings.manual ? `Manual transmission · now in ${v.mGear === 0 ? 'neutral' : v.mGear < 0 ? 'reverse' : 'gear ' + v.mGear}. Shift = gear up, Q = gear down.` : 'Automatic transmission.', 'info'); }
    if (v.manual) { if (inp.hit('ShiftLeft') || inp.hit('ShiftRight')) v.shift(1); if (inp.hit('KeyQ')) v.shift(-1); }
    if (v.speed < -0.2 && ctrl.brake && !v.manual) { ctrl.throttle = 0; }
    if (v.speed <= 0.3 && ctrl.brake && !ctrl.throttle && !v.isHorse && !v.isBoat && !v.manual) { ctrl.brake = 0; ctrl.throttle = 0; if (v.on && v.fuel > 0) v.speed = damp(v.speed, -6, 0.8, dt); }
    if (v.robot && !v.tf) v.robotMove(dt, ctrl); else v.drive(dt, ctrl);
    if (inp.hit('KeyE') && performance.now() - (this.enterT || 0) > 400) { if (v.tf) g.ui.note('Mid-transformation. Hold on.', 'bad'); else if (v.robot) g.ui.note('You ARE the robot. Press T to turn back into a truck before you get out.', 'info'); else { this.exit(); return; } }
    if (inp.hit('KeyH') && !v.isHorse) { v.lights = !v.lights; g.audio?.click(); }
    if (v.def.drift) {
      if (inp.hit('KeyX')) { v.driftMode = !v.driftMode; if (!v.driftMode) v.dv = null; g.audio?.click(); g.ui.note(v.driftMode ? 'Drift mode ON: let it slide. Throttle in a turn or Space (handbrake) breaks the rear loose.' : 'Drift mode off: grip driving.', 'info'); }
      this.driftFx(v, dt);
    }
    if (inp.hit('KeyN') && !v.isHorse) { v.radioOn = !v.radioOn; g.ui.showRadio(); g.ui.note(v.radioOn ? 'Radio on: CRZY 98.1 The Northern Howl' : 'Radio off', 'info'); }
    if (inp.hit('BracketRight') && !v.isHorse) { g.radio?.skip(); g.ui.showRadio(); }
    if (inp.hit('KeyF') && !v.isHorse) g.audio?.horn(v.pos);
    if (inp.hit('KeyR') && !v.isHorse && !v.on && v.fuel > 0 && (!v.isBoat || v.def.power)) { v.on = true; g.audio?.startEngine(v.def.engine); }
    // headlight
    if (v.lights && !v.isHorse) { const fwd = new THREE.Vector3(Math.sin(v.yaw), -0.08, Math.cos(v.yaw)); this.head.position.copy(v.pos).addScaledVector(fwd, v.def.L / 2).y += 1.0; this.head.target.position.copy(this.head.position).addScaledVector(fwd, 20); this.head.intensity = v.acc.lightbar ? 260 : 140; this.head.distance = v.acc.lightbar ? 140 : 90; }
    else this.head.intensity = 0;
    // player follows vehicle
    p.pos.copy(v.pos); p.interior = null; p.surface = 'paved'; p.speed = 0; p.noise = v.isHorse ? 0.5 : v.on ? 1.8 + Math.abs(v.speed) * 0.05 : 0.1;
    this.camera(dt, v);
  }
  camera(dt, v) {
    const g = this.game, cam = g.camera, inp = g.input; const s = 0.0022 * (g.settings.sensitivity || 1);
    this.look.yaw = clamp(this.look.yaw - inp.mouse.dx * s, -2.2, 2.2); this.look.pitch = clamp(this.look.pitch - inp.mouse.dy * s, -1.0, 0.8);
    if (!inp.mouse.dx && Math.abs(v.speed) > 6) this.look.yaw = damp(this.look.yaw, 0, 0.6, dt);
    let rig = this.riderModel; const open = !v.def.cab;
    const mode = g.camMode || 0; g.camView = mode;
    if (mode) {
      const back = mode === 2 ? v.def.L * 0.9 + 3.5 : v.def.L * 1.3 + 3.2; const yaw = v.yaw + this.look.yaw + (mode === 2 ? 0 : Math.PI);
      const hb = v.robot ? 4.2 : 1.4, bk = v.robot ? back + 6 : back; const tgt = v.pos.clone().add(new THREE.Vector3(0, hb, 0));
      const pos = tgt.clone().add(new THREE.Vector3(Math.sin(yaw) * bk, 1.4 + bk * 0.25 - this.look.pitch * 3, Math.cos(yaw) * bk));
      const gh = g.terrain.heightAt(pos.x, pos.z) + 0.6; if (pos.y < gh) pos.y = gh;
      cam.position.lerp(pos, 1 - Math.exp(-dt * 10)); cam.lookAt(tgt);
      const sig = g.playerBody?.outfitSig(); if (open && sig && sig !== this.riderSig) { this.riderSig = sig; g.scene.remove(rig); rig = this.riderModel = buildHuman(lookFor(g.inventory.slots)); g.scene.add(rig); } // the rider wears your clothes
      rig.visible = open && !v.robot; if (open && !v.robot) { rig.position.copy(v.seat).applyEuler(v.model.rotation).add(v.pos); rig.position.y -= v.isHorse ? 1.34 : 1.25; rig.rotation.set(v.model.rotation.x, v.yaw, -v.roll * 0.5, 'YXZ'); const st = rig.userData.st ||= {}; st.sit = true; st.speed = 0; st.anim = 'drive'; animateHuman(rig, st, dt); }
    } else {
      rig.visible = false;
      const seat = v.seat.clone().applyEuler(new THREE.Euler(v.pitch, v.yaw, -v.roll, 'YXZ')).add(v.pos);
      cam.position.copy(seat);
      cam.rotation.set(0, 0, 0); cam.rotation.order = 'YXZ'; cam.rotation.y = v.yaw + Math.PI + this.look.yaw; cam.rotation.x = this.look.pitch - v.pitch * 0.9; cam.rotation.z = v.roll * 0.6;
      if (v.robot) { cam.position.y += Math.abs(Math.sin(v.walkPh || 0)) * 0.1 * Math.min(1, Math.abs(v.speed) / 6) + (v.stepShake || 0) * (Math.random() - 0.5) * 0.25; }
    }
    // keep the player's look direction in sync for when they get out
    g.player.yaw = v.yaw + Math.PI + this.look.yaw;
  }
  // --------------------------------------------- dealership UI
  dealerOpen() { const h = this.game.time.hour; return h >= 8 && h < 19; }
  specs(def) {
    const kv = [['Type', def.label || { truck: 'Pickup truck', atv: 'ATV', sxs: 'Side-by-side', bike: 'Motorcycle', sled: 'Snowmobile', horse: 'Horse', boat: { paddle: 'Paddle craft', outboard: 'Outboard boat', inboard: 'Offshore boat' }[def.boat] }[def.type]], ['Top speed', `${Math.round(def.top * 3.6)} km/h`], ['Cargo', `${def.cargo} kg`]];
    if (def.fuelCap) kv.push(['Fuel tank', `${def.fuelCap} L · ~${def.burn} L/100 km`]); if (def.fourx) kv.push(['Drive', '4x4']); if (def.cab) kv.push(['Cab', 'Enclosed, heated']); if (def.type === 'horse') kv.push(['Upkeep', 'Saddle, hay/oats, grooming']);
    return kv.map(([k, v]) => `<span>${esc(k)}</span><span>${esc(v)}</span>`).join('');
  }
  openInspect(v) {
    const g = this.game, d = v.def;
    if (d.cobus && g.townshops) { g.townshops.openCobus(v.kind, v.paint); return; }
    g.ui.panel(`<div class="pbox" style="width:min(560px,94vw)"><div class="phead"><h2>${esc(d.name)}</h2><span class="price">${fmtMoney(d.price)}</span></div><div class="pbody"><p>${esc(d.desc)}</p><div class="kv">${this.specs(d)}</div><p class="muted">Price before 5% GST. ${this.dealerOpen() ? 'Dale can set you up at the desk.' : 'The dealership is closed (open 8 AM – 7 PM).'}</p></div>
      <div class="pfoot"><button data-close>Close</button>${d.type !== 'horse' ? `<button data-test ${this.dealerOpen() ? '' : 'disabled'}>Test drive</button>` : ''}<button class="primary" data-buy ${this.dealerOpen() ? '' : 'disabled'}>Buy ${fmtMoney(d.price * 1.05)}</button></div></div>`, (el) => {
      el.querySelector('[data-buy]').onclick = () => this.buy(v.kind, v.paint);
      const t = el.querySelector('[data-test]'); if (t) t.onclick = () => { g.ui.close(); this.startTest(v.kind, v.paint); };
    });
  }
  openCatalog(back) {
    const g = this.game; const rows = Object.entries(VEHICLES).filter(([, d]) => !d.cobus && !d.marina).map(([k, d]) => `<div class="row"><div><b>${esc(d.name)}</b><small>${esc(d.desc)}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(d.price)}</span>${d.type !== 'horse' ? `<button data-test="${k}">Test</button>` : ''}<button data-buy="${k}" class="primary">Buy</button></div></div>`).join('');
    g.ui.panel(`<div class="pbox"><div class="phead"><h2>Northern Ridge · Inventory</h2><span class="muted">All prices + 5% GST · ${fmtMoney(g.economy.money)} available</span></div><div class="pbody"><div class="list">${rows}</div></div><div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-buy]').forEach((b) => b.onclick = () => this.buy(b.dataset.buy));
      el.querySelectorAll('[data-test]').forEach((b) => b.onclick = () => { g.ui.onClose = null; g.ui.close(); back && back(); this.startTest(b.dataset.test); });
    }, back);
  }
  openTestDrive(back) {
    const g = this.game; const ks = Object.keys(VEHICLES).filter((k) => VEHICLES[k].type !== 'horse' && !VEHICLES[k].cobus && !VEHICLES[k].marina);
    g.ui.dialogue('Dale', 'Northern Ridge Powersports & Auto', 'Sure thing! Pick one and I\'ll pull it around front. You\'ve got about three minutes. Bring it back in one piece!', [...ks.slice(0, 9).map((k) => ({ label: VEHICLES[k].name, fn: () => { back && back(); this.startTest(k); } })), { label: 'Never mind.', fn: () => back && back() }]);
  }
  startTest(kind, paint, site) {
    const g = this.game, D = site || g.dealerSite;
    if (this.testDrive) this.endTest(true);
    if (g.player.vehicle) this.exit(true);
    const v = new Vehicle(g, kind, { test: true, pos: D.pickup, yaw: D.pickupYaw, paint, fuel: VEHICLES[kind].fuelCap });
    this.list.push(v); this.testDrive = { v, left: 180, site: D }; g.dale && (g.dale.talking = false);
    g.ui.fade(1); setTimeout(() => { this.enter(v); g.ui.fade(0); g.ui.note('Test drive started: 3 minutes. Take it down the highway or up the oil road.', 'good'); }, 400);
  }
  endTest(silent) {
    const g = this.game, t = this.testDrive; if (!t) return; this.testDrive = null;
    const doIt = () => { if (g.player.vehicle === t.v) this.exit(true); t.v.remove(); this.list.splice(this.list.indexOf(t.v), 1); const site = t.site || g.dealerSite; const r = site.returnSpot; g.player.teleport(r.x, r.z, Math.PI); if (!silent) { g.ui.subtitle(site.cobus ? `Cobus: ${t.v.cond < 70 ? 'Eish! What did you do to my bike, boet?' : pick(['Ja! Lekker, hey? Told you she flies!', 'No stress, man. Come say if you want her.', 'See? That grin says it all.'])}` : `Dale: ${t.v.cond < 70 ? 'Uh… you wanna tell me about that dent?' : pick(['So? Pretty sweet, eh?', 'Handles nice, doesn\'t it? Want me to write it up?', 'Told ya. Come see me at the desk if you want it.'])}`, 5); } };
    if (silent) doIt(); else { g.ui.fade(1); setTimeout(() => { doIt(); g.ui.fade(0); }, 500); }
  }
  buy(kind, paint) {
    const g = this.game, d = VEHICLES[kind], D = g.dealerSite; const cost = Math.round(d.price * 1.05);
    if (!this.dealerOpen()) { g.ui.note('The dealership is closed.', 'bad'); return; }
    if (!g.economy.spend(cost, d.name)) return;
    const pos = d.type === 'horse' ? D.corral[3] : D.pickup; const v = new Vehicle(g, kind, { owned: true, pos, yaw: d.type === 'horse' ? 0 : D.pickupYaw, paint, fuel: d.fuelCap });
    this.list.push(v); g.audio?.cash(); g.ui.close();
    g.ui.note(`Purchased ${d.name} for ${fmtMoney(cost)}! ${d.type === 'horse' ? 'It\'s waiting in the corral. You\'ll need a saddle.' : 'It\'s parked out front with a full tank.'}`, 'good');
    g.ui.subtitle(`Dale: ${d.type === 'horse' ? 'Good choice. Treat \'em right and they\'ll never let you down.' : pick(['Congrats! Keys are in it. Come back for service any time.', 'She\'s all yours. Don\'t forget to fuel up next door. Well, down the road.', 'Pleasure doing business. Take her up the Trapline Main, you\'ll see.'])}`, 5);
    if (g.dale) g.dale.talking = false;
  }
  buySledAt(site, kind = 'sled') {
    const g = this.game, d = VEHICLES[kind]; const taken = this.owned().some((v) => v.pos.distanceTo(site.bay) < 1.6);
    const v = new Vehicle(g, kind, { owned: true, pos: taken ? site.bay2 : site.bay, yaw: site.yaw, fuel: d.fuelCap }); this.list.push(v); g.audio?.cash();
    g.ui.note(`Your new ${d.name} is parked inside the Frostbite Sled Shop with a full tank. It runs on snow, and the basin has plenty.`, 'good');
  }
  // Cobus's shop: same idea as Dale's counter, but the bike is wheeled out front of Dirt Ridge Moto
  buyFromCobus(kind, paint) {
    const g = this.game, d = VEHICLES[kind], C = g.cobusSite; const cost = Math.round(d.price * 1.05);
    if (!g.economy.spend(cost, d.name)) return false;
    const v = new Vehicle(g, kind, { owned: true, pos: C.pickup, yaw: C.pickupYaw, paint, fuel: d.fuelCap });
    this.list.push(v); g.audio?.cash();
    g.ui.note(`Purchased ${d.name} for ${fmtMoney(cost)}! It's parked out front of Dirt Ridge Moto with a full tank.`, 'good');
    g.ui.subtitle(`Cobus: ${pick(['Ja! Lekker choice, boet. Keys are in it. Ride safe!', 'She\'s all yours. Don\'t forget the helmet. Or do, I\'m not your mother.', 'Now THAT is a proper machine. Go make some noise.'])}`, 5);
    return true;
  }
  // Dale's flatbed & horse trailer: haul any of your trucks, bikes, quads, sleds or horses home (garage & shop or
  // stable), to his shop, or right to where you're standing. Open from Dale's desk or anywhere by phone (P).
  whereIs(v) {
    const g = this.game;
    if (g.player.vehicle === v) return 'You\'re riding it';
    if (v.isHorse && g.farm?.stalls.some((s) => g.farm.horseIn(s) === v)) return 'In your stable';
    if (g.shed?.inside(v.pos)) return 'In your garage & shop';
    if (g.homePos && v.pos.distanceTo(g.homePos) < 60) return 'At your barn';
    if (v.pos.distanceTo(g.dealerSite.pickup) < 80) return 'At Dale\'s shop';
    const d = v.pos.distanceTo(g.player.pos); return d < 1000 ? `${Math.round(d)} m from you` : `${(d / 1000).toFixed(1)} km from you`;
  }
  openGarage(back, byPhone) {
    const g = this.game; const own = this.owned().filter((v) => g.player.vehicle !== v && !v.isBoat);
    const homeName = (v) => (v.isHorse ? 'stable' : 'garage');
    const rows = own.map((v, i) => `<div class="row"><div><b>${esc(v.isHorse ? v.horseName + ' (' + v.def.name.split(',')[0] + ')' : v.def.name)}</b><small>${this.whereIs(v)}${v.isHorse ? '' : ` · condition ${Math.round(v.cond)}%`}${v.def.fuelCap ? ` · fuel ${Math.round(v.fuel / v.def.fuelCap * 100)}%` : ''}</small></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end"><button data-home="${i}">To my ${homeName(v)} ($150)</button><button data-shop="${i}">To Dale's shop ($150)</button>${byPhone ? `<button data-me="${i}">Bring it to me ($250)</button>` : ''}</div></div>`).join('') || '<p class="muted">You don\'t own any vehicles or horses yet. Dale sells both.</p>';
    g.ui.panel(`<div class="pbox" style="width:min(760px,94vw)"><div class="phead"><h2>${byPhone ? '📞 Dale: hauling' : 'Your vehicles'}</h2><span class="muted">Dale's flatbed & horse trailer · ${g.economy.label()}</span></div><div class="pbody">${byPhone ? '<p style="margin-top:0">"Yeah, Dale here. Need something moved? Truck, bike, quad, horse, I\'ll haul anything."</p>' : ''}<div class="list">${rows}</div></div><div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
      const pay = (amt) => g.economy.spend(amt, 'Hauling');
      el.querySelectorAll('[data-home]').forEach((b) => b.onclick = () => { const v = own[+b.dataset.home]; if (!pay(150)) return; v.called = false; const spot = g.property?.parkingSpot(v) || g.homePos; v.place(spot, spot.yaw ?? 0); g.ui.note(v.isHorse ? `Dale trailered ${v.horseName} home to your stable.` : g.shed?.inside(spot) ? `Dale dropped the ${v.def.name} in your garage & shop.` : `Dale dropped the ${v.def.name} at your barn.`, 'good'); this.openGarage(back, byPhone); });
      el.querySelectorAll('[data-shop]').forEach((b) => b.onclick = () => { const v = own[+b.dataset.shop]; if (!pay(150)) return; v.called = false; const D = g.dealerSite; const spot = v.isHorse ? D.corral[3] : D.pickup; v.place(spot, v.isHorse ? 0 : D.pickupYaw); g.ui.note(`Dale hauled ${v.isHorse ? v.horseName : 'the ' + v.def.name} to his shop.`, 'good'); this.openGarage(back, byPhone); });
      el.querySelectorAll('[data-me]').forEach((b) => b.onclick = () => {
        const v = own[+b.dataset.me], p = g.player, T = g.terrain; if (p.interior) { g.ui.note('Dale can\'t back a trailer in here. Step outside first.', 'bad'); return; }
        let spot = null; for (const [side, back2] of [[5, 0], [-5, 0], [0, 7], [6, 5], [-6, 5]]) { const x = p.pos.x + Math.cos(p.yaw) * side + Math.sin(p.yaw) * back2, z = p.pos.z - Math.sin(p.yaw) * side + Math.cos(p.yaw) * back2; if (T.waterDepth(x, z) < 0.2) { spot = new THREE.Vector3(x, 0, z); break; } }
        if (!spot) { g.ui.note('Dale can\'t get a trailer in here. Find some dry ground.', 'bad'); return; }
        if (!pay(250)) return; v.called = false; v.place(spot, p.yaw + Math.PI); g.audio?.animal(v.isHorse ? 'horse' : 'knock', spot, 0.5);
        g.ui.note(`Dale's flatbed rattles up, drops off ${v.isHorse ? v.horseName : 'your ' + v.def.name}, and he's gone with a wave.`, 'good'); this.openGarage(back, byPhone);
      });
    }, back);
  }
  openService(back) {
    const g = this.game; const near = this.owned().filter((v) => v.pos.distanceTo(g.dealerSite.pickup) < 70 && !v.isHorse);
    if (!near.length) { g.ui.dialogue('Mike', 'Service Department', 'Bring your rig around front and I\'ll take a look. Repairs, paint, lift kits, winches, you name it.', [{ label: 'Okay.', fn: () => back && back() }]); return; }
    const body = near.map((v, vi) => {
      const rep = Math.round((100 - v.cond) * v.def.price * 0.0025 + (v.cond < 99 ? 40 : 0));
      const accs = Object.entries(ACCESSORIES).filter(([k, a]) => a.types.includes(v.def.type)).map(([k, a]) => `<div class="row"><div><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></div>${v.acc[k] ? '<span class="tag on">Installed</span>' : `<button data-acc="${vi}:${k}">${fmtMoney(a.price)}</button>`}</div>`).join('');
      const sw = PAINTS.map((c) => `<span class="swatch" data-paint="${vi}:${c}" style="background:#${c.toString(16).padStart(6, '0')};${c === v.paint ? 'outline:2px solid #fff' : ''}"></span>`).join('');
      return `<div class="sec">${esc(v.def.name.toUpperCase())}</div><div class="row"><div><b>Repairs</b><small>Condition ${Math.round(v.cond)}%</small></div>${v.cond >= 99.5 ? '<span class="tag on">Good</span>' : `<button data-rep="${vi}">${fmtMoney(rep)}</button>`}</div><div class="row"><div><b>Paint</b><small>$450 per colour change</small></div><div style="display:flex;gap:4px;flex-wrap:wrap;max-width:300px">${sw}</div></div>${accs}`;
    }).join('');
    g.ui.panel(`<div class="pbox"><div class="phead"><h2>Service & Customizing</h2><span class="muted">Mike in the service bay</span></div><div class="pbody">${body}</div><div class="pfoot"><span class="muted" style="margin-right:auto">${fmtMoney(g.economy.money)}</span><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-rep]').forEach((b) => b.onclick = () => { const v = near[+b.dataset.rep]; const rep = Math.round((100 - v.cond) * v.def.price * 0.0025 + 40); if (!g.economy.spend(rep, 'Repair')) return; v.cond = 100; g.audio?.cash(); g.ui.note('Repaired good as new.', 'good'); this.openService(back); });
      el.querySelectorAll('[data-paint]').forEach((b) => b.onclick = () => { const [vi, c] = b.dataset.paint.split(':'); const v = near[+vi]; if (+c === v.paint) return; if (!g.economy.spend(450, 'Paint')) return; v.setPaint(+c); g.audio?.cash(); this.openService(back); });
      el.querySelectorAll('[data-acc]').forEach((b) => b.onclick = () => { const [vi, k] = b.dataset.acc.split(':'); const v = near[+vi]; if (!g.economy.spend(ACCESSORIES[k].price, ACCESSORIES[k].name)) return; v.acc[k] = true; if (k === 'rack') v.cargo.cap = Math.round(v.def.cargo * 1.3); if (k === 'cooler') v.cargo.vehicleCooler = true; g.audio?.cash(); g.ui.note(`${ACCESSORIES[k].name} installed.`, 'good'); this.openService(back); });
    }, back);
  }
  openTack(back) {
    const g = this.game; const items = ['saddle', 'hay', 'oats', 'brush'];
    g.ui.panel(`<div class="pbox" style="width:min(560px,94vw)"><div class="phead"><h2>Tack & Feed</h2></div><div class="pbody"><div class="list">${items.map((id) => `<div class="row"><div><b>${esc(ITEMS[id].name)}</b><small>${esc(ITEMS[id].desc)}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(ITEMS[id].price)}</span><button data-buy="${id}">Buy</button></div></div>`).join('')}</div></div><div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-buy]').forEach((b) => b.onclick = () => { const id = b.dataset.buy; if (!g.economy.spend(ITEMS[id].price * 1.05, ITEMS[id].name)) return; g.inventory.add(id); g.audio?.cash(); g.ui.note(`Bought ${ITEMS[id].name}`, 'good'); });
    }, back);
  }
  // cargo / care panel for an owned vehicle
  openCargo(v) {
    const g = this.game, inv = g.inventory;
    if (!g.storage.map.has(v.cargo.id)) g.storage.map.set(v.cargo.id, v.cargo);
    if (v.isHorse) {
      g.ui.panel(`<div class="pbox" style="width:min(520px,94vw)"><div class="phead"><h2>${esc(v.def.name)}</h2></div><div class="pbody"><div class="kv"><span>Feed</span><span>${Math.round(v.hunger)}%</span><span>Mood</span><span>${Math.round(v.happy)}%</span><span>Saddle</span><span>${v.saddled ? 'On' : 'None'}</span></div></div><div class="pfoot"><button data-feed="hay" ${inv.has('hay') ? '' : 'disabled'}>Feed hay</button><button data-feed="oats" ${inv.has('oats') ? '' : 'disabled'}>Feed oats</button><button data-brush ${inv.has('brush') ? '' : 'disabled'}>Brush</button><button data-bags>Saddlebags</button><button data-close>Close</button></div></div>`, (el) => {
        el.querySelectorAll('[data-feed]').forEach((b) => b.onclick = () => { const id = b.dataset.feed; inv.remove(id, 1); v.hunger = Math.min(100, v.hunger + ITEMS[id].horseFood); v.happy = Math.min(100, v.happy + 10); g.audio?.animal('snort', v.pos); g.ui.note('Your horse munches happily.', 'good'); this.openCargo(v); });
        el.querySelector('[data-brush]').onclick = () => { v.happy = Math.min(100, v.happy + 25); g.audio?.cloth(); g.ui.note('You brush the dust out of its coat. It leans into the brush.', 'good'); this.openCargo(v); };
        el.querySelector('[data-bags]').onclick = () => g.ui.openContainer(v.cargo.id);
      });
      return;
    }
    const jc = inv.has('jerrycan') && v.fuel < v.def.fuelCap - 1;
    g.ui.openContainer(v.cargo.id);
    if (jc) { const foot = document.querySelector('#panel .pfoot'); const b = document.createElement('button'); b.textContent = 'Pour jerry can (+20 L)'; b.onclick = () => { inv.remove('jerrycan', 1); v.fuel = Math.min(v.def.fuelCap, v.fuel + 20); g.ui.note('Poured 20 L into the tank.', 'good'); g.ui.close(); }; foot.prepend(b); }
  }
  serialize() { return this.owned().map((v) => v.serialize()); }
  load(arr) {
    const g = this.game; if (g.player.vehicle) this.exit(true); if (this.testDrive) this.endTest(true);
    for (const v of this.owned()) { v.remove(); g.storage.map.delete(v.cargo.id); } this.list = this.list.filter((v) => !v.owned);
    for (const s of arr || []) { const v = new Vehicle(g, s.kind, { ...s, owned: true, pos: new THREE.Vector3().fromArray(s.pos) }); this.list.push(v); g.storage.map.set(v.cargo.id, v.cargo); }
  }
}
