// Physical 3D representations of items (shelf merchandise, inspect view, dropped items).
import * as THREE from 'three';
import { itemDef } from './items.js';
import { Tex } from '../core/textures.js';
import { mergeChildren } from '../world/batch.js';

const mcache = new Map();
const mat = (c, r = 0.7, m = 0) => { const k = c + '_' + r + '_' + m; if (!mcache.has(k)) mcache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })); return mcache.get(k); };
const texMat = (key, make) => { if (!mcache.has(key)) mcache.set(key, make()); return mcache.get(key); };
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);
function add(g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o; }

function labelBox(g, w, h, d, color, text, y = h / 2) {
  const lbl = texMat('lbl' + text + color, () => new THREE.MeshStandardMaterial({ map: Tex.label([text.toUpperCase().slice(0, 18), ''], { accent: '#' + color.toString(16).padStart(6, '0') }), roughness: 0.6 }));
  const side = mat(color, 0.6);
  add(g, B(w, h, d), [side, side, side, side, lbl, side], 0, y, 0);
}

// Western hat: pinched cattleman crown (lathe, creased on top and pinched at the front), oval brim curled up at the sides, ribbon band.
export function cowboyHat(color, bandColor = 0x2a1c12, straw = false) {
  const g = new THREE.Group();
  const m = straw ? texMat('straw' + color, () => new THREE.MeshStandardMaterial({ map: Tex.fur(color, 23), roughness: 0.95, side: THREE.DoubleSide })) : texMat('felt' + color, () => new THREE.MeshStandardMaterial({ color, roughness: 0.92, side: THREE.DoubleSide }));
  const prof = [[0.072, 0], [0.074, 0.03], [0.073, 0.07], [0.068, 0.1], [0.055, 0.118], [0.03, 0.112], [0.0, 0.1]].map(([x, y]) => new THREE.Vector2(x, y));
  const crown = new THREE.LatheGeometry(prof, 28); const cp = crown.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i); const r = Math.hypot(x, z) || 1; const a = Math.atan2(x, z);
    let nx = x * 0.84, nz = z * 1.06; // oval crown, longer front-to-back
    if (y > 0.09) nz *= 1 - 0.18 * Math.max(0, Math.cos(a)) * ((y - 0.09) / 0.03); // front pinch
    const crease = y > 0.1 ? Math.exp(-(x * x) / 0.0006) * 0.022 * Math.min(1, (y - 0.1) / 0.015) : 0; // centre dent on top
    cp.setXYZ(i, nx, y - crease, nz); void r;
  }
  crown.computeVertexNormals();
  add(g, crown, m, 0, 0.012, 0);
  const brim = new THREE.RingGeometry(0.06, 0.19, 36, 3); brim.rotateX(-Math.PI / 2); const bp = brim.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    let x = bp.getX(i), z = bp.getZ(i); x *= 0.9; z *= 1.08; const side = Math.max(0, Math.abs(x) - 0.07);
    const y = side * side * 7.5 - Math.max(0, Math.abs(z) - 0.12) * 0.12; // sides curl up, front/back dip slightly
    bp.setXYZ(i, x, y, z);
  }
  brim.computeVertexNormals();
  add(g, brim, m, 0, 0.012, 0);
  const band = new THREE.CylinderGeometry(0.0745, 0.0752, 0.016, 28, 1, true); band.scale(0.85, 1, 1.07);
  add(g, band, mat(bandColor, 0.5), 0, 0.022, 0);
  return g;
}

