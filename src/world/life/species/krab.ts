import { BONE, type P3 } from '../body';
import { P } from '../pose';
import type { Kind } from '../rig';

const { body, head, armL, armR, legL, legR, extraA: pincer, extraB: tweezer } = BONE;
const SHELL = 1, BELLY = 2, LIMB = 3, SPOT = 4, INK = 0x172130;
/** Schouder, en de hoek waarin de scharen zijn geboetseerd: opzij en iets omhoog. */
const ARM: P3 = [0.44, 0.42, 0.14], HANG = 1.95, OUT: P3 = [Math.sin(HANG), -Math.cos(HANG), 0], UP: P3 = [Math.cos(HANG), Math.sin(HANG), 0];
/** Plek op een arm: `d` naar buiten, `u` dwars daarop, `z` naar voren. */
const spot = (s: number, d: number, u: number, z: number): [number, number, number] => [s * (ARM[0] + OUT[0] * d - UP[0] * u), ARM[1] + OUT[1] * d + UP[1] * u, ARM[2] + z];
const BIG = spot(-1, 0.34, 0.06, 0.06), SMALL = spot(1, 0.24, 0.03, 0.04);

/**
 * Krab met één veel te grote schaar, waar hij alles mee zegt: zwaaien, klepperen, dreigen, eten.
 * Loopt zijwaarts. Zijn ogen op steeltjes schieten omhoog van verbazing en duiken weg van schrik.
 */
