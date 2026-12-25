import { add, around, clamp, filter, hiss, line, RATE, reed, ring, silence, skin, spread, strike, TAU, wrap, type Recipe } from './synth';
import { random } from './theory';

/** Zand, gras: een handvol korreltjes onder een voet. `heel` en `toe` = de twee momenten waarop die neerkomt. */
const crunch = (seed: number, f: number, q: number, grains: number, top: number): Recipe => ({ level: 0.7, *make() {
  const o = silence(0.2), r = random(seed), press = (t: number) => Math.exp(-(((t - 0.022) / 0.014) ** 2)) + 0.7 * Math.exp(-(((t - 0.075) / 0.024) ** 2));
  add(o, hiss(0.2, seed + 1, press), 0.5);
  for (let i = 0; i < grains; i++) { const at = r() * 0.13, from = Math.round(at * RATE); add(o, hiss(0.004, seed + 2 + i, (t) => Math.exp(-t / 0.0009)), press(at) * (0.5 + r() * 1.6), from); }
  yield; filter(o, 'band', f, q);
  return [filter(o, 'low', top, 0.6)];
} });

/** Losse geluiden voor de effecten. */
export const NOISES = {
  // Schelpje tegen schelpje.
  shell: { *make() { const o = silence(0.12); ring(o, 1180, 0.7, 0.011); ring(o, 1890, 0.5, 0.008); ring(o, 3050, 0.2, 0.005); ring(o, 520, 0.35, 0.012); strike(o, 301, 1700, 0.5, 0.003); yield; return [filter(o, 'low', 5000)]; } },
  knock: { *make() { const o = silence(0.35); skin(o, 132, 0.35, 1, 0.05); ring(o, 345, 0.45, 0.03); ring(o, 610, 0.25, 0.018); strike(o, 311, 900, 0.6, 0.006); yield; return [o]; } },
  coconut: { *make() { const o = silence(0.4); skin(o, 410, 0.25, 1, 0.045, 0.03); skin(o, 655, 0.2, 0.55, 0.035); ring(o, 1060, 0.25, 0.018); skin(o, 105, 0.4, 0.7, 0.06); strike(o, 321, 1100, 0.5, 0.005); yield; return [filter(o, 'low', 4200)]; } },
  // Luchtbel onder water: hoe dichter bij het oppervlak, hoe hoger de toon.
  drop: { *make() {
    const o = silence(0.3); let p = 0;
    for (let i = 0; i < o.length; i++) { const t = i / RATE; o[i] = (Math.sin(p) + 0.12 * Math.sin(p * 2)) * Math.min(1, t * 260) * Math.exp(-t / 0.042); p += TAU * 430 * (1 + 7 * t) / RATE; }
    yield; return [o];
  } },
  splash: { *make() {
    const L = silence(1.3), R = silence(1.3), r = random(341);
    for (const [k, o] of [L, R].entries()) {
      const wash = hiss(1.3, 342 + k, (t) => Math.min(1, t * 140) * (Math.exp(-t / 0.09) + 0.3 * Math.exp(-t / 0.35)));
      filter(wash, 'band', 1500, 0.45); add(o, filter(wash, 'low', 4800), 0.9); skin(o, 95, 0.8, 0.5, 0.07); yield;
    }
    for (let b = 0; b < 16; b++) {
      const at = 0.06 + r() ** 1.5 * 0.75, f = 380 + r() * 850, tau = 0.018 + r() * 0.03, side = r(), gain = 0.2 * (1 - at * 0.8), from = Math.round(at * RATE); let p = 0;
      for (let i = 0, n = Math.min(tau * 7 * RATE, L.length - from); i < n; i++) { const t = i / RATE, y = Math.sin(p) * gain * Math.min(1, t * 400) * Math.exp(-t / tau); L[from + i] += y * (1 - side); R[from + i] += y * side; p += TAU * f * (1 + 8 * t) / RATE; }
    }
    return [L, R];
  } },
  whoosh: { *make() {
    const make = (seed: number, shift: number) => {
      const o = hiss(0.85, seed, () => 1), r = [0, 0]; let low = 0;
      for (let i = 0; i < o.length; i++) {
        const t = i / RATE, x = t / 0.85, s = Math.sin(Math.PI * clamp(x + shift, 0, 1)), f = 2 * Math.sin(Math.PI * (320 + 1500 * s * s) / RATE);
        r[0] += f * r[1]; r[1] += f * (o[i] - r[0] - 0.75 * r[1]); low += (r[1] - low) * 0.5;
        o[i] = low * Math.sin(Math.PI * Math.min(1, x)) ** 2;
      }
      return o;
    };
    const L = make(351, 0.05); yield; return [L, make(352, -0.05)];
  } },
  // Klappende handen, elk op een eigen plek en met een eigen toon.
  applause: { *make() {
    const L = silence(3), R = silence(3), r = random(361);
    for (let i = 0; i < 150; i++) {
      const at = r() * 2.8, gain = Math.min(1, at * 4) * clamp((3 - at) / 1.8, 0, 1) * (0.3 + r() * 0.7), side = r(), hand = filter(hiss(0.05, 400 + i, (t) => Math.min(1, t * 1500) * Math.exp(-t / 0.009)), 'band', 850 + r() * 1300, 1.3);
      add(L, hand, gain * (1 - side), Math.round(at * RATE)); add(R, hand, gain * side, Math.round((at + 0.004) * RATE)); if (i % 25 === 0) yield;
    }
    return [L, R];
  } },
  shimmer: { *make() {
    const L = silence(1.6), R = silence(1.6), r = random(371);
    for (let i = 0; i < 14; i++) { const at = Math.round((i * 0.045 + r() * 0.02) * RATE), f = 1046.5 * 2 ** ([0, 2, 4, 7, 9, 12, 14][Math.floor(i / 2)] / 12) * (i % 2 ? 1.5 : 1), side = r(); ring(L, f, (1 - side) * 0.5, 0.22, at); ring(R, f, side * 0.5, 0.22, at); }
    yield; return [L, R].map((x) => filter(x, 'low', 4500));
  } },

  // Eén pijp van de stoomfluit: hij moet eerst op druk komen, dus de toon klimt in een paar honderdsten naar zijn plek.
  toot: { low: 60, high: 84, *make(f) {
    const len = 1.5, o = silence(len), env = (t: number) => Math.min(1, (t / 0.05) ** 1.5) * clamp((len - t) / 0.35, 0, 1);
    yield* reed(o, (t) => [f * (1 - 0.075 * Math.exp(-t / 0.045) + 0.0025 * Math.sin(TAU * 6.5 * t)), 0.2 + 0.1 * Math.exp(-t / 0.1), env(t)]);
    const steam = hiss(len, 501, (t) => env(t) * (0.3 + 0.9 * Math.exp(-t / 0.07)));
    yield; add(o, filter(steam.slice(), 'band', f * 1.5, 1.2), 0.3); yield; add(o, filter(steam, 'band', 3000, 0.6), 0.1);
    return [filter(o, 'low', 4200, 0.6)];
  } },
  // Stoompuf: eerst de klap van de zuiger, dan de damp.
  puff: { *make() {
    const L = silence(0.5), R = silence(0.5);
    for (const [k, o] of [L, R].entries()) { const s = hiss(0.5, 505 + k, (t) => Math.min(1, (t / 0.014) ** 1.4) * (0.75 * Math.exp(-t / 0.05) + 0.25 * Math.exp(-t / 0.14))); add(o, filter(s.slice(), 'band', 620, 0.6), 1); add(o, filter(s, 'band', 2300, 0.6), 0.3); skin(o, 72, 0.5, 0.2, 0.045); yield; }
    return [L, R].map((x) => filter(x, 'low', 4600, 0.6));
  } },
  // Kniptang: de bek raakt het karton, knipt erdoor, en de veer duwt hem weer open.
  punch: { *make() {
    const o = silence(0.3); ring(o, 1900, 0.3, 0.006); strike(o, 511, 2600, 0.5, 0.002);
    const k = Math.round(0.048 * RATE); ring(o, 860, 0.8, 0.012, k); ring(o, 1420, 0.7, 0.01, k); ring(o, 2740, 0.3, 0.006, k); skin(o, 210, 0.3, 0.9, 0.022, 0.02, 0.048); strike(o, 512, 1800, 1.3, 0.004, 0.8, 0.048);
    ring(o, 1560, 0.16, 0.014, Math.round(0.135 * RATE)); strike(o, 513, 2400, 0.3, 0.003, 0.8, 0.135); yield;
    return [filter(o, 'low', 5600, 0.6)];
  } },
  sand: crunch(521, 1700, 0.7, 26, 4200),
  grass: crunch(561, 2900, 0.8, 14, 5200),
  plank: { *make() { const o = silence(0.3); skin(o, 138, 0.2, 1, 0.032); ring(o, 296, 0.5, 0.026); ring(o, 507, 0.3, 0.017); ring(o, 903, 0.12, 0.01); strike(o, 591, 800, 0.4, 0.005); yield; return [filter(o, 'low', 3000)]; } },
  stone: { *make() { const o = silence(0.2); ring(o, 1370, 0.4, 0.007); ring(o, 2210, 0.3, 0.005); skin(o, 170, 0.3, 0.8, 0.016); strike(o, 596, 1900, 0.8, 0.0035); strike(o, 597, 2600, 0.25, 0.006, 0.8, 0.03); yield; return [filter(o, 'low', 5000)]; } },
  // Lippen die uit elkaar ploppen.
  plop: { *make() {
    const o = silence(0.16); let p = 0;
    for (let i = 0; i < o.length; i++) { const t = i / RATE; o[i] = (Math.sin(p) + 0.2 * Math.sin(p * 2)) * Math.min(1, t * 700) * Math.exp(-t / 0.017); p += TAU * (390 + 620 * Math.min(1, t / 0.035)) / RATE; }
    strike(o, 601, 1500, 0.12, 0.003); yield; return [o];
  } },
  // Vuurpijl die omhoog sist en onderweg een beetje fluit.
  fizz: { *make() {
    const L = silence(1.15), R = silence(1.15), rise = (t: number) => clamp(t / 1.05, 0, 1), env = (t: number) => Math.min(1, t / 0.05) * (1 - rise(t) ** 2.2);
    const o = silence(1.15); yield* reed(o, (t) => [520 + 900 * rise(t) ** 0.7 + 26 * Math.sin(TAU * 17 * t), 0.12, env(t) * (0.75 + 0.25 * Math.sin(TAU * 23 * t))]);
    for (const [k, out] of [L, R].entries()) {
      const s = hiss(1.15, 611 + k, env); let low = 0, band = 0;
      for (let i = 0; i < s.length; i++) { const c = 2 * Math.sin(Math.PI * (1100 + 2100 * rise(i / RATE)) / RATE); low += c * band; band += c * (s[i] - low - 0.8 * band); out[i] = band * 0.8 + o[i] * 0.2; }
      yield;
    }
    return [L, R].map((x) => filter(x, 'low', 5000, 0.6));
  } },
  // Knal in de lucht: de dreun, de weerkaatsing tegen de berg en een regen van knettertjes.
  boom: { *make() {
    const L = silence(2.6), R = silence(2.6), r = random(621);
    for (const [k, o] of [L, R].entries()) { skin(o, 54, 0.9, 1, 0.17, 0.05); add(o, filter(hiss(0.9, 622 + k, (t) => Math.min(1, t * 600) * Math.exp(-t / 0.1)), 'low', 950, 0.6), 1.5); add(o, filter(hiss(1.2, 624 + k, (t) => Math.min(1, t * 12) * Math.exp(-t / 0.3)), 'low', 420, 0.6), 0.9, Math.round((0.19 + k * 0.03) * RATE)); yield; }
    for (let i = 0; i < 70; i++) { const x = r(), at = 0.22 + x ** 1.3 * 1.7, side = r(), tick = filter(hiss(0.012, 640 + i, (t) => Math.exp(-t / 0.0018)), 'band', 1800 + r() * 2600, 1.2), g = 2.6 * (1 - x) ** 1.2 * (0.3 + r() * 0.7), from = Math.round(at * RATE); add(L, tick, g * (1 - side), from); add(R, tick, g * side, from); }
    yield; return [L, R].map((x) => filter(x, 'low', 6000, 0.6));
  } },
  // Roffel op de kleine trom, als lus: elke slag net even anders.
  roffel: { loop: true, *make() {
    const n = 1, L = silence(n), R = silence(n), r = random(711);
    for (let i = 0; i < 27; i++) {
      const o = hiss(0.12, 712 + i, (t) => Math.min(1, t * 900) * Math.exp(-t / 0.02)); filter(o, 'band', 2300 + r() * 500, 0.5); skin(o, 188 + r() * 10, 0.2, 0.55, 0.035);
      const at = Math.round((i / 27 + (r() - 0.5) * 0.006 + 1) * n * RATE), g = (i % 2 ? 0.82 : 1) * (0.85 + r() * 0.3); wrap(L, o, g * (i % 2 ? 0.75 : 1), at); wrap(R, o, g * (i % 2 ? 1 : 0.75), at);
      if (i % 6 === 5) yield;
    }
    return [L, R].map((x) => around(x, (y) => filter(y, 'low', 5600, 0.6)));
  } },
  // Grote bladeren die langs elkaar schuiven.
  leaves: { level: 0.8, *make() {
    const L = silence(0.7), R = silence(0.7), r = random(741);
    for (let i = 0; i < 26; i++) { const at = (i + r()) * 0.018, side = r(), g = Math.sin(Math.PI * clamp(at / 0.5, 0.12, 0.94)) * (0.5 + r()), leaf = filter(hiss(0.16, 742 + i, (t) => Math.min(1, t * 90) * Math.exp(-t / 0.028)), 'band', 1500 + r() * 2600, 0.9), from = Math.round(at * RATE); add(L, leaf, g * (1 - side), from); add(R, leaf, g * side, from); }
    yield; return [L, R].map((x) => filter(x, 'low', 5600, 0.6));
  } },
  // Lange stoomwolk die het beeld vult.
  steam: { level: 0.8, *make() {
    const make = (seed: number) => { const o = hiss(1, seed, (t) => line([[0, 0], [0.09, 1], [0.3, 0.7], [1, 0]], t)); return filter(filter(o, 'band', 1900, 0.4), 'low', 5000, 0.6); };
    const L = make(781); yield; return [L, make(782)];
  } },
  // Hout en touw van een bord dat aan twee kettingen valt en uitzwaait.
  sign: { *make() {
    const o = silence(0.6); skin(o, 128, 0.3, 1, 0.045); ring(o, 283, 0.5, 0.03); ring(o, 471, 0.3, 0.02); strike(o, 791, 820, 0.7, 0.006);
    for (const [i, t] of [0.05, 0.085, 0.14, 0.23, 0.34].entries()) { const from = Math.round(t * RATE), g = 0.24 * 0.72 ** i; ring(o, 2010 + i * 90, g, 0.02, from); ring(o, 3120 - i * 70, g * 0.7, 0.014, from); }
    yield; return [filter(o, 'low', 5200), spread(o, 60)];
  } },
} satisfies Record<string, Recipe>;
