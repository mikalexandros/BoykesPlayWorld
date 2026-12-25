import { Vector3 } from 'three';
import { smoothstep } from '../../../core/noise';
import { BONE, type P3 } from '../body';
import { P } from '../pose';
import type { Kind } from '../rig';

const { body, head, armL, armR, legL, legR, extraA: browL, extraB: browR, mouth: jaw } = BONE;
const COAT = 1, BELLY = 2, ORANGE = 3, BROW = 4, INK = 0x172130;
const NECK: P3 = [0, 0.66, 0], JAW: P3 = [0, 0.8, 0.27];
/** Silhouet van onder naar boven: een zak meel met een hoofd erop. */
const LINE = [[0, 0.075], [0.27, 0.08], [0.405, 0.2], [0.42, 0.38], [0.355, 0.58], [0.318, 0.7], [0.332, 0.86], [0.275, 1.02], [0.15, 1.115], [0, 1.14]] as const;
const DEEP = 0.94, MID = new Vector3(0, 0.5, 0);
const wide = (y: number) => { let i = 1; while (i < LINE.length - 1 && LINE[i][1] < y) i++; const [a, b] = [LINE[i - 1], LINE[i]], k = smoothstep(a[1], b[1], y); return a[0] + (b[0] - a[0]) * (0.5 * k + 0.5 * (y - a[1]) / (b[1] - a[1])); };

/**
 * Pinguïn met wenkbrauwen als borstels: die zeggen alles wat zijn snavel niet kan. Plichtsgetrouw, waggelt,
 * slaapt staand. De geboren conducteur.
 */
