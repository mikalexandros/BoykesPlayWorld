import type { Synth, Tune } from '../synth';

/** Loom havendeuntje op marimba, met een bas die net genoeg duwt om te blijven bewegen. */
export const TUNE: Tune = {
  bpm: 104, swing: 0.16, tracks: [
    { voice: 'marimba', vol: 0.3, notes: 'D4 . F4 . A4 . . F4 . . G4 . A4 . . . | C4 . E4 . G4 . . E4 . . F4 . G4 . . . | A#3 . D4 . F4 . . D4 . . E4 . F4 . . . | A3 . C#4 . E4 . . G4 . . E4 . C#4 . . .' },
    { voice: 'bass', vol: 0.3, notes: 'D2 - - . . . D2 . A2 - . . D2 . . . | C2 - - . . . C2 . G2 - . . C2 . . . | A#1 - - . . . A#1 . F2 - . . A#1 . . . | A1 - - . . . A1 . E2 - . . A1 . C#2 .' },
    { voice: 'pluck', vol: 0.1, notes: '. . . . D4+F4+A4 . . . . . . . D4+F4+A4 . . . | . . . . C4+E4+G4 . . . . . . . C4+E4+G4 . . . | . . . . D4+F4+A#4 . . . . . . . D4+F4+A#4 . . . | . . . . C#4+E4+A4 . . . . . . . C#4+E4+G4 . . .' },
    { voice: 'kick', vol: 0.3, notes: 'x . . . . . x . x . . . . . . .' },
    { voice: 'shaker', vol: 0.34, notes: 'x . x x X . x .' },
    { voice: 'tom', vol: 0.2, notes: '. . . . x . . . . . . . x . . x' },
  ],
};

/** Alle geluiden. `k` = hoe dichtbij: 1 als het over een mens op dit apparaat gaat, minder als bots onder elkaar vechten. */
export const sounds = (s: Synth) => ({
  swing: (power: number, k: number) => s.noise({ len: 0.13 + power * 0.1, vol: 0.2 * k, freq: 700 - power * 250, to: 2400 - power * 900, q: 1.4 }),
  /** Handschoen op lijf: een doffe klap met een droog randje. Harder als er geladen is. */
  hit: (power: number, k: number) => {
    s.tone({ f: 190 - power * 60, to: 48, len: 0.17 + power * 0.16, vol: (0.75 + power * 0.25) * k }); s.noise({ len: 0.05, vol: 0.75 * k, freq: 1500 - power * 500, q: 0.6 }); s.noise({ len: 0.1 + power * 0.08, vol: 0.4 * k, freq: 320, q: 0.8 });
    if (power > 0.5) s.tone({ f: 74, to: 36, len: 0.42, vol: 0.7 * k });
  },
  hurt: (power: number) => { s.tone({ f: 120, to: 42, len: 0.24 + power * 0.14, vol: 0.9 }); s.noise({ len: 0.09, vol: 0.6, freq: 520, q: 0.7 }); },
  full: () => { s.tone({ f: 587, len: 0.1, vol: 0.16, type: 'triangle' }); s.tone({ f: 880, len: 0.16, vol: 0.16, type: 'triangle', at: 0.06 }); },
  dash: (k: number) => s.noise({ len: 0.22, vol: 0.26 * k, freq: 1800, to: 500, q: 0.9 }),
  dodge: (k: number) => s.noise({ len: 0.16, vol: 0.2 * k, freq: 2600, to: 1200, q: 1.6 }),
  fall: (k: number) => s.tone({ f: 620, to: 190, len: 0.55, vol: 0.16 * k, type: 'triangle' }),
  splash: (k: number) => { s.noise({ len: 0.55, vol: 0.6 * k, freq: 900, to: 350, q: 0.5 }); s.noise({ len: 0.8, vol: 0.2 * k, freq: 3800, to: 1500, q: 0.6, at: 0.07 }); s.tone({ f: 240, to: 70, len: 0.25, vol: 0.4 * k }); },
  ko: () => { [0, 4, 9].forEach((n, i) => s.tone({ f: 587 * 2 ** (n / 12), len: 0.3, vol: 0.24, type: 'triangle', at: 0.05 + i * 0.075 })); },
  crack: () => { for (let i = 0; i < 5; i++) { s.noise({ len: 0.05, vol: 0.4, freq: 900 + i * 170, q: 2.5, at: i * 0.09 + (i % 2) * 0.03 }); s.tone({ f: 170 - i * 9, to: 90, len: 0.07, vol: 0.28, type: 'square', cut: 700, at: i * 0.09 }); } },
  creak: () => { s.noise({ len: 0.05, vol: 0.22, freq: 1100, q: 3 }); s.tone({ f: 150, to: 95, len: 0.08, vol: 0.2, type: 'square', cut: 600 }); },
  crumble: () => { s.noise({ len: 0.9, vol: 0.6, freq: 260, to: 120, q: 0.5 }); for (let i = 0; i < 7; i++) s.tone({ f: 200 - i * 11, to: 70, len: 0.12, vol: 0.32, at: i * 0.075 }); s.noise({ len: 0.9, vol: 0.3, freq: 1200, to: 400, q: 0.5, at: 0.5 }); },
  back: (k: number) => { s.tone({ f: 330, to: 660, len: 0.16, vol: 0.24 * k, type: 'triangle' }); },
});
