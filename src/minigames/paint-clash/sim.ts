import type { MiniResult } from '../../game/minigame-rules';
import { heading, Sim, STEP, turnTo, type LiveSeat, type Mover, type SimConfig } from '../sim';
import { BODY, EYE, ground, push, sees, SPAWNS, TALL, trace } from './arena';
import { newMind, think, type Mind } from './bots';

/** Regels van Verfclash: lopen, verfballen, een verfbom, drie treffers en je bent even uit. */
export const DURATION = 60, LIVES = 3, OUT = 2, SAFE = 1.6;
const SPEED = 5.4, FALL = 20;
/** Verfbal: snelheid, zwaartekracht en tijd tussen twee schoten. Verfbom: worp, zwaartekracht, bereik en herlaadtijd. */
export const BALL = 34, DROP = 5, RATE = 0.19;
export const LOB = 14, LOB_DROP = 17, BLAST = 2.7, RELOAD = 6;
const POINTS_OUT = 50, POINTS_HIT = 5;

export interface Player {
  x: number; y: number; h: number; vx: number; vy: number; vh: number; yaw: number; pitch: number;
  /** Van wie de verf is die op hem zit; bij drie is hij uit. */
  hits: number[];
  /** Seconden tot hij terugkomt (0 = doet mee), en waar. */
  out: number; spot: number;
  /** Seconden dat hij nog niet geraakt kan worden. */
  safe: number;
  /** Seconden tot het volgende schot en de volgende bom, en hoe lang een tik nog meetelt. */
  cool: number; bomb: number; tap: number;
  /** Teller van alles wat hij afschoot; daar komt het `id` van een bal vandaan. */
  shots: number;
  points: number; outs: number; hurt: number;
}
export interface Ball { id: number; seat: number; x: number; y: number; h: number; vx: number; vy: number; vh: number; age: number; bomb: boolean }
interface State { players: Player[]; balls: Ball[] }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export class PaintClash extends Sim<State> {
  state: State;
  minds: Mind[];

  constructor(config: SimConfig) {
    super(config);
    // Samen beginnen teams aan dezelfde kant; anders iedereen zo ver mogelijk uit elkaar.
    const count = [0, 0], pairs = this.seats === 4 && new Set(config.teams).size === 2;
    this.state = {
      players: config.teams.map((t, i) => {
        const spot = pairs ? [[0, 2], [1, 3]][t][count[t]++] : i, { x, y, yaw } = SPAWNS[spot];
        return { x, y, h: 0, vx: 0, vy: 0, vh: 0, yaw, pitch: 0, hits: [], out: 0, spot, safe: 1, cool: 0.2, bomb: 1.5, tap: 0, shots: 0, points: 0, outs: 0, hurt: 0 };
      }),
      balls: [],
    };
    this.minds = config.teams.map(() => newMind());
  }

  /** Kan deze speler die ander raken? */
  foe(a: number, b: number) { return this.config.teams[a] !== this.config.teams[b]; }
  chance = () => this.botRandom();
  override facing(seat: number) { return SPAWNS[this.state.players[seat].spot].yaw; }
  override movers(): Mover[] {
    return [...this.state.players.map((p, i) => ({ id: `p${i}`, at: p, keys: ['x', 'y', 'h'], leap: 2 })), ...this.state.balls.map((b) => ({ id: `v${b.id}`, at: b, keys: ['x', 'y', 'h'], leap: 3 }))];
  }

  protected tick() {
    const { players } = this.state;
    players.forEach((p, i) => (p.out > 0 ? this.wait(p, i) : this.play(p, i)));
    this.apart();
    this.state.balls = this.state.balls.filter((b) => this.fly(b));
    if (this.time >= DURATION - STEP / 2) this.done = true;
  }

  private wait(p: Player, i: number) {
    p.out -= STEP;
    if (p.out > 0) return;
    const { x, y, yaw } = SPAWNS[p.spot];
    Object.assign(p, { x, y, h: 0, vx: 0, vy: 0, vh: 0, yaw, pitch: 0, hits: [], out: 0, safe: SAFE, cool: 0.2, tap: 0, bomb: Math.min(p.bomb, 1) });
    this.minds[i] = newMind(); this.emit('face', i, { yaw }); this.emit('back', i);
  }

