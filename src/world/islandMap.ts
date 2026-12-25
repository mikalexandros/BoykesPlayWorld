import { CatmullRomCurve3, Vector3 } from 'three';
import type { Board, Shop, Tile } from '../game/board';

/**
 * De vorm van een kaart. Elke kaart is een eigen bestand in `maps` met één MapDef: pad, land, sfeer en decor, allemaal gegevens.
 * Coördinaten: x = oost, y = hoogte, z = zuid (de camera kijkt naar het noorden). Water staat overal op hoogte 0.
 */
export type P3 = readonly [x: number, y: number, z: number];
/** Hoe het pad ligt: over land of op een steiger. */
export type Surface = 'ground' | 'pier';
export interface Span { from: number; to: number; style: Surface }
export interface BranchDef {
  id: string; name: string; hint: string;
  /** Zo heet het hoofdpad hier op de keuzekaart. */
  main: { name: string; hint: string };
  from: number; to: number;
  via: readonly P3[]; count: number;
  surface: Surface;
  effects: Record<number, number>;
  /** Vakjes van deze route waar gems groeien. */
  gems: readonly number[];
}
export interface ShopDef extends Shop {
  name: string;
  /** Wat de winkelier roept als je binnenloopt. */
  hello: string;
  /** Twee buurvakjes voor de deur: nummers op de route, of op het hoofdpad zonder route. Het kraampje staat er vanzelf achter. */
  route?: string; tiles: readonly [number, number];
}

/** Heuvel of eiland met een zachte flank; `h` is de hoogte van de top. */
export interface Hill { x: number; z: number; r: number; h: number }
export interface Land {
  /** Hoogte ver van het pad; onder nul is dat zee. */
  floor: number;
  /** Zo breed ligt er land om het pad, en over welke afstand loopt het daarna af. */
  radius: number; edge: number;
  /** Hoogte van de glooiing naast het pad. */
  roll: number;
  hills: readonly Hill[];
}

export type DecorKind = 'palm' | 'bush' | 'rock';
/** Groepje van `n` stuks binnen `r` van een punt. */
export interface Grove { kind: DecorKind; x: number; z: number; r: number; n: number; size?: number }
export type LandmarkKind = 'lighthouse' | 'sailboat';
export interface Landmark { kind: LandmarkKind; x: number; z: number; y?: number; yaw?: number; /** Straal van de vlakke grond eronder. */ flat?: number }

/** De sfeer van een kaart: kleuren, licht en lucht. */
export interface Theme {
  ground: number; /** Grote rustige vlakken in een tweede toon. */ patch: number;
  /** Oever, en tot welke hoogte die loopt. */
  shore: number; shoreTop: number;
  rock: readonly [light: number, dark: number]; path: number;
  water: { near: number; mid: number; deep: number; foam: number };
  sky: { top: number; low: number };
  /** Zon: kleur, sterkte en richting waar hij vandaan komt; daarna het licht van lucht en grond, en de tint van de schaduw. */
  sun: number; power: number; from: P3; above: number; below: number; fill: number; shade: number;
  wood: number;
  /** Twee tonen voor het groen. */
  green: readonly [dark: number, light: number];
}

export interface MapDef {
  id: string; name: string;
  /** Eén korte zin voor op de kaartkeuze. */
  tagline: string;
  /** Plaatje voor de kaartkeuze (640 bij 400), en de twee hoofdkleuren van de kaart. */
  preview?: string; colors: [string, string];
  main: readonly P3[]; tileCount: number;
  spans: readonly Span[]; branches: readonly BranchDef[]; shops: readonly ShopDef[];
  /** Vakjes op het hoofdpad waar gems groeien. */
  gems: readonly number[];
  land: Land; theme: Theme; groves: readonly Grove[]; landmarks: readonly Landmark[];
}

export interface PathSample {
  x: number; y: number; z: number;
  style: Surface;
  route: string | null;
  /** Doorlopende positie op het eigen pad, in vakjes. */
  t: number;
  dx: number; dz: number;
}
/** Vlakke plek voor iets dat gebouwd is. */
export interface Pad { x: number; y: number; z: number; r: number; /** Bestraat als het pad. */ paved: boolean }
export interface WorldMap {
  def: MapDef;
  board: Board;
  positions: Vector3[];
  samples: PathSample[];
  /** Plek van elk kraampje en van het podium, en alle plekken die vlak moeten blijven. */
  stalls: ReadonlyMap<string, Vector3>; podium: Vector3; pads: Pad[];
}

