import type { Synth, Tune } from '../synth';

/** Rustige ochtend in G: gebroken akkoorden op marimba, een zachte bas en een klein wijsje op klokjes. */
const arp = (a: string, b: string, c: string, d: string) => `${a} . ${c} . ${b} . ${d} ${c} . ${b} . ${c} ${a} . ${b} .`;
const bass = (a: string, b: string) => `${a} - - . . . ${a} . ${b} - - . . . ${a} .`;
export const TUNE: Tune = {
  bpm: 98, swing: 0.12,
  tracks: [
    { voice: 'kick', notes: 'x . . . . . . . x . . . . . x .', vol: 0.34 },
    { voice: 'shaker', notes: 'x . x x . . x . x . x x . . x x', vol: 0.4 },
    { voice: 'brush', notes: '. . . . x . . . . . . . x . . .', vol: 0.6 },
    { voice: 'sub', notes: [bass('G2', 'D2'), bass('E2', 'B2'), bass('C2', 'G2'), bass('D2', 'A2')].join(' | '), vol: 0.42 },
    { voice: 'marimba', notes: [arp('G4', 'B4', 'D5', 'G5'), arp('E4', 'G4', 'B4', 'E5'), arp('E4', 'G4', 'C5', 'E5'), arp('F#4', 'A4', 'D5', 'F#5')].join(' | '), vol: 0.3 },
    { voice: 'pad', notes: ['G3+B3+D4', 'G3+B3+E4', 'G3+C4+E4', 'F#3+A3+D4'].map((c) => `${c}${' -'.repeat(15)}`).join(' | '), vol: 0.2 },
    {
      voice: 'bell', vol: 0.16, notes: [
        ...Array<string>(4).fill('. '.repeat(16).trim()),
        'D5 - - . B4 - D5 - G5 - - - . . . .', 'E5 - - . D5 - B4 - G4 - - - . . . .', 'C5 - - . E5 - G5 - E5 - - - D5 - - -', 'A4 - - - . . D5 - F#5 - - - . . . .',
      ].join(' | '),
    },
  ],
};

const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** Toonhoogte per kleur, zodat je de kleuren na een paar rondes ook hoort. Allemaal uit de toonsoort van de muziek. */
const NOTE = [74, 79, 83, 71, 86];

/** Geluiden van Kleurenklap. */
export const sounds = (y: Synth) => ({
  call(color: number) { for (const [i, d] of [0, 12].entries()) { y.tone({ f: hz(NOTE[color] + d), len: 0.7, vol: 0.34 - i * 0.12, at: i * 0.11 }); y.tone({ f: hz(NOTE[color] + d) * 2.76, len: 0.25, vol: 0.08, at: i * 0.11 }); } },
  /** Laatste tellen: houten tikjes, steeds iets hoger. */
  hurry(k: number) { y.tone({ f: hz(67 + k * 2), len: 0.09, vol: 0.32, type: 'triangle' }); y.noise({ len: 0.03, vol: 0.2, freq: 2400, q: 2 }); },
  on() { y.tone({ f: hz(83), len: 0.12, vol: 0.2, type: 'triangle' }); y.tone({ f: hz(90), len: 0.24, vol: 0.18, type: 'triangle', at: 0.07 }); },
  /** Een rij luiken die openklapt. */
  drop() { for (let i = 0; i < 5; i++) { y.tone({ f: 210 - i * 22, to: 80, len: 0.12, vol: 0.4, type: 'triangle', at: i * 0.045 }); y.noise({ len: 0.05, vol: 0.3, freq: 900 + i * 160, q: 1.5, at: i * 0.045 }); } },
  safe() { [0, 4, 7, 12].forEach((d, i) => y.tone({ f: hz(79 + d), len: 0.3, vol: 0.2, type: 'triangle', at: 0.16 + i * 0.06 })); },
  fall() { y.noise({ len: 1.5, vol: 0.5, freq: 260, to: 2600, q: 0.9 }); y.tone({ f: 620, to: 120, len: 0.9, vol: 0.2, type: 'triangle', at: 0.05 }); },
  land() { y.fx('thud'); y.noise({ len: 0.2, vol: 0.18, freq: 1400, to: 500, q: 0.6 }); },
  push() { y.noise({ len: 0.18, vol: 0.4, freq: 700, to: 2400, q: 1.1 }); },
  shove() { y.tone({ f: 240, to: 90, len: 0.16, vol: 0.6, type: 'triangle' }); y.noise({ len: 0.07, vol: 0.35, freq: 700, q: 0.8 }); },
  lay() { [0, 5, 7].forEach((d, i) => y.tone({ f: hz(62 + d), len: 0.18, vol: 0.14, at: i * 0.07 })); },
});
