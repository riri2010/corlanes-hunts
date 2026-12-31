// World layout: the hand-placed geography of the Fireweed Flats region.
// Coordinates in metres. +x = east, -z = north.
export const WORLD = { size: 3200, seg: 400, seed: 2026 };

export const TOWN = { name: 'Fireweed Flats', x: 120, z: 250, r: 250, blend: 130 };
export const LAKE = { name: 'Loon Lake', x: -540, z: -110, r: 175, depth: 9 };
export const SWAMP = { name: 'Beaver Muskeg', x: 830, z: -300, r: 200 };
// Blackwater Swamp: big, dark and spooky. Ragged shoreline, deep channels between mossy hummocks, dead snags, cattails and mist.
export const BLACKWATER = { name: 'Blackwater Swamp', x: -880, z: 850, r: 220, wobble: true, deep: true };
// Bunker's Bog: a ragged peat bog out west past Loon Lake. Soft shoreline, moose and ducks, no boardwalk.
export const BUNKERS_BOG = { name: "Bunker's Bog", x: -1250, z: -250, r: 165, wobble: true };
export const SWAMPS = [SWAMP, BLACKWATER, BUNKERS_BOG];
// Frostbite Basin: a high, frozen valley in the north-east where it is always winter and the Yeti lives.
export const FROSTBITE = { name: 'Frostbite Basin', x: 1150, z: -930, r: 200, blend: 140 };
// Windswept Plains: open prairie east of town, between Beaver Muskeg and Highway 77. Flat, golden, almost treeless; El Ilbon walks it.
export const PLAINS = { name: 'Windswept Plains', x: 1270, z: -30, r: 270, blend: 170 };
// effective radius of a swamp in a given direction (Blackwater has a ragged edge)
export const swampR = (s, ang) => s.wobble ? s.r * (1 + 0.18 * Math.sin(3 * ang + 1.3) + 0.1 * Math.sin(7 * ang + 0.4) + 0.06 * Math.sin(13 * ang)) : s.r;

// Driftwood Bay: the Pacific inlet in the south-east. u = signed distance from the shoreline (positive = out to sea).
export const OCEAN = { name: 'Driftwood Bay', sea: 0, ax: 560, az: 1300, nx: 0.277, nz: 0.961 };

// Every creek is a navigable channel (12-24 m wide, 1-2.6 m deep) with a graded valley; roads cross on bridges.
export const RIVERS = [
  { name: 'Spruce Creek', half: 9, toLake: true, follow: true, pts: [[-1580, -1500], [-1300, -1100], [-1120, -820], [-930, -560], [-790, -340], [-680, -200]] },
  { name: 'Spruce Creek (lower)', half: 12, fromLake: true, toSea: true, pts: [[-560, 40], [-560, 200], [-520, 330], [-420, 480], [-250, 650], [-60, 800], [150, 980], [330, 1100], [470, 1190], [580, 1260], [660, 1315]] },
  { name: 'Blackwater Run', half: 8, fromSwamp: 1, joins: 1, pts: [[-700, 810], [-620, 760], [-530, 700], [-440, 640], [-370, 600], [-335, 575]] },
];

// type: 'paved' | 'gravel' | 'trail'
export const ROADS = [
  { name: 'Highway 77', type: 'paved', half: 5, pts: [[-1650, 360], [-1200, 320], [-800, 300], [-450, 282], [-150, 262], [120, 258], [400, 255], [700, 275], [1000, 300], [1300, 262], [1650, 232]] },
  { name: 'Loon Lake Road', type: 'gravel', half: 3.6, pts: [[-300, 278], [-292, 100], [-290, -60], [-305, -200], [-335, -290], [-372, -306]] },
  { name: 'Trapline Logging Main', type: 'gravel', half: 3.6, pts: [[-305, -200], [-272, -262], [-262, -340], [-292, -430], [-400, -506], [-600, -560], [-800, -720], [-955, -885]] },
  { name: 'Oilfield Road', type: 'gravel', half: 3.6, pts: [[600, 274], [585, 60], [565, -160], [560, -380], [600, -560], [652, -662]] },
  { name: 'Ridge Backroad', type: 'gravel', half: 3.2, pts: [[562, -430], [400, -560], [240, -760], [110, -960], [62, -1112]] },
  { name: 'Range Road 12', type: 'gravel', half: 3.6, pts: [[300, 256], [330, 420], [360, 620], [520, 800], [800, 950], [1000, 1010], [1053, 1043]] },
  { name: 'Driftwood Main Street', type: 'paved', half: 4, pts: [[1053, 1043], [1120, 1024], [1187, 1005]] },
  { name: 'Pier Road', type: 'gravel', half: 3.2, pts: [[1120, 1024], [1130, 1058], [1140, 1095]] },
  { name: 'Marina Road', type: 'gravel', half: 3.4, pts: [[-508, 284], [-512, 262], [-516, 220], [-522, 160], [-532, 112], [-516, 92]] },
  { name: 'Homestead Trail', type: 'trail', half: 2.8, pts: [[360, 620], [150, 720], [-40, 860], [-172, 968]] },
  { name: 'Whistle Stop Road', type: 'gravel', half: 3.4, pts: [[1300, 262], [1296, 230], [1292, 190], [1290, 150], [1290, 100], [1290, 66]] },
  { name: 'Frostbite Road', type: 'gravel', half: 3.2, pts: [[652, -662], [760, -730], [880, -790], [1000, -850], [1090, -900]] },
  { name: "Bunker's Rest Road", type: 'gravel', half: 3.4, pts: [[-1200, 320], [-1214, 262], [-1220, 200], [-1221, 150], [-1222, 100], [-1226, 44]] },
  { name: "Bunker's Bog Trail", type: 'trail', half: 2.6, pts: [[-1226, 44], [-1236, 0], [-1240, -40]] },
  { name: 'Airfield Road', type: 'gravel', half: 3.2, pts: [[930, 297], [945, 230], [985, 130], [1022, 66], [1038, 34]] },
  { name: 'Blackwater Trail', type: 'trail', half: 2.6, pts: [[-1050, 316], [-1075, 420], [-1082, 520], [-1072, 600], [-1060, 640]] },
];

