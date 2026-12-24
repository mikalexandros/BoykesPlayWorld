import { CatmullRomCurve3, Vector3 } from 'three';
import { clamp, smoothstep } from '../../../core/noise';
import { BONE, type P3 } from '../body';
import { chance, clip, drift, lower, P } from '../pose';
import type { Kind } from '../rig';

const { body, head, armL, armR, legL, legR, extraA: flame, extraB: tip } = BONE;
const HOT = 1, GOLD = 2, RED = 3, COAL = 4, CORE = 0xfff3b0, INK = 0x141a33;
const NECK: P3 = [0, 0.3, 0], WICK: P3 = [0, 0.7, -0.03], TOP: P3 = [0, 0.94, -0.05], FACE: P3 = [0, 0.42, 0.06];
/** De druppel van onder naar boven: straal en hoogte. */
const DROP = [[0, 0.09], [0.24, 0.1], [0.345, 0.22], [0.36, 0.37], [0.325, 0.54], [0.25, 0.68], [0.155, 0.79], [0, 0.86]] as const, LINE = new CatmullRomCurve3(DROP.map(([q, y]) => new Vector3(q, y, 0)));
/** Zijn lijf gloeit alleen in de schemer, zijn vlam altijd. */
const EMBER = -0.34, BLAZE = 0.3;

/**
 * Vonk, een spetter lava die nog half in zijn korst zit, met een vlam als kuif. Hij kan niet stilstaan: het knettert in hem.
 * Aan de vlam zie je hoe het met hem gaat. Van plezier laait hij op, van water en verdriet blijft er een waakvlammetje over.
 */
