import type { Vector3 } from 'three';
import { clamp, smoothstep } from '../../../core/noise';
import { BONE, type P3 } from '../body';
import { P } from '../pose';
import type { Kind } from '../rig';

const { body, head, armL, armR, legL, legR, extraA: lid, extraB: tuft } = BONE;
/** Schil: middelpunt en stralen. Alles van deze soort zit op of in die bol. */
const C: P3 = [0, 0.56, 0], R: P3 = [0.47, 0.45, 0.45], HINGE: P3 = [0, 0.58, -0.4], TOP: P3 = [0, 1.0, -0.05];
const SHELL = 1, FLESH = 2, LEAF = 3, LIP = 4, DARK = 0x5b3424, INK = 0x141a33;
const rad = (deg: number) => deg * Math.PI / 180;

/** Punt op de schil: hoogte `el` en richting `az` (0 = voorkant), `k` keer de straal. */
const on = (el: number, az: number, k: number, v: Vector3) => v.set(C[0] + Math.cos(el) * Math.sin(az) * R[0] * k, C[1] + Math.sin(el) * R[1] * k, C[2] + Math.cos(el) * Math.cos(az) * R[2] * k);
/** Het kijkgat: wijd open aan de voorkant, dicht bij het scharnier. */
const gap = (az: number) => 1 - smoothstep(rad(28), rad(118), Math.abs(Math.atan2(Math.sin(az), Math.cos(az))));

/**
 * Kokko, het kokosnootkind. Woont in zijn eigen schil: de dop is een deksel op een scharnier.
 * Groeten doet hij door zijn dop te lichten, van schrik klapt hij dicht.
 */
