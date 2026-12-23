import type { Vector3 } from 'three';
import { clamp, smoothstep } from '../../../core/noise';
import { BONE, type P3 } from '../body';
import { P } from '../pose';
import type { Kind } from '../rig';

const { body, head, armL, armR, legL, legR, extraA: flame, extraB: tip } = BONE;
const HOT = 1, WARM = 2, RED = 3, COAL = 4, WHITE = 0xfff3b0, INK = 0x141a33;
const NECK: P3 = [0, 0.3, 0], WICK: P3 = [0, 0.7, -0.03], TOP: P3 = [0, 0.95, -0.05], MID: P3 = [0, 0.42, 0];

/** Vonk, een spetter lava met een vlam als kuif. Kan niet stilstaan; van water en verdriet blijft er een waakvlammetje over. */
export const vonk: Kind = {
  tall: 1.12,
  looks: [[0xff7a22, 0xffc53d, 0xf0431f, 0x5b3350], [0xff9a1f, 0xffd957, 0xf2602a, 0x5a3a48], [0xf2553a, 0xffb040, 0xd9302f, 0x4d3056], [0xffab2e, 0xffe27a, 0xff6f2a, 0x6b3f3a]],
  eye: { on: head, at: MID, r: 0.33, yaw: 0.36, pitch: 0.16, w: 0.058, h: 0.088, roam: 0.5 },
  mouth: { on: head, at: MID, r: 0.332, pitch: -0.2, w: 0.075, roam: 0.4 },
  arm: { at: [0.29, 0.36, 0.05], hang: 0.75, hand: [0.47, 0.2, 0.08] },
  foot: { x: 0.13, z: 0.04, lift: 0.09, seconds: 0.11, reach: 0.09, roll: 0.1, bob: 0.04 }, gait: 'stap',
  seat: 0.06, deep: 0.36, shade: 0.42,
  hat: { on: head, at: [0, 0.72, -0.02], tilt: -0.12, size: 0.3, hides: [flame, tip] }, front: [0, 0.3, 0.36],

  build(b) {
    b.turn(head, HOT, [[0, 0.09], [0.22, 0.1], [0.325, 0.22], [0.34, 0.38], [0.3, 0.55], [0.21, 0.69], [0.1, 0.78], [0, 0.8]], { m: 16, n: 10, weld: 0.05, hold: (p) => [head, body, clamp((p.y - 0.12) / 0.2)], glow: 0.12 });
    b.ball(head, WARM, [0, 0.36, 0.07], [0.265, 0.24, 0.285], { m: 14, n: 8, glow: 0.2 });
    const rise = (p: Vector3): readonly [number, number, number] => [tip, flame, smoothstep(0.86, 1.12, p.y)];
    b.limb(flame, RED, [[0, 0.62, -0.05, 0.2], [0.02, 0.84, -0.07, 0.19], [-0.03, 1.04, -0.09, 0.1], [0.05, 1.2, -0.12, 0.025]], { n: 6, m: 10, hold: rise, glow: 0.35 });
    b.limb(flame, RED, [[0.13, 0.62, -0.04, 0.11], [0.24, 0.76, -0.05, 0.09], [0.25, 0.92, -0.07, 0.02]], { n: 4, m: 8, hold: rise, glow: 0.35 }); b.limb(flame, RED, [[-0.13, 0.62, -0.04, 0.11], [-0.24, 0.72, -0.05, 0.08], [-0.29, 0.86, -0.07, 0.02]], { n: 4, m: 8, hold: rise, glow: 0.35 });
    b.limb(flame, WARM, [[0, 0.62, 0.05, 0.15], [0.01, 0.8, 0.05, 0.13], [-0.01, 0.98, 0.0, 0.025]], { n: 4, m: 8, hold: rise, glow: 0.6 }); b.limb(flame, WHITE, [[0, 0.64, 0.12, 0.085], [0, 0.76, 0.12, 0.07], [0, 0.88, 0.09, 0.015]], { n: 3, m: 7, glow: 0.8 });
    for (const s of [1, -1] as const) {
      const [arm, leg] = s > 0 ? [armL, legL] : [armR, legR];
      b.limb(arm, HOT, [[s * 0.27, 0.38, 0.04, 0.06], [s * 0.4, 0.27, 0.07, 0.05]], { n: 2, m: 7, cap: 1, weld: 0.04, glow: 0.12 }); b.ball(arm, COAL, [s * 0.47, 0.2, 0.085], [0.085, 0.085, 0.08], { m: 9, n: 6 });
      b.ball(leg, COAL, [s * 0.13, 0.065, 0.06], [0.105, 0.07, 0.145], { m: 9, n: 5 });
      b.spot(head, 0xff6a3a, { at: MID, r: 0.345, yaw: 0.72, pitch: -0.08, w: 0.05, h: 0.034 }, s, 8);
    }
    b.eyes(INK); b.mouth(0x7a2333, 0xffa08a);
  },

  pose(r, p, m) {
    const joy = p[P.joy], fear = Math.max(0, p[P.fear]), wet = p[P.wet], sad = Math.max(0, -p[P.smile]), t = m.t;
    p[P.upL] = 0.3 + p[P.upL] * 0.88; p[P.upR] = 0.3 + p[P.upR] * 0.88;
    r.stand(p, NECK);
    // Drie golfjes van verschillende lengte: zo flakkert het zonder dat je een patroon ziet.
    const a = Math.sin(t * 13.1), b = Math.sin(t * 8.3 + 1.7), c = Math.sin(t * 21.7), big = clamp(1 + joy * 0.35 - fear * 0.45 - sad * 0.5 - wet * 0.7, 0.22, 1.6), high = big * (1 + a * 0.05 + c * 0.03);
    r.joint(flame, head, WICK, p[P.tuft] * 0.8, 0, p[P.sway] + b * 0.06, 0, 0, 0, 0.7 + big * 0.3 - a * 0.03, high, 0.7 + big * 0.3);
    r.joint(tip, flame, TOP, p[P.tuft] * 0.7, 0, p[P.sway] * 1.4 + a * 0.14 + c * 0.07, 0, 0, 0, 1 - a * 0.05, 1 + b * 0.12, 1);
  },
};
