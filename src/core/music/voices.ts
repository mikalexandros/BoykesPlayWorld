import { add, filter, hiss, RATE, ring, silence, speak, strike, wrap, type Recipe, type Speech, type Vowel } from './synth';
import { random } from './theory';

type Line = readonly (readonly [number, number])[];
/** Zelfde lijn, maar dan op toonhoogte `f`. */
const at = (f: number, points: Line): Line => points.map(([t, v]) => [t, v * f]);

/** Een kreet uit het publiek. Opgenomen op c5; hoger afgespeeld klinkt hij ook kleiner. */
const yell = (seconds: number, seed: number, pitch: Line, s: Omit<Speech, 'pitch'>): Recipe => ({ low: 72, high: 72, *make(f) { return [yield* speak(seconds, { ...s, pitch: at(f, pitch) }, seed)]; } });
/** Een bewoner die iets zegt, op zijn eigen toonhoogte. `extra` voegt het geluid van zijn lijf toe: scharen, een snavel, een vonkje. */
const talk = (midi: number, seconds: number, seed: number, pitch: Line, s: Omit<Speech, 'pitch'>, extra?: (o: Float32Array) => void): Recipe => ({ low: midi, high: midi, *make(f) {
  const o = yield* speak(seconds, { ...s, pitch: at(f, pitch) }, seed);
  // Eerst de stem op sterkte brengen, zodat het lijfgeluid er altijd evenveel onder zit.
  let top = 0; for (const x of o) top = Math.max(top, Math.abs(x));
  for (let i = 0; i < o.length; i++) o[i] /= top;
  extra?.(o); return [o];
} });
/** Lettergrepen: [begin, duur, sterkte]. */
const beats = (...list: [number, number, number][]): Line => [[0, 0], ...list.flatMap(([t, d, v]): [number, number][] => [[t, 0], [t + Math.min(0.022, d * 0.25), v], [t + d * 0.6, v * 0.8], [t + d, 0]])];

