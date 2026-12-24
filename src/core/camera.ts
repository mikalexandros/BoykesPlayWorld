import { Vector3, type PerspectiveCamera } from 'three';
import { clamp, noise2 } from './noise';
import { reducedMotion } from './settings';
import type { Timeline } from './tween';

/** Camerastand. `fov` (graden) en `roll` (radialen) mogen weg: dan geldt de gewone lens, waterpas. */
export interface Pose { pos: Vector3; look: Vector3; fov?: number; roll?: number }
/** Punten waar de camera vloeiend doorheen gaat, of een functie van 0 tot 1 voor een shot dat meegaat met iets wat zelf beweegt. */
export type Track = Vector3[] | ((t: number) => Vector3);
/** Eén doorlopende camerabeweging. Punten met hetzelfde volgnummer in `pos` en `look` horen bij hetzelfde moment. */
export interface Shot {
  pos: Track; look: Track; fov?: number[]; roll?: number[];
  /** Begint met een beeldwissel op het eerste punt; anders vertrekt de camera soepel vanaf waar hij nu is. */
  cut?: boolean;
  /** Blijft aan het eind op snelheid, voor een beeldwissel of een volgende vlucht zonder adempauze. */
  through?: boolean;
  /** Eigen tempo in plaats van gelijkmatig met een zachte start en uitloop. */
  easing?: (t: number) => number;
}

/** De gewone lens. */
export const LENS = 36;
/** Een stand als acht getallen: plek, kijkpunt, lens en rol. */
type State = Float64Array;
type Floor = ((x: number, z: number) => number) | null;
const N = 8, state = (): State => new Float64Array(N), A = state(), B = state(), LAST = state(), LIFT = new Float64Array(1);
const write = (out: State, { pos, look, fov = LENS, roll = 0 }: Pose) => { out[0] = pos.x; out[1] = pos.y; out[2] = pos.z; out[3] = look.x; out[4] = look.y; out[5] = look.z; out[6] = fov; out[7] = roll; };
const read = (s: State, to: Pose = { pos: new Vector3(), look: new Vector3() }): Pose => { to.pos.set(s[0], s[1], s[2]); to.look.set(s[3], s[4], s[5]); to.fov = s[6]; to.roll = s[7]; return to; };
const apart = (a: State, b: State, at: number, bt = at) => Math.hypot(a[at] - b[bt], a[at + 1] - b[bt + 1], a[at + 2] - b[bt + 2]);
const beyond = (a: State, b: State, limit: number) => apart(a, b, 0) > limit || apart(a, b, 3) > limit;

/** Volgsnelheid per getal. Hoogte loopt bewust achter: een sprong mag het beeld niet laten stuiteren. */
const RATE = [1, 0.45, 1, 1, 0.45, 1, 0.9, 0.9];
/**
 * Deel van de achterstand dat de camera inloopt door vooruit te kijken in de looprichting. Bij de helft staat hij zonder doorschieten stil
 * als de renner stopt; het kijkpunt gaat iets verder, zodat de camera zich een tikje naar de looprichting draait.
 */
const LEAD = [0.5, 0.35, 0.5, 0.7, 0.35, 0.7, 0, 0], CALM = [0.25, 0.6, 0.25, 0.25, 0.6, 0.25, 1, 1], BRAKE = 0.07;
/** Het kijkpunt komt iets eerder aan dan de camera, zoals een cameraman eerst kijkt en dan loopt. */
const SHARE = [1, 1, 1, 0.86, 0.86, 0.86, 1, 1];
/** Zo snel kan een renner hooguit gaan. Verspringt een doel verder, dan is het een ander doel en volgt er een vlucht. */
const RUN = 60, LEAP = 1.5;
/** Vrije ruimte boven land en water. */
const CLEAR = 1.2;
/** De camera staat iets later stil dan een vlucht duurt: wie daarna meteen verdergaat, ziet geen stop. */
const TAIL = 1.16;

/** Wat er van een afstand over is na een deel `t` van de tijd. Met `haste` een vlottere start en langere uitloop. */
const rest = (t: number, haste: number) => { const w = t + haste * t * (1 - t) ** 2; return 1 - w * w * w * (10 - 15 * w + 6 * w * w); };
/** Hetzelfde voor de snelheid en versnelling die de camera al had. Alle drie eindigen zonder snelheid of versnelling. */
const push = (t: number) => t * (1 - t) ** 3 * (1 + 3 * t), pull = (t: number) => t * t * (1 - t) ** 3 / 2;

