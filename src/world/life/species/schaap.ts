import type { Vector3 } from 'three';
import { clamp, lerp, smoothstep } from '../../../core/noise';
import { BONE, type P3 } from '../body';
import { clip, P } from '../pose';
import type { Kind } from '../rig';

const { body, head, armL, armR, legL: legs, legR: earL, extraA: wool, extraB: earR } = BONE;
const WOOL = 1, FACE = 2, BLUSH = 3, OWN = 5, CREAM = 0xfff8ea, INK = 0x141a33;
const MID: P3 = [0, 0.5, -0.1], NECK: P3 = [0, 0.56, 0.16], HEAD: P3 = [0, 0.7, 0.33], HIPS: P3 = [0, 0.3, -0.12], EAR: P3 = [0.17, 0.79, 0.29];
/** Zo ver zweeft hij boven de grond (een handbreedte), hoe hoog hij stuitert, en waar de onderkant van zijn wolk vlak wordt. */
const FLOAT = 0.24, BOUNCE = 0.1, FLAT = 0.24, SEAT = FLOAT + FLAT - 0.04;

/**
 * Schaap, half wolk: zweeft een handbreed boven de grond en stuitert zacht. Van schrik zet zijn wol uit en
 * duikt zijn kop erin; nat blijft er maar een klein schaap over. De sjaal is van eigen wol.
 */
