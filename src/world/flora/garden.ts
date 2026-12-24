import { Color, Matrix4, Quaternion, Vector3 } from 'three';
import { makeRandom } from '../../core/rng';
import type { Region } from '../../game/board';
import { MAT } from '../materials';
import { LAND, PAL } from '../palette';
import type { Family } from '../sculpt';
import { BOUNDS, type Terrain } from '../terrain';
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
  [-36.5, -47.5, 3.2], [-28, -44.5, 2.8], [-13, -43.5, 2.8], [0, -58, 3], [6, -55, 12], [-47, -41, 2.2], [-21.6, -46.2, 3.4], [15.3, -59.8, 3.4],
];

/** Hoogte en kroonstraal (bij schaal 1) bepalen zicht en afstand; `foot` is de straal waarbinnen de grond vlak moet zijn. */
interface Kind extends Species { tall: number; wide: number; foot: number; scale: readonly [number, number]; land?: keyof typeof SOIL }
/** Hoogte waarop een soort wil staan; zonder grondsoort is dat gewoon gras. */
const SOIL = { zee: [-1.1, 0.15], kust: [0.35, 1.3], zand: [0.85, 99], gras: [1.25, 99] } as const;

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
    bush: shrub((q) => P.bush(FOREST, 4, { q }), 1.1, 1.3, 0.7, 1.05), hedge: shrub((q) => P.bush(MEADOW, 5, { heap: 'haag', q }), 0.8, 1.5, 0.75, 1.05), ball: shrub((q) => P.bush(FOREST, 7, { heap: 'bol', q }), 1.3, 0.9, 0.75, 1.15), bushRed: shrub((q) => P.bush(MEADOW, 3, { petal: RED, q }), 1.15, 1.3, 0.7, 1), bushMagenta: shrub((q) => P.bush(JUNGLE, 7, { petal: MAGENTA, q }), 1.15, 1.3, 0.7, 1),
    bushDry: shrub((q) => P.bush(DRY, 6, { q }), 1.1, 1.3, 0.7, 1.1), ballDry: shrub((q) => P.bush(DRY, 9, { heap: 'bol', q }), 1.3, 0.9, 0.6, 1.1),
    banana: shrub((q) => P.bananaPlant(4, JUNGLE, ORANGE, q), 2.3, 1.7, 0.85, 1.2, leafy), taro: shrub((q) => P.taro(2, JUNGLE, q), 1.15, 1.2, 0.85, 1.25, leafy), fern: { ...low(P.fern(5), 0.75, 1, 0.8, 1.3), shadow: true, thin: false }, ginger: { ...low(P.heliconia(ORANGE, 3), 1.6, 0.8, 0.85, 1.15), shadow: true, thin: false }, agave: { ...low(P.agave(2), 0.9, 0.9, 0.75, 1.2, { land: 'zand' }), shadow: true, thin: false },
    rocks: shrub((q) => S.boulders(2, S.PLAIN, q), 0.95, 1.2, 0.5, 1.3, { land: 'zand' }), rocksLow: { ...low(S.boulders(5), 0.95, 1.2, 0.45, 0.8, { land: 'kust' }), mat: FLORA_SOLID, shadow: true }, layered: shrub((q) => S.boulders(1, S.PLAIN, q, true), 0.95, 1.2, 0.8, 1.7), cairn: shrub((q) => S.cairn(5, S.PLAIN, q), 1.5, 0.6, 0.8, 1.2, { land: 'zand' }),
    shroom: { ...low(P.mushroom(0x2f55c8, 0x7fc4ff), 0.85, 0.6, 0.8, 1.4), mat: FLORA_GLOW }, cyan: shrub(() => S.crystal(0x1a5fd0, 0x8ff4ff, 1), 1.7, 0.8, 0.6, 1.15, { mat: MAT.jewel, hull: false }), pink: shrub(() => S.crystal(0x9c2a9e, 0xff9af0, 2), 1.7, 0.8, 0.5, 1, { mat: MAT.jewel, hull: false }),
    grass: low(P.grassTuft(2), 0.65, 0.4, 0.8, 1.35, { land: 'zand' }), red: low(P.flowers(RED, 2), 0.5, 0.5, 0.85, 1.2), white: low(P.flowers(WHITE, 3), 0.5, 0.5, 0.8, 1.15), orange: low(P.flowers(ORANGE, 4), 0.5, 0.5, 0.85, 1.2), magenta: low(P.flowers(MAGENTA, 5), 0.5, 0.5, 0.85, 1.2), blue: low(P.flowers(BLUE, 6, { petals: 4 }), 0.5, 0.5, 0.8, 1.15), gold: low(P.flowers(GOLD, 7), 0.5, 0.5, 0.8, 1.15),
    shell: low(P.shell(2), 0.2, 0.3, 0.9, 1.4, { land: 'kust' }), star: low(P.starfish(), 0.15, 0.4, 0.8, 1.2, { land: 'kust' }), coralRed: low(P.coral(PAL.coral, 4), 1, 0.5, 0.8, 1.4, { land: 'zee' }), coralGold: low(P.coral(PAL.gold, 9), 1, 0.5, 0.7, 1.2, { land: 'zee' }), seagrass: low(P.seagrass(3), 1.1, 0.5, 0.7, 1.1, { land: 'zee' }),
  } satisfies Record<string, Kind>;
}
type Name = keyof ReturnType<typeof kinds>;
type Mix = readonly (readonly [Name, number])[];

