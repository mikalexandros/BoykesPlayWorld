import { Color, Vector3 } from 'three';
import { TAU, V } from '../../sculpt';
import { Joiner } from '../../stationKit';

/** Gebogen oppervlak: `s` van begin naar eind, `a` rondom (in radialen). Van buiten gezien loopt `a` tegen de klok in als `s` naar je toe komt. */
export type Skin = (s: number, a: number) => Vector3;
export type Tint = Color | ((s: number, a: number, p: Vector3) => Color);
/** Doorsnede van een lijf: plek langs z, hoogte van het hart, halve breedte, en hoe ver het omhoog en omlaag gaat. */
export type Rib = readonly [z: number, y: number, wide: number, up: number, down: number];

const smooth = (a: number, b: number, c: number, d: number, t: number) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
/** Vloeiende lijn door een rij waarden, `t` van 0 tot 1. */
export function glide(row: readonly number[], t: number) {
  const x = Math.min(1, Math.max(0, t)) * (row.length - 1), i = Math.min(row.length - 2, Math.floor(x)), at = (k: number) => row[Math.min(row.length - 1, Math.max(0, k))];
  return smooth(at(i - 1), at(i), at(i + 1), at(i + 2), x - i);
}
/** Lijf dat door een rij doorsneden loopt, met een spitse of juist hoekige rondheid (`square` 2 = ellips). */
export const loft = (ribs: readonly Rib[], square = 2.3): Skin => {
  const [z, y, w, u, d] = [0, 1, 2, 3, 4].map((k) => ribs.map((r) => r[k]));
  return (s, a) => {
    const c = Math.cos(a), n = Math.sin(a), k = (Math.abs(c) ** square + Math.abs(n) ** square) ** (-1 / square);
    return V(Math.max(0, glide(w, s)) * c * k, glide(y, s) + Math.max(0, glide(n > 0 ? u : d, s)) * n * k, glide(z, s));
  };
};

/** Boetseerbank voor grote lijven: een huid uit een formule, met dikke platen die er precies overheen liggen. */
export class Shaper extends Joiner {
  /** Wordt bij elk punt gevraagd en als `sway` bewaard. Een lijf dat zelf beweegt, zet hier in welk lichaamsdeel het punt zit en hoe ver erin. */
  limb: ((p: Vector3) => number) | null = null;
  override vertex(p: Vector3, n: Vector3, c: Color, sway = 0) { return super.vertex(p, n, c, this.limb ? this.limb(p) : sway); }

  private facing(skin: Skin, s: number, a: number, side: number) {
    const e = 0.004, k = Math.min(1 - e, Math.max(e, s)), n = skin(k, a + e * 3).sub(skin(k, a - e * 3)).cross(skin(k + e, a).sub(skin(k - e, a)));
    return n.lengthSq() < 1e-14 ? V(0, side, 0) : n.normalize().multiplyScalar(side);
  }
  /** Huid van `n` bij `m` vakken. `side` = -1 als de buitenkant aan de andere kant zit. Met `arc` alleen dat deel van de omtrek: twee stukken naast elkaar geven een strakke kleurgrens. */
  skin(skin: Skin, n: number, m: number, tint: Tint, { side = 1, from = 0, to = 1, arc }: { side?: number; from?: number; to?: number; arc?: readonly [number, number] } = {}) {
    const [a0, a1] = arc ?? [0, TAU]; let last: number[] = [];
    for (let i = 0; i <= n; i++) {
      const s = from + (to - from) * i / n, row = Array.from({ length: arc ? m + 1 : m }, (_, j) => { const a = a0 + (a1 - a0) * j / m, p = skin(s, a); return this.vertex(p, this.facing(skin, s, a, side), tint instanceof Color ? tint : tint(s, a, p)); });
      if (i) for (let j = 0; j < m; j++) { const k = (j + 1) % row.length; this.triangle(last[j], row[j], last[k]); this.triangle(last[k], row[j], row[k]); }
      last = row;
    }
  }
  /** Dikke plaat op een huid, midden op (s, a) en `ds` bij `da` groot. `square` 2 = rond, hoger = steeds hoekiger; `turn` draait hem. */
  plate(skin: Skin, s: number, a: number, ds: number, da: number, h: number, color: Color, { side = 1, square = 3.4, m = 20, turn = 0, taper = 0 }: { side?: number; square?: number; m?: number; turn?: number; /** Hoeveel smaller de kant van de kleinste `s` is. */ taper?: number } = {}) {
    const low = color.clone().multiplyScalar(0.8), rings = [[0, 1.04], [0.55, 1.02], [0.8, 0.97], [0.93, 0.74], [1, 0.25], [1.03, -0.3]] as const, c = Math.cos(turn), n = Math.sin(turn), up = V(0, 0, 0);
    let last: number[] = [];
    rings.forEach(([r, k], i) => {
      const row = Array.from({ length: i ? m : 1 }, (_, j) => {
        const f = j / m * TAU, x = Math.cos(f), y = Math.sin(f), g = r * (Math.abs(x) ** square + Math.abs(y) ** square) ** (-1 / square), u = (x * c - y * n) * g, v = (x * n + y * c) * g * (1 + taper * u), S = s + u * ds, A = a + v * da;
        const p = skin(S, A), q = this.facing(skin, S, A, side);
        // De rand rondt af: daar wijst de normaal steeds verder naar buiten.
        const tilt = Math.max(0, (r - 0.7) / 0.3); if (tilt) up.copy(p).sub(skin(s, a)).addScaledVector(q, -p.clone().sub(skin(s, a)).dot(q)).normalize();
        return this.vertex(p.addScaledVector(q, h * k), q.multiplyScalar(1 - tilt * 0.75).addScaledVector(up, tilt).normalize(), k < 0.5 ? low : color);
      });
      if (i === 1) row.forEach((q, j) => this.triangle(last[0], q, row[(j + 1) % m])); else if (i) row.forEach((q, j) => { const t = (j + 1) % m; this.triangle(last[j], q, last[t]); this.triangle(last[t], q, row[t]); });
      last = row;
    });
  }
}
