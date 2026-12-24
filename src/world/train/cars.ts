import { Bone, Color, Group } from 'three';
import { BLUE, enamel, PLANK, RED, ROPE, shade, TEAL, WHITE, WOOD, YELLOW } from '../props';
import { V } from '../sculpt';
import { disc, rounded, spot, type Fit, type Label } from '../stationKit';
import { GAUGE } from './track';
import type { Plates, Works } from './works';

/*
 * De vijf wagens. Elke wagen kijkt naar +z, links is +x, en y = 0 is de bovenkant van de rails. Aan `root` zit de plek op het spoor,
 * aan `body` alles wat op de veren staat, en elke as draait los.
 */
export const INK = 0x26386b, GLASS = 0xffe9a8;
const NUT = 0xa35a28, NUT_LOW = 0x7d3f1c, NUT_EYE = 0x43200f;

export class Car {
  readonly root = new Group(); readonly body = new Bone();
  readonly axles: { bone: Bone; r: number }[] = [];
  constructor(/** Lengte over de buffers. */ readonly length: number, /** Plek van de assen, van voor naar achter. */ readonly at: readonly number[], r: number) {
    this.root.add(this.body);
    for (const z of at) { const bone = new Bone(); bone.position.set(0, r, z); this.root.add(bone); this.axles.push({ bone, r }); }
  }
}

export const SHEET = {
  name: { x: 0, y: 0, w: 640, h: 160, draw: enamel('Zeetrein', '#1789e6') },
  one: { x: 640, y: 0, w: 192, h: 192, draw: (g, w) => { g.fillStyle = '#ffc61a'; g.fillRect(-w / 2, -w / 2, w, w); g.fillStyle = '#26386b'; g.font = `${w * 0.82}px "Cherry Bomb One", "Arial Rounded MT Bold", sans-serif`; g.fillText('1', 0, w * 0.05); } },
  first: { x: 0, y: 160, w: 512, h: 128, draw: enamel('eerste klas', '#26386b', '#ffc61a') },
  feast: { x: 0, y: 288, w: 640, h: 128, draw: enamel('naar het feest', '#ef3e36') },
  bags: { x: 0, y: 416, w: 512, h: 128, draw: enamel('bagage', '#26386b') },
} satisfies Record<string, Label>;

const flat = (hex: number) => { const c = new Color(hex); return () => c; };
/** Bol dak langs z: een dikke rand en het hoogste punt in het midden. */
const vault = (w: number, rise: number, rim: number, n = 10) => [[w / 2, 0], ...Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * Math.PI) * w / 2, rim + Math.sin(i / n * Math.PI) * rise] as const), [-w / 2, 0]] as [number, number][];
/** Kokosnoot met zijn drie oogjes naar `ry`. */
function nut(w: Works, f: Fit, r = 0.3) {
  w.at(f, () => {
    w.blob(V(0, 0, 0), [r, r * 0.96, r], (t) => new Color(t < 0.4 ? NUT_LOW : NUT), { n: 6, m: 9 });
    for (const [x, y, s] of [[-0.3, 0.3, 0.13], [0.3, 0.3, 0.13], [0, -0.06, 0.17]]) w.blob(V(x * r, y * r + r * 0.12, r * 0.86), r * s, flat(NUT_EYE), { n: 3, m: 6 });
  });
}
/** Reiskoffer met twee riemen en een handvat; staat met zijn onderkant op `f`. */
function trunk(w: Works, f: Fit, x: number, y: number, z: number, hex: number) {
  w.at(f, () => {
    w.block(x, y, z, hex, { y: y / 2 }, 0.08); for (const s of [-0.28, 0.28]) w.block(x * 0.11, y + 0.05, z + 0.05, WHITE, { x: x * s, y: y / 2 }, 0.04);
    w.block(x * 0.26, 0.12, 0.12, INK, { y: y + 0.07 }, 0.04); w.block(0.16, 0.14, 0.06, YELLOW, { y: y * 0.62, z: z / 2 + 0.02 }, 0.02);
  });
}

