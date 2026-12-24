import { Color } from 'three';
import { CREAM, house, IRON, PILE, PLANK, shade, WHITE, WOOD, YELLOW, type HouseLook } from '../../props';
import { V } from '../../sculpt';
import { rounded, type Fit, type Joiner } from '../../stationKit';

/** Kleuren van de Stroomeilanden: kobalt en wit, met koraal als enige warme vlek. */
export const COBALT = 0x2b57c9, CORAL = 0xff7f4d, CHALK = 0xf1e3c4, CHALK_LOW = 0xcdb58c, MINT = 0x6fd59a, SHORE = 0xfff1cf, LEAF = 0x3fae49;

const BLOOMS = [new Color(CORAL), new Color(YELLOW)];

export interface Cottage extends HouseLook { /** Reddingsboei aan de linker- of rechtergevel (van voren gezien -1 of 1). */ buoy?: 1 | -1; /** Tweede verdieping met een eigen raam en een bloembak. */ upstairs?: boolean }
/** Vissershuisje: wit met een kobalten dak, windveren langs de gevel, luiken en een lantaarn. Geeft terug waar de rook uitkomt en waar het licht brandt. */
export function cottage(j: Joiner, lit: Joiner, f: Fit, { w = 2.2, d = 1.9, h = 1.8, roof = COBALT, walls = WHITE, trim = roof === COBALT ? shade(COBALT, 0.8) : COBALT, door = CORAL, side = -1, peak = w * 0.6, buoy, upstairs = false, ...more }: Cottage = {}): { smoke: Fit; lamp: Fit } {
  const smoke = house(j, lit, f, { w, d, h, roof, walls, trim, door, side, peak, ...more }), half = w * 0.54 + 0.24, slope = Math.atan2(peak, half), z = d * 0.53 + 0.1, lamp = { x: side * w * 0.25 + (side || 1) * 0.5, y: 1.4, z: z + 0.2 };
  j.at(f, () => {
    // Windveren: twee dikke witte planken die de gevel aftekenen
    for (const s of [-1, 1]) j.block(Math.hypot(peak, half) * 0.98, 0.24, 0.13, walls === WHITE ? CREAM : WHITE, { x: s * half * 0.5, y: h + 0.08 + peak * 0.5, z: d * 0.5 + 0.27, rz: -s * slope }, 0.045);
    const shutters = (x: number, y: number) => { for (const s of [-1, 1]) j.block(0.26, 0.68, 0.1, trim, { x: x + s * 0.47, y, z }, 0.035); };
    if (side) shutters(-side * w * 0.22, 1.02);
    if (upstairs) {
      const y = 2.5; shutters(0, y); j.block(0.66, 0.66, 0.12, trim, { y, z: z - 0.06 }, 0.05); j.block(0.07, 0.48, 0.06, trim, { y, z: z + 0.04 }, 0.02);
      j.block(0.86, 0.24, 0.3, WOOD, { y: y - 0.46, z: z + 0.1 }, 0.05); for (let i = 0; i < 4; i++) j.blob(V(-0.3 + i * 0.2, y - 0.3 + (i % 2) * 0.03, z + 0.12), 0.13, () => BLOOMS[i % 2], { n: 5, m: 7 });
    }
    j.block(0.09, 0.09, 0.3, IRON, { ...lamp, y: 1.5, z: z + 0.08 }, 0.03); j.block(0.2, 0.06, 0.2, IRON, { ...lamp, y: 1.42 }, 0.02);
    if (buoy) j.at({ x: buoy * w * 0.53, y: 1.05, z: -0.05, ry: buoy * Math.PI / 2 }, () => { const red = new Color(CORAL), white = new Color(WHITE); j.tube((t) => V(Math.cos(t * 6.2832) * 0.36, Math.sin(t * 6.2832) * 0.36, 0.03), () => 0.11, (t) => (Math.floor(t * 8 + 0.5) % 2 ? red : white), 24, 8); });
  });
  if (upstairs) lit.at(f, () => lit.slab(rounded(0.46, 0.46, 0.08), 0.1, 0xffe9a8, { y: 2.5, z: z - 0.03 }, 0.02));
  lit.at(f, () => lit.turned([[0.07, -0.26], [0.11, -0.2], [0.11, -0.06], [0.06, 0]], YELLOW, lamp, 9));
  return { smoke, lamp };
}

