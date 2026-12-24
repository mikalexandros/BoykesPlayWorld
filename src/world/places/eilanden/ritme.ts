/** Eigen ritme van een tafereel: een ronde van `cycle` seconden. Wat gebeurde terwijl niemand keek, haalt hij niet in. */
export class Rhythm {
  now = 0; private from = 0;
  constructor(private readonly cycle: number, private readonly shift = 0) {}
  tick(time: number) { const t = (time + this.shift) % this.cycle; this.from = t < this.now || t - this.now > 0.4 ? t : this.now; this.now = t; return t; }
  /** Eén beeld lang waar, op het moment dat `at` voorbijkomt. */
  hit(at: number) { return this.from < at && this.now >= at; }
}
export type Keys = readonly (readonly [at: number, value: number])[];
/** Loopt langs [moment, waarde], met een zachte start en stop bij elke stand. */
export function along(keys: Keys, t: number): number {
  let i = 0; while (i < keys.length - 1 && keys[i + 1][0] <= t) i++;
  const [a, v] = keys[i], next = keys[i + 1]; if (!next || t <= a) return v;
  const k = (t - a) / (next[0] - a); return v + (next[1] - v) * k * k * (3 - 2 * k);
}
