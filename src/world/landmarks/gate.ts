import { Color, Mesh, type Vector3 } from 'three';
import { reducedMotion } from '../../core/settings';
import type { Kit } from '../kit';
import { clay, MAT } from '../materials';
import { BLUE, bunting, deck, IRON, RED, rope, WHITE, WOOD, YELLOW } from '../props';
import { V } from '../sculpt';
import { Joiner, rounded, spot, type Fit } from '../stationKit';
import { globe } from './lantern';
import type { Letters } from './letters';

type Point = [x: number, y: number];
const STEM = 0x5e9a64, LEAF = new Color(STEM), HALF = 3.15, SIGN = { w: 5.3, h: 1.4, rise: 0.62, y: 2.98, z: 0.38 };

/** Bord met een bolle bovenrand en ronde hoeken onder: `h` hoog aan de zijkant, in het midden `rise` hoger. Staat op y = 0. */
function arch(w: number, h: number, rise: number, r: number): Point[] {
  const corner = (x: number, a: number) => Array.from({ length: 5 }, (_, i): Point => [x + Math.cos(a + i / 8 * Math.PI) * r, r + Math.sin(a + i / 8 * Math.PI) * r]);
  return [...corner(w / 2 - r, -Math.PI / 2), ...Array.from({ length: 17 }, (_, i): Point => { const u = 1 - i / 8; return [u * w / 2, h + rise * (1 - u * u)]; }), ...corner(r - w / 2, Math.PI)];
}
/** `n` punten op gelijke afstand langs een gesloten omtrek. */
function spaced(line: readonly Point[], n: number): Point[] {
  const next = (i: number) => line[(i + 1) % line.length], long = line.map(([x, y], i) => Math.hypot(next(i)[0] - x, next(i)[1] - y)), all = long.reduce((a, b) => a + b, 0);
  return Array.from({ length: n }, (_, k) => { let d = k / n * all, i = 0; while (d > long[i]) d -= long[i++]; const t = d / long[i], [x, y] = line[i], [u, v] = next(i); return [x + (u - x) * t, y + (v - y) * t]; });
}

/** Ton met tulpen. */
function tulips(j: Joiner, f: Fit, colors: readonly number[]) {
  j.at(f, () => {
    j.turned([[0.4, 0], [0.5, 0.12], [0.53, 0.44], [0.48, 0.5], [0.42, 0.4], [0, 0.4]], [WHITE, WHITE, WHITE, WHITE, 0x67533b, 0x67533b], {}, 14);
    for (const y of [0.12, 0.36]) j.turned([[0.47, y - 0.05], [0.55, y - 0.03], [0.55, y + 0.03], [0.47, y + 0.05]], RED, {}, 14);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = i ? 0.3 : 0, h = 0.86 + (i * 5 % 3) * 0.09 - r * 0.3;
      j.at({ x: Math.cos(a) * r, z: Math.sin(a) * r, rz: -Math.cos(a) * r * 0.5, rx: Math.sin(a) * r * 0.5 }, () => {
        j.turned([[0.03, 0.35], [0.03, h]], STEM, {}, 5);
        j.turned([[0.05, h - 0.03], [0.13, h + 0.05], [0.15, h + 0.16], [0.1, h + 0.29], [0, h + 0.2]], colors[i % colors.length], {}, 8);
      });
      j.blade(V(Math.cos(a) * r, 0.38, Math.sin(a) * r), V(Math.cos(a + 1) * 0.5, 1, Math.sin(a + 1) * 0.5), V(Math.cos(a + 1), 0, Math.sin(a + 1)), 0.5, 0.08, () => LEAF, { n: 3, flat: true, bend: -0.7, sway: 0.03 });
    }
  });
}

/** Incheckpaal zoals op elk station: wie hier begint, reist eerlijk. */
function checkIn(j: Joiner, lit: Joiner, f: Fit) {
  const head: Fit = { y: 1.16, z: 0.04, rx: -0.5 };
  j.at(f, () => { j.block(0.5, 0.12, 0.42, IRON, { y: 0.06 }, 0.04); j.block(0.36, 1.05, 0.26, YELLOW, { y: 0.6 }, 0.06); j.at(head, () => j.block(0.56, 0.5, 0.18, BLUE, {}, 0.07)); });
  lit.at(f, () => lit.at(head, () => { lit.slab(rounded(0.4, 0.32, 0.06), 0.04, 0x6ebb79, { z: 0.09 }, 0.015); for (const [x, y, l, a] of [[-0.07, -0.03, 0.12, -0.8], [0.05, 0.01, 0.22, 0.85]]) lit.block(l, 0.055, 0.03, WHITE, { x, y, z: 0.125, rz: a }, 0.01); }));
}

/** Kermislampjes die achter elkaar aan lopen, ook overdag. `sway` is hier de plek van het lampje in de rij: niets hieraan waait. */
const RUNNING = clay({
  lamp: true, attributesGLSL: { vertex: 'attribute float sway; varying float vLed;', assign: 'vLed = sway;', fragment: 'varying float vLed;' },
  colorGLSL: 'float led = fract(vLed-uTime*.7), on = smoothstep(0.,.08,led)*(1.-smoothstep(.5,.95,led)); diffuseColor.rgb *= mix(vec3(.62,.40,.22), vec3(1.), on); totalEmissiveRadiance += vec3(.42,.28,.06)*on;',
});

