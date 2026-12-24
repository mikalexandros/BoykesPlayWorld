import { Bone, BufferAttribute, Matrix4, Mesh, Skeleton, SkinnedMesh, Vector3, type BufferGeometry, type Material, type Object3D } from 'three';
import { clamp, lerp } from '../../../core/noise';
import { reducedMotion } from '../../../core/settings';
import { merge } from '../../geo';
import type { Place } from '../../kit';
import { clay, MAT, shared } from '../../materials';
import { DARK, shade, WOOD, YELLOW } from '../../props';
import { Joiner, Print, spot, type Fit, type Label } from '../../stationKit';

/** Wie er aan de beurt is: het kijkgat van de grot loopt al met die speler mee, dus daar kan elk tafereel naar kijken. */
export const passer: Vector3 = shared.uCut.value;
export const near = (at: { x: number; z: number }, radius: number) => Math.hypot(passer.x - at.x, passer.z - at.z) < radius;

/** Standen op de tijdlijn: [tijd, stand, tijd, stand, …]. Ertussen beweegt het van stilstand naar stilstand. */
export const track = (...k: readonly number[]) => (t: number) => {
  let i = 0; while (i < k.length - 2 && k[i + 2] <= t) i += 2;
  if (t <= k[0] || i > k.length - 4) return k[i + 1];
  const f = (t - k[i]) / (k[i + 2] - k[i]); return lerp(k[i + 1], k[i + 3], f * f * (3 - 2 * f));
};
/** Natrillen na een klap op tijdstip 0: begint meteen en dooft uit. */
export const ring = (t: number, speed = 22, damp = 5) => (t > 0 ? Math.sin(t * speed) * Math.exp(-t * damp) : 0);
/** Boog van een worp: 0 aan het begin en het eind, 1 op het hoogste punt. */
export const arch = (f: number) => (f > 0 && f < 1 ? 4 * f * (1 - f) : 0);
export const part = (t: number, from: number, to: number) => clamp((t - from) / (to - from));

/** De klok van een tafereel: een ronde van `seconds`. Bij verminderde beweging staat hij stil op `rest`. */
export class Round {
  t = 0; private last = 0;
  constructor(readonly seconds: number, private readonly rest = 0, private readonly shift = 0) {}
  tick(dt: number, time: number) { const was = this.t; this.t = reducedMotion() ? this.rest : (time + this.shift) % this.seconds; this.last = dt ? was : this.t; return this.t; }
  /** Komt dit beeld voorbij tijdstip `at`? Na een pauze telt wat er intussen gebeurd zou zijn niet mee. */
  hits(at: number) { const { t, last } = this; return last <= t ? last < at && at <= t : at > last || at <= t; }
}

/** Hoeveel seconden er al iemand in de buurt is; 0 als er niemand is. Zo groet een druk tafereel een keer, in plaats van zolang de beurt duurt. */
export class Visit {
  private since = 0;
  constructor(private readonly at: { x: number; z: number }, private readonly radius: number) {}
  tick(dt: number) { return (this.since = near(this.at, this.radius) ? this.since + dt : 0); }
}

/** Bol lampje met een houten hoedje, voor op een paal of een tak. Gaat 's avonds aan. */
export function lamp(j: Joiner, lit: Joiner, { x = 0, y = 0, z = 0 }: Fit, r = 0.17) {
  const at = { x, y, z };
  lit.turned([[r * 0.6, 0], [r, r * 0.55], [r * 1.02, r * 1.1], [r * 0.7, r * 1.75]], [shade(YELLOW, 0.9), YELLOW, YELLOW, YELLOW], at, 12); j.turned([[r * 0.72, -0.03], [r * 0.72, 0.03]], DARK, at, 10); j.turned([[r * 1.05, r * 1.68], [r * 1.1, r * 1.85], [r * 0.4, r * 2.3], [0, r * 2.35]], [DARK, WOOD, WOOD, WOOD], at, 12);
}

/** Hangt punten aan botten: om en om [aantal punten, bot]. */
function tie(g: BufferGeometry, runs: readonly (readonly [points: number, bone: number])[]) {
  const n = g.attributes.position.count, index = new Uint16Array(n * 4), weight = new Float32Array(n * 4); let i = 0;
  for (const [points, bone] of runs) for (const end = i + points; i < end; i++) { index[i * 4] = bone; weight[i * 4] = 1; }
  g.setAttribute('skinIndex', new BufferAttribute(index, 4)); g.setAttribute('skinWeight', new BufferAttribute(weight, 4));
  return g;
}

