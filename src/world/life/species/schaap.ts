import type { Vector3 } from 'three';
import { clamp, smoothstep } from '../../../core/noise';
import { BONE, type P3 } from '../body';
import { P } from '../pose';
import type { Kind } from '../rig';

const { body, head, armL, armR, legL: legs, legR: earL, extraA: wool, extraB: earR } = BONE;
const WOOL = 1, FACE = 2, HOOF = 3, CREAM = 0xfff8ea, INK = 0x141a33;
const MID: P3 = [0, 0.5, -0.06], NECK: P3 = [0, 0.6, 0.12], HEAD: P3 = [0, 0.68, 0.32], HIPS: P3 = [0, 0.26, -0.08], EAR: P3 = [0.17, 0.76, 0.26];
/** Zo ver zweeft hij boven de grond: een handbreedte. */
const FLOAT = 0.24;

/**
 * Schaap, half wolk: zweeft een handbreed boven de grond en stuitert zacht. Van schrik zet zijn wol uit en
 * duikt zijn kop erin.
 */
export const schaap: Kind = {
  tall: 1.24,
  looks: [[0xfff8ea, 0x54436e, 0x54436e, 0xffb0a0], [0xffe6b0, 0x6b4438, 0x6b4438, 0xffb0a0], [0xcfe0f6, 0x3b4f86, 0x3b4f86, 0xffb0a0], [0xc6bfe6, 0x443a6e, 0x443a6e, 0xffb0a0]],
  eye: { on: head, at: [0.098, 0.735, 0.455], r: 0.088, yaw: 0.1, pitch: 0.12, w: 0.05, h: 0.07, roam: 0.5 },
  mouth: { on: head, at: [0, 0.6, 0.42], r: 0.14, pitch: -0.05, w: 0.06, roam: 0.2 },
  arm: { at: [0.3, 0.42, 0.24], hang: 0.35, hand: [0.4, 0.14, 0.3] },
  foot: null, gait: 'stap',
  seat: FLOAT - 0.02, deep: 0.5, shade: 0.5,
  hat: { on: head, at: [0, 0.94, 0.2], tilt: -0.16, size: 0.25 }, front: [0, 0.34, 0.46],

  build(b) {
    // Elke bol wol groeit bij schrik naar buiten, en de plooien ertussen blijven zitten.
    const puff = (p: Vector3): readonly [number, number, number] => [wool, body, smoothstep(0.28, 0.46, Math.hypot(p.x - MID[0], (p.y - MID[1]) * 1.1, p.z - MID[2]))];
    const lump = (x: number, y: number, z: number, r: number, m = 10) => b.ball(wool, WOOL, [x, y, z], r, { m, n: Math.round(m * 0.6), weld: 0.07, hold: puff });
    b.ball(body, WOOL, MID, [0.38, 0.33, 0.38], { m: 14, n: 8, weld: 0.07 });
    lump(0, 0.78, -0.12, 0.23); lump(0, 0.6, -0.36, 0.22); lump(0, 0.31, 0.24, 0.17); lump(0, 0.34, -0.3, 0.19);
    for (const s of [1, -1]) {
      lump(s * 0.25, 0.7, 0, 0.21); lump(s * 0.37, 0.47, -0.02, 0.2); lump(s * 0.27, 0.62, -0.28, 0.2); lump(s * 0.2, 0.36, 0.2, 0.18); lump(s * 0.24, 0.33, -0.24, 0.17, 8);
      const [arm, ear] = s > 0 ? [armL, earL] : [armR, earR];
      b.limb(arm, HOOF, [[s * 0.28, 0.46, 0.22, 0.07], [s * 0.36, 0.28, 0.27, 0.066], [s * 0.4, 0.13, 0.3, 0.082]], { n: 3, m: 8, cap: 1 });
      b.limb(legs, HOOF, [[s * 0.15, 0.3, -0.06, 0.07], [s * 0.16, 0.15, -0.05, 0.066], [s * 0.16, 0.04, -0.03, 0.08]], { n: 3, m: 8, cap: 1 });
      b.limb(ear, FACE, [[s * 0.15, 0.78, 0.26, 0.05], [s * 0.29, 0.79, 0.25, 0.075], [s * 0.42, 0.7, 0.25, 0.045]], { flat: 0.5, up: [0, 0.4, 1], n: 4, m: 7, cap: 1 });
      b.ball(head, CREAM, [s * 0.098, 0.735, 0.455], 0.09, { m: 10, n: 7 });
      b.ball(head, FACE, [s * 0.045, 0.6, 0.5], [0.022, 0.016, 0.02], { m: 6, n: 4 });
    }
    b.ball(head, FACE, HEAD, [0.205, 0.225, 0.2], { m: 14, n: 9, weld: 0.05 }); b.ball(head, FACE, [0, 0.59, 0.42], [0.135, 0.1, 0.13], { m: 12, n: 7, weld: 0.05 });
    b.ball(head, WOOL, [0, 0.88, 0.26], [0.15, 0.1, 0.14], { m: 10, n: 6, weld: 0.05 });
    b.eyes(INK); b.mouth(0xf2a08c, 0xf4715f);
  },

  pose(r, p, m) {
    const fear = Math.max(0, p[P.fear]), joy = p[P.joy], wet = p[P.wet], shock = Math.max(0, -(p[P.shutL] + p[P.shutR]) / 2) * 3.3, low = clamp(-p[P.y] / FLOAT) * (1 - wet), up = FLOAT * (1 - wet);
    // Zakt als een ballon, raakt net niets, en veert weer op.
    const c = m.t / 2.7 % 1, rise = Math.sin(Math.PI * c) ** 0.8;
    p[P.y] += up + rise * 0.09 * (1 - low) * (1 - wet) - 0.03; p[P.squash] += (rise - 0.6) * 0.05 * (1 - low);
    r.body(p);
    r.joint(head, body, NECK, p[P.nod], p[P.turn], p[P.tilt], 0, p[P.neck] - fear * 0.05, -fear * 0.16);
    const s = 1 + shock * 0.32 + fear * 0.1 + Math.max(0, joy) * 0.05 - wet * 0.12;
    r.joint(wool, body, MID, 0, 0, 0, 0, 0, 0, s, s - wet * 0.1, s);
    r.joint(legs, body, HIPS, low * -1.1 + p[P.tuft] * 0.5 + p[P.lean] * -0.8, 0, p[P.sway] * 1.2);
    const perk = Math.max(0, joy) * 0.5 + shock * 0.5 - fear * 0.7;
    r.joint(earL, head, EAR, 0, 0, perk + p[P.sway]); r.joint(earR, head, [-EAR[0], EAR[1], EAR[2]], 0, 0, -perk + p[P.sway]);
    r.arm(armL, body, 1, p[P.upL], p[P.foreL], p[P.longL]); r.arm(armR, body, -1, p[P.upR], p[P.foreR], p[P.longR]);
  },
};
