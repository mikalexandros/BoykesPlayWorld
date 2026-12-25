import { BufferAttribute, type BufferGeometry, type Mesh } from 'three';
import { merge } from '../../world/geo';
import { goods } from '../../world/goods';
import type { WheelKind } from '../../game/wheel';
import { blob, corners, enamel, GOLD, HALF, hit, matte, TAU, Toy, type Corner, type Paint, type Rim } from '../../world/goods/toy';
import { DASH_AT, DASHES, FLAP, HUB, INNER, LAMP_AT, LAMPS, MID, PART, PEG, PIN, RIM, tag } from './enamel';
import { block, DEEP, digit, GILT, grow, INK, round, SNOW, UI, word } from './icons';
import { WAY } from './run';

const WOOD = matte(0xd3af82), BEAM = matte(0xbb9465), RED = enamel(UI.red), BLUE = enamel(UI.blue), GOLDEN = matte(UI.gold), HONEY = matte(UI.honey), BRONZE = matte(UI.bronze), BRICK = matte(UI.brick);
/** Vlak, cijfer en eventueel de donkere plaat onder het cijfer. */
type Field = readonly [face: Paint, digit: Paint, edge?: Paint];
/** Hoe een rad eruitziet. Vakken: eerst dat van het hoogste getal, en vanaf daar liggen de andere twee om en om. */
interface Skin { hoop: Paint; /** Ringetjes om naaf, pinnen en lampjes. */ metal: Paint; pole: Paint; board: Paint; sign: string; flap: Paint; vein: Paint; fields: readonly [Field, Field, Field]; /** Wat er bovenop zit. */ crest: (t: Toy) => void; /** Versiering aan de hoepel. */ trim?: (t: Toy) => void }
const SKINS: Record<WheelKind, Skin> = {
  blauw: { hoop: BLUE, metal: GOLD, pole: BLUE, board: BLUE, sign: 'boykes', flap: matte(UI.green), vein: matte(0x82c887), fields: [[matte(UI.red), SNOW, BRICK], [matte(UI.blue), SNOW, DEEP], [SNOW, DEEP]], crest: globe },
  goud: { hoop: GILT, metal: GILT, pole: GILT, board: GOLDEN, sign: 'dubbel!', flap: BLUE, vein: matte(0x8dc1ec), fields: [[matte(UI.blue), SNOW, DEEP], [GOLDEN, SNOW, BRONZE], [SNOW, BRONZE]], crest: crown, trim: rosette },
  rood: { hoop: RED, metal: GOLD, pole: RED, board: RED, sign: 'terug', flap: BLUE, vein: matte(0x8dc1ec), fields: [[INK, SNOW, BRICK], [SNOW, BRICK], [matte(UI.red), SNOW, BRICK]], crest: uturn, trim: chevrons },
};
const fieldOf = (skin: Skin, i: number, numbers: readonly number[]) => { const n = numbers.length, k = (i - numbers.indexOf(Math.max(...numbers)) + n) % n; return skin.fields[!k ? 0 : k % 2 ? 1 : 2]; };

