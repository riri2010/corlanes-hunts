// Edmonton: an endless procedural city that lives CX metres east of Corlanes in the shared coordinate space.
// Highway 77's east end dives into a tunnel and comes out at the city's origin. Every block is generated from a hash of its
// grid cell, so the city has no edge; only the blocks near you exist.
export const CX = 40000;
export const SPLITC = CX - 4000;      // any world x beyond this belongs to Edmonton
export const PITCH = 96;              // one block cell: 16 m road + sidewalks around a 72 m lot
export const WALK = 12;               // road + sidewalk, measured from the cell edge
// Corlanes side: Highway 77's east end (the road runs from (1300,262) to (1650,232))
export const roadZE = (x) => 262 - (x - 1300) * 30 / 350;
export const AE_PORTAL = { mouthX: 1450, endX: 1510 };
// Edmonton side: the tube lies along the z=0 avenue between the first two intersections (mouth faces east)
export const C_PORTAL = { mouth: CX + 84, end: CX + 20, z: 0, arrive: CX + 60 };