  private play(p: Player, i: number) {
    const input = this.input(i), want = heading(input, p.yaw = input.yaw ?? p.yaw), k = 1 - Math.exp(-STEP * 13);
    p.pitch = clamp(input.pitch ?? p.pitch, -1.3, 1.3);
    p.vx += (want.x * SPEED - p.vx) * k; p.vy += (want.y * SPEED - p.vy) * k;
    p.x += p.vx * STEP; p.y += p.vy * STEP; push(p);
    const floor = ground(p.x, p.y, p.h);
    p.vh -= FALL * STEP; p.h += p.vh * STEP;
    // Een helling af blijf je op de grond, van een rand val je.
    if (p.h <= floor || (p.vh <= 0 && p.h - floor < 0.06)) { p.h = floor; p.vh = 0; }
    p.safe = Math.max(0, p.safe - STEP); p.cool -= STEP; p.bomb = Math.max(0, p.bomb - STEP); p.tap = Math.max(0, p.tap - STEP);
    if (this.pressed(i, 'a')) p.tap = 0.15;
    if ((input.a || p.tap > 0) && p.cool <= 0) { p.cool = RATE; p.tap = 0; p.safe = 0; this.shoot(p, i); this.emit('shot', i); }
    if (input.b && p.bomb <= 0) { p.bomb = RELOAD; p.safe = 0; this.lob(p, i); this.emit('lob', i); }
  }

  private launch(p: Player, seat: number, yaw: number, pitch: number, speed: number, bomb: boolean) {
    const flat = Math.cos(pitch) * speed;
    this.state.balls.push({ id: ++p.shots * 4 + seat, seat, x: p.x, y: p.y, h: p.h + EYE, vx: Math.sin(yaw) * flat, vy: Math.cos(yaw) * flat, vh: Math.sin(pitch) * speed, age: 0, bomb });
  }
  private shoot(p: Player, seat: number) {
    // Iets omhoog, zodat de bal rond de twaalf meter precies op het richtkruis zit.
    let { yaw } = p, pitch = p.pitch + DROP * 6 / BALL ** 2;
    const help = this.config.bots[seat] === null ? this.help(p, seat) : null;
    if (help) { yaw += help.yaw; pitch += help.pitch; }
    this.launch(p, seat, yaw, pitch, BALL, false);
  }
  private lob(p: Player, seat: number) { this.launch(p, seat, p.yaw, clamp(p.pitch + 0.32, -0.6, 1.2), LOB, true); }

  /**
   * Zachte richthulp voor mensen: wie bijna goed mikt, raakt. Opzij is dat een paar graden. Omhoog en omlaag veel meer zolang iemand
   * recht vooruit kijkt, want met alleen toetsen kun je je hoofd niet optillen.
   */
  help(p: Player, seat: number): { yaw: number; pitch: number; at: number } | null {
    const wide = { easy: 0.085, normal: 0.06, hard: 0.045 }[this.config.difficulty], level = 1 - clamp(Math.abs(p.pitch) / 0.2, 0, 1), high = 0.07 + 0.35 * level;
    let best: { yaw: number; pitch: number; at: number } | null = null, near = 1;
    this.state.players.forEach((q, i) => {
      if (q.out > 0 || !this.foe(seat, i)) return;
      const aim = this.lead(p, q, 1), yaw = turnTo(p.yaw, aim.yaw), pitch = aim.pitch - (p.pitch + DROP * 6 / BALL ** 2), body = BODY / aim.far, side = Math.max(0, Math.abs(yaw) - body);
      const off = side / wide; if (off >= 2 || Math.abs(pitch) > high || off / 2 >= near) return;
      if (!sees(p.x, p.y, p.h + EYE, q.x, q.y, q.h + 1.5)) return;
      const k = off < 1 ? 1 : 2 - off; near = off / 2; best = { yaw: Math.sign(yaw) * Math.min(Math.abs(yaw), side + body * 0.5) * k, pitch: pitch * k, at: i };
    });
    return best;
  }
  /** Waarheen je moet schieten om `q` te raken als hij zo doorloopt; `ahead` 0 = recht op waar hij nu is. */
  lead(p: Player, q: Player, ahead: number) {
    const time = Math.hypot(q.x - p.x, q.y - p.y) / BALL, x = q.x + q.vx * time * ahead - p.x, y = q.y + q.vy * time * ahead - p.y, far = Math.max(0.5, Math.hypot(x, y));
    // Over een laag muurtje steekt alleen het bovenlijf uit.
    return { yaw: Math.atan2(x, y), pitch: Math.atan2(q.h + 1.42 - p.h - EYE + DROP * time * time / 2, far), far };
  }

