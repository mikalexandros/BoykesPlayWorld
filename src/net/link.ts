import type { Difficulty } from '../game/difficulty';
import { Match, type Command, type Rules } from '../game/match';
import { boardOf } from '../world/maps';

/** Een plek in de race. `local` = dit apparaat bestuurt hem met een mens. */
export interface Seat { character: string; name: string; human: boolean; local: boolean }
/** Spelregels die je voor een race aan- of uitzet. */
export interface RaceRules { /** Id van de kaart, zie `world/maps`. */ map: string; difficulty: Difficulty; tileEffects: boolean; minigames: boolean }
export interface RaceConfig extends RaceRules { seed: number; seats: Seat[] }
export const rulesOf = ({ difficulty, tileEffects, minigames }: RaceRules): Rules => ({ difficulty, tileEffects, minigames });

/** Stand van één plek in een minigame, of de einduitslag daarvan (`final`). */
export interface LiveMessage { key: string; player: number; data: number[]; final: boolean }

/** Bericht tijdens een grote minigame, tussen de host (`player` 0) en één gast. Alleen `src/minigames/net.ts` kent de inhoud. */
export interface SyncMessage { key: string; player: number; data: unknown }

/**
 * Verbinding tussen de spelregels en wie er speelt. De wedstrijd stuurt commando's met `send` en speelt alleen af wat
 * uit `next` komt; zo is de volgorde op elk apparaat gelijk. Op één apparaat gaat alles meteen door.
 */
export interface Link {
  readonly online: boolean;
  readonly config: RaceConfig;
  /** Beslist dit apparaat over deze speler? Eigen mensen, en op de host ook de bots. */
  owns(player: number): boolean;
  human(player: number): boolean;
  /** Dit apparaat bepaalt de uitslag van minigames. */
  readonly host: boolean;
  send(cmd: Command): void;
  next(): Promise<Command>;
  /** Er ligt al een volgend commando klaar: de host is verder dan dit apparaat. */
  readonly behind: boolean;
  /** Alleen online op de host: roept `act` aan als er heel lang geen commando komt. */
  whenIdle?(act: () => void): void;
  /**
   * Wie er een mens was toen het laatste commando uit `next` werd vastgelegd. Anders dan `human` is dit op elk apparaat
   * gelijk, ook als iemand wegvalt terwijl het ene apparaat al verder is met afspelen dan het andere.
   */
  readonly crowd: readonly boolean[];
  /** Dit apparaat is klaar om te beginnen. */
  ready(key: string): void;
  /** Klaar zodra elk apparaat `ready` is, of te lang op zich laat wachten. */
  opened(key: string): Promise<void>;
  live(msg: LiveMessage): void;
  onLive: (msg: LiveMessage) => void;
  /** Van een gast naar de host, of van de host naar alle gasten. Een `spare` bericht vervalt voor wie een volle lijn heeft: er komt zo een nieuwer. */
  sync(msg: SyncMessage, spare?: boolean): void;
  /** Wie hier pas later naar luistert, bijvoorbeeld omdat een game traag laadde, krijgt meteen het laatste bericht. */
  onSync: (msg: SyncMessage) => void;
  /** Iemand is weggevallen: een bot neemt de plek over. */
  onSeat: (player: number) => void;
  close(): void;
}

/** Startseinen: `opened` wacht op `open`, in welke volgorde ze ook komen. */
export class Gates {
  private all = new Map<string, { wait: Promise<void>; open: () => void }>();
  private gate(key: string) {
    let g = this.all.get(key);
    if (!g) { let open = () => {}; const wait = new Promise<void>((r) => { open = r; }); this.all.set(key, g = { wait, open }); }
    return g;
  }
  open(key: string) { this.gate(key).open(); }
  opened(key: string) { return this.gate(key).wait; }
}

/** Houdt een vastgestelde reeks bij, zoals de commando's, en geeft die een voor een af. */
export class Log<T = Command> {
  private queue: T[] = [];
  private wake: ((item: T) => void) | null = null;
  get size() { return this.queue.length; }
  push(item: T) { if (this.wake) { const w = this.wake; this.wake = null; w(item); } else this.queue.push(item); }
  next(): Promise<T> { return this.queue.length ? Promise.resolve(this.queue.shift()!) : new Promise((r) => { this.wake = r; }); }
}

/** Scheidsrechter: speelt de race zonder beeld mee en laat alleen geldige commando's door. */
export class Referee {
  private match: Match;
  constructor(config: RaceConfig) { this.match = new Match(boardOf(config.map), config.seats.length, config.seed, rulesOf(config)); }
  get over() { return this.match.state.phase === 'over'; }
  allows(cmd: Command) { try { this.match.dispatch(cmd); return true; } catch { return false; } }
}

/** Alles op één apparaat. */
export class LocalLink implements Link {
  readonly online = false; readonly host = true; readonly behind = false;
  onLive = () => {}; onSync = () => {}; onSeat = () => {};
  readonly crowd: boolean[];
  private log = new Log(); private gates = new Gates();
  constructor(readonly config: RaceConfig) { this.crowd = config.seats.map((s) => s.human); }
  owns() { return true; }
  human(player: number) { return this.config.seats[player].human; }
  send(cmd: Command) { this.log.push(cmd); }
  next() { return this.log.next(); }
  ready(key: string) { this.gates.open(key); }
  opened(key: string) { return this.gates.opened(key); }
  live() {} sync() {}
  close() {}
}
