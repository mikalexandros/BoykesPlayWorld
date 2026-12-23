/** Het rad: negen even grote vakken, dus op elk vak evenveel kans. De volgorde is die van het rad, met de klok mee. */
export type WheelSlot = { kind: 'steps'; steps: number } | { kind: 'back' } | { kind: 'double' } | { kind: 'duel' } | { kind: 'party' };

export const WHEEL: readonly WheelSlot[] = [
  { kind: 'steps', steps: 1 }, { kind: 'double' }, { kind: 'steps', steps: 4 },
  { kind: 'duel' }, { kind: 'steps', steps: 2 }, { kind: 'back' },
  { kind: 'steps', steps: 5 }, { kind: 'party' }, { kind: 'steps', steps: 3 },
];

/** Stappen in de drie schatschelpen na een gewonnen minigame; de volgorde wordt geschud. */
export const TREASURE = { duel: [4, 6, 8], party: [6, 8, 10] } as const;
