import type { Synth, Tune } from '../synth';

/** Ontspannen groove op marimba en bas; in de laatste tien seconden komen er lagen bij. */
const base: Tune['tracks'] = [
  { voice: 'marimba', vol: 0.34, notes: 'A4 . C5 . E5 . C5 A4 . G4 . A4 . C5 . . | F4 . A4 . C5 . A4 F4 . E4 . F4 . A4 . . | D4 . F4 . A4 . C5 A4 . F4 . A4 . D5 . . | E4 . G4 . B4 . D5 B4 . G4 . B4 . E5 . .' },
  { voice: 'marimba', vol: 0.2, notes: '. . . . C4+E4 . . C4+E4 . . . . C4+E4 . . . | . . . . A3+C4 . . A3+C4 . . . . A3+C4 . . . | . . . . A3+F4 . . A3+F4 . . . . A3+F4 . . . | . . . . B3+D4 . . B3+D4 . . . . B3+D4 . G4 .' },
  { voice: 'bass', vol: 0.32, notes: 'A2 - . . . . A2 . C3 - . . G2 . . . | F2 - . . . . F2 . A2 - . . C3 . . . | D2 - . . . . D2 . F2 - . . A2 . . . | E2 - . . . . E2 . G2 - . . B2 . G2 .' },
  { voice: 'kick', vol: 0.42, notes: 'x . . . . . x . x . . . . . . .' },
  { voice: 'clap', vol: 0.16, notes: '. . . . x . . . . . . . x . . .' },
  { voice: 'shaker', vol: 0.34, notes: 'x . x x x . x . x . x x x . x x' },
];
export const CALM: Tune = { bpm: 104, swing: 0.16, tracks: base };
export const RUSH: Tune = {
  bpm: 118, swing: 0.1, tracks: [
    ...base.slice(0, 3), { voice: 'kick', vol: 0.5, notes: 'x . . . x . . . x . . . x . x .' }, { voice: 'clap', vol: 0.26, notes: '. . . . x . . . . . . . x . . x' }, { voice: 'hat', vol: 0.36, notes: 'x x X x x x X x x x X x x x X x' },
    { voice: 'pluck', vol: 0.17, notes: 'A5 . E5 . C6 . E5 . A5 . E5 . C6 . B5 . | A5 . F5 . C6 . F5 . A5 . F5 . C6 . A5 . | A5 . D5 . F5 . A5 . D6 . A5 . F5 . D5 . | B5 . E5 . G5 . B5 . E6 . B5 . G5 . E5 .' },
    { voice: 'tom', vol: 0.2, notes: '. . . . . . . . . . . . . . . . | . . . . . . . . . . x . x . x x' },
  ],
};

/** Geluiden van de bouwplaats. `vol` is zachter voor torens van bots, zodat je eigen toren er bovenuit komt. */
export class Site {
  constructor(private s: Synth) {}
  hoist(vol: number) { for (let i = 0; i < 3; i++) this.s.tone({ f: 180 + i * 26, len: 0.045, vol: 0.05 * vol, type: 'square', cut: 1300, at: i * 0.075 }); }
  release(vol: number) { this.s.noise({ len: 0.05, vol: 0.32 * vol, freq: 2600, q: 2 }); this.s.tone({ f: 760, to: 300, len: 0.1, vol: 0.16 * vol, type: 'triangle' }); this.s.noise({ len: 0.34, vol: 0.09 * vol, freq: 1500, to: 420, q: 1, at: 0.04 }); }
  land(vol: number, crooked: boolean) { this.s.tone({ f: crooked ? 104 : 132, to: 44, len: 0.24, vol: 0.75 * vol }); this.s.noise({ len: 0.1, vol: 0.34 * vol, freq: crooked ? 340 : 520 }); this.s.tone({ f: crooked ? 230 : 310, len: 0.07, vol: 0.14 * vol, type: 'square', cut: 900 }); }
  /** Loopt met elke perfecte landing op rij een toon omhoog. */
  perfect(vol: number, streak: number) { const k = [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, streak - 1)]; for (const [i, n] of [0, 4, 7, 12].entries()) this.s.tone({ f: 587 * 2 ** ((n + k) / 12), len: 0.42, vol: 0.17 * vol, type: i % 2 ? 'sine' : 'triangle', at: 0.03 + i * 0.045 }); this.s.noise({ len: 0.4, vol: 0.05 * vol, freq: 7000, type: 'highpass', at: 0.05 }); }
  creak(vol: number) { for (let i = 0; i < 4; i++) this.s.tone({ f: 118 + i * 21 + (i % 2) * 30, to: 96 + i * 26, len: 0.13, vol: 0.13 * vol, type: 'sawtooth', cut: 900, q: 6, at: 0.09 + i * 0.1 }); }
  slip(vol: number) { this.s.tone({ f: 620, to: 140, len: 0.6, vol: 0.2 * vol, type: 'triangle' }); this.s.noise({ len: 0.2, vol: 0.2 * vol, freq: 700 }); }
  topple(vol: number, n: number) { this.creak(vol * 1.2); this.s.noise({ len: 1.1, vol: 0.44 * vol, freq: 260, to: 120, q: 0.6, at: 0.3 }); for (let i = 0; i < Math.min(7, n + 2); i++) this.s.tone({ f: 120 - i * 6, to: 40, len: 0.2, vol: 0.66 * vol, at: 0.55 + i * 0.11 }); }
  crash(vol: number) { this.s.noise({ len: 0.24, vol: 0.28 * vol, freq: 420, q: 0.6 }); this.s.tone({ f: 96, to: 38, len: 0.24, vol: 0.5 * vol }); }
  beep(n: number) { this.s.tone({ f: n === 1 ? 1180 : 880, len: 0.09, vol: 0.23, type: 'square', cut: 3200 }); }
  turn() { this.s.tone({ f: 660, len: 0.1, vol: 0.22, type: 'triangle' }); this.s.tone({ f: 990, len: 0.16, vol: 0.22, type: 'triangle', at: 0.08 }); }
  rush() { this.s.noise({ len: 0.9, vol: 0.2, freq: 500, to: 6500, q: 1.4 }); for (const [i, f] of [523, 659, 784, 1047].entries()) this.s.tone({ f, len: 0.22, vol: 0.2, type: 'square', cut: 4200, at: i * 0.09 }); }
}
