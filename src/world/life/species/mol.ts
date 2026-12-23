import { clamp } from '../../../core/noise';
import { BONE, type P3 } from '../body';
import { P } from '../pose';
import type { Kind } from '../rig';

const { body, head, armL, armR, legL, legR, extraA: helmet, extraB: hill } = BONE;
const FUR = 1, PINK = 2, SHELL = 3, RIM = 4, LENS = 0xf2fbff, LAMP = 0xfff0b8, STEEL = 0x59608a, EARTH = 0x9a6748, INK = 0x141a33;
const NECK: P3 = [0, 0.46, 0], CROWN: P3 = [0, 0.86, -0.02], GROUND: P3 = [0, 0, 0];

/** Mol, mijnwerker: enorme graafhanden, een bril als jampotbodems en een helm met een lamp die 's avonds echt schijnt. */
export const mol: Kind = {
  tall: 1.14,
  looks: [[0x7b5566, 0xffb3a1, 0xffc61a, 0xe08a1c], [0x5f6a98, 0xffb8a8, 0xff8a1f, 0xffd23f], [0x9a6a48, 0xffbfa6, 0xef3e36, 0xffd23f], [0x5c4a78, 0xffb3a1, 0x2fb457, 0xffd23f]],
  eye: { on: head, at: [0.128, 0.7, 0.22], r: 0.135, yaw: 0.02, pitch: 0.08, w: 0.036, h: 0.052, roam: 0.42 },
  mouth: { on: head, at: [0, 0.55, 0.14], r: 0.28, pitch: -0.14, w: 0.07, roam: 0.2 },
  arm: { at: [0.32, 0.46, 0.08], hang: 0.5, hand: [0.5, 0.17, 0.16] },
  foot: { x: 0.15, z: 0.05, lift: 0.06, seconds: 0.17, reach: 0.1, roll: 0.16, bob: 0.03 }, gait: 'stap',
  seat: 0.06, deep: 0.46, shade: 0.5,
  hat: { on: head, at: [0, 0.88, 0], tilt: -0.1, size: 0.33, hides: helmet }, front: [0, 0.34, 0.42],

  build(b) {
    b.turn(body, FUR, [[0, 0.05], [0.26, 0.06], [0.38, 0.18], [0.39, 0.34], [0.345, 0.52], [0.32, 0.66], [0.27, 0.8], [0.14, 0.89], [0, 0.91]], { m: 18, n: 11, depth: 0.95, weld: 0.05, hold: (p) => [head, body, clamp((p.y - 0.42) / 0.2)] });
    b.ball(head, FUR, [0, 0.6, 0.24], [0.2, 0.15, 0.2], { m: 12, n: 7, weld: 0.06 }); b.ball(head, PINK, [0, 0.635, 0.45], [0.085, 0.07, 0.07], { m: 11, n: 7 });
    // Lamp en helm zitten aan elkaar vast.
    b.ball(helmet, SHELL, CROWN, [0.325, 0.245, 0.33], { m: 16, n: 8, shape: (p) => { if (p.y < 0) p.y *= 0.25; } }); b.ball(helmet, SHELL, [0, 0.84, 0.05], [0.37, 0.035, 0.4], { m: 16, n: 5 });
    b.limb(helmet, STEEL, [[0, 0.97, 0.22, 0.095], [0, 0.985, 0.33, 0.1]], { n: 1, m: 10, cap: 1 }); b.ball(helmet, LAMP, [0, 0.987, 0.395], [0.082, 0.082, 0.045], { m: 11, n: 6, glow: 0.9 });
    for (const s of [1, -1] as const) {
      const [arm, leg] = s > 0 ? [armL, legL] : [armR, legR];
      b.limb(arm, FUR, [[s * 0.29, 0.5, 0.05, 0.09], [s * 0.41, 0.37, 0.09, 0.09], [s * 0.46, 0.27, 0.12, 0.085]], { n: 2, m: 8, cap: 1, weld: 0.05 });
      b.ball(arm, PINK, [s * 0.5, 0.17, 0.15], [0.15, 0.15, 0.085], { m: 11, n: 7, weld: 0.03 });
      for (const [x, y] of [[-0.11, -0.1], [-0.04, -0.15], [0.045, -0.15], [0.12, -0.09]]) b.limb(arm, PINK, [[s * (0.5 + x * 0.7), 0.17 + y * 0.6, 0.16, 0.046], [s * (0.5 + x * 1.15), 0.17 + y * 1.25, 0.18, 0.03]], { n: 1, m: 6, cap: 1, weld: 0.03 });
      b.ball(leg, PINK, [s * 0.15, 0.05, 0.1], [0.11, 0.055, 0.16], { m: 9, n: 5 });
      b.ball(head, LENS, [s * 0.128, 0.7, 0.28], [0.1, 0.1, 0.072], { m: 12, n: 6 });
      b.skin(head, RIM, 12, 5, (t, a, v) => { const k = t * Math.PI * 2, q = 0.103 + Math.cos(a) * 0.02; v.set(s * 0.128 + Math.cos(k) * q, 0.7 + Math.sin(k) * q, 0.3 + Math.sin(a) * 0.024); }, { open: 2, loose: true, dist: () => 1 });
    }
    b.ball(head, RIM, [0, 0.72, 0.33], [0.04, 0.018, 0.018], { m: 6, n: 4 });
    b.skin(hill, EARTH, 5, 14, (t, a, v) => { const [q, y] = [[0.62, -0.03], [0.56, 0.07], [0.42, 0.16], [0.3, 0.17], [0.24, 0.1], [0.22, -0.03]][Math.round(t * 5)], k = 1 + Math.sin(a * 5) * 0.05; v.set(Math.cos(a) * q * k, y * (1 + Math.sin(a * 3 + 1) * 0.2), Math.sin(a) * q * k); }, { open: 2 });
    b.eyes(INK); b.mouth(0x4a2436, 0xf4715f);
  },

  pose(r, p) {
    p[P.upL] = 0.2 + p[P.upL] * 0.92; p[P.upR] = 0.2 + p[P.upR] * 0.92;
    r.stand(p, NECK);
    r.joint(helmet, head, CROWN, p[P.fear] * 0.3 - p[P.joy] * 0.18, 0, p[P.sway] * 0.4, 0, Math.max(0, p[P.joy]) * 0.08 - Math.max(0, p[P.fear]) * 0.1, 0);
    r.joint(hill, BONE.eyeL, GROUND, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  },
};
