import type { Vector3 } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit, Place } from '../../kit';
import { Cycle, track } from './bench';

const ROUND = 17, SEEN = 5.8, AGAIN = 10.5;

/** Plankenkoorts: een zaadje gluurt om het gordijn, ziet hoeveel publiek er zit, en is weer weg. `at` is zijn schuilplaats, `out` hoe ver hij durft. */
export function stagefright(kit: Kit, place: Place, at: Vector3, out: number) {
  const who = kit.life.add('zaadje', { at, yaw: 0.2, hat: 'feestmuts', look: 0, busy: true }), clock = new Cycle(ROUND, 5), x = at.x;
  place.animate((_, time) => {
    const t = clock.tick(time), far = reducedMotion() ? 0.5 : track(t, [[2.4, 0], [3, 0.5], [4.5, 0.5], [5.1, 1], [SEEN + 0.15, 1], [SEEN + 0.45, 0], [AGAIN, 0], [AGAIN + 0.6, 0.42], [AGAIN + 1.9, 0.42], [AGAIN + 2.1, 0]]);
    who.position.x = x + out * far; who.yaw = t > 3.2 && t < 3.9 ? -0.5 : t > 3.9 && t < SEEN ? 0.55 : 0.1;
    if (clock.at(SEEN - 0.1)) { who.emote('uitroep', 0.9); who.hop(0.25); }
  });
}
