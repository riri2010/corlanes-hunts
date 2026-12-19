// The Hollow Dunes: a second map, loaded only when you drive through the Highway 77 tunnel.
// Everything here is in the map's own LOCAL coordinates (x east, z south, origin in the middle).
// In the running game the map sits OX metres east of Corlanes' world so the two never overlap.
export const OX = 9000;               // world-x offset of the dunes map's origin
export const SPLIT = OX - 1500;       // anything east of this world-x belongs to the dunes map
export const DUNES = { name: 'The Hollow Dunes', size: 2500, seg: 250, seed: 5150 };
export const LAKE = { name: 'Great Hollow Lake', x: -520, z: -180, r: 470, level: 19.5 };
export const DUNEFIELD = { x: 430, z: 250, rx: 760, rz: 620, rot: 0.38 };   // the sand sea
// tunnel exit (the B side of the Highway 77 tunnel). The portal faces east, down the highway.
export const PORTAL = { x: -1085, z: 560, yaw: Math.PI / 2 };
export const TOWNS = {
  landing: { name: 'Sandpiper Landing', r: 95 },   // resort town on the lake shore (position is worked out from the shoreline)
  dam: { name: 'Windhaven', x: 760, z: -520, r: 95 }, // hydro dam town on the north-east bluffs
};
export const ROADS = [
  { name: 'Highway 77 (Hollow Dunes)', type: 'paved', half: 5, pts: 'main' },     // filled in by the terrain once the town sites are known
  { name: 'Dune Run Road', type: 'gravel', half: 3.4, pts: 'dunes' },
  { name: 'Lakeshore Trail', type: 'trail', half: 2.6, pts: 'shore' },
];

// Highway 77 tunnel crossing. Corlanes side: the road's west end; dunes side: world coordinates (OX added).
export const roadZ = (x) => 360 - (x + 1650) * 40 / 450;
export const A_PORTAL = { mouthX: -1450, endX: -1510 };
export const B_PORTAL = { mouth: OX - 1090, end: OX - 1150, z: 560 };
