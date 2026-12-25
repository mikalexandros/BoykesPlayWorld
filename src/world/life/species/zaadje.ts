import { clamp, lerp, smoothstep } from '../../../core/noise';
import { BONE, type P3 } from '../body';
import { clip, ease, P } from '../pose';
import type { Kind } from '../rig';

const { body, head, armL, armR, legL, legR, extraA: stem, extraB: leaf } = BONE;
const SKIN = 1, LEAF = 2, PALE = 3, BOOT = 4, SOLE = 0xfcf9f5, INK = 0x172130;
const NECK: P3 = [0, 0.42, 0], FACE: P3 = [0, 0.46, 0], TOP: P3 = [0, 0.8, -0.03], CROWN: P3 = [0, 0.98, -0.07];
/** Silhouet van onder naar boven: een dikke pit met een puntje. */
const LINE = [[0, 0.17], [0.15, 0.185], [0.268, 0.265], [0.315, 0.4], [0.295, 0.55], [0.21, 0.71], [0.09, 0.81], [0, 0.84]] as const;
/** Omtrek van het blad: rond, met een punt schuin vooraan en een inkeping achteraan, zodat je hem ziet draaien. */
const TIP = 1.1, SIZE = 0.52, SAG = 0.17;
const edge = (d: number) => SIZE * (1 + 0.36 * Math.exp(-((d / 0.4) ** 1.4)) - 0.3 * Math.exp(-(((Math.PI - d) / 0.26) ** 2)));
/** Hoogte van het blad op straal `k` (0 = steel, 1 = rand): een koepel met een golvende rand. */
const dome = (k: number, d: number) => -SAG * k * k + 0.03 * k * k * Math.cos(d * 4);

/**
 * Zaadje: een pit met te grote regenlaarzen onder één groot blad. Dat is hoed, paraplu en parachute tegelijk:
 * hij licht het op bij het groeten, laat het tollen, zweeft eraan naar beneden en kruipt er van schrik helemaal onder.
 */
