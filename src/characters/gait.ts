import { AT, type Frame } from './poses';
import { SIDES, type Side, type Template } from './rig';

/** Eigen manier van lopen. `arms`: pompen, wijd als een peuter, gestrekt als een vliegtuig, of de handen aan de rugzakriemen. */
export interface GaitStyle { bounce: number; sway: number; lean: number; arms: 'pomp' | 'wijd' | 'vlieg' | 'riem' }

const TAU = Math.PI * 2, mix = (a: number, b: number, k: number) => a + (b - a) * k, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), frac = (v: number) => v - Math.floor(v);
/** Vloeiend door [tijd, waarde]-punten, met vlakke toppen. */
const through = (u: number, pts: readonly (readonly [number, number])[]) => {
  let i = 0; while (i < pts.length - 2 && u > pts[i + 1][0]) i++;
  const [t0, a] = pts[i], [t1, b] = pts[i + 1], k = clamp((u - t0) / (t1 - t0), 0, 1); return a + (b - a) * k * k * (3 - 2 * k);
};

/**
 * Pasritme bij snelheid `v` (modelmaten per seconde). Een voet die staat schuift precies zo hard naar achteren als het lijf vooruit gaat,
 * dus hij glijdt nooit: gaat het harder dan de benen lang zijn, dan staat hij korter en zweeft het personage langer.
 */
export function stride(v: number, run: number, leg: number) {
  const rate = mix(clamp(0.95 + 0.5 * v, 0.95, 2.1), clamp(2.15 + 0.15 * v, 2.15, 4.3), run) * (0.33 / leg) ** 0.3, full = v / rate;
  const duty = Math.min(mix(0.6, 0.44, run), 1.55 * leg / Math.max(0.05, full));
  return { rate, duty, reach: full * duty };
}