/** Kleine dikke palm met een kromme stam; `lean` = hoe ver hij over helt. */
export function palmlet(j: Joiner, f: Fit, h = 2.6, lean = 0.6, n = 7) {
  const bark = [new Color(0xc98f58), new Color(0xa96f42)], leaf = new Color(LEAF), tip = new Color(0x8fd957), nut = new Color(0x8a4f2c), top = V(lean, h, 0);
  j.at(f, () => {
    j.tube((t) => V(lean * t * t, h * t, 0), (t) => 0.2 - 0.07 * t + (Math.round(t * 12) % 2 ? 0.022 : 0), (t) => bark[Math.round(t * 12) % 2], 12, 8, (_, t) => t * t * 0.05);
    for (let i = 0; i < n; i++) { const a = (i + 0.3 * (i % 2)) / n * Math.PI * 2, d = V(Math.cos(a), 0.62 - 0.22 * (i % 2), Math.sin(a)); j.blade(top, d, V(0, 1, 0), 1.35 + 0.18 * (i % 3), 0.34, (t) => leaf.clone().lerp(tip, t * t), { n: 5, bend: -1.75, cup: 0.42, round: 0.42, taper: 0.1, sway: (_, t) => 0.05 + t * 0.1 }); }
    for (let i = 0; i < 3; i++) j.blob(V(lean + Math.cos(i * 2.1) * 0.19, h - 0.1, Math.sin(i * 2.1) * 0.19), 0.14, () => nut, { n: 5, m: 7, sway: 0.05 });
  });
}
/** Paal in zee tot hoogte `top`, met onder water een kraag waar het schuim tegenaan spoelt. Alleen voor `wet`-materiaal. */
export const stilt = (j: Joiner, f: Fit, top: number, r = 0.17) => j.turned([[r, top], [r * 1.05, top * 0.4], [r * 1.12, 0.04], [r * 1.2, -0.03], [r + 0.42, -0.5]], [PILE, PILE, PILE, shade(PILE, 0.75), shade(PILE, 0.75)], f, 10);

/** Loopplank op palen langs punten [x, z], bovenkant op `y`; elke plank ligt net iets anders. */
export function boardwalk(j: Joiner, points: readonly (readonly [x: number, z: number])[], y: number, wide = 1.3) {
  points.slice(1).forEach(([bx, bz], k) => {
    const [ax, az] = points[k], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 0.44)), ry = Math.atan2(bx - ax, bz - az), at = (d: number, off = 0): Fit => ({ x: ax + (bx - ax) * d / l + Math.cos(ry) * off, z: az + (bz - az) * d / l - Math.sin(ry) * off, ry });
    for (let i = 0; i < n; i++) j.block(wide + ((i * 7 + k) % 3) * 0.07, 0.14, l / n - 0.05, shade(PLANK, [1, 0.94, 1.03, 0.97][(i * 3 + k) % 4]), { ...at((i + 0.5) * l / n, ((i * 5) % 3 - 1) * 0.03), y: y - 0.07, ry: ry + ((i * 11 + k) % 5 - 2) * 0.012 }, 0.035);
    for (const s of [-1, 1]) j.block(0.16, 0.2, l, shade(WOOD, 0.8), { ...at(l / 2, s * wide * 0.36), y: y - 0.23 }, 0.03);
    for (let i = 0, m = Math.max(1, Math.round(l / 2.4)); i < m; i++) for (const s of [-1, 1]) stilt(j, at((i + 0.5) * l / m, s * (wide * 0.5 - 0.02)), y + 0.02, 0.14);
  });
}
