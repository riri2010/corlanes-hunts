// Road bridges over the creeks: a steel-girder deck with a plank/asphalt surface, concrete abutments and guard rails.
// The deck is a walkable/drivable physics floor; the channel under it stays open for boats (clear height about 2.5 m).
import { Builder, Mats } from './buildings.js';

export function buildBridges(game, parent) {
  const T = game.terrain; const B = new Builder(game, parent); game.bridgeList = [];
  for (const br of T.bridges) {
    const hw = br.half + 0.5, L = br.len, top = br.top, paved = br.type === 'paved';
    B.begin(br.x, 0, br.z, br.rot, 'bridge');
    const conc = Mats.concrete(0x9a9893), steel = Mats.plain(0x4d5963, 0.5, 0.45), rail = Mats.plain(paved ? 0xc9ccd0 : 0x8a6a48, 0.6, paved ? 0.3 : 0);
    // deck slab and girders (no colliders: the physics floor below does the work)
    B.box(hw * 2 + 0.6, 0.35, L, paved ? Mats.asphalt() : Mats.planks(0x7a6246), 0, top - 0.17, 0, { collide: false, tile: 4 });
    for (const sx of [-0.62, 0, 0.62]) B.box(0.4, 0.62, L - 1, steel, sx * hw, top - 0.35 - 0.31, 0, { collide: false });
    for (let z = -L / 2 + 2; z < L / 2 - 1; z += 4) B.box(hw * 1.5, 0.18, 0.2, steel, 0, top - 0.42, z, { collide: false }); // cross-bracing
    // abutments at each end, running down below the waterline
    const base = Math.min(...[T.heightAt(br.x, br.z)], top - 6);
    for (const s of [-1, 1]) B.box(hw * 2 + 1.4, 3.2, 1.6, conc, 0, top - 1.6 - 0.35, s * (L / 2 - 0.6), { collide: false });
    // guard rails
    for (const s of [-1, 1]) {
      const x = s * (hw + 0.1);
      B.box(0.14, 0.14, L, rail, x, top + 1.0, 0, { collide: false }); B.box(0.1, 0.1, L, rail, x, top + 0.55, 0, { collide: false });
      for (let z = -L / 2 + 0.5; z <= L / 2 - 0.4; z += 3) B.box(0.16, 1.05, 0.16, rail, x, top + 0.52, z, { collide: false });
      B.collider(x, top + 0.55, 0, 0.3, 1.1, L);
    }
    // timber curbs / kerb stones
    for (const s of [-1, 1]) B.box(0.3, 0.2, L, conc, s * (hw - 0.1), top + 0.1, 0, { collide: false });
    const [fx, fz] = [br.x, br.z];
    game.physics.addFloor({ x: fx, z: fz, hx: hw, hz: L / 2, rot: br.rot, top: top + 0.08, tag: 'bridge' });
    game.bridgeList.push(br);
  }
}
