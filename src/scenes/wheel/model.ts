import { BufferAttribute, type BufferGeometry, type Mesh } from 'three';
import { merge } from '../../world/geo';
import { goods } from '../../world/goods';
import { corners, enamel, GOLD, HALF, matte, TAU, Toy, type Corner, type Paint } from '../../world/goods/toy';
import { DASH_AT, DASHES, FLAP, HUB, INNER, LAMP_AT, LAMPS, MID, PART, PEG, PIN, RIM, tag } from './enamel';
import { block, digit, grow, DEEP, INK, round, SNOW, UI, word } from './icons';

const WOOD = matte(0xd3af82), BEAM = matte(0xbb9465), RED = enamel(UI.red);
const FIELDS = { red: [matte(UI.red), SNOW, matte(0xca4a3c)], blue: [matte(UI.blue), SNOW, DEEP], white: [SNOW, DEEP, undefined] } as const;
/** Vlak, cijfer en rand per vak: het hoogste getal is rood, en vanaf daar liggen blauw en wit om en om. */
function field(i: number, numbers: readonly number[]) { const n = numbers.length, k = (i - numbers.indexOf(Math.max(...numbers)) + n) % n; return FIELDS[!k ? 'red' : k % 2 ? 'blue' : 'white']; }

const made = (build: (t: Toy) => void, part: number): BufferGeometry => { const t = new Toy(); build(t); return tag(t.mesh().geometry, part); };
/** Draaiwerk dat naar je toe kijkt: de punten lopen van achter-buiten naar voren en naar binnen. */
const facing = (t: Toy, line: readonly Corner[], paint: Paint, seg: number, fine?: number) => t.at({ r: [HALF, 0, 0] }, () => t.turn(corners(line, false, fine), paint, seg));

/** Omtrek van een vak, `inset` van de grens met de buren. */
function wedge(slice: number, inset: number, outer: number, inner: number) {
  const a = slice / 2, edge = (r: number) => a - Math.asin(inset / r), at = (r: number, q: number, round = 0): Corner => [Math.sin(q) * r, Math.cos(q) * r, round], far = edge(outer), near = edge(inner), n = 10;
  return corners([at(outer, far, 0.05), ...Array.from({ length: n - 1 }, (_, i) => at(outer, far - 2 * far * (i + 1) / n)), at(outer, -far, 0.05), at(inner, -near, 0.02), at(inner, 0), at(inner, near, 0.02)], true, 0.3);
}

/** De schijf: vakken als losse platen emaille op een witte ondergrond, zodat er overal een witte lijn tussen zit. */
function disc(numbers: readonly number[]): BufferGeometry {
  const n = numbers.length, slice = TAU / n, all = numbers.map((v, i) => made((t) => t.at({ r: [0, 0, -i * slice] }, () => {
    const [face, paint, edge] = field(i, numbers); t.at({ p: [0, 0, 0.02] }, () => t.cut(wedge(slice, 0.014, 0.945, 0.19), 0.04, 0.012, face)); digit(t, v, paint, 0.9 * slice * 0.6, edge);
  }), i + 1));
  return merge([made((t) => {
    facing(t, [[INNER, 0], [0, 0]], SNOW, 72);
  }, PART.disc), ...all, made((t) => {
    numbers.forEach((_, i) => { const a = (i + 0.5) * slice; t.at({ p: [Math.sin(a) * PIN, Math.cos(a) * PIN, 0] }, () => facing(t, [[PEG, 0], [PEG, 0.18, 0.024], [0, 0.185]], GOLD, 16)); });
    // Naaf: gedraaid hout in een messing band, met de vierkante moer waar de slinger op past
    facing(t, [[HUB + 0.02, 0.0], [HUB + 0.02, 0.05, 0.015], [HUB - 0.01, 0.05]], INK, 44);
    facing(t, [[HUB, 0.0], [HUB, 0.1, 0.03], [HUB - 0.045, 0.1, 0.02], [HUB - 0.045, 0.07]], GOLD, 44);
    facing(t, [[HUB - 0.045, 0.07], [HUB - 0.06, 0.1, 0.02], [0.05, 0.13], [0, 0.13]], WOOD, 40);
    facing(t, [[0.1, 0.12], [0.1, 0.135], [0, 0.135]], BEAM, 28);
    t.at({ p: [0, 0, 0.16] }, () => t.cut(block(0.066, 0.066, 0.02), 0.07, 0.02, GOLD));
  }, PART.fixed)]);
}

