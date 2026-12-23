import { CatmullRomCurve3, Vector3 } from 'three';
import type { Board, Region, Shop, Tile } from '../game/board';
import type { Species } from './life';

/**
 * Kaartdata van "Kokosarchipel". Alles wat deze wereld uniek maakt staat hier; een tweede wereld
 * is een nieuw MapDef-object. Coördinaten: x = oost, y = hoogte, z = zuid (de camera kijkt naar het noorden).
 */
type P3 = [number, number, number];
export type SpanStyle = 'pier' | 'rope' | 'canopy';
export interface Span { from: number; to: number; style: SpanStyle }
export interface BranchDef {
  id: string; name: string; hint: string;
  from: number; to: number;
  via: P3[]; count: number; region: Region;
  /** 'ground' = over land, anders zweeft de route op planken. */
  surface: 'ground' | SpanStyle;
  effects: Record<number, number>;
  /** Vakjes van deze route waar gems groeien. */
  gems: number[];
}
export interface ShopDef extends Shop {
  name: string;
  /** Wie er achter de toonbank staat, en wat die roept als je binnenloopt. */
  keeper: Species; hello: string;
  /** Vakjes voor de deur: nummers op de route, of op het hoofdpad zonder route. */
  route?: string; tiles: number[];
  /** Plek van de winkel; de toonbank kijkt naar het zuiden, naar het pad en de camera. */
  at: P3; yaw?: number;
}
export interface Blob { x: number; z: number; r: number; h: number }
export interface MapDef {
  name: string;
  main: P3[]; tileCount: number;
  regions: { region: Region; until: number; radius: number; name: string }[];
  mainNames: Record<string, { name: string; hint: string }>;
  spans: Span[]; branches: BranchDef[]; blobs: Blob[];
  shops: ShopDef[];
  /** Vakjes op het hoofdpad waar gems groeien. */
  gems: number[];
}

