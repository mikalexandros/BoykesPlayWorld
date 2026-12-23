import type { Command, Match } from './match';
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

/** Zet van een bot in de huidige fase. De uitslag van een minigame komt uit de minigame zelf. */
export function botCommand(match: Match, random: () => number): Command {
  const s = match.state, player = s.current;
  switch (s.phase) {
    case 'spin': return { type: 'spin', player };
    case 'dice': return { type: 'roll', player };
    case 'choose': return { type: 'choose', player, to: chooseRoute(match, match.board.tiles[s.players[player].tile].next, random) };
    case 'treasure': return { type: 'open', player, shell: Math.floor(random() * 3) };
    case 'opponent': {
      const others = s.players.map((p) => p.id).filter((i) => i !== player);
      return { type: 'challenge', player, opponent: others[Math.floor(random() * others.length)] };
    }
    default: throw new Error(`Een bot heeft niets te doen in fase '${s.phase}'`);
  }
}