/** Kromme zonder knik of lus door een rij punten: een kubische spline met knopen op de wortel van de afstand. */
function curve(points: readonly number[][]): (u: number, out: State, at: number) => void {
  const n = points.length - 1, dim = points[0].length, h: number[] = [], c = new Float64Array(n + 1), m = points.map(() => new Float64Array(dim));
  if (!n) return (_u, out, at) => out.set(points[0], at);
  for (let i = 0; i < n; i++) h.push(Math.sqrt(Math.hypot(...points[i].map((v, d) => v - points[i + 1][d]))) + 1e-3);
  for (let i = 1; i < n; i++) {
    const k = 2 * (h[i - 1] + h[i]) - h[i - 1] * c[i - 1]; c[i] = h[i] / k;
    for (let d = 0; d < dim; d++) m[i][d] = (6 * ((points[i + 1][d] - points[i][d]) / h[i] - (points[i][d] - points[i - 1][d]) / h[i - 1]) - h[i - 1] * m[i - 1][d]) / k;
  }
  for (let i = n - 1; i > 0; i--) for (let d = 0; d < dim; d++) m[i][d] -= c[i] * m[i + 1][d];
  const slope = (i: number) => (i === 0 ? h[0] : i === n ? h[n - 1] : 2 * h[i - 1] * h[i] / (h[i - 1] + h[i]));
  return (u, out, at) => {
    const x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, w = h[i], s0 = slope(i), s1 = slope(i + 1);
    const b = f * (s0 + f * (3 * w - 2 * s0 - s1 + f * (s0 + s1 - 2 * w))) / w, a = 1 - b, ka = (a * a * a - a) * w * w / 6, kb = (b * b * b - b) * w * w / 6;
    for (let d = 0; d < dim; d++) out[at + d] = a * points[i][d] + b * points[i + 1][d] + ka * m[i][d] + kb * m[i + 1][d];
  };
}

/** Vloeiende lijn langs meetpunten op gelijke afstand: ook de versnelling loopt door, en begin en eind kloppen precies. */
function trace(rows: readonly Float64Array[], t: number, out: Float64Array) {
  const n = rows.length - 1, x = clamp(t) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, e = 1 - f, p = rows[i], q = rows[i + 1];
  const w0 = e * e * e / 6, w1 = 2 / 3 - f * f * (2 - f) / 2, w2 = 2 / 3 - e * e * (2 - e) / 2, w3 = f * f * f / 6;
  for (let d = 0; d < out.length; d++) out[d] = w0 * (i ? rows[i - 1][d] : 2 * p[d] - q[d]) + w1 * p[d] + w2 * q[d] + w3 * (i + 2 > n ? 2 * q[d] - p[d] : rows[i + 2][d]);
}

/** Hoe snel een stukje baan aanvoelt: verplaatsing ten opzichte van wat er in beeld is, plus draaiing. Laag over de grond lijkt sneller. */
function pace(a: State, b: State) {
  const da = apart(a, a, 0, 3) || 1, db = apart(b, b, 0, 3) || 1, near = 0.6 / clamp(db, 6, 200) + 0.4 / (Math.max(0, b[1]) + 4);
  const dot = ((a[3] - a[0]) * (b[3] - b[0]) + (a[4] - a[1]) * (b[4] - b[1]) + (a[5] - a[2]) * (b[5] - b[2])) / (da * db);
  return Math.hypot(apart(a, b, 0) * near, Math.acos(clamp(dot, -1))) + 1e-6;
}

/** Hoeveel de baan afbuigt tussen twee stapjes, in radialen. */
function bow(a: State, b: State, c: State) {
  const l = apart(a, b, 0) * apart(b, c, 0);
  return l < 1e-9 ? 0 : Math.acos(clamp(((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) + (b[2] - a[2]) * (c[2] - b[2])) / l, -1));
}

