import { makeRandom } from '../../core/rng';
import type { MiniId } from './list';

/** Moment waarop beeld en geluid reageren. `seat` = plek in de minigame, of -1 voor iedereen. */
export interface MiniCue {
  kind: 'jump' | 'clear' | 'out' | 'climb' | 'bonk' | 'top' | 'stop' | 'round' | 'turn' | 'catch' | 'gold' | 'hurt'
    | 'warn' | 'look' | 'away' | 'drop' | 'hit' | 'miss' | 'tok' | 'beat' | 'puff';
  seat: number;
  value: number;
}

/** Uitslag: de spelers van winnaar naar laatste, met bij elk de plaats. Wie even goed was, deelt een plaats. */
export interface Outcome { ranking: number[]; places: number[] }

/**
 * Regels van een minigame, zonder beeld. Plek 0 is altijd wie aan het rad draaide.
 * Elk apparaat rekent alles mee, maar beslist alleen over zijn eigen plekken (`owned`); van de andere plekken komt de
 * echte stand binnen via `restore`. Zo merkt niemand iets van vertraging op de lijn.
 */
export abstract class MiniGame {
  abstract readonly id: MiniId;
  /** Seconden sinds "Go!". */
  time = 0;
  readonly owned: boolean[];
  protected readonly random: () => number;
  private cues: MiniCue[] = [];

  constructor(readonly seats: number, seed: number) {
    this.random = makeRandom(seed);
    this.owned = Array.from({ length: seats }, () => true);
  }

  protected abstract step(dt: number): void;
  /** Knop ingedrukt. Geeft false als de knop nu niets doet. */
  abstract press(seat: number): boolean;
  abstract get done(): boolean;
  /** Hoger is beter. */
  abstract score(seat: number): number;
  /** Korte stand voor op het scherm. */
  abstract label(seat: number): string;
  /** Wil de bot op deze plek nu drukken? Aanroepen na elke `advance`. */
  abstract bot(seat: number, skill: number, random: () => number): boolean;
  abstract snapshot(seat: number): number[];
  /** Neemt een stand van een ander apparaat over. Onzin wordt genegeerd. */
  restore(seat: number, data: number[]) { if (data.length === this.snapshot(seat).length && data.every(Number.isFinite)) this.accept(seat, data); }
  protected abstract accept(seat: number, data: number[]): void;

  advance(dt: number) {
    for (let left = Math.min(dt, 0.5); left > 1e-6 && !this.done;) { const h = Math.min(left, 1 / 60); this.time += h; this.step(h); left -= h; }
  }

  /** Plekken van winnaar naar laatste. Bij gelijke stand staat wie aan het rad draaide voorop. */
  ranking(): number[] {
    return Array.from({ length: this.seats }, (_, i) => i).sort((a, b) => this.score(b) - this.score(a) || a - b);
  }
  /** De uitslag voor `players`, de spelers op deze plekken. Wie even goed was, deelt een plaats. */
  outcome(players: readonly number[]): Outcome {
    const order = this.ranking(), places: number[] = [];
    order.forEach((seat, i) => places.push(i && this.score(order[i - 1]) - this.score(seat) < 1e-3 ? places[i - 1] : i));
    return { ranking: order.map((seat) => players[seat]), places };
  }

  protected cue(kind: MiniCue['kind'], seat: number, value = 0) { this.cues.push({ kind, seat, value }); }
  /** Alles wat er sinds de vorige keer gebeurde. */
  drain(): MiniCue[] { const c = this.cues; this.cues = []; return c; }

  protected fill<T>(v: () => T): T[] { return Array.from({ length: this.seats }, v); }
}

/** Klopt de lijst met plaatsen? Oplopend vanaf 0, en alleen wie gelijk eindigt deelt een plaats. */
export const validPlaces = (places: unknown, n: number): places is number[] => Array.isArray(places) && places.length === n && places.every((p, i) => p === i || (i > 0 && p === places[i - 1]));

export const within = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Ongeveer normaal verdeeld rond 0 met spreiding 1. */
export const wobble = (r: () => number) => (r() + r() + r() + r() - 2) * Math.sqrt(3);