/**
 * De feestpoort bij START: twee kermispalen met een lamp erop, het grote bord vol lampjes, en de reiswijzer eronder.
 * Alles staat rond `f`, met de voorkant naar +z. Geeft terug waar er iemand op de balk achter het bord kan staan.
 */
export function startGate(kit: Kit, j: Joiner, lit: Joiner, letters: Letters, f: Fit): Vector3 {
  const { w, h, rise, y, z } = SIGN, tilt: Fit = { y, z, rz: -0.018 }, led = new Joiner(), warm = new Color(0xe9d2a7);
  lit.at(f, () => j.at(f, () => {
    deck(j, { y: 0.12, z: 0.7 }, 5.4, 2); j.block(1.9, 0.03, 2.04, RED, { y: 0.135, z: 0.7 }, 0.01); for (const s of [-1, 1]) j.block(0.14, 0.035, 2.05, YELLOW, { x: s * 0.84, y: 0.14, z: 0.7 }, 0.01);
    for (const s of [-1, 1]) {
      const at = { x: s * HALF };
      j.block(1.06, 0.34, 1.06, IRON, { ...at, y: 0.12 }, 0.07); j.block(0.86, 0.26, 0.86, WHITE, { ...at, y: 0.4 }, 0.06);
      for (let i = 0; i < 6; i++) { const lo = 0.5 + i * 0.61, r = (k: number) => 0.36 - k * 0.012; j.turned([[r(i), lo], [r(i + 1), lo + 0.61]], i % 2 ? WHITE : RED, at, 16); }
      for (const q of [1.72, 3.55]) j.turned([[0.32, q - 0.12], [0.42, q - 0.05], [0.42, q + 0.05], [0.32, q + 0.12]], YELLOW, at, 16);
      j.turned([[0.28, 4.14], [0.42, 4.2], [0.42, 4.32], [0.26, 4.36]], IRON, at, 16);
      globe(j, lit, { ...at, y: 4.36 }, 1.15);
      tulips(j, { x: s * (HALF + 0.92), z: 0.3, ry: s }, [RED, YELLOW, WHITE]);
    }
    j.block(HALF * 2 - 0.2, 0.36, 0.42, IRON, { y: 3.95 }, 0.07);
    // Het bord: dikke witte rand met lampjes, en daarbinnen het emaille
    j.at(tilt, () => { j.slab(arch(w, h, rise, 0.24), 0.24, WHITE, {}, 0.05); for (const s of [-1, 1]) j.block(0.16, 0.5, 0.36, IRON, { x: s * 1.9, y: h - 0.4, z: -0.24 }, 0.04); });
    const from = V(-HALF, 3.55, 0.1), to = V(HALF, 3.55, 0.1);
    bunting(j, from, to, { sag: 1.2, n: 11, size: 0.9 });
    for (const s of [-1, 1]) { const peg = V(s * (HALF + 1.75), 0.28, -1.1); bunting(j, V(s * HALF, 3.6, -0.1), peg, { sag: 0.35, n: 5, size: 0.9, first: s }); j.block(0.16, 0.6, 0.16, WOOD, { x: peg.x, y: 0.12, z: peg.z, rz: -s * 0.35 }, 0.04); }
    // Reisdoel op een kaartje aan twee touwtjes, net niet recht
    for (const s of [-1, 1]) rope(j, V(s * 1.05, y + 0.08, z), V(s * 1.0, y - 0.3 - s * 0.05, z), 0, 0.03);
    j.block(2.7, 0.56, 0.12, WHITE, { y: y - 0.56, z, rz: -0.05 }, 0.05);
    checkIn(j, lit, { x: 1.95, y: 0.1, z: 1.25, ry: -0.2 });
    // Kistje op de balk, zodat de conducteur eroverheen kan kijken
    j.block(1, 0.44, 0.5, WOOD, { y: 4.34, z: -0.1 }, 0.05);
  }));
  led.at(f, () => led.at(tilt, () => spaced(arch(w - 0.22, h - 0.18, rise, 0.18), 36).forEach(([x, q], i) => led.lathe(V(x, q + 0.1, 0.12), V(0, 0, 1), [[0.09, 0], [0.08, 0.05], [0, 0.09]], () => warm, 7, () => 1, i / 4))));
  const bulbs = new Mesh(led.build(), RUNNING); kit.scene.add(bulbs); kit.animate(() => { bulbs.material = reducedMotion() ? MAT.lamp : RUNNING; });
  const face = arch(w - 0.44, h - 0.36, rise, 0.14);
  letters.put('START', face, f, tilt, { y: 0.2, z: 0.13 }); letters.put('enkele reis Kokosberg', rounded(2.54, 0.42, 0.05), f, { y: y - 0.56, z: z + 0.065, rz: -0.05 });
  return V(0, 4.56, -0.1).applyMatrix4(spot(f));
}
