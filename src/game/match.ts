import { nextRandom } from '../core/rng';
import { distancesToFinish, type Board } from './board';
import { BAG, GIFT, itemInfo, ITEMS, LOOT, PINCH, RARE, START_GEMS, STICKY, type ItemId } from './items';
import { LEVELS, type Difficulty } from './difficulty';
import { drawGame, drawMinigame, GAMES, placeMinigames, placeWheels, rankMinigame, validResult, type GameId, type MiniResult, type MinigameSetup, type Outcome, type Prize } from './minigame-rules';
import { TILE_WHEELS, TREASURE, WHEELS, type TileWheel, type WheelKind } from './wheel';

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

/** Waar het spel op wacht. */
export type Phase =
  | 'spin' // aan het rad draaien, of eerst een voorwerp gebruiken
  | 'choose' // route kiezen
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
  /** Minigame die op een uitslag wacht, of waarvan de schatschelp nog dicht is. */
  mini: MinigameSetup | null;
  lastGame: GameId | null;
  /** Vakjes waarop een minigame begint; elke wedstrijd anders. */
  spots: number[];
  /** Vakjes met een gouden of een rood rad; ook elke wedstrijd anders. */
  wheels: Record<TileWheel, number[]>;
  /** Het rad waar nu aan gedraaid wordt. Goud en rood draai je meteen na je zet, zonder iets uit je tas. */
  wheel: WheelKind;
  /** Games die nog niet aan de beurt zijn geweest. */
  bag: GameId[];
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
  | { type: 'choose'; player: number; to: number }
  | { type: 'result'; player: number; result: MiniResult }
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
  /** Geland op een vakje met een gouden of rood rad: dezelfde speler draait nog een keer. */
  | { type: 'wheel'; player: number; wheel: TileWheel }
  /** `slot` is de plek op het rad, `steps` het getal dat daar staat. Bij het rode rad zijn dat stappen terug. */
  | { type: 'spun'; player: number; slot: number; steps: number; wheel: WheelKind }
  /** Teruggelopen na het rode rad. `path` kan korter zijn dan `steps`, want voor de start houdt het op. */
  | { type: 'back'; player: number; steps: number; path: number[] }
  /** `gems` is wat er onderweg wordt opgeraapt, ook bij `effect`: dan per vakje van `path`. */
  | { type: 'step'; player: number; from: number; to: number; left: number; gems: number }
  | { type: 'choice'; player: number; options: number[]; remaining: number }
  | { type: 'effect'; player: number; amount: number; path: number[]; gems: number[] }
  | { type: 'minigame'; player: number; setup: MinigameSetup }
  /** Uitslag van een minigame. Eerst volgen de gems van wie meedeed; ging het om stappen, dan daarna per speler een `bonus`. */
  | { type: 'placed'; player: number; setup: MinigameSetup; outcome: Outcome }
  | { type: 'bonus'; player: number; amount: number; path: number[]; gems: number[] }
  | { type: 'treasure'; player: number; shell: number; values: number[] }
  | { type: 'won'; player: number }
  | { type: 'turn'; player: number; round: number };

