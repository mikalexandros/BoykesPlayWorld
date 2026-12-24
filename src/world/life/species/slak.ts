import { clamp } from '../../../core/noise';
import { Joiner, disc, rounded } from '../../stationKit';
import { BONE, type P3 } from '../body';
import { chance, clip, ease, P } from '../pose';
import type { Kind } from '../rig';

const { body, head, armL, armR, legR: smoke, extraA: home, extraB: stalks } = BONE;
const SKIN = 1, ROOF = 2, TRIM = 3, BAG = 4, WALL = 0xfffaf0, STONE = 0xb9b4d6, GLASS = 0xffd76a, INK = 0x141a33;
const ROOT: P3 = [0, 0.14, 0.24], FACE: P3 = [0, 0.58, 0.36], STALK: P3 = [0, 0.66, 0.36], YARD: P3 = [0, 0.2, -0.2], FLUE: P3 = [0.15, 1.17, -0.32];

/** Het huisje: echte muren, een pannendak in twee lagen, een deur opzij, een rond raam in de gevel en een schoorsteen. */
function house(): Joiner[] {
  const j = new Joiner(), lit = new Joiner(), w = 0.52, d = 0.5, h = 0.42, peak = 0.3, half = w / 2 + 0.07, a = Math.atan2(peak, half), slope = Math.hypot(peak, half), base = { x: YARD[0], y: YARD[1], z: YARD[2], rz: 0.035 };
  j.at(base, () => {
    j.block(w + 0.06, 0.07, d + 0.06, STONE, { y: 0.02 }, 0.025); j.block(w, h, d, WALL, { y: h / 2 }, 0.04, 0.9, 1.07);
    for (const z of [-1, 1]) j.slab([[w * 0.53, h - 0.05], [w * 0.53, h], [0, h + peak * 0.95], [-w * 0.53, h], [-w * 0.53, h - 0.05]], 0.07, WALL, { z: z * (d * 0.53 - 0.03) }, 0.015);
    for (const s of [-1, 1]) for (let r = 0; r < 2; r++) { const k = (r + 0.5) / 2; j.block(slope / 2 + 0.06, 0.07, d + 0.16, ROOF, { x: s * half * k, y: h + 0.045 + peak * (1 - k) + (1 - r) * 0.024, rz: -s * a }, 0.028); }
    j.block(0.11, 0.09, d + 0.2, TRIM, { y: h + peak + 0.085 }, 0.03);
    j.block(0.13, 0.3, 0.13, WALL, { x: 0.15, y: h + peak * 0.78, z: -0.12 }, 0.02); j.block(0.18, 0.07, 0.18, TRIM, { x: 0.15, y: h + peak * 0.78 + 0.16, z: -0.12 }, 0.02);
    j.slab(rounded(0.2, 0.32, 0.07, 3), 0.06, TRIM, { x: w * 0.53, y: 0.19, z: 0.03, ry: Math.PI / 2 }, 0.015); j.slab(disc(0.095, 12), 0.05, TRIM, { y: h + 0.075, z: d * 0.55 + 0.015 }, 0.015);
    j.slab(rounded(0.18, 0.18, 0.04, 2), 0.05, TRIM, { x: -w * 0.53, y: 0.25, z: 0.03, ry: Math.PI / 2 }, 0.015);
  });
  lit.at(base, () => { lit.slab(disc(0.066, 10), 0.04, GLASS, { y: h + 0.075, z: d * 0.55 + 0.03 }, 0.01); lit.slab(rounded(0.12, 0.12, 0.03, 2), 0.04, GLASS, { x: -w * 0.53 - 0.014, y: 0.25, z: 0.03, ry: Math.PI / 2 }, 0.01); });
  return [j, lit];
}

/**
 * Slak, de postbode met zijn huis op zijn rug. Doet alles in slow motion en is altijd bijna op tijd.
 * Alleen naar binnen gaat het snel: van schrik zit hij met een plop in zijn eigen huisje.
 */