// Where things stand in the yard at Your Barn, metres east (x) and south (z) of the barn. Roomy on purpose: about 30 m between buildings.
export const YARD = { stable: [-48, -16], machine: [-46, 31], cow: [48, -24], windmill: [76, -2], range: [-84, -14] };

// Flattened building sites (circle pads). h=null -> use terrain at centre
export const PADS = [
  { name: 'Your Cabin', x: -385, z: -330, r: 74, blend: 40 },
  { name: 'Old Logging Camp', x: -975, z: -905, r: 60, blend: 45 },
  { name: 'Oil Lease 7-22', x: 665, z: -690, r: 48, blend: 35 },
  { name: 'Remote Hunting Cabin', x: 55, z: -1135, r: 26, blend: 30 },
  { name: 'Abandoned Homestead', x: -190, z: 985, r: 45, blend: 40 },
  { name: 'Frostbite Lodge', x: 1150, z: -930, r: 34, blend: 40 },
  { name: 'Prairie Windmill', x: 1262, z: -42, r: 30, blend: 34 },
  { name: 'Whistle Stop', x: 1290, z: 130, r: 62, blend: 50 },
  { name: "Bunker's Rest", x: -1221, z: 150, r: 62, blend: 50 },
  { name: 'Dirt Ridge MX Track', x: 505, z: 365, r: 100, blend: 45 },
  { name: 'Mud Bowl Demolition Derby', x: 700, z: 374, r: 52, blend: 34 },
  { name: 'Rowdy Rodeo Bull Riding', x: 862, z: 382, r: 46, blend: 34 },
  // late pads are levelled after the lake and ocean are carved: fixed height h
  { name: 'Driftwood Bay town', x: 1120, z: 1024, r: 56, blend: 40, late: true, h: 3.4 },
  { name: 'Loon Lake Marina', x: -508, z: 78, r: 26, blend: 32, late: true, h: 5.5 },
];

// Windswept Airfield: one runway (06/24) on the plains. (dx,dz) is the runway direction; the ground is pressed dead level
// for `half` metres each way along it and from `north` to `south` metres either side of the centreline.
export const AIRSTRIP = { name: 'Windswept Airfield', x: 1152, z: -130, rot: Math.PI * 2 / 3, dx: 0.8660254, dz: -0.5, len: 600, width: 20, half: 326, north: 44, south: 92, blend: 60 };
// position in the strip's own frame: u = along the runway, s = metres south of the centreline
export const stripUS = (x, z) => { const X = x - AIRSTRIP.x, Z = z - AIRSTRIP.z; return [X * AIRSTRIP.dx + Z * AIRSTRIP.dz, -X * AIRSTRIP.dz + Z * AIRSTRIP.dx]; };
// metres outside the levelled rectangle (0 = on it)
export const stripDist = (x, z) => { const [u, s] = stripUS(x, z), A = AIRSTRIP; return Math.hypot(Math.max(0, Math.abs(u) - A.half), Math.max(0, s - A.south, -A.north - s)); };

// clear approach path off each end: how far above the runway the ground may rise there (Infinity = no limit)
export const stripClear = (x, z) => { const [u, s] = stripUS(x, z), d = Math.abs(u) - AIRSTRIP.half; if (d < 0 || d > 700) return Infinity; const side = Math.max(0, Math.abs(s) - 45 - d * 0.16); return d / 32 + side * side * 0.012; };

