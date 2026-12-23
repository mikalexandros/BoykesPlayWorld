import type { Work } from './synth';

/** Seconden galm, en de eerste weerkaatsingen: [tijdstip, sterkte]. */
const SECONDS = 1.15, WALLS = [[0.011, 0.8], [0.019, -0.64], [0.027, 0.54], [0.041, 0.42]] as const;

/** Weerklank van een open strandpaviljoen: korte houten weerkaatsingen en een staart die steeds doffer wordt. */
export function* hall(rate: number): Work {
  const n = Math.ceil(rate * SECONDS), out = [new Float32Array(n), new Float32Array(n)];
  let seed = 7; const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
  for (const [side, o] of out.entries()) {
    let y = 0;
    for (let i = Math.floor(rate * 0.014); i < n; i++) {
      const t = i / rate, open = 0.54 * Math.exp(-t / 0.38) + 0.07;
      y += (noise() - y) * open; o[i] = y * Math.exp(-t / 0.27) * Math.min(1, (t - 0.014) * 60) * Math.min(1, (SECONDS - t) * 6) / Math.sqrt(open);
      if (i % 16384 === 0) yield;
    }
    for (const [t, g] of WALLS) o[Math.floor(rate * (t * (1 + side * 0.06)))] += g;
  }
  return out;
}
