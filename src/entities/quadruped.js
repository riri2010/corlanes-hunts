// Moves the four-legged animals (their bodies come from animalModels.js). Feet are placed with IK: they plant on the ground and stay there
// while the body passes over them. The same animal walks, trots and gallops with the right footfalls, grazes, sits like a dog and lies down.
import { clamp, lerp } from '../core/utils.js';
import { buildAnimal, furView } from './animalModels.js';
export { fitCollar } from './animalModels.js';

export const buildQuadruped = buildAnimal, buildQuadrupedCached = buildAnimal; // shapes and colours are shared by themselves

const wrap01 = (x) => x - Math.floor(x), ease = (t) => t * t * (3 - 2 * t);
// two bones reach from the hip to (y, z), the knee always bending forward. Then the foot gets its own tilt. All angles are about the sideways axis
function reach(leg, y, z, pitch, tilt, out) {
  const { l1, l2 } = leg, D = clamp(Math.hypot(y, z), Math.abs(l1 - l2) + 0.01 * l1, (l1 + l2) * 0.9995), dir = Math.atan2(-z, -y), q1 = dir - Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), k = D / Math.hypot(y, z), q2 = Math.atan2(-(z * k + Math.sin(q1) * l1), -(y * k + Math.cos(q1) * l1));
  out[0] = q1 - leg.a1 - pitch; out[1] = q2 - leg.a2 - (q1 - leg.a1); out[2] = tilt - (q2 - leg.a2); return out;
}
const bend = (leg, w1, w2, tilt, pitch, out) => { out[0] = w1 - leg.a1 - pitch; out[1] = w2 - leg.a2 - (w1 - leg.a1); out[2] = tilt - (w2 - leg.a2); return out; }; // the same from the directions of the two bones
// how far the neck must bend for the nose to touch the ground, with the body at height y
function noseDown(r, y, aim) {
  const n = r.info.nose, a = r.info.pitch; let best = 0, by = 1e9;
  for (let q = -0.3; q < 1.95; q += 0.03) { const h = aim - a, w = q + clamp(h - q, -1, 0.7), hy = y + r.neckY + r.headY * Math.cos(q) - r.headZ * Math.sin(q), ny = hy + n[1] * Math.cos(w) - n[2] * Math.sin(w) - r.T * 0.05; if (Math.abs(ny) < by) { by = Math.abs(ny); best = q; } if (ny < 0) break; }
  return best;
}
const A = [0, 0, 0], B = [0, 0, 0];

