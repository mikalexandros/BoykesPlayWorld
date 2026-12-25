import { LEVELS, type Difficulty } from './difficulty';

/** De getallen op het rad, met de klok mee. Elk vak is even groot en dus even waarschijnlijk; hoge en lage getallen staan om en om. */
function numbers(min: number, max: number): number[] {
  const low: number[] = [], high: number[] = [], half = Math.ceil((max - min + 1) / 2);
  for (let n = min; n <= max; n++) (n - min < half ? low : high).push(n);
  return low.flatMap((n, i) => (high[i] === undefined ? [n] : [n, high[i]]));
}
export const WHEELS: Record<Difficulty, readonly number[]> = {
  easy: numbers(LEVELS.easy.min, LEVELS.easy.max), normal: numbers(LEVELS.normal.min, LEVELS.normal.max), hard: numbers(LEVELS.hard.min, LEVELS.hard.max),
};

/** Stappen in de drie schatschelpen na een gewonnen duel; de volgorde wordt geschud. */
export const TREASURE = [4, 6, 8] as const;