  /** Eén stap van een bal. Geeft false als hij op is. */
  private fly(b: Ball): boolean {
    b.age += STEP; b.vh -= (b.bomb ? LOB_DROP : DROP) * STEP;
    const dx = b.vx * STEP, dy = b.vy * STEP, dh = b.vh * STEP, wall = trace(b.x, b.y, b.h, dx, dy, dh), t = wall?.t ?? 1;
    b.x += dx * t; b.y += dy * t; b.h += dh * t;
    const r = b.bomb ? 0.65 : 0.6, hit = this.state.players.findIndex((q, i) => q.out <= 0 && this.foe(b.seat, i) && Math.hypot(q.x - b.x, q.y - b.y) < r && b.h > q.h - 0.05 && b.h < q.h + TALL + 0.1);
    if (b.bomb) { if (hit < 0 && !wall && b.age < 3) return true; this.burst(b); return false; }
    if (hit >= 0) { this.paint(hit, b.seat, 1, Math.atan2(-b.vx, -b.vy)); return false; }
    return !wall && b.age < 2;
  }
  /** Een verfbom spat uit elkaar: iedereen dichtbij zonder muur ertussen krijgt twee treffers. */
  private burst(b: Ball) {
    const h = b.h + 0.25, bx = b.x - b.vx * STEP * 2, by = b.y - b.vy * STEP * 2;
    this.state.players.forEach((q, i) => {
      if (q.out > 0 || !this.foe(b.seat, i) || Math.hypot(q.x - bx, q.y - by, Math.max(0, q.h - h, h - q.h - TALL)) > BLAST) return;
      if (sees(bx, by, h, q.x, q.y, q.h + 1.3)) this.paint(i, b.seat, 2, Math.atan2(b.x - q.x, b.y - q.y));
    });
    this.emit('burst', b.seat, { x: b.x, y: b.y, h: b.h });
  }
  /** Verf op iemand. Het bericht hoort bij wie geraakt wordt, zodat online alleen de host beslist wie raak schoot. */
  private paint(seat: number, by: number, much: number, from: number) {
    const p = this.state.players[seat], q = this.state.players[by]; if (p.safe > 0) return;
    for (let k = 0; k < much && p.hits.length < LIVES; k++) { p.hits.push(by); p.hurt++; q.points += POINTS_HIT; }
    this.minds[seat].alarm = by;
    if (p.hits.length < LIVES) { this.emit('hit', seat, { by, from }); return; }
    p.out = OUT; p.outs++; p.vx = p.vy = 0; p.tap = 0; q.points += POINTS_OUT; p.spot = this.shelter(seat);
    this.emit('out', seat, { by, from });
  }
  /** Veiligste plek om terug te komen: ver van tegenstanders en liefst uit het zicht. */
  private shelter(seat: number) {
    let best = 0, top = -Infinity;
    SPAWNS.forEach((s, i) => {
      let v = 0;
      this.state.players.forEach((q, j) => {
        if (j === seat) return;
        const d = Math.hypot(q.x - s.x, q.y - s.y);
        if (!this.foe(seat, j)) { if (q.out > 0 && q.spot === i || d < 1.5) v -= 50; return; }
        v -= 60 / (d + 1) + (q.out <= 0 && d < 16 && sees(q.x, q.y, q.h + EYE, s.x, s.y, 1.4) ? 9 : 0) + (q.out > 0 && q.spot === i ? 50 : 0);
      });
      if (v > top) { top = v; best = i; }
    });
    return best;
  }

  /** Spelers staan niet in elkaar. */
  private apart() {
    const { players } = this.state;
    for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), gap = BODY * 2 - d;
      if (gap <= 0 || a.out > 0 || b.out > 0 || Math.abs(a.h - b.h) > 1.5) continue;
      const nx = d > 1e-6 ? dx / d : 1, ny = d > 1e-6 ? dy / d : 0;
      a.x -= nx * gap / 2; a.y -= ny * gap / 2; b.x += nx * gap / 2; b.y += ny * gap / 2; push(a); push(b);
    }
  }

  protected bot(seat: number, skill: number) { return think(this, seat, skill); }

  results(): MiniResult { return { seats: this.state.players.map((p) => ({ score: Math.min(1000, p.points), tie: Math.max(0, 200 - p.hurt) })) }; }
  live(): LiveSeat[] { return this.state.players.map((p) => ({ points: Math.min(1000, p.points), out: p.out > 0 })); }
  clock() { return Math.max(0, DURATION - this.time); }
}
export const createSim = (c: SimConfig) => new PaintClash(c);