/** Zet de loophouding op fase `p` (0 = linkervoet landt, 0,5 = rechtervoet) in `f`. `carry` = iets op het hoofd balanceren. */
export function walk(f: Frame, p: number, v: number, run: number, leg: number, { bounce, sway, lean, arms }: GaitStyle, carry: number) {
  const { duty, reach } = stride(v, run, leg), z = reach / leg, fast = clamp(v / 9, 0, 1), rise = mix(0.3, 0.78 + 0.25 * fast, run), kick = mix(0.75, 1.2, run), heel = mix(-0.34, -0.12, run), toe = mix(0.5, 0.75, run);
  const mid = duty / 2, low = mix(0.09, mid, run), over = Math.cos(TAU * (p - mid)), ahead = Math.cos(TAU * p), beat = Math.cos(2 * TAU * (p - low));
  const put = (i: number, ...vs: number[]) => vs.forEach((n, k) => { f[i + k] = n; });
  for (const [s, k, q] of [['L', 1, p], ['R', -1, frac(p + 0.5)]] as const) {
    const foot = AT[`foot${s}`], sole = AT[`sole${s}`], arm = AT[`arm${s}`], fore = AT[`forearm${s}`], swing = ahead * k;
    if (q < duty) {
      const u = q / duty; put(foot, 0, 0, z * (0.5 - u)); put(sole, through(u, [[0, heel], [0.22, 0], [0.58, 0], [1, toe]]), 0.06 * k, 0);
    } else {
      const u = (q - duty) / (1 - duty);
      put(foot, -0.05 * k * (1 - run), rise * through(u, [[0, 0], [mix(0.4, 0.3, run), 1], [0.68, 0.62], [1, 0]]), z * through(u, [[0, -0.5], [0.12, -0.56], [0.86, 0.6], [1, 0.5]]));
      put(sole, through(u, [[0, toe], [0.22, kick], [0.82, heel * 1.3], [1, heel]]), 0.06 * k, 0);
    }
    f[AT[`knee${s}`]] = 0.12; f[AT[`reach${s}`]] = 0;
    // De armen lopen tegengesteld aan de benen, de onderarm sleept een fractie na.
    const back = Math.cos(TAU * (p - 0.035)) * k, late = Math.cos(TAU * (p - 0.09)) * k;
    if (carry > 0.5) { put(arm, -0.25, 0, 1.75 + 0.06 * beat); put(fore, -0.1, 0, 0.35); put(AT[`hand${s}`], 0, 0, -0.5 * k); }
    else if (arms === 'riem') { f[AT[`reach${s}`]] = 0; put(arm, (0.42 + 0.35 * run) * back + 0.1, 0, (0.2 + 0.1 * run) * k); put(fore, -(0.55 + 0.5 * run) - 0.3 * Math.max(0, -late), 0, 0); }
    else if (arms === 'wijd') { put(arm, 0.32 * back, 0, (0.62 + 0.3 * run + 0.12 * swing) * k); put(fore, -0.25 - 0.2 * run - 0.2 * late, 0, 0.35 * k); put(AT[`hand${s}`], 0, 0, 0.35 * k); }
    else if (arms === 'vlieg' && run > 0.5) { put(arm, 0.55 + 0.12 * back, 0, (0.95 + 0.08 * beat) * k); put(fore, -0.12, 0, 0.12 * k); put(AT[`hand${s}`], 0, 0, 0.3 * k); }
    else { put(arm, (0.62 + 0.42 * run) * back + 0.06, 0, (0.12 + 0.1 * run) * k); put(fore, -(0.4 + 1.05 * run) - 0.35 * Math.max(0, -late), 0, 0); }
    f[AT[`fist${s}`]] = run * 0.8;
  }
  const steady = 1 - carry * 0.75, tilt = (0.05 + 0.028 * v) * lean * steady;
  f[AT.lean] = Math.min(0.34, tilt); f[AT.lean + 1] = 0; f[AT.air] = 0;
  put(AT.move, 0.13 * over * sway * (1 - 0.55 * run), mix(-0.12, -0.2, run) - mix(0.09, 0.17 + 0.13 * fast, run) * beat * bounce * steady, 0);
  f[AT.squash] = -0.05 * run * beat * bounce * steady;
  put(AT.hips, 0.04 * run, -0.17 * ahead, 0.075 * over * sway); put(AT.spine, 0.05 * run, 0.1 * ahead, -0.05 * over * sway);
  put(AT.chest, 0.04 * run + 0.03 * beat, 0.24 * ahead, -0.05 * over * sway); put(AT.neck, 0, -0.08 * ahead, 0);
  put(AT.head, -Math.min(0.3, tilt * 0.9) - 0.05 * run + 0.055 * Math.cos(2 * TAU * (p - low - 0.1)) * steady, -0.1 * ahead, 0.045 * Math.cos(TAU * (p - mid - 0.08)) * sway * steady);
  for (const s of ['L', 'R'] as const) f[AT[`shoulder${s}`]] = 0;
}

/** Eén voet in de wereld: waar hij staat, en waar een stap begon. */
interface Print { x: number; z: number; yaw: number; x0: number; z0: number; yaw0: number; t: number; time: number }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Houdt staande voeten op hun plek in de wereld. Pas als een voet te ver van huis is, of te scheef staat, verzet het personage hem. */
export class Footing {
  private prints: Record<Side, Print> = { L: { x: 0, z: 0, yaw: 0, x0: 0, z0: 0, yaw0: 0, t: 1, time: 1 }, R: { x: 0, z: 0, yaw: 0, x0: 0, z0: 0, yaw0: 0, t: 1, time: 1 } };
  /** Kracht van een voet die net is neergezet, en welke voet nu in de lucht is (-1 rechts, 1 links). */
  landed = 0; lifted = 0; private planted = false;
  constructor(private t: Template, private size: number) {}

  /** Laat de voeten los, bijvoorbeeld bij lopen of springen. */
  free() { this.planted = false; this.lifted = 0; this.landed = 0; }

