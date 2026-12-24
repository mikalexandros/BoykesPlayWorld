/**
 * Taal voor houdingen en bewegingen. Hoeken in radialen rond de assen van het personage: +x = voorover (een hangende arm gaat dan
 * naar achteren), +y = naar links draaien, +z = zijwaarts omhoog. Alles met L of R geldt voor de eigen kant, dus `armR: [0, 0, 1.5]`
 * tilt de rechterarm net zo op als `armL: [0, 0, 1.5]` de linker; zonder letter gelden beide.
 */
export type Angles = [x: number, y: number, z: number];
type Center = 'hips' | 'spine' | 'chest' | 'neck' | 'head';
type Limb = 'shoulder' | 'arm' | 'forearm' | 'hand';
export type Joint = Center | `${Limb | 'thigh' | 'shin' | 'foot'}${'L' | 'R'}`;
export const BONES: Record<Joint, string> = {
  hips: 'Hips', spine: 'Spine', chest: 'Spine2', neck: 'Neck', head: 'Head',
  shoulderL: 'LeftShoulder', armL: 'LeftArm', forearmL: 'LeftForeArm', handL: 'LeftHand', thighL: 'LeftUpLeg', shinL: 'LeftLeg', footL: 'LeftFoot',
  shoulderR: 'RightShoulder', armR: 'RightArm', forearmR: 'RightForeArm', handR: 'RightHand', thighR: 'RightUpLeg', shinR: 'RightLeg', footR: 'RightFoot',
};

/** Plekken op het eigen lijf waar een hand naartoe kan; de maten per personage staan in rig.ts. */
export type Spot = 'kin' | 'wang' | 'mond' | 'neus' | 'helm' | 'slaap' | 'buik' | 'heup' | 'riem' | 'klap' | 'knie' | 'pols' | 'paal';
/** Hand op een plek. `~` ervoor = de plek aan de andere kant van het lijf. `by` schuift de plek op (opzij, omhoog, naar voren). */
type Reach = Spot | `~${Spot}` | [spot: Spot | `~${Spot}`, by: Angles, weight?: number] | null;

/** Alle kanalen van een houding, met hun aantal getallen. */
const LAYOUT = {
  hips: 3, spine: 3, chest: 3, neck: 3, head: 3,
  shoulderL: 3, armL: 3, forearmL: 3, handL: 3, shoulderR: 3, armR: 3, forearmR: 3, handR: 3,
  /** Heup verplaatst, in beenlengtes: opzij, omhoog, naar voren. */
  move: 3,
  /** Voet verplaatst, in beenlengtes: naar buiten, omhoog, naar voren. En gedraaid: tenen omlaag, naar buiten, op de buitenrand. */
  footL: 3, soleL: 3, footR: 3, soleR: 3,
  /** Knieën naar buiten. */
  kneeL: 1, kneeR: 1,
  /** Hand naar een vaste plek: mate, plek, en waar die aan vastzit (-1 heup, 0 borst, 1 hoofd). */
  reachL: 5, reachR: 5,
  fistL: 1, fistR: 1,
  /** Heel het lijf kantelt om de voeten: voorover, opzij. `spin` draait het rond, `air` tilt het van de grond (in modelmaat). */
  lean: 2, spin: 1, air: 1, squash: 1,
  /** Vleugels: omhoog, naar achteren gevouwen, slag. Staart: omhoog, opzij, krul. Kieuwen: omhoog. */
  wings: 3, tail: 3, gills: 1,
  /** Zie `FaceUniforms`. */
  lids: 4, gaze: 4, lips: 2,
} as const;
export type Channel = keyof typeof LAYOUT;
/** Plek van elk kanaal in een `Frame`. */
export const AT = {} as Record<Channel, number>;
const names: Channel[] = [];
for (const [k, n] of Object.entries(LAYOUT) as [Channel, number][]) { AT[k] = names.length; for (let i = 0; i < n; i++) names.push(k); }
const sided = (s: 'L' | 'R') => ({ shoulder: AT[`shoulder${s}`], arm: AT[`arm${s}`], forearm: AT[`forearm${s}`], hand: AT[`hand${s}`], foot: AT[`foot${s}`], sole: AT[`sole${s}`], knee: AT[`knee${s}`], reach: AT[`reach${s}`], fist: AT[`fist${s}`] });
/** Plek van de kanalen van één kant. */
export const LIMBS = { L: sided('L'), R: sided('R') };
/** Volledige houding van één personage op één moment. */
export type Frame = Float32Array;
export const newFrame = (): Frame => new Float32Array(names.length);
export const FRAME = names.length;