/** In een scherpe bocht gaat het gas eraf: zoveel telt een radiaal afbuigen mee als afgelegde weg, verdeeld over de stappen ervoor en erna. */
const CORNER = 0.45, BRAKING = 14;
const STEPS = 240, BLUR = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => Math.exp(-k * k / 14));
/** De rit van één `Shot`: gelijkmatige snelheid voor het oog, met een zachte start en uitloop. */
class Rail {
  /** Volgt iets wat beweegt; anders ligt de hele rit van tevoren vast. */
  readonly live: boolean;
  private parts: ((u: number, out: State) => void)[] = [];
  private way = new Float64Array(STEPS + 1); private ride: State[] = [];
  private a: number; private b: number; private v0 = 0; private v1: number;
  private pacing: (t: number) => number;

  constructor({ pos, look, fov, roll, cut, through, easing }: Shot, from: State, speed: State, seconds: number) {
    const line = (at: number, dim: number, points: number[][]) => { const c = curve(cut ? points : [Array.from(from.subarray(at, at + dim)), ...points]); this.parts.push((u, out) => c(u, out, at)); };
    const track = (t: Track, at: number) => { if (typeof t === 'function') this.parts.push((u, out) => { const p = t(u); out[at] = p.x; out[at + 1] = p.y; out[at + 2] = p.z; }); else line(at, 3, t.map((p) => p.toArray())); };
    track(pos, 0); track(look, 3); line(6, 1, (fov ?? [LENS]).map((v) => [v])); line(7, 1, (roll ?? [0]).map((v) => [v]));
    const { way } = this, even = typeof pos !== 'function', a = this.a = Math.min(0.4, 1.1 / seconds), b = this.b = through ? 0 : Math.min(0.5, 1.7 / seconds), mean = 1 / (1 - a / 2 - b / 2);
    this.live = !even || typeof look === 'function';
    this.at(0, A);
    LAST.set(A);
    const bends = new Float64Array(STEPS + 1);
    for (let j = 1; j <= STEPS; j++) { this.at(j / STEPS, B); way[j] = even ? pace(A, B) : 1; bends[j] = even ? bow(LAST, A, B) : 0; LAST.set(A); A.set(B); }
    for (let j = 1; j <= STEPS; j++) {
      for (let k = -BRAKING; k <= BRAKING; k++) way[j] += CORNER * (bends[j + k] ?? 0) * (1 - Math.abs(k) / (BRAKING + 1)) / (BRAKING + 1);
      way[j] += way[j - 1];
    }
    if (cut) this.v0 = mean * 0.5; // na een beeldwissel is de camera al onderweg
    else if (even) {
      // Beweegt de camera al die kant op, dan begint de rit met die snelheid.
      this.at(0, A); this.at(1 / STEPS, B);
      const k = apart(A, B, 0) > 1e-3 ? 0 : 3, d = apart(A, B, k);
      if (d > 1e-4) this.v0 = clamp(((B[k] - A[k]) * speed[k] + (B[k + 1] - A[k + 1]) * speed[k + 1] + (B[k + 2] - A[k + 2]) * speed[k + 2]) / (d * d) * way[1] / way[STEPS] * seconds, 0, mean * 1.5);
    }
    this.v1 = (1 - this.v0 * a / 2) * mean;
    this.pacing = easing ?? this.steady;
    if (this.live) return;
    // De hele rit op gelijke tijdstappen, licht gladgestreken: dan geeft ook de versnelling nergens een schok.
    const raw = Array.from({ length: STEPS + 1 }, (_, i) => { const s = state(); this.at(this.along(this.pacing(i / STEPS)), s); return s; }), sum = BLUR.reduce((s, w) => s + 2 * w, -1);
    const get = (i: number, d: number) => (i < 0 ? 2 * raw[0][d] - raw[-i][d] : i > STEPS ? 2 * raw[STEPS][d] - raw[2 * STEPS - i][d] : raw[i][d]);
    this.ride = raw.map((r, i) => r.map((_, d) => BLUR.reduce((s, w, k) => s + w * (k ? get(i - k, d) + get(i + k, d) : r[d]), 0) / sum));
  }