/** Wielstel: inktblauwe band, gekleurde schijf, dikke witte spaken en een koperen naaf. */
function wheelset(w: Works, { bone, r }: Car['axles'][number], face: number, spokes: number) {
  w.on(bone);
  w.block(GAUGE * 2, 0.16, 0.16, INK, {}, 0.05);
  for (const s of [-1, 1]) w.at({ x: s * GAUGE, ry: Math.PI / 2 }, () => {
    w.slab(disc(r, 24), 0.2, INK, {}, 0.05); w.slab(disc(r + 0.07, 24), 0.07, INK, { z: -s * 0.1 }, 0.02); w.slab(disc(r * 0.8, 20), 0.03, face, { z: s * 0.1 }, 0.01);
    for (let i = 0; i < spokes; i++) w.block(r * 1.6, r * 0.2, 0.07, WHITE, { z: s * 0.12, rz: i / spokes * Math.PI }, 0.025);
    w.slab(disc(r * 0.27, 12), 0.1, YELLOW, { z: s * 0.15 }, 0.03);
  });
}
/** Onderstel dat onder elke wagen past, met buffers en een stevige koppeling. */
function chassis(w: Works, car: Car, hex: number) {
  const end = car.length / 2;
  w.on(car.body);
  w.block(1.3, 0.3, car.length - 0.5, INK, { y: 0.84 });
  for (const s of [-1, 1]) {
    w.block(2.5, 0.34, 0.24, hex, { y: 0.88, z: s * (end - 0.3) }, 0.06); w.block(0.24, 0.2, 0.44, INK, { y: 0.84, z: s * (end - 0.06) }, 0.05);
    for (const x of [-0.86, 0.86]) w.turned([[0.1, 0], [0.1, 0.12], [0.2, 0.14], [0.2, 0.2], [0, 0.23]], [INK, INK, YELLOW, YELLOW], { x, y: 0.9, z: s * (end - 0.2), rx: s * Math.PI / 2 }, 12);
    for (const z of car.at) w.block(0.22, 0.34, 0.5, INK, { x: s * (GAUGE + 0.24), y: 0.62, z }, 0.06);
    // Opstapje over de hele lengte
    w.block(0.4, 0.1, car.length - 2, shade(hex, 0.94), { x: s * 1.3, y: 0.62 }, 0.04);
  }
  for (const a of car.axles) wheelset(w, a, hex, 2);
}

/** Alles wat aan de locomotief los beweegt. */
export interface Gear { rods: readonly { link: Bone; drive: Bone; side: 1 | -1 }[]; bell: Bone }
/** Straal van de kruk, lengte van de drijfstang en hoogte van de cilinder. */
const CRANK = 0.36, REACH = 1.5, PISTON = 0.86;
export const FUNNEL = V(0, 4.74, 1.78), WHISTLE = V(0.36, 4.42, -0.72);

