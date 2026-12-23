import { clamp, lerp, TAU, wrap } from './maths';
import { AT, LIMBS, type Frame } from './poses';
import { SIDES, type Side, type Template } from './rig';

/** Eigen manier van lopen. `arms`: pompen, wijd als een peuter, gestrekt als een vliegtuig, of de handen aan de rugzakriemen. */
export interface GaitStyle { bounce: number; sway: number; lean: number; arms: 'pomp' | 'wijd' | 'vlieg' | 'riem' }

const soft = (a: number, b: number, k: number) => a + (b - a) * k * k * (3 - 2 * k);
/** Vloeiend van `a` via `b` (op `t1`) en `c` (op `t2`) naar `d`, met vlakke toppen. */
const through = (u: number, a: number, t1: number, b: number, t2: number, c: number, d: number) => (u < t1 ? soft(a, b, u / t1) : u < t2 ? soft(b, c, (u - t1) / (t2 - t1)) : soft(c, d, (u - t2) / (1 - t2)));
const put = (f: Frame, i: number, x: number, y: number, z: number) => { f[i] = x; f[i + 1] = y; f[i + 2] = z; };

const pace = { rate: 0, duty: 0, reach: 0 };
/**
 * Pasritme bij snelheid `v` (modelmaten per seconde). Een voet die staat schuift precies zo hard naar achteren als het lijf vooruit gaat,
 * dus hij glijdt nooit: gaat het harder dan de benen lang zijn, dan staat hij korter en zweeft het personage langer.
 * Vult steeds hetzelfde object.
 */
export function stride(v: number, run: number, leg: number): Readonly<typeof pace> {
  const rate = lerp(clamp(0.95 + 0.5 * v, 0.95, 2.1), clamp(2.15 + 0.15 * v, 2.15, 4.3), run) * (0.33 / leg) ** 0.3, full = v / rate;
  pace.rate = rate; pace.duty = Math.min(lerp(0.6, 0.44, run), 1.55 * leg / Math.max(0.05, full)); pace.reach = full * pace.duty;
  return pace;
}

