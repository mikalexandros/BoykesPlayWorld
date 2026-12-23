import { MiniGame, within, wobble } from './base';

/** Seconden dat een koffer valt, en hoelang de kraan nodig heeft voor de volgende. */
export const DROP = 0.42, HOOK = 0.3;
/** Verschil met de koffer eronder waarbij het nog perfect is, en waarbij hij nog net blijft liggen (de zwaai gaat van -1 tot 1). */
export const PERFECT = 0.075, HOLD = 0.36;
const LENGTH = 25, MISSED = 0.55;

/** Kofferstapelen: laat de zwaaiende koffer los boven de toren. */
export class Koffer extends MiniGame {
  readonly id = 'koffer';
  /** Plek van elke koffer in de toren, van onder naar boven. */
  readonly tower: number[][] = this.fill(() => []);
  /** Welke koffer er aan de beurt is: voor iedereen dezelfde reeks. */
  readonly kinds: number[] = Array.from({ length: 40 }, () => this.random());
  readonly perfect: number[] = this.fill(() => 0);
  readonly missed: number[] = this.fill(() => 0);
  /** Vanaf wanneer de kraan zwaait. */
  readonly hookAt: number[] = this.fill(() => 0);
  /** Een vallende koffer: waar en wanneer die neerkomt. */
  readonly falling: ({ x: number; at: number } | null)[] = this.fill(() => null);
  private lastAt = this.fill(() => 0);
  private aim: ({ turn: number; err: number; from: number } | null)[] = this.fill(() => null);

  get done() { return this.time >= LENGTH && this.falling.every((f, i) => !f || !this.owned[i]); }
  get left() { return Math.max(0, LENGTH - this.time); }
  top(seat: number) { return this.tower[seat].at(-1) ?? 0; }
  private turn(seat: number) { return this.tower[seat].length + this.missed[seat]; }

  /** Plek van de kraan. Hoe hoger de toren, hoe sneller hij zwaait; de kant wisselt per koffer. */
  swing(seat: number, time = this.time) {
    const speed = Math.min(0.78, 0.4 + this.tower[seat].length * 0.026);
    return Math.cos(Math.max(0, time - this.hookAt[seat]) * speed * Math.PI * 2) * (this.turn(seat) % 2 ? -1 : 1);
  }

  press(seat: number) {
    if (this.falling[seat] || this.time < this.hookAt[seat] || this.time >= LENGTH) return false;
    this.falling[seat] = { x: this.swing(seat), at: this.time + DROP }; this.cue('drop', seat);
    return true;
  }

  protected step() {
    for (let i = 0; i < this.seats; i++) {
      const f = this.falling[i];
      // Hoe een koffer op een ander apparaat neerkomt, vertelt dat apparaat zelf.
      if (!f || this.time < f.at || !this.owned[i]) continue;
      const d = f.x - this.top(i), first = !this.tower[i].length;
      this.falling[i] = null; this.hookAt[i] = this.time + HOOK;
      if (!first && Math.abs(d) > HOLD) { this.missed[i]++; this.hookAt[i] += MISSED; this.cue('hurt', i, Math.sign(d)); continue; }
      const neat = Math.abs(d) <= PERFECT;
      this.tower[i].push(neat ? this.top(i) : f.x); this.lastAt[i] = this.time;
      if (neat) this.perfect[i]++;
      this.cue(neat ? 'gold' : 'catch', i, d);
    }
  }

  /** De hoogste toren wint. Even hoog: de meeste perfecte, en anders wie er het eerst was. */
  score(seat: number) { return this.tower[seat].length * 100 + this.perfect[seat] + (1 - this.lastAt[seat] / (LENGTH + 1)) * 0.5; }
  label(seat: number) { const n = this.tower[seat].length; return `${n} ${n === 1 ? 'koffer' : 'koffers'}`; }

  bot(seat: number, skill: number, random: () => number) {
    if (this.falling[seat] || this.time < this.hookAt[seat] || this.time >= LENGTH) return false;
    const turn = this.turn(seat);
    if (this.aim[seat]?.turn !== turn) this.aim[seat] = { turn, err: wobble(random) * (0.24 - 0.14 * skill), from: this.hookAt[seat] + 0.15 + (1.15 - 0.75 * skill) * random() };
    const a = this.aim[seat]!, goal = within(this.top(seat) + a.err, -0.96, 0.96);
    return this.time >= a.from && (this.swing(seat, this.time - 1 / 30) - goal) * (this.swing(seat) - goal) <= 0;
  }

  snapshot(seat: number) { const f = this.falling[seat]; return [this.tower[seat].length, this.top(seat), this.perfect[seat], this.missed[seat], this.hookAt[seat], this.lastAt[seat], f?.x ?? 0, f?.at ?? -1]; }
  protected accept(seat: number, [count, top, perfect, missed, hookAt, lastAt, x, at]: number[]) {
    const tower = this.tower[seat], n = Math.round(within(count, 0, 60)), p = Math.round(within(perfect, 0, n)), m = Math.round(within(missed, 0, 60)), t = within(top, -1, 1);
    const f = this.falling[seat];
    if (n > tower.length) this.cue(p > this.perfect[seat] ? 'gold' : 'catch', seat, t - this.top(seat)); else if (m > this.missed[seat]) this.cue('hurt', seat, Math.sign((f?.x ?? 0) - this.top(seat)) || 1);
    // Tussenliggende koffers van een gemist bericht komen er recht op te staan.
    tower.length = Math.min(tower.length, n); while (tower.length < n) tower.push(t); if (n) tower[n - 1] = t;
    this.perfect[seat] = p; this.missed[seat] = m; this.hookAt[seat] = within(hookAt, 0, LENGTH + 5); this.lastAt[seat] = within(lastAt, 0, LENGTH + 1);
    if (at >= 0 && !f) this.cue('drop', seat);
    this.falling[seat] = at >= 0 ? { x: within(x, -1, 1), at: within(at, 0, LENGTH + 1) } : null;
  }
}
