import type { Match } from './match';
import { distancesToFinish } from './board';

/** Bots nemen meer risico (kortste route) wanneer ze achterliggen. */
export function chooseRoute(match: Match, options: number[], random: () => number): number {
  const dist = distancesToFinish(match.board);
  const { players, current } = match.state;
  const mine = dist[players[current].tile];
  const ahead = players.filter((p) => dist[p.tile] < mine).length;
  const byLength = [...options].sort((a, b) => dist[a] - dist[b]);
  return random() < 0.35 + ahead * 0.13 ? byLength[0] : byLength[byLength.length - 1];
}
