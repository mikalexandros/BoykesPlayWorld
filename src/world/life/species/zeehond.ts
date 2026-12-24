import { CatmullRomCurve3, Vector3 } from 'three';
import { clamp, lerp, smoothstep } from '../../../core/noise';
import { BONE, type P3 } from '../body';
import { clip, ease, P } from '../pose';
import { ROOT, type Kind } from '../rig';

const { body, head, armL, armR, legL: finL, legR: finR, extraA: tail, extraB: ball } = BONE;
const COAT = 1, PALE = 2, DARK = 3, OWN = 5, WHITE = 0xfff6e0, INK = 0x141a33;
/** Van staartpunt tot kruin: hoogte, diepte en dikte. Hij ligt als een banaan, met zijn buik op het laagste punt. */
const SPINE = [[0.5, -0.8, 0.055], [0.33, -0.69, 0.12], [0.24, -0.47, 0.2], [0.25, -0.27, 0.255], [0.296, -0.08, 0.296], [0.423, 0.07, 0.3], [0.605, 0.14, 0.248], [0.79, 0.175, 0.268]] as const, WIDE = 1.12;
const LINE = new CatmullRomCurve3(SPINE.map(([y, z]) => new Vector3(0, y, z))), D = new Vector3();
const BELLY: P3 = [0, 0.02, -0.16], NECK: P3 = [0, 0.5, 0.08], HIP: P3 = [0, 0.22, -0.3], RUMP: P3 = [0, 0.5, -0.79];
const HEAD: P3 = [0, 0.8, 0.185], NOSE: P3 = [0, 0.845, 0.5], BIG = 0.148, BALL: P3 = [0, NOSE[1] + 0.045 + BIG, 0.475];
/** Plek op zijn vacht: `u` van staart naar kruin, `a` van zijn buik (0) naar zijn rug (π), `lift` erbovenop. */
const coat = (u: number, a: number, lift: number, v: Vector3) => {
  const s = clamp(u) * (SPINE.length - 1), i = Math.min(SPINE.length - 2, Math.floor(s)), f = s - i, r = lerp(SPINE[i][2], SPINE[i + 1][2], f * f * (3 - 2 * f)) + lift;
  LINE.getPoint(clamp(u), v); LINE.getTangent(clamp(u), D); v.x = Math.sin(a) * r * WIDE; v.y -= D.z * Math.cos(a) * r; v.z += D.y * Math.cos(a) * r;
};
/** Zo ver komt hij per plof vooruit, hoe hard zijn bal valt, en hoe ver hij vooroverzakt als hij slaapt. */
const PLOP = 0.46, GRAVITY = 15, DOWN = 0.72;
/** Vloeiend langs `[moment, stand, …]`. */
const along = (c: number, keys: readonly number[]) => { let i = 2; while (i < keys.length - 2 && c > keys[i]) i += 2; return lerp(keys[i - 1], keys[i + 1], ease((c - keys[i - 2]) / (keys[i] - keys[i - 2]))); };

/**
 * Zeehond, een geboren artiest: de bal blijft op zijn neus, wat er ook gebeurt, en daarna klapt hij voor zichzelf.
 * Vooruit gaat hij als een rups: rug bol, borst naar voren gooien, plof.
 */
