import { add, filter, hiss, RATE, ring, silence, skin, spread, strike, type Recipe } from './synth';

/** Twee koebelletjes aan één beugel. */
const agogo = (f: number, seed: number): Recipe => ({ level: 0.8, *make() {
  const o = silence(0.5); ring(o, f, 1, 0.085); ring(o, f * 1.494, 0.6, 0.06); ring(o, f * 2.31, 0.22, 0.03); ring(o, f * 3.17, 0.1, 0.018); strike(o, seed, 2200, 0.25, 0.003); yield;
  return [filter(o, 'low', 5200)];
} });

/** Slagwerk. Elke trommel heeft één opname. */
export const DRUMS = {
  kick: { *make() { const o = silence(0.45); skin(o, 52, 1.5, 1, 0.1, 0.022); skin(o, 104, 0.6, 0.15, 0.04); strike(o, 101, 1700, 0.14, 0.004); yield; return [filter(o, 'low', 3200)]; } },
  congaLow: { *make() { const o = silence(0.7); skin(o, 176, 0.12, 1, 0.13); skin(o, 176 * 1.52, 0.1, 0.35, 0.06); skin(o, 176 * 2.1, 0.1, 0.16, 0.035); strike(o, 111, 850, 0.5, 0.006); strike(o, 112, 2300, 0.14, 0.003); yield; return [o]; } },
  congaHigh: { *make() { const o = silence(0.6); skin(o, 238, 0.1, 1, 0.1); skin(o, 238 * 1.55, 0.1, 0.35, 0.05); skin(o, 238 * 2.2, 0.1, 0.18, 0.03); strike(o, 121, 1050, 0.5, 0.005); strike(o, 122, 2600, 0.14, 0.003); yield; return [o]; } },
  slap: { level: 0.8, *make() { const o = silence(0.3); skin(o, 262, 0.15, 0.5, 0.028); ring(o, 720, 0.25, 0.018); ring(o, 1130, 0.18, 0.014); strike(o, 131, 1900, 1.1, 0.008); yield; return [filter(o, 'low', 5800)]; } },
  bongo: { *make() { const o = silence(0.4); skin(o, 392, 0.12, 1, 0.055, 0.012); skin(o, 392 * 1.6, 0.1, 0.4, 0.03); strike(o, 141, 1700, 0.6, 0.004); yield; return [filter(o, 'low', 5600)]; } },
  // Spleettrom: een uitgeholde boomstam. Twee houten lippen, dus twee tonen door elkaar.
  log: { *make() { const o = silence(0.5); ring(o, 147, 1, 0.075); ring(o, 221, 0.5, 0.06); ring(o, 398, 0.25, 0.03); ring(o, 640, 0.14, 0.016); skin(o, 92, 0.3, 0.5, 0.05); strike(o, 146, 720, 0.6, 0.007); yield; return [filter(o, 'low', 4000)]; } },
  // Grote trommel op een berg: het vel, de kist en de rotswand erachter.
  taiko: { *make() {
    const o = silence(1.1); skin(o, 61, 0.55, 1, 0.2, 0.035); skin(o, 113, 0.35, 0.4, 0.1, 0.03); skin(o, 171, 0.3, 0.16, 0.06); strike(o, 151, 320, 0.9, 0.018); strike(o, 152, 1500, 0.16, 0.004); yield;
    const wall = filter(hiss(1.1, 153, (t) => t < 0.03 ? 0 : Math.exp(-(t - 0.03) / 0.13)), 'low', 520, 0.6); add(o, wall, 0.3); yield;
    return [filter(o, 'low', 3600), filter(add(o.slice(), spread(wall, 300), 0.24), 'low', 3600)];
  } },
  tom: { *make() { const o = silence(0.7); skin(o, 118, 0.45, 1, 0.15, 0.04); skin(o, 187, 0.35, 0.34, 0.08, 0.03); skin(o, 262, 0.3, 0.14, 0.045); strike(o, 156, 1300, 0.34, 0.005); yield; return [filter(o, 'low', 4400)]; } },
  // Vijf paar laarzen op een houten steiger.
  stomp: { *make() {
    const L = silence(0.4), R = silence(0.4);
    for (const [i, at] of [0, 0.007, 0.013, 0.021, 0.03].entries()) { for (const [o, g] of [[L, 1 - i * 0.18], [R, 0.28 + i * 0.18]] as const) { skin(o, 74 + i * 7, 0.6, g, 0.05, 0.02, at); skin(o, 196 + i * 13, 0.2, g * 0.36, 0.03, 0.02, at); strike(o, 161 + i, 620, g * 0.5, 0.007, 0.8, at); } yield; }
    return [L, R].map((x) => filter(x, 'low', 3000));
  } },
  block: { *make() { const o = silence(0.3); ring(o, 830, 1, 0.028); ring(o, 1270, 0.4, 0.018); ring(o, 2150, 0.12, 0.009); strike(o, 171, 1200, 0.5, 0.004); yield; return [filter(o, 'low', 4600)]; } },
  rim: { *make() { const o = silence(0.2); ring(o, 470, 0.7, 0.014); ring(o, 1640, 0.6, 0.012); ring(o, 2300, 0.2, 0.007); strike(o, 176, 2100, 0.7, 0.004); yield; return [filter(o, 'low', 5400)]; } },
  agogoLow: agogo(698, 178), agogoHigh: agogo(1047, 179),
  // De korrels rollen eerst en vallen dan pas tegen de wand: zacht begin, geen tik.
  shaker: { level: 0.7, *make() { const o = hiss(0.16, 181, (t) => t < 0.03 ? (t / 0.03) ** 2 : Math.exp(-(t - 0.03) / 0.022)); filter(o, 'band', 6000, 0.8); yield; return [filter(o, 'low', 9500)]; } },
  // Stokje over een geribbelde kalebas: elke ribbel een tikje, steeds sneller.
  guiro: { level: 0.7, *make() { const o = silence(0.24); for (let i = 0; i < 13; i++) strike(o, 185 + i, 2500 + i * 45, 0.35 + 0.65 * (i / 12), 0.0024, 1.6, 0.17 * (1 - (1 - i / 13) ** 1.35)); yield; return [filter(o, 'low', 6000)]; } },
  hat: { level: 0.7, *make() { const o = hiss(0.18, 201, (t) => Math.min(1, t * 900) * Math.exp(-t / 0.028)); filter(o, 'high', 5200, 0.8); for (const [i, f] of [3470, 4910, 6130, 7480].entries()) ring(o, f, 0.05, 0.02 - i * 0.002); yield; return [filter(o, 'low', 11000)]; } },
  // Rinkelbom: de belletjes vallen na de klap nog twee keer dicht.
  tamb: { level: 0.7, *make() {
    const o = silence(0.4), at = [0, 0.019, 0.041];
    for (const [i, t] of at.entries()) { add(o, hiss(0.3, 205 + i, (s) => Math.min(1, s * 1200) * Math.exp(-s / 0.032)), [1, 0.5, 0.3][i], Math.round(t * RATE)); for (const [k, f] of [5230, 6710, 8150, 9480].entries()) ring(o, f * (1 + i * 0.011), 0.09 - k * 0.012, 0.055, Math.round(t * RATE)); }
    filter(o, 'high', 4300, 0.8); yield; return [filter(o, 'low', 10500), spread(o, 70)];
  } },
  clap: { *make() { const o = silence(0.4); for (const [i, at] of [0, 0.011, 0.019, 0.028].entries()) add(o, hiss(0.3, 211 + i, (t) => Math.min(1, t * 1800) * Math.exp(-t / (i === 3 ? 0.055 : 0.006))), 0.8, Math.round(at * RATE)); filter(o, 'band', 1400, 0.85); yield; return [filter(o, 'low', 6000), spread(o, 90)]; } },
  snare: { *make() { const o = hiss(0.35, 216, (t) => Math.min(1, t * 700) * (0.6 * Math.exp(-t / 0.03) + 0.4 * Math.exp(-t / 0.09))); filter(o, 'band', 2700, 0.45); skin(o, 196, 0.2, 0.5, 0.045); skin(o, 310, 0.1, 0.2, 0.03); yield; return [filter(o, 'low', 7500)]; } },
  // Kwast op een kleine trom: het tikken van treinwielen.
  brush: { level: 0.7, *make() { const o = hiss(0.22, 218, (t) => Math.min(1, (t / 0.006) ** 2) * (0.75 * Math.exp(-t / 0.026) + 0.25 * Math.exp(-t / 0.06))); filter(o, 'band', 3600, 0.5); skin(o, 205, 0.15, 0.22, 0.03); yield; return [filter(o, 'low', 8000)]; } },
  crash: { level: 0.8, *make() { const o = hiss(2.2, 221, (t) => Math.min(1, t * 260) * (0.4 * Math.exp(-t / 0.12) + 0.6 * Math.exp(-t / 0.6))); filter(o, 'high', 2600, 0.6); yield; filter(o, 'low', 8500, 0.6); return [o, spread(o, 210)]; } },
  swell: { level: 0.8, *make() { const o = hiss(1.9, 226, (t) => t < 1.5 ? (t / 1.5) ** 2.6 : Math.exp(-(t - 1.5) / 0.09)); filter(o, 'band', 3400, 0.5); yield; filter(o, 'low', 6500, 0.6); return [o, spread(o, 260)]; } },
} satisfies Record<string, Recipe>;
