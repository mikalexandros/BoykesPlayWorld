import { Mesh, type Vector3 } from 'three';
import type { Place } from '../../kit';
import { MAT } from '../../materials';
import { Joiner } from '../../stationKit';

/** De werkbank voor één tafereel: verf en hout, goud, en alles wat 's avonds licht geeft. */
export interface Bench { readonly j: Joiner; readonly gold: Joiner; readonly lit: Joiner }
export const bench = (): Bench => ({ j: new Joiner(), gold: new Joiner(), lit: new Joiner() });

/** Zet wat er op de werkbank ligt als geheel op zijn plek; `at` is de oorsprong waar vanaf is gemeten. */
export function raise(place: Place, b: Bench, at: Vector3) {
  for (const [part, mat] of [[b.j, MAT.prop], [b.gold, MAT.gold], [b.lit, MAT.lamp]] as const) {
    const geo = part.build(); if (!geo.attributes.position.count) continue;
    const m = new Mesh(geo, mat); m.position.copy(at); m.castShadow = part !== b.lit; m.receiveShadow = true; place.add(m);
  }
}
/** Zachte overgang; en een stukje van een cyclus: 0 vóór `from`, 1 na `to`. */
export const ease = (t: number) => t * t * (3 - 2 * t);
export const during = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
