import type { Tune } from '../synth';

/** Een galop voor de piste: tuba op de tel, accordeon ertussen, en koper dat in halve toontjes langs de melodie klimt. Zestien maten. */
const O = (root: string, fifth: string) => `${root} - . . ${fifth} - . . ${root} - . . ${fifth} - . .`, P = (c: string) => `. . ${c} . . . ${c} . . . ${c} . . . ${c} .`;
const C = 'E4+G4+C5', F = 'F4+A4+C5', G = 'F4+G4+B4', AM = 'E4+A4+C5', DM = 'F4+A4+D5', E7 = 'E4+G#4+D5';

export const TUNE: Tune = {
  bpm: 126,
  tracks: [
    { voice: 'accordion', vol: 0.62, notes: `
      C5 - B4 C5 D#5 - E5 - G5 - - . E5 - . . | A5 - G#5 A5 C6 - A5 - G5 - - - . . . . | F5 - E5 F5 A5 - F5 - D5 - C#5 D5 F5 - D5 - | B4 - A#4 B4 D5 - B4 - G4 - - . G4 - . . |
      C5 - B4 C5 D#5 - E5 - G5 - - . E5 - . . | A5 - G#5 A5 C6 - A5 - G5 - F#5 G5 B5 - G5 - | F5 - A5 - G5 F5 E5 D5 E5 - G5 - F5 E5 D5 B4 | C5 - E5 - G5 - E5 - C5 - - - . . . . |
      A4 - - - E5 - - - D#5 - E5 - C5 - A4 - | D5 - - - A5 - - - G#5 - A5 - F5 - D5 - | E5 F5 E5 D#5 E5 - G#5 - B5 - G#5 - E5 - D5 - | C5 - B4 - A4 - - . A4 B4 C5 C#5 D5 D#5 E5 F#5 |
      F5 - - - C6 - - - D6 - C6 - A5 - F5 - | E5 - - - G5 - - - F5 - E5 - C5 - G4 - | D5 - D5 - B4 - D5 - F5 - F5 - D5 - B4 - | G4 A4 B4 C5 D5 E5 F5 F#5 G5 - - - G5 - . .` },
    { voice: 'brass', vol: 0.42, octave: -1, notes: `
      . . . . . . . . . . . . G5 F#5 F5 E5 | . . . . . . . . . . . . E5 F5 F#5 G5 | . . . . . . . . . . . . . . . . | . . . . . . . . G4 A4 B4 C5 D5 E5 F5 D5 |
      . . . . . . . . . . . . G5 F#5 F5 E5 | . . . . . . . . . . . . . . . . | A4 - - - B4 - - - C5 - - - B4 - - - | C5 - - - . . . . G4 - G4 - C5 - . . |
      A4 - - - E5 - - - D#5 - E5 - C5 - A4 - | D5 - - - A5 - - - G#5 - A5 - F5 - D5 - | E5 - - - B4 - - - G#4 - - - B4 - - - | A4 - - - . . . . . . . . . . . . |
      F5 - - - C5 - - - D5 - C5 - A4 - F4 - | E5 - - - G5 - - - F5 - E5 - C5 - G4 - | G4 - - - - - - - B4 - - - - - - - | G4 A4 B4 C5 D5 E5 F5 F#5 G5 - - - G5 - . .` },
    { voice: 'bass', vol: 0.75, octave: -1, notes: [O('C3', 'G2'), O('F3', 'C3'), O('G2', 'D3'), O('G2', 'D3'), O('C3', 'G2'), O('F3', 'C3'), O('D3', 'G2'), O('C3', 'G2'), O('A2', 'E3'), O('D3', 'A2'), O('E3', 'B2'), O('A2', 'E3'), O('F3', 'C3'), O('C3', 'G2'), O('G2', 'D3'), O('G2', 'D3')].join(' | ') },
    { voice: 'accordion', vol: 0.34, notes: [C, F, G, G, C, F, DM, C, AM, DM, E7, AM, F, C, G, G].map(P).join(' | ') },
    { voice: 'snare', vol: 0.3, notes: `${'. . x . . . x . . . x . . x x x | '.repeat(3)}. . x . . . x . x x x x X . X .` },
    { voice: 'kick', vol: 0.45, notes: 'x . . . x . . . x . . . x . . .' },
    { voice: 'open', vol: 0.3, notes: `X . . . . . . . . . . . . . . . | ${'. . . . . . . . . . . . . . . . | '.repeat(6)}. . . . . . . . . . . . X . . .` },
    { voice: 'bell', vol: 0.16, octave: 1, notes: `${'. . . . . . . . . . . . . . . . | '.repeat(8)}. . . . E5 . . . . . . . C5 . . . | . . . . A5 . . . . . . . D5 . . . | . . . . . . . . B5 . . . . . . . | . . . . . . . . . . . . . . . . | . . . . C6 . . . . . . . F5 . . . | . . . . G5 . . . . . . . C5 . . . | . . . . . . . . . . . . . . . . | . . . . . . . . G5 . . . G5 . . .` },
  ],
};