  private at(u: number, out: State) { for (const p of this.parts) p(u, out); }
  /** Afgelegd deel op tijd `t`: optrekken, gelijkmatig rijden, uitrollen. */
  private steady = (t: number) => {
    const { a, b, v0, v1 } = this, sum = (z: number) => z * z * z * (1 - z / 2);
    if (t < a) return v0 * t + (v1 - v0) * a * sum(t / a);
    return t > 1 - b ? 1 - v1 * b * sum((1 - t) / b) : (v0 + v1) * a / 2 + v1 * (t - a);
  };
  /** Plek op de kromme na een deel `d` van de weg. */
  private along(d: number) {
    const { way } = this, want = clamp(d) * way[STEPS]; let lo = 0, hi = STEPS;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (way[mid] > want) hi = mid; else lo = mid; }
    return (lo + (want - way[lo]) / (way[hi] - way[lo])) / STEPS;
  }
  sample(t: number, out: State) {
    if (this.live) return this.at(this.along(this.pacing(clamp(t))), out);
    trace(this.ride, t, out);
    // Het laatste beeld valt meestal net na het eind: wie op snelheid blijft rijdt dan rechtdoor.
    if (t > 1) { trace(this.ride, 1 - 1 / STEPS, LAST); for (let d = 0; d < N; d++) out[d] += (out[d] - LAST[d]) * (t - 1) * STEPS; }
  }
}

/** Een lopende vlucht: `t` telt van 0 naar 1 op de tijdlijn van de aanroeper, in `total` seconden. `late` haalt het beeld in waarin hij begon. */
interface Move { t: number; late: number; total: number; tl: Timeline; rail: Rail | null; through: boolean }
const LOOKS = 40;

/**
 * De cameraman. Wat hij doet is altijd één optelsom: een doel dat hij met een kritisch gedempte veer volgt, plus wat er over is van de
 * vorige beweging. Die rest sterft vloeiend uit, dus elke overgang begint met precies de plek en de snelheid die de camera al had.
 */
export class Rig {
  readonly look = new Vector3();
  goal: () => Pose;
  /** Hoogte van grond of water op (x, z); vluchten blijven daar ruim boven. */
  floor: Floor = null;
  /** Stand, snelheid en versnelling van de camera; `mid` is de gemiddelde snelheid over het laatste beeld. */
  private c = state(); private v = state(); private a = state(); private mid = state();
  /** Het doel nu en in het vorige beeld, zijn geschatte snelheid, en de veer die het volgt. */
  private g = state(); private g0 = state(); private gv = state(); private s = state(); private sv = state();
  /** Rest van de vorige beweging: afstand, snelheid en versnelling. `t` telt in `span` seconden van 0 naar 1. */
  private x0 = state(); private v0 = state(); private a0 = state(); private t = 1; private span = 1; private haste = 0.6;
  private arc = state(); private rise: Float64Array[] | null = null; private up = 0; private upV = 0;
  private move: Move | null = null; private turn = 0;
  private stiffness = 3; private drift = 0; private sway = 0; private bank = 0;
  private shakes: { strength: number; seconds: number; age: number }[] = []; private zoom = 0; private zoomV = 0;

  constructor() { this.c[5] = -1; const at = read(this.c); this.goal = () => at; }

  follow(goal: () => Pose, stiffness: number, drift: number) {
    this.stiffness = stiffness; this.drift = reducedMotion() ? 0 : drift;
    write(B, goal());
    // Een doel dat zelf verspringt (dezelfde functie, kaart aan of uit) geeft nu al zijn nieuwe plek: vergelijk dus met het vorige beeld.
    if (this.move?.rail) write(A, this.goal()); else A.set(this.g);
    // Is de camera al bij dit doel of ernaar onderweg, dan mag wat hij doet gewoon uitrollen.
    if (!beyond(A, B, LEAP)) { this.goal = goal; this.g0.set(B); this.turn++; } else { this.take(goal); this.aim(); }
  }

  async fly(seconds: number, goal: () => Pose, lift: number, tl: Timeline): Promise<boolean> {
    const id = this.take(goal);
    if (reducedMotion()) { this.jump(); return true; }
    const move = this.start(seconds * TAIL, tl, null);
    write(this.g, goal()); this.settle(move.total, tl.speed); this.bend(lift, seconds);
    await tl.wait(seconds);
    return id === this.turn;
  }

