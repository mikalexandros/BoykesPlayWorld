import { ShapeUtils, type Vector2 } from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import type { WheelSlot } from '../../game/wheel';
import fontData from '../../assets/title-font.json';
import { corners, enamel, GOLD, matte, TAU, type Corner, type Paint, type Rim, type Toy } from '../../world/goods/toy';

/** Dezelfde kleuren als de kaartjes en stationsborden. */
export const UI = { ink: 0x1d2b53, paper: 0xfff6e0, white: 0xffffff, red: 0xef3e36, yellow: 0xffc61a, blue: 0x1789e6, green: 0x2fb457, violet: 0x6a4bd8, orange: 0xff8a1f, teal: 0x17b8b0 } as const;
export const INK = matte(UI.ink), SNOW = matte(UI.white);

const font = new Font(fontData as unknown as FontData);
/** Omtrek zoveel groter (of kleiner), punt voor punt langs zijn eigen richting. */
export const grow = (rim: Rim[], by: number): Rim[] => rim.map(({ x, y, nx, ny }) => ({ x: x + nx * by, y: y + ny * by, nx, ny }));
export const round = (r: number, n = 24): Rim[] => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, nx = Math.cos(a), ny = Math.sin(a); return { x: nx * r, y: ny * r, nx, ny }; });
export const block = (w: number, h: number, r: number): Rim[] => corners([[-w, -h, r], [w, -h, r], [w, h, r], [-w, h, r]], true, 0.3);
/** Omtrek van losse punten, tegen de klok in en zonder dubbele. */
const outline = (points: Vector2[]): Rim[] => {
  const own = points.filter((p, i) => p.distanceTo(points[(i + 1) % points.length]) > 1e-4);
  return corners((ShapeUtils.isClockWise(own) ? own.reverse() : own).map(({ x, y }): Corner => [x, y]), true);
};

/** Alle tekens zijn van dezelfde maker: een dikke plaat verf op een donkere plaat die er rondom onderuit steekt. */
const EDGE = 0.032, LOW = 0.04, HIGH = 0.085;
const plate = (t: Toy, rim: Rim[], z: number, thick: number, paint: Paint, bevel = 0.012) => t.at({ p: [0, 0, z + thick / 2] }, () => t.cut(rim, thick, bevel, paint));
const back = (t: Toy, rim: Rim[], z = LOW) => plate(t, grow(rim, EDGE), z, 0.04, INK);
const front = (t: Toy, rim: Rim[], paint: Paint = SNOW, z = HIGH) => plate(t, rim, z, 0.035, paint);

/** Woord in de letters van het logo, vlak op een bord. `size` is de lettergrootte, `z` de hoogte van de ondergrond. */
export function word(t: Toy, text: string, size: number, z: number) {
  const shapes = font.generateShapes(text, size), all = shapes.map((s) => ({ rim: outline(s.getPoints(6)), holes: s.holes.map((h) => outline(h.getPoints(6))) }));
  const xs = all.flatMap((s) => s.rim.map((p) => p.x)), low = Math.min(...all[0].rim.map((p) => p.y)), high = Math.max(...all[1].rim.map((p) => p.y)), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  t.at({ p: [-mid, -(low + high) / 2, z] }, () => { for (const { rim } of all) t.cut(rim, 0.012, 0.004, SNOW); });
}

/** Cijfer met de hand van de titelletters. */
function digit(t: Toy, n: number) {
  const [shape] = font.generateShapes(String(n), 0.57), rim = outline(shape.getPoints(8)), xs = rim.map((p) => p.x), ys = rim.map((p) => p.y);
  t.at({ p: [-(Math.min(...xs) + Math.max(...xs)) / 2, 0.645 - (Math.min(...ys) + Math.max(...ys)) / 2, 0] }, () => {
    back(t, rim); front(t, rim);
    // Het gaatje in de vier ligt er donker in
    for (const hole of shape.holes) plate(t, outline(hole.getPoints(8)), HIGH + 0.02, 0.016, INK, 0.004);
  });
}

