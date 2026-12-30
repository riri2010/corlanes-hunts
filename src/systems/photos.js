// Monster photography. Buy a camera from Greg (his field guide), press = to raise it, click to shoot. A photo of Bigfoot, the Yeti,
// the Wendigo, the Rougarou or Old Gnash goes into your inventory (and the Photos tab) rated for size, framing, light and action.
// Show the photo to Greg: he reacts in his own words and pays by quality, with a first-photo bonus per monster.
import * as THREE from 'three';
import { MONSTERS, MONSTER_IDS } from '../data/monsters.js';
import { fmtMoney, esc, clamp, pick } from '../core/utils.js';

const SIZE = { bigfoot: 2.6, yeti: 3.0, wendigo: 3.2, rougarou: 2.2, elilbon: 3.3, skinwalker: 1.8, cocainebear: 2.6, seamonster: 6, ufo: 9 };
const LIFT = { bigfoot: 1.4, yeti: 2.2, wendigo: 2.4, rougarou: 1.5, elilbon: 2.4, skinwalker: 0.9, cocainebear: 1.6 }; // eye-level offset above their feet
const ACTION = new Set(['chase', 'lunge', 'strike', 'beam']);
const CAMERA_PRICE = 149;
const rate = (q) => (q < 0.2 ? 'blurry smudge' : q < 0.45 ? 'decent' : q < 0.8 ? 'good' : q < 1.15 ? 'excellent' : 'legendary');