// st: { speed (m/s), headDown 0..1, lie 0..1, sit 0..1, look (turn of the head), tailWag, wagSpeed, tailUp, tailRot, rear/roll/kick/tuck/toss (bucking), alert, pant, dead, stiff 0..1 (old age) }
export function animateRig(root, st, dt) {
  const r = root.userData.rig; if (!r) return; const { G, L } = r, sp = Math.abs(st.speed || 0), LL = r.legLen, v = sp / LL, lie = st.lie || 0, sit = (st.sit || 0) * (1 - lie), stiff = st.stiff || 0; st.t = (st.t ?? Math.random() * 20) + dt; const t = st.t;
  if (r.lieDown === undefined) { r.lieY = r.paw ? G * 0.88 : G * 0.95; r.graze = noseDown(r, r.H, 1.3); r.lieDown = noseDown(r, r.lieY, r.paw ? 0.12 : 0.9); }
  // ---- gait
  st.trot = lerp(st.trot || 0, clamp((v - 1.9) / 0.9, 0, 1), Math.min(1, dt * 5)); st.run = lerp(st.run || 0, clamp((v - 5) / 1.6, 0, 1), Math.min(1, dt * 5)); const { trot, run } = st, move = clamp(v / 0.35, 0, 1);
  const stride = LL * clamp(1.15 + 0.34 * v, 1.2, 6.2); st.phase = (st.phase || 0) + sp / stride * dt; const duty = lerp(lerp(0.64, 0.5, trot), 0.26, run), span = Math.min(stride * duty, LL * lerp(0.95, 1.15, run)) * (1 - stiff * 0.3), P = st.phase * Math.PI * 2;
  const bounce = move * LL * (run * 0.07 * Math.sin(P - 0.6) + (1 - run) * (trot * 0.03 * Math.cos(P * 2) - (1 - trot) * 0.008 * Math.cos(P * 2)));
  const breathe = Math.sin(t * (st.pant ? 9 : 1.7)) * 0.004 * G * (1 - move);
  const sitP = -0.6, sh = 0.32 * L; let pitch = run * move * 0.085 * Math.sin(P + 0.7) + stiff * 0.02; pitch += st.hd * 0.1 || 0; pitch = lerp(pitch, sitP, sit) * (1 - lie) + (st.rear || 0);
  let y = r.H - LL * (0.004 + 0.015 * trot * move + 0.05 * run) + bounce + breathe; y = lerp(y, r.H + Math.sin(sitP) * sh * 0.88, sit); y = lerp(y, r.lieY + breathe, ease(lie));
  const dead = st.dead; if (!dead) st.dk = 0; else st.dk = Math.min(1, (st.dk || 0) + dt / 0.85); const dk = dead ? ease(st.dk) : 0, kn = dead ? Math.min(1, st.dk * 2) : 0, away = st.fall || 1; // dk: how far over it has gone. The knees go first
  if (st.jolt) { st.jolt = Math.max(0, st.jolt - dt * 2.6); const q = Math.sin(st.jolt * Math.PI); pitch += q * 0.2; y += q * 0.07 * LL; }
  if (dead) { y = lerp(y - LL * 0.35 * Math.sin(kn * Math.PI / 2) * (1 - dk), r.W * 0.92, dk * dk) + (st.dk > 0.85 && st.dk < 1 ? Math.sin((st.dk - 0.85) / 0.15 * Math.PI) * 0.02 * LL : 0); pitch = lerp(pitch + 0.28 * Math.sin(kn * Math.PI / 2), 0, dk); }
  r.body.position.y = y; r.body.rotation.x = pitch; r.body.rotation.z = dead ? 1.5 * away * dk * (0.4 + 0.6 * dk) : lerp(stiff * move * Math.sin(P) * 0.05 + move * (1 - run) * Math.sin(P) * 0.025, r.paw ? 0.05 : 0.08, lie) + (st.roll || 0); r.body.rotation.y = move * (1 - trot) * Math.sin(P) * 0.03;
  // ---- legs
  const cp = Math.cos(pitch), sp_ = Math.sin(pitch);
  for (const leg of r.legs) {
    const F = leg.front, hy = y + leg.hy * cp - leg.hz * sp_, hz = leg.hy * sp_ + leg.hz * cp; let out = A;
    if (dk > 0.999) { bend(leg, F ? -0.35 - leg.side * 0.12 : 0.25 + leg.side * 0.15, F ? 0.25 : 0.55 + leg.side * 0.1, F ? 0.5 : 0.7, 0, A); }
    else {
      const right = leg.side < 0, w = (F ? 0.25 : 0) + (right ? 0 : 0.5), tr = F ? (right ? 0.5 : 0) : (right ? 0 : 0.5), g = F ? (right ? 0.52 : 0.64) : (right ? 0 : 0.13); let off = lerp(w, tr + (tr < w - 0.5 ? 1 : 0), trot); off = lerp(off, g + (g < off - 0.5 ? 1 : 0), run);
      const u = wrap01(st.phase + off); let fz, lift = 0, tilt = 0;
      if (u < duty) { const q = u / duty; fz = span * (0.5 - q); tilt = q > 0.72 ? (q - 0.72) / 0.28 * 0.45 : 0; if (tilt) lift = Math.sin(tilt) * leg.fy * 0.28; } // on the ground, rolling off the toe at the end
      else { const q = (u - duty) / (1 - duty), e = ease(q); fz = span * (e - 0.5); lift = Math.sin(Math.PI * Math.min(1, q * 1.08)) ** 1.2 * LL * lerp(lerp(0.13, 0.2, trot), 0.3, run) * (F ? 1 : 0.85) * (1 - stiff * 0.4) + leg.fy * 0.12 * (1 - q); tilt = lerp(0.45, 0, Math.min(1, q * 1.3)) + Math.sin(Math.PI * q) * lerp(0.75, 1.2, Math.max(trot, run)); }
      fz *= move; lift *= move; tilt *= move; let ty = leg.fy + lift - hy, tz = leg.fz + fz + run * (F ? 0.04 : 0.06) * LL * move - hz;
      if (sit > 0) { if (F) { tz = lerp(tz, (leg.fz - L * 0.03) - hz, sit); } else { ty = lerp(ty, leg.fy * 0.26 - hy, sit); tz = lerp(tz, leg.fz + LL * 0.2 - hz, sit); tilt = lerp(tilt, -1.32, sit); } }
      reach(leg, ty, tz, pitch, tilt, A);
      if (lie > 0) { // paws out in front like a sphinx, or hooves folded under. The thighs fold with the hocks beside the belly
        const low = Math.acos(clamp((hy - (F ? leg.fy * 0.34 : leg.fy * 0.3)) / leg.l1, -1, 1)), k = ease(lie); if (F) r.paw ? bend(leg, Math.min(1.25, low), -1.5, -1.05, pitch, B) : bend(leg, -Math.min(1.2, low), 1.62, 1.5, pitch, B); else bend(leg, -Math.min(1.3, low + 0.1), 1.42, -1.42, pitch, B);
        for (let i = 0; i < 3; i++) A[i] = lerp(A[i], B[i], k);
      }
    }
    const bk = F ? st.tuck : st.kick; if (bk > 0) { F ? bend(leg, -1.05, 0.85, 1.1, pitch, B) : bend(leg, 1.0, 1.35, 1.5, pitch, B); for (let i = 0; i < 3; i++) A[i] = lerp(A[i], B[i], bk); } // a bucking bull: front feet folded, hind feet thrown out behind
    if (dead && dk <= 0.999) { bend(leg, F ? -0.35 - leg.side * 0.12 : 0.25 + leg.side * 0.15, F ? 0.25 : 0.55 + leg.side * 0.1, F ? 0.5 : 0.7, 0, B); for (let i = 0; i < 3; i++) A[i] = lerp(A[i], B[i], dk); }
    leg.hip.rotation.x = out[0]; leg.knee.rotation.x = out[1]; leg.foot.rotation.x = out[2]; leg.hip.rotation.z = dead ? 0 : leg.side * (0.1 * lie * (F ? 0.6 : 1.6) + 0.16 * sit * (F ? 0 : 1));
  }
  // ---- neck, head, ears, jaw
  const hd = clamp((st.headDown || 0) * (lie > 0.5 ? 1.35 : 1.06), 0, 1); st.hd = lerp(st.hd ?? hd, hd, Math.min(1, dt * 3.2)); const down = st.hd; let nx = (st.alert ? -0.16 : 0) + stiff * 0.14 * (1 - lie) - pitch * 0.75 + move * (trot * 0.06 + run * 0.28) - move * (1 - trot) * 0.03 * Math.cos(P * 2) * (1 - down) - run * Math.sin(P + 0.7) * 0.06 + Math.sin(t * 0.6) * 0.015; const low = lerp(r.graze, r.lieDown, lie), aim = lerp(1.3, r.paw ? 0.12 : 0.9, lie) - r.info.pitch; nx = lerp(nx, low - pitch, down);
  nx += st.toss || 0; let level = -(nx + pitch) * 0.72 + (r.info.fam === 'bovine' ? 0 : 0.02); level = lerp(level, clamp(aim - low, -1, 0.7), down);
  st.lk = lerp(st.lk || 0, st.look || 0, Math.min(1, dt * 4)); if (dead) { nx = lerp(nx, 0.35, dk) + Math.sin(st.dk * Math.PI) * 0.35; level = lerp(level, 0.1, dk); st.lk = 0.15 * dk; } const eat = down > 0.8 && !lie && !move ? Math.sin(t * 7) * 0.03 : 0;
  r.neck.rotation.set(nx, st.lk * 0.55, 0); r.head.rotation.set(level + eat, st.lk * 0.45, st.lk * 0.08 + Math.sin(t * 0.43) * 0.012); const pant = st.pant || (r.dog && (st.tailWag || run > 0.3) && lie < 0.5); st.open = lerp(st.open || 0, pant ? 1 : 0, Math.min(1, dt * 5)); r.jaw.rotation.x = dead ? 0.1 : st.open * (0.3 + 0.05 * Math.sin(t * 17)) + (eat ? Math.max(0, Math.sin(t * 7)) * 0.1 : 0);
  for (const e of r.ears) { const s = e.userData.side, flick = Math.sin(t * 0.7 + s * 2) > 0.965 ? Math.sin(t * 30) * 0.35 : 0; e.rotation.x = r.dog ? -run * 0.4 * move - Math.abs(Math.sin(P)) * 0.06 * trot : (st.alert ? 0.1 : -0.05) - run * 0.55 * move + flick; e.rotation.y = r.dog ? 0 : (st.alert ? -0.25 : 0.05 * Math.sin(t * 0.5 + s)) * s; e.rotation.z = r.dog ? s * (run * 0.35 + trot * 0.12 * Math.abs(Math.sin(P))) * move : 0; }
  // ---- tail: the tip trails behind the root
  const w = st.tailWag ? st.wagSpeed || 14 : 1.6, amp = st.tailWag ? 0.55 : 0.07, wag = Math.sin(t * w), late = Math.sin(t * w - 0.9); let tx = r.dog ? (st.tailWag ? 0.75 : move * 0.5) : r.info.fam === 'canid' ? move * 0.35 + run * 0.35 : r.info.fam === 'horse' ? run * 0.6 : 0.04 * Math.sin(t * 0.8); if (st.tailUp) tx = r.info.fam === 'felid' ? 2.35 : 2.0; if (st.tailRot !== undefined) tx = st.tailRot; if (sit > 0 || lie > 0) tx = lerp(tx, r.paw ? 0.55 : 0.05, Math.max(sit, lie) * (r.info.fam === 'felid' && st.tailUp ? 0 : 1)); st.tx = lerp(st.tx ?? tx, tx, Math.min(1, dt * 5));
  r.tail.rotation.set(dead ? 0.1 : st.tx, 0, wag * amp + (r.info.fam === 'felid' ? lie * 0.9 : 0)); r.tail2.rotation.set(dead ? 0 : r.info.fam === 'felid' ? 0.2 * Math.sin(t * 1.1) + (st.tailUp ? 0.3 : 0) + (lie > 0.5 ? 0.2 : 0) : st.tx * 0.12, 0, late * amp * 0.9 + (r.info.fam === 'felid' ? Math.sin(t * 0.9) * 0.25 + lie * 1.1 : 0));
  // ---- fur layers, only near enough to see them
  if (furView.on) { const m = root.matrixWorld.elements, far = clamp(r.furLen * 520, 5, 18) * m[5], x = m[12] - furView.pos.x, z = m[14] - furView.pos.z; r.fur.visible = x * x + z * z < far * far; } else r.fur.visible = false;
}