const PIPS: Record<number, readonly (readonly [number, number])[]> = { 1: [[0, 0]], 3: [[-1, 1], [0, 0], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]] };
function die(t: Toy, n: number, size: number, body: Paint, pip: Paint) {
  const rim = block(size, size, size * 0.42);
  back(t, rim); front(t, rim, body);
  for (const [x, y] of PIPS[n]) t.at({ p: [x * size * 0.52, y * size * 0.52, HIGH + 0.036] }, () => t.cut(round(size * 0.21, 14), 0.012, 0.004, pip));
}
/** Twee dobbelstenen half over elkaar: gooi er twee. */
function twoDice(t: Toy) {
  t.at({ p: [-0.05, 0.545, 0], r: [0, 0, 0.16] }, () => die(t, 3, 0.106, SNOW, INK));
  t.at({ p: [0.07, 0.745, 0.03], r: [0, 0, -0.2] }, () => die(t, 5, 0.106, SNOW, INK));
}
/** De rode dobbelsteen met een pijl die terugdraait. */
function backDie(t: Toy) {
  const R = 0.17, w = 0.034, from = -0.45, to = 2.5, n = 14, at = (a: number, r: number, soft = 0): Corner => [Math.cos(a) * r, Math.sin(a) * r, soft], arc = Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n);
  const arrow = corners([...arc.map((a, i) => at(a, R + w, i ? 0 : 0.02)), at(to - 0.06, R + 0.088, 0.02), at(to + 0.6, R + 0.005, 0.02), at(to - 0.06, R - 0.088, 0.02), ...arc.reverse().map((a, i) => at(a, R - w, i === n ? 0.02 : 0))], true);
  t.at({ p: [0, 0.68, 0] }, () => { back(t, arrow); front(t, arrow); });
  t.at({ p: [0.006, 0.6, 0.012], r: [0, 0, -0.12] }, () => die(t, 1, 0.1, enamel(UI.red), SNOW));
}
/** Gekruiste zwaarden: één tegen één. Dezelfde als op de duelhandschoen uit de winkel. */
function swords(t: Toy) {
  const blade = corners([[-0.05, -0.1], [0.05, -0.1], [0.05, 0.19, 0.03], [0, 0.275, 0.012], [-0.05, 0.19, 0.03]], true), guard = block(0.12, 0.028, 0.026), grip = block(0.03, 0.05, 0.015), knob = round(0.04);
  for (const s of [1, -1]) t.at({ p: [0, 0.645, s > 0 ? 0 : 0.05], r: [0, 0, s * 0.55] }, () => {
    back(t, blade); front(t, blade);
    t.at({ p: [0, -0.145, 0] }, () => { back(t, grip); front(t, grip, matte(UI.teal)); }); t.at({ p: [0, -0.2, 0.008] }, () => { back(t, knob); front(t, knob, GOLD); });
    t.at({ p: [0, -0.1, 0.012] }, () => { back(t, guard); front(t, guard, GOLD); });
  });
}
/** Vier pionnen in de kleuren van de helden: iedereen tegen iedereen. */
function crowd(t: Toy) {
  const body = corners([[-0.1, 0, 0.035], [0.1, 0, 0.035], [0.075, 0.06, 0.03], [0.036, 0.14, 0.08], [0.036, 0.2], [-0.036, 0.2], [-0.036, 0.14, 0.08], [-0.075, 0.06, 0.03]], true, 0.3), head = round(0.07);
  const pawn = (x: number, y: number, z: number, hex: number, s = 1) => t.at({ p: [x, y, z], s: [s, s, 1] }, () => { back(t, body); t.at({ p: [0, 0.215, 0] }, () => { back(t, head); front(t, head, enamel(hex), HIGH + 0.012); }); front(t, body, enamel(hex)); });
  pawn(0, 0.585, 0, UI.red, 0.82); pawn(-0.102, 0.525, 0.025, UI.blue, 0.82); pawn(0.102, 0.525, 0.025, UI.green, 0.82); pawn(0, 0.385, 0.05, UI.yellow, 0.92);
}

export const icon = (t: Toy, s: WheelSlot) => (s.kind === 'steps' ? digit(t, s.steps) : { double: twoDice, back: backDie, duel: swords, party: crowd }[s.kind](t));
