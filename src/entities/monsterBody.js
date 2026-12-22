// Puts a creature body (creature.js) on a monster: works out what the body should be doing from what the monster is up to.
import * as THREE from 'three';
import { Creature, preloadCreatures } from './creature.js';
import { clamp } from '../core/utils.js';

const _e = new THREE.Vector3();

export function giveBody(m, id) {
  if (m.model) m.game.scene.remove(m.model);
  m.body = new Creature(id); m.model = m.body.group; m.model.visible = false; m.game.scene.add(m.model); return m.body;
}

// sp: metres per second. opt: anything animate() understands, on top of what the state already implies
// (stalking = low and slow, chasing = on all fours if it can, then up on its hind legs with its arms out for the last few metres)
export function poseMonster(m, dt, sp, opt = {}) {
  const g = m.game, p = g.player, b = m.body, st = opt.state || m.state, T = g.terrain;
  b.group.position.copy(m.pos); b.group.rotation.y = m.yaw;
  _e.copy(p.vehicle ? p.vehicle.pos : p.eye || p.pos); if (p.vehicle) _e.y += 1.2;
  const d = Math.hypot(_e.x - m.pos.x, _e.z - m.pos.z), chase = st === 'chase', near = chase ? clamp((7.5 - d) / 3, 0, 1) : 0, fast = sp > 4.5 ? 1 : 0;
  b.animate(dt, {
    speed: sp, look: opt.noLook || st === 'run' ? null : _e, night: g.weather?.night || 0, camDist: g.camera.position.distanceTo(m.pos), ground: m.flat ? null : (x, z) => T.heightAt(x, z),
    quad: b.L.quad && fast ? 1 - near : 0, reach: near, jaw: chase ? 0.35 + near * 0.65 : 0, crouch: st === 'stalk' && sp > 0.2 ? 0.8 : 0, threat: 0, ...opt,
  });
}

// downloads the bodies one after another once the game is running, then gets the graphics card ready for each,
// so the first meeting with a monster never stutters
export async function warmCreatures(game, ids) {
  await preloadCreatures(ids, async (id, gltf) => {
    const m = game[id]; if (!m?.body?.ready) await new Promise((r) => setTimeout(r, 50)); const o = m?.body?.group; if (!o) return;
    try { gltf.scene.traverse((q) => { const mt = q.material; if (mt) for (const t of [mt.map, mt.normalMap]) if (t) game.renderer.initTexture(t); }); game.warm.begin(o); await game.warm.finish(); await game.warm.upload([o], { budget: 6 }); } catch (e) { /* it will simply compile when first seen */ }
  });
}
