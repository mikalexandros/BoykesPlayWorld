import type { Board } from '../game/board';
import { DEFAULT_RULES, Match, type Command } from '../game/match';

/** Een plek in de race. `local` = dit apparaat bestuurt hem met een mens. */
export interface Seat { character: string; name: string; human: boolean; local: boolean }
export interface RaceConfig { seed: number; tileEffects: boolean; seats: Seat[] }

/** Stand van één plek in een minigame, of de einduitslag daarvan (`final`). */
export interface LiveMessage { key: string; player: number; data: number[]; final: boolean }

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
  /** Alleen online op de host: roept `act` aan als er heel lang geen commando komt. */
  whenIdle?(act: () => void): void;
  /** Wacht tot elk apparaat hier is (of te lang op zich laat wachten). */
  ready(key: string): Promise<void>;
  live(msg: LiveMessage): void;
  onLive: (msg: LiveMessage) => void;
  /** Iemand is weggevallen: een bot neemt de plek over. */
  onSeat: (player: number) => void;
  /** De host is weg; de race stopt. */
  onEnd: (reason: string) => void;
  close(): void;
}

/** Houdt de vastgestelde reeks commando's bij en geeft ze een voor een af. */
export class Log {
  private queue: Command[] = [];
  private wake: ((c: Command) => void) | null = null;
  push(cmd: Command) { if (this.wake) { const w = this.wake; this.wake = null; w(cmd); } else this.queue.push(cmd); }
  next(): Promise<Command> { const c = this.queue.shift(); return c ? Promise.resolve(c) : new Promise((r) => { this.wake = r; }); }
}

/** Scheidsrechter: speelt de race zonder beeld mee en laat alleen geldige commando's door. */
export class Referee {
  private match: Match;
  constructor(board: Board, config: RaceConfig) { this.match = new Match(board, config.seats.length, config.seed, { ...DEFAULT_RULES, tileEffects: config.tileEffects }); }
  allows(cmd: Command) { try { this.match.dispatch(cmd); return true; } catch { return false; } }
}

/** Alles op één apparaat. */
export class LocalLink implements Link {
  readonly online = false; readonly host = true;
  onLive = () => {}; onSeat = () => {}; onEnd = () => {};
  private log = new Log();
  constructor(readonly config: RaceConfig) {}
  owns() { return true; }
  human(player: number) { return this.config.seats[player].human; }
  send(cmd: Command) { this.log.push(cmd); }
  next() { return this.log.next(); }
  ready() { return Promise.resolve(); }
  live() {}
  close() {}
}