/** Stemmen van de bewoners. */
export const VOICES = {
  jee: yell(0.72, 801, [[0, 0.8], [0.12, 1], [0.34, 1.06], [0.7, 0.86]], { size: 1.42, edge: 0.72, mouth: [[0, 'i'], [0.1, 'i'], [0.24, 'e'], [0.7, 'i']], loud: [[0, 0], [0.05, 0.9], [0.32, 1], [0.7, 0]] }),
  hoera: yell(0.92, 802, [[0, 0.7], [0.17, 0.74], [0.24, 1], [0.42, 1.05], [0.9, 0.78]], { size: 1.36, edge: 0.74, mouth: [[0, 'u'], [0.17, 'u'], [0.25, 'a'], [0.9, 'a']], loud: [[0, 0], [0.04, 0.6], [0.165, 0.6], [0.19, 0.16], [0.225, 0.9], [0.5, 1], [0.9, 0]] }),
  woe: yell(0.78, 803, [[0, 0.72], [0.17, 1.12], [0.26, 1.14], [0.3, 1.02], [0.76, 0.8]], { size: 1.4, edge: 0.6, breath: 0.2, mouth: [[0, 'u'], [0.2, 'o'], [0.32, 'u'], [0.76, 'u']], loud: [[0, 0], [0.05, 0.8], [0.2, 0.9], [0.265, 0.12], [0.32, 1], [0.5, 0.8], [0.76, 0]] }),
  joehoe: yell(0.74, 804, [[0, 0.96], [0.06, 1], [0.24, 1], [0.3, 0.84], [0.72, 0.83]], { size: 1.46, edge: 0.58, breath: 0.16, mouth: [[0, 'i'], [0.07, 'u'], [0.72, 'u']], loud: [[0, 0], [0.04, 1], [0.21, 0.9], [0.26, 0.14], [0.31, 0.95], [0.5, 0.7], [0.72, 0]] }),
  hee: yell(0.36, 805, [[0, 0.88], [0.1, 1.12], [0.34, 0.86]], { size: 1.4, edge: 0.76, breath: 0.18, mouth: [[0, 'e'], [0.12, 'e'], [0.34, 'i']], loud: [[0, 0], [0.03, 1], [0.16, 0.9], [0.34, 0]] }),
  ach: yell(1.02, 806, [[0, 0.98], [0.12, 1.05], [0.4, 0.9], [1, 0.63]], { size: 1.36, edge: 0.6, breath: 0.16, mouth: [[0, 'a'], [0.3, 'a'], [1, 'o']], loud: [[0, 0], [0.08, 1], [0.45, 0.72], [1, 0]] }),
  och: yell(0.86, 807, [[0, 0.94], [0.1, 1], [0.35, 0.86], [0.84, 0.66]], { size: 1.42, edge: 0.56, breath: 0.18, mouth: [[0, 'o'], [0.3, 'o'], [0.84, 'u']], loud: [[0, 0], [0.07, 1], [0.4, 0.7], [0.84, 0]] }),
  // Schrikken is inademen: eerst alleen lucht, dan pas een kort stemmetje.
  oh: yell(0.42, 808, [[0, 0.8], [0.12, 0.9], [0.24, 1.2], [0.4, 1.1]], { size: 1.42, edge: 0.58, breath: 0.24, mouth: [[0, 'o'], [0.4, 'o']], loud: [[0, 0], [0.1, 0.1], [0.15, 1], [0.24, 0.8], [0.4, 0]] }),
  hap: yell(0.34, 809, [[0, 1], [0.34, 1.2]], { size: 1.5, edge: 0.3, breath: 1, voice: 0.02, mouth: [[0, 'o'], [0.3, 'a']], loud: [[0, 0], [0.14, 0.7], [0.23, 1], [0.27, 0]] }),
  giggle: yell(0.74, 810, [[0, 1.16], [0.7, 0.86]], { size: 1.5, edge: 0.62, breath: 0.3, mouth: [[0, 'i'], [0.35, 'e'], [0.7, 'i']], loud: beats([0, 0.085, 1], [0.125, 0.085, 0.9], [0.25, 0.08, 0.8], [0.37, 0.08, 0.65], [0.49, 0.075, 0.5], [0.6, 0.07, 0.35]) }),

  // Kokosnoot: twee holle lettergrepen, elk met een tik op de bast.
  kokko: talk(69, 0.34, 821, [[0, 0.84], [0.09, 0.86], [0.13, 1.1], [0.32, 1.02]], { size: 1.5, edge: 0.52, mouth: [[0, 'o'], [0.3, 'o']], loud: beats([0.006, 0.085, 0.75], [0.128, 0.16, 1]) }, (o) => { for (const [t, g] of [[0, 0.5], [0.12, 0.7]]) { const k = Math.round(t * RATE); ring(o, 610, g, 0.014, k); ring(o, 980, g * 0.6, 0.01, k); strike(o, 822, 1200, g * 0.7, 0.003, 0.8, t); } }),
  // Krab: twee keer knippen met de schaar en dan een krakerig "kek".
  krab: talk(76, 0.32, 823, [[0, 0.95], [0.15, 1.08], [0.3, 0.9]], { size: 1.55, edge: 0.78, flutter: [56, 0.75], mouth: [[0, 'e'], [0.3, 'e']], loud: beats([0.15, 0.12, 1]) }, (o) => { for (const [t, g] of [[0, 0.8], [0.068, 1]]) { const k = Math.round(t * RATE); ring(o, 1540, g, 0.008, k); ring(o, 2390, g * 0.6, 0.006, k); strike(o, 824, 1900, g, 0.002, 0.8, t); } }),
  // Pinguïn: een toetertje.
  pinguin: talk(65, 0.46, 825, [[0, 0.94], [0.06, 1.03], [0.21, 0.95], [0.26, 1.1], [0.44, 1.02]], { size: 1.2, edge: 0.84, breath: 0.05, mouth: [[0, 'e'], [0.2, 'e'], [0.27, 'a'], [0.42, 'e']], loud: beats([0, 0.22, 1], [0.27, 0.15, 0.85]) }),
  // Zeehond: "auw! auw!"
  zeehond: talk(60, 0.56, 826, [[0, 0.8], [0.09, 1.24], [0.22, 0.86], [0.3, 0.86], [0.38, 1.16], [0.54, 0.84]], { size: 1.16, edge: 0.78, breath: 0.2, mouth: [[0, 'o'], [0.09, 'a'], [0.22, 'u'], [0.3, 'o'], [0.38, 'a'], [0.54, 'u']], loud: beats([0, 0.23, 1], [0.29, 0.24, 0.8]) }),
  // Zaadje: zo klein dat je bijna alleen gefluit hoort.
  zaadje: talk(84, 0.34, 827, [[0, 0.98], [0.1, 1], [0.15, 1], [0.32, 1.34]], { size: 1.6, edge: 0.3, breath: 0.06, mouth: [[0, 'i'], [0.32, 'i']], loud: beats([0, 0.085, 0.8], [0.135, 0.18, 1]) }),
  // Slak: traag en nat.
  slak: talk(62, 0.72, 828, [[0, 0.96], [0.26, 0.72], [0.62, 1.28]], { size: 1.3, edge: 0.5, breath: 0.08, flutter: [10.5, 0.5], mouth: [[0, 'u'], [0.24, 'o'], [0.6, 'u']], loud: [[0, 0], [0.06, 0.9], [0.4, 1], [0.64, 0]] }, (o) => { const b = silence(0.1); let p = 0; for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = Math.sin(p) * Math.min(1, t * 400) * Math.exp(-t / 0.02) * 0.6; p += Math.PI * 2 * 520 * (1 + 9 * t) / RATE; } add(o, b, 1, Math.round(0.6 * RATE)); }),
  // Schaap: de trilling zit in de adem.
  schaap: talk(67, 0.72, 829, [[0, 0.9], [0.09, 1.02], [0.45, 1], [0.7, 0.88]], { size: 1.22, edge: 0.78, breath: 0.08, flutter: [8.6, 0.62], mouth: [[0, 'm'], [0.06, 'm'], [0.12, 'e'], [0.7, 'e']], loud: [[0, 0], [0.05, 0.45], [0.13, 1], [0.5, 0.85], [0.7, 0]] }),
  // Mol: bromt binnensmonds en snuffelt.
  mol: talk(57, 0.62, 830, [[0, 1], [0.13, 0.94], [0.19, 0.98], [0.38, 1.26]], { size: 1.1, edge: 0.56, breath: 0.04, mouth: [[0, 'm'], [0.4, 'm']], loud: beats([0, 0.13, 0.8], [0.175, 0.22, 1]) }, (o) => { for (const [t, g] of [[0.44, 0.3], [0.53, 0.22]]) add(o, filter(hiss(0.07, 831, (s) => Math.sin(Math.PI * Math.min(1, s / 0.055)) ** 2), 'band', 2300, 1.4), g * 2, Math.round(t * RATE)); }),
  // Vonk: knettert eerst, piept dan omhoog.
  vonk: talk(81, 0.32, 832, [[0, 0.74], [0.09, 0.78], [0.24, 1.22], [0.3, 1.18]], { size: 1.6, edge: 0.45, breath: 0.4, mouth: [[0, 'e'], [0.1, 'i'], [0.3, 'i']], loud: beats([0.085, 0.2, 1]) }, (o) => { const r = random(833); for (let i = 0; i < 9; i++) strike(o, 834 + i, 2200 + r() * 1700, 0.25 + r() * 0.7, 0.0016, 1.2, i * 0.012 + r() * 0.01); }),
  // Toekan: een ratel achter in de keel en een klap van de snavel.
  toekan: talk(59, 0.5, 850, [[0, 1.06], [0.18, 0.92], [0.24, 1.1], [0.46, 0.9]], { size: 1.18, edge: 0.82, breath: 0.1, flutter: [30, 0.88], mouth: [[0, 'o'], [0.1, 'a'], [0.18, 'o'], [0.26, 'o'], [0.34, 'a'], [0.46, 'o']], loud: beats([0.012, 0.17, 0.9], [0.252, 0.2, 1]) }, (o) => { for (const [t, g] of [[0, 0.5], [0.24, 0.6]]) { const k = Math.round(t * RATE); ring(o, 1090, g, 0.01, k); ring(o, 1830, g * 0.5, 0.007, k); } }),

  // Geroezemoes: tientallen zachte lettergrepen door elkaar, als lus.
  murmur: { loop: true, level: 0.7, *make() {
    const L = silence(7), R = silence(7), r = random(861), vowels: Vowel[] = ['a', 'e', 'o', 'u', 'i'];
    for (let i = 0; i < 64; i++) {
      const f = 170 * 2 ** (r() * 1.5), d = 0.13 + r() * 0.16, v = () => vowels[Math.floor(r() * 5)], side = r(), far = 0.3 + r() * 0.7, from = Math.round(r() * 7 * RATE);
      const o = yield* speak(d, { pitch: [[0, f], [d * 0.4, f * (1 + r() * 0.2)], [d, f * 0.9]], mouth: [[0, v()], [d * 0.5, v()], [d, v()]], loud: [[0, 0], [d * 0.25, 1], [d, 0]], size: 1.2 + r() * 0.3, edge: 0.6 }, 870 + i);
      // Wie veel zegt, zegt twee dingen achter elkaar.
      for (const k of [0, 1.35]) { const t = from + Math.round(k * d * RATE); wrap(L, o, far * (1 - side) * (k ? 0.7 : 1), t); wrap(R, o, far * side * (k ? 0.7 : 1), t); }
    }
    return [L, R];
  } },
} satisfies Record<string, Recipe>;
