/** Bordmodel: een gerichte graaf van vakjes. Kent geen 3D, zodat regels ook op een server kunnen draaien. */
export type Region = 'strand' | 'jungle' | 'kloof' | 'grot' | 'eilanden' | 'top';
export type TileKind = 'start' | 'normal' | 'split' | 'boost' | 'slip' | 'finish';

export interface Tile {
  id: number;
  kind: TileKind;
  region: Region;
  /** Naam van de zijroute, of null op het hoofdpad. */
  route: string | null;
  /** Aantal vakjes vooruit (boost) of terug (slip). */
  amount: number;
  next: number[];
  prev: number[];
}

export interface Board {
  tiles: Tile[];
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
