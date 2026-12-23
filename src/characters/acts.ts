import { mirror, REST, type ClipDef, type Key, type PoseDef } from './poses';

/** Wat een personage speelt zolang een stemming duurt. */
export interface Act {
  /** De eerste begint; daarna wisselen de versies elkaar af. Met `loop` blijft één versie doorgaan. */
  clips: ClipDef[];
  /** Hoeveel hij intussen om zich heen kijkt (0-1), en of hij zelf een kijkdoel mag kiezen. */
  alert: number; free?: boolean;
}

/** Eén houding, zonder beweging. */
export const stand = (pose: PoseDef): ClipDef => ({ keys: [[0, pose]] });
/** Zelfde sleutels, een eind later. */
export const later = (by: number, keys: Key[]): Key[] => keys.map(([t, p, e]) => [t + by, p, e]);
/** Zelfde sleutels, in spiegelbeeld. */
export const flip = (keys: Key[]): Key[] => keys.map(([t, p, e]) => [t, p === REST ? REST : mirror(p), e]);
/** Beweging in tellen in plaats van seconden. */
export const beats = (bpm: number, def: ClipDef): ClipDef => ({ ...def, keys: def.keys.map(([t, p, e]) => [t * 60 / bpm, p, e]), loop: def.loop === undefined ? undefined : def.loop * 60 / bpm, hits: def.hits?.map(([t, s]) => [t * 60 / bpm, s]) });

/** Armen in een V: zo ver als ze naast zo'n groot hoofd omhoog kunnen. */
const VEE: PoseDef = { shoulder: [0, 0, 0.35], arm: [-0.15, 0, 1.62], forearm: [0, 0, 0.12], hand: [0, 0, 0.1], fist: 0.2 };
const DIP: PoseDef = { move: [0, -0.5, 0], spine: [0.34, 0, 0], chest: [0.16, 0, 0], neck: [0.05, 0, 0], head: [-0.12, 0, 0], shoulder: [0, 0, -0.1], arm: [1.05, 0, 0.35], forearm: [-0.15, 0, 0], hand: [0.3, 0, 0], squash: -0.05 };
const GRIN: PoseDef = { lids: [0, 0, 1, 0], lips: [0.6, 0.9] };

