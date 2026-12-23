import { nextRandom } from '../core/rng';
import type { Board } from './board';
import { MINIGAMES, type MiniId } from './minigames/list';
import { TREASURE, WHEEL } from './wheel';

export interface PlayerState {
  id: number; tile: number; spins: number;
  /** Bezochte vakjes op volgorde, zodat achteruit altijd over de eigen route gaat. */
  trail: number[];
}
export interface MiniRound { game: MiniId; prize: keyof typeof TREASURE; players: number[]; seed: number }

/** Waar het spel op wacht. */
export type Phase =
  | 'spin' // aan het rad draaien
  | 'dice' // gooien: twee stenen vooruit of één achteruit
  | 'choose' // route kiezen
  | 'opponent' // tegenstander voor het duel kiezen
  | 'minigame' // uitslag van de minigame
  | 'treasure' // een van de drie schelpen openen
  | 'over';

export interface MatchState {
  players: PlayerState[];
  current: number;
  phase: Phase;
  /** Stappen die na een routekeuze nog gezet moeten worden. */
  remaining: number;
  /** Bij fase `dice`: achteruit met één steen of vooruit met twee. */
  dice: 'back' | 'double' | null;
  mini: MiniRound | null;
  lastGame: MiniId | null;
  round: number;
  winner: number | null;
  rng: number;
}

/** `player` is altijd wie aan de beurt is, ook bij de uitslag van een minigame. */
export type Command =
  | { type: 'spin'; player: number }
  | { type: 'roll'; player: number }
  | { type: 'choose'; player: number; to: number }
  | { type: 'challenge'; player: number; opponent: number }
  | { type: 'result'; player: number; ranking: number[] }
  | { type: 'open'; player: number; shell: number };

export type GameEvent =
  | { type: 'spun'; player: number; slot: number }
  | { type: 'rolled'; player: number; dice: number[]; back: boolean }
  | { type: 'step'; player: number; from: number; to: number; left: number }
  | { type: 'back'; player: number; amount: number; path: number[] }
  | { type: 'choice'; player: number; options: number[]; remaining: number }
  | { type: 'effect'; player: number; amount: number; path: number[] }
  | { type: 'minigame'; player: number; round: MiniRound }
  | { type: 'minigameWon'; player: number; ranking: number[]; prize: boolean }
  | { type: 'treasure'; player: number; shell: number; values: number[] }
  | { type: 'won'; player: number }
  | { type: 'turn'; player: number; round: number };

export interface Rules {
  dieSides: number;
  /** Stroming- en glibbervakjes op de zijroutes. */
  tileEffects: boolean;
}
export const DEFAULT_RULES: Rules = { dieSides: 6, tileEffects: true };

/**
 * Spelregels zonder beeld of geluid. Commando's gaan erin, events komen eruit; de presentatie speelt alleen events af.
 * Alles volgt uit de seed en de volgorde van de commando's. Online draait elk apparaat zijn eigen `Match` op dezelfde
 * reeks commando's en komt zo op precies dezelfde stand uit. Een geweigerd commando verandert niets.
 */
export class Match {
  readonly state: MatchState;

  constructor(readonly board: Board, playerCount: number, seed: number, readonly rules: Rules = DEFAULT_RULES) {
    this.state = {
      players: Array.from({ length: playerCount }, (_, id) => ({ id, tile: board.start, spins: 0, trail: [board.start] })),
      current: 0, phase: 'spin', remaining: 0, dice: null, mini: null, lastGame: null, round: 1, winner: null, rng: seed | 0,
    };
  }

