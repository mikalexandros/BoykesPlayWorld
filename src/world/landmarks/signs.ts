import { Color } from 'three';
import type { Region } from '../../game/board';
import { BLUE, board, IRON, post, shade, STONE, WHITE, YELLOW } from '../props';
import { V } from '../sculpt';
import { disc, rounded, type Fit, type Joiner } from '../stationKit';
import type { Letters } from './letters';

/** Kleuren van de twee wegen bij een splitsing: de hoofdweg en de zijweg. */
const WAYS = [0xff8a1f, 0x17b8b0], WOOD = 0xb07a50;

/** Stationsbord met de naam van een streek, en daarboven op de hoek het lijnmerk dat ook op de vakjes staat. */
export function nameSign(j: Joiner, letters: Letters, f: Fit, region: Region, name: string) {
  const w = 3.3, h = 0.84, at: Fit = { y: 1.42, rz: 0.02 }, round: Fit = { x: -w / 2 + 0.12, y: 0.2, z: 0.1, rz: 0.06 };
  for (const s of [-1, 1]) j.at(f, () => { post(j, 1.72, { x: s * 1.12, z: -0.16 }, 0.1); j.turned([[0.09, 1.7], [0.15, 1.78], [0.12, 1.9], [0, 1.94]], YELLOW, { x: s * 1.12, z: -0.16 }, 10); });
  j.at(f, () => { board(j, at, w, h, BLUE, 0.16); j.at(at, () => { j.slab(disc(0.56, 26), 0.2, WHITE, round, 0.05); }); });
  letters.put(name, rounded(w - 0.66, h - 0.16, 0.1), f, at, { x: 0.24, z: 0.092 }); letters.put(region, disc(0.48, 26), f, at, round, { z: 0.106 });
}

/** Pijlplank: de punt wijst naar rechts, of gespiegeld naar links. */
const arrow = (w: number, h: number, side: number) => { const line = [[-w / 2, -h / 2], [w / 2 - h * 0.44, -h / 2], [w / 2, 0], [w / 2 - h * 0.44, h / 2], [-w / 2, h / 2]] as const; return side > 0 ? line : line.map(([x, y]) => [-x, y] as const).reverse(); };

/** Wegwijzer bij een splitsing. Elke plank wijst op het scherm echt de kant van zijn weg op. `ways`: naam en richting (x naar rechts, y omhoog in beeld). */
export function signpost(j: Joiner, letters: Letters, f: Fit, ways: readonly { name: string; x: number; y: number }[]) {
  const w = 2.5, h = 0.6, nut = new Color(0x8a5733);
  j.at(f, () => {
    j.turned([[0.24, -0.1], [0.19, 0.3], [0.15, 2.72], [0.12, 2.78]], [shade(WOOD, 0.84), WOOD, WOOD], {}, 10);
    for (const [x, z, r] of [[-0.24, 0.12, 0.2], [0.2, 0.17, 0.24], [0.05, -0.24, 0.22]]) j.blob(V(x, 0.05, z), [r, r * 0.8, r], () => new Color(STONE), { n: 5, m: 8 });
    // Een kokosnoot als knop, met een kuif
    j.blob(V(0, 2.96, 0), [0.25, 0.24, 0.25], () => nut, { n: 7, m: 12 });
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5; j.blade(V(0, 3.14, 0), V(Math.cos(a), 1.3, Math.sin(a)), V(0, 1, 0), 0.42, 0.13, () => new Color(0x4fae4a), { n: 3, bend: -1.5, sway: 0.03 }); }
  });
  ways.forEach(({ name, x, y }, i) => {
    const side = x < 0 ? -1 : 1, at: Fit = { x: side * 0.34, y: 2.36 - i * 0.7, z: 0.2, rz: side * Math.sin(Math.atan2(y, Math.abs(x))) * 0.34, ry: -side * 0.1 };
    j.at(f, () => j.at(at, () => { j.slab(arrow(w, h, side), 0.16, WAYS[i], {}, 0.05); j.slab(arrow(w - 0.16, h - 0.15, side), 0.18, 0xfff6e0, {}, 0.02); j.block(0.16, 0.16, 0.12, IRON, { x: -side * 0.34, z: 0.1 }, 0.04); }));
    letters.put(name, rounded(w - 0.62, h - 0.2, 0.04), f, at, { x: -side * 0.12, z: 0.096 });
  });
}

/** Bordje op een stok, voor een mededeling. */
export function notice(j: Joiner, letters: Letters, f: Fit, name: string) {
  j.at(f, () => { j.block(0.12, 0.9, 0.1, WOOD, { y: 0.4 }, 0.03); j.block(1.12, 0.5, 0.1, WHITE, { y: 0.72, z: 0.06, rz: -0.06 }, 0.04); });
  letters.put(name, rounded(1.02, 0.4, 0.04), f, { y: 0.72, z: 0.116, rz: -0.06 });
}

/** De naamborden staan waar je een streek binnenkomt, aan de kant van het pad waar ze niets verbergen. Bij de grot wijst de wegwijzer al. */
export const NAMES: readonly (readonly [region: Region, x: number, z: number, ry: number])[] = [['jungle', -0.9, 31, 0.12], ['kloof', 47.4, 22.2, -0.22], ['eilanden', -13, -12.4, 0.1], ['top', -47.2, -30.4, -0.2]];
/** Waar bij een splitsing de wegwijzer staat, gerekend vanaf het vakje. */
export const POSTS: Record<string, readonly [dx: number, dz: number]> = { lagune: [-2, -2], boomtoppen: [2, -2], richel: [3.4, -1.2], rif: [-0.6, -3.1] };
