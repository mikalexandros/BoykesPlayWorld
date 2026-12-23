import { parseTrack, type Synth, type Tone, type Track, type Tune } from '../synth';

/** Surf-funk in e-klein. Buiten het pompen speelt de gewone `Tune`; tijdens het pompen loopt de band gelijk met de wijzer. */
const RIFF = 'E4 E4 F4 G4 | A4 - G4 F4 | E4 - . E4 | D4 E4 . . | E4 E4 F4 G4 | A4 - B4 C5 | B4 - A4 - | G4 - F#4 -';
export const TUNE: Tune = {
  bpm: 138, tracks: [
    { voice: 'pluck', notes: `${RIFF} | ${RIFF.replaceAll('F4', 'F#4')}`, vol: 0.42 },
    { voice: 'bass', notes: 'E2 . E2 E2 . E2 G2 . A2 . A2 A2 . B2 D3 B2', vol: 0.4 },
    { voice: 'brass', notes: '. . . . . . . . . . . . . . . . | E4+G4+B4 . . E4+G4+B4 . . . . . . D4+F#4+A4 - . . . .', vol: 0.34 },
    { voice: 'kick', notes: 'X . . . . . . . x . x . . . . .', vol: 0.5 },
    { voice: 'snare', notes: '. . . . X . x . . . . . X . . .', vol: 0.36 },
    { voice: 'hat', notes: 'x . x .', vol: 0.3 },
  ],
};

const REST = '. . . . . . . . . . . . . . . .';

/** Band tijdens het pompen: 8 stappen per slinger, dus de klap van de bas valt precies als de wijzer door het geel gaat. */
type Part = 'twang' | 'bass' | 'stab' | 'kick' | 'snare' | 'hat' | 'roll' | 'shiver';
export const BAND: Record<Part, Omit<Track, 'voice'>> = {
  twang: { notes: `${REST} | ${REST} | ${RIFF} | ${REST} | . . . . . . . . . . . . . . B4 C5 | ${RIFF.replaceAll('F4', 'F#4').replace('A4 - B4 C5', 'E5 - D5 C5')}`, vol: 0.34 },
  bass: { notes: 'E2 - . E2 . E2 G2 . E2 - . D2 . D2 E2 . | A2 - . A2 . A2 C3 . B2 - . B2 . A2 F#2 .', vol: 0.5 },
  stab: { notes: `E4+G4+B4 ${REST.slice(2)} | A4+C5+E5 . . . . . . . B4+D#5+F#5 . . B4+D#5+F#5 . . . . | E4+G4+B4 . . . . . G4+B4+D5 . . . . . . . . . | A4+C5+E5 . . . . . . . B4+D#5+F#5 . . . . . B4+D#5+F#5 .`, vol: 0.3 },
  kick: { notes: 'X . . . . . . . X . . x . . . .', vol: 0.8 },
  snare: { notes: '. . . . X . x . . . . . X . . .', vol: 0.4 },
  hat: { notes: 'x . x . x . x x', vol: 0.22 },
  roll: { notes: 'x . x x x . x x X . x x X x X x', vol: 0.3 },
  shiver: { notes: 'E5+F5 E5+F5 E5+F5 E5+F5 D#5+E5 D#5+E5 D#5+E5 D#5+E5', vol: 0.12 },
};
const STEPS = 8, AHEAD = 0.13;
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** Speelt de band op de tel van de simulatie. Loopt niet op een eigen klok, dus versnelt vanzelf mee en zwijgt bij pauze. */
export class Band {
  private parts = Object.entries(BAND).map(([id, t]) => ({ id: id as Part, vol: t.vol ?? 0.4, steps: parseTrack({ ...t, voice: 'pluck' }) }));
  private done = 0;
  constructor(private synth: Synth) {}
  /** `tension` 0..1 zet er roffels en een sidderende hoge noot bij; `full` is uit tussen twee ballonnen. */
  update(beat: number, tempo: number, tension: number, full: boolean) {
    const now = beat * STEPS, rate = tempo * STEPS, end = Math.floor(now + AHEAD * rate);
    if (end - this.done > STEPS || end < this.done - STEPS) this.done = Math.floor(now);
    for (; this.done < end;) {
      const step = ++this.done, at = Math.max(0, (step - now) / rate);
      for (const p of this.parts) {
        const s = p.steps[step % p.steps.length];
        if (!s || (!full && (p.id === 'twang' || p.id === 'stab')) || ((p.id === 'roll' || p.id === 'shiver') && tension < (p.id === 'roll' ? 0.1 : 0.5))) continue;
        this.play(p.id, s.notes.map(hz), p.vol * s.hit * (p.id === 'roll' ? tension : 1), at, s.len / rate);
      }
    }
  }
  private play(part: Part, notes: number[], v: number, at: number, len: number) {
    const tone = (o: Omit<Tone, 'at'>, later = 0) => this.synth.tone({ ...o, at: at + later }, 'music'), k = v / Math.sqrt(Math.max(1, notes.length));
    switch (part) {
      case 'twang': for (const f of notes) { tone({ f: f * 1.012, to: f, len: Math.max(0.2, len), vol: k * 0.8, type: 'sawtooth', cut: f * 8, cutTo: f * 1.6, q: 5 }); tone({ f: f * 2, len: 0.09, vol: k * 0.3, type: 'triangle' }); tone({ f, len: 0.16, vol: k * 0.2, type: 'sawtooth', cut: f * 3 }, 0.09); } break;
      case 'bass': for (const f of notes) { tone({ f, len: len * 0.95, vol: k, type: 'sawtooth', cut: f * 8, cutTo: f * 2, q: 4 }); tone({ f, len, vol: k * 0.7 }); } break;
      case 'stab': for (const f of notes) for (const d of [-8, 7]) tone({ f: f * 0.97, to: f, len: Math.max(0.17, len), vol: k * 0.55, type: 'sawtooth', cut: f * 2.5, cutTo: f * 5, detune: d, attack: 0.012 }); break;
      case 'kick': tone({ f: 160, to: 45, len: 0.2, vol: v * 1.3, attack: 0.002 }); break;
      case 'snare': this.synth.noise({ len: 0.14, vol: v * 0.9, freq: 2000, q: 0.6, at }, 'music'); tone({ f: 220, to: 140, len: 0.09, vol: v * 0.5, type: 'triangle' }); break;
      case 'hat': this.synth.noise({ len: 0.035, vol: v, freq: 9000, type: 'highpass', at }, 'music'); break;
      case 'roll': tone({ f: 190, to: 95, len: 0.13, vol: v * 1.2 }); break;
      case 'shiver': for (const f of notes) tone({ f, len: len * 0.8, vol: k, type: 'triangle' }); break;
    }
  }
}

