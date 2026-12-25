import { CatmullRomCurve3, Vector3 } from 'three';
import { clamp, lerp, smoothstep } from '../../../core/noise';
import { BONE, type P3 } from '../body';
import { chance, clip, ease, P } from '../pose';
import type { Kind } from '../rig';

const { body, head, armL, armR, legL, legR, extraA: tail, extraB: crest, mouth: jaw } = BONE;
const COAT = 1, BIB = 2, BEAK = 3, TIP = 4, RING = 0xe0eff5, RIDGE = 0xf7efe0, CLAW = 0x86b5dc, INK = 0x172130;
const NECK: P3 = [0, 0.58, 0.03], FACE: P3 = [0, 0.8, 0.07], CHEST: P3 = [0, 0.42, 0.03], JAW: P3 = [0, 0.74, 0.2], RUMP: P3 = [0, 0.3, -0.24], TOP: P3 = [0, 1.0, -0.04];
/** De snavel als een banaan van voorhoofd (0) tot haak (1): hoogte, plek en dikte. */
const BILL = [[0.845, 0.2, 0.15], [0.882, 0.34, 0.15], [0.872, 0.48, 0.133], [0.82, 0.6, 0.108], [0.735, 0.685, 0.075], [0.64, 0.725, 0.034]] as const;
const SPINE = new CatmullRomCurve3(BILL.map(([y, z]) => new Vector3(0, y, z))), ALONG = new Vector3();
/** Punt op de snavel op `u` van voor naar achter, hoek `a` vanaf de rug; `k` = 1 ligt precies op de huid. Van opzij is hij plat. */
const bill = (u: number, a: number, k: number, v: Vector3) => {
  const s = u * (BILL.length - 1), i = Math.min(BILL.length - 2, Math.floor(s)), r = lerp(BILL[i][2], BILL[i + 1][2], s - i) * k; SPINE.getPoint(u, v); SPINE.getTangent(u, ALONG);
  v.set(Math.sin(a) * r * 0.68, v.y + ALONG.z * Math.cos(a) * r, v.z - ALONG.y * Math.cos(a) * r);
};

/** Eten doet hij met heel zijn snavel: hap eroverheen, even sjorren, kop in de nek, en klokkend naar binnen. */
const GULP = clip(2.6, { upR: [0, 1.15, 0.14, 1.0, 0.34, 1.42, 0.95, 1.42, 1.35, 1.15], foreR: [0, 1.15, 0.14, 1.0, 0.34, 0.86, 0.95, 0.86, 1.35, 1.15], longR: [0.1, 0, 0.34, 0.2, 0.95, 0.2, 1.3, 0], swing: [0.14, 0, 0.36, -0.3, 0.9, -0.3, 1.2, 0], turn: [0, 0, 0.24, -1.2, 0.95, -1.2, 1.2, 0], neck: [0, 0, 0.2, 0.09, 0.42, 0.02, 0.9, 0.02, 1.1, 0.06, 1.9, 0], nod: [0, 0, 0.22, -0.42, 0.44, 0.15, 0.55, 0.02, 0.66, 0.16, 0.77, 0.02, 0.88, 0.12, 1.12, -0.85, 1.3, -0.72, 1.45, -0.85, 1.6, -0.72, 1.75, -0.8, 2.1, 0.12, 2.35, 0], gape: [0.05, 0, 0.22, 1.5, 0.36, 1.45, 0.46, 0.62, 0.56, 0.85, 0.66, 0.6, 0.77, 0.85, 0.87, 0.62, 1.0, 0, 1.12, 0.5, 1.22, 0, 1.4, 0.5, 1.5, 0, 1.68, 0.4, 1.78, 0], lean: [0, 0, 0.2, -0.05, 0.42, 0.08, 0.9, 0.06, 1.15, -0.12, 1.8, -0.1, 2.1, 0], squash: [0.9, 0, 1.12, 0.07, 1.3, 0, 1.45, 0.06, 1.6, 0, 1.78, 0.04, 2.1, -0.05, 2.35, 0], shutL: [0.9, 0, 1.05, 1, 2.2, 1, 2.4, 0], shutR: [0.9, 0, 1.05, 1, 2.2, 1, 2.4, 0], arc: [0.9, 0, 1.05, 1, 2.25, 1, 2.4, 0], tuft: [0.9, 0, 1.12, 0.6, 1.8, 0.5, 2.1, -0.2, 2.4, 0], fear: [0, 0, 0.14, 1, 1.9, 1, 2.3, 0] });