  dispatch(cmd: Command): GameEvent[] {
    const s = this.state, p = s.players[s.current], events: GameEvent[] = [];
    if (cmd.player !== s.current) throw new Error(`Speler ${cmd.player} is niet aan de beurt`);
    const need = (phase: Phase, ok = true) => { if (s.phase !== phase || !ok) throw new Error(`'${cmd.type}' kan niet in fase '${s.phase}'`); };

    switch (cmd.type) {
      case 'spin': {
        need('spin');
        const slot = this.pick(WHEEL.length), hit = WHEEL[slot];
        p.spins++;
        events.push({ type: 'spun', player: p.id, slot });
        if (hit.kind === 'steps') { s.remaining = hit.steps; this.advance(events); }
        else if (hit.kind === 'back' || hit.kind === 'double') { s.phase = 'dice'; s.dice = hit.kind; }
        else if (hit.kind === 'duel' && s.players.length > 2) s.phase = 'opponent';
        else this.startMini(hit.kind, s.players.map((q) => q.id), events);
        break;
      }
      case 'roll': {
        need('dice');
        const back = s.dice === 'back', dice = Array.from({ length: back ? 1 : 2 }, () => 1 + this.pick(this.rules.dieSides)), sum = dice.reduce((a, b) => a + b);
        s.dice = null;
        events.push({ type: 'rolled', player: p.id, dice, back });
        if (back) { events.push({ type: 'back', player: p.id, amount: sum, path: this.retreat(p, sum) }); this.endTurn(events); }
        else { s.remaining = sum; this.advance(events); }
        break;
      }
      case 'choose':
        need('choose', this.board.tiles[p.tile].next.includes(cmd.to));
        this.step(cmd.to, events);
        this.advance(events);
        break;
      case 'challenge':
        need('opponent', Number.isInteger(cmd.opponent) && cmd.opponent !== p.id && !!s.players[cmd.opponent]);
        this.startMini('duel', [p.id, cmd.opponent], events);
        break;
      case 'result': {
        const seats = s.mini?.players ?? [];
        need('minigame', Array.isArray(cmd.ranking) && cmd.ranking.length === seats.length && seats.every((i) => cmd.ranking.includes(i)));
        const prize = cmd.ranking[0] === p.id;
        events.push({ type: 'minigameWon', player: p.id, ranking: [...cmd.ranking], prize });
        if (prize) s.phase = 'treasure'; else { s.mini = null; this.endTurn(events); }
        break;
      }
      case 'open': {
        need('treasure', cmd.shell === 0 || cmd.shell === 1 || cmd.shell === 2);
        const values: number[] = [...TREASURE[s.mini!.prize]];
        for (let i = values.length - 1; i > 0; i--) { const j = this.pick(i + 1); [values[i], values[j]] = [values[j], values[i]]; }
        s.mini = null; s.remaining = values[cmd.shell];
        events.push({ type: 'treasure', player: p.id, shell: cmd.shell, values });
        this.advance(events);
        break;
      }
      // Online kan een ander apparaat van alles sturen.
      default: throw new Error('Onbekend commando');
    }
    return events;
  }

  /** Eerlijk geheel getal in [0, n). */
  private pick(n: number) {
    const [rng, r] = nextRandom(this.state.rng);
    this.state.rng = rng;
    return Math.floor(r * n);
  }

  private startMini(prize: MiniRound['prize'], players: number[], events: GameEvent[]) {
    // Nooit twee keer hetzelfde spel achter elkaar.
    const s = this.state, games = MINIGAMES.map((g) => g.id).filter((id) => id !== s.lastGame), game = games[this.pick(games.length)];
    s.lastGame = game; s.phase = 'minigame';
    s.mini = { game, prize, players: [s.current, ...players.filter((i) => i !== s.current)], seed: this.pick(2 ** 31) };
    events.push({ type: 'minigame', player: s.current, round: s.mini });
  }

  private step(to: number, events: GameEvent[]) {
    const s = this.state, p = s.players[s.current];
    s.remaining--;
    events.push({ type: 'step', player: p.id, from: p.tile, to, left: s.remaining });
    p.tile = to; p.trail.push(to);
  }

  /** Terug over de eigen route; de start is het verste punt. */
  private retreat(p: PlayerState, amount: number): number[] {
    const path: number[] = [];
    for (let i = 0; i < amount && p.trail.length > 1; i++) { p.trail.pop(); path.push(p.tile = p.trail[p.trail.length - 1]); }
    return path;
  }

  private advance(events: GameEvent[]) {
    const s = this.state, p = s.players[s.current];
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
    this.applyEffect(p, events);
    if (p.tile === this.board.finish) {
      s.phase = 'over'; s.winner = p.id;
      events.push({ type: 'won', player: p.id });
    } else this.endTurn(events);
  }

  private endTurn(events: GameEvent[]) {
    const s = this.state;
    s.current = (s.current + 1) % s.players.length;
    if (s.current === 0) s.round++;
    s.phase = 'spin';
    events.push({ type: 'turn', player: s.current, round: s.round });
  }

  /** Effecten ketenen niet: het vakje waarop je belandt doet verder niets. */
  private applyEffect(p: PlayerState, events: GameEvent[]) {
    const { amount } = this.board.tiles[p.tile];
    if (!amount || !this.rules.tileEffects) return;
    let path: number[] = [];
    if (amount < 0) path = this.retreat(p, -amount);
    else for (let i = 0; i < amount && this.board.tiles[p.tile].next.length; i++) { p.tile = this.board.tiles[p.tile].next[0]; p.trail.push(p.tile); path.push(p.tile); }
    events.push({ type: 'effect', player: p.id, amount, path });
  }
}