type Paired = Limb | 'foot' | 'sole' | 'knee' | 'reach' | 'fist';
type Value<C extends Channel> = C extends 'reachL' | 'reachR' ? Reach : (typeof LAYOUT)[C] extends 1 ? number : (typeof LAYOUT)[C] extends 2 ? [number, number] : (typeof LAYOUT)[C] extends 4 ? [number, number, number, number] : Angles;
export type PoseDef = { [C in Channel]?: Value<C> } & { [P in Paired]?: Value<`${P}L`> };

const SIDES = ['L', 'R'] as const, PAIRED: Paired[] = ['shoulder', 'arm', 'forearm', 'hand', 'foot', 'sole', 'knee', 'reach', 'fist'];
/** Getallen die van teken wisselen aan de rechterkant of in spiegelbeeld. */
const FLIP: Partial<Record<Channel, readonly number[]>> = { hips: [1, 2], spine: [1, 2], chest: [1, 2], neck: [1, 2], head: [1, 2], move: [0], lean: [1], spin: [0], tail: [1], gaze: [0] };
const OWN: Record<Exclude<Paired, 'reach'>, readonly number[]> = { shoulder: [1, 2], arm: [1, 2], forearm: [1, 2], hand: [1, 2], foot: [0], sole: [1, 2], knee: [], fist: [] };

export type Spots = Record<Spot, readonly [x: number, y: number, z: number, on: number]>;
/** Zet een houding om in losse getallen per kanaal. */
function spell(def: PoseDef, spots: Spots): [index: number, value: number][] {
  const out: [number, number][] = [];
  const put = (c: Channel, v: number | readonly number[], flip: readonly number[] = []) => (typeof v === 'number' ? [v] : v).forEach((n, i) => out.push([AT[c] + i, flip.includes(i) ? -n : n]));
  const reach = (s: 'L' | 'R', r: Reach) => {
    if (r === null) return put(`reach${s}`, [0]);
    const [name, by, w] = typeof r === 'string' ? [r, [0, 0, 0], 1] : [r[0], r[1], r[2] ?? 1], cross = name.startsWith('~'), [x, y, z, on] = spots[name.replace('~', '') as Spot], side = (s === 'L') !== cross ? 1 : -1;
    put(`reach${s}`, [w, (x + by[0]) * side, y + by[1], z + by[2], on]);
  };
  for (const p of PAIRED) for (const s of SIDES) {
    // Eerst wat voor beide kanten geldt, daarna wat voor deze kant apart is opgegeven.
    for (const v of [def[p], def[`${p}${s}`]]) { if (v === undefined) continue; if (p === 'reach') reach(s, v as Reach); else put(`${p}${s}`, v as number | number[], s === 'R' ? OWN[p] : []); }
  }
  for (const c of Object.keys(LAYOUT) as Channel[]) if (!PAIRED.some((p) => c === `${p}L` || c === `${p}R`)) { const v = def[c]; if (v !== undefined) put(c, v as number | number[]); }
  return out;
}
/** Spiegelbeeld van een houding. */
export function mirror(def: PoseDef): PoseDef {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(def)) {
    const side = k.endsWith('L') ? 'R' : k.endsWith('R') ? 'L' : '', flip = FLIP[k as Channel];
    if (k === 'lids') { const [l, r, ...rest] = v as number[]; out.lids = [r, l, ...rest]; } else out[side ? k.slice(0, -1) + side : k] = !flip ? v : typeof v === 'number' ? -v : (v as number[]).map((n, i) => (flip.includes(i) ? -n : n));
  }
  return out as PoseDef;
}