export const zeehond: Kind = {
  tall: 1.1,
  looks: [[0x6f8fb8, 0xfff3e0, 0x35426f, 0], [0x9197ab, 0xfff1dc, 0x3f4268, 0], [0x5a9aa6, 0xfff3e0, 0x26506b, 0], [0xb0948a, 0xfff0dc, 0x5a4352, 0]],
  eye: { on: head, at: HEAD, r: 0.278, yaw: 0.68, pitch: 0.2, w: 0.068, h: 0.098, roam: 0.32 },
  mouth: { on: head, at: [0, 0.73, 0.345], r: 0.17, pitch: -0.3, w: 0.07, roam: 0.2 },
  arm: { at: [0.27, 0.42, 0.12], hang: 0.75, hand: [0.51, 0.13, 0.17] },
  foot: null, gait: 'stap', pace: 0.85,
  seat: 0, deep: 0.3, shade: 0.52,
  hat: { on: head, at: [0, 1.0, 0.09], tilt: -0.42, size: 0.27 }, front: [0, 0.36, 0.44],
  own: {
    // Voeten heeft hij niet: hij wipt de bal hoog op, vangt hem, en klapt.
    voetje: clip(3.1, {
      nod: [0, 0, 0.3, 0.36, 0.44, -0.4, 0.6, -0.34, 1.1, -0.3, 1.24, 0.08, 1.5, 0], neck: [0.15, 0, 0.3, -0.05, 0.44, 0.07, 0.62, 0], squash: [0, 0, 0.3, -0.12, 0.45, 0.14, 0.65, 0.03, 1.1, 0.03, 1.24, -0.07, 1.42, 0], gazeY: [0.3, 0, 0.46, -1, 1.1, -1, 1.3, 0],
      upL: [0, 0.3, 0.3, 0.15, 0.46, 0.8, 1.15, 0.6, 1.5, 1.75, 2.75, 1.7, 3.05, 0.3], upR: [0, 0.3, 0.3, 0.15, 0.46, 0.8, 1.15, 0.6, 1.5, 1.75, 2.75, 1.7, 3.05, 0.3],
      foreL: [0, 0.1, 1.15, 0.2, 1.48, 1.4, 1.6, 2.15, 1.76, 1.45, 1.9, 2.15, 2.06, 1.45, 2.2, 2.15, 2.36, 1.45, 2.5, 2.15, 2.7, 1.45, 3.05, 0.1], foreR: [0, 0.1, 1.15, 0.2, 1.48, 1.4, 1.6, 2.15, 1.76, 1.45, 1.9, 2.15, 2.06, 1.45, 2.2, 2.15, 2.36, 1.45, 2.5, 2.15, 2.7, 1.45, 3.05, 0.1],
      shutL: [1.3, 0, 1.45, 1, 2.7, 1, 2.9, 0], shutR: [1.3, 0, 1.45, 1, 2.7, 1, 2.9, 0], arc: [1.3, 0, 1.45, 1, 2.75, 1, 2.95, 0], smile: [0, 0.4, 0.5, 0, 1.3, 0.2, 1.5, 1, 3.1, 0.6], gape: [0.4, 0, 0.5, 0.4, 1.1, 0.3, 1.25, 0, 1.55, 0.55, 2.6, 0.5, 2.85, 0], tilt: [1.5, 0, 1.8, 0.14, 2.3, -0.12, 2.8, 0],
    }),
  },

  build(b) {
    // Zijn nek buigt mee met de kop, zijn achterlijf met de staart. Het bot dat het zwaarst telt gaat voorop: daar groeien de vinnen aan vast.
    const bend = (p: Vector3): readonly [number, number, number] => {
      const up = smoothstep(0.44, 0.74, p.y + Math.min(0, p.z + 0.08) * 1.6), back = smoothstep(-0.1, -0.52, p.z), k = Math.max(up, back), far = up > back ? head : tail;
      return k > 0.5 ? [far, body, k] : [body, far, 1 - k];
    };
    b.limb(body, COAT, SPINE.map(([y, z, r]) => [0, y, z, r] as const), { up: [1, 0, 0], flat: WIDE, n: 11, m: 16, cap: [1, 4], hold: bend, weld: 0.06 });
    // Zijn bef volgt de vacht als een dikke slab, met een rand die erin verdwijnt.
    b.skin(body, PALE, 4, 18, (t, a, v) => { const [s, lift] = [[1.04, -0.02], [0.98, 0.01], [0.8, 0.018], [0.4, 0.02], [0, 0.02]][Math.round(t * 4)]; coat(0.65 + Math.sin(a) * 0.14 * s, Math.cos(a) * 0.92 * s, lift, v); }, { open: 1, hold: bend, from: LINE.getPoint(0.65) });
    b.ball(head, PALE, [0, 0.675, 0.4], [0.092, 0.07, 0.085], { m: 9, n: 5, weld: 0.03 }); b.ball(head, DARK, NOSE, [0.08, 0.054, 0.052], { m: 11, n: 6 });
    for (const s of [1, -1] as const) {
      const [arm, fin] = s > 0 ? [armL, finL] : [armR, finR], pad: P3 = [s * 0.09, 0.752, 0.425];
      b.ball(head, PALE, pad, [0.118, 0.1, 0.112], { m: 12, n: 8, weld: 0.025 });
      for (const [yaw, pitch] of [[0.5, 0.2], [0.95, 0.02], [0.45, -0.3]]) b.spot(head, DARK, { at: pad, r: 0.112, yaw, pitch, w: 0.013, h: 0.013 }, s, 5, 0.006);
      for (const k of [0, 1]) b.limb(head, WHITE, [[s * 0.17, 0.775 - k * 0.05, 0.48, 0.017], [s * 0.28, 0.8 - k * 0.085, 0.47, 0.016], [s * 0.38, 0.775 - k * 0.115, 0.42, 0.008]], { n: 3, m: 4, cap: 1 });
      b.limb(arm, COAT, [[s * 0.23, 0.45, 0.1, 0.1], [s * 0.36, 0.31, 0.13, 0.118], [s * 0.42, 0.24, 0.145, 0.11]], { flat: 0.46, n: 3, m: 8, cap: 1, weld: 0.05 });
      b.limb(arm, DARK, [[s * 0.4, 0.26, 0.14, 0.121], [s * 0.49, 0.15, 0.165, 0.118], [s * 0.57, 0.055, 0.2, 0.06]], { flat: 0.46, n: 4, m: 9, cap: [1, 2], loose: true });
      b.limb(fin, DARK, [[s * 0.015, 0.49, -0.79, 0.055], [s * 0.13, 0.6, -0.86, 0.1], [s * 0.27, 0.69, -0.89, 0.055]], { flat: 0.42, n: 4, m: 8, cap: 1 });
    }
    // Strandbal van zes parten, om en om gekleurd en wit; elk part is een waaier van pool tot pool.
    const c = Math.cos(0.55), n = Math.sin(0.55);
    for (let k = 0; k < 6; k++) b.skin(ball, k % 2 ? WHITE : OWN, 2, 8, (t, a, v) => {
      const lat = Math.PI * Math.min(1, a / 4.72), lon = (k + t) * Math.PI / 3, q = a > 5 ? 0 : BIG, x = Math.sin(lat) * Math.cos(lon) * q, y = Math.cos(lat) * q; v.set(BALL[0] + x * c - y * n, BALL[1] + x * n + y * c, BALL[2] + Math.sin(lat) * Math.sin(lon) * q);
    }, { open: 2, from: new Vector3(...BALL), loose: true });
    b.eyes(INK); b.mouth(0x4a2c45, 0xf4715f);
  },

  pose(r, p, m) {
    const { mem, dt } = r, joy = Math.max(0, p[P.joy]), fear = p[P.fear], wet = p[P.wet], doze = m.act === 'sleep' ? clamp(p[P.shutL]) : 0, side = Math.floor(m.seed) % 2 ? 1 : -1;
    // Rups: hij kruipt zoveel ploffen als hij echt vooruitkomt, en maakt de laatste af als hij stopt.
    const x0 = r.b[ROOT * 12 + 3], z0 = r.b[ROOT * 12 + 11], went = dt > 0.5 ? 0 : Math.hypot(x0 - mem[7], z0 - mem[8]) / (PLOP * r.b[ROOT * 12 + 5]); mem[7] = x0; mem[8] = z0;
    mem[6] += went < 1 ? went : 0; if (m.going < 0.35) mem[6] += (Math.round(mem[6] + 0.2) - mem[6]) * Math.min(1, dt * 7); mem[6] %= 1;
    const c = mem[6], hump = along(c, [0, 0, 0.3, 1, 0.52, -1, 0.68, 0.3, 0.86, 0, 1, 0]);
    p[P.z] += (along(c, [0, 0, 0.32, 0, 0.62, 1, 1, 1]) - c) * PLOP; p[P.lean] += hump * 0.27; p[P.squash] += along(c, [0, 0, 0.3, 0.12, 0.5, 0.02, 0.66, -0.15, 0.82, 0.03, 1, 0]); p[P.nod] -= hump * 0.24;
    if (p[P.y] < 0) p[P.y] *= 0.25 + 0.75 * wet; p[P.y] += along(c, [0, 0, 0.3, 0.07, 0.48, 0.09, 0.64, 0, 1, 0]);
    if (m.act === 'walk') { const k = m.going; p[P.foreL] += (along(c, [0, 0.1, 0.32, -0.7, 0.54, 1.2, 0.68, 0.5, 1, 0.1]) - p[P.foreL]) * k; p[P.upL] += (along(c, [0, 0.3, 0.32, 0.25, 0.52, 0.95, 0.66, 0.1, 1, 0.3]) - p[P.upL]) * k; if (m.hold === 'geen') { p[P.foreR] = p[P.foreL]; p[P.upR] = p[P.upL]; } p[P.twist] *= 1 - k; p[P.turn] *= 1 - k * 0.5; }

    // Vinnen: hangen wijd, en liggen plat naast hem als hij slaapt.
    for (const [up, fore] of [[P.upL, P.foreL], [P.upR, P.foreR]] as const) { p[up] = lerp(0.75 + (p[up] - 0.34) * 0.8, 1.32, doze); p[fore] = lerp(p[fore], -0.35, doze); }
    // Slapen: zijn hele borst zakt voorover tot zijn kin op de grond ligt, kop en staart blijven recht.
    p[P.lean] = p[P.lean] * 0.9 - 0.02 - joy * 0.1 + doze * DOWN; p[P.roll] *= 0.8 - doze * 0.5; p[P.arc] *= 1 - doze * 0.5;
    r.body(p, BELLY);
    r.joint(head, body, NECK, p[P.nod] * 0.9 - 0.06 - doze * (DOWN + 0.2), p[P.turn] * 0.9, p[P.tilt], 0, p[P.neck] - fear * 0.1 * (1 - doze) - doze * 0.12, doze * 0.04);
    // Zijn achterlijf ligt altijd opzij: zo zie je hem van voren ook liggen, en steken zijn vinnen niet als oren boven zijn kop uit.
    r.joint(tail, body, HIP, -Math.min(0, p[P.lean]) - Math.max(0, hump) * 0.5 + p[P.tuft] * 0.6 * (1 - doze) - doze * (DOWN + 0.25), side * 0.62 * (1 - m.going * 0.7) - p[P.turn] * 0.2 + p[P.sway], 0);
    const flap = joy * 0.5;
    r.joint(finL, tail, RUMP, 0, 0, flap); r.joint(finR, tail, RUMP, 0, 0, -flap);
    r.arm(armL, body, 1, p[P.upL], p[P.foreL], p[P.longL]); r.arm(armR, body, -1, p[P.upR], p[P.foreR], p[P.longR]);

    // De bal is echt los: hij rust op zijn neus, en vliegt eraf zodra die sneller omlaag gaat dan een bal kan vallen.
    const x = r.where(head, BALL, 0), y = r.where(head, BALL, 1), z = r.where(head, BALL, 2), up = dt > 0.5 ? 0 : (y - mem[4]) / dt; mem[4] = y;
    if (dt > 0.5) { mem[0] = x; mem[1] = y; mem[2] = z; mem[3] = 0; }
    mem[3] -= GRAVITY * dt; mem[1] += mem[3] * dt;
    if (mem[1] <= y) { mem[1] = y; mem[3] = clamp(up * 1.3, 0, lerp(3.7, 1.5, m.going)); }
    const near = 1 - Math.min(1, (mem[1] - y) / 0.5) * 0.9; mem[0] += (x - mem[0]) * near; mem[2] += (z - mem[2]) * near; mem[5] += (mem[3] * 1.6 + 0.3) * dt;
    r.loose(ball, BALL, mem[0], mem[1], mem[2], mem[5], m.hold === 'geen' ? r.b[ROOT * 12 + 5] : 0);
  },
};