/** Drie manieren om te juichen; elk begint meteen, zodat je het in één oogopslag ziet. */
const leapUp = (k: number): Key[] => [
  [0, { ...DIP, ...GRIN, air: 0, foot: [0.1, 0, 0], sole: [0, 0.1, 0], wings: [0.1, 0.2, 0], tail: [0.4, 0, 0], gills: -0.3, lean: [0, 0], hips: [0, 0, 0] }, 'soft'],
  [0.1, { ...VEE, move: [0, 0.16, 0], air: 0.04, spine: [-0.12, 0, 0], chest: [-0.1, 0, 0], neck: [0, 0, 0], head: [-0.16, 0, 0], foot: [0.05, -0.05, -0.1], sole: [0.9, 0, 0], squash: 0.1, wings: [0.9, 0, 0.4], tail: [-0.5, 0, 0], gills: -0.5 }, 'out'],
  [0.29, { ...VEE, air: 0.36 * k, move: [0, 0, 0], footL: [0.3, 0.42, 0.2], footR: [0.16, 0.24, -0.35], soleL: [0.2, 0.1, 0], soleR: [0.8, 0, 0], spine: [-0.1, 0, 0.08], chest: [-0.16, 0, 0.06], head: [-0.24, 0.05, 0.1], arm: [-0.45, 0, 1.9], squash: 0.02, wings: [1.1, -0.2, 0.6], tail: [0.1, 0.2, 0], gills: 0.2 }, 'out'],
  [0.48, { ...VEE, air: 0, move: [0, 0, 0], foot: [0.22, 0, 0.04], sole: [-0.1, 0.12, 0], spine: [0.04, 0, 0], chest: [0, 0, 0], head: [-0.02, 0, 0.04], squash: 0.06, gills: 0.5 }, 'in'],
  [0.58, { ...VEE, move: [0, -0.42, 0], spine: [0.22, 0, 0], chest: [0.08, 0, 0], head: [0.08, 0, 0], arm: [-0.2, 0, 1.3], sole: [0, 0.12, 0], squash: -0.08, tail: [0.5, 0, 0], wings: [0.4, 0, 0] }, 'out'],
];
const HOORAY: ClipDef = { hits: [[0.58, 0.8], [1.44, 0.5]], keys: [
  ...leapUp(1).map(([t, p, e]): Key => [t + 0.1, p, e]), [0, { move: [0, -0.1, 0] }],
  // Tweede sprongetje kleiner en scheef, met één vuist omhoog, en dan even pauze in de overwinningshouding.
  [0.98, { ...DIP, move: [-0.1, -0.36, 0], armL: [-0.2, 0, 0.9], forearmL: [-1.3, 0, 0], armR: [0.6, 0, 0.3], fist: 1, foot: [0.18, 0, 0], squash: -0.03 }],
  [1.16, { air: 0.2, move: [0.05, 0.05, 0], footL: [0.2, 0.05, 0], footR: [0.2, 0.55, 0.15], sole: [0.6, 0, 0], hips: [0, 0.2, 0.08], spine: [-0.08, 0, 0.12], chest: [-0.12, 0.12, 0.1], head: [-0.16, -0.1, 0.12], armL: [-0.1, 0, 0.5], forearmL: [-1.7, 0, 0], armR: [-0.5, 0, 1.95], forearmR: [0, 0, 0.2], shoulderR: [0, 0, 0.35], fist: 1, squash: 0.07, wings: [1, 0, 0.4] }, 'out'],
  [1.36, { air: 0, footR: [0.24, 0, 0.1], sole: [0, 0.12, 0], squash: 0.03 }, 'in'],
  [1.48, { move: [0.1, -0.28, 0], hips: [0, 0.12, 0.05], spine: [0.1, 0, 0.05], chest: [0, 0.08, 0.05], head: [-0.02, -0.1, 0.05], armR: [-0.4, 0, 1.75], squash: -0.05 }, 'out'],
  [1.72, { move: [0.12, 0, 0], hips: [0, 0.12, 0.08], spine: [-0.08, 0, 0.04], chest: [-0.14, 0.08, 0.04], head: [-0.14, -0.12, 0.1], armR: [-0.42, 0, 1.92], armL: [0.1, 0, 0.5], squash: 0, wings: [0.8, 0, 0] }],
  [2.1, { move: [0.13, -0.03, 0], armR: [-0.42, 0, 1.86] }], [2.3, { ...DIP, foot: [0.2, 0, 0.04], fist: 0.3 }, 'soft'],
] };
/** Twee keer met de arm trekken: ja! ja! */
const YES: ClipDef = { hits: [[0.6, 0.5], [1.04, 0.5]], keys: [
  [0, { ...DIP, ...GRIN, move: [0, -0.35, 0] }],
  ...[0, 0.44].flatMap((t): Key[] => [
    [t + 0.2, { move: [-0.12, 0.08, 0], footL: [0.12, t ? 0.4 : 0.55, 0.3], footR: [0.12, 0, 0], soleL: [0.1, 0, 0], hips: [0, -0.15, -0.06], spine: [-0.1, 0, -0.08], chest: [-0.1, -0.2, 0], head: [-0.2, 0.15, 0.1], armL: [-0.3, 0, 0.4], forearmL: [-1.2, 0, 0], armR: [-0.75, 0, 1.55], forearmR: [-0.2, 0, 0.3], shoulderR: [0, 0, 0.35], fist: 1, squash: 0.06, wings: [0.9, 0, 0.3] }, 'out'],
    [t + 0.38, { move: [0.08, -0.36, 0.03], footL: [0.14, 0, 0.18], hips: [0.08, 0.15, 0.05], spine: [0.24, 0, 0.04], chest: [0.12, 0.25, 0], head: [-0.12, -0.2, 0], armR: [0.35, 0, 0.35], forearmR: [-1.9, 0, 0], armL: [0.5, 0, 0.4], squash: -0.06, wings: [0.2, 0.3, 0] }, 'snap'],
  ]),
  [1.15, { move: [0.08, -0.32, 0.03] }], [1.45, { ...VEE, move: [0, 0.02, 0], foot: [0.16, 0, 0.02], hips: [0, 0, 0], spine: [-0.1, 0, 0], chest: [-0.14, 0, 0], head: [-0.2, 0, 0], fist: 1, squash: 0, wings: [0.9, 0, 0] }, 'pop'],
  [2.05, { move: [0, -0.02, 0], head: [-0.16, 0, 0.06] }], [2.3, { ...DIP, foot: [0.16, 0, 0.02] }, 'soft'],
] };
/** Drie snelle huppeltjes, armen zwaaiend van links naar rechts. */
const SKIP: ClipDef = { hits: [[0.4, 0.4], [0.78, 0.4], [1.16, 0.6]], keys: [
  [0, { ...DIP, ...GRIN, move: [0, -0.3, 0] }],
  ...[0, 1, 2].flatMap((n): Key[] => { const s = n % 2 ? -1 : 1, t = n * 0.38; return [
    [t + 0.2, { air: 0.17, move: [0.1 * s, 0.05, 0], footL: [0.15, s > 0 ? 0.08 : 0.42, 0], footR: [0.15, s > 0 ? 0.42 : 0.08, 0], sole: [0.6, 0.1, 0], hips: [0, 0, 0.12 * s], spine: [-0.05, 0, 0.12 * s], chest: [-0.08, 0, 0.12 * s], head: [-0.12, 0, 0.14 * s], armL: [-0.3, 0, 1.55 + 0.3 * s], armR: [-0.3, 0, 1.55 - 0.3 * s], forearm: [0, 0, 0.3], shoulder: [0, 0, 0.25], fist: 0, squash: 0.05, wings: [0.8, 0, 0.4] }, 'out'],
    [t + 0.32, { air: 0, foot: [0.16, 0, 0], sole: [0, 0.1, 0], squash: 0.02 }, 'in'], [t + 0.4, { move: [0.06 * s, -0.26, 0], spine: [0.1, 0, 0.05 * s], chest: [0.03, 0, 0.05 * s], squash: -0.05 }, 'out'],
  ]; }),
  [1.42, { ...VEE, move: [0, 0.03, 0], hips: [0, 0, 0], spine: [-0.1, 0, 0], chest: [-0.12, 0, 0], head: [-0.18, 0, -0.08], squash: 0 }, 'pop'], [1.9, { move: [0, 0, 0] }], [2.1, { ...DIP, foot: [0.16, 0, 0] }, 'soft'],
] };

