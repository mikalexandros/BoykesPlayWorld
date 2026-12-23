import type { Synth, Tune } from '../synth';

/** Synthwave in a-klein: rollende bas in zestienden, droge drums met een lange snare, en een lead die pas in de tweede helft komt. */
const bar = (root: string, high: string) => `${root} ${root} ${high} ${root} ${root} ${high} ${root} ${root} ${high} ${root} ${root} ${high} ${root} ${high} ${root} ${high}`;
const arp = (a: string, b: string, c: string, d: string) => `${a} ${b} ${c} ${d} ${c} ${b} ${a} ${b} ${c} ${d} ${c} ${b} ${a} ${c} ${d} ${c}`;
export const TUNE: Tune = {
  bpm: 114,
  tracks: [
    { voice: 'kick', notes: 'X . . . x . . . X . . . x . . .', vol: 0.62 },
    { voice: 'snare', notes: '. . . . X . . . . . . . X . . .', vol: 0.5 },
    { voice: 'brush', notes: '. . . . x x x . . . . . x x x .', vol: 0.7 },
    { voice: 'hat', notes: 'x . x x . . x . x . x x . . x x', vol: 0.32 },
    { voice: 'open', notes: '. . x . . . x . . . x . . . x .', vol: 0.26 },
    { voice: 'tom', notes: `${'. '.repeat(16 * 7)}. . . . . . . . . . x x . x x X`, vol: 0.5 },
    { voice: 'bass', notes: [bar('A1', 'A2'), bar('F1', 'F2'), bar('C2', 'C3'), bar('G1', 'G2')].join(' | '), vol: 0.36 },
    { voice: 'pad', notes: ['A3+C4+E4', 'F3+A3+C4', 'G3+C4+E4', 'G3+B3+D4'].map((c) => `${c}${' -'.repeat(15)}`).join(' | '), vol: 0.34 },
    { voice: 'pluck', notes: [arp('A4', 'C5', 'E5', 'A5'), arp('A4', 'C5', 'F5', 'A5'), arp('G4', 'C5', 'E5', 'G5'), arp('G4', 'B4', 'D5', 'G5')].join(' | '), vol: 0.14 },
    {
      voice: 'lead', vol: 0.3, notes: [
        ...Array<string>(4).fill('. . . . . . . . . . . . . . . .'),
        'E5 - - - - - D5 - C5 - - - D5 - E5 -', 'C5 - - - - - A4 - F4 - - - A4 - C5 -', 'G5 - - - - - E5 - C5 - - - E5 - G5 -', 'D5 - - - - - B4 - G4 - B4 - D5 - - -',
        'A5 - - - - - G5 - E5 - - - G5 - A5 -', 'C6 - - - A5 - - - F5 - - - A5 - - -', 'G5 - - - - - E5 - G5 - - - C6 - - -', 'B5 - - - - - A5 - G5 - D5 - B4 - - -',
      ].join(' | '),
    },
  ],
};

const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** Toonhoogte per kleur, zodat je de kleuren na een paar rondes ook hoort. */
const NOTE = [76, 74, 79, 72, 81, 69, 71, 84];

/** Geluiden van Color Crash. */
export const sounds = (y: Synth) => ({
  call(color: number) {
    const n = NOTE[color];
    for (const [i, d] of [0, 7, 12].entries()) y.tone({ f: hz(n + d - 12), len: 0.5, vol: 0.2, type: 'sawtooth', cut: 5200, cutTo: 900, q: 4, at: i * 0.012 });
    y.tone({ f: hz(n + 12), len: 0.3, vol: 0.14, type: 'square', cut: 4000 }); y.noise({ len: 0.18, vol: 0.2, freq: 6000, type: 'highpass' });
  },
  /** Elektrisch geknetter als waarschuwing. */
  warn() { for (let i = 0; i < 5; i++) { y.noise({ len: 0.05, vol: 0.24, freq: 2600 + i * 500, q: 5, at: i * 0.09 }); y.tone({ f: i % 2 ? 1180 : 890, len: 0.05, vol: 0.1, type: 'square', cut: 3600, at: i * 0.09 }); } },
  flip() { y.tone({ f: 420, to: 1500, len: 0.11, vol: 0.2, type: 'square', cut: 4200 }); y.noise({ len: 0.07, vol: 0.25, freq: 5200, q: 2 }); },
  on() { y.tone({ f: hz(88), len: 0.09, vol: 0.13, type: 'triangle' }); y.tone({ f: hz(93), len: 0.14, vol: 0.13, type: 'triangle', at: 0.05 }); },
  hurry(k: number) { y.tone({ f: 620 + k * 90, len: 0.08, vol: 0.26, type: 'square', cut: 2600 }); },
  /** Glas dat breekt en wegvalt. */
  crash() {
    y.tone({ f: 170, to: 34, len: 0.7, vol: 0.85 }); y.noise({ len: 0.5, vol: 0.5, freq: 900, to: 200, q: 0.6 });
    for (let i = 0; i < 9; i++) { const at = 0.02 + i * 0.035 + (i % 3) * 0.02; y.tone({ f: 2100 + (i * 733) % 2600, len: 0.16, vol: 0.09, type: 'triangle', at }); y.noise({ len: 0.06, vol: 0.2, freq: 5200 + (i * 977) % 3000, q: 6, at }); }
  },
  right(streak: number) { const n = 72 + Math.min(7, streak) * 2; [0, 4, 7, 12].forEach((d, i) => y.tone({ f: hz(n + d), len: 0.26, vol: 0.17, type: 'sawtooth', cut: 4600, cutTo: 1200, at: 0.05 + i * 0.045 })); },
  fall() { y.tone({ f: 940, to: 130, len: 0.75, vol: 0.2, type: 'triangle', at: 0.34 }); y.tone({ f: 955, to: 118, len: 0.75, vol: 0.12, type: 'square', cut: 1600, at: 0.34 }); },
  back() { y.tone({ f: 260, to: 1040, len: 0.26, vol: 0.18, type: 'sawtooth', cut: 3000 }); y.fx('thud'); },
  rise() { y.noise({ len: 0.5, vol: 0.3, freq: 300, to: 5200, q: 1.4 }); y.tone({ f: 110, to: 440, len: 0.45, vol: 0.18, type: 'sawtooth', cut: 1800 }); },
  bump() { y.tone({ f: 190, to: 90, len: 0.12, vol: 0.4, type: 'triangle' }); },
  claim() { y.tone({ f: hz(84), len: 0.16, vol: 0.16, type: 'square', cut: 3000 }); y.tone({ f: hz(91), len: 0.24, vol: 0.13, type: 'triangle', at: 0.04 }); },
});