/**
 * Toekan: een vogel aan een snavel. Kijkt je met één oog aan, klappert, poetst en heeft overal commentaar op.
 * In een rij draaien alle snavels tegelijk om.
 */
export const toekan: Kind = {
  tall: 1.08,
  looks: [[0x344156, 0xf7efe0, 0xe15647, 0x2f3642], [0x216983, 0xfbf8f3, 0xf7efe0, 0xdf4938], [0xd35446, 0xf7f1e7, 0xf7efe0, 0x344156], [0x458851, 0xf7efe0, 0xe15647, 0x344156]],
  eye: { on: head, at: FACE, r: 0.255, yaw: 0.78, pitch: 0.12, w: 0.056, h: 0.08, roam: 0.3 },
  mouth: null,
  arm: { at: [0.2, 0.54, 0], hang: 0.4, hand: [0.34, 0.22, 0] },
  foot: { x: 0.11, z: 0.03, lift: 0.06, seconds: 0.13, reach: 0.09, roll: 0.08, bob: 0.02 }, gait: 'wip', glide: 1.5,
  seat: 0.08, deep: 0.34, shade: 0.42, upright: true,
  hat: { on: head, at: [0, 0.98, 0.02], tilt: -0.14, size: 0.215, hides: crest }, front: [0, 0.4, 0.33], blow: [0, 0.63, 0.4],

  build(b) {
    // Borst en kop zijn echte bollen, zodat bef en wangen er strak op liggen; de rug loopt schuin af naar de staart.
    b.ball(body, COAT, CHEST, 0.265, { m: 16, n: 10, weld: 0.1 });
    b.ball(body, COAT, [0, 0.35, -0.14], [0.2, 0.2, 0.24], { m: 12, n: 8, rot: [-0.5, 0, 0], weld: 0.1 });
    b.ball(head, COAT, FACE, 0.23, { m: 16, n: 10, weld: 0.1 });
    b.spot(body, BIB, { at: CHEST, r: 0.268, yaw: 0, pitch: 0.29, w: 0.19, h: 0.222 }, 1, 18, 0.028);
    // De keel rekt mee tussen kop en borst.
    b.ball(head, BIB, [0, 0.645, 0.125], [0.152, 0.152, 0.164], { m: 16, n: 8, loose: true, hold: (q) => [head, body, smoothstep(0.52, 0.7, q.y)] });
    // De snavel, bijna zo groot als hijzelf: van opzij plat, met een gele rug, een donkere punt en een onderkant die klappert.
    const horn = (paint: number, n: number, m: number, from: number, to: number, k: number) => b.skin(head, paint, n + 2, m, (t, a, v) => { const i = Math.round(t * (n + 2)) - 1; bill(lerp(from, to, clamp(i / n)), a, i < 0 || i > n ? 0 : k, v); }, { loose: true });
    horn(BEAK, 7, 12, 0, 0.65, 1); horn(TIP, 4, 12, 0.6, 1, 1.07);
    b.skin(head, RIDGE, 6, 8, (t, a, v) => { const out = a < Math.PI - 0.01; bill(t * 0.63, out ? 0.62 - a * 0.527 : (a - Math.PI) * 0.527 - 0.62, out && t < 1 ? 1.1 : 0.8, v); }, { open: 2, loose: true });
    b.limb(jaw, BEAK, [[0, 0.72, 0.18, 0.1], [0, 0.735, 0.36, 0.085], [0, 0.705, 0.52, 0.06], [0, 0.65, 0.62, 0.03]], { n: 6, m: 9, cap: 1, flat: 0.72, up: [1, 0, 0], loose: true });
    for (const [x, y, z] of [[-0.03, 1.045, -0.13], [0.035, 1.01, -0.18]]) b.limb(crest, COAT, [[x * 0.4, 0.96, -0.03, 0.055], [x, y, z, 0.044], [x * 1.4, y + 0.015, z - 0.09, 0.02]], { n: 3, m: 7, cap: 1, loose: true });
    for (const x of [-0.075, 0, 0.075]) b.limb(tail, COAT, [[x * 0.5, 0.32, -0.24, 0.07], [x, 0.21, -0.43, 0.066], [x * 1.45, 0.1 - Math.abs(x) * 0.2, -0.61 + Math.abs(x) * 0.7, 0.046]], { n: 3, m: 7, cap: 1, flat: 0.5, up: [0, 1, 0.5], loose: true });
    for (const s of [1, -1] as const) {
      const [arm, leg] = s > 0 ? [armL, legL] : [armR, legR];
      b.spot(head, RING, { at: FACE, r: 0.233, yaw: 0.8, pitch: 0.1, w: 0.092, h: 0.118 }, s, 14, 0.02);
      // Vleugel van twee lagen over elkaar, zodat hij ook kan wijzen, zwaaien en iets vasthouden.
      b.limb(arm, COAT, [[s * 0.2, 0.56, 0, 0.075], [s * 0.285, 0.41, -0.01, 0.115], [s * 0.335, 0.26, -0.03, 0.085], [s * 0.355, 0.15, -0.05, 0.035]], { flat: 0.42, up: [s, 0.35, 0], n: 4, m: 8, cap: 1, weld: 0.05 });
      b.limb(arm, COAT, [[s * 0.28, 0.36, -0.09, 0.07], [s * 0.325, 0.23, -0.12, 0.055], [s * 0.34, 0.15, -0.135, 0.024]], { flat: 0.42, up: [s, 0.35, 0], n: 2, m: 7, cap: 1, weld: 0.04 });
      b.ball(body, COAT, [s * 0.11, 0.2, 0], [0.095, 0.085, 0.1], { m: 7, n: 5, weld: 0.06 });
      // Zijn poten rekken mee tussen lijf en grond, hoe wild hij ook danst.
      b.limb(leg, CLAW, [[s * 0.11, 0.21, 0, 0.042], [s * 0.11, 0.05, 0.01, 0.045]], { n: 4, m: 6, cap: 1, loose: true, hold: (q) => [body, leg, smoothstep(0.06, 0.18, q.y)] });
      for (const t of [-1, 1]) b.ball(leg, CLAW, [s * 0.11 + t * 0.047, 0.036, 0.08], [0.044, 0.04, 0.095], { m: 7, n: 5 });
    }
    b.eyes(INK);
  },

  own: {
    lik: GULP, hap: GULP,
    // Krijst, fladdert op, en duikt dan met zijn vleugels tegen zijn kop weg achter zijn eigen snavel. Even gluren met één oog, en gauw weer dicht.
    schrik: clip(2.6, { gape: [0, 0, 0.06, 1.4, 0.5, 1.2, 0.62, 0], upL: [0, 0.3, 0.1, 2.6, 0.5, 2.4, 0.62, 2.7, 1.25, 2.7, 1.35, 1.3, 1.68, 1.3, 1.76, 2.7, 2.2, 2.7, 2.6, 0.3], upR: [0, 0.3, 0.1, 2.6, 0.5, 2.4, 0.62, 2.7, 2.2, 2.7, 2.6, 0.3], foreL: [0, 0.1, 0.5, 0.2, 0.62, 1.55, 1.25, 1.55, 1.35, 0.5, 1.68, 0.5, 1.76, 1.55, 2.2, 1.55, 2.5, 0.1], foreR: [0, 0.1, 0.5, 0.2, 0.62, 1.55, 2.2, 1.55, 2.5, 0.1], longL: [0.5, 0, 0.64, 0.22, 1.25, 0.22, 1.35, 0, 1.68, 0, 1.76, 0.22, 2.2, 0.22, 2.5, 0], longR: [0.5, 0, 0.64, 0.22, 2.2, 0.22, 2.5, 0], squash: [0.45, 0, 0.62, -0.16, 1.25, -0.13, 1.4, -0.03, 1.66, -0.03, 1.78, -0.17, 2.2, -0.13, 2.6, 0], nod: [0, 0, 0.08, -0.35, 0.5, -0.2, 0.64, 0.24, 1.25, 0.22, 1.4, 0, 1.66, 0, 1.78, 0.28, 2.2, 0.22, 2.6, 0], turn: [0.5, 0, 0.6, 0.001, 1.28, 0, 1.4, 0.35, 1.66, 0.35, 1.76, 0, 2.6, 0], twist: [0.66, 0, 0.74, 0.05, 0.82, -0.05, 0.9, 0.05, 0.98, -0.05, 1.06, 0.05, 1.14, 0, 1.84, 0.05, 1.92, -0.05, 2.0, 0.05, 2.1, 0], shutL: [0, 0, 0.05, -0.3, 0.55, -0.3, 0.64, 1, 1.28, 1, 1.36, -0.3, 1.68, -0.3, 1.76, 1, 2.2, 1, 2.45, 0], shutR: [0, 0, 0.05, -0.3, 0.55, -0.3, 0.64, 1, 2.2, 1, 2.45, 0], tuft: [0, 0, 0.1, 1.2, 0.5, 0.9, 0.7, 0.3, 1.3, 0.3, 1.4, 0.8, 1.7, 0.6, 1.8, 0.2, 2.6, 0], fear: [0.55, 0, 0.65, 1, 2.2, 1, 2.6, 0] }, { hops: [[0.02, 0.34]] }),
    // Poetsen: kop helemaal om naar de vleugel, knabbelen, en dan alle veren uitschudden.
    krab: clip(2.7, { turn: [0, 0, 0.12, -0.25, 0.32, 2.75, 0.44, 2.5, 1.55, 2.5, 1.74, -0.3, 1.95, 0], nod: [0.1, 0, 0.36, 0.5, 0.5, 0.24, 0.64, 0.52, 0.78, 0.24, 0.92, 0.52, 1.06, 0.24, 1.2, 0.52, 1.5, 0.3, 1.75, -0.1, 2.0, 0], gape: [0.3, 0, 0.42, 0.45, 0.52, 0, 0.62, 0.45, 0.72, 0, 0.82, 0.45, 0.92, 0, 1.04, 0.45, 1.14, 0, 1.26, 0.3, 1.36, 0], upL: [0.1, 0.3, 0.36, 1.15, 1.55, 1.1, 1.8, 0.3], foreL: [0.1, 0.1, 0.36, -0.55, 1.55, -0.5, 1.8, 0.1], shutL: [0.4, 0, 0.55, 0.7, 1.5, 0.7, 1.65, 0], shutR: [0.4, 0, 0.55, 0.7, 1.5, 0.7, 1.65, 0], twist: [1.85, 0, 1.93, 0.2, 2.01, -0.2, 2.09, 0.17, 2.17, -0.14, 2.25, 0.08, 2.35, 0], squash: [1.7, 0, 1.86, -0.1, 2.05, 0.05, 2.4, 0], tuft: [1.8, 0, 1.93, 0.8, 2.01, -0.4, 2.09, 0.7, 2.17, -0.3, 2.3, 0.2, 2.5, 0], sway: [1.85, 0, 1.95, 0.35, 2.05, -0.35, 2.15, 0.3, 2.25, -0.2, 2.4, 0], upR: [1.8, 0.3, 1.95, 0.75, 2.25, 0.65, 2.45, 0.3] }),
    // Klepperen: drie keer kort, even wachten, en dan nog twee keer omdat niemand antwoordde.
    neurie: clip(2.3, { gape: [0, 0, 0.18, 1, 0.25, 0, 0.36, 0.75, 0.43, 0, 0.54, 0.75, 0.61, 0, 1.15, 0, 1.3, 1.1, 1.37, 0, 1.5, 0.8, 1.57, 0], nod: [0, 0, 0.18, -0.3, 0.27, 0.12, 0.36, -0.1, 0.45, 0.1, 0.54, -0.1, 0.63, 0.1, 0.85, 0, 1.1, 0, 1.3, -0.36, 1.39, 0.14, 1.5, -0.1, 1.6, 0.1, 1.9, 0], squash: [0, 0, 0.18, 0.06, 0.27, -0.04, 0.6, 0, 1.3, 0.07, 1.4, -0.05, 1.7, 0], tuft: [0.1, 0, 0.27, 0.5, 0.45, 0.2, 0.63, 0.4, 0.9, 0, 1.39, 0.5, 1.8, 0], turn: [0.7, 0, 0.8, 0.5, 1.05, 0.5, 1.15, 0] }, { emote: [0.25, 'noot'] }),
    // Fladdert op, zweeft terug en schuifelt zich weer goed.
    wip: clip(1.9, { squash: [0, 0, 0.16, -0.12, 0.26, 0], joy: [0.2, 0, 0.32, 1, 0.9, 0.6, 1.1, 0], gape: [0.2, 0, 0.34, 0.7, 0.8, 0.5, 1.0, 0], twist: [1.15, 0, 1.25, 0.18, 1.37, -0.18, 1.49, 0.12, 1.62, 0], sway: [1.15, 0, 1.28, -0.3, 1.4, 0.3, 1.52, -0.2, 1.7, 0] }, { hops: [[0.12, 0.85]] }),
    // Kop op zijn kant: eerst met het ene oog, dan met het andere.
    tuur: clip(2.8, { tilt: [0, 0, 0.12, -0.2, 0.3, 1.2, 0.4, 1.08, 1.15, 1.08, 1.27, 1.2, 1.45, -1.2, 1.55, -1.08, 2.25, -1.08, 2.45, 0.1, 2.6, 0], neck: [0.1, 0, 0.35, 0.05, 2.3, 0.05, 2.5, 0], nod: [0.2, 0, 0.4, 0.12, 2.2, 0.12, 2.5, 0], tuft: [0.2, 0, 0.35, 0.45, 0.8, 0.3, 1.45, 0.6, 2.2, 0.3, 2.5, 0], gape: [2.2, 0, 2.34, 0.6, 2.42, 0], turn: [0.1, 0, 0.3, 0.001] }),
    // Rekt één vleugel met de staart mee, dan allebei omhoog.
    rek: clip(2.7, { upL: [0, 0.3, 0.14, 0.15, 0.45, 1.5, 1.1, 1.55, 1.3, 0.5, 1.6, 3.0, 2.1, 3.0, 2.4, 0.3], foreL: [0.1, 0.1, 0.45, -0.6, 1.1, -0.65, 1.3, 0, 1.6, 0.1, 2.1, 0.1, 2.4, 0.1], longL: [0.2, 0, 0.5, 0.4, 1.1, 0.45, 1.3, 0, 1.6, 0.2, 2.1, 0.22, 2.35, 0], upR: [1.3, 0.3, 1.6, 3.0, 2.1, 3.0, 2.4, 0.3], longR: [1.35, 0, 1.6, 0.2, 2.1, 0.22, 2.35, 0], roll: [0, 0, 0.14, 0.05, 0.45, -0.16, 1.1, -0.17, 1.35, 0], tilt: [0.1, 0, 0.45, 0.2, 1.1, 0.2, 1.35, 0], sway: [0.1, 0, 0.45, 0.5, 1.1, 0.5, 1.35, 0], squash: [0, 0, 0.14, -0.06, 0.45, 0.03, 1.3, -0.08, 1.6, 0.12, 2.1, 0.13, 2.35, -0.05, 2.6, 0], shutL: [0.3, 0, 0.5, 1, 1.15, 1, 1.35, 0], shutR: [0.3, 0, 0.5, 1, 1.15, 1, 1.35, 0], gape: [1.5, 0, 1.7, 0.7, 2.0, 0.7, 2.2, 0], tuft: [1.4, 0, 1.65, 0.6, 2.1, 0.6, 2.4, 0] }),
  },

  pose(r, p, m) {
    const quiet = m.act === 'idle' || m.act === 'sit' || m.act === 'wave' || m.act === 'work' ? 1 : m.act === 'sleep' || m.hold === 'trompet' ? 0 : 0.4;
    // Een vogel kijkt met één oog tegelijk: de kop klikt naar links of rechts, blijft hangen, en klikt weer. Wie bij elkaar zit, doet dat samen.
    const c = m.beat / 3 + (m.seed % 1) * 0.06, i = Math.floor(c), side = (n: number) => (chance(n + m.troop * 3.1) < 0.5 ? -1 : 1) * (0.55 + 0.35 * chance(n * 1.7 + m.troop)), eye = lerp(side(i - 1), side(i), ease((c - i) / 0.09)) * quiet * (1 - ease(Math.abs(p[P.turn]) - 0.8)) * (1 - ease(Math.abs(p[P.tilt]) * 1.5 - 0.3)) * (1 - ease(Math.max(p[P.fear], -p[P.nod] * 1.4)));
    p[P.turn] = clamp(p[P.turn] * 0.85 + eye, -2.3, 2.3); p[P.tilt] += eye * 0.22; p[P.nod] += Math.abs(eye) * 0.06;
    // Slapend wint de zwaarte van de snavel: hij kiept langzaam voorover, en schiet dan net op tijd overeind.
    if (m.act === 'sleep') { const slip = Math.abs(p[P.roll]) / 0.24; p[P.roll] *= 0.3; p[P.tilt] *= 0.6; p[P.turn] += m.seed % 1 < 0.5 ? -0.42 : 0.42; p[P.nod] = 0.24 + slip * 0.5; p[P.lean] = -0.04 + slip * 0.3; p[P.neck] = -0.03; p[P.tuft] = 0.2 - slip * 0.5; }
    if (m.act === 'sit') { p[P.stepL] = p[P.stepR] = 0; p[P.toeL] = p[P.toeR] = m.perch ? 0.45 : 0; p[P.liftL] = p[P.liftR] = 0; }
    p[P.upL] = 0.14 + p[P.upL] * 0.8; p[P.upR] = 0.14 + p[P.upR] * 0.8;
    // In de lucht klapwiekt hij zich zacht naar beneden.
    if (m.air > 0) { const flap = Math.sin(m.t * 34); p[P.upL] = p[P.upR] = 1.5 + flap * 0.75; p[P.foreL] = p[P.foreR] = 0; }
    r.stand(p, NECK);
    r.joint(jaw, head, JAW, p[P.gape] * 0.55);
    r.joint(tail, body, RUMP, -p[P.tuft] * 0.5 - p[P.lean] * 0.6 - p[P.joy] * 0.35 - (m.perch ? 0.7 : 0), p[P.sway]);
    r.joint(crest, head, TOP, p[P.tuft] * 0.5 + p[P.joy] * 0.5 + Math.max(0, -p[P.fear]), 0, 0);
  },
};