/** Wat er in een streek groeit: onder de bomen, op de grond, als setje langs het pad, en welke boom er af en toe vlak langs het pad staat. */
interface Flora { under: Mix; floor: Mix; sets: readonly (readonly Name[])[]; lane: Mix }
const REGIONS: Record<Region, Flora> = {
  strand: { under: [['agave', 3], ['bushRed', 2], ['ball', 2], ['rocks', 2]], floor: [['grass', 5], ['white', 2], ['red', 1]], sets: [['rocks', 'grass', 'agave'], ['agave', 'grass', 'grass'], ['bushRed', 'grass', 'white'], ['grass', 'grass', 'white', 'white'], ['agave', 'red', 'red'], ['rocks', 'grass', 'grass', 'white']], lane: [['palmTall', 3], ['palmLean', 3], ['palmBaby', 1]] },
  jungle: { under: [['banana', 4], ['taro', 4], ['fern', 3], ['ginger', 2], ['bushMagenta', 1], ['ball', 1.5]], floor: [['fern', 3], ['grass', 3], ['orange', 2]], sets: [['taro', 'fern', 'orange', 'orange'], ['bushMagenta', 'fern', 'grass'], ['rocks', 'fern', 'grass'], ['ginger', 'taro', 'grass'], ['fern', 'fern', 'grass', 'grass'], ['hedge', 'orange', 'fern']], lane: [['woodB', 3], ['woodA', 2], ['palmLean', 1]] },
  kloof: { under: [['bushDry', 3], ['ballDry', 3], ['layered', 3], ['cairn', 1], ['agave', 1]], floor: [['grass', 5], ['blue', 2]], sets: [['layered', 'grass', 'grass'], ['bushDry', 'grass', 'blue'], ['cairn', 'grass', 'grass'], ['ballDry', 'grass', 'blue', 'blue'], ['agave', 'grass', 'grass']], lane: [['pineSmall', 3], ['parasol', 2]] },
  grot: { under: [['shroom', 4], ['cyan', 2], ['pink', 1.4], ['ball', 2]], floor: [['grass', 3], ['blue', 2], ['shroom', 1.5]], sets: [['cyan', 'shroom', 'grass'], ['shroom', 'shroom', 'grass'], ['pink', 'grass', 'grass'], ['rocks', 'shroom', 'blue'], ['blue', 'blue', 'grass']], lane: [['toadSmall', 3], ['pineTeal', 1]] },
  eilanden: { under: [['bushRed', 2], ['ball', 2], ['rocks', 3], ['agave', 2]], floor: [['grass', 5], ['white', 2]], sets: [['rocks', 'grass', 'white'], ['bushRed', 'grass', 'grass'], ['agave', 'grass', 'grass'], ['white', 'white', 'grass'], ['rocks', 'agave', 'grass']], lane: [['palmTall', 2], ['palmLean', 2], ['palmBaby', 2]] },
  top: { under: [['ball', 3], ['bush', 2], ['rocks', 3]], floor: [['grass', 5], ['gold', 2], ['white', 2]], sets: [['hedge', 'gold', 'gold'], ['rocks', 'grass', 'white', 'white'], ['white', 'white', 'grass'], ['gold', 'gold', 'grass', 'grass'], ['ball', 'grass', 'gold'], ['rocks', 'grass', 'grass']], lane: [['blossomA', 3], ['blossomC', 2], ['blossomB', 2]] },
};

