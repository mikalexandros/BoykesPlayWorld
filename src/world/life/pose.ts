import type { Emote } from './index';

/**
 * Een houding is een rij draaiknoppen die voor elke soort hetzelfde betekenen; de soort bepaalt wat zijn lijf ermee doet.
 * Nul is overal rust. Hoeken in radialen, lengtes in eenheden van het model. Links en rechts zijn die van de bewoner zelf.
 */
export const P = {
  /** Heel het lijf boven de voeten: opzij (+ = links), omhoog, naar voren. */
  x: 0, y: 1, z: 2,
  /** Voorover, opzij leunen, draaien boven de voeten, en ronddraaien mét voeten. */
  lean: 3, roll: 4, twist: 5, spin: 6,
  /** Uitgerekt (+) of ingezakt (−). */
  squash: 7,
  /** Hoofd: knikken (+ = omlaag), draaien, scheef houden, nek uitsteken. */
  nod: 8, turn: 9, tilt: 10, neck: 11,
  /** Arm: hoek vanaf hangend (π = recht omhoog), van opzij (0) naar voren (π/2), en extra lengte. */
  upL: 12, foreL: 13, longL: 14, upR: 15, foreR: 16, longR: 17,
  /** Voet: naar voren, omhoog, tenen omlaag. */
  stepL: 18, liftL: 19, toeL: 20, stepR: 21, liftR: 22, toeR: 23,
  /** Oogleden (1 = dicht, onder 0 = opengesperd), boogje (1 = blij, −1 = slaperig), blikrichting (+ = links, + = omlaag). */
  shutL: 24, shutR: 25, arc: 26, gazeX: 27, gazeY: 28,
  /** Mond: open, en glimlach (−1 tot 1). */
  gape: 29, smile: 30,
  /** Eigen trekje van de soort bij blijdschap (dop omhoog, scharen klikken) en bij schrik (wegkruipen). */
  joy: 31, fear: 32,
  /** Kuif, sprieten of staart: naar achteren en opzij. */
  tuft: 33, sway: 34,
  /** Wat er in de hand zit: voorover en opzij. */
  dip: 35, swing: 36,
  /** Ligt in het water (1): wol plakt, vuur sist. */
  wet: 37,
} as const;
export type Knob = keyof typeof P;
export const KNOBS = 38;
export type Pose = Float32Array;
export const newPose = (): Pose => new Float32Array(KNOBS);

/** Van deze knoppen neemt een gebaar het over; bij de rest telt het op bij wat het lijf al deed. */
const OVERRULE = new Set<number>([P.upL, P.foreL, P.longL, P.upR, P.foreR, P.longR, P.shutL, P.shutR, P.arc, P.gape, P.smile]);
const ARMS: [number, number][] = [[P.upL, P.upR], [P.foreL, P.foreR], [P.longL, P.longR]];
const FRONTS = [[P.upL, P.foreL], [P.upR, P.foreR]] as const;
const PAIRS: [number, number][] = [...ARMS, [P.stepL, P.stepR], [P.liftL, P.liftR], [P.toeL, P.toeR], [P.shutL, P.shutR]];
const FLIPPED = new Set<number>([P.x, P.roll, P.twist, P.spin, P.turn, P.tilt, P.gazeX, P.sway, P.swing]);

export const ease = (t: number) => { const k = t < 0 ? 0 : t > 1 ? 1 : t; return k * k * (3 - 2 * k); };
/** Vloeiend langs `[moment, stand, moment, stand, …]`, van stilstand naar stilstand. */
export const along = (t: number, keys: readonly number[]) => sample(keys, t);
/** Toevalsgetal dat bij hetzelfde nummer altijd hetzelfde is. */
export const chance = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** Blijft even op een willekeurige stand (−1 tot 1) en schuift dan naar de volgende: zo verstapt iemand zich, in plaats van te wiegen. */
export const drift = (t: number, every: number, seed: number, move = 0.22) => {
  const i = Math.floor(t / every), f = (t / every - i) / move, a = chance(i - 1 + seed * 17.3), b = chance(i + seed * 17.3);
  return (a + (b - a) * ease(f)) * 2 - 1;
};

/** Eén gebaar: per knop `[tijd, stand, tijd, stand, …]`. Tussen twee standen beweegt het van stilstand naar stilstand. */
export interface Clip {
  seconds: number;
  tracks: { knob: number; keys: readonly number[]; rule: boolean; arm: boolean }[];
  /** Sprongetjes: tijdstip en hoogte. */
  hops: readonly (readonly [at: number, height: number])[];
  emote: readonly [at: number, kind: Emote] | null;
  /** Stuurt zelf waar hij kijkt, dus de omgeving trekt dan minder aandacht. */
  looks: boolean;
}
export function clip(seconds: number, tracks: Partial<Record<Knob, readonly number[]>>, o: { hops?: Clip['hops']; emote?: Clip['emote'] } = {}): Clip {
  const list = Object.entries(tracks).map(([k, keys]) => { const knob = P[k as Knob]; return { knob, keys, rule: OVERRULE.has(knob), arm: ARMS.some((p) => p.includes(knob)) }; });
  return { seconds, tracks: list, hops: o.hops ?? [], emote: o.emote ?? null, looks: list.some((t) => t.knob === P.turn || t.knob === P.gazeX) };
}

function sample(k: readonly number[], t: number) {
  const n = k.length;
  if (t <= k[0]) return k[1];
  for (let i = 2; i < n; i += 2) if (t < k[i]) return k[i - 1] + (k[i + 1] - k[i - 1]) * ease((t - k[i - 2]) / (k[i] - k[i - 2]));
  return k[n - 1];
}
const other = new Int8Array(KNOBS).map((_, i) => { const p = PAIRS.find((q) => q.includes(i)); return p ? (p[0] === i ? p[1] : p[0]) : i; });
const sign = new Int8Array(KNOBS).map((_, i) => (FLIPPED.has(i) ? -1 : 1));

/** Legt een gebaar op tijdstip `t` over een houding. `mirror` wisselt links en rechts; `free` = armen mogen meedoen. */
export function play(p: Pose, c: Clip, t: number, mirror: boolean, free: boolean, weight = 1) {
  const w = weight * ease(t / 0.1) * ease((c.seconds - t) / 0.16);
  for (const { knob, keys, rule, arm } of c.tracks) {
    if (arm && !free) continue;
    const k = mirror ? other[knob] : knob, v = sample(keys, t) * (mirror ? sign[knob] : 1);
    p[k] += rule ? (v - p[k]) * w : v * weight;
  }
}
/** Klappen en trommelen gebeurt voor de borst; wie korte armen of grote handen heeft, doet dat `k` lager, anders zie je zijn gezicht niet. */
export function lower(p: Pose, k: number) { for (const [up, fore] of FRONTS) p[up] -= k * ease(p[fore] * 2 - 2) * ease((p[up] - 1.1) * 2.5) * ease((2.3 - p[up]) * 2); }
export function mix(a: Pose, b: Pose, w: number) { for (let i = 0; i < KNOBS; i++) a[i] += (b[i] - a[i]) * w; }