const GLUM: PoseDef = { move: [0, -0.24, -0.04], hips: [0.03, 0, 0], spine: [0.15, 0, 0], chest: [0.12, 0, 0], neck: [0.06, 0, 0], head: [0.12, 0, 0.07], shoulder: [0.12, 0, -0.26], arm: [-0.3, 0, -0.2], forearm: [-0.12, 0, 0], hand: [0.35, 0, 0], foot: [-0.02, 0, 0], sole: [0, -0.18, 0], fist: 0.1, wings: [-0.7, 0.35, 0], tail: [-0.5, 0, 0], gills: -0.7, lids: [0.5, 0.5, 0, 0], gaze: [0, -0.22, 0, -0.9], lips: [-1, -0.45] };
/** Leeglopen, hangen, een diepe zucht, hoofdschudden en een steentje wegschoppen. */
const DOWN: ClipDef = { loop: 0.8, hits: [[6.35, 0.2]], keys: [
  [0, REST], [0.2, { move: [0, 0.04, 0], spine: [-0.06, 0, 0], chest: [-0.12, 0, 0], head: [-0.08, 0, 0], shoulder: [0, 0, 0.2], lids: [0.1, 0.1, 0, 0], gaze: [0, 0, 0.3, -0.6], lips: [-0.6, 0.1] }, 'soft'],
  [0.55, { ...GLUM, move: [0, -0.34, -0.04], spine: [0.24, 0, 0], head: [0.22, 0, 0.03] }, 'in'], [0.8, GLUM, 'soft'],
  [2, GLUM], [2.7, { move: [0, -0.1, -0.04], spine: [0.02, 0, 0], chest: [-0.04, 0, 0], neck: [0, 0, 0], head: [-0.04, 0, 0.04], shoulder: [0, 0, 0.14], lids: [0.75, 0.75, 0, 0], lips: [-0.9, -0.2] }],
  [3.3, { move: [0, -0.34, -0.04], spine: [0.24, 0, 0], chest: [0.18, 0, 0], neck: [0.08, 0, 0], head: [0.2, 0, 0.02], shoulder: [0.16, 0, -0.32], lids: [0.8, 0.8, 0, 0], lips: [-0.7, 0.25] }, 'soft'], [3.8, { ...GLUM, lids: [0.55, 0.55, 0, 0] }],
  [4.15, { head: [0.16, 0.34, 0.08], neck: [0.06, 0.1, 0] }], [4.5, { head: [0.18, -0.36, -0.08], neck: [0.06, -0.1, 0] }], [4.85, { head: [0.14, 0.22, 0.05], neck: [0.06, 0.05, 0] }], [5.2, { head: [0.16, -0.1, 0], neck: [0.06, 0, 0], footR: [-0.02, 0, 0], soleR: [0, -0.18, 0], move: [0, -0.24, -0.04] }],
  [5.6, { footR: [0.02, 0.22, -0.5], soleR: [0.8, 0, 0], move: [0.12, -0.18, -0.02], head: [0.26, -0.2, 0], gaze: [-0.1, -0.24, 0, -0.9], armL: [-0.4, 0, 0.1] }], [5.85, { footR: [0.08, 0.2, 0.62], soleR: [-0.5, 0, 0], move: [0.14, -0.14, 0] }, 'in'], [6.05, { footR: [0.06, 0.24, 0.5], soleR: [-0.4, 0, 0] }],
  [6.35, { footR: [-0.02, 0, 0], soleR: [0, -0.18, 0] }], [6.8, GLUM], [8.2, GLUM],
] };

const SPORT: PoseDef = { foot: [0.34, 0, 0], footL: [0.34, 0, 0.18], footR: [0.34, 0, -0.18], sole: [0, 0.22, 0], move: [0, -0.34, 0.04], hips: [0.06, 0, 0], spine: [0.26, 0, 0], chest: [0.12, 0, 0], head: [-0.26, 0, 0], shoulder: [0, 0, 0.1], arm: [0.25, 0, 0.5], forearm: [-1.6, 0, 0], fist: 0.9, knee: 0.3, wings: [0.4, 0.3, 0], tail: [0.3, 0, 0], gills: 0.15, lids: [0.26, 0.26, 0, 0], gaze: [0, 0, 0, 0.9], lips: [0.2, -0.3] };
/** Klaar voor de start: dubbel veren, gewicht naar één kant, even stilstaan. */
const SET: ClipDef = { loop: 0.35, hits: [], keys: [
  [0, REST], [0.12, { move: [0, 0.06, 0], arm: [0, 0, 0.7], spine: [-0.05, 0, 0] }, 'soft'], [0.35, SPORT, 'snap'],
  ...[0, 1].flatMap((n): Key[] => { const s = n ? -1 : 1, t = 0.35 + n * 1.5; return [
    [t + 0.15, { move: [0.04 * s, -0.16, 0.04], arm: [0.1, 0, 0.55], squash: 0.02 }], [t + 0.3, { move: [0.08 * s, -0.38, 0.04], arm: [0.3, 0, 0.48], squash: -0.03 }], [t + 0.45, { move: [0.12 * s, -0.16, 0.04], arm: [0.1, 0, 0.55], squash: 0.02 }],
    [t + 0.62, { move: [0.22 * s, -0.42, 0.06], hips: [0.06, 0.1 * s, 0.06 * s], spine: [0.3, 0, 0.05 * s], head: [-0.3, -0.08 * s, -0.04 * s], arm: [0.32, 0, 0.46], squash: -0.03 }], [t + 0.8, { move: [0.2 * s, -0.36, 0.06], squash: 0 }],
    [t + 1.3, { move: [0.2 * s, -0.36, 0.06], hips: [0.06, 0.1 * s, 0.06 * s], spine: [0.28, 0, 0.05 * s], head: [-0.28, -0.08 * s, -0.04 * s], arm: [0.28, 0, 0.48] }],
  ]; }), [3.35, SPORT],
] };

