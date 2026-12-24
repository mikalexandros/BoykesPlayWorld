import { Color, Matrix4, Quaternion, Vector3 } from 'three';
import { makeRandom } from '../../core/rng';
import type { Region } from '../../game/board';
import { MAT } from '../materials';
import { LAND, PAL } from '../palette';
import type { Family } from '../sculpt';
import type { Terrain } from '../terrain';
import type { Plant, Species } from './grove';
import { FLORA_GLOW, FLORA_SOLID, JUNGLE, MEADOW, PINE, type Detail } from './leaf';
import * as P from './plants';
import * as S from './stones';
import * as T from './trees';

/**
 * Plekken die vrij blijven van begroeiing: [x, z, straal]. Winkels, taferelen, wachters en decorstukken.
 * Een nieuw tafereel hoort hier een regel te krijgen; bomen houden er vanzelf hun kroon bij weg.
 */
export const FREE: [x: number, z: number, r: number][] = [
  // Winkels
  [-10.7, 35.2, 3], [-24.5, 48.4, 3], [30.9, 31, 3], [3.4, -8.5, 3], [17.6, -24.8, 3], [-35.4, -11.6, 3], [-43.2, -42.8, 3], [-7.9, -45.2, 3],
  // Start en strand
  [-30, 68, 11], [-59.2, 30.9, 4.2], [-52, 38.5, 7], [-49.5, 33.5, 3], [-49.5, 46, 2], [-31, 32.8, 2.4], [-24, 31.8, 2.4], [-6.8, 42.7, 3.4], [-25.5, 40.7, 2.2], [-43.6, 27.6, 3.4], [-46.5, 47.2, 2.4], [-20, 33.6, 1.6], [8, 58, 5],
  // Jungle
  [27, 27.4, 2.4], [21.5, 31.5, 2.2], [16, 35.4, 2], [5.5, 27.6, 2.2], [18.5, 30, 2.2], [35.2, 27, 2.2], [25, 16.5, 4.6],
  // Kloof en grot
  [40.5, 18.5, 2.2], [47.5, 15, 2.2], [51, 15, 4], [48.5, -12, 3], [24, -10, 4], [14.5, -16, 2], [21.5, -15.5, 2],
  // Eilanden
  [-46, -6, 3], [-30, -20, 3],
  // Top
  [-36.5, -47.5, 3.2], [-28, -44.5, 2.8], [-13, -43.5, 2.8], [0, -58, 3], [6, -55, 12], [-47, -41, 2.2],
];

/** Hoogte en kroonstraal (bij schaal 1) bepalen zicht en afstand; `foot` is de straal waarbinnen de grond vlak moet zijn. */
interface Kind extends Species { tall: number; wide: number; foot: number; scale: readonly [number, number]; land?: 'zand' | 'zee' }

const NIGHT: Family = [0x2f45b0, 0x3f86f0, 0xa4e6ff], DRY: Family = [0x5f7a3c, 0xa2b445, 0xe6dc78], TEAL: Family = [0x1c5a72, 0x2f8f86, 0x8fe0b4], FOREST: Family = [0x176a5c, 0x36a05a, 0xaee06a];
const petals = (deep: number, full: number, light: number): Family => [deep, full, light];
const RED = petals(0xc9352b, 0xf5574a, 0xff9c84), WHITE = petals(0xdfe3f5, 0xffffff, 0xffffff), ORANGE = petals(0xd4541c, 0xff8a2a, 0xffc458), MAGENTA = petals(0xb02a86, 0xec4fb2, 0xff9fd6), BLUE = petals(0x2f6ad0, 0x5fa8ff, 0xc2e4ff), GOLD = petals(0xe09a10, 0xffc93a, 0xfff0a0);