export const KOKOS: MapDef = {
  name: 'Kokosarchipel',
  main: [
    [-52, 1.3, 40], [-40, 1.3, 42], [-28, 1.4, 35], [-16, 1.6, 40], [-4, 2, 36],
    [8, 3, 31], [20, 4, 38], [32, 5, 35], [42, 5.6, 26],
    [45, 6.2, 15], [40, 6.4, 3],
    [30, 5.4, -5], [16, 4.6, -8], [2, 4.2, -5],
    [-12, 2.6, -10], [-26, 2.2, -3], [-40, 2.2, -10], [-53, 2.6, -20],
    [-48, 4.2, -35], [-34, 6, -42], [-20, 8, -36], [-7, 10, -42], [6, 12, -52],
  ],
  tileCount: 72,
  regions: [
    { region: 'strand', until: 13, radius: 11, name: 'Zonnestrand' },
    { region: 'jungle', until: 25, radius: 13, name: 'Slingerjungle' },
    { region: 'kloof', until: 32, radius: 8, name: 'Donderkloof' },
    { region: 'grot', until: 41, radius: 10, name: 'Kristalgrot' },
    { region: 'eilanden', until: 55, radius: 6.5, name: 'Stroomeilanden' },
    { region: 'top', until: 72, radius: 11, name: 'Kokosberg' },
  ],
  mainNames: {
    lagune: { name: 'Strandpad', hint: 'Recht over het zand' },
    boomtoppen: { name: 'Junglepad', hint: 'Veilig over de grond' },
    richel: { name: 'Kristalgrot', hint: 'Dwars door de berg' },
    rif: { name: 'Eilandbruggen', hint: 'Rustig van brug naar brug' },
  },
  spans: [
    { from: 26.6, to: 30.4, style: 'rope' },
    { from: 41.5, to: 43.5, style: 'pier' }, { from: 45.5, to: 47.5, style: 'pier' },
    { from: 49.5, to: 51.5, style: 'pier' }, { from: 53.6, to: 55.4, style: 'pier' },
  ],
  branches: [
    { id: 'lagune', name: 'Lagunesteiger', hint: 'Langer, maar de stroming helpt', from: 4, to: 9, region: 'strand', surface: 'pier',
      via: [[-33, 1.2, 50], [-22, 1.2, 53], [-14, 1.2, 48]], count: 6, effects: { 1: 3, 4: 3 }, gems: [0, 5] },
    { id: 'boomtoppen', name: 'Boomtoppen', hint: 'Korter, maar spekglad', from: 16, to: 24, region: 'jungle', surface: 'canopy',
      via: [[14, 7.5, 22], [24, 8.4, 20], [34, 7.6, 21]], count: 5, effects: { 1: -3, 3: -4 }, gems: [2] },
    { id: 'richel', name: 'Hoge richel', hint: 'Langer, met wind in de rug', from: 31, to: 42, region: 'grot', surface: 'ground',
      via: [[36, 9.5, -14], [24, 12.4, -21], [8, 12, -21], [-3, 7.5, -16]], count: 12, effects: { 3: 3, 8: 3 }, gems: [1, 4, 7, 10] },
    { id: 'rif', name: 'Koraalrif', hint: 'Korter, pas op voor de golven', from: 44, to: 53, region: 'eilanden', surface: 'pier',
      via: [[-24, 1.1, 9], [-38, 1.1, 7], [-48, 1.2, -3]], count: 7, effects: { 2: -3, 5: -4 }, gems: [0, 3] },
  ],
  blobs: [
    { x: -60, z: 28, r: 15, h: 5 }, { x: -44, z: 28, r: 11, h: 3.4 }, { x: 24, z: 24, r: 15, h: 5 }, { x: 46, z: 38, r: 13, h: 8 },
    { x: 18, z: -22, r: 23, h: 13 }, { x: 36, z: -20, r: 20, h: 17 }, { x: 56, z: -4, r: 15, h: 15 }, { x: 60, z: 20, r: 10, h: 7 },
    { x: -34, z: -56, r: 16, h: 11 }, { x: -14, z: -56, r: 16, h: 13 }, { x: 7, z: -55, r: 20, h: 12.2 }, { x: 14, z: -92, r: 30, h: 42 },
    // Podiumeilandje voor het hoofdmenu en losse eilandjes voor diepte.
    { x: -30, z: 68, r: 11, h: 1.5 }, { x: 8, z: 58, r: 8, h: 2 }, { x: -70, z: -2, r: 9, h: 4 }, { x: 66, z: 50, r: 9, h: 4 },
  ],
  shops: [
    { id: 'schaar', name: 'De Gouden Schaar', keeper: 'krab', hello: 'Knip, knip! Wie zullen we eens knijpen?', special: 'krab', tiles: [10, 11], at: [-10.7, 1.76, 35.2] },
    { id: 'boot', name: 'Boot & Buit', keeper: 'kokko', hello: 'Ahoi! Wat de meeuw pikt, mag jij houden.', special: 'meeuw', route: 'lagune', tiles: [2, 3], at: [-24.5, 0, 48.4] },
    { id: 'toko', name: 'Toekan Toko', keeper: 'toekan', hello: 'Draai er niet omheen, koop een slinger!', special: 'slinger', tiles: [20, 21], at: [30.9, 5.3, 31] },
    { id: 'ballon', name: 'Luchtkasteel', keeper: 'pinguin', hello: 'Niet omlaag kijken! Wel naar mijn spullen.', special: 'wissel', tiles: [28, 29], at: [37.4, 6.4, 8.2] },
    { id: 'gat', name: 'Het Gat in de Markt', keeper: 'mol', hello: 'Ik zie bijna niks, maar mijn prijzen zijn scherp.', special: 'raket', tiles: [38, 39], at: [3.4, 4.45, -8.5] },
    { id: 'wol', name: 'Wol & Wind', keeper: 'schaap', hello: 'Bèèèst weer vandaag. Zal ik dat veranderen?', special: 'wolk', route: 'richel', tiles: [5, 6], at: [17.6, 12.78, -24.8] },
    { id: 'neus', name: 'De Natte Neus', keeper: 'zeehond', hello: 'Fris gewassen! Wie wil er in een zeepbel?', special: 'bel', tiles: [48, 49], at: [-35.4, 2.1, -11.6] },
    { id: 'spoed', name: 'Haast & Spoed', keeper: 'slak', hello: 'Ogenblikje… ik kom er… bijna… aan.', special: 'karamel', tiles: [58, 59], at: [-43.2, 5.16, -42.8] },
    { id: 'naald', name: 'Heet van de Naald', keeper: 'vonk', hello: 'Pas op, heet! Wie durft er een duel aan?', special: 'duel', tiles: [66, 67], at: [-7.9, 10, -45.2] },
  ],
  gems: [2, 6, 8, 13, 15, 18, 23, 26, 33, 36, 41, 43, 46, 51, 54, 57, 61, 64, 69],
};

