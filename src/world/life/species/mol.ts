import { CatmullRomCurve3, Vector3 } from 'three';
import { clamp, lerp, smoothstep } from '../../../core/noise';
import { BONE, type P3 } from '../body';
import { along, clip, ease, lower, P, type Pose } from '../pose';
import { ROOT, type Kind } from '../rig';

const { body, head, armL, armR, legL, legR, extraA: helmet, extraB: hill } = BONE;
const FUR = 1, PINK = 2, SHELL = 3, BELLY = 4, LENS = 0xf4fbff, BRASS = 0xf7efe0, LAMP = 0xf5efe3, STEEL = 0x5a748a, CLAW = 0xfcf9f5, EARTH = 0x9a7c58, CLOD = 0x7e6547, INK = 0x172130;
const NECK: P3 = [0, 0.46, 0], CROWN: P3 = [0, 0.87, -0.02], GROUND: P3 = [0, 0, 0], WAIST: P3 = [0, 0.5, 0], BULB: P3 = [0, 0.99, 0.42];
/** Zijn vel van onder naar boven: straal en hoogte. */
const PELT = [[0, 0.05], [0.27, 0.06], [0.395, 0.18], [0.405, 0.34], [0.36, 0.52], [0.325, 0.68], [0.27, 0.83], [0.14, 0.91], [0, 0.93]] as const;
const LINE = new CatmullRomCurve3(PELT.map(([r, y]) => new Vector3(r, y, 0)));
const EYE: P3 = [0.125, 0.715, 0.335], FOOT = { x: 0.16, z: 0.06 };

/**
 * Mol, mijnwerker: enorme graafhanden, een bril als jampotbodems en een helm met een lamp die 's avonds echt schijnt.
 * Hij komt op uit een molshoop en duikt er weer in als hij weg moet (`visible`); op de grond zit hij erin als in bad.
 */