export class Photos {
  constructor(game) {
    this.game = game; this.on = false; this.cool = 0;
    const el = document.createElement('div'); el.id = 'viewfinder'; el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40;display:none;font:600 13px monospace;color:#fff;text-shadow:0 0 3px #000';
    el.innerHTML = '<div style="position:absolute;inset:9% 12%;border:2px solid rgba(255,255,255,.55);border-radius:4px;box-shadow:0 0 0 9999px rgba(0,0,0,.18)"></div><div style="position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px;border:2px solid rgba(255,255,255,.8);border-radius:50%"></div><div style="position:absolute;left:12%;bottom:10.5%;margin-left:10px">● REC-READY · click to shoot · = to lower</div>';
    this.flash = document.createElement('div'); this.flash.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:41;transition:opacity .5s'; document.body.append(el, this.flash); this.el = el;
  }
  get stats() { const s = this.game.stats; return (s.photos ||= { shots: 0, best: {}, sold: {}, earned: 0 }); }
  hasCamera() { return this.game.inventory.has('camera'); }
  toggle(force) {
    const g = this.game, on = force ?? !this.on;
    if (on) { if (!this.hasCamera()) { g.ui.note('You need a camera. Greg sells one (ask him about the monsters).', 'bad'); return; } g.fishing?.putAway(); g.spearfish?.putAway(); if (g.inventory.weapon) { g.inventory.weapon = null; g.hunting?.onEquip(); } g.ui.note('Camera up. Click to shoot, = to lower. Monsters closer and centred score best.', 'info'); }
    this.on = on; this.el.style.display = on ? 'block' : 'none'; g.audio?.click();
  }
  update(dt) {
    const g = this.game, inp = g.input; this.cool -= dt;
    if (!g.playing) { if (this.on) this.toggle(false); return; }
    if (inp.hit('Equal') && !g.modal) { if (this.on) this.toggle(false); else g.hunting?.pick('camera'); }
    if (!this.on) return;
    if (g.modal) { this.toggle(false); return; }
    if (!this.hasCamera()) { this.toggle(false); return; }
    if (g.inventory.weapon) { this.toggle(false); return; } // a gun was drawn (slot keys, fishing, etc.)
    if (inp.click(0) && this.cool <= 0) this.shoot();
  }
  list() {
    const g = this.game, out = [];
    for (const id of ['bigfoot', 'yeti', 'wendigo', 'rougarou', 'elilbon', 'skinwalker', 'cocainebear']) { const m = g[id]; if (m && m.state !== 'gone' && m.model?.visible && !m.hiding) out.push({ id, pos: m.pos.clone().add(new THREE.Vector3(0, LIFT[id], 0)), state: m.state }); }
    const s = g.seamonster; if (s && s.state !== 'away' && s.group.visible && s.sp[0].y > (s.wl || 0) - 0.3) out.push({ id: 'seamonster', pos: s.sp[0].clone(), state: s.state });
    const u = g.ufo; if (u && u.state !== 'gone' && u.model.visible) out.push({ id: 'ufo', pos: u.pos.clone(), state: u.state });
    return out;
  }
  shoot() {
    const g = this.game, R = g.renderer, S = this.stats; this.cool = 1.1; S.shots++;
    this.flash.style.transition = 'none'; this.flash.style.opacity = 0.85; requestAnimationFrame(() => { this.flash.style.transition = 'opacity .5s'; this.flash.style.opacity = 0; }); g.audio?.click(); setTimeout(() => g.audio?.click(), 70);
    const W = 320, H = 200; this.rt ||= new THREE.WebGLRenderTarget(W, H); this.pc ||= new THREE.PerspectiveCamera(60, W / H, 0.1, 700);
    const pc = this.pc; g.camera.updateMatrixWorld(true); pc.fov = g.camera.fov; pc.updateProjectionMatrix(); g.camera.getWorldPosition(pc.position); g.camera.getWorldQuaternion(pc.quaternion); pc.updateMatrixWorld(true);
    // what's in the frame?
    const tanV = Math.tan(THREE.MathUtils.degToRad(pc.fov) / 2); const speed = Math.abs(g.player.vehicle ? g.player.vehicle.speed || 0 : g.player.speed || 0);
    let best = null;
    for (const m of this.list()) {
      const v = m.pos.clone().project(pc); const dist = pc.position.distanceTo(m.pos);
      if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 0.88 || Math.abs(v.y) > 0.88 || dist > 320) continue;
      if (g.physics.segment(pc.position, m.pos, { trees: true, terrain: true }) !== null) continue; // something is in the way
      const frac = (SIZE[m.id] / dist) / (2 * tanV); // how tall it is in the frame
      const size = clamp(frac / 0.3, 0.08, 1), centre = 1 - clamp(Math.max(Math.abs(v.x), Math.abs(v.y) * 1.2) / 0.88, 0, 1) * 0.5;
      const dark = (g.weather?.daylight ?? 1) < 0.15 && !g.hunting?.headlamp ? 0.55 : 1, shake = speed > 5 ? 0.7 : 1, action = ACTION.has(m.state) ? 1.5 : m.state === 'run' ? 1.15 : 1;
      const q = size * centre * dark * shake * action, M = MONSTERS[m.id]; const value = Math.max(25, Math.round(M.base * clamp(q, 0.08, 1.4) / 5) * 5);
      if (!best || value > best.value) best = { id: m.id, q, value, dist, action: ACTION.has(m.state), dark: dark < 1, shake: shake < 1, size, state: m.state };
    }
    // picture
    const night = (g.weather?.daylight ?? 1) < 0.25; R.setRenderTarget(this.rt); R.render(g.scene, pc); R.setRenderTarget(null);
    const buf = new Uint8Array(W * H * 4); R.readRenderTargetPixels(this.rt, 0, 0, W, H, buf);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); const img = x.createImageData(W, H); const exp = night ? 4 : 1.6;
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) { const si = ((H - 1 - yy) * W + xx) * 4, di = (yy * W + xx) * 4; for (let c = 0; c < 3; c++) img.data[di + c] = Math.pow(Math.min(1, buf[si + c] / 255 * exp), 1 / 2.2) * 255; img.data[di + 3] = 255; }
    x.putImageData(img, 0, 0);
    if (!best) { g.ui.note('📷 Click. Nice scenery. No monster in frame.', 'info'); return; }
    const M = MONSTERS[best.id], label = rate(best.q);
    x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, H - 16, W, 16); x.fillStyle = '#fff'; x.font = '11px monospace'; x.fillText(`${g.time.dateStr()}  ${g.time.clock()}  ${Math.round(best.dist)} m  ${label.toUpperCase()}`, 5, H - 4);
    const url = cv.toDataURL('image/jpeg', 0.7);
    const photos = g.inventory.items.filter((s) => s.id === 'monster_photo'); if (photos.length >= 10) { const worst = photos.reduce((a, b) => (a.data.value <= b.data.value ? a : b)); g.inventory.removeStack(worst); g.ui.note('Camera roll full: deleted your weakest photo.', 'info'); }
    g.inventory.add({ id: 'monster_photo', qty: 1, data: { name: `Photo: ${M.name} (${label})`, monster: best.id, q: Math.round(best.q * 100) / 100, value: best.value, kg: 0.01, img: url, detail: `${g.time.dateStr()} ${g.time.clock()} · ${Math.round(best.dist)} m` } });
    S.best[best.id] = Math.max(S.best[best.id] || 0, best.value);
    const why = [best.action ? 'action shot' : null, best.dark ? 'too dark' : null, best.shake ? 'shaky' : null, best.size < 0.4 ? 'too far' : null].filter(Boolean).join(', ');
    g.ui.note(`📷 ${M.name}! ${label}${why ? ' (' + why + ')' : ''}. Greg would pay about ${fmtMoney(best.value)}.`, best.q >= 0.45 ? 'good' : 'info'); g.audio?.cash?.();
  }

  // ---- Greg: show photos and get paid
  gregPhotos(end) {
    const g = this.game, S = this.stats; const ph = g.inventory.items.filter((s) => s.id === 'monster_photo');
    const pay = (s) => { const id = s.data.monster, first = !S.sold[id], prev = S.best[id + ':sold'] || 0; const dup = !first && s.data.value <= prev * 1.1; return { first, dup, amt: Math.round(s.data.value * (first ? 1.5 : dup ? 0.4 : 1)) }; };
    const rows = ph.map((s, i) => { const p = pay(s); return `<div class="row"><img src="${s.data.img}" style="width:112px;border-radius:4px"><div style="flex:1;margin-left:10px"><b>${esc(s.data.name)}</b><small>${esc(s.data.detail)} · quality ${Math.round(s.data.q * 100)}%${p.first ? ' · <b>FIRST PHOTO BONUS +50%</b>' : p.dup ? ' · I\'ve seen better of this one' : ''}</small></div><div style="display:flex;gap:6px;align-items:center"><span class="price">${fmtMoney(p.amt)}</span><button data-i="${i}" class="primary">Show Greg</button></div></div>`; }).join('') || '<p class="muted">No monster photos yet. Raise a camera with = and click when a monster is in frame. Closer, centred, steady and mid-action all score higher.</p>';
    g.ui.panel(`<div class="pbox" style="width:min(780px,95vw)"><div class="phead"><h2>Show Greg your photos</h2><span class="muted">${esc(g.economy.label())}</span></div><div class="pbody"><div class="list">${rows}</div></div><div class="pfoot"><button data-close>Done</button></div></div>`, (el) => {
      el.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => {
        const s = ph[+b.dataset.i], p = pay(s), M = MONSTERS[s.data.monster]; g.inventory.removeStack(s); g.economy.earn(p.amt, `Monster photo: ${M.name}`);
        S.sold[s.data.monster] = (S.sold[s.data.monster] || 0) + 1; { const wl = (S.wall ||= {}), mid = s.data.monster; if (!wl[mid] || s.data.value >= wl[mid].value) wl[mid] = { img: s.data.img, value: s.data.value, detail: s.data.detail, name: s.data.name }; g.trophywall?.refresh(); setTimeout(() => g.trophywall?.checkBonus(), 400); } S.best[s.data.monster + ':sold'] = Math.max(S.best[s.data.monster + ':sold'] || 0, s.data.value); S.earned += p.amt;
        g.audio?.cash(); g.ui.note(`Greg paid ${fmtMoney(p.amt)} for the ${M.name} photo${p.first ? ' (first photo bonus!)' : ''}.`, 'good');
        g.ui.subtitle(p.dup ? `Greg: Nice, but I've got one just like it on the wall. Forty cents on the dollar. Here you go.` : pick(M.gregLines), 7); this.gregPhotos(end);
      });
    }, end);
  }
  // ---- Greg's monster field guide (with the camera for sale)
  guide(end) {
    const g = this.game, S = this.stats, has = this.hasCamera();
    const tag = (id) => { const st = g.stats[id === 'seamonster' ? 'seaMonster' : id]; const seen = id === 'seamonster' ? st : st?.seen; return seen ? `seen ${seen}×` : 'never seen'; };
    const cards = MONSTER_IDS.map((id) => { const M = MONSTERS[id]; return `<div class="card" style="margin-bottom:10px"><b>${M.icon} ${esc(M.name)}</b> <span class="tag on">${esc(M.persona)}</span> <small class="muted">· ${esc(M.where)} · ${tag(id)}${S.sold[id] ? ' · photos sold ' + S.sold[id] : ''}</small><p style="margin:6px 0 4px">${esc(M.guide)}</p><small class="muted"><b>Tip:</b> ${esc(M.tips)} · Photo pays up to ${fmtMoney(Math.round(M.base * 1.4))}${S.best[id] ? ' (your best: ' + fmtMoney(S.best[id]) + ')' : ''}.</small></div>`; }).join('');
    g.ui.panel(`<div class="pbox" style="width:min(780px,95vw)"><div class="phead"><h2>Greg's Monster Field Guide</h2><span class="muted">${esc(g.economy.label())}</span></div><div class="pbody"><p class="muted" style="margin-top:0">Greg: Bring me a photo and I'll pay you for it. Closer, centred, steady and mid-action pays most, and the first photo of each monster gets a 50% bonus. Raise the camera with <b>=</b>, click to shoot. Each of them has its own temper, so read up first. The best photo of each hangs on my Monster Wall (/). Fill it and there is a bonus.</p>${cards}</div><div class="pfoot">${has ? '<span class="muted">You have a camera.</span>' : `<button id="buyCam" class="primary">Buy a camera (${fmtMoney(CAMERA_PRICE)})</button>`}<button id="showPh">Show him my photos</button><button data-close>Done</button></div></div>`, (el) => {
      el.querySelector('#buyCam')?.addEventListener('click', () => { if (!g.economy.spend(CAMERA_PRICE, 'Camera')) return; g.shop.give('camera'); g.audio?.cash(); g.ui.note('Got a camera. Press = to raise it.', 'good'); g.ui.subtitle('Greg: Good. Don\'t stand there, go get me a monster.', 5); this.guide(end); });
      el.querySelector('#showPh').onclick = () => { this.gregPhotos(end); };
    }, end);
  }
}
