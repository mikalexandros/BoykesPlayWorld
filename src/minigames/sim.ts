import { nextRandom } from '../core/rng';
import type { MiniResult, Mode } from '../game/minigame-rules';

/**
 * Basis van elke minigame-simulatie. Een simulatie kent geen 3D, DOM of klok: zij krijgt per vaste tijdstap de invoer van
 * alle spelers en rekent daarmee verder. Dezelfde seed en invoer geven altijd hetzelfde verloop, en `state` is gewone JSON.
 * Daardoor is alles te testen zonder beeld en later op een server of over een verbinding te draaien.
 */
export const STEP = 1 / 120;

export interface PlayerInput {
  /** -1..1: rechts is positief, `y` positief is van de camera af (omhoog op het scherm). */
  x: number; y: number;
  /** Actieknoppen, waar zolang ze ingedrukt zijn. */
  a: boolean; b: boolean;
}
export const NO_INPUT: PlayerInput = { x: 0, y: 0, a: false, b: false };

export interface SimConfig {
  seed: number;
  mode: Mode;
  /** Teamnummer per seat; zie MinigameSetup. */
  teams: number[];
  /** Per seat: null voor een mens, anders de vaardigheid van de bot (0 = onhandig, 1 = bijna perfect). */
  bots: (number | null)[];
}

/** Gebeurtenis voor beeld en geluid. `seat` ontbreekt als het om iedereen gaat. */
export interface SimEvent { type: string; seat?: number; [key: string]: unknown }

/** Wat de HUD per speler laat zien. */
export interface LiveSeat {
  /** Punten tot nu toe, 0..1000. */
  points: number;
  /** Speelt niet meer mee (gevallen, klaar). */
  out: boolean;
  /** Korte aanvulling onder de naam, bijvoorbeeld '7 hoog'. */
  note?: string;
}
/** Gezamenlijk doel bij samenwerken. */
export interface Goal { label: string; value: number; target: number }

export abstract class Sim<State extends object = object> {
  abstract readonly state: State;
  /** Verstreken speeltijd in seconden. */
  time = 0;
  done = false;
  events: SimEvent[] = [];
  readonly seats: number;
  protected inputs: PlayerInput[]; private before: PlayerInput[];
  private rng: number; private botRng: number;

  constructor(readonly config: SimConfig) {
    this.seats = config.teams.length;
    this.inputs = config.teams.map(() => NO_INPUT); this.before = this.inputs;
    this.rng = config.seed | 0; this.botRng = (config.seed ^ 0x2545f491) | 0;
  }

  /** Eén tijdstap. Voor bots wordt de invoer hier bepaald; wat er voor die seat binnenkomt telt niet. */
  step(inputs: readonly PlayerInput[]) {
    if (this.done) return;
    this.before = this.inputs;
    this.inputs = this.config.bots.map((skill, i) => (skill === null ? inputs[i] ?? NO_INPUT : this.bot(i, skill)));
    this.time += STEP;
    this.tick();
  }

  /** Spelregels voor één tijdstap van `STEP` seconden. Zet `done` zodra het klaar is. */
  protected abstract tick(): void;
  /** Wat een bot nu doet. Gebruik `botRandom`, zodat bots het spelverloop zelf niet verstoren. */
  protected abstract bot(seat: number, skill: number): PlayerInput;
  /** Einduitslag, punten van 0 tot 1000. */
  abstract results(): MiniResult;
  abstract live(): LiveSeat[];
  /** Resterende seconden voor de klok, of null als er geen klok is. */
  abstract clock(): number | null;
  /** Kopje boven in beeld, zoals 'Ronde 3 van 10'. */
  label(): string { return ''; }
  goal(): Goal | null { return null; }

  /** De knop is in deze tijdstap ingedrukt (en was dat hiervoor nog niet). */
  protected pressed(seat: number, key: 'a' | 'b') { return this.inputs[seat][key] && !this.before[seat]?.[key]; }
  protected emit(type: string, seat?: number, extra: Record<string, unknown> = {}) { this.events.push({ type, seat, ...extra }); }
  protected random = () => { const [s, v] = nextRandom(this.rng); this.rng = s; return v; };
  protected botRandom = () => { const [s, v] = nextRandom(this.botRng); this.botRng = s; return v; };
  protected range(lo: number, hi: number) { return lo + this.random() * (hi - lo); }
  /** Seats van een team. */
  members(team: number) { return this.config.teams.flatMap((t, i) => (t === team ? [i] : [])); }
}

/** Speelt een simulatie zonder beeld uit; voor tests en voor 'Overslaan' als alleen bots spelen. */
export function runToEnd(sim: Sim, inputs: (sim: Sim) => PlayerInput[] = () => [], limit = 240) {
  while (!sim.done && sim.time < limit) { sim.step(inputs(sim)); }
  if (!sim.done) throw new Error(`Minigame is na ${limit} seconden nog niet klaar`);
  return sim.results();
}