/** Zet de loophouding op fase `p` (0 = linkervoet landt, 0,5 = rechtervoet) in `f`. `carry` = iets op het hoofd balanceren. */
export function walk(f: Frame, p: number, v: number, run: number, leg: number, { bounce, sway, lean, arms }: GaitStyle, carry: number) {
  const { duty, reach } = stride(v, run, leg), z = reach / leg, fast = clamp(v / 9), rise = lerp(0.3, 0.78 + 0.25 * fast, run), kick = lerp(0.75, 1.2, run), heel = lerp(-0.34, -0.12, run), toe = lerp(0.5, 0.75, run);
  const mid = duty / 2, low = lerp(0.09, mid, run), over = Math.cos(TAU * (p - mid)), ahead = Math.cos(TAU * p), beat = Math.cos(2 * TAU * (p - low));
  for (const s of SIDES) {
    const { foot, sole, arm, forearm, hand, knee, reach: hold, fist, shoulder } = LIMBS[s], k = s === 'L' ? 1 : -1, q = s === 'L' ? p : (p + 0.5) % 1;
    if (q < duty) {
      const u = q / duty; put(f, foot, 0, 0, z * (0.5 - u)); put(f, sole, through(u, heel, 0.22, 0, 0.58, 0, toe), 0.06 * k, 0);
    } else {
      const u = (q - duty) / (1 - duty);
      put(f, foot, -0.05 * k * (1 - run), rise * through(u, 0, lerp(0.4, 0.3, run), 1, 0.68, 0.62, 0), z * through(u, -0.5, 0.12, -0.56, 0.86, 0.6, 0.5));
      put(f, sole, through(u, toe, 0.22, kick, 0.82, heel * 1.3, heel), 0.06 * k, 0);
    }
    f[knee] = 0.12; f[hold] = 0; f[fist] = run * 0.8; f[shoulder] = 0;
    // De armen lopen tegengesteld aan de benen, de onderarm sleept een fractie na.
    const back = Math.cos(TAU * (p - 0.035)) * k, late = Math.cos(TAU * (p - 0.09)) * k;
    if (carry > 0.5) { put(f, arm, -0.25, 0, 1.75 + 0.06 * beat); put(f, forearm, -0.1, 0, 0.35); put(f, hand, 0, 0, -0.5 * k); }
    else if (arms === 'riem') { put(f, arm, (0.42 + 0.35 * run) * back + 0.1, 0, (0.2 + 0.1 * run) * k); put(f, forearm, -(0.55 + 0.5 * run) - 0.3 * Math.max(0, -late), 0, 0); }
    else if (arms === 'wijd') { put(f, arm, 0.32 * back, 0, (0.62 + 0.3 * run + 0.12 * ahead * k) * k); put(f, forearm, -0.25 - 0.2 * run - 0.2 * late, 0, 0.35 * k); put(f, hand, 0, 0, 0.35 * k); }
    else if (arms === 'vlieg' && run > 0.5) { put(f, arm, 0.55 + 0.12 * back, 0, (0.95 + 0.08 * beat) * k); put(f, forearm, -0.12, 0, 0.12 * k); put(f, hand, 0, 0, 0.3 * k); }
    else { put(f, arm, (0.62 + 0.42 * run) * back + 0.06, 0, (0.12 + 0.1 * run) * k); put(f, forearm, -(0.4 + 1.05 * run) - 0.35 * Math.max(0, -late), 0, 0); }
  }
  const steady = 1 - carry * 0.75, tilt = (0.05 + 0.028 * v) * lean * steady;
  f[AT.lean] = Math.min(0.34, tilt); f[AT.lean + 1] = 0; f[AT.air] = 0;
  put(f, AT.move, 0.13 * over * sway * (1 - 0.55 * run), lerp(-0.12, -0.2, run) - lerp(0.09, 0.17 + 0.13 * fast, run) * beat * bounce * steady, 0);
  f[AT.squash] = -0.05 * run * beat * bounce * steady;
  put(f, AT.hips, 0.04 * run, -0.17 * ahead, 0.075 * over * sway); put(f, AT.spine, 0.05 * run, 0.1 * ahead, -0.05 * over * sway);
  put(f, AT.chest, 0.04 * run + 0.03 * beat, 0.24 * ahead, -0.05 * over * sway); put(f, AT.neck, 0, -0.08 * ahead, 0);
  put(f, AT.head, -Math.min(0.3, tilt * 0.9) - 0.05 * run + 0.055 * Math.cos(2 * TAU * (p - low - 0.1)) * steady, -0.1 * ahead, 0.045 * Math.cos(TAU * (p - mid - 0.08)) * sway * steady);
}

/** Eén voet in de wereld: waar hij staat, en waar een stap begon. */
class Print { x = 0; z = 0; yaw = 0; x0 = 0; z0 = 0; yaw0 = 0; t = 1; time = 1; set(x: number, z: number, yaw: number) { this.x = x; this.z = z; this.yaw = yaw; this.t = 1; } }

/** Houdt staande voeten op hun plek in de wereld. Pas als een voet te ver van huis is, of te scheef staat, verzet het personage hem. */
export class Footing {
  private prints: Record<Side, Print> = { L: new Print(), R: new Print() };
  /** Kracht van een voet die net is neergezet, en welke voet nu in de lucht is (-1 rechts, 1 links). */
  landed = 0; private lifted = 0; private planted = false;
  /** Plek in de wereld die `spot` het laatst uitrekende. */
  private x = 0; private z = 0;
  constructor(private t: Template, private size: number) {}

  /** Laat de voeten los, bijvoorbeeld bij lopen of springen. */
  free() { this.planted = false; this.lifted = 0; this.landed = 0; }