export interface PathSample {
  x: number; y: number; z: number;
  region: Region; radius: number;
  style: 'ground' | SpanStyle;
  route: string | null;
  /** Doorlopende positie op het eigen pad, in vakjes. */
  t: number;
  dx: number; dz: number;
}
export interface WorldMap {
  def: MapDef;
  board: Board;
  positions: Vector3[];
  samples: PathSample[];
}

const SAMPLES_PER_TILE = 5;

export function buildWorldMap(def: MapDef = KOKOS): WorldMap {
  const tiles: Tile[] = [];
  const positions: Vector3[] = [];
  const samples: PathSample[] = [];
  const n = def.tileCount;
  const curve = (pts: Vector3[]) => {
    const c = new CatmullRomCurve3(pts, false, 'centripetal');
    c.arcLengthDivisions = 600;
    return c;
  };
  const regionAt = (t: number) => def.regions.find((r) => t < r.until) ?? def.regions[def.regions.length - 1];
  /** Winkel of gems op vakje `i` van een route. */
  const goods = (i: number, gems: number[], route?: string) => {
    const shop = def.shops.find((w) => w.route === route && w.tiles.includes(i))?.id ?? null;
    return { shop, gems: gems.includes(i) ? 1 : 0 };
  };
  const link = (a: number, b: number) => { tiles[a].next.push(b); tiles[b].prev.push(a); };
  const sample = (c: CatmullRomCurve3, u: number, rest: Omit<PathSample, 'x' | 'y' | 'z' | 'dx' | 'dz'>) => {
    const p = c.getPointAt(u), d = c.getTangentAt(u), len = Math.hypot(d.x, d.z) || 1;
    samples.push({ x: p.x, y: p.y, z: p.z, dx: d.x / len, dz: d.z / len, ...rest });
  };

  const main = curve(def.main.map((p) => new Vector3(...p)));
  for (let i = 0; i < n; i++) {
    const own = goods(i, def.gems), kind = i === 0 ? 'start' : i === n - 1 ? 'finish' : own.shop ? 'shop' : 'normal';
    tiles.push({ id: i, kind, region: regionAt(i).region, route: null, amount: 0, ...own, next: [], prev: [] });
    positions.push(main.getPointAt(i / (n - 1)));
    if (i > 0) link(i - 1, i);
  }
  for (let k = 0; k <= (n - 1) * SAMPLES_PER_TILE; k++) {
    const t = k / SAMPLES_PER_TILE, r = regionAt(t);
    const span = def.spans.find((s) => t > s.from && t < s.to);
    sample(main, t / (n - 1), { region: r.region, radius: r.radius, style: span?.style ?? 'ground', route: null, t });
  }

  for (const b of def.branches) {
    const c = curve([positions[b.from], ...b.via.map((p) => new Vector3(...p)), positions[b.to]]);
    tiles[b.from].kind = 'split';
    let prev = b.from;
    for (let i = 0; i < b.count; i++) {
      const id = tiles.length, amount = b.effects[i] ?? 0, own = goods(i, b.gems, b.id);
      tiles.push({ id, kind: own.shop ? 'shop' : amount > 0 ? 'boost' : amount < 0 ? 'slip' : 'normal', region: b.region, route: b.id, amount, ...own, next: [], prev: [] });
      positions.push(c.getPointAt((i + 1) / (b.count + 1)));
      link(prev, id);
      prev = id;
    }
    link(prev, b.to);
    const total = (b.count + 1) * SAMPLES_PER_TILE;
    for (let k = 3; k < total - 2; k++) {
      sample(c, k / total, { region: b.region, radius: 7, style: b.surface, route: b.id, t: k / SAMPLES_PER_TILE });
    }
  }
  return { def, board: { tiles, shops: def.shops, start: 0, finish: n - 1 }, positions, samples };
}