export const kokko: Kind = {
  tall: 1.16,
  looks: [[0x8a5233, 0xffedcf, 0x3fae49, 0xc98a52], [0x6fae3e, 0xfff3d6, 0x2f8f4a, 0xb9d56a], [0xd98a35, 0xffedcf, 0x3fae49, 0xf2bd6b], [0x6d4256, 0xffe9d2, 0x4fb36a, 0xb27a86]],
  eye: { on: head, at: C, r: 0.425, yaw: 0.36, pitch: 0.12, w: 0.07, h: 0.106, roam: 0.62 },
  mouth: { on: head, at: C, r: 0.42, pitch: -0.2, w: 0.085, roam: 0.5 },
  arm: { at: [0.41, 0.47, 0.07], hang: 0.7, hand: [0.6, 0.26, 0.09] },
  foot: { x: 0.18, z: 0.04, lift: 0.11, seconds: 0.17, reach: 0.12, roll: 0.13, bob: 0.035 }, gait: 'stap',
  seat: 0.1, deep: 0.46, shade: 0.5,
  hat: { on: lid, at: [0, 0.93, -0.06], tilt: -0.22, size: 0.4, hides: tuft }, front: [0, 0.4, 0.5],

  build(b) {
    b.ball(head, FLESH, C, [R[0] * 0.93, R[1] * 0.93, R[2] * 0.93], { m: 16, n: 8 });
    // Onderkant en dop hebben elk een dikke lip langs het kijkgat: [maat, hoogte in graden] van de buitenrand naar binnen.
    const lip = [[1.045, 7], [1.075, 3], [1.03, 0], [0.9, 1]];
    const shell = (bone: number, edge: (az: number) => number, dir: 1 | -1) => b.skin(bone, SHELL, 8, 18, (t, az, v) => {
      const i = Math.round(t * 8), e = edge(az), ring = lip[i - 5];
      if (ring) on(e - dir * rad(ring[1]), az, ring[0], v); else on(-dir * rad(90) + (e - dir * rad(8) + dir * rad(90)) * i / 4.4, az, 1, v);
    }, { open: 1, paint: (t) => (t > 0.6 ? LIP : SHELL) });
    shell(body, (az) => rad(-2 - 24 * gap(az)), 1);
    shell(lid, (az) => rad(3 + 29 * gap(az)), -1);
    for (const s of [1, -1] as const) {
      const [arm, leg] = s > 0 ? [armL, legL] : [armR, legR];
      // Wantjes: dunne arm, dikke hand, duim naar voren.
      b.limb(arm, FLESH, [[s * 0.38, 0.51, 0.04, 0.06], [s * 0.5, 0.4, 0.07, 0.056], [s * 0.58, 0.29, 0.09, 0.066]], { n: 2, m: 7, cap: [2, 1], loose: true });
      b.ball(arm, FLESH, [s * 0.605, 0.25, 0.095], [0.088, 0.098, 0.09], { m: 9, n: 6, weld: 0.05 }); b.ball(arm, FLESH, [s * 0.57, 0.275, 0.18], [0.036, 0.046, 0.042], { m: 6, n: 4, weld: 0.05 });
      b.ball(leg, DARK, [s * 0.18, 0.08, 0.06], [0.125, 0.085, 0.175], { m: 10, n: 5 });
      b.spot(head, 0xff9d7a, { at: C, r: 0.424, yaw: 0.74, pitch: -0.1, w: 0.064, h: 0.043 }, s, 9);
      // Drie stippen achterop, zoals elke kokosnoot: van achteren kijkt hij je ook aan.
      b.spot(lid, DARK, { at: C, r: 0.456, yaw: Math.PI - 0.24, pitch: 0.62, w: 0.045, h: 0.055 }, s, 8);
    }
    b.spot(lid, DARK, { at: C, r: 0.456, yaw: Math.PI, pitch: 0.3, w: 0.05, h: 0.06 }, 1, 8);
    // Kuif van drie dikke bladeren, met opzet scheef: één steekt eigenwijs omhoog.
    b.limb(tuft, LEAF, [[0, 0.98, -0.05, 0.04], [0, 1.12, -0.05, 0.105], [0.02, 1.27, -0.1, 0.11], [0.06, 1.36, -0.22, 0.05]], { flat: 0.42, up: [0, 0.3, 1], n: 4, m: 7, cap: 1 });
    b.limb(tuft, LEAF, [[0.02, 0.98, -0.03, 0.035], [0.15, 1.1, 0, 0.09], [0.29, 1.1, 0.03, 0.085], [0.38, 1.02, 0.05, 0.035]], { flat: 0.45, up: [0, 1, 0.25], n: 4, m: 7, cap: 1 });
    b.limb(tuft, LEAF, [[-0.02, 0.98, -0.05, 0.035], [-0.12, 1.11, -0.05, 0.08], [-0.24, 1.14, -0.04, 0.075], [-0.33, 1.09, -0.03, 0.03]], { flat: 0.45, up: [0, 1, 0.1], n: 4, m: 7, cap: 1 });
    b.eyes(INK); b.mouth(0x6b2f34, 0xf4715f);
  },

  pose(r, p) {
    // Hij heeft geen nek: grote blikken draait hij met heel zijn schil.
    p[P.twist] += p[P.turn] * 0.55; p[P.lean] += p[P.nod] * 0.35; p[P.roll] += p[P.tilt] * 0.6;
    r.body(p);
    // Bij schrik propt hij zich onderin, anders komt zijn kruin door de dop.
    const low = Math.max(0, p[P.fear]) * 0.3;
    r.joint(head, body, C, p[P.nod] * 0.4, p[P.turn] * 0.42, p[P.tilt] * 0.3, 0, p[P.neck] + p[P.joy] * 0.06 - low * 0.42, 0, 1, 1 - low, 1);
    r.joint(lid, body, HINGE, p[P.fear] * 0.5 - p[P.joy] * 0.34 - Math.max(0, -p[P.gazeY]) * 0.14 + p[P.nod] * 0.3 * (p[P.nod] < 0 ? 1 : 0.4), p[P.turn] * 0.1, p[P.tilt] * 0.25, 0, p[P.joy] * 0.17 + p[P.neck] * 0.8, 0);
    r.joint(tuft, lid, TOP, p[P.tuft], 0, p[P.sway]);
    // Korte armpjes om een dikke bol: opzij kan hij hoog reiken, maar vóór zijn gezicht zit de rand van zijn eigen dop in de weg.
    const reach = (up: number, fore: number) => 0.12 + up * (0.88 - 0.16 * clamp(fore / 1.2));
    r.arm(armL, body, 1, reach(p[P.upL], p[P.foreL]), p[P.foreL], p[P.longL]); r.arm(armR, body, -1, reach(p[P.upR], p[P.foreR]), p[P.foreR], p[P.longR]);
  },
};
