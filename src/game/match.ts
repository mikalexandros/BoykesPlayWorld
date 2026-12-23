import { nextRandom } from '../core/rng';
import { distancesToFinish, type Board } from './board';
import { drawGame, drawMinigame, GAMES, isBig, placeMinigames, rankMinigame, validResult, type AnyGame, type GameId, type MiniResult, type MinigameSetup, type Outcome, type Prize } from './minigame-rules';
import { MINIGAMES } from './minigames/list';
import { TREASURE, WHEEL } from './wheel';

export interface PlayerState {
  id: number; tile: number; spins: number;
  /** Bezochte vakjes op volgorde, zodat achteruit altijd over de eigen route gaat. */
  trail: number[];
}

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
  /** Minigame die op een uitslag wacht, of waarvan de schatschelp nog dicht is. */
  mini: MinigameSetup | null;
  lastGame: AnyGame | null;
  /** Vakjes waarop een minigame begint; elke wedstrijd anders. */
  spots: number[];
  /** Games die nog niet aan de beurt zijn geweest: `bag` voor de vakjes, `wheelBag` voor het rad. */
  bag: GameId[]; wheelBag: AnyGame[];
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
  | { type: 'result'; player: number; result: MiniResult }
  | { type: 'open'; player: number; shell: number };

export type GameEvent =
  | { type: 'spun'; player: number; slot: number }
  | { type: 'rolled'; player: number; dice: number[]; back: boolean }
  | { type: 'step'; player: number; from: number; to: number; left: number }
  | { type: 'back'; player: number; amount: number; path: number[] }
  | { type: 'choice'; player: number; options: number[]; remaining: number }
  | { type: 'effect'; player: number; amount: number; path: number[] }
  | { type: 'minigame'; player: number; setup: MinigameSetup }
  /** Uitslag van een minigame. Ging het om stappen, dan volgt per speler een `bonus`. */
  | { type: 'placed'; player: number; setup: MinigameSetup; outcome: Outcome }
  | { type: 'bonus'; player: number; amount: number; path: number[] }
  | { type: 'treasure'; player: number; shell: number; values: number[] }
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
const ALL_GAMES: readonly AnyGame[] = [...GAMES, ...MINIGAMES.map((g) => g.id)];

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
      current: 0, phase: 'spin', remaining: 0, dice: null, mini: null, lastGame: null, spots: [], bag: [], wheelBag: [], round: 1, winner: null, rng: seed | 0,
    };
    if (rules.minigames && playerCount > 1) {
      // Eigen reeks, zodat het rad niet verandert door de vakjes.
      let own = (seed ^ 0x5bd1e995) | 0;
      this.state.spots = placeMinigames(board, distancesToFinish(board), () => { const [n, r] = nextRandom(own); own = n; return r; });
    }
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
        else this.startMini(hit.kind, events);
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
        this.startMini('duel', events, cmd.opponent);
        break;
      case 'result': {
        const setup = s.mini!;
        need('minigame', !!setup && validResult(setup, cmd.result));
        const outcome = rankMinigame(setup, cmd.result);
        events.push({ type: 'placed', player: p.id, setup, outcome });
        if (setup.prize !== 'steps' && outcome.hostWon) { s.phase = 'treasure'; break; }
        s.mini = null;
        // Halen meer spelers de finish, dan wint de hoogste plaats. Op een gedeelde plaats, zoals na samenwerken, is wie het dichtstbij was er het eerst.
        const moves = outcome.placings.map(({ player, place, steps }) => ({ player, place, steps, path: this.walk(s.players[player], steps) }))
          .sort((a, b) => a.place - b.place || a.path.length - b.path.length);
        for (const { player, steps, path } of moves) if (steps) events.push({ type: 'bonus', player, amount: steps, path });
        this.endTurn(events, moves.map((q) => q.player));
        break;
      }
      case 'open': {
        need('treasure', cmd.shell === 0 || cmd.shell === 1 || cmd.shell === 2);
        const values: number[] = [...TREASURE[s.mini!.prize as Exclude<Prize, 'steps'>]];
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
  private pick(n: number) { return Math.floor(this.random() * n); }
  private random = () => { const [rng, r] = nextRandom(this.state.rng); this.state.rng = rng; return r; };

  /** Begint een minigame; de beurt gaat pas door na het commando `result`. */
  private startMini(prize: Prize, events: GameEvent[], opponent?: number) {
    const s = this.state, wheel = prize !== 'steps', pick = (n: number) => this.pick(n);
    // Het rad kiest uit alle games en speelt om de schatschelp; een bordvakje loot uit de vijf grote, met elke speelvorm.
    const game = wheel ? drawGame(s.wheelBag, ALL_GAMES, pick, s.lastGame) : drawGame(s.bag, GAMES, pick, s.lastGame);
    // Wat het rad net koos hoeft een vakje niet ook nog te kiezen, en andersom.
    s.bag = s.bag.filter((g) => g !== game); s.wheelBag = s.wheelBag.filter((g) => g !== game);
    const setup = drawMinigame(this.random, s.players.length, s.current, { game, prize, mode: wheel ? (prize === 'duel' || s.players.length === 2 ? 'duel' : 'ffa') : undefined, opponent });
    // Bij de strandspellen is plek 0 altijd wie aan het rad draaide.
    if (!isBig(game)) setup.players = [s.current, ...setup.players.filter((i) => i !== s.current)];
    s.lastGame = game; s.phase = 'minigame'; s.mini = setup;
    events.push({ type: 'minigame', player: s.current, setup });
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

  /** Stappen buiten de eigen beurt om: over het hoofdpad en zonder effecten of nieuwe minigames. */
  private walk(p: PlayerState, amount: number): number[] {
    if (amount < 0) return this.retreat(p, -amount);
    const path: number[] = [];
    for (let i = 0; i < amount && this.board.tiles[p.tile].next.length; i++) { p.tile = this.board.tiles[p.tile].next[0]; p.trail.push(p.tile); path.push(p.tile); }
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
    if (!this.applyEffect(p, events) && s.spots.includes(p.tile)) this.startMini('steps', events);
    else this.endTurn(events);
  }

  /** De beurt gaat door, tenzij iemand uit `order` op de finish staat. */
  private endTurn(events: GameEvent[], order = [this.state.current]) {
    const s = this.state, winner = order.find((id) => s.players[id].tile === this.board.finish);
    if (winner !== undefined) {
      s.phase = 'over'; s.winner = winner;
      events.push({ type: 'won', player: winner });
      return;
    }
    s.current = (s.current + 1) % s.players.length;
    if (s.current === 0) s.round++;
    s.phase = 'spin';
    events.push({ type: 'turn', player: s.current, round: s.round });
  }

  /** Effecten ketenen niet: het vakje waarop je belandt doet verder niets. Geeft true als er een effect was. */
  private applyEffect(p: PlayerState, events: GameEvent[]) {
    const { amount } = this.board.tiles[p.tile];
    if (!amount || !this.rules.tileEffects) return false;
    events.push({ type: 'effect', player: p.id, amount, path: this.walk(p, amount) });
    return true;
  }
}
