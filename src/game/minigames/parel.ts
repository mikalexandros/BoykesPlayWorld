import { MiniGame, within, wobble } from './base';

export const ROUNDS = 5, ROUND = 3.4, PAUSE = 1.1;
export interface Shot {
  /** Midden en halve breedte van het gouden vak, op een baan van 0 tot 1. */
  target: number; width: number;
  /** Heen-en-weergangen per seconde. */
  speed: number;
}

/** Parelmikken: de parel glijdt heen en weer, stop hem in het gouden vak. */
export class Parel extends MiniGame {
  readonly id = 'parel';
  readonly shots: Shot[] = Array.from({ length: ROUNDS }, (_, i) => ({ target: 0.2 + this.random() * 0.6, width: 0.15 - i * 0.017, speed: 0.36 + i * 0.085 }));
  /** Waar de parel deze ronde stilstaat, of null als hij nog glijdt. */
  readonly stopped: (number | null)[] = this.fill(() => null);
  readonly points: number[] = this.fill(() => 0);
  /** Punten van de laatste stop (0-3). */
  readonly last: number[] = this.fill(() => 0);
  private exact = this.fill(() => 0);
  private aim: ({ round: number; at: number; from: number } | null)[] = this.fill(() => null);
  private seen = 0;

  get round() { return Math.min(ROUNDS - 1, Math.floor(this.time / (ROUND + PAUSE))); }
  /** Seconden binnen de ronde. */
  get local() { return this.time - this.round * (ROUND + PAUSE); }
  /** Tussen twee rondes staat alles stil om de punten te tonen. */
  get resting() { return this.local >= ROUND; }
  get done() { return this.time >= ROUNDS * (ROUND + PAUSE) - PAUSE * 0.3; }
  /** Plek van een glijdende parel. */
  marker(at = this.local) { return 0.5 - 0.5 * Math.cos(Math.min(at, ROUND) * this.shots[this.round].speed * Math.PI * 2); }
  position(seat: number) { return this.stopped[seat] ?? this.marker(); }

  press(seat: number) {
    if (this.stopped[seat] !== null || this.resting || this.done || this.local < 0.15) return false;
    const m = this.stopped[seat] = this.marker();
    if (this.owned[seat]) {
      const { target, width } = this.shots[this.round], d = Math.abs(m - target);
      this.last[seat] = d < width * 0.36 ? 3 : d < width ? 2 : d < width * 2 ? 1 : 0;
      this.points[seat] += this.last[seat]; this.exact[seat] += (1 - d) / (ROUNDS + 1);
      this.cue('stop', seat, this.last[seat]);
    }
    return true;
  }

  protected step() {
    if (this.round === this.seen) return;
    this.seen = this.round; this.stopped.fill(null); this.last.fill(0); this.cue('round', -1, this.round);
  }

  score(seat: number) { return this.points[seat] + this.exact[seat]; }
  label(seat: number) { return `${this.points[seat]} ${this.points[seat] === 1 ? 'punt' : 'punten'}`; }

  bot(seat: number, skill: number, random: () => number) {
    if (this.stopped[seat] !== null || this.resting) return false;
    const { target, width } = this.shots[this.round];
    if (this.aim[seat]?.round !== this.round) this.aim[seat] = { round: this.round, at: target + wobble(random) * width * (1.25 - 0.85 * skill), from: 0.4 + random() * 1.4 };
    const a = this.aim[seat]!;
    return this.local > ROUND - 0.1 || (this.local > a.from && (this.marker(this.local - 1 / 30) - a.at) * (this.marker() - a.at) <= 0);
  }

  snapshot(seat: number) { return [this.round, this.stopped[seat] ?? -1, this.points[seat], this.last[seat], this.exact[seat]]; }
  protected accept(seat: number, [round, stopped, points, last, exact]: number[]) {
    this.points[seat] = Math.round(within(points, 0, 3 * ROUNDS)); this.exact[seat] = within(exact, 0, 1);
    // Klokken lopen niet precies gelijk: een stand uit een andere ronde telt alleen voor de punten.
    if (round !== this.round || stopped < 0 || this.stopped[seat] !== null) return;
    this.stopped[seat] = Math.min(1, stopped); this.last[seat] = Math.round(within(last, 0, 3)); this.cue('stop', seat, this.last[seat]);
  }
}