  async path(seconds: number, shot: Shot, tl: Timeline): Promise<boolean> {
    const { through = false } = shot, total = seconds * (through || shot.easing ? 1 : TAIL), rail = new Rail(shot, this.c, this.v, total / tl.speed);
    const s = state(), at = read(s), id = this.take(() => { rail.sample(1, s); return read(s, at); });
    if (reducedMotion()) { this.jump(); return true; }
    this.start(total, tl, rail, through);
    rail.sample(1e-3, B); rail.sample(0, this.g);
    for (let i = 0; i < N; i++) this.gv[i] = (B[i] - this.g[i]) / (1e-3 * total) * tl.speed;
    if (shot.cut) { this.c.set(this.g); this.v.set(this.gv); this.mid.set(this.gv); this.a.fill(0); this.up = this.upV = 0; }
    this.settle(Math.min(1.4, total * 0.6), tl.speed);
    this.clear((t, out) => rail.sample(t, out));
    await tl.wait(seconds);
    return id === this.turn;
  }

  snap(pose: Pose) { this.take(() => pose); this.jump(); }
  /** Laat een lopende vlucht los; de camera rolt uit. */
  release() { this.turn++; if (this.move) this.coast(); }
  shake(strength: number, seconds: number) { if (!reducedMotion()) this.shakes.push({ strength, seconds, age: 0 }); }
  kick(degrees: number) { if (!reducedMotion()) this.zoomV += degrees * 32; }

  private take(goal: () => Pose) { this.goal = goal; this.move = this.rise = null; this.arc.fill(0); this.gv.fill(0); return ++this.turn; }
  private start(total: number, tl: Timeline, rail: Rail | null, through = false) {
    const move: Move = this.move = { t: 0, late: 0, total, tl, rail, through };
    void tl.tween(total + 1, (t) => { move.t = t * (total + 1) / total + move.late; }, (t) => t);
    return move;
  }
  /** Meteen op het doel, zonder iets mee te nemen. */
  private jump() {
    write(this.g, this.goal()); this.c.set(this.g); this.g0.set(this.g); this.s.set(this.g);
    this.v.fill(0); this.mid.fill(0); this.a.fill(0); this.gv.fill(0); this.sv.fill(0);
    this.t = 1; this.up = this.upV = 0; this.look.set(this.c[3], this.c[4], this.c[5]);
  }
  /** Zonder nieuw doel: glijdt door in de richting waarin de camera ging en komt daar tot stilstand. */
  private coast() { for (let i = 0; i < N; i++) A[i] = this.c[i] + this.v[i] * 0.45; const at = read(A); this.take(() => at); this.aim(); }
  /** Zonder vaste duur naar het doel van nu, in een tempo dat bij de afstand past. `dt` is de tijd sinds de camera voor het laatst bewoog. */
  private aim(least = 0, dt = 0) {
    if (reducedMotion()) return this.jump();
    write(this.g, this.goal());
    const far = apart(this.g, this.c, 0), seconds = Math.max(least, 4.2 / this.stiffness * (1 + Math.min(0.5, far / 160)));
    this.settle(seconds, 1, dt);
    if (far > 12) this.bend(Math.min(5, far * 0.06), seconds);
  }
  /** De veer staat meteen bij het doel; wat de camera daarvan scheelt, in plek, snelheid en versnelling, sterft in `seconds` uit. */
  private settle(seconds: number, speed = 1, dt = 0) {
    const { c, v, a, g, gv, x0, v0, a0 } = this; let far = 0, toward = 0;
    // Meer vaart dan het oog bijhoudt gaat niet mee; van ver boven de kaart mag dat veel meer zijn dan vlak bij de grond.
    const calm = Math.min(1, RUN * speed * Math.max(1, apart(c, c, 0, 3) / 30) / (Math.hypot(v[0], v[1], v[2]) || 1));
    this.g0.set(g); this.s.set(g); this.sv.set(gv);
    for (let i = 0; i < N; i++) { x0[i] = c[i] - g[i] + gv[i] * dt; v0[i] = (v[i] * calm - gv[i]) / speed; a0[i] = a[i] * calm / (speed * speed); }
    x0[1] -= this.up; v0[1] -= this.upV / speed;
    for (let i = 0; i < 3; i++) { far += x0[i] * x0[i]; toward -= x0[i] * v0[i]; }
    // Wie met vaart op zijn doel af gaat moet eerder klaar zijn, anders schiet hij erlangs.
    this.span = far > 1e-4 && toward > 0 ? Math.min(seconds, Math.max(0.4, 2 * far / toward)) : seconds;
    this.haste = 0.6 * (1 - clamp(toward * this.span / (2 * far + 1e-4)));
    for (let i = 0; i < N; i++) { const T = this.span * SHARE[i]; v0[i] *= T; a0[i] *= T * T; }
    this.t = 0;
  }

