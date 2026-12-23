import { MiniGame, within, wobble } from './base';

/** Tempo van het liedje, en seconden per tel. */
export const BPM = 104, BEAT = 60 / BPM;
/** Vooraf vier tellen inhaken; daarna het liedje. */
export const LEAD = BEAT * 4, BARS = 11;
/** Hoever je ernaast mag slaan voor perfect, goed en net aan. */
export const TIGHT = 0.06, NEAT = 0.11, LOOSE = 0.17;
/** Zoveel rake klappen op rij geven je trom vuur: elke klap een punt extra. */
export const FIRE = 8;
const TOK = 0.32;
/** Maten in achtsten, van rustig naar druk. */
const EASY = ['x...x...', 'x...x.x.', 'x.x.x...'], MORE = ['x.x.x.x.', 'x..x..x.', 'x.x.xx..', 'x..xx.x.'], WILD = ['x.xxx.x.', 'xx.xx.x.', 'x.xx.xx.', 'xxx.x.x.'];

export interface Note { at: number; /** Eerste klap van de maat. */ big: boolean }

/** Trommelen: sla precies als de kokosnoot je trom raakt. */
export class Trommel extends MiniGame {
  readonly id = 'trommel';
  readonly notes: Note[] = [];
  readonly points: number[] = this.fill(() => 0);
  readonly combo: number[] = this.fill(() => 0);
  /** Aantal noten dat voorbij of geraakt is, en hoe raak de laatste was (0-3). */
  readonly judged: number[] = this.fill(() => 0);
  readonly last: number[] = this.fill(() => 0);
  /** Klappen in het niets, en hoelang je daarna je stok kwijt bent. */
  readonly toks: number[] = this.fill(() => 0);
  readonly stun: number[] = this.fill(() => 0);
  private exact = this.fill(() => 0);
  private count = -1;
  private aim: ({ note: number; at: number } | null)[] = this.fill(() => null);

  constructor(seats: number, seed: number) {
    super(seats, seed);
    const pick = (l: string[]) => l[Math.floor(this.random() * l.length)];
    for (let bar = 0; bar < BARS; bar++) {
      const line = bar === BARS - 1 ? 'x.x.x...' : pick(bar < 3 ? EASY : bar < 7 ? MORE : WILD);
      [...line].forEach((c, i) => { if (c === 'x') this.notes.push({ at: LEAD + (bar * 4 + i / 2) * BEAT, big: i === 0 }); });
    }
  }

  get done() { return this.time >= this.notes.at(-1)!.at + 0.9; }
  /** Tel van het liedje, met cijfers achter de komma; onder nul is het inhaken. */
  get beat() { return (this.time - LEAD) / BEAT; }

  press(seat: number) {
    if (this.stun[seat] > 0 || this.done) return false;
    const note = this.notes[this.judged[seat]], d = note ? this.time - note.at : -9;
    if (!this.owned[seat]) return true;
    if (Math.abs(d) > LOOSE) {
      this.toks[seat]++; this.combo[seat] = 0; this.stun[seat] = TOK; this.points[seat] = Math.max(0, this.points[seat] - 1); this.cue('tok', seat);
      return true;
    }
    const q = Math.abs(d) <= TIGHT ? 3 : Math.abs(d) <= NEAT ? 2 : 1;
    this.judged[seat]++; this.last[seat] = q; this.combo[seat]++; this.exact[seat] += (1 - Math.abs(d) / LOOSE) / (this.notes.length + 1);
    this.points[seat] += q + (this.combo[seat] > FIRE ? 1 : 0); this.cue('hit', seat, q);
    return true;
  }

  protected step(dt: number) {
    const count = Math.floor(this.beat);
    if (count !== this.count) { this.count = count; if (!this.done) this.cue('beat', -1, count); }
    for (let i = 0; i < this.seats; i++) {
      this.stun[i] = Math.max(0, this.stun[i] - dt);
      while (this.owned[i] && this.judged[i] < this.notes.length && this.time > this.notes[this.judged[i]].at + LOOSE) { this.judged[i]++; this.last[i] = 0; this.combo[i] = 0; this.cue('miss', i); }
    }
  }

  score(seat: number) { return this.points[seat] + this.exact[seat]; }
  label(seat: number) { return `${this.points[seat]} ${this.points[seat] === 1 ? 'punt' : 'punten'}`; }

  bot(seat: number, skill: number, random: () => number) {
    const k = this.judged[seat], note = this.notes[k];
    if (!note || this.stun[seat] > 0) return false;
    if (this.aim[seat]?.note !== k) this.aim[seat] = { note: k, at: random() < 0.14 - 0.12 * skill ? Infinity : note.at + within(wobble(random) * (0.1 - 0.06 * skill), -0.2, 0.16) };
    return this.time >= this.aim[seat]!.at;
  }

  snapshot(seat: number) { return [this.points[seat], this.combo[seat], this.judged[seat], this.last[seat], this.toks[seat], this.exact[seat]]; }
  protected accept(seat: number, [points, combo, judged, last, toks, exact]: number[]) {
    const n = this.notes.length, j = Math.round(within(judged, 0, n)), q = Math.round(within(last, 0, 3)), k = Math.round(within(toks, 0, 999));
    if (j > this.judged[seat]) this.cue(q ? 'hit' : 'miss', seat, q); else if (k > this.toks[seat]) this.cue('tok', seat);
    this.points[seat] = Math.round(within(points, 0, 4 * n)); this.combo[seat] = Math.round(within(combo, 0, n)); this.judged[seat] = j; this.last[seat] = q; this.toks[seat] = k; this.exact[seat] = within(exact, 0, 1);
  }
}