export const slak: Kind = {
  tall: 1.16,
  looks: [[0xffc98f, 0xef4a3c, 0x8a5733, 0x1789e6], [0xf6b3b0, 0x1789e6, 0x35509a, 0xffc61a], [0xd9c7f2, 0x2fb457, 0x1f7a46, 0xef4a3c], [0xffe08a, 0x7a5be0, 0x4c3aa0, 0x2fb457]],
  eye: { on: stalks, at: [0.125, 0.9, 0.41], r: 0.1, yaw: 0.05, pitch: 0.08, w: 0.056, h: 0.078, roam: 0.45 },
  mouth: { on: head, at: FACE, r: 0.215, pitch: -0.18, w: 0.085, roam: 0.3 },
  arm: { at: [0.15, 0.4, 0.33], hang: 0.75, hand: [0.34, 0.2, 0.4] },
  foot: null, gait: 'stap', tempo: 0.62, pace: 0.17,
  seat: 0, deep: 0.16, shade: 0.56,
  hat: { on: head, at: [0, 0.71, 0.32], tilt: -0.12, size: 0.17 }, front: [0, 0.34, 0.56],

  build(b) {
    b.limb(body, SKIN, [[0, 0.03, -0.76, 0.03], [0, 0.06, -0.52, 0.1], [0, 0.09, -0.2, 0.18], [0, 0.1, 0.14, 0.19], [0, 0.08, 0.38, 0.15]], { n: 7, m: 12, weld: 0.09 });
    b.limb(head, SKIN, [[0, 0.14, 0.24, 0.16], [0, 0.34, 0.34, 0.155], [0, 0.5, 0.36, 0.17]], { n: 3, m: 12, weld: 0.09 });
    b.ball(head, SKIN, FACE, [0.225, 0.185, 0.2], { m: 14, n: 9, weld: 0.07 });
    for (const s of [1, -1] as const) {
      const arm = s > 0 ? armL : armR;
      b.limb(stalks, SKIN, [[s * 0.09, 0.66, 0.36, 0.055], [s * 0.115, 0.8, 0.39, 0.046]], { n: 2, m: 7, cap: 1, loose: true }); b.ball(stalks, SKIN, [s * 0.125, 0.9, 0.41], 0.1, { m: 11, n: 8, loose: true });
      b.limb(arm, SKIN, [[s * 0.14, 0.4, 0.33, 0.055], [s * 0.25, 0.3, 0.37, 0.048], [s * 0.32, 0.23, 0.395, 0.052]], { n: 2, m: 7, cap: 1, weld: 0.045 }); b.ball(arm, SKIN, [s * 0.345, 0.195, 0.4], [0.068, 0.072, 0.068], { m: 9, n: 6, weld: 0.04 });
      b.spot(head, 0xff8f78, { at: FACE, r: 0.212, yaw: 0.72, pitch: -0.06, w: 0.046, h: 0.032 }, s, 9);
    }
    // Postzak: band schuin over de borst, tas op de heup, met een brief die eruit steekt.
    b.limb(head, BAG, Array.from({ length: 9 }, (_, i): [number, number, number, number] => { const a = i / 8 * Math.PI * 2, x = Math.cos(a) * 0.17; return [x, 0.35 - x * 0.75, 0.335 + Math.sin(a) * 0.165, 0.026]; }), { n: 16, m: 5, flat: 0.5, up: [0, 1, 0], loose: true });
    const soft = (v: number, r: number) => Math.sign(v) * r * Math.abs(v / r) ** 0.6;
    b.ball(head, BAG, [0.2, 0.2, 0.36], [0.045, 0.085, 0.1], { m: 10, n: 7, rot: [0, -0.25, 0.12], shape: (v) => v.set(soft(v.x, 0.045), soft(v.y, 0.085), soft(v.z, 0.1)), loose: true });
    const [j, lit] = house(); b.model(home, j.build()); b.model(home, lit.build(), 0.3);
    b.ball(smoke, WALL, FLUE, 0.09, { m: 10, n: 7, loose: true }); b.ball(smoke, WALL, [FLUE[0] + 0.07, FLUE[1] + 0.05, FLUE[2]], 0.06, { m: 8, n: 6, loose: true });
    b.eyes(INK); b.mouth(0x7a2f34, 0xf4715f);
  },

  own: {
    // Plop: meteen naar binnen, een hele tijd niets, dan voorzichtig kijken of het weer kan.
    schrik: clip(2.1, { fear: [0, 0, 0.05, -0.3, 0.1, 1.08, 0.18, 0.97, 0.24, 1, 1.0, 1, 1.25, 0.55, 1.6, 0.55, 2.1, 0], shutL: [0, 0, 0.04, -0.3, 0.1, -0.3, 0.2, 1, 1.0, 1, 1.15, -0.2, 1.9, 0], shutR: [0, 0, 0.04, -0.3, 0.1, -0.3, 0.2, 1, 1.0, 1, 1.15, -0.2, 1.9, 0], gazeX: [1.1, 0, 1.2, -0.9, 1.38, -0.9, 1.46, 0.9, 1.65, 0.9, 1.75, 0], gape: [0, 0, 0.05, 1, 0.1, 1, 0.2, 0], tuft: [0.06, 0, 0.12, 0.7, 0.2, -0.3, 0.28, 0.1, 0.4, 0] }),
  },

  pose(r, p, m) {
    const asleep = m.act === 'sleep', inn = clamp(asleep ? 1 : p[P.fear], 0, 1.1), joy = Math.max(0, p[P.joy]), out = 1 - inn;
    // Zijn romp zit vast aan de grond: hij buigt vanuit zijn voet, en zijn huis hobbelt erachteraan.
    r.joint(body, 15, [0, 0, 0], 0, p[P.twist] * 0.3, p[P.roll] * 0.3, p[P.x] * 0.3, p[P.y], 0, 1, 1 + p[P.squash] * 0.4, 1 - inn * 0.18);
    r.joint(head, body, ROOT, p[P.lean] * 0.8 + p[P.nod] * 0.6, p[P.turn] * 0.8 + p[P.twist], p[P.tilt] * 0.6 + p[P.roll], p[P.x] * out, inn * 0.1 + p[P.neck], -0.46 * inn, 1 - inn * 0.55, (1 + p[P.squash] + joy * 0.06) * (1 - inn * 0.55), 1 - inn * 0.55);
    r.joint(stalks, head, STALK, p[P.nod] * 0.5, p[P.turn] * 0.2, p[P.tilt] * 0.8, 0, joy * 0.06 + Math.max(0, -p[P.fear]) * 0.15 - Math.max(0, p[P.shutL] + p[P.shutR]) * 0.03, 0);
    r.arm(armL, head, 1, p[P.upL], p[P.foreL], p[P.longL]); r.arm(armR, head, -1, p[P.upR], p[P.foreR], p[P.longR]);
    r.joint(home, body, YARD, p[P.tuft] * 0.12, 0, p[P.sway] * 0.3 - p[P.roll] * 0.4, 0, -inn * 0.06, 0, 1, 1 + p[P.squash] * 0.5, 1);
    // Rook: drie wolkjes achter elkaar en dan een hele tijd niets.
    const c = m.t * 0.9 + m.seed, f = c - Math.floor(c), on = Math.floor(c) % 9 < 3 && chance(Math.floor(c / 9) + m.seed) < 0.8 ? 1 : 0, k = on * ease(f / 0.25) * ease((1 - f) / 0.4);
    r.joint(smoke, home, FLUE, 0, f * 1.5, 0, -f * 0.12, f * 0.42, -f * 0.1, k, k, k);
  },
};
