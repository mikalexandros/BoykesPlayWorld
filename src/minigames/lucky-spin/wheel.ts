/** De indeling van het rad: welke vakken erop zitten, hoe breed ze zijn en wat ze betalen. Gedeeld door de regels en het beeld. */
export const BETS = ['coin', 'clover', 'star', 'crown', 'gem'] as const;
export type Bet = (typeof BETS)[number];
/** Op de laatste drie kun je niet inzetten: verdubbelaar, verrassing en leeg vak. */
export const KINDS = [...BETS, 'double', 'gift', 'blank'] as const;
export type Kind = (typeof KINDS)[number];
/** Vak op het rad. `at` = begin en `size` = breedte in omwentelingen, met de klok mee vanaf de bovenkant van een stilstaand rad. */
export interface Segment { kind: Kind; at: number; size: number }

interface Spec { count: number; /** Breedte in graden. */ size: number }
interface WheelSpec { parts: Record<Kind, Spec>; pay: Record<Bet, number> }

/**
 * Vijf munten, vier klavers, drie sterren, twee kronen en één diamant. Zeldzaam is ook smal, want wie goed remt mikt op één vak:
 * dan bepaalt de breedte de kans. De uitbetaling hoort bij een speler die er gemiddeld een twintigste seconde naast zit.
 */
export const EMERALD: WheelSpec = {
  parts: { coin: { count: 5, size: 26 }, clover: { count: 4, size: 20 }, star: { count: 3, size: 16 }, crown: { count: 2, size: 12 }, gem: { count: 1, size: 9 }, double: { count: 2, size: 10 }, gift: { count: 2, size: 11 }, blank: { count: 3, size: 9 } },
  pay: { coin: 130, clover: 160, star: 190, crown: 250, gem: 360 },
};
/** Het gouden rad van de uitdager bij 1 tegen 3: hogere prijzen, smallere vakken en twee keer zoveel lege vakken. */
export const GOLDEN: WheelSpec = {
  parts: { coin: { count: 5, size: 21 }, clover: { count: 4, size: 16 }, star: { count: 3, size: 13 }, crown: { count: 2, size: 10 }, gem: { count: 1, size: 8 }, double: { count: 2, size: 10 }, gift: { count: 2, size: 10 }, blank: { count: 6, size: 14 } },
  pay: { coin: 190, clover: 240, star: 290, crown: 380, gem: 520 },
};

/** Verdeelt elke soort gelijkmatig over het rad, met een eigen verschuiving per wedstrijd. De diamant ligt altijd tussen twee lege vakken. */
export function buildWheel({ parts }: WheelSpec, random: () => number): Segment[] {
  const list: { kind: Kind; order: number }[] = [], gem = random(), extra = random() * 0.5, spare = parts.blank.count - 2;
  const spread = (kind: Kind, n: number, from: number) => { for (let i = 0; i < n; i++) list.push({ kind, order: (from + i / n) % 1 }); };
  spread('coin', parts.coin.count, random()); spread('clover', parts.clover.count, random()); spread('star', parts.star.count, random()); spread('crown', parts.crown.count, gem + 0.25);
  spread('double', parts.double.count, extra); spread('gift', parts.gift.count, extra + 0.25);
  for (let i = 1; i <= spare; i++) list.push({ kind: 'blank', order: (gem + i / (spare + 1)) % 1 });
  list.push({ kind: 'gem', order: gem % 1 });
  list.sort((a, b) => a.order - b.order);
  const kinds = list.flatMap(({ kind }) => (kind === 'gem' ? ['blank', 'gem', 'blank'] as Kind[] : [kind]));
  // Twee dezelfde naast elkaar lezen als één breed vak: schuif de tweede een plek op.
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < kinds.length; i++) {
    const j = (i + 1) % kinds.length, k = (i + 2) % kinds.length;
    if (kinds[i] === kinds[j] && kinds[k] !== 'gem' && kinds[j] !== 'gem') [kinds[j], kinds[k]] = [kinds[k], kinds[j]];
  }
  let at = 0;
  return kinds.map((kind) => { const s = { kind, at, size: parts[kind].size / 360 }; at += s.size; return s; });
}

/** In de finale is er geen volgende ronde meer om te verdubbelen: die vakken worden verrassingen. */
export const forRound = (wheel: Segment[], last: boolean): Segment[] => (last ? wheel.map((s) => (s.kind === 'double' ? { ...s, kind: 'gift' as const } : s)) : wheel);

export const frac = (v: number) => v - Math.floor(v);
/** Plek op het rad die onder de wijzer zit als het rad `angle` omwentelingen heeft gedraaid. */
export const under = (angle: number) => frac(-angle);
export function segmentAt(wheel: Segment[], angle: number): number {
  const u = under(angle), i = wheel.findIndex((s) => u >= s.at && u < s.at + s.size);
  return i < 0 ? wheel.length - 1 : i;
}
/** Kortste afstand van plek `a` naar plek `b` op het rad, -0,5 tot 0,5. */
export const gap = (a: number, b: number) => { const d = frac(b - a); return d > 0.5 ? d - 1 : d; };
export const middle = (s: Segment) => s.at + s.size / 2;
