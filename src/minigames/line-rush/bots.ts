import { NO_INPUT, type PlayerInput } from '../sim';
import { AIR, HIT, NECK, type LineRushSim } from './sim';
import { walk } from './trail';

/** Kaart van het veld in vakjes: waar een lijn ligt kun je niet komen. Kladpapier, dus gedeeld door alle bots. */
const CELL = 0.55, N = 52, HALF = N * CELL / 2, full = new Uint8Array(N * N), seen = new Uint8Array(N * N), queue = new Int32Array(N * N);
const STEPS = [1, -1, N, -N];
const cell = (v: number) => Math.floor((v + HALF) / CELL);
/** Afstand van elk vakje tot het midden. */
const OUT = Float32Array.from({ length: N * N }, (_, k) => Math.hypot((k % N + 0.5) * CELL - HALF, (Math.floor(k / N) + 0.5) * CELL - HALF));
/** Bochten die een bot overweegt: eerst zoveel seconden sturen, dan rechtdoor. */
const HOLDS = [0.16, 0.36, 0.62, 0.95, 1.4];
interface Way { steer: number; hold: number; free: number; score: number; x: number; y: number; a: number }

/**
 * Hoofd van een bot. Hij stelt zich een paar bochten voor en kijkt hoever elke bocht vrij is. Een zwakke bot kijkt vlak voor zijn neus, bedenkt
 * zich traag en let soms even niet op. Een sterke bot telt ook welk deel van het veld hij eerder haalt dan de anderen, en sluit ze zo vanzelf in.
 */
export class Mind {
  private think = 0; private steer = 0; private next = 0; private from = 0; private jump = 0; private round = -1; private drift = 0;
  /** Zoveel radialen draait hij al dezelfde kant op; wie blijft draaien rijdt zichzelf klem. */
  private curl = 0; private was = 0;
  constructor(private sim: LineRushSim, private seat: number, private random: () => number) {}

  act(level: number): PlayerInput {
    const skill = level * 0.72, { sim, random } = this, { state: s } = sim, me = s.racers[this.seat], now = sim.time;
    if (s.round !== this.round) { this.round = s.round; this.steer = this.next = 0; this.think = now; this.jump = this.curl = 0; this.was = s.racers[this.seat].a; }
    if (s.phase !== 'run' || !me.alive) return NO_INPUT;
    if (now >= this.from) this.steer = this.next;
    if (now >= this.think) {
      const slow = 1 - skill;
      this.think = now + 0.09 + slow ** 1.5 * 0.5 * (0.6 + random() * 0.8); this.from = now + slow ** 1.5 * 0.3;
      // Even afgeleid: hij rijdt een stukje door zonder te kijken, en een zwakke bot zwabbert daar soms bij.
      if (random() < slow ** 3 * 0.22) { this.think += 0.25 + random() * 0.35; this.next = random() < slow - 0.45 ? Math.sign(random() - 0.5) : 0; } else this.choose(skill);
    }
    const a = this.jump > 0 && now >= this.jump; if (a) this.jump = 0;
    return { x: this.steer, y: 0, a, b: false };
  }

  private choose(skill: number) {
    const { sim, random, seat } = this, { state: s } = sim, me = s.racers[seat], look = 2 + skill * 9, v = sim.speed, slow = 1 - skill;
    this.chart();
    if (random() < 0.12) this.drift = (random() - 0.5) * 0.5;
    this.curl = this.steer ? this.curl * (this.steer * this.curl < 0 ? 0 : 1) + (me.a - this.was) * -1 : this.curl * 0.8; this.was = me.a;
    const ways: Way[] = [this.follow(0, 0, look)];
    for (const steer of [-1, 1]) for (const hold of HOLDS) if (hold * v < look * 1.6 + 1) ways.push(this.follow(steer, hold, look));
    // Hij schat elke kant een beetje verkeerd in, en gaat het liefst rechtdoor.
    const { gum } = s, guess = [0, 1, 2].map(() => (random() - 0.5) * slow * 0.34);
    for (const w of ways) {
      w.score = w.free / look - w.hold * 0.12 - Math.max(0, 3 - w.free) * 0.3 + guess[w.steer + 1] + w.steer * this.drift * slow + (w.steer === this.steer ? 0.05 : 0) + (w.steer ? -Math.max(0, w.steer * this.curl - 2.2) * 0.2 : 0.16);
      // Weg van de rand, want die komt eraan.
      w.score -= Math.max(0, Math.hypot(w.x, w.y) / s.size - 0.5) * (0.3 + skill * 0.6);
      if (gum) { const d = Math.hypot(gum.x - me.x, gum.y - me.y), off = Math.abs(Math.sin((Math.atan2(gum.y - me.y, gum.x - me.x) - w.a) / 2)); if (d < 7) w.score += (0.3 - off * 0.5) * 0.7; }
    }
    ways.sort((a, b) => b.score - a.score);
    if (skill > 0.5) { const top = ways.slice(0, 5); for (const w of top) w.score += this.ground(w) * (skill * 2.4 - 0.7); ways.sort((a, b) => b.score - a.score); }
    const best = ways[0]; this.next = best.steer;
    const free = Math.max(...ways.map((w) => w.free)), reach = v * AIR;
    if (free < v * 0.45 && me.charge >= 1 && random() < 0.12 + skill) {
      const x = me.x + Math.cos(me.a) * (reach + 0.4), y = me.y + Math.sin(me.a) * (reach + 0.4);
      if (skill < 0.3 || Math.hypot(x, y) < s.size - 0.5 && !this.blocked(x, y)) { this.jump = sim.time + 0.02 + slow * 0.12; this.next = 0; }
    }
  }

