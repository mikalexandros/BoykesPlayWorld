import type { Tune } from '../synth';

/** Droog en licht: een stappende bas, een marimba die steeds hetzelfde vraagje stelt, en een zacht antwoord. */
export const TUNE: Tune = {
  bpm: 116, swing: 0.12, tracks: [
    { voice: 'kick', vol: 0.34, notes: 'x . . . . . . . x . . . . . . . | x . . . . . . . x . . x . . . .' },
    { voice: 'shaker', vol: 0.3, notes: '. . x . . . X . . . x . . . X .' },
    { voice: 'sub', vol: 0.42, notes: 'D2 - . . . . D2 . F2 - . . . . . . | C2 - . . . . C2 . G2 - . . A2 . . . | Bb1 - . . . . Bb1 . D2 - . . . . . . | C2 - . . . . C2 . A1 - . . C2 . . .' },
    { voice: 'marimba', vol: 0.3, notes: 'D4 . . A4 . . F4 . . . A4 . G4 . . . | E4 . . G4 . . C5 . . . G4 . A4 . . . | D4 . . F4 . . Bb4 . . . A4 . F4 . . . | E4 . . G4 . . A4 . . . E4 . . . . .' },
    { voice: 'pluck', vol: 0.1, octave: 1, notes: '. . . . . . . . . . . . . . . . | . . . . . . . . . . D5 . C5 . A4 . | . . . . . . . . . . . . . . . . | . . . . . . . . . . A4 . C5 . . .' },
  ],
};
