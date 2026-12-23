import { nextRandom } from '../core/rng';
import { distancesToFinish, type Board } from './board';
import { BAG, GIFT, itemInfo, ITEMS, LOOT, PINCH, prizeGems, RARE, ROCKET, START_GEMS, STICKY, type ItemId } from './items';
import { validPlaces, type Outcome } from './minigames/base';
import { MINIGAMES, type MiniId } from './minigames/list';
import { TREASURE, WHEEL } from './wheel';

export interface PlayerState {
  id: number; tile: number; spins: number;
  /** Bezochte vakjes op volgorde, zodat achteruit altijd over de eigen route gaat. */
  trail: number[];
  gems: number;
  bag: ItemId[];
  /** Een zeepbel vangt de eerstvolgende streek op. */
  bubble: boolean;
  /** Er hangt een donderwolk boven: de volgende beurt gaat voorbij. */
  cloud: boolean;
  /** Sloeg net een beurt over: tot de eigen beurt kan er geen nieuwe donderwolk bij. */
  wet: boolean;
}
export interface MiniRound { game: MiniId; prize: keyof typeof TREASURE; players: number[]; seed: number }

/** Waar het spel op wacht. */
export type Phase =
  | 'spin' // aan het rad draaien, of eerst een voorwerp gebruiken
  | 'dice' // gooien: twee stenen vooruit of één achteruit
  | 'choose' // route kiezen
  | 'opponent' // tegenstander voor het duel kiezen
  | 'minigame' // uitslag van de minigame
  | 'treasure' // een van de drie schelpen openen
  | 'shop' // iets kopen of de winkel uit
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
  /** Eén voorwerp per beurt. */
  used: boolean;
  /** Bezig met een voorwerp waarna je nog gewoon mag draaien. De raket vliegt over alles heen. */
  extra: 'raket' | 'duel' | null;
  /** Wat er in de winkel op de toonbank ligt. */
  stock: ItemId[];
  /** Plakkaramel op het pad, hoogstens één per vakje. */
  traps: { tile: number; by: number }[];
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
  | { type: 'result'; player: number } & Outcome
  | { type: 'open'; player: number; shell: number }
  /** `target` is een speler, `steps` het getal voor de toverslinger. */
  | { type: 'use'; player: number; item: ItemId; target?: number; steps?: number }
  | { type: 'buy'; player: number; item: ItemId }
  | { type: 'leave'; player: number };

/**
 * `player` is wie het overkomt; bij een streek is dat dus het slachtoffer en is `by` de dader.
 * Een geblokkeerde streek kost de zeepbel en heeft verder geen gevolg.
 */