export const zaadje: Kind = {
  tall: 1.04,
  looks: [[0x8cd08c, 0x468950, 0x88ce89, 0xf7efe0], [0xe6cd9d, 0xe15647, 0xe8d0a4, 0x2a87d3], [0xbadcbf, 0x1f5683, 0xabddb6, 0xe65545], [0x97d496, 0xbe5a4f, 0xf4b7b1, 0x4a9957]],
  eye: { on: head, at: FACE, r: 0.3, yaw: 0.4, pitch: 0.08, w: 0.06, h: 0.092, roam: 0.6 },
  mouth: { on: head, at: FACE, r: 0.317, pitch: -0.27, w: 0.07, roam: 0.45 },
  arm: { at: [0.26, 0.46, 0.04], hang: 0.72, hand: [0.45, 0.27, 0.08] },
  foot: { x: 0.14, z: 0.03, lift: 0.1, seconds: 0.15, reach: 0.1, roll: 0.12, bob: 0.04 }, gait: 'stap', glide: 1.1,
  seat: 0.1, deep: 0.42, shade: 0.46,
  // Boven op de steel en niet op het blad zelf: anders rekt zijn hoed mee als hij het over zich heen trekt.
  hat: { on: stem, at: [0, 0.99, -0.07], tilt: 0, size: 0.21 }, front: [0, 0.38, 0.36],

  build(b) {
    const bend = (p: { y: number }): readonly [number, number, number] => [head, body, smoothstep(0.3, 0.52, p.y)];
    b.turn(body, SKIN, LINE, { m: 16, n: 12, hold: bend, weld: 0.04 });
    // Eén dik blad: bovenkant, rand en een lichte onderkant.
    const ring = [[0, 0], [0.36, 0], [0.7, 0], [0.94, 0], [1, 0.026], [0.93, 0.052], [0.5, 0.05], [0, 0.05]] as const, spot = (d: number, k: number, y = 0): P3 => [Math.cos(TIP + d) * edge(Math.abs(d)) * k, CROWN[1] + dome(k, d) + y, CROWN[2] + Math.sin(TIP + d) * edge(Math.abs(d)) * k];
    b.skin(leaf, LEAF, 7, 32, (t, a, v) => { const [k, d] = ring[Math.round(t * 7)], u = a > Math.PI ? a - Math.PI * 2 : a; v.set(...spot(u - 0.18 * Math.sin(u * 2), k, -d)); }, { paint: (t) => (t > 0.5 ? PALE : LEAF), loose: true });
    for (const [d, k] of [[0, 0.93], [0.95, 0.74], [-0.95, 0.74], [2, 0.7], [-2, 0.7]]) b.limb(leaf, PALE, [[...spot(d, 0, 0.008), 0.032], [...spot(d, k * 0.55, 0.008), 0.026], [...spot(d, k, 0.006), 0.013]], { n: 3, m: 5, cap: 1, flat: 0.6, up: [0, 1, 0], loose: true });
    // Het steeltje prikt door het blad heen, als de punt van een paraplu.
    b.limb(stem, PALE, [[0, 0.64, -0.03, 0.04], [0, 0.8, -0.025, 0.048], [0.012, 0.88, -0.03, 0.036], [0, 0.965, -0.07, 0.034]], { n: 3, m: 7, cap: 1, loose: true });
    b.limb(stem, PALE, [[0, 0.97, -0.07, 0.036], [0.004, 1.03, -0.08, 0.03], [0.035, 1.065, -0.085, 0.022]], { n: 3, m: 6, cap: 1, loose: true });
    for (const s of [1, -1] as const) {
      const [arm, leg] = s > 0 ? [armL, legL] : [armR, legR];
      b.limb(arm, SKIN, [[s * 0.25, 0.47, 0.03, 0.05], [s * 0.36, 0.38, 0.055, 0.046], [s * 0.43, 0.305, 0.075, 0.052]], { n: 2, m: 7, cap: 1, weld: 0.045 });
      b.ball(arm, SKIN, [s * 0.455, 0.265, 0.08], [0.07, 0.078, 0.072], { m: 9, n: 6, weld: 0.04 });
      // Regenlaarzen, een paar maten te groot, met een lichte zool en rand. De beentjes erin rekken mee tussen lijf en laars, hoe wild hij ook danst.
      b.limb(leg, SKIN, [[s * 0.125, 0.37, 0, 0.076], [s * 0.145, 0.22, 0.01, 0.07]], { n: 4, m: 7, cap: 1, loose: true, hold: (q) => [body, leg, smoothstep(0.24, 0.34, q.y)] });
      b.ball(leg, BOOT, [s * 0.145, 0.085, 0.07], [0.115, 0.088, 0.172], { m: 11, n: 6 });
      b.skin(leg, BOOT, 2, 10, (t, a, v) => { const i = Math.round(t * 2), r = [0.094, 0.108, 0][i]; v.set(s * 0.145 + Math.cos(a) * r, i ? 0.21 : 0.06, 0.01 + Math.sin(a) * r); }, { open: 1, loose: true });
      b.ball(leg, SOLE, [s * 0.145, 0.026, 0.07], [0.122, 0.03, 0.18], { m: 11, n: 4 });
      b.ball(leg, SOLE, [s * 0.145, 0.215, 0.012], [0.12, 0.026, 0.12], { m: 11, n: 4, loose: true });
      b.spot(head, 0xef948a, { at: FACE, r: 0.316, yaw: 0.84, pitch: -0.16, w: 0.05, h: 0.034 }, s, 9);
    }
    b.eyes(INK); b.mouth(0x304f30, 0xea7669);
  },

  own: {
    // Blad op de schouder leggen als een parasol en laten tollen: opwinden, twee keer rond, natrillen, en weer opzetten.
    wip: clip(2.3, { dip: [0, 0, 0.12, 0.16, 0.4, -1.02, 0.55, -0.9, 1.6, -0.9, 1.72, -1.02, 1.95, 0.14, 2.12, -0.04, 2.3, 0], sway: [0.2, 0, 0.5, -0.8, 1.15, 7.2, 1.4, 5.95, 1.62, 6.5, 1.85, 6.283], upR: [0, 0.3, 0.12, 0.2, 0.38, 2.75, 1.6, 2.75, 1.95, 0.3], foreR: [0, 0.1, 0.38, 0.5, 1.6, 0.5, 1.95, 0.1], longR: [0.1, 0, 0.38, 0.2, 1.6, 0.2, 1.9, 0], squash: [0, 0, 0.14, -0.09, 0.38, 0.07, 0.6, 0.01, 1.6, 0.02, 1.78, 0.07, 1.98, -0.07, 2.2, 0], tilt: [0.2, 0, 0.45, 0.1, 1.0, -0.1, 1.55, 0.1, 1.9, 0], roll: [0.2, 0, 0.45, 0.05, 1.0, -0.05, 1.55, 0.05, 1.9, 0], shutL: [0.3, 0, 0.45, 1, 1.5, 1, 1.68, 0], shutR: [0.3, 0, 0.45, 1, 1.5, 1, 1.68, 0], arc: [0.3, 0, 0.45, 1, 1.55, 1, 1.7, 0], smile: [0, 0.4, 0.4, 1, 1.9, 1, 2.3, 0.5], gape: [0.4, 0, 0.6, 0.6, 1.3, 0.5, 1.6, 0] }),
    // Het blad klapt om, dan duikt hij eronder. Even gluren onder de rand door, nee toch niet, en dan pas eruit.
    schrik: clip(2.7, { fear: [0, 0, 0.1, -0.36, 0.5, -0.3, 0.68, 1.1, 0.8, 1, 1.35, 1, 1.5, 0.5, 1.95, 0.5, 2.05, 1.05, 2.3, 1, 2.6, 0], squash: [0, 0, 0.07, 0.16, 0.2, 0.09, 0.5, 0.05, 0.7, -0.12, 2.3, -0.1, 2.5, 0.06, 2.7, 0], lean: [0, 0, 0.1, -0.2, 0.5, -0.15, 0.7, 0.05, 2.3, 0.03, 2.6, 0], dip: [1.35, 0, 1.5, -0.42, 1.95, -0.42, 2.05, 0], x: [0.8, 0, 0.86, 0.014, 0.92, -0.014, 0.98, 0.014, 1.04, -0.014, 1.1, 0.012, 1.16, -0.012, 1.22, 0], gazeX: [1.45, 0, 1.52, -0.9, 1.7, -0.9, 1.76, 0.9, 1.94, 0.9, 2.05, 0], upL: [0, 0.3, 0.06, 0.6, 0.2, 2.62, 2.2, 2.6, 2.6, 0.3], upR: [0, 0.3, 0.06, 0.6, 0.2, 2.62, 2.2, 2.6, 2.6, 0.3], foreL: [0, 0.1, 0.2, 0.62, 2.2, 0.6, 2.6, 0.1], foreR: [0, 0.1, 0.2, 0.62, 2.2, 0.6, 2.6, 0.1], longL: [0.08, 0, 0.2, 0.14, 0.6, 0], longR: [0.08, 0, 0.2, 0.14, 0.6, 0], shutL: [0, 0, 0.07, -0.3, 0.5, -0.3, 0.68, 1, 1.35, 1, 1.45, -0.3, 1.97, -0.3, 2.05, 1, 2.25, 1, 2.4, 0], shutR: [0, 0, 0.07, -0.3, 0.5, -0.3, 0.68, 1, 1.35, 1, 1.45, -0.3, 1.97, -0.3, 2.05, 1, 2.25, 1, 2.4, 0], gape: [0, 0, 0.09, 1.15, 0.5, 1, 0.7, 0.15, 2.4, 0.1], smile: [0, 0, 0.08, 0, 0.7, -0.4, 2.3, -0.4, 2.7, 0.3] }, { hops: [[0, 0.13]] }),
  },

  pose(r, p, m) {
    const hang = ease(m.fall / 0.8), hide = clamp(p[P.fear]), wow = Math.max(0, -p[P.fear]), joy = Math.max(0, p[P.joy]), own = m.hold === 'geen' ? 1 : 0;
    // Hangt hij aan zijn blad, dan houdt hij de steel met beide handen vast en bungelt hij eronder.
    p[P.upL] += (2.95 - p[P.upL]) * hang; p[P.upR] += (2.95 - p[P.upR]) * hang; p[P.foreL] += (0.8 - p[P.foreL]) * hang; p[P.foreR] += (0.8 - p[P.foreR]) * hang;
    // Wie schuilt, trekt de rand met beide handen naar beneden.
    p[P.upL] += (1.25 - p[P.upL]) * hide; p[P.upR] += (1.25 - p[P.upR]) * hide; p[P.foreL] += (0.45 - p[P.foreL]) * hide; p[P.foreR] += (0.45 - p[P.foreR]) * hide;
    p[P.squash] = Math.max(-0.36, p[P.squash] + hang * 0.05 - hide * 0.26);
    // Zijn gezicht zit laag: een hand ervoor komt niet hoger dan zijn mond, wat hij erin heeft niet hoger dan zijn ogen, en een zak friet blijft ernaast. Zo zie je hem eten, klappen en giechelen.
    if (m.hold === 'friet') p[P.foreR] = Math.min(p[P.foreR], 1.3);
    const under = (up: number, fore: number, long: number, top: number) => { const k = smoothstep(1.25, 1.75, p[fore]) * (1 - hide); p[long] += 0.24 * k * (1 - p[long]); p[up] = Math.min(p[up], lerp(Math.PI, Math.acos(clamp((0.46 - top) / (0.27 * (1 + p[long])))), k)); };
    under(P.upL, P.foreL, P.longL, 0.31); under(P.upR, P.foreR, P.longR, own ? 0.31 : 0.16);
    // Eén arm omhoog duwt het blad naar de andere kant. Is de hand daar vrij, dan licht hij het bij de rand op als een hoed; zo blijft een zwaaiende hand in beeld.
    const left = smoothstep(1.3, 2.1, p[P.upL]) * (1 - hang), right = smoothstep(1.3, 2.1, p[P.upR]) * (1 - hang);
    const doff = (up: number, fore: number, long: number, k: number, free: number) => { const g = k * free * (1 - smoothstep(0.4, 0.8, p[up])); p[up] += (2.2 + joy * 0.4 - p[up]) * g; p[fore] += (0.15 - p[fore]) * g; p[long] += 0.2 * g; return k * 0.2 + g * 0.32; };
    const tip = doff(P.upL, P.foreL, P.longL, right, 1) - doff(P.upR, P.foreR, P.longR, left, own);
    r.stand(p, NECK);
    r.joint(stem, head, TOP, -0.1 + p[P.tuft] * 0.5 + p[P.nod] * -0.4 + p[P.dip] * own, 0, p[P.tilt] * 0.4 + tip + p[P.swing] * own, 0, joy * 0.09 + (left + right) * 0.04 + hang * 0.05 + hide * 0.07, hide * 0.09, 1, 1 + joy * 0.35 + hang * 0.5, 1);
    // De rand komt altijd een tel later: hij zakt door bij het afzetten en wappert op bij het neerkomen. Van een grote schrik klapt het blad om, als een paraplu in de wind.
    const wide = 1 - hide * 0.04 + hang * 0.06, deep = Math.min(1.9 + hide * 2, 1 + hide * 2.9 + hang * 0.4 + p[P.tuft] * 1.2 - wow * 6);
    r.joint(leaf, stem, CROWN, hide * 0.08 - 0.06, p[P.sway], deep < 0 ? Math.PI : 0, 0, 0, 0, wide, Math.max(0.12, Math.abs(deep)), wide);
  },
};