export const mol: Kind = {
  tall: 1.18,
  looks: [[0x826864, 0xf4b3ac, 0xf7efe0, 0xb7918c], [0x5f7c93, 0xf5b9b2, 0xe15647, 0x9eb6ca], [0x947855, 0xf5b9b2, 0xe55140, 0xcfb28f], [0x5f6f7c, 0xf4b3ac, 0x4a9957, 0xa8b4be]],
  eye: { on: head, at: EYE, r: 0.09, yaw: 0, pitch: 0.04, w: 0.038, h: 0.054, roam: 0.45 },
  mouth: { on: head, at: [0, 0.53, 0.2], r: 0.235, pitch: -0.12, w: 0.074, roam: 0.12 },
  arm: { at: [0.33, 0.47, 0.06], hang: 0.5, hand: [0.55, 0.18, 0.16] },
  foot: { ...FOOT, lift: 0.06, seconds: 0.17, reach: 0.1, roll: 0.16, bob: 0.03 }, gait: 'stap', burrow: true,
  seat: 0.06, deep: 0.46, shade: 0.52,
  hat: { on: head, at: [0, 0.89, -0.01], tilt: -0.1, size: 0.34, hides: helmet }, front: [0, 0.34, 0.44],
  own: {
    // Ziet niets zonder bril: poetsen, opzetten, nog eens goed kijken.
    voetje: clip(3.0, {
      upR: [0, 0.3, 0.3, 2.05, 0.45, 1.95, 1.55, 2.0, 1.9, 0.3], foreR: [0, 0.15, 0.3, 1.9, 1.55, 1.9, 1.9, 0.15], longR: [0.1, 0, 0.32, 0.12, 1.5, 0.12, 1.8, 0], swing: [0, 0, 3, 0],
      twist: [0.3, 0, 0.45, 0.06, 0.6, -0.06, 0.75, 0.06, 0.9, -0.06, 1.05, 0.06, 1.2, -0.06, 1.4, 0], tilt: [0.2, 0, 0.4, 0.14, 0.6, 0.06, 0.75, 0.16, 0.9, 0.06, 1.05, 0.16, 1.25, 0.08, 1.7, 0, 2.0, -0.1, 2.6, 0],
      shutL: [0.2, 0, 0.35, 1, 1.5, 1, 1.65, -0.3, 1.95, -0.3, 2.1, 0.35, 2.6, 0.35, 2.8, 0], shutR: [0.2, 0, 0.35, 1, 1.5, 1, 1.65, -0.3, 1.95, -0.3, 2.1, 0.35, 2.6, 0.35, 2.8, 0], arc: [0.2, 0, 0.35, 0.8, 1.5, 0.8, 1.65, 0],
      lean: [0.2, 0, 0.4, 0.06, 1.5, 0.04, 1.75, -0.08, 2.0, 0.24, 2.6, 0.24, 2.9, 0], neck: [1.9, 0, 2.1, 0.05, 2.6, 0.05, 2.85, 0], smile: [0, 0.3, 0.4, 0.2, 1.7, 0, 2.6, 0.2, 2.9, 0.7], squash: [1.5, 0, 1.7, 0.06, 2.0, -0.05, 2.7, 0],
    }),
  },

  build(b) {
    const bend = (p: Vector3): readonly [number, number, number] => [head, body, clamp((p.y - 0.42) / 0.2)];
    b.turn(body, FUR, PELT, { m: 16, n: 11, depth: 0.95, weld: 0.05, hold: bend });
    b.skin(body, BELLY, 4, 14, (t, a, v) => { const [s, lift] = [[1.05, -0.02], [0.98, 0.01], [0.8, 0.016], [0.4, 0.018], [0, 0.018]][Math.round(t * 4)]; LINE.getPoint(0.34 + Math.sin(a) * 0.13 * s, v); const f = Math.cos(a) * 0.72 * s, r = v.x + lift; v.set(Math.sin(f) * r, v.y, Math.cos(f) * r * 0.95); }, { open: 1, hold: bend, from: new Vector3(0, 0.3, 0) });
    b.limb(body, PINK, [[0, 0.16, -0.33, 0.05], [0, 0.15, -0.42, 0.045], [0, 0.2, -0.5, 0.03]], { n: 2, m: 7, cap: 1, weld: 0.02 });
    b.ball(head, FUR, [0, 0.58, 0.25], [0.19, 0.16, 0.19], { m: 12, n: 7, weld: 0.06 }); b.ball(head, PINK, [0, 0.625, 0.455], [0.092, 0.075, 0.075], { m: 11, n: 6 });
    for (const s of [1, -1]) b.ball(head, CLAW, [s * 0.026, 0.492, 0.415], [0.026, 0.036, 0.014], { m: 6, n: 3 });
    // Lamp en helm zitten aan elkaar vast.
    b.ball(helmet, SHELL, CROWN, [0.325, 0.26, 0.335], { m: 15, n: 8, loose: true, shape: (p) => { if (p.y < 0) p.y *= 0.2; } }); b.ball(helmet, SHELL, [0, 0.862, 0.045], [0.375, 0.038, 0.41], { m: 15, n: 4, loose: true });
    b.limb(helmet, STEEL, [[0, 0.975, 0.16, 0.12], [0, 0.985, 0.32, 0.12]], { n: 1, m: 10, cap: 1 }); b.ball(helmet, LAMP, [0, 0.99, 0.39], [0.1, 0.1, 0.055], { m: 10, n: 6, glow: 0.95 });
    for (const s of [1, -1] as const) {
      const [arm, leg] = s > 0 ? [armL, legL] : [armR, legR];
      // Zijn arm groeit niet vast: hij hangt langs zijn buik, en die zou meekomen als hij klapt.
      b.limb(arm, FUR, [[s * 0.33, 0.48, 0.05, 0.112], [s * 0.42, 0.4, 0.08, 0.102], [s * 0.49, 0.31, 0.11, 0.105]], { n: 2, m: 9, cap: [2, 1], loose: true });
      // Graafhand: een brede schep, met drie dikke klauwen die net uit elkaar staan.
      b.ball(arm, PINK, [s * 0.55, 0.205, 0.14], [0.2, 0.18, 0.105], { m: 12, n: 7 });
      if (b.fine === 1) for (const x of [-0.115, 0, 0.115]) b.limb(arm, CLAW, [[s * (0.55 + x), 0.1 + Math.abs(x) * 0.3, 0.165, 0.062], [s * (0.55 + x * 1.4), 0.02 + Math.abs(x) * 0.4, 0.22, 0.04]], { n: 1, m: 7, cap: 1 });
      b.ball(leg, PINK, [s * FOOT.x, 0.055, 0.11], [0.115, 0.06, 0.165], { m: 9, n: 4 });
      b.ball(head, LENS, [s * EYE[0], EYE[1], 0.325], [0.105, 0.105, 0.085], { m: 12, n: 5 });
      b.skin(head, BRASS, b.fine === 1 ? 13 : 8, 4, (t, a, v) => { const k = t * Math.PI * 2, q = 0.108 + Math.cos(a) * 0.021; v.set(s * EYE[0] + Math.cos(k) * q, EYE[1] + Math.sin(k) * q, 0.355 + Math.sin(a) * 0.028 - Math.max(0, Math.cos(k)) * 0.035); }, { open: 2, loose: true });
    }
    // Molshoop met kluiten; ligt op nul tot hij graaft.
    const heap = [[0.68, -0.03], [0.62, 0.08], [0.49, 0.2], [0.49, 0.2], [0.38, 0.16], [0, 0.14]];
    b.skin(hill, EARTH, 5, 13, (t, a, v) => { const [q, y] = heap[Math.round(t * 5)], k = 1 + Math.sin(a * 4 + q * 3) * 0.06; v.set(Math.cos(a) * q * k, y * (1 + Math.sin(a * 3 + 1) * 0.12), Math.sin(a) * q * k); }, { open: 1, loose: true, paint: (t) => (t > 0.5 ? CLOD : EARTH) });
    if (b.fine === 1) for (let i = 0; i < 5; i++) { const a = i * 2.4, q = 0.42 + (i % 3) * 0.13; b.ball(hill, CLOD, [Math.cos(a) * q, 0.2 - (q - 0.42) * 0.55, Math.sin(a) * q], 0.05 + (i % 2) * 0.02, { m: 5, n: 4, loose: true }); }
    b.eyes(INK); b.mouth(0x3b2421, 0xea7669);
  },

  pose(r, p, m) {
    const { dig } = r, bath = m.act === 'sit' && !m.perch ? ease(-p[P.y] / 0.06) : 0;
    // De handen zijn groot: ze hangen wijd, juichen doet hij in een V, en wat hij voor zijn borst doet, doet hij lager. Anders zie je zijn gezicht niet meer.
    lower(p, 0.42); for (const up of [P.upL, P.upR]) p[up] = 0.24 + p[up] * 0.9 - Math.max(0, p[up] - 1.7) * 0.62;
    // Kin omhoog, anders kijkt de spelcamera tegen de rand van zijn helm.
    p[P.nod] = m.act === 'sleep' ? p[P.nod] * 0.4 : p[P.nod] - 0.1;
    let mound = bath, wide = 1;
    if (dig) [mound, wide] = dig < 1 ? dive(p, dig) : rise(p, dig - 1);
    else if (bath) { p[P.y] -= bath * 0.17; p[P.liftL] = p[P.liftR] = -0.6; p[P.lean] *= 0.5; if (m.hold === 'geen') { p[P.upL] = p[P.upR] = lerp(p[P.upL], 1.0, bath * smoothstep(1.2, 0.8, p[P.upL])); p[P.foreL] = p[P.foreR] = lerp(p[P.foreL], 0.75, bath); } }
    r.body(p, dig && dig < 1 ? WAIST : GROUND);
    r.joint(head, body, NECK, p[P.nod], p[P.turn], p[P.tilt], 0, p[P.neck], 0);
    r.arm(armL, body, 1, p[P.upL], p[P.foreL], p[P.longL]); r.arm(armR, body, -1, p[P.upR], p[P.foreR], p[P.longR]);
    r.joint(helmet, head, CROWN, p[P.fear] * 0.34 - p[P.joy] * 0.2 + p[P.tuft] * 0.15, 0, p[P.sway] * 0.4, 0, Math.max(0, p[P.joy]) * 0.08 - Math.max(0, p[P.fear]) * 0.12, Math.max(0, p[P.fear]) * 0.05);
    r.joint(hill, ROOT, GROUND, 0, 0, 0, 0, 0, 0, mound && wide, mound, mound && wide);
    if (!dig) r.shine(head, BULB, 1.35, 0.8);
  },
};

