import { Mesh, type BufferGeometry, type Material, type Vector3 } from 'three';
import type { Place } from '../../kit';
import { clay, MAT } from '../../materials';
import { enamel } from '../../props';
import { Joiner, Print, rounded, spot, type Fit } from '../../stationKit';

/** De werkbank voor één tafereel: verf en hout, goud, en alles wat 's avonds licht geeft. */
export interface Bench { readonly j: Joiner; readonly gold: Joiner; readonly lit: Joiner }
export const bench = (): Bench => ({ j: new Joiner(), gold: new Joiner(), lit: new Joiner() });

/** Zo dichtbij moet de camera zijn voor een klein tafereel; op de kaart blijft het weg. */
export const NEAR = 70;
/** Los model met schaduw. `near`: alleen van dichtbij te zien. */
export function part(place: Place, geo: BufferGeometry, mat: Material = MAT.prop, near = false) {
  const m = new Mesh(geo, mat); m.castShadow = m.receiveShadow = true; if (near) place.detail(m, NEAR); else place.add(m);
  return m;
}
/** Zet wat er op de werkbank ligt als geheel op zijn plek; `at` is de oorsprong waar vanaf is gemeten. */
export function raise(place: Place, b: Bench, at: Vector3, near = false) {
  for (const [joiner, mat] of [[b.j, MAT.prop], [b.gold, MAT.gold], [b.lit, MAT.lamp]] as const) {
    const geo = joiner.build(); if (!geo.attributes.position.count) continue;
    const m = part(place, geo, mat, near); m.position.copy(at); m.castShadow = joiner !== b.lit;
  }
}
/** Emaille opschrift op een bord dat er al hangt; `f` is het midden van de voorkant, gemeten vanaf `at`. */
export function sign(place: Place, at: Vector3, text: string, w: number, h: number, f: Fit, bg: string, fg?: string) {
  const label = { x: 0, y: 0, w: 512, h: Math.round(512 * h / w), draw: enamel(text, bg, fg) }, print = new Print(512, [label]), ink = clay({ textured: true, rim: 0.2 }); ink.map = print.texture;
  print.put(label, rounded(w, h, Math.min(w, h) * 0.16), spot(f)); const m = place.detail(new Mesh(print.build(), ink), NEAR); m.position.copy(at);
}

/** Zachte overgang; en een stukje van een cyclus: 0 vóór `from`, 1 na `to`. */
export const ease = (t: number) => t * t * (3 - 2 * t);
export const during = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** Waarde op moment `t` langs sleutelmomenten [seconde, waarde], met een zachte overgang ertussen. */
export function track(t: number, keys: readonly (readonly [at: number, value: number])[]) {
  let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
  const [at, from] = keys[i], next = keys[i + 1];
  return next ? from + (next[1] - from) * ease(during(t, at, next[0])) : from;
}
/** Uitslingeren na een tik, `s` seconden geleden. */
export const wobble = (s: number, speed = 11, calm = 2.4) => s < 0 ? 0 : Math.exp(-s * calm) * Math.sin(s * speed);

/** De klok van één tafereel: rondjes van `round` seconden. `lead` houdt taferelen uit elkaars maat. */
export class Cycle {
  t = 0; private was = 0; private last = 0;
  constructor(private readonly round: number, private readonly lead = 0) {}
  tick(time: number) { const t = (time + this.lead) % this.round; this.was = time - this.last > 0.3 ? t : this.t; this.t = t; this.last = time; return t; }
  /** Eén keer waar, in het beeld waarin `moment` voorbijkomt. */
  at(moment: number) { return this.was < moment && this.t >= moment; }
}