/** Alles wat stilstaat: hoepel, kroon en paal. Een donkere plaat achter elk deel geeft het de omlijning van een stationsbord. */
function frame(): BufferGeometry {
  const half = (RIM - INNER) / 2 - 0.028, tube = Array.from({ length: 13 }, (_, i): Corner => { const u = i / 6 - 1; return [LAMP_AT - u * half, 0.07 + 0.075 * (1 - Math.abs(u) ** 2.6)]; });
  const hoop = made((t) => {
    facing(t, [[RIM + 0.038, -0.06], [RIM + 0.038, 0.02, 0.02], [RIM - 0.02, 0.02]], INK, 96);
    facing(t, [[RIM, 0.0], [RIM, 0.072, 0.025], [LAMP_AT + half, 0.072]], SNOW, 96);
    facing(t, tube, RED, 96);
    facing(t, [[LAMP_AT - half, 0.072], [INNER, 0.072, 0.025], [INNER, -0.02]], SNOW, 96);
  }, PART.hoop);
  const lamps = Array.from({ length: LAMPS }, (_, i) => { const a = (i + 0.5) / LAMPS * TAU, x = Math.sin(a) * LAMP_AT, y = Math.cos(a) * LAMP_AT;
    return [made((t) => t.at({ p: [x, y, 0.12] }, () => facing(t, [[0.058, 0], [0.058, 0.04, 0.012], [0.04, 0.04]], INK, 18)), PART.fixed), made((t) => t.at({ p: [x, y, 0.15] }, () => t.stud([0.046, 0.046, 0.05], SNOW, 16)), PART.lamp + i)];
  }).flat();
  const stand = made((t) => {
    t.at({ p: [0, -2.3, -0.12] }, () => t.cut(block(0.125, 1.1, 0.02), 0.04, 0.01, INK));
    for (let i = 0; i < 9; i++) t.at({ p: [0, -1.3 - i * 0.2, -0.05] }, () => t.turn(corners([[0.095, -0.2], [0.095, 0]]), i % 2 ? SNOW : RED, 20));
    // Naambord dat de hoepel vasthoudt
    const board = block(0.4, 0.125, 0.09);
    t.at({ p: [0, -1.265, 0.12] }, () => { t.cut(grow(board, 0.028), 0.05, 0.014, INK, INK); t.at({ p: [0, 0, 0.02] }, () => t.cut(board, 0.05, 0.014, SNOW)); t.at({ p: [0, 0, 0.032] }, () => t.cut(grow(board, -0.024), 0.05, 0.012, enamel(UI.blue))); word(t, 'kokosrad', 0.15, 0.062); });
    // Kokosnoot met een pluk blad: waar het allemaal om draait
    const leaf = (a: number, l: number, w: number) => t.at({ p: [0, 1.39, 0.1], r: [0, 0, a] }, () => { const rim = corners([[0, -0.05, 0.02], [w, l * 0.45, 0.06], [0, l, 0.012], [-w, l * 0.45, 0.06]], true, 0.3); t.at({ p: [0, 0, -0.03] }, () => t.cut(grow(rim, 0.024), 0.03, 0.01, INK, INK)); t.cut(rim, 0.05, 0.018, matte(UI.green)); });
    leaf(0.85, 0.17, 0.055); leaf(-0.85, 0.17, 0.055); leaf(0, 0.17, 0.06);
    t.at({ p: [0, 1.275, 0.0] }, () => t.cut(round(0.172, 32), 0.3, 0.02, INK, INK));
    t.at({ p: [0, 1.275, 0.21] }, () => {
      t.ball([0.145, 0.145, 0.12], matte(0x9d7442), 30, 20);
      for (const [x, y] of [[-0.05, 0.03], [0.05, 0.03], [0, -0.052]]) t.at({ p: [x, y, 0.1] }, () => t.stud([0.024, 0.029, 0.016], matte(0x391814), 12));
    });
  }, PART.fixed);
  return merge([hoop, ...lamps, stand]);
}