export const pinguin: Kind = {
  tall: 1.18,
  looks: [[0x406e93, 0xfcf9f5, 0xe15647, 0xf7efe0], [0x296276, 0xfcf9f5, 0xe15647, 0xe8d0a4], [0x5a6e7e, 0xfbf7f3, 0xe15647, 0xf7efe0], [0x5e4d4b, 0xfbf7f3, 0xe15647, 0xe15647]],
  eye: { on: head, at: [0, 0.87, 0], r: 0.334, yaw: 0.38, pitch: 0.12, w: 0.06, h: 0.09, roam: 0.42 },
  mouth: null,
  arm: { at: [0.32, 0.6, 0.02], hang: 0.5, hand: [0.51, 0.29, 0.06] },
  foot: { x: 0.16, z: 0.07, lift: 0.07, seconds: 0.19, reach: 0.09, roll: 0.21, bob: 0.03 }, gait: 'stap',
  seat: 0.03, deep: 0.6, shade: 0.5, upright: true,
  hat: { on: head, at: [0, 1.06, -0.02], tilt: -0.1, size: 0.29 }, front: [0, 0.42, 0.4],

  build(b) {
    const bend = (p: { y: number }): readonly [number, number, number] => [head, body, smoothstep(0.62, 0.82, p.y)];
    b.turn(body, COAT, LINE, { m: 18, n: 13, depth: DEEP, hold: bend, weld: 0.05 });
    // Buik en gezicht liggen als een dikke slab over het silhouet, met een rand die ín het lijf verdwijnt; het masker is een hartje.
    const patch = (yaw: number, y: number, w: number, h: number, m: number) => b.skin(body, BELLY, 4, m, (t, a, v) => {
      const [s, lift] = [[1.03, -0.02], [0.985, 0.012], [0.8, 0.02], [0.4, 0.02], [0, 0.02]][Math.round(t * 4)], yy = y + Math.sin(a) * h * s, r = wide(yy) + lift, k = yaw + Math.cos(a) * w * s; v.set(Math.sin(k) * r, yy, Math.cos(k) * r * DEEP);
    }, { open: 1, hold: bend, from: MID });
    patch(0, 0.385, 0.84, 0.245, 20); patch(0.36, 0.89, 0.44, 0.135, 14); patch(-0.36, 0.89, 0.44, 0.135, 14); patch(0, 0.8, 0.4, 0.115, 14);
    b.ball(body, COAT, [0, 0.14, -0.38], [0.09, 0.05, 0.12], { m: 8, n: 5, rot: [0.5, 0, 0], weld: 0.06 });
    b.ball(head, ORANGE, [0, 0.83, 0.345], [0.1, 0.055, 0.13], { m: 10, n: 6, shape: (p) => { p.x *= 1 - Math.max(0, p.z) * 3.4; p.y -= Math.max(0, p.z) ** 2 * 1.6; } });
    b.ball(jaw, ORANGE, [0, 0.79, 0.325], [0.076, 0.034, 0.105], { m: 9, n: 4, shape: (p) => { p.x *= 1 - Math.max(0, p.z) * 3.6; } });
    for (const s of [1, -1] as const) {
      const [arm, leg, brow] = s > 0 ? [armL, legL, browL] : [armR, legR, browR];
      b.limb(arm, COAT, [[s * 0.3, 0.62, 0.01, 0.075], [s * 0.41, 0.47, 0.03, 0.1], [s * 0.5, 0.31, 0.05, 0.088], [s * 0.545, 0.2, 0.06, 0.045]], { flat: 0.42, up: [s, 0.35, 0], n: 5, m: 8, cap: [2, 1], loose: true });
      b.ball(leg, ORANGE, [s * 0.16, 0.05, 0.1], [0.115, 0.052, 0.16], { m: 9, n: 4, weld: 0.03 }); for (const t of [-1, 0, 1]) b.ball(leg, ORANGE, [s * 0.16 + t * 0.078, 0.042, 0.235 - Math.abs(t) * 0.025], [0.046, 0.04, 0.07], { m: 6, n: 4, weld: 0.03 });
      // Borstels: hangen naar buiten af, zodat hij van bovenaf vriendelijk blijft kijken en niet boos.
      b.limb(brow, BROW, [[s * 0.055, 1.05, 0.27, 0.034], [s * 0.15, 1.075, 0.24, 0.05], [s * 0.26, 1.03, 0.2, 0.05], [s * 0.35, 0.93, 0.16, 0.022]], { flat: 0.8, n: 5, m: 7, cap: 1 });
    }
    b.eyes(INK);
  },

  pose(r, p) {
    const joy = p[P.joy], fear = p[P.fear], shut = (p[P.shutL] + p[P.shutR]) / 2, frown = Math.max(0, -p[P.smile]);
    // Vleugels staan altijd een beetje af, voor het evenwicht. Geheven blijven ze naast zijn hoofd: naar voren zouden ze zijn gezicht bedekken.
    p[P.foreL] *= 1 - 0.45 * smoothstep(1.6, 2.5, p[P.upL]); p[P.foreR] *= 1 - 0.45 * smoothstep(1.6, 2.5, p[P.upR]);
    p[P.upL] = 0.34 + p[P.upL] * 0.72; p[P.upR] = 0.34 + p[P.upR] * 0.72; p[P.nod] -= 0.1;
    r.stand(p, NECK);
    r.joint(jaw, head, JAW, p[P.gape] * 0.62 + Math.max(0, p[P.smile]) * 0.06);
    // Wenkbrauwen: omhoog van plezier, binnenkant omhoog bij schrik en verdriet, zakken weg bij het slapen.
    const lift = joy * 0.07 + Math.max(0, -shut) * 0.16 - Math.max(0, shut) * 0.018 + p[P.tuft] * -0.02, slant = fear * 0.35 + frown * 0.42 - joy * 0.22;
    r.joint(browL, head, [0.12, 1.02, 0.26], 0, 0, slant + p[P.sway], 0, lift, 0); r.joint(browR, head, [-0.12, 1.02, 0.26], 0, 0, -slant + p[P.sway], 0, lift, 0);
  },
};