/** Platte vorm met een inktrand erachter, midden boven de hoepel. */
function badge(t: Toy, rim: Rim[], paint: Paint, thick = 0.1) { t.at({ p: [0, 0, -0.14] }, () => t.cut(grow(rim, 0.03), 0.28, 0.02, INK, INK)); t.cut(rim, thick, 0.03, paint); }
/** Het wereldbolletje uit het logo: zee, landjes en een blij gezicht. */
function globe(t: Toy) {
  const land = matte(UI.green), face = matte(0x172130);
  t.at({ p: [0, 1.275, 0] }, () => t.cut(round(0.178, 32), 0.3, 0.02, INK, INK));
  t.at({ p: [0, 1.275, 0.18] }, () => {
    const R = 0.15, ball = blob([0, 0, 0], [R, R, 0.13]); t.ball([R, R, 0.13], matte(UI.blue), 32, 22);
    for (const [x, y, w, h, a] of [[-0.085, 0.085, 0.062, 0.036, 0.5], [0.085, 0.075, 0.045, 0.05, -0.4], [0.03, 0.12, 0.03, 0.018, -0.2], [-0.1, -0.055, 0.03, 0.05, 0.35], [0.075, -0.09, 0.055, 0.032, 0.5]]) t.on(ball, x, y, () => t.stud([w, h, 0.012], land, 18), a);
    for (const x of [-0.05, 0.05]) { t.on(ball, x, 0.012, () => { t.stud([0.02, 0.028, 0.014], face, 14); t.at({ p: [-0.006, 0.011, 0.011] }, () => t.stud([0.007, 0.008, 0.005], SNOW, 8)); }); }
    t.sweep([[-0.03, -0.035], [-0.014, -0.052], [0.014, -0.052], [0.03, -0.035]].map(([x, y]) => hit(ball, x, y)), 0.0085, face, { n: 10, sides: 8, caps: 2 });
  });
}
/** Kroontje met bolletjes op de punten. */
function crown(t: Toy) {
  const rim = corners([[-0.17, 0, 0.03], [0.17, 0, 0.03], [0.215, 0.2, 0.02], [0.095, 0.115, 0.015], [0, 0.25, 0.02], [-0.095, 0.115, 0.015], [-0.215, 0.2, 0.02]], true, 0.3);
  t.at({ p: [0, 1.135, 0.3] }, () => {
    badge(t, rim, GILT); t.at({ p: [0, 0.04, 0.045] }, () => t.cut(block(0.165, 0.028, 0.02), 0.05, 0.014, SNOW));
    for (const [x, y] of [[-0.215, 0.215], [0, 0.265], [0.215, 0.215]]) { t.at({ p: [x, y, -0.12] }, () => t.cut(round(0.07, 20), 0.26, 0.02, INK, INK)); t.at({ p: [x, y, 0.03] }, () => t.ball(0.042, SNOW, 18, 12)); }
    for (const [x, c] of [[-0.09, UI.blue], [0, UI.red], [0.09, UI.blue]] as const) t.at({ p: [x, 0.04, 0.07] }, () => t.stud([0.024, 0.024, 0.02], enamel(c), 14));
  });
}
/** Wit schild met een pijl die omkeert. */
function uturn(t: Toy) {
  t.at({ p: [0, 1.285, 0.3] }, () => {
    badge(t, round(0.17, 36), SNOW, 0.12);
    // De pijl als één omtrek: van de staart over de bocht naar de punt, en langs de binnenkant terug
    const arc = (r: number, from: number, to: number): Corner[] => Array.from({ length: 11 }, (_, i) => { const a = from + (to - from) * i / 10; return [Math.cos(a) * r, 0.02 + Math.sin(a) * r]; });
    const rim = corners([[0.042, -0.085, 0.016], [0.092, -0.085, 0.016], ...arc(0.092, 0, Math.PI), [-0.122, 0.02, 0.012], [-0.067, -0.085, 0.014], [-0.012, 0.02, 0.012], ...arc(0.042, Math.PI, 0)], true, 0.3);
    t.at({ p: [0, 0.005, 0.07] }, () => t.cut(rim, 0.035, 0.01, RED));
  });
}
/** Gouden schulprand die achter de hoepel uitsteekt, zoals bij een rozet. */
function rosette(t: Toy) {
  const rim = corners(Array.from({ length: 180 }, (_, i): Corner => { const a = i / 180 * TAU, r = 1.185 + 0.052 * Math.abs(Math.cos(a * LAMPS / 2)); return [Math.sin(-a) * r, Math.cos(a) * r]; }), true);
  t.at({ p: [0, 0, -0.09] }, () => t.cut(grow(rim, 0.034), 0.05, 0.014, INK)); t.at({ p: [0, 0, -0.06] }, () => t.cut(rim, 0.06, 0.02, HONEY));
}
/** Witte pijlpunten tussen de lampjes: dit rad draait andersom. */
function chevrons(t: Toy) {
  const rim = corners([[-0.052, 0, 0.012], [0.012, -0.055, 0.012], [0.05, -0.055, 0.012], [0.002, 0, 0.012], [0.05, 0.055, 0.012], [0.012, 0.055, 0.012]], true, 0.4);
  for (let i = 0; i < LAMPS; i++) { const a = i / LAMPS * TAU; t.at({ p: [Math.sin(a) * LAMP_AT, Math.cos(a) * LAMP_AT, 0.145], r: [0, 0, -a] }, () => t.cut(rim, 0.03, 0.01, SNOW)); }
}