export function locomotive(w: Works, lit: Works, p: Plates, car: Car): Gear {
  const { body } = car, H = Math.PI / 2;
  w.on(body);
  w.block(1.3, 0.36, 5.3, INK, { y: 0.9 }); w.block(2.76, 0.14, 4.9, WHITE, { y: 1.18, z: 0.02 }, 0.05);
  for (const s of [-1, 1]) {
    w.block(2.76, 0.46, 0.3, RED, { y: 0.92, z: s * 2.56 }, 0.07);
    for (const x of [-0.9, 0.9]) w.turned([[0.14, 0], [0.14, 0.16], [0.3, 0.18], [0.31, 0.27], [0, 0.32]], [INK, INK, YELLOW, YELLOW], { x, y: 0.94, z: s * 2.7, rx: s * H }, 16);
  }
  w.block(0.24, 0.2, 0.44, INK, { y: 0.84, z: -2.84 }, 0.05);
  // Boeggolfbreker: twee dikke rood-witte platen in een punt
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) w.block(0.47, 0.5, 0.18, i % 2 ? RED : WHITE, { x: s * (0.22 + i * 0.43), y: 0.36, z: 3 - i * 0.2, ry: s * 0.44, rx: 0.16 }, 0.05, 0.9, 1.04);
  // Ketel, rookkast en het koperen front
  w.at({ y: 2.12, rx: H }, () => {
    w.turned([[0.98, -1.2], [1, -0.2], [1, 1.2]], RED, {}, 30);
    for (const z of [-0.42, 0.62]) w.turned([[0.99, -0.09], [1.05, -0.07], [1.05, 0.07], [0.99, 0.09]], YELLOW, { y: z }, 30);
    w.turned([[1, 1.16], [1.1, 1.2], [1.12, 1.3], [1.12, 2.06], [1.04, 2.16], [0.9, 2.18]], INK, {}, 30);
    w.turned([[0.98, 2.14], [0.98, 2.22], [0.9, 2.28], [0.8, 2.26]], YELLOW, {}, 30); w.turned([[0.84, 2.24], [0.78, 2.3], [0.4, 2.38], [0, 2.4]], BLUE, {}, 30);
    w.turned([[0.38, 2.36], [0.38, 2.46], [0.34, 2.49], [0, 2.49]], YELLOW, {}, 20);
  });
  p.on(body).put(SHEET.one, disc(0.33, 20), spot({ y: 2.12, z: 2.5 }));
  for (const [x, y] of [[-0.62, 0.62], [0.62, 0.62], [-0.62, -0.62], [0.62, -0.62]].map(([a, b]) => [a * 1.02, b * 1.02])) w.block(0.2, 0.2, 0.12, YELLOW, { x: x * 0.94, y: 2.12 + y * 0.94, z: 2.26, rz: Math.atan2(y, x) }, 0.03);
  // Twee koplampen hoog op de rookkast
  lit.on(body);
  for (const s of [-1, 1]) {
    w.turned([[0, -0.34], [0.2, -0.3], [0.31, -0.16], [0.33, 0.14], [0.36, 0.16], [0.36, 0.24], [0.28, 0.24]], [INK, INK, INK, INK, YELLOW, YELLOW, YELLOW], { x: s * 0.8, y: 3.06, z: 1.96, rx: H }, 18);
    lit.turned([[0.29, 0.2], [0.24, 0.27], [0, 0.32]], 0xfff3cf, { x: s * 0.8, y: 3.06, z: 1.96, rx: H }, 16);
    // Waterbak met het naambord
    w.block(0.56, 0.8, 2.2, RED, { x: s * 1.08, y: 1.62, z: 0.2 }, 0.1); w.block(0.62, 0.1, 2.3, WHITE, { x: s * 1.08, y: 2.02, z: 0.2 }, 0.04);
    p.put(SHEET.name, rounded(1.86, 0.46, 0.1), spot({ x: s * 1.375, y: 1.6, z: 0.2, ry: s * H }));
    w.at({ x: s * 1.12, y: PISTON, z: 2, rx: H }, () => { w.turned([[0.2, -0.56], [0.36, -0.54], [0.36, 0.5], [0.3, 0.56]], RED, {}, 18); for (const y of [-0.5, 0.46]) w.turned([[0.36, -0.07], [0.4, -0.05], [0.4, 0.05], [0.36, 0.07]], YELLOW, { y }, 18); w.turned([[0.3, 0.55], [0.12, 0.62], [0, 0.64]], YELLOW, {}, 14); });
  }
  // Schoorsteen met een koperen kroon, stoomdom, fluit
  w.turned([[0.54, 0], [0.54, 0.1], [0.4, 0.22], [0.36, 0.66], [0.42, 0.92], [0.62, 1.2]], INK, { x: 0, y: 3.1, z: FUNNEL.z }, 24);
  w.turned([[0.62, 1.16], [0.72, 1.24], [0.74, 1.34], [0.72, 1.5], [0.6, 1.56], [0.5, 1.5], [0.44, 1.2]], [YELLOW, YELLOW, YELLOW, YELLOW, YELLOW, INK, INK], { x: 0, y: 3.1, z: FUNNEL.z }, 24);
  w.turned([[0.5, 0], [0.5, 0.1], [0.43, 0.2], [0.43, 0.44], [0.36, 0.64], [0.18, 0.76], [0, 0.78]], YELLOW, { y: 3.04, z: -0.02 }, 22);
  w.turned([[0.1, 0], [0.1, 0.22], [0.16, 0.26], [0.16, 0.5], [0.08, 0.56], [0, 0.56]], YELLOW, { x: WHISTLE.x, y: WHISTLE.y - 0.56, z: WHISTLE.z }, 12);
  // Bel in een stevige beugel
  const bell = new Bone(); bell.position.set(0, 3.72, 0.94); body.add(bell);
  for (const s of [-1, 1]) w.block(0.13, 0.72, 0.18, INK, { x: s * 0.42, y: 3.4, z: 0.94 }, 0.04); w.block(0.98, 0.14, 0.2, INK, { y: 3.78, z: 0.94 }, 0.05);
  w.on(bell).turned([[0, 0.02], [0.1, 0], [0.18, -0.08], [0.22, -0.3], [0.33, -0.46], [0.33, -0.53], [0.24, -0.52], [0, -0.4]], YELLOW, {}, 18); w.blob(V(0, -0.54, 0), 0.09, flat(INK), { n: 4, m: 8 });
  // Machinistenhuis: lage wanden, open ramen, bol dak
  w.on(body);
  for (const s of [-1, 1]) {
    w.block(0.2, 1.3, 1.46, RED, { x: s * 1.26, y: 1.86, z: -1.6 }, 0.07); w.block(0.32, 0.14, 1.3, WHITE, { x: s * 1.26, y: 2.54, z: -1.6 }, 0.05);
    for (const z of [-0.98, -2.22]) w.block(0.24, 1.2, 0.26, RED, { x: s * 1.24, y: 3, z }, 0.06);
    w.block(0.24, 0.3, 1.5, RED, { x: s * 1.24, y: 3.62, z: -1.6 }, 0.06);
    w.turned([[0.34, 0], [0.34, 0.06], [0.24, 0.08]], WHITE, { x: s * 0.86, y: 3.28, z: -0.8, rx: H }, 18); lit.turned([[0.25, 0], [0, 0.03]], GLASS, { x: s * 0.86, y: 3.28, z: -0.74, rx: H }, 14);
  }
  w.block(2.7, 2.55, 0.2, RED, { y: 2.5, z: -0.92 }, 0.07); w.block(2.7, 1.3, 0.2, RED, { y: 1.86, z: -2.26 }, 0.07);
  w.slab(vault(3.16, 0.4, 0.2), 2.06, INK, { y: 3.72, z: -1.6 }, 0.07); for (const s of [-1, 1]) w.block(0.16, 0.13, 2.12, YELLOW, { x: s * 1.55, y: 3.8, z: -1.6 }, 0.05);
  w.block(0.8, 0.14, 0.7, RED, { y: 4.33, z: -1.7 }, 0.05);
  // Stookbak vol kokosnoten
  w.block(2.5, 0.96, 0.62, RED, { y: 1.72, z: -2.5 }, 0.08); w.block(2.62, 0.13, 0.72, WHITE, { y: 2.2, z: -2.5 }, 0.05);
  for (const [x, y, z, a] of [[-0.86, 2.4, -2.5, 3], [-0.28, 2.42, -2.6, 2.6], [0.32, 2.4, -2.52, 3.5], [0.88, 2.42, -2.55, 2.9], [-0.55, 2.82, -2.56, 3.3], [0.05, 2.86, -2.5, 2.8], [0.6, 2.82, -2.58, 3.1]]) nut(w, { x, y, z, ry: a });
  // Wielen en stangen
  for (const a of car.axles) {
    wheelset(w, a, RED, 3);
    for (const [s, y, z] of [[1, 0, CRANK], [-1, CRANK, 0]]) w.turned([[0.12, 0], [0.12, 0.2], [0, 0.2]], YELLOW, { x: s * (GAUGE + 0.14), y, z, rz: -s * H }, 10);
  }
  const span = car.at[0] - car.at[1], rods = ([1, -1] as const).map((side) => {
    const link = new Bone(), drive = new Bone(); body.add(link, drive);
    w.on(link).block(0.12, 0.2, span + 0.34, WHITE, {}, 0.05); for (const z of [-span / 2, span / 2]) w.slab(disc(0.17, 14), 0.16, WHITE, { z, ry: H }, 0.04);
    w.on(drive).block(0.12, 0.2, REACH + 0.1, 0xdfe6f6, { z: REACH / 2 }, 0.05); w.slab(disc(0.16, 14), 0.16, YELLOW, { ry: H }, 0.04); w.block(0.22, 0.26, 0.3, YELLOW, { z: REACH }, 0.05);
    return { link, drive, side };
  });
  return { rods, bell };
}
/** Zet krukken en stangen op de stand van de wielen. */
export function crank({ rods }: Gear, car: Car, turn: number) {
  const [{ r }] = car.axles, [front, rear] = car.at;
  for (const { link, drive, side } of rods) {
    const y = r + CRANK * (side > 0 ? -Math.sin(turn) : Math.cos(turn)), z = CRANK * (side > 0 ? Math.cos(turn) : Math.sin(turn)), x = side * (GAUGE + 0.3);
    link.position.set(x, y, (front + rear) / 2 + z); drive.position.set(x + side * 0.14, y, front + z); drive.rotation.x = -Math.asin((PISTON - y) / REACH);
  }
}

