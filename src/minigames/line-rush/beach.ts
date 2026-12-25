import { Color, type PerspectiveCamera } from 'three';
import { BLUE, bowl, crate, IRON, RED, shade, WHITE, WOOD } from '../../world/props';
import { V } from '../../world/sculpt';
import type { Joiner } from '../../world/stationKit';
import { Plein } from '../plein';

/** Straal van het veld op het dienblad, in de maat van het plein. */
export const DISH = 6;
const FLOOR = -0.75, NAVY = 0x1c5d93, TONE = { white: new Color(WHITE), red: new Color(RED) };

/** Wit emaille met een blauwe rand. */
function dish(j: Joiner) {
  j.turned([[6.55, 0.24], [6.42, 0.2], [6.2, 0.02], [6.12, -0.03], [0, -0.03]], [WHITE], {}, 96);
  j.turned([[6.73, 0.14], [6.72, 0.22], [6.62, 0.26], [6.53, 0.235]], [BLUE], {}, 96);
  j.turned([[6.2, -0.7], [6.3, -0.6], [6.6, -0.05], [6.73, 0.14]], [NAVY], {}, 96);
}
/** Aan weerskanten een handvat. */
function grips(j: Joiner) {
  for (const s of [-1, 1]) {
    j.tube((t) => { const a = (t - 0.5) * Math.PI; return V(s * (6.55 + Math.cos(a) * 0.85), 0.05 + Math.cos(a) * 0.12, Math.sin(a) * 1.25); }, () => 0.15, () => TONE.white, 24, 8);
    j.tube((t) => V(s * (7.36 + Math.cos((t - 0.5) * 2) * 0.05), 0.17, (t - 0.5) * 1.3), () => 0.21, () => TONE.red, 6, 9);
  }
}

/** Parasol in acht banen. */
function parasol(j: Joiner, x: number, z: number, r: number, high: number, a = RED, b = WHITE, tilt = 0.12) {
  j.at({ x, y: FLOOR, z }, () => {
    j.turned([[0.07, 0], [0.07, high]], IRON, {}, 8);
    j.at({ y: high, rx: tilt }, () => {
      const n = 10;
      for (let i = 0; i < n; i++) { const c = new Color(i % 2 ? b : a), t = (k: number) => (i + k) / n * Math.PI * 2; const p = (k: number, f: number, y: number) => V(Math.cos(t(k)) * r * f, y, Math.sin(t(k)) * r * f), nr = (k: number) => V(Math.cos(t(k)) * 0.55, 1, Math.sin(t(k)) * 0.55).normalize();
        const top = j.vertex(V(0, 0.75, 0), V(0, 1, 0), c), m = [0, 0.5, 1].map((k) => j.vertex(p(k, 0.55, 0.42), nr(k), c)), e = [0, 0.5, 1].map((k) => j.vertex(p(k, k === 0.5 ? 0.96 : 1, k === 0.5 ? -0.12 : -0.06), nr(k), c));
        for (let q = 0; q < 2; q++) { j.triangle(top, m[q], m[q + 1]); j.triangle(m[q], e[q], m[q + 1]); j.triangle(m[q + 1], e[q], e[q + 1]); } }
      j.turned([[0.12, 0.7], [0.14, 0.82], [0, 0.95]], b, {}, 10);
    });
  });
}
/** Strandlaken met banen. */
function towel(j: Joiner, x: number, z: number, ry: number, a = BLUE) { j.at({ x, y: FLOOR + 0.03, z, ry }, () => { for (let i = 0; i < 7; i++) j.block(1.7, 0.06, 0.46, i % 2 ? a : WHITE, { z: (i - 3) * 0.45 }, 0.02); }); }

/** Het strand om het dienblad heen: het midden is van het spel, het leven zit aan de randen. */
export function layTable(camera: PerspectiveCamera) {
  const p = new Plein(camera, FLOOR, 'p.x*.62-p.y*.78+11.6');
  const handles = p.build(grips);
  p.build((j) => {
    dish(j);
    parasol(j, 11.4, -2.6, 2.1, 2.6); towel(j, 10.6, -0.9, 0.25);
    crate(j, { x: -9.6, y: FLOOR, z: -1.9, ry: 0.3 }, { w: 1.3, h: 0.8, d: 1, hex: WOOD }); bowl(j, { x: -9.6, y: FLOOR + 0.8, z: -1.9 }, 0.42, WHITE, shade(BLUE, 1));
  });
  p.palm(-13.2, -3.4, 5, 0.7, 3); p.palm(14.6, 6.2, 5.4, -0.8, 5); p.bush(13.2, 5.4, 4, 0.9);
  p.palm(-6.4, -12.6, 5, 0.5, 8); p.bush(6.6, -10.4, 6); p.palm(7.8, 14.4, 5, -0.5, 9);
  p.fan('kokko', -9.3, 1.1, { hat: 'strohoed' }); p.fan('krab', -9.2, 3.8); p.fan('kokko', 9.4, 2.3, { hat: 'pet', look: 1 }); p.fan('pinguin', 10.6, 4.5, { look: 1 });
  p.fan('kokko', -3, -9.6, { hat: 'strohoed', look: 2 }); p.fan('pinguin', 2.6, -9.8); p.fan('krab', 2.2, 10.4); p.fan('kokko', 4.6, 10.6, { hat: 'pet' });
  return { plein: p, handles };
}