/** Molenwieken: de armen maaien rond, een been schiet omhoog. Loopt door zolang iemand glijdt. */
const TAU = Math.PI * 2;
const FLAIL: ClipDef = { free: true, loop: 0.12, keys: [
  [0, { arm: [0, 0, 0.8] }], [0.12, { lean: [-0.3, 0.05], move: [0, -0.12, 0.1], spine: [-0.12, 0, 0], chest: [-0.12, 0, 0], head: [0.24, 0, 0], armL: [-1.2, 0, 1], armR: [-1.2 - Math.PI, 0, 1], forearm: [-0.2, 0, 0.1], footL: [0.1, 0.6, 0.55], footR: [0.1, 0.02, 0.2], soleL: [-0.5, 0, 0], soleR: [-0.4, 0, 0], fist: 0, hand: [0, 0, 0.5], lids: [0, 0, 0, 0], gaze: [0, 0.05, 1, -0.4], lips: [-0.4, 0.9], wings: [0.9, 0, 0.8], tail: [0.6, 0.3, 0], gills: 0.5 }, 'out'],
  [0.32, { lean: [-0.22, -0.08], move: [0, -0.2, 0.05], armL: [-1.2 - Math.PI, 0, 0.9], armR: [-1.2 - TAU, 0, 0.9], footL: [0.12, 0.05, 0.1], footR: [0.14, 0.62, 0.5], soleL: [0, 0, 0], soleR: [-0.5, 0, 0], tail: [0.4, -0.3, 0] }],
  [0.52, { lean: [-0.3, 0.05], move: [0, -0.12, 0.1], armL: [-1.2 - TAU, 0, 1], armR: [-1.2 - 3 * Math.PI, 0, 1], footL: [0.1, 0.6, 0.55], footR: [0.1, 0.02, 0.2], soleL: [-0.5, 0, 0], soleR: [-0.4, 0, 0], tail: [0.6, 0.3, 0] }],
] };
const DAZED: PoseDef = { move: [0, -0.24, 0], foot: [0.3, 0, 0], sole: [0, 0.1, 0], spine: [0.12, 0, 0], chest: [0.1, 0, 0], arm: [-0.1, 0, 0.1], forearm: [-0.15, 0, 0], hand: [0.3, 0, 0], shoulder: [0.05, 0, -0.15], wings: [-0.3, 0.2, 0], tail: [-0.3, 0, 0], gills: -0.4, lips: [-0.8, 0.45] };
/** Duizelig: het lijf maakt een rondje, het hoofd komt er achteraan. */
const DIZZY: ClipDef = { loop: 0.3, drag: 1.6, keys: [0, 0.3, 0.68, 1.06, 1.44, 1.82].map((t, i): Key => {
  const a = i ? (i - 1) * Math.PI / 2 : 0, r = i ? 1 : 0.4, c = Math.cos(a) * r, s = Math.sin(a) * r;
  return [t, { ...DAZED, lean: [0.12 * s, 0.16 * c], hips: [0.06 * s, 0, -0.08 * c], head: [0.12 + 0.24 * s, 0.1 * c, 0.26 * c], arm: [-0.1 + 0.3 * s, 0, 0.12 + 0.12 * c], lids: [0.42 + 0.2 * c, 0.42 - 0.2 * c, 0, 0], gaze: [0.26 * c, 0.24 * s, 0, -0.4] }];
}) };

/** Zwaaien: uithalen, grote boog omhoog, drie slagen, even wachten, nog twee. */
const HELLO: ClipDef = { loop: 0.5, keys: [
  [0, REST], [0.16, { armR: [0.2, 0, -0.1], forearmR: [-0.5, 0, -0.4], move: [0.08, -0.14, 0], spine: [0.06, 0, -0.06], head: [0.06, 0, -0.06], lids: [0.3, 0.3, 0, 0] }, 'soft'],
  [0.42, { shoulderR: [0, 0, 0.35], armR: [-0.35, 0, 1.85], forearmR: [-0.1, 0, 0.5], handR: [0, 0, 0.2], armL: [0.15, 0, 0.35], forearmL: [-0.4, 0, 0], move: [0.16, 0.05, 0], hips: [0, 0, 0.06], spine: [-0.06, 0, 0.08], chest: [-0.08, -0.05, 0.08], head: [-0.08, -0.05, -0.16], fistR: 0, lids: [0, 0, 1, 0], lips: [0.6, 0.8], wings: [0.5, 0, 0], tail: [0.4, 0.2, 0], gills: 0.4 }, 'pop'],
  ...[0.62, 0.98, 1.34, 2.3, 2.66].flatMap((t): Key[] => [[t, { armR: [-0.35, 0, 1.6], forearmR: [-0.1, 0, -0.2], handR: [0, 0, -0.45], chest: [-0.08, -0.05, 0.04], head: [-0.08, -0.05, -0.12] }], [t + 0.18, { armR: [-0.35, 0, 1.88], forearmR: [-0.1, 0, 0.62], handR: [0, 0, 0.5], chest: [-0.08, -0.05, 0.1], head: [-0.08, -0.05, -0.18] }]]),
  [1.75, { armR: [-0.35, 0, 1.75], forearmR: [-0.1, 0, 0.3], handR: [0, 0, 0.1], lids: [0, 0, 0, 0], lips: [0.6, 0.3], move: [0.12, 0, 0] }], [2.1, { armR: [-0.35, 0, 1.78], forearmR: [-0.1, 0, 0.34], handR: [0, 0, 0.1], lids: [0, 0, 1, 0], lips: [0.6, 0.8], move: [0.16, 0.03, 0] }],
  [3.05, { armR: [-0.35, 0, 1.75], forearmR: [-0.1, 0, 0.3], handR: [0, 0, 0.1] }], [3.7, { shoulderR: [0, 0, 0.35], armR: [-0.35, 0, 1.78], forearmR: [-0.1, 0, 0.34], handR: [0, 0, 0.1], armL: [0.15, 0, 0.35], forearmL: [-0.4, 0, 0], move: [0.14, 0, 0], hips: [0, 0, 0.06], spine: [-0.06, 0, 0.08], chest: [-0.08, -0.05, 0.08], head: [-0.08, -0.05, -0.14], lids: [0, 0, 0.4, 0], lips: [0.6, 0.3] }],
] };

