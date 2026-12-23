import { clamp, smoothstep } from '../../../core/noise';
import { BONE, type P3 } from '../body';
import { clip, ease, P } from '../pose';
import type { Kind } from '../rig';

const { body, head, armL, armR, legL, legR, extraA: stem, extraB: leaf } = BONE;
const SKIN = 1, LEAF = 2, PALE = 3, BOOT = 4, INK = 0x141a33;
const NECK: P3 = [0, 0.4, 0], FACE: P3 = [0, 0.44, 0], TOP: P3 = [0, 0.78, -0.03], CROWN: P3 = [0, 0.96, -0.07];
/** Silhouet van onder naar boven: een dikke pit met een puntje. */
const LINE = [[0, 0.16], [0.17, 0.17], [0.28, 0.25], [0.315, 0.38], [0.295, 0.53], [0.21, 0.69], [0.09, 0.79], [0, 0.82]] as const;
/** Omtrek van het blad: rond, met een punt vooraan en een inkeping achteraan, zodat je hem ziet draaien. */
const TIP = 1.15, SIZE = 0.5, SAG = 0.17;
const edge = (a: number) => { const d = Math.abs(Math.atan2(Math.sin(a - TIP), Math.cos(a - TIP))); return SIZE * (1 + 0.34 * Math.exp(-((d / 0.42) ** 1.5)) - 0.26 * Math.exp(-(((Math.PI - d) / 0.34) ** 2))); };
/** Hoogte van het blad op straal `k` (0 = steel, 1 = rand): een koepel met een golvende rand. */
const dome = (k: number, a: number) => -SAG * k * k + 0.028 * k * k * Math.sin(a * 5 + 0.6);

/**
 * Zaadje: een pit met te grote regenlaarzen onder één groot blad. Dat is hoed, paraplu en parachute tegelijk:
 * hij licht het op bij het groeten, laat het tollen, zweeft eraan naar beneden en kruipt er van schrik helemaal onder.
 */