  /** Waar in de wereld hoort de voet van kant `s` te staan volgens houding `f`? */
  private spot(s: Side, f: Frame, at: { x: number; z: number }, cos: number, sin: number) {
    const { t, size } = this, ankle = t.at[t.limbs[s].foot], o = LIMBS[s].foot, k = t.leg * size, x = ankle.x * size + f[o] * k, z = ankle.z * size + f[o + 2] * k;
    this.x = at.x + x * cos + z * sin; this.z = at.z - x * sin + z * cos;
  }

  /** `f` bevat waar de voeten horen te staan; daarna bevat hij waar ze staan. `from` is de houding van het vorige beeld. */
  hold(f: Frame, from: Frame, at: { x: number; z: number }, yaw: number, dt: number) {
    const { t, size, prints } = this, cos = Math.cos(yaw), sin = Math.sin(yaw), k = t.leg * size; this.landed = 0; this.lifted = 0;
    let worst: Side = 'L', most = 0;
    for (const s of SIDES) {
      const p = prints[s], { foot: o, sole } = LIMBS[s];
      if (!this.planted) { this.spot(s, from, at, cos, sin); p.set(this.x, this.z, yaw + from[sole + 1]); }
      this.spot(s, f, at, cos, sin);
      const { x, z } = this, goal = yaw + f[sole + 1], off = Math.hypot(x - p.x, z - p.z) / k, skew = Math.abs(wrap(goal - p.yaw));
      // Verplaatst de scène iemand in één keer, dan staan de voeten daar gewoon al.
      if (off > 3.2) p.set(x, z, goal);
      if (f[o + 1] > 0.03 || f[AT.air] > 0.02) {
        // De houding tilt deze voet zelf op: dan zweeft hij naar waar hij straks hoort neer te komen.
        const near = 1 - Math.exp(-16 * dt); p.set(p.x + (x - p.x) * near, p.z + (z - p.z) * near, p.yaw + wrap(goal - p.yaw) * near);
      } else if (p.t < 1) {
        p.t = Math.min(1, p.t + dt / p.time); const e = p.t * p.t * (3 - 2 * p.t);
        p.x = p.x0 + (x - p.x0) * e; p.z = p.z0 + (z - p.z0) * e; p.yaw = p.yaw0 + wrap(goal - p.yaw0) * e;
        if (p.t === 1) this.landed = 0.35; else this.lifted = s === 'L' ? 1 : -1;
      } else { const score = off / 0.3 + skew / 0.5; if (score > most) { most = score; worst = s; } }
    }
    this.planted = true;
    const other = prints[worst === 'L' ? 'R' : 'L'], p = prints[worst];
    if (most > 1 && p.t === 1 && (other.t === 1 || other.t > 0.55 && most > 1.8)) { p.x0 = p.x; p.z0 = p.z; p.yaw0 = p.yaw; p.t = 0; p.time = Math.max(0.12, 0.23 - 0.035 * most); }
    for (const s of SIDES) {
      const q = prints[s], { foot: o, sole } = LIMBS[s], ankle = t.at[t.limbs[s].foot], dx = q.x - at.x, dz = q.z - at.z, lift = q.t < 1 ? 4 * q.t * (1 - q.t) : 0;
      f[o] = (dx * cos - dz * sin - ankle.x * size) / k; f[o + 2] = (dx * sin + dz * cos - ankle.z * size) / k; f[o + 1] += 0.34 * lift;
      f[sole] += 0.45 * lift * (1 - q.t); f[sole + 1] = wrap(q.yaw - yaw);
    }
    // Wie een voet optilt, hangt even op het andere been.
    if (this.lifted) { const u = prints[this.lifted > 0 ? 'L' : 'R'].t, sway = 4 * u * (1 - u) * this.lifted; f[AT.move] -= 0.13 * sway; f[AT.move + 1] -= 0.06 * Math.abs(sway); f[AT.hips + 2] += 0.05 * sway; f[AT.chest + 2] -= 0.05 * sway; }
  }
}