export const vonk: Kind = {
  tall: 1.16,
  looks: [[0xff7a22, 0xffc53d, 0xf0431f, 0x5b3350], [0xff9a1f, 0xffd957, 0xf2602a, 0x5a3a48], [0xf2553a, 0xffb040, 0xd9302f, 0x4d3056], [0xffab2e, 0xffe27a, 0xff6f2a, 0x6b3f3a]],
  eye: { on: head, at: FACE, r: 0.31, yaw: 0.37, pitch: 0.24, w: 0.06, h: 0.094, roam: 0.42, slant: 0.17 },
  mouth: { on: head, at: FACE, r: 0.317, pitch: -0.14, w: 0.084, roam: 0.35 },
  arm: { at: [0.3, 0.37, 0.05], hang: 0.75, hand: [0.49, 0.2, 0.09] },
  foot: { x: 0.15, z: 0.05, lift: 0.09, seconds: 0.1, reach: 0.09, roll: 0.1, bob: 0.05 }, gait: 'stap', tempo: 1.3, pace: 1.3,
  seat: 0.06, deep: 0.27, shade: 0.44,
  hat: { on: head, at: [0, 0.74, -0.02], tilt: -0.12, size: 0.3, hides: flame }, front: [0, 0.3, 0.42],
  own: {
    // De hik: wangen bol, en dan schiet er een steekvlam uit, twee keer. Daarna kijkt hij of iemand het zag.
    voetje: clip(2.9, {
      squash: [0, 0, 0.3, 0.05, 0.46, -0.1, 0.54, 0.18, 0.75, -0.04, 0.95, 0.04, 1.12, -0.12, 1.2, 0.22, 1.42, -0.05, 1.6, 0], nod: [0.3, 0, 0.46, 0.14, 0.55, -0.22, 0.8, 0.04, 1.1, 0.16, 1.2, -0.3, 1.5, 0],
      joy: [0.46, 0, 0.54, 1, 0.8, 0.1, 1.12, 0, 1.2, 1.5, 1.5, 0.1, 1.8, 0], shutL: [0.2, 0, 0.4, 0.5, 0.5, -0.3, 0.8, -0.2, 1.05, 0.55, 1.18, -0.35, 1.75, -0.2, 2.1, 0.3, 2.5, 0.3, 2.8, 0], shutR: [0.2, 0, 0.4, 0.5, 0.5, -0.3, 0.8, -0.2, 1.05, 0.55, 1.18, -0.35, 1.75, -0.2, 2.1, 0.3, 2.5, 0.3, 2.8, 0],
      gape: [0, 0, 0.46, 0, 0.54, 0.8, 0.72, 0.1, 1.12, 0, 1.2, 1, 1.45, 0.2, 1.7, 0], smile: [0, 0.4, 0.4, 0.05, 1.8, 0.05, 2.1, 0.6, 2.8, 0.6], upL: [0, 0.3, 0.46, 0.15, 0.56, 1.1, 0.85, 0.35, 1.12, 0.15, 1.22, 1.5, 1.55, 0.4, 2.7, 0.3], upR: [0, 0.3, 0.46, 0.15, 0.56, 1.1, 0.85, 0.35, 1.12, 0.15, 1.22, 1.5, 1.55, 0.4, 2.7, 0.3],
      turn: [1.55, 0, 1.75, 0.55, 2.05, 0.55, 2.2, -0.5, 2.6, -0.5, 2.8, 0], gazeX: [1.55, 0, 1.68, 1, 2.05, 1, 2.14, -1, 2.6, -1, 2.75, 0],
    }, { hops: [[0.5, 0.08], [1.16, 0.16]] }),
  },

  build(b) {
    b.turn(head, HOT, DROP, { m: 18, n: 12, weld: 0.07, hold: (p) => [head, body, clamp((p.y - 0.14) / 0.2)], glow: EMBER });
    // Zijn gezicht is de lichte kern van het vuur, en loopt zelf ook uit in een punt.
    const fringe = [[1.04, -0.02], [0.98, 0.008], [0.82, 0.016], [0.4, 0.018], [0, 0.018]];
    b.skin(head, GOLD, 4, 18, (t, a, v) => {
      const [k, lift] = fringe[Math.round(t * 4)], up = Math.max(0, Math.sin(a)), f = Math.cos(a) * k * 0.86 * (1 - 0.55 * up * up); LINE.getPoint(0.43 + Math.sin(a) * k * (up ? 0.25 : 0.145), v);
      const q = v.x + lift; v.set(Math.sin(f) * q, v.y, Math.cos(f) * q);
    }, { open: 1, from: new Vector3(0, 0.4, 0), glow: BLAZE / 2 });
    // Van onderen zit hij nog in zijn korst: een kom gestold gesteente met een kartelrand.
    b.skin(body, COAL, 4, 18, (t, a, v) => { const i = Math.round(t * 4), [q, y] = [[0.33, 0.255], [0.395, 0.255], [0.38, 0.17], [0.27, 0.09], [0, 0.085]][i]; v.set(Math.cos(a) * q, y + (i < 2 ? Math.cos(a * 9) * 0.045 : 0), Math.sin(a) * q); }, { open: 1, loose: true });
    // De grote tong staat met zijn voet vast op zijn hoofd; de rest kan erin wegzakken.
    const rise = (p: Vector3): readonly [number, number, number] => (p.y < 0.9 ? [flame, head, smoothstep(0.78, 0.9, p.y)] : [tip, flame, smoothstep(0.9, 1.05, p.y)]), tongue = { glow: BLAZE, cap: [1, 1] as const, loose: true };
    b.limb(flame, HOT, [[0, 0.66, -0.02, 0.215], [0.03, 0.86, -0.04, 0.17], [-0.035, 1.06, -0.07, 0.102], [0.055, 1.27, -0.1, 0.012]], { ...tongue, hold: rise, n: 6, m: 11, weld: 0.07, glow: EMBER });
    b.limb(flame, RED, [[0, 0.62, -0.15, 0.17], [-0.03, 0.85, -0.19, 0.14], [0.035, 1.1, -0.2, 0.016]], { ...tongue, n: 4, m: 9 });
    b.limb(flame, GOLD, [[0, 0.72, 0.13, 0.1], [-0.035, 0.86, 0.13, 0.095], [0.03, 1.07, 0.05, 0.014]], { ...tongue, n: 4, m: 9 }); b.limb(flame, CORE, [[-0.005, 0.72, 0.2, 0.05], [-0.025, 0.81, 0.205, 0.052], [0.01, 0.94, 0.16, 0.01]], { ...tongue, n: 3, m: 8, glow: BLAZE * 2 });
    for (const s of [1, -1] as const) {
      const [arm, leg] = s > 0 ? [armL, legL] : [armR, legR];
      b.limb(flame, RED, [[s * 0.13, 0.64, -0.07, 0.13], [s * (0.235 + s * 0.015), 0.84, -0.09, 0.105], [s * 0.2, 1.03 + s * 0.045, -0.1, 0.014]], { ...tongue, n: 4, m: 9 });
      b.limb(arm, HOT, [[s * 0.3, 0.37, 0.05, 0.068], [s * 0.42, 0.27, 0.08, 0.055]], { n: 2, m: 7, cap: [2, 1], loose: true, glow: EMBER }); b.ball(arm, COAL, [s * 0.49, 0.2, 0.09], [0.1, 0.098, 0.094], { m: 10, n: 6 });
      b.ball(leg, COAL, [s * 0.15, 0.068, 0.09], [0.12, 0.072, 0.17], { m: 10, n: 5 });
      b.spot(head, 0xff7f45, { at: [0, 0.4, 0], r: 0.377, yaw: 0.6, pitch: 0, w: 0.046, h: 0.032 }, s);
    }
    b.eyes(INK); b.mouth(0x7a2333, 0xffa08a);
  },

  pose(r, p, m) {
    const { t, seed } = m, live = r.calm ? 0 : 1, joy = Math.max(0, p[P.joy]), fear = Math.max(0, p[P.fear]), wet = p[P.wet], sad = Math.max(0, -p[P.smile]), doze = m.act === 'sleep' ? clamp(p[P.shutL]) : 0;
    // Knettert: op onverwachte momenten springt er iets over, en dan veert hij zelf even mee.
    const beat = t / 2.3 + seed, i = Math.floor(beat), k = (beat - i) * 2.3 - chance(i) * 1.8, pop = k > 0 && k < 0.3 ? Math.sin(Math.PI * k / 0.3) * (1 - wet) * (1 - doze) * live : 0;
    lower(p, 0.36); p[P.squash] += pop * 0.1; p[P.y] += pop * 0.035 * (1 - m.going); p[P.upL] = 0.32 + p[P.upL] * 0.88 + pop * 0.4; p[P.upR] = 0.32 + p[P.upR] * 0.88 + pop * 0.4;
    r.stand(p, NECK);
    // Vuur flakkert zonder patroon. Loopt hij, dan waait het naar achteren; wordt het klein, dan zakt alles in hem weg behalve het puntje: een waakvlammetje.
    const big = Math.max(0.3, r.spring(0, clamp(1 + joy * 0.36 + pop * 0.36 - fear * 0.45 - sad * 0.6 - wet * 0.65 - doze * 0.62, 0.34, 1.5), 260, 13)), wide = Math.min(1, big) * 0.8 + 0.2, lick = drift(t, 0.12, seed, 1) * live, wave = drift(t, 0.21, seed + 3, 1) * live, back = m.going * 0.5 - p[P.tuft] * 0.8;
    r.joint(flame, head, WICK, -back - p[P.nod] * 0.5, 0, p[P.sway] + wave * 0.09 - p[P.tilt] * 0.6, 0, Math.min(0, big - 1) * 0.08, 0, wide - lick * 0.03, big * (1 + lick * 0.08), wide);
    r.joint(tip, flame, TOP, -back * 0.9, 0, p[P.sway] * 1.4 + lick * 0.16 - wave * 0.12, 0, 0, 0, Math.max(1, 1.15 / wide) - lick * 0.06, Math.max(1, 1.1 / big) * (1 + wave * 0.14 + doze * 0.16 * Math.sin(t * 1.3)), Math.max(1, 1.15 / wide));
    r.shine(flame, TOP, 0.55 + 0.85 * big + lick * 0.05);
  },
};
