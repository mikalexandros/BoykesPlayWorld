import { Color, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { clamp, lerp } from '../../core/noise';
import { CREAM, corners, enamel, matte, TAU, TEAL, Toy, TOY, track, WHITE, YELLOW, type Corner, type Paint } from '../../world/goods/toy';

/** Eén keer boetseren, daarna hergebruiken in elke wedstrijd. */
const once = <T>(make: () => T) => { let made: T | undefined; return () => (made ??= make()); };
const AMBER = enamel(0xe15647), ORANGE = matte(0xe15647), RED = matte(0xe55140), WOOD = matte(0xaf906b);

/** De bovenkant van een vakje ten opzichte van waar je staat: een kom met een opstaande lip. */
const LIP: readonly (readonly [number, number])[] = [[0, 0], [1.08, -0.02], [1.14, 0.045], [1.22, 0.088], [1.3, 0.098], [1.38, 0.074], [1.44, 0.024], [1.49, -0.06], [1.51, -0.2]];
const lip = (r: number) => { let i = 1; while (i < LIP.length - 1 && LIP[i][0] < r) i++; const [a, h] = LIP[i - 1], [b, k] = LIP[i]; return lerp(h, k, clamp((r - a) / (b - a))); };

/** Waar de karamel over de lip loopt: [hoek, hoe ver, hoe breed]. De langste druiper hangt aan de kant van de camera. */
const DRIPS = [[1.72, 0.44, 0.17], [0.86, 0.27, 0.2], [2.62, 0.34, 0.19], [3.75, 0.26, 0.26], [5.05, 0.3, 0.24], [0.02, 0.2, 0.2]] as const;
const reach = (q: number) => 1.06 + DRIPS.reduce((most, [at, far, wide]) => Math.max(most, far * Math.exp(-(Math.abs(Math.atan2(Math.sin(q - at), Math.cos(q - at)) / wide) ** 3))), 0);
/** Plakplas op een vakje: dikke karamel met een krul erin, die over de lip naar beneden druipt. */
export const puddle = once(() => {
  const t = new Toy(), DEEP = 0.1, THICK = 0.085;
  t.skin(96, 18, (u, v, to) => {
    const q = u * TAU, far = reach(q), edge = clamp((v - 0.72) / 0.28), r = far * (edge ? lerp(0.88, 1, Math.sin(edge * TAU / 4)) : v / 0.72 * 0.88);
    const curl = 0.034 * Math.sin(r * 9.5 - q) * clamp(r * 3) * clamp((1.02 - r) * 4), dome = 0.09 * Math.max(0, 1 - (r / 1.1) ** 2);
    to.set(Math.cos(q) * r, lerp(Math.max(DEEP + dome + curl, lip(r) + THICK), lip(Math.min(r, 1.5)) - 0.03, 1 - Math.sqrt(1 - edge * edge)), Math.sin(q) * r);
  }, AMBER);
  return t.mesh().geometry;
});
/** Prikkervlaggetje in de kleur van wie de plas neerlegde. */
export function flag(color: string): Mesh {
  const t = new Toy(), paint = matte(new Color(color).getHex());
  t.sweep([[0, 0, 0], [0, 0.98, 0]], 0.032, WOOD, { n: 1, sides: 8, up: [1, 0, 0] });
  t.at({ p: [0, 1, 0] }, () => t.ball(0.062, WHITE, 12, 7));
  t.skin(12, 8, (u, v, to) => {
    const q = u * TAU, x = v * 0.62, wide = 0.21 * (1 - v ** 1.6 * 0.94), wave = Math.sin(v * 5) * 0.05 * v;
    to.set(0.02 + x, 0.74 + Math.sin(q) * wide, wave + Math.cos(q) * 0.028);
  }, paint);
  return t.mesh('vlag');
}

/** Karamelsliert van lengte 1 langs +y: dik aan de uiteinden, dun in het midden. Schalen in de lengte rekt hem uit. */
export const strand = once(() => new Toy().skin(9, 12, (u, v, to) => {
  const r = 0.48 + 0.52 * Math.abs(v * 2 - 1) ** 1.7; to.set(Math.cos(u * TAU) * r, v, Math.sin(u * TAU) * r);
}, AMBER, -1).mesh().geometry);

/** Stripknal voor één klap: een grillige ster van drie lagen, met de punt naar de camera. */
export const burst = once(() => {
  const t = new Toy(), star = (size: number, z: number, paint: Paint) => t.at({ p: [0, 0, z] }, () => {
    const n = 11, rim: Corner[] = Array.from({ length: n * 2 }, (_, i) => { const q = i / n * Math.PI + 0.12, r = size * (i % 2 ? 0.56 : 0.86 + 0.14 * Math.sin(i * 2.7)); return [Math.cos(q) * r, Math.sin(q) * r, i % 2 ? 0.02 : 0.045]; });
    t.cut(corners(rim, true, 0.9), 0.1, 0.03, paint);
  });
  star(1, -0.1, RED); star(0.8, 0, YELLOW); star(0.5, 0.1, WHITE);
  return t.mesh().geometry;
});

/** De wisselwind zelf: twee linten in de kleuren van het molentje die elkaar omhoog achternazitten, smal onderaan en wijd bovenaan. */
export const whirl = once(() => {
  const t = new Toy(), n = new Vector3(), side = new Vector3();
  for (const [turn, paint] of [[0, ORANGE], [Math.PI, TEAL]] as const) t.skin(10, 72, (u, v, to) => {
    const q = turn + v * TAU * 1.9, [y, r] = track([[0.05, 0.42], [0.5, 0.62], [1.2, 0.95], [2.1, 1.35], [3.1, 1.72]], v), wide = 0.34 * Math.sin(Math.PI * clamp(v * 0.94 + 0.03)) ** 0.55 * (0.6 + 0.5 * v), c = Math.cos(u * TAU), s = Math.sin(u * TAU);
    n.set(Math.cos(q), -0.35, Math.sin(q)).normalize(); side.set(Math.cos(q) * 0.35, 1, Math.sin(q) * 0.35).normalize();
    to.set(Math.cos(q) * r, y, Math.sin(q) * r).addScaledVector(side, c * wide).addScaledVector(n, s * 0.06);
  }, (u) => (u > 0.42 && u < 0.58 ? CREAM : paint));
  return t.mesh().geometry;
});

/** Vlokken schuim, voor wie zijn neus in een zeepbel steekt. */
export const foam = once(() => { const t = new Toy(); for (const [x, y, z, r] of [[0, 0, 0, 0.3], [0.24, 0.08, 0.02, 0.21], [-0.23, 0.1, 0.05, 0.19], [0.05, 0.26, -0.02, 0.2], [0.1, -0.2, 0.1, 0.17]]) t.at({ p: [x, y, z] }, () => t.ball(r, WHITE, 12, 8)); return t.mesh().geometry; });

const pearl = once(() => new Toy().ball(1, enamel(0xffffff), 10, 7).mesh().geometry);
interface Drop { on: boolean; p: Vector3; v: Vector3; age: number; life: number; size: number; fall: number; drag: number }
export interface Splash { count: number; color: number | string; size?: number; speed?: number; up?: number; life?: number; /** Straal van de kring waarin ze beginnen. */ ring?: number; fall?: number; drag?: number; /** Rechtop naar de kijker, gelijk verdeeld als een bloem. */ flower?: Quaternion }
const UP = new Vector3(0, 1, 0);

/** Druppels, regen, spetters en vonken: kleine glimmende bolletjes met gewicht, die uitrekken in de richting waarin ze vliegen. */
export class Drops extends InstancedMesh {
  private all: Drop[] = Array.from({ length: 160 }, () => ({ on: false, p: new Vector3(), v: new Vector3(), age: 0, life: 1, size: 1, fall: 0, drag: 0 }));
  private next = 0; private m = new Matrix4(); private q = new Quaternion(); private s = new Vector3(); private d = new Vector3(); private c = new Color();
  constructor() {
    super(pearl(), TOY, 160);
    this.instanceMatrix.setUsage(DynamicDrawUsage); this.frustumCulled = false; this.visible = false;
    this.all.forEach((_, i) => { this.setMatrixAt(i, this.m.makeScale(0, 0, 0)); this.setColorAt(i, this.c.setHex(0xffffff)); });
  }

  /** Eén druppel met snelheid `v`. */
  let(at: Vector3, v: Vector3, size: number, life: number, color: number | string, fall = 14, drag = 0) {
    const i = this.next++ % this.all.length, o = this.all[i]; this.visible = true;
    o.on = true; o.age = 0; o.life = life; o.size = size; o.fall = fall; o.drag = drag; o.p.copy(at); o.v.copy(v);
    this.setColorAt(i, this.c.set(color)); this.instanceColor!.needsUpdate = true;
  }
  splash(at: Vector3, { count, color, size = 0.13, speed = 4, up = 5, life = 0.6, ring = 0.2, fall = 16, drag = 0, flower }: Splash) {
    const turn = flower ? 0.2 : Math.random() * TAU;
    for (let k = 0; k < count; k++) {
      const a = turn + (k + (flower ? 0 : Math.random() * 0.6)) / count * TAU, c = Math.cos(a), s = Math.sin(a), f = flower ? 1 : 0.6 + Math.random() * 0.6;
      const v = flower ? new Vector3(c * speed, s * speed, 0).applyQuaternion(flower).add(this.d.set(0, up, 0)) : new Vector3(c * speed * f, up * (0.6 + Math.random() * 0.6), s * speed * f);
      this.let(this.d.set(at.x + (flower ? 0 : c * ring), at.y, at.z + (flower ? 0 : s * ring)), v, size * (flower ? 1 : 0.6 + Math.random() * 0.7), life * (flower ? 1 : 0.8 + Math.random() * 0.4), color, fall, drag);
    }
  }

  update(dt: number) {
    if (!this.visible) return;
    let any = false;
    this.all.forEach((o, i) => {
      if (!o.on) return;
      o.age += dt; const k = o.age / o.life;
      if (k >= 1) { o.on = false; this.setMatrixAt(i, this.m.makeScale(0, 0, 0)); return; }
      any = true; o.v.y -= o.fall * dt; o.v.multiplyScalar(Math.exp(-dt * o.drag)); o.p.addScaledVector(o.v, dt);
      const fast = o.v.length(), long = 1 + Math.min(2.6, fast * 0.11), g = o.size * Math.min(1, k * 12) * (1 - k ** 3);
      this.setMatrixAt(i, this.m.compose(o.p, this.q.setFromUnitVectors(UP, this.d.copy(o.v).divideScalar(fast || 1)), this.s.set(g / Math.sqrt(long), g * long, g / Math.sqrt(long))));
    });
    this.instanceMatrix.needsUpdate = true; this.visible = any;
  }
}
