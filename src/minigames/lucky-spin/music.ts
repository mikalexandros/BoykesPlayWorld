import type { Synth, Tune } from '../synth';

/** Elektroswing in a klein: lopende bas, gitaar op de tweede en vierde tel, koperstoten en een klarinet. Elke stap is een achtste noot. */
export const TUNE: Tune = {
  bpm: 66, swing: 0.3,
  tracks: [
    { voice: 'bass', octave: -1, vol: 0.5, notes: 'A2 - C3 - E3 - F#3 - | A3 - G3 - E3 - C3 - | D3 - F3 - A3 - B3 - | A3 - E3 - C3 - A2 - | F2 - A2 - C3 - D#3 - | E3 - D3 - B2 - G#2 - | A2 - B2 - C3 - E3 - | E3 - G#2 - B2 - E2 -' },
    { voice: 'pluck', vol: 0.2, notes: 'A2 . C3 . E3 . F#3 . | A3 . G3 . E3 . C3 . | D3 . F3 . A3 . B3 . | A3 . E3 . C3 . A2 . | F2 . A2 . C3 . D#3 . | E3 . D3 . B2 . G#2 . | A2 . B2 . C3 . E3 . | E3 . G#2 . B2 . E2 .' },
    { voice: 'organ', vol: 0.3, notes: '. . C4+E4+A4 . . . C4+F#4+A4 . | . . C4+E4+A4 . . . C4+E4+G4 . | . . D4+F4+A4 . . . D4+F4+B4 . | . . C4+E4+A4 . . . C4+E4+A4 . | . . C4+D#4+A4 . . . C4+D#4+F4 . | . . B3+D4+G#4 . . . B3+D4+E4 . | . . C4+E4+A4 . . . C4+E4+A4 . | . . B3+D4+G#4 . . . B3+D4+G#4 .' },
    { voice: 'brass', vol: 0.3, notes: '. . . . . . . . | . . . A4+C5 . A4+C5 - . | . . . . . . . . | . . . A4+C5 . . G4+B4 A4+C5 | - . . . . . . . | . . . G#4+B4 . G#4+B4 - . | . . . . . . . . | . E4+G#4 . G#4+B4 . B4+D5 - .' },
    { voice: 'accordion', vol: 0.3, notes: '. E5 D#5 E5 . C5 - A4 | - . . . . . . . | . F5 E5 F5 . D5 - A4 | - . . . . . . . | . C5 - D#5 . C5 A4 F4 | E4 - . . . . . . | A4 . C5 E5 . A5 - . | . . . . . . . .' },
    { voice: 'bell', vol: 0.1, notes: '. . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . E6 . B5 .' },
    { voice: 'kick', vol: 0.36, notes: 'X . x . X . x .' },
    { voice: 'snare', vol: 0.2, notes: '. . x . . . x . | . . x . . . x x' },
    { voice: 'brush', vol: 0.42, notes: 'x . X x x . X x' },
    { voice: 'hat', vol: 0.26, notes: 'x . x x x . x x' },
  ],
};
/** Tempo per ronde: elke ronde een tikje sneller. */
export const TEMPO = [1, 1.06, 1.12, 1.24];

/** Eigen geluiden van het casino. */
export class Sounds {
  private roll = 0; private lastTick = 0;
  constructor(private synth: Synth) {}

