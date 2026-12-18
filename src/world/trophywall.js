// The Monster Wall at Corlanes Sporting Goods. Six frames, one per monster. A frame is empty ("not yet photographed") until you
// sell Greg a photo of that monster (left to right: Bigfoot, Yeti, Wendigo, Rougarou, El Silbón, Old Gnash); then your best photo of it hangs there with a brass plaque (name and what it paid). Relics
// (the Sea Serpent Tooth, a Bone from El Silbón's Sack) can be hung under their frames for a bonus. Fill the whole wall and Greg pays a
// one-time $5,000 "Monster Hunter" bonus. The wall is read from g.stats.photos (wall / relics / wallBonus), so it follows saves.
import * as THREE from 'three';
import { Mats } from './buildings.js';
import { MONSTERS, MONSTER_IDS } from '../data/monsters.js';
import { fmtMoney } from '../core/utils.js';

const BONUS = 5000, RELICS = { seamonster: ['serpent_tooth', 'Sea Serpent Tooth'], elilbon: ['silver_spur', 'Bone from the Sack'] };

export function buildTrophyWall(game, b, cx, cy, cz) {
  const S = () => (game.stats.photos ||= { shots: 0, best: {}, sold: {}, earned: 0 }), n = MONSTER_IDS.length, gap = 1.42, x0 = cx - ((n - 1) * gap) / 2;
  b.box(n * gap + 0.5, 2.5, 0.06, Mats.wood(0x3e2a1a), cx, cy, cz + 0.02, { collide: false, cast: false });
  b.sign('MONSTER WALL', 4.4, 0.5, cx, cy + 1.5, cz - 0.04, { w: 768, h: 100, bg: '#1e1612', fg: '#e8c860', border: '#c9a24a' }, Math.PI);
  const W = (game.trophywall = { frames: {}, sig: '', t: 0 });
  const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  MONSTER_IDS.forEach((id, i) => {
    const M = MONSTERS[id], fx = x0 + (n - 1 - i) * gap; // the frames face -z, so seen from inside the store the row runs right to left
    const frame = b.box(1.2, 0.94, 0.06, Mats.wood(0x2a1a0e), fx, cy + 0.12, cz - 0.02, { collide: false, cast: false });
    const pic = mkCanvas(320, 200), pt = new THREE.CanvasTexture(pic); pt.colorSpace = THREE.SRGBColorSpace;
    const plate = mkCanvas(512, 96), plt = new THREE.CanvasTexture(plate); plt.colorSpace = THREE.SRGBColorSpace;
    const picM = b.plane(1.02, 0.64, new THREE.MeshBasicMaterial({ map: pt }), fx, cy + 0.12, cz - 0.06, Math.PI);
    const plM = b.plane(1.12, 0.21, new THREE.MeshBasicMaterial({ map: plt }), fx, cy - 0.58, cz - 0.05, Math.PI);
    // relic hook (hidden until hung)
    const relic = new THREE.Group(); relic.position.set(fx, cy - 0.86, cz - 0.1); relic.visible = false; b.group.add(relic);
    if (id === 'seamonster') { const t = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 8), Mats.plain(0xe8e4d2, 0.5)); t.rotation.z = Math.PI; relic.add(t); }
    if (id === 'elilbon') { const bm = Mats.plain(0xeee6d0, 0.6), sh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.34, 7), bm); sh.rotation.z = Math.PI / 2; relic.add(sh); for (const sd of [-1, 1]) { const kn = new THREE.Mesh(new THREE.SphereGeometry(0.03, 7, 6), bm); kn.position.x = sd * 0.17; relic.add(kn); } }
    W.frames[id] = { id, pic, pt, plate, plt, relic, shown: null, picM };
    game.interact?.add(picM, { prompt: () => { const w = S().wall?.[id]; return w ? `${M.name}: ${fmtMoney(w.value)} photo [E]` : `${M.name}: empty frame [E]`; }, action: () => W.inspect(id), range: 3.2, size: 1.2 });
  });
  W.paint = (id) => {
    const F = W.frames[id], w = S().wall?.[id], M = MONSTERS[id], x = F.pic.getContext('2d'), p = F.plate.getContext('2d');
    x.fillStyle = '#1a1410'; x.fillRect(0, 0, 320, 200);
    if (!w) { x.fillStyle = '#3a2c20'; x.fillRect(8, 8, 304, 184); x.fillStyle = '#7a6040'; x.font = 'bold 64px serif'; x.textAlign = 'center'; x.fillText(M.icon, 160, 98); x.font = '20px monospace'; x.fillStyle = '#a08860'; x.fillText('NOT YET PHOTOGRAPHED', 160, 148); F.pt.needsUpdate = true; }
    else { const im = new Image(); im.onload = () => { x.drawImage(im, 0, 0, 320, 200); F.pt.needsUpdate = true; }; im.src = w.img; }
    p.fillStyle = '#b8924a'; p.fillRect(0, 0, 512, 96); p.fillStyle = '#4a3418'; p.fillRect(6, 6, 500, 84); p.fillStyle = '#f4e4b0'; p.textAlign = 'center'; p.font = 'bold 38px serif'; p.fillText(M.name.toUpperCase(), 256, 42);
    p.font = '24px monospace'; p.fillStyle = w ? '#e8c860' : '#9a8460'; p.fillText(w ? `${w.detail || ''} · ${fmtMoney(w.value)}`.slice(0, 40) : M.persona, 256, 76); F.plt.needsUpdate = true;
    F.relic.visible = !!S().relics?.[id];
  };
  W.refresh = () => { const s = S(); const sig = MONSTER_IDS.map((id) => `${s.wall?.[id]?.value || 0}${s.relics?.[id] ? 'r' : ''}`).join('|'); if (sig === W.sig) return; W.sig = sig; for (const id of MONSTER_IDS) W.paint(id); };
  W.update = (dt) => { W.t -= dt; if (W.t > 0) return; W.t = 1.5; W.refresh(); };
  W.count = () => MONSTER_IDS.filter((id) => S().wall?.[id]).length;
  W.inspect = (id) => {
    const g = game, s = S(), M = MONSTERS[id], w = s.wall?.[id], rel = RELICS[id];
    if (rel && !s.relics?.[id] && g.inventory.items.find((q) => q.id === rel[0])) { const q = g.inventory.items.find((it) => it.id === rel[0]); g.inventory.removeStack(q, 1); (s.relics ||= {})[id] = true; g.economy.earn(400, `Hung ${rel[1]}`); g.audio?.cash(); g.ui.subtitle(`Greg: Now THAT belongs on the wall. Let me find a nail... There. Four hundred for the ${rel[1].toLowerCase()}, and I will tell every customer who bought it for you.`, 7); W.refresh(); return; }
    if (!w) { g.ui.subtitle(`${M.name}: ${M.guide} ${rel ? `(Hang its relic here, the ${rel[1]}, for a bonus.)` : ''} Sell Greg a photo to fill this frame.`, 12); return; }
    g.ui.subtitle(`${M.name} · "${M.persona}". Best photo: ${w.detail || ''}, worth ${fmtMoney(w.value)}. ${s.sold?.[id] ? `Photos sold: ${s.sold[id]}.` : ''} ${W.count()}/${n} on the wall.`, 9);
  };
  W.checkBonus = () => { const s = S(); if (W.count() === n && !s.wallBonus) { s.wallBonus = true; game.economy.earn(BONUS, 'Monster Hunter bonus'); game.audio?.cash(); game.ui.note(`The Monster Wall is complete! Greg pays a ${fmtMoney(BONUS)} Monster Hunter bonus.`, 'good'); setTimeout(() => game.ui.subtitle('Greg: Six for six. Whole wall, and every frame a real photo. I have been running this store thirty years and nobody has done that. Take the bonus. Take the stool by the stove, too. You earned it.', 9), 600); } };
  W.refresh();
}
