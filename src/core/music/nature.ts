import { add, filter, hiss, line, RATE, reed, ring, silence, speak, strike, TAU, wash, type Recipe } from './synth';
import { random } from './theory';

type Line = readonly (readonly [number, number])[];
/** Fluitende vogel: losse tonen als [begin, duur, van, naar, sterkte], met toonhoogtes ten opzichte van zijn grondtoon. */
const bird = (midi: number, notes: readonly (readonly [number, number, number, number, number])[]): Recipe => ({ low: midi, high: midi, level: 0.8, *make(f) {
  const o = silence(notes.reduce((m, [t, d]) => Math.max(m, t + d), 0) + 0.02);
  for (const [t, d, a, b, g] of notes) { const n = silence(d); yield* reed(n, (s) => { const x = Math.min(1, s / d); return [f * (a + (b - a) * x * x * (3 - 2 * x)), 0.07, g * Math.sin(Math.PI * x) ** 0.7]; }); add(o, n, 1, Math.round(t * RATE)); }
  return [filter(o, 'low', 5600, 0.6)];
} });

/** Geluiden van de plekken op de kaart. */
export const NATURE = {
  // Grondstof voor golven, wind en waterval: ruis zonder kenmerken, dus zonder hoorbare herhaling.
  ruis: { loop: true, *make() { const L = yield* wash(5.3, 901); return [L, yield* wash(5.3, 902)]; } },
  gull: { low: 84, high: 84, level: 0.8, *make(f) {
    const o = yield* speak(0.5, { pitch: ([[0, 0.72], [0.09, 1.16], [0.26, 1.02], [0.48, 0.66]] as Line).map(([t, v]) => [t, v * f] as const), mouth: [[0, 'i'], [0.1, 'a'], [0.46, 'e']], loud: [[0, 0], [0.05, 0.9], [0.2, 1], [0.48, 0]], size: 1.1, edge: 0.7, breath: 0.12 }, 905);
    return [filter(o, 'low', 3600, 0.6)];
  } },
  tjoe: bird(94, [[0, 0.07, 0.82, 1.2, 0.8], [0.12, 0.07, 0.82, 1.22, 0.9], [0.24, 0.08, 0.82, 1.24, 1]]),
  fiewiet: bird(87, [[0, 0.34, 1.3, 1, 0.8], [0.4, 0.11, 1, 1.5, 1]]),
  triller: bird(91, Array.from({ length: 11 }, (_, i) => [i * 0.052, 0.045, i % 2 ? 1.19 : 1, i % 2 ? 1.19 : 1, Math.sin(Math.PI * (i + 0.7) / 11.6)] as const)),
  duif: bird(67, [[0, 0.17, 0.94, 1, 0.7], [0.24, 0.4, 1, 0.97, 1], [0.74, 0.2, 0.94, 0.9, 0.6]]),
  cricket: { level: 0.7, *make() { const o = silence(0.12); for (const t of [0, 0.026, 0.052, 0.078]) { const from = Math.round(t * RATE); for (let i = 0; i < 0.017 * RATE; i++) o[from + i] += Math.sin(TAU * 3850 * i / RATE) * Math.sin(Math.PI * i / (0.017 * RATE)) ** 2; } yield; return [o]; } },
  frog: { *make() { const o = yield* speak(0.24, { pitch: [[0, 128], [0.1, 156], [0.22, 138]], mouth: [[0, 'o'], [0.12, 'a'], [0.22, 'e']], loud: [[0, 0], [0.02, 0.8], [0.14, 1], [0.22, 0]], size: 1.15, edge: 0.84, flutter: [44, 0.8] }, 911); return [o]; } },
  // Hout dat kraakt: kleine schokjes die steeds sneller komen, met de klank van een plank eromheen.
  creak: { *make() {
    const o = silence(0.8), r = random(915); let t = 0;
    while (t < 0.62) { const x = t / 0.62; add(o, hiss(0.004, 916 + Math.round(t * 4000), (s) => Math.exp(-s / 0.0008)), Math.sin(Math.PI * x) * (0.6 + r() * 0.5), Math.round(t * RATE)); t += (1 / (34 + 46 * x * (1.4 - x))) * (0.9 + r() * 0.2); }
    const sum = silence(0.8); for (const [f, q, g] of [[390, 14, 1], [742, 16, 0.7], [1310, 14, 0.35]]) add(sum, filter(o.slice(), 'band', f, q), g);
    yield; return [sum];
  } },
  // Touw dat tegen een mast tikt.
  ting: { *make() { const o = silence(0.7); ring(o, 1396, 0.6, 0.09); ring(o, 2217, 0.4, 0.11); ring(o, 3480, 0.14, 0.05); strike(o, 921, 1500, 0.3, 0.003); yield; return [filter(o, 'low', 4800)]; } },
  whale: { *make() {
    const o = silence(3), env = (t: number) => line([[0, 0], [0.6, 1], [1.7, 0.8], [2.9, 0]], t);
    yield* reed(o, (t) => [line([[0, 164], [0.8, 247], [1.5, 220], [2.9, 311]], t) * (1 + 0.012 * Math.sin(TAU * 3.1 * t)), 0.32 + 0.12 * Math.sin(TAU * 0.6 * t), env(t)]);
    return [filter(o, 'low', 1100, 0.6)];
  } },
} satisfies Record<string, Recipe>;