/** Zitplaatsen in de open wagen, zigzag zodat je iedereen ziet: van opzij, van voren en van achteren. */
export const SEATS = [[0.56, 1.86], [-0.56, 0.68], [0.56, -0.5], [-0.56, -1.68]] as const;
export const FLOOR = 1.04;

/** Open rijtuig voor de spelers: lage wanden met een doorgang in het midden, vier dikke stoelen en een ronde kop en staart. */
export function openCoach(w: Works, lit: Works, p: Plates, car: Car) {
  chassis(w, car, BLUE);
  const L = car.length - 0.5, end = L / 2, H = Math.PI / 2, bow = (h: number) => [[1.38, 0], [1.38, h * 0.62], [1.24, h * 0.86], [0.92, h * 0.97], [0.4, h], [-0.4, h], [-0.92, h * 0.97], [-1.24, h * 0.86], [-1.38, h * 0.62], [-1.38, 0]] as [number, number][];
  w.on(car.body).block(2.7, 0.2, L, PLANK, { y: FLOOR - 0.1 }, 0.05); lit.on(car.body);
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) {
      const long = end - 0.62, at = z * (0.62 + long / 2);
      w.block(0.2, 0.8, long, BLUE, { x: s * 1.3, y: FLOOR + 0.32, z: at }, 0.07); w.block(0.34, 0.16, long + 0.06, WHITE, { x: s * 1.3, y: FLOOR + 0.78, z: at }, 0.06);
      w.turned([[0.13, 0], [0.13, 0.9], [0.2, 0.94], [0.2, 1.06], [0.1, 1.14], [0, 1.15]], [WHITE, WHITE, YELLOW, YELLOW], { x: s * 1.3, y: FLOOR - 0.04, z: z * 0.62 }, 12);
    }
    p.on(car.body).put(SHEET.first, rounded(1.5, 0.4, 0.08), spot({ x: s * 1.406, y: FLOOR + 0.3, z: s * 1.62, ry: s * H }));
    // Kop en staart, met een lantaarn erop
    const h = s > 0 ? 1.1 : 1.36; w.slab(bow(h + 0.12), 0.2, WHITE, { y: FLOOR - 0.12, z: s * (end - 0.06) }, 0.06); w.slab(bow(h), 0.3, BLUE, { y: FLOOR - 0.12, z: s * (end - 0.06) }, 0.05);
    const y = FLOOR + h - 0.02, z = s * (end - 0.06); w.turned([[0.2, 0], [0.2, 0.08], [0.13, 0.12]], YELLOW, { y, z }, 14); lit.turned([[0.13, 0.1], [0.2, 0.2], [0.2, 0.36], [0.12, 0.44]], GLASS, { y, z }, 14); w.turned([[0.2, 0.42], [0.2, 0.48], [0.07, 0.56], [0, 0.6]], YELLOW, { y, z }, 14);
  }
  // Elke stoel een eigen kleur: dezelfde vier als de spelers
  SEATS.forEach(([x, z], i) => w.at({ x, y: FLOOR, z }, () => {
    const hex = [RED, 0x2f9df0, YELLOW, 0x35b45a][i];
    w.block(0.94, 0.38, 0.62, WHITE, { y: 0.19, z: -0.06 }, 0.06); w.block(0.98, 0.18, 0.7, hex, { y: 0.46, z: -0.05 }, 0.08);
    w.slab([[0.5, 0], [0.5, 0.56], [0.4, 0.74], [0.2, 0.82], [-0.2, 0.82], [-0.4, 0.74], [-0.5, 0.56], [-0.5, 0]], 0.2, hex, { y: 0.34, z: -0.5, rx: -0.14 }, 0.07);
  }));
}

