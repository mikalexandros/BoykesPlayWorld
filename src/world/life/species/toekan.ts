import { smoothstep } from '../../../core/noise';
import { BONE, type P3 } from '../body';
import { P } from '../pose';
import type { Kind } from '../rig';

const { body, head, armL, armR, legL, legR, extraA: tail, extraB: crest, mouth: jaw } = BONE;
const COAT = 1, BIB = 2, BEAK = 3, TIP = 4, PALE = 0xfff3dc, CLAW = 0x5d6b9a, INK = 0x141a33;
const NECK: P3 = [0, 0.6, 0.02], FACE: P3 = [0, 0.8, 0.05], JAW: P3 = [0, 0.75, 0.2], RUMP: P3 = [0, 0.24, -0.22], TOP: P3 = [0, 1.0, -0.02];

/**
 * Toekan: een vogel aan een snavel. Kijkt je met één oog aan, klappert, poetst en heeft overal commentaar op.
 * In een rij draaien alle snavels tegelijk om.
 */
export const toekan: Kind = {
  tall: 1.06,
  looks: [[0x2f2b48, 0xffd84d, 0xff8a1f, 0xe2382f], [0x17808a, 0xfff3dc, 0xffc02e, 0xef4a3c], [0xd8483d, 0xffe9b8, 0xffb02e, 0x2f2b48], [0x3d9a4c, 0xffe27a, 0xff7a2a, 0x2f2b48]],
  eye: { on: head, at: FACE, r: 0.235, yaw: 0.66, pitch: 0.16, w: 0.056, h: 0.08, roam: 0.35 },
  mouth: null,
  arm: { at: [0.23, 0.55, -0.02], hang: 0.35, hand: [0.36, 0.22, 0.02] },
  foot: { x: 0.11, z: 0.04, lift: 0.06, seconds: 0.13, reach: 0.09, roll: 0.08, bob: 0.02 }, gait: 'wip', glide: 1.5,
  seat: 0.1, deep: 0.3, shade: 0.42, upright: true,
  hat: { on: head, at: [0, 0.98, -0.02], tilt: -0.12, size: 0.21, hides: crest }, front: [0, 0.4, 0.32],

  build(b) {
    const bend = (p: { y: number }): readonly [number, number, number] => [head, body, smoothstep(0.54, 0.72, p.y)];
    b.ball(body, COAT, [0, 0.4, -0.02], [0.26, 0.32, 0.27], { m: 16, n: 11, rot: [-0.35, 0, 0], weld: 0.09, hold: bend });
    b.ball(head, COAT, FACE, [0.225, 0.215, 0.225], { m: 16, n: 10, weld: 0.09 });
    b.spot(body, BIB, { at: [0, 0.5, 0], r: 0.29, yaw: 0, pitch: 0.12, w: 0.2, h: 0.23 }, 1, 14, 0.014);
    // De snavel: bijna zo groot als hijzelf, met een haak en een rode punt.
    b.limb(head, BEAK, [[0, 0.82, 0.18, 0.12], [0, 0.83, 0.36, 0.115], [0, 0.78, 0.54, 0.085], [0, 0.68, 0.65, 0.03]], { n: 7, m: 11, cap: 1, paint: (t) => (t > 0.74 ? TIP : BEAK), loose: true });
    b.limb(jaw, BEAK, [[0, 0.74, 0.18, 0.09], [0, 0.735, 0.36, 0.075], [0, 0.69, 0.54, 0.04]], { n: 5, m: 9, cap: 1, paint: (t) => (t > 0.8 ? TIP : BEAK), loose: true });
    for (const [x, y, z, r] of [[0, 0.98, -0.1, 0.04], [0.02, 1.04, -0.16, 0.032]]) b.limb(crest, COAT, [[x, 0.94, -0.02, 0.05], [x, y, z, r], [x, y + 0.04, z - 0.09, 0.014]], { n: 3, m: 6, cap: 1, loose: true });
    for (const x of [-0.07, 0, 0.07]) b.limb(tail, COAT, [[x * 0.5, 0.26, -0.2, 0.06], [x, 0.17, -0.42, 0.062], [x * 1.4, 0.1, -0.6, 0.04]], { n: 3, m: 7, cap: 1, flat: 0.5, up: [0, 1, 0], loose: true });
    for (const s of [1, -1] as const) {
      const [arm, leg] = s > 0 ? [armL, legL] : [armR, legR];
      b.spot(head, PALE, { at: FACE, r: 0.232, yaw: 0.68, pitch: 0.14, w: 0.09, h: 0.115 }, s, 12, 0.014);
      b.limb(arm, COAT, [[s * 0.22, 0.56, -0.02, 0.07], [s * 0.3, 0.42, -0.02, 0.1], [s * 0.35, 0.27, -0.04, 0.08], [s * 0.37, 0.17, -0.06, 0.035]], { flat: 0.45, up: [s, 0.2, 0], n: 4, m: 8, cap: 1, weld: 0.05 });
      b.limb(leg, CLAW, [[s * 0.11, 0.16, 0, 0.035], [s * 0.11, 0.05, 0.02, 0.036]], { n: 1, m: 6, cap: 1 });
      for (const t of [-1, 1]) b.ball(leg, CLAW, [s * 0.11 + t * 0.038, 0.034, 0.085], [0.034, 0.034, 0.085], { m: 7, n: 5 });
    }
    b.eyes(INK);
  },

  pose(r, p, m) {
    p[P.upL] = 0.12 + p[P.upL] * 0.8; p[P.upR] = 0.12 + p[P.upR] * 0.8;
    // In de lucht klapwiekt hij zich zacht naar beneden.
    if (m.air > 0) { const flap = Math.sin(m.t * 34); p[P.upL] = p[P.upR] = 1.5 + flap * 0.75; }
    r.stand(p, NECK);
    r.joint(jaw, head, JAW, p[P.gape] * 0.5);
    r.joint(tail, body, RUMP, -p[P.tuft] * 0.5 - p[P.lean] * 0.6 + p[P.joy] * 0.35, 0, p[P.sway]);
    r.joint(crest, head, TOP, p[P.tuft] * 0.5 - p[P.joy] * 0.5 - Math.max(0, -p[P.fear]), 0, 0);
  },
};