export const krab: Kind = {
  tall: 0.98,
  looks: [[0xe65a4b, 0xf7f0e8, 0xd14a3b, 0xe4c094], [0x4d92ca, 0xf4f9fc, 0x3876a8, 0x95c5ec], [0x7e93a4, 0xfbf0ef, 0x5c7488, 0xbccbd7], [0xf7efe0, 0xfbf8f3, 0xba8341, 0xe9d2a8]],
  eye: { on: head, at: [0.16, 0.86, 0.2], r: 0.118, yaw: -0.02, pitch: 0.12, w: 0.066, h: 0.088, roam: 0.5 },
  mouth: { on: body, at: [0, 0.4, 0], r: 0.385, pitch: 0.1, w: 0.135, roam: 0.12 },
  arm: { at: ARM, hang: HANG, hand: [0.7, 0.56, 0.2] },
  foot: { x: 0, z: 0, lift: 0.07, seconds: 0.13, reach: 0.1, roll: 0.06, bob: 0.02 }, gait: 'zij',
  seat: 0.14, deep: 0.3, shade: 0.62,
  hat: { on: body, at: [0, 0.69, -0.12], tilt: -0.14, size: 0.3 }, front: [0, 0.34, 0.4],

  build(b) {
    b.ball(body, SHELL, [0, 0.42, 0], [0.52, 0.3, 0.38], { m: 19, n: 8, weld: 0.05, shape: (p) => { if (p.y < 0) p.y *= 0.62; p.x *= 1 + 0.08 * (p.y / 0.3); } });
    b.ball(body, BELLY, [0, 0.31, 0.03], [0.42, 0.13, 0.35], { m: 16, n: 6 });
    for (const [x, z, w] of [[-0.2, -0.1, 0.085], [0.05, -0.19, 0.11], [0.26, -0.05, 0.065]] as const) b.spot(body, SPOT, { at: [x * 0.25, 0.32, z * 0.25], r: 0.4 - Math.abs(x) * 0.16, yaw: Math.atan2(x, z), pitch: 1.05, w, h: w * 0.9 }, 1, 10, 0.012);
    for (const s of [1, -1] as const) {
      // Steeltjes staan een beetje uit elkaar, met elk een eigen bolle oogbol.
      b.limb(head, LIMB, [[s * 0.13, 0.6, 0.16, 0.06], [s * 0.15, 0.74, 0.19, 0.05], [s * 0.16, 0.8, 0.2, 0.05]], { n: 2, m: 7, cap: 1, weld: 0.05 }); b.ball(head, 0xfcf9f5, [s * 0.16, 0.86, 0.2], 0.12, { m: 11, n: 8, weld: 0.03 });
      for (const [i, z] of [0.2, 0, -0.2].entries()) {
        const near = 0.38 - (i === 1 ? -0.03 : 0.02);
        b.limb((i === 1) === (s > 0) ? legR : legL, LIMB, [[s * near, 0.3, z * 0.9, 0.07], [s * (near + 0.17), 0.31, z * 1.35, 0.072], [s * (near + 0.24), 0.16, z * 1.6, 0.06], [s * (near + 0.235), 0.035, z * 1.65, 0.034]], { n: 4, m: 6, cap: 1 });
      }
    }
    // De reuzenschaar.
    b.limb(armR, LIMB, [[...spot(-1, -0.06, 0, 0), 0.07], [...spot(-1, 0.14, 0, 0.03), 0.07]], { n: 1, m: 7, cap: 1, weld: 0.05 }); b.ball(armR, SHELL, spot(-1, 0.33, 0, 0.06), [0.2, 0.2, 0.145], { m: 13, n: 8, weld: 0.06, rot: [0, 0, 0.38] });
    b.limb(armR, SHELL, [[...spot(-1, 0.38, -0.08, 0.06), 0.13], [...spot(-1, 0.56, -0.1, 0.06), 0.105], [...spot(-1, 0.7, -0.02, 0.06), 0.035]], { n: 4, m: 9, weld: 0.06, flat: 0.85 });
    b.limb(pincer, SPOT, [[...spot(-1, 0.36, 0.1, 0.06), 0.1], [...spot(-1, 0.54, 0.15, 0.06), 0.085], [...spot(-1, 0.68, 0.06, 0.06), 0.03]], { n: 4, m: 9, flat: 0.85 });
    b.limb(armL, LIMB, [[...spot(1, -0.06, 0, 0), 0.06], [...spot(1, 0.14, 0, 0.03), 0.058]], { n: 1, m: 7, cap: 1, weld: 0.05 }); b.ball(armL, SHELL, spot(1, 0.24, 0, 0.04), [0.1, 0.1, 0.085], { m: 10, n: 6, weld: 0.04 });
    b.limb(armL, SHELL, [[...spot(1, 0.28, -0.035, 0.04), 0.06], [...spot(1, 0.37, -0.035, 0.04), 0.045], [...spot(1, 0.44, 0, 0.04), 0.018]], { n: 3, m: 7, cap: 1, weld: 0.03 }); b.limb(tweezer, SPOT, [[...spot(1, 0.27, 0.05, 0.04), 0.05], [...spot(1, 0.36, 0.07, 0.04), 0.04], [...spot(1, 0.43, 0.035, 0.04), 0.016]], { n: 3, m: 7, cap: 1 });
    b.eyes(INK); b.mouth(0x762f27, 0xf1a198);
  },

  pose(r, p) {
    // Scharen hangen nooit: rust is half geheven, juichen is recht omhoog, en vóór zijn lijf blijven ze onder zijn ogen.
    p[P.upL] = 1.45 + p[P.upL] * 0.52 - Math.max(0, p[P.foreL] - 1) * 0.5; p[P.upR] = 1.6 + p[P.upR] * 0.45 - Math.max(0, p[P.foreR] - 1) * 0.5; p[P.foreL] = 0.35 + p[P.foreL] * 0.7; p[P.foreR] = 0.55 + p[P.foreR] * 0.62;
    p[P.twist] += p[P.turn] * 0.35; p[P.lean] = p[P.lean] * 0.8 - 0.04; p[P.roll] *= 0.8;
    r.body(p);
    const fear = p[P.fear], joy = p[P.joy];
    r.joint(head, body, [0, 0.62, 0.17], p[P.nod] * 0.9, p[P.turn] * 0.5, p[P.tilt] * 1.2, 0, p[P.neck] + joy * 0.03 - fear * 0.17, 0, 1, 1 + joy * 0.05 - fear * 0.25, 1);
    r.arm(armL, body, 1, p[P.upL], p[P.foreL], p[P.longL] * 0.5); r.arm(armR, body, -1, p[P.upR], p[P.foreR], p[P.longR] * 0.5);
    r.joint(pincer, armR, BIG, 0, 0, 0.14 + Math.max(0, joy) * 0.75); r.joint(tweezer, armL, SMALL, 0, 0, -0.14 - Math.max(0, joy) * 0.8);
  },
};