/** Dicht rijtuig met drie grote ramen per kant. De ruimte erachter is een warm verlicht schot, daar zie je de reizigers goed tegen. */
export function closedCoach(w: Works, lit: Works, p: Plates, car: Car, hex: number, roof: number) {
  chassis(w, car, hex);
  const L = car.length - 0.44, H = Math.PI / 2, W = 2.76;
  w.on(car.body).block(W, 1.06, L, hex, { y: 1.5 }, 0.1); w.block(W + 0.16, 0.16, L + 0.12, WHITE, { y: 2.06 }, 0.06); lit.on(car.body).block(0.14, 1.3, L - 0.3, GLASS, { y: 2.7 }, 0.03, 0.96);
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) { w.block(0.26, 1.24, 0.34, hex, { x: s * (W / 2 - 0.13), y: 2.7, z: z * (L / 2 - 0.17) }, 0.07); w.block(0.2, 1.24, 0.24, hex, { x: s * (W / 2 - 0.11), y: 2.7, z: z * 0.68 }, 0.06); }
    w.block(0.24, 0.34, L, hex, { x: s * (W / 2 - 0.12), y: 3.28 }, 0.07);
    for (const z of [-1, 0, 1]) w.block(0.08, 0.26, 1.16, roof, { x: s * (W / 2 - 0.2), y: 3.04, z: z * 1.3 }, 0.03, 0.96);
    p.on(car.body).put(SHEET.feast, rounded(2.3, 0.46, 0.09), spot({ x: s * (W / 2 + 0.006), y: 1.56, ry: s * H }));
    // Kopwand met een deur
    w.block(W - 0.1, 1.4, 0.18, hex, { y: 2.68, z: s * (L / 2 - 0.1) }, 0.06); w.slab(rounded(0.98, 1.9, 0.24), 0.14, WHITE, { y: 2.02, z: s * (L / 2 + 0.02) }, 0.04); lit.slab(rounded(0.6, 0.7, 0.18), 0.1, GLASS, { y: 2.5, z: s * (L / 2 + 0.07) }, 0.02);
    w.block(0.16, 0.13, L + 0.42, WHITE, { x: s * (W / 2 + 0.14), y: 3.5 }, 0.05); w.turned([[0.16, 0], [0.16, 0.12], [0.34, 0.16], [0.34, 0.26], [0.12, 0.34], [0, 0.35]], WHITE, { y: 3.98, z: s * 1.16 }, 16);
  }
  w.slab(vault(W + 0.36, 0.46, 0.18), L + 0.36, roof, { y: 3.42 }, 0.08);
}