/** De klepel: een dik palmblad met zijn draaipunt in de oorsprong. Langs de zijkanten liggen genoeg punten om hem soepel te laten buigen. */
function flap(): BufferGeometry {
  const n = 12, half = (u: number) => 0.055 + 0.075 * Math.sin(Math.PI * Math.min(1, u * 1.15) ** 0.8) - 0.045 * u, side = (s: number) => Array.from({ length: n }, (_, i): Corner => [s * half(i / n), -(FLAP - 0.02) * i / n]);
  const rim = corners([...side(-1), [0, -FLAP, 0.02], ...side(1).reverse()], true, 0.3), rib = corners([[-0.014, -0.06, 0.01], ...Array.from({ length: 5 }, (_, i): Corner => [-0.012 + i * 0.001, -0.1 - i * 0.045]), [0, -FLAP + 0.05, 0.004], ...Array.from({ length: 5 }, (_, i): Corner => [0.008 + i * 0.001, -0.28 + i * 0.045]), [0.014, -0.06, 0.01]], true, 0.3);
  return made((t) => {
    t.at({ p: [0, 0, 0.185] }, () => t.cut(grow(rim, 0.028), 0.05, 0.014, INK, INK)); t.at({ p: [0, 0, 0.205] }, () => t.cut(rim, 0.07, 0.024, matte(UI.green))); t.at({ p: [0, 0, 0.242] }, () => t.cut(rib, 0.012, 0.004, matte(0x82c887)));
  }, PART.flap);
}

/** Lijst om het winnende vak, de ster erachter en de strepen die wegschieten als de stempel valt. Rechtop getekend. */
function prize(slice: number): BufferGeometry {
  const rim = wedge(slice, 0.014, 0.945, 0.19), spikes = 11, star = corners(Array.from({ length: spikes * 2 }, (_, i): Corner => { const a = i / spikes * Math.PI, c = Math.cos(a), r = (i % 2 ? 0.43 : 0.62) * (1 + 0.3 * Math.min(0, c)); return [-Math.sin(a) * r, MID + 0.02 + c * r * 0.9, i % 2 ? 0.01 : 0.03]; }), true, 0.5);
  return merge([
    made((t) => { t.at({ p: [0, 0, 0.0] }, () => t.cut(grow(rim, 0.055), 0.05, 0.014, INK)); t.at({ p: [0, 0, 0.012] }, () => t.cut(grow(rim, 0.03), 0.05, 0.014, SNOW)); }, PART.frame),
    made((t) => { t.at({ p: [0, 0, 0.2] }, () => t.cut(grow(star, 0.03), 0.02, 0.006, INK)); t.at({ p: [0, 0, 0.207] }, () => t.cut(star, 0.02, 0.006, enamel(UI.cream))); }, PART.star),
    made((t) => { for (let i = 0; i < DASHES; i++) { const a = (i + 0.5) / DASHES * TAU; t.at({ p: [Math.sin(a) * DASH_AT, MID + Math.cos(a) * DASH_AT, 0.22], r: [0, 0, -a] }, () => { const dash = block(0.03, 0.078, 0.028); t.cut(grow(dash, 0.022), 0.03, 0.01, INK); t.at({ p: [0, 0, 0.012] }, () => t.cut(dash, 0.03, 0.01, SNOW)); }); } }, PART.dash),
  ]);
}

/** De Toverslinger uit de winkel, aan één stuk. Een dikkere, binnenstebuiten gekeerde kopie in inkt, iets naar achteren, geeft hem dezelfde omlijning als de platen. */
function crank(): BufferGeometry {
  const hub = goods('slinger').getObjectByName('naaf') as Mesh, parts = [hub.geometry, (hub.getObjectByName('arm') as Mesh).geometry];
  return merge([...parts, ...parts.map((g) => {
    const shell = g.clone(), { position: p, normal: n, color, shine } = shell.attributes, at = shell.index!.array;
    for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) + n.getX(i) * 0.036, p.getY(i) + n.getY(i) * 0.036, p.getZ(i) + n.getZ(i) * 0.036 - 0.12); n.setXYZ(i, 0, 0, 1); color.setXYZ(i, INK.r, INK.g, INK.b); shine.setX(i, 0); }
    return shell.setIndex(new BufferAttribute(at.slice().reverse(), 1));
  })]);
}

const once = () => ({ frame: frame(), flap: flap(), crank: crank() });
let fixed: ReturnType<typeof once> | undefined;
const discs = new Map<string, { disc: BufferGeometry; prize: BufferGeometry }>();
/** Eén keer gebouwd per rij getallen, en daarna door elke wedstrijd hergebruikt. */
export function wheelModel(numbers: readonly number[]) {
  const key = numbers.join(); let own = discs.get(key);
  if (!own) discs.set(key, own = { disc: disc(numbers), prize: prize(TAU / numbers.length) });
  return { ...(fixed ??= once()), ...own };
}
