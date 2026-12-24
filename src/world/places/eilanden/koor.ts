import { Mesh } from 'three';
import { lerp } from '../../../core/noise';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { BPM } from '../../life/acts';
import { MAT } from '../../materials';
import { lampions, pole, WHITE, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { Joiner } from '../../stationKit';
import { CORAL } from './huis';
import { along, Rhythm } from './ritme';
import { islet } from './rots';
import { wet } from './wet';

/** Vier maten samen, dan slaat de dirigent af. Eén zanger merkt dat altijd te laat. */
const CYCLE = 14, STOP = 8.2, LATE = 11, GRAB = 12.9;
const UP = V(0, 1, 0), MIDDLE = [-44.9, -6.6] as const;

/** Zeehondenkoor op eigen rotsen, geleid door een krab die zijn veel te grote stok na elk lied in de rots ramt. */
export function buildKoor(kit: Kit) {
  const [x, z] = MIDDLE, p = kit.place(x, z + 1, 4.8, { y: 1 }), j = new Joiner(), lit = new Joiner(), STAND = V(x + 1.95, 0.98, z + 3.2), HOLE = V(x + 1.1, 0.95, z + 3.7);
  // Treden van een podium, met de grootste zangers achteraan
  islet(j, x - 0.1, z - 1.0, 1.95, 1.7, 1); islet(j, x - 1.85, z + 0.4, 1.2, 1.1, 2.6); islet(j, x + 1.95, z + 0.45, 1.3, 1.2, 4.2); islet(j, x + 0.05, z + 1.4, 1.15, 0.7, 5.5); islet(j, x + 1.65, z + 3.4, 1.3, 0.95, 7.1);
  const a = V(x - 1.65, 4.5, z - 1.5), b = V(x + 1.65, 4.35, z - 1.6);
  for (const q of [a, b]) pole(j, q.y - 1.5, { x: q.x, y: 1.5, z: q.z }, 0.09);
  const rock = new Mesh(j.build(), wet(kit.terrain, { lamps: [0.15, 0.5, 0.85].map((t) => a.clone().lerp(b, t).add(V(0, -1.4, 0.6))) })); rock.castShadow = rock.receiveShadow = true; p.add(rock);
  const string = new Joiner(); lampions(string, lit, a, b, { sag: 0.55, n: 4 }); p.detail(new Mesh(string.build(), MAT.prop), 60); p.detail(new Mesh(lit.build(), MAT.lamp), 60);

  const seals = ([[-0.8, -1.15, 1.73, 0.3, 1.45, 0], [0.65, -1.0, 1.73, 0.05, 1.3, 1], [-1.9, 0.4, 1.12, 0.55, 1.2, 2], [1.9, 0.4, 1.22, -0.2, 1.25, 3], [0.05, 1.35, 0.72, 0.4, 0.9, 0]] as const)
    .map(([sx, sz, y, yaw, scale, look]) => kit.life.add('zeehond', { at: [x + sx, y, z + sz], yaw, act: 'music', scale, look }));
  const maestro = kit.life.add('krab', { at: STAND, yaw: -2.2, busy: true, scale: 1.3 }), late = seals[4], choir = seals.slice(0, 4), front = V(x, 1.8, z);
  const stick = new Joiner(); stick.turned([[0.03, 0], [0.05, 0.1], [0.035, 1.35], [0, 1.38]], WHITE, {}, 8); stick.turned([[0, 1.3], [0.12, 1.36], [0.14, 1.47], [0.11, 1.58], [0, 1.63]], [CORAL, CORAL, YELLOW, CORAL, CORAL], {}, 12);
  const baton = p.detail(new Mesh(stick.build(), MAT.prop), 55), claw = V(0, 0, 0), own = new Rhythm(CYCLE); baton.castShadow = true;

  p.animate((_, time) => {
    const t = own.tick(time), still = reducedMotion(), singing = t < STOP || still, beat = time * BPM / 60 * Math.PI; rock.castShadow = !kit.wide;
    for (const s of choir) { s.act = singing ? 'music' : t < 12 ? 'idle' : 'clap'; s.watch = singing || t < STOP + 0.9 ? maestro.position : late.position; }
    late.act = t < LATE || still ? 'music' : 'idle'; late.watch = maestro.position;
    maestro.act = singing ? 'music' : 'idle'; maestro.watch = singing ? front : late.position;
    if (own.hit(STOP - 0.42)) maestro.hop(0.35);
    if (own.hit(STOP)) kit.puffs.burst(HOLE, { count: 6, size: 0.3, speed: 1.6, up: 0.7 });
    if (own.hit(STOP + 0.55)) late.emote('noot', 1.1);
    if (own.hit(STOP + 1.6)) maestro.emote('uitroep', 1.2);
    if (own.hit(LATE)) { late.hop(0.25); late.emote('druppel', 1.6); }
    // In zijn kleine schaar: heen en weer op de maat. Bij de afslag gaat hij omhoog, recht de rots in, en trilt daar na.
    const free = still ? 1 : along([[0, 0], [STOP - 0.12, 0], [STOP, 1], [GRAB, 1], [GRAB + 0.35, 0], [CYCLE, 0]], t), lift = along([[0, 0], [STOP - 0.5, 0], [STOP - 0.15, 0.75], [STOP, 0], [GRAB, 0], [GRAB + 0.2, 0.45], [GRAB + 0.6, 0.3], [CYCLE, 0]], t), wave = singing ? along([[0, 1], [STOP - 0.6, 1], [STOP - 0.4, 0]], t) : 0, since = t - STOP, ring = free === 1 && since > 0 ? Math.sin(since * 34) * Math.exp(-since * 3.2) * 0.3 : 0;
    claw.set(1.0, 0.66, 0.36).applyAxisAngle(UP, maestro.yaw).add(maestro.position); baton.position.lerpVectors(claw, HOLE, free); baton.position.y += lift;
    baton.rotation.set(lerp(0.35 + Math.sin(beat) * 0.45 * wave, 0.1, free), maestro.yaw * (1 - free), lerp(Math.sin(beat / 2) * 0.55 * wave, ring - 0.08, free), 'YXZ');
  });
}