/** Zitten: handen op de rand, benen bungelen om en om en hangen dan even stil. De zithoogte regelt Actor. */
const PERCH: PoseDef = { lean: [0, 0], hips: [-0.12, 0, 0], spine: [0.1, 0, 0], chest: [0.02, 0, 0], head: [0, 0, 0.05], arm: [0.12, 0, 0.42], forearm: [-0.1, 0, -0.25], hand: [0, 0, 0.3], knee: 0.14, foot: [0.02, 0, 0], sole: [0.25, 0.08, 0], wings: [0, 0.2, 0], tail: [0.5, 0.3, 0], lids: [0.08, 0.08, 0, 0], lips: [0.35, 0] };
const SEAT: ClipDef = { free: true, loop: 0.5, keys: [
  [0, REST], [0.5, PERCH, 'soft'],
  ...[0, 1].flatMap((n): Key[] => [[0.8 + n * 0.9, { footL: [0.02, 0.2, 0.42], soleL: [-0.25, 0, 0], footR: [0.02, 0, -0.3], soleR: [0.55, 0, 0], hips: [-0.12, 0, 0.03], head: [-0.02, 0, 0.09] }], [1.25 + n * 0.9, { footR: [0.02, 0.2, 0.42], soleR: [-0.25, 0, 0], footL: [0.02, 0, -0.3], soleL: [0.55, 0, 0], hips: [-0.12, 0, -0.03], head: [-0.02, 0, 0.01] }]]),
  [2.7, PERCH], [3.6, PERCH], [4.2, { hips: [-0.24, 0, 0], spine: [-0.06, 0, 0], chest: [-0.12, 0, 0], head: [-0.32, 0.12, 0.05], arm: [0.5, 0, 0.4], forearm: [0, 0, -0.2], foot: [0.02, 0.1, 0.14], sole: [-0.1, 0.08, 0], lids: [0, 0, 0.7, 0], lips: [0.6, 0] }], [5.6, { head: [-0.3, -0.1, 0.02], hips: [-0.24, 0, 0] }], [6.4, PERCH], [7.2, PERCH],
] };

/** Nadenken: hand aan de kin, ogen omhoog, voet tikt; daarna de andere kant op. */
const ponder: PoseDef = { armR: [-0.2, 0, 0.5], reachR: ['kin', [-0.06, -0.02, 0]], handR: [-0.2, 0, 0.2], armL: [-0.1, 0, 0.35], reachL: ['~buik', [-0.12, 0.06, 0.06]], fist: 0.5, move: [0.18, -0.06, 0], footR: [0.16, 0, 0.12], soleR: [0, 0.35, 0], hips: [0, 0.1, 0.07], spine: [0.04, 0, -0.04], chest: [0.02, 0.06, -0.04], head: [-0.1, -0.12, -0.14], lids: [0.18, 0.3, 0, 0], gaze: [-0.22, 0.24, 0, 0.35], lips: [-0.35, -0.4], wings: [0, 0.15, 0], tail: [0.1, -0.3, 0], gills: -0.1 };
const THINK: ClipDef = { loop: 0.55, keys: [
  [0, REST], [0.2, { head: [0.1, 0.1, 0.05], move: [0, -0.1, 0], lids: [0.6, 0.6, 0, 0] }, 'soft'], [0.55, ponder, 'pop'], [1.2, ponder],
  ...[1.3, 1.6, 2.3, 2.6].flatMap((t): Key[] => [[t, { soleR: [-0.3, 0.35, 0], reachR: ['kin', [-0.06, -0.06, 0.03]] }], [t + 0.14, { soleR: [0, 0.35, 0], reachR: ['kin', [-0.06, -0.02, 0]] }]]),
  [3.1, { head: [-0.1, -0.12, -0.14], chest: [0.02, 0.06, -0.04], gaze: [-0.22, 0.24, 0, 0.35], lids: [0.18, 0.3, 0, 0] }], [3.5, { head: [-0.02, 0.2, 0.12], chest: [0.02, -0.08, 0.02], gaze: [0.24, 0.2, 0, 0.35], lids: [0.3, 0.12, 0, 0], lips: [-0.5, -0.45], move: [0.05, -0.08, 0] }],
  [4.9, { head: [-0.04, 0.18, 0.12], chest: [0.02, -0.08, 0.02], gaze: [0.24, 0.2, 0, 0.35], move: [0.05, -0.08, 0] }], [5.4, ponder],
] };