  /** Klepper langs een pen: hoger en feller bij hoge snelheid. Raderen van anderen klinken zachter. */
  tick(now: number, speed: number, own: boolean) {
    if (now - this.lastTick < (own ? 0.025 : 0.055)) return;
    this.lastTick = now; const f = 520 + Math.min(1.3, speed) * 900, v = own ? 0.2 : 0.07;
    this.synth.tone({ f, to: f * 0.6, len: 0.035, vol: v, type: 'square', cut: 4200 }); this.synth.noise({ len: 0.018, vol: v * 0.9, freq: 3400 });
  }
  move(kind: number) { this.synth.tone({ f: 392 * 2 ** ([0, 3, 5, 7, 12][kind] / 12), len: 0.13, vol: 0.24, type: 'triangle' }); this.synth.noise({ len: 0.03, vol: 0.14, freq: 5200 }); }
  edge() { this.synth.tone({ f: 170, to: 120, len: 0.09, vol: 0.18, type: 'triangle' }); }
  /** Fiche op tafel. */
  chip(own: boolean) { const v = own ? 0.4 : 0.16; for (const [i, f] of [2900, 2300, 3300].entries()) this.synth.noise({ len: 0.03, vol: v, freq: f, q: 6, at: i * 0.035 }); if (own) this.synth.tone({ f: 880, len: 0.16, vol: 0.18, type: 'triangle', at: 0.05 }); }
  launch() { this.synth.noise({ len: 1.1, vol: 0.26, freq: 260, to: 2600, q: 1.4 }); this.synth.tone({ f: 82, to: 247, len: 1, vol: 0.26, type: 'sawtooth', cut: 500, cutTo: 2400 }); }
  free() { this.synth.tone({ f: 1047, len: 0.1, vol: 0.2, type: 'square', cut: 3600 }); this.synth.tone({ f: 1568, len: 0.24, vol: 0.2, type: 'square', cut: 3600, at: 0.09 }); }
  brake(own: boolean) { const v = own ? 1 : 0.35; this.synth.tone({ f: 190, to: 70, len: 0.16, vol: 0.6 * v }); this.synth.noise({ len: 0.4, vol: 0.18 * v, freq: 5200, to: 1500, q: 3 }); }

  /** Tromgeroffel zolang er een rad uitloopt; `k` = hoe dichtbij het einde. */
  drums(dt: number, k: number) {
    this.roll -= dt;
    while (this.roll <= 0) { this.roll += 0.052; this.synth.noise({ len: 0.075, vol: (0.05 + 0.13 * k) * (0.8 + Math.random() * 0.4), freq: 1500 + 500 * k, q: 0.6 }); this.synth.tone({ f: 185, to: 150, len: 0.05, vol: 0.05 + 0.07 * k, type: 'triangle' }); }
  }
  private brass(notes: number[], at: number, len: number, vol: number) { for (const n of notes) for (const d of [-6, 6]) this.synth.tone({ f: 440 * 2 ** ((n - 69) / 12), len, vol: vol / notes.length, type: 'sawtooth', cut: 900, cutTo: 3600, detune: d, attack: 0.02, at }); }
  /** Raak: bekken en drie koperstoten, voller bij een zeldzamer vak. */
  win(rank: number, own: boolean) {
    const v = own ? 1 : 0.4, up = [0, 2, 3, 5, 7][rank];
    this.synth.noise({ len: 1, vol: 0.2 * v, freq: 7500, type: 'highpass' });
    this.brass([57 + up, 64 + up, 69 + up], 0, 0.12, 0.6 * v); this.brass([57 + up, 64 + up, 69 + up], 0.15, 0.12, 0.6 * v); this.brass([60 + up, 64 + up, 69 + up, 76 + up], 0.3, 0.6, 0.8 * v);
    for (let i = 0; i < 5 + rank * 2; i++) this.synth.tone({ f: 1760 * 2 ** ([0, 3, 7, 12, 15][i % 5] / 12), len: 0.22, vol: 0.07 * v, type: 'square', cut: 6000, at: 0.35 + i * 0.065 });
  }
  small(own: boolean) { this.synth.tone({ f: 659, len: 0.12, vol: own ? 0.24 : 0.09, type: 'triangle' }); this.synth.tone({ f: 784, len: 0.2, vol: own ? 0.24 : 0.09, type: 'triangle', at: 0.09 }); }
  /** Niets: dempertrompet die zakt. */
  miss(own: boolean) { for (const [i, n] of [62, 61, 60].entries()) this.synth.tone({ f: 440 * 2 ** ((n - 69) / 12), to: 440 * 2 ** ((n - 71) / 12), len: i === 2 ? 0.5 : 0.17, vol: own ? 0.22 : 0.08, type: 'sawtooth', cut: 700, cutTo: 1700, q: 4, at: i * 0.18 }); }
  double(own: boolean) { for (const [i, n] of [0, 7, 12, 19].entries()) this.synth.tone({ f: 523 * 2 ** (n / 12), len: 0.3, vol: own ? 0.22 : 0.09, type: 'triangle', at: i * 0.06 }); }
  gift(own: boolean) { for (let i = 0; i < 8; i++) this.synth.tone({ f: 660 * 2 ** ([0, 4, 7, 11, 12, 16, 19, 24][i] / 12), len: 0.18, vol: own ? 0.16 : 0.06, type: 'sine', at: i * 0.045 }); }
}
