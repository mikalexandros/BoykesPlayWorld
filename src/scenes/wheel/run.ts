import { clamp, lerp, smoothstep } from '../../core/noise';
import type { WheelKind } from '../../game/wheel';
import { TAU } from '../../world/goods/toy';

/** Draairichting: 1 is met de klok mee. Het rode rad draait andersom, met de vakken en de klepel ook gespiegeld, dus voor de beweging hieronder maakt het niets uit. */
export const WAY: Record<WheelKind, 1 | -1> = { blauw: 1, goud: 1, rood: -1 };
/** Stand van de schijf (in radialen, zoals three draait) als hij `at` vakken gedraaid is. */
export const turned = (at: number, count: number, way: 1 | -1) => -way * at * TAU / count;
/** Welk vak er dan onder de klepel staat: de vakken liggen in de draairichting op volgorde. */
export const under = (turn: number, count: number, way: 1 | -1) => ((Math.round(way * turn / (TAU / count)) % count) + count) % count;

/**
 * De beweging van de schijf, in vakken (oplopend in de draairichting; op een heel getal staat een vak recht onder de klepel).
 * Elke pin moet de klepel opzij duwen. Dat werkt als een drempel tussen twee vakken: in volle vaart merk je er niets van,
 * maar op het laatst klimt de schijf er tegenop, aarzelt op de top, kiept erover en schommelt uit in het dal.
 */
const HILL = 5, DRAG = 3.4, STEP = 1 / 240;
/** Hoe ver voorbij het midden een pin onder de klepel uit schiet, in vakken; iets daarvoor ligt de top van de drempel. */
export const SNAP = 0.1;
const CREST = 0.064;
/** Kracht van klepel en pinnen op de schijf. Het dal ligt precies midden in het vak. */
const pull = (x: number) => { const a = TAU * x; return -HILL * Math.PI * Math.sin(TAU * (x - CREST * (1 - Math.cos(a)) / 2)) * (1 - CREST * Math.PI * Math.sin(a)); };
const TOP = (() => { let x = 0.5 + CREST; for (let i = 0; i < 9; i++) x = 0.5 + CREST * (1 - Math.cos(TAU * x)) / 2; return x; })();

/** Vrij draaiende schijf, voor alles behalve de worp zelf. */
export class Rotor {
  at = 0; speed = 0;
  step(dt: number) { for (let left = dt; left > 0; left -= STEP) { const h = Math.min(left, STEP); this.speed += (pull(this.at) - DRAG * this.speed) * h; this.at += this.speed * h; } }
}

/** Veer met demping. */
export class Spring {
  x = 0; v = 0;
  constructor(private stiff: number, private damp: number) {}
  step(dt: number, to = 0) { for (let left = dt; left > 0; left -= STEP) { const h = Math.min(left, STEP); this.v += ((to - this.x) * this.stiff - this.v * this.damp) * h; this.x += this.v * h; } }
  rest() { this.x = this.v = 0; }
}

/** Eerste stand na minstens `least` vakken waarop vak `slot` van de `n` onder de klepel staat. */
export function landing(from: number, slot: number, least: number, n: number): number {
  const low = Math.ceil(from + least);
  return low + ((-slot - low) % n + n) % n;
}

/** De worp: aanzet, vaart maken, uitlopen en het laatste stukje het vak in. */
const WIND = 0.3, PUSH = 0.2, TAIL = 0.64, BACK = 0.4, CREEP = 0.08;
export const SPIN = 3.4;
/**
 * De hele worp vooruit berekend, van `from` naar `to`. We rekenen achterstevoren: de schijf staat bijna stil op de laatste drempel, en van daaruit
 * terug in de tijd wint hij vaart. De wrijving wordt zo gekozen dat de afstand klopt. Zo eindigt elke worp op de goede plek zonder dat er iets
 * gestuurd lijkt. Met `almost` haalt hij de volgende pin net niet en zakt hij terug.
 */
export function journey(from: number, to: number, almost: boolean): (t: number) => number {
  const n = Math.round((SPIN - WIND - PUSH - TAIL) / STEP), tail = Math.round(TAIL / STEP), way = new Float32Array(n + tail + 1), end = almost ? TOP - 0.03 : TOP - 1, start = from - BACK;
  const back = (drag: number, keep: boolean) => {
    let x = end, v = almost ? 0 : CREEP;
    for (let i = n; i > 0; i--) { if (keep) way[i] = x; v += (drag * (1 + v / 3) - pull(x)) * STEP; x -= v * STEP; }
    if (keep) way[0] = x;
    return { x, v };
  };
  let lo = 0, hi = 40;
  for (let i = 0; i < 22; i++) { const drag = (lo + hi) / 2, { x, v } = back(drag, false); if (to + x - v * PUSH / 2 > start) lo = drag; else hi = drag; }
  const { x: x0, v: top } = back((lo + hi) / 2, true), last = new Rotor(); last.at = end; last.speed = almost ? 0 : CREEP;
  for (let i = 1; i <= tail; i++) { last.step(STEP); way[n + i] = last.at; }
  const launch = to + x0 - top * PUSH / 2;
  return (t) => {
    const s = t * SPIN;
    if (s < WIND) return lerp(from, launch, smoothstep(0, WIND, s));
    if (s < WIND + PUSH) { const u = (s - WIND) / PUSH; return launch + top * PUSH * u ** 3 * (1 - u / 2); }
    const k = clamp((s - WIND - PUSH) / STEP, 0, n + tail), i = Math.min(n + tail - 1, Math.floor(k));
    return to + lerp(way[i], way[i + 1], k - i);
  };
}

/** Met de slinger: eerst haalt de arm uit (deel `GRIP` van de tijd), dan rustige, gelijke slagen die sneller gaan als hij naar beneden komt, en een korte, zekere stop. */
export const CRANK = 3, GRIP = 0.15;
export function cranked(from: number, to: number, n: number): (t: number) => number {
  const way = to - from, brake = 0.93;
  return (t) => {
    if (t < GRIP) return from - 0.28 * smoothstep(0, GRIP, t);
    // Zachte start en een korte rem; daartussen een vaste gang
    const u = (t - GRIP) / (brake - GRIP), a = 0.22, b = 0.16, mean = 1 - (a + b) / 2;
    const run = u < a ? u * u / (2 * a) : u < 1 - b ? u - a / 2 : u < 1 ? mean - (1 - u) ** 2 / (2 * b) : mean, go = run / mean * way, stop = clamp((t - brake) / (1 - brake));
    return from + go - 0.28 * (1 - clamp(u / a)) ** 2 + 0.5 * Math.sin(TAU * (go - way) / n) * smoothstep(0, 3, go) + 0.1 * Math.sin(Math.PI * stop) * (1 - stop);
  };
}