/** Schrikken: opveren met de armen wijd, dan ineenduiken met de handen bij de mond en links en rechts loeren. */
const COWER: PoseDef = { move: [0, -0.42, -0.08], hips: [0.05, 0, 0], spine: [0.2, 0, 0], chest: [0.16, 0, 0], neck: [0.02, 0, 0], head: [-0.06, 0, 0], shoulder: [0, 0, 0.32], arm: [-0.3, 0, 0.35], reach: ['wang', [-0.03, -0.1, 0.03]], hand: [0, 0, 0.2], fist: 0.6, foot: [-0.12, 0, 0], sole: [0, -0.3, 0], knee: -0.3, wings: [-0.3, 0.7, 0], tail: [-0.6, 0.3, 0], gills: -0.6, lids: [0, 0, 0, 0], gaze: [0, 0, 1, -0.8], lips: [-0.9, 0.35], squash: -0.02 };
const FRIGHT: ClipDef = { loop: 0.85, hits: [[0.4, 0.5]], keys: [
  [0, { move: [0, -0.25, 0], lids: [0, 0, 0, 0], gaze: [0, 0, 0.8, -0.5], arm: [0, 0, 0.4], reach: null, air: 0 }],
  [0.17, { air: 0.2, move: [0, 0.1, 0], lean: [-0.1, 0], spine: [-0.16, 0, 0], chest: [-0.12, 0, 0], head: [-0.16, 0, 0], arm: [-0.3, 0, 1.55], forearm: [-0.1, 0, 0.5], hand: [0, 0, 0.6], fist: 0, reach: null, foot: [0.1, 0.35, 0], sole: [0.5, 0, 0], gaze: [0, 0, 1, -0.7], lips: [-0.5, 1], wings: [1.2, 0, 0.6], tail: [0.9, 0, 0], gills: 0.8, squash: 0.1 }, 'out'],
  [0.38, { air: 0, foot: [-0.05, 0, 0], sole: [0, -0.2, 0], squash: 0.02 }, 'in'], [0.6, { ...COWER, move: [0, -0.52, -0.1], squash: -0.06, lean: [0, 0], lips: [-0.8, 0.8] }, 'out'], [0.85, COWER],
  [1.4, COWER], [1.55, { head: [-0.04, 0.42, 0], chest: [0.16, 0.12, 0], gaze: [0.24, 0, 1, -0.8] }, 'snap'], [2.2, { head: [-0.04, 0.42, 0], chest: [0.16, 0.12, 0], gaze: [0.24, 0, 1, -0.8] }], [2.4, { head: [-0.04, -0.42, 0], chest: [0.16, -0.12, 0], gaze: [-0.24, 0, 1, -0.8] }, 'snap'], [3.1, { head: [-0.04, -0.42, 0], chest: [0.16, -0.12, 0], gaze: [-0.24, 0, 1, -0.8] }], [3.35, COWER], [4.2, COWER],
] };

/** Applaus: vijf klappen, een pauze met de handen tegen elkaar, dan weer. */
const open: PoseDef = { reach: ['klap', [0.24, 0.06, -0.02]], arm: [-0.3, 0, 0.7], hand: [0, 0, 0.3], fist: 0 }, shut: PoseDef = { reach: ['klap', [0, 0, 0]], hand: [0, 0, 0.1], fist: 0 };
const APPLAUD: ClipDef = { loop: 0.22, keys: [
  [0, REST], [0.22, { ...open, lids: [0, 0, 0.9, 0], lips: [0.6, 0.6], move: [0, -0.04, 0], head: [-0.06, 0, 0.08], spine: [-0.02, 0, 0], wings: [0.4, 0, 0], tail: [0.4, 0, 0], gills: 0.3 }],
  ...[0, 1, 2, 3, 4].flatMap((n): Key[] => [[0.34 + n * 0.26, { ...shut, move: [0, -0.1, 0], head: [0.02, 0, 0.08 - n * 0.04], squash: -0.02 }, 'in'], [0.47 + n * 0.26, { ...open, move: [0, 0.01, 0], head: [-0.07, 0, 0.06 - n * 0.04], squash: 0.01 }, 'out']]),
  [1.65, { ...shut, move: [0.06, -0.06, 0], head: [-0.08, 0, -0.14], squash: 0 }], [2.2, { ...shut, move: [0.06, -0.05, 0], head: [-0.08, 0, -0.14] }], [2.42, { ...open, move: [0, -0.04, 0], head: [-0.06, 0, 0.08] }],
] };