/**
 * Alles wat een tafereel neerzet, in zo weinig mogelijk tekenopdrachten: groot decor (ook op de kaart te zien), klein decor
 * (alleen van dichtbij), lampen, en losse delen die bewegen. Die losse delen zijn botten van één model, dus samen één opdracht.
 */
export class Decor {
  readonly big = new Joiner(); readonly small = new Joiner(); readonly lit = new Joiner();
  private readonly bones: Bone[] = []; private readonly moving: BufferGeometry[] = []; private readonly glowing: BufferGeometry[] = [];
  private print: { p: Print; labels: Record<string, Label>; /** Per opschrift: aantal punten, en het losse deel waar het op zit. */ on: [points: number, bone: Bone | null][] } | null = null;
  constructor(readonly place: Place, private readonly within = 62) {}

  /** Los deel, geboetseerd rond zijn eigen scharnier op (0, 0, 0). Wat in `lit` staat gaat 's avonds aan. */
  part(make: (j: Joiner, lit: Joiner) => void, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 }: Fit = {}, on: Object3D = this.place): Bone {
    const b = new Bone(), j = new Joiner(), lit = new Joiner(), i = this.bones.length; make(j, lit);
    b.position.set(x, y, z); b.rotation.set(rx, ry, rz, 'YXZ'); on.add(b); this.bones.push(b);
    for (const [from, to] of [[j, this.moving], [lit, this.glowing]] as const) { const g = from.build(), n = g.attributes.position.count; if (n) to.push(tie(g, [[n, i]])); }
    return b;
  }

  /** Opschriften, elk op zijn eigen strook van één vel. */
  letters(size: number, rows: Record<string, { w: number; h: number; draw: Label['draw'] }>) {
    const labels: Record<string, Label> = {}; let y = 0;
    for (const [k, r] of Object.entries(rows)) { labels[k] = { x: 0, y, ...r }; y += r.h; }
    this.print = { p: new Print(size, Object.values(labels)), labels, on: [] };
  }
  /** Plakt opschrift `name` ergens op; met `on` rijdt het mee met een los deel. */
  text(name: string, outline: readonly (readonly [number, number])[], at: Fit | readonly Fit[], on: Bone | null = null) {
    // Een randje minder dan de strook: anders sijpelt de kleur van de buurman naar binnen.
    const { p, labels, on: owners } = this.print!, l = labels[name]; p.put({ ...l, x: l.x + 3, y: l.y + 3, w: l.w - 6, h: l.h - 6 }, outline, spot(...(Array.isArray(at) ? at as Fit[] : [at as Fit]))); owners.push([outline.length, on]);
  }

  /** Zet alles neer. Daarna kan er niets meer bij. */
  done() {
    const { place, within, bones, moving, glowing } = this, riding: [BufferGeometry, Material][] = [];
    const still = (g: BufferGeometry, m: Material, shadow: boolean) => { const mesh = new Mesh(g, m); mesh.castShadow = shadow; mesh.receiveShadow = true; return mesh; };
    const full = (j: Joiner) => { const g = j.build(); return g.attributes.position.count ? g : null; };
    const big = full(this.big), small = full(this.small), lit = full(this.lit);
    if (big) place.add(still(big, MAT.prop, true)); if (small) place.detail(still(small, MAT.prop, true), within); if (lit) place.detail(still(lit, MAT.lamp, false), within);
    if (this.print) {
      const { p, on } = this.print, m = clay({ textured: true, rim: 0.2, colorGLSL: '' }), g = p.build(); m.map = p.texture;
      if (on.some(([, b]) => b)) { const fixed = new Bone(); place.add(fixed); bones.push(fixed); riding.push([tie(g, on.map(([n, b]) => [n, bones.indexOf(b ?? fixed)])), m]); } else place.detail(still(g, m, false), within);
    }
    if (moving.length) riding.push([merge(moving), MAT.prop]); if (glowing.length) riding.push([merge(glowing), MAT.lamp]);
    const skeleton = new Skeleton(bones, bones.map(() => new Matrix4()));
    for (const [g, m] of riding) { const mesh = new SkinnedMesh(g, m); mesh.bind(skeleton, new Matrix4()); mesh.frustumCulled = false; mesh.castShadow = m === MAT.prop; mesh.receiveShadow = true; place.detail(mesh, within); }
  }
}
