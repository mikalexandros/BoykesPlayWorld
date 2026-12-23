import type { PlayerInput } from '../sim';
import { NO_INPUT, STEP } from '../sim';
import { BODY, drift, R, size, SPEED, type BalancePanicSim, type Vec } from './sim';

/** Wat een bot onthoudt tussen twee beslissingen. */
interface Mind {
  /** Seconden tot de volgende beslissing; tot die tijd blijft de invoer staan. */
  wait: number; input: PlayerInput;
  /** Karakter: hoe dicht bij het midden iemand blijft, aan welke kant, en hoeveel ruimte hij wil. */
  roam: number; side: number; space: number;
  /** Laatste waarschuwing die is opgemerkt, met het moment waarop de reactie komt. */
  seen: Vec | null; heed: boolean; from: number;
  /** Doelwit van de uitdager, en hoe lang hij die kant nog op stuurt. */
  prey: number; hold: number;
}
const KEEP = 72;

/** Bots kijken met vertraging, maken kleine stuurfouten en letten soms even niet op. Vaardigheid maakt dat allemaal kleiner. */
export class Minds {
  private minds: Mind[];
  /** De laatste hellingen, zodat een bot op het verleden reageert zoals een mens. */
  private past: Vec[] = Array.from({ length: KEEP }, () => ({ x: 0, y: 0 })); private at = 0; private stamp = -1;

  constructor(private sim: BalancePanicSim, private random: () => number) {
    this.minds = sim.config.teams.map(() => ({ wait: random() * 0.3, input: NO_INPUT, roam: 0.8 + random() * 0.5, side: (random() - 0.5) * 2, space: 0.9 + random() * 1.1, seen: null, heed: false, from: 0, prey: -1, hold: 0 }));
  }
  private noise(k: number) { return (this.random() + this.random() - 1) * k; }
  private lagged(seconds: number): Vec { return this.past[(this.at - Math.min(KEEP - 1, Math.round(seconds / STEP)) + KEEP) % KEEP]; }

  act(seat: number, skill: number): PlayerInput {
    const { sim } = this, m = this.minds[seat], p = sim.state.people[seat];
    if (this.stamp !== sim.time) { this.stamp = sim.time; this.at = (this.at + 1) % KEEP; const h = this.past[this.at], { tilt } = sim.state; h.x = tilt.x; h.y = tilt.y; }
    if (p && p.out !== null) return NO_INPUT;
    m.wait -= STEP; m.hold -= STEP;
    if (m.wait > 0) return m.input;
    m.wait = 0.24 - 0.14 * skill + this.random() * 0.08;
    // Even afgeleid: blijf doen wat je deed.
    if (this.random() < (1 - skill) * 0.12) { m.wait += 0.25 + this.random() * 0.35; return m.input; }
    m.input = p ? this.balance(m, p, skill) : this.torment(m, skill);
    return m.input;
  }

  private balance(m: Mind, p: Vec & { vx: number; vy: number }, skill: number): PlayerInput {
    const { sim } = this, { state: s } = sim, coop = sim.config.mode === 'coop', t = this.lagged(0.44 - 0.24 * skill);
    if (s.next && m.seen !== s.next) { m.seen = s.next; m.heed = this.random() < 0.1 + 0.7 * skill; m.from = sim.time + 0.55 - 0.3 * skill; }
    const low = s.next && m.heed && sim.time > m.from ? { x: t.x * 0.35 + s.next.x * 0.65, y: t.y * 0.35 + s.next.y * 0.65 } : t, steep = size(low);
    // Ga hoog staan, maar niet bij de rand: hoe steiler, hoe verder naar boven. Iedereen kiest daar een eigen plekje.
    const up = Math.atan2(-low.y, -low.x) + m.side * (coop ? 0.7 : 1), far = R * Math.min(0.56, (coop ? 0.12 + steep * 2.6 : 0.16 + steep * 1.25) * m.roam);
    let vx = (Math.cos(up) * far - p.x) * 2.1, vy = (Math.sin(up) * far - p.y) * 2.1;
    for (const i of sim.standing()) {
      const o = s.people[i]!, dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy);
      if (o !== p && d < BODY * 2 + m.space) { const f = (BODY * 2 + m.space - d) * 2.2 / (d || 1); vx += dx * f; vy += dy * f; }
    }
    for (const b of s.balls) {
      if (b.wait > 0.5 * skill) continue;
      // Hoe dicht komt deze bal langs, en wanneer?
      const dx = p.x - b.x, dy = p.y - b.y, rx = b.vx - p.vx * 0.5, ry = b.vy - p.vy * 0.5, vv = rx * rx + ry * ry || 1, when = (dx * rx + dy * ry) / vv, mx = dx - rx * when, my = dy - ry * when, miss = Math.hypot(mx, my), room = b.r + BODY + 0.45;
      if (when < 0 || when > 0.5 + 0.7 * skill || miss > room) continue;
      const f = (3.5 + 4 * skill) * (1.15 - when * 0.6) / (miss || 1); vx += mx * f; vy += my * f;
    }
    // Vlak bij de rand telt alleen nog terug naar het midden.
    const d = size(p), edge = Math.max(0, d - (R - 1.7)) * 4.5;
    vx -= p.x / (d || 1) * edge; vy -= p.y / (d || 1) * edge;
    const v = Math.hypot(vx, vy), cap = v > SPEED ? SPEED / v : 1, feel = (0.35 + 0.6 * skill) * drift(size(t));
    return this.send(vx * cap - t.x * feel, vy * cap - t.y * feel, (1 - skill) * 1.5);
  }

  /** De uitdager kiest wie het makkelijkst te lozen is en gooit de plaat om zodra die de andere kant op rent. */
  private torment(m: Mind, skill: number): PlayerInput {
    const { sim } = this, { people } = sim.state, left = sim.standing(), t = this.lagged(0.3 - 0.2 * skill), max = sim.reach();
    const risk = (i: number) => { const p = people[i]!; return size({ x: p.x + p.vx * 0.35, y: p.y + p.vy * 0.35 }) + (i === m.prey ? 0.7 : 0); };
    if (!left.length) return NO_INPUT;
    if (m.hold <= 0 || !left.includes(m.prey)) { m.prey = left.reduce((a, b) => (risk(b) + this.noise((1 - skill) * 3) > risk(a) ? b : a)); m.hold = 0.5 + this.random() * (1.5 - 0.7 * skill); }
    const p = people[m.prey]!, x = p.x + p.vx * 0.3, y = p.y + p.vy * 0.3, d = Math.hypot(x, y) || 1;
    // Staat de plaat al die kant op en houdt het slachtoffer stand, dan wat meer dwars, zodat het blijft schuiven.
    const with_ = (t.x * x + t.y * y) / d / max, twist = with_ > 0.8 ? this.noise(0.9) : 0, a = Math.atan2(y, x) + twist;
    return this.send(Math.cos(a) * SPEED * 1.2, Math.sin(a) * SPEED * 1.2, (1 - skill) * 1.2);
  }

  /** Zet een gewenste snelheid om in een stick-uitslag met een kleine richtingsfout. */
  private send(vx: number, vy: number, error: number): PlayerInput {
    const e = this.noise(error), c = Math.cos(e), s = Math.sin(e), k = 1 / Math.max(SPEED, Math.hypot(vx, vy)), x = (vx * c - vy * s) * k, y = (vx * s + vy * c) * k;
    return Math.hypot(x, y) < 0.12 ? NO_INPUT : { x, y, a: false, b: false };
  }
}