export const zaadje: Kind = {
  tall: 1.02,
  looks: [[0xc9e96c, 0x2fa04c, 0xa8e063, 0xffc61a], [0xe9ea86, 0xf09a2b, 0xffd46a, 0x1789e6], [0xa6e3b4, 0x12908a, 0x8fe8c8, 0xef4a3c], [0xe3e58a, 0xc4495c, 0xffb09a, 0x2fb457]],
  eye: { on: head, at: FACE, r: 0.298, yaw: 0.4, pitch: 0.1, w: 0.057, h: 0.087, roam: 0.6 },
  mouth: { on: head, at: FACE, r: 0.317, pitch: -0.24, w: 0.07, roam: 0.45 },
  arm: { at: [0.26, 0.44, 0.04], hang: 0.72, hand: [0.45, 0.25, 0.08] },
  foot: { x: 0.135, z: 0.03, lift: 0.1, seconds: 0.15, reach: 0.1, roll: 0.12, bob: 0.04 }, gait: 'stap', glide: 1.1,
  seat: 0.12, deep: 0.4, shade: 0.46,
  hat: { on: leaf, at: [0, 0.965, -0.07], tilt: 0, size: 0.21 }, front: [0, 0.36, 0.36],

  build(b) {
    const bend = (p: { y: number }): readonly [number, number, number] => [head, body, smoothstep(0.28, 0.5, p.y)];
    b.turn(body, SKIN, LINE, { m: 16, n: 12, hold: bend, weld: 0.04 });
    // Eén dik blad: bovenkant, rand en een lichte onderkant.
    const ring = [[0, 0], [0.34, 0], [0.68, 0], [0.93, 0], [1, 0.026], [0.93, 0.05], [0.5, 0.05], [0, 0.05]] as const;
    b.skin(leaf, LEAF, 7, 20, (t, a, v) => { const [k, d] = ring[Math.round(t * 7)], r = edge(a) * k; v.set(Math.cos(a) * r, CROWN[1] + dome(k, a) - d, CROWN[2] + Math.sin(a) * r); }, { paint: (t) => (t > 0.65 ? PALE : LEAF), loose: true });
    for (const [a, k] of [[TIP, 0.92], [TIP + 1.05, 0.72], [TIP - 1.05, 0.72], [TIP + 2.1, 0.66], [TIP - 2.1, 0.66]]) {
      const at = (f: number, r: number): [number, number, number, number] => [Math.cos(a) * edge(a) * f, CROWN[1] + dome(f, a) + 0.008, CROWN[2] + Math.sin(a) * edge(a) * f, r];
      b.limb(leaf, PALE, [at(0, 0.03), at(k * 0.55, 0.024), at(k, 0.012)], { n: 3, m: 5, cap: 1, flat: 0.6, up: [0, 1, 0], loose: true });
    }
    b.limb(stem, PALE, [[0, 0.77, -0.02, 0.05], [0.012, 0.86, -0.03, 0.036], [0, 0.945, -0.07, 0.034]], { n: 3, m: 7, cap: 1, loose: true });
    for (const s of [1, -1] as const) {
      const [arm, leg] = s > 0 ? [armL, legL] : [armR, legR];
      b.limb(arm, SKIN, [[s * 0.25, 0.45, 0.03, 0.05], [s * 0.36, 0.36, 0.055, 0.046], [s * 0.43, 0.285, 0.075, 0.052]], { n: 2, m: 7, cap: 1, weld: 0.045 });
      b.ball(arm, SKIN, [s * 0.455, 0.245, 0.08], [0.07, 0.078, 0.072], { m: 9, n: 6, weld: 0.04 });
      // Regenlaarzen, een paar maten te groot, met een lichte rand.
      b.ball(leg, BOOT, [s * 0.14, 0.072, 0.075], [0.112, 0.085, 0.175], { m: 11, n: 6, weld: 0.04, shape: (p) => { if (p.y < 0) p.y *= 0.84; } });
      b.limb(leg, BOOT, [[s * 0.135, 0.09, 0, 0.09], [s * 0.135, 0.21, -0.005, 0.1]], { n: 2, m: 10, cap: 1, weld: 0.04 });
      b.spot(head, 0xff9d7a, { at: FACE, r: 0.316, yaw: 0.82, pitch: -0.14, w: 0.05, h: 0.034 }, s, 9);
    }
    b.eyes(INK); b.mouth(0x4d5a25, 0xf4715f);
  },

  own: {
    // Blad als paraplu laten tollen: tegen de draai in opwinden, twee keer rond, en natrillen.
    wip: clip(1.9, { sway: [0, 0, 0.26, -0.7, 0.85, 7.3, 1.12, 6.0, 1.4, 6.45, 1.7, 6.283], upR: [0, 0.3, 0.2, 2.9, 1.35, 2.9, 1.75, 0.3], foreR: [0, 0.1, 0.2, 0.7, 1.35, 0.7, 1.75, 0.1], longR: [0.05, 0, 0.22, 0.35, 1.35, 0.3, 1.7, 0], squash: [0, 0, 0.24, -0.1, 0.45, 0.08, 0.9, 0.02, 1.2, 0], shutL: [0.2, 0, 0.36, 1, 1.4, 1, 1.6, 0], shutR: [0.2, 0, 0.36, 1, 1.4, 1, 1.6, 0], arc: [0.2, 0, 0.36, 1, 1.45, 1, 1.65, 0], smile: [0, 0.4, 0.35, 1, 1.6, 1, 1.9, 0.5], gape: [0.3, 0, 0.45, 0.6, 1.1, 0.5, 1.4, 0] }, { hops: [[0.3, 0.16]] }),
  },

  pose(r, p, m) {
    const hang = ease(m.fall / 0.8), hide = clamp(p[P.fear]), wow = Math.max(0, -p[P.fear]), joy = Math.max(0, p[P.joy]);
    // Hangt hij aan zijn blad, dan houdt hij de steel met beide handen vast en bungelt hij eronder.
    p[P.upL] += (2.95 - p[P.upL]) * hang; p[P.upR] += (2.95 - p[P.upR]) * hang; p[P.foreL] += (0.8 - p[P.foreL]) * hang; p[P.foreR] += (0.8 - p[P.foreR]) * hang;
    p[P.squash] += hang * 0.05 - hide * 0.26;
    r.stand(p, NECK);
    r.joint(stem, head, TOP, -0.1 + p[P.tuft] * 0.5 + p[P.nod] * -0.4, 0, p[P.tilt] * 0.4, 0, joy * 0.1 + hang * 0.05 - hide * 0.12, 0, 1, 1 + joy * 0.35 + hang * 0.5, 1);
    const wide = 1 - hide * 0.12 + hang * 0.06, deep = 1 + hide * 1.9 + hang * 0.5 - wow * 5;
    r.joint(leaf, stem, CROWN, hide * 0.12 - 0.06, p[P.sway], 0, 0, -hide * 0.16, 0, wide, deep, wide);
  },
};
