import { MiniGame, within } from './base';

export interface Gate {
  /** Moment waarop je erdoorheen gaat, en de hoogte (0-1). */
  at: number; y: number;
  kind: 'ring' | 'wolk';
}
/** Seconden dat iets van de rand van het beeld tot bij de spelers doet. */
export const COMING = 3.2;
/** Hoe dicht bij het midden van een ring je drie, twee of één punt krijgt, en hoe groot een onweerswolk is. */
export const RING = [0.06, 0.13, 0.2] as const, CLOUD = 0.15;
const SINK = 1.35, PUFF = 0.56, ZAP = 0.8, LENGTH = 27;

/** Ballonvaren: elk pufje tilt je op, tussendoor zak je. */
export class Ballon extends MiniGame {
  readonly id = 'ballon';
  readonly gates: Gate[] = [];
  readonly y: number[] = this.fill(() => 0.5);
  readonly v: number[] = this.fill(() => 0);
  readonly stun: number[] = this.fill(() => 0);
  readonly points: number[] = this.fill(() => 0);
  /** Aantal ringen en wolken dat al voorbij is. */
  passed = 0;
  private gained = this.fill(() => 0);
  private think = this.fill(() => 0);
  private aim: ({ gate: number; y: number } | null)[] = this.fill(() => null);

  constructor(seats: number, seed: number) {
    super(seats, seed);
    for (let t = 3, y = 0.5, dark = 0; t < LENGTH - 0.8;) {
      const gap = 1.25 - 0.4 * (t / LENGTH), cloud = t > 6 && dark < 1 && this.random() < 0.34;
      // Een wolk hangt waar je vandaan komt: stil blijven hangen helpt niet. Een ring is altijd te halen.
      if (cloud) dark++; else { dark = 0; let to = y; while (Math.abs(to - y) < 0.12) to = within(y + (this.random() * 2 - 1) * 0.42 * gap, 0.14, 0.86); y = to; }
      this.gates.push({ at: t, y, kind: cloud ? 'wolk' : 'ring' });
      t += cloud ? gap * 1.15 : gap;
    }
  }

  get done() { return this.time >= LENGTH; }

  press(seat: number) {
    if (this.stun[seat] > 0 || this.done) return false;
    this.v[seat] = PUFF; this.cue('puff', seat);
    return true;
  }

  protected step(dt: number) {
    for (let i = 0; i < this.seats; i++) {
      this.stun[i] = Math.max(0, this.stun[i] - dt);
      this.v[i] = Math.max(-0.6, this.v[i] - SINK * dt); this.y[i] += this.v[i] * dt;
      if (this.y[i] < 0) { this.y[i] = 0; this.v[i] = 0; } else if (this.y[i] > 1) { this.y[i] = 1; this.v[i] = Math.min(0, this.v[i]); }
    }
    while (this.passed < this.gates.length && this.time >= this.gates[this.passed].at) {
      const g = this.gates[this.passed];
      for (let i = 0; i < this.seats; i++) {
        const d = Math.abs(this.y[i] - g.y), worth = g.kind === 'wolk' ? (d < CLOUD ? -2 : 0) : RING.reduce<number>((n, r) => n + (d <= r ? 1 : 0), 0);
        if (!worth) { if (g.kind === 'ring') this.cue('miss', i, this.passed); continue; }
        // Van een ander apparaat komt de echte stand later binnen; de ring licht wel meteen op.
        if (this.owned[i]) {
          this.points[i] = Math.max(0, this.points[i] + worth); this.gained[i] = this.time;
          if (worth < 0) { this.stun[i] = ZAP; this.v[i] = -0.2; }
        }
        this.cue(worth < 0 ? 'hurt' : worth === 3 ? 'gold' : 'catch', i, this.passed);
      }
      this.passed++;
    }
  }

  /** Bij gelijke punten wint wie ze het eerst had. */
  score(seat: number) { return this.points[seat] + (1 - this.gained[seat] / LENGTH) * 0.5; }
  label(seat: number) { return `${this.points[seat]} ${this.points[seat] === 1 ? 'punt' : 'punten'}`; }

  bot(seat: number, skill: number, random: () => number) {
    const g = this.gates[this.passed];
    if (!g || this.stun[seat] > 0 || this.time < this.think[seat]) return false;
    this.think[seat] = this.time + 0.05 + (1 - 0.8 * skill) * 0.22 * random();
    // Mikt op de volgende ring met een foutje; om een wolk gaat het heen aan de kant waar de ring daarna hangt.
    if (this.aim[seat]?.gate !== this.passed) {
      const next = this.gates[this.passed + 1], up = g.y < 0.34 || (g.y < 0.66 && (next?.y ?? 0.5) >= g.y), err = (random() + random() - 1) * (0.46 - 0.34 * skill);
      this.aim[seat] = { gate: this.passed, y: within(g.kind === 'ring' ? g.y + err : g.y + (up ? 1 : -1) * (0.27 + err * 0.6), 0.04, 0.96) };
    }
    const y = this.y[seat], v = this.v[seat], goal = this.aim[seat]!.y;
    // Een pufje tilt je zo'n 0,12 op: op tijd puffen houdt je rond de gewenste hoogte.
    return y + Math.min(0, v) * 0.12 < goal - 0.055 && v < 0.12;
  }

  snapshot(seat: number) { return [this.y[seat], this.v[seat], this.stun[seat], this.points[seat], this.gained[seat]]; }
  protected accept(seat: number, [at, v, stun, points, gained]: number[]) {
    const y = within(at, 0, 1), s = within(stun, 0, ZAP);
    this.y[seat] = Math.abs(y - this.y[seat]) > 0.25 ? y : this.y[seat] + (y - this.y[seat]) * 0.4;
    if (v > this.v[seat] + 0.3) this.cue('puff', seat);
    this.v[seat] = within(v, -0.6, PUFF); this.stun[seat] = s; this.points[seat] = Math.round(within(points, 0, 3 * this.gates.length)); this.gained[seat] = within(gained, 0, LENGTH);
  }
}