const made = (build: (t: Toy) => void, part: number): BufferGeometry => { const t = new Toy(); build(t); return tag(t.mesh().geometry, part); };
/** Draaiwerk dat naar je toe kijkt: de punten lopen van achter-buiten naar voren en naar binnen. */
const facing = (t: Toy, line: readonly Corner[], paint: Paint, seg: number, fine?: number) => t.at({ r: [HALF, 0, 0] }, () => t.turn(corners(line, false, fine), paint, seg));

/** Omtrek van een vak, `inset` van de grens met de buren. */
function wedge(slice: number, inset: number, outer: number, inner: number) {
  const a = slice / 2, edge = (r: number) => a - Math.asin(inset / r), at = (r: number, q: number, round = 0): Corner => [Math.sin(q) * r, Math.cos(q) * r, round], far = edge(outer), near = edge(inner), n = 10;
  return corners([at(outer, far, 0.05), ...Array.from({ length: n - 1 }, (_, i) => at(outer, far - 2 * far * (i + 1) / n)), at(outer, -far, 0.05), at(inner, -near, 0.02), at(inner, 0), at(inner, near, 0.02)], true, 0.3);
}

/** De schijf: vakken als losse platen emaille op een witte ondergrond, zodat er overal een witte lijn tussen zit. */
function disc(kind: WheelKind, numbers: readonly number[]): BufferGeometry {
  const skin = SKINS[kind], way = WAY[kind], n = numbers.length, slice = TAU / n, all = numbers.map((v, i) => made((t) => t.at({ r: [0, 0, -way * i * slice] }, () => {
    const [face, paint, edge] = fieldOf(skin, i, numbers); t.at({ p: [0, 0, 0.02] }, () => t.cut(wedge(slice, 0.014, 0.945, 0.19), 0.04, 0.012, face)); digit(t, `${way < 0 ? '-' : ''}${v}`, paint, face, slice, edge);
  }), i + 1));
  return merge([made((t) => {
    facing(t, [[INNER, 0], [0, 0]], SNOW, 72);
  }, PART.disc), ...all, made((t) => {
    numbers.forEach((_, i) => { const a = (i + 0.5) * slice; t.at({ p: [Math.sin(a) * PIN, Math.cos(a) * PIN, 0] }, () => facing(t, [[PEG, 0], [PEG, 0.18, 0.024], [0, 0.185]], skin.metal, 16)); });
    // Naaf: gedraaid hout in een messing band, met de vierkante moer waar de slinger op past
    facing(t, [[HUB + 0.02, 0.0], [HUB + 0.02, 0.05, 0.015], [HUB - 0.01, 0.05]], INK, 44);
    facing(t, [[HUB, 0.0], [HUB, 0.1, 0.03], [HUB - 0.045, 0.1, 0.02], [HUB - 0.045, 0.07]], skin.metal, 44);
    facing(t, [[HUB - 0.045, 0.07], [HUB - 0.06, 0.1, 0.02], [0.05, 0.13], [0, 0.13]], WOOD, 40);
    facing(t, [[0.1, 0.12], [0.1, 0.135], [0, 0.135]], BEAM, 28);
    t.at({ p: [0, 0, 0.16] }, () => t.cut(block(0.066, 0.066, 0.02), 0.07, 0.02, skin.metal));
  }, PART.fixed)]);
}