/** Klimmen in een paal recht voor je: hand over hand, de voeten zetten af. De tijd loopt mee met de hoogte. */
const grip = (hi: number, lo: number): PoseDef => ({ reachL: ['klap', [0.05, hi, 0.05]], reachR: ['klap', [0.05, lo, 0.05]] });
const CLIMB: ClipDef = { free: true, loop: 0, keys: [
  [0, { ...grip(0.34, 0.04), arm: [-0.4, 0, 0.6], shoulderL: [0, 0, 0.35], shoulderR: [0, 0, 0], fist: 0.8, hips: [0.1, 0.1, 0.06], spine: [0.05, 0, 0.08], chest: [0, -0.1, 0.06], head: [-0.3, 0, -0.06], move: [0, -0.1, -0.12], footL: [-0.2, 0.2, 0.55], footR: [-0.2, 0.75, 0.6], sole: [-0.5, 0.2, 0], knee: 0.6, wings: [0.2, 0.3, 0.2], tail: [0.2, 0.3, 0], lids: [0.12, 0.12, 0, 0], gaze: [0, 0.2, 0, 0.5], lips: [0.1, -0.2] }],
  [0.5, { ...grip(0.04, 0.34), shoulderL: [0, 0, 0], shoulderR: [0, 0, 0.35], hips: [0.1, -0.1, -0.06], spine: [0.05, 0, -0.08], chest: [0, 0.1, -0.06], head: [-0.3, 0, 0.06], footL: [-0.2, 0.75, 0.6], footR: [-0.2, 0.2, 0.55], tail: [0.2, -0.3, 0] }],
  [1, { ...grip(0.34, 0.04), shoulderL: [0, 0, 0.35], shoulderR: [0, 0, 0], hips: [0.1, 0.1, 0.06], spine: [0.05, 0, 0.08], chest: [0, -0.1, 0.06], head: [-0.3, 0, -0.06], footL: [-0.2, 0.2, 0.55], footR: [-0.2, 0.75, 0.6], tail: [0.2, 0.3, 0] }],
] };

/** Watertrappelen, en al zwemmend een borstslag: strekken, uithalen, intrekken. `Actor` kantelt het lijf naar de snelheid. */
const TREAD: ClipDef = { free: true, loop: 0, keys: [
  [0, { move: [0, 0.05, 0], spine: [0.05, 0, 0], head: [-0.1, 0, 0.04], arm: [-0.5, 0, 1.05], forearm: [-0.3, 0, 0], hand: [0.2, 0, 0], footL: [0.1, 0.3, 0.35], footR: [0.1, 0, -0.3], soleL: [0.2, 0, 0], soleR: [0.9, 0, 0], lids: [0, 0, 0.2, 0], lips: [0.4, 0.2], tail: [0.2, 0.4, 0], gills: 0.3 }],
  [0.55, { move: [0, -0.05, 0], arm: [-0.2, 0, 0.75], forearm: [-0.6, 0, 0], hand: [-0.3, 0, 0], footL: [0.1, 0, -0.3], footR: [0.1, 0.3, 0.35], soleL: [0.9, 0, 0], soleR: [0.2, 0, 0], head: [-0.08, 0, -0.03], tail: [0.2, -0.4, 0], gills: 0.1 }],
  [1.1, { move: [0, 0.05, 0], arm: [-0.5, 0, 1.05], forearm: [-0.3, 0, 0], hand: [0.2, 0, 0], footL: [0.1, 0.3, 0.35], footR: [0.1, 0, -0.3], soleL: [0.2, 0, 0], soleR: [0.9, 0, 0], head: [-0.1, 0, 0.04], tail: [0.2, 0.4, 0], gills: 0.3 }],
] };
const STROKE: ClipDef = { free: true, loop: 0, keys: [
  [0, { spine: [0.1, 0, 0], head: [-0.75, 0, 0], arm: [-2.5, 0, 0.25], forearm: [0, 0, 0], hand: [0, 0, 0], foot: [0.05, 0, -0.1], sole: [1.1, 0, 0], squash: 0.05, lids: [0, 0, 0.5, 0], lips: [0.5, 0.2], tail: [0, 0, 0] }], [0.25, { arm: [-2.4, 0, 0.35], squash: 0.04 }],
  [0.6, { arm: [-1.1, 0, 1.3], forearm: [-0.2, 0, 0], hand: [0.4, 0, 0], head: [-0.9, 0, 0], spine: [-0.05, 0, 0], foot: [0.2, 0.45, 0.2], sole: [0.3, 0.4, 0], squash: -0.02, tail: [0.4, 0, 0] }],
  [0.85, { arm: [-0.9, 0, 0.3], forearm: [-1.7, 0, 0], hand: [0, 0, 0], foot: [0.45, 0.4, 0.1], sole: [0.3, 0.6, 0], squash: -0.03 }], [1.05, { arm: [-2.5, 0, 0.25], forearm: [0, 0, 0], foot: [0.05, 0, -0.1], sole: [1.1, 0, 0], head: [-0.75, 0, 0], spine: [0.1, 0, 0], squash: 0.05, tail: [0, 0, 0] }, 'out'], [1.25, { arm: [-2.5, 0, 0.25], squash: 0.05 }],
] };

export const ACTS = {
  cheer: { clips: [HOORAY, YES, SKIP], alert: 0.35 }, sad: { clips: [DOWN], alert: 0.3 }, ready: { clips: [SET], alert: 0.5 }, flail: { clips: [FLAIL], alert: 0 }, dizzy: { clips: [DIZZY], alert: 0 },
  wave: { clips: [HELLO], alert: 0.7 }, sit: { clips: [SEAT], alert: 0.9, free: true }, think: { clips: [THINK], alert: 0.25 }, scared: { clips: [FRIGHT], alert: 0.5 }, climb: { clips: [CLIMB], alert: 0.3 },
  tread: { clips: [TREAD], alert: 0.8, free: true }, stroke: { clips: [STROKE], alert: 0.3 }, clap: { clips: [APPLAUD], alert: 0.7 },
} satisfies Record<string, Act>;
export type ActName = keyof typeof ACTS;