  /** Boog in een vlucht: opzij om het onderwerp heen, omhoog met `lift`, en de lens gaat onderweg iets verder open. */
  private bend(lift: number, seconds: number) {
    const { x0, v, arc, g, c } = this, flat = Math.hypot(x0[0], x0[2]);
    if (flat > 0.5) {
      const nx = -x0[2] / flat, nz = x0[0] / flat, side = v[0] * nx + v[2] * nz, out = Math.abs(side) > 1 ? side : (c[0] + g[0] - c[3] - g[3]) * nx + (c[2] + g[2] - c[5] - g[5]) * nz;
      const wide = Math.min(8, flat * 0.1) * (out < 0 ? -1 : 1);
      arc[0] = nx * wide; arc[2] = nz * wide;
    }
    arc[1] = lift; arc[6] = Math.min(5, Math.hypot(flat, x0[1]) / seconds * 0.12);
    this.clear((t, to) => this.sum(t, g, to));
  }

  /** Kijkt de hele baan na: waar die te laag gaat, stijgt de camera er ruim van tevoren overheen. */
  private clear(at: (t: number, out: State) => void) {
    const { floor } = this; if (!floor) return;
    const need = Array.from({ length: LOOKS + 1 }, (_, i) => { at(i / LOOKS, A); return i % LOOKS ? Math.max(0, floor(A[0], A[2]) + CLEAR + 0.4 - A[1]) : 0; });
    if (!need.some((n) => n > 0)) return;
    let r = need.map((_, i) => Math.max(...need.map((n, j) => (Math.abs(i - j) < 11 ? n * Math.cos((i - j) / 22 * Math.PI) ** 2 : 0))));
    for (let k = 0; k < 12; k++) r = r.map((v, i) => (i % LOOKS ? (r[i - 1] + 2 * v + r[i + 1]) / 4 : 0));
    const more = Math.max(...need.map((n, i) => (n ? n / r[i] : 0)));
    this.rise = r.map((v) => Float64Array.of(v * more));
  }

  /** Volgpunt plus de rest van de vorige beweging, op tijd `t` van de overgang. */
  private sum(t: number, base: State, out: State) {
    const { x0, v0, a0, arc, haste } = this, r = rest(t, haste), p = push(t), q = pull(t), k = 4 * r * (1 - r), u = Math.min(1, t / SHARE[3]), ru = rest(u, haste), pu = push(u), qu = pull(u);
    for (let i = 0; i < N; i++) out[i] = base[i] + arc[i] * k + (SHARE[i] < 1 ? x0[i] * ru + v0[i] * pu + a0[i] * qu : x0[i] * r + v0[i] * p + a0[i] * q);
  }

  update(dt: number) {
    const { g, s, c, v, a, mid, move } = this, fixed = move?.rail && !move.rail.live;
    if (move && !move.t) move.t = move.late = dt * move.tl.speed / move.total;
    if (move?.rail) move.rail.sample(move.t, g); else write(g, this.goal());
    if (fixed) s.set(g); else this.track(dt);
    if (this.move) this.t = Math.min(1, this.move.t * this.move.total / this.span); else if (this.t < 1) this.t = Math.min(1, this.t + dt / this.span);
    this.sum(this.t, s, A);
    if (this.rise) { trace(this.rise, move?.rail ? move.t : this.t, LIFT); A[1] += LIFT[0]; }
    if (dt > 1e-5) {
      this.float(dt); this.live(dt);
      for (let i = 0; i < N; i++) { const u = (A[i] - c[i]) / dt; a[i] = (u - mid[i]) / dt; mid[i] = u; v[i] = u + a[i] * dt / 2; }
    }
    c.set(A); this.look.set(c[3], c[4], c[5]);
    if (move && move === this.move && move.t >= 1) {
      this.move = this.rise = null;
      if (fixed) { this.gv.fill(0); this.sv.fill(0); write(this.g0, this.goal()); }
      if (move.through) this.coast();
    }
  }