/** Een bosje: middelpunt en stralen, de streek die de ondergroei levert, en de bomen van groot naar klein. */
interface Wood { at: readonly [x: number, z: number]; r: readonly [number, number]; of: Region; trees: readonly (readonly [Name, number])[]; under?: number; floor?: number; /** Kleinere exemplaren, voor smalle plekken. */ size?: number }
const WOODS: readonly Wood[] = [
  // Strand: palmen op de hutheuvel, om de hangmat en in kleine groepjes achter de tegels
  { at: [-62, 25.6], r: [5, 5.4], of: 'strand', trees: [['palmTall', 4], ['leafA', 3], ['palmLean', 2], ['leafB', 3], ['palmBaby', 3]], under: 5 },
  { at: [-54.6, 24.4], r: [3.4, 3.8], of: 'strand', trees: [['palmTall', 2], ['leafB', 2], ['palmLean', 1], ['palmBaby', 2]], under: 3 },
  { at: [-65, 33.4], r: [2.4, 3.4], of: 'strand', trees: [['palmLean', 1], ['palmTall', 1], ['palmBaby', 2]], under: 2 },
  { at: [-47.6, 25.4], r: [2.4, 3.2], of: 'strand', trees: [['palmTall', 1], ['leafB', 1], ['palmBaby', 1]], under: 2 },
  { at: [-39.8, 25.6], r: [2.4, 3.2], of: 'strand', trees: [['palmLean', 1], ['palmTall', 1], ['palmBaby', 1]], under: 2 },
  { at: [-36.4, 33.6], r: [3.2, 2], of: 'strand', trees: [['palmTall', 1], ['palmLean', 1], ['palmBaby', 1]], under: 3 },
  { at: [-27.6, 30.6], r: [1.4, 1.4], of: 'strand', trees: [['palmTall', 1], ['palmBaby', 1]], under: 1 },
  { at: [-16.4, 34], r: [3.2, 1.8], of: 'strand', trees: [['palmTall', 1], ['palmLean', 1], ['palmBaby', 2]], under: 3 },
  { at: [-4.4, 31.6], r: [3, 2.2], of: 'strand', trees: [['palmTall', 1], ['leafB', 1], ['palmLean', 1], ['palmBaby', 1]], under: 3 },
  { at: [-70, -2], r: [3, 4.6], of: 'strand', trees: [['palmTall', 3], ['palmLean', 2], ['palmBaby', 3]], under: 4 },
  // Jungle: woudreuzen op de heuvels, dichte bladerwand in de kom, open langs het pad
  { at: [1.4, 28.4], r: [4, 2.6], of: 'jungle', trees: [['woodA', 2], ['woodB', 1], ['palmLean', 1], ['palmBaby', 1]], under: 5 },
  { at: [10.6, 26.6], r: [2.4, 2.4], of: 'jungle', trees: [['woodB', 2], ['palmLean', 1]], under: 4 },
  { at: [21.6, 25.6], r: [5, 2.8], of: 'jungle', trees: [['giant', 1], ['woodA', 3], ['woodB', 3]], under: 9 },
  { at: [31.6, 25.2], r: [3.4, 2.6], of: 'jungle', trees: [['giant', 1], ['woodA', 1], ['woodB', 2]], under: 5 },
  { at: [25.6, 32.2], r: [2.6, 2.2], of: 'jungle', trees: [['woodB', 2]], under: 4 },
  { at: [47, 38.4], r: [5.8, 6.8], of: 'jungle', trees: [['giant', 3], ['woodA', 6], ['woodB', 6], ['palmTall', 1]], under: 12 },
  { at: [44, 43.2], r: [4.2, 2.4], of: 'jungle', trees: [['woodA', 1], ['woodB', 1], ['palmTall', 1], ['palmBaby', 1]], under: 4 },
  { at: [17.6, 16.6], r: [2.8, 2.4], of: 'jungle', trees: [['woodA', 1], ['woodB', 2]], under: 4 },
  { at: [32.6, 16.6], r: [2.6, 2], of: 'jungle', trees: [['woodA', 1], ['woodB', 1], ['palmLean', 1]], under: 4 },
  { at: [60.6, 20.4], r: [4.2, 4.8], of: 'jungle', trees: [['giant', 1], ['woodA', 3], ['woodB', 3], ['palmLean', 1]], under: 5 },
  { at: [65.6, 49.8], r: [4.4, 3.8], of: 'jungle', trees: [['palmTall', 3], ['palmLean', 1], ['woodB', 2], ['palmBaby', 2]], under: 4 },
  // Kloof: dennen als kam op de randen, parasoldennen aan de afgrond
  { at: [58, -4.6], r: [6.4, 6.4], of: 'kloof', trees: [['parasol', 3], ['pineTall', 6], ['pineSmall', 7]], under: 9 },
  { at: [45, -21.4], r: [6.8, 6], of: 'kloof', trees: [['parasol', 1], ['pineTall', 7], ['pineSmall', 7]], under: 8 },
  { at: [35.6, -28], r: [5.4, 3.4], of: 'kloof', trees: [['pineTall', 5], ['pineSmall', 4], ['parasol', 1]], under: 5 },
  { at: [50.4, 24.6], r: [1.6, 3], of: 'kloof', trees: [['parasol', 1], ['pineSmall', 2]], under: 2 },
  // Grotheuvel: families reuzenpaddenstoelen tussen blauwgroene dennen
  { at: [23.6, -30], r: [4.4, 5], of: 'grot', trees: [['toadTall', 3], ['pineTeal', 5], ['toadSmall', 4]], under: 9 },
  { at: [11.4, -29.6], r: [4, 4.4], of: 'grot', trees: [['pineTeal', 4], ['toadTall', 2], ['toadSmall', 3]], under: 7 },
  { at: [1, -25.4], r: [4.4, 3], of: 'grot', trees: [['toadTall', 1], ['pineTeal', 2], ['toadSmall', 2]], under: 5 },
  { at: [-6.4, -20.6], r: [3.4, 2.8], of: 'grot', trees: [['toadSmall', 2], ['pineTeal', 2]], under: 4 },
  // Eilanden: palmen op de kruin, mangroven met de voeten in het water
  { at: [-20.6, -11], r: [3.6, 2], of: 'eilanden', trees: [['palmTall', 1], ['palmLean', 1], ['palmBaby', 2]], under: 3 },
  { at: [-39.6, -12.8], r: [2, 1.8], of: 'eilanden', trees: [['palmLean', 1], ['palmBaby', 1]], under: 2 },
  { at: [-31.4, -9.4], r: [1.8, 1.8], of: 'eilanden', trees: [['palmTall', 1], ['palmBaby', 1]], under: 1 },
  { at: [-56.4, -21], r: [2, 4], of: 'eilanden', trees: [['palmTall', 2], ['palmLean', 1], ['palmBaby', 2]], under: 3 },
  { at: [-47, -20.6], r: [2.8, 2.2], of: 'eilanden', trees: [['palmLean', 1], ['palmTall', 1], ['palmBaby', 1]], under: 2 },
  { at: [-28.4, -9.4], r: [2.4, 2], of: 'eilanden', trees: [['mangrove', 2]], under: 0 },
  { at: [-43, -15.6], r: [2.2, 2.6], of: 'eilanden', trees: [['mangrove', 2]], under: 0 },
  { at: [-15.6, -13.4], r: [2.6, 2], of: 'eilanden', trees: [['mangrove', 2]], under: 0 },
  { at: [-58, -14], r: [2, 2.6], of: 'eilanden', trees: [['mangrove', 2]], under: 0 },
  { at: [-59, -26], r: [1.8, 3.4], of: 'eilanden', trees: [['mangrove', 2]], under: 0 },
  // Top: bloesembossen op beide heuvels, een krans achter de finish
  { at: [-35.4, -57], r: [8.6, 7], of: 'top', trees: [['blossomA', 7], ['blossomB', 6], ['blossomC', 5], ['leafB', 4]], under: 11 },
  { at: [-14.6, -57.4], r: [7.6, 7.2], of: 'top', trees: [['blossomB', 6], ['blossomA', 6], ['blossomC', 4], ['leafB', 3]], under: 10 },
  { at: [-53.4, -33.4], r: [2.2, 4], of: 'top', trees: [['blossomA', 2], ['blossomB', 1], ['blossomC', 1]], under: 3 },
  { at: [4.4, -70.6], r: [3, 4.4], of: 'top', trees: [['blossomA', 2], ['blossomC', 2], ['blossomB', 2]], under: 2 },
  { at: [17.6, -59.6], r: [3.8, 4.4], of: 'top', trees: [['blossomB', 2], ['blossomA', 1], ['blossomC', 1]], under: 2 },
];