/** Alle soorten van het land. Bomen krijgen een grove uitvoering voor op de kaart, laag spul valt daar weg. */
function kinds() {
  const tree = (make: (q: Detail) => Species['near'], tall: number, wide: number, lo: number, hi: number, o: Partial<Kind> = {}): Kind => ({ near: make(1), far: make(0), mat: FLORA_SOLID, shadow: true, hull: true, tall, wide, foot: 0.7, scale: [lo, hi], ...o });
  const leafy = { mat: undefined, hull: false } as const;
  const shrub = (make: (q: Detail) => Species['near'], tall: number, wide: number, lo: number, hi: number, o: Partial<Kind> = {}): Kind => tree(make, tall, wide, lo, hi, { foot: wide * 0.6, ...o });
  const low = (near: Species['near'], tall: number, wide: number, lo: number, hi: number, o: Partial<Kind> = {}): Kind => ({ near, tall, wide, foot: wide * 0.7, scale: [lo, hi], thin: true, ...o });
  return {
    palmTall: tree((q) => T.palm(5.6, 1.5, 1, undefined, q), 6.4, 2.4, 0.85, 1.12, { ...leafy, land: 'zand' }), palmLean: tree((q) => T.palm(4.4, 2.3, 2, undefined, q), 5.1, 2.3, 0.85, 1.1, { ...leafy, land: 'zand' }), palmBaby: tree((q) => T.palm(2.1, 0.35, 3, undefined, q), 2.7, 1.6, 0.8, 1.15, { ...leafy, land: 'zand' }),
    leafA: tree((q) => T.roundTree(FOREST, 2, q), 4.9, 1.9, 0.82, 1.12), leafB: tree((q) => T.roundTree(MEADOW, 3, q, { h: 2, wide: 1.55 }), 4.4, 1.8, 0.8, 1.1),
    giant: tree((q) => T.giant(3, q), 10, 4, 0.86, 1.08, { foot: 1.4 }), woodA: tree((q) => T.roundTree(JUNGLE, 4, q, { h: 2.9, wide: 1.8 }), 5.6, 2, 0.8, 1.1), woodB: tree((q) => T.roundTree(JUNGLE, 5, q, { h: 2.1, wide: 1.6 }), 4.6, 1.8, 0.8, 1.1),
    pineTall: tree((q) => T.pine(6, 4, PINE, q), 6, 1.8, 0.85, 1.15), pineSmall: tree((q) => T.pine(3.6, 5, PINE, q), 3.6, 1.2, 0.8, 1.2), parasol: tree((q) => T.parasol(5, q), 5.2, 2.6, 0.85, 1.12),
    toadTall: tree((q) => T.toadstool(3.5, 0.35, NIGHT, 0x9fdcff, q), 4.6, 1.8, 0.85, 1.15), toadSmall: tree((q) => T.toadstool(1.9, -0.25, NIGHT, 0x9fdcff, q), 2.6, 1.1, 0.8, 1.2), pineTeal: tree((q) => T.pine(4.8, 7, TEAL, q), 4.8, 1.5, 0.8, 1.15),
    mangrove: tree((q) => T.mangrove(6, q), 4.6, 2.2, 0.85, 1.1, { land: 'zee' }),
    blossomA: tree((q) => T.blossom(T.BLOSSOM, 7, 0, q), 5, 2.2, 0.85, 1.15), blossomB: tree((q) => T.blossom(T.BLOSSOM, 9, 1, q), 4.7, 2.5, 0.85, 1.12), blossomC: tree((q) => T.blossom(T.SNOW, 8, 0, q), 5, 2.2, 0.75, 1.05),
    bush: shrub((q) => P.bush(FOREST, 4, undefined, q), 1.1, 1.3, 0.75, 1.2), bushRed: shrub((q) => P.bush(MEADOW, 3, RED, q), 1.15, 1.3, 0.75, 1.1), bushDry: shrub((q) => P.bush(DRY, 6, undefined, q), 1.1, 1.3, 0.7, 1.25), bushMagenta: shrub((q) => P.bush(JUNGLE, 7, MAGENTA, q), 1.15, 1.3, 0.75, 1.1),
    banana: shrub((q) => P.bananaPlant(4, JUNGLE, ORANGE, q), 2.3, 1.7, 0.85, 1.2, leafy), taro: shrub((q) => P.taro(2, JUNGLE, q), 1.15, 1.2, 0.85, 1.25, leafy), fern: { ...low(P.fern(5), 0.75, 1, 0.8, 1.3), shadow: true, thin: false }, ginger: { ...low(P.heliconia(ORANGE, 3), 1.6, 0.8, 0.85, 1.15), shadow: true, thin: false }, agave: { ...low(P.agave(2), 0.9, 0.9, 0.75, 1.2, { land: 'zand' }), shadow: true, thin: false },
    rocks: shrub((q) => S.boulders(2, S.PLAIN, q), 0.95, 1.2, 0.7, 1.35, { land: 'zand' }), rocksLow: shrub((q) => S.boulders(5, S.PLAIN, q), 0.95, 1.2, 0.45, 0.8, { land: 'zand', far: undefined, hull: false }), layered: shrub((q) => S.boulders(1, S.PLAIN, q, true), 0.95, 1.2, 0.8, 1.7), cairn: shrub((q) => S.cairn(5, S.PLAIN, q), 1.5, 0.6, 0.8, 1.2, { land: 'zand' }),
    shroom: { ...low(P.mushroom(0x2f55c8, 0x7fc4ff), 0.85, 0.6, 0.8, 1.4), mat: FLORA_GLOW }, cyan: shrub(() => S.crystal(0x1a5fd0, 0x8ff4ff, 1), 1.7, 0.8, 0.6, 1.15, { mat: MAT.jewel, hull: false }), pink: shrub(() => S.crystal(0x9c2a9e, 0xff9af0, 2), 1.7, 0.8, 0.5, 1, { mat: MAT.jewel, hull: false }),
    grass: low(P.grassTuft(2), 0.65, 0.4, 0.8, 1.35, { land: 'zand' }), red: low(P.flowers(RED, 2), 0.5, 0.5, 0.85, 1.2), white: low(P.flowers(WHITE, 3), 0.5, 0.5, 0.8, 1.15), orange: low(P.flowers(ORANGE, 4), 0.5, 0.5, 0.85, 1.2), magenta: low(P.flowers(MAGENTA, 5), 0.5, 0.5, 0.85, 1.2), blue: low(P.flowers(BLUE, 6, { petals: 4 }), 0.5, 0.5, 0.8, 1.15), gold: low(P.flowers(GOLD, 7), 0.5, 0.5, 0.8, 1.15),
    shell: low(P.shell(2), 0.2, 0.3, 0.8, 1.2, { land: 'zand' }), star: low(P.starfish(), 0.15, 0.4, 0.8, 1.2, { land: 'zand' }), coralRed: low(P.coral(PAL.coral, 4), 1, 0.5, 0.8, 1.4, { land: 'zee' }), coralGold: low(P.coral(PAL.gold, 9), 1, 0.5, 0.7, 1.2, { land: 'zee' }), seagrass: low(P.seagrass(3), 1.1, 0.5, 0.7, 1.1, { land: 'zee' }),
  } satisfies Record<string, Kind>;
}
type Name = keyof ReturnType<typeof kinds>;
type Mix = readonly (readonly [Name, number])[];

