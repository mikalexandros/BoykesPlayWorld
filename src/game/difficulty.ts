/** Hoe moeilijk een potje is: hoe ver je kunt draaien, en hoe goed de bots zijn. Kent geen 3D of DOM. */
export const DIFFICULTIES = ['easy', 'normal', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export interface Level {
  name: string;
  /** Laagste en hoogste getal op het rad. */
  min: number; max: number;
  /** Tussen welke vaardigheden de bots in een minigame loten (0 = onhandig, 1 = bijna perfect). */
  skill: readonly [lo: number, hi: number];
  /** Kans dat een bot op het bord zomaar iets doet in plaats van het slimste. */
  slip: number;
  /** Welk deel van de gewone vakjes een minigame heeft. Met kleine getallen ben je vaker aan de beurt, dus dan liggen er minder. */
  spots: number;
  /** Hetzelfde voor de vakjes met het gouden rad (nog eens draaien, met dubbele getallen) en het rode rad (terug). */
  gold: number; red: number;
  /** Hoogste getal op het rode rad; het laagste is altijd 1. */
  back: number;
}
export const LEVELS: Record<Difficulty, Level> = {
  easy: { name: 'Easy', min: 3, max: 10, skill: [0.08, 0.26], slip: 0.6, spots: 0.28, gold: 0.2, red: 0.12, back: 6 },
  normal: { name: 'Normal', min: 2, max: 7, skill: [0.38, 0.58], slip: 0.2, spots: 0.2, gold: 0.16, red: 0.12, back: 5 },
  hard: { name: 'Hard', min: 1, max: 5, skill: [0.72, 0.92], slip: 0, spots: 0.15, gold: 0.13, red: 0.12, back: 4 },
};
export const isDifficulty = (v: unknown): v is Difficulty => (DIFFICULTIES as readonly unknown[]).includes(v);

/** Vaardigheid van een bot. Bots verschillen onderling een beetje, maar overal en altijd hetzelfde bij dezelfde seed. */
export function botSkill(level: Difficulty, seed: number, seat: number): number {
  const [lo, hi] = LEVELS[level].skill;
  return lo + ((seed >>> (seat * 5)) % 32) / 31 * (hi - lo);
}
