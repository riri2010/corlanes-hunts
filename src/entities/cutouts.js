// Photo cut-outs: flat pictures standing in the 3D world, on purpose. They load in the background and stay sharp in any light.
import * as THREE from 'three';

const cache = new Map();
function material(file) {
  if (!cache.has(file)) {
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: false, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false, visible: false }); m.userData.ready = [];
    new THREE.TextureLoader().load(new URL(`../../assets/${file}.webp`, import.meta.url).href, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; m.map = t; m.visible = true; m.needsUpdate = true; for (const fn of m.userData.ready) fn(); }, undefined, () => console.warn('missing picture', file));
    cache.set(file, m);
  }
  return cache.get(file);
}
// a picture `h` metres tall whose bottom edge sits at the group's origin
export function cutout(file, aspect, h) { const g = new THREE.PlaneGeometry(h * aspect, h); g.translate(0, h / 2, 0); const m = new THREE.Mesh(g, material(file)); m.castShadow = false; m.name = 'cutout ' + file; return m; }
// dim the pictures at night so they don't glow in the dark
export function lightCutouts(daylight) { const k = 0.3 + 0.7 * daylight; for (const m of cache.values()) m.color.setScalar(k); }

// swap a built character's head for a photo: everything on the head bone is hidden and the picture takes its place
export function photoHead(human, file, aspect, h) { const hd = human.userData.h.head; const own = [...hd.children], p = cutout(file, aspect, h), swap = () => { for (const c of own) c.visible = false; }; if (p.material.visible) swap(); else p.material.userData.ready.push(swap); // keeps the built head if the picture can't load
  p.position.set(0, -0.17, 0.03); hd.add(p); heads.push(p); return human; }
// the photo always looks at you, wherever you stand
const heads = [], at = new THREE.Vector3(), dir = new THREE.Vector3();
export function turnHeads(cam) { for (const p of heads) { const b = p.parent; b.getWorldPosition(at); if (at.distanceToSquared(cam.position) > 2500) continue; dir.set(0, 0, 1).transformDirection(b.matrixWorld); p.rotation.y = Math.atan2(cam.position.x - at.x, cam.position.z - at.z) - Math.atan2(dir.x, dir.z); } }
