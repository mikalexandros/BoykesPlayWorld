import type { Work } from './synth';

/** Weerkaatsingen van een ruimte, als twee kanalen op `rate`. */
interface Room { seconds: number; /** Tijd tot 37%, vooraan en achteraan. */ tail: [number, number]; /** Hoe snel de galm doffer wordt. */ open: [number, number, number]; delay: number; walls: [at: number, gain: number][] }
const ROOMS = {
  /** Open strandpaviljoen: korte houten weerkaatsingen en een staart die steeds doffer wordt. */
  hal: { seconds: 1.5, tail: [0.27, 0.27], open: [0.54, 0.38, 0.07], delay: 0.014, walls: [[0.011, 0.5], [0.019, -0.4], [0.027, 0.34], [0.041, 0.26]] },
  /** Kristalgrot: even stil, dan verre wanden, dan een lange koele staart. */
  grot: { seconds: 3.8, tail: [0.42, 1.05], open: [0.42, 1.1, 0.1], delay: 0.03, walls: [[0.031, 0.45], [0.053, -0.38], [0.079, 0.34], [0.117, -0.3], [0.171, 0.26], [0.233, -0.2]] },
} satisfies Record<string, Room>;
export type RoomName = keyof typeof ROOMS;

export function* echoes(name: RoomName, rate: number): Work {
  const { seconds, tail, open, delay, walls }: Room = ROOMS[name], n = Math.ceil(rate * seconds), out = [new Float32Array(n), new Float32Array(n)];
  let seed = 7; const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
  for (const [ch, o] of out.entries()) {
    let y = 0;
    for (let i = Math.floor(rate * delay); i < n; i++) {
      const t = i / rate, a = open[0] * Math.exp(-t / open[1]) + open[2];
      y += (noise() - y) * a;
      o[i] = y * (0.72 * Math.exp(-t / tail[0]) + 0.28 * Math.exp(-t / tail[1])) * Math.min(1, (t - delay) * 60) * Math.min(1, (seconds - t) * 8) / Math.sqrt(a);
      if (i % 16384 === 0) yield;
    }
    for (const [t, g] of walls) o[Math.floor(rate * (t * (1 + ch * 0.06)))] += g * 1.6;
  }
  return out;
}
