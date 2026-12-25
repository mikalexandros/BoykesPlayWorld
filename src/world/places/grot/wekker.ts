import { Color, Group, Mesh } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { MAT } from '../../materials';
import { crate, CREAM, RED, shade, WHITE, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { disc, Joiner } from '../../stationKit';
import { keys, spring, visitor } from '../kloof/ritme';
import { BOARD, LOG, TIMBER } from './licht';

const AT = { x: 4.9, z: -1.55 }, EVERY = 13, RING = 6.4, SMACK = RING + 1.9, INK = 0x323b4a, HONEY = 0xe15647;
/** Waar het maanlampje hangt; de zaal legt er licht onder. */
export const NIGHTLIGHT = { x: AT.x - 0.4, y: 1.5, z: AT.z - 0.6 };

/** In de grot is het altijd nacht, dus deze kokko slaapt al dagen. Zijn wekker weet wel beter. */
export function buildSnooze(kit: Kit) {
  const ground = kit.terrain.height(AT.x, AT.z), place = kit.place(AT.x + 0.5, AT.z, 2.4, { y: ground + 0.5 }), root = new Group(), j = new Joiner(), c = new Joiner(), lit = new Joiner(), sole = new Color(0x755d40), pad = new Color(0xe65545), gold = new Color(0xe8cfa2); root.position.set(AT.x, ground - 0.02, AT.z); root.rotation.y = 0.12; place.add(root);
  // Bed: hoofdeinde achter, deken met een omgeslagen rand
  j.block(1.3, 0.3, 1.9, TIMBER, { y: 0.2 }, 0.06); j.block(1.18, 0.2, 1.78, WHITE, { y: 0.4 }, 0.08); j.block(1.44, 0.95, 0.18, LOG, { y: 0.48, z: -0.98 }, 0.08); j.block(1.44, 0.42, 0.16, LOG, { y: 0.26, z: 0.98 }, 0.06); j.block(0.86, 0.22, 0.46, CREAM, { y: 0.58, z: -0.66, rx: 0.3 }, 0.1);
  // Hij is gegroeid sinds hij ging slapen: zijn voeten steken eronderuit.
  j.block(1.36, 0.42, 1.12, HONEY, { y: 0.6, z: 0.28 }, 0.16, 0.8, 0.86); for (const [x, hex] of [[-0.42, CREAM], [0.42, CREAM]] as const) j.block(0.2, 0.44, 1.14, hex, { x, y: 0.6, z: 0.28 }, 0.16, 0.8, 0.95);
  j.block(1.4, 0.2, 0.3, CREAM, { y: 0.78, z: -0.28, rx: 0.12 }, 0.09); for (const x of [-0.24, 0.24]) { j.blob(V(x, 0.7, 0.96), [0.15, 0.21, 0.12], () => sole, { n: 7, m: 12 }); j.blob(V(x, 0.72, 1.05), [0.085, 0.13, 0.05], () => pad, { n: 5, m: 10 }); }
  // Nachtlampje: een maan op het hoofdeinde
  j.block(0.09, 0.5, 0.09, LOG, { x: -0.52, y: 1.1, z: -0.98 }, 0.03); lit.tube((t) => { const a = (t - 0.5) * 3.9 + 0.5; return V(-0.62 + Math.cos(a) * 0.23, 1.52 + Math.sin(a) * 0.23, -0.96); }, (t) => 0.02 + Math.sin(t * Math.PI) * 0.11, () => gold, 16, 9);
  crate(j, { x: 1.2, z: -0.35, ry: -0.1 }, { w: 0.8, h: 0.52, d: 0.7, hex: BOARD });
  // Wekker, bijna zo groot als hijzelf: twee bellen, een hamertje en twee pootjes
  c.turned([[0, -0.2], [0.44, -0.2], [0.5, -0.12], [0.5, 0.12], [0.44, 0.2], [0.4, 0.2]], RED, { y: 0.62, rx: Math.PI / 2 }, 22); c.slab(disc(0.41, 24), 0.06, WHITE, { y: 0.62, z: 0.2 }, 0.02);
  for (let i = 0; i < 4; i++) c.block(0.05, 0.1, 0.03, INK, { x: Math.sin(i * Math.PI / 2) * 0.33, y: 0.62 + Math.cos(i * Math.PI / 2) * 0.33, z: 0.24, rz: -i * Math.PI / 2 }, 0.01);
  c.block(0.07, 0.24, 0.04, INK, { x: 0.05, y: 0.7, z: 0.25, rz: -0.5 }, 0.02); c.block(0.055, 0.32, 0.04, RED, { x: -0.1, y: 0.7, z: 0.26, rz: 0.9 }, 0.02);
  for (const s of [-1, 1]) { c.turned([[0.24, 0], [0.22, 0.1], [0.12, 0.2], [0.04, 0.22], [0.04, 0.28], [0, 0.29]], YELLOW, { x: s * 0.3, y: 1.06, rz: s * -0.5 }, 14); c.block(0.12, 0.26, 0.14, shade(RED, 0.75), { x: s * 0.3, y: 0.12, rz: s * 0.35 }, 0.04); }
  c.block(0.06, 0.26, 0.06, INK, { y: 1.2 }, 0.02); c.blob(V(0, 1.34, 0), 0.08, () => new Color(INK), { n: 5, m: 8 });
  const bed = new Mesh(j.build(), MAT.prop), clock = new Mesh(c.build(), MAT.prop); for (const m of [bed, clock]) m.castShadow = m.receiveShadow = true; clock.position.set(1.2, 0.54, -0.35); clock.rotation.y = -0.15; clock.scale.setScalar(0.92); root.add(bed, clock, new Mesh(lit.build(), MAT.lamp));

  const sleeper = kit.life.add('kokko', { at: [0, 0.42, -0.36], on: root, yaw: 0.1, act: 'sleep', look: 1, busy: true }), seen = visitor(5.5, -5.5, 5); let last = 0, early = -1e3;
  place.animate((_, time) => {
    // Loopt er iemand langs, dan gaat hij meteen af.
    if (seen(time) < 0.05) early = time - RING; const t = time - early < EVERY ? time - early : time % EVERY, calm = reducedMotion(), at = (when: number) => last < when && t >= when, loud = !calm && t > RING && t < SMACK;
    clock.rotation.z = loud ? Math.sin(t * 58) * 0.09 : 0; clock.position.y = 0.54 + (loud ? Math.abs(Math.sin(t * 13)) * 0.12 : 0); const flat = calm ? 0 : 0.42 * keys(t, [SMACK - 0.05, 0, SMACK + 0.05, 1, SMACK + 0.3, 0]) - 0.12 * spring(t - SMACK - 0.25, 22, 6); clock.scale.set(0.92 * (1 + flat * 0.5), 0.92 * (1 - flat), 0.92 * (1 + flat * 0.5));
    if (at(RING + 0.4)) { sleeper.hop(0.22); sleeper.emote('uitroep', 1.1); } if (at(SMACK + 1.4)) sleeper.emote('zzz', 1.6);
    sleeper.act = !calm && t > RING + 0.35 && t < SMACK + 0.7 ? 'idle' : 'sleep'; sleeper.yaw = t > RING + 0.9 && t < SMACK + 0.5 ? 1.25 : 0.1; if (!calm && at(SMACK - 0.25)) sleeper.hop(0.26); last = t;
  });
}