/** De sprong op zijn eigen tijdlijn, een tel verschoven: 0..1 inzakken, 1..2 in de lucht, 2..3 landen en opveren. */
export const JUMP: ClipDef = { free: true, drag: 1.5, keys: [
  [0, REST], [0.7, { ...DIP, move: [0, -0.56, -0.02], spine: [0.42, 0, 0], head: [-0.24, 0, 0], arm: [1.25, 0, 0.35], lids: [0.2, 0.2, 0, 0], gaze: [0, 0.1, 0, 0.8], lips: [0.2, -0.4], wings: [0.5, 0.5, 0], tail: [0.4, 0, 0], gills: -0.2, reach: null, foot: [0.05, 0, 0], sole: [0, 0.08, 0], knee: 0.2 }], [0.98, { move: [0, -0.62, 0], squash: -0.08, foot: [0.05, 0, 0], sole: [0.1, 0.08, 0] }],
  [1.09, { move: [0, 0.18, 0], hips: [0, 0, 0], spine: [-0.14, 0, 0], chest: [-0.12, 0, 0], neck: [0, 0, 0], head: [-0.2, 0, 0], shoulder: [0, 0, 0.3], arm: [-0.25, 0, 1.7], forearm: [0, 0, 0.1], hand: [0, 0, 0], foot: [0, -0.24, -0.35], footL: [0, -0.05, -0.05], sole: [1.05, 0, 0], squash: 0.1, lids: [0, 0, 0, 0], gaze: [0, 0.12, 0.5, 0], lips: [0.4, 0.7], wings: [-0.3, 0, 0.6], tail: [-0.7, 0, 0], gills: -0.6 }, 'out'],
  [1.45, { move: [0, 0.05, 0], spine: [0.16, 0, 0.05], chest: [0.06, 0.08, 0], head: [-0.06, -0.05, 0.04], armL: [0.15, 0, 1.15], armR: [-0.3, 0, 1.45], forearm: [-0.1, 0, 0.3], footL: [0.14, 0.95, 0.5], footR: [0.12, 0.5, -0.55], soleL: [0.1, 0, 0], soleR: [1.1, 0, 0], knee: 0.35, squash: 0, lids: [0, 0, 0.6, 0], gaze: [0, 0, 0.3, 0], lips: [0.6, 0.8], wings: [1, 0, 0.8], tail: [0.3, 0.2, 0], gills: 0.3 }],
  [1.82, { move: [0, 0, 0], spine: [0.02, 0, 0], chest: [0, 0, 0], head: [0.2, 0, 0], arm: [-0.15, 0, 1.6], forearm: [0, 0, 0.25], hand: [0, 0, 0.4], foot: [0.3, 0, 0.2], sole: [-0.35, 0.1, 0], squash: 0.05, lids: [0, 0, 0, 0], gaze: [0, -0.16, 0.7, 0], lips: [0.2, 0.6], wings: [1.2, -0.1, 0.6], tail: [0.7, 0, 0], gills: 0.8 }], [2, { foot: [0.24, 0, 0.06], sole: [-0.1, 0.1, 0], squash: 0.06 }],
  [2.24, { move: [0, -0.62, 0], spine: [0.46, 0, 0], chest: [0.2, 0, 0], head: [-0.16, 0, 0], shoulder: [0, 0, 0], arm: [0.25, 0, 0.85], forearm: [-0.2, 0, 0], hand: [0.3, 0, 0], foot: [0.24, 0, 0.04], sole: [0, 0.12, 0], knee: 0.35, squash: -0.1, lids: [0, 0, 0, 1], gaze: [0, 0, 0, 0], lips: [0.2, -0.3], wings: [-0.2, 0.2, 0], tail: [-0.5, 0, 0], gills: 0.4 }, 'out'],
  [2.62, { move: [0, 0.06, 0], spine: [-0.06, 0, 0], chest: [-0.06, 0, 0], head: [-0.1, 0, 0], arm: [-0.1, 0, 0.45], forearm: [-0.35, 0, 0], hand: [0, 0, 0], foot: [0.2, 0, 0.02], squash: 0.03, lids: [0, 0, 0.4, 0], lips: [0.5, 0.3], wings: [0.3, 0, 0], tail: [0.2, 0, 0], gills: -0.2 }], [3, REST],
] };
/** Uitglijden aan het eind van een sprint: hakken in de grond, het lijf veert terug. */
export const SKID: ClipDef = { keys: [[0, REST], [0.13, { lean: [-0.16, 0], move: [0, -0.26, 0.06], spine: [0.1, 0, 0], chest: [0.1, 0, 0], head: [0.12, 0, 0], arm: [-0.75, 0, 0.55], forearm: [-0.4, 0, 0], hand: [-0.3, 0, 0.3], fist: 0, squash: -0.05, wings: [0.8, -0.2, 0], tail: [0.4, 0, 0] }, 'out'], [0.34, { lean: [0.05, 0], move: [0, 0.03, 0], spine: [-0.03, 0, 0], chest: [-0.04, 0, 0], head: [-0.06, 0, 0], arm: [0.25, 0, 0.3], forearm: [-0.3, 0, 0], squash: 0.02 }], [0.6, REST]] };