// Hay fields / farmland (no trees)
export const FIELDS = [
  { x0: 390, x1: 760, z0: 470, z1: 760 },
  { x0: 830, x1: 1250, z0: 520, z1: 900 },
  { x0: 420, x1: 700, z0: 860, z1: 1150 },
  { x0: -60, x1: 240, z0: 420, z1: 600 },
];

// The crop circle in the first hay field: rings and discs of flattened hay (the aliens in src/entities/ufo.js come down to it)
export const CROP = { x: 575, z: 615, r: 17 };
export function cropFlat(x, z) {
  const dx = x - CROP.x, dz = z - CROP.z, r = Math.hypot(dx, dz); if (r > 34) return false; if (r < 4.8 || Math.abs(r - 11) < 0.8 || Math.abs(r - 15.6) < 1.5) return true;
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, along = dx * Math.sin(a) + dz * Math.cos(a), side = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)); if (along > 0 && along < 25 && side < 0.9) return true; const q = Math.hypot(dx - Math.sin(a) * 23.5, dz - Math.cos(a) * 23.5); if (q < 3.6 || Math.abs(q - 5.2) < 0.7) return true; const b = a + Math.PI / 3; if (Math.hypot(dx - Math.sin(b) * 20.5, dz - Math.cos(b) * 20.5) < 2.3) return true; }
  return false;
}

// Clearcut blocks along the logging road (stumps, regrowth)
export const CUTBLOCKS = [
  { x0: -720, x1: -560, z0: -760, z1: -620 },
  { x0: -520, x1: -400, z0: -560, z1: -440 },
  { x0: 300, x1: 440, z0: -700, z1: -580 },
];

export const POIS = [
  { name: 'Fireweed Flats', x: 120, z: 250, kind: 'town' },
  { name: 'Corlanes Sporting Goods', x: 40, z: 195, kind: 'store' },
  { name: 'Northern Ridge Powersports & Auto', x: 200, z: 330, kind: 'dealer' },
  { name: 'Fireweed Fuel & Feed', x: 330, z: 212, kind: 'fuel' },
  { name: 'Dirt Ridge MX Track', x: 505, z: 365, kind: 'site' },
  { name: 'Mud Bowl Demolition Derby', x: 700, z: 374, kind: 'site' },
  { name: 'Rowdy Rodeo Bull Riding', x: 862, z: 382, kind: 'site' },
  { name: 'Spruce Motel', x: -70, z: 312, kind: 'motel' },
  { name: 'Your Barn', x: -385, z: -330, kind: 'home' },
  { name: 'Loon Lake', x: -540, z: -110, kind: 'water' },
  { name: 'Loon Lake Marina', x: -508, z: 76, kind: 'marina' },
  { name: 'Driftwood Bay', x: 1120, z: 1024, kind: 'town' },
  { name: 'Driftwood Landing', x: 1147, z: 1112, kind: 'marina' },
  { name: "Bunker's Rest", x: -1221, z: 150, kind: 'town' },
  { name: 'Beaver Muskeg', x: 830, z: -300, kind: 'water' },
  { name: 'Blackwater Swamp', x: -880, z: 850, kind: 'water' },
  { name: "Bunker's Bog", x: -1250, z: -250, kind: 'water' },
  { name: 'Old Logging Camp', x: -975, z: -905, kind: 'site' },
  { name: 'Oil Lease 7-22', x: 665, z: -690, kind: 'site' },
  { name: 'Remote Hunting Cabin', x: 55, z: -1135, kind: 'cabin' },
  { name: 'Abandoned Homestead', x: -190, z: 985, kind: 'site' },
  { name: 'Hay Fields', x: 800, z: 700, kind: 'field' },
  { name: 'Muskwa Range', x: -300, z: -1450, kind: 'mountain' },
  { name: 'Frostbite Basin', x: 1150, z: -930, kind: 'mountain' },
  { name: 'Windswept Plains', x: 1270, z: -30, kind: 'field' },
  { name: 'Whistle Stop', x: 1290, z: 130, kind: 'town' },
  { name: 'Prairie Windmill', x: 1262, z: -42, kind: 'site' },
  { name: 'Windswept Airfield', x: 1060, z: -20, kind: 'site' },
];

// Public hunting structures placed in the world
export const STANDS = [
  { kind: 'treestand', x: 612, z: -250, rot: 1.4 },
  { kind: 'blind', x: 770, z: 775, rot: 0.3 },
  { kind: 'treestand', x: -690, z: -600, rot: -0.7 },
  { kind: 'blind', x: -470, z: 30, rot: 2.4 },
  { kind: 'treestand', x: 270, z: -640, rot: 2.0 },
  { kind: 'blind', x: -1080, z: 645, rot: 0.75 }, // duck blind at the end of the Blackwater Trail
];
