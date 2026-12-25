import { Color, Mesh } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { MAT } from '../../materials';
import { V } from '../../sculpt';
import { Joiner } from '../../stationKit';
import { visitor } from '../kloof/ritme';
import { LOG, TIMBER } from './licht';

/** Aan deze kant van het pad moet hij niet zijn: de mijn is aan de overkant. */
const HOLES: [number, number][] = [[22.6, -3.7], [15.9, -4.1], [11.3, -3.6]], EVERY = 9.4;

/** De mol die de weg kwijt is: telkens komt hij ergens anders boven, en telkens is het weer de verkeerde kant. */
export function buildLost(kit: Kit) {
  const place = kit.place(17, -3.8, 8, { y: 5.2 }), j = new Joiner(), dark = new Color(0x2b5170), soil = new Color(0x6b8295), H = (x: number, z: number) => kit.terrain.height(x, z);
  for (const [i, [x, z]] of HOLES.entries()) {
    const y = H(x, z); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2 + i, r = 0.18 + (k * 5 % 3) * 0.045; j.blob(V(x + Math.cos(a) * 0.52, y + 0.03, z + Math.sin(a) * 0.46), [r, r * 0.72, r], (t) => dark.clone().lerp(soil, Math.min(1, t * 1.6)), { n: 6, m: 9 }); }
    j.blob(V(x, y + 0.02, z), [0.42, 0.05, 0.38], () => new Color(0x142238), { n: 4, m: 12 });
  }
  // Wegwijzer naar de overkant, met een pikhouweel erop
  const [x, z] = [HOLES[1][0] + 1.25, HOLES[1][1] + 0.1], y = H(x, z);
  j.at({ x, y, z, rz: -0.06 }, () => {
    j.block(0.17, 1.2, 0.17, TIMBER, { y: 0.55 }, 0.05); j.at({ y: 1.12, z: 0.12, rz: 0.12 }, () => { j.slab([[-0.42, -0.4], [0.42, -0.4], [0.42, 0.22], [0, 0.66], [-0.42, 0.22]], 0.12, LOG, {}, 0.04); j.block(0.09, 0.6, 0.06, 0xfcf9f5, { y: 0.02, z: 0.08, rz: 0.7 }, 0.02); j.block(0.52, 0.1, 0.07, 0xfcf9f5, { x: 0.17, y: 0.2, z: 0.09, rz: 0.7 }, 0.03); });
  });
  const still = new Mesh(j.build(), MAT.prop); still.receiveShadow = still.castShadow = true; place.add(still);
  const mole = kit.life.add('mol', { at: [HOLES[0][0], H(...HOLES[0]), HOLES[0][1]], look: 1 }), seen = visitor(16, -7.8, 7); let hole = 0, last = 0;
  place.animate((_, time) => {
    // Kijken, vragen, wegduiken. Pas als hij helemaal weg is, gaat hij onder de grond naar de volgende.
    const t = time % EVERY, turn = reducedMotion() ? 0 : Math.floor(time / EVERY) % HOLES.length, up = t > 1.4 && t < 7.2 || reducedMotion();
    if (!up && t < 1.4 && turn !== hole && t > 1.0) { hole = turn; const [hx, hz] = HOLES[hole]; mole.position.set(hx, H(hx, hz), hz); mole.yaw = Math.PI * 0.86; }
    mole.visible = up; if (last < 3.1 && t >= 3.1) { mole.yaw = 0.2; mole.emote('vraag'); } if (last < 5.6 && t >= 5.6) mole.emote('druppel', 1.2);
    if (up && seen(time) < 1.8) mole.act = 'wave'; else mole.act = 'idle'; last = t;
  });
}