export type GameEvent =
  | { type: 'used'; player: number; item: ItemId; target: number | null; blocked: boolean }
  | { type: 'chased'; player: number; by: number; path: number[] }
  | { type: 'robbed'; player: number; by: number; item: ItemId | null; gems: number }
  | { type: 'swapped'; player: number; by: number }
  /** In de plakkaramel gelopen: `lost` stappen vervallen en `gems` gaan naar de legger, tenzij een zeepbel het opving. */
  | { type: 'stuck'; player: number; by: number; tile: number; lost: number; gems: number; blocked: boolean }
  | { type: 'skipped'; player: number }
  | { type: 'gems'; player: number; amount: number; why: 'spel' | 'winkel' }
  /** Voor de deur van een winkel. Dicht als er niets te kopen valt: te weinig gems of een volle tas. */
  | { type: 'shop'; player: number; shop: string; stock: ItemId[]; open: boolean }
  | { type: 'bought'; player: number; item: ItemId; price: number }
  | { type: 'left'; player: number }
  | { type: 'spun'; player: number; slot: number }
  | { type: 'rolled'; player: number; dice: number[]; back: boolean }
  /** `gems` is wat er onderweg wordt opgeraapt, ook bij `effect`: dan per vakje van `path`. */
  | { type: 'step'; player: number; from: number; to: number; left: number; gems: number }
  | { type: 'back'; player: number; amount: number; path: number[] }
  | { type: 'choice'; player: number; options: number[]; remaining: number }
  | { type: 'effect'; player: number; amount: number; path: number[]; gems: number[] }
  | { type: 'minigame'; player: number; round: MiniRound }
  | { type: 'minigameWon'; player: number; prize: boolean } & Outcome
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
  /** Kortste weg naar de finish, per vakje. */
  readonly dist: readonly number[];

  constructor(readonly board: Board, playerCount: number, seed: number, readonly rules: Rules = DEFAULT_RULES) {
    this.dist = distancesToFinish(board);
    this.state = {
      players: Array.from({ length: playerCount }, (_, id) => ({ id, tile: board.start, spins: 0, trail: [board.start], gems: START_GEMS, bag: [], bubble: false, cloud: false, wet: false })),
      current: 0, phase: 'spin', remaining: 0, dice: null, mini: null, lastGame: null, used: false, extra: null, stock: [], traps: [], round: 1, winner: null, rng: seed | 0,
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
        if (back) { events.push({ type: 'back', player: p.id, amount: sum, path: this.retreat(p, sum) }); this.arrive(p, events); }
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
        need('minigame', Array.isArray(cmd.ranking) && cmd.ranking.length === seats.length && seats.every((i) => cmd.ranking.includes(i)) && validPlaces(cmd.places, seats.length));
        const prize = cmd.ranking[0] === p.id;
        events.push({ type: 'minigameWon', player: p.id, ranking: [...cmd.ranking], places: [...cmd.places], prize });
        // Iedereen die meedeed krijgt gems, en wie even goed was evenveel; stappen zijn er alleen voor wie aan de beurt is.
        cmd.ranking.forEach((id, i) => this.reward(s.players[id], prizeGems(s.mini!.prize, cmd.places[i]), 'spel', events));
        if (prize) s.phase = 'treasure'; else { s.mini = null; this.finishMove(events); }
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
      case 'use':
        need('spin', this.usable(cmd.item) && this.fits(cmd));
        this.use(p, cmd, events);
        break;
      case 'buy': {
        need('shop', s.stock.includes(cmd.item) && p.gems >= itemInfo(cmd.item).price);
        const { price } = itemInfo(cmd.item);
        p.gems -= price; p.bag.push(cmd.item); s.stock = s.stock.filter((i) => i !== cmd.item);
        events.push({ type: 'bought', player: p.id, item: cmd.item, price });
        if (!this.canBuy(p)) this.leave(p, events);
        break;
      }
      case 'leave': need('shop'); this.leave(p, events); break;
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

  // ---------------------------------------------------------------- voorwerpen

  /** Tegen wie dit voorwerp nu zin heeft. */
  targets(item: ItemId): number[] {
    const s = this.state, me = s.players[s.current], left = (q: PlayerState) => this.dist[q.tile];
    // Ruilen kan alleen met wie er vlak voor je ligt, zodat niemand in één klap van achteraan naar voren schiet.
    const next = Math.max(...s.players.map(left).filter((d) => d < left(me)));
    const ok = (q: PlayerState) => {
      switch (item) {
        case 'duel': return true;
        case 'krab': return q.trail.length > 1;
        case 'wolk': return !q.cloud && !q.wet;
        case 'meeuw': return q.bag.length + q.gems > 0;
        case 'wissel': return left(q) === next;
        default: return false;
      }
    };
    return s.players.filter((q) => q !== me && ok(q)).map((q) => q.id);
  }

  /** Kan wie aan de beurt is dit voorwerp nu gebruiken? */
  usable(item: ItemId): boolean {
    const s = this.state, me = s.players[s.current];
    if (s.phase !== 'spin' || s.used || !me.bag.includes(item)) return false;
    switch (item) {
      case 'slinger': case 'raket': return true;
      case 'bel': return !me.bubble;
      case 'karamel': return me.tile !== this.board.start && !s.traps.some((t) => t.tile === me.tile);
      default: return this.targets(item).length > 0;
    }
  }

  /** Hoort er een getal of speler bij, dan moet die kloppen. */
  private fits({ item, target, steps }: Extract<Command, { type: 'use' }>) {
    const { ask } = itemInfo(item);
    return ask === 'speler' ? this.targets(item).includes(target!) : ask === 'getal' ? WHEEL.some((w) => w.kind === 'steps' && w.steps === steps) : true;
  }

  private use(p: PlayerState, { item, target, steps }: Extract<Command, { type: 'use' }>, events: GameEvent[]) {
    const s = this.state, other = itemInfo(item).ask === 'speler' ? s.players[target!] : null, blocked = !!other?.bubble && itemInfo(item).kind === 'streek';
    p.bag.splice(p.bag.indexOf(item), 1); s.used = true;
    events.push({ type: 'used', player: p.id, item, target: other?.id ?? null, blocked });
    if (blocked) { other!.bubble = false; return; }
    switch (item) {
      case 'slinger':
        p.spins++; s.remaining = steps!;
        events.push({ type: 'spun', player: p.id, slot: WHEEL.findIndex((w) => w.kind === 'steps' && w.steps === steps) });
        this.advance(events);
        break;
      case 'raket': s.extra = 'raket'; s.remaining = ROCKET; this.advance(events); break;
      case 'bel': p.bubble = true; break;
      case 'duel': s.extra = 'duel'; this.startMini('duel', [p.id, other!.id], events); break;
      case 'karamel': s.traps.push({ tile: p.tile, by: p.id }); break;
      case 'krab': events.push({ type: 'chased', player: other!.id, by: p.id, path: this.retreat(other!, PINCH) }); break;
      case 'wolk': other!.cloud = true; break;
      case 'meeuw': {
        const loot = other!.bag.length ? other!.bag.splice(this.pick(other!.bag.length), 1)[0] : null, gems = loot ? 0 : Math.min(LOOT, other!.gems);
        if (loot) p.bag.push(loot);
        other!.gems -= gems; p.gems += gems;
        events.push({ type: 'robbed', player: other!.id, by: p.id, item: loot, gems });
        break;
      }
      case 'wissel':
        [p.tile, other!.tile] = [other!.tile, p.tile]; [p.trail, other!.trail] = [other!.trail, p.trail];
        events.push({ type: 'swapped', player: other!.id, by: p.id });
        break;
    }
  }

  private reward(p: PlayerState, amount: number, why: Extract<GameEvent, { type: 'gems' }>['why'], events: GameEvent[]) {
    p.gems += amount;
    events.push({ type: 'gems', player: p.id, amount, why });
  }

  /** Is er op de toonbank nog iets dat deze speler kan betalen en dragen? */
  private canBuy(p: PlayerState) { return p.bag.length < BAG && this.state.stock.some((i) => p.gems >= itemInfo(i).price); }

  /** Op de toonbank liggen de specialiteit van de winkel en drie andere dingen: twee krachten en twee streken. */
  private enter(p: PlayerState, id: string, events: GameEvent[]) {
    const s = this.state, { special } = this.board.shops.find((w) => w.id === id)!;
    s.stock = [special];
    for (const kind of ['kracht', 'streek'] as const) {
      const rest = ITEMS.filter((i) => i.kind === kind && i.id !== special && !RARE.includes(i.id)).map((i) => i.id);
      for (let n = itemInfo(special).kind === kind ? 1 : 2; n > 0; n--) s.stock.push(rest.splice(this.pick(rest.length), 1)[0]);
    }
    const open = this.canBuy(p);
    events.push({ type: 'shop', player: p.id, shop: id, stock: [...s.stock], open });
    if (open) { s.phase = 'shop'; return; }
    s.stock = [];
    if (p.bag.length < BAG) this.reward(p, GIFT, 'winkel', events);
    this.finishMove(events);
  }
  private leave(p: PlayerState, events: GameEvent[]) {
    this.state.stock = [];
    events.push({ type: 'left', player: p.id });
    this.finishMove(events);
  }

  // ---------------------------------------------------------------- beurten en stappen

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
    events.push({ type: 'step', player: p.id, from: p.tile, to, left: s.remaining, gems: this.forward(p, to) });
    const trap = s.extra === 'raket' ? -1 : s.traps.findIndex((t) => t.tile === to);
    if (trap < 0) return;
    const [{ by }] = s.traps.splice(trap, 1), blocked = p.bubble, gems = blocked || by === p.id ? 0 : Math.min(STICKY, p.gems);
    events.push({ type: 'stuck', player: p.id, by, tile: to, lost: blocked ? 0 : s.remaining, gems, blocked });
    if (blocked) { p.bubble = false; return; }
    p.gems -= gems; s.players[by].gems += gems; s.remaining = 0;
  }

  /** Eén vakje vooruit; geeft de gems die daar groeien. */
  private forward(p: PlayerState, to: number) {
    const { gems } = this.board.tiles[to];
    p.tile = to; p.trail.push(to); p.gems += gems;
    return gems;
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
    if (!s.extra) this.applyEffect(p, events);
    this.arrive(p, events);
  }

  /** De zet is klaar. Sta je voor een winkel, dan loop je naar binnen. */
  private arrive(p: PlayerState, events: GameEvent[]) {
    const s = this.state, { shop } = this.board.tiles[p.tile];
    if (p.tile === this.board.finish) {
      s.phase = 'over'; s.winner = p.id;
      events.push({ type: 'won', player: p.id });
    } else if (shop) this.enter(p, shop, events);
    else this.finishMove(events);
  }

  /** Na een raket of duelhandschoen mag dezelfde speler nog draaien. */
  private finishMove(events: GameEvent[]) {
    const s = this.state;
    if (!s.extra) return this.endTurn(events);
    s.extra = null; s.phase = 'spin';
  }

  private endTurn(events: GameEvent[]) {
    const s = this.state;
    for (;;) {
      s.current = (s.current + 1) % s.players.length;
      if (s.current === 0) s.round++;
      const p = s.players[s.current];
      if (!p.cloud) { p.wet = false; break; }
      p.cloud = false; p.wet = true; events.push({ type: 'skipped', player: p.id });
    }
    s.phase = 'spin'; s.used = false;
    events.push({ type: 'turn', player: s.current, round: s.round });
  }

  /** Effecten ketenen niet: het vakje waarop je belandt doet verder niets. */
  private applyEffect(p: PlayerState, events: GameEvent[]) {
    const { amount } = this.board.tiles[p.tile];
    if (!amount || !this.rules.tileEffects) return;
    let path: number[] = [];
    const gems: number[] = [];
    if (amount < 0) path = this.retreat(p, -amount);
    else for (let i = 0; i < amount && this.board.tiles[p.tile].next.length; i++) { const [to] = this.board.tiles[p.tile].next; gems.push(this.forward(p, to)); path.push(to); }
    events.push({ type: 'effect', player: p.id, amount, path, gems });
  }
}
