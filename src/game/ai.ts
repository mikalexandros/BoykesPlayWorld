import type { Command, Match, PlayerState } from './match';
import { LEVELS } from './difficulty';
import { BAG, itemInfo, LOOT, PINCH, type ItemId } from './items';

/** Bots nemen meer risico (kortste route) wanneer ze achterliggen. */
export function chooseRoute(match: Match, options: number[], random: () => number): number {
  const { players, current } = match.state, { dist } = match;
  const mine = dist[players[current].tile];
  const ahead = players.filter((p) => dist[p.tile] < mine).length;
  const byLength = [...options].sort((a, b) => dist[a] - dist[b]);
  return random() < 0.35 + ahead * 0.13 ? byLength[0] : byLength[byLength.length - 1];
}

/** Hoe ver een gewone draai gemiddeld komt. */
const average = ({ wheel }: Match) => wheel.reduce((a, b) => a + b, 0) / wheel.length;

type Use = Extract<Command, { type: 'use' }>;

/** Wat een getal op de toverslinger oplevert, in vakjes. Voorbij een splitsing is dat niet te zeggen. */
function worth(match: Match, me: PlayerState, steps: number): number {
  const { tiles } = match.board, { traps } = match.state;
  let at = me.tile;
  for (let i = 1; i <= steps; i++) {
    if (tiles[at].next.length !== 1) return i - 1;
    [at] = tiles[at].next;
    if (at === match.board.finish) return 99;
    if (traps.some((t) => t.tile === at)) return i;
  }
  return steps + tiles[at].amount + (tiles[at].shop && me.gems >= 12 && me.bag.length < BAG ? 2.5 : 0);
}

/** Het beste voorwerp uit de tas, of niets als bewaren slimmer is. Alles is omgerekend naar gewonnen vakjes. */
function pickItem(match: Match, random: () => number): Use | null {
  const { players, current } = match.state, { dist } = match, me = players[current], player = current;
  const mine = dist[me.tile], left = (id: number) => dist[players[id].tile], rivals = players.filter((p) => p !== me);
  // Hoe dichter iemand bij de finish is, hoe liever een bot die dwarszit.
  // Een zeepbel schrikt af, maar wie voorop ligt moet hem ooit kwijt.
  const threat = (id: number) => ((left(id) < mine ? 1 : 0.55) + (left(id) <= 8 ? 1.2 : 0) + random() * 0.35) * (players[id].bubble ? 0.6 : 1);
  const victim = (item: ItemId) => match.targets(item).map((id) => ({ id, v: threat(id) })).sort((a, b) => b.v - a.v)[0] as { id: number; v: number } | undefined;
  let best: Use | null = null, top = 2 - Math.max(0, me.bag.length - 1) * 0.6;
  const offer = (value: number, use: Use) => { if (value > top) { top = value; best = use; } };
  for (const item of new Set(me.bag)) {
    if (!match.usable(item)) continue;
    const use: Use = { type: 'use', player, item };
    switch (item) {
      case 'slinger': {
        const steps = [...match.wheel].sort((a, b) => worth(match, me, b) - worth(match, me, a))[0];
        offer(worth(match, me, steps) - average(match) + 0.4, { ...use, steps }); break;
      }
      case 'raket': offer(mine <= match.reach ? 99 : 3.2 + random(), use); break;
      case 'bel': offer(rivals.some((p) => left(p.id) < mine) ? 1.6 : 2.6, use); break;
      case 'karamel': offer(rivals.some((p) => left(p.id) > mine && left(p.id) <= mine + 12) ? 2.8 : 0, use); break;
      case 'duel': offer(2.4, { ...use, target: match.targets(item)[Math.floor(random() * rivals.length)] }); break;
      default: {
        const hit = victim(item);
        if (!hit) break;
        const q = players[hit.id], value = { krab: PINCH * 0.7, wolk: 3.2, meeuw: q.bag.length ? 3 : 2.6 * q.gems / LOOT, wissel: (mine - left(hit.id)) * 0.45 }[item];
        offer(value * Math.min(1.6, hit.v), { ...use, target: hit.id });
      }
    }
  }
  return best;
}

/** Wat een bot in deze winkel koopt. Wie voorop loopt beschermt zich, wie achterloopt wil inhalen. */
function pickPurchase(match: Match, random: () => number): ItemId | null {
  const { players, current, stock } = match.state, { dist } = match, me = players[current], leads = players.every((p) => dist[p.tile] >= dist[me.tile]);
  const taste: Record<ItemId, number> = { slinger: 1.1, raket: 1.5, bel: leads ? 1.3 : 0.7, duel: 0.9, karamel: leads ? 1.2 : 0.7, krab: leads ? 0.8 : 1.2, wolk: leads ? 0.8 : 1.3, meeuw: 0.9, wissel: leads ? 0 : 1.7 };
  const liked = stock.filter((i) => me.gems >= itemInfo(i).price && !me.bag.includes(i)).map((i) => ({ i, v: taste[i] * (0.6 + random() * 0.8) })).sort((a, b) => b.v - a.v)[0];
  // Een tweede aankoop hoeft niet altijd: gems bewaren kan ook.
  return liked && liked.v > (me.bag.length ? 0.85 : 0.5) ? liked.i : null;
}

/** Zet van een bot in de huidige fase. De uitslag van een minigame komt uit de minigame zelf. */
export function botCommand(match: Match, random: () => number): Command {
  const s = match.state, player = s.current;
  switch (s.phase) {
    // Op een makkelijker niveau vergeet een bot geregeld wat er in zijn tas zit.
    case 'spin': return (random() < LEVELS[match.rules.difficulty].slip ? null : pickItem(match, random)) ?? { type: 'spin', player };
    case 'choose': return { type: 'choose', player, to: chooseRoute(match, match.board.tiles[s.players[player].tile].next, random) };
    case 'treasure': return { type: 'open', player, shell: Math.floor(random() * 3) };
    case 'shop': {
      const item = pickPurchase(match, random);
      return item ? { type: 'buy', player, item } : { type: 'leave', player };
    }
    default: throw new Error(`Een bot heeft niets te doen in fase '${s.phase}'`);
  }
}