  /** Kritisch gedempte veer naar het doel, met een blik vooruit. In kleine stapjes, zodat elke beeldsnelheid hetzelfde geeft. */
  private track(dt: number) {
    const { g, g0, gv, s, sv, move } = this, hop = beyond(g, g0, RUN * dt);
    if (hop && !move?.rail && beyond(g, g0, LEAP)) {
      this.move = this.rise = null; this.arc.fill(0);
      return this.aim(move ? move.total * (1 - move.t) / move.tl.speed : 0, dt);
    }
    if (dt <= 1e-5) return;
    const steps = Math.ceil(dt * 120), h = dt / steps, calm = reducedMotion() ? 0 : 1;
    for (let i = 0; i < N; i++) {
      const w = this.stiffness * 1.6 * RATE[i], lead = 2 / w * LEAD[i] * calm, speed = hop ? gv[i] : (g[i] - g0[i]) / dt, e = Math.exp(-w * h);
      const f = 1 - Math.exp(-h / (i % 3 !== 1 && Math.abs(speed) < Math.abs(gv[i]) ? BRAKE : CALM[i]));
      for (let k = 1; k <= steps; k++) {
        gv[i] += (speed - gv[i]) * f;
        const to = g0[i] + (g[i] - g0[i]) * k / steps + gv[i] * lead, x = s[i] - to, j = sv[i] + w * x;
        s[i] = to + (x + j * h) * e; sv[i] = (sv[i] - w * j * h) * e;
      }
    }
    g0.set(g);
  }

  /** Vangnet voor een doel dat onderweg verschuift: dreigt de camera te laag te komen, dan drijft hij zacht omhoog. */
  private float(dt: number) {
    const need = this.floor && (this.move || this.t < 1) ? Math.max(0, this.low(0), this.low(0.3)) : 0;
    if (need === 0 && this.up < 1e-4) { this.up = this.upV = 0; return; }
    const w = need > this.up ? 9 : 3, x = this.up - need, j = this.upV + w * x, e = Math.exp(-w * dt);
    this.up = need + (x + j * dt) * e; this.upV = (this.upV - w * j * dt) * e;
    A[1] += this.up;
  }
  private low(s: number) { const { v } = this; return this.floor!(A[0] + v[0] * s, A[2] + v[2] * s) + CLEAR - A[1] - v[1] * s; }

  /** Wat de camera menselijk maakt: overhellen in de bocht, deining, trilling en de stoot in de lens. */
  private live(dt: number) {
    const { c, move } = this, d = apart(c, c, 0, 3) * apart(A, A, 0, 3) || 1, turn = ((A[3] - A[0]) * (c[5] - c[2]) - (A[5] - A[2]) * (c[3] - c[0])) / d / dt;
    this.bank += ((move ? clamp(turn * 0.04, -0.04, 0.04) : 0) - this.bank) * (1 - Math.exp(-dt * 2.6));
    this.sway += (this.drift - this.sway) * (1 - Math.exp(-dt * 1.4));
    for (let left = dt; left > 1e-6; left -= 1 / 120) { const h = Math.min(left, 1 / 120); this.zoomV -= (this.zoom * 256 + this.zoomV * 19) * h; this.zoom += this.zoomV * h; }
    if (this.shakes.length) { for (const s of this.shakes) s.age += dt; this.shakes = this.shakes.filter((s) => s.age < s.seconds); }
  }

  /** Zet de stand op de echte camera. */
  apply(camera: PerspectiveCamera, time: number) {
    const { c, sway } = this; let k = 0;
    for (const s of this.shakes) k += s.strength * (1 - s.age / s.seconds) ** 2;
    const n = (i: number) => (k ? noise2(time * 20, i * 17.3) * k : 0);
    camera.position.set(c[0] + Math.sin(time * 0.23) * sway + n(0) * 0.18, c[1] + Math.sin(time * 0.31) * sway * 0.35 + n(1) * 0.18, c[2]);
    camera.lookAt(this.look);
    camera.rotateZ(c[7] + this.bank + n(2) * 0.05); camera.rotateX(n(3) * 0.034); camera.rotateY(n(4) * 0.034);
    // `camera.fov` blijft de gewone lens: scènes rekenen daarmee hun kader uit en mogen geen stoot of vlucht meenemen.
    camera.fov = c[6] - this.zoom; camera.updateProjectionMatrix(); camera.fov = LENS;
  }
}