export const schaap: Kind = {
  tall: 1.3,
  looks: [[0xfff6e6, 0x54436e, 0xff9d9d, 0], [0xffe2a6, 0x6b4438, 0xff9d8a, 0], [0xcadcf6, 0x36497f, 0xffa3b0, 0], [0xc3baea, 0x43396f, 0xffa3b8, 0]],
  eye: { on: head, at: [0.094, 0.765, 0.44], r: 0.1, yaw: 0.06, pitch: 0.06, w: 0.054, h: 0.076, roam: 0.46 },
  mouth: { on: head, at: [0, 0.6, 0.43], r: 0.143, pitch: -0.2, w: 0.062, roam: 0.2 },
  arm: { at: [0.28, 0.42, 0.2], hang: 0.32, hand: [0.4, 0.17, 0.28] },
  foot: null, gait: 'stap', tempo: 0.88, pace: 0.85, glide: 1.15,
  seat: SEAT, deep: 0.42, shade: 0.5,
  hat: { on: head, at: [0, 0.98, 0.24], tilt: -0.14, size: 0.26 }, front: [0, 0.34, 0.5],
  own: {
    // Voeten om mee te tikken heeft hij niet: hij schudt zich uit als een natte hond, en al zijn wol schudt na.
    voetje: clip(2.0, {
      twist: [0, 0, 0.14, -0.1, 0.24, 0.34, 0.34, -0.38, 0.44, 0.38, 0.54, -0.36, 0.64, 0.32, 0.74, -0.24, 0.84, 0.14, 0.95, 0], turn: [0.16, 0, 0.26, -0.3, 0.36, 0.34, 0.46, -0.34, 0.56, 0.32, 0.66, -0.28, 0.76, 0.2, 0.88, 0], tilt: [0.16, 0, 0.26, 0.16, 0.36, -0.16, 0.46, 0.16, 0.56, -0.16, 0.66, 0.12, 0.8, 0],
      squash: [0, 0, 0.14, -0.1, 0.3, 0.06, 0.8, 0.05, 1.0, -0.06, 1.2, 0], shutL: [0.05, 0, 0.16, 1, 0.95, 1, 1.15, 0], shutR: [0.05, 0, 0.16, 1, 0.95, 1, 1.15, 0], arc: [0.05, 0, 0.16, 0.7, 1.0, 0.7, 1.2, 0], sway: [0.16, 0, 0.26, 0.5, 0.36, -0.5, 0.46, 0.5, 0.56, -0.5, 0.66, 0.4, 0.8, -0.2, 0.95, 0], smile: [0, 0.4, 0.2, 0.2, 1.0, 0.4, 1.2, 1, 1.9, 0.6], joy: [0.9, 0, 1.05, 0.7, 1.35, 0.1, 1.7, 0],
    }),
  },

  build(b) {
    // Elke bol wol groeit bij schrik naar buiten; de plooien ertussen blijven zitten. Van onderen is een wolk vlak.
    const puff = (p: Vector3): readonly [number, number, number] => [wool, body, smoothstep(0.24, 0.46, Math.hypot(p.x, (p.y - MID[1]) * 1.15, p.z - MID[2]))];
    const lump = (x: number, y: number, z: number, r: number, m: number) => b.ball(body, WOOL, [x, y, z], r, { m, n: Math.round(m * 0.62), weld: 0.03, hold: puff, shape: (p) => { if (y + p.y < FLAT) p.y = FLAT - y + (y + p.y - FLAT) * 0.3; } });
    lump(0, 0.79, -0.19, 0.285, 13); lump(0, 0.55, -0.44, 0.26, 12); lump(0, 0.44, -0.71, 0.12, 8);
    for (const s of [1, -1]) {
      lump(s * 0.27, 0.7, -0.05, 0.235, 11); lump(s * 0.39, 0.46, -0.1, 0.21, 11); lump(s * 0.26, 0.58, -0.38, 0.215, 10); lump(s * 0.21, 0.42, 0.13, 0.22, 10);
      const [arm, ear] = s > 0 ? [armL, earL] : [armR, earR];
      b.limb(arm, FACE, [[s * 0.27, 0.44, 0.19, 0.075], [s * 0.35, 0.29, 0.25, 0.07], [s * 0.4, 0.17, 0.28, 0.09]], { n: 2, m: 8, cap: [1, 2] });
      b.limb(legs, FACE, [[s * 0.15, 0.34, -0.14, 0.075], [s * 0.17, 0.17, -0.13, 0.07], [s * 0.17, 0.07, -0.11, 0.09]], { n: 2, m: 8, cap: [1, 2] });
      b.limb(ear, FACE, [[s * 0.15, 0.8, 0.28, 0.055], [s * 0.3, 0.82, 0.27, 0.085], [s * 0.45, 0.72, 0.28, 0.055]], { flat: 0.5, up: [0, 0.3, 1], n: 4, m: 7, cap: 1 });
      b.ball(head, CREAM, [s * 0.094, 0.765, 0.44], 0.102, { m: 12, n: 7 });
      b.ball(head, WOOL, [s * 0.105, 0.925, 0.25], 0.1, { m: 8, n: 5, weld: 0.03 });
      b.spot(head, BLUSH, { at: [0, 0.6, 0.45], r: 0.146, yaw: 0.98, pitch: 0.12, w: 0.036, h: 0.026 }, s, 8, 0.004);
    }
    b.ball(head, FACE, HEAD, [0.205, 0.225, 0.19], { m: 14, n: 8, weld: 0.05 }); b.ball(head, FACE, [0, 0.6, 0.43], [0.15, 0.115, 0.15], { m: 12, n: 7, weld: 0.05 });
    b.ball(head, WOOL, [0, 0.95, 0.3], 0.13, { m: 10, n: 6, weld: 0.03 });
    // Sjaal: een dikke rol om zijn nek, en een punt met strepen die opzij hangt.
    b.skin(body, OWN, 12, 6, (t, a, v) => { const f = t * Math.PI * 2, r = 0.2 + Math.cos(a) * 0.055, y = Math.sin(a) * 0.068; v.set(Math.cos(f) * r * 1.12, 0.52 - Math.sin(f) * r * 0.3 + y, 0.24 + Math.sin(f) * r * 0.92 + y * 0.35); }, { open: 2, loose: true });
    const knit = [[0, 0.8, 0], [0, 1, 0], [0.42, 1.05, 0], [0.42, 1.05, 1], [0.58, 1.05, 1], [0.58, 1.05, 0], [0.74, 1.05, 0], [0.74, 1.05, 1], [1, 1, 1], [1, 0.8, 1]] as const;
    b.skin(body, OWN, 9, 6, (t, a, v) => { const [k, w] = knit[Math.round(t * 9)]; v.set(0.12 + k * 0.05 + Math.cos(a) * w * 0.075, 0.48 - k * 0.25, 0.43 + k * 0.045 + Math.sin(a) * 0.032); }, { loose: true, paint: (t) => (knit[Math.round(t * 9)][2] ? CREAM : OWN) });
    b.eyes(INK); b.mouth(0xf2a08c, 0xf4715f);
  },

  pose(r, p, m) {
    const { mem } = r, dt = Math.min(r.dt, 0.05), joy = Math.max(0, p[P.joy]), fear = Math.max(0, p[P.fear]), wet = p[P.wet], doze = m.act === 'sleep' ? clamp(p[P.shutL]) : 0, down = clamp(-p[P.y] / SEAT) * (1 - wet);
    // Zakt als een ballon, raakt net niets, en veert weer op. Onderweg gaat het sneller en hoger.
    mem[2] += r.dt * lerp(0.37, 0.95, m.going) * (r.dt < 0.5 ? 1 : 0); const rise = Math.abs(Math.sin(Math.PI * mem[2])) ** 0.8, free = (1 - down) * (1 - wet);
    p[P.y] += FLOAT * (1 - wet) - 0.03 + rise * (BOUNCE + 0.06 * m.going) * free; p[P.squash] += (rise - 0.62) * 0.07 * free; p[P.lean] += (rise - 0.5) * 0.12 * m.going;
    r.body(p);
    // Wol zit aan een veer: schrik, een sprong of een klap laat hem natrillen.
    const goal = clamp(-(p[P.shutL] + p[P.shutR]) * 1.7) * 0.34 + fear * (1 - doze) * 0.1 + joy * 0.06 - wet * 0.16 - Math.max(0, -p[P.smile]) * 0.05;
    if (r.dt > 0.5) { mem[0] = goal; mem[1] = 0; }
    for (let i = 0; i < 2; i++) { mem[1] += ((goal - mem[0]) * 210 - mem[1] * 9 - p[P.squash] * 6) * dt / 2; mem[0] += mem[1] * dt / 2; }
    const s = 1 + clamp(mem[0], -0.2, 0.5);
    r.joint(wool, body, MID, p[P.tuft] * -0.12, p[P.twist] * -0.25, p[P.sway] * 0.12, 0, (s - 1) * 0.08, 0, s, s - wet * 0.08, s);
    r.joint(head, body, NECK, p[P.nod] - doze * 0.1, p[P.turn], p[P.tilt], 0, p[P.neck] - fear * (1 - doze) * 0.03, -fear * (1 - doze) * 0.17);
    r.joint(legs, body, HIPS, -down * 1.25 + p[P.tuft] * 0.5 + p[P.lean] * 0.8 + (1 - down) * (rise - 0.6) * 0.35, 0, p[P.sway] * 1.2 + p[P.roll] * -0.6);
    const perk = joy * 0.75 + Math.max(0, goal) * 1.6 - fear * (1 - doze) * 0.5 - Math.max(0, -p[P.smile]) * 0.4 - doze * 0.35 - wet * 0.35 - p[P.squash] * 0.8;
    r.joint(earL, head, EAR, 0, 0, perk + p[P.sway]); r.joint(earR, head, [-EAR[0], EAR[1], EAR[2]], 0, 0, -perk + p[P.sway]);
    // Korte pootjes: hoog zwaaien verdwijnt achter zijn oren, dus hij reikt opzij, voorbij zijn wol.
    // Ligt hij, dan steken ze voor hem uit, tenzij hij er iets mee doet.
    for (const [up, fore, long] of [[P.upL, P.foreL, P.longL], [P.upR, P.foreR, P.longR]] as const) {
      const high = Math.max(0, p[up] - 1), rest = down * smoothstep(1, 0.6, p[up]); p[up] -= high * 0.48; p[long] += Math.min(1, high) * 0.4;
      p[up] = lerp(p[up], 1.12, rest); p[fore] = lerp(p[fore], 1.2, rest);
    }
    r.arm(armL, body, 1, p[P.upL], p[P.foreL], p[P.longL]); r.arm(armR, body, -1, p[P.upR], p[P.foreR], p[P.longR]);
  },
};
