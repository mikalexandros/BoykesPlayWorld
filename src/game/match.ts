import { nextRandom } from '../core/rng';
import { distancesToFinish, type Board } from './board';
import { drawGame, drawMinigame, placeMinigames, rankMinigame, type GameId, type MiniResult, type MinigameSetup, type Outcome } from './minigame-rules';

export interface PlayerState { id: number; tile: number; rolls: number }

export interface MatchState {
  players: PlayerState[];
  current: number;
  phase: 'roll' | 'choose' | 'minigame' | 'over';
  /** Stappen die na een routekeuze nog gezet moeten worden. */
  remaining: number;
  round: number;
  winner: number | null;
  rng: number;
  /** Vakjes waarop een minigame begint; elke wedstrijd anders. */
  minigames: number[];
  /** Games die nog niet aan de beurt zijn geweest, en de game die nu op een uitslag wacht. */
  bag: GameId[]; lastGame: GameId | null; pending: MinigameSetup | null;
}

export type Command =
  | { type: 'roll'; player: number }
  | { type: 'choose'; player: number; to: number }
  | { type: 'minigame'; player: number; result: MiniResult };

export type GameEvent =
  | { type: 'rolled'; player: number; value: number }
  | { type: 'step'; player: number; from: number; to: number; left: number }
  | { type: 'choice'; player: number; options: number[]; remaining: number }
  | { type: 'effect'; player: number; amount: number; path: number[] }
  | { type: 'minigame'; player: number; setup: MinigameSetup }
  /** Uitslag van een minigame; daarna volgt per speler een `bonus`. */
  | { type: 'placed'; player: number; setup: MinigameSetup; outcome: Outcome }
  | { type: 'bonus'; player: number; amount: number; path: number[] }
  | { type: 'won'; player: number }
  | { type: 'turn'; player: number; round: number };

export interface Rules {
  dieSides: number;
  /** Stroming- en glibbervakjes op de zijroutes. */
  tileEffects: boolean;
  /** Willekeurige vakjes die een minigame starten. */
  minigames: boolean;
}
export const DEFAULT_RULES: Rules = { dieSides: 6, tileEffects: true, minigames: true };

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
      minigames: [], bag: [], lastGame: null, pending: null,
    };
    if (rules.minigames && playerCount > 1) {
      // Eigen reeks, zodat de worpen niet veranderen door de vakjes.
      let own = (seed ^ 0x5bd1e995) | 0;
      this.state.minigames = placeMinigames(board, distancesToFinish(board), () => { const [n, r] = nextRandom(own); own = n; return r; });
    }
  }

  private random = () => { const [rng, r] = nextRandom(this.state.rng); this.state.rng = rng; return r; };

  dispatch(cmd: Command): GameEvent[] {
    const s = this.state;
    if (cmd.player !== s.current) throw new Error(`Speler ${cmd.player} is niet aan de beurt`);
    const events: GameEvent[] = [];

    if (cmd.type === 'roll') {
      if (s.phase !== 'roll') throw new Error(`Gooien kan niet in fase '${s.phase}'`);
      const value = 1 + Math.floor(this.random() * this.rules.dieSides);
      s.players[s.current].rolls++;
      s.remaining = value;
      events.push({ type: 'rolled', player: s.current, value });
      this.advance(events);
    } else if (cmd.type === 'minigame') {
      if (s.phase !== 'minigame' || !s.pending) throw new Error(`Er loopt geen minigame in fase '${s.phase}'`);
      this.settleMinigame(s.pending, cmd.result, events);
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
    if (this.applyEffect(events)) return this.endTurn(events);
    if (s.minigames.includes(p.tile)) return this.startMinigame(events);
    this.endTurn(events);
  }

  /** Begint een minigame; de beurt gaat pas door na het commando `minigame` met de uitslag. */
  private startMinigame(events: GameEvent[]) {
    const s = this.state, game = drawGame(s.bag, this.random, s.lastGame ?? undefined);
    s.lastGame = game; s.phase = 'minigame';
    s.pending = drawMinigame(this.random, s.players.length, s.current, { game });
    events.push({ type: 'minigame', player: s.current, setup: s.pending });
  }

  private settleMinigame(setup: MinigameSetup, result: MiniResult, events: GameEvent[]) {
    if (result.seats.length !== setup.players.length) throw new Error('De uitslag past niet bij het aantal spelers');
    const outcome = rankMinigame(setup, result);
    this.state.pending = null;
    events.push({ type: 'placed', player: setup.host, setup, outcome });
    for (const { player, steps } of outcome.placings) if (steps) events.push({ type: 'bonus', player, amount: steps, path: this.walk(player, steps) });
    // Wie het hoogst eindigde gaat voor als meer spelers tegelijk de finish halen.
    this.endTurn(events, outcome.placings.map((p) => p.player));
  }

  /** Verplaatst een speler over het hoofdpad, zonder effecten of nieuwe minigames. */
  private walk(player: number, amount: number): number[] {
    const p = this.state.players[player], path: number[] = [];
    for (let i = 0; i < Math.abs(amount); i++) {
      const tile = this.board.tiles[p.tile], to = (amount > 0 ? tile.next : tile.prev)[0];
      if (to === undefined) break;
      p.tile = to;
      path.push(to);
    }
    return path;
  }

  private endTurn(events: GameEvent[], order = [this.state.current]) {
    const s = this.state, winner = order.find((id) => s.players[id].tile === this.board.finish);
    if (winner !== undefined) {
      s.phase = 'over';
      s.winner = winner;
      events.push({ type: 'won', player: winner });
      return;
    }
    s.current = (s.current + 1) % s.players.length;
    if (s.current === 0) s.round++;
    s.phase = 'roll';
    events.push({ type: 'turn', player: s.current, round: s.round });
  }

  /** Effecten ketenen niet: het vakje waarop je belandt doet verder niets. Geeft true als er een effect was. */
  private applyEffect(events: GameEvent[]) {
    const { current } = this.state, { amount } = this.board.tiles[this.state.players[current].tile];
    if (!amount || !this.rules.tileEffects) return false;
    events.push({ type: 'effect', player: current, amount, path: this.walk(current, amount) });
    return true;
  }
}