/** Alles wat stilstaat: hoepel, embleem en paal. Een donkere plaat achter elk deel geeft het de omlijning van de borden op het scherm. */
function frame(skin: Skin): BufferGeometry {
  const half = (RIM - INNER) / 2 - 0.028, tube = Array.from({ length: 13 }, (_, i): Corner => { const u = i / 6 - 1; return [LAMP_AT - u * half, 0.07 + 0.075 * (1 - Math.abs(u) ** 2.6)]; });
  const hoop = made((t) => {
    skin.trim?.(t);
    facing(t, [[RIM + 0.038, -0.06], [RIM + 0.038, 0.02, 0.02], [RIM - 0.02, 0.02]], INK, 96);
    facing(t, [[RIM, 0.0], [RIM, 0.072, 0.025], [LAMP_AT + half, 0.072]], SNOW, 96);
    facing(t, tube, skin.hoop, 96);
    facing(t, [[LAMP_AT - half, 0.072], [INNER, 0.072, 0.025], [INNER, -0.02]], SNOW, 96);
  }, PART.hoop);
  const lamps = Array.from({ length: LAMPS }, (_, i) => { const a = (i + 0.5) / LAMPS * TAU, x = Math.sin(a) * LAMP_AT, y = Math.cos(a) * LAMP_AT;
    return [made((t) => t.at({ p: [x, y, 0.12] }, () => facing(t, [[0.058, 0], [0.058, 0.04, 0.012], [0.04, 0.04]], INK, 18)), PART.fixed), made((t) => t.at({ p: [x, y, 0.15] }, () => t.stud([0.046, 0.046, 0.05], SNOW, 16)), PART.lamp + i)];
  }).flat();
  const stand = made((t) => {
    t.at({ p: [0, -2.3, -0.12] }, () => t.cut(block(0.125, 1.1, 0.02), 0.04, 0.01, INK));
    for (let i = 0; i < 9; i++) t.at({ p: [0, -1.3 - i * 0.2, -0.05] }, () => t.turn(corners([[0.095, -0.2], [0.095, 0]]), i % 2 ? SNOW : skin.pole, 20));
    // Naambord dat de hoepel vasthoudt
    const board = block(0.4, 0.125, 0.09);
    t.at({ p: [0, -1.265, 0.12] }, () => { t.cut(grow(board, 0.028), 0.05, 0.014, INK, INK); t.at({ p: [0, 0, 0.02] }, () => t.cut(board, 0.05, 0.014, SNOW)); t.at({ p: [0, 0, 0.032] }, () => t.cut(grow(board, -0.024), 0.05, 0.012, skin.board)); word(t, skin.sign, 0.16, 0.062, skin.board); });
    skin.crest(t);
  }, PART.fixed);
  return merge([hoop, ...lamps, stand]);
}

/** De klepel: een dik palmblad met zijn draaipunt in de oorsprong. Langs de zijkanten liggen genoeg punten om hem soepel te laten buigen. */
function flap(skin: Skin): BufferGeometry {
  const n = 12, half = (u: number) => 0.055 + 0.075 * Math.sin(Math.PI * Math.min(1, u * 1.15) ** 0.8) - 0.045 * u, side = (s: number) => Array.from({ length: n }, (_, i): Corner => [s * half(i / n), -(FLAP - 0.02) * i / n]);
  const rim = corners([...side(-1), [0, -FLAP, 0.02], ...side(1).reverse()], true, 0.3), rib = corners([[-0.014, -0.06, 0.01], ...Array.from({ length: 5 }, (_, i): Corner => [-0.012 + i * 0.001, -0.1 - i * 0.045]), [0, -FLAP + 0.05, 0.004], ...Array.from({ length: 5 }, (_, i): Corner => [0.008 + i * 0.001, -0.28 + i * 0.045]), [0.014, -0.06, 0.01]], true, 0.3);
  return made((t) => {
    t.at({ p: [0, 0, 0.185] }, () => t.cut(grow(rim, 0.028), 0.05, 0.014, INK, INK)); t.at({ p: [0, 0, 0.205] }, () => t.cut(rim, 0.07, 0.024, skin.flap)); t.at({ p: [0, 0, 0.242] }, () => t.cut(rib, 0.012, 0.004, skin.vein));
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

let arm: BufferGeometry | undefined;
const models = new Map<string, Record<'disc' | 'prize' | 'frame' | 'flap', BufferGeometry>>();
/** Eén keer gebouwd per rad en rij getallen, en daarna door elke wedstrijd hergebruikt. */
export function wheelModel(kind: WheelKind, numbers: readonly number[]) {
  const key = kind + numbers.join(); let own = models.get(key);
  if (!own) models.set(key, own = { disc: disc(kind, numbers), prize: prize(TAU / numbers.length), frame: frame(SKINS[kind]), flap: flap(SKINS[kind]) });
  return own;
}
export const wheelCrank = () => (arm ??= crank());