/** Kopje-onder: aanloop, sprong, en met de handen vooruit de grond in; de hoop sluit zich achter zijn voeten. */
function dive(p: Pose, k: number): [mound: number, wide: number] {
  p[P.squash] += along(k, [0, 0, 0.17, -0.2, 0.32, 0.12, 0.5, 0.14, 1, 0.1]); p[P.y] += along(k, [0, 0, 0.17, -0.04, 0.36, 0.42, 0.44, 0.4, 0.74, -1.25, 1, -1.5]); p[P.lean] = along(k, [0, 0, 0.17, -0.12, 0.52, 2.75, 0.7, Math.PI, 1, Math.PI]);
  p[P.upL] = p[P.upR] = along(k, [0, 0.5, 0.17, 0.3, 0.36, 3.0, 1, 3.05]); p[P.foreL] = p[P.foreR] = 0.4; p[P.nod] = along(k, [0, 0, 0.2, 0.1, 0.5, -0.35, 1, -0.3]); p[P.turn] *= 1 - ease(k * 4);
  kick(p, k); return [along(k, [0, 0, 0.36, 0, 0.52, 1.25, 0.66, 0.9, 0.82, 1, 1, 0]), along(k, [0, 0.6, 0.5, 1.12, 1, 0.9])];
}
/** Opkomst: de grond bolt twee keer, dan schiet hij eruit met zijn handen omhoog, ploft neer en schudt het zand van zijn helm. */
function rise(p: Pose, k: number): [mound: number, wide: number] {
  p[P.y] += along(k, [0, -1.5, 0.3, -1.3, 0.46, 0.34, 0.53, 0.36, 0.66, 0, 1, 0]); p[P.squash] += along(k, [0, 0.1, 0.44, 0.16, 0.6, 0.06, 0.69, -0.2, 0.79, 0.05, 0.9, 0]);
  p[P.upL] = p[P.upR] = along(k, [0, 3.1, 0.52, 3.0, 0.68, 1.7, 0.78, 1.9, 1, 0.5]); p[P.foreL] = p[P.foreR] = 0.35; p[P.joy] += along(k, [0, 0, 0.44, 0, 0.55, 1.2, 0.7, 0, 1, 0]);
  p[P.turn] += along(k, [0, 0, 0.74, 0, 0.79, 0.45, 0.84, -0.45, 0.89, 0.35, 0.95, 0, 1, 0]); p[P.shutL] = p[P.shutR] = along(k, [0, 0, 0.7, 0, 0.75, 1, 0.92, 1, 1, 0]); p[P.gape] = along(k, [0, 0, 0.44, 0, 0.5, 0.9, 0.72, 0.6, 0.85, 0, 1, 0]); p[P.smile] = 1;
  kick(p, 0); p[P.toeL] = p[P.toeR] = along(k, [0, 0.8, 0.52, 0.8, 0.64, 0, 1, 0]);
  return [along(k, [0, 0, 0.09, 0.55, 0.16, 0.42, 0.27, 0.85, 0.34, 0.8, 0.46, 1.7, 0.6, 0.85, 0.72, 0.95, 1, 0]), along(k, [0, 0.55, 0.3, 0.85, 0.48, 1.2, 0.7, 1.05, 1, 1])];
}
/** Zijn voeten draaien mee met zijn lijf, en trappelen als ze als laatste nog boven de grond steken. */
function kick(p: Pose, k: number) {
  const c = Math.cos(p[P.lean]), n = Math.sin(p[P.lean]), y = 0.04 - WAIST[1], flap = Math.sin(k * 60) * 0.35 * smoothstep(0.42, 0.55, k);
  const up = WAIST[1] + y * c - FOOT.z * n - 0.04 + p[P.y], on = y * n + FOOT.z * c - FOOT.z + p[P.z];
  p[P.liftL] = p[P.liftR] = up; p[P.stepL] = p[P.stepR] = on; p[P.toeL] = p[P.lean] + flap; p[P.toeR] = p[P.lean] - flap;
}
