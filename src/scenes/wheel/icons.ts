import { ShapeUtils, type Vector2 } from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import titleFont from '../../assets/title-font.json';
import wheelFont from '../../assets/wheel-font.json';
import { corners, matte, metal, TAU, type Corner, type Paint, type Rim, type Toy } from '../../world/goods/toy';

/** Dezelfde kleuren als de knoppen en borden op het scherm. */
export const UI = { ink: 0x22334e, paper: 0xfcf9f5, white: 0xffffff, red: 0xe55140, cream: 0xf7efe0, blue: 0x2a87d3, green: 0x4a9957, deep: 0x1c5d93, brick: 0xca4a3c, gold: 0xf2b633, honey: 0xffe49c, bronze: 0x9c5f12 } as const;
export const INK = matte(UI.ink), SNOW = matte(UI.white), DEEP = matte(UI.deep), GILT = metal(UI.gold);

/** De titelletters, en uit hetzelfde lettertype de tekens die alleen het rad nodig heeft. */
const font = new Font({ ...titleFont, glyphs: { ...titleFont.glyphs, ...wheelFont.glyphs } } as unknown as FontData);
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
const back = (t: Toy, rim: Rim[], paint: Paint) => plate(t, grow(rim, EDGE), LOW, 0.04, paint);
const front = (t: Toy, rim: Rim[], paint: Paint) => plate(t, rim, HIGH, 0.035, paint);

const glyphs = (text: string, size: number, fine: number) => font.generateShapes(text, size).map((s) => ({ rim: outline(s.getPoints(fine)), holes: s.holes.map((h) => outline(h.getPoints(fine))) }));

/** Woord in de letters van het logo, wit op een bord in kleur `ground`. `size` is de lettergrootte, `z` de hoogte van de ondergrond. */
export function word(t: Toy, text: string, size: number, z: number, ground: Paint) {
  const all = glyphs(text, size, 6), xs = all.flatMap((s) => s.rim.map((p) => p.x)), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  t.at({ p: [-mid, -0.29 * size, z] }, () => { for (const { rim, holes } of all) { t.cut(rim, 0.012, 0.004, SNOW); for (const hole of holes) t.at({ p: [0, 0, 0.007] }, () => t.cut(hole, 0.006, 0.002, ground)); } });
}

/** Zo hoog op het rad eindigt een getal, net onder de pinnen. */
const BROW = 0.86;
/** Getal in de titelletters, tegen de buitenkant van zijn vak: daar is een taartpunt het breedst. Past het er niet in, dan krimpt het, en lange getallen worden ook iets smaller. Met een donkere plaat eronder (`edge`), of op een wit vak zonder. */
export function digit(t: Toy, text: string, paint: Paint, face: Paint, slice: number, edge?: Paint) {
  const all = glyphs(text, 0.57, 8), xs = all.flatMap(({ rim }) => rim.map((p) => p.x)), ys = all.flatMap(({ rim }) => rim.map((p) => p.y)), low = Math.min(...xs), high = Math.max(...xs), foot = Math.min(...ys), tall = Math.max(...ys) - foot;
  // De onderkant is het krapst: daar moet het getal met wat lucht tussen de zijden passen
  const slim = text.length > 1 ? 0.88 : 1, room = Math.min(1.1, slice) * 0.87, k = Math.min(1, BROW * room / ((high - low) * slim + tall * room)), wide = k * slim;
  t.at({ p: [-wide * (low + high) / 2, BROW - k * (tall + foot), 0], s: [wide, k, 1] }, () => {
    for (const { rim, holes } of all) {
      if (edge) back(t, rim, edge); front(t, rim, paint);
      // Het gaatje in een vier of een nul ligt er donker in
      for (const hole of holes) plate(t, hole, HIGH + 0.02, 0.016, edge ?? face, 0.004);
    }
    // Een streepje eronder: een zes op zijn kop is anders een negen
    if (/^-?[69]$/.test(text)) t.at({ p: [(low + high) / 2 + (text.length > 1 ? 0.11 : 0), foot - 0.07, 0] }, () => { const bar = block(0.08, 0.02, 0.018); if (edge) back(t, bar, edge); front(t, bar, paint); });
  });
}
