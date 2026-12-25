import { ShapeUtils, type Vector2 } from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import fontData from '../../assets/title-font.json';
import { corners, matte, TAU, type Corner, type Paint, type Rim, type Toy } from '../../world/goods/toy';

/** Dezelfde kleuren als de kaartjes en stationsborden. */
export const UI = { ink: 0x22334e, paper: 0xfcf9f5, white: 0xffffff, red: 0xe55140, cream: 0xf7efe0, blue: 0x2a87d3, green: 0x4a9957, deep: 0x1c5d93 } as const;
export const INK = matte(UI.ink), SNOW = matte(UI.white), DEEP = matte(UI.deep);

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
const back = (t: Toy, rim: Rim[], paint: Paint) => plate(t, grow(rim, EDGE), LOW, 0.04, paint);
const front = (t: Toy, rim: Rim[], paint: Paint) => plate(t, rim, HIGH, 0.035, paint);

/** Woord in de letters van het logo, vlak op een bord. `size` is de lettergrootte, `z` de hoogte van de ondergrond. */
export function word(t: Toy, text: string, size: number, z: number) {
  const shapes = font.generateShapes(text, size), all = shapes.map((s) => ({ rim: outline(s.getPoints(6)), holes: s.holes.map((h) => outline(h.getPoints(6))) }));
  const xs = all.flatMap((s) => s.rim.map((p) => p.x)), low = Math.min(...all[0].rim.map((p) => p.y)), high = Math.max(...all[1].rim.map((p) => p.y)), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  t.at({ p: [-mid, -(low + high) / 2, z] }, () => { for (const { rim } of all) t.cut(rim, 0.012, 0.004, SNOW); });
}

/** Getal in de titelletters, midden in zijn vak. Past het er niet in, dan krimpt het. Wit op blauw of rood, met een donkere plaat eronder (`edge`); op een wit vak donkerblauw en verder niets. */
export function digit(t: Toy, n: number, paint: Paint, room: number, edge?: Paint) {
  const all = font.generateShapes(String(n), 0.57).map((s) => ({ rim: outline(s.getPoints(8)), holes: s.holes.map((h) => outline(h.getPoints(8))) }));
  const xs = all.flatMap(({ rim }) => rim.map((p) => p.x)), ys = all.flatMap(({ rim }) => rim.map((p) => p.y)), low = Math.min(...xs), high = Math.max(...xs), k = Math.min(1, room / (high - low));
  t.at({ p: [-k * (low + high) / 2, 0.645 - k * (Math.min(...ys) + Math.max(...ys)) / 2, 0], s: [k, k, 1] }, () => {
    for (const { rim, holes } of all) {
      if (edge) back(t, rim, edge); front(t, rim, paint);
      // Het gaatje in een vier of een nul ligt er donker in
      for (const hole of holes) plate(t, hole, HIGH + 0.02, 0.016, edge ?? SNOW, 0.004);
    }
    // Een streepje eronder: een zes op zijn kop is anders een negen
    if (n === 6 || n === 9) t.at({ p: [(low + high) / 2, Math.min(...ys) - 0.07, 0] }, () => { const bar = block(0.08, 0.02, 0.018); if (edge) back(t, bar, edge); front(t, bar, paint); });
  });
}
