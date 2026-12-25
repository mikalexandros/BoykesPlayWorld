import { nextRandom } from '../core/rng';
import type { Difficulty } from '../game/difficulty';
import type { MiniResult, Mode } from '../game/minigame-rules';
import { pack, patch } from './state';

/**
 * Basis van elke minigame-simulatie. Een simulatie kent geen 3D, DOM of klok: zij krijgt per vaste tijdstap de invoer van
 * alle spelers en rekent daarmee verder. Dezelfde seed en invoer geven altijd hetzelfde verloop, en `state` is gewone JSON.
 * Daardoor is alles te testen zonder beeld, en online kan de host de stand rondsturen (zie `net.ts`).
 */
export const STEP = 1 / 120;

export interface PlayerInput {
  /** -1..1: rechts is positief, `y` positief is van de camera af (omhoog op het scherm). */
  x: number; y: number;
  /** Actieknoppen, waar zolang ze ingedrukt zijn. */
  a: boolean; b: boolean;
  /**
   * Alleen in games waarin je rondkijkt (`controls.look`): waar deze speler heen kijkt, in radialen. `yaw` 0 is van de camera af (+y),
   * en rechtsom is positief; `pitch` omhoog is positief. `x` en `y` zijn daar gezien vanuit de speler: opzij en vooruit (zie `heading`).
   * Ontbreekt het, dan blijft de speler kijken zoals hij keek.
   */
  yaw?: number; pitch?: number;
}
export const NO_INPUT: PlayerInput = { x: 0, y: 0, a: false, b: false };

/** Loopt een speler die naar `yaw` kijkt met deze invoer, dan gaat hij in de wereld deze kant op. */
export const heading = ({ x, y }: PlayerInput, yaw: number) => ({ x: x * Math.cos(yaw) + y * Math.sin(yaw), y: y * Math.cos(yaw) - x * Math.sin(yaw) });
/** Kortste draai van `from` naar `to`, tussen -pi en pi. */
export const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export interface SimConfig {
  seed: number;
  mode: Mode;
  /** Teamnummer per seat; zie MinigameSetup. */
  teams: number[];
  difficulty: Difficulty;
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

/** Iets wat beweegt en online een beetje kan verspringen als de stand van de host binnenkomt. Het beeld schuift er dan zacht naartoe. */
export interface Mover { id: string; at: object; keys: string[]; /** Grotere sprongen horen bij het spel en gaan meteen. */ leap: number }

/** Velden die elk apparaat al heeft of niet nodig heeft. In `minds` bewaren bots hun plannen; die maakt alleen de host. */
const OWN = new Set(['config', 'seats', 'events', 'minds', 'follow']);

export abstract class Sim<State extends object = object> {
  abstract readonly state: State;
  /** Verstreken speeltijd in seconden, en het aantal tijdstappen. */
  time = 0; ticks = 0;
  done = false;
  events: SimEvent[] = [];
  readonly seats: number;
  /** Alleen bij een gast online: ook de invoer van bots komt van buiten. */
  follow = false;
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
    this.inputs = this.config.bots.map((skill, i) => (skill === null || this.follow ? inputs[i] ?? NO_INPUT : this.bot(i, skill)));
    this.time += STEP; this.ticks++;
    this.tick();
  }
  /** Laatste invoer van een seat. */
  input(seat: number) { return this.inputs[seat]; }

  /** Een bot neemt deze seat over, omdat een speler online wegviel. */
  adopt(seat: number, skill: number) { this.config.bots[seat] = skill; }
  /** Alles wat zichtbaar beweegt; zie `Mover`. */
  movers(): Mover[] { return []; }
  /** Moet een gast dit zo snel mogelijk weten? Bijvoorbeeld een stoot die nog moet landen: dan rekent hij de klap zelf op tijd mee. De host stuurt dan meteen de stand. */
  urgent(_e: SimEvent): boolean { return false; }

  private initial: Record<string, string> | null = null; private altered = new Set<string>();
  private *fields() { for (const [k, v] of Object.entries(this)) if (!OWN.has(k) && k !== 'initial' && k !== 'altered' && typeof v !== 'function') yield [k, v] as const; }
  /** Onthoudt de beginstand. Die is op elk apparaat gelijk, dus `snapshot` stuurt alleen wat er sindsdien veranderd is. */
  baseline() { this.initial = Object.fromEntries([...this.fields()].map(([k, v]) => [k, JSON.stringify(pack(v, this))])); }
  snapshot(): Record<string, unknown> {
    const out: Record<string, unknown> = { bots: this.config.bots };
    for (const [k, v] of this.fields()) { const p = pack(v, this); if (this.altered.has(k) || JSON.stringify(p) !== this.initial?.[k]) { this.altered.add(k); out[k] = p; } }
    return out;
  }
  /** Zet de stand van de host terug. Wat hij niet noemt is daar nog zoals aan het begin, ook als de voorspelling hier al verder was. */
  restore({ bots, ...saved }: Record<string, unknown>) {
    patch(this.config.bots, bots);
    const own = this as unknown as Record<string, unknown>;
    for (const [k, v] of [...this.fields()]) {
      if (k in saved) own[k] = patch(k === 'inputs' || k === 'before' ? null : v, saved[k]);
      else if (this.initial && JSON.stringify(pack(v, this)) !== this.initial[k]) own[k] = patch(k === 'inputs' || k === 'before' ? null : v, JSON.parse(this.initial[k]));
    }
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
  /** Waar een speler bij de start heen kijkt; zie `PlayerInput.yaw`. Zet het spel iemand later ergens anders neer, stuur dan `emit('face', seat, { yaw })`. */
  facing(_seat: number): number { return 0; }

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