  /** `f` bevat waar de voeten horen te staan; daarna bevat hij waar ze staan. `from` is de houding van het vorige beeld. */
  hold(f: Frame, from: Frame, at: { x: number; z: number }, yaw: number, dt: number) {
    const { t, size, prints } = this, cos = Math.cos(yaw), sin = Math.sin(yaw), k = t.leg * size; this.landed = 0; this.lifted = 0;
    let worst: Side = 'L', most = 0;
    for (const s of SIDES) {
      const p = prints[s], o = AT[`foot${s}`], ankle = t.at[t.joints[`foot${s}`]], src = this.planted ? f : from;
      const place = (g: Frame) => { const x = ankle.x * size + g[o] * k, z = ankle.z * size + g[o + 2] * k; X = at.x + x * cos + z * sin; Z = at.z - x * sin + z * cos; };
      let X = 0, Z = 0;
      if (!this.planted) { place(src); p.x = X; p.z = Z; p.yaw = yaw + from[AT[`sole${s}`] + 1]; p.t = 1; }
      place(f);
      const goal = yaw + f[AT[`sole${s}`] + 1], off = Math.hypot(X - p.x, Z - p.z) / k, skew = Math.abs(wrap(goal - p.yaw));
      // Verplaatst de scène iemand in één keer, dan staan de voeten daar gewoon al.
      if (off > 3.2) { p.x = X; p.z = Z; p.yaw = goal; p.t = 1; }
      if (f[o + 1] > 0.03 || f[AT.air] > 0.02) {
        // De houding tilt deze voet zelf op: dan zweeft hij naar waar hij straks hoort neer te komen.
        const near = 1 - Math.exp(-16 * dt); p.x += (X - p.x) * near; p.z += (Z - p.z) * near; p.yaw += wrap(goal - p.yaw) * near; p.t = 1;
      } else if (p.t < 1) {
        const before = p.t; p.t = Math.min(1, p.t + dt / p.time); const u = p.t, e = u * u * (3 - 2 * u);
        p.x = p.x0 + (X - p.x0) * e; p.z = p.z0 + (Z - p.z0) * e; p.yaw = p.yaw0 + wrap(goal - p.yaw0) * e;
        if (u === 1 && before < 1) this.landed = 0.35; else this.lifted = s === 'L' ? 1 : -1;
      } else { const score = off / 0.3 + skew / 0.5; if (score > most) { most = score; worst = s; } }
    }
    this.planted = true;
    const other = prints[worst === 'L' ? 'R' : 'L'], p = prints[worst];
    if (most > 1 && p.t === 1 && (other.t === 1 || other.t > 0.55 && most > 1.8)) { p.x0 = p.x; p.z0 = p.z; p.yaw0 = p.yaw; p.t = 0; p.time = Math.max(0.12, 0.23 - 0.035 * most); }
    for (const s of SIDES) {
      const q = prints[s], o = AT[`foot${s}`], ankle = t.at[t.joints[`foot${s}`]], dx = q.x - at.x, dz = q.z - at.z, lift = q.t < 1 ? 4 * q.t * (1 - q.t) : 0;
      f[o] = (dx * cos - dz * sin - ankle.x * size) / k; f[o + 2] = (dx * sin + dz * cos - ankle.z * size) / k; f[o + 1] += 0.34 * lift;
      f[AT[`sole${s}`]] += 0.45 * lift * (1 - q.t); f[AT[`sole${s}`] + 1] = wrap(q.yaw - yaw);
    }
    if (this.lifted) { const u = prints[this.lifted > 0 ? 'L' : 'R'].t, sway = 4 * u * (1 - u); f[AT.move] -= 0.13 * sway * this.lifted; f[AT.move + 1] -= 0.06 * sway; f[AT.hips + 2] += 0.05 * sway * this.lifted; f[AT.chest + 2] -= 0.05 * sway * this.lifted; }
  }
}