  private chart() {
    const { sim: { state: s }, seat } = this, wide = HIT + 0.08;
    // Buiten het veld is alles dicht; daar hoort ook altijd de buitenste ring vakjes bij.
    for (let k = 0; k < N * N; k++) full[k] = +(OUT[k] > s.size - 0.1);
    s.racers.forEach((o, i) => { walk(o.trail, o.x, o.y, o.ink, (ax, ay, bx, by, back) => {
      if (i === seat && back <= NECK) return;
      const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.3);
      for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / Math.max(1, n), y = ay + (by - ay) * k / Math.max(1, n); for (let c = cell(x - wide); c <= cell(x + wide); c++) for (let r = cell(y - wide); r <= cell(y + wide); r++) if (c >= 0 && r >= 0 && c < N && r < N) full[c + r * N] = 1; }
    });
    // Waar een ander zo meteen is, kun je beter niet zijn.
    if (i !== seat && o.alive) for (let d = 0; d < 1.6; d += 0.4) { const c = cell(o.x + Math.cos(o.a) * d), r = cell(o.y + Math.sin(o.a) * d); if (c >= 0 && r >= 0 && c < N && r < N) full[c + r * N] = 1; } });
  }
  private blocked(x: number, y: number) { const c = cell(x), r = cell(y); return c < 0 || r < 0 || c >= N || r >= N || full[c + r * N] === 1; }

  /** Rijdt in gedachten een bocht en daarna rechtdoor, tot er iets in de weg staat. */
  private follow(steer: number, hold: number, look: number): Way {
    const { sim } = this, { state: s } = sim, me = s.racers[this.seat], v = sim.speed, dt = 0.28 / v, turn = sim.turn;
    let { x, y, a } = me, t = 0, free = 0;
    while (free < look) {
      if (t < hold) a -= steer * turn * dt;
      x += Math.cos(a) * 0.28; y += Math.sin(a) * 0.28; t += dt;
      if (Math.hypot(x, y) > sim.sizeAt(s.t + t) - 0.35 || free > 0.2 && t > me.air && this.blocked(x, y)) break;
      free += 0.28;
    }
    return { steer, hold, free, score: 0, x: x - Math.cos(a) * 0.3, y: y - Math.sin(a) * 0.3, a };
  }

  /** Deel van de open ruimte dat je eerder haalt dan een tegenstander, als je deze bocht neemt. */
  private ground(w: Way) {
    const { sim, seat } = this, { state: s } = sim, { teams } = sim.config, me = s.racers[seat];
    seen.set(full); let head = 0, tail = 0, mine = 0, all = 1;
    const seed = (x: number, y: number, who: number) => { const c = cell(x), r = cell(y); if (c < 0 || r < 0 || c >= N || r >= N) return; const k = c + r * N; if (seen[k] < 2) { seen[k] = who; queue[tail++] = k; } };
    s.racers.forEach((o, i) => { if (o.alive && teams[i] !== teams[seat]) seed(o.x + Math.cos(o.a) * 0.6, o.y + Math.sin(o.a) * 0.6, 3); });
    // Een paar vakjes voorsprong langs de bocht zelf.
    const gone = Math.min(w.free, 2.4), k = gone / Math.max(0.5, Math.hypot(w.x - me.x, w.y - me.y));
    seed(me.x + (w.x - me.x) * Math.min(1, k), me.y + (w.y - me.y) * Math.min(1, k), 2);
    while (head < tail) {
      const at = queue[head++], who = seen[at]; all++; if (who === 2) mine++;
      for (let q = 0; q < 4; q++) { const to = at + STEPS[q]; if (seen[to] === 0) { seen[to] = who; queue[tail++] = to; } }
    }
    return mine / all;
  }
}
