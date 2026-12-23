import type { ItemId } from './items';

/** Bordmodel: een gerichte graaf van vakjes. Kent geen 3D, zodat regels ook op een server kunnen draaien. */
export type Region = 'strand' | 'jungle' | 'kloof' | 'grot' | 'eilanden' | 'top';
export type TileKind = 'start' | 'normal' | 'split' | 'boost' | 'slip' | 'shop' | 'finish';

export interface Tile {
  id: number;
  kind: TileKind;
  region: Region;
  /** Naam van de zijroute, of null op het hoofdpad. */
  route: string | null;
  /** Aantal vakjes vooruit (boost) of terug (slip). */
  amount: number;
  /** Gems die je opraapt als je hier langskomt. Ze groeien meteen weer aan, dus iedereen krijgt ze. */
  gems: number;
  /** Winkel waar je hier voor de deur staat. */
  shop: string | null;
  next: number[];
  prev: number[];
}

export interface Shop {
  id: string;
  /** Wat hier altijd te koop is. */
  special: ItemId;
}

export interface Board {
  tiles: Tile[];
  shops: Shop[];
  start: number;
  finish: number;
}

/** Kortste aantal stappen tot de finish, per vakje. */
export function distancesToFinish(board: Board): number[] {
  const dist = board.tiles.map(() => Infinity);
  dist[board.finish] = 0;
  const queue = [board.finish];
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
    for (const p of board.tiles[id].prev) {
      if (dist[p] === Infinity) {
        dist[p] = dist[id] + 1;
        queue.push(p);
      }
    }
  }
  return dist;
}
