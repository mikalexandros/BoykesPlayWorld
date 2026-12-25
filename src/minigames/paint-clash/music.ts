import type { Synth, Tune } from '../synth';

/** Loom en vrolijk: een lopende bas, marimba en een zachte shaker. */
export const TUNE: Tune = {
  bpm: 100, swing: 0.16, tracks: [
    { voice: 'bass', vol: 0.3, notes: 'D2 . . D2 . . F2 . | G2 . . G2 . A2 . . | D2 . . D2 . . F2 . | C2 . . C2 . E2 . . | D2 . . D2 . . F2 . | G2 . . G2 . A2 . . | A#1 . . A#1 . . D2 . | C2 . . C2 E2 . C2 .' },
    { voice: 'marimba', vol: 0.24, notes: 'A4 . D5 . F5 . . D5 | . G4 . B4 . D5 . . | A4 . D5 . F5 . . A5 | . G5 . E5 . C5 . . | A4 . D5 . F5 . . D5 | . G4 . B4 . D5 . . | A#4 . D5 . F5 . D5 . | E5 . C5 . G4 . . .' },
    { voice: 'pad', vol: 0.1, notes: 'D4+F4+A4 - - - - - - - | G3+B3+D4 - - - - - - - | D4+F4+A4 - - - - - - - | C4+E4+G4 - - - - - - - | D4+F4+A4 - - - - - - - | G3+B3+D4 - - - - - - - | A#3+D4+F4 - - - - - - - | C4+E4+G4 - - - - - - -' },
    { voice: 'kick', vol: 0.36, notes: 'x . . . . . x . | . . x . . . . .' }, { voice: 'clap', vol: 0.13, notes: '. . . . x . . . | . . . . x . . .' }, { voice: 'shaker', vol: 0.24, notes: 'x . X . x . X x' },
  ],
};

/** Geluiden. `v` is hoe dichtbij het is, 0..1. */
export const sounds = (s: Synth) => ({
  /** Pufje perslucht met een plopje. */
  shot(v: number, own: boolean) { const f = 1 + Math.random() * 0.06; s.noise({ len: 0.07, vol: 0.4 * v, freq: 2600 * f, to: 700, q: 0.7 }); s.tone({ f: (own ? 330 : 270) * f, to: 120, len: 0.08, vol: 0.34 * v, type: 'triangle' }); },
  lob(v: number) { s.noise({ len: 0.3, vol: 0.3 * v, freq: 400, to: 1500, q: 1.4 }); s.tone({ f: 170, to: 340, len: 0.2, vol: 0.22 * v, type: 'triangle' }); },
  splat(v: number) { s.noise({ len: 0.09, vol: 0.32 * v, freq: 900, to: 260, q: 1.1 }); },
  burst(v: number) { s.tone({ f: 150, to: 42, len: 0.36, vol: 0.85 * v }); s.noise({ len: 0.4, vol: 0.6 * v, freq: 1300, to: 180, q: 0.6 }); for (const at of [0.08, 0.14, 0.22]) s.noise({ len: 0.06, vol: 0.2 * v, freq: 700, q: 2, at }); },
  /** Jij raakte iemand: een heldere tik, bij elke volgende treffer iets hoger. */
  mark(n: number) { const f = 880 * 2 ** (n * 3 / 12); s.tone({ f, len: 0.09, vol: 0.3, type: 'triangle' }); s.tone({ f: f * 2, len: 0.06, vol: 0.12, at: 0.02 }); },
  /** Jij schakelde iemand uit. */
  score() { [0, 4, 7, 12].forEach((n, i) => s.tone({ f: 660 * 2 ** (n / 12), len: 0.2, vol: 0.26, type: 'triangle', at: i * 0.055 })); },
  hurt() { s.noise({ len: 0.14, vol: 0.6, freq: 620, to: 200, q: 0.9 }); s.tone({ f: 210, to: 110, len: 0.14, vol: 0.4, type: 'triangle' }); },
  down() { s.noise({ len: 0.3, vol: 0.6, freq: 800, to: 150, q: 0.7 }); [392, 330, 262].forEach((f, i) => s.tone({ f, len: 0.2, vol: 0.26, type: 'triangle', at: i * 0.1 })); },
  back() { [392, 523].forEach((f, i) => s.tone({ f, len: 0.16, vol: 0.24, type: 'triangle', at: i * 0.08 })); },
  ready() { s.tone({ f: 1046, len: 0.1, vol: 0.13, type: 'triangle' }); },
});
