import { makeRandom } from '../../src/core/rng';
import { botCommand } from '../../src/game/ai';
import type { Board, Tile } from '../../src/game/board';
import { DEFAULT_RULES, Match, type Command, type GameEvent, type PlayerState, type Rules } from '../../src/game/match';

/**
 * Vast testbord, zodat de regels niet van een kaart afhangen. Hoofdpad 0 tot en met 59, met daarnaast:
 * - vanaf 14: 60, 61 (glibber, 3 terug), 62, en dan naar 20: de korte weg
 * - vanaf 30: 63, 64 (stroming, 3 vooruit), 65 tot en met 67, 68 (3 vooruit), 69, 70, en dan naar 36: de lange weg
 * - winkels voor 12 en 13, 22 en 23, 44 en 45, 66 en 67. Van 46 tot de finish liggen er alleen gems op 48 en 53.
 */
const SHOPS = { schaar: [12, 13], gat: [22, 23], lucht: [44, 45], wol: [66, 67] } as Record<string, number[]>;
const GEMS = [3, 6, 9, 17, 25, 28, 33, 40, 48, 53, 65, 69], EFFECTS: Record<number, number> = { 61: -3, 64: 3, 68: 3 };
const ROUTES = [{ id: 'kort', from: 14, to: 20, tiles: [60, 61, 62] }, { id: 'lang', from: 30, to: 36, tiles: [63, 64, 65, 66, 67, 68, 69, 70] }];
export const SPLITS = ROUTES;

function build(): Board {
  const finish = 59, tiles = Array.from({ length: 71 }, (_, id) => {
    const amount = EFFECTS[id] ?? 0, shop = Object.keys(SHOPS).find((s) => SHOPS[s].includes(id)) ?? null;
    const kind = id === 0 ? 'start' : id === finish ? 'finish' : ROUTES.some((r) => r.from === id) ? 'split' : shop ? 'shop' : amount > 0 ? 'boost' : amount < 0 ? 'slip' : 'normal';
    return { id, kind, route: ROUTES.find((r) => r.tiles.includes(id))?.id ?? null, amount, gems: GEMS.includes(id) ? 1 : 0, shop, next: [] as number[], prev: [] as number[] } as unknown as Tile;
  });
  const link = (a: number, b: number) => { tiles[a].next.push(b); tiles[b].prev.push(a); };
  for (let i = 0; i < finish; i++) link(i, i + 1);
  for (const { from, to, tiles: own } of ROUTES) [from, ...own].forEach((a, i) => link(a, own[i] ?? to));
  return { tiles, shops: [{ id: 'schaar', special: 'krab' }, { id: 'gat', special: 'raket' }, { id: 'lucht', special: 'wissel' }, { id: 'wol', special: 'wolk' }], start: 0, finish };
}
export const board = build();

/** Willekeurige uitslag voor de minigame die nu wacht. */
export const anyResult = (m: Match, random: () => number): Command => ({ type: 'result', player: m.state.current, result: { seats: m.state.mini!.players.map(() => ({ score: Math.round(random() * 1000), tie: random() })) } });
export type Pick = (m: Match, options: number[]) => number;
/** Speelt een hele race met bots; minigames eindigen willekeurig. Stopt met een fout als de race vastloopt. */
export function play(seed: number, { on = board, players = 4, rules = {}, pick }: { on?: Board; players?: number; rules?: Partial<Rules>; pick?: Pick } = {}) {
  const m = new Match(on, players, seed, { ...DEFAULT_RULES, ...rules }), random = makeRandom(seed), log: GameEvent[] = [];
  for (let guard = 0; m.state.phase !== 'over'; guard++) {
    if (guard > 3000) throw new Error(`Race ${seed} loopt vast in fase '${m.state.phase}'`);
    const { phase, current: player, players: all } = m.state;
    log.push(...m.dispatch(phase === 'minigame' ? anyResult(m, random) : phase === 'choose' && pick ? { type: 'choose', player, to: pick(m, on.tiles[all[player].tile].next) } : botCommand(m, random)));
  }
  return { m, log };
}
/** Zet een speler ergens neer, met een spoor over het hoofdpad. */
export function place(p: PlayerState, tile: number) { p.tile = tile; p.trail = Array.from({ length: tile + 1 }, (_, i) => i); }
export const kinds = (events: GameEvent[]) => events.map((e) => e.type);
export const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
