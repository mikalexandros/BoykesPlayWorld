import { CatmullRomCurve3, Vector3 } from 'three';
import type { Board, Shop, Tile } from '../game/board';
import type { Species } from './life';

/** De landschappen van een kaart. Ze bepalen kleur, planten en geluid; de spelregels weten er niets van. */
export type Region = 'strand' | 'jungle' | 'kloof' | 'grot' | 'eilanden' | 'top';

/**
 * De vorm van een kaart: het pad, de zijwegen, de winkels en het land. Elke kaart is een eigen bestand in `maps` met één `MapDef`.
 * Coördinaten: x = oost, y = hoogte, z = zuid (de camera kijkt naar het noorden).
 */
export type P3 = [number, number, number];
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
  id: string; name: string;
  /** Eén zin onder de naam in de kaartkeuze, en het plaatje erbij. */
  tagline: string; preview: string;
  main: P3[]; tileCount: number;
  regions: { region: Region; until: number; radius: number; name: string }[];
  mainNames: Record<string, { name: string; hint: string }>;
  spans: Span[]; branches: BranchDef[]; blobs: Blob[];
  shops: ShopDef[];
  /** Vakjes op het hoofdpad waar gems groeien. */
  gems: number[];
}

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
  /** Het landschap waar elk vakje in ligt. */
  regions: Region[];
  samples: PathSample[];
}

const SAMPLES_PER_TILE = 5;

export function buildWorldMap(def: MapDef): WorldMap {
  const tiles: Tile[] = [];
  const positions: Vector3[] = [], regions: Region[] = [];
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
    tiles.push({ id: i, kind, route: null, amount: 0, ...own, next: [], prev: [] });
    positions.push(main.getPointAt(i / (n - 1))); regions.push(regionAt(i).region);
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
      tiles.push({ id, kind: own.shop ? 'shop' : amount > 0 ? 'boost' : amount < 0 ? 'slip' : 'normal', route: b.id, amount, ...own, next: [], prev: [] });
      positions.push(c.getPointAt((i + 1) / (b.count + 1))); regions.push(b.region);
      link(prev, id);
      prev = id;
    }
    link(prev, b.to);
    const total = (b.count + 1) * SAMPLES_PER_TILE;
    for (let k = 3; k < total - 2; k++) {
      sample(c, k / total, { region: b.region, radius: 7, style: b.surface, route: b.id, t: k / SAMPLES_PER_TILE });
    }
  }
  return { def, board: { tiles, shops: def.shops, start: 0, finish: n - 1 }, positions, regions, samples };
}