/** Waar de verstekeling zit, en de losse kokosnoot op zijn hoofd als hij onderduikt. */
export const NEST = V(0, 1.12, -1.12), LID = 2.94;
/** Bagagewagen: vier koffers in de kleuren van de spelers, kokosnoten voor vanavond en een rood sluitlicht. Geeft de losse kokosnoot terug. */
export function luggageVan(w: Works, lit: Works, p: Plates, car: Car): Bone {
  chassis(w, car, TEAL);
  const L = car.length - 0.44, H = Math.PI / 2;
  w.on(car.body).block(2.7, 0.7, L, TEAL, { y: 1.34 }, 0.1); w.block(2.86, 0.16, L + 0.14, WHITE, { y: 1.72 }, 0.06); w.block(2.4, 0.06, L - 0.32, WOOD, { y: 1.8 }, 0.02);
  for (const s of [-1, 1]) p.on(car.body).put(SHEET.bags, rounded(1.5, 0.4, 0.08), spot({ x: s * 1.356, y: 1.36, ry: s * H }));
  trunk(w, { x: -0.5, y: 1.82, z: 1.24, ry: 0.06 }, 1.5, 0.92, 0.86, RED); trunk(w, { x: 0.74, y: 1.82, z: 1.2, ry: H - 0.08 }, 1.3, 0.72, 0.72, 0x2f9df0);
  trunk(w, { x: -0.34, y: 2.76, z: 1.26, ry: -0.2 }, 1.06, 0.6, 0.6, YELLOW); trunk(w, { x: 0.74, y: 2.56, z: 1.16, ry: H + 0.24 }, 0.86, 0.5, 0.52, 0x35b45a);
  // Krat kokosnoten
  w.at({ y: 1.82, z: -1.12 }, () => {
    w.block(2.1, 0.62, 1.5, shade(WOOD, 0.8), { y: 0.31 }, 0.03);
    for (const y of [0.14, 0.52]) { for (const s of [-1, 1]) { w.block(2.24, 0.2, 0.12, WOOD, { y, z: s * 0.76 }, 0.04); w.block(0.12, 0.2, 1.5, WOOD, { y, x: s * 1.06 }, 0.04); } }
    for (const x of [-1, 1]) for (const z of [-1, 1]) w.block(0.2, 0.78, 0.2, ROPE, { x: x * 1.04, y: 0.38, z: z * 0.74 }, 0.04);
    for (const [x, y, z, a, r] of [[-0.68, 0.72, 0.4, 0.4, 0.32], [0, 0.7, 0.54, 0, 0.31], [0.68, 0.72, 0.38, -0.5, 0.32], [-0.66, 0.72, -0.36, 2.8, 0.32], [0.02, 0.7, -0.52, 3.3, 0.31], [0.7, 0.72, -0.36, 3.6, 0.32], [-0.68, 1.04, 0.02, 1.9, 0.3], [0.68, 1.06, 0.02, -1.7, 0.3]]) nut(w, { x, y, z, ry: a }, r);
  });
  // Reddingsboei achterop, met het sluitlicht erboven
  const back = -L / 2 - 0.08; w.block(1.3, 1, 0.16, TEAL, { y: 1.9, z: back + 0.06 }, 0.06);
  for (let i = 0; i < 8; i++) w.tube((t) => V(Math.cos((i + t) * 0.7854) * 0.4, 1.94 + Math.sin((i + t) * 0.7854) * 0.4, back - 0.08), () => 0.14, flat(i % 2 ? WHITE : RED), 3, 8);
  w.turned([[0.18, 0], [0.18, 0.08], [0.12, 0.1]], INK, { y: 2.4, z: back }, 12); lit.on(car.body).turned([[0.12, 0.08], [0.2, 0.18], [0.2, 0.34], [0.1, 0.42]], RED, { y: 2.4, z: back }, 14); w.turned([[0.2, 0.4], [0.2, 0.46], [0, 0.54]], INK, { y: 2.4, z: back }, 12);
  const lid = new Bone(); lid.position.set(NEST.x, LID, NEST.z); car.body.add(lid); nut(w.on(lid), { ry: 0.5 }, 0.36);
  return lid;
}