/** Wat er in een streek groeit: onder de bomen, op de grond, en als setje langs het pad (noord mag hoog, zuid blijft laag). */
interface Flora { under: Mix; floor: Mix; sets: readonly (readonly Name[])[] }
const REGIONS: Record<Region, Flora> = {
  strand: { under: [['bush', 3], ['bushRed', 3], ['agave', 2], ['rocks', 1.5]], floor: [['grass', 4], ['white', 2], ['red', 1.5]], sets: [['bushRed', 'grass', 'grass'], ['rocks', 'grass', 'white'], ['agave', 'grass'], ['bush', 'red', 'red'], ['grass', 'grass', 'white']] },
  jungle: { under: [['banana', 4], ['taro', 4], ['fern', 3], ['ginger', 2], ['bushMagenta', 1.5]], floor: [['fern', 3], ['grass', 3], ['orange', 2]], sets: [['taro', 'fern', 'orange'], ['bushMagenta', 'fern', 'fern'], ['rocks', 'fern', 'grass'], ['ginger', 'taro'], ['fern', 'fern', 'grass']] },
  kloof: { under: [['bushDry', 4], ['layered', 3], ['cairn', 1], ['agave', 1]], floor: [['grass', 4], ['blue', 2]], sets: [['layered', 'grass', 'grass'], ['bushDry', 'grass', 'blue'], ['cairn', 'grass'], ['bushDry', 'bushDry', 'grass'], ['agave', 'grass', 'grass']] },
  grot: { under: [['shroom', 4], ['cyan', 2], ['pink', 1.4], ['bush', 2]], floor: [['grass', 3], ['blue', 2], ['shroom', 1.5]], sets: [['cyan', 'shroom', 'grass'], ['shroom', 'shroom', 'grass'], ['pink', 'grass'], ['rocks', 'shroom', 'blue'], ['blue', 'blue', 'grass']] },
  eilanden: { under: [['bushRed', 3], ['bush', 2.5], ['rocks', 2], ['agave', 1.5]], floor: [['grass', 4], ['white', 2]], sets: [['rocks', 'grass', 'white'], ['bushRed', 'grass'], ['agave', 'grass', 'grass'], ['white', 'white', 'grass']] },
  top: { under: [['bush', 4], ['rocks', 2]], floor: [['grass', 4], ['gold', 2], ['white', 2]], sets: [['bush', 'gold', 'gold'], ['rocks', 'grass', 'white'], ['white', 'white', 'grass'], ['gold', 'grass', 'grass'], ['bush', 'grass']] },
};

