import { Bone, Vector3 } from 'three';
import type { Kit } from '../../kit';
import { SPOTS } from '../../setpieces';
import { near, passer, Round, Visit } from './decor';

/** Kleine vondsten voor wie hier al vaker liep: iemand die zich versliep in de hangmat, en iemand die in de schatkist woont. */
export function vondsten(kit: Kit) {
  const [hx, hz] = SPOTS.hammock, mat = kit.place(hx, hz, 3, { y: kit.terrain.height(hx, hz) + 1 }), bed = new Bone(), nap = new Round(9, 1), woken = new Visit(mat.center, 7);
  bed.position.set(hx - 0.1, kit.terrain.height(hx, hz) + 0.86, hz + 0.02); bed.rotation.set(-0.2, 0.12, 1.18, 'YXZ'); mat.add(bed);
  const late = kit.life.add('kokko', { on: bed, at: [0, -0.34, 0], act: 'sleep', look: 3, busy: true });
  mat.animate((dt, time) => {
    nap.tick(dt, time); const here = woken.tick(dt);
    bed.rotation.x = -0.2 + Math.sin(time * 0.9) * 0.05;
    if (nap.hits(2)) late.emote('zzz', 2.2);
    late.act = here > 0.5 && here < 2.8 ? 'wave' : 'sleep';
  });

  // Alleen ogen boven het goud, tot er iemand langskomt. Dan is het ineens zijn goud.
  const [cx, cz] = SPOTS.chest, y = kit.terrain.height(cx, cz), chest = kit.place(cx, cz, 2, { y: y + 1 }), look = new Round(10, 1, 5), guest = new Visit(chest.center, 7.5), at = new Vector3(cx + 0.06, y + 0.2, cz + 0.02);
  const miser = kit.life.add('krab', { at, look: 0, act: 'sit', scale: 0.72, busy: true, yaw: 0.2 }); let up = 0;
  chest.animate((dt, time) => {
    const t = look.tick(dt, time), here = guest.tick(dt), goal = here > 0.2 && here < 4 ? 1 : t > 3 && t < 5.4 ? 0.52 : 0.12;
    up += (goal - up) * (dt ? 1 - Math.exp(-dt * (goal > up ? 11 : 5)) : 1); miser.position.y = at.y + up * 0.66;
    miser.watch = near(chest.center, 7.5) ? passer : null; miser.act = here > 0.4 && here < 3.4 ? 'cheer' : 'sit';
    if (here > 0.2 && here - dt <= 0.2) miser.emote('uitroep', 1.2);
  });
}
