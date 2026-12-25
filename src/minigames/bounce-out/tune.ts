import type { Tune } from '../synth';

/** Een luchtig wijsje voor aan tafel: marimba boven een lopende bas, met veel lucht ertussen zodat je de bal hoort. Acht maten in C. */
export const TUNE: Tune = {
  bpm: 104, swing: 0.14,
  tracks: [
    { voice: 'marimba', vol: 0.34, notes: `
      E5 . . G5 . . C5 . . . D5 . E5 . . . | . . G4 . A4 . C5 . . . . . . . . . | F5 . . A5 . . C5 . . . E5 . F5 . . . | . . D5 . B4 . G4 . . . . . . . . . |
      E5 . . G5 . . C6 . . . B5 . G5 . . . | . . A5 . G5 . E5 . . . . . . . . . | F5 . . E5 . . D5 . . . A4 . B4 . . . | C5 . . . G4 . . . C5 . . . . . . .` },
    { voice: 'bass', vol: 0.34, octave: -1, notes: `
      C3 - . . . . C3 . G3 - . . E3 . . . | A2 - . . . . A2 . E3 - . . G3 . . . | F2 - . . . . F2 . C3 - . . A2 . . . | G2 - . . . . G2 . D3 - . . B2 . . . |
      C3 - . . . . C3 . G3 - . . E3 . . . | A2 - . . . . A2 . E3 - . . C3 . . . | D3 - . . . . D3 . G2 - . . G2 . . . | C3 - . . G2 . . . C3 - . . . . . .` },
    { voice: 'pluck', vol: 0.12, notes: '. . . . E4+G4 . . . . . . . E4+G4 . . . | . . . . E4+A4 . . . . . . . E4+A4 . . . | . . . . F4+A4 . . . . . . . F4+A4 . . . | . . . . D4+G4 . . . . . . . D4+G4 . . .' },
    { voice: 'shaker', vol: 0.3, notes: 'x . x . X . x . x . x . X . x x' },
    { voice: 'kick', vol: 0.26, notes: 'x . . . . . . . x . x . . . . .' },
  ],
};