export interface Rules {
  /** Bepaalt de getallen op het rad en hoe goed de bots zijn. */
  difficulty: Difficulty;
  /** Stroming- en glibbervakjes op de zijroutes, en overal de vakjes met een gouden of rood rad. */
  tileEffects: boolean;
  /** Willekeurige vakjes die een minigame starten. */
  minigames: boolean;
  /** Wie er begint; anders speler 0. Vooraan beginnen scheelt veel, dus `net/link` loot dat onder de mensen. */
  first?: number;
}
export const DEFAULT_RULES: Rules = { difficulty: 'normal', tileEffects: true, minigames: true };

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
      current: rules.first ?? 0, phase: 'spin', remaining: 0, mini: null, lastGame: null, spots: [], wheels: { goud: [], rood: [] }, wheel: 'blauw', bag: [], used: false, extra: null, stock: [], traps: [], round: 1, winner: null, rng: seed | 0,
    };
    // Eigen reeks, zodat het rad niet verandert door de vakjes.
    let own = (seed ^ 0x5bd1e995) | 0;
    const random = () => { const [n, r] = nextRandom(own); own = n; return r; }, level = LEVELS[rules.difficulty];
    if (rules.minigames && playerCount > 1) this.state.spots = placeMinigames(board, this.dist, random, level.spots);
    if (rules.tileEffects) this.state.wheels = placeWheels(board, this.dist, random, level, this.state.spots);
  }

  /** De getallen op het gewone rad en het hoogste daarvan, en de getallen op het rad dat nu aan de beurt is. */
  get wheel() { return WHEELS[this.rules.difficulty].blauw; }
  get numbers() { return WHEELS[this.rules.difficulty][this.state.wheel]; }
  get reach() { return LEVELS[this.rules.difficulty].max; }

  dispatch(cmd: Command): GameEvent[] {
    const s = this.state, p = s.players[s.current], events: GameEvent[] = [];
    if (cmd.player !== s.current) throw new Error(`Speler ${cmd.player} is niet aan de beurt`);
    const need = (phase: Phase, ok = true) => { if (s.phase !== phase || !ok) throw new Error(`'${cmd.type}' kan niet in fase '${s.phase}'`); };

    switch (cmd.type) {
      case 'spin': {
        need('spin');
        const { numbers } = this, { wheel } = s, slot = this.pick(numbers.length), steps = numbers[slot];
        events.push({ type: 'spun', player: p.id, slot, steps, wheel });
        if (wheel === 'rood') {
          // Terug telt niet als een eigen zet: hoogstens gaat er nog een winkel open.
          s.wheel = 'blauw';
          events.push({ type: 'back', player: p.id, steps, path: this.retreat(p, steps) });
          this.arrive(p, events, false);
          break;
        }
        // Een extra draai telt niet als beurt.
        if (wheel === 'blauw') p.spins++;
        s.remaining = steps;
        this.advance(events);
        break;
      }
      case 'choose':
        need('choose', this.board.tiles[p.tile].next.includes(cmd.to));
        this.step(cmd.to, events);
        this.advance(events);
        break;
      case 'result': {
        const setup = s.mini!;
        need('minigame', !!setup && validResult(setup, cmd.result));
        const outcome = rankMinigame(setup, cmd.result);
        events.push({ type: 'placed', player: p.id, setup, outcome });
        // Iedereen die meedeed verdient gems; de schatschelp is er alleen voor wie de uitdaging deed.
        for (const { player, gems } of outcome.placings) this.reward(s.players[player], gems, 'spel', events);
        if (setup.prize !== 'steps' && outcome.hostWon) { s.phase = 'treasure'; break; }
        s.mini = null;
        // Halen meer spelers de finish, dan wint de hoogste plaats. Op een gedeelde plaats is wie het dichtstbij was er het eerst.
        const moves = outcome.placings.map(({ player, place, steps }) => ({ player, place, steps, ...this.walk(s.players[player], steps) }))
          .sort((a, b) => a.place - b.place || a.path.length - b.path.length);
        for (const { player, steps, path, gems } of moves) if (steps) events.push({ type: 'bonus', player, amount: steps, path, gems });
        this.finishMove(events, moves.map((q) => q.player));
        break;
      }
      case 'open': {
        need('treasure', cmd.shell === 0 || cmd.shell === 1 || cmd.shell === 2);
        const values: number[] = [...TREASURE];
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
  private pick(n: number) { return Math.floor(this.random() * n); }
  private random = () => { const [rng, r] = nextRandom(this.state.rng); this.state.rng = rng; return r; };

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
    if (s.phase !== 'spin' || s.wheel !== 'blauw' || s.used || !me.bag.includes(item)) return false;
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
    return ask === 'speler' ? this.targets(item).includes(target!) : ask === 'getal' ? this.wheel.includes(steps!) : true;
  }

  private use(p: PlayerState, { item, target, steps }: Extract<Command, { type: 'use' }>, events: GameEvent[]) {
    const s = this.state, other = itemInfo(item).ask === 'speler' ? s.players[target!] : null, blocked = !!other?.bubble && itemInfo(item).kind === 'streek';
    p.bag.splice(p.bag.indexOf(item), 1); s.used = true;
    events.push({ type: 'used', player: p.id, item, target: other?.id ?? null, blocked });
    if (blocked) { other!.bubble = false; return; }
    switch (item) {
      case 'slinger':
        p.spins++; s.remaining = steps!;
        events.push({ type: 'spun', player: p.id, slot: this.wheel.indexOf(steps!), steps: steps!, wheel: 'blauw' });
        this.advance(events);
        break;
      case 'raket': s.extra = 'raket'; s.remaining = this.reach; this.advance(events); break;
      case 'bel': p.bubble = true; break;
      case 'duel': s.extra = 'duel'; this.startMini('duel', events, other!.id); break;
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
    const s = this.state, { minigames } = this.rules, own = this.board.shops.find((w) => w.id === id)!.special;
    // Zonder minigames ligt de Duelhandschoen nergens in de winkel
    const special = own === 'duel' && !minigames ? 'slinger' : own;
    s.stock = [special];
    for (const kind of ['kracht', 'streek'] as const) {
      const rest = ITEMS.filter((i) => i.kind === kind && i.id !== special && (minigames || i.id !== 'duel') && !RARE.includes(i.id)).map((i) => i.id);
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

  /** Begint een minigame; de beurt gaat pas door na het commando `result`. */
  private startMini(prize: Prize, events: GameEvent[], opponent?: number) {
    const s = this.state, game = drawGame(s.bag, GAMES, (n) => this.pick(n), s.lastGame);
    s.bag = s.bag.filter((g) => g !== game);
    const setup = drawMinigame(this.random, s.players.length, s.current, { game, prize, mode: prize === 'duel' ? 'duel' : undefined, opponent });
    s.lastGame = game; s.phase = 'minigame'; s.mini = setup;
    events.push({ type: 'minigame', player: s.current, setup });
  }

  private step(to: number, events: GameEvent[]) {
    const s = this.state, p = s.players[s.current];
    s.remaining--;
    events.push({ type: 'step', player: p.id, from: p.tile, to, left: s.remaining, gems: this.forward(p, to) });
    const trap = this.flying ? -1 : s.traps.findIndex((t) => t.tile === to);
    if (trap < 0) return;
    const [{ by }] = s.traps.splice(trap, 1), blocked = p.bubble, gems = blocked || by === p.id ? 0 : Math.min(STICKY, p.gems);
    events.push({ type: 'stuck', player: p.id, by, tile: to, lost: blocked ? 0 : s.remaining, gems, blocked });
    if (blocked) { p.bubble = false; return; }
    p.gems -= gems; s.players[by].gems += gems; s.remaining = 0;
  }

  /** Na het gouden rad loop je weer gewoon, ook als een raket je daar bracht. */
  private get flying() { const { extra, wheel } = this.state; return extra === 'raket' && wheel === 'blauw'; }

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

  /** Stappen buiten de worp om: over het hoofdpad, langs winkels, karamel en minigames zonder te stoppen. `gems` is wat er per vakje vooruit groeit. */
  private walk(p: PlayerState, amount: number): { path: number[]; gems: number[] } {
    if (amount < 0) return { path: this.retreat(p, -amount), gems: [] };
    const path: number[] = [], gems: number[] = [];
    for (let i = 0; i < amount && this.board.tiles[p.tile].next.length; i++) { const [to] = this.board.tiles[p.tile].next; gems.push(this.forward(p, to)); path.push(to); }
    return { path, gems };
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
    const moved = (!s.extra || s.wheel === 'goud') && this.applyEffect(p, events);
    s.wheel = 'blauw';
    this.arrive(p, events, !moved);
  }

  /** De zet is klaar. Sta je voor een winkel, dan loop je naar binnen; wie op eigen kracht op een vakje met een minigame of een rad komt (`fresh`), is daar meteen aan de slag. */
  private arrive(p: PlayerState, events: GameEvent[], fresh: boolean) {
    const { shop } = this.board.tiles[p.tile], { wheels } = this.state, wheel = fresh && TILE_WHEELS.find((w) => wheels[w].includes(p.tile));
    if (shop) this.enter(p, shop, events);
    else if (fresh && this.state.spots.includes(p.tile)) this.startMini('steps', events);
    else if (wheel) { this.state.wheel = wheel; this.state.phase = 'spin'; events.push({ type: 'wheel', player: p.id, wheel }); }
    else this.finishMove(events);
  }

  /** Staat iemand uit `order` op de finish, dan is de race voorbij. Na een raket of duelhandschoen mag dezelfde speler nog draaien, anders gaat de beurt door. */
  private finishMove(events: GameEvent[], order = [this.state.current]) {
    const s = this.state, winner = order.find((id) => s.players[id].tile === this.board.finish);
    if (winner !== undefined) {
      s.phase = 'over'; s.winner = winner;
      events.push({ type: 'won', player: winner });
    } else if (s.extra) { s.extra = null; s.phase = 'spin'; }
    else this.endTurn(events);
  }

  private endTurn(events: GameEvent[]) {
    const s = this.state;
    for (;;) {
      s.current = (s.current + 1) % s.players.length;
      if (s.current === (this.rules.first ?? 0)) s.round++;
      const p = s.players[s.current];
      if (!p.cloud) { p.wet = false; break; }
      p.cloud = false; p.wet = true; events.push({ type: 'skipped', player: p.id });
    }
    s.phase = 'spin'; s.used = false;
    events.push({ type: 'turn', player: s.current, round: s.round });
  }

  /** Effecten ketenen niet: op het vakje waarop je belandt gaat hoogstens nog een winkel open. Geeft true als er een effect was. */
  private applyEffect(p: PlayerState, events: GameEvent[]) {
    const { amount } = this.board.tiles[p.tile];
    if (!amount || !this.rules.tileEffects) return false;
    events.push({ type: 'effect', player: p.id, amount, ...this.walk(p, amount) });
    return true;
  }
}