const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
/** Geluiden van pomp en ballon, in dezelfde toonsoort als de band. `near` = zachter voor bots. */
export class Sounds {
  constructor(private synth: Synth) {}
  pump(grade: 'perfect' | 'good' | 'miss', streak: number, v: number) {
    const { synth } = this;
    synth.tone({ f: 120, to: 52, len: 0.13, vol: 0.55 * v }); synth.noise({ len: grade === 'perfect' ? 0.24 : 0.16, vol: 0.5 * v, freq: 700, to: grade === 'perfect' ? 4200 : 1800, q: 0.9, at: 0.03 });
    if (grade === 'perfect') { const f = hz(64 + SCALE[Math.min(SCALE.length - 1, streak)]); synth.tone({ f, len: 0.26, vol: 0.26 * v, type: 'square', cut: f * 5, cutTo: f * 2, at: 0.02 }); synth.tone({ f: f * 1.5, len: 0.2, vol: 0.13 * v, type: 'triangle', at: 0.07 }); }
    else if (grade === 'miss') synth.tone({ f: 210, to: 96, len: 0.24, vol: 0.34 * v, type: 'sawtooth', cut: 900, at: 0.02 });
  }
  /** Rubber dat piept (1) of kraakt (2). */
  strain(stage: number, v: number) {
    const { synth } = this;
    if (stage < 2) { synth.tone({ f: 900, to: 1500, len: 0.16, vol: 0.16 * v, type: 'sawtooth', cut: 3200, q: 8, at: 0.06 }); synth.tone({ f: 1350, to: 980, len: 0.18, vol: 0.13 * v, type: 'sawtooth', cut: 3000, q: 8, at: 0.21 }); }
    else for (let i = 0; i < 6; i++) { synth.tone({ f: 300 + i * 85, to: 220 + i * 110, len: 0.05, vol: 0.3 * v, type: 'sawtooth', cut: 1900, q: 9, at: 0.05 + i * 0.05 * (1 - i * 0.06) }); synth.noise({ len: 0.03, vol: 0.3 * v, freq: 2400, at: 0.05 + i * 0.05 }); }
  }
  squeak(danger: number, v: number) { const f = 1100 + danger * 700; this.synth.tone({ f, to: f * (1.1 + danger * 0.3), len: 0.07, vol: 0.09 * v * danger, type: 'sawtooth', cut: 3600, q: 9 }); }
  burst(v: number) { const { synth } = this; synth.noise({ len: 0.07, vol: 1.1 * v, freq: 3200, q: 0.3 }); synth.noise({ len: 0.5, vol: 0.55 * v, freq: 900, to: 160, q: 0.5 }); synth.tone({ f: 260, to: 36, len: 0.4, vol: 0.9 * v }); synth.tone({ f: 740, to: 120, len: 0.7, vol: 0.13 * v, type: 'square', cut: 1500, at: 0.16 }); }
  bank(v: number) { const { synth } = this; for (let i = 0; i < 3; i++) synth.tone({ f: 700 + i * 260, to: 1000 + i * 300, len: 0.05, vol: 0.12 * v, type: 'sawtooth', cut: 3500, q: 6, at: i * 0.045 }); [64, 67, 71, 76].forEach((n, i) => synth.tone({ f: hz(n), len: 0.24, vol: 0.2 * v, type: 'square', cut: 3600, at: 0.13 + i * 0.055 })); }
  /** Koperstoot bij een nieuwe ronde of bij de uitslag van een ballon. */
  stab(notes: number[], long = 0.3) { for (const n of notes) for (const d of [-7, 6]) this.synth.tone({ f: hz(n) * 0.97, to: hz(n), len: long, vol: 0.11, type: 'sawtooth', cut: 1300, cutTo: 4200, detune: d, attack: 0.012 }); }
}
