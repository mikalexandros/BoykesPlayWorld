import type { Vector3 } from 'three';
import { clamp, smoothstep } from '../../../core/noise';
import { BONE, type P3 } from '../body';
import { P } from '../pose';
import type { Kind } from '../rig';

const { body, head, armL, armR, legL: finL, legR: finR, extraA: tail, extraB: ball } = BONE;
const COAT = 1, PALE = 2, DARK = 3, BAND = 4, WHITE = 0xfff6e0, INK = 0x141a33;
/** Hij ligt op zijn buik als een banaan: kop en staart omhoog, en op het laagste punt wiebelt hij. */
const BELLY: P3 = [0, 0.02, -0.16], NECK: P3 = [0, 0.5, 0.08], HIP: P3 = [0, 0.22, -0.3], RUMP: P3 = [0, 0.56, -0.76];
const HEAD: P3 = [0, 0.8, 0.2], NOSE: P3 = [0, 0.86, 0.49], BALL: P3 = [0, 1.05, 0.47], BIG = 0.145;

/**
 * Zeehond, een geboren artiest: de bal blijft op zijn neus, wat er ook gebeurt, en daarna klapt hij voor zichzelf.
 * Vooruit gaat hij als een rups.
 */
export const zeehond: Kind = {
  tall: 1.12,
  looks: [[0x6f8fb8, 0xf4efe2, 0x35426f, 0xef3e36], [0x8c93a8, 0xfff1dc, 0x3c3f63, 0xffc61a], [0x5a9aa6, 0xf6f0dc, 0x284f6b, 0xff8a1f], [0xa98f86, 0xfff0dc, 0x53404f, 0x1789e6]],
  eye: { on: head, at: HEAD, r: 0.27, yaw: 0.66, pitch: 0.16, w: 0.064, h: 0.094, roam: 0.36 },
  mouth: { on: head, at: [0, 0.75, 0.34], r: 0.17, pitch: -0.42, w: 0.075, roam: 0.2 },
  arm: { at: [0.25, 0.42, 0.12], hang: 0.75, hand: [0.51, 0.12, 0.17] },
  foot: null, gait: 'wip',
  seat: 0, deep: 0.3, shade: 0.52,
  hat: { on: head, at: [0, 1.04, 0.1], tilt: -0.4, size: 0.27 }, front: [0, 0.36, 0.42],

  build(b) {
    const bend = (p: Vector3): readonly [number, number, number] => (p.z < -0.1 ? [tail, body, smoothstep(-0.1, -0.52, p.z)] : [head, body, smoothstep(0.46, 0.76, p.y)]);
    b.limb(body, COAT, [[0, 0.55, -0.77, 0.06], [0, 0.35, -0.65, 0.12], [0, 0.235, -0.38, 0.21], [0, 0.29, -0.06, 0.29], [0, 0.44, 0.1, 0.285], [0, 0.66, 0.15, 0.25]], { up: [1, 0, 0], n: 10, m: 14, hold: bend, weld: 0.07 });
    b.ball(head, COAT, HEAD, [0.29, 0.262, 0.28], { m: 16, n: 9, weld: 0.07 });
    b.ball(body, PALE, [0, 0.36, 0.155], [0.225, 0.27, 0.25], { m: 14, n: 8 });
    b.ball(head, PALE, [0, 0.7, 0.4], [0.1, 0.07, 0.09], { m: 10, n: 6, weld: 0.03 }); b.ball(head, DARK, NOSE, [0.072, 0.05, 0.05], { m: 10, n: 6 });
    for (const s of [1, -1] as const) {
      const [arm, fin] = s > 0 ? [armL, finL] : [armR, finR];
      b.ball(head, PALE, [s * 0.082, 0.76, 0.43], [0.115, 0.092, 0.1], { m: 11, n: 7, weld: 0.03 });
      for (const k of [0, 1]) b.limb(head, WHITE, [[s * 0.15, 0.775 - k * 0.055, 0.5, 0.016], [s * 0.26, 0.795 - k * 0.075, 0.5, 0.014], [s * 0.35, 0.765 - k * 0.095, 0.46, 0.008]], { n: 3, m: 4, cap: 1 });
      b.limb(arm, COAT, [[s * 0.22, 0.45, 0.1, 0.1], [s * 0.37, 0.3, 0.13, 0.12], [s * 0.49, 0.14, 0.16, 0.115], [s * 0.57, 0.05, 0.2, 0.06]], { flat: 0.42, n: 5, m: 8, cap: 1, weld: 0.05 });
      b.limb(fin, COAT, [[s * 0.02, 0.53, -0.76, 0.05], [s * 0.12, 0.66, -0.84, 0.095], [s * 0.25, 0.78, -0.88, 0.05]], { flat: 0.4, n: 4, m: 7, cap: 1, weld: 0.03 });
    }
    // Strandbal: een gekleurde band om een witte bal, scheef gedraaid.
    const c = Math.cos(0.5), n = Math.sin(0.5);
    b.skin(ball, WHITE, 11, 12, (t, a, v) => { const i = Math.round(t * 11), f = Math.PI * [0, 0.16, 0.34, 0.34, 0.5, 0.66, 0.66, 0.84, 0.84, 0.95, 1, 1][i], x = Math.sin(f) * Math.cos(a), y = -Math.cos(f); v.set(BALL[0] + (x * c - y * n) * BIG, BALL[1] + (x * n + y * c) * BIG, BALL[2] + Math.sin(f) * Math.sin(a) * BIG); }, { paint: (t) => { const i = Math.round(t * 11); return i > 2 && i < 6 ? BAND : WHITE; } });
    b.eyes(INK); b.mouth(0x4a2c45, 0xf4715f);
  },

  pose(r, p, m) {
    const joy = p[P.joy], fear = p[P.fear], wet = p[P.wet], doze = clamp((p[P.shutL] + p[P.shutR]) / 2) * Math.max(0, -p[P.arc]);
    p[P.upL] = 0.75 + (p[P.upL] - 0.34) * 0.8; p[P.upR] = 0.75 + (p[P.upR] - 0.34) * 0.8;
    // Hij ligt al: door de knieën gaan kan niet, wel wiegen op zijn buik.
    p[P.y] = p[P.y] < 0 ? p[P.y] * (0.25 + 0.75 * wet) : p[P.y]; p[P.lean] = p[P.lean] * 0.9 - 0.02; p[P.roll] *= 0.8;
    r.body(p, BELLY);
    r.joint(head, body, NECK, p[P.nod] * (0.9 - 0.6 * doze) - 0.06, p[P.turn] * 0.9, p[P.tilt], 0, p[P.neck] - fear * 0.1 * (1 - doze) - doze * 0.44, doze * 0.2);
    // De staart blijft op de grond als hij achterover leunt, zwiept na bij een sprong en klapt mee van plezier.
    r.joint(tail, body, HIP, -Math.min(0, p[P.lean]) + (p[P.tuft] * 0.6) * (1 - doze) - doze * 0.42, p[P.sway] * 1.2 - p[P.turn] * 0.15, 0);
    const flap = Math.max(0, joy) * 0.7;
    r.joint(finL, tail, RUMP, 0, 0, flap); r.joint(finR, tail, RUMP, 0, 0, -flap);
    r.arm(armL, body, 1, p[P.upL], p[P.foreL], p[P.longL]); r.arm(armR, body, -1, p[P.upR], p[P.foreR], p[P.longR]);
    const gone = m.hold === 'geen' ? 1 : 0;
    r.joint(ball, head, BALL, m.t * 0.4, 0, p[P.sway], 0, Math.max(0, joy) * 0.35, 0, gone, gone, gone);
  },
};