/** Punten langs het spoor van de zeetrein: daar groeit niets in het water. */
const TRACK = [[-30, 57], [-46, 53.5], [-56, 51.6], [-64, 49], [-72, 43], [-78, 36], [-80, 28], [-80, 20], [-74, 15.6], [-66, 12.5], [-58, 13], [-49, 14], [-40, 15], [-31, 16.6], [-22, 18], [-14, 19], [-6, 17.4], [1, 15.4], [8, 13.5], [17, 11.6], [26, 10], [37, 8.6], [43, 5.6], [48.5, 6.6], [57.5, 11], [66, 10.6], [76, 12], [81, 19], [84, 28], [83, 37], [80, 46], [74, 55], [66, 62], [57, 61], [48, 59], [40, 57], [31, 53.6], [22, 50], [12, 49.6], [2, 50.5], [-10, 57], [-20, 58]] as const;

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

  /** Zet één plant als de plek deugt: vrij van pad, taferelen en buren, vlak genoeg, en niet in de zichtlijn. */
  const plant = (name: Name, x: number, z: number, o: { gap?: number; size?: number; of?: Region; /** Mag tegen een stam aan staan. */ foot?: boolean } = {}): boolean => {
    const k: Kind = all[name], s = (k.scale[0] + r() * (k.scale[1] - k.scale[0])) * (o.size ?? 1), foot = Math.max(0.25, k.foot * s), wide = k.wide * s, tree = k.tall > 2, gap = o.gap ?? wide * (tree ? 0.62 : 0.8);
    // Eerst wat bijna niets kost: de meeste plekken vallen hier al af
    if (Math.hypot(x - 14, z + 92) < 24 || (x > 0 && x < 30 && z > -16 && z < 5)) return false;
    if (free.some(([u, v, d]) => Math.hypot(x - u, z - v) < d + (!tree ? wide * 0.6 : k.hull ? Math.min(1.6, wide * 0.7) : 0.5))) return false;
    if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < (o.foot ? 0.4 : p.tree && !tree ? 0.7 + gap * 0.5 : p.r + gap))) return false;
    const near = terrain.nearest(x, z); if (near && near.d < 2.3 + (tree ? Math.min(1.5, wide * 0.6) : wide * 0.75)) return false;
    const y = terrain.height(x, z), [lowest, highest] = SOIL[k.land ?? 'gras'];
    if (y < lowest || y > highest || hides(x, z, y + k.tall * s, tree ? wide : wide * 0.6)) return false;
    const e = terrain.height(x + foot, z), w = terrain.height(x - foot, z), a = terrain.height(x, z + foot), b = terrain.height(x, z - foot), steep = Math.max(Math.abs(e - w), Math.abs(a - b)) / (2 * foot);
    if (steep > (k.land === 'zee' ? 1.2 : tree ? 0.62 : 0.5) || Math.abs(e + w - 2 * y) + Math.abs(a + b - 2 * y) > 0.4 * foot + 0.15) return false;
    placed.push({ x, z, r: gap, tree });
    // Bomen staan recht en draaien hun mooie kant naar de camera; laag spul volgt de helling
    q.setFromAxisAngle(UP, k.hull || tree ? (r() - 0.5) * 1.3 : r() * 6.28);
    if (!tree) q.premultiply(tilt.setFromUnitVectors(UP, nrm.set((w - e) / (2 * foot), 1, (b - a) / (2 * foot)).normalize()));
    const of = o.of ?? region(x, z), tint = STONY.has(name) ? new Color(LAND[of].rock[1]) : name === 'grass' ? new Color(GRASS[of]) : new Color(1, 1, 1), light = 0.95 + r() * 0.1, warm = (r() - 0.5) * 0.09;
    tint.r *= light * (1 + warm); tint.g *= light; tint.b *= light * (1 - warm);
    out.push({ kind: k, at: new Matrix4().compose(new Vector3(x, y - 0.03 - (tree ? steep * foot * 0.6 : 0), z), q, new Vector3(s, s * (0.95 + r() * 0.1), s)), tint });
    return true;
  };
  /** Zoekt een plek in een ellips; de eerste pogingen liggen dicht bij het hart. */
  const settle = (name: Name, [x, z]: readonly [number, number], [rx, rz]: readonly [number, number], o: Parameters<typeof plant>[3] = {}, tries = 40) => { for (let i = 0; i < tries; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * Math.min(1, 0.3 + i / tries); if (plant(name, x + Math.cos(a) * d * rx, z + Math.sin(a) * d * rz, o)) return true; } return false; };

  // 1. Bossen: van groot naar klein, dan ondergroei aan de voorkant, dan bodembloei aan de zoom
  for (const { at, r: size, of, trees, under = 5, floor = 3, size: scale = 1 } of WOODS) {
    for (const [name, n] of trees) for (let i = 0; i < n; i++) if (settle(name, at, size, { of, size: i ? scale : scale * 1.06 }) && all[name].hull !== undefined && r() > 0.35) {
      const { x, z } = placed[placed.length - 1]; for (let j = 0; j < 2; j++) plant('grass', x + (r() - 0.5) * 1.5, z + 0.45 + r() * 0.35, { of, gap: 0.12, foot: true });
    }
    const wide = [size[0] + 1.6, size[1] + 1.6] as const;
    for (let i = 0; i < under; i++) settle(pick(REGIONS[of].under), at, wide, { of });
    for (let i = 0; i < floor; i++) { const a = 0.4 + r() * 2.4, x = at[0] + Math.cos(a) * wide[0], z = at[1] + Math.sin(a) * wide[1], name = pick(REGIONS[of].floor); for (let j = 0; j < 4; j++) settle(name, [x, z], [1.5, 1], { of, size: j ? 0.85 : 1.15 }, 10); }
  }
  // 2. Af en toe een boom vlak achter het pad, om het beeld in te lijsten
  let last = { x: 999, z: 999 };
  for (const s of samples) {
    if (s.style !== 'ground' || Math.hypot(last.x - s.x, last.z - s.z) < 7.5) continue;
    const side = (s.dx < 0 ? -1 : 1) * (4 + r() * 1.6), at = [s.x + s.dz * side, s.z - s.dx * side] as const;
    if (settle(pick(REGIONS[s.region].lane), at, [1, 0.8], { of: s.region, size: 0.72 + r() * 0.16 }, 10)) last = s;
  }
  // 3. Setjes langs het pad: groot, middel, klein en dan weer een stuk rust
  let rest = 3, turn = 0;
  for (const s of samples) {
    if (s.style !== 'ground' || --rest > 0) continue;
    const { sets } = REGIONS[s.region]; let ok = false;
    for (let i = 0; i < 3 && !ok; i++) {
      const [first, ...others] = sets[turn++ % sets.length], side = (r() > 0.4 ? 1 : -1) * (s.dx < 0 ? -1 : 1) * (3.3 + r() * 1.5), x = s.x + s.dz * side, z = s.z - s.dx * side;
      if (ok = settle(first, [x, z], [0.8, 0.8], { of: s.region, size: 1.05 }, 8)) for (const name of others) settle(name, [x, z], [1.9, 1.3], { of: s.region, size: 0.9 }, 14);
    }
    rest = ok ? 3 + Math.floor(r() * 4) : 1;
  }
  // 4. Kust: schelpen en keien op het droge, mangroven, koraal en zeegras in het ondiepe; steeds een groepje en dan leeg strand
  const coves: { x: number; z: number }[] = [];
  for (let i = 0; i < 2600; i++) {
    const x = BOUNDS.minX + r() * (BOUNDS.maxX - BOUNDS.minX), z = BOUNDS.minZ + r() * (BOUNDS.maxZ - BOUNDS.minZ);
    if (coves.some((c) => Math.hypot(c.x - x, c.z - z) < 7.5) || TRACK.some(([u, v]) => Math.hypot(u - x, v - z) < 5)) continue;
    const y = terrain.height(x, z), of = region(x, z), wet = y < 0.1;
    if (y < -0.85 || y > 1.15 || (y > -0.1 && y < 0.5)) continue;
    const set: readonly Name[] = wet ? (of === 'eilanden' && r() > 0.4 ? ['mangrove', 'seagrass', 'seagrass'] : r() > 0.5 ? ['coralRed', 'coralGold', 'seagrass'] : ['seagrass', 'seagrass', 'coralRed']) : r() > 0.5 ? ['rocksLow', 'shell', 'star'] : ['shell', 'star', 'shell'];
    let n = 0; for (const name of set) n += Number(settle(name, [x, z], [1.7, 1.3], { of }, 12));
    if (n > 1) coves.push({ x, z });
  }
  return out;
}
