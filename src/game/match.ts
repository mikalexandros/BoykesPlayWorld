import { nextRandom } from '../core/rng';
import type { Board } from './board';

export interface PlayerState { id: number; tile: number; rolls: number }

export interface MatchState {
  players: PlayerState[];
  current: number;
  phase: 'roll' | 'choose' | 'over';
  /** Stappen die na een routekeuze nog gezet moeten worden. */
  remaining: number;
  round: number;
  winner: number | null;
  rng: number;
}

export type Command =
  | { type: 'roll'; player: number }
  | { type: 'choose'; player: number; to: number };

export type GameEvent =
  | { type: 'rolled'; player: number; value: number }
  | { type: 'step'; player: number; from: number; to: number; left: number }
  | { type: 'choice'; player: number; options: number[]; remaining: number }
  | { type: 'effect'; player: number; amount: number; path: number[] }
  | { type: 'won'; player: number }
  | { type: 'turn'; player: number; round: number };

export interface Rules {
  dieSides: number;
  /** Stroming- en glibbervakjes op de zijroutes. */
  tileEffects: boolean;
}
export const DEFAULT_RULES: Rules = { dieSides: 6, tileEffects: true };

/**
 * Autoritaire spelregels. Commando's gaan erin, events komen eruit; de presentatie speelt alleen events af.
 * Voor online play draait deze klasse op de server en krijgen alle clients dezelfde events.
 */
export class Match {
  readonly state: MatchState;

  constructor(readonly board: Board, playerCount: number, seed: number, readonly rules: Rules = DEFAULT_RULES) {
    this.state = {
      players: Array.from({ length: playerCount }, (_, id) => ({ id, tile: board.start, rolls: 0 })),
      current: 0, phase: 'roll', remaining: 0, round: 1, winner: null, rng: seed | 0,
    };
  }

  dispatch(cmd: Command): GameEvent[] {
    const s = this.state;
    if (cmd.player !== s.current) throw new Error(`Speler ${cmd.player} is niet aan de beurt`);
    const events: GameEvent[] = [];

    if (cmd.type === 'roll') {
      if (s.phase !== 'roll') throw new Error(`Gooien kan niet in fase '${s.phase}'`);
      const [rng, r] = nextRandom(s.rng);
      s.rng = rng;
      const value = 1 + Math.floor(r * this.rules.dieSides);
      s.players[s.current].rolls++;
      s.remaining = value;
      events.push({ type: 'rolled', player: s.current, value });
      this.advance(events);
    } else {
      if (s.phase !== 'choose') throw new Error(`Kiezen kan niet in fase '${s.phase}'`);
      const tile = this.board.tiles[s.players[s.current].tile];
      if (!tile.next.includes(cmd.to)) throw new Error(`Vakje ${cmd.to} is geen geldige route`);
      this.step(cmd.to, events);
      this.advance(events);
    }
    return events;
  }

  private step(to: number, events: GameEvent[]) {
    const s = this.state;
    const p = s.players[s.current];
    s.remaining--;
    events.push({ type: 'step', player: p.id, from: p.tile, to, left: s.remaining });
    p.tile = to;
  }

  private advance(events: GameEvent[]) {
    const s = this.state;
    const p = s.players[s.current];
    while (s.remaining > 0 && p.tile !== this.board.finish) {
      const { next } = this.board.tiles[p.tile];
      if (next.length > 1) {
        s.phase = 'choose';
        events.push({ type: 'choice', player: p.id, options: [...next], remaining: s.remaining });
        return;
      }
      this.step(next[0], events);
    }
    s.remaining = 0;
    this.applyEffect(events);

    if (p.tile === this.board.finish) {
      s.phase = 'over';
      s.winner = p.id;
      events.push({ type: 'won', player: p.id });
      return;
    }
    s.current = (s.current + 1) % s.players.length;
    if (s.current === 0) s.round++;
    s.phase = 'roll';
    events.push({ type: 'turn', player: s.current, round: s.round });
  }

  /** Effecten ketenen niet: het vakje waarop je belandt doet verder niets. */
  private applyEffect(events: GameEvent[]) {
    const p = this.state.players[this.state.current];
    const { amount } = this.board.tiles[p.tile];
    if (!amount || !this.rules.tileEffects) return;
    const path: number[] = [];
    for (let i = 0; i < Math.abs(amount); i++) {
      const tile = this.board.tiles[p.tile];
      const to = (amount > 0 ? tile.next : tile.prev)[0];
      if (to === undefined) break;
      p.tile = to;
      path.push(to);
    }
    events.push({ type: 'effect', player: p.id, amount, path });
  }
}
