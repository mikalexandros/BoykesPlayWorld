import { Vector3 } from 'three';
import { clamp } from '../../core/noise';

/** Stuurpunten van een route, in vaarrichting. */
export type Knots = readonly (readonly [x: number, z: number])[];
const FINE = 40, STEP = 0.25;

/**
 * Een gesloten route, gemeten in afstand vanaf het eerste stuurpunt. Een B-spline loopt niet precies door zijn stuurpunten,
 * maar elke bocht begint en eindigt vloeiend: niets dat hem volgt, schokt.
 */
export class Route {
  readonly length: number;
  private readonly way: Float32Array;
  constructor(knots: Knots) {
    const n = knots.length, raw: [number, number][] = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < FINE; k++) {
      const t = k / FINE, w = [(1 - t) ** 3, 3 * t ** 3 - 6 * t * t + 4, -3 * t ** 3 + 3 * t * t + 3 * t + 1, t ** 3], p = [0, 1].map((a) => w.reduce((sum, v, j) => sum + v * knots[(i + j - 1 + n) % n][a], 0) / 6);
      raw.push([p[0], p[1]]);
    }
    raw.push(raw[0]);
    const far = [0]; for (let i = 1; i < raw.length; i++) far.push(far[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    this.length = far[far.length - 1];
    const count = Math.ceil(this.length / STEP); this.way = new Float32Array((count + 1) * 2);
    for (let i = 0, j = 0; i <= count; i++) {
      const at = i / count * this.length; while (j < far.length - 2 && far[j + 1] < at) j++;
      const k = (at - far[j]) / (far[j + 1] - far[j]); for (const a of [0, 1]) this.way[i * 2 + a] = raw[j][a] + (raw[j + 1][a] - raw[j][a]) * k;
    }
  }
  /** Afstand binnen één ronde. */
  wrap(at: number) { return ((at % this.length) + this.length) % this.length; }
  /** Plek op de lijn, op y = 0. `at` mag ook negatief zijn of verder dan een ronde. */
  spot(at: number, out = new Vector3()): Vector3 {
    const { way } = this, u = this.wrap(at) / this.length * (way.length / 2 - 1), i = Math.floor(u) * 2, k = u - i / 2, j = i + 2 < way.length ? i + 2 : 2;
    return out.set(way[i] + (way[j] - way[i]) * k, 0, way[i + 1] + (way[j + 1] - way[i + 1]) * k);
  }
  /** Vaarrichting als yaw: 0 kijkt naar +z. */
  yaw(at: number) { const a = this.spot(at - 0.4, A), b = this.spot(at + 0.4, B); return Math.atan2(b.x - a.x, b.z - a.z); }
  /** Afstand waarop de lijn het dichtst bij (x, z) komt, en hoe ver dat is. */
  nearest(x: number, z: number): { at: number; away: number } {
    let at = 0, away = Infinity; const { way } = this, n = way.length / 2 - 1;
    for (let i = 0; i < n; i++) { const d = Math.hypot(way[i * 2] - x, way[i * 2 + 1] - z); if (d < away) { away = d; at = i / n * this.length; } }
    return { at, away };
  }
}
const A = new Vector3(), B = new Vector3();

/** Vaart van iets dat over `left` eenheden stil wil staan: trekt rustig op, houdt `max` aan en remt op tijd. */
export const pace = (speed: number, left: number, max: number, pull: number, brake: number, dt: number) =>
  clamp(Math.min(max, Math.sqrt(2 * brake * Math.max(0, left)) + 0.02), speed - brake * 1.3 * dt, speed + pull * dt);
