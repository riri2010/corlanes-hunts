// Your own look: body, face, hair and clothes colours. A look is a small object of numbers, each one a pick from the lists below.
// 0 is always how you start out, so an empty look is the hunter everybody begins with. It lives in game.stats.look and is saved with
// the game; pack() turns it into a short string for friends in multiplayer, and unpack() is careful with what it's given.
const c = (n, v) => ({ n, v });
export const SKIN = [0xd9a88a, 0xf4d2bc, 0xe8bc9c, 0xc89070, 0xa8714e, 0x8a5a3a, 0x6a4028, 0x4a2c1c, 0x7ab05a, 0x6a9ac8].map((v, i) => c(i < 8 ? 'Skin' : ['Green', 'Blue'][i - 8], v));
export const EYES = [c('Green', 0x4a6a3a), c('Brown', 0x4a2e18), c('Blue', 0x3a7ab8), c('Grey', 0x7a8a94), c('Hazel', 0x8a6a2a), c('Red', 0xc81a1a), c('Gold', 0xe8b020)];
export const HAIRC = [c('Brown', 0x4a3222), c('Black', 0x14100e), c('Dark brown', 0x2e1e14), c('Light brown', 0x7a5636), c('Blond', 0xc89a52), c('Ginger', 0xa8481a), c('Grey', 0x8a8a86), c('White', 0xe4e0d8), c('Red', 0xc01818), c('Blue', 0x1a4ac8), c('Green', 0x2a9a3a), c('Pink', 0xe85aa0), c('Purple', 0x6a2aa8), c('Orange', 0xff7a10)];
export const DYE = [c('As bought', null), c('Black', 0x1a1a1c), c('White', 0xe8e4da), c('Grey', 0x6a6e72), c('Red', 0xb0201a), c('Blaze orange', 0xff6a00), c('Yellow', 0xe8b820), c('Corlanes green', 0x1e4a30), c('Lime', 0x6ac020), c('Teal', 0x1a7a7a), c('Blue', 0x1e4aa8), c('Denim', 0x3a5a8a), c('Purple', 0x5a2a8a), c('Pink', 0xe86aa0), c('Brown', 0x5a3a22), c('Tan', 0xa88a5a)];
export const LISTS = {
  body: ['Man', 'Woman'], skin: SKIN, eyes: EYES,
  hair: ['Short', 'Buzz cut', 'Bald', 'Thin on top', 'Mullet', 'Long', 'Ponytail', 'Bun', 'Curly', 'Mohawk'], hairC: HAIRC,
  beard: ['A bit of stubble', 'Clean shaven', 'Heavy stubble', 'Moustache', 'Handlebar', 'Goatee', 'Beard', 'Big beard'], beardC: [c('Same as hair', null), ...HAIRC],
  build: ['Regular', 'Skinny', 'Strong', 'Big belly', 'Huge'], height: ['Regular', 'Short', 'Tall'],
  glasses: ['None', 'Glasses', 'Sunglasses', 'Mirror shades', 'Eye patch'], paint: ['None', 'Black stripes', 'Camo', 'Skull', 'Bandit'],
  belt: [c('Brown', 0x4a2a16), c('Black', 0x18161a), c('Tan', 0xa87a4a), c('White', 0xe0d8c8), c('Red', 0x8a1a16), c('Blue', 0x1e3a7a)],
  jacketC: DYE, vestC: DYE, pantsC: DYE, hatC: DYE, glovesC: DYE, bootsC: DYE, pattern: ['As bought', 'Plain', 'Plaid', 'Camo'],
  face: ['Face 1', 'Face 2', 'Face 3', 'Face 4', 'Face 5', 'Face 6', 'Face 7', 'Face 8', 'Face 9'], // (new rows go at the end, so old codes keep working)
};
const KEYS = Object.keys(LISTS), WEAR = ['jacket', 'vest', 'pants', 'hat', 'gloves', 'boots'];
export const pick = (L, k) => { const n = L?.[k] | 0; return LISTS[k][n] ? n : 0; };
export const pack = (L) => KEYS.map((k) => pick(L, k)).join('.').replace(/(\.0)+$/, '');
export const unpack = (s) => { const v = String(s || '').split('.'), L = {}; KEYS.forEach((k, i) => { const n = parseInt(v[i], 10); if (n > 0 && LISTS[k][n]) L[k] = n; }); return L; };
export function randomLook(old = {}) { const L = { ...old }; for (const k of ['face', 'skin', 'eyes', 'hair', 'hairC', 'beard', 'build', 'height', 'glasses', 'paint']) L[k] = Math.floor(Math.random() * LISTS[k].length); if (Math.random() < 0.6) L.paint = 0; if (Math.random() < 0.5) L.glasses = 0; if (Math.random() < 0.8) L.skin = Math.floor(Math.random() * 8); if (L.body) L.beard = 1; L.beardC = 0; for (const k of WEAR) L[k + 'C'] = Math.random() < 0.4 ? 0 : Math.floor(Math.random() * DYE.length); return L; }

const STYLE = [undefined, 'buzz', 'bald', 'thin', 'mullet', 'long', 'ponytail', 'bun', 'curly', 'mohawk'], BUILD = [[1, 1], [0.92, 0.94], [1.12, 1], [1.08, 1.5], [1.24, 1.72]];
// puts a look onto the description buildHuman gets
export function applyLook(o, L) {
  if (!L) return o; const at = (k) => pick(L, k), col = (k) => LISTS[k][at(k)].v; o.skin = col('skin'); o.eyes = col('eyes'); o.hair = col('hairC'); if (at('hair')) o.style = STYLE[at('hair')]; if (at('body')) o.fem = 1; if (at('face')) o.face = at('face');
  const b = at('beard'), bc = col('beardC') ?? o.hair; if (b === 1) o.stubble = 0; else if (b === 2) o.stubble = 0.85; else if (b === 3) o.stache = bc; else if (b === 4) { o.stache = bc; o.curl = 1; } else if (b === 5) { o.beard = bc; o.goatee = 1; } else if (b > 5) { o.beard = bc; if (b === 7) o.bigBeard = 1; }
  const [w, y] = BUILD[at('build')]; if (w !== 1) o.wide = w; if (y !== 1) o.belly = y; const h = at('height'); if (h) o.scale = h === 1 ? 0.93 : 1.06;
  const g = at('glasses'); if (g === 1) o.glasses = 1; else if (g === 4) o.patch = 1; else if (g) o.shades = g - 1; if (at('paint')) o.paint = at('paint');
  const dye = (k, f) => { const v = col(k + 'C'); if (v !== null && o[f] !== undefined) o[f] = v; }; dye('jacket', 'shirt'); dye('vest', 'vest'); dye('pants', 'pants'); dye('gloves', 'gloves'); dye('boots', 'boots'); for (const f of ['hat', 'cap', 'toque']) dye('hat', f);
  const p = at('pattern'); if (p === 1) { delete o.shirtTex; delete o.shirt2; } else if (p === 2) { o.shirtTex = 'plaid'; o.shirt2 = 0x1d1d1d; } else if (p === 3) { o.shirtTex = 'camo'; delete o.shirt2; }
  return o;
}
export const beltColor = (L) => LISTS.belt[pick(L, 'belt')].v;