// Custom rifles from the gunsmith: stock shape per model, the chosen finish / camo dip, the chosen scope
// (bigger glass = longer tube and bigger bell), turret knobs, and Riley's gold Ballistix turret.
const camoTex = (cols) => texMat('camo' + cols.join(), () => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = cols[0]; x.fillRect(0, 0, 128, 128);
  let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) { x.fillStyle = cols[1 + (i % (cols.length - 1))]; x.beginPath(); const cx = rnd() * 128, cy = rnd() * 128; x.ellipse(cx, cy, 4 + rnd() * 12, 2 + rnd() * 6, rnd() * 3, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 });
});
function customRifle(g, d) {
  const stock = d.camo ? camoTex(d.camo) : mat(d.color, d.style === 'classic' || d.style === 'lever' ? 0.55 : 0.8);
  const metal = mat(d.metal ?? 0x2b2d30, 0.35, 0.75), dark = mat(0x18191b, 0.45, 0.4), gold = mat(0xd9a63a, 0.3, 0.9);
  const st = d.style;
  // stock / chassis
  if (st === 'chassis') {
    add(g, B(0.05, 0.05, 0.4), stock, 0, -0.01, -0.12); add(g, B(0.045, 0.12, 0.05), stock, 0, -0.02, 0.36); // fore-end + buttplate
    add(g, B(0.016, 0.03, 0.3), stock, 0, 0.0, 0.22); add(g, B(0.04, 0.03, 0.14), stock, 0, 0.05, 0.28); // skeleton + cheek riser
    add(g, B(0.03, 0.09, 0.035), dark, 0, -0.07, 0.06, 0.25); add(g, B(0.03, 0.12, 0.05), dark, 0, -0.08, -0.06); // grip + magazine
  } else if (st === 'mountain') {
    add(g, B(0.042, 0.1, 0.4), stock, 0, -0.005, 0.32); add(g, B(0.036, 0.05, 0.38), stock, 0, 0.015, -0.06);
  } else if (st === 'rimfire') {
    add(g, B(0.04, 0.1, 0.34), stock, 0, 0, 0.28); add(g, B(0.036, 0.05, 0.32), stock, 0, 0.015, -0.04); add(g, B(0.02, 0.06, 0.03), dark, 0, -0.04, -0.03);
  } else { // classic & lever: wooden-style stock
    add(g, B(0.05, 0.12, 0.42), stock, 0, 0, 0.32); add(g, B(0.04, 0.06, 0.38), stock, 0, 0.02, -0.06);
  }
  // barrel & action
  const heavy = st === 'chassis' ? 1.5 : st === 'mountain' ? 0.85 : st === 'rimfire' ? 0.8 : 1;
  add(g, C(0.011 * heavy, 0.013 * heavy, st === 'rimfire' ? 0.5 : 0.62, 10), metal, 0, 0.05, st === 'rimfire' ? -0.44 : -0.5, Math.PI / 2);
  add(g, B(0.035, 0.05, 0.2), metal, 0, 0.05, -0.05);
  if (st === 'chassis') add(g, C(0.02, 0.02, 0.06, 8), dark, 0, 0.05, -0.83, Math.PI / 2); // muzzle brake
  if (d.lever) { add(g, C(0.1, 0.1, 0.01, 12), metal, 0, -0.07, 0.04).scale.set(0.35, 1, 0.65); add(g, C(0.016, 0.016, 0.3, 8), stock, 0, -0.02, -0.3, Math.PI / 2); }
  else if (st !== 'rimfire') add(g, C(0.006, 0.006, 0.05, 6), metal, 0.03, 0.06, 0.02, 0, 0, Math.PI / 2); // bolt
  // optics
  if (d.noScope) { add(g, B(0.006, 0.025, 0.012), dark, 0, 0.1, -0.76); add(g, B(0.03, 0.016, 0.01), dark, 0, 0.1, -0.04); return; }
  const L = d.scopeLen || 0.3, bell = d.scopeBell || 0.028, y = 0.115 + bell * 0.3;
  add(g, C(0.017, 0.017, L, 12), dark, 0, y, -0.08, Math.PI / 2); // main tube
  add(g, C(bell, 0.017, 0.07, 12), dark, 0, y, -0.08 - L / 2 - 0.02, Math.PI / 2); // objective bell
  add(g, C(0.022, 0.017, 0.05, 12), dark, 0, y, -0.08 + L / 2 + 0.01, Math.PI / 2); // eyepiece
  add(g, B(0.012, 0.03, 0.02), dark, 0, 0.09, -0.16); add(g, B(0.012, 0.03, 0.02), dark, 0, 0.09, 0.02); // rings
  // turrets: elevation on top, windage on the right; Ballistix elevation turret is tall and gold
  if (d.ballistix) { add(g, C(0.019, 0.019, 0.04, 16), gold, 0, y + 0.035, -0.07); add(g, C(0.02, 0.02, 0.006, 16), dark, 0, y + 0.056, -0.07); }
  else add(g, C(0.014, 0.014, 0.025, 12), dark, 0, y + 0.028, -0.07);
  add(g, C(0.014, 0.014, 0.025, 12), dark, 0.028, y, -0.07, 0, 0, Math.PI / 2);
}

