import { DIFFICULTIES, LEVELS, type Difficulty } from './difficulty';

/** Blauw is het gewone rad. Goud heeft getallen tot twee keer zo hoog, alsof je twee keer draait. Van rood ga je achteruit. */
export type WheelKind = 'blauw' | 'goud' | 'rood';
/** De raden die bij een vakje horen: kom je daarop, dan draai je meteen nog een keer. */
export const TILE_WHEELS = ['goud', 'rood'] as const;
export type TileWheel = (typeof TILE_WHEELS)[number];

/** Zet getallen met de klok mee op het rad. Elk vak is even groot en dus even waarschijnlijk; hoge en lage getallen staan om en om. */
function round(numbers: number[]): number[] {
  const half = Math.ceil(numbers.length / 2), low = numbers.slice(0, half), high = numbers.slice(half);
  return low.flatMap((n, i) => (high[i] === undefined ? [n] : [n, high[i]]));
}
const count = (min: number, max: number, step = 1) => Array.from({ length: Math.floor((max - min) / step) + 1 }, (_, i) => min + i * step);

/** Alle getallen zijn positief; bij rood zijn het stappen terug. */
export const WHEELS = Object.fromEntries(DIFFICULTIES.map((d) => {
  const { min, max, back } = LEVELS[d];
  return [d, { blauw: round(count(min, max)), goud: round(count(2, max * 2, 2)), rood: round(count(1, back)) }];
})) as unknown as Record<Difficulty, Record<WheelKind, readonly number[]>>;

/** Stappen in de drie schatschelpen na een gewonnen duel; de volgorde wordt geschud. */
export const TREASURE = [4, 6, 8] as const;