/** Een bosje: middelpunt en stralen, de streek die de ondergroei levert, en de bomen van groot naar klein. */
interface Wood { at: readonly [x: number, z: number]; r: readonly [number, number]; of: Region; trees: readonly (readonly [Name, number])[]; under?: number; floor?: number }
const WOODS: readonly Wood[] = [
  // Strand: palmen op de hutheuvel, om de hangmat en in kleine groepjes achter de tegels
  { at: [-62, 26], r: [4.6, 5.6], of: 'strand', trees: [['palmTall', 3], ['leafA', 2], ['palmLean', 2], ['leafB', 1], ['palmBaby', 2]] },
  { at: [-55, 24.5], r: [3.2, 3.6], of: 'strand', trees: [['palmTall', 1], ['leafB', 2], ['palmLean', 1], ['palmBaby', 1]] },
  { at: [-65, 33], r: [2.4, 3], of: 'strand', trees: [['palmLean', 1], ['palmBaby', 2]], under: 2 },
  { at: [-47.5, 25.5], r: [2.2, 3], of: 'strand', trees: [['palmTall', 1], ['palmBaby', 1]], under: 2 },
  { at: [-40, 25.6], r: [2.2, 3], of: 'strand', trees: [['palmLean', 1], ['palmBaby', 1]], under: 2 },
  { at: [-36.4, 33.6], r: [3, 2], of: 'strand', trees: [['palmTall', 1], ['palmLean', 1], ['palmBaby', 1]], under: 3 },
  { at: [-27.6, 30.8], r: [1.6, 1.6], of: 'strand', trees: [['palmTall', 1], ['palmBaby', 1]], under: 1 },
  { at: [-16.5, 34], r: [3, 1.8], of: 'strand', trees: [['palmTall', 1], ['palmLean', 1], ['palmBaby', 2]], under: 3 },
  { at: [-4.6, 31.6], r: [2.8, 2], of: 'strand', trees: [['palmTall', 1], ['leafB', 1], ['palmBaby', 1]], under: 3 },
  { at: [-70, -2], r: [2.8, 4.4], of: 'strand', trees: [['palmTall', 2], ['palmLean', 1], ['palmBaby', 2]], under: 3 },
  // Jungle: woudreuzen op de heuvels, dichte bladerwand in de kom, open langs het pad
  { at: [1, 28.6], r: [3.6, 2.4], of: 'jungle', trees: [['woodA', 1], ['woodB', 1], ['palmBaby', 1]] },
  { at: [10.4, 27], r: [2, 2.4], of: 'jungle', trees: [['woodB', 1], ['palmLean', 1]], under: 3 },
  { at: [21.6, 25.8], r: [4.6, 2.6], of: 'jungle', trees: [['giant', 1], ['woodA', 2], ['woodB', 1]], under: 7 },
  { at: [31.4, 25.4], r: [3, 2.4], of: 'jungle', trees: [['woodA', 1], ['woodB', 1]], under: 4 },
  { at: [25.6, 32.4], r: [2.4, 2], of: 'jungle', trees: [['woodB', 1]], under: 3 },
  { at: [47, 38.6], r: [5.4, 6.4], of: 'jungle', trees: [['giant', 2], ['woodA', 4], ['woodB', 3]], under: 9 },
  { at: [44.4, 42.8], r: [4, 2.4], of: 'jungle', trees: [['giant', 1], ['woodB', 1], ['palmTall', 1]], under: 3 },
  { at: [18, 16.8], r: [2.4, 2], of: 'jungle', trees: [['woodA', 1], ['woodB', 1]], under: 3 },
  { at: [32.4, 16.8], r: [2.2, 1.8], of: 'jungle', trees: [['woodA', 1], ['palmLean', 1]], under: 3 },
  { at: [60.6, 20.4], r: [3.8, 4.4], of: 'jungle', trees: [['giant', 1], ['woodA', 2], ['woodB', 2]], under: 4 },
  { at: [65.6, 49.8], r: [4, 3.4], of: 'jungle', trees: [['palmTall', 2], ['palmLean', 1], ['woodB', 1], ['palmBaby', 1]], under: 3 },
  // Kloof: dennen als kam op de randen, parasoldennen aan de afgrond
  { at: [58, -4.6], r: [6, 6], of: 'kloof', trees: [['parasol', 2], ['pineTall', 4], ['pineSmall', 5]], under: 6 },
  { at: [45, -21.4], r: [6.4, 5.6], of: 'kloof', trees: [['parasol', 1], ['pineTall', 5], ['pineSmall', 5]], under: 6 },
  { at: [35.6, -28], r: [5, 3], of: 'kloof', trees: [['pineTall', 3], ['pineSmall', 3], ['parasol', 1]], under: 4 },
  { at: [50.6, 24.6], r: [1.4, 2.6], of: 'kloof', trees: [['parasol', 1], ['pineSmall', 1]], under: 2 },
  // Grotheuvel: families reuzenpaddenstoelen tussen blauwgroene dennen
  { at: [23.6, -30], r: [4, 4.6], of: 'grot', trees: [['toadTall', 2], ['pineTeal', 3], ['toadSmall', 3]], under: 7 },
  { at: [11.6, -29.6], r: [3.6, 4], of: 'grot', trees: [['pineTeal', 2], ['toadTall', 1], ['toadSmall', 2]], under: 6 },
  { at: [1, -25.4], r: [4, 2.6], of: 'grot', trees: [['toadTall', 1], ['pineTeal', 1], ['toadSmall', 1]], under: 4 },
  { at: [-6.4, -20.6], r: [3, 2.4], of: 'grot', trees: [['toadSmall', 2], ['pineTeal', 1]], under: 3 },
  // Eilanden: palmen op de kruin, mangroven met de voeten in het water
  { at: [-20.6, -11], r: [3.4, 1.8], of: 'eilanden', trees: [['palmTall', 1], ['palmLean', 1], ['palmBaby', 1]], under: 3 },
  { at: [-39.6, -12.6], r: [1.8, 1.6], of: 'eilanden', trees: [['palmLean', 1], ['palmBaby', 1]], under: 2 },
  { at: [-31.4, -9.4], r: [1.6, 1.6], of: 'eilanden', trees: [['palmTall', 1], ['palmBaby', 1]], under: 1 },
  { at: [-56.6, -21], r: [1.6, 3.4], of: 'eilanden', trees: [['palmTall', 2], ['palmBaby', 1]], under: 2 },
  { at: [-47, -20.4], r: [2.4, 2], of: 'eilanden', trees: [['palmLean', 1], ['palmBaby', 1]], under: 2 },
  // Top: bloesembossen op beide heuvels, een krans achter de finish
  { at: [-35.4, -57], r: [8, 6.4], of: 'top', trees: [['blossomA', 4], ['blossomB', 4], ['blossomC', 3], ['leafB', 2]], under: 8 },
  { at: [-14.6, -57.4], r: [7, 6.6], of: 'top', trees: [['blossomB', 3], ['blossomA', 4], ['blossomC', 3], ['leafB', 1]], under: 7 },
  { at: [-21, -46], r: [3, 2.6], of: 'top', trees: [['blossomA', 1], ['blossomC', 1]], under: 3 },
  { at: [-53.4, -33.4], r: [2, 3.6], of: 'top', trees: [['blossomA', 1], ['blossomB', 1], ['blossomC', 1]], under: 2 },
  { at: [4.4, -70.6], r: [2.6, 4], of: 'top', trees: [['blossomA', 2], ['blossomC', 1], ['blossomB', 1]], under: 2 },
  { at: [17.6, -59.6], r: [3.4, 4], of: 'top', trees: [['blossomB', 1], ['blossomA', 1], ['blossomC', 1]], under: 2 },
];

