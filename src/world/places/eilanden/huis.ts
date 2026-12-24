import { Color } from 'three';
import { CREAM, house, IRON, PILE, shade, WHITE, YELLOW, type HouseLook } from '../../props';
import { V } from '../../sculpt';
import { disc, type Fit, type Joiner } from '../../stationKit';

/** Kleuren van de Stroomeilanden: kobalt en wit, met koraal als enige warme vlek. */
export const COBALT = 0x2b57c9, CORAL = 0xff7f4d, CHALK = 0xf1e3c4, CHALK_LOW = 0xcdb58c, MINT = 0x6fd59a, SHORE = 0xfff1cf, LEAF = 0x3fae49;

export interface Cottage extends HouseLook { /** Luiken naast het raam, een lantaarn bij de deur, en een reddingsboei aan de zijgevel. */ shutters?: boolean; buoy?: 1 | -1 }
/** Vissershuisje: wit met een kobalten dak, windveren langs de gevel, luiken en een lantaarn. Geeft de plek terug waar de rook uitkomt. */
export function cottage(j: Joiner, lit: Joiner, f: Fit, { w = 2.2, d = 1.9, h = 1.8, roof = COBALT, walls = WHITE, trim = roof === COBALT ? shade(COBALT, 0.8) : COBALT, door = CORAL, side = -1, peak = w * 0.6, shutters = true, buoy, ...more }: Cottage = {}): Fit {
  const smoke = house(j, lit, f, { w, d, h, roof, walls, trim, door, side, peak, ...more }), half = w * 0.54 + 0.24, slope = Math.atan2(peak, half), z = d * 0.53 + 0.1;
  j.at(f, () => {
    // Windveren: twee dikke witte planken die de gevel aftekenen
    for (const s of [-1, 1]) j.block(Math.hypot(peak, half) * 0.98, 0.24, 0.13, walls === WHITE ? CREAM : WHITE, { x: s * half * 0.5, y: h + 0.08 + peak * 0.5, z: d * 0.5 + 0.27, rz: -s * slope }, 0.045);
    if (shutters && side) for (const s of [-1, 1]) j.block(0.26, 0.68, 0.1, trim, { x: -side * w * 0.22 + s * 0.47, y: 1.02, z }, 0.035);
    const x = side * w * 0.25 + (side || 1) * 0.5;
    j.block(0.09, 0.09, 0.3, IRON, { x, y: 1.5, z: z + 0.08 }, 0.03); j.block(0.2, 0.06, 0.2, IRON, { x, y: 1.42, z: z + 0.2 }, 0.02);
    if (buoy) j.at({ x: buoy * w * 0.53, y: 1.05, z: -0.05, ry: buoy * Math.PI / 2 }, () => { const red = new Color(CORAL), white = new Color(WHITE); j.tube((t) => V(Math.cos(t * 6.2832) * 0.36, Math.sin(t * 6.2832) * 0.36, 0.03), () => 0.11, (t) => (Math.floor(t * 8 + 0.5) % 2 ? red : white), 24, 8); });
  });
  lit.at(f, () => lit.turned([[0.07, -0.26], [0.11, -0.2], [0.11, -0.06], [0.06, 0]], YELLOW, { x: side * w * 0.25 + (side || 1) * 0.5, y: 1.4, z: z + 0.2 }, 9));
  return smoke;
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
/** Afgeknotte paal in zee, met een kraag die net onder water wijder wordt: daar komt het schuim tegenaan. */
export const stilt = (j: Joiner, f: Fit, top: number, r = 0.2) => j.turned([[r, top], [r * 1.04, top * 0.4], [r * 1.12, 0.03], [r * 1.3, -0.05], [r * 2.6, -0.5]], [PILE, PILE, shade(PILE, 0.8), shade(PILE, 0.7), shade(PILE, 0.7)], f, 12);
export const knob = (j: Joiner, f: Fit, r: number, hex: number) => j.slab(disc(r, 14), r * 0.6, hex, f, r * 0.2);