/** Verloop naar een houding toe. `flow` stroomt door, `pop` schiet door en veert uit, `in` versnelt, `out` remt af. */
export type Ease = 'flow' | 'soft' | 'in' | 'out' | 'snap' | 'pop' | 'lin';
const CURVE: Record<Exclude<Ease, 'flow'>, (u: number) => number> = {
  soft: (u) => u * u * (3 - 2 * u), in: (u) => u * u, out: (u) => 1 - (1 - u) ** 3, lin: (u) => u,
  snap: (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2,
  pop: (u) => 1 - Math.exp(-6.5 * u) * Math.cos(9 * u) * (1 - u) ** 0.5,
};
/** Terug naar de eigen ruststand. */
export const REST = 'rest';
/** Eén sleutelhouding. Noemt een houding een lichaamsdeel niet, dan loopt dat gewoon door naar de volgende die dat wel doet. */
export type Key = [time: number, pose: PoseDef | typeof REST, ease?: Ease];
export interface ClipDef {
  keys: Key[];
  /** Vanaf hier herhalen; zonder `loop` speelt de beweging één keer. */
  loop?: number;
  /** Momenten waarop een voet neerkomt, met de kracht. */
  hits?: [time: number, strength: number][];
  /** Hoe sterk hoofd, armen en handen naslepen (1 = gewoon). */
  drag?: number;
  /** De voeten volgen de houding precies. Anders blijven ze staan en verstappen ze als dat nodig is. */
  free?: boolean;
}

/** Vertraging per lichaamsdeel in seconden: de heup begint, de handen komen als laatste. */
const LAG: Partial<Record<Channel, number>> = {
  spine: 0.015, chest: 0.03, neck: 0.045, head: 0.06, armL: 0.02, armR: 0.02, forearmL: 0.05, forearmR: 0.05, handL: 0.085, handR: 0.085,
  wings: 0.03, tail: 0.07, gills: 0.07, lids: 0, gaze: 0, lips: 0,
};
interface Track { c: number; lag: number; time: number[]; /** Per stuk: begin- en eindwaarde, mate, helling en verloop. */ v0: number[]; v1: number[]; w0: number[]; w1: number[]; m0: number[]; m1: number[]; ease: Ease[] }

/** Een uitgeschreven beweging voor één personage. */
export class Clip {
  readonly length: number; readonly loop: number | null; readonly hits: [number, number][]; readonly free: boolean;
  private tracks: Track[] = [];

  /** `other` speelt de beweging in spiegelbeeld, zodat twee personages niet hetzelfde doen. */
  constructor(def: ClipDef, spots: Spots, other = false) {
    const keys = def.keys.map(([time, pose, ease]) => ({ time, ease: ease ?? 'flow', values: pose === REST ? null : new Map(spell(other ? mirror(pose) : pose, spots)) })).sort((a, b) => a.time - b.time);
    this.length = keys[keys.length - 1].time; this.loop = def.loop ?? null; this.hits = def.hits ?? []; this.free = !!def.free;
    for (let c = 0; c < FRAME; c++) {
      const on: { time: number; ease: Ease; v: number | null }[] = keys.filter((k) => k.values === null || k.values.has(c)).map(({ time, ease, values }) => ({ time, ease, v: values ? values.get(c)! : null }));
      if (!on.some((k) => k.v !== null)) continue;
      // Een arm die rondmaait, telt door; de sleutel erna hoort bij de dichtstbijzijnde hele draai.
      const turns = c === AT.armL || c === AT.armR, near = (v: number, by: number) => v + Math.PI * 2 * Math.round((by - v) / (Math.PI * 2));
      if (turns) on.forEach((k, i) => { const before = on[i - 1]?.v; if (k.v !== null && before != null && Math.abs(k.v - before) > 3.2) k.v = near(k.v, before); });
      if (this.loop !== null) {
        // Wie in de herhaling een sleutel mist aan het begin of eind, krijgt die: anders verspringt dat lichaamsdeel bij elke ronde.
        const from = this.loop, at = (t: number) => on.findIndex((k) => Math.abs(k.time - t) < 1e-4);
        if (at(from) < 0) { const next = on.findIndex((k) => k.time > from); on.splice(next < 0 ? on.length : next, 0, { time: from, ease: 'soft', v: on[next < 0 ? on.length - 1 : next].v }); }
        if (at(this.length) < 0) { const v = on[at(from)].v, last = on[on.length - 1].v; on.push({ time: this.length, ease: 'soft', v: v === null || last === null ? v : near(v, last) }); }
      }
      const val = on.map((k) => k.v), t: Track = { c, lag: (LAG[names[c]] ?? 0) * (def.drag ?? 1), time: on.map((k) => k.time), v0: [], v1: [], w0: [], w1: [], m0: [], m1: [], ease: [] };
      // Helling in een sleutel: alleen als de beweging daar in dezelfde richting doorgaat, zodat uiterste standen even blijven hangen.
      const slope = on.map((_, i) => {
        const cyclic = this.loop !== null && Math.abs(on[0].time - this.loop) < 1e-6, n = on.length, h = i > 0 ? i - 1 : cyclic ? n - 2 : -1, j = i < n - 1 ? i + 1 : cyclic ? 1 : -1;
        if (h < 0 || j < 0 || val[h] === null || val[i] === null || val[j] === null) return 0;
        const dt0 = i > 0 ? on[i].time - on[h].time : on[n - 1].time - on[n - 2].time, dt1 = i < n - 1 ? on[j].time - on[i].time : on[1].time - on[0].time, a = (val[i]! - val[h]!) / Math.max(1e-4, dt0), b = (val[j]! - val[i]!) / Math.max(1e-4, dt1);
        return a * b <= 0 ? 0 : 2 * a * b / (a + b);
      });
      for (let i = 0; i + 1 < on.length; i++) {
        const a = val[i], b = val[i + 1], span = on[i + 1].time - on[i].time;
        t.v0.push(a ?? b ?? 0); t.v1.push(b ?? a ?? 0); t.w0.push(a === null ? 0 : 1); t.w1.push(b === null ? 0 : 1); t.ease.push(on[i + 1].ease); t.m0.push(slope[i] * span); t.m1.push(slope[i + 1] * span);
      }
      if (on.length === 1) { t.time.push(t.time[0] + 1e-3); t.v0.push(val[0]!); t.v1.push(val[0]!); t.w0.push(1); t.w1.push(1); t.ease.push('lin'); t.m0.push(0); t.m1.push(0); }
      this.tracks.push(t);
    }
  }

  /** Tijd binnen de beweging, `at` seconden na het begin. */
  wrap(at: number) { return this.loop === null || at < this.length ? at : this.loop + (at - this.loop) % (this.length - this.loop); }

  /** Legt de beweging op tijdstip `at` over de houding in `f`. `gusto` overdrijft of dempt alles ten opzichte van die houding. */
  sample(at: number, f: Frame, gusto = 1) {
    for (const k of this.tracks) {
      const t = this.wrap(Math.max(0, at - k.lag)), n = k.v0.length; let i = 0;
      while (i < n - 1 && t >= k.time[i + 1]) i++;
      const u = Math.min(1, Math.max(0, (t - k.time[i]) / (k.time[i + 1] - k.time[i]))), v0 = k.v0[i], v1 = k.v1[i], ease = k.ease[i];
      let v: number, w: number;
      if (ease === 'flow') {
        const u2 = u * u, u3 = u2 * u; w = k.w0[i] + (k.w1[i] - k.w0[i]) * (3 * u2 - 2 * u3);
        v = (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * k.m0[i] + (3 * u2 - 2 * u3) * v1 + (u3 - u2) * k.m1[i];
      } else { const e = CURVE[ease](u); v = v0 + (v1 - v0) * e; w = k.w0[i] + (k.w1[i] - k.w0[i]) * e; }
      f[k.c] += (v - f[k.c]) * w * gusto;
    }
  }
}

/** Hoeken die een hele slag rond kunnen: daarvan telt alleen het verschil binnen één draai. */
export const ROUND: boolean[] = names.map((n) => n === 'armL' || n === 'armR' || n === 'spin');
/** Hoe strak en gedempt een kanaal naveert bij een overgang. Voeten en ogen gaan recht op hun doel af, het hoofd is zwaar. */
const WEIGHT: [part: RegExp, w: number, z: number][] = [
  [/^(foot|sole|knee|air|reach)/, 19, 1], [/^(lids|gaze|lips)/, 26, 1], [/^(hips|move|lean|spin)/, 17, 0.72], [/^(head|neck)/, 13, 0.62], [/^(hand|fist)/, 14, 0.5], [/^(tail|wings|gills)/, 11, 0.45], [/./, 15, 0.62],
];
const weight = names.map((n) => WEIGHT.find(([part]) => part.test(n))!);
export const STIFF = weight.map(([, w]) => w * w), DRAG = weight.map(([, w, z]) => 2 * z * w);
