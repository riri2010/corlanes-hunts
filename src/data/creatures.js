// How each creature looks and moves (read by src/entities/creature.js). The bodies themselves are sculpted in tools/creatures.
// fur: longest hair (m), 0 = bare skin. shells: fur layers up close. gap: distance between hairs (m). comb: how flat the fur lies
// glow: colour of the night eye-shine. glowDay: how much of it shows by day (0..1). glowSize, glowK: size and brightness. rough: skin shine (0 wet .. 1 dry)
// lean: how far it stoops when upright (rad). arms: how straight the arms hang (0..1). sway: arm swing. stride: step length. jaw: how wide the mouth opens (rad). shut: how far it closes past the sculpted pose at rest
// quadruped: always on four legs. quad: 0..1 drops to all fours when it runs, quadHip: hip height on all fours (share of standing). headDown: head lowered while stalking
// fine: finer hair on the short-haired parts (face), times as dense. claws: shows its open claws when it grabs. roarUp: how far a roar throws the head back (rad)
// armBend: how straight the arms are on all fours (lower = crouched like a spider), splay: elbows and knees out sideways. tailUp: how high the tail is carried
// paw: wrist to toes of a quadruped (m). tremble: never stops shaking. mad: each eye wanders on its own. A quadruped rears up when act.threat or act.reach is on
// twitch: inhuman jerks. ears: has ear bones. faceDist: camera distance for face shots (1 = human-sized head)
export const LOOK = {
  seamonster: { stain: 0.3, fur: 0, rough: 0.42 },
  bigfoot: { rimC: 0xff9a50, underC: 0xffc8a0, fur: 0.075, shells: 16, gap: 0.0085, glow: 0xff7a2a, glowDay: 0, lean: 0.17, arms: 0.94, sway: 1, stride: 1, shut: 0.085 },
  rougarou: { muzzle: 0.34, scareUp: 0.14, rimC: 0xd8a058, underC: 0xffd0a0, fur: 0.062, shells: 16, gap: 0.0085, comb: 1.15, glow: 0xffa21a, glowDay: 0.1, lean: 0.24, arms: 0.90, sway: 1, stride: 1, quad: 1, quadHip: 0.74, jaw: 0.5, ears: true, claws: true, fine: 2.4, roarUp: 0.08, tailUp: 0.15, faceDist: 1.0, scareLit: 3 },
  yeti: { stain: 0.6, muzzle: 0.1, rimC: 0x90c0d8, underC: 0xc8d4e0, fur: 0.12, shells: 18, gap: 0.011, glow: 0x5fd4ff, glowDay: 0.12, lean: 0.24, arms: 0.93, sway: 1, stride: 1, quad: 1, quadHip: 0.62, claws: true, faceDist: 1.2 },
  wendigo: { muzzle: 0.06, scareUp: 0.14, rimC: 0xff5a20, underC: 0xffb090, fur: 0.085, shells: 14, gap: 0.0095, comb: 1.2, rough: 0.8, glow: 0xff4a10, glowDay: 0.7, glowK: 2.4, glowSize: 0.8, lean: 0.20, arms: 0.95, sway: 0.8, stride: 1, quad: 1, quadHip: 0.60, jaw: 0.55, twitch: 1, claws: true, faceDist: 1.2 },
  cocainebear: { stain: 0.25, muzzle: 0.22, rimC: 0xd08868, underC: 0xffc0b0, quadruped: 1, fur: 0.085, shells: 16, gap: 0.010, comb: 1.1, fine: 2, glow: 0xff5a48, glowK: 0.45, glowDay: 0, lean: 0, arms: 0.90, sway: 1, stride: 0.62, paw: 0.235, jaw: 0.5, ears: true, tremble: 1, mad: 1, headDown: 0.35, roarUp: 0.05, faceDist: 1.6, faceUp: -0.22 },
  skinwalker: { rimC: 0xa8b8ff, underC: 0xb8c8ff, fur: 0.020, shells: 9, gap: 0.004, comb: 1.3, rough: 0.62, glow: 0xdfeeff, glowK: 0.9, glowDay: 0.06, glowSize: 0.8, lean: 0.30, arms: 0.90, sway: 0.8, stride: 0.8, quad: 1, quadHip: 0.62, armBend: 0.70, splay: 0.7, jaw: 0.95, claws: true, twitch: 1.2, roarUp: 0.12, faceDist: 0.66 },
  elilbon: { stain: 0.45, rimC: 0xe8dca0, underC: 0xe8d8b0, fur: 0, rough: 0.95, glow: 0xf0e6b8, glowDay: 0.2, glowK: 0.8, glowSize: 0.6, lean: 0.10, arms: 0.97, sway: 0.7, stride: 0.95, jaw: 0.5, twitch: 0.3, claws: true, faceDist: 1.15 },
  giant: { stain: 0.35, rimC: 0x7fa4e0, underC: 0xffa050, fur: 0.13, shells: 12, gap: 0.016, comb: 1.2, rough: 0.9, glow: 0xffa020, glowDay: 0.6, glowK: 2.2, glowSize: 2.2, lean: 0.12, arms: 0.93, sway: 0.7, stride: 0.8, jaw: 0.62, claws: true, faceDist: 1.6 },
};