const SAMPLES_PER_TILE = 5;
/** Zo ver staat een kraampje, en het podium, achter het pad. */
const STALL = 4.7, PODIUM = 4.6;

export function buildWorldMap(def: MapDef): WorldMap {
  const tiles: Tile[] = [], positions: Vector3[] = [], samples: PathSample[] = [], n = def.tileCount;
  const curve = (pts: Vector3[]) => { const c = new CatmullRomCurve3(pts, false, 'centripetal'); c.arcLengthDivisions = 600; return c; };
  /** Winkel of gems op vakje `i` van een route. */
  const goods = (i: number, gems: readonly number[], route?: string) => ({ shop: def.shops.find((w) => w.route === route && w.tiles.includes(i))?.id ?? null, gems: gems.includes(i) ? 1 : 0 });
  const link = (a: number, b: number) => { tiles[a].next.push(b); tiles[b].prev.push(a); };
  const sample = (c: CatmullRomCurve3, u: number, rest: Pick<PathSample, 'style' | 'route' | 't'>) => {
    const p = c.getPointAt(u), d = c.getTangentAt(u), len = Math.hypot(d.x, d.z) || 1;
    samples.push({ x: p.x, y: p.y, z: p.z, dx: d.x / len, dz: d.z / len, ...rest });
  };

  const main = curve(def.main.map((p) => new Vector3(...p)));
  for (let i = 0; i < n; i++) {
    const own = goods(i, def.gems), kind = i === 0 ? 'start' : i === n - 1 ? 'finish' : own.shop ? 'shop' : 'normal';
    tiles.push({ id: i, kind, route: null, amount: 0, ...own, next: [], prev: [] });
    positions.push(main.getPointAt(i / (n - 1)));
    if (i > 0) link(i - 1, i);
  }
  for (let k = 0; k <= (n - 1) * SAMPLES_PER_TILE; k++) {
    const t = k / SAMPLES_PER_TILE;
    sample(main, t / (n - 1), { style: def.spans.find((s) => t > s.from && t < s.to)?.style ?? 'ground', route: null, t });
  }

  for (const b of def.branches) {
    const c = curve([positions[b.from], ...b.via.map((p) => new Vector3(...p)), positions[b.to]]);
    tiles[b.from].kind = 'split';
    let prev = b.from;
    for (let i = 0; i < b.count; i++) {
      const id = tiles.length, amount = b.effects[i] ?? 0, own = goods(i, b.gems, b.id);
      tiles.push({ id, kind: own.shop ? 'shop' : amount > 0 ? 'boost' : amount < 0 ? 'slip' : 'normal', route: b.id, amount, ...own, next: [], prev: [] });
      positions.push(c.getPointAt((i + 1) / (b.count + 1)));
      link(prev, id); prev = id;
    }
    link(prev, b.to);
    const total = (b.count + 1) * SAMPLES_PER_TILE;
    for (let k = 3; k < total - 2; k++) sample(c, k / total, { style: b.surface, route: b.id, t: k / SAMPLES_PER_TILE });
  }

  const stalls = new Map(def.shops.map((w) => {
    const [a, b] = tiles.filter((t) => t.shop === w.id).map((t) => positions[t.id]);
    // Recht achter de deur, tenzij het pad daar langs loopt: dan schuift het kraampje opzij.
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2 + 0.1, z = Math.min(a.z, b.z) - STALL, room = (dx: number) => Math.min(...samples.map((s) => Math.hypot(s.x - x - dx, s.z - z)));
    return [w.id, new Vector3(x + ([0, 1.5, -1.5, 3, -3, 4.5, -4.5].find((dx) => room(dx) > 4) ?? 0), y, z)] as const;
  }));
  const end = positions[n - 1], podium = new Vector3(end.x, end.y + 0.1, end.z - PODIUM);
  const pads = [...[...stalls.values()].map((p) => ({ x: p.x, y: p.y, z: p.z, r: 3.6, paved: true })), { x: podium.x, y: podium.y, z: podium.z, r: 5.5, paved: true }, ...def.landmarks.flatMap((l) => (l.flat && l.y !== undefined ? [{ x: l.x, y: l.y, z: l.z, r: l.flat, paved: false }] : []))];
  return { def, board: { tiles, shops: [...def.shops], start: 0, finish: n - 1 }, positions, samples, stalls, podium, pads };
}