export function makeItemModel(idOrStack) {
  const id = typeof idOrStack === 'string' ? idOrStack : idOrStack.id;
  const d = itemDef(idOrStack); const g = new THREE.Group(); const c = d.color ?? 0x888888;
  const dark = mat(0x222222, 0.5, 0.3), steel = mat(0x666a6e, 0.35, 0.8), wood = mat(c, 0.6);
  switch (d.model) {
    case 'rifle': {
      if (d.custom) { customRifle(g, d); break; }
      add(g, B(0.05, 0.12, 0.42), wood, 0, 0, 0.32); // stock
      add(g, B(0.04, 0.06, 0.38), wood, 0, 0.02, -0.06);
      add(g, C(0.011, 0.013, 0.62, 8), steel, 0, 0.05, -0.5, Math.PI / 2);
      add(g, B(0.035, 0.05, 0.2), steel, 0, 0.05, -0.05);
      if (!d.noScope) { add(g, C(0.022, 0.022, 0.3, 10), dark, 0, 0.12, -0.08, Math.PI / 2); // scope
        add(g, C(0.028, 0.022, 0.06, 10), dark, 0, 0.12, -0.25, Math.PI / 2); }
      else { add(g, B(0.006, 0.025, 0.012), dark, 0, 0.1, -0.76); add(g, B(0.03, 0.016, 0.01), dark, 0, 0.1, -0.04); } // open sights
      if (d.lever) { add(g, C(0.1, 0.1, 0.01, 12), steel, 0, -0.07, 0.04, 0, 0, 0).scale.set(0.35, 1, 0.65); add(g, C(0.016, 0.016, 0.3, 8), wood, 0, -0.02, -0.3, Math.PI / 2); } // lever + tube magazine fore-end
      else add(g, C(0.006, 0.006, 0.05, 6), steel, 0.03, 0.06, 0.02, 0, 0, Math.PI / 2); // bolt
      break;
    }
    case 'shotgun': {
      add(g, B(0.05, 0.12, 0.38), wood, 0, 0, 0.3); add(g, B(0.045, 0.07, 0.25), steel, 0, 0.03, -0.0);
      if (d.double) { for (const s of [0.014, -0.014]) add(g, C(0.012, 0.012, 0.7, 8), steel, 0, 0.06 + s * 0.8, -0.48, Math.PI / 2); add(g, B(0.04, 0.045, 0.24), wood, 0, 0.0, -0.3); }
      else { add(g, C(0.012, 0.012, 0.7, 8), steel, 0, 0.06, -0.48, Math.PI / 2); add(g, C(0.02, 0.02, 0.22, 8), wood, 0, 0.02, -0.35, Math.PI / 2); }
      if (d.slug) { add(g, C(0.02, 0.02, 0.2, 10), dark, 0, 0.12, -0.12, Math.PI / 2); add(g, B(0.016, 0.03, 0.08), dark, 0, 0.1, -0.76); } // low-power scope + rifled barrel sight
      break;
    }
    case 'pistol': {
      add(g, B(0.032, 0.04, 0.2), steel, 0, 0.0, -0.06); // slide
      add(g, B(0.028, 0.03, 0.14), dark, 0, -0.03, -0.02); // frame
      add(g, B(0.03, 0.1, 0.045), dark, 0, -0.08, 0.07, 0.2); // grip
      add(g, C(0.009, 0.009, 0.05, 8), dark, 0, 0.0, -0.18, Math.PI / 2); add(g, B(0.006, 0.01, 0.01), dark, 0, 0.026, -0.15); add(g, B(0.008, 0.01, 0.01), dark, 0, 0.026, 0.03);
      break;
    }
    case 'revolver': {
      const L = d.big ? 0.26 : 0.19; const wd = d.name.includes('Cap') ? mat(0x5a4a2a, 0.5, 0.3) : steel;
      add(g, C(0.012, 0.012, L, 8), wd, 0, 0.015, -0.06 - L / 2, Math.PI / 2); // barrel
      if (d.big) add(g, B(0.018, 0.03, L * 0.8), steel, 0, -0.01, -0.06 - L * 0.4); // underlug
      add(g, C(0.026, 0.026, 0.06, 10), wd, 0, 0.012, -0.02, Math.PI / 2); // cylinder
      add(g, B(0.026, 0.045, 0.08), wd, 0, 0.0, 0.03); // frame
      add(g, B(0.03, 0.11, 0.05), mat(c, 0.55), 0, -0.07, 0.08, 0.25); // wood grip
      add(g, B(0.007, 0.012, 0.01), dark, 0, 0.04, -0.06 - L); add(g, B(0.014, 0.025, 0.012), dark, 0, 0.044, 0.06, -0.3); // sights / hammer
      break;
    }
    case 'muzzle': {
      add(g, B(0.05, 0.12, 0.4), wood, 0, 0, 0.32); add(g, B(0.04, 0.06, 0.4), wood, 0, 0.02, -0.06);
      add(g, C(0.014, 0.016, 0.68, 8), steel, 0, 0.05, -0.52, Math.PI / 2); add(g, B(0.035, 0.05, 0.16), steel, 0, 0.055, -0.04);
      add(g, C(0.006, 0.006, 0.6, 5), mat(0xb08a4a, 0.5, 0.4), 0, -0.012, -0.4, Math.PI / 2); // ramrod
      add(g, C(0.022, 0.022, 0.3, 10), dark, 0, 0.12, -0.08, Math.PI / 2); add(g, C(0.028, 0.022, 0.06, 10), dark, 0, 0.12, -0.25, Math.PI / 2); // scope
      break;
    }
    case 'flintlock': {
      const brass = mat(0xb08a3a, 0.35, 0.7);
      add(g, B(0.05, 0.12, 0.44), wood, 0, -0.01, 0.34); add(g, B(0.04, 0.055, 0.62), wood, 0, 0.0, -0.18); add(g, B(0.034, 0.045, 0.22), wood, 0, -0.01, -0.62); // curved long stock
      add(g, C(0.013, 0.015, 1.0, 8), steel, 0, 0.06, -0.52, Math.PI / 2); // long octagon-ish barrel
      add(g, B(0.016, 0.05, 0.06), brass, 0.03, 0.045, 0.0); // lock plate
      add(g, B(0.012, 0.045, 0.012), dark, 0.034, 0.1, 0.04, 0.4); add(g, B(0.014, 0.028, 0.012), steel, 0.03, 0.085, -0.04, -0.2); // cock + frizzen
      add(g, B(0.006, 0.01, 0.01), dark, 0, 0.082, -1.0); add(g, B(0.04, 0.01, 0.1), brass, 0, -0.035, 0.52); // front sight, butt plate
      add(g, C(0.006, 0.006, 0.9, 5), mat(0xb08a4a, 0.5, 0.4), 0, -0.012, -0.45, Math.PI / 2); // ramrod
      break;
    }
    case 'bow': {
      const riser = mat(c, 0.6); add(g, B(0.04, 0.3, 0.05), riser);
      add(g, B(0.03, 0.32, 0.03), dark, 0, 0.28, 0.06, -0.35); add(g, B(0.03, 0.32, 0.03), dark, 0, -0.28, 0.06, 0.35);
      add(g, C(0.035, 0.035, 0.02, 12), dark, 0, 0.44, 0.12, 0, 0, Math.PI / 2); add(g, C(0.035, 0.035, 0.02, 12), dark, 0, -0.44, 0.12, 0, 0, Math.PI / 2);
      add(g, C(0.002, 0.002, 0.88, 3), mat(0xdddddd), 0, 0, 0.14); break;
    }
    case 'ammo': labelBox(g, 0.12, 0.07, 0.07, c, d.name.split(' ')[0]); break;
    case 'binos': {
      for (const s of [-1, 1]) { add(g, C(0.03, 0.03, 0.14, 12), mat(c, 0.6), s * 0.037, 0.04, 0, Math.PI / 2); add(g, C(0.022, 0.022, 0.03, 12), dark, s * 0.037, 0.04, 0.08, Math.PI / 2); }
      add(g, B(0.04, 0.02, 0.06), dark, 0, 0.04, 0.02); break;
    }
    case 'rangefinder': add(g, B(0.11, 0.07, 0.04), mat(c), 0, 0.035, 0); add(g, C(0.015, 0.015, 0.02, 10), dark, 0.03, 0.04, -0.03, Math.PI / 2); break;
    case 'call': add(g, C(0.016, 0.022, d.name.includes('Bugle') ? 0.5 : 0.13, 10), mat(c, 0.5), 0, 0.02, 0, 0, 0, Math.PI / 2); add(g, C(0.006, 0.006, 0.4, 4), mat(0x222222), 0, 0.02, 0.03, 0, 0, Math.PI / 2); break;
    case 'cone': add(g, C(0.09, 0.03, 0.4, 12, true), mat(c, 0.9), 0, 0.09, 0, 0, 0, Math.PI / 2); break;
    case 'antlers': {
      const am = mat(c, 0.8);
      for (const s of [-1, 1]) { add(g, C(0.015, 0.022, 0.36, 6), am, s * 0.1, 0.18, 0, 0, 0, s * 0.5); for (let k = 0; k < 3; k++) add(g, C(0.008, 0.012, 0.14, 5), am, s * (0.13 + k * 0.03), 0.12 + k * 0.08, 0.03, -0.5, 0, s * -0.3); }
      break;
    }
    case 'jacket': {
      const m = d.tex === 'camo' ? texMat('camoJ' + c, () => new THREE.MeshStandardMaterial({ map: Tex.camo(c), roughness: 0.9 })) : d.tex === 'plaid' ? texMat('plaidJ', () => new THREE.MeshStandardMaterial({ map: Tex.plaid(0xa3241f, 0x1d1d1d), roughness: 0.9 })) : mat(c, 0.85);
      add(g, B(0.46, 0.62, 0.14), m, 0, -0.31, 0); add(g, B(0.12, 0.56, 0.12), m, -0.29, -0.3, 0, 0, 0, 0.12); add(g, B(0.12, 0.56, 0.12), m, 0.29, -0.3, 0, 0, 0, -0.12);
      add(g, C(0.008, 0.008, 0.44, 4), steel, 0, 0.02, 0, 0, 0, Math.PI / 2); add(g, C(0.006, 0.006, 0.1, 4), steel, 0, 0.07, 0); break; // hanger
    }
    case 'vest': add(g, B(0.44, 0.55, 0.1), mat(c, 0.7), 0, -0.28, 0); add(g, C(0.008, 0.008, 0.42, 4), steel, 0, 0.02, 0, 0, 0, Math.PI / 2); break;
    case 'pants': {
      const m = d.tex === 'camo' ? texMat('camoJ' + c, () => new THREE.MeshStandardMaterial({ map: Tex.camo(c), roughness: 0.9 })) : mat(c, 0.85);
      add(g, B(0.38, 0.18, 0.12), m, 0, -0.1, 0); add(g, B(0.17, 0.75, 0.11), m, -0.1, -0.55, 0); add(g, B(0.17, 0.75, 0.11), m, 0.1, -0.55, 0);
      add(g, C(0.008, 0.008, 0.4, 4), steel, 0, 0.02, 0, 0, 0, Math.PI / 2); break;
    }
    case 'hat': add(g, new THREE.SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(c, 0.9), 0, 0.02, 0); add(g, C(0.1, 0.1, 0.05, 12), mat(c, 0.9), 0, 0.03, 0); add(g, new THREE.SphereGeometry(0.03, 8, 6), mat(c, 0.9), 0, 0.13, 0); break;
    case 'cowboy': g.add(cowboyHat(c, d.band ?? 0x2a1c12, d.straw)); break;
    case 'cap': add(g, new THREE.SphereGeometry(0.095, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(c, 0.8), 0, 0.01, 0); add(g, B(0.16, 0.012, 0.1), mat(c, 0.8), 0, 0.012, 0.1); add(g, B(0.06, 0.04, 0.005), mat(0xe8dcb8), 0, 0.05, 0.093); break;
    case 'gloves': add(g, B(0.1, 0.02, 0.2), mat(c), -0.06, 0.01, 0); add(g, B(0.1, 0.02, 0.2), mat(c), 0.06, 0.012, 0.02, 0, 0.2); break;
    case 'boots': {
      for (const s of [-1, 1]) { add(g, B(0.1, 0.26, 0.11), mat(c, 0.7), s * 0.065, 0.13, -0.04); add(g, B(0.1, 0.1, 0.28), mat(c, 0.7), s * 0.065, 0.05, 0.03); add(g, B(0.105, 0.025, 0.29), dark, s * 0.065, 0.012, 0.03); }
      break;
    }
    case 'pack': add(g, B(0.3, 0.48, 0.18), mat(c, 0.85), 0, 0.24, 0); add(g, B(0.26, 0.2, 0.06), mat(c, 0.85), 0, 0.18, 0.11); add(g, B(0.04, 0.4, 0.03), dark, -0.09, 0.26, -0.1); add(g, B(0.04, 0.4, 0.03), dark, 0.09, 0.26, -0.1); break;
    case 'framepack': add(g, B(0.34, 0.66, 0.22), mat(c, 0.85), 0, 0.36, 0); add(g, B(0.03, 0.75, 0.03), steel, -0.16, 0.38, -0.13); add(g, B(0.03, 0.75, 0.03), steel, 0.16, 0.38, -0.13); add(g, B(0.36, 0.03, 0.25), steel, 0, 0.02, -0.02); break;
    case 'tentbag': add(g, C(0.09, 0.09, 0.55, 12), mat(c, 0.85), 0, 0.09, 0, 0, 0, Math.PI / 2); break;
    case 'stuffsack': add(g, C(0.11, 0.11, 0.32, 12), mat(c, 0.85), 0, 0.16, 0); break;
    case 'stove': add(g, B(0.4, 0.1, 0.24), mat(c, 0.5, 0.3), 0, 0.05, 0); add(g, B(0.4, 0.2, 0.01), mat(c, 0.5, 0.3), 0, 0.2, -0.12); break;
    case 'lantern': add(g, C(0.06, 0.07, 0.18, 10), mat(0xf0e8c0, 0.2), 0, 0.12, 0); add(g, C(0.07, 0.07, 0.03, 10), dark, 0, 0.02, 0); add(g, C(0.05, 0.05, 0.03, 10), dark, 0, 0.23, 0); break;
    case 'axe': add(g, C(0.016, 0.018, 0.5, 6), mat(0x8a6a4a), 0, 0.02, 0, 0, 0, Math.PI / 2); add(g, B(0.03, 0.12, 0.09), mat(c, 0.4, 0.6), 0.25, 0.04, 0); break;
    case 'firewood': for (let i = 0; i < 6; i++) add(g, C(0.05, 0.05, 0.4, 6), mat(0x6a4a2a), (i % 3 - 1) * 0.1, 0.05 + Math.floor(i / 3) * 0.09, 0, Math.PI / 2); break;
    case 'bottle': add(g, C(0.035, 0.035, 0.22, 10), mat(c, 0.3, 0.2), 0, 0.11, 0); add(g, C(0.02, 0.02, 0.03, 8), dark, 0, 0.235, 0); break;
    case 'thermos': add(g, C(0.04, 0.04, 0.28, 10), mat(c, 0.4, 0.4), 0, 0.14, 0); add(g, C(0.043, 0.043, 0.05, 10), dark, 0, 0.3, 0); break;
    case 'can': add(g, C(0.035, 0.035, 0.12, 10), mat(c, 0.4, 0.5), 0, 0.06, 0); break;
    case 'knife': add(g, B(0.025, 0.02, 0.11), mat(c, 0.7), 0, 0.01, 0.06); add(g, B(0.008, 0.025, 0.12), steel, 0, 0.012, -0.06); break;
    case 'sticks': for (const s of [-1, 0, 1]) add(g, C(0.01, 0.01, 1.4, 5), mat(c), s * 0.02, 0.02, 0, Math.PI / 2, 0, s * 0.05); break;
    case 'treestand': add(g, B(0.5, 0.04, 0.6), dark, 0, 0.02, 0); add(g, B(0.5, 0.45, 0.04), dark, 0, 0.25, -0.3); add(g, B(0.4, 0.05, 0.3), mat(0x4a4a3a), 0, 0.3, -0.12); break;
    case 'trailcam': add(g, B(0.1, 0.15, 0.07), texMat('tcam', () => new THREE.MeshStandardMaterial({ map: Tex.camo(0x5a5a3a), roughness: 0.9 })), 0, 0.075, 0); add(g, C(0.018, 0.018, 0.02, 10), dark, 0, 0.1, 0.04, Math.PI / 2); break;
    case 'decoy': add(g, new THREE.SphereGeometry(0.1, 10, 8), mat(0x6a5a3a), 0, 0.06, 0).scale.set(1, 0.6, 1.7); add(g, new THREE.SphereGeometry(0.045, 8, 6), mat(0x1f5a2a, 0.4), 0, 0.13, 0.15); break;
    case 'rod': add(g, C(0.004, 0.009, 1.9, 5), mat(c, 0.4), 0, 0.95, 0); add(g, C(0.028, 0.028, 0.035, 10), steel, 0.02, 0.35, 0, 0, 0, Math.PI / 2); add(g, C(0.014, 0.014, 0.3, 6), mat(0x5a3a22), 0, 0.15, 0); break;
    case 'tackle': add(g, B(0.36, 0.16, 0.18), mat(c, 0.5), 0, 0.08, 0); add(g, B(0.12, 0.03, 0.03), dark, 0, 0.175, 0); break;
    case 'cooler': {
      const cap = d.capacity > 40 ? 1.25 : 1; add(g, B(0.62 * cap, 0.36 * cap, 0.38 * cap), mat(c, 0.5), 0, 0.18 * cap, 0); add(g, B(0.64 * cap, 0.06, 0.4 * cap), mat(c === 0xe8e8e2 ? 0x2a5aa0 : 0x3a3a30, 0.5), 0, 0.37 * cap, 0);
      add(g, B(0.08, 0.03, 0.03), dark, -0.25 * cap, 0.3 * cap, 0.2 * cap); add(g, B(0.08, 0.03, 0.03), dark, 0.25 * cap, 0.3 * cap, 0.2 * cap); break;
    }
    case 'jerrycan': add(g, B(0.17, 0.46, 0.34), mat(c, 0.4, 0.3), 0, 0.23, 0); add(g, B(0.06, 0.05, 0.16), mat(c, 0.4, 0.3), 0, 0.48, -0.04); add(g, C(0.02, 0.02, 0.06, 8), dark, 0, 0.48, 0.12); break;
    case 'snack': add(g, B(0.14, 0.03, 0.08), mat(c, 0.5), 0, 0.015, 0); break;
    case 'headlamp': add(g, new THREE.TorusGeometry(0.08, 0.01, 6, 16), dark, 0, 0.01, 0, Math.PI / 2); add(g, B(0.05, 0.035, 0.03), mat(0x555555), 0, 0.02, 0.08); break;
    case 'quarter': add(g, new THREE.SphereGeometry(0.2, 10, 8), mat(0xe8e2d0, 0.95), 0, 0.15, 0).scale.set(1, 0.8, 1.6); break; // in a game bag
    case 'meatpkg': add(g, B(0.2, 0.06, 0.14), mat(0xe8e2d0, 0.9), 0, 0.03, 0); add(g, B(0.08, 0.002, 0.05), mat(0x2a2a2a), 0, 0.061, 0); break;
    case 'hide': add(g, B(0.6, 0.12, 0.5), mat(c, 0.95), 0, 0.06, 0); break;
    case 'skull': add(g, new THREE.SphereGeometry(0.1, 10, 8), mat(0xe8e2d0, 0.6), 0, 0.08, 0).scale.set(1, 0.8, 1.6); break;
    case 'bird': add(g, new THREE.SphereGeometry(0.12, 10, 8), mat(c, 0.9), 0, 0.1, 0).scale.set(1, 0.8, 1.5); break;
    default: labelBox(g, 0.16, 0.12, 0.1, c, (d.name || id).split(' ')[0]);
  }
  g.userData.itemId = id;
  mergeChildren(g); // one draw call per material instead of one per part
  return g;
}