/** Tint per streek voor soorten die overal groeien: stenen nemen de kleur van de rots aan, gras die van de grond. */
const GRASS: Record<Region, number> = { strand: 0xffffff, jungle: 0xa6d8a8, kloof: 0xffe08c, grot: 0x9fe4e8, eilanden: 0xc4f2dc, top: 0xffffff };
const STONY = new Set<Name>(['rocks', 'rocksLow', 'layered', 'cairn']);

/** Beplant het land. Alles is vast uitgezet: iedere speler ziet hetzelfde bos. */
export function plantGarden(terrain: Terrain, keep: readonly (readonly [number, number, number])[] = []): Plant[] {
  const all = kinds(), r = makeRandom(4711), out: Plant[] = [], placed: { x: number; z: number; r: number; tree: boolean }[] = [], free = [...FREE, ...keep], { samples } = terrain.world, UP = new Vector3(0, 1, 0), nrm = new Vector3(), q = new Quaternion(), tilt = new Quaternion();
  const pick = (mix: Mix): Name => { let w = r() * mix.reduce((n, [, k]) => n + k, 0); for (const [name, k] of mix) if ((w -= k) <= 0) return name; return mix[0][0]; };
  const region = (x: number, z: number): Region => terrain.nearest(x, z)?.s.region ?? (z < -36 ? 'top' : x > 34 && z < 6 ? 'kloof' : x < -30 && z < 0 ? 'eilanden' : z < 0 ? 'grot' : x > 0 ? 'jungle' : 'strand');

  /** De speelcamera hangt 12,4 hoog en 15,3 ten zuiden van de speler: wat boven die zichtlijn uitsteekt, dekt het pad af. */
  const hides = (x: number, z: number, top: number, wide: number) => samples.some((s) => { const back = z - s.z; return back > -wide && back < 24 && Math.abs(x - s.x) < wide + 1.7 && top - s.y > 0.81 * Math.max(0, back - wide) + 0.45 && top - s.y < 24; });

  /** Zet één plant als de plek deugt: vlak genoeg, vrij van pad, taferelen en buren, en niet in de zichtlijn. */
  const plant = (name: Name, x: number, z: number, o: { gap?: number; size?: number; of?: Region; turn?: number } = {}): boolean => {
    const k: Kind = all[name], y = terrain.height(x, z), s = (k.scale[0] + r() * (k.scale[1] - k.scale[0])) * (o.size ?? 1), foot = Math.max(0.25, k.foot * s), wide = k.wide * s, tree = k.tall > 2;
    if (k.land === 'zee' ? y > 0.15 || y < -1.1 : y < (k.land ? 0.85 : 1.25)) return false;
    if (Math.hypot(x - 14, z + 92) < 24 || (x > 0 && x < 30 && z > -16 && z < 5)) return false;
    if (free.some(([u, v, d]) => Math.hypot(x - u, z - v) < d + (tree ? Math.min(1.6, wide * 0.7) : wide * 0.6))) return false;
    const e = terrain.height(x + foot, z), w = terrain.height(x - foot, z), a = terrain.height(x, z + foot), b = terrain.height(x, z - foot), steep = Math.max(Math.abs(e - w), Math.abs(a - b)) / (2 * foot);
    if (steep > (k.land === 'zee' ? 1.2 : tree ? 0.62 : 0.5) || Math.abs(e + w - 2 * y) + Math.abs(a + b - 2 * y) > 0.4 * foot + 0.15) return false;
    const near = terrain.nearest(x, z); if (near && near.d < 2.3 + (tree ? Math.min(1.5, wide * 0.6) : wide * 0.75)) return false;
    if (hides(x, z, y + k.tall * s, tree ? wide : wide * 0.6)) return false;
    const gap = o.gap ?? (tree ? wide * 0.92 : wide * 0.85);
    if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < (p.tree && !tree ? 0.75 + gap * 0.5 : p.r + gap))) return false;
    placed.push({ x, z, r: gap, tree });
    // Bomen staan recht en draaien hun mooie kant naar de camera; laag spul volgt de helling
    q.setFromAxisAngle(UP, o.turn ?? (k.hull || tree ? (r() - 0.5) * 1.3 : r() * 6.28));
    if (!tree) q.premultiply(tilt.setFromUnitVectors(UP, nrm.set((w - e) / (2 * foot), 1, (b - a) / (2 * foot)).normalize()));
    const of = o.of ?? region(x, z), tint = STONY.has(name) ? new Color(LAND[of].rock[1]) : name === 'grass' ? new Color(GRASS[of]) : new Color(1, 1, 1), light = 0.95 + r() * 0.1, warm = (r() - 0.5) * 0.09;
    tint.r *= light * (1 + warm); tint.g *= light; tint.b *= light * (1 - warm);
    out.push({ kind: k, at: new Matrix4().compose(new Vector3(x, y - 0.03 - (tree ? steep * foot * 0.6 : 0), z), q, new Vector3(s, s * (0.95 + r() * 0.1), s)), tint });
    return true;
  };
  /** Zoekt een plek in een ellips; de eerste pogingen liggen dicht bij het hart. */
  const settle = (name: Name, [x, z]: readonly [number, number], [rx, rz]: readonly [number, number], o: Parameters<typeof plant>[3] = {}, tries = 40) => { for (let i = 0; i < tries; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * Math.min(1, 0.3 + i / tries); if (plant(name, x + Math.cos(a) * d * rx, z + Math.sin(a) * d * rz, o)) return true; } return false; };

  // 1. Bossen: van groot naar klein, dan ondergroei aan de voorkant, dan bodembloei aan de zoom
  for (const { at, r: size, of, trees, under = 5, floor = 3 } of WOODS) {
    for (const [name, n] of trees) for (let i = 0; i < n; i++) settle(name, at, size, { of, size: i ? undefined : 1.06 });
    const wide = [size[0] + 1.6, size[1] + 1.6] as const;
    for (let i = 0; i < under; i++) settle(pick(REGIONS[of].under), at, wide, { of });
    for (let i = 0; i < floor; i++) { const a = 0.4 + r() * 2.4, x = at[0] + Math.cos(a) * wide[0], z = at[1] + Math.sin(a) * wide[1], name = pick(REGIONS[of].floor); for (let j = 0; j < 4; j++) settle(name, [x, z], [1.5, 1], { of, size: j ? 0.85 : 1.15 }, 10); }
  }
  // 2. Setjes langs het pad: groot, middel, klein en dan weer een stuk rust
  let rest = 4;
  for (const s of samples) {
    if (s.style !== 'ground' || --rest > 0) continue;
    const { sets } = REGIONS[s.region], set = sets[Math.floor(r() * sets.length)], north = (r() > 0.4 ? 1 : -1) * (s.dx < 0 ? -1 : 1) * (3.5 + r() * 1.1), x = s.x + s.dz * north, z = s.z - s.dx * north; let ok = false;
    for (const [i, name] of set.entries()) ok = settle(name, [x, z], i ? [1.7, 1.1] : [0.6, 0.6], { of: s.region, size: i ? 0.9 : 1.05 }, 14) || ok;
    if (ok) rest = 4 + Math.floor(r() * 4);
  }
  return out;
}
